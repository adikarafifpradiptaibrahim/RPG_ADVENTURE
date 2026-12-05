import * as THREE from 'three';

export type FemaleFaceRole = 'knight' | 'mage' | 'rogue';

interface FemaleFacePalette {
  skinBase: string;
  skinHex: number;
  skinShade: string;
  browColor: string;
  lashColor: string;
  irisOuter: string;
  irisInner: string;
  irisAccent: string;
  blushRgba: string;
  lipColor: string;
  lipGloss: string;
  eyeEmissiveHex: number;
  eyeEmissiveIntensity: number;
}

const FEMALE_FACE_PALETTES: Record<FemaleFaceRole, FemaleFacePalette> = {
  knight: {
    skinBase: '#fbd5ba',
    skinHex: 0xfbd5ba,
    skinShade: '#eab593',
    browColor: '#c9933b',
    lashColor: '#2b1d17',
    irisOuter: '#1d4ed8',
    irisInner: '#60a5fa',
    irisAccent: '#bfdbfe',
    blushRgba: 'rgba(244, 114, 128, 0.30)',
    lipColor: '#d96b78',
    lipGloss: '#f8a5b0',
    eyeEmissiveHex: 0xffffff,
    eyeEmissiveIntensity: 0.25,
  },
  mage: {
    skinBase: '#fbd5ba',
    skinHex: 0xfbd5ba,
    skinShade: '#eab593',
    browColor: '#9f85d8',
    lashColor: '#231636',
    irisOuter: '#7e22ce',
    irisInner: '#d946ef',
    irisAccent: '#67e8f9',
    blushRgba: 'rgba(232, 121, 249, 0.28)',
    lipColor: '#d15c92',
    lipGloss: '#f9a8d4',
    eyeEmissiveHex: 0xffffff,
    eyeEmissiveIntensity: 0.45,
  },
  rogue: {
    skinBase: '#fbd5ba',
    skinHex: 0xfbd5ba,
    skinShade: '#eab593',
    browColor: '#1f232c',
    lashColor: '#0f1116',
    irisOuter: '#b91c1c',
    irisInner: '#ef4444',
    irisAccent: '#22d3ee',
    blushRgba: 'rgba(244, 114, 128, 0.24)',
    lipColor: '#be1847',
    lipGloss: '#fb7185',
    eyeEmissiveHex: 0xffffff,
    eyeEmissiveIntensity: 0.55,
  },
};

const cachedSkinMaterials: Partial<Record<FemaleFaceRole, THREE.MeshStandardMaterial>> = {};
const cachedHeadMaterialArrays: Partial<Record<FemaleFaceRole, THREE.Material[]>> = {};

interface SharedFemaleGeometryCache {
  neckGeo: THREE.CylinderGeometry;
  chinCapGeo: THREE.SphereGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  bustContouredGeo: THREE.CylinderGeometry;
  bangCenterGeo: THREE.BoxGeometry;
  bangSideGeo: THREE.BoxGeometry;
  templeLockGeo: THREE.BoxGeometry;
  hairUnitBoxGeo: THREE.BoxGeometry;
  hairPinBarGeo: THREE.CylinderGeometry;
  gemTipGeo: THREE.OctahedronGeometry;
}

let sharedFemaleGeos: SharedFemaleGeometryCache | null = null;

function getSharedFemaleGeos(): SharedFemaleGeometryCache {
  if (!sharedFemaleGeos) {
    const chinCapGeo = new THREE.SphereGeometry(0.145, 10, 6);
    chinCapGeo.scale(1.0, 0.42, 0.92);

    const bustContouredGeo = new THREE.CylinderGeometry(0.115, 0.132, 0.24, 8);
    bustContouredGeo.rotateZ(Math.PI / 2);
    bustContouredGeo.scale(1.0, 0.84, 0.58);

    sharedFemaleGeos = {
      neckGeo: new THREE.CylinderGeometry(0.068, 0.082, 0.095, 8),
      chinCapGeo,
      shoulderSphereGeo: new THREE.SphereGeometry(0.072, 10, 8),
      bustContouredGeo,
      bangCenterGeo: new THREE.BoxGeometry(0.24, 0.095, 0.045),
      bangSideGeo: new THREE.BoxGeometry(0.095, 0.155, 0.045),
      templeLockGeo: new THREE.BoxGeometry(0.052, 0.34, 0.062),
      hairUnitBoxGeo: new THREE.BoxGeometry(1, 1, 1),
      hairPinBarGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6),
      gemTipGeo: new THREE.OctahedronGeometry(0.015, 0),
    };
  }
  return sharedFemaleGeos;
}

/**
 * Generates an expressive stylized female front face texture + matching iris-only emissive map.
 * Drawn onto a cached 256x256 canvas for crisp eyes, lashes, blush, and delicate lips.
 */
function buildFemaleFaceTextures(role: FemaleFaceRole): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const palette = FEMALE_FACE_PALETTES[role];
  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = size;
  glowCanvas.height = size;
  const gtx = glowCanvas.getContext('2d')!;

  // Base warm skin fill & soft forehead/chin tint
  ctx.fillStyle = palette.skinBase;
  ctx.fillRect(0, 0, size, size);

  const chinGrad = ctx.createLinearGradient(0, 175, 0, size);
  chinGrad.addColorStop(0, 'rgba(0,0,0,0)');
  chinGrad.addColorStop(1, palette.skinShade);
  ctx.fillStyle = chinGrad;
  ctx.fillRect(0, 175, size, size - 175);

  gtx.fillStyle = '#000000';
  gtx.fillRect(0, 0, size, size);

  // Soft rosy cheek blush
  const drawBlush = (cx: number, cy: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    grad.addColorStop(0, palette.blushRgba);
    grad.addColorStop(1, 'rgba(255, 160, 170, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 32, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(62, 166);
  drawBlush(194, 166);

  // Draw one eye cleanly (symmetrical or mirrored via centerX)
  const drawEye = (cx: number, isRightFace: boolean) => {
    const sign = isRightFace ? 1 : -1;
    const cy = 128;

    // Slim arched eyebrow
    ctx.strokeStyle = palette.browColor;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 24 * sign, cy - 35);
    ctx.quadraticCurveTo(cx + 2 * sign, cy - 44, cx + 25 * sign, cy - 31);
    ctx.stroke();

    // Soft eyelid crease
    ctx.strokeStyle = 'rgba(130, 75, 65, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 20 * sign, cy - 23);
    ctx.quadraticCurveTo(cx, cy - 28, cx + 22 * sign, cy - 19);
    ctx.stroke();

    // Sclera (bright clean eye white)
    ctx.fillStyle = '#fefefe';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 21, sign * 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Iris radial gradient
    const irisCx = cx + sign * -1.5;
    const irisCy = cy + 1;
    const irisGrad = ctx.createRadialGradient(irisCx, irisCy + 4, 3, irisCx, irisCy, 18);
    irisGrad.addColorStop(0, palette.irisInner);
    irisGrad.addColorStop(0.65, palette.irisOuter);
    irisGrad.addColorStop(1, '#120f24');

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 16.5, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Emissive map for subtle magical iris glow
    gtx.fillStyle = palette.irisInner;
    gtx.beginPath();
    gtx.ellipse(irisCx, irisCy, 15, 16.5, 0, 0, Math.PI * 2);
    gtx.fill();

    if (role === 'rogue') {
      // Kunoichi glowing cyan ring accent around crimson iris
      ctx.strokeStyle = palette.irisAccent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(irisCx, irisCy, 13.5, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      gtx.strokeStyle = palette.irisAccent;
      gtx.lineWidth = 2.6;
      gtx.beginPath();
      gtx.ellipse(irisCx, irisCy, 13.5, 15, 0, 0, Math.PI * 2);
      gtx.stroke();
    } else if (role === 'mage') {
      // Lower crescent shimmer for Young Witch amethyst eyes
      ctx.fillStyle = palette.irisAccent;
      ctx.beginPath();
      ctx.arc(irisCx, irisCy + 7, 5.5, 0, Math.PI);
      ctx.fill();
    }

    // Crisp pupil
    ctx.fillStyle = '#0f1021';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 7.2, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular white catchlights (anime sparkle)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(irisCx - 6, irisCy - 7, 5.4, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(irisCx + 6.5, irisCy + 6.5, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Bold upper curved eyeliner + outer lash wing
    ctx.strokeStyle = palette.lashColor;
    ctx.lineWidth = role === 'rogue' ? 5.6 : 4.8;
    ctx.beginPath();
    ctx.moveTo(cx - 24 * sign, cy - 6);
    ctx.quadraticCurveTo(cx, cy - 26, cx + 27 * sign, cy - 11);
    ctx.stroke();

    // Delicate outer wing lash flick
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + 22 * sign, cy - 11);
    ctx.lineTo(cx + 31 * sign, cy - 17);
    ctx.stroke();

    // Thin lower lid line
    ctx.strokeStyle = 'rgba(40, 26, 28, 0.38)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 16 * sign, cy + 19);
    ctx.quadraticCurveTo(cx, cy + 22, cx + 18 * sign, cy + 16);
    ctx.stroke();
  };

  drawEye(74, false);
  drawEye(182, true);

  // Subtle nose bridge dot / tiny shadow
  ctx.fillStyle = 'rgba(185, 118, 96, 0.42)';
  ctx.beginPath();
  ctx.ellipse(128, 166, 3.8, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle charming lips with subtle highlight
  ctx.strokeStyle = palette.lipColor;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(111, 198);
  ctx.quadraticCurveTo(128, 204, 145, 198);
  ctx.stroke();

  ctx.fillStyle = palette.lipGloss;
  ctx.beginPath();
  ctx.ellipse(128, 203, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(glowCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

/**
 * Shared warm fair female skin material cached per class role.
 */
export function getFemaleSkinMaterial(role: FemaleFaceRole): THREE.MeshStandardMaterial {
  let mat = cachedSkinMaterials[role];
  if (!mat) {
    const palette = FEMALE_FACE_PALETTES[role];
    mat = new THREE.MeshStandardMaterial({
      color: palette.skinHex,
      roughness: 0.72,
      metalness: 0.02,
      flatShading: true,
    });
    cachedSkinMaterials[role] = mat;
  }
  return mat;
}

/**
 * Shared 6-slot material array for BoxGeometry female heads (index 4 is +Z front face).
 */
export function getFemaleHeadMaterials(role: FemaleFaceRole): THREE.Material[] {
  let mats = cachedHeadMaterialArrays[role];
  if (!mats) {
    const palette = FEMALE_FACE_PALETTES[role];
    const skinMat = getFemaleSkinMaterial(role);
    const { map, emissiveMap } = buildFemaleFaceTextures(role);
    const frontFaceMat = new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color(palette.eyeEmissiveHex),
      emissiveIntensity: palette.eyeEmissiveIntensity,
      roughness: 0.80,
      metalness: 0.02,
    });
    mats = [skinMat, skinMat, skinMat, skinMat, frontFaceMat, skinMat];
    cachedHeadMaterialArrays[role] = mats;
  }
  return mats;
}

/**
 * Adds a sculpted female slender neck, rounded lower chin contour, front bangs,
 * and temple side locks onto an existing female head mesh/group.
 */
export function attachFemaleHeadDetails(
  headGroup: THREE.Object3D,
  options: {
    headMesh: THREE.Mesh;
    headCenterY?: number;
    headSize?: [number, number, number];
    role: FemaleFaceRole;
    hairMat: THREE.Material;
    hairShadeMat?: THREE.Material;
    includeNeck?: boolean;
    neckY?: number;
    asymmetricBangs?: boolean;
  }
): void {
  const geos = getSharedFemaleGeos();
  const skinMat = getFemaleSkinMaterial(options.role);
  const headCenterY = options.headCenterY ?? 0;
  const [headW, headH, headD] = options.headSize ?? [0.35, 0.36, 0.34];
  const backHairMat = options.hairShadeMat ?? options.hairMat;

  // Soft sculpted lower chin curve beneath boxy corners for feminine jaw silhouette
  const chinMesh = new THREE.Mesh(geos.chinCapGeo, skinMat);
  chinMesh.position.set(0, headCenterY - headH * 0.40, 0.022);
  chinMesh.scale.set(headW / 0.35, 1.0, headD / 0.34);
  chinMesh.castShadow = true;
  headGroup.add(chinMesh);

  if (options.includeNeck) {
    const neckMesh = new THREE.Mesh(geos.neckGeo, skinMat);
    neckMesh.position.set(0, options.neckY ?? headCenterY - headH * 0.52, 0);
    neckMesh.castShadow = true;
    headGroup.add(neckMesh);
  }

  // FULL 360° HAIR SKULL SHELL: wraps Top, Back, Left, Right, and Upper Forehead (+0.04 unit larger)
  const skullShell = new THREE.Group();
  skullShell.name = 'FullHairSkullShell';

  const topShell = new THREE.Mesh(geos.hairUnitBoxGeo, options.hairMat);
  topShell.scale.set(headW + 0.045, 0.055, headD + 0.045);
  topShell.position.set(0, headCenterY + headH * 0.5 + 0.006, -0.005);

  const backShell = new THREE.Mesh(geos.hairUnitBoxGeo, backHairMat);
  backShell.scale.set(headW + 0.048, headH + 0.042, 0.055);
  backShell.position.set(0, headCenterY - 0.005, -(headD * 0.5 + 0.012));
  backShell.castShadow = true;

  const leftSideShell = new THREE.Mesh(geos.hairUnitBoxGeo, options.hairMat);
  leftSideShell.scale.set(0.052, headH + 0.032, headD + 0.015);
  leftSideShell.position.set(headW * 0.5 + 0.012, headCenterY - 0.005, -0.012);
  leftSideShell.castShadow = true;

  const rightSideShell = new THREE.Mesh(geos.hairUnitBoxGeo, options.hairMat);
  rightSideShell.scale.set(0.052, headH + 0.032, headD + 0.015);
  rightSideShell.position.set(-(headW * 0.5 + 0.012), headCenterY - 0.005, -0.012);
  rightSideShell.castShadow = true;

  const crownFrontShell = new THREE.Mesh(geos.hairUnitBoxGeo, options.hairMat);
  crownFrontShell.scale.set(headW + 0.042, 0.072, 0.045);
  crownFrontShell.position.set(0, headCenterY + headH * 0.5 - 0.018, headD * 0.5 + 0.002);

  skullShell.add(topShell, backShell, leftSideShell, rightSideShell, crownFrontShell);
  headGroup.add(skullShell);

  // Layered swept bangs framing forehead + 2 long face-framing front side locks past chin
  const bangsGroup = new THREE.Group();
  bangsGroup.name = 'FemaleFrontBangs';
  bangsGroup.position.set(0, headCenterY + headH * 0.34, headD * 0.5 + 0.008);

  const mainBang = new THREE.Mesh(geos.bangCenterGeo, options.hairMat);
  mainBang.scale.set(headW / 0.35, 1.0, 1.0);
  mainBang.position.set(options.asymmetricBangs ? -0.025 : 0.012, 0.012, 0.004);
  mainBang.rotation.z = options.asymmetricBangs ? -0.22 : -0.11;
  mainBang.castShadow = true;
  bangsGroup.add(mainBang);

  const sideSweep = new THREE.Mesh(geos.bangSideGeo, backHairMat);
  sideSweep.position.set(options.asymmetricBangs ? headW * 0.33 : -headW * 0.33, -0.028, 0.006);
  sideSweep.rotation.z = options.asymmetricBangs ? 0.24 : -0.18;

  const leftTempleLock = new THREE.Mesh(geos.templeLockGeo, options.hairMat);
  leftTempleLock.position.set(headW * 0.48, -0.155, -0.022);
  leftTempleLock.rotation.set(0.05, 0.08, -0.07);
  leftTempleLock.castShadow = true;

  const rightTempleLock = new THREE.Mesh(geos.templeLockGeo, options.hairMat);
  rightTempleLock.position.set(-headW * 0.48, -0.155, -0.022);
  rightTempleLock.rotation.set(0.05, -0.08, 0.07);
  rightTempleLock.castShadow = true;

  bangsGroup.add(leftTempleLock, rightTempleLock, sideSweep);
  headGroup.add(bangsGroup);

  // Keep reference on headMesh neat
  options.headMesh.castShadow = true;
}

/**
 * Adds a smooth rounded shoulder joint sphere at the root of an arm group
 * so upper arms connect seamlessly to the torso without floating gaps.
 */
export function attachFemaleShoulderJoint(
  armGroup: THREE.Object3D,
  mat: THREE.Material,
  scale: number = 1.0
): void {
  const geos = getSharedFemaleGeos();
  const joint = new THREE.Mesh(geos.shoulderSphereGeo, mat);
  joint.position.set(0, -0.01, 0);
  joint.scale.set(scale, scale, scale);
  joint.castShadow = true;
  armGroup.add(joint);
}

/**
 * Adds a sleek sculpted low-poly female bust contour onto a female torso mesh.
 * Stays proportional and stylized (not oversized spheres).
 */
export function attachFemaleBustContour(
  torso: THREE.Object3D,
  chestMat: THREE.Material,
  yPos: number = 0.08,
  zPos: number = 0.125,
  widthScale: number = 1.0
): void {
  const geos = getSharedFemaleGeos();
  const bust = new THREE.Mesh(geos.bustContouredGeo, chestMat);
  bust.position.set(0, yPos, zPos);
  bust.scale.set(widthScale, 1.0, 1.0);
  bust.castShadow = true;
  torso.add(bust);
}

/**
 * Lightweight shared sway update for animated female hairGroups (ponytail / long waves).
 */
export function animateFemaleHairSway(
  hairGroup: THREE.Group | undefined,
  time: number,
  isMoving: boolean,
  isSprinting: boolean = false,
  lerpAlpha: number = 0.22
): void {
  if (!hairGroup) return;
  const targetX = isSprinting
    ? 0.42 + Math.sin(time * 12.0) * 0.12
    : isMoving
      ? 0.16 + Math.sin(time * 8.0) * 0.09
      : 0.04 + Math.sin(time * 2.2) * 0.03;
  const targetZ = isMoving ? Math.sin(time * (isSprinting ? 6.0 : 4.0)) * 0.04 : Math.cos(time * 1.4) * 0.015;
  hairGroup.rotation.x = THREE.MathUtils.lerp(hairGroup.rotation.x, targetX, lerpAlpha);
  hairGroup.rotation.z = THREE.MathUtils.lerp(hairGroup.rotation.z, targetZ, lerpAlpha);
}

/**
 * Creates two crossed hairpin (`kanzashi`) accents for Kunoichi ponytail tie.
 */
export function createKunoichiHairpins(goldMat: THREE.Material, gemMat: THREE.Material): THREE.Group {
  const geos = getSharedFemaleGeos();
  const group = new THREE.Group();
  const pinA = new THREE.Mesh(geos.hairPinBarGeo, goldMat);
  pinA.rotation.z = 0.58;
  const pinB = new THREE.Mesh(geos.hairPinBarGeo, goldMat);
  pinB.rotation.z = -0.58;
  const gemA = new THREE.Mesh(geos.gemTipGeo, gemMat);
  gemA.position.set(0.042, 0.06, 0);
  const gemB = new THREE.Mesh(geos.gemTipGeo, gemMat);
  gemB.position.set(-0.042, 0.06, 0);
  group.add(pinA, pinB, gemA, gemB);
  return group;
}
