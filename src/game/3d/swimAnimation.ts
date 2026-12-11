import * as THREE from 'three';
import type { PlayerMeshObjects } from './models';
import type { CharacterClass } from '../../types/game';

export interface SwimProfileConfig {
  leftArmAnchor: [number, number, number];
  rightArmAnchor: [number, number, number];
  /** +1 when leftArm.x > 0 (Knight/Mage), -1 when leftArm.x < 0 (Hunter) */
  armZOutwardSign: 1 | -1;
  bodyDefaultY: number;
  headDefaultY: number;
  shoulderY: number;
  swimHeightCompY: number;
}

function lerpAngleRad(current: number, target: number, alpha: number): number {
  const diff = ((((target - current) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return current + diff * alpha;
}

/**
 * Hides or restores handheld weapons/shields/grimoires cleanly when swimming vs on land.
 */
export function setPlayerSwimWeaponsHidden(
  playerMesh: PlayerMeshObjects | null | undefined,
  charClass: CharacterClass,
  hidden: boolean,
  hunterWasDrawn = false
): void {
  if (!playerMesh) return;

  if (charClass === 'warrior') {
    const showInv = !playerMesh.skinId || Boolean(playerMesh.showWeaponOnSkin);
    if (playerMesh.weapon) {
      playerMesh.weapon.visible = !hidden && showInv;
    }
    if (playerMesh.skinSignatureWeapon) {
      playerMesh.skinSignatureWeapon.visible = !hidden && !showInv;
    }
    if (playerMesh.shieldGroup) playerMesh.shieldGroup.visible = !hidden;
  } else if (charClass === 'mage') {
    const showInv = !playerMesh.skinId || Boolean(playerMesh.showWeaponOnSkin);
    if (playerMesh.weapon) {
      playerMesh.weapon.visible = !hidden && showInv;
    }
    if (playerMesh.skinSignatureWeapon) {
      playerMesh.skinSignatureWeapon.visible = !hidden && !showInv;
    }
    if (playerMesh.grimoire) playerMesh.grimoire.visible = !hidden;
    if (playerMesh.skinParticles) playerMesh.skinParticles.visible = !hidden;
  } else if (charClass === 'rogue') {
    if (hidden) {
      playerMesh.setHunterWeaponDrawn?.(false);
    } else {
      playerMesh.setHunterWeaponDrawn?.(hunterWasDrawn);
    }
    if (playerMesh.skinSignatureWeapon || playerMesh.skinId === 'bernadette_rogue_female') {
      const showSig = Boolean(playerMesh.skinId) && !playerMesh.showWeaponOnSkin;
      const isBernadette = playerMesh.skinId === 'bernadette_rogue_female';
      const handBow = playerMesh.group?.getObjectByName('HandBow');
      const backBow = playerMesh.group?.getObjectByName('BackBow');
      if (isBernadette) {
        if (handBow) handBow.visible = false;
        if (backBow) backBow.visible = false;
        const revolver = playerMesh.group?.getObjectByName('BernadetteAstralRevolver');
        if (revolver) revolver.visible = !hidden;
        if (playerMesh.skinSignatureWeapon) playerMesh.skinSignatureWeapon.visible = !hidden;
        return;
      }
      const isBowOut = playerMesh.hunterWeaponMode === 'bow' && Boolean(handBow?.visible);
      if (playerMesh.skinSignatureWeapon) {
        playerMesh.skinSignatureWeapon.visible = !hidden && showSig && !isBowOut;
      }
    }
  }
}

/**
 * Reads the locked resting anchor position of a character bone (`basePos` or `defaultPos`),
 * falling back cleanly to legacy male coordinates if unset.
 */
export function getBoneBasePos(
  obj: THREE.Object3D | null | undefined,
  fallbackX: number,
  fallbackY: number,
  fallbackZ: number
): THREE.Vector3 {
  const stored = (obj?.userData?.basePos || obj?.userData?.defaultPos) as THREE.Vector3 | undefined;
  return stored ? stored : new THREE.Vector3(fallbackX, fallbackY, fallbackZ);
}

/**
 * Shared procedural 3D swimming & water-treading animator across all character classes.
 */
export function applyUnifiedSwimPose(
  playerMesh: PlayerMeshObjects,
  swimTime: number,
  playerPosY: number,
  playerRotationY: number,
  isMoving: boolean,
  isSprintSwim: boolean,
  profile: SwimProfileConfig,
  playerPosX?: number,
  playerPosZ?: number,
  waterSurfaceY?: number
): void {
  if (!playerMesh || !playerMesh.group) return;

  const leftDefault = (playerMesh.leftArm?.userData?.basePos || playerMesh.leftArm?.userData?.defaultPos) as THREE.Vector3 | undefined;
  const rightDefault = (playerMesh.rightArm?.userData?.basePos || playerMesh.rightArm?.userData?.defaultPos) as THREE.Vector3 | undefined;
  const headDefault = (playerMesh.head?.userData?.basePos || playerMesh.head?.userData?.defaultPos) as THREE.Vector3 | undefined;
  const bodyDefault = (playerMesh.body?.userData?.basePos || playerMesh.body?.userData?.defaultPos) as THREE.Vector3 | undefined;

  const [laX, laY, laZ] = leftDefault ? [leftDefault.x, leftDefault.y, leftDefault.z] : profile.leftArmAnchor;
  const [raX, raY, raZ] = rightDefault ? [rightDefault.x, rightDefault.y, rightDefault.z] : profile.rightArmAnchor;
  const headDefaultX = headDefault ? headDefault.x : 0;
  const headDefaultY = headDefault ? headDefault.y : profile.headDefaultY;
  const headDefaultZ = headDefault ? headDefault.z : 0;
  const bodyDefaultY = bodyDefault ? bodyDefault.y : profile.bodyDefaultY;
  const zSign = profile.armZOutwardSign;

  if (playerMesh.leftArm) {
    playerMesh.leftArm.position.set(laX, laY, laZ);
  }
  if (playerMesh.rightArm) {
    playerMesh.rightArm.position.set(raX, raY, raZ);
  }
  if (playerMesh.body) {
    playerMesh.body.rotation.x = THREE.MathUtils.lerp(playerMesh.body.rotation.x, 0, 0.2);
    playerMesh.body.rotation.y = THREE.MathUtils.lerp(playerMesh.body.rotation.y, 0, 0.2);
    playerMesh.body.rotation.z = THREE.MathUtils.lerp(playerMesh.body.rotation.z, 0, 0.2);
    playerMesh.body.position.set(
      0,
      THREE.MathUtils.lerp(playerMesh.body.position.y, bodyDefaultY, 0.2),
      THREE.MathUtils.lerp(playerMesh.body.position.z, 0, 0.2)
    );
  }

  playerMesh.group.rotation.order = 'YXZ';
  playerMesh.group.rotation.y = playerRotationY;

  if (isMoving) {
    const freq = isSprintSwim ? 7.4 : 5.0;
    const phase = swimTime * freq;

    // 1. Horizontal freestyle swim pitch (~70 deg = 1.22 rad) + subtle shoulder roll
    const targetPitchX = 1.22;
    const targetRollZ = Math.sin(phase) * (isSprintSwim ? 0.10 : 0.06);
    playerMesh.group.rotation.x = THREE.MathUtils.lerp(playerMesh.group.rotation.x, targetPitchX, 0.38);
    playerMesh.group.rotation.z = THREE.MathUtils.lerp(playerMesh.group.rotation.z, targetRollZ, 0.22);

    // Keep chest centered over actual player (X, Z) so water ripples ring the swimmer cleanly
    if (playerPosX !== undefined && playerPosZ !== undefined) {
      const centerBackShift = Math.sin(Math.max(0, playerMesh.group.rotation.x)) * profile.shoulderY * 0.42;
      playerMesh.group.position.x = playerPosX - Math.sin(playerRotationY) * centerBackShift;
      playerMesh.group.position.z = playerPosZ - Math.cos(playerRotationY) * centerBackShift;
    }

    // Align back & shoulders slightly below waterline so hips/waist/legs stay 100% submerged while head stays above water
    const strokeBob = Math.sin(phase * 2.0) * 0.025;
    if (waterSurfaceY !== undefined) {
      const desiredY = waterSurfaceY - profile.shoulderY * Math.cos(Math.max(0.25, playerMesh.group.rotation.x)) - 0.16;
      playerMesh.group.position.y = Math.max(playerPosY - 0.12, desiredY) + strokeBob;
    } else {
      const pitchBlend = THREE.MathUtils.clamp(playerMesh.group.rotation.x / targetPitchX, 0, 1);
      playerMesh.group.position.y = playerPosY + pitchBlend * (profile.swimHeightCompY - 0.12) + strokeBob;
    }

    // 2. Head tilted back so character looks forward with face comfortably above water
    if (playerMesh.head) {
      playerMesh.head.position.set(
        headDefaultX,
        THREE.MathUtils.lerp(playerMesh.head.position.y, headDefaultY, 0.25),
        THREE.MathUtils.lerp(playerMesh.head.position.z, headDefaultZ, 0.25)
      );
      playerMesh.head.rotation.x = THREE.MathUtils.lerp(playerMesh.head.rotation.x, -0.92, 0.34);
      playerMesh.head.rotation.y = THREE.MathUtils.lerp(playerMesh.head.rotation.y, 0, 0.25);
      playerMesh.head.rotation.z = THREE.MathUtils.lerp(playerMesh.head.rotation.z, 0, 0.25);
    }

    // 3. Compact Alternating Freestyle Front-Crawl Arm Strokes (tight near torso, never T-pose)
    const leftTargetX = -phase;
    const rightTargetX = -(phase + Math.PI);
    const leftRecLift = Math.max(0, Math.sin(phase));
    const rightRecLift = Math.max(0, Math.sin(phase + Math.PI));

    if (playerMesh.leftArm) {
      playerMesh.leftArm.rotation.x = lerpAngleRad(playerMesh.leftArm.rotation.x, leftTargetX, 0.34);
      playerMesh.leftArm.rotation.y = THREE.MathUtils.lerp(playerMesh.leftArm.rotation.y, 0.08 * zSign, 0.22);
      playerMesh.leftArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.leftArm.rotation.z,
        (0.10 + leftRecLift * 0.14) * zSign,
        0.24
      );
    }
    if (playerMesh.rightArm) {
      playerMesh.rightArm.rotation.x = lerpAngleRad(playerMesh.rightArm.rotation.x, rightTargetX, 0.34);
      playerMesh.rightArm.rotation.y = THREE.MathUtils.lerp(playerMesh.rightArm.rotation.y, -0.08 * zSign, 0.22);
      playerMesh.rightArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.rightArm.rotation.z,
        -(0.10 + rightRecLift * 0.14) * zSign,
        0.24
      );
    }

    // 4. Rhythmic 4-beat Flutter Kick
    const kick = Math.sin(phase * 2.0) * 0.44;
    if (playerMesh.leftLeg) {
      playerMesh.leftLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.x, kick, 0.32);
    }
    if (playerMesh.rightLeg) {
      playerMesh.rightLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.x, -kick, 0.32);
    }
    if (playerMesh.leftKnee) {
      playerMesh.leftKnee.rotation.x = THREE.MathUtils.lerp(
        playerMesh.leftKnee.rotation.x,
        0.18 + Math.max(0, kick) * 0.45,
        0.3
      );
    }
    if (playerMesh.rightKnee) {
      playerMesh.rightKnee.rotation.x = THREE.MathUtils.lerp(
        playerMesh.rightKnee.rotation.x,
        0.18 + Math.max(0, -kick) * 0.45,
        0.3
      );
    }

    // 5. Buoyant cape & hair floating along water surface
    if (playerMesh.cape) {
      playerMesh.cape.rotation.x = THREE.MathUtils.lerp(
        playerMesh.cape.rotation.x,
        0.12 + Math.sin(phase * 2.0) * 0.08,
        0.2
      );
    }
    if (playerMesh.hairGroup) {
      playerMesh.hairGroup.rotation.x = THREE.MathUtils.lerp(
        playerMesh.hairGroup.rotation.x,
        0.34 + Math.sin(phase * 1.8) * 0.10,
        0.2
      );
    }
  } else {
    // Treading Water Idle: float at shoulder height (with smooth recline in medium depths so character never stands stiffly upright)
    const treadPhase = swimTime * 2.4;
    let targetIdlePitch = 0.18;
    if (waterSurfaceY !== undefined) {
      const submergeAvail = Math.max(0.25, waterSurfaceY - playerPosY);
      const cosRatio = THREE.MathUtils.clamp((submergeAvail + 0.04) / profile.shoulderY, 0.28, 0.985);
      targetIdlePitch = Math.max(0.18, Math.acos(cosRatio));
    }

    playerMesh.group.rotation.x = THREE.MathUtils.lerp(playerMesh.group.rotation.x, targetIdlePitch, 0.16);
    playerMesh.group.rotation.z = THREE.MathUtils.lerp(
      playerMesh.group.rotation.z,
      Math.sin(treadPhase * 0.7) * 0.03,
      0.14
    );

    if (playerPosX !== undefined && playerPosZ !== undefined) {
      const idleBackShift = Math.sin(Math.max(0, playerMesh.group.rotation.x)) * profile.shoulderY * 0.36;
      playerMesh.group.position.x = THREE.MathUtils.lerp(
        playerMesh.group.position.x,
        playerPosX - Math.sin(playerRotationY) * idleBackShift,
        0.2
      );
      playerMesh.group.position.z = THREE.MathUtils.lerp(
        playerMesh.group.position.z,
        playerPosZ - Math.cos(playerRotationY) * idleBackShift,
        0.2
      );
    }

    const treadBob = Math.sin(treadPhase) * 0.06;
    playerMesh.group.position.y = playerPosY + treadBob;

    if (playerMesh.head) {
      playerMesh.head.position.set(
        headDefaultX,
        THREE.MathUtils.lerp(playerMesh.head.position.y, headDefaultY, 0.2),
        THREE.MathUtils.lerp(playerMesh.head.position.z, headDefaultZ, 0.2)
      );
      playerMesh.head.rotation.x = THREE.MathUtils.lerp(playerMesh.head.rotation.x, -targetIdlePitch * 0.72, 0.18);
      playerMesh.head.rotation.y = THREE.MathUtils.lerp(playerMesh.head.rotation.y, 0, 0.18);
      playerMesh.head.rotation.z = THREE.MathUtils.lerp(playerMesh.head.rotation.z, 0, 0.18);
    }

    if (playerMesh.leftArm) {
      playerMesh.leftArm.rotation.x = lerpAngleRad(
        playerMesh.leftArm.rotation.x,
        -0.42 + Math.sin(treadPhase) * 0.24,
        0.18
      );
      playerMesh.leftArm.rotation.y = THREE.MathUtils.lerp(playerMesh.leftArm.rotation.y, 0.18 * zSign, 0.18);
      playerMesh.leftArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.leftArm.rotation.z,
        (0.62 + Math.cos(treadPhase) * 0.22) * zSign,
        0.18
      );
    }
    if (playerMesh.rightArm) {
      playerMesh.rightArm.rotation.x = lerpAngleRad(
        playerMesh.rightArm.rotation.x,
        -0.42 - Math.sin(treadPhase) * 0.24,
        0.18
      );
      playerMesh.rightArm.rotation.y = THREE.MathUtils.lerp(playerMesh.rightArm.rotation.y, -0.18 * zSign, 0.18);
      playerMesh.rightArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.rightArm.rotation.z,
        -(0.62 - Math.cos(treadPhase) * 0.22) * zSign,
        0.18
      );
    }

    const treadKick = Math.sin(treadPhase * 1.15) * 0.34;
    if (playerMesh.leftLeg) {
      playerMesh.leftLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.leftLeg.rotation.x, treadKick, 0.2);
    }
    if (playerMesh.rightLeg) {
      playerMesh.rightLeg.rotation.x = THREE.MathUtils.lerp(playerMesh.rightLeg.rotation.x, -treadKick, 0.2);
    }
    if (playerMesh.leftKnee) {
      playerMesh.leftKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.leftKnee.rotation.x, 0.15, 0.2);
    }
    if (playerMesh.rightKnee) {
      playerMesh.rightKnee.rotation.x = THREE.MathUtils.lerp(playerMesh.rightKnee.rotation.x, 0.15, 0.2);
    }

    if (playerMesh.cape) {
      playerMesh.cape.rotation.x = THREE.MathUtils.lerp(
        playerMesh.cape.rotation.x,
        0.26 + Math.sin(treadPhase) * 0.06,
        0.16
      );
    }
    if (playerMesh.hairGroup) {
      playerMesh.hairGroup.rotation.x = THREE.MathUtils.lerp(
        playerMesh.hairGroup.rotation.x,
        0.14 + Math.sin(treadPhase * 1.1) * 0.05,
        0.16
      );
    }
  }
}
