import * as THREE from 'three';
import { PlayerMeshObjects } from './models';
import { soundManager } from '../audio';

export const BERNADETTE_SKIN_ID = 'bernadette_rogue_female';

// Konstanta tuning Iaido (Alpha PGR / Vergil DMC style)
export const IAIDO_HOLD_THRESHOLD = 0.18;
export const IAIDO_CHARGE_DURATION = 0.85;
export const IAIDO_BLINK_DISTANCE = 10.5;
export const IAIDO_CORRIDOR_WIDTH = 2.4;
export const AUTO_SHEATHE_DELAY = 1.15;
export const COMBO_RESET_WINDOW = 1.15;

// Konstanta tuning Astral Revolver (Cowboy Quick-Draw + Right-Shoulder Aim/Charge)
export const REVOLVER_HOLD_THRESHOLD = 0.18;
export const REVOLVER_MAX_CHARGE_TIME = 1.4;
export const REVOLVER_FIRE_RATE_INTERVAL = 0.28;
export const REVOLVER_DRAW_DURATION = 0.20;
export const REVOLVER_AUTO_HOLSTER_DELAY = 1.25;
export const REVOLVER_HOLSTER_DURATION = 0.34;

export type BernadetteRevolverState =
    | 'holstered'
    | 'drawing'
    | 'aiming_charge'
    | 'firing_quick'
    | 'recoil_recover'
    | 'holstering';

export type BernadetteSheatheState =
    | 'sheathed'
    | 'drawn_combat'
    | 'sheathing'
    | 'iaido_charge'
    | 'iaido_blink_finish';

export type BernadetteSlashVariant =
    | 'diag_up'
    | 'diag_down'
    | 'cross_a'
    | 'cross_b'
    | 'horiz_finisher';

export interface BernadetteSkillOverrideEntry {
    nameId: string;
    descId: string;
    icon?: string;
}

export const BERNADETTE_SKILL_OVERRIDES: Record<
    'basicAttack' | 'skill1' | 'skill2' | 'skill3',
    BernadetteSkillOverrideEntry
> = {
    basicAttack: {
        nameId: 'Astral Iaido (4-Hit / Tahan)',
        descId:
            'Kombo 4 tebasan anggar berirama (diagonal naik, diagonal turun, silang cepat, dan putaran horizontal) lalu menyarungkan pedang otomatis. Tahan untuk kuda-kuda Iaido dan Blink Slash.',
        icon: '⚔️',
    },
    skill1: {
        nameId: 'Starlight Step',
        descId: 'Meluncur kilat dengan rapier cahaya bintang menembus pertahanan target.',
    },
    skill2: {
        nameId: 'Bayangan Bintang',
        descId: 'Melesat mundur atau menyamping meninggalkan bayangan pengecoh.',
    },
    skill3: {
        nameId: 'Kabut Bintang & Eliksir',
        descId: 'Menghilang dalam kabut bintang sambil memulihkan stamina dan meningkatkan kecepatan.',
    },
};

// ============================================================================
// CACHE NODE RIG (0 getObjectByName PER FRAME)
// ============================================================================

interface BernadetteRigCache {
    rightArmPose: THREE.Object3D | null;
    leftArmPose: THREE.Object3D | null;
    rightForearm: THREE.Object3D | null;
    leftForearm: THREE.Object3D | null;
    rapierPivot: THREE.Object3D | null;
    hipScabbard: THREE.Object3D | null;
    hipSwordSocket: THREE.Object3D | null;
    rightHandVisual: THREE.Object3D | null;
    leftHandVisual: THREE.Object3D | null;
    revolver: THREE.Object3D | null;
    revolverHandSocket: THREE.Object3D | null;
    revolverHolsterSocket: THREE.Object3D | null;
    revolverMuzzleSocket: THREE.Object3D | null;
}

const rigCacheMap = new WeakMap<THREE.Object3D, BernadetteRigCache>();

function getRigCache(playerMesh: PlayerMeshObjects): BernadetteRigCache {
    let cache = rigCacheMap.get(playerMesh.group);
    if (!cache) {
        const g = playerMesh.group;
        cache = {
            hipScabbard: g.getObjectByName('BernadetteHipScabbard') || null,
            hipSwordSocket: g.getObjectByName('BernadetteSheathedSwordSocket') || null,
            rightHandVisual: g.getObjectByName('BernadetteRightHandVisual') || null,
            leftHandVisual: g.getObjectByName('BernadetteLeftHandVisual') || null,
            rightArmPose: g.getObjectByName('BernadetteRightArmPose') || null,
            leftArmPose: g.getObjectByName('BernadetteLeftArmPose') || null,
            rightForearm: playerMesh.rightForearm || g.getObjectByName('BernadetteRightForearm') || null,
            leftForearm: playerMesh.leftForearm || g.getObjectByName('BernadetteLeftForearm') || null,
            rapierPivot:
                playerMesh.skinSignatureWeapon?.getObjectByName('BernadetteRapierDiagonalPivot') ||
                g.getObjectByName('BernadetteRapierDiagonalPivot') ||
                null,
            revolver: g.getObjectByName('BernadetteAstralRevolver') || null,
            revolverHandSocket: g.getObjectByName('BernadetteRevolverHandSocket') || null,
            revolverHolsterSocket: g.getObjectByName('BernadetteHolsteredRevolverSocket') || null,
            revolverMuzzleSocket: g.getObjectByName('BernadetteRevolverMuzzleSocket') || null,
        };
        rigCacheMap.set(g, cache);
    }
    return cache;
}

interface BernadetteIaidoRuntime {
    state: BernadetteSheatheState;
    stateStartTime: number;
    duration: number;
    comboStep: 0 | 1 | 2 | 3;
    lastCombatEndTime: number;
    chargeRatio: number;
    chargeReadyFlashed: boolean;
    sheatheClickTriggered: boolean;
    isBladeInScabbard: boolean;
    swingDone: boolean;
    // 4-hit choreography extensions
    delayedHitTimeFrac: number;
    delayedHitFired: boolean;
    onDelayedHitCallback?: () => void;
    stepStartFrac: number;
    stepEndFrac: number;
    stepTotalDist: number;
    stepProgressApplied: number;
    visualYawOffset: number;
    footworkEndTime: number;
    onSheatheClickCallback?: () => void;
}

export function isBernadetteSkin(skinId: string | null | undefined): boolean {
    return skinId === BERNADETTE_SKIN_ID;
}

export function isBernadetteCustomPoseActive(playerMesh: PlayerMeshObjects | null | undefined): boolean {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return false;
    const isMoving = Boolean(playerMesh.group.userData?.bernadetteIsMoving);

    if (playerMesh.hunterWeaponMode === 'bow') {
        const revRt = revolverRuntimeMap.get(playerMesh.group);
        if (!revRt || revRt.state === 'holstered') return false;
        // Saat diam, tahan kendali penuh sampai revolver selesai masuk holster agar tangan tidak bergetar
        if (!isMoving) return true;
        if (revRt.state === 'drawing' || revRt.state === 'aiming_charge') return true;
        if (revRt.state === 'firing_quick' || revRt.state === 'recoil_recover') {
            return !revRt.recoilDone || revRt.isCharging;
        }
        return false;
    }

    const swordRt = runtimeMap.get(playerMesh.group);
    if (!swordRt || swordRt.state === 'sheathed') return false;
    if (!isMoving) return true;
    if (swordRt.state === 'iaido_charge' || swordRt.state === 'iaido_blink_finish') return true;
    if (swordRt.state === 'drawn_combat') return !swordRt.swingDone;
    return false;
}

/**
 * Mengembalikan true saat kombo 4-hit (atau pemulihan kaki pasca-Hit 4) sedang mengontrol posisi kaki/lutut.
 * Saat pemain diam, locomotion tidak akan menimpa langkah kuda-kuda kombo.
 */
export function isBernadetteCombatFootworkActive(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime?: number
): boolean {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return false;
    if (playerMesh.hunterWeaponMode === 'bow') return false;
    const rt = runtimeMap.get(playerMesh.group);
    if (!rt) return false;
    if (rt.state === 'iaido_charge' || rt.state === 'iaido_blink_finish') return true;
    if (rt.state === 'drawn_combat') {
        if (!rt.swingDone) return true;
        if (typeof elapsedTime === 'number') {
            return elapsedTime < rt.footworkEndTime;
        }
        return true;
    }
    return false;
}

/**
 * Mengembalikan true hanya jika pedang & revolver sama-sama sedang tersarung/holstered
 * (aman untuk memicu pose idle 10 detik di dalam game).
 */
export function isBernadetteFullyRelaxed(
    playerMesh: PlayerMeshObjects | null | undefined
): boolean {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return false;
    const swordRt = runtimeMap.get(playerMesh.group);
    const revRt = revolverRuntimeMap.get(playerMesh.group);
    const swordRelaxed = !swordRt || swordRt.state === 'sheathed';
    const revRelaxed = !revRt || revRt.state === 'holstered';
    return swordRelaxed && revRelaxed;
}

const previewLastElapsedMap = new WeakMap<THREE.Object3D, number>();

function smoothstepRange(edge0: number, edge1: number, x: number): number {
    const u = THREE.MathUtils.clamp((x - edge0) / Math.max(0.001, edge1 - edge0), 0, 1);
    return u * u * (3 - 2 * u);
}

/**
 * Pose ikonik Bernadette Gustav (tangan kanan berkacak pinggang, tangan kiri di gagang rapier,
 * kaki contrapposto, dada agak menyamping dengan kepala menatap lurus ke depan).
 * - instantMode = true: dipakai langsung pada layar Pemilihan Role.
 * - instantMode = false: menjalankan animasi transisi bertahap (1.35 detik) setelah 10 detik diam di in-game.
 */
interface HandRigUserData {
    curlDir?: number;
    fingerKnuckles?: THREE.Group[];
    fingerTips?: THREE.Group[];
    fingerSpreadDirs?: number[];
    thumbPivot?: THREE.Group;
    thumbTip?: THREE.Group;
}

function animateArticulatedHand(
    handVisual: THREE.Object3D | null,
    wristX: number,
    wristY: number,
    wristZ: number,
    curlBase: number,
    curlTip: number,
    splay: number,
    thumbPitch: number,
    thumbCurl: number,
    smooth: number
): void {
    if (!handVisual) return;
    if (handVisual.rotation.order !== 'YXZ') handVisual.rotation.reorder('YXZ');
    handVisual.rotation.x = THREE.MathUtils.lerp(handVisual.rotation.x, wristX, smooth);
    handVisual.rotation.y = THREE.MathUtils.lerp(handVisual.rotation.y, wristY, smooth);
    handVisual.rotation.z = THREE.MathUtils.lerp(handVisual.rotation.z, wristZ, smooth);

    const ud = handVisual.userData as HandRigUserData | undefined;
    if (!ud?.fingerKnuckles || !ud.fingerTips || !ud.fingerSpreadDirs) return;
    const dir = ud.curlDir ?? 1;

    for (let i = 0; i < ud.fingerKnuckles.length; i++) {
        const knuckle = ud.fingerKnuckles[i];
        const tip = ud.fingerTips[i];
        const spread = ud.fingerSpreadDirs[i] * splay;
        // Jari kelingking sedikit lebih menekuk alami dibanding telunjuk
        const naturalGrad = 1 + i * 0.08;
        knuckle.rotation.z = THREE.MathUtils.lerp(knuckle.rotation.z, dir * curlBase * naturalGrad, smooth);
        knuckle.rotation.x = THREE.MathUtils.lerp(knuckle.rotation.x, spread, smooth);
        tip.rotation.z = THREE.MathUtils.lerp(tip.rotation.z, dir * curlTip * naturalGrad, smooth);
    }

    if (ud.thumbPivot) {
        ud.thumbPivot.rotation.x = THREE.MathUtils.lerp(ud.thumbPivot.rotation.x, thumbPitch, smooth);
        ud.thumbPivot.rotation.z = THREE.MathUtils.lerp(ud.thumbPivot.rotation.z, dir * thumbCurl, smooth);
    }
    if (ud.thumbTip) {
        ud.thumbTip.rotation.z = THREE.MathUtils.lerp(ud.thumbTip.rotation.z, dir * (thumbCurl * 0.65), smooth);
    }
}

/**
 * Mengembalikan posisi/rotasi sarung pedang & jari tangan ke pose normal (rileks saat jalan/lari,
 * atau mengepal menggenggam saat memegang pedang/revolver).
 */

export function resetBernadetteSignatureExtras(
    playerMesh: PlayerMeshObjects | null | undefined,
    delta: number
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const cache = getRigCache(playerMesh);
    const dt = THREE.MathUtils.clamp(delta, 0.001, 0.05);
    const smooth = 1 - Math.exp(-dt * 12.0);

    // Kembalikan sarung pedang ke posisi/rotasi default di sabuk
    if (cache.hipScabbard) {
        const basePos = cache.hipScabbard.userData?.basePos as THREE.Vector3 | undefined;
        const baseRot = cache.hipScabbard.userData?.baseRot as THREE.Euler | undefined;
        if (basePos) {
            cache.hipScabbard.position.lerp(basePos, smooth);
        }
        if (baseRot) {
            cache.hipScabbard.rotation.x = THREE.MathUtils.lerp(cache.hipScabbard.rotation.x, baseRot.x, smooth);
            cache.hipScabbard.rotation.y = THREE.MathUtils.lerp(cache.hipScabbard.rotation.y, baseRot.y, smooth);
            cache.hipScabbard.rotation.z = THREE.MathUtils.lerp(cache.hipScabbard.rotation.z, baseRot.z, smooth);
        }
    }

    // Kembalikan posisi pangkal kaki ke posisi rig asli
    for (const leg of [playerMesh.leftLeg, playerMesh.rightLeg]) {
        const origPos = leg?.userData?._sigBasePos as THREE.Vector3 | undefined;
        if (leg && origPos) {
            leg.position.lerp(origPos, smooth);
        }
    }

    // Cek apakah tangan kanan sedang menggenggam pedang atau revolver
    const swordRt = runtimeMap.get(playerMesh.group);
    const revRt = revolverRuntimeMap.get(playerMesh.group);
    const rightGripping = Boolean(
        (swordRt && !swordRt.isBladeInScabbard && swordRt.state !== 'sheathed') ||
        (revRt && revRt.isRevolverInHand && revRt.state !== 'holstered') ||
        swordRt?.state === 'iaido_charge'
    );

    if (rightGripping) {
        animateArticulatedHand(cache.rightHandVisual, 0, 0, 0, 1.12, 1.05, 0.02, -0.35, 0.78, smooth);
    } else {
        animateArticulatedHand(cache.rightHandVisual, 0, 0, 0, 0.22, 0.24, 0.04, -0.54, 0.24, smooth);
    }
    animateArticulatedHand(cache.leftHandVisual, 0, 0, 0, 0.22, 0.24, 0.04, -0.54, 0.24, smooth);
}

/**
 * Pose ikonik Bernadette Gustav (menyamai mockup: tangan kanan berkacak pinggang dengan jari terbuka,
 * tangan kiri bertumpu di atas pelindung emas gagang rapier yang menonjol rapi, kaki contrapposto).
 */
const _palmWorldScratch = new THREE.Vector3();
const _palmLocalScratch = new THREE.Vector3();
const _pommelOffsetScratch = new THREE.Vector3();

export function applyBernadetteSignatureIdlePose(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    animTime: number,
    delta: number,
    instantMode = false
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;

    const cache = getRigCache(playerMesh);
    const { rightArmPose, leftArmPose, rightForearm, leftForearm, hipScabbard } = cache;
    const body = playerMesh.body;
    const head = playerMesh.head;
    if (!rightArmPose || !leftArmPose) return;

    const dt = THREE.MathUtils.clamp(delta, 0.001, 0.05);
    const smooth = 1 - Math.exp(-dt * (instantMode ? 12.0 : 10.5));

    const pStance = instantMode ? 1 : smoothstepRange(0.0, 0.55, animTime);
    const pRightHip = instantMode ? 1 : smoothstepRange(0.25, 0.95, animTime);
    const pLeftHilt = instantMode ? 1 : smoothstepRange(0.55, 1.35, animTime);

    const breathe = Math.sin(elapsedTime * 1.85);

    // 1. Kaki Contrapposto menapak rata & sejajar alami (tanpa sudut paha menonjol)
    if (playerMesh.rightLeg) {
        playerMesh.rightLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.x, THREE.MathUtils.lerp(0.03, -0.03, pStance), smooth);
        playerMesh.rightLeg.rotation.y = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.y, THREE.MathUtils.lerp(-0.028, -0.03, pStance), smooth);
        playerMesh.rightLeg.rotation.z = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.z, THREE.MathUtils.lerp(0.02, -0.012, pStance), smooth);
    }
    if (playerMesh.rightKnee) {
        playerMesh.rightKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.rightKnee.rotation.x, THREE.MathUtils.lerp(0.05, 0.03, pStance), smooth);
    }
    if (playerMesh.leftLeg) {
        playerMesh.leftLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.x, THREE.MathUtils.lerp(-0.03, 0.045, pStance), smooth);
        playerMesh.leftLeg.rotation.y = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.y, THREE.MathUtils.lerp(0.028, 0.22, pStance), smooth);
        playerMesh.leftLeg.rotation.z = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.z, THREE.MathUtils.lerp(-0.02, 0.042, pStance), smooth);
    }
    if (playerMesh.leftKnee) {
        playerMesh.leftKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.leftKnee.rotation.x, THREE.MathUtils.lerp(0.05, 0.0, pStance), smooth);
    }

    // 2. Torso menyamping halus tanpa tiltZ agar pangkal pinggul & celana tetap menyatu mulus
    const leanX = (-0.008 + breathe * 0.006) * pStance;
    const twistY = 0.09 * pStance;
    const tiltZ = 0;

    const baseBodyPos = (body?.userData?.basePos || body?.userData?.defaultPos) as THREE.Vector3 | undefined;
    const bodyBaseX = baseBodyPos?.x ?? 0;
    const bodyBaseY = baseBodyPos?.y ?? 1.29;
    const bodyBaseZ = baseBodyPos?.z ?? 0;
    const bodyCurY = bodyBaseY + breathe * 0.006;

    if (body) {
        if (body.rotation.order !== 'YXZ') body.rotation.reorder('YXZ');
        body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, leanX, smooth);
        body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, twistY, smooth);
        body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, tiltZ, smooth);
        body.position.set(
            bodyBaseX,
            THREE.MathUtils.lerp(body.position.y, bodyCurY, smooth),
            THREE.MathUtils.lerp(body.position.z, bodyBaseZ, smooth)
        );
    }

    // Sinkronkan posisi X/Z pangkal paha mengikuti putaran Y torso agar tidak ada geseran di bawah sabuk
    const sinLegT = Math.sin(twistY);
    const cosLegT = Math.cos(twistY);
    for (const leg of [playerMesh.leftLeg, playerMesh.rightLeg]) {
        if (!leg) continue;
        if (!leg.userData._sigBasePos) {
            leg.userData._sigBasePos = leg.position.clone();
        }
        const orig = leg.userData._sigBasePos as THREE.Vector3;
        const lx = orig.x - bodyBaseX;
        const lz = orig.z - bodyBaseZ;
        const rotX = bodyBaseX + lx * cosLegT + lz * sinLegT;
        const rotZ = bodyBaseZ - lx * sinLegT + lz * cosLegT;
        leg.position.set(
            THREE.MathUtils.lerp(leg.position.x, THREE.MathUtils.lerp(orig.x, rotX, pStance), smooth),
            orig.y,
            THREE.MathUtils.lerp(leg.position.z, THREE.MathUtils.lerp(orig.z, rotZ, pStance), smooth)
        );
    }

    const cosZ = Math.cos(tiltZ);
    const sinZ = Math.sin(tiltZ);
    const cosL = Math.cos(leanX);
    const sinL = Math.sin(leanX);
    const cosT = Math.cos(twistY);
    const sinT = Math.sin(twistY);

    const coupleJoint = (obj: THREE.Object3D | undefined, defX: number, defY: number, defZ: number, trackFactor = 1.0) => {
        if (!obj) return;
        const base = (obj.userData?.basePos || obj.userData?.defaultPos) as THREE.Vector3 | undefined;
        const sx = (base?.x ?? defX) - bodyBaseX;
        const sy = (base?.y ?? defY) - bodyBaseY;
        const sz = (base?.z ?? defZ) - bodyBaseZ;

        const x1 = sx * cosZ - sy * sinZ;
        const y1 = sx * sinZ + sy * cosZ;
        const y2 = y1 * cosL - sz * sinL;
        const z2 = y1 * sinL + sz * cosL;
        const x3 = x1 * cosT + z2 * sinT;
        const z3 = -x1 * sinT + z2 * cosT;

        const wx = bodyBaseX + THREE.MathUtils.lerp(sx, x3, trackFactor);
        const wy = bodyCurY + THREE.MathUtils.lerp(sy, y2, trackFactor);
        const wz = bodyBaseZ + THREE.MathUtils.lerp(sz, z3, trackFactor);
        obj.position.set(
            THREE.MathUtils.lerp(obj.position.x, wx, smooth),
            THREE.MathUtils.lerp(obj.position.y, wy, smooth),
            THREE.MathUtils.lerp(obj.position.z, wz, smooth)
        );
    };

    if (playerMesh.leftArm) {
        coupleJoint(playerMesh.leftArm, 0.226, 1.466, 0.004, 1.0);
        playerMesh.leftArm.rotation.set(0, 0, 0);
    }
    if (playerMesh.rightArm) {
        coupleJoint(playerMesh.rightArm, -0.226, 1.466, 0.004, 1.0);
        playerMesh.rightArm.rotation.set(0, 0, 0);
    }

    // 3. Kepala menatap lurus tenang ke depan dengan kemiringan percaya diri halus
    if (head) {
        const isChild = Boolean(body && head.parent === body);
        if (head.rotation.order !== 'YXZ') head.rotation.reorder('YXZ');
        const targetPitch = 0.012 * pLeftHilt;
        const targetYaw = -0.02 * pLeftHilt;
        const targetRoll = 0.042 * pLeftHilt;
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, isChild ? targetPitch - leanX : targetPitch, smooth);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, isChild ? targetYaw - twistY : targetYaw, smooth);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, isChild ? targetRoll - tiltZ : targetRoll, smooth);
        if (!isChild) {
            coupleJoint(head, 0, 1.714, 0, 0.82);
        }
    }

    // 4. Tangan Kanan (Akimbo): disesuaikan tipis untuk ukuran tangan 1.20x agar mendarat rapi di sabuk
    const rightArcLift = instantMode ? 0 : Math.sin(pRightHip * Math.PI) * -0.15;
    if (rightArmPose.rotation.order !== 'YXZ') rightArmPose.rotation.reorder('YXZ');
    rightArmPose.rotation.x = THREE.MathUtils.lerp(
        rightArmPose.rotation.x,
        THREE.MathUtils.lerp(-0.08, -0.04, pRightHip) + rightArcLift,
        smooth
    );
    rightArmPose.rotation.y = THREE.MathUtils.lerp(
        rightArmPose.rotation.y,
        THREE.MathUtils.lerp(0, -0.14, pRightHip),
        smooth
    );
    rightArmPose.rotation.z = THREE.MathUtils.lerp(
        rightArmPose.rotation.z,
        THREE.MathUtils.lerp(-0.18, -0.84 - breathe * 0.012, pRightHip),
        smooth
    );
    if (rightForearm) {
        rightForearm.rotation.x = THREE.MathUtils.lerp(
            rightForearm.rotation.x,
            THREE.MathUtils.lerp(-0.28, -0.22, pRightHip),
            smooth
        );
        rightForearm.rotation.z = THREE.MathUtils.lerp(
            rightForearm.rotation.z,
            THREE.MathUtils.lerp(-0.04, 1.20 + breathe * 0.010, pRightHip),
            smooth
        );
    }
    animateArticulatedHand(
        cache.rightHandVisual,
        THREE.MathUtils.lerp(0, -0.14, pRightHip),
        THREE.MathUtils.lerp(0, 0.42, pRightHip),
        THREE.MathUtils.lerp(0, -0.40, pRightHip),
        THREE.MathUtils.lerp(0.22, 0.20, pRightHip),
        THREE.MathUtils.lerp(0.24, 0.18, pRightHip),
        THREE.MathUtils.lerp(0.04, 0.075, pRightHip),
        THREE.MathUtils.lerp(-0.46, -0.52, pRightHip),
        THREE.MathUtils.lerp(0.24, 0.26, pRightHip),
        smooth
    );

    // 5. Tangan Kiri: siku ditekuk ke depan-dalam agar pergelangan memayungi & telapak mendarat tepat di atas ujung gagang (pommel)
    const leftArcLift = instantMode ? 0 : Math.sin(pLeftHilt * Math.PI) * -0.14;
    if (leftArmPose.rotation.order !== 'YXZ') leftArmPose.rotation.reorder('YXZ');
    leftArmPose.rotation.x = THREE.MathUtils.lerp(
        leftArmPose.rotation.x,
        THREE.MathUtils.lerp(-0.06, 0.34, pLeftHilt) + leftArcLift,
        smooth
    );
    leftArmPose.rotation.y = THREE.MathUtils.lerp(
        leftArmPose.rotation.y,
        THREE.MathUtils.lerp(0, 0.05, pLeftHilt),
        smooth
    );
    leftArmPose.rotation.z = THREE.MathUtils.lerp(
        leftArmPose.rotation.z,
        THREE.MathUtils.lerp(0.20, 0.48 + breathe * 0.010, pLeftHilt),
        smooth
    );
    if (leftForearm) {
        if (leftForearm.rotation.order !== 'XYZ') leftForearm.rotation.reorder('XYZ');
        leftForearm.rotation.x = THREE.MathUtils.lerp(
            leftForearm.rotation.x,
            THREE.MathUtils.lerp(-0.20, -1.46, pLeftHilt),
            smooth
        );
        leftForearm.rotation.y = THREE.MathUtils.lerp(leftForearm.rotation.y, 0, smooth);
        leftForearm.rotation.z = THREE.MathUtils.lerp(
            leftForearm.rotation.z,
            THREE.MathUtils.lerp(0.04, -0.34 - breathe * 0.008, pLeftHilt),
            smooth
        );
    }
    // Telapak menghadap ke bawah (wristY = -1.10) dan melengkung memeluk ujung gagang (wristZ = -0.45)
    animateArticulatedHand(
        cache.leftHandVisual,
        THREE.MathUtils.lerp(0, 0.05, pLeftHilt),
        THREE.MathUtils.lerp(0, -1.10, pLeftHilt),
        THREE.MathUtils.lerp(0, -0.45, pLeftHilt),
        THREE.MathUtils.lerp(0.22, 0.58, pLeftHilt),
        THREE.MathUtils.lerp(0.24, 0.68, pLeftHilt),
        THREE.MathUtils.lerp(0.04, 0.035, pLeftHilt),
        THREE.MathUtils.lerp(-0.46, -0.34, pLeftHilt),
        THREE.MathUtils.lerp(0.24, 0.48, pLeftHilt),
        smooth
    );

    // Sarung tetap menempel rapat di pinggul (x = 0.260) dan miring terkalibrasi agar pommel bertemu pas di cekungan telapak kiri
    if (hipScabbard) {
        const bPos = (hipScabbard.userData?.basePos as THREE.Vector3 | undefined) ?? new THREE.Vector3(0.256, -0.238, -0.022);
        const bRot = (hipScabbard.userData?.baseRot as THREE.Euler | undefined) ?? new THREE.Euler(0.84, 0.14, 0.26);

        hipScabbard.position.set(
            THREE.MathUtils.lerp(hipScabbard.position.x, THREE.MathUtils.lerp(bPos.x, 0.260, pLeftHilt), smooth),
            THREE.MathUtils.lerp(hipScabbard.position.y, THREE.MathUtils.lerp(bPos.y, -0.295, pLeftHilt), smooth),
            THREE.MathUtils.lerp(hipScabbard.position.z, THREE.MathUtils.lerp(bPos.z, -0.005, pLeftHilt), smooth)
        );
        hipScabbard.rotation.x = THREE.MathUtils.lerp(hipScabbard.rotation.x, THREE.MathUtils.lerp(bRot.x, 0.92, pLeftHilt), smooth);
        hipScabbard.rotation.y = THREE.MathUtils.lerp(hipScabbard.rotation.y, THREE.MathUtils.lerp(bRot.y, 0.12, pLeftHilt), smooth);
        hipScabbard.rotation.z = THREE.MathUtils.lerp(hipScabbard.rotation.z, THREE.MathUtils.lerp(bRot.z, 0.13, pLeftHilt), smooth);
    }

    // 6. Gerak rambut lembut mengikuti napas
    if (playerMesh.hairGroup) {
        const targetHairX = 0.025 + Math.sin(elapsedTime * 1.6) * 0.018;
        playerMesh.hairGroup.rotation.x = THREE.MathUtils.lerp(playerMesh.hairGroup.rotation.x, targetHairX, smooth);
    }
}

/**
 * Mengembalikan sudut putaran visual sementara (radian) untuk Hit 4 tanpa mengubah playerRotationY / kamera.
 */
export function getBernadetteVisualYawOffset(playerMesh: PlayerMeshObjects | null | undefined): number {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return 0;
    if (playerMesh.hunterWeaponMode === 'bow') return 0;
    const rt = runtimeMap.get(playerMesh.group);
    return rt ? rt.visualYawOffset : 0;
}

/**
 * Mengembalikan delta jarak langkah maju (unit) untuk frame ini sesuai timing tiap serangan Hit 1–4.
 * Pada Hit 4, langkah baru terjadi SETELAH putaran badan selesai saat kaki kanan melangkah ke depan.
 */
export function consumeBernadetteCombatStepDelta(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): number {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return 0;
    if (playerMesh.hunterWeaponMode === 'bow') return 0;
    const rt = runtimeMap.get(playerMesh.group);
    if (!rt || rt.state !== 'drawn_combat' || rt.stepTotalDist <= 0) return 0;

    const rawT = THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / Math.max(0.05, rt.duration), 0, 1);
    if (rawT <= rt.stepStartFrac) return 0;

    const span = Math.max(0.05, rt.stepEndFrac - rt.stepStartFrac);
    const u = THREE.MathUtils.clamp((rawT - rt.stepStartFrac) / span, 0, 1);
    // Kurva dorongan cepat lalu mendarat mulus
    const eased = 1.0 - Math.pow(1.0 - u, 2.2);
    const deltaProg = Math.max(0, eased - rt.stepProgressApplied);
    rt.stepProgressApplied = Math.max(rt.stepProgressApplied, eased);
    return deltaProg * rt.stepTotalDist;
}

const runtimeMap = new WeakMap<THREE.Object3D, BernadetteIaidoRuntime>();

function getOrCreateRuntime(playerMesh: PlayerMeshObjects): BernadetteIaidoRuntime {
    let rt = runtimeMap.get(playerMesh.group);
    if (!rt) {
        rt = {
            state: 'sheathed',
            stateStartTime: 0,
            duration: 0.4,
            comboStep: 0,
            lastCombatEndTime: -99,
            chargeRatio: 0,
            chargeReadyFlashed: false,
            sheatheClickTriggered: false,
            isBladeInScabbard: false,
            swingDone: true,
            delayedHitTimeFrac: 1,
            delayedHitFired: true,
            stepStartFrac: 0,
            stepEndFrac: 0.5,
            stepTotalDist: 0,
            stepProgressApplied: 1,
            visualYawOffset: 0,
            footworkEndTime: -99,
        };
        runtimeMap.set(playerMesh.group, rt);
    }
    return rt;
}

function setBladeSocketMode(playerMesh: PlayerMeshObjects, inScabbard: boolean): void {
    const sigWeapon = playerMesh.skinSignatureWeapon;
    if (!sigWeapon) return;
    const cache = getRigCache(playerMesh);

    const handSocket =
        (sigWeapon.userData?.drawnParent as THREE.Object3D | undefined) ||
        playerMesh.rightHand ||
        cache.rightArmPose;
    const hipSocket = cache.hipSwordSocket;
    const rapierPivot = cache.rapierPivot;

    if (inScabbard && hipSocket) {
        if (sigWeapon.parent !== hipSocket) {
            hipSocket.add(sigWeapon);
        }
        sigWeapon.position.set(0, 0, 0);
        sigWeapon.rotation.set(0, 0, 0);
        if (rapierPivot) {
            rapierPivot.rotation.set(0, 0, 0);
        }
    } else if (!inScabbard && handSocket) {
        if (sigWeapon.parent !== handSocket) {
            handSocket.add(sigWeapon);
        }
        const drawnPos = sigWeapon.userData?.drawnPos as THREE.Vector3 | undefined;
        const drawnRot = sigWeapon.userData?.drawnRot as THREE.Euler | undefined;
        if (drawnPos) {
            sigWeapon.position.copy(drawnPos);
        } else {
            sigWeapon.position.set(-0.014, -0.040, 0.032);
        }
        if (drawnRot) {
            sigWeapon.rotation.copy(drawnRot);
        } else {
            sigWeapon.rotation.set(0, 0, 0);
        }
        if (rapierPivot) {
            const pivotDrawnRot = rapierPivot.userData?.drawnRot as THREE.Euler | undefined;
            if (pivotDrawnRot) {
                rapierPivot.rotation.copy(pivotDrawnRot);
            } else {
                rapierPivot.rotation.set(1.26, 0.22, 0.72);
            }
        }
    }
}

export function getBernadetteHiltWorldPos(
    playerMesh: PlayerMeshObjects | null | undefined,
    out = new THREE.Vector3()
): THREE.Vector3 {
    if (!playerMesh) return out;
    const cache = getRigCache(playerMesh);
    const target =
        cache.hipSwordSocket ||
        playerMesh.skinSignatureWeapon ||
        playerMesh.rightHand ||
        playerMesh.group;
    target.updateWorldMatrix(true, false);
    target.getWorldPosition(out);
    return out;
}

// ============================================================================
// 1. TRIGGER AKSI 4-HIT COMBO & IAIDO
// ============================================================================

export function triggerBernadetteBasicSlash(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    onDelayedHit?: () => void
): 0 | 1 | 2 | 3 {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return 0;
    const rt = getOrCreateRuntime(playerMesh);

    const expired = elapsedTime - rt.lastCombatEndTime > COMBO_RESET_WINDOW;
    if (rt.state === 'sheathed' || rt.state === 'sheathing' || expired) {
        rt.comboStep = 0;
    } else {
        rt.comboStep = ((rt.comboStep + 1) % 4) as 0 | 1 | 2 | 3;
    }

    rt.state = 'drawn_combat';
    rt.stateStartTime = elapsedTime;
    rt.chargeRatio = 0;
    rt.chargeReadyFlashed = false;
    rt.sheatheClickTriggered = false;
    rt.isBladeInScabbard = false;
    rt.swingDone = false;
    rt.visualYawOffset = 0;
    rt.stepProgressApplied = 0;

    if (rt.comboStep === 0) {
        // Hit 1: Diagonal Kiri-Bawah -> Atas-Kanan
        rt.duration = 0.36;
        rt.stepStartFrac = 0.08;
        rt.stepEndFrac = 0.62;
        rt.stepTotalDist = 0.55;
        rt.delayedHitTimeFrac = 1;
        rt.delayedHitFired = true;
        rt.onDelayedHitCallback = undefined;
    } else if (rt.comboStep === 1) {
        // Hit 2: Diagonal Atas-Kiri -> Bawah-Kanan
        rt.duration = 0.36;
        rt.stepStartFrac = 0.10;
        rt.stepEndFrac = 0.64;
        rt.stepTotalDist = 0.60;
        rt.delayedHitTimeFrac = 1;
        rt.delayedHitFired = true;
        rt.onDelayedHitCallback = undefined;
    } else if (rt.comboStep === 2) {
        // Hit 3: Tebasan Silang Cepat (2 ayunan: naik + turun)
        rt.duration = 0.44;
        rt.stepStartFrac = 0.06;
        rt.stepEndFrac = 0.72;
        rt.stepTotalDist = 0.75;
        rt.delayedHitTimeFrac = 0.45;
        rt.delayedHitFired = !onDelayedHit;
        rt.onDelayedHitCallback = onDelayedHit;
    } else {
        // Hit 4: Putaran ke Kanan bertumpu kaki kiri -> Langkah kaki kanan + Tebasan Horizontal Kiri->Kanan
        rt.duration = 0.68;
        rt.stepStartFrac = 0.40; // Melangkah maju TEPAT setelah putaran selesai!
        rt.stepEndFrac = 0.68;
        rt.stepTotalDist = 1.05;
        rt.delayedHitTimeFrac = 0.47;
        rt.delayedHitFired = !onDelayedHit;
        rt.onDelayedHitCallback = onDelayedHit;
    }

    rt.lastCombatEndTime = elapsedTime + rt.duration;
    // Waktu pemulihan kaki setelah selesai kombo (khususnya menarik kembali kaki kanan pasca-Hit 4)
    rt.footworkEndTime = rt.lastCombatEndTime + (rt.comboStep === 3 ? 0.38 : 0.24);
    setBladeSocketMode(playerMesh, false);
    return rt.comboStep;
}

export function startBernadetteIaidoCharge(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRuntime(playerMesh);

    rt.state = 'iaido_charge';
    rt.stateStartTime = elapsedTime;
    rt.duration = IAIDO_CHARGE_DURATION;
    rt.chargeRatio = 0;
    rt.chargeReadyFlashed = false;
    rt.isBladeInScabbard = true;
    rt.swingDone = false;
    rt.visualYawOffset = 0;
    rt.stepTotalDist = 0;
    rt.onDelayedHitCallback = undefined;
    setBladeSocketMode(playerMesh, true);
}

export function getBernadetteIaidoChargeRatio(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): number {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return 0;
    const rt = runtimeMap.get(playerMesh.group);
    if (!rt || rt.state !== 'iaido_charge') return 0;
    return THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / IAIDO_CHARGE_DURATION, 0, 1);
}

export function cancelBernadetteIaidoCharge(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRuntime(playerMesh);
    if (rt.state === 'iaido_charge') {
        rt.state = 'sheathed';
        rt.stateStartTime = elapsedTime;
        rt.chargeRatio = 0;
        rt.chargeReadyFlashed = false;
        rt.isBladeInScabbard = true;
        rt.swingDone = true;
        rt.visualYawOffset = 0;
        setBladeSocketMode(playerMesh, true);
    }
}

export function triggerBernadetteBlinkSlashFinish(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    onSheatheClick?: () => void
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRuntime(playerMesh);

    rt.state = 'iaido_blink_finish';
    rt.stateStartTime = elapsedTime;
    rt.duration = 0.64;
    rt.chargeRatio = 0;
    rt.sheatheClickTriggered = false;
    rt.onSheatheClickCallback = onSheatheClick;
    rt.isBladeInScabbard = false;
    rt.swingDone = false;
    rt.visualYawOffset = 0;
    rt.stepTotalDist = 0;
    rt.onDelayedHitCallback = undefined;
    setBladeSocketMode(playerMesh, false);
}

// ============================================================================
// 2. STATE MACHINE & SOCKET ASTRAL REVOLVER (TIDAK DIUBAH MEKANIKNYA)
// ============================================================================

const _hiltPosScratch = new THREE.Vector3();
const _muzzlePosScratch = new THREE.Vector3();
const _muzzleQuatScratch = new THREE.Quaternion();

const REVOLVER_CHARGE_DUST_COUNT = 24;

interface BernadetteRevolverRuntime {
    state: BernadetteRevolverState;
    stateStartTime: number;
    duration: number;
    isRevolverInHand: boolean;
    drawSoundPlayed: boolean;
    isCharging: boolean;
    chargeStartTime: number;
    chargeRatio: number;
    maxChargeNotified: boolean;
    recoilRad: number;
    recoilDone: boolean;
    lastActionEndTime: number;
    pendingQuickShot: (() => void) | null;
    chargeVfxGroup: THREE.Group | null;
    chargeContractRing: THREE.Mesh | null;
    chargeInnerRing: THREE.Mesh | null;
    chargeMaxHalo: THREE.Mesh | null;
    chargeDustPoints: THREE.Points | null;
    chargeDustSeeds: Float32Array | null;
}

const revolverRuntimeMap = new WeakMap<THREE.Object3D, BernadetteRevolverRuntime>();

function getOrCreateRevolverRuntime(playerMesh: PlayerMeshObjects): BernadetteRevolverRuntime {
    let rt = revolverRuntimeMap.get(playerMesh.group);
    if (!rt) {
        rt = {
            state: 'holstered',
            stateStartTime: 0,
            duration: REVOLVER_DRAW_DURATION,
            isRevolverInHand: false,
            drawSoundPlayed: false,
            isCharging: false,
            chargeStartTime: 0,
            chargeRatio: 0,
            maxChargeNotified: false,
            recoilRad: 0.56,
            recoilDone: true,
            lastActionEndTime: -99,
            pendingQuickShot: null,
            chargeVfxGroup: null,
            chargeContractRing: null,
            chargeInnerRing: null,
            chargeMaxHalo: null,
            chargeDustPoints: null,
            chargeDustSeeds: null,
        };
        revolverRuntimeMap.set(playerMesh.group, rt);
    }
    return rt;
}

function setRevolverSocketMode(playerMesh: PlayerMeshObjects, inHand: boolean): void {
    const cache = getRigCache(playerMesh);
    const revolver = cache.revolver;
    if (!revolver) return;

    const handSocket = cache.revolverHandSocket;
    const holsterSocket = cache.revolverHolsterSocket;

    if (inHand && handSocket) {
        if (revolver.parent !== handSocket) {
            handSocket.add(revolver);
        }
        revolver.position.set(0, 0, 0);
        revolver.rotation.set(0, 0, 0);
    } else if (!inHand && holsterSocket) {
        if (revolver.parent !== holsterSocket) {
            holsterSocket.add(revolver);
        }
        revolver.position.set(0, 0, 0);
        revolver.rotation.set(0, 0, 0);
    }
}

export function ensureBernadetteRevolverInHand(
    playerMesh: PlayerMeshObjects | null | undefined
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRevolverRuntime(playerMesh);
    rt.isRevolverInHand = true;
    setRevolverSocketMode(playerMesh, true);
}

export function getBernadetteRevolverMuzzleWorldPos(
    playerMesh: PlayerMeshObjects | null | undefined,
    out = new THREE.Vector3()
): THREE.Vector3 {
    if (!playerMesh) return out;
    const cache = getRigCache(playerMesh);
    const muzzle =
        cache.revolverMuzzleSocket ||
        cache.revolver ||
        playerMesh.rightHand ||
        playerMesh.group;
    playerMesh.group.updateMatrixWorld(true);
    muzzle.getWorldPosition(out);
    return out;
}

function cleanupRevolverChargeVfx(rt: BernadetteRevolverRuntime): void {
    if (rt.chargeVfxGroup) {
        rt.chargeVfxGroup.parent?.remove(rt.chargeVfxGroup);
        disposeObject3D(rt.chargeVfxGroup);
        rt.chargeVfxGroup = null;
        rt.chargeContractRing = null;
        rt.chargeInnerRing = null;
        rt.chargeMaxHalo = null;
        rt.chargeDustPoints = null;
    }
}

function ensureRevolverChargeVfx(rt: BernadetteRevolverRuntime, scene: THREE.Scene): void {
    if (rt.chargeVfxGroup && rt.chargeVfxGroup.parent === scene) return;
    cleanupRevolverChargeVfx(rt);

    const group = new THREE.Group();
    group.name = 'BernadetteRevolverChargeVfx';

    const ringGoldMat = new THREE.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const ringSapphireMat = new THREE.MeshBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });

    const contractRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 24), ringGoldMat);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.10, 0.145, 18), ringSapphireMat);
    const maxHalo = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 24), haloMat);
    maxHalo.visible = false;

    const dustPos = new Float32Array(REVOLVER_CHARGE_DUST_COUNT * 3);
    const dustCol = new Float32Array(REVOLVER_CHARGE_DUST_COUNT * 3);
    const seeds = new Float32Array(REVOLVER_CHARGE_DUST_COUNT * 4);
    for (let i = 0; i < REVOLVER_CHARGE_DUST_COUNT; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * Math.PI * 0.9;
        const speed = 0.75 + Math.random() * 0.9;
        const phase = Math.random();
        seeds[i * 4 + 0] = theta;
        seeds[i * 4 + 1] = phi;
        seeds[i * 4 + 2] = speed;
        seeds[i * 4 + 3] = phase;
        const isGold = i % 2 === 0;
        dustCol[i * 3 + 0] = isGold ? 1.0 : 0.45;
        dustCol[i * 3 + 1] = isGold ? 0.90 : 0.75;
        dustCol[i * 3 + 2] = isGold ? 0.52 : 1.0;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dustMat = new THREE.PointsMaterial({
        size: 0.075,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;

    group.add(contractRing, innerRing, maxHalo, dustPoints);
    scene.add(group);

    rt.chargeVfxGroup = group;
    rt.chargeContractRing = contractRing;
    rt.chargeInnerRing = innerRing;
    rt.chargeMaxHalo = maxHalo;
    rt.chargeDustPoints = dustPoints;
    rt.chargeDustSeeds = seeds;
}

export function triggerBernadetteRevolverTap(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    onDrawCompleteFire: () => void
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRevolverRuntime(playerMesh);

    if (rt.state === 'holstered' || rt.state === 'holstering' || !rt.isRevolverInHand) {
        rt.state = 'drawing';
        rt.stateStartTime = elapsedTime;
        rt.duration = REVOLVER_DRAW_DURATION;
        rt.drawSoundPlayed = false;
        rt.isCharging = false;
        rt.chargeRatio = 0;
        rt.recoilDone = false;
        rt.pendingQuickShot = onDrawCompleteFire;
    } else {
        rt.pendingQuickShot = null;
        onDrawCompleteFire();
    }
}

export function startBernadetteRevolverAimCharge(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRevolverRuntime(playerMesh);

    rt.isCharging = true;
    rt.maxChargeNotified = false;
    rt.pendingQuickShot = null;
    rt.recoilDone = false;
    rt.lastActionEndTime = elapsedTime + 1.0;

    if (!rt.isRevolverInHand || rt.state === 'holstered' || rt.state === 'holstering') {
        rt.state = 'drawing';
        rt.stateStartTime = elapsedTime;
        rt.duration = REVOLVER_DRAW_DURATION;
        rt.drawSoundPlayed = false;
        rt.chargeStartTime = elapsedTime + REVOLVER_DRAW_DURATION * 0.7;
        rt.chargeRatio = 0;
    } else {
        rt.state = 'aiming_charge';
        rt.stateStartTime = elapsedTime;
        rt.chargeStartTime = elapsedTime;
        rt.chargeRatio = 0;
    }
}

export function getBernadetteRevolverChargeRatio(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): number {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return 0;
    const rt = revolverRuntimeMap.get(playerMesh.group);
    if (!rt || !rt.isCharging) return 0;
    if (elapsedTime < rt.chargeStartTime) return 0;
    return THREE.MathUtils.clamp(
        (elapsedTime - rt.chargeStartTime) / REVOLVER_MAX_CHARGE_TIME,
        0,
        1
    );
}

export function triggerBernadetteRevolverRecoil(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    chargeRatio: number,
    keepChargingAfterRecoil: boolean
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRevolverRuntime(playerMesh);
    const clampedRatio = THREE.MathUtils.clamp(chargeRatio, 0, 1);

    rt.isRevolverInHand = true;
    setRevolverSocketMode(playerMesh, true);
    rt.recoilRad = THREE.MathUtils.lerp(0.56, 0.84, clampedRatio);
    rt.state = keepChargingAfterRecoil ? 'recoil_recover' : 'firing_quick';
    rt.stateStartTime = elapsedTime;
    rt.duration = THREE.MathUtils.lerp(0.28, 0.34, clampedRatio);
    rt.lastActionEndTime = elapsedTime + rt.duration;
    rt.recoilDone = false;
    rt.pendingQuickShot = null;

    if (keepChargingAfterRecoil) {
        rt.isCharging = true;
        rt.chargeStartTime = elapsedTime;
        rt.chargeRatio = 0;
        rt.maxChargeNotified = false;
    } else {
        rt.isCharging = false;
        rt.chargeRatio = 0;
        rt.maxChargeNotified = false;
        cleanupRevolverChargeVfx(rt);
    }
}

export function releaseBernadetteRevolverAim(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = getOrCreateRevolverRuntime(playerMesh);
    rt.isCharging = false;
    rt.chargeRatio = 0;
    rt.maxChargeNotified = false;
    cleanupRevolverChargeVfx(rt);

    if (rt.state === 'aiming_charge' || rt.state === 'drawing') {
        rt.state = 'recoil_recover';
        rt.stateStartTime = elapsedTime;
        rt.duration = 0.16;
        rt.recoilRad = 0;
        rt.recoilDone = true;
        rt.lastActionEndTime = elapsedTime;
    }
}

export function forceHolsterBernadetteRevolver(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    immediate = false
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;
    const rt = revolverRuntimeMap.get(playerMesh.group);
    if (!rt) return;

    rt.isCharging = false;
    rt.chargeRatio = 0;
    rt.maxChargeNotified = false;
    rt.recoilDone = true;
    rt.pendingQuickShot = null;
    cleanupRevolverChargeVfx(rt);

    if (immediate || rt.state === 'holstered') {
        rt.state = 'holstered';
        rt.isRevolverInHand = false;
        setRevolverSocketMode(playerMesh, false);
    } else if (rt.state !== 'holstering') {
        rt.state = 'holstering';
        rt.stateStartTime = elapsedTime;
        rt.duration = REVOLVER_HOLSTER_DURATION;
    }
}

function updateBernadetteRevolverPose(
    playerMesh: PlayerMeshObjects,
    elapsedTime: number,
    scene?: THREE.Scene
): void {
    const cache = getRigCache(playerMesh);
    const { rightArmPose, leftArmPose, rightForearm, leftForearm } = cache;
    const body = playerMesh.body;
    if (!rightArmPose || !leftArmPose) return;

    const swordRt = getOrCreateRuntime(playerMesh);
    if (!swordRt.isBladeInScabbard || swordRt.state !== 'sheathed') {
        swordRt.state = 'sheathed';
        swordRt.swingDone = true;
        swordRt.visualYawOffset = 0;
        swordRt.isBladeInScabbard = true;
        setBladeSocketMode(playerMesh, true);
    }

    const rt = getOrCreateRevolverRuntime(playerMesh);
    if (elapsedTime < rt.stateStartTime) rt.stateStartTime = elapsedTime;

    const locoActive = Boolean(playerMesh.group.userData?.bernadetteLocomotionActive);
    const isMoving = Boolean(playerMesh.group.userData?.bernadetteIsMoving);
    const isSprinting = Boolean(playerMesh.group.userData?.bernadetteIsSprinting);

    const idleRightX = -0.08;
    const idleRightZ = -0.18;
    const idleLeftX = -0.06;
    const idleLeftZ = 0.20;
    const aimRightX = -1.29;
    const aimRightZ = 0.04;
    const holsterReachX = 0.28;
    const holsterReachZ = -0.22;

    if (rt.state === 'holstered') {
        rt.recoilDone = true;
        if (rt.isRevolverInHand) {
            rt.isRevolverInHand = false;
            setRevolverSocketMode(playerMesh, false);
        }
        cleanupRevolverChargeVfx(rt);
        if (!locoActive) {
            rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, idleRightX, 0.18);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, idleRightZ, 0.18);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, idleLeftX, 0.18);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, idleLeftZ, 0.18);
        }
        return;
    }

    const lockRightArmOnly = () => {
        playerMesh.rightArm?.rotation.set(0, 0, 0);
        rightArmPose.rotation.y = THREE.MathUtils.lerp(rightArmPose.rotation.y, 0, 0.35);
        if (rightForearm) {
            rightForearm.rotation.x = THREE.MathUtils.lerp(rightForearm.rotation.x, -0.28, 0.38);
            rightForearm.rotation.z = THREE.MathUtils.lerp(rightForearm.rotation.z, -0.06, 0.38);
        }
    };

    const lockBothArmsForCombat = () => {
        lockRightArmOnly();
        playerMesh.leftArm?.rotation.set(0, 0, 0);
        leftArmPose.rotation.y = THREE.MathUtils.lerp(leftArmPose.rotation.y, 0, 0.35);
        if (leftForearm) {
            leftForearm.rotation.x = THREE.MathUtils.lerp(leftForearm.rotation.x, -0.18, 0.35);
            leftForearm.rotation.z = THREE.MathUtils.lerp(leftForearm.rotation.z, 0.04, 0.35);
        }
    };

    if (rt.state === 'drawing') {
        lockBothArmsForCombat();
        const rawT = THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / Math.max(0.05, rt.duration), 0, 1);
        if (rawT < 0.45) {
            const t1 = rawT / 0.45;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(idleRightX, holsterReachX, t1);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(idleRightZ, holsterReachZ, t1);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(idleLeftX, -0.18, t1);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(idleLeftZ, 0.30, t1);
        } else {
            if (!rt.isRevolverInHand) {
                rt.isRevolverInHand = true;
                setRevolverSocketMode(playerMesh, true);
            }
            if (!rt.drawSoundPlayed) {
                rt.drawSoundPlayed = true;
                soundManager.playRevolverDraw();
            }
            const t2 = (rawT - 0.45) / 0.55;
            const easeOut = 1.0 - Math.pow(1.0 - t2, 2.2);
            rightArmPose.rotation.x = THREE.MathUtils.lerp(holsterReachX, aimRightX, easeOut);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(holsterReachZ, aimRightZ, easeOut);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.18, -0.24, easeOut);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(0.30, 0.28, easeOut);
        }

        if (rawT >= 1.0) {
            rt.lastActionEndTime = elapsedTime;
            if (rt.pendingQuickShot) {
                const fireCb = rt.pendingQuickShot;
                rt.pendingQuickShot = null;
                fireCb();
            } else if (rt.isCharging) {
                rt.state = 'aiming_charge';
                rt.stateStartTime = elapsedTime;
            } else {
                rt.state = 'recoil_recover';
                rt.stateStartTime = elapsedTime;
                rt.duration = 0.20;
                rt.recoilRad = 0;
                rt.recoilDone = true;
            }
        }
    } else if (rt.state === 'holstering') {
        rt.recoilDone = true;
        lockRightArmOnly();
        const rawT = THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / Math.max(0.05, rt.duration), 0, 1);
        if (rawT < 0.62) {
            const tIn = rawT / 0.62;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(aimRightX * 0.72, holsterReachX, tIn);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.04, holsterReachZ, tIn);
            if (!isMoving) {
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.20, idleLeftX, tIn);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.28, idleLeftZ, tIn);
            }
            if (tIn >= 0.85 && rt.isRevolverInHand) {
                rt.isRevolverInHand = false;
                setRevolverSocketMode(playerMesh, false);
                soundManager.playRevolverDraw();
            }
        } else {
            if (rt.isRevolverInHand) {
                rt.isRevolverInHand = false;
                setRevolverSocketMode(playerMesh, false);
            }
            const tOut = (rawT - 0.62) / 0.38;
            if (!isMoving) {
                rightArmPose.rotation.x = THREE.MathUtils.lerp(holsterReachX, idleRightX, tOut);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(holsterReachZ, idleRightZ, tOut);
                if (body && !locoActive) body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, 0, tOut);
            } else {
                rightArmPose.rotation.x = THREE.MathUtils.lerp(holsterReachX, rightArmPose.rotation.x, tOut);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(holsterReachZ, rightArmPose.rotation.z, tOut);
            }
        }
        if (rawT >= 1.0) {
            rt.state = 'holstered';
            if (body && !locoActive) {
                body.rotation.set(0, 0, 0);
            }
        }
    } else if (rt.state === 'aiming_charge') {
        lockBothArmsForCombat();
        const shake = rt.chargeRatio >= 1.0 ? Math.sin(elapsedTime * 48) * 0.012 : 0;
        rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, aimRightX, 0.38) + shake;
        rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, aimRightZ, 0.38);
        leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, -0.26, 0.25);
        leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, 0.32, 0.25);
        if (body) {
            body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0.06, 0.20);
            body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, -0.14, 0.22);
        }
    } else {
        const rawT = THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / Math.max(0.05, rt.duration), 0, 1);
        if (rawT < 1.0 && !rt.recoilDone) {
            lockBothArmsForCombat();
            const kickEnv =
                rawT < 0.16
                    ? rawT / 0.16
                    : Math.pow(Math.max(0, 1.0 - (rawT - 0.16) / 0.84), 1.45);
            const currentKick = rt.recoilRad * kickEnv;
            rightArmPose.rotation.x = aimRightX - currentKick;
            rightArmPose.rotation.z = aimRightZ + currentKick * 0.08;
            leftArmPose.rotation.x = -0.22;
            leftArmPose.rotation.z = 0.28 + currentKick * 0.08;
            if (body) {
                body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -0.04 * kickEnv + 0.04, 0.25);
                body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, -0.12, 0.22);
            }
        } else {
            rt.recoilDone = true;
            if (rt.isCharging) {
                rt.state = 'aiming_charge';
                rt.stateStartTime = elapsedTime;
            } else {
                const holsterDelay = isSprinting ? 0.14 : isMoving ? 0.55 : REVOLVER_AUTO_HOLSTER_DELAY;
                if (elapsedTime - rt.lastActionEndTime >= holsterDelay) {
                    rt.state = 'holstering';
                    rt.stateStartTime = elapsedTime;
                    rt.duration = isSprinting ? 0.22 : REVOLVER_HOLSTER_DURATION;
                } else if (!isMoving) {
                    lockBothArmsForCombat();
                    rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, aimRightX * 0.72, 0.14);
                    rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, -0.04, 0.14);
                    leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, -0.20, 0.14);
                    leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, 0.28, 0.14);
                    if (body && !locoActive) {
                        body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, 0, 0.16);
                        body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, -0.08, 0.16);
                    }
                } else {
                    lockRightArmOnly();
                    rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, aimRightX * 0.65, 0.22);
                    rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, -0.06, 0.22);
                }
            }
        }
    }

    if (rt.isCharging && rt.isRevolverInHand) {
        const ratio =
            elapsedTime >= rt.chargeStartTime
                ? THREE.MathUtils.clamp((elapsedTime - rt.chargeStartTime) / REVOLVER_MAX_CHARGE_TIME, 0, 1)
                : 0;
        rt.chargeRatio = ratio;

        if (ratio >= 1.0 && !rt.maxChargeNotified) {
            rt.maxChargeNotified = true;
            soundManager.playRevolverChargeReady();
            if (scene) {
                getBernadetteRevolverMuzzleWorldPos(playerMesh, _muzzlePosScratch);
                bernadetteVfxManager.spawnRevolverMuzzleFlash(scene, _muzzlePosScratch, 1.0);
            }
        }

        if (scene) {
            ensureRevolverChargeVfx(rt, scene);
            if (rt.chargeVfxGroup && rt.chargeContractRing && rt.chargeInnerRing && rt.chargeMaxHalo) {
                const muzzleObj = cache.revolverMuzzleSocket || cache.revolver || playerMesh.group;
                playerMesh.group.updateMatrixWorld(true);
                muzzleObj.getWorldPosition(_muzzlePosScratch);
                muzzleObj.getWorldQuaternion(_muzzleQuatScratch);
                rt.chargeVfxGroup.position.copy(_muzzlePosScratch);
                rt.chargeVfxGroup.quaternion.copy(_muzzleQuatScratch);

                const ringScale = THREE.MathUtils.lerp(1.45, 0.26, ratio);
                rt.chargeContractRing.scale.setScalar(ringScale);
                rt.chargeContractRing.rotation.z = elapsedTime * 3.4;
                rt.chargeInnerRing.scale.setScalar(THREE.MathUtils.lerp(1.3, 0.22, ratio));
                rt.chargeInnerRing.rotation.z = -elapsedTime * 4.8;

                if (ratio >= 1.0) {
                    rt.chargeMaxHalo.visible = true;
                    const pulse = 0.85 + Math.sin(elapsedTime * 14.0) * 0.22;
                    rt.chargeMaxHalo.scale.setScalar(pulse);
                    (rt.chargeMaxHalo.material as THREE.MeshBasicMaterial).opacity =
                        0.76 + Math.sin(elapsedTime * 14.0) * 0.22;
                } else {
                    rt.chargeMaxHalo.visible = false;
                }

                if (rt.chargeDustPoints && rt.chargeDustSeeds) {
                    const attr = rt.chargeDustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
                    const seeds = rt.chargeDustSeeds;
                    for (let i = 0; i < REVOLVER_CHARGE_DUST_COUNT; i++) {
                        const theta = seeds[i * 4 + 0];
                        const phi = seeds[i * 4 + 1];
                        const speed = seeds[i * 4 + 2];
                        const phase = seeds[i * 4 + 3];
                        const cycle = (elapsedTime * speed + phase) % 1.0;
                        const maxR = THREE.MathUtils.lerp(0.72, 0.36, ratio);
                        const r = (1.0 - cycle) * maxR + 0.02;
                        const spin = theta + cycle * 2.4;
                        attr.setXYZ(
                            i,
                            Math.cos(phi) * Math.cos(spin) * r,
                            Math.sin(phi) * r,
                            Math.cos(phi) * Math.sin(spin) * r
                        );
                    }
                    attr.needsUpdate = true;
                }
            }
        }
    } else {
        cleanupRevolverChargeVfx(rt);
    }
}

// ============================================================================
// 3. HELPER POSE FULL-BODY UNTUK KOMBO 4-HIT MODE PEDANG
// ============================================================================

function applyCombatFeetPose(
    playerMesh: PlayerMeshObjects,
    leftThighX: number,
    leftKneeX: number,
    rightThighX: number,
    rightKneeX: number,
    alpha: number
): void {
    if (playerMesh.leftLeg) {
        playerMesh.leftLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.x, leftThighX, alpha);
    }
    if (playerMesh.leftKnee) {
        playerMesh.leftKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.leftKnee.rotation.x, leftKneeX, alpha);
    }
    if (playerMesh.rightLeg) {
        playerMesh.rightLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.x, rightThighX, alpha);
    }
    if (playerMesh.rightKnee) {
        playerMesh.rightKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.rightKnee.rotation.x, rightKneeX, alpha);
    }
}

function coupleUpperToTorso(
    playerMesh: PlayerMeshObjects,
    leanX: number,
    twistY: number,
    headPitch: number,
    headYaw: number,
    alpha: number
): void {
    const body = playerMesh.body;
    const head = playerMesh.head;
    const baseBodyPos = (body?.userData?.basePos || body?.userData?.defaultPos) as THREE.Vector3 | undefined;
    const bodyBaseY = baseBodyPos?.y ?? 1.29;
    const bodyBaseZ = baseBodyPos?.z ?? 0;

    if (body) {
        if (body.rotation.order !== 'YXZ') body.rotation.reorder('YXZ');
        body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, leanX, alpha);
        body.rotation.y = THREE.MathUtils.lerp(body.rotation.y, twistY, alpha);
        body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, 0, alpha);
    }

    const sinL = Math.sin(leanX);
    const cosL = Math.cos(leanX);
    const sinT = Math.sin(twistY);
    const cosT = Math.cos(twistY);

    const shiftShoulder = (arm: THREE.Object3D | undefined, defX: number, defY: number, defZ: number) => {
        if (!arm) return;
        const base = (arm.userData?.basePos || arm.userData?.defaultPos) as THREE.Vector3 | undefined;
        const sx = base?.x ?? defX;
        const sy = (base?.y ?? defY) - bodyBaseY;
        const sz = (base?.z ?? defZ) - bodyBaseZ;
        const py = sy * cosL - sz * sinL;
        const pz = sy * sinL + sz * cosL;
        const wx = (baseBodyPos?.x ?? 0) + sx * cosT + pz * sinT;
        const wy = bodyBaseY + py;
        const wz = bodyBaseZ - sx * sinT + pz * cosT;
        arm.position.set(
            THREE.MathUtils.lerp(arm.position.x, wx, alpha),
            THREE.MathUtils.lerp(arm.position.y, wy, alpha),
            THREE.MathUtils.lerp(arm.position.z, wz, alpha)
        );
    };
    shiftShoulder(playerMesh.leftArm, 0.226, 1.466, 0.004);
    shiftShoulder(playerMesh.rightArm, -0.226, 1.466, 0.004);

    if (head) {
        const baseHeadPos = (head.userData?.basePos || head.userData?.defaultPos) as THREE.Vector3 | undefined;
        const neckH = (baseHeadPos?.y ?? 1.714) - bodyBaseY;
        const isChild = Boolean(body && head.parent === body);
        if (head.rotation.order !== 'YXZ') head.rotation.reorder('YXZ');
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, isChild ? headPitch - leanX : headPitch, alpha);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, isChild ? headYaw - twistY : headYaw, alpha);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, alpha);
        if (!isChild) {
            const headY = bodyBaseY + neckH * (1 - (1 - cosL) * 0.82);
            const headZ = bodyBaseZ + neckH * sinL * 0.82;
            head.position.set(
                baseHeadPos?.x ?? 0,
                THREE.MathUtils.lerp(head.position.y, headY, alpha),
                THREE.MathUtils.lerp(head.position.z, headZ, alpha)
            );
        }
    }
}

export function updateBernadetteCombatPose(
    playerMesh: PlayerMeshObjects | null | undefined,
    elapsedTime: number,
    scene?: THREE.Scene
): void {
    if (!playerMesh || !isBernadetteSkin(playerMesh.skinId)) return;

    if (playerMesh.hunterWeaponMode === 'bow') {
        updateBernadetteRevolverPose(playerMesh, elapsedTime, scene);
        return;
    }

    const revRt = revolverRuntimeMap.get(playerMesh.group);
    if (revRt && (revRt.isRevolverInHand || revRt.state !== 'holstered')) {
        forceHolsterBernadetteRevolver(playerMesh, elapsedTime, true);
    }

    const cache = getRigCache(playerMesh);
    const { rightArmPose, leftArmPose, rightForearm, leftForearm, rapierPivot } = cache;
    const body = playerMesh.body;

    if (!rightArmPose || !leftArmPose || !rapierPivot) return;

    const rt = getOrCreateRuntime(playerMesh);
    if (elapsedTime < rt.stateStartTime) rt.stateStartTime = elapsedTime;

    const locoActive = Boolean(playerMesh.group.userData?.bernadetteLocomotionActive);
    const isMoving = Boolean(playerMesh.group.userData?.bernadetteIsMoving);
    const isSprinting = Boolean(playerMesh.group.userData?.bernadetteIsSprinting);

    const idleRightX = -0.08;
    const idleRightZ = -0.18;
    const idleLeftX = -0.06;
    const idleLeftZ = 0.20;
    // Posisi standby pedang tetap dipertahankan persis seperti sebelumnya
    const defRapierX = 1.26;
    const defRapierY = 0.22;
    const defRapierZ = 0.72;

    // --- A. STATE: SHEATHED ---
    // --- A. STATE: SHEATHED ---
    if (rt.state === 'sheathed') {
        rt.swingDone = true;
        rt.visualYawOffset = 0;
        if (!rt.isBladeInScabbard) {
            rt.isBladeInScabbard = true;
            setBladeSocketMode(playerMesh, true);
        }
        const isRoleSelectPreview = !playerMesh.group.userData?.bernadetteIsGameplayMesh;
        if (isRoleSelectPreview) {
            const prevT = previewLastElapsedMap.get(playerMesh.group) ?? elapsedTime - 0.016;
            const previewDt = Math.max(0.001, Math.min(0.05, elapsedTime - prevT));
            previewLastElapsedMap.set(playerMesh.group, elapsedTime);
            applyBernadetteSignatureIdlePose(playerMesh, elapsedTime, 99, previewDt, true);
        } else if (!locoActive) {
            rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, idleRightX, 0.18);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, idleRightZ, 0.18);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, idleLeftX, 0.18);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, idleLeftZ, 0.18);
        }
        return;
    }
    const lockRightArm = (rElbow = -0.28) => {
        playerMesh.rightArm?.rotation.set(0, 0, 0);
        if (rightArmPose.rotation.order !== 'YXZ') rightArmPose.rotation.reorder('YXZ');
        rightArmPose.rotation.y = THREE.MathUtils.lerp(rightArmPose.rotation.y, 0, 0.35);
        if (rightForearm) {
            rightForearm.rotation.x = THREE.MathUtils.lerp(rightForearm.rotation.x, rElbow, 0.45);
            rightForearm.rotation.z = THREE.MathUtils.lerp(rightForearm.rotation.z, -0.04, 0.45);
        }
    };

    const lockOuterArms = (rElbow = -0.28, lElbow = -0.18) => {
        lockRightArm(rElbow);
        playerMesh.leftArm?.rotation.set(0, 0, 0);
        if (leftArmPose.rotation.order !== 'YXZ') leftArmPose.rotation.reorder('YXZ');
        leftArmPose.rotation.y = THREE.MathUtils.lerp(leftArmPose.rotation.y, 0, 0.35);
        if (leftForearm) {
            leftForearm.rotation.x = THREE.MathUtils.lerp(leftForearm.rotation.x, lElbow, 0.38);
            leftForearm.rotation.z = THREE.MathUtils.lerp(leftForearm.rotation.z, 0.04, 0.38);
        }
    };

    // --- B. STATE: IAIDO CHARGE ---
    // --- B. STATE: IAIDO CHARGE ---
    if (rt.state === 'iaido_charge') {
        rt.visualYawOffset = 0;
        playerMesh.rightArm?.rotation.set(0, 0, 0);
        playerMesh.leftArm?.rotation.set(0, 0, 0);
        if (rightArmPose.rotation.order !== 'YXZ') rightArmPose.rotation.reorder('YXZ');
        if (leftArmPose.rotation.order !== 'YXZ') leftArmPose.rotation.reorder('YXZ');

        const ratio = THREE.MathUtils.clamp((elapsedTime - rt.stateStartTime) / IAIDO_CHARGE_DURATION, 0, 1);
        rt.chargeRatio = ratio;

        const stanceLerp = Math.min(1, ratio * 3.8);
        const microShake = ratio >= 1.0 ? Math.sin(elapsedTime * 55) * 0.014 : 0;

        // Putar torso sedikit ke kiri (+0.20 rad) agar bahu kanan maju alami menjangkau gagang tanpa menembus dada
        coupleUpperToTorso(playerMesh, 0.22 * stanceLerp, 0.20 * stanceLerp, 0.04, 0, 0.34);

        // Tangan kanan: siku tetap di depan perut, lengan bawah menekuk ke pinggul kiri menggenggam gagang pedang
        rightArmPose.rotation.x = THREE.MathUtils.lerp(idleRightX, -0.34, stanceLerp) + microShake;
        rightArmPose.rotation.y = THREE.MathUtils.lerp(0, 0.35, stanceLerp);
        rightArmPose.rotation.z = THREE.MathUtils.lerp(idleRightZ, 0.34, stanceLerp);
        if (rightForearm) {
            rightForearm.rotation.x = THREE.MathUtils.lerp(rightForearm.rotation.x, 0.04, 0.38);
            rightForearm.rotation.z = THREE.MathUtils.lerp(rightForearm.rotation.z, 0.68, 0.38);
        }

        // Tangan kiri: ditarik sedikit ke belakang lalu siku menekuk tepat menahan mulut sarung di pinggul kiri
        leftArmPose.rotation.x = THREE.MathUtils.lerp(idleLeftX, 0.18, stanceLerp);
        leftArmPose.rotation.y = THREE.MathUtils.lerp(0, -0.12, stanceLerp);
        leftArmPose.rotation.z = THREE.MathUtils.lerp(idleLeftZ, 0.16, stanceLerp);
        if (leftForearm) {
            leftForearm.rotation.x = THREE.MathUtils.lerp(leftForearm.rotation.x, -0.46, 0.38);
            leftForearm.rotation.z = THREE.MathUtils.lerp(leftForearm.rotation.z, -0.22, 0.38);
        }

        // Kuda-kuda rendah siap melesat (kaki kiri menopang depan, kaki kanan siap mendorong)
        if (!isMoving) {
            applyCombatFeetPose(
                playerMesh,
                -0.42 * stanceLerp,
                0.48 * stanceLerp,
                0.36 * stanceLerp,
                0.34 * stanceLerp,
                0.32
            );
        }

        if (ratio >= 1.0 && !rt.chargeReadyFlashed) {
            rt.chargeReadyFlashed = true;
            soundManager.playBladeSheatheClick();
            if (scene) {
                getBernadetteHiltWorldPos(playerMesh, _hiltPosScratch);
                bernadetteVfxManager.spawnHiltGlint(scene, _hiltPosScratch, true);
            }
        }
        return;
    }

    // --- C. STATE: IAIDO BLINK FINISH ---
    if (rt.state === 'iaido_blink_finish') {
        rt.visualYawOffset = 0;
        lockOuterArms(-0.12, -0.24);
        const rawT = (elapsedTime - rt.stateStartTime) / rt.duration;
        if (rawT >= 1.0) {
            rt.state = 'sheathed';
            rt.swingDone = true;
            rt.isBladeInScabbard = true;
            setBladeSocketMode(playerMesh, true);
            if (!locoActive) {
                body.rotation.set(0, 0, 0);
            }
            return;
        }

        if (rawT < 0.34) {
            const t1 = rawT / 0.34;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(-1.22, -0.52, t1);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(-1.18, -0.78, t1);
            // Lurus sejajar lengan saat mendarat dari Blink Slash
            rapierPivot.rotation.set(3.04, 0, 0);
            leftArmPose.rotation.x = -0.35;
            leftArmPose.rotation.z = 0.28;
            coupleUpperToTorso(
                playerMesh,
                THREE.MathUtils.lerp(0.24, 0.10, t1),
                THREE.MathUtils.lerp(-0.52, -0.30, t1),
                0.04,
                0,
                0.38
            );
            if (!isMoving) {
                applyCombatFeetPose(playerMesh, 0.32, 0.20, -0.42, 0.36, 0.30);
            }
        } else if (rawT < 0.72) {
            const t2 = (rawT - 0.34) / 0.38;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.52, -0.74, t2);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.78, 0.68, t2);
            if (!rt.sheatheClickTriggered) {
                rapierPivot.rotation.set(
                    THREE.MathUtils.lerp(2.60, 0.40, t2),
                    0.1,
                    THREE.MathUtils.lerp(0, 0.92, t2)
                );
            }
            leftArmPose.rotation.x = -0.42;
            leftArmPose.rotation.z = -0.15;
            coupleUpperToTorso(
                playerMesh,
                THREE.MathUtils.lerp(0.10, 0.04, t2),
                THREE.MathUtils.lerp(-0.30, 0.20, t2),
                0.02,
                0,
                0.32
            );
            if (!isMoving) {
                applyCombatFeetPose(playerMesh, -0.03, 0.05, 0.03, 0.05, 0.18);
            }

            if (t2 >= 0.84 && !rt.sheatheClickTriggered) {
                rt.sheatheClickTriggered = true;
                rt.isBladeInScabbard = true;
                setBladeSocketMode(playerMesh, true);
                soundManager.playBladeSheatheClick();
                if (scene) {
                    getBernadetteHiltWorldPos(playerMesh, _hiltPosScratch);
                    bernadetteVfxManager.spawnHiltGlint(scene, _hiltPosScratch, false);
                }
                rt.onSheatheClickCallback?.();
                rt.onSheatheClickCallback = undefined;
            }
        } else {
            const t3 = (rawT - 0.72) / 0.28;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.74, idleRightX, t3);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(0.68, idleRightZ, t3);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.42, idleLeftX, t3);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(-0.15, idleLeftZ, t3);
            coupleUpperToTorso(playerMesh, THREE.MathUtils.lerp(0.04, 0, t3), THREE.MathUtils.lerp(0.20, 0, t3), 0, 0, 0.32);
        }
        return;
    }

    // --- D. STATE: SHEATHING ---
    if (rt.state === 'sheathing') {
        rt.swingDone = true;
        rt.visualYawOffset = 0;
        const rawT = (elapsedTime - rt.stateStartTime) / rt.duration;
        if (rawT >= 1.0) {
            rt.state = 'sheathed';
            rt.comboStep = 0;
            rt.isBladeInScabbard = true;
            setBladeSocketMode(playerMesh, true);
            if (!locoActive) {
                body.rotation.set(0, 0, 0);
            }
            return;
        }

        if (rawT < 0.65) {
            lockOuterArms();
            const tIn = rawT / 0.65;
            rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.48, -0.74, tIn);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.34, 0.68, tIn);
            if (!rt.sheatheClickTriggered) {
                rapierPivot.rotation.set(
                    THREE.MathUtils.lerp(defRapierX, 0.40, tIn),
                    defRapierY,
                    THREE.MathUtils.lerp(defRapierZ, 0.92, tIn)
                );
            }
            leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.22, -0.40, tIn);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(0.28, -0.14, tIn);
            if (!isMoving) {
                coupleUpperToTorso(playerMesh, THREE.MathUtils.lerp(0.04, 0.02, tIn), THREE.MathUtils.lerp(-0.12, 0.18, tIn), 0, 0, 0.26);
            }

            if (tIn >= 0.88 && !rt.sheatheClickTriggered) {
                rt.sheatheClickTriggered = true;
                rt.isBladeInScabbard = true;
                setBladeSocketMode(playerMesh, true);
                soundManager.playBladeSheatheClick();
                if (scene) {
                    getBernadetteHiltWorldPos(playerMesh, _hiltPosScratch);
                    bernadetteVfxManager.spawnHiltGlint(scene, _hiltPosScratch, false);
                }
            }
        } else {
            const tOut = (rawT - 0.65) / 0.35;
            if (!isMoving) {
                lockOuterArms();
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.72, idleRightX, tOut);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.66, idleRightZ, tOut);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.38, idleLeftX, tOut);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(-0.14, idleLeftZ, tOut);
                coupleUpperToTorso(playerMesh, 0, THREE.MathUtils.lerp(0.18, 0, tOut), 0, 0, 0.28);
            } else {
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.72, rightArmPose.rotation.x, tOut);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.66, rightArmPose.rotation.z, tOut);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.38, leftArmPose.rotation.x, tOut);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(-0.14, leftArmPose.rotation.z, tOut);
            }
        }
        return;
    }

    // --- E. STATE: DRAWN COMBAT (KOMBO 4-HIT — PEDANG LURUS SEJAJAR LENGAN MENGIKUTI TEBASAN) ---
    const rawT = (elapsedTime - rt.stateStartTime) / Math.max(0.05, rt.duration);

    if (!rt.delayedHitFired && rawT >= rt.delayedHitTimeFrac) {
        rt.delayedHitFired = true;
        const cb = rt.onDelayedHitCallback;
        rt.onDelayedHitCallback = undefined;
        cb?.();
    }

    if (rawT < 1.0) {
        rt.swingDone = false;

        if (rt.comboStep === 0) {
            // === HIT 1: Diagonal Kiri-Bawah -> Atas-Kanan ===
            rt.visualYawOffset = 0;
            if (rawT < 0.20) {
                const w = rawT / 0.20;
                lockOuterArms(THREE.MathUtils.lerp(-0.24, -0.28, w), -0.22);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.46, -0.62, w);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.20, 0.64, w);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(idleLeftX, 0.14, w);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(idleLeftZ, 0.34, w);
                rapierPivot.rotation.set(THREE.MathUtils.lerp(defRapierX, 2.82, w), 0, THREE.MathUtils.lerp(defRapierZ, 0, w));
                coupleUpperToTorso(playerMesh, THREE.MathUtils.lerp(0.04, 0.12, w), THREE.MathUtils.lerp(0, 0.36, w), 0.02, 0, 0.45);
                if (!isMoving) applyCombatFeetPose(playerMesh, -0.18, 0.16, 0.14, 0.12, 0.35);
            } else {
                const s = Math.min(1, (rawT - 0.20) / 0.50);
                const ease = 1.0 - Math.pow(1.0 - s, 2.4);
                lockOuterArms(THREE.MathUtils.lerp(-0.28, -0.14, ease), -0.20);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.62, -2.05, ease);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.64, -0.58, ease);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(0.14, 0.24, ease);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.34, 0.50, ease);
                // Bilah lurus mengikuti lengan diagonal naik dari kiri-bawah ke atas-kanan
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.82, 2.98, ease), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.12, 0.05, ease),
                    THREE.MathUtils.lerp(0.36, -0.38, ease),
                    0.02,
                    0,
                    0.45
                );
                if (!isMoving) {
                    applyCombatFeetPose(
                        playerMesh,
                        THREE.MathUtils.lerp(-0.18, -0.36, ease),
                        THREE.MathUtils.lerp(0.16, 0.26, ease),
                        THREE.MathUtils.lerp(0.14, 0.24, ease),
                        THREE.MathUtils.lerp(0.12, 0.14, ease),
                        0.40
                    );
                }
            }
        } else if (rt.comboStep === 1) {
            // === HIT 2: Diagonal Atas-Kiri -> Bawah-Kanan ===
            rt.visualYawOffset = 0;
            if (rawT < 0.22) {
                const w = rawT / 0.22;
                lockOuterArms(THREE.MathUtils.lerp(-0.18, -0.26, w), -0.24);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-1.95, -2.12, w);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.42, 0.52, w);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(0.10, -0.22, w);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.42, 0.32, w);
                rapierPivot.rotation.set(2.82, 0, 0);
                coupleUpperToTorso(playerMesh, THREE.MathUtils.lerp(0.04, -0.05, w), THREE.MathUtils.lerp(-0.20, 0.38, w), 0.02, 0, 0.48);
                if (!isMoving) applyCombatFeetPose(playerMesh, -0.18, 0.14, 0.10, 0.16, 0.35);
            } else {
                const s = Math.min(1, (rawT - 0.22) / 0.50);
                const ease = 1.0 - Math.pow(1.0 - s, 2.4);
                lockOuterArms(THREE.MathUtils.lerp(-0.26, -0.14, ease), -0.22);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-2.12, -0.52, ease);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.52, -0.62, ease);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.22, 0.28, ease);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.32, 0.54, ease);
                // Bilah lurus mengikuti lengan menebas turun ke bawah-kanan
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.82, 2.96, ease), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(-0.05, 0.16, ease),
                    THREE.MathUtils.lerp(0.38, -0.42, ease),
                    0.03,
                    0,
                    0.48
                );
                if (!isMoving) {
                    applyCombatFeetPose(
                        playerMesh,
                        THREE.MathUtils.lerp(-0.18, 0.24, ease),
                        THREE.MathUtils.lerp(0.14, 0.14, ease),
                        THREE.MathUtils.lerp(0.10, -0.38, ease),
                        THREE.MathUtils.lerp(0.16, 0.28, ease),
                        0.40
                    );
                }
            }
        } else if (rt.comboStep === 2) {
            // === HIT 3: Gabungan Silang Cepat (Naik Kiri-Bawah->Atas-Kanan + Turun Atas-Kiri->Bawah-Kanan) ===
            rt.visualYawOffset = 0;
            if (rawT < 0.44) {
                const s1 = rawT / 0.44;
                const ease1 = 1.0 - Math.pow(1.0 - s1, 2.2);
                lockOuterArms(THREE.MathUtils.lerp(-0.28, -0.14, ease1), -0.26);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.62, -2.02, ease1);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.60, -0.56, ease1);
                leftArmPose.rotation.x = 0.20;
                leftArmPose.rotation.z = 0.48;
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.82, 2.98, ease1), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.14, 0.08, ease1),
                    THREE.MathUtils.lerp(0.32, -0.34, ease1),
                    0.02,
                    0,
                    0.52
                );
                if (!isMoving) applyCombatFeetPose(playerMesh, -0.38, 0.30, 0.24, 0.18, 0.40);
            } else {
                const s2 = Math.min(1, (rawT - 0.44) / 0.44);
                const ease2 = 1.0 - Math.pow(1.0 - s2, 2.3);
                lockOuterArms(THREE.MathUtils.lerp(-0.26, -0.14, ease2), -0.24);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-2.08, -0.50, ease2);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.48, -0.62, ease2);
                leftArmPose.rotation.x = 0.26;
                leftArmPose.rotation.z = 0.56;
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.82, 2.96, ease2), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.06, 0.18, ease2),
                    THREE.MathUtils.lerp(0.30, -0.44, ease2),
                    0.03,
                    0,
                    0.52
                );
                if (!isMoving) applyCombatFeetPose(playerMesh, 0.22, 0.18, -0.40, 0.34, 0.42);
            }
        } else {
            // === HIT 4: Samping Kiri Kepala -> Putar Kanan Bertumpu Kaki Kiri -> Langkah Kaki Kanan + Tebas Horizontal Sejajar ===
            if (rawT < 0.24) {
                // Fase 4A: Pedang di samping kiri badan/kepala, kaki kiri bertumpu mantap
                const tA = rawT / 0.24;
                const easeA = 1.0 - Math.pow(1.0 - tA, 2.0);
                rt.visualYawOffset = 0;
                lockOuterArms(THREE.MathUtils.lerp(-0.26, -0.68, easeA), -0.34);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-0.52, -1.42, easeA);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(-0.32, 0.78, easeA);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.10, -0.32, easeA);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.26, 0.48, easeA);
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.90, 2.74, easeA), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.06, 0.08, easeA),
                    THREE.MathUtils.lerp(0, 0.52, easeA),
                    0.02,
                    0,
                    0.46
                );
                if (!isMoving) {
                    applyCombatFeetPose(playerMesh, -0.14, 0.20, 0.20, 0.26, 0.38);
                }
            } else if (rawT < 0.64) {
                // Fase 4B: Putaran penuh ke kanan (-2*PI) -> sapuan horizontal kiri ke kanan dengan pedang lurus sejajar lengan
                const tB = (rawT - 0.24) / 0.40;
                const spinEase = tB < 0.5 ? 2 * tB * tB : 1 - Math.pow(-2 * tB + 2, 2) / 2;
                rt.visualYawOffset = -Math.PI * 2 * spinEase;

                const slashU = THREE.MathUtils.clamp((tB - 0.35) / 0.65, 0, 1);
                const slashEase = 1.0 - Math.pow(1.0 - slashU, 2.4);

                lockOuterArms(THREE.MathUtils.lerp(-0.68, -0.10, slashEase), -0.26);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-1.42, -1.20, slashEase);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(0.78, -1.28, slashEase);
                leftArmPose.rotation.x = THREE.MathUtils.lerp(-0.32, 0.28, slashEase);
                leftArmPose.rotation.z = THREE.MathUtils.lerp(0.48, 0.56, slashEase);
                // Bilah melurus horizontal penuh mengikuti sapuan lengan kanan
                rapierPivot.rotation.set(THREE.MathUtils.lerp(2.74, 3.12, slashEase), 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.08, 0.22, slashEase),
                    THREE.MathUtils.lerp(0.52, -0.46, slashEase),
                    0.04,
                    0,
                    0.52
                );

                if (!isMoving) {
                    const stepU = THREE.MathUtils.clamp((tB - 0.38) / 0.62, 0, 1);
                    const stepEase = 1.0 - Math.pow(1.0 - stepU, 2.1);
                    applyCombatFeetPose(
                        playerMesh,
                        THREE.MathUtils.lerp(-0.14, 0.44, stepEase),
                        THREE.MathUtils.lerp(0.20, 0.24, stepEase),
                        THREE.MathUtils.lerp(0.20, -0.56, stepEase),
                        THREE.MathUtils.lerp(0.26, 0.56, stepEase),
                        0.48
                    );
                }
            } else {
                // Fase 4C: Follow-through Finisher — kaki kanan maju, badan agak membungkuk, kepala lurus ke depan, lengan & pedang horizontal sejajar di kanan
                const tC = (rawT - 0.64) / 0.36;
                rt.visualYawOffset = 0;
                lockOuterArms(-0.10, -0.24);
                rightArmPose.rotation.x = THREE.MathUtils.lerp(-1.20, -1.16, tC);
                rightArmPose.rotation.z = THREE.MathUtils.lerp(-1.28, -1.22, tC);
                leftArmPose.rotation.x = 0.28;
                leftArmPose.rotation.z = 0.54;
                // Pedang lurus horizontal sejajar dengan lengan di sisi kanan
                rapierPivot.rotation.set(3.12, 0, 0);
                coupleUpperToTorso(
                    playerMesh,
                    THREE.MathUtils.lerp(0.22, 0.20, tC),
                    THREE.MathUtils.lerp(-0.46, -0.42, tC),
                    0.04,
                    0,
                    0.35
                );
                if (!isMoving) {
                    applyCombatFeetPose(playerMesh, 0.44, 0.24, -0.56, 0.56, 0.32);
                }
            }
        }
    } else {
        // Standby post-slash guard — dipertahankan sama persis seperti sebelumnya, lalu auto-sheathe
        rt.swingDone = true;
        rt.visualYawOffset = 0;
        const sheatheDelay = isSprinting ? 0.14 : isMoving ? 0.55 : AUTO_SHEATHE_DELAY;

        if (elapsedTime - rt.lastCombatEndTime >= sheatheDelay) {
            rt.state = 'sheathing';
            rt.stateStartTime = elapsedTime;
            rt.duration = isSprinting ? 0.24 : 0.46;
            rt.sheatheClickTriggered = false;
        } else if (!isMoving) {
            lockOuterArms();
            rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, -0.46, 0.16);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, -0.34, 0.16);
            rapierPivot.rotation.x = THREE.MathUtils.lerp(rapierPivot.rotation.x, defRapierX, 0.18);
            rapierPivot.rotation.y = THREE.MathUtils.lerp(rapierPivot.rotation.y, defRapierY, 0.18);
            rapierPivot.rotation.z = THREE.MathUtils.lerp(rapierPivot.rotation.z, defRapierZ, 0.18);
            leftArmPose.rotation.x = THREE.MathUtils.lerp(leftArmPose.rotation.x, -0.18, 0.16);
            leftArmPose.rotation.z = THREE.MathUtils.lerp(leftArmPose.rotation.z, 0.26, 0.16);
            coupleUpperToTorso(playerMesh, 0.04, -0.12, 0.01, 0, 0.16);
            applyCombatFeetPose(playerMesh, -0.03, 0.05, 0.03, 0.05, 0.16);
        } else {
            lockRightArm();
            rightArmPose.rotation.x = THREE.MathUtils.lerp(rightArmPose.rotation.x, -0.42, 0.22);
            rightArmPose.rotation.z = THREE.MathUtils.lerp(rightArmPose.rotation.z, -0.34, 0.22);
            rapierPivot.rotation.set(defRapierX, defRapierY, defRapierZ);
        }
    }
}

// ============================================================================
// 4. VFX MANAGER — PITA TEBASAN TIPIS & HALUS (MENGGANTIKAN KERUCUT/RING TEBAL)
// ============================================================================

interface ActiveVfxItem {
    obj: THREE.Object3D;
    age: number;
    maxAge: number;
    update: (dt: number, progress: number) => void;
}

function disposeObject3D(root: THREE.Object3D): void {
    root.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Points) {
            child.geometry?.dispose();
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => m?.dispose());
        }
    });
}

let cachedSleekSlashTex: THREE.CanvasTexture | null = null;

function getSleekSlashRibbonTexture(): THREE.CanvasTexture {
    if (cachedSleekSlashTex) return cachedSleekSlashTex;

    const w = 256;
    const h = 64;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // Gradasi radial/lebar pita: tepi bilah tipis putih-emas tajam -> pudar halus safir ke belakang
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    vGrad.addColorStop(0.10, 'rgba(255, 252, 232, 0.96)');
    vGrad.addColorStop(0.22, 'rgba(255, 228, 132, 0.72)');
    vGrad.addColorStop(0.50, 'rgba(96, 165, 250, 0.30)');
    vGrad.addColorStop(0.85, 'rgba(79, 134, 247, 0.06)');
    vGrad.addColorStop(1.0, 'rgba(79, 134, 247, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Masking kedua ujung busur agar meruncing & memudar tanpa tepi kotak
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    hGrad.addColorStop(0.16, 'rgba(255,255,255,0.88)');
    hGrad.addColorStop(0.52, 'rgba(255,255,255,1.0)');
    hGrad.addColorStop(0.84, 'rgba(255,255,255,0.68)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    cachedSleekSlashTex = tex;
    return tex;
}

/**
 * Membangun pita lengkung tipis & meruncing di kedua ujung (sleek sword trail ribbon).
 * Sudut 0 berada di +Z (depan karakter); positif = sisi kiri (+X), negatif = sisi kanan (-X).
 */
function buildSleekSlashArcGeo(
    radius: number,
    maxWidth: number,
    arcAngle: number,
    segments = 28
): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const angle = (0.5 - u) * arcAngle; // Menyapu dari sisi kiri (+angle) ke kanan (-angle)
        const taper = Math.pow(Math.sin(u * Math.PI), 0.78);
        const width = maxWidth * taper;
        const rOuter = radius;
        const rInner = Math.max(0.15, radius - width);

        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const slightCup = Math.sin(u * Math.PI) * 0.05;

        // Outer blade edge (v = 0)
        positions.push(sinA * rOuter, slightCup, cosA * rOuter);
        uvs.push(u, 0);

        // Inner trailing fade (v = 1)
        positions.push(sinA * rInner, -slightCup, cosA * rInner);
        uvs.push(u, 1);

        if (i < segments) {
            const a = i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            indices.push(a, b, c, b, d, c);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

export class BernadetteSkillVfxManager {
    private items: ActiveVfxItem[] = [];

    public spawnHiltGlint(scene: THREE.Scene, worldPos: THREE.Vector3, isChargeReady = false): void {
        const group = new THREE.Group();
        group.position.copy(worldPos);

        const colorHex = isChargeReady ? 0x60a5fa : 0xffe484;
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.98,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const beamH = new THREE.Mesh(new THREE.PlaneGeometry(isChargeReady ? 1.35 : 0.90, 0.075), mat);
        const beamV = new THREE.Mesh(new THREE.PlaneGeometry(0.075, isChargeReady ? 0.95 : 0.60), mat);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.22, 18), mat);
        group.add(beamH, beamV, ring);
        scene.add(group);

        this.items.push({
            obj: group,
            age: 0,
            maxAge: isChargeReady ? 0.34 : 0.26,
            update: (dt, p) => {
                group.rotation.z += dt * 4.5;
                const s = 0.6 + Math.sin(p * Math.PI) * 0.9;
                group.scale.setScalar(s);
                mat.opacity = (1.0 - p) * 0.98;
            },
        });
    }

    /**
     * VFX Tebasan Rapier Tipis & Halus (4 varian presisi + dukungan kompatibilitas boolean lama).
     */
    public spawnRapierSlashArc(
        scene: THREE.Scene,
        origin: THREE.Vector3,
        yaw: number,
        variant: BernadetteSlashVariant | boolean = 'diag_up'
    ): void {
        const mode: BernadetteSlashVariant =
            typeof variant === 'boolean' ? (variant ? 'horiz_finisher' : 'diag_up') : variant;

        const root = new THREE.Group();
        root.position.set(origin.x, origin.y + (mode === 'horiz_finisher' ? 1.12 : 1.18), origin.z);
        root.rotation.y = yaw;

        const tiltGroup = new THREE.Group();
        let radius = 1.85;
        let width = 0.26;
        let arcAngle = 2.05;
        let maxAge = 0.22;
        let sweepStartY = 0.34;
        let sweepEndY = -0.26;
        let sparkCount = 6;

        if (mode === 'diag_up') {
            // Kiri-bawah (+X, -Y) -> Atas-kanan (-X, +Y)
            tiltGroup.rotation.set(0.10, 0, -0.62);
            radius = 1.86;
            width = 0.26;
            arcAngle = 2.00;
            maxAge = 0.22;
            sweepStartY = 0.36;
            sweepEndY = -0.24;
        } else if (mode === 'diag_down') {
            // Atas-kiri (+X, +Y) -> Bawah-kanan (-X, -Y)
            tiltGroup.rotation.set(-0.08, 0, 0.62);
            radius = 1.90;
            width = 0.27;
            arcAngle = 2.08;
            maxAge = 0.22;
            sweepStartY = 0.38;
            sweepEndY = -0.28;
        } else if (mode === 'cross_a') {
            tiltGroup.rotation.set(0.08, 0, -0.68);
            radius = 1.92;
            width = 0.21;
            arcAngle = 1.95;
            maxAge = 0.20;
            sweepStartY = 0.32;
            sweepEndY = -0.22;
            sparkCount = 5;
        } else if (mode === 'cross_b') {
            tiltGroup.rotation.set(-0.08, 0, 0.68);
            radius = 1.96;
            width = 0.22;
            arcAngle = 2.02;
            maxAge = 0.22;
            sweepStartY = 0.34;
            sweepEndY = -0.26;
            sparkCount = 7;
        } else {
            // Hit 4: Sapuan horizontal lebar & ramping kiri -> kanan
            tiltGroup.rotation.set(0.04, 0, 0.02);
            radius = 2.18;
            width = 0.33;
            arcAngle = 3.55; // ~203°
            maxAge = 0.28;
            sweepStartY = 0.52;
            sweepEndY = -0.34;
            sparkCount = 10;
        }

        const ribbonTex = getSleekSlashRibbonTexture();
        const ribbonMat = new THREE.MeshBasicMaterial({
            map: ribbonTex,
            color: 0xffffff,
            transparent: true,
            opacity: mode === 'horiz_finisher' ? 0.88 : 0.78,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const ribbonMesh = new THREE.Mesh(buildSleekSlashArcGeo(radius, width, arcAngle, 28), ribbonMat);
        ribbonMesh.rotation.y = sweepStartY;
        tiltGroup.add(ribbonMesh);

        // Garis inti tipis keemasan ekstra tepat di tepi bilah
        const edgeMat = new THREE.MeshBasicMaterial({
            map: ribbonTex,
            color: 0xfff8dc,
            transparent: true,
            opacity: mode === 'horiz_finisher' ? 0.75 : 0.62,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const edgeMesh = new THREE.Mesh(
            buildSleekSlashArcGeo(radius + 0.02, width * 0.34, arcAngle * 0.92, 24),
            edgeMat
        );
        edgeMesh.rotation.y = sweepStartY;
        tiltGroup.add(edgeMesh);

        // Percikan bintang mikro halus sepanjang tepi busur
        const sparkPos = new Float32Array(sparkCount * 3);
        const sparkVel = new Float32Array(sparkCount * 3);
        for (let i = 0; i < sparkCount; i++) {
            const u = (i + 0.5) / sparkCount;
            const ang = (0.5 - u) * arcAngle * 0.85;
            const r = radius + (Math.random() - 0.5) * 0.16;
            sparkPos[i * 3 + 0] = Math.sin(ang) * r;
            sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 0.10;
            sparkPos[i * 3 + 2] = Math.cos(ang) * r;
            sparkVel[i * 3 + 0] = Math.sin(ang) * 1.4 - Math.cos(ang) * 1.1;
            sparkVel[i * 3 + 1] = (Math.random() - 0.3) * 0.65;
            sparkVel[i * 3 + 2] = Math.cos(ang) * 1.4 + Math.sin(ang) * 1.1;
        }
        const sparkGeo = new THREE.BufferGeometry();
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
        const sparkMat = new THREE.PointsMaterial({
            color: 0xffe484,
            size: 0.075,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const sparks = new THREE.Points(sparkGeo, sparkMat);
        sparks.frustumCulled = false;
        tiltGroup.add(sparks);

        // Glint kecil di titik silang pada Hit 3B
        let crossGlintMat: THREE.MeshBasicMaterial | null = null;
        if (mode === 'cross_b') {
            crossGlintMat = new THREE.MeshBasicMaterial({
                color: 0xfff8dc,
                transparent: true,
                opacity: 0.85,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.055), crossGlintMat);
            glint.position.set(0, 0, radius * 0.92);
            const glintV = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.75), crossGlintMat);
            glintV.position.set(0, 0, radius * 0.92);
            root.add(glint, glintV);
        }

        root.add(tiltGroup);
        scene.add(root);

        const baseOpacity = ribbonMat.opacity;
        const baseEdgeOpacity = edgeMat.opacity;

        this.items.push({
            obj: root,
            age: 0,
            maxAge,
            update: (dt, p) => {
                const ease = 1.0 - Math.pow(1.0 - p, 2.2);
                const curY = THREE.MathUtils.lerp(sweepStartY, sweepEndY, ease);
                ribbonMesh.rotation.y = curY;
                edgeMesh.rotation.y = curY;
                const scaleExpand = 0.92 + ease * (mode === 'horiz_finisher' ? 0.16 : 0.12);
                tiltGroup.scale.setScalar(scaleExpand);

                const fade = p < 0.25 ? 1.0 : Math.pow(Math.max(0, 1.0 - (p - 0.25) / 0.75), 1.35);
                ribbonMat.opacity = baseOpacity * fade;
                edgeMat.opacity = baseEdgeOpacity * fade;
                sparkMat.opacity = 0.9 * (1.0 - p);
                if (crossGlintMat) crossGlintMat.opacity = 0.85 * (1.0 - p);

                const attr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
                for (let i = 0; i < sparkCount; i++) {
                    attr.setXYZ(
                        i,
                        attr.getX(i) + sparkVel[i * 3 + 0] * dt,
                        attr.getY(i) + sparkVel[i * 3 + 1] * dt,
                        attr.getZ(i) + sparkVel[i * 3 + 2] * dt
                    );
                }
                attr.needsUpdate = true;
            },
        });
    }

    public spawnIaidoBlinkSlash(
        scene: THREE.Scene,
        startPos: THREE.Vector3,
        endPos: THREE.Vector3
    ): void {
        const dir = new THREE.Vector3().subVectors(endPos, startPos);
        const len = Math.max(1.0, dir.length());
        const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);

        const group = new THREE.Group();
        group.position.set(mid.x, mid.y + 1.15, mid.z);
        group.lookAt(endPos.x, endPos.y + 1.15, endPos.z);

        const coreMat = new THREE.MeshBasicMaterial({
            color: 0xfff8dc,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const coreBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.10, len, 6, 1, true), coreMat);
        coreBeam.rotation.x = Math.PI * 0.5;

        const ribbonMat = new THREE.MeshBasicMaterial({
            color: 0x4f86f7,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const ribbonPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, len), ribbonMat);
        ribbonPlane.rotation.x = Math.PI * 0.5;
        ribbonPlane.rotation.y = 0.25;

        const cutMat = new THREE.MeshBasicMaterial({
            color: 0xffe484,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const cuts: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
            const cut = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.10), cutMat);
            cut.position.set((i - 1) * 0.25, i % 2 === 0 ? 0.25 : -0.15, -len * 0.3 + i * (len * 0.3));
            cut.rotation.z = i % 2 === 0 ? 0.55 : -0.62;
            cuts.push(cut);
            group.add(cut);
        }

        group.add(coreBeam, ribbonPlane);
        scene.add(group);

        this.items.push({
            obj: group,
            age: 0,
            maxAge: 0.48,
            update: (_dt, p) => {
                coreBeam.scale.set(1.0 - p * 0.7, 1.0, 1.0 - p * 0.7);
                ribbonPlane.scale.set(1.0 + p * 0.3, 1.0, 1.0);
                cuts.forEach((c) => c.scale.set(1.0 + p * 0.4, Math.max(0.08, 1.0 - p * 0.78), 1.0));
                coreMat.opacity = (1.0 - p) * 0.94;
                ribbonMat.opacity = (1.0 - p) * 0.55;
                cutMat.opacity = (1.0 - p) * 0.92;
            },
        });
    }

    public spawnDelayedAstralShatter(scene: THREE.Scene, enemyPos: THREE.Vector3): void {
        const group = new THREE.Group();
        group.position.set(enemyPos.x, enemyPos.y + 1.15, enemyPos.z);

        const matGold = new THREE.MeshBasicMaterial({
            color: 0xffe484,
            transparent: true,
            opacity: 0.96,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const matBlue = new THREE.MeshBasicMaterial({
            color: 0x60a5fa,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const slashA = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.11), matGold);
        slashA.rotation.z = 0.68;
        const slashB = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.10), matBlue);
        slashB.rotation.z = -0.68;
        const burstRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.55, 18), matGold);

        group.add(slashA, slashB, burstRing);
        scene.add(group);

        this.items.push({
            obj: group,
            age: 0,
            maxAge: 0.34,
            update: (_dt, p) => {
                const s = 0.8 + p * 1.15;
                burstRing.scale.setScalar(s);
                slashA.scale.set(1.0 + p * 0.4, Math.max(0.06, 1.0 - p), 1.0);
                slashB.scale.set(1.0 + p * 0.4, Math.max(0.06, 1.0 - p), 1.0);
                matGold.opacity = (1.0 - p) * 0.96;
                matBlue.opacity = (1.0 - p) * 0.88;
            },
        });
    }

    public spawnRevolverMuzzleFlash(
        scene: THREE.Scene,
        muzzlePos: THREE.Vector3,
        chargeRatio = 0
    ): void {
        const r = THREE.MathUtils.clamp(chargeRatio, 0, 1);
        const group = new THREE.Group();
        group.position.copy(muzzlePos);

        const matGold = new THREE.MeshBasicMaterial({
            color: 0xffe484,
            transparent: true,
            opacity: 0.98,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const matBlue = new THREE.MeshBasicMaterial({
            color: r > 0.5 ? 0x93c5fd : 0x60a5fa,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const baseScale = THREE.MathUtils.lerp(0.55, 1.35, r);
        const starH = new THREE.Mesh(new THREE.PlaneGeometry(0.95 * baseScale, 0.085 * baseScale), matGold);
        const starV = new THREE.Mesh(new THREE.PlaneGeometry(0.085 * baseScale, 0.95 * baseScale), matGold);
        const flashRing = new THREE.Mesh(
            new THREE.RingGeometry(0.10 * baseScale, 0.24 * baseScale, 16),
            matBlue
        );
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.09 * baseScale, 8, 6), matGold);
        group.add(starH, starV, flashRing, core);
        scene.add(group);

        this.items.push({
            obj: group,
            age: 0,
            maxAge: 0.16 + r * 0.08,
            update: (dt, p) => {
                group.rotation.z += dt * 7.5;
                group.scale.setScalar(0.85 + p * 0.65);
                matGold.opacity = (1.0 - p) * 0.98;
                matBlue.opacity = (1.0 - p) * 0.92;
            },
        });
    }

    public spawnRevolverImpactExplosion(
        scene: THREE.Scene,
        hitPos: THREE.Vector3,
        chargeRatio = 0
    ): void {
        const r = THREE.MathUtils.clamp(chargeRatio, 0, 1);
        const group = new THREE.Group();
        group.position.copy(hitPos);

        const matGold = new THREE.MeshBasicMaterial({
            color: 0xffe484,
            transparent: true,
            opacity: 0.96,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const matBlue = new THREE.MeshBasicMaterial({
            color: 0x60a5fa,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const radiusScale = THREE.MathUtils.lerp(0.65, 1.85, r);
        const blastCore = new THREE.Mesh(new THREE.SphereGeometry(0.32 * radiusScale, 10, 8), matGold);
        const shockRing = new THREE.Mesh(
            new THREE.RingGeometry(0.22 * radiusScale, 0.45 * radiusScale, 20),
            matBlue
        );
        shockRing.rotation.x = -Math.PI * 0.5;
        const starCutA = new THREE.Mesh(new THREE.PlaneGeometry(1.4 * radiusScale, 0.11 * radiusScale), matGold);
        starCutA.rotation.z = 0.72;
        const starCutB = new THREE.Mesh(new THREE.PlaneGeometry(1.4 * radiusScale, 0.11 * radiusScale), matBlue);
        starCutB.rotation.z = -0.72;

        group.add(blastCore, shockRing, starCutA, starCutB);
        scene.add(group);

        this.items.push({
            obj: group,
            age: 0,
            maxAge: 0.24 + r * 0.14,
            update: (dt, p) => {
                blastCore.scale.setScalar(1.0 + p * 0.85);
                shockRing.scale.setScalar(1.0 + p * 1.65);
                starCutA.rotation.z += dt * 3.0;
                starCutB.rotation.z -= dt * 3.0;
                matGold.opacity = (1.0 - p) * 0.96;
                matBlue.opacity = (1.0 - p) * 0.88;
            },
        });
    }

    public update(dt: number): void {
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.age += dt;
            const progress = item.age / item.maxAge;
            if (progress >= 1.0) {
                item.obj.parent?.remove(item.obj);
                disposeObject3D(item.obj);
                this.items.splice(i, 1);
            } else {
                item.update(dt, progress);
            }
        }
    }

    public clear(): void {
        for (const item of this.items) {
            item.obj.parent?.remove(item.obj);
            disposeObject3D(item.obj);
        }
        this.items = [];
    }
}

export const bernadetteVfxManager = new BernadetteSkillVfxManager();