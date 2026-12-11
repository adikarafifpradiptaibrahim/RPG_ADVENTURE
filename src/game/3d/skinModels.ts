import * as THREE from 'three';
import { PlayerMeshObjects } from './models';
import { createHeroicKnightMesh } from './KnightModel';
import { createHeroicMageMesh } from './MageModel';
import { createBlockyHunterMesh } from './playerModel';
import { buildDravonDetailedSkinModel } from './dravonSkinModel';
import { buildMerlinDetailedSkinModel } from './merlinSkinModel';
import { buildAliaDetailedSkinModel } from './aliaSkinModel';
import { buildAshaDetailedSkinModel } from './ashaSkinModel';
import { buildBernadetteDetailedSkinModel } from './bernadetteSkinModel';
import { updateBernadetteCombatPose } from './bernadetteSkillKit';

export const ALIA_SPARK_COUNT = 24;

function updateSparkleCluster(
  pts: THREE.Points | undefined,
  elapsedTime: number,
  isSwimming: boolean
): void {
  if (!pts) return;
  pts.visible = !isSwimming;
  if (isSwimming) return;

  const baseOffsets = pts.userData?.baseOffsets as Float32Array | undefined;
  const count = (pts.userData?.sparkCount as number) || 12;
  const posAttr = pts.geometry?.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!baseOffsets || !posAttr) return;

  for (let i = 0; i < count; i++) {
    const bx = baseOffsets[i * 4 + 0];
    const by = baseOffsets[i * 4 + 1];
    const bz = baseOffsets[i * 4 + 2];
    const phase = baseOffsets[i * 4 + 3];
    const t = elapsedTime * 2.4 + phase;
    posAttr.setXYZ(
      i,
      bx + Math.cos(t) * 0.022,
      by + Math.sin(t * 1.4) * 0.028,
      bz + Math.sin(t * 0.9) * 0.022
    );
  }
  posAttr.needsUpdate = true;
}

export function animateSkinVisuals(
  playerMesh: PlayerMeshObjects | null | undefined,
  elapsedTime: number,
  isSwimming = false,
  scene?: THREE.Scene
): void {
  if (!playerMesh) return;

  if (!isSwimming) {
    updateBernadetteCombatPose(playerMesh, elapsedTime, scene);
  }
  // ... (kode sparkle & sigWeapon yang sudah ada tetap dipertahankan)

  const pts = playerMesh.skinParticles;
  if (pts) {
    updateSparkleCluster(pts, elapsedTime, isSwimming);
    updateSparkleCluster(pts.userData?.secondaryPoints as THREE.Points | undefined, elapsedTime, isSwimming);
  }

  const sigWeapon = playerMesh.skinSignatureWeapon;
  if (sigWeapon && sigWeapon.visible && !isSwimming) {
    sigWeapon.traverse((child) => {
      if (child.userData?.spinSpeed) {
        child.rotation.y = elapsedTime * (child.userData.spinSpeed as number);
      }
      if (child.userData?.pulseEmissive && child instanceof THREE.Mesh) {
        const mat = child.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial && typeof child.userData.baseEmissive === 'number') {
          mat.emissiveIntensity =
            (child.userData.baseEmissive as number) + Math.sin(elapsedTime * 3.2) * 0.25;
        }
      }
    });
  }
}

export function buildAliaSkinModel(tier: number = 1): PlayerMeshObjects {
  return buildAliaDetailedSkinModel(tier);
}

type SignatureWeaponKind = 'merlin_staff' | 'asha_staff' | 'bernadette_rapier' | 'dravon_greatsword';

function createSignatureWeaponPlaceholder(kind: SignatureWeaponKind): THREE.Group {
  const group = new THREE.Group();
  group.name = `SkinSignatureWeapon_${kind}`;

  if (kind === 'merlin_staff') {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x4c1d95, flatShading: true });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.28 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 1.85, 6), woodMat);
    shaft.position.y = 0.22;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.14, 6), goldMat);
    collar.position.y = 1.12;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), orbMat);
    orb.position.y = 1.32;
    orb.userData.spinSpeed = 1.5;
    orb.userData.pulseEmissive = true;
    orb.userData.baseEmissive = 1.0;
    group.add(shaft, collar, orb);
  } else if (kind === 'asha_staff') {
    const shaftMat = new THREE.MeshLambertMaterial({ color: 0x1e293b, flatShading: true });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.22 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.15,
      roughness: 0.15,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 1.82, 6), shaftMat);
    shaft.position.y = 0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 12), rimMat);
    ring.position.y = 1.28;
    ring.userData.spinSpeed = 1.8;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), crystalMat);
    crystal.scale.set(0.85, 1.45, 0.85);
    crystal.position.y = 1.28;
    crystal.userData.pulseEmissive = true;
    crystal.userData.baseEmissive = 1.15;
    group.add(shaft, ring, crystal);
  } else if (kind === 'bernadette_rapier') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.82,
      roughness: 0.24,
    });
    const gripMat = new THREE.MeshLambertMaterial({ color: 0x3b0764, flatShading: true });

    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.022, 0.92, 6), steelMat);
    blade.position.y = 0.56;
    const guardBell = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
    guardBell.rotation.x = Math.PI;
    guardBell.position.y = 0.12;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.024, 0.032), goldMat);
    cross.position.y = 0.10;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.16, 6), gripMat);
    grip.position.y = 0.0;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMat);
    pommel.position.y = -0.10;
    group.add(blade, guardBell, cross, grip, pommel);
  } else {
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.82, roughness: 0.32 });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x44403c, metalness: 0.8, roughness: 0.3 });

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.32, 0.04), darkMetalMat);
    blade.position.y = 0.78;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), darkMetalMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.56;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.16, 0.052), emberMat);
    core.position.y = 0.78;
    core.userData.pulseEmissive = true;
    core.userData.baseEmissive = 1.05;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.10), guardMat);
    guard.position.y = 0.11;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 6), guardMat);
    grip.position.y = -0.04;
    group.add(blade, tip, core, guard, grip);
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return group;
}

function attachSignatureWeaponToRightSocket(
  mesh: PlayerMeshObjects,
  sigWeapon: THREE.Group,
  kind: SignatureWeaponKind
): void {
  if (kind === 'bernadette_rapier') {
    const socket = mesh.group.getObjectByName('RightArmPose') || mesh.rightHand || mesh.rightArm;
    sigWeapon.position.set(0.015, -0.44, 0.06);
    sigWeapon.rotation.set(Math.PI * 0.56, 0, -0.06);
    socket.add(sigWeapon);
  } else {
    const parent = mesh.weapon?.parent || mesh.rightHand || mesh.rightArm;
    if (mesh.weapon) {
      sigWeapon.position.copy(mesh.weapon.position);
      sigWeapon.rotation.copy(mesh.weapon.rotation);
      sigWeapon.scale.copy(mesh.weapon.scale);
    }
    parent.add(sigWeapon);
  }
  mesh.skinSignatureWeapon = sigWeapon;
}

export function buildMerlinSkinModel(tier: number = 1): PlayerMeshObjects {
  return buildMerlinDetailedSkinModel(tier);
}

export function buildAshaSkinModel(tier: number = 1): PlayerMeshObjects {
  return buildAshaDetailedSkinModel(tier);
}

export function buildBernadetteSkinModel(tier: number = 1): PlayerMeshObjects {
  return buildBernadetteDetailedSkinModel(tier);
}

export function buildDravonSkinModel(tier: number = 1): PlayerMeshObjects {
  return buildDravonDetailedSkinModel(tier);
}

export function buildSkinModelById(skinId: string, tier: number = 1): PlayerMeshObjects | null {
  switch (skinId) {
    case 'alia_mage_female':
      return buildAliaSkinModel(tier);
    case 'merlin_mage_male':
      return buildMerlinSkinModel(tier);
    case 'asha_mage_male':
      return buildAshaSkinModel(tier);
    case 'bernadette_rogue_female':
      return buildBernadetteSkinModel(tier);
    case 'dravon_warrior_male':
      return buildDravonSkinModel(tier);
    default:
      return null;
  }
}