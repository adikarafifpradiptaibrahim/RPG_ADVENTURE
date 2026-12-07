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
  strawCrownMat: THREE.MeshLambertMaterial;
  strawBrimMat: THREE.MeshLambertMaterial;
  blackRibbonMat: THREE.MeshLambertMaterial;
  hairBaseMat: THREE.MeshLambertMaterial;
  hairHighlightMat: THREE.MeshLambertMaterial;
  blouseCreamMat: THREE.MeshLambertMaterial;
  blousePleatMat: THREE.MeshLambertMaterial;
  ponchoRedMat: THREE.MeshLambertMaterial;
  ponchoInnerMat: THREE.MeshLambertMaterial;
  corsetDarkMat: THREE.MeshLambertMaterial;
  brassGoldMat: THREE.MeshStandardMaterial;
  skirtUpperMat: THREE.MeshLambertMaterial;
  skirtLowerMat: THREE.MeshLambertMaterial;
  petticoatIvoryMat: THREE.MeshLambertMaterial;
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
  bangMainLGeo: THREE.BufferGeometry;
  bangMainRGeo: THREE.BufferGeometry;
  bangCenterWispGeo: THREE.BufferGeometry;
  sideLockFlareGeo: THREE.BufferGeometry;
  backHairBaseMergedGeo: THREE.BufferGeometry;
  backHairHighlightMergedGeo: THREE.BufferGeometry;
  hatCrownGeo: THREE.CylinderGeometry;
  hatBrimGeo: THREE.CylinderGeometry;
  hatBandGeo: THREE.CylinderGeometry;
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
  petticoatZigzagGeo: THREE.BufferGeometry;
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
  grimoireCoverGeo: THREE.BoxGeometry;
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

/**
 * Tekstur wajah 256x256 Alia: kulit cerah hangat (#f4cdb0), mata almond cokelat keemasan/amber,
 * alis cokelat lembut, rona pipi peach tipis, dan senyum kecil ramah.
 */
function createAliaFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f4cdb0';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm temple & chin tint
  const chinGlow = ctx.createRadialGradient(128, 150, 18, 128, 150, 96);
  chinGlow.addColorStop(0, 'rgba(255, 226, 204, 0.30)');
  chinGlow.addColorStop(1, 'rgba(244, 205, 176, 0)');
  ctx.fillStyle = chinGlow;
  ctx.fillRect(0, 0, 256, 256);

  // Soft peach cheek blush
  for (const cx of [70, 186]) {
    const blush = ctx.createRadialGradient(cx, 156, 2, cx, 156, 24);
    blush.addColorStop(0, 'rgba(242, 136, 118, 0.28)');
    blush.addColorStop(1, 'rgba(242, 136, 118, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, 156, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft chestnut eyebrows
  ctx.strokeStyle = '#6d4428';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.quadraticCurveTo(84, 88, 104, 94);
  ctx.moveTo(192, 96);
  ctx.quadraticCurveTo(172, 88, 152, 94);
  ctx.stroke();

  // Warm Golden-Amber Almond Eyes
  const drawEye = (cx: number, isRightEye: boolean) => {
    const cy = 124;

    // Soft eyelid crease
    ctx.strokeStyle = 'rgba(138, 86, 56, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 15);
    ctx.quadraticCurveTo(cx, cy - 22, cx + 18, cy - 15);
    ctx.stroke();

    // Sclera
    ctx.fillStyle = '#fff9f5';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 17.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm Amber-Brown Iris
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 17, 13, 0, 0, Math.PI * 2);
    ctx.clip();

    const irisGrad = ctx.createLinearGradient(cx, cy - 12, cx, cy + 12);
    irisGrad.addColorStop(0, '#5c3114');
    irisGrad.addColorStop(0.55, '#9b551c');
    irisGrad.addColorStop(1, '#e8a848');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 10.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden lower crescent highlight
    ctx.fillStyle = 'rgba(255, 224, 140, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6.5, 6.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#241208';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.5, 4.8, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dual crisp eye sparkles
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 3.8, cy - 4.2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 4.0, cy + 3.2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Neat upper dark brown lash line + gentle wing
    const wingDir = isRightEye ? 1 : -1;
    ctx.strokeStyle = '#331c10';
    ctx.lineWidth = 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 1);
    ctx.quadraticCurveTo(cx, cy - 15, cx + 17, cy + 1);
    ctx.stroke();

    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + 15 * wingDir, cy - 2);
    ctx.lineTo(cx + 21 * wingDir, cy - 5);
    ctx.stroke();
  };

  drawEye(86, false);
  drawEye(170, true);

  // Subtle cute nose dot
  ctx.fillStyle = 'rgba(182, 114, 86, 0.45)';
  ctx.beginPath();
  ctx.ellipse(128, 152, 2.6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle friendly smile
  ctx.strokeStyle = '#a85247';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(114, 184);
  ctx.quadraticCurveTo(128, 194, 142, 184);
  ctx.stroke();

  ctx.fillStyle = 'rgba(232, 128, 118, 0.38)';
  ctx.beginPath();
  ctx.ellipse(128, 191, 9, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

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
    ctx.fillStyle = y % 8 === 0 ? 'rgba(154, 118, 56, 0.25)' : 'rgba(255, 240, 196, 0.22)';
    ctx.fillRect(0, y, 64, 2);
  }
  for (let x = 0; x < 64; x += 6) {
    ctx.fillStyle = 'rgba(140, 108, 52, 0.14)';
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
  ctx.fillStyle = '#efe2cc';
  ctx.fillRect(0, 0, 64, 64);

  for (let x = 6; x < 64; x += 10) {
    ctx.fillStyle = 'rgba(176, 152, 120, 0.34)';
    ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = 'rgba(255, 249, 238, 0.45)';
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
  ctx.fillStyle = '#3f281c';
  ctx.fillRect(0, 0, 64, 128);

  ctx.fillStyle = '#2a180f';
  ctx.fillRect(20, 8, 24, 112);

  ctx.strokeStyle = '#755038';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(19, 8);
  ctx.lineTo(19, 120);
  ctx.moveTo(45, 8);
  ctx.lineTo(45, 120);
  ctx.stroke();

  ctx.strokeStyle = '#dbb16b';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const yTop = 18 + i * 20;
    const yBot = yTop + 16;
    ctx.beginPath();
    ctx.moveTo(21, yTop);
    ctx.lineTo(43, yBot);
    ctx.moveTo(43, yTop);
    ctx.lineTo(21, yBot);
    ctx.stroke();

    ctx.fillStyle = '#e0b84c';
    ctx.fillRect(18, yTop - 2, 4, 4);
    ctx.fillRect(42, yTop - 2, 4, 4);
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
  grad.addColorStop(1, '#17482d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#e0b84c';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 108);

  ctx.strokeStyle = '#f5dc82';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 92, 92);

  ctx.strokeStyle = '#ebd06b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 64, 17, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffea99';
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
      color: 0xf4cdb0,
      emissive: 0xf4cdb0,
      emissiveIntensity: 0.25,
    });
    const faceTex = createAliaFaceTexture();
    const frontFaceMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: faceTex,
      emissiveMap: faceTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.35,
    });

    cachedAliaMaterials = {
      skinMat,
      headSlotMaterials: [skinMat, skinMat, skinMat, skinMat, frontFaceMat, skinMat],
      strawCrownMat: new THREE.MeshLambertMaterial({
        color: 0xd9bd7e,
        map: createStrawTexture('#d9bd7e'),
        emissive: 0x6b5832,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      strawBrimMat: new THREE.MeshLambertMaterial({
        color: 0xe2c98d,
        map: createStrawTexture('#e2c98d'),
        emissive: 0x705e36,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      blackRibbonMat: new THREE.MeshLambertMaterial({
        color: 0x222024,
        flatShading: true,
      }),
      hairBaseMat: new THREE.MeshLambertMaterial({
        color: 0x7a5030,
        emissive: 0x382312,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      hairHighlightMat: new THREE.MeshLambertMaterial({
        color: 0x91623d,
        emissive: 0x452b18,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      blouseCreamMat: new THREE.MeshLambertMaterial({
        color: 0xefe2cc,
        emissive: 0x63594a,
        emissiveIntensity: 0.18,
        flatShading: true,
      }),
      blousePleatMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBlousePleatTexture(),
        emissive: 0x63594a,
        emissiveIntensity: 0.18,
      }),
      ponchoRedMat: new THREE.MeshLambertMaterial({
        color: 0xb5493b,
        emissive: 0x4f1c16,
        emissiveIntensity: 0.18,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      ponchoInnerMat: new THREE.MeshLambertMaterial({
        color: 0x873026,
        emissive: 0x3b120d,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      corsetDarkMat: new THREE.MeshLambertMaterial({
        color: 0x4f3422,
        emissive: 0x24160d,
        emissiveIntensity: 0.16,
        flatShading: true,
      }),
      brassGoldMat: new THREE.MeshStandardMaterial({
        color: 0xe0b84c,
        metalness: 0.72,
        roughness: 0.26,
        emissive: 0x785c18,
        emissiveIntensity: 0.28,
        flatShading: true,
      }),
      skirtUpperMat: new THREE.MeshLambertMaterial({
        color: 0x6e4a2e,
        emissive: 0x301e11,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      skirtLowerMat: new THREE.MeshLambertMaterial({
        color: 0x5c3c24,
        emissive: 0x26170d,
        emissiveIntensity: 0.16,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      petticoatIvoryMat: new THREE.MeshLambertMaterial({
        color: 0xf2e8cf,
        emissive: 0x6b6352,
        emissiveIntensity: 0.20,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
      bootLeatherMat: new THREE.MeshLambertMaterial({
        color: 0x3f281c,
        emissive: 0x1a0f0a,
        emissiveIntensity: 0.14,
        flatShading: true,
      }),
      bootLaceFrontMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createBootLaceTexture(),
        emissive: 0x1a0f0a,
        emissiveIntensity: 0.14,
      }),
      bootSoleMat: new THREE.MeshLambertMaterial({
        color: 0x1e130d,
        flatShading: true,
      }),
      grimoireEmeraldMat: new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: createGrimoireCoverTexture(),
        emissive: 0x133e24,
        emissiveIntensity: 0.34,
      }),
      grimoirePagesMat: new THREE.MeshLambertMaterial({
        color: 0xf5edd6,
        emissive: 0x4d4636,
        emissiveIntensity: 0.18,
        flatShading: true,
      }),
      sparklePointsMat: new THREE.PointsMaterial({
        size: 0.105,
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
 * Membangun ponco bahu terbuka di depan (menampakkan blus & pita leher) dan membentuk
 * selendang V-point tajam di belakang, plus deretan rumbai rapat di sekeliling tepi bawah.
 */
function buildOpenFrontVBackPoncho(): {
  ponchoGeo: THREE.BufferGeometry;
  tasselsGeo: THREE.BufferGeometry;
} {
  // Cylinder terbuka dari sudut depan kanan (+0.42 rad) memutar lewat belakang ke depan kiri (2*PI - 0.42 rad)
  // Menyisakan celah depan lebar ~0.84 rad (±0.11m di dada) sehingga blus krem & pita leher terlihat penuh!
  const gapHalfAngle = 0.44;
  const thetaStart = gapHalfAngle;
  const thetaLength = Math.PI * 2 - gapHalfAngle * 2;
  const radialSegs = 20;
  const heightSegs = 3;

  const geo = new THREE.CylinderGeometry(0.145, 0.255, 0.26, radialSegs, heightSegs, true, thetaStart, thetaLength);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  // Helper untuk kedalaman tepi bawah berdasarkan sudut (membentuk huruf V tajam di punggung belakang!)
  const getHemDropAtAngle = (ang: number): number => {
    // Dalam CylinderGeometry Three.js: x = r*sin(theta), z = r*cos(theta)
    // theta = 0 -> +Z (depan), theta = PI -> -Z (belakang)
    const backFactor = Math.max(0, -Math.cos(ang)); // 0 di depan/samping, 1 tepat di tengah punggung (-Z)
    return 0.155 * Math.pow(backFactor, 1.45);
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const ang = Math.atan2(x, z); // 0 = +Z (depan), ±PI = -Z (belakang)
    const tY = THREE.MathUtils.clamp((0.13 - y) / 0.26, 0, 1); // 0 = kerah atas, 1 = tepi bawah
    const drop = getHemDropAtAngle(ang);

    // Sedikit pipih pada kedalaman dada/punggung agar pas memeluk torso berisi
    z *= 0.84;
    // Lebar bahu samping diperhalus karena lengan atas memakai cap ponco tersendiri
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.08 * tY;
    const ny = y - drop * tY;

    pos.setXYZ(i, x * sideFlare, ny, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  // Deretan rumbai rapat mengikuti seluruh tepi bawah ponco (sisi depan kiri-kanan hingga V-point belakang)
  const tasselParts: THREE.BufferGeometry[] = [];
  const tasselSteps = 22;
  for (let i = 0; i <= tasselSteps; i++) {
    const u = i / tasselSteps;
    const ang = thetaStart + u * thetaLength;
    const rBot = 0.254;
    const sideFlare = 1.0 + Math.abs(Math.sin(ang)) * 0.08;
    const tx = Math.sin(ang) * rBot * sideFlare;
    const tz = Math.cos(ang) * rBot * 0.84;
    const ty = -0.13 - getHemDropAtAngle(ang) - 0.024;

    const tassel = new THREE.BoxGeometry(0.022, 0.052, 0.016);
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
 * Membangun 3 tingkat lapisan rambut belakang meruncing bertumpuk (tiered feathered hair layers)
 * yang jatuh melebar di atas punggung ponco merah (2 draw call: base + highlight).
 */
function buildTieredFeatheredBackHair(): {
  baseGeo: THREE.BufferGeometry;
  highlightGeo: THREE.BufferGeometry;
} {
  const baseParts: THREE.BufferGeometry[] = [];
  const highlightParts: THREE.BufferGeometry[] = [];

  // Tier specs: [offsetY, offsetZ, blades: [x, widthTop, length, rotY, rotZ, isHighlight]]
  const addBlade = (
    x: number,
    y: number,
    z: number,
    wTop: number,
    wBot: number,
    len: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    isHighlight: boolean
  ) => {
    const blade = createCurvedHairSheetGeo({
      widthTop: wTop,
      widthBot: wBot,
      length: len,
      thickness: 0.044,
      cupDepth: 0.018,
      waveZ: 0.014,
      segX: 3,
      segY: 5,
    });
    blade.rotateX(rotX);
    blade.rotateY(rotY);
    blade.rotateZ(rotZ);
    blade.translate(x, y, z);
    if (isHighlight) highlightParts.push(blade);
    else baseParts.push(blade);
  };

  // Tingkat 1 (Atas, lebar di bawah topi jerami, jatuh di luar bahu ponco)
  addBlade(0.0, -0.12, -0.025, 0.14, 0.032, 0.22, -0.10, 0, 0, true);
  addBlade(0.11, -0.13, -0.010, 0.12, 0.026, 0.24, -0.06, 0.28, -0.14, false);
  addBlade(-0.11, -0.13, -0.010, 0.12, 0.026, 0.24, -0.06, -0.28, 0.14, false);
  addBlade(0.19, -0.14, 0.025, 0.095, 0.024, 0.24, 0.0, 0.55, -0.22, true);
  addBlade(-0.19, -0.14, 0.025, 0.095, 0.024, 0.24, 0.0, -0.55, 0.22, true);

  // Tingkat 2 (Tengah, melapis di atas bagian tengah punggung ponco)
  addBlade(0.0, -0.27, -0.058, 0.15, 0.028, 0.25, -0.14, 0, 0, false);
  addBlade(0.11, -0.26, -0.042, 0.13, 0.026, 0.26, -0.10, 0.22, -0.12, true);
  addBlade(-0.11, -0.26, -0.042, 0.13, 0.026, 0.26, -0.10, -0.22, 0.12, true);
  addBlade(0.195, -0.26, -0.005, 0.10, 0.022, 0.25, -0.04, 0.48, -0.18, false);
  addBlade(-0.195, -0.26, -0.005, 0.10, 0.022, 0.25, -0.04, -0.48, 0.18, false);

  // Tingkat 3 (Bawah, ujung runcing berlapis turun di atas tengah punggung ponco)
  addBlade(0.0, -0.42, -0.078, 0.14, 0.022, 0.26, -0.12, 0, 0, true);
  addBlade(0.095, -0.40, -0.064, 0.115, 0.020, 0.25, -0.09, 0.18, -0.10, false);
  addBlade(-0.095, -0.40, -0.064, 0.115, 0.020, 0.25, -0.09, -0.18, 0.10, false);
  addBlade(0.175, -0.38, -0.032, 0.088, 0.018, 0.24, -0.05, 0.40, -0.16, true);
  addBlade(-0.175, -0.38, -0.032, 0.088, 0.018, 0.24, -0.05, -0.40, 0.16, true);

  return {
    baseGeo: mergeNonIndexedParts(baseParts),
    highlightGeo: mergeNonIndexedParts(highlightParts),
  };
}

function getAliaGeometries(): AliaGeometryPalette {
  if (!cachedAliaGeometries) {
    // Pita hitam mungil di kerah leher (1 mesh)
    const bowParts: THREE.BufferGeometry[] = [];
    bowParts.push(new THREE.BoxGeometry(0.038, 0.028, 0.026));
    const bowWingL = new THREE.BoxGeometry(0.060, 0.034, 0.018);
    bowWingL.rotateZ(0.24);
    bowWingL.translate(0.038, 0.005, 0.002);
    bowParts.push(bowWingL);
    const bowWingR = new THREE.BoxGeometry(0.060, 0.034, 0.018);
    bowWingR.rotateZ(-0.24);
    bowWingR.translate(-0.038, 0.005, 0.002);
    bowParts.push(bowWingR);
    const tailL = new THREE.BoxGeometry(0.020, 0.078, 0.012);
    tailL.rotateZ(0.22);
    tailL.rotateX(-0.18);
    tailL.translate(0.019, -0.040, 0.006);
    bowParts.push(tailL);
    const tailR = new THREE.BoxGeometry(0.020, 0.078, 0.012);
    tailR.rotateZ(-0.22);
    tailR.rotateX(-0.18);
    tailR.translate(-0.019, -0.040, 0.006);
    bowParts.push(tailR);
    const collarBowMeshGeo = mergeNonIndexedParts(bowParts);

    // Tutup kepala rambut penuh
    const hairCrownHoodGeo = new THREE.SphereGeometry(0.180, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hairCrownHoodGeo.scale(0.98, 0.90, 0.98);
    const hairBackHoodGeo = new THREE.CylinderGeometry(0.170, 0.194, 0.25, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9);
    hairBackHoodGeo.scale(0.98, 1.0, 0.94);

    // 3 tingkat rambut belakang berlapis
    const { baseGeo: backHairBaseMergedGeo, highlightGeo: backHairHighlightMergedGeo } = buildTieredFeatheredBackHair();

    // 2 kolom vertikal × 4 pasang kancing kuningan di depan korset
    const buttonParts: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 4; row++) {
      const y = -0.038 - row * 0.045;
      for (const side of [-1, 1]) {
        const btn = new THREE.BoxGeometry(0.024, 0.024, 0.020);
        btn.translate(side * 0.036, y, 0.128);
        buttonParts.push(btn);
      }
    }
    const buttonsMergedGeo = mergeNonIndexedParts(buttonParts);

    // Ponco terbuka di depan & berujung V di belakang
    const { ponchoGeo: openPonchoBodyGeo, tasselsGeo: openPonchoTasselsGeo } = buildOpenFrontVBackPoncho();

    // Selubung ponco lengan atas (menutupi bahu & seluruh lengan atas hingga siku!)
    const armPonchoCapGeo = createTaperedLimbGeo({
      length: 0.215,
      radiusTop: 0.088,
      radiusMid: 0.098,
      radiusBot: 0.104,
      midFraction: 0.55,
      segments: 10,
    });
    const armTasselParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const t = new THREE.BoxGeometry(0.020, 0.044, 0.015);
      t.rotateY(-ang + Math.PI * 0.5);
      t.translate(Math.cos(ang) * 0.098, -0.228, Math.sin(ang) * 0.098);
      armTasselParts.push(t);
    }
    const armPonchoTasselsGeo = mergeNonIndexedParts(armTasselParts);

    // Rok 2 tingkat melebar penuh + Petticoat zigzag krem tebal
    const skirtTierTopGeo = new THREE.CylinderGeometry(0.150, 0.305, 0.35, 12, 1, false);
    skirtTierTopGeo.scale(1.03, 1.0, 0.92);
    skirtTierTopGeo.rotateY(Math.PI / 12);

    const skirtTierBottomGeo = new THREE.CylinderGeometry(0.268, 0.382, 0.36, 12, 1, false);
    skirtTierBottomGeo.scale(1.03, 1.0, 0.94);
    skirtTierBottomGeo.rotateY(Math.PI / 12);

    const petticoatRingGeo = new THREE.CylinderGeometry(0.355, 0.398, 0.085, 12, 1, false);
    petticoatRingGeo.scale(1.03, 1.0, 0.94);
    petticoatRingGeo.rotateY(Math.PI / 12);

    const zigzagTabs: THREE.BufferGeometry[] = [];
    const scallopCount = 16;
    for (let i = 0; i < scallopCount; i++) {
      const ang = (i / scallopCount) * Math.PI * 2;
      const tab = new THREE.BoxGeometry(0.068, 0.045, 0.024);
      tab.rotateY(-ang + Math.PI * 0.5);
      tab.rotateZ(0.22);
      tab.translate(Math.cos(ang) * 0.392, 0, Math.sin(ang) * 0.392 * 0.94);
      zigzagTabs.push(tab);
    }
    const petticoatZigzagGeo = mergeNonIndexedParts(zigzagTabs);

    // Sudut pengikat kuningan grimoire
    const cornerParts: THREE.BufferGeometry[] = [];
    for (const cy of [-0.13, 0.13]) {
      for (const cz of [-0.095, 0.095]) {
        const corner = new THREE.BoxGeometry(0.064, 0.042, 0.042);
        corner.translate(0.004, cy, cz);
        cornerParts.push(corner);
      }
    }
    const grimoireCornersGeo = mergeNonIndexedParts(cornerParts);

    // Helai samping membingkai pipi yang sedikit melebar keluar di ujung bahu
    const sideLockFlareGeo = createCurvedHairSheetGeo({
      widthTop: 0.078,
      widthBot: 0.092,
      length: 0.35,
      thickness: 0.042,
      cupDepth: 0.018,
      waveZ: -0.018,
    });

    cachedAliaGeometries = {
      headGeo: createStylizedFemaleHeadGeometry(),
      neckGeo: new THREE.CylinderGeometry(0.052, 0.068, 0.14, 10),
      collarRingGeo: new THREE.CylinderGeometry(0.068, 0.104, 0.076, 10),
      collarBowMeshGeo,
      hairCrownHoodGeo,
      hairBackHoodGeo,
      bangMainLGeo: createCurvedHairSheetGeo({
        widthTop: 0.145,
        widthBot: 0.055,
        length: 0.145,
        thickness: 0.040,
        cupDepth: 0.020,
        waveZ: 0.010,
      }),
      bangMainRGeo: createCurvedHairSheetGeo({
        widthTop: 0.145,
        widthBot: 0.055,
        length: 0.145,
        thickness: 0.040,
        cupDepth: 0.020,
        waveZ: 0.010,
      }),
      bangCenterWispGeo: createCurvedHairSheetGeo({
        widthTop: 0.072,
        widthBot: 0.024,
        length: 0.115,
        thickness: 0.032,
        cupDepth: 0.014,
        waveZ: 0.008,
      }),
      sideLockFlareGeo,
      backHairBaseMergedGeo,
      backHairHighlightMergedGeo,
      hatCrownGeo: new THREE.CylinderGeometry(0.198, 0.210, 0.125, 8),
      hatBrimGeo: new THREE.CylinderGeometry(0.342, 0.348, 0.044, 12),
      hatBandGeo: new THREE.CylinderGeometry(0.212, 0.214, 0.034, 8),
      hatRibbonTailGeo: new THREE.BoxGeometry(0.028, 0.014, 0.090),
      corsetTorsoGeo: createFemaleHourglassTorsoGeo({
        totalHeight: 0.45,
        widthScale: 1.04,
        depthScale: 0.80,
        shoulderR: 0.144,
        bustR: 0.156,
        waistR: 0.116,
        hipR: 0.154,
        segments: 10,
      }),
      bustMeshGeo: new THREE.CylinderGeometry(0.096, 0.108, 0.12, 10),
      blouseChestPleatGeo: new THREE.CylinderGeometry(0.096, 0.132, 0.13, 10),
      buttonsMergedGeo,
      openPonchoBodyGeo,
      openPonchoTasselsGeo,
      armPonchoCapGeo,
      armPonchoTasselsGeo,
      skirtTierTopGeo,
      skirtTierBottomGeo,
      petticoatRingGeo,
      petticoatZigzagGeo,
      shoulderSphereGeo: new THREE.SphereGeometry(0.070, 8, 8),
      armUpperInnerGeo: createTaperedLimbGeo({
        length: 0.22,
        radiusTop: 0.058,
        radiusMid: 0.054,
        radiusBot: 0.050,
        midFraction: 0.5,
        segments: 8,
      }),
      armForearmPuffGeo: createTaperedLimbGeo({
        length: 0.23,
        radiusTop: 0.056,
        radiusMid: 0.074,
        radiusBot: 0.048,
        midFraction: 0.68,
        segments: 8,
      }),
      wristCuffGeo: new THREE.CylinderGeometry(0.050, 0.044, 0.032, 8),
      handGeo: new THREE.BoxGeometry(0.070, 0.082, 0.072),
      thighInnerGeo: createTaperedLimbGeo({
        length: 0.44,
        radiusTop: 0.066,
        radiusMid: 0.056,
        radiusBot: 0.048,
        midFraction: 0.48,
        segments: 8,
      }),
      bootShaftGeo: createTaperedLimbGeo({
        length: 0.39,
        radiusTop: 0.062,
        radiusMid: 0.060,
        radiusBot: 0.052,
        midFraction: 0.4,
        segments: 8,
      }),
      bootLacePanelGeo: new THREE.BoxGeometry(0.076, 0.26, 0.026),
      bootCuffGeo: new THREE.CylinderGeometry(0.066, 0.062, 0.040, 8),
      bootFootGeo: new THREE.BoxGeometry(0.118, 0.104, 0.180),
      bootToeGeo: new THREE.BoxGeometry(0.108, 0.072, 0.072),
      bootSoleGeo: new THREE.BoxGeometry(0.126, 0.036, 0.252),
      grimoireCoverGeo: new THREE.BoxGeometry(0.058, 0.29, 0.21),
      grimoirePagesGeo: new THREE.BoxGeometry(0.044, 0.268, 0.188),
      grimoireSpineGeo: new THREE.BoxGeometry(0.066, 0.296, 0.032),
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

  const gold = new THREE.Color(0xffe999);
  const pastelPink = new THREE.Color(0xffb6d9);

  for (let i = 0; i < ALIA_SPARK_COUNT; i++) {
    const isBookCluster = i < 12;
    const angle = (i / (isBookCluster ? 12 : 8)) * Math.PI * 2;
    const radius = isBookCluster ? 0.16 + (i % 3) * 0.05 : 0.13 + (i % 3) * 0.045;
    const anchorX = isBookCluster ? 0.28 : -0.26;
    const anchorY = isBookCluster ? 1.00 : 1.00;
    const anchorZ = isBookCluster ? 0.12 : 0.15;

    const bx = anchorX + Math.cos(angle) * radius;
    const by = anchorY + ((i % 5) - 2) * 0.07;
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
      bx + Math.cos(t) * 0.030,
      by + Math.sin(t * 1.3) * 0.045,
      bz + Math.sin(t * 0.9) * 0.030
    );
  }
  posAttr.needsUpdate = true;
}

/**
 * Membangun model 3D skin kosmetik perdana:
 * "Alia — Pengembara Pustaka" (Mage Wanita), sesuai 4 sudut referensi
 * (ponco terbuka di depan & berujung V di belakang, rambut kastanye berlapis 3 tingkat,
 * blus berlipat + pita hitam, korset 8 kancing emas, rok 2 tingkat + petticoat,
 * grimoire langsung di genggaman tangan kiri, dan wajah hangat anti-abu-abu).
 */
export function buildAliaSkinModel(tier: number = 1): PlayerMeshObjects {
  const group = new THREE.Group();
  group.name = 'AliaSkinRoot';
  const charClass: CharacterClass = 'mage';
  const mats = getAliaMaterials();
  const geos = getAliaGeometries();

  // 1. Torso Korset Cokelat Tua, Blus Krem Berkerut, Ponco Terbuka Berujung V, & Rok 2 Tingkat (y = 1.30)
  const body = new THREE.Mesh(geos.corsetTorsoGeo, mats.corsetDarkMat);
  body.name = 'AliaCorsetBody';
  body.position.set(0, 1.30, 0);
  body.userData.basePos = new THREE.Vector3(0, 1.30, 0);
  body.userData.defaultPos = body.userData.basePos.clone();
  body.castShadow = true;
  group.add(body);

  const bust = new THREE.Mesh(geos.bustMeshGeo, mats.blousePleatMat);
  bust.position.set(0, 0.115, 0.072);
  bust.scale.set(1.02, 1.0, 0.80);
  body.add(bust);

  const blouseChest = new THREE.Mesh(geos.blouseChestPleatGeo, mats.blousePleatMat);
  blouseChest.position.set(0, 0.18, 0.012);
  blouseChest.scale.set(1.02, 1.0, 0.82);
  body.add(blouseChest);

  // Brass corset front buttons (merged 8 buttons -> 1 mesh)
  const corsetButtons = new THREE.Mesh(geos.buttonsMergedGeo, mats.brassGoldMat);
  body.add(corsetButtons);

  // Cute tiny black ribbon bow at the cream blouse collar center
  const bowMesh = new THREE.Mesh(geos.collarBowMeshGeo, mats.blackRibbonMat);
  bowMesh.position.set(0, 0.215, 0.116);
  body.add(bowMesh);

  // Open-front brick-red poncho with sharp back V-point & dense fringed tassels
  const ponchoBody = new THREE.Mesh(geos.openPonchoBodyGeo, mats.ponchoRedMat);
  ponchoBody.position.set(0, 0.065, 0.0);
  ponchoBody.castShadow = true;

  const ponchoTassels = new THREE.Mesh(geos.openPonchoTasselsGeo, mats.ponchoInnerMat);
  ponchoTassels.position.set(0, 0.065, 0.0);
  body.add(ponchoBody, ponchoTassels);

  // Wide 2-tier Cottagecore A-Line Skirt & Thick Cream Petticoat
  const skirtTop = new THREE.Mesh(geos.skirtTierTopGeo, mats.skirtUpperMat);
  skirtTop.position.set(0, -0.30, 0);
  skirtTop.castShadow = true;

  const skirtBottom = new THREE.Mesh(geos.skirtTierBottomGeo, mats.skirtLowerMat);
  skirtBottom.position.set(0, -0.59, 0);
  skirtBottom.castShadow = true;

  const petticoatRing = new THREE.Mesh(geos.petticoatRingGeo, mats.petticoatIvoryMat);
  petticoatRing.position.set(0, -0.785, 0);

  const petticoatZigzag = new THREE.Mesh(geos.petticoatZigzagGeo, mats.petticoatIvoryMat);
  petticoatZigzag.position.set(0, -0.825, 0);

  body.add(skirtTop, skirtBottom, petticoatRing, petticoatZigzag);

  // Hidden pivot dummy for `cape` so animateMageWalk works seamlessly
  const cape = new THREE.Mesh();
  cape.name = 'AliaHiddenCapePivot';
  cape.position.set(0, 1.49, -0.155);
  cape.visible = false;
  group.add(cape);

  // 2. Head Group (Warm Friendly Face + Thick Straw Boater Hat + Tiered Chestnut Hair)
  const headGroup = new THREE.Group();
  headGroup.name = 'AliaHeadGroup';
  headGroup.position.set(0, 1.715, 0);
  headGroup.userData.basePos = new THREE.Vector3(0, 1.715, 0);
  headGroup.userData.defaultPos = headGroup.userData.basePos.clone();

  const headMesh = new THREE.Mesh(geos.headGeo, mats.headSlotMaterials);
  headMesh.name = 'AliaHead';
  disableMeshShadows(headMesh);
  headGroup.add(headMesh);

  // Slender neck + ruffled cream high collar
  const neckMesh = new THREE.Mesh(geos.neckGeo, mats.skinMat);
  neckMesh.position.set(0, -0.158, 0);
  disableMeshShadows(neckMesh);
  const collarRing = new THREE.Mesh(geos.collarRingGeo, mats.blouseCreamMat);
  collarRing.position.set(0, -0.205, 0.004);
  headGroup.add(neckMesh, collarRing);

  // Full skull hair hood (0% bald gaps under boater hat!)
  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, mats.hairBaseMat);
  crownHood.position.set(0, 0.068, -0.014);
  const backHood = new THREE.Mesh(geos.hairBackHoodGeo, mats.hairBaseMat);
  backHood.position.set(0, -0.01, -0.025);
  disableMeshShadows(crownHood);
  disableMeshShadows(backHood);
  headGroup.add(crownHood, backHood);

  // Thick diagonal parted bangs + wavy cheek locks flaring cleanly outward at shoulders
  const bangL = new THREE.Mesh(geos.bangMainLGeo, mats.hairBaseMat);
  bangL.position.set(0.064, 0.090, 0.140);
  bangL.rotation.set(-0.20, 0.24, -0.24);
  const bangR = new THREE.Mesh(geos.bangMainRGeo, mats.hairBaseMat);
  bangR.position.set(-0.064, 0.090, 0.140);
  bangR.rotation.set(-0.20, -0.24, 0.24);
  const bangCenter = new THREE.Mesh(geos.bangCenterWispGeo, mats.hairHighlightMat);
  bangCenter.position.set(0.014, 0.096, 0.148);
  bangCenter.rotation.set(-0.22, 0.04, -0.15);

  const sideLockL = new THREE.Mesh(geos.sideLockFlareGeo, mats.hairBaseMat);
  sideLockL.position.set(0.152, -0.135, 0.058);
  sideLockL.rotation.set(0.06, 0.28, -0.14);
  const sideLockR = new THREE.Mesh(geos.sideLockFlareGeo, mats.hairBaseMat);
  sideLockR.position.set(-0.152, -0.135, 0.058);
  sideLockR.rotation.set(0.06, -0.28, 0.14);

  disableMeshShadows(bangL);
  disableMeshShadows(bangR);
  disableMeshShadows(bangCenter);
  disableMeshShadows(sideLockL);
  disableMeshShadows(sideLockR);
  headGroup.add(bangL, bangR, bangCenter, sideLockL, sideLockR);

  // 3-Tiered Feathered Back Hair cascading OUTSIDE over the red V-poncho
  const hairGroup = new THREE.Group();
  hairGroup.name = 'AliaLongHair';
  hairGroup.position.set(0, 0.015, -0.142);
  hairGroup.rotation.x = 0.06;

  const backHairBaseMesh = new THREE.Mesh(geos.backHairBaseMergedGeo, mats.hairBaseMat);
  const backHairHighlightMesh = new THREE.Mesh(geos.backHairHighlightMergedGeo, mats.hairHighlightMat);
  disableMeshShadows(backHairBaseMesh);
  disableMeshShadows(backHairHighlightMesh);
  hairGroup.add(backHairBaseMesh, backHairHighlightMesh);
  headGroup.add(hairGroup);

  // Sturdy Straw Boater Hat with thick brim (#e2c98d), solid crown (#d9bd7e), and black band (#222024)
  const hatGroup = new THREE.Group();
  hatGroup.name = 'AliaStrawBoaterHat';
  hatGroup.position.set(0, 0.158, -0.012);
  hatGroup.rotation.set(-0.04, 0, 0.015);

  const hatBrim = new THREE.Mesh(geos.hatBrimGeo, mats.strawBrimMat);
  const hatCrown = new THREE.Mesh(geos.hatCrownGeo, mats.strawCrownMat);
  hatCrown.position.y = 0.068;
  const hatBand = new THREE.Mesh(geos.hatBandGeo, mats.blackRibbonMat);
  hatBand.position.y = 0.032;

  const ribbonTailL = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailL.position.set(-0.05, 0.020, -0.235);
  ribbonTailL.rotation.set(0.10, 0.28, 0);
  const ribbonTailR = new THREE.Mesh(geos.hatRibbonTailGeo, mats.blackRibbonMat);
  ribbonTailR.position.set(0.04, 0.020, -0.235);
  ribbonTailR.rotation.set(0.10, -0.24, 0);

  hatGroup.add(hatBrim, hatCrown, hatBand, ribbonTailL, ribbonTailR);
  disableMeshShadows(hatGroup);
  headGroup.add(hatGroup);

  group.add(headGroup);

  // 3. Fuller Arms: Poncho covers full shoulder & upper arm down to elbow; puffy cream forearm emerges below
  const buildAliaArm = (isLeft: boolean) => {
    const sign = isLeft ? 1 : -1;
    const armX = 0.224 * sign;
    const arm = new THREE.Group();
    arm.name = isLeft ? 'AliaLeftArm' : 'AliaRightArm';
    arm.position.set(armX, 1.475, 0.005);
    arm.userData.basePos = new THREE.Vector3(armX, 1.475, 0.005);
    arm.userData.defaultPos = arm.userData.basePos.clone();

    const shoulderJoint = new THREE.Mesh(geos.shoulderSphereGeo, mats.ponchoRedMat);
    shoulderJoint.position.set(-0.008 * sign, -0.006, 0);
    const upperPonchoSleeve = new THREE.Mesh(geos.armPonchoCapGeo, mats.ponchoRedMat);
    upperPonchoSleeve.castShadow = true;
    const upperPonchoTassels = new THREE.Mesh(geos.armPonchoTasselsGeo, mats.ponchoInnerMat);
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

  // Equipped right-hand Mage staff cleared from poncho & hair
  const defaultStaff = createWeaponMesh('mage_scholar_wood', tier >= 3 ? 3 : 0);
  const weapon = new THREE.Group();
  weapon.name = 'MageStaff';
  weapon.add(defaultStaff);
  weapon.position.set(-0.085, 0.0, 0.095);
  weapon.rotation.set(0.30, 0.08, 0.24);
  weapon.userData.defaultRotZ = 0.24;
  rightHand.add(weapon);

  const orbMesh = (defaultStaff.getObjectByName('StaffFloatingCrystal') as THREE.Mesh) || undefined;
  const orbRing = (defaultStaff.getObjectByName('StaffFloatingRuneRing') as THREE.Mesh) || undefined;

  // 4. Emerald Grimoire (#1f5e3b) attached DIRECTLY to Left Hand (not floating far away!)
  const grimoire = new THREE.Group();
  grimoire.name = 'FloatingGrimoire';

  const gCover = new THREE.Mesh(geos.grimoireCoverGeo, mats.grimoireEmeraldMat);
  gCover.castShadow = true;
  const gPages = new THREE.Mesh(geos.grimoirePagesGeo, mats.grimoirePagesMat);
  gPages.position.x = -0.010;
  const gSpine = new THREE.Mesh(geos.grimoireSpineGeo, mats.ponchoInnerMat);
  gSpine.position.set(-0.022, 0, 0);
  const gCorners = new THREE.Mesh(geos.grimoireCornersGeo, mats.brassGoldMat);

  grimoire.add(gCover, gPages, gSpine, gCorners);
  // Placed directly in Alia's left hand beside left hip with ornate emerald/gold cover facing outward (+X / front-left)
  grimoire.position.set(0.056, -0.032, 0.036);
  grimoire.rotation.set(0.16, 0.26, -0.08);
  grimoire.userData.attachedToHand = true;
  leftHand.add(grimoire);

  // 5. Sturdy Legs & Laced Dark Brown Leather Boots (sole grounded at y = 0.00)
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
    bootLacePanel.position.set(0, -0.18, 0.050);

    const bootCuff = new THREE.Mesh(geos.bootCuffGeo, mats.bootLeatherMat);
    bootCuff.position.set(0, -0.015, 0);

    const bootFoot = new THREE.Mesh(geos.bootFootGeo, mats.bootLeatherMat);
    bootFoot.position.set(0, -0.432, 0.014);

    const bootToe = new THREE.Mesh(geos.bootToeGeo, mats.bootLeatherMat);
    bootToe.position.set(0, -0.448, 0.112);

    const sole = new THREE.Mesh(geos.bootSoleGeo, mats.bootSoleMat);
    sole.position.set(0, -0.502, 0.026);
    sole.receiveShadow = true;

    kneeGroup.add(shinBoot, bootLacePanel, bootCuff, bootFoot, bootToe, sole);
    leg.add(kneeGroup);
    group.add(leg);
    return { leg, knee: kneeGroup };
  };

  const leftLegObj = buildAliaLeg(0.112, true);
  const rightLegObj = buildAliaLeg(-0.112, false);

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
