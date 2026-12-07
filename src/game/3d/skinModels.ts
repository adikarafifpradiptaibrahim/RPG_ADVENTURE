import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import {
  createCurvedHairSheetGeo,
  createFemaleHourglassTorsoGeo,
  createStylizedFemaleHeadGeometry,
  createTaperedLimbGeo,
  disableMeshShadows,
} from './femaleAvatarPrimitives';

export const ALIA_SPARK_COUNT = 20;

interface AliaMaterialPalette {
  skinMat: THREE.MeshLambertMaterial;
  headSlotMaterials: THREE.Material[];
  strawHatMat: THREE.MeshLambertMaterial;
  blackRibbonMat: THREE.MeshLambertMaterial;
  hairBaseMat: THREE.MeshLambertMaterial;
  hairShadeMat: THREE.MeshLambertMaterial;
  blouseCreamMat: THREE.MeshLambertMaterial;
  ponchoRedMat: THREE.MeshLambertMaterial;
  ponchoTrimMat: THREE.MeshLambertMaterial;
  corsetDarkMat: THREE.MeshLambertMaterial;
  brassGoldMat: THREE.MeshStandardMaterial;
  skirtUpperMat: THREE.MeshLambertMaterial;
  skirtLowerMat: THREE.MeshLambertMaterial;
  laceIvoryMat: THREE.MeshLambertMaterial;
  bootLeatherMat: THREE.MeshLambertMaterial;
  bootLaceFrontMat: THREE.MeshLambertMaterial;
  bootSoleMat: THREE.MeshLambertMaterial;
  grimoireEmeraldMat: THREE.MeshLambertMaterial;
  grimoirePagesMat: THREE.MeshLambertMaterial;
  sparklePointsMat: THREE.PointsMaterial;
}

interface AliaGeometryPalette {
  headGeo: THREE.BufferGeometry;
  neckGeo: THREE.CylinderGeometry;
  collarRingGeo: THREE.CylinderGeometry;
  collarBowMeshGeo: THREE.BufferGeometry;
  hairCrownHoodGeo: THREE.BufferGeometry;
  hairBackHoodGeo: THREE.BufferGeometry;
  bangLGeo: THREE.BufferGeometry;
  bangRGeo: THREE.BufferGeometry;
  bangCenterWispGeo: THREE.BufferGeometry;
  sideLockGeo: THREE.BufferGeometry;
  backHairMainGeo: THREE.BufferGeometry;
  backHairSideGeo: THREE.BufferGeometry;
  hatCrownGeo: THREE.CylinderGeometry;
  hatBrimGeo: THREE.CylinderGeometry;
  hatBandGeo: THREE.CylinderGeometry;
  hatRibbonTailGeo: THREE.BoxGeometry;
  corsetTorsoGeo: THREE.BufferGeometry;
  bustMeshGeo: THREE.CylinderGeometry;
  blouseUpperChestGeo: THREE.CylinderGeometry;
  buttonsMergedGeo: THREE.BufferGeometry;
  ponchoMainGeo: THREE.BufferGeometry;
  ponchoTrimBandGeo: THREE.CylinderGeometry;
  ponchoTasselsMergedGeo: THREE.BufferGeometry;
  skirtTierTopGeo: THREE.CylinderGeometry;
  skirtTierBottomGeo: THREE.CylinderGeometry;
  skirtLaceTrimGeo: THREE.CylinderGeometry;
  skirtLaceScallopsGeo: THREE.BufferGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  armUpperSleeveGeo: THREE.BufferGeometry;
  armForearmRuffleGeo: THREE.BufferGeometry;
  wristCuffGeo: THREE.CylinderGeometry;
  handGeo: THREE.BoxGeometry;
  thighInnerGeo: THREE.BufferGeometry;
  bootShaftGeo: THREE.BufferGeometry;
  bootCuffGeo: THREE.CylinderGeometry;
  bootFootGeo: THREE.BoxGeometry;
  bootToeGeo: THREE.BoxGeometry;
  bootSoleGeo: THREE.BoxGeometry;
  grimoireCoverGeo: THREE.BoxGeometry;
  grimoirePagesGeo: THREE.BoxGeometry;
  grimoireSpineGeo: THREE.BoxGeometry;
  grimoireCornersGeo: THREE.BufferGeometry;
  bootLacePanelGeo: THREE.BoxGeometry;
}

let cachedAliaMaterials: AliaMaterialPalette | null = null;
let cachedAliaGeometries: AliaGeometryPalette | null = null;

function mergeNonIndexedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  parts.forEach((g, idx) => {
    g.dispose();
    if (normalized[idx] !== g) normalized[idx].dispose();
  });
  return merged || new THREE.BoxGeometry(0.01, 0.01, 0.01);
}

function createStrawTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d8c088';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(166, 134, 72, 0.28)' : 'rgba(245, 232, 186, 0.22)';
    ctx.fillRect(0, y, 64, 2);
  }
  for (let x = 0; x < 64; x += 6) {
    ctx.fillStyle = 'rgba(145, 114, 58, 0.14)';
    ctx.fillRect(x, 0, 2, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

function createBootLaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#3a251a';
  ctx.fillRect(0, 0, 64, 128);

  // Subtle vertical leather seam / tongue darker recessed channel
  ctx.fillStyle = '#27170f';
  ctx.fillRect(21, 8, 22, 112);

  // Stitching borders
  ctx.strokeStyle = '#6c4932';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 8);
  ctx.lineTo(20, 120);
  ctx.moveTo(44, 8);
  ctx.lineTo(44, 120);
  ctx.stroke();

  // Brass eyelets & cross-lacing
  ctx.strokeStyle = '#d4a762';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const yTop = 18 + i * 20;
    const yBot = yTop + 16;
    ctx.beginPath();
    ctx.moveTo(22, yTop);
    ctx.lineTo(42, yBot);
    ctx.moveTo(42, yTop);
    ctx.lineTo(22, yBot);
    ctx.stroke();

    ctx.fillStyle = '#d8b44c';
    ctx.fillRect(19, yTop - 2, 4, 4);
    ctx.fillRect(41, yTop - 2, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGrimoireCoverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Rich Emerald cover base
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#236e46');
  grad.addColorStop(1, '#16462b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Outer gold frame
  ctx.strokeStyle = '#d8b44c';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 108);

  // Inner fine filigree border
  ctx.strokeStyle = '#f3d97d';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 92, 92);

  // Ornate arcane circle & botanical diamond star emblem
  ctx.strokeStyle = '#e7c55a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(64, 64, 18, 0, Math.PI * 2);
  ctx.stroke();

  // Four-point arcane crest
  ctx.fillStyle = '#ffe58f';
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(71, 57);
  ctx.lineTo(94, 64);
  ctx.lineTo(71, 71);
  ctx.lineTo(64, 94);
  ctx.lineTo(57, 71);
  ctx.lineTo(34, 64);
  ctx.lineTo(57, 57);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSoftSparkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 250, 224, 0.85)');
  grad.addColorStop(1, 'rgba(255, 220, 235, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getAliaMaterials(): AliaMaterialPalette {
  if (!cachedAliaMaterials) {
    // Minimalist clean warm-peach Hytale skin (emissive prevents shadow greying; separate front slot ready for future face detail)
    const skinMat = new THREE.MeshLambertMaterial({
      color: 0xecc9a8,
      emissive: 0xecc9a8,
      emissiveIntensity: 0.25,
    });
    const frontFaceBlankMat = new THREE.MeshLambertMaterial({
      color: 0xecc9a8,
      emissive: 0xecc9a8,
      emissiveIntensity: 0.25,
    });

    cachedAliaMaterials = {
      skinMat,
      headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, frontFaceBlankMat, skinMat],
      strawHatMat: new THREE.MeshLambertMaterial({
        color: 0xd8c088,
        map: createStrawTexture(),
        emissive: 0x695730,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      blackRibbonMat: new THREE.MeshLambertMaterial({
        color: 0x222228,
        flatShading: true,
      }),
      hairBaseMat: new THREE.MeshLambertMaterial({
        color: 0x6b4226,
        emissive: 0x2d1a0d,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      hairShadeMat: new THREE.MeshLambertMaterial({
        color: 0x502f18,
        emissive: 0x201108,
        emissiveIntensity: 0.14,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      blouseCreamMat: new THREE.MeshLambertMaterial({
        color: 0xece1cf,
        emissive: 0x5c5346,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      ponchoRedMat: new THREE.MeshLambertMaterial({
        color: 0xa83e36,
        emissive: 0x451512,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      ponchoTrimMat: new THREE.MeshLambertMaterial({
        color: 0x7d2923,
        emissive: 0x330f0c,
        emissiveIntensity: 0.14,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      corsetDarkMat: new THREE.MeshLambertMaterial({
        color: 0x4a3020,
        emissive: 0x1e120b,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      brassGoldMat: new THREE.MeshStandardMaterial({
        color: 0xd8b44c,
        metalness: 0.72,
        roughness: 0.26,
        emissive: 0x6b5314,
        emissiveIntensity: 0.25,
        flatShading: true,
      }),
      skirtUpperMat: new THREE.MeshLambertMaterial({
        color: 0x6e472d,
        emissive: 0x2e1c10,
        emissiveIntensity: 0.14,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      skirtLowerMat: new THREE.MeshLambertMaterial({
        color: 0x593722,
        emissive: 0x24150b,
        emissiveIntensity: 0.14,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      laceIvoryMat: new THREE.MeshLambertMaterial({
        color: 0xf0e6d2,
        emissive: 0x695f4f,
        emissiveIntensity: 0.18,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      bootLeatherMat: new THREE.MeshLambertMaterial({
        color: 0x3a251a,
        emissive: 0x180e09,
        emissiveIntensity: 0.12,
        flatShading: true,
      }),
      bootLaceFrontMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBootLaceTexture(),
        emissive: 0x180e09,
        emissiveIntensity: 0.12,
      }),
      bootSoleMat: new THREE.MeshLambertMaterial({
        color: 0x1e120c,
        flatShading: true,
      }),
      grimoireEmeraldMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createGrimoireCoverTexture(),
        emissive: 0x103820,
        emissiveIntensity: 0.32,
      }),
      grimoirePagesMat: new THREE.MeshLambertMaterial({
        color: 0xf5edd6,
        emissive: 0x4d4636,
        emissiveIntensity: 0.18,
        flatShading: true,
      }),
      sparklePointsMat: new THREE.PointsMaterial({
        size: 0.11,
        map: createSoftSparkTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    };
  }
  return cachedAliaMaterials;
}

function getAliaGeometries(): AliaGeometryPalette {
  if (!cachedAliaGeometries) {
    // Black collar bow merged as 1 lightweight BufferGeometry
    const bowParts: THREE.BufferGeometry[] = [];
    const bowKnot = new THREE.BoxGeometry(0.036, 0.028, 0.026);
    bowParts.push(bowKnot);

    const bowWingL = new THREE.BoxGeometry(0.056, 0.032, 0.018);
    bowWingL.rotateZ(0.24);
    bowWingL.translate(0.036, 0.005, 0.002);
    bowParts.push(bowWingL);

    const bowWingR = new THREE.BoxGeometry(0.056, 0.032, 0.018);
    bowWingR.rotateZ(-0.24);
    bowWingR.translate(-0.036, 0.005, 0.002);
    bowParts.push(bowWingR);

    const tailL = new THREE.BoxGeometry(0.020, 0.075, 0.012);
    tailL.rotateZ(0.22);
    tailL.rotateX(-0.18);
    tailL.translate(0.018, -0.038, 0.006);
    bowParts.push(tailL);

    const tailR = new THREE.BoxGeometry(0.020, 0.075, 0.012);
    tailR.rotateZ(-0.22);
    tailR.rotateX(-0.18);
    tailR.translate(-0.018, -0.038, 0.006);
    bowParts.push(tailR);
    const collarBowMeshGeo = mergeNonIndexedParts(bowParts);

    // Sculpted hair crown hood + back skull cover matching 1:6 oval-V head cleanly
    const hairCrownHoodGeo = new THREE.SphereGeometry(0.172, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hairCrownHoodGeo.scale(0.95, 0.90, 0.96);

    const hairBackHoodGeo = new THREE.CylinderGeometry(0.162, 0.184, 0.26, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9);
    hairBackHoodGeo.scale(0.96, 1.0, 0.92);

    // 2 vertical columns of 4 small brass corset buttons merged into 1 single draw call
    const buttonParts: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 4; row++) {
      const y = -0.040 - row * 0.044;
      for (const side of [-1, 1]) {
        const btn = new THREE.BoxGeometry(0.022, 0.022, 0.018);
        btn.translate(side * 0.032, y, 0.114);
        buttonParts.push(btn);
      }
    }
    const buttonsMergedGeo = mergeNonIndexedParts(buttonParts);

    // Brick-red shoulder poncho body (melebar draping smoothly over bust/chest/upper arms while exposing cream collar & bow above)
    const ponchoMainGeo = new THREE.CylinderGeometry(0.128, 0.282, 0.185, 12, 2, false);
    ponchoMainGeo.rotateY(Math.PI / 12);
    const pPos = ponchoMainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      let z = pPos.getZ(i);
      z *= 0.80; // Slimmer chest-to-back depth so arms stay unobstructed
      const t = THREE.MathUtils.clamp((0.0925 - y) / 0.185, 0, 1);
      // Slight gentle cloth ripple around hem
      const angle = Math.atan2(z, x);
      const ripple = Math.sin(angle * 6) * 0.008 * t;
      pPos.setXYZ(i, x * (1 + ripple), y - Math.abs(Math.cos(angle)) * 0.014 * t, z * (1 + ripple));
    }
    pPos.needsUpdate = true;
    ponchoMainGeo.computeVertexNormals();

    // Dark brick trim collar along lower poncho edge
    const ponchoTrimBandGeo = new THREE.CylinderGeometry(0.270, 0.288, 0.026, 12, 1, true);
    ponchoTrimBandGeo.scale(1.0, 1.0, 0.80);
    ponchoTrimBandGeo.rotateY(Math.PI / 12);

    // 18 Fringed tassels around the poncho edge merged into 1 single draw call
    const tasselParts: THREE.BufferGeometry[] = [];
    const tasselCount = 18;
    for (let i = 0; i < tasselCount; i++) {
      const ang = (i / tasselCount) * Math.PI * 2;
      const tx = Math.cos(ang) * 0.280;
      const tz = Math.sin(ang) * 0.280 * 0.80;
      const ty = -0.020 - Math.abs(Math.cos(ang)) * 0.012;
      const tassel = new THREE.BoxGeometry(0.024, 0.044, 0.016);
      tassel.rotateY(-ang + Math.PI * 0.5);
      tassel.rotateX(Math.sin(ang) > 0 ? 0.12 : -0.12);
      tassel.translate(tx, ty, tz);
      tasselParts.push(tassel);
    }
    const ponchoTasselsMergedGeo = mergeNonIndexedParts(tasselParts);

    // Tiered skirt (top + wider lower tier + ruffled ivory lace hem)
    const skirtTierTopGeo = new THREE.CylinderGeometry(0.132, 0.270, 0.35, 12, 1, false);
    skirtTierTopGeo.scale(1.02, 1.0, 0.88);
    skirtTierTopGeo.rotateY(Math.PI / 12);

    const skirtTierBottomGeo = new THREE.CylinderGeometry(0.242, 0.332, 0.36, 12, 1, false);
    skirtTierBottomGeo.scale(1.02, 1.0, 0.90);
    skirtTierBottomGeo.rotateY(Math.PI / 12);

    const skirtLaceTrimGeo = new THREE.CylinderGeometry(0.328, 0.352, 0.068, 12, 1, true);
    skirtLaceTrimGeo.scale(1.02, 1.0, 0.90);
    skirtLaceTrimGeo.rotateY(Math.PI / 12);

    // Scalloped ivory lace border tabs merged into 1 draw call
    const laceTabs: THREE.BufferGeometry[] = [];
    const scallopCount = 16;
    for (let i = 0; i < scallopCount; i++) {
      const ang = (i / scallopCount) * Math.PI * 2;
      const tab = new THREE.BoxGeometry(0.064, 0.036, 0.018);
      tab.rotateY(-ang + Math.PI * 0.5);
      tab.translate(Math.cos(ang) * 0.348, 0, Math.sin(ang) * 0.348 * 0.90);
      laceTabs.push(tab);
    }
    const skirtLaceScallopsGeo = mergeNonIndexedParts(laceTabs);

    // Grimoire metallic brass corners merged into 1 geometry
    const cornerParts: THREE.BufferGeometry[] = [];
    for (const cy of [-0.145, 0.145]) {
      for (const cz of [-0.105, 0.105]) {
        const corner = new THREE.BoxGeometry(0.064, 0.044, 0.044);
        corner.translate(0.005, cy, cz);
        cornerParts.push(corner);
      }
    }
    const grimoireCornersGeo = mergeNonIndexedParts(cornerParts);

    cachedAliaGeometries = {
      headGeo: createStylizedFemaleHeadGeometry(),
      neckGeo: new THREE.CylinderGeometry(0.048, 0.062, 0.14, 10),
      collarRingGeo: new THREE.CylinderGeometry(0.062, 0.095, 0.072, 10),
      collarBowMeshGeo,
      hairCrownHoodGeo,
      hairBackHoodGeo,
      bangLGeo: createCurvedHairSheetGeo({
        widthTop: 0.135,
        widthBot: 0.055,
        length: 0.135,
        thickness: 0.036,
        cupDepth: 0.018,
        waveZ: 0.010,
      }),
      bangRGeo: createCurvedHairSheetGeo({
        widthTop: 0.135,
        widthBot: 0.055,
        length: 0.135,
        thickness: 0.036,
        cupDepth: 0.018,
        waveZ: 0.010,
      }),
      bangCenterWispGeo: createCurvedHairSheetGeo({
        widthTop: 0.065,
        widthBot: 0.025,
        length: 0.11,
        thickness: 0.028,
        cupDepth: 0.014,
        waveZ: 0.008,
      }),
      sideLockGeo: createCurvedHairSheetGeo({
        widthTop: 0.072,
        widthBot: 0.028,
        length: 0.34,
        thickness: 0.038,
        cupDepth: 0.016,
        waveZ: 0.020,
      }),
      backHairMainGeo: createCurvedHairSheetGeo({
        widthTop: 0.34,
        widthBot: 0.26,
        length: 0.56,
        thickness: 0.062,
        cupDepth: 0.042,
        waveZ: 0.024,
      }),
      backHairSideGeo: createCurvedHairSheetGeo({
        widthTop: 0.14,
        widthBot: 0.058,
        length: 0.50,
        thickness: 0.050,
        cupDepth: 0.024,
        waveZ: 0.024,
      }),
      hatCrownGeo: new THREE.CylinderGeometry(0.186, 0.196, 0.105, 8),
      hatBrimGeo: new THREE.CylinderGeometry(0.325, 0.332, 0.018, 12),
      hatBandGeo: new THREE.CylinderGeometry(0.198, 0.200, 0.028, 8),
      hatRibbonTailGeo: new THREE.BoxGeometry(0.026, 0.012, 0.085),
      corsetTorsoGeo: createFemaleHourglassTorsoGeo({
        totalHeight: 0.44,
        widthScale: 0.94,
        depthScale: 0.74,
        shoulderR: 0.132,
        bustR: 0.142,
        waistR: 0.104,
        hipR: 0.134,
        segments: 10,
      }),
      bustMeshGeo: new THREE.CylinderGeometry(0.088, 0.098, 0.11, 10),
      blouseUpperChestGeo: new THREE.CylinderGeometry(0.088, 0.122, 0.115, 10),
      buttonsMergedGeo,
      ponchoMainGeo,
      ponchoTrimBandGeo,
      ponchoTasselsMergedGeo,
      skirtTierTopGeo,
      skirtTierBottomGeo,
      skirtLaceTrimGeo,
      skirtLaceScallopsGeo,
      shoulderSphereGeo: new THREE.SphereGeometry(0.056, 8, 8),
      armUpperSleeveGeo: createTaperedLimbGeo({
        length: 0.24,
        radiusTop: 0.052,
        radiusMid: 0.046,
        radiusBot: 0.042,
        midFraction: 0.5,
        segments: 8,
      }),
      armForearmRuffleGeo: createTaperedLimbGeo({
        length: 0.23,
        radiusTop: 0.046,
        radiusMid: 0.062,
        radiusBot: 0.040,
        midFraction: 0.74,
        segments: 8,
      }),
      wristCuffGeo: new THREE.CylinderGeometry(0.042, 0.036, 0.028, 8),
      handGeo: new THREE.BoxGeometry(0.062, 0.076, 0.066),
      thighInnerGeo: createTaperedLimbGeo({
        length: 0.44,
        radiusTop: 0.058,
        radiusMid: 0.048,
        radiusBot: 0.042,
        midFraction: 0.48,
        segments: 8,
      }),
      bootShaftGeo: createTaperedLimbGeo({
        length: 0.39,
        radiusTop: 0.054,
        radiusMid: 0.052,
        radiusBot: 0.044,
        midFraction: 0.4,
        segments: 8,
      }),
      bootCuffGeo: new THREE.CylinderGeometry(0.058, 0.055, 0.036, 8),
      bootFootGeo: new THREE.BoxGeometry(0.104, 0.095, 0.165),
      bootToeGeo: new THREE.BoxGeometry(0.096, 0.064, 0.065),
      bootSoleGeo: new THREE.BoxGeometry(0.112, 0.030, 0.235),
      grimoireCoverGeo: new THREE.BoxGeometry(0.058, 0.32, 0.23),
      grimoirePagesGeo: new THREE.BoxGeometry(0.042, 0.295, 0.205),
      grimoireSpineGeo: new THREE.BoxGeometry(0.066, 0.326, 0.032),
      grimoireCornersGeo,
      bootLacePanelGeo: new THREE.BoxGeometry(0.068, 0.25, 0.022),
    };
  }
  return cachedAliaGeometries;
}

function buildAliaSparklePoints(): THREE.Points {
  const mats = getAliaMaterials();
  const positions = new Float32Array(ALIA_SPARK_COUNT * 3);
  const colors = new Float32Array(ALIA_SPARK_COUNT * 3);
  const baseOffsets = new Float32Array(ALIA_SPARK_COUNT * 4); // x, y, z, phase

  const gold = new THREE.Color(0xffe89e);
  const pastelPink = new THREE.Color(0xffb7d5);

  for (let i = 0; i < ALIA_SPARK_COUNT; i++) {
    const isBookCluster = i < 12;
    const angle = (i / (isBookCluster ? 12 : 8)) * Math.PI * 2;
    const radius = isBookCluster ? 0.18 + (i % 3) * 0.055 : 0.13 + (i % 3) * 0.045;
    const anchorX = isBookCluster ? 0.34 : -0.25;
    const anchorY = isBookCluster ? 1.05 : 1.00;
    const anchorZ = isBookCluster ? 0.17 : 0.15;

    const bx = anchorX + Math.cos(angle) * radius;
    const by = anchorY + ((i % 5) - 2) * 0.075;
    const bz = anchorZ + Math.sin(angle) * radius;

    positions[i * 3 + 0] = bx;
    positions[i * 3 + 1] = by;
    positions[i * 3 + 2] = bz;

    baseOffsets[i * 4 + 0] = bx;
    baseOffsets[i * 4 + 1] = by;
    baseOffsets[i * 4 + 2] = bz;
    baseOffsets[i * 4 + 3] = i * 0.85;

    const col = i % 2 === 0 ? gold : pastelPink;
    colors[i * 3 + 0] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const points = new THREE.Points(geo, mats.sparklePointsMat);
  points.name = 'AliaMagicSparkles';
  points.frustumCulled = false;
  points.userData.baseOffsets = baseOffsets;
  return points;
}

/**
 * Menggerakkan efek partikel kilau pastel-emas skin kosmetik (0 alokasi per frame).
 */
export function animateSkinVisuals(
  playerMesh: PlayerMeshObjects | null | undefined,
  elapsedTime: number,
  isSwimming = false
): void {
  const pts = playerMesh?.skinParticles;
  if (!pts) return;
  pts.visible = !isSwimming;
  if (isSwimming) return;

  const baseOffsets = pts.userData?.baseOffsets as Float32Array | undefined;
  const posAttr = pts.geometry?.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!baseOffsets || !posAttr) return;

  for (let i = 0; i < ALIA_SPARK_COUNT; i++) {
    const bx = baseOffsets[i * 4 + 0];
    const by = baseOffsets[i * 4 + 1];
    const bz = baseOffsets[i * 4 + 2];
    const phase = baseOffsets[i * 4 + 3];
    const t = elapsedTime * 2.1 + phase;
    posAttr.setXYZ(
      i,
      bx + Math.cos(t) * 0.032,
      by + Math.sin(t * 1.3) * 0.048,
      bz + Math.sin(t * 0.9) * 0.032
    );
  }
  posAttr.needsUpdate = true;
}

/**
 * Membangun model 3D skin kosmetik perdana:
 * "Alia — Pengembara Pustaka" (Mage Wanita).
 * Mempertahankan 100% nama pivot animasi (`head`, `torso`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`, `weapon`)
 * dan `userData.basePos` yang identik dengan hero wanita agar walk/sprint/skill/swim/boat/mount bekerja normal.
 */
export function buildAliaSkinModel(tier: number = 1): PlayerMeshObjects {
  const group = new THREE.Group();
  group.name = 'AliaSkinRoot';
  const charClass: CharacterClass = 'mage';
  const mats = getAliaMaterials();
  const geos = getAliaGeometries();

  // 1. Torso Korset Cokelat Tua & Kancing Kuningan + Ponco Berumbai + Rok Bertingkat (y = 1.30)
  const body = new THREE.Mesh(geos.corsetTorsoGeo, mats.corsetDarkMat);
  body.name = 'AliaCorsetBody';
  body.position.set(0, 1.30, 0);
  body.userData.basePos = new THREE.Vector3(0, 1.30, 0);
  body.userData.defaultPos = body.userData.basePos.clone();
  body.castShadow = true;
  group.add(body);

  const bust = new THREE.Mesh(geos.bustMeshGeo, mats.blouseCreamMat);
  bust.position.set(0, 0.115, 0.068);
  bust.scale.set(0.95, 1.0, 0.78);
  body.add(bust);

  const blouseChest = new THREE.Mesh(geos.blouseUpperChestGeo, mats.blouseCreamMat);
  blouseChest.position.set(0, 0.18, 0.008);
  blouseChest.scale.set(0.95, 1.0, 0.78);
  body.add(blouseChest);

  // Brass corset front buttons (merged 8 buttons -> 1 mesh)
  const corsetButtons = new THREE.Mesh(geos.buttonsMergedGeo, mats.brassGoldMat);
  body.add(corsetButtons);

  // Cute tiny black ribbon bow at the collar center (visible cleanly above poncho neckline)
  const bowMesh = new THREE.Mesh(geos.collarBowMeshGeo, mats.blackRibbonMat);
  bowMesh.position.set(0, 0.210, 0.106);
  body.add(bowMesh);

  // Brick-red shoulder poncho + darker trim + 1-draw-call fringed tassels
  const poncho = new THREE.Mesh(geos.ponchoMainGeo, mats.ponchoRedMat);
  poncho.position.set(0, 0.112, 0.004);
  poncho.castShadow = true;

  const ponchoTrim = new THREE.Mesh(geos.ponchoTrimBandGeo, mats.ponchoTrimMat);
  ponchoTrim.position.set(0, 0.022, 0.004);

  const ponchoTassels = new THREE.Mesh(geos.ponchoTasselsMergedGeo, mats.ponchoTrimMat);
  ponchoTassels.position.set(0, 0.012, 0.004);
  body.add(poncho, ponchoTrim, ponchoTassels);

  // Tiered A-Line Cottagecore Skirt & Scalloped Cream Ivory Lace Bottom
  const skirtTop = new THREE.Mesh(geos.skirtTierTopGeo, mats.skirtUpperMat);
  skirtTop.position.set(0, -0.31, 0);
  skirtTop.castShadow = true;

  const skirtBottom = new THREE.Mesh(geos.skirtTierBottomGeo, mats.skirtLowerMat);
  skirtBottom.position.set(0, -0.61, 0);
  skirtBottom.castShadow = true;

  const skirtLace = new THREE.Mesh(geos.skirtLaceTrimGeo, mats.laceIvoryMat);
  skirtLace.position.set(0, -0.82, 0);

  const skirtScallops = new THREE.Mesh(geos.skirtLaceScallopsGeo, mats.laceIvoryMat);
  skirtScallops.position.set(0, -0.86, 0);

  body.add(skirtTop, skirtBottom, skirtLace, skirtScallops);

  // Hidden pivot dummy for `cape` so animateMageWalk never throws undefined property errors
  const cape = new THREE.Mesh();
  cape.name = 'AliaHiddenCapePivot';
  cape.position.set(0, 1.49, -0.155);
  cape.visible = false;
  group.add(cape);

  // 2. Head Group (Minimalist Clean Warm Face + Straw Boater Hat + Layered Chestnut Hair)
  const headGroup = new THREE.Group();
  headGroup.name = 'AliaHeadGroup';
  headGroup.position.set(0, 1.715, 0);
  headGroup.userData.basePos = new THREE.Vector3(0, 1.715, 0);
  headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

  const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
  headMesh.name = 'AliaHead';
  disableMeshShadows(headMesh);
  headGroup.add(headMesh);

  // Slender neck + cream collar base bridging smoothly into blouse
  const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
  neckMesh.position.set(0, -0.158, 0);
  disableMeshShadows(neckMesh);
  const collarRing = new THREE.Mesh(geos.collarRingGeo, mats.blouseCreamMat);
  collarRing.position.set(0, -0.205, 0.004);
  headGroup.add(neckMesh, collarRing);

  // Full skull hair hood & back shell (0% bald gaps under boater hat!)
  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, mats.hairBaseMat);
  crownHood.position.set(0, 0.068, -0.014);
  const backHood = new THREE.Mesh(geos.hairBackHoodGeo, mats.hairShadeMat);
  backHood.position.set(0, -0.01, -0.025);
  disableMeshShadows(crownHood);
  disableMeshShadows(backHood);
  headGroup.add(crownHood, backHood);

  // Soft parted front bangs + cheek framing wavy locks
  const bangL = new THREE.Mesh(geos.bangLGeo, mats.hairBaseMat);
  bangL.position.set(0.062, 0.088, 0.138);
  bangL.rotation.set(-0.20, 0.24, -0.24);
  const bangR = new THREE.Mesh(geos.bangRGeo, mats.hairBaseMat);
  bangR.position.set(-0.062, 0.088, 0.138);
  bangR.rotation.set(-0.20, -0.24, 0.24);
  const bangCenter = new THREE.Mesh(geos.bangCenterWispGeo, mats.hairShadeMat);
  bangCenter.position.set(0.012, 0.094, 0.146);
  bangCenter.rotation.set(-0.22, 0.04, -0.14);

  const sideLockL = new THREE.Mesh(geos.sideLockGeo, mats.hairBaseMat);
  sideLockL.position.set(0.144, -0.135, 0.060);
  sideLockL.rotation.set(0.06, 0.26, -0.07);
  const sideLockR = new THREE.Mesh(geos.sideLockGeo, mats.hairBaseMat);
  sideLockR.position.set(-0.144, -0.135, 0.060);
  sideLockR.rotation.set(0.06, -0.26, 0.07);

  disableMeshShadows(bangL);
  disableMeshShadows(bangR);
  disableMeshShadows(bangCenter);
  disableMeshShadows(sideLockL);
  disableMeshShadows(sideLockR);
  headGroup.add(bangL, bangR, bangCenter, sideLockL, sideLockR);

  // Flowing wavy back chestnut hair cascade (sways softly via hairGroup)
  const hairGroup = new THREE.Group();
  hairGroup.name = 'AliaLongHair';
  hairGroup.position.set(0, 0.015, -0.128);
  hairGroup.rotation.x = 0.08;

  const backMain = new THREE.Mesh(geos.backHairMainGeo, mats.hairBaseMat);
  backMain.position.set(0, -0.27, -0.032);
  const backSideL = new THREE.Mesh(geos.backHairSideGeo, mats.hairShadeMat);
  backSideL.position.set(0.115, -0.24, -0.020);
  backSideL.rotation.set(0.03, 0.14, 0.05);
  const backSideR = new THREE.Mesh(geos.backHairSideGeo, mats.hairShadeMat);
  backSideR.position.set(-0.115, -0.24, -0.020);
  backSideR.rotation.set(0.03, -0.14, -0.05);
  disableMeshShadows(backMain);
  disableMeshShadows(backSideL);
  disableMeshShadows(backSideR);
  hairGroup.add(backMain, backSideL, backSideR);
  headGroup.add(hairGroup);

  // Straw Boater Hat (#d8c088) with Flat Wide Brim + Black Band (#222228)
  const hatGroup = new THREE.Group();
  hatGroup.name = 'AliaStrawBoaterHat';
  hatGroup.position.set(0, 0.155, -0.012);
  hatGroup.rotation.set(-0.05, 0, 0.02);

  const hatBrim = new THREE.Mesh(geos.hatBrimGeo, mats.strawHatMat);
  const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.strawHatMat);
  hatCrown.position.y = 0.058;
  const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.blackRibbonMat);
  hatBand.position.y = 0.022;

  const ribbonTailL = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailL.position.set(-0.05, 0.014, -0.225);
  ribbonTailL.rotation.set(0.12, 0.30, 0);
  const ribbonTailR = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailR.position.set(0.04, 0.014, -0.225);
  ribbonTailR.rotation.set(0.12, -0.25, 0);

  hatGroup.add(hatBrim, hatCrown, hatBand, ribbonTailL, ribbonTailR);
  disableMeshShadows(hatGroup);
  headGroup.add(hatGroup);

  group.add(headGroup);

  // 3. Arms with Cream Ruffled Blouse Sleeves & Smooth Skin Hands
  const buildAliaArm = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const armX = 0.212 * sign;
    const arm = new THREE.Group();
    arm.name = isLeft ? 'AliaLeftArm' : 'AliaRightArm';
    arm.position.set(armX, 1.475, 0.005);
    arm.userData.basePos = new THREE.Vector3(armX, 1.475, 0.005);
    arm.userData.defaultPos = arm.userData.basePos.clone();

    const shoulderJoint = new THREE.Mesh(geos.shoulderSphereGeo, mats.blouseCreamMat);
    shoulderJoint.position.set(-0.008 * sign, -0.008, 0);
    const upperSleeve = new THREE.Mesh(geos.armUpperSleeveGeo, mats.blouseCreamMat);
    upperSleeve.castShadow = true;
    arm.add(shoulderJoint, upperSleeve);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.23, 0);
    forearm.rotation.x = isLeft ? -0.14 : -0.20;
    const forearmSleeve = new THREE.Mesh(geos.armForearmRuffleGeo, mats.blouseCreamMat);
    forearmSleeve.castShadow = true;
    const cuffBand = new THREE.Mesh(geos.wristCuffGeo, mats.laceIvoryMat);
    cuffBand.position.set(0, -0.225, 0);
    forearm.add(forearmSleeve, cuffBand);

    const hand = new THREE.Group();
    hand.position.set(0, -0.245, 0.004);
    const handMesh = new THREE.Mesh(geos.handGeo, mats.skinMat);
    handMesh.position.set(0, -0.036, 0.010);
    disableMeshShadows(handMesh);
    hand.add(handMesh);

    forearm.add(hand);
    arm.add(forearm);
    group.add(arm);
    return { arm, forearm, hand };
  };

  const { arm: rightArm, hand: rightHand } = buildAliaArm(false);
  const { arm: leftArm, forearm: leftForearm, hand: leftHand } = buildAliaArm(true);

  // Mounted right-hand Mage weapon slot (clears poncho & holds equipped staff seamlessly)
  const defaultStaff = createWeaponMesh('mage_scholar_wood', tier >= 3 ? 3 : 0);
  const weapon = new THREE.Group();
  weapon.name = 'MageStaff';
  weapon.add(defaultStaff);
  weapon.position.set(-0.080, 0.0, 0.095);
  weapon.rotation.set(0.30, 0.08, 0.24);
  weapon.userData.defaultRotZ = 0.24;
  rightHand.add(weapon);

  const orbMesh = (defaultStaff.getObjectByName('StaffFloatingCrystal') as THREE.Mesh) || undefined;
  const orbRing = (defaultStaff.getObjectByName('StaffFloatingRuneRing') as THREE.Mesh) || undefined;

  // 4. Emerald Grimoire (#1e5c3a) held/floating neatly beside Left Hand
  const grimoire = new THREE.Group();
  grimoire.name = 'FloatingGrimoire';

  const gCover = new THREE.Mesh(geos.grimoireCoverGeo, mats.grimoireEmeraldMat);
  gCover.castShadow = true;
  const gPages = new THREE.Mesh(geos.grimoirePagesGeo, mats.grimoirePagesMat);
  gPages.position.x = 0.012;
  const gSpine = new THREE.Mesh(geos.grimoireSpineGeo, mats.ponchoTrimMat);
  gSpine.position.set(-0.028, 0, 0);
  const gCorners = new THREE.Mesh(geos.grimoireCornersGeo, mats.brassGoldMat);

  grimoire.add(gCover, gPages, gSpine, gCorners);
  grimoire.position.set(0.34, 1.04, 0.16);
  grimoire.rotation.set(0.24, -0.52, 0.14);
  grimoire.userData.defaultX = 0.34;
  grimoire.userData.defaultY = 1.04;
  grimoire.userData.defaultZ = 0.16;
  grimoire.userData.defaultRotX = 0.24;
  grimoire.userData.defaultRotY = -0.52;
  grimoire.userData.defaultRotZ = 0.14;
  group.add(grimoire);

  // 5. Legs & Dark Brown Laced Leather Boots (sole grounded cleanly at y = 0.00)
  const buildAliaLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(posX, 0.96, 0);
    const sign = isLeft ? 1 : -1;
    leg.rotation.z = -0.026 * sign;
    leg.rotation.y = 0.036 * sign;

    const thigh = new THREE.Mesh(geos.thighInnerGeo, mats.skinMat);
    disableMeshShadows(thigh);
    leg.add(thigh);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.44, 0);

    const shinBoot = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
    shinBoot.castShadow = true;

    const bootLacePanel = new THREE.Mesh(geos.bootLacePanelGeo, mats.bootLaceFrontMat);
    bootLacePanel.position.set(0, -0.18, 0.044);

    const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
    bootCuff.position.set(0, -0.015, 0);

    const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
    bootFoot.position.set(0, -0.435, 0.012);

    const bootToe = new THREE.Mesh(geos.bootToeGeo, mats.bootLeatherMat);
    bootToe.position.set(0, -0.452, 0.105);

    const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
    sole.position.set(0, -0.504, 0.024);
    sole.receiveShadow = true;

    kneeGroup.add(shinBoot, bootLacePanel, bootCuff, bootFoot, bootToe, sole);
    leg.add(kneeGroup);
    group.add(leg);
    return { leg, knee: kneeGroup };
  };

  const leftLegObj = buildAliaLeg(0.108, true);
  const rightLegObj = buildAliaLeg(-0.108, false);

  // 6. Lightweight 20-Particle Pastel-Gold Sparkle Cloud (1 single THREE.Points)
  const skinParticles = buildAliaSparklePoints();
  group.add(skinParticles);

  return {
    group,
    leftArm,
    rightArm,
    leftForearm,
    leftHand,
    rightHand,
    leftLeg: leftLegObj.leg,
    rightLeg: rightLegObj.leg,
    leftKnee: leftLegObj.knee,
    rightKnee: rightLegObj.knee,
    weapon,
    cape,
    body,
    head: headGroup as unknown as THREE.Mesh,
    charClass,
    gender: 'female',
    skinId: 'alia_mage_female',
    tier,
    hairGroup,
    orbMesh,
    orbRing,
    grimoire,
    skinParticles,
  };
}
