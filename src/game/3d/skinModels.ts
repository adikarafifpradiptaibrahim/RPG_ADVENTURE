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

export const ALIA_SPARK_COUNT = 24;

interface AliaMaterialPalette {
  skinMat: THREE.MeshLambertMaterial;
  headSlotMaterials: THREE.Material[];
  strawCrownMat: THREE.MeshLambertMaterial;
  strawBrimTopMat: THREE.MeshLambertMaterial;
  strawBrimUnderMat: THREE.MeshLambertMaterial;
  blackRibbonMat: THREE.MeshLambertMaterial;
  hairBaseMat: THREE.MeshLambertMaterial;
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
  collarBowMeshGeo: THREE.BufferGeometry;
  hairCrownHoodGeo: THREE.BufferGeometry;
  hairSideBackWrapGeo: THREE.BufferGeometry;
  bangMainGeo: THREE.BufferGeometry;
  bangSideGeo: THREE.BufferGeometry;
  sideLockShoulderGeo: THREE.BufferGeometry;
  backMantleOuterGeo: THREE.BufferGeometry;
  backMantleInnerGeo: THREE.BufferGeometry;
  hatCrownGeo: THREE.CylinderGeometry;
  hatBandGeo: THREE.CylinderGeometry;
  hatBrimTopGeo: THREE.CylinderGeometry;
  hatBrimUnderGeo: THREE.CylinderGeometry;
  hatRibbonTailGeo: THREE.BoxGeometry;
  corsetTorsoGeo: THREE.BufferGeometry;
  bustMeshGeo: THREE.CylinderGeometry;
  blouseChestPleatGeo: THREE.CylinderGeometry;
  buttonsMergedGeo: THREE.BufferGeometry;
  openPonchoBodyGeo: THREE.BufferGeometry;
  openPonchoTasselsGeo: THREE.BufferGeometry;
  armPonchoCapGeo: THREE.BufferGeometry;
  armPonchoTasselsGeo: THREE.BufferGeometry;
  skirtTierTopGeo: THREE.CylinderGeometry;
  skirtTierBottomGeo: THREE.CylinderGeometry;
  petticoatRingGeo: THREE.CylinderGeometry;
  petticoatRufflesGeo: THREE.BufferGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  armUpperInnerGeo: THREE.BufferGeometry;
  armForearmPuffGeo: THREE.BufferGeometry;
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

function createStrawTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(148, 114, 54, 0.22)' : 'rgba(255, 244, 204, 0.20)';
    ctx.fillRect(0, y, 64, 2);
  }
  for (let x = 0; x < 64; x += 6) {
    ctx.fillStyle = 'rgba(136, 102, 48, 0.12)';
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

  for (let x = 6; x < 64; x += 10) {
    ctx.fillStyle = 'rgba(170, 148, 114, 0.34)';
    ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.48)';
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
  ctx.fillStyle = '#472f22';
  ctx.fillRect(0, 0, 64, 128);

  ctx.fillStyle = '#2d1d14';
  ctx.fillRect(19, 8, 26, 112);

  ctx.strokeStyle = '#7d563c';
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
  grad.addColorStop(0, '#267248');
  grad.addColorStop(1, '#18492d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#deb54c';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 108);

  ctx.strokeStyle = '#f3d97d';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 92, 92);

  ctx.strokeStyle = '#ebd06b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 64, 16, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffe999';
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
    // Clean minimalist blank warm-tan Hytale face (0% eye/brow/mouth texture; shadow-immune)
    const skinMat = new THREE.MeshLambertMaterial({
      color: 0xe2bc98,
      emissive: 0xe2bc98,
      emissiveIntensity: 0.24,
    });

    cachedAliaMaterials = {
      skinMat,
      headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, skinMat, skinMat],
      strawCrownMat: new THREE.MeshLambertMaterial({
        color: 0xd8be80,
        map: createStrawTexture('#d8be80'),
        emissive: 0x6b5832,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      strawBrimTopMat: new THREE.MeshLambertMaterial({
        color: 0xe3ca8e,
        map: createStrawTexture('#e3ca8e'),
        emissive: 0x705e36,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      strawBrimUnderMat: new THREE.MeshLambertMaterial({
        color: 0xbfa365,
        emissive: 0x524224,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      blackRibbonMat: new THREE.MeshLambertMaterial({
        color: 0x231f20,
        flatShading: true,
      }),
      hairBaseMat: new THREE.MeshLambertMaterial({
        color: 0x7a5335,
        emissive: 0x382414,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      hairInnerMat: new THREE.MeshLambertMaterial({
        color: 0x644127,
        emissive: 0x2c1b0e,
        emissiveIntensity: 0.18,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      blouseCreamMat: new THREE.MeshLambertMaterial({
        color: 0xece0c6,
        emissive: 0x615748,
        emissiveIntensity: 0.18,
        flatShading: true,
      }),
      blousePleatMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBlousePleatTexture(),
        emissive: 0x615748,
        emissiveIntensity: 0.18,
      }),
      ponchoRedMat: new THREE.MeshLambertMaterial({
        color: 0xb5493b,
        emissive: 0x4f1c16,
        emissiveIntensity: 0.18,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      ponchoFringeMat: new THREE.MeshLambertMaterial({
        color: 0x8f3227,
        emissive: 0x3d130e,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      corsetDarkMat: new THREE.MeshLambertMaterial({
        color: 0x523624,
        emissive: 0x26170e,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      brassGoldMat: new THREE.MeshStandardMaterial({
        color: 0xdeb54c,
        metalness: 0.72,
        roughness: 0.26,
        emissive: 0x785c18,
        emissiveIntensity: 0.28,
        flatShading: true,
      }),
      skirtUpperMat: new THREE.MeshLambertMaterial({
        color: 0x734f33,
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
        color: 0xf2e6ca,
        emissive: 0x6d6552,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      bootLeatherMat: new THREE.MeshLambertMaterial({
        color: 0x472f22,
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
        color: 0x2d1d14,
        flatShading: true,
      }),
      grimoireEmeraldMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createGrimoireCoverTexture(),
        emissive: 0x133e24,
        emissiveIntensity: 0.34,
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
        size: 0.10,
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

/**
 * Membangun ponco merah bata lebar terbuka di depan dada & meruncing tajam membentuk
 * segitiga huruf V dalam di punggung belakang, dilengkapi rumbai rapat & seragam.
 */
function buildOpenFrontVBackPoncho(): {
  ponchoGeo: THREE.BufferGeometry;
  tasselsGeo: THREE.BufferGeometry;
} {
  const gapHalfAngle = 0.45;
  const thetaStart = gapHalfAngle;
  const thetaLength = Math.PI * 2 - gapHalfAngle * 2;
  const radialSegs = 24;
  const heightSegs = 4;

  const geo = new THREE.CylinderGeometry(0.152, 0.285, 0.24, radialSegs, heightSegs, true, thetaStart, thetaLength);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  // Kurva V tajam di punggung (-Z) hingga pinggang belakang
  const getHemDropAtAngle = (ang: number): number => {
    const backFactor = Math.max(0, -Math.cos(ang)); // 0 di depan/samping, 1 di tengah punggung (-Z)
    return 0.21 * Math.pow(backFactor, 1.32);
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(x, z);
    const tY = THREE.MathUtils.clamp((0.12 - y) / 0.24, 0, 1);
    const drop = getHemDropAtAngle(ang);

    z *= 0.85;
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.10 * tY;
    const ny = y - drop * tY;

    pos.setXYZ(i, x * sideFlare, ny, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  // Rumbai rapat & seragam (36 helai rapat menyusuri tepi depan kiri/kanan & V-point belakang)
  const tasselParts: THREE.BufferGeometry[] = [];
  const tasselSteps = 36;
  for (let i = 0; i <= tasselSteps; i++) {
    const u = i / tasselSteps;
    const ang = thetaStart + u * thetaLength;
    const rBot = 0.282;
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.10;
    const tx = Math.sin(ang) * rBot * sideFlare;
    const tz = Math.cos(ang) * rBot * 0.85;
    const ty = -0.12 - getHemDropAtAngle(ang) - 0.024;

    const tassel = new THREE.BoxGeometry(0.017, 0.050, 0.014);
    tassel.rotateY(ang);
    tassel.translate(tx, ty, tz);
    tasselParts.push(tassel);
  }

  return {
    ponchoGeo: geo,
    tasselsGeo: mergeNonIndexedParts(tasselParts),
  };
}

/**
 * Membangun mantel rambut belakang menyatu rapat (cohesive layered mantle):
 * trapesium melengkung lebar di bahu, menempel rapat mengikuti kontur punggung ponco merah
 * tanpa celah udara dari tampak samping, dengan tepi bawah berlapis lembut alami.
 */
function buildCohesiveBackHairMantle(opts: {
  widthTop: number;
  widthMid: number;
  widthBot: number;
  length: number;
  thickness: number;
  zFollowCurve: number;
}): THREE.BufferGeometry {
  const segX = 10;
  const segY = 7;
  const geo = new THREE.BoxGeometry(opts.widthTop, opts.length, opts.thickness, segX, segY, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfLen = opts.length * 0.5 || 0.001;
  const halfW = opts.widthTop * 0.5 || 0.001;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const tY = THREE.MathUtils.clamp((halfLen - y) / opts.length, 0, 1); // 0 = atas (bawah topi), 1 = ujung bawah
    const nx = x / halfW; // -1 .. +1

    // Lebar trapesium/lonceng: sempit di atas, mengembang lembut di bahu, meruncing halus di bawah
    const wScale =
      tY < 0.45
        ? THREE.MathUtils.lerp(1.0, opts.widthMid / opts.widthTop, tY / 0.45)
        : THREE.MathUtils.lerp(opts.widthMid / opts.widthTop, opts.widthBot / opts.widthTop, (tY - 0.45) / 0.55);
    x *= wScale;

    // Lengkung melingkari kepala/bahu (cupping) dan menempel rapat mengikuti punggung ponco (tanpa mencuat!)
    const cupZ = 0.042 * (1.0 - nx * nx * 1.1);
    const hugBackZ = -opts.zFollowCurve * Math.sin(tY * Math.PI * 0.65);
    z = z * (1.0 - 0.35 * tY) + cupZ + hugBackZ;

    // Ujung bawah bergelombang/bergerigi halus menyatu (bukan sisik mencuat!)
    if (tY > 0.72) {
      const edgeT = (tY - 0.72) / 0.28;
      const centerCurve = -0.040 * (1.0 - nx * nx);
      const softWave = Math.sin(Math.abs(nx) * Math.PI * 3.0) * 0.022;
      y += (centerCurve + softWave) * edgeT;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getAliaGeometries(): AliaGeometryPalette {
  if (!cachedAliaGeometries) {
    // Pita hitam mungil rapi di kerah dengan 2 tali pita kecil menjuntai
    const bowParts: THREE.BufferGeometry[] = [];
    bowParts.push(new THREE.BoxGeometry(0.036, 0.028, 0.024));
    const bowWingL = new THREE.BoxGeometry(0.062, 0.034, 0.018);
    bowWingL.rotateZ(0.24);
    bowWingL.translate(0.038, 0.006, 0.002);
    bowParts.push(bowWingL);
    const bowWingR = new THREE.BoxGeometry(0.062, 0.034, 0.018);
    bowWingR.rotateZ(-0.24);
    bowWingR.translate(-0.038, 0.006, 0.002);
    bowParts.push(bowWingR);
    const tailL = new THREE.BoxGeometry(0.018, 0.095, 0.012);
    tailL.rotateZ(0.18);
    tailL.rotateX(-0.16);
    tailL.translate(0.018, -0.048, 0.008);
    bowParts.push(tailL);
    const tailR = new THREE.BoxGeometry(0.018, 0.095, 0.012);
    tailR.rotateZ(-0.18);
    tailR.rotateX(-0.16);
    tailR.translate(-0.018, -0.048, 0.008);
    bowParts.push(tailR);
    const collarBowMeshGeo = mergeNonIndexedParts(bowParts);

    // Penutup kepala penuh 360° termasuk seluruh sisi pelipis/telinga hingga rahang (0% botak samping!)
    const hairCrownHoodGeo = new THREE.SphereGeometry(0.188, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    hairCrownHoodGeo.scale(1.03, 0.92, 1.02);

    // Membungkus penuh belakang + kedua sisi pelipis/telinga hingga batas pipi depan (+0.11 Z)
    const hairSideBackWrapGeo = new THREE.CylinderGeometry(
      0.178,
      0.205,
      0.30,
      14,
      1,
      false,
      Math.PI * 0.34,
      Math.PI * 1.32
    );
    hairSideBackWrapGeo.scale(1.04, 1.0, 1.00);

    const backMantleOuterGeo = buildCohesiveBackHairMantle({
      widthTop: 0.36,
      widthMid: 0.44,
      widthBot: 0.34,
      length: 0.50,
      thickness: 0.056,
      zFollowCurve: 0.032,
    });
    const backMantleInnerGeo = buildCohesiveBackHairMantle({
      widthTop: 0.34,
      widthMid: 0.46,
      widthBot: 0.38,
      length: 0.54,
      thickness: 0.048,
      zFollowCurve: 0.022,
    });

    // 2 kolom vertikal × 4 pasang kancing kuningan di depan korset
    const buttonParts: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 4; row++) {
      const y = -0.038 - row * 0.045;
      for (const side of [-1, 1]) {
        const btn = new THREE.BoxGeometry(0.024, 0.024, 0.020);
        btn.translate(side * 0.036, y, 0.132);
        buttonParts.push(btn);
      }
    }
    const buttonsMergedGeo = mergeNonIndexedParts(buttonParts);

    const { ponchoGeo: openPonchoBodyGeo, tasselsGeo: openPonchoTasselsGeo } = buildOpenFrontVBackPoncho();

    // Ponco bahu & lengan atas hingga dekat siku + rumbai rapat seragam
    const armPonchoCapGeo = createTaperedLimbGeo({
      length: 0.225,
      radiusTop: 0.098,
      radiusMid: 0.110,
      radiusBot: 0.116,
      midFraction: 0.55,
      segments: 10,
    });
    const armTasselParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const t = new THREE.BoxGeometry(0.017, 0.046, 0.014);
      t.rotateY(-ang + Math.PI * 0.5);
      t.translate(Math.cos(ang) * 0.112, -0.238, Math.sin(ang) * 0.112);
      armTasselParts.push(t);
    }
    const armPonchoTasselsGeo = mergeNonIndexedParts(armTasselParts);

    // Rok Bell 2 Tingkat melebar (+22%) & Renda Petticoat Krem Tebal
    const skirtTierTopGeo = new THREE.CylinderGeometry(0.155, 0.355, 0.35, 12, 1, false);
    skirtTierTopGeo.scale(1.04, 1.0, 0.95);
    skirtTierTopGeo.rotateY(Math.PI / 12);

    const skirtTierBottomGeo = new THREE.CylinderGeometry(0.325, 0.455, 0.36, 12, 1, false);
    skirtTierBottomGeo.scale(1.04, 1.0, 0.96);
    skirtTierBottomGeo.rotateY(Math.PI / 12);

    const petticoatRingGeo = new THREE.CylinderGeometry(0.425, 0.472, 0.095, 12, 1, false);
    petticoatRingGeo.scale(1.04, 1.0, 0.96);
    petticoatRingGeo.rotateY(Math.PI / 12);

    // Ruffle petticoat bergelombang tebal mencolok 360°
    const ruffleTabs: THREE.BufferGeometry[] = [];
    const ruffleCount = 18;
    for (let i = 0; i < ruffleCount; i++) {
      const ang = (i / ruffleCount) * Math.PI * 2;
      const tab = new THREE.BoxGeometry(0.088, 0.064, 0.036);
      tab.rotateY(-ang + Math.PI * 0.5);
      tab.rotateZ(0.24);
      tab.translate(Math.cos(ang) * 0.464, 0, Math.sin(ang) * 0.464 * 0.96);
      ruffleTabs.push(tab);
    }
    const petticoatRufflesGeo = mergeNonIndexedParts(ruffleTabs);

    // Grimoire bersih (depan, belakang, halaman krem tebal, sudut kuningan)
    const cornerParts: THREE.BufferGeometry[] = [];
    for (const cy of [-0.128, 0.128]) {
      for (const cz of [-0.092, 0.092]) {
        const corner = new THREE.BoxGeometry(0.068, 0.042, 0.042);
        corner.translate(0.0, cy, cz);
        cornerParts.push(corner);
      }
    }
    const grimoireCornersGeo = mergeNonIndexedParts(cornerParts);

    // Helai samping tebal melengkung keluar di atas bahu ponco merah
    const sideLockShoulderGeo = createCurvedHairSheetGeo({
      widthTop: 0.092,
      widthBot: 0.106,
      length: 0.36,
      thickness: 0.048,
      cupDepth: 0.020,
      waveZ: -0.022,
    });

    cachedAliaGeometries = {
      headGeo: createStylizedFemaleHeadGeometry(),
      neckGeo: new THREE.CylinderGeometry(0.056, 0.072, 0.14, 10),
      collarRingGeo: new THREE.CylinderGeometry(0.072, 0.110, 0.078, 10),
      collarBowMeshGeo,
      hairCrownHoodGeo,
      hairSideBackWrapGeo,
      bangMainGeo: createCurvedHairSheetGeo({
        widthTop: 0.165,
        widthBot: 0.048,
        length: 0.155,
        thickness: 0.044,
        cupDepth: 0.022,
        waveZ: 0.010,
      }),
      bangSideGeo: createCurvedHairSheetGeo({
        widthTop: 0.145,
        widthBot: 0.055,
        length: 0.145,
        thickness: 0.042,
        cupDepth: 0.020,
        waveZ: 0.010,
      }),
      sideLockShoulderGeo,
      backMantleOuterGeo,
      backMantleInnerGeo,
      hatCrownGeo: new THREE.CylinderGeometry(0.205, 0.214, 0.140, 10),
      hatBandGeo: new THREE.CylinderGeometry(0.222, 0.222, 0.048, 10),
      hatBrimTopGeo: new THREE.CylinderGeometry(0.355, 0.355, 0.022, 12),
      hatBrimUnderGeo: new THREE.CylinderGeometry(0.352, 0.352, 0.012, 12),
      hatRibbonTailGeo: new THREE.BoxGeometry(0.030, 0.014, 0.090),
      corsetTorsoGeo: createFemaleHourglassTorsoGeo({
        totalHeight: 0.45,
        widthScale: 1.08,
        depthScale: 0.84,
        shoulderR: 0.148,
        bustR: 0.162,
        waistR: 0.120,
        hipR: 0.160,
        segments: 10,
      }),
      bustMeshGeo: new THREE.CylinderGeometry(0.100, 0.112, 0.12, 10),
      blouseChestPleatGeo: new THREE.CylinderGeometry(0.100, 0.138, 0.13, 10),
      buttonsMergedGeo,
      openPonchoBodyGeo,
      openPonchoTasselsGeo,
      armPonchoCapGeo,
      armPonchoTasselsGeo,
      skirtTierTopGeo,
      skirtTierBottomGeo,
      petticoatRingGeo,
      petticoatRufflesGeo,
      shoulderSphereGeo: new THREE.SphereGeometry(0.078, 8, 8),
      armUpperInnerGeo: createTaperedLimbGeo({
        length: 0.22,
        radiusTop: 0.068,
        radiusMid: 0.064,
        radiusBot: 0.060,
        midFraction: 0.5,
        segments: 8,
      }),
      armForearmPuffGeo: createTaperedLimbGeo({
        length: 0.23,
        radiusTop: 0.068,
        radiusMid: 0.092,
        radiusBot: 0.058,
        midFraction: 0.68,
        segments: 8,
      }),
      wristCuffGeo: new THREE.CylinderGeometry(0.058, 0.050, 0.034, 8),
      handGeo: new THREE.BoxGeometry(0.080, 0.086, 0.080),
      thighInnerGeo: createTaperedLimbGeo({
        length: 0.44,
        radiusTop: 0.078,
        radiusMid: 0.068,
        radiusBot: 0.060,
        midFraction: 0.48,
        segments: 8,
      }),
      bootShaftGeo: createTaperedLimbGeo({
        length: 0.39,
        radiusTop: 0.078,
        radiusMid: 0.076,
        radiusBot: 0.066,
        midFraction: 0.4,
        segments: 8,
      }),
      bootLacePanelGeo: new THREE.BoxGeometry(0.088, 0.26, 0.028),
      bootCuffGeo: new THREE.CylinderGeometry(0.082, 0.078, 0.044, 8),
      bootFootGeo: new THREE.BoxGeometry(0.138, 0.118, 0.205),
      bootToeGeo: new THREE.BoxGeometry(0.126, 0.082, 0.082),
      bootSoleGeo: new THREE.BoxGeometry(0.146, 0.044, 0.272),
      grimoireCoverFrontGeo: new THREE.BoxGeometry(0.012, 0.292, 0.212),
      grimoireCoverBackGeo: new THREE.BoxGeometry(0.012, 0.292, 0.212),
      grimoirePagesGeo: new THREE.BoxGeometry(0.042, 0.270, 0.192),
      grimoireSpineGeo: new THREE.BoxGeometry(0.064, 0.296, 0.030),
      grimoireCornersGeo,
    };
  }
  return cachedAliaGeometries;
}

function buildAliaSparklePoints(): THREE.Points {
  const mats = getAliaMaterials();
  const positions = new Float32Array(ALIA_SPARK_COUNT * 3);
  const colors = new Float32Array(ALIA_SPARK_COUNT * 3);
  const baseOffsets = new Float32Array(ALIA_SPARK_COUNT * 4);

  const gold = new THREE.Color(0xffe89e);
  const pastelPink = new THREE.Color(0xffb8d9);

  for (let i = 0; i < ALIA_SPARK_COUNT; i++) {
    const isBookCluster = i < 12;
    const angle = (i / (isBookCluster ? 12 : 12)) * Math.PI * 2;
    const radius = isBookCluster ? 0.16 + (i % 3) * 0.05 : 0.14 + (i % 3) * 0.05;
    const anchorX = isBookCluster ? 0.31 : -0.28;
    const anchorY = isBookCluster ? 1.00 : 0.98;
    const anchorZ = isBookCluster ? 0.13 : 0.17;

    const bx = anchorX + Math.cos(angle) * radius;
    const by = anchorY + ((i % 5) - 2) * 0.065;
    const bz = anchorZ + Math.sin(angle) * radius;

    positions[i * 3 + 0] = bx;
    positions[i * 3 + 1] = by;
    positions[i * 3 + 2] = bz;

    baseOffsets[i * 4 + 0] = bx;
    baseOffsets[i * 4 + 1] = by;
    baseOffsets[i * 4 + 2] = bz;
    baseOffsets[i * 4 + 3] = i * 0.78;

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
 * "Alia — Pengembara Pustaka" (Mage Wanita), 1:1 sesuai referensi 4 sudut:
 * wajah polos bersih anti-botak samping, pita hitam tegas 360° di topi boater,
 * rambut belakang menyatu rapat mengikuti ponco, ponco V-point rumbai rapat,
 * rok 2 tingkat berenda tebal, bot kokoh, grimoire bersih di tangan kiri,
 * dan tangan kanan bebas tanpa tongkat default (stat tetap aktif).
 */
export function buildAliaSkinModel(tier: number = 1): PlayerMeshObjects {
  const group = new THREE.Group();
  group.name = 'AliaSkinRoot';
  const charClass: CharacterClass = 'mage';
  const mats = getAliaMaterials();
  const geos = getAliaGeometries();

  // 1. Torso Korset Cokelat Tua, Blus Krem Berlipat, Ponco V-Point Rumbai Rapat, & Rok 2 Tingkat (y = 1.30)
  const body = new THREE.Mesh(geos.corsetTorsoGeo, mats.corsetDarkMat);
  body.name = 'AliaCorsetBody';
  body.position.set(0, 1.30, 0);
  body.userData.basePos = new THREE.Vector3(0, 1.30, 0);
  body.userData.defaultPos = body.userData.basePos.clone();
  body.castShadow = true;
  group.add(body);

  const bust = new THREE.Mesh(geos.bustMeshGeo, mats.blousePleatMat);
  bust.position.set(0, 0.115, 0.075);
  bust.scale.set(1.06, 1.0, 0.84);
  body.add(bust);

  const blouseChest = new THREE.Mesh(geos.blouseChestPleatGeo, mats.blousePleatMat);
  blouseChest.position.set(0, 0.18, 0.014);
  blouseChest.scale.set(1.06, 1.0, 0.86);
  body.add(blouseChest);

  const corsetButtons = new THREE.Mesh(geos.buttonsMergedGeo, mats.brassGoldMat);
  body.add(corsetButtons);

  const bowMesh = new THREE.Mesh(geos.collarBowMeshGeo, mats.blackRibbonMat);
  bowMesh.position.set(0, 0.215, 0.122);
  body.add(bowMesh);

  // Open-front brick-red poncho with sharp back V-point & dense uniform fringe
  const ponchoBody = new THREE.Mesh(geos.openPonchoBodyGeo, mats.ponchoRedMat);
  ponchoBody.position.set(0, 0.070, 0.0);
  ponchoBody.castShadow = true;

  const ponchoTassels = new THREE.Mesh(geos.openPonchoTasselsGeo, mats.ponchoFringeMat);
  ponchoTassels.position.set(0, 0.070, 0.0);
  body.add(ponchoBody, ponchoTassels);

  // Wide 2-tier Cottagecore Bell Skirt & Thick Scalloped Cream Petticoat
  const skirtTop = new THREE.Mesh(geos.skirtTierTopGeo, mats.skirtUpperMat);
  skirtTop.position.set(0, -0.30, 0);
  skirtTop.castShadow = true;

  const skirtBottom = new THREE.Mesh(geos.skirtTierBottomGeo, mats.skirtLowerMat);
  skirtBottom.position.set(0, -0.59, 0);
  skirtBottom.castShadow = true;

  const petticoatRing = new THREE.Mesh(geos.petticoatRingGeo, mats.petticoatIvoryMat);
  petticoatRing.position.set(0, -0.785, 0);

  const petticoatRuffles = new THREE.Mesh(geos.petticoatRufflesGeo, mats.petticoatIvoryMat);
  petticoatRuffles.position.set(0, -0.822, 0);

  body.add(skirtTop, skirtBottom, petticoatRing, petticoatRuffles);

  const cape = new THREE.Mesh();
  cape.name = 'AliaHiddenCapePivot';
  cape.position.set(0, 1.49, -0.155);
  cape.visible = false;
  group.add(cape);

  // 2. Head Group (Plain Warm Clean Face + Full Side Hair Wrap + Boater Hat w/ Black Band)
  const headGroup = new THREE.Group();
  headGroup.name = 'AliaHeadGroup';
  headGroup.position.set(0, 1.715, 0);
  headGroup.userData.basePos = new THREE.Vector3(0, 1.715, 0);
  headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

  const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
  headMesh.name = 'AliaHead';
  headMesh.scale.set(1.06, 0.98, 1.04);
  disableMeshShadows(headMesh);
  headGroup.add(headMesh);

  const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
  neckMesh.position.set(0, -0.158, 0);
  disableMeshShadows(neckMesh);
  const collarRing = new THREE.Mesh(geos.collarRingGeo, mats.blouseCreamMat);
  collarRing.position.set(0, -0.205, 0.004);
  headGroup.add(neckMesh, collarRing);

  // 100% Full Crown + Sides + Back Hair Cover (zero bald strip from left/right profile!)
  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, mats.hairBaseMat);
  crownHood.position.set(0, 0.068, -0.006);
  const sideBackWrap = new THREE.Mesh(geos.hairSideBackWrapGeo, mats.hairBaseMat);
  sideBackWrap.position.set(0, -0.025, -0.004);
  disableMeshShadows(crownHood);
  disableMeshShadows(sideBackWrap);
  headGroup.add(crownHood, sideBackWrap);

  // Swept pointed forehead bangs + thick cheek/shoulder waves
  const bangMain = new THREE.Mesh(geos.bangMainGeo, mats.hairBaseMat);
  bangMain.position.set(-0.025, 0.092, 0.148);
  bangMain.rotation.set(-0.22, -0.06, 0.24);
  const bangSide = new THREE.Mesh(geos.bangSideGeo, mats.hairInnerMat);
  bangSide.position.set(0.068, 0.088, 0.140);
  bangSide.rotation.set(-0.20, 0.24, -0.24);

  const sideLockL = new THREE.Mesh(geos.sideLockShoulderGeo, mats.hairBaseMat);
  sideLockL.position.set(0.160, -0.140, 0.052);
  sideLockL.rotation.set(0.05, 0.26, -0.15);
  const sideLockR = new THREE.Mesh(geos.sideLockShoulderGeo, mats.hairBaseMat);
  sideLockR.position.set(-0.160, -0.140, 0.052);
  sideLockR.rotation.set(0.05, -0.26, 0.15);

  disableMeshShadows(bangMain);
  disableMeshShadows(bangSide);
  disableMeshShadows(sideLockL);
  disableMeshShadows(sideLockR);
  headGroup.add(bangMain, bangSide, sideLockL, sideLockR);

  // Cohesive Layered Back Hair Mantle hugging the red V-poncho tightly (0 air gap!)
  const hairGroup = new THREE.Group();
  hairGroup.name = 'AliaLongHair';
  hairGroup.position.set(0, 0.015, -0.132);
  hairGroup.rotation.x = 0.04;

  const backMantleOuter = new THREE.Mesh(geos.backMantleOuterGeo, mats.hairBaseMat);
  backMantleOuter.position.set(0, -0.23, -0.020);
  const backMantleInner = new THREE.Mesh(geos.backMantleInnerGeo, mats.hairInnerMat);
  backMantleInner.position.set(0, -0.25, -0.008);
  disableMeshShadows(backMantleOuter);
  disableMeshShadows(backMantleInner);
  hairGroup.add(backMantleOuter, backMantleInner);
  headGroup.add(hairGroup);

  // Straw Boater Hat with Crisp Flat Brim & Unmistakable 360° Black Band (#231f20)
  const hatGroup = new THREE.Group();
  hatGroup.name = 'AliaStrawBoaterHat';
  hatGroup.position.set(0, 0.155, -0.008);
  hatGroup.rotation.set(-0.02, 0, 0.01);

  const hatBrimTop = new THREE.Mesh(geos.hatBrimTopGeo, mats.strawBrimTopMat);
  const hatBrimUnder = new THREE.Mesh(geos.hatBrimUnderGeo, mats.strawBrimUnderMat);
  hatBrimUnder.position.y = -0.008;

  const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.strawCrownMat);
  hatCrown.position.y = 0.075;

  // Black Band (#231f20) radius +0.008 larger than crown, clearly visible 360° at lower third!
  const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.blackRibbonMat);
  hatBand.position.y = 0.036;

  const ribbonTailL = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailL.position.set(-0.048, 0.022, -0.242);
  ribbonTailL.rotation.set(0.08, 0.28, 0);
  const ribbonTailR = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailR.position.set(0.042, 0.022, -0.242);
  ribbonTailR.rotation.set(0.08, -0.24, 0);

  hatGroup.add(hatBrimTop, hatBrimUnder, hatCrown, hatBand, ribbonTailL, ribbonTailR);
  disableMeshShadows(hatGroup);
  headGroup.add(hatGroup);

  group.add(headGroup);

  // 3. Fuller Arms (+25% thicker puffed cream forearm cuffs, brick-red upper poncho sleeves w/ dense fringe)
  const buildAliaArm = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const armX = 0.236 * sign;
    const arm = new THREE.Group();
    arm.name = isLeft ? 'AliaLeftArm' : 'AliaRightArm';
    arm.position.set(armX, 1.475, 0.005);
    arm.userData.basePos = new THREE.Vector3(armX, 1.475, 0.005);
    arm.userData.defaultPos = arm.userData.basePos.clone();

    const shoulderJoint = new THREE.Mesh(geos.shoulderSphereGeo, mats.ponchoRedMat);
    shoulderJoint.position.set(-0.008 * sign, -0.006, 0);
    const upperPonchoSleeve = new THREE.Mesh(geos.armPonchoCapGeo, mats.ponchoRedMat);
    upperPonchoSleeve.castShadow = true;
    const upperPonchoTassels = new THREE.Mesh(geos.armPonchoTasselsGeo, mats.ponchoFringeMat);
    const upperInnerArm = new THREE.Mesh(geos.armUpperInnerGeo, mats.blouseCreamMat);
    arm.add(shoulderJoint, upperPonchoSleeve, upperPonchoTassels, upperInnerArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.225, 0);
    forearm.rotation.x = isLeft ? -0.14 : -0.20;
    const forearmPuff = new THREE.Mesh(geos.armForearmPuffGeo, mats.blouseCreamMat);
    forearmPuff.castShadow = true;
    const cuffBand = new THREE.Mesh(geos.wristCuffGeo, mats.petticoatIvoryMat);
    cuffBand.position.set(0, -0.225, 0);
    forearm.add(forearmPuff, cuffBand);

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

  // Equipped weapon container kept in rightHand (hidden visually on Alia so right palm casts magic freely; stats 100% active!)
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

  // 4. Clean Emerald Grimoire (#1f5e3b) held naturally in Left Hand (zero red clipping!)
  const grimoire = new THREE.Group();
  grimoire.name = 'FloatingGrimoire';

  const gCoverFront = new THREE.Mesh(geos.grimoireCoverFrontGeo, mats.grimoireEmeraldMat);
  gCoverFront.position.x = 0.024;
  gCoverFront.castShadow = true;
  const gCoverBack = new THREE.Mesh(geos.grimoireCoverBackGeo, mats.grimoireEmeraldMat);
  gCoverBack.position.x = -0.024;
  gCoverBack.castShadow = true;
  const gPages = new THREE.Mesh(geos.grimoirePagesGeo, mats.grimoirePagesMat);
  gPages.position.x = 0.002;
  const gSpine = new THREE.Mesh(geos.grimoireSpineGeo, mats.grimoireSpineMat);
  gSpine.position.set(-0.002, 0, -0.098);
  const gCorners = new THREE.Mesh(geos.grimoireCornersGeo, mats.brassGoldMat);

  grimoire.add(gCoverFront, gCoverBack, gPages, gSpine, gCorners);
  grimoire.position.set(0.064, -0.028, 0.042);
  grimoire.rotation.set(0.14, 0.28, -0.08);
  grimoire.userData.attachedToHand = true;
  leftHand.add(grimoire);

  // 5. Sturdy Legs & Solid Laced Dark Brown Leather Boots (#472f22, thick soles #2d1d14 at y = 0.00)
  const buildAliaLeg = (posX: number, isLeft: boolean): { leg: THREE.Group; knee: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(posX, 0.96, 0);
    const sign = isLeft ? 1 : -1;
    leg.rotation.z = -0.024 * sign;
    leg.rotation.y = 0.032 * sign;

    const thigh = new THREE.Mesh(geos.thighInnerGeo, mats.skinMat);
    disableMeshShadows(thigh);
    leg.add(thigh);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.44, 0);

    const shinBoot = new THREE.Mesh(geos.bootShaftGeo, mats.bootLeatherMat);
    shinBoot.castShadow = true;

    const bootLacePanel = new THREE.Mesh(geos.bootLacePanelGeo, mats.bootLaceFrontMat);
    bootLacePanel.position.set(0, -0.18, 0.062);

    const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
    bootCuff.position.set(0, -0.015, 0);

    const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
    bootFoot.position.set(0, -0.428, 0.016);

    const bootToe = new THREE.Mesh(geos.bootToeGeo, mats.bootLeatherMat);
    bootToe.position.set(0, -0.444, 0.122);

    const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
    sole.position.set(0, -0.498, 0.028);
    sole.receiveShadow = true;

    kneeGroup.add(shinBoot, bootLacePanel, bootCuff, bootFoot, bootToe, sole);
    leg.add(kneeGroup);
    group.add(leg);
    return { leg, knee: kneeGroup };
  };

  const leftLegObj = buildAliaLeg(0.118, true);
  const rightLegObj = buildAliaLeg(-0.118, false);

  // 6. Lightweight 24-Particle Pastel-Gold Sparkle Cloud (Right Palm Magic & Left Hand Grimoire)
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
