import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterClass } from '../../types/game';
import { PlayerMeshObjects } from './models';
import { createWeaponMesh } from './weaponModels';
import { createHeroicKnightMesh } from './KnightModel';
import { createHeroicMageMesh } from './MageModel';
import { createBlockyHunterMesh } from './playerModel';
import {
  createFemaleHourglassTorsoGeo,
  createStylizedFemaleHeadGeometry,
  createTaperedLimbGeo,
  disableMeshShadows,
} from './femaleAvatarPrimitives';

export const ALIA_SPARK_COUNT = 24;

interface AliaMaterialPalette {
  skinMat: THREE.MeshLambertMaterial;
  faceMat: THREE.MeshLambertMaterial;
  headSlotMaterials: THREE.Material[];
  strawCrownMat: THREE.MeshLambertMaterial;
  strawBrimTopMat: THREE.MeshLambertMaterial;
  strawBrimUnderMat: THREE.MeshLambertMaterial;
  blackRibbonMat: THREE.MeshLambertMaterial;
  hairBaseMat: THREE.MeshLambertMaterial;
  hairFrontSoftMat: THREE.MeshLambertMaterial;
  hairHighlightMat: THREE.MeshLambertMaterial;
  hairInnerMat: THREE.MeshLambertMaterial;
  blouseCreamMat: THREE.MeshLambertMaterial;
  blousePleatMat: THREE.MeshLambertMaterial;
  ponchoRedMat: THREE.MeshLambertMaterial;
  ponchoFringeMat: THREE.MeshLambertMaterial;
  corsetDarkMat: THREE.MeshLambertMaterial;
  brassGoldMat: THREE.MeshStandardMaterial;
  skirtUpperMat: THREE.MeshLambertMaterial;
  skirtLowerMat: THREE.MeshLambertMaterial;
  petticoatIvoryMat: THREE.MeshLambertMaterial;
  bootLeatherMat: THREE.MeshLambertMaterial;
  bootLaceFrontMat: THREE.MeshLambertMaterial;
  bootSoleMat: THREE.MeshLambertMaterial;
  grimoireEmeraldMat: THREE.MeshLambertMaterial;
  grimoireSpineMat: THREE.MeshLambertMaterial;
  grimoirePagesMat: THREE.MeshLambertMaterial;
  sparklePointsMat: THREE.PointsMaterial;
}

interface AliaGeometryPalette {
  headGeo: THREE.BufferGeometry;
  neckGeo: THREE.CylinderGeometry;
  collarRingGeo: THREE.CylinderGeometry;
  collarRuffleGeo: THREE.BufferGeometry;
  collarBowMeshGeo: THREE.BufferGeometry;
  hairCrownHoodGeo: THREE.BufferGeometry;
  hairSideBackWrapGeo: THREE.BufferGeometry;
  bangsSculptedGeo: THREE.BufferGeometry;
  sideLocksFrontGeo: THREE.BufferGeometry;
  sideLocksOuterGeo: THREE.BufferGeometry;
  backHairUnderMantleGeo: THREE.BufferGeometry;
  backHairFeatheredMidGeo: THREE.BufferGeometry;
  backHairFeatheredOuterGeo: THREE.BufferGeometry;
  hatCrownGeo: THREE.CylinderGeometry;
  hatBandGeo: THREE.CylinderGeometry;
  hatBrimTopGeo: THREE.CylinderGeometry;
  hatBrimUnderGeo: THREE.CylinderGeometry;
  corsetTorsoGeo: THREE.BufferGeometry;
  bustMeshGeo: THREE.CylinderGeometry;
  blouseChestPleatGeo: THREE.CylinderGeometry;
  buttonsMergedGeo: THREE.BufferGeometry;
  openPonchoBodyGeo: THREE.BufferGeometry;
  openPonchoTasselsGeo: THREE.BufferGeometry;
  armPonchoCapGeo: THREE.BufferGeometry;
  armPonchoTasselsGeo: THREE.BufferGeometry;
  skirtTierTopGeo: THREE.BufferGeometry;
  skirtTierBottomGeo: THREE.BufferGeometry;
  petticoatFlutedGeo: THREE.BufferGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  armUpperInnerGeo: THREE.BufferGeometry;
  armForearmPuffGeo: THREE.BufferGeometry;
  armElbowBandGeo: THREE.CylinderGeometry;
  wristCuffGeo: THREE.CylinderGeometry;
  handGeo: THREE.BoxGeometry;
  thighInnerGeo: THREE.BufferGeometry;
  bootShaftGeo: THREE.BufferGeometry;
  bootLacePanelGeo: THREE.BoxGeometry;
  bootCuffGeo: THREE.CylinderGeometry;
  bootFootGeo: THREE.BoxGeometry;
  bootToeGeo: THREE.BoxGeometry;
  bootSoleGeo: THREE.BoxGeometry;
  grimoireCoverFrontGeo: THREE.BoxGeometry;
  grimoireCoverBackGeo: THREE.BoxGeometry;
  grimoirePagesGeo: THREE.BoxGeometry;
  grimoireSpineGeo: THREE.BoxGeometry;
  grimoireCornersGeo: THREE.BufferGeometry;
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

function normalizeAngle(rad: number): number {
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

function createAliaFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dfb896';
  ctx.fillRect(0, 0, 512, 512);

  const browShadow = ctx.createLinearGradient(0, 0, 0, 235);
  browShadow.addColorStop(0, 'rgba(128, 84, 54, 0.30)');
  browShadow.addColorStop(0.65, 'rgba(148, 102, 70, 0.12)');
  browShadow.addColorStop(1, 'rgba(223, 184, 150, 0)');
  ctx.fillStyle = browShadow;
  ctx.fillRect(0, 0, 512, 235);

  const chinShade = ctx.createRadialGradient(256, 275, 110, 256, 285, 290);
  chinShade.addColorStop(0, 'rgba(248, 218, 192, 0.18)');
  chinShade.addColorStop(0.75, 'rgba(223, 184, 150, 0)');
  chinShade.addColorStop(1, 'rgba(164, 114, 82, 0.24)');
  ctx.fillStyle = chinShade;
  ctx.fillRect(0, 0, 512, 512);

  const drawBlush = (cx: number, cy: number) => {
    const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    blush.addColorStop(0, 'rgba(226, 118, 112, 0.34)');
    blush.addColorStop(0.6, 'rgba(232, 138, 128, 0.13)');
    blush.addColorStop(1, 'rgba(232, 138, 128, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(136, 354);
  drawBlush(376, 354);

  const drawSeaBlueEye = (cx: number, isRight: boolean) => {
    const dir = isRight ? 1 : -1;
    const cy = 304;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 50 * dir, cy + 5);
    ctx.bezierCurveTo(cx - 32 * dir, cy - 32, cx + 28 * dir, cy - 32, cx + 52 * dir, cy - 3);
    ctx.bezierCurveTo(cx + 36 * dir, cy + 28, cx - 24 * dir, cy + 28, cx - 50 * dir, cy + 5);
    ctx.closePath();

    const scleraGrad = ctx.createLinearGradient(cx, cy - 30, cx, cy + 26);
    scleraGrad.addColorStop(0, '#cfd9e3');
    scleraGrad.addColorStop(0.32, '#f9fbff');
    scleraGrad.addColorStop(1, '#f3f7fc');
    ctx.fillStyle = scleraGrad;
    ctx.fill();
    ctx.clip();

    const ix = cx + 2 * dir;
    const iy = cy + 1;
    const irisGrad = ctx.createLinearGradient(ix, iy - 32, ix, iy + 32);
    irisGrad.addColorStop(0, '#092248');
    irisGrad.addColorStop(0.35, '#135791');
    irisGrad.addColorStop(0.72, '#2ba0d6');
    irisGrad.addColorStop(1, '#84ecff');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ix, iy, 31, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#091b38';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(ix, iy, 31, 32, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#08152c';
    ctx.beginPath();
    ctx.ellipse(ix, iy + 1, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(174, 248, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(ix, iy + 17, 16, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(8, 22, 48, 0.30)';
    ctx.fillRect(cx - 56, cy - 36, 112, 20);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - 12, iy - 9, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + 11, iy + 10, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#261712';
    ctx.lineWidth = 9.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 50 * dir, cy + 5);
    ctx.bezierCurveTo(cx - 32 * dir, cy - 32, cx + 28 * dir, cy - 32, cx + 54 * dir, cy - 4);
    ctx.stroke();

    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(cx + 46 * dir, cy - 5);
    ctx.quadraticCurveTo(cx + 55 * dir, cy - 8, cx + 61 * dir, cy - 13);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(80, 50, 38, 0.50)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 26 * dir, cy + 22);
    ctx.quadraticCurveTo(cx + 6 * dir, cy + 28, cx + 38 * dir, cy + 15);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(128, 84, 60, 0.54)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 38 * dir, cy - 22);
    ctx.quadraticCurveTo(cx, cy - 38, cx + 42 * dir, cy - 22);
    ctx.stroke();

    ctx.strokeStyle = '#5a3620';
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 44 * dir, cy - 44);
    ctx.quadraticCurveTo(cx + 2 * dir, cy - 55, cx + 46 * dir, cy - 46);
    ctx.stroke();
  };

  drawSeaBlueEye(164, false);
  drawSeaBlueEye(348, true);

  ctx.fillStyle = 'rgba(154, 102, 72, 0.45)';
  ctx.beginPath();
  ctx.ellipse(256, 366, 4.2, 3.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(208, 108, 102, 0.36)';
  ctx.beginPath();
  ctx.ellipse(256, 414, 24, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#924540';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(230, 408);
  ctx.quadraticCurveTo(256, 422, 282, 408);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createStrawTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(142, 108, 48, 0.22)' : 'rgba(255, 245, 210, 0.18)';
    ctx.fillRect(0, y, 64, 2);
  }
  for (let x = 0; x < 64; x += 6) {
    ctx.fillStyle = 'rgba(130, 96, 44, 0.12)';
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

function createBlousePleatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ece0c6';
  ctx.fillRect(0, 0, 64, 64);

  for (let x = 4; x < 64; x += 8) {
    ctx.fillStyle = 'rgba(154, 130, 96, 0.42)';
    ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.52)';
    ctx.fillRect(x + 2, 0, 2, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBootLaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#483022';
  ctx.fillRect(0, 0, 64, 128);

  ctx.fillStyle = '#2c1c13';
  ctx.fillRect(19, 8, 26, 112);

  ctx.strokeStyle = '#7e583e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 8);
  ctx.lineTo(18, 120);
  ctx.moveTo(46, 8);
  ctx.lineTo(46, 120);
  ctx.stroke();

  ctx.strokeStyle = '#dfb86e';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const yTop = 18 + i * 20;
    const yBot = yTop + 16;
    ctx.beginPath();
    ctx.moveTo(20, yTop);
    ctx.lineTo(44, yBot);
    ctx.moveTo(44, yTop);
    ctx.lineTo(20, yBot);
    ctx.stroke();

    ctx.fillStyle = '#deb54c';
    ctx.fillRect(17, yTop - 2, 4, 4);
    ctx.fillRect(43, yTop - 2, 4, 4);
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

  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#27754a');
  grad.addColorStop(1, '#17482c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#e0b952';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 108);

  ctx.strokeStyle = '#f3da82';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 92, 92);

  ctx.strokeStyle = '#ecd16e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 64, 15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffeaa0';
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
    const skinMat = new THREE.MeshLambertMaterial({
      color: 0xdfb896,
      emissive: 0xdfb896,
      emissiveIntensity: 0.18,
    });

    const faceTex = createAliaFaceTexture();
    const faceMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: faceTex,
      emissive: 0xffffff,
      emissiveMap: faceTex,
      emissiveIntensity: 0.16,
    });

    cachedAliaMaterials = {
      skinMat,
      faceMat,
      headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat],
      strawCrownMat: new THREE.MeshLambertMaterial({
        color: 0xd9be7e,
        map: createStrawTexture('#d9be7e'),
        emissive: 0x6b5832,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      strawBrimTopMat: new THREE.MeshLambertMaterial({
        color: 0xe4cb8f,
        map: createStrawTexture('#e4cb8f'),
        emissive: 0x705e36,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      strawBrimUnderMat: new THREE.MeshLambertMaterial({
        color: 0xc0a364,
        emissive: 0x524224,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      blackRibbonMat: new THREE.MeshLambertMaterial({
        color: 0x221e1f,
        flatShading: true,
      }),
      hairBaseMat: new THREE.MeshLambertMaterial({
        color: 0x7b5334,
        emissive: 0x382313,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      hairFrontSoftMat: new THREE.MeshLambertMaterial({
        color: 0x7e5536,
        emissive: 0x3b2514,
        emissiveIntensity: 0.22,
        flatShading: false,
        side: THREE.DoubleSide,
      }),
      hairHighlightMat: new THREE.MeshLambertMaterial({
        color: 0x8f6441,
        emissive: 0x422b17,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      hairInnerMat: new THREE.MeshLambertMaterial({
        color: 0x5d3b22,
        emissive: 0x29180d,
        emissiveIntensity: 0.18,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      blouseCreamMat: new THREE.MeshLambertMaterial({
        color: 0xece0c6,
        emissive: 0x5d5344,
        emissiveIntensity: 0.16,
        flatShading: false,
      }),
      blousePleatMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBlousePleatTexture(),
        emissive: 0x5d5344,
        emissiveIntensity: 0.16,
      }),
      ponchoRedMat: new THREE.MeshLambertMaterial({
        color: 0xb4483a,
        emissive: 0x4d1b15,
        emissiveIntensity: 0.17,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      ponchoFringeMat: new THREE.MeshLambertMaterial({
        color: 0x8a2f24,
        emissive: 0x3b120d,
        emissiveIntensity: 0.15,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      corsetDarkMat: new THREE.MeshLambertMaterial({
        color: 0x513523,
        emissive: 0x26170e,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      brassGoldMat: new THREE.MeshStandardMaterial({
        color: 0xe0b84f,
        metalness: 0.72,
        roughness: 0.26,
        emissive: 0x785c18,
        emissiveIntensity: 0.28,
        flatShading: true,
      }),
      skirtUpperMat: new THREE.MeshLambertMaterial({
        color: 0x755134,
        emissive: 0x332012,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      skirtLowerMat: new THREE.MeshLambertMaterial({
        color: 0x5d3d25,
        emissive: 0x26170d,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      petticoatIvoryMat: new THREE.MeshLambertMaterial({
        color: 0xefe1c0,
        emissive: 0x625845,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      bootLeatherMat: new THREE.MeshLambertMaterial({
        color: 0x483022,
        emissive: 0x1d110b,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      bootLaceFrontMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBootLaceTexture(),
        emissive: 0x1d110b,
        emissiveIntensity: 0.14,
      }),
      bootSoleMat: new THREE.MeshLambertMaterial({
        color: 0x2c1c13,
        flatShading: true,
      }),
      grimoireEmeraldMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createGrimoireCoverTexture(),
        emissive: 0x133e24,
        emissiveIntensity: 0.36,
      }),
      grimoireSpineMat: new THREE.MeshLambertMaterial({
        color: 0x144228,
        emissive: 0x0b2617,
        emissiveIntensity: 0.22,
        flatShading: true,
      }),
      grimoirePagesMat: new THREE.MeshLambertMaterial({
        color: 0xf0e4cc,
        emissive: 0x4d4636,
        emissiveIntensity: 0.18,
        flatShading: true,
      }),
      sparklePointsMat: new THREE.PointsMaterial({
        size: 0.095,
        map: createSoftSparkTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    };
  }
  return cachedAliaMaterials;
}

function buildTaperedHairLeafGeo(opts: {
  width: number;
  length: number;
  thickness: number;
  bendZ?: number;
  curveX?: number;
  waveAmp?: number;
  tipWidth?: number;
}): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(opts.width, opts.length, opts.thickness, 3, 8, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfLen = opts.length * 0.5 || 0.001;
  const bendZ = opts.bendZ ?? 0;
  const curveX = opts.curveX ?? 0;
  const waveAmp = opts.waveAmp ?? 0;
  const tipWidth = opts.tipWidth ?? 0.08;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const tY = THREE.MathUtils.clamp((halfLen - y) / opts.length, 0, 1);
    const widthFactor =
      tY < 0.26
        ? THREE.MathUtils.lerp(0.88, 1.04, tY / 0.26)
        : Math.max(tipWidth, THREE.MathUtils.lerp(1.04, tipWidth, Math.pow((tY - 0.26) / 0.74, 1.35)));
    const thickFactor = Math.max(0.22, 1.0 - tY * 0.72);

    const sWave = waveAmp * Math.sin(tY * Math.PI * 1.25) * tY;
    x = x * widthFactor + curveX * tY * tY + sWave;
    z = z * thickFactor + bendZ * Math.pow(tY, 1.55);

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedSideBackHairCapGeo(): THREE.BufferGeometry {
  const thetaStart = Math.PI * 0.36;
  const thetaLength = Math.PI * 1.28;
  const geo = new THREE.CylinderGeometry(0.168, 0.180, 0.25, 16, 4, false, thetaStart, thetaLength);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = normalizeAngle(Math.atan2(x, z));
    const tY = THREE.MathUtils.clamp((0.125 - y) / 0.25, 0, 1);
    const backness = Math.max(0, -Math.cos(ang));

    const yDrop = (backness * 0.045 - (1 - backness) * 0.045) * tY;
    x *= 1.02;
    z *= 0.95;
    y -= yDrop;

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Poni lembut ala Fors Wall (Lord of the Mysteries):
 * poni tipis berhelai lembut menyapu dahi hingga tepat di garis alis dengan belahan
 * natural halus serta bingkai pelipis simetris di kedua sisi.
 */
function buildAliaCurtainBangsGeo(): THREE.BufferGeometry {
  const specs = [
    // Helai poni tengah tipis menyapu lembut sedikit miring di atas pangkal hidung/alis
    { w: 0.064, l: 0.132, t: 0.020, x: 0.008, y: 0.056, z: 0.162, rx: 0.04, ry: 0.06, rz: 0.14, bendZ: -0.022, curveX: 0.016, waveAmp: 0.004, tipWidth: 0.20 },
    // Helai tengah-kiri tipis (memberi kesan poni ringan/airy khas Fors Wall)
    { w: 0.066, l: 0.136, t: 0.021, x: -0.044, y: 0.058, z: 0.159, rx: 0.04, ry: -0.14, rz: -0.16, bendZ: -0.022, curveX: -0.014, waveAmp: -0.004, tipWidth: 0.22 },
    // Helai tengah-kanan tipis
    { w: 0.068, l: 0.138, t: 0.021, x: 0.052, y: 0.056, z: 0.158, rx: 0.04, ry: 0.16, rz: 0.18, bendZ: -0.022, curveX: 0.016, waveAmp: 0.004, tipWidth: 0.22 },
    // Lengkungan poni luar kiri & kanan simetris membingkai sudut luar alis
    { w: 0.088, l: 0.162, t: 0.024, x: -0.098, y: 0.048, z: 0.144, rx: 0.04, ry: -0.38, rz: -0.22, bendZ: -0.024, curveX: -0.018, waveAmp: -0.005, tipWidth: 0.28 },
    { w: 0.088, l: 0.162, t: 0.024, x: 0.098, y: 0.048, z: 0.144, rx: 0.04, ry: 0.38, rz: 0.22, bendZ: -0.024, curveX: 0.018, waveAmp: 0.005, tipWidth: 0.28 },
    // Pengisi pelipis 100% simetris menyambung mulus ke rambut samping
    { w: 0.088, l: 0.185, t: 0.026, x: -0.132, y: 0.028, z: 0.114, rx: 0.04, ry: -0.58, rz: -0.12, bendZ: -0.024, curveX: -0.012, waveAmp: 0, tipWidth: 0.38 },
    { w: 0.088, l: 0.185, t: 0.026, x: 0.132, y: 0.028, z: 0.114, rx: 0.04, ry: 0.58, rz: 0.12, bendZ: -0.024, curveX: 0.012, waveAmp: 0, tipWidth: 0.38 },
  ];

  const parts = specs.map((s) => {
    const g = buildTaperedHairLeafGeo({
      width: s.w,
      length: s.l,
      thickness: s.t,
      bendZ: s.bendZ,
      curveX: s.curveX,
      waveAmp: s.waveAmp,
      tipWidth: s.tipWidth,
    });
    g.rotateX(s.rx);
    g.rotateY(s.ry);
    g.rotateZ(s.rz);
    g.translate(s.x, s.y, s.z);
    return g;
  });

  return mergeNonIndexedParts(parts);
}

/**
 * 2 cabang rambut depan & helai samping 100% simetris kiri-kanan:
 * memeluk pipi lalu jatuh pas di bahu depan ponco (tidak lagi mencuat jauh ke depan!).
 */
function buildAliaSideFramingLocks(): {
  frontLocksGeo: THREE.BufferGeometry;
  outerLocksGeo: THREE.BufferGeometry;
} {
  const frontParts: THREE.BufferGeometry[] = [];
  const outerParts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    // 1. Cabang rambut depan: menempel lembut di sisi pipi & mendarat pas di bahu depan ponco
    const fLock = buildTaperedHairLeafGeo({
      width: 0.086,
      length: 0.35,
      thickness: 0.030,
      bendZ: 0.018,
      curveX: side * 0.026,
      waveAmp: side * 0.010,
      tipWidth: 0.24,
    });
    fLock.rotateX(-0.07);
    fLock.rotateY(side * 0.30);
    fLock.rotateZ(side * 0.09);
    fLock.translate(side * 0.148, -0.118, 0.072);
    frontParts.push(fLock);

    // 2. Helai samping-tengah 100% simetris memeluk sisi kepala & bahu
    const oLock1 = buildTaperedHairLeafGeo({
      width: 0.112,
      length: 0.40,
      thickness: 0.036,
      bendZ: -0.022,
      curveX: side * 0.044,
      waveAmp: side * 0.012,
      tipWidth: 0.24,
    });
    oLock1.rotateX(0.08);
    oLock1.rotateY(side * 0.62);
    oLock1.rotateZ(side * 0.16);
    oLock1.translate(side * 0.164, -0.138, -0.006);
    outerParts.push(oLock1);

    // 3. Helai jembatan (bridge) menutup penuh pertemuan samping & belakang 100% simetris
    const oLock2 = buildTaperedHairLeafGeo({
      width: 0.128,
      length: 0.45,
      thickness: 0.040,
      bendZ: -0.040,
      curveX: side * 0.028,
      waveAmp: side * 0.008,
      tipWidth: 0.20,
    });
    oLock2.rotateX(0.14);
    oLock2.rotateY(side * 0.96);
    oLock2.rotateZ(side * 0.14);
    oLock2.translate(side * 0.156, -0.148, -0.084);
    outerParts.push(oLock2);
  }

  return {
    frontLocksGeo: mergeNonIndexedParts(frontParts),
    outerLocksGeo: mergeNonIndexedParts(outerParts),
  };
}

function buildAliaLayeredBackHair(): {
  underMantleGeo: THREE.BufferGeometry;
  featheredMidGeo: THREE.BufferGeometry;
  featheredOuterGeo: THREE.BufferGeometry;
} {
  const segX = 12;
  const segY = 8;
  const length = 0.56;
  const underMantleGeo = new THREE.BoxGeometry(0.36, length, 0.056, segX, segY, 1);
  const pos = underMantleGeo.attributes.position as THREE.BufferAttribute;
  const halfLen = length * 0.5;
  const halfW = 0.18;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const tY = THREE.MathUtils.clamp((halfLen - y) / length, 0, 1);
    const nx = x / halfW;

    const wScale =
      tY < 0.58
        ? THREE.MathUtils.lerp(1.0, 1.44, tY / 0.58)
        : THREE.MathUtils.lerp(1.44, 1.24, (tY - 0.58) / 0.42);
    x *= wScale;

    const cupZ = 0.046 * (1.0 - nx * nx * 1.02);
    const slopeOverPoncho = -0.115 * Math.pow(tY, 1.25);
    z = z * (1.0 - 0.42 * tY) + cupZ + slopeOverPoncho;

    if (tY > 0.70) {
      const et = (tY - 0.70) / 0.30;
      const arch = -0.064 * (1.0 - nx * nx * 0.85);
      const wave = Math.cos(nx * Math.PI * 3.0) * 0.020;
      y += (arch + wave) * et;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  underMantleGeo.computeVertexNormals();

  const getBackZAtY = (yLocal: number): number => {
    const tY = THREE.MathUtils.clamp((halfLen - yLocal) / length, 0, 1);
    return -0.115 * Math.pow(tY, 1.25);
  };

  const midParts: THREE.BufferGeometry[] = [];
  const lowerLocks = [
    { x: -0.22, y: -0.08, w: 0.120, l: 0.39, rz: -0.22, ry: -0.38, zOff: -0.022 },
    { x: -0.125, y: -0.13, w: 0.130, l: 0.41, rz: -0.10, ry: -0.18, zOff: -0.032 },
    { x: 0.0, y: -0.15, w: 0.140, l: 0.43, rz: 0.0, ry: 0.0, zOff: -0.038 },
    { x: 0.125, y: -0.13, w: 0.130, l: 0.41, rz: 0.10, ry: 0.18, zOff: -0.032 },
    { x: 0.22, y: -0.08, w: 0.120, l: 0.39, rz: 0.22, ry: 0.38, zOff: -0.022 },
  ];
  for (const lk of lowerLocks) {
    const g = buildTaperedHairLeafGeo({
      width: lk.w,
      length: lk.l,
      thickness: 0.036,
      bendZ: -0.052,
      curveX: lk.x * 0.20,
      waveAmp: lk.x * 0.04,
      tipWidth: 0.14,
    });
    g.rotateX(0.15);
    g.rotateY(lk.ry);
    g.rotateZ(lk.rz);
    g.translate(lk.x, lk.y, getBackZAtY(lk.y) + lk.zOff);
    midParts.push(g);
  }

  const outerParts: THREE.BufferGeometry[] = [];
  const upperLocks = [
    { x: -0.125, y: 0.15, w: 0.114, l: 0.23, rz: -0.14, ry: -0.26, zOff: -0.046 },
    { x: -0.042, y: 0.16, w: 0.118, l: 0.25, rz: -0.04, ry: -0.08, zOff: -0.054 },
    { x: 0.042, y: 0.16, w: 0.118, l: 0.25, rz: 0.04, ry: 0.08, zOff: -0.054 },
    { x: 0.125, y: 0.15, w: 0.114, l: 0.23, rz: 0.14, ry: 0.26, zOff: -0.046 },
    { x: -0.168, y: 0.06, w: 0.118, l: 0.27, rz: -0.20, ry: -0.34, zOff: -0.038 },
    { x: -0.065, y: 0.05, w: 0.122, l: 0.29, rz: -0.06, ry: -0.12, zOff: -0.050 },
    { x: 0.065, y: 0.05, w: 0.122, l: 0.29, rz: 0.06, ry: 0.12, zOff: -0.050 },
    { x: 0.168, y: 0.06, w: 0.118, l: 0.27, rz: 0.20, ry: 0.34, zOff: -0.038 },
    { x: -0.195, y: -0.04, w: 0.120, l: 0.30, rz: -0.22, ry: -0.38, zOff: -0.034 },
    { x: -0.085, y: -0.05, w: 0.124, l: 0.32, rz: -0.08, ry: -0.14, zOff: -0.046 },
    { x: 0.0, y: -0.06, w: 0.128, l: 0.33, rz: 0.0, ry: 0.0, zOff: -0.050 },
    { x: 0.085, y: -0.05, w: 0.124, l: 0.32, rz: 0.08, ry: 0.14, zOff: -0.046 },
    { x: 0.195, y: -0.04, w: 0.120, l: 0.30, rz: 0.22, ry: 0.38, zOff: -0.034 },
  ];
  for (const lk of upperLocks) {
    const g = buildTaperedHairLeafGeo({
      width: lk.w,
      length: lk.l,
      thickness: 0.032,
      bendZ: -0.046,
      curveX: lk.x * 0.20,
      tipWidth: 0.14,
    });
    g.rotateX(0.15);
    g.rotateY(lk.ry);
    g.rotateZ(lk.rz);
    g.translate(lk.x, lk.y, getBackZAtY(lk.y) + lk.zOff);
    outerParts.push(g);
  }

  return {
    underMantleGeo,
    featheredMidGeo: mergeNonIndexedParts(midParts),
    featheredOuterGeo: mergeNonIndexedParts(outerParts),
  };
}

function buildOpenFrontVBackPoncho(): {
  ponchoGeo: THREE.BufferGeometry;
  tasselsGeo: THREE.BufferGeometry;
} {
  const gapHalfAngle = 0.46;
  const thetaStart = gapHalfAngle;
  const thetaLength = Math.PI * 2 - gapHalfAngle * 2;
  const radialSegs = 28;
  const heightSegs = 5;

  const geo = new THREE.CylinderGeometry(0.144, 0.312, 0.25, radialSegs, heightSegs, true, thetaStart, thetaLength);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const getHemDropAtAngle = (ang: number): number => {
    const normAng = normalizeAngle(ang);
    const distFromBack = Math.PI - Math.abs(normAng);
    const vFactor = Math.max(0, 1.0 - distFromBack / (Math.PI * 0.62));
    const frontDip = Math.max(0, 1.0 - Math.abs(Math.abs(normAng) - gapHalfAngle) / 0.50) * 0.022;
    return 0.235 * vFactor + frontDip;
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = normalizeAngle(Math.atan2(x, z));
    const tY = THREE.MathUtils.clamp((0.125 - y) / 0.25, 0, 1);
    const drop = getHemDropAtAngle(ang);

    z *= 0.87;
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.10 * Math.sin(tY * Math.PI * 0.65);
    const ny = y - drop * tY;

    pos.setXYZ(i, x * sideFlare, ny, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const tasselParts: THREE.BufferGeometry[] = [];
  const tasselSteps = 44;
  for (let i = 0; i <= tasselSteps; i++) {
    const u = i / tasselSteps;
    const rawAng = thetaStart + u * thetaLength;
    const ang = normalizeAngle(rawAng);
    const rBot = 0.310;
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.10 * Math.sin(Math.PI * 0.65);
    const tx = Math.sin(ang) * rBot * sideFlare;
    const tz = Math.cos(ang) * rBot * 0.87;
    const ty = -0.125 - getHemDropAtAngle(ang) - 0.028;

    const tassel = new THREE.BoxGeometry(0.016, 0.058, 0.012);
    tassel.rotateY(ang);
    tassel.translate(tx, ty, tz);
    tasselParts.push(tassel);
  }

  return {
    ponchoGeo: geo,
    tasselsGeo: mergeNonIndexedParts(tasselParts),
  };
}

function buildPleatedSkirtTierGeo(opts: {
  rTop: number;
  rBot: number;
  height: number;
  segments: number;
  pleatAmp: number;
  bellCurve?: number;
  scallopBottom?: number;
}): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(opts.rTop, opts.rBot, opts.height, opts.segments, 4, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = opts.height * 0.5 || 0.001;
  const bellCurve = opts.bellCurve ?? 1.0;
  const scallopBottom = opts.scallopBottom ?? 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.0001) continue;

    const ang = Math.atan2(x, z);
    const tY = THREE.MathUtils.clamp((halfH - y) / opts.height, 0, 1);

    const targetR = THREE.MathUtils.lerp(opts.rTop, opts.rBot, Math.pow(tY, bellCurve));
    const pleat = Math.cos(ang * (opts.segments * 0.5)) * opts.pleatAmp * tY;
    const finalR = targetR + pleat;

    const nx = Math.sin(ang) * finalR * 1.04;
    const nz = Math.cos(ang) * finalR * 0.96;

    if (scallopBottom > 0 && tY > 0.85) {
      y -= Math.abs(Math.cos(ang * (opts.segments * 0.5))) * scallopBottom;
    }

    pos.setXYZ(i, nx, y, nz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getAliaGeometries(): AliaGeometryPalette {
  if (!cachedAliaGeometries) {
    const collarRuffleParts: THREE.BufferGeometry[] = [];
    for (let i = -2; i <= 2; i++) {
      const pleat = new THREE.BoxGeometry(0.022, 0.072, 0.016);
      pleat.rotateZ(-i * 0.08);
      pleat.translate(i * 0.024, 0.165, 0.120 - Math.abs(i) * 0.005);
      collarRuffleParts.push(pleat);
    }
    const collarRuffleGeo = mergeNonIndexedParts(collarRuffleParts);

    const bowParts: THREE.BufferGeometry[] = [];
    bowParts.push(new THREE.BoxGeometry(0.030, 0.024, 0.020));
    const bowWingL = new THREE.BoxGeometry(0.056, 0.030, 0.015);
    bowWingL.rotateZ(0.24);
    bowWingL.translate(0.035, 0.005, 0.002);
    bowParts.push(bowWingL);
    const bowWingR = new THREE.BoxGeometry(0.056, 0.030, 0.015);
    bowWingR.rotateZ(-0.24);
    bowWingR.translate(-0.035, 0.005, 0.002);
    bowParts.push(bowWingR);
    const tailL = new THREE.BoxGeometry(0.015, 0.086, 0.010);
    tailL.rotateZ(0.18);
    tailL.rotateX(-0.14);
    tailL.translate(0.016, -0.044, 0.006);
    bowParts.push(tailL);
    const tailR = new THREE.BoxGeometry(0.015, 0.086, 0.010);
    tailR.rotateZ(-0.18);
    tailR.rotateX(-0.14);
    tailR.translate(-0.016, -0.044, 0.006);
    bowParts.push(tailR);
    const collarBowMeshGeo = mergeNonIndexedParts(bowParts);

    const hairCrownHoodGeo = new THREE.SphereGeometry(0.182, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
    hairCrownHoodGeo.scale(1.03, 0.88, 1.00);

    const hairSideBackWrapGeo = buildSculptedSideBackHairCapGeo();
    const bangsSculptedGeo = buildAliaCurtainBangsGeo();
    const { frontLocksGeo: sideLocksFrontGeo, outerLocksGeo: sideLocksOuterGeo } = buildAliaSideFramingLocks();
    const {
      underMantleGeo: backHairUnderMantleGeo,
      featheredMidGeo: backHairFeatheredMidGeo,
      featheredOuterGeo: backHairFeatheredOuterGeo,
    } = buildAliaLayeredBackHair();

    const buttonParts: THREE.BufferGeometry[] = [];
    const buttonRows = [
      { y: -0.022, z: 0.123 },
      { y: -0.068, z: 0.115 },
      { y: -0.114, z: 0.111 },
      { y: -0.160, z: 0.116 },
    ];
    for (const row of buttonRows) {
      for (const side of [-1, 1]) {
        const btn = new THREE.BoxGeometry(0.022, 0.022, 0.018);
        btn.translate(side * 0.036, row.y, row.z);
        buttonParts.push(btn);
      }
    }
    const buttonsMergedGeo = mergeNonIndexedParts(buttonParts);

    const { ponchoGeo: openPonchoBodyGeo, tasselsGeo: openPonchoTasselsGeo } = buildOpenFrontVBackPoncho();

    const armPonchoCapGeo = createTaperedLimbGeo({
      length: 0.225,
      radiusTop: 0.086,
      radiusMid: 0.106,
      radiusBot: 0.118,
      midFraction: 0.52,
      segments: 10,
    });
    const armTasselParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const t = new THREE.BoxGeometry(0.016, 0.052, 0.012);
      t.rotateY(-ang + Math.PI * 0.5);
      t.translate(Math.cos(ang) * 0.114, -0.242, Math.sin(ang) * 0.114);
      armTasselParts.push(t);
    }
    const armPonchoTasselsGeo = mergeNonIndexedParts(armTasselParts);

    const skirtTierTopGeo = buildPleatedSkirtTierGeo({
      rTop: 0.156,
      rBot: 0.386,
      height: 0.40,
      segments: 16,
      pleatAmp: 0.013,
      bellCurve: 0.88,
    });

    const skirtTierBottomGeo = buildPleatedSkirtTierGeo({
      rTop: 0.342,
      rBot: 0.464,
      height: 0.24,
      segments: 16,
      pleatAmp: 0.016,
      bellCurve: 0.94,
    });

    const petticoatFlutedGeo = buildPleatedSkirtTierGeo({
      rTop: 0.428,
      rBot: 0.494,
      height: 0.125,
      segments: 20,
      pleatAmp: 0.025,
      bellCurve: 1.0,
      scallopBottom: 0.024,
    });

    const cornerParts: THREE.BufferGeometry[] = [];
    for (const cy of [-0.112, 0.112]) {
      for (const cz of [-0.082, 0.082]) {
        const corner = new THREE.BoxGeometry(0.062, 0.038, 0.038);
        corner.translate(0.0, cy, cz);
        cornerParts.push(corner);
      }
    }
    const grimoireCornersGeo = mergeNonIndexedParts(cornerParts);

    cachedAliaGeometries = {
      headGeo: createStylizedFemaleHeadGeometry(),
      neckGeo: new THREE.CylinderGeometry(0.058, 0.074, 0.14, 10),
      collarRingGeo: new THREE.CylinderGeometry(0.074, 0.112, 0.078, 10),
      collarRuffleGeo,
      collarBowMeshGeo,
      hairCrownHoodGeo,
      hairSideBackWrapGeo,
      bangsSculptedGeo,
      sideLocksFrontGeo,
      sideLocksOuterGeo,
      backHairUnderMantleGeo,
      backHairFeatheredMidGeo,
      backHairFeatheredOuterGeo,
      hatCrownGeo: new THREE.CylinderGeometry(0.208, 0.218, 0.145, 10),
      hatBandGeo: new THREE.CylinderGeometry(0.226, 0.226, 0.056, 10),
      hatBrimTopGeo: new THREE.CylinderGeometry(0.365, 0.365, 0.022, 12),
      hatBrimUnderGeo: new THREE.CylinderGeometry(0.362, 0.362, 0.010, 12),
      corsetTorsoGeo: createFemaleHourglassTorsoGeo({
        totalHeight: 0.45,
        widthScale: 1.08,
        depthScale: 0.85,
        shoulderR: 0.148,
        bustR: 0.160,
        waistR: 0.122,
        hipR: 0.162,
        segments: 10,
      }),
      bustMeshGeo: new THREE.CylinderGeometry(0.100, 0.116, 0.125, 10),
      blouseChestPleatGeo: new THREE.CylinderGeometry(0.102, 0.140, 0.135, 10),
      buttonsMergedGeo,
      openPonchoBodyGeo,
      openPonchoTasselsGeo,
      armPonchoCapGeo,
      armPonchoTasselsGeo,
      skirtTierTopGeo,
      skirtTierBottomGeo,
      petticoatFlutedGeo,
      shoulderSphereGeo: new THREE.SphereGeometry(0.076, 8, 8),
      armUpperInnerGeo: createTaperedLimbGeo({
        length: 0.22,
        radiusTop: 0.062,
        radiusMid: 0.060,
        radiusBot: 0.058,
        midFraction: 0.5,
        segments: 10,
      }),
      armForearmPuffGeo: createTaperedLimbGeo({
        length: 0.225,
        radiusTop: 0.066,
        radiusMid: 0.072,
        radiusBot: 0.060,
        midFraction: 0.58,
        segments: 10,
      }),
      armElbowBandGeo: new THREE.CylinderGeometry(0.069, 0.073, 0.026, 10),
      wristCuffGeo: new THREE.CylinderGeometry(0.062, 0.054, 0.036, 10),
      handGeo: new THREE.BoxGeometry(0.078, 0.082, 0.078),
      thighInnerGeo: createTaperedLimbGeo({
        length: 0.44,
        radiusTop: 0.084,
        radiusMid: 0.074,
        radiusBot: 0.066,
        midFraction: 0.48,
        segments: 8,
      }),
      bootShaftGeo: createTaperedLimbGeo({
        length: 0.39,
        radiusTop: 0.090,
        radiusMid: 0.086,
        radiusBot: 0.076,
        midFraction: 0.42,
        segments: 8,
      }),
      bootLacePanelGeo: new THREE.BoxGeometry(0.092, 0.26, 0.028),
      bootCuffGeo: new THREE.CylinderGeometry(0.096, 0.090, 0.048, 8),
      bootFootGeo: new THREE.BoxGeometry(0.154, 0.126, 0.222),
      bootToeGeo: new THREE.BoxGeometry(0.140, 0.088, 0.090),
      bootSoleGeo: new THREE.BoxGeometry(0.164, 0.046, 0.288),
      grimoireCoverFrontGeo: new THREE.BoxGeometry(0.012, 0.256, 0.192),
      grimoireCoverBackGeo: new THREE.BoxGeometry(0.012, 0.256, 0.192),
      grimoirePagesGeo: new THREE.BoxGeometry(0.040, 0.236, 0.174),
      grimoireSpineGeo: new THREE.BoxGeometry(0.062, 0.260, 0.028),
      grimoireCornersGeo,
    };
  }
  return cachedAliaGeometries;
}

function buildHandSparklePoints(mode: 'rightPalm' | 'leftGrimoire'): THREE.Points {
  const mats = getAliaMaterials();
  const count = 12;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const baseOffsets = new Float32Array(count * 4);

  const gold = new THREE.Color(0xffeb9e);
  const creamWhite = new THREE.Color(0xfff9e2);
  const pastelPink = new THREE.Color(0xffb6d9);

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    let bx: number;
    let by: number;
    let bz: number;
    let col: THREE.Color;

    if (mode === 'rightPalm') {
      // Mengorbit rapat di sekitar telapak tangan kanan (ikut setiap gestur sihir!)
      const radius = 0.055 + (i % 3) * 0.025;
      bx = Math.cos(angle) * radius;
      by = -0.045 + ((i % 4) - 1.5) * 0.028;
      bz = 0.035 + Math.sin(angle) * radius;
      col = i % 3 === 0 ? creamWhite : gold;
    } else {
      // Mengorbit lembut di sekitar grimoire zamrud di tangan kiri
      const radius = 0.115 + (i % 3) * 0.035;
      bx = 0.042 + Math.cos(angle) * radius;
      by = -0.022 + ((i % 5) - 2) * 0.042;
      bz = 0.062 + Math.sin(angle) * radius;
      col = i % 2 === 0 ? pastelPink : gold;
    }

    positions[i * 3 + 0] = bx;
    positions[i * 3 + 1] = by;
    positions[i * 3 + 2] = bz;

    baseOffsets[i * 4 + 0] = bx;
    baseOffsets[i * 4 + 1] = by;
    baseOffsets[i * 4 + 2] = bz;
    baseOffsets[i * 4 + 3] = i * 0.78 + (mode === 'leftGrimoire' ? 1.5 : 0);

    colors[i * 3 + 0] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const points = new THREE.Points(geo, mats.sparklePointsMat);
  points.name = mode === 'rightPalm' ? 'AliaRightPalmSparkles' : 'AliaGrimoireSparkles';
  points.frustumCulled = false;
  points.userData.baseOffsets = baseOffsets;
  points.userData.sparkCount = count;
  return points;
}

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
  isSwimming = false
): void {
  if (!playerMesh) return;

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
  const group = new THREE.Group();
  group.name = 'AliaSkinRoot';
  const charClass: CharacterClass = 'mage';
  const mats = getAliaMaterials();
  const geos = getAliaGeometries();

  // 1. Torso Korset, Blus Krem Berlipat, Ponco V-Point Simetris, & Rok 2 Tingkat (y = 1.30)
  const body = new THREE.Mesh(geos.corsetTorsoGeo, mats.corsetDarkMat);
  body.name = 'AliaCorsetBody';
  body.position.set(0, 1.30, 0);
  body.userData.basePos = new THREE.Vector3(0, 1.30, 0);
  body.userData.defaultPos = body.userData.basePos.clone();
  body.castShadow = true;
  group.add(body);

  const bust = new THREE.Mesh(geos.bustMeshGeo, mats.blousePleatMat);
  bust.position.set(0, 0.112, 0.072);
  bust.scale.set(1.08, 1.0, 0.86);
  body.add(bust);

  const blouseChest = new THREE.Mesh(geos.blouseChestPleatGeo, mats.blousePleatMat);
  blouseChest.position.set(0, 0.180, 0.012);
  blouseChest.scale.set(1.06, 1.0, 0.86);
  body.add(blouseChest);

  const collarRuffle = new THREE.Mesh(geos.collarRuffleGeo, mats.blouseCreamMat);
  body.add(collarRuffle);

  const corsetButtons = new THREE.Mesh(geos.buttonsMergedGeo, mats.brassGoldMat);
  body.add(corsetButtons);

  const bowMesh = new THREE.Mesh(geos.collarBowMeshGeo, mats.blackRibbonMat);
  bowMesh.position.set(0, 0.214, 0.122);
  body.add(bowMesh);

  const ponchoBody = new THREE.Mesh(geos.openPonchoBodyGeo, mats.ponchoRedMat);
  ponchoBody.position.set(0, 0.072, 0.0);
  ponchoBody.castShadow = true;

  const ponchoTassels = new THREE.Mesh(geos.openPonchoTasselsGeo, mats.ponchoFringeMat);
  ponchoTassels.position.set(0, 0.072, 0.0);
  body.add(ponchoBody, ponchoTassels);

  const skirtTop = new THREE.Mesh(geos.skirtTierTopGeo, mats.skirtUpperMat);
  skirtTop.position.set(0, -0.39, 0);
  skirtTop.castShadow = true;

  const skirtBottom = new THREE.Mesh(geos.skirtTierBottomGeo, mats.skirtLowerMat);
  skirtBottom.position.set(0, -0.665, 0);
  skirtBottom.castShadow = true;

  const petticoatFluted = new THREE.Mesh(geos.petticoatFlutedGeo, mats.petticoatIvoryMat);
  petticoatFluted.position.set(0, -0.822, 0);

  body.add(skirtTop, skirtBottom, petticoatFluted);

  const cape = new THREE.Mesh();
  cape.name = 'AliaHiddenCapePivot';
  cape.position.set(0, 1.49, -0.155);
  cape.visible = false;
  group.add(cape);

  // 2. Head Group
  const headGroup = new THREE.Group();
  headGroup.name = 'AliaHeadGroup';
  headGroup.position.set(0, 1.715, 0);
  headGroup.userData.basePos = new THREE.Vector3(0, 1.715, 0);
  headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

  const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
  headMesh.name = 'AliaHead';
  headMesh.scale.set(1.08, 0.96, 1.06);
  disableMeshShadows(headMesh);
  headGroup.add(headMesh);

  const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
  neckMesh.position.set(0, -0.158, 0);
  disableMeshShadows(neckMesh);
  const collarRing = new THREE.Mesh(geos.collarRingGeo, mats.blouseCreamMat);
  collarRing.position.set(0, -0.205, 0.004);
  headGroup.add(neckMesh, collarRing);

  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, mats.hairFrontSoftMat);
  crownHood.position.set(0, 0.062, -0.006);
  const sideBackWrap = new THREE.Mesh(geos.hairSideBackWrapGeo, mats.hairFrontSoftMat);
  sideBackWrap.position.set(0, -0.008, -0.004);
  disableMeshShadows(crownHood);
  disableMeshShadows(sideBackWrap);
  headGroup.add(crownHood, sideBackWrap);

  const bangsMesh = new THREE.Mesh(geos.bangsSculptedGeo, mats.hairFrontSoftMat);
  const sideLocksFront = new THREE.Mesh(geos.sideLocksFrontGeo, mats.hairFrontSoftMat);
  const sideLocksOuter = new THREE.Mesh(geos.sideLocksOuterGeo, mats.hairFrontSoftMat);
  disableMeshShadows(bangsMesh);
  disableMeshShadows(sideLocksFront);
  disableMeshShadows(sideLocksOuter);
  headGroup.add(bangsMesh, sideLocksFront, sideLocksOuter);

  // 4-Tier Feathered Back Hair Mantle
  const hairGroup = new THREE.Group();
  hairGroup.name = 'AliaLongHair';
  hairGroup.position.set(0, 0.024, -0.126);
  hairGroup.rotation.x = 0.04;

  const backUnder = new THREE.Mesh(geos.backHairUnderMantleGeo, mats.hairInnerMat);
  backUnder.position.set(0, -0.24, 0.002);
  const backMid = new THREE.Mesh(geos.backHairFeatheredMidGeo, mats.hairBaseMat);
  backMid.position.set(0, -0.24, -0.008);
  const backOuter = new THREE.Mesh(geos.backHairFeatheredOuterGeo, mats.hairHighlightMat);
  backOuter.position.set(0, -0.24, -0.012);

  disableMeshShadows(backUnder);
  disableMeshShadows(backMid);
  disableMeshShadows(backOuter);
  hairGroup.add(backUnder, backMid, backOuter);
  headGroup.add(hairGroup);

  // Snug Straw Boater Hat (100% simetris kiri-kanan)
  const hatGroup = new THREE.Group();
  hatGroup.name = 'AliaStrawBoaterHat';
  hatGroup.position.set(0, 0.114, -0.008);
  hatGroup.rotation.set(-0.015, 0, 0);

  const hatBrimTop = new THREE.Mesh(geos.hatBrimTopGeo, mats.strawBrimTopMat);
  const hatBrimUnder = new THREE.Mesh(geos.hatBrimUnderGeo, mats.strawBrimUnderMat);
  hatBrimUnder.position.y = -0.008;

  const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.strawCrownMat);
  hatCrown.position.y = 0.076;

  const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.blackRibbonMat);
  hatBand.position.y = 0.038;

  hatGroup.add(hatBrimTop, hatBrimUnder, hatCrown, hatBand);
  disableMeshShadows(hatGroup);
  headGroup.add(hatGroup);

  group.add(headGroup);

  // 3. Smooth Shoulder Poncho Sleeves & Slender Soft Cream Forearms
  const buildAliaArm = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const armX = 0.228 * sign;
    const arm = new THREE.Group();
    arm.name = isLeft ? 'AliaLeftArm' : 'AliaRightArm';
    arm.position.set(armX, 1.466, 0.005);
    arm.rotation.z = isLeft ? 0.04 : -0.08;
    arm.userData.basePos = new THREE.Vector3(armX, 1.466, 0.005);
    arm.userData.defaultPos = arm.userData.basePos.clone();

    const shoulderJoint = new THREE.Mesh(geos.shoulderSphereGeo, mats.ponchoRedMat);
    shoulderJoint.position.set(-0.018 * sign, -0.006, 0);
    const upperPonchoSleeve = new THREE.Mesh(geos.armPonchoCapGeo, mats.ponchoRedMat);
    upperPonchoSleeve.castShadow = true;
    const upperPonchoTassels = new THREE.Mesh(geos.armPonchoTasselsGeo, mats.ponchoFringeMat);
    const upperInnerArm = new THREE.Mesh(geos.armUpperInnerGeo, mats.blouseCreamMat);
    arm.add(shoulderJoint, upperPonchoSleeve, upperPonchoTassels, upperInnerArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.22, 0);
    forearm.rotation.x = isLeft ? -0.26 : -0.34;
    const elbowBand = new THREE.Mesh(geos.armElbowBandGeo, mats.petticoatIvoryMat);
    elbowBand.position.set(0, -0.02, 0);
    const forearmPuff = new THREE.Mesh(geos.armForearmPuffGeo, mats.blouseCreamMat);
    forearmPuff.castShadow = true;
    const cuffBand = new THREE.Mesh(geos.wristCuffGeo, mats.petticoatIvoryMat);
    cuffBand.position.set(0, -0.220, 0);
    forearm.add(elbowBand, forearmPuff, cuffBand);

    const hand = new THREE.Group();
    hand.position.set(0, -0.240, 0.004);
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

  const defaultStaff = createWeaponMesh('mage_scholar_wood', tier >= 3 ? 3 : 0);
  const weapon = new THREE.Group();
  weapon.name = 'MageStaff';
  weapon.add(defaultStaff);
  weapon.position.set(-0.085, 0.0, 0.095);
  weapon.rotation.set(0.30, 0.08, 0.24);
  weapon.userData.defaultRotZ = 0.24;
  weapon.visible = false;
  rightHand.add(weapon);

  const orbMesh = (defaultStaff.getObjectByName('StaffFloatingCrystal') as THREE.Mesh) || undefined;
  const orbRing = (defaultStaff.getObjectByName('StaffFloatingRuneRing') as THREE.Mesh) || undefined;

  // 4. Emerald Grimoire in Left Hand
  const grimoire = new THREE.Group();
  grimoire.name = 'FloatingGrimoire';

  const gCoverFront = new THREE.Mesh(geos.grimoireCoverFrontGeo, mats.grimoireEmeraldMat);
  gCoverFront.position.x = 0.023;
  gCoverFront.castShadow = true;
  const gCoverBack = new THREE.Mesh(geos.grimoireCoverBackGeo, mats.grimoireEmeraldMat);
  gCoverBack.position.x = -0.023;
  gCoverBack.castShadow = true;
  const gPages = new THREE.Mesh(geos.grimoirePagesGeo, mats.grimoirePagesMat);
  gPages.position.x = 0.002;
  const gSpine = new THREE.Mesh(geos.grimoireSpineGeo, mats.grimoireSpineMat);
  gSpine.position.set(-0.002, 0, -0.089);
  const gCorners = new THREE.Mesh(geos.grimoireCornersGeo, mats.brassGoldMat);

  grimoire.add(gCoverFront, gCoverBack, gPages, gSpine, gCorners);
  grimoire.position.set(0.042, -0.022, 0.062);
  grimoire.rotation.set(0.18, 0.36, -0.10);
  grimoire.userData.attachedToHand = true;
  leftHand.add(grimoire);

  // 5. Sturdy Legs & Laced Dark Brown Leather Boots
  const buildAliaLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(posX, 0.96, 0);
    const sign = isLeft ? 1 : -1;
    leg.rotation.z = -0.022 * sign;
    leg.rotation.y = 0.030 * sign;

    const thigh = new THREE.Mesh(geos.thighInnerGeo, mats.skinMat);
    disableMeshShadows(thigh);
    leg.add(thigh);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.44, 0);

    const shinBoot = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
    shinBoot.castShadow = true;

    const bootLacePanel = new THREE.Mesh(geos.bootLacePanelGeo, mats.bootLaceFrontMat);
    bootLacePanel.position.set(0, -0.18, 0.070);

    const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
    bootCuff.position.set(0, -0.015, 0);

    const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
    bootFoot.position.set(0, -0.428, 0.018);

    const bootToe = new THREE.Mesh(geos.bootToeGeo, mats.bootLeatherMat);
    bootToe.position.set(0, -0.444, 0.128);

    const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
    sole.position.set(0, -0.497, 0.030);
    sole.receiveShadow = true;

    kneeGroup.add(shinBoot, bootLacePanel, bootCuff, bootFoot, bootToe, sole);
    leg.add(kneeGroup);
    group.add(leg);
    return { leg, knee: kneeGroup };
  };

  const leftLegObj = buildAliaLeg(0.124, true);
  const rightLegObj = buildAliaLeg(-0.124, false);

  // 6. Partikel cahaya menempel langsung pada telapak tangan kanan & grimoire tangan kiri
  const rightHandSparkles = buildHandSparklePoints('rightPalm');
  const leftHandSparkles = buildHandSparklePoints('leftGrimoire');
  rightHandSparkles.userData.secondaryPoints = leftHandSparkles;
  rightHand.add(rightHandSparkles);
  leftHand.add(leftHandSparkles);
  const skinParticles = rightHandSparkles;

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
    // dravon_greatsword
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

  disableMeshShadows(group);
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
  const mesh = createHeroicMageMesh(tier, 'male');
  mesh.skinId = 'merlin_mage_male';
  mesh.gender = 'male';
  mesh.charClass = 'mage';
  mesh.tier = tier;
  const sigWeapon = createSignatureWeaponPlaceholder('merlin_staff');
  attachSignatureWeaponToRightSocket(mesh, sigWeapon, 'merlin_staff');
  return mesh;
}

export function buildAshaSkinModel(tier: number = 1): PlayerMeshObjects {
  const mesh = createHeroicMageMesh(tier, 'male');
  mesh.skinId = 'asha_mage_male';
  mesh.gender = 'male';
  mesh.charClass = 'mage';
  mesh.tier = tier;
  const sigWeapon = createSignatureWeaponPlaceholder('asha_staff');
  attachSignatureWeaponToRightSocket(mesh, sigWeapon, 'asha_staff');
  return mesh;
}

export function buildBernadetteSkinModel(tier: number = 1): PlayerMeshObjects {
  const mesh = createBlockyHunterMesh(tier, 'female');
  mesh.skinId = 'bernadette_rogue_female';
  mesh.gender = 'female';
  mesh.charClass = 'rogue';
  mesh.tier = tier;
  const sigWeapon = createSignatureWeaponPlaceholder('bernadette_rapier');
  attachSignatureWeaponToRightSocket(mesh, sigWeapon, 'bernadette_rapier');
  return mesh;
}

export function buildDravonSkinModel(tier: number = 1): PlayerMeshObjects {
  const mesh = createHeroicKnightMesh(tier, 'male');
  mesh.skinId = 'dravon_warrior_male';
  mesh.gender = 'male';
  mesh.charClass = 'warrior';
  mesh.tier = tier;
  const sigWeapon = createSignatureWeaponPlaceholder('dravon_greatsword');
  attachSignatureWeaponToRightSocket(mesh, sigWeapon, 'dravon_greatsword');
  return mesh;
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