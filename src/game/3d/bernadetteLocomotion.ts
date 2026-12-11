import * as THREE from 'three';
import type { PlayerMeshObjects } from './models';
import {
  isBernadetteSkin,
  isBernadetteCombatFootworkActive,
  isBernadetteFullyRelaxed,
  applyBernadetteSignatureIdlePose,
  resetBernadetteSignatureExtras,
} from './bernadetteSkillKit';

const SIGNATURE_IDLE_DELAY = 10.0; // Detik diam di in-game sebelum animasi pose ikonik dimulai

export interface BernadetteLocomotionParams {
  delta: number;
  elapsedTime: number;
  horizontalSpeed: number;
  walkSpeedRef: number;
  runSpeedRef: number;
  isMoving: boolean;
  isSprinting: boolean;
  isGrounded: boolean;
  isSwimming: boolean;
  isUpperBodyBusy: boolean;
  baseGroupY?: number;
  // Opsional (aman jika pemanggil belum mengirimnya)
  isAttacking?: boolean;
  isDamaged?: boolean;
  currentHp?: number;
}

interface BernadetteLocomotionState {
  stridePhase: number;
  moveBlend: number;
  runBlend: number;
  airBlend: number;
  idleSeconds: number;
  signatureAnimTime: number;
  hasPosSample: boolean;
  lastPosX: number;
  lastPosZ: number;
  lastHp: number | null;
  baseEmissiveR: number | null;
  lastUserDataHitTime: number;
}

interface LocoArmCache {
  leftArmPose: THREE.Object3D | null;
  rightArmPose: THREE.Object3D | null;
  leftForearm: THREE.Object3D | null;
  rightForearm: THREE.Object3D | null;
}

export interface BernadetteLocoDebugInfo {
  active: boolean;
  skinId: string;
  isMoving: boolean;
  isSprinting: boolean;
  speed: number;
  stridePhase: number;
  runBlend: number;
  leftLegX: number;
  leftKneeX: number;
  rightForearmX: number;
  bodyRotX: number;
  upperBodyBusy: boolean;
  idleSeconds?: number;
  signaturePoseActive?: boolean;
  lastCancelReason?: string;
}

const locomotionMap = new WeakMap<THREE.Object3D, BernadetteLocomotionState>();
const armCacheMap = new WeakMap<THREE.Object3D, LocoArmCache>();
const shadowCleanedGroups = new WeakSet<THREE.Object3D>();

const debugSnapshot: BernadetteLocoDebugInfo = {
  active: false,
  skinId: '',
  isMoving: false,
  isSprinting: false,
  speed: 0,
  stridePhase: 0,
  runBlend: 0,
  leftLegX: 0,
  leftKneeX: 0,
  rightForearmX: 0,
  bodyRotX: 0,
  upperBodyBusy: false,
  idleSeconds: 0,
  signaturePoseActive: false,
  lastCancelReason: '',
};

function publishLocoDebug(active: boolean): void {
  debugSnapshot.active = active;
  if (typeof window !== 'undefined') {
    (window as unknown as { __bernadetteLocoDebug?: BernadetteLocoDebugInfo }).__bernadetteLocoDebug =
      debugSnapshot;
  }
}

function getOrCreateLocomotionState(group: THREE.Object3D): BernadetteLocomotionState {
  let st = locomotionMap.get(group);
  if (!st) {
    st = {
      stridePhase: 0,
      moveBlend: 0,
      runBlend: 0,
      airBlend: 0,
      idleSeconds: 0,
      signatureAnimTime: 0,
      hasPosSample: false,
      lastPosX: 0,
      lastPosZ: 0,
      lastHp: null,
      baseEmissiveR: null,
      lastUserDataHitTime: 0,
    };
    locomotionMap.set(group, st);
  }
  return st;
}

function getArmCache(playerMesh: PlayerMeshObjects): LocoArmCache {
  let cache = armCacheMap.get(playerMesh.group);
  if (!cache) {
    const g = playerMesh.group;
    cache = {
      leftArmPose: g.getObjectByName('BernadetteLeftArmPose') || null,
      rightArmPose: g.getObjectByName('BernadetteRightArmPose') || null,
      leftForearm: playerMesh.leftForearm || g.getObjectByName('BernadetteLeftForearm') || null,
      rightForearm: playerMesh.rightForearm || g.getObjectByName('BernadetteRightForearm') || null,
    };
    armCacheMap.set(g, cache);
  }
  return cache;
}

function expLerpFactor(dt: number, rate: number): number {
  return 1 - Math.exp(-dt * rate);
}

function solveBernadetteLegAngles(
  phase: number,
  moveBlend: number,
  runBlend: number,
  airBlend: number,
  isLeft: boolean
): { thighX: number; kneeX: number } {
  const s = Math.sin(phase);
  const fwdReach = THREE.MathUtils.lerp(0.46, 0.78, runBlend);
  const backPush = THREE.MathUtils.lerp(0.40, 0.70, runBlend);
  const moveThighX = s >= 0 ? -s * fwdReach : -s * backPush;

  const rawSwing = Math.max(0, Math.cos(phase + Math.PI * 0.22));
  const swingLift = Math.pow(rawSwing, 0.82);
  const peakSwingKnee = THREE.MathUtils.lerp(0.62, 1.30, runBlend);

  const frontSoftFlex = Math.max(0, s) * THREE.MathUtils.lerp(0.08, 0.34, runBlend);
  const stanceCushion = Math.max(0, Math.sin(phase - Math.PI * 0.45));
  const stanceKnee =
    THREE.MathUtils.lerp(0.08, 0.16, runBlend) +
    stanceCushion * THREE.MathUtils.lerp(0.08, 0.14, runBlend) +
    frontSoftFlex;

  const moveKneeX = Math.max(stanceKnee, swingLift * peakSwingKnee);

  const idleThighX = isLeft ? -0.03 : 0.03;
  const idleKneeX = 0.05;

  let thighX = THREE.MathUtils.lerp(idleThighX, moveThighX, moveBlend);
  let kneeX = THREE.MathUtils.lerp(idleKneeX, moveKneeX, moveBlend);

  if (airBlend > 0.01) {
    const airThigh = isLeft ? -0.34 : 0.20;
    const airKnee = isLeft ? 0.56 : 0.32;
    thighX = THREE.MathUtils.lerp(thighX, airThigh, airBlend);
    kneeX = THREE.MathUtils.lerp(kneeX, airKnee, airBlend);
  }

  return { thighX, kneeX };
}

function solveBernadetteArmAngles(
  armPhase: number,
  moveBlend: number,
  runBlend: number,
  isLeft: boolean
): { shoulderX: number; shoulderY: number; shoulderZ: number; elbowX: number } {
  const s = Math.sin(armPhase);
  const sign = isLeft ? 1 : -1;

  const fwdSwing = THREE.MathUtils.lerp(0.36, 0.70, runBlend);
  const backSwing = THREE.MathUtils.lerp(0.34, 0.68, runBlend);
  const swingX = s >= 0 ? -s * fwdSwing : -s * backSwing;

  const idleShoulderX = isLeft ? -0.06 : -0.08;
  const baseMoveShoulderX = THREE.MathUtils.lerp(0.02, 0.12, runBlend);
  const shoulderX = THREE.MathUtils.lerp(idleShoulderX, baseMoveShoulderX + swingX, moveBlend);

  const moveInwardY = -sign * THREE.MathUtils.lerp(0.03, 0.10, runBlend) * Math.max(0, s);
  const shoulderY = THREE.MathUtils.lerp(0, moveInwardY, moveBlend);

  const idleShoulderZ = sign * 0.17;
  const moveShoulderZ = sign * THREE.MathUtils.lerp(0.15, 0.14, runBlend);
  const shoulderZ = THREE.MathUtils.lerp(idleShoulderZ, moveShoulderZ, moveBlend);

  const idleElbowX = isLeft ? -0.20 : -0.28;
  const walkElbowX = -0.24 - Math.max(0, s) * 0.20;
  const runElbowX = -0.86 - Math.max(0, s) * 0.34;
  const moveElbowX = THREE.MathUtils.lerp(walkElbowX, runElbowX, runBlend);
  const elbowX = THREE.MathUtils.lerp(idleElbowX, moveElbowX, moveBlend);

  return { shoulderX, shoulderY, shoulderZ, elbowX };
}

function detectBernadetteDamaged(
  playerMesh: PlayerMeshObjects,
  params: BernadetteLocomotionParams,
  st: BernadetteLocomotionState
): boolean {
  if (params.isDamaged) return true;

  // 1. Cek penurunan HP jika dikirim lewat params
  const hpDropped =
    typeof params.currentHp === 'number' &&
    st.lastHp !== null &&
    params.currentHp < st.lastHp - 0.001;
  if (typeof params.currentHp === 'number') {
    st.lastHp = params.currentHp;
  }
  if (hpDropped) return true;

  // 2. Cek flag hit/damage umum di userData (jika engine menandainya)
  const ud = playerMesh.group.userData;
  const udHitTime =
    typeof ud.lastHitTime === 'number'
      ? ud.lastHitTime
      : typeof ud.lastDamageTime === 'number'
        ? ud.lastDamageTime
        : 0;
  const userDataDamaged =
    Boolean(ud.isHurt || ud.isDamaged || ud.takingDamage) ||
    (typeof ud.hitFlashTimer === 'number' && ud.hitFlashTimer > 0) ||
    (typeof ud.damageFlash === 'number' && ud.damageFlash > 0) ||
    (st.hasPosSample && udHitTime > 0 && udHitTime !== st.lastUserDataHitTime);
  if (udHitTime > 0) st.lastUserDataHitTime = udHitTime;
  if (userDataDamaged) return true;

  // 3. Cek efek hit-flash emissive merah/putih pada material tubuh saat terkena serangan
  const bodyMat = playerMesh.body?.material;
  if (bodyMat && !Array.isArray(bodyMat) && 'emissive' in bodyMat) {
    const emissive = (bodyMat as THREE.MeshLambertMaterial).emissive;
    if (emissive instanceof THREE.Color) {
      if (st.baseEmissiveR === null) {
        st.baseEmissiveR = emissive.r;
      } else if (Math.abs(emissive.r - st.baseEmissiveR) > 0.12) {
        return true;
      }
    }
  }

  return false;
}

export function resetBernadetteLocomotion(playerMesh: PlayerMeshObjects | null | undefined): void {
  if (!playerMesh?.group) return;
  playerMesh.group.userData.bernadetteLocomotionActive = false;
  playerMesh.group.userData.bernadetteIsMoving = false;
  playerMesh.group.userData.bernadetteIsSprinting = false;
  playerMesh.group.userData.bernadetteRunBlend = 0;
  const st = locomotionMap.get(playerMesh.group);
  if (st) {
    st.moveBlend = 0;
    st.runBlend = 0;
    st.airBlend = 0;
    st.idleSeconds = 0;
    st.signatureAnimTime = 0;
    st.hasPosSample = false;
    st.lastHp = null;
    st.baseEmissiveR = null;
    st.lastUserDataHitTime = 0;
  }
  publishLocoDebug(false);
}

export function updateBernadetteLocomotion(
  playerMesh: PlayerMeshObjects | null | undefined,
  params: BernadetteLocomotionParams
): void {
  if (!playerMesh || !isBernadetteSkin(playerMesh.skinId) || params.isSwimming) {
    if (playerMesh?.group) {
      playerMesh.group.userData.bernadetteLocomotionActive = false;
      playerMesh.group.userData.bernadetteIsMoving = false;
      playerMesh.group.userData.bernadetteIsSprinting = false;
      playerMesh.group.userData.bernadetteRunBlend = 0;
      const stReset = locomotionMap.get(playerMesh.group);
      if (stReset) {
        stReset.hasPosSample = false;
        stReset.idleSeconds = 0;
        stReset.signatureAnimTime = 0;
      }
    }
    publishLocoDebug(false);
    return;
  }


  // Tandai secara permanen sebagai mesh gameplay agar terpisah dari mesh preview Pemilihan Role
  playerMesh.group.userData.bernadetteIsGameplayMesh = true;
  playerMesh.group.userData.bernadetteLocomotionActive = true;
  if (!shadowCleanedGroups.has(playerMesh.group) || playerMesh.body?.receiveShadow) {
    shadowCleanedGroups.add(playerMesh.group);
    playerMesh.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.receiveShadow = false;
      }
    });
  }

  const dt = Math.min(Math.max(params.delta, 0), 0.05);
  const st = getOrCreateLocomotionState(playerMesh.group);

  const walkRef = Math.max(1.0, params.walkSpeedRef);
  const runRef = Math.max(walkRef + 0.5, params.runSpeedRef);
  const rawSpeed = Math.max(0, params.horizontalSpeed);
  const effectiveSpeed = params.isMoving
    ? Math.max(rawSpeed, walkRef * (params.isSprinting ? 0.65 : 0.45))
    : rawSpeed;

  const combatFootworkOwnsLegs =
    !params.isMoving &&
    params.isGrounded &&
    isBernadetteCombatFootworkActive(playerMesh, params.elapsedTime);

  // Deteksi perpindahan posisi fisik nyata (X/Z) -> gerak/knockback langsung batal, putar kamera di tempat TIDAK batal
  const curX = playerMesh.group.position.x;
  const curZ = playerMesh.group.position.z;
  const actualHorizDist = st.hasPosSample
    ? Math.hypot(curX - st.lastPosX, curZ - st.lastPosZ)
    : 0;
  const movedPhysically = st.hasPosSample && actualHorizDist > 0.003;
  const isDamagedNow = detectBernadetteDamaged(playerMesh, params, st);

  st.lastPosX = curX;
  st.lastPosZ = curZ;
  st.hasPosSample = true;

  // Serangan dideteksi dari status senjata Bernadette sendiri (pedang/iaido/revolver),
  // sehingga flag isUpperBodyBusy dari putar kamera tidak ikut membatalkan pose santai
  const isAttackingOrCombat =
    Boolean(params.isAttacking) ||
    combatFootworkOwnsLegs ||
    !isBernadetteFullyRelaxed(playerMesh);

  const canCountSignatureIdle =
    !movedPhysically &&
    params.isGrounded &&
    !isAttackingOrCombat &&
    !isDamagedNow;

  if (canCountSignatureIdle) {
    st.idleSeconds += dt;
  } else {
    if (st.idleSeconds >= SIGNATURE_IDLE_DELAY) {
      debugSnapshot.lastCancelReason = isDamagedNow
        ? 'damaged'
        : isAttackingOrCombat
          ? 'attack'
          : !params.isGrounded
            ? 'airborne'
            : 'moved';
    }
    st.idleSeconds = 0;
    st.signatureAnimTime = 0;
  }

  playerMesh.group.userData.bernadetteIsMoving = Boolean(params.isMoving);
  playerMesh.group.userData.bernadetteIsSprinting = Boolean(params.isMoving && params.isSprinting);

  // Jika sudah diam >= 10 detik: jalankan animasi bertahap masuk ke pose ikonik Bernadette!
  if (st.idleSeconds >= SIGNATURE_IDLE_DELAY) {
    st.moveBlend = THREE.MathUtils.lerp(st.moveBlend, 0, expLerpFactor(dt, 10.0));
    st.runBlend = THREE.MathUtils.lerp(st.runBlend, 0, expLerpFactor(dt, 10.0));
    st.airBlend = 0;
    st.signatureAnimTime += dt;
    playerMesh.group.userData.bernadetteRunBlend = 0;

    if (typeof params.baseGroupY === 'number') {
      playerMesh.group.position.y = params.baseGroupY;
    }

    applyBernadetteSignatureIdlePose(playerMesh, params.elapsedTime, st.signatureAnimTime, dt, false);

    const { rightForearm } = getArmCache(playerMesh);
    debugSnapshot.skinId = playerMesh.skinId ?? '';
    debugSnapshot.isMoving = false;
    debugSnapshot.isSprinting = false;
    debugSnapshot.speed = 0;
    debugSnapshot.stridePhase = st.stridePhase;
    debugSnapshot.runBlend = 0;
    debugSnapshot.leftLegX = playerMesh.leftLeg?.rotation.x ?? 0;
    debugSnapshot.leftKneeX = playerMesh.leftKnee?.rotation.x ?? 0;
    debugSnapshot.rightForearmX = rightForearm?.rotation.x ?? 0;
    debugSnapshot.bodyRotX = playerMesh.body?.rotation.x ?? 0;
    debugSnapshot.upperBodyBusy = false;
    debugSnapshot.idleSeconds = st.idleSeconds;
    debugSnapshot.signaturePoseActive = true;
    publishLocoDebug(true);
    return;
  }

  resetBernadetteSignatureExtras(playerMesh, dt);

  const targetMove = params.isMoving || (params.isGrounded && rawSpeed > 0.25) ? 1 : 0;
  st.moveBlend = THREE.MathUtils.lerp(
    st.moveBlend,
    targetMove,
    expLerpFactor(dt, targetMove > st.moveBlend ? 13.0 : 9.0)
  );
  if (st.moveBlend < 0.002 && targetMove === 0) st.moveBlend = 0;

  const speedRunRatio = THREE.MathUtils.clamp(
    (effectiveSpeed - walkRef * 0.72) / Math.max(0.5, runRef - walkRef * 0.72),
    0.35,
    1.0
  );
  const targetRun = params.isMoving && params.isSprinting && params.isGrounded ? speedRunRatio : 0;
  st.runBlend = THREE.MathUtils.lerp(
    st.runBlend,
    targetRun,
    expLerpFactor(dt, targetRun > st.runBlend ? 9.5 : 8.5)
  );
  if (st.runBlend < 0.002 && targetRun === 0) st.runBlend = 0;

  const targetAir = params.isGrounded ? 0 : 1;
  st.airBlend = THREE.MathUtils.lerp(st.airBlend, targetAir, expLerpFactor(dt, 10.5));
  playerMesh.group.userData.bernadetteRunBlend = st.runBlend;

  if (st.moveBlend > 0.005) {
    const freqScale = THREE.MathUtils.lerp(1.26, 1.22, st.runBlend);
    const stepSpeed = params.isMoving ? Math.max(effectiveSpeed, 1.4) : rawSpeed;
    st.stridePhase = (st.stridePhase + stepSpeed * dt * freqScale) % (Math.PI * 2);
  }

  const phaseL = st.stridePhase;
  const phaseR = st.stridePhase + Math.PI;
  const legSmooth = expLerpFactor(dt, 22.0);

  // 1. Tubuh Bawah
  if (!combatFootworkOwnsLegs) {
    const leftSol = solveBernadetteLegAngles(phaseL, st.moveBlend, st.runBlend, st.airBlend, true);
    const rightSol = solveBernadetteLegAngles(phaseR, st.moveBlend, st.runBlend, st.airBlend, false);

    if (playerMesh.leftLeg) {
      playerMesh.leftLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.x, leftSol.thighX, legSmooth);
      playerMesh.leftLeg.rotation.z = THREE.MathUtils.lerp(
        playerMesh.leftLeg.rotation.z,
        THREE.MathUtils.lerp(-0.020, -0.008, st.moveBlend),
        legSmooth
      );
      playerMesh.leftLeg.rotation.y = THREE.MathUtils.lerp(
        playerMesh.leftLeg.rotation.y,
        THREE.MathUtils.lerp(0.028, 0.010, st.moveBlend),
        legSmooth
      );
    }
    if (playerMesh.rightLeg) {
      playerMesh.rightLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.x, rightSol.thighX, legSmooth);
      playerMesh.rightLeg.rotation.z = THREE.MathUtils.lerp(
        playerMesh.rightLeg.rotation.z,
        THREE.MathUtils.lerp(0.020, 0.008, st.moveBlend),
        legSmooth
      );
      playerMesh.rightLeg.rotation.y = THREE.MathUtils.lerp(
        playerMesh.rightLeg.rotation.y,
        THREE.MathUtils.lerp(-0.028, -0.010, st.moveBlend),
        legSmooth
      );
    }
    if (playerMesh.leftKnee) {
      playerMesh.leftKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.leftKnee.rotation.x, leftSol.kneeX, legSmooth);
    }
    if (playerMesh.rightKnee) {
      playerMesh.rightKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.rightKnee.rotation.x, rightSol.kneeX, legSmooth);
    }
  }

  // 2. Tinggi Pinggul Alami
  const sinS = Math.sin(st.stridePhase);
  const splitSq = sinS * sinS;
  const passingLift = THREE.MathUtils.lerp(0.010, 0.032, st.runBlend);
  const splitDrop = THREE.MathUtils.lerp(-0.048, -0.125, st.runBlend);
  const gaitOffsetY = combatFootworkOwnsLegs
    ? 0
    : THREE.MathUtils.lerp(passingLift, splitDrop, splitSq) * st.moveBlend * (1 - st.airBlend);
  if (typeof params.baseGroupY === 'number') {
    playerMesh.group.position.y = params.baseGroupY + gaitOffsetY;
  }

  // 3. Kibaran rambut belakang
  if (playerMesh.hairGroup) {
    const idleHair = 0.02 + Math.sin(params.elapsedTime * 1.9) * 0.018;
    const moveHair =
      THREE.MathUtils.lerp(0.12, 0.44, st.runBlend) +
      splitSq * THREE.MathUtils.lerp(0.03, 0.14, st.runBlend);
    const targetHairX = THREE.MathUtils.lerp(idleHair, moveHair, st.moveBlend);
    playerMesh.hairGroup.rotation.x = THREE.MathUtils.lerp(
      playerMesh.hairGroup.rotation.x,
      targetHairX,
      expLerpFactor(dt, 14.0)
    );
  }

  const { leftArmPose, rightArmPose, leftForearm, rightForearm } = getArmCache(playerMesh);
  const body = playerMesh.body;
  const head = playerMesh.head;

  // 4. Tubuh Bagian Atas
  if (!params.isUpperBodyBusy) {
    const upperSmooth = expLerpFactor(dt, 16.0);
    const breatheOffsetY = Math.sin(params.elapsedTime * 2.1) * 0.008 * (1 - st.moveBlend);
    const leanX = THREE.MathUtils.lerp(
      Math.sin(params.elapsedTime * 2.1) * 0.010,
      THREE.MathUtils.lerp(0.055, 0.22, st.runBlend),
      st.moveBlend
    );
    const twistY = Math.sin(st.stridePhase) * st.moveBlend * THREE.MathUtils.lerp(0.08, 0.14, st.runBlend);
    const swayZ = Math.cos(st.stridePhase) * st.moveBlend * THREE.MathUtils.lerp(0.018, 0.032, st.runBlend);

    const baseBodyPos = (body?.userData?.basePos || body?.userData?.defaultPos) as THREE.Vector3 | undefined;
    const bodyBaseY = baseBodyPos?.y ?? 1.29;
    const bodyBaseZ = baseBodyPos?.z ?? 0;
    const sprintDropY = st.runBlend * st.moveBlend * 0.018;
    const bodyCurY = bodyBaseY + breatheOffsetY - sprintDropY;
    const bodyCurZ = bodyBaseZ + st.runBlend * st.moveBlend * 0.018;

    if (body) {
      if (body.rotation.order !== 'YXZ') body.rotation.reorder('YXZ');
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, leanX, upperSmooth);
      body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, twistY, upperSmooth);
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, swayZ, upperSmooth);
      body.position.set(
        baseBodyPos?.x ?? 0,
        THREE.MathUtils.lerp(body.position.y, bodyCurY, upperSmooth),
        THREE.MathUtils.lerp(body.position.z, bodyCurZ, upperSmooth)
      );
    }

    const sinL = Math.sin(leanX);
    const cosL = Math.cos(leanX);
    const sinT = Math.sin(twistY);
    const cosT = Math.cos(twistY);
    const updateCoupledShoulder = (arm: THREE.Object3D | undefined, defX: number, defY: number, defZ: number) => {
      if (!arm) return;
      const base = (arm.userData?.basePos || arm.userData?.defaultPos) as THREE.Vector3 | undefined;
      const sx = base?.x ?? defX;
      const sy = (base?.y ?? defY) - bodyBaseY;
      const sz = (base?.z ?? defZ) - bodyBaseZ;
      const rotPitchY = sy * cosL - sz * sinL;
      const rotPitchZ = sy * sinL + sz * cosL;
      const worldX = (baseBodyPos?.x ?? 0) + sx * cosT + rotPitchZ * sinT;
      const worldY = bodyCurY + rotPitchY;
      const worldZ = bodyCurZ - sx * sinT + rotPitchZ * cosT;
      arm.position.set(
        THREE.MathUtils.lerp(arm.position.x, worldX, upperSmooth),
        THREE.MathUtils.lerp(arm.position.y, worldY, upperSmooth),
        THREE.MathUtils.lerp(arm.position.z, worldZ, upperSmooth)
      );
      arm.rotation.set(0, 0, 0);
    };
    updateCoupledShoulder(playerMesh.leftArm, 0.226, 1.466, 0.004);
    updateCoupledShoulder(playerMesh.rightArm, -0.226, 1.466, 0.004);

    if (head) {
      const baseHeadPos = (head.userData?.basePos || head.userData?.defaultPos) as THREE.Vector3 | undefined;
      const neckHeightAboveBody = (baseHeadPos?.y ?? 1.714) - bodyBaseY;
      const headIsChildOfBody = Boolean(body && head.parent === body);

      if (head.rotation.order !== 'YXZ') head.rotation.reorder('YXZ');
      const targetHeadPitch = headIsChildOfBody
        ? -leanX * 0.85 + 0.03 * st.runBlend * st.moveBlend
        : 0.03 * st.runBlend * st.moveBlend;
      const targetHeadYaw = headIsChildOfBody ? -twistY * 0.85 : twistY * 0.10;
      const targetHeadRoll = headIsChildOfBody ? -swayZ * 0.75 : 0;

      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetHeadPitch, upperSmooth);
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, targetHeadYaw, upperSmooth);
      head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, targetHeadRoll, upperSmooth);

      if (!headIsChildOfBody) {
        const neckTrackFactor = 0.82;
        const headWorldY =
          bodyCurY + neckHeightAboveBody * (1 - (1 - cosL) * neckTrackFactor);
        const headWorldZ = bodyCurZ + neckHeightAboveBody * sinL * neckTrackFactor;
        head.position.set(
          baseHeadPos?.x ?? 0,
          THREE.MathUtils.lerp(head.position.y, headWorldY, upperSmooth),
          THREE.MathUtils.lerp(head.position.z, headWorldZ, upperSmooth)
        );
      }
    }

    const leftArmSol = solveBernadetteArmAngles(phaseR, st.moveBlend, st.runBlend, true);
    const rightArmSol = solveBernadetteArmAngles(phaseL, st.moveBlend, st.runBlend, false);

    if (leftArmPose) {
      if (leftArmPose.rotation.order !== 'YXZ') leftArmPose.rotation.reorder('YXZ');
      leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, leftArmSol.shoulderX, upperSmooth);
      leftArmPose.rotation.y = THREE.MathUtils.lerp(leftArmPose.rotation.y, leftArmSol.shoulderY, upperSmooth);
      leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, leftArmSol.shoulderZ, upperSmooth);
    }
    if (rightArmPose) {
      if (rightArmPose.rotation.order !== 'YXZ') rightArmPose.rotation.reorder('YXZ');
      rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, rightArmSol.shoulderX, upperSmooth);
      rightArmPose.rotation.y = THREE.MathUtils.lerp(rightArmPose.rotation.y, rightArmSol.shoulderY, upperSmooth);
      rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, rightArmSol.shoulderZ, upperSmooth);
    }
    if (leftForearm) {
      leftForearm.rotation.x = THREE.MathUtils.lerp(leftForearm.rotation.x, leftArmSol.elbowX, upperSmooth);
      leftForearm.rotation.z = THREE.MathUtils.lerp(leftForearm.rotation.z, 0.04, upperSmooth);
    }
    if (rightForearm) {
      rightForearm.rotation.x = THREE.MathUtils.lerp(rightForearm.rotation.x, rightArmSol.elbowX, upperSmooth);
      rightForearm.rotation.z = THREE.MathUtils.lerp(rightForearm.rotation.z, -0.04, upperSmooth);
    }
  } else if (playerMesh.hunterWeaponMode === 'bow') {
    const combatRestore = expLerpFactor(dt, 18.0);
    if (playerMesh.leftArm) {
      const lBase = (playerMesh.leftArm.userData?.basePos || playerMesh.leftArm.userData?.defaultPos) as
        | THREE.Vector3
        | undefined;
      if (lBase) playerMesh.leftArm.position.copy(lBase);
    }
    if (playerMesh.rightArm) {
      const rBase = (playerMesh.rightArm.userData?.basePos || playerMesh.rightArm.userData?.defaultPos) as
        | THREE.Vector3
        | undefined;
      if (rBase) playerMesh.rightArm.position.copy(rBase);
    }
    if (head) {
      const baseHeadPos = (head.userData?.basePos || head.userData?.defaultPos) as THREE.Vector3 | undefined;
      if (baseHeadPos) head.position.lerp(baseHeadPos, combatRestore);
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, combatRestore);
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, combatRestore);
      head.rotation.z = 0;
    }
  }

  debugSnapshot.skinId = playerMesh.skinId ?? '';
  debugSnapshot.isMoving = params.isMoving;
  debugSnapshot.isSprinting = params.isSprinting;
  debugSnapshot.speed = effectiveSpeed;
  debugSnapshot.stridePhase = st.stridePhase;
  debugSnapshot.runBlend = st.runBlend;
  debugSnapshot.leftLegX = playerMesh.leftLeg?.rotation.x ?? 0;
  debugSnapshot.leftKneeX = playerMesh.leftKnee?.rotation.x ?? 0;
  debugSnapshot.rightForearmX = rightForearm?.rotation.x ?? 0;
  debugSnapshot.bodyRotX = body?.rotation.x ?? 0;
  debugSnapshot.upperBodyBusy = params.isUpperBodyBusy;
  debugSnapshot.idleSeconds = st.idleSeconds;
  debugSnapshot.signaturePoseActive = false;
  publishLocoDebug(true);
}