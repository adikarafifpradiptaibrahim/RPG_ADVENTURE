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
    if (playerMesh.weapon) playerMesh.weapon.visible = !hidden;
    if (playerMesh.shieldGroup) playerMesh.shieldGroup.visible = !hidden;
  } else if (charClass === 'mage') {
    if (playerMesh.weapon) playerMesh.weapon.visible = !hidden;
    if (playerMesh.grimoire) playerMesh.grimoire.visible = !hidden;
  } else if (charClass === 'rogue') {
    if (hidden) {
      playerMesh.setHunterWeaponDrawn?.(false);
    } else {
      playerMesh.setHunterWeaponDrawn?.(hunterWasDrawn);
    }
  }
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
  profile: SwimProfileConfig
): void {
  if (!playerMesh || !playerMesh.group) return;

  const [laX, laY, laZ] = profile.leftArmAnchor;
  const [raX, raY, raZ] = profile.rightArmAnchor;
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
      THREE.MathUtils.lerp(playerMesh.body.position.y, profile.bodyDefaultY, 0.2),
      THREE.MathUtils.lerp(playerMesh.body.position.z, 0, 0.2)
    );
  }

  playerMesh.group.rotation.order = 'YXZ';
  playerMesh.group.rotation.y = playerRotationY;

  if (isMoving) {
    const freq = isSprintSwim ? 7.2 : 4.8;
    const phase = swimTime * freq;

    // 1. Forward swim pitch (~69 deg = 1.20 rad) + subtle freestyle shoulder roll
    const targetPitchX = 1.20;
    const targetRollZ = Math.sin(phase) * (isSprintSwim ? 0.14 : 0.09);
    playerMesh.group.rotation.x = THREE.MathUtils.lerp(playerMesh.group.rotation.x, targetPitchX, 0.18);
    playerMesh.group.rotation.z = THREE.MathUtils.lerp(playerMesh.group.rotation.z, targetRollZ, 0.18);

    // Compensate vertical drop from foot-pivot tilting so shoulders & head stay at waterline
    const pitchBlend = THREE.MathUtils.clamp(playerMesh.group.rotation.x / targetPitchX, 0, 1);
    const strokeBob = Math.sin(phase * 2.0) * 0.045;
    playerMesh.group.position.y = playerPosY + pitchBlend * profile.swimHeightCompY + strokeBob;

    // 2. Head tilted back so character looks forward over the water
    if (playerMesh.head) {
      playerMesh.head.position.set(
        0,
        THREE.MathUtils.lerp(playerMesh.head.position.y, profile.headDefaultY, 0.2),
        THREE.MathUtils.lerp(playerMesh.head.position.z, 0, 0.2)
      );
      playerMesh.head.rotation.x = THREE.MathUtils.lerp(playerMesh.head.rotation.x, -0.88, 0.22);
      playerMesh.head.rotation.y = THREE.MathUtils.lerp(playerMesh.head.rotation.y, 0, 0.2);
      playerMesh.head.rotation.z = THREE.MathUtils.lerp(playerMesh.head.rotation.z, 0, 0.2);
    }

    // 3. Alternating 360-deg Freestyle Front-Crawl Arm Strokes
    const leftTargetX = -phase;
    const rightTargetX = -(phase + Math.PI);
    const leftRecLift = Math.max(0, Math.sin(phase));
    const rightRecLift = Math.max(0, Math.sin(phase + Math.PI));

    if (playerMesh.leftArm) {
      playerMesh.leftArm.rotation.x = lerpAngleRad(playerMesh.leftArm.rotation.x, leftTargetX, 0.34);
      playerMesh.leftArm.rotation.y = THREE.MathUtils.lerp(playerMesh.leftArm.rotation.y, 0.12 * zSign, 0.2);
      playerMesh.leftArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.leftArm.rotation.z,
        (0.24 + leftRecLift * 0.32) * zSign,
        0.24
      );
    }
    if (playerMesh.rightArm) {
      playerMesh.rightArm.rotation.x = lerpAngleRad(playerMesh.rightArm.rotation.x, rightTargetX, 0.34);
      playerMesh.rightArm.rotation.y = THREE.MathUtils.lerp(playerMesh.rightArm.rotation.y, -0.12 * zSign, 0.2);
      playerMesh.rightArm.rotation.z = THREE.MathUtils.lerp(
        playerMesh.rightArm.rotation.z,
        -(0.24 + rightRecLift * 0.32) * zSign,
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

    // 5. Buoyant cape floating along water surface
    if (playerMesh.cape) {
      playerMesh.cape.rotation.x = THREE.MathUtils.lerp(
        playerMesh.cape.rotation.x,
        0.12 + Math.sin(phase * 2.0) * 0.08,
        0.2
      );
    }
  } else {
    // Treading Water Idle: gentle vertical bob + side-down paddle + slow flutter kick
    const treadPhase = swimTime * 2.4;

    playerMesh.group.rotation.x = THREE.MathUtils.lerp(playerMesh.group.rotation.x, 0.10, 0.14);
    playerMesh.group.rotation.z = THREE.MathUtils.lerp(
      playerMesh.group.rotation.z,
      Math.sin(treadPhase * 0.7) * 0.03,
      0.14
    );
    const treadBob = Math.sin(treadPhase) * 0.07;
    playerMesh.group.position.y = playerPosY + treadBob;

    if (playerMesh.head) {
      playerMesh.head.position.set(
        0,
        THREE.MathUtils.lerp(playerMesh.head.position.y, profile.headDefaultY, 0.2),
        THREE.MathUtils.lerp(playerMesh.head.position.z, 0, 0.2)
      );
      playerMesh.head.rotation.x = THREE.MathUtils.lerp(playerMesh.head.rotation.x, -0.06, 0.18);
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
  }
}
