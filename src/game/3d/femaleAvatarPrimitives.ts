import * as THREE from 'three';

export type FemaleFaceRole = 'knight' | 'mage' | 'rogue';

interface FemaleFacePalette {
  skinBase: string;
  skinHex: number;
  browColor: string;
  lashColor: string;
  irisOuter: string;
  irisInner: string;
  irisAccent: string;
  blushRgba: string;
  lipColor: string;
  lipHighlightRgba: string;
}

const FEMALE_FACE_PALETTES: Record<FemaleFaceRole, FemaleFacePalette> = {
  knight: {
    skinBase: '#ffe3cc',
    skinHex: 0xffe3cc,
    browColor: '#c9933b',
    lashColor: '#2b1d17',
    irisOuter: '#1d4ed8',
    irisInner: '#60a5fa',
    irisAccent: '#bfdbfe',
    blushRgba: 'rgba(255, 130, 150, 0.28)',
    lipColor: '#df7a7a',
    lipHighlightRgba: 'rgba(255, 214, 214, 0.65)',
  },
  mage: {
    skinBase: '#ffe3cc',
    skinHex: 0xffe3cc,
    browColor: '#9f85d8',
    lashColor: '#231636',
    irisOuter: '#7e22ce',
    irisInner: '#d946ef',
    irisAccent: '#a5f3fc',
    blushRgba: 'rgba(255, 130, 150, 0.28)',
    lipColor: '#df7a7a',
    lipHighlightRgba: 'rgba(255, 214, 224, 0.65)',
  },
  rogue: {
    skinBase: '#ffe3cc',
    skinHex: 0xffe3cc,
    browColor: '#23263a',
    lashColor: '#11131d',
    irisOuter: '#b91c1c',
    irisInner: '#ef4444',
    irisAccent: '#fecdd3',
    blushRgba: 'rgba(255, 130, 150, 0.28)',
    lipColor: '#df7a7a',
    lipHighlightRgba: 'rgba(255, 214, 214, 0.65)',
  },
};

const cachedSkinMaterials: Partial<Record<FemaleFaceRole, THREE.MeshLambertMaterial>> = {};
const cachedHeadMaterialArrays: Partial<Record<FemaleFaceRole, THREE.Material[]>> = {};

interface SharedFemaleGeometryCache {
  vChinHeadGeo: THREE.BufferGeometry;
  neckGeo: THREE.CylinderGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  bustContouredGeo: THREE.CylinderGeometry;
  hairCrownHoodGeo: THREE.BufferGeometry;
  hairBackHoodGeo: THREE.BufferGeometry;
  bangMainGeo: THREE.BufferGeometry;
  bangSideGeo: THREE.BufferGeometry;
  templeLockGeo: THREE.BufferGeometry;
  longFrameLockGeo: THREE.BufferGeometry;
  hairPinBarGeo: THREE.CylinderGeometry;
  gemTipGeo: THREE.OctahedronGeometry;
}

let sharedFemaleGeos: SharedFemaleGeometryCache | null = null;

/**
 * Recursively disables both shadow casting and shadow receiving on a mesh hierarchy
 * and flags userData so graphics preset traversals preserve bright stylized shading.
 */
export function disableMeshShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      child.userData.noCastShadow = true;
      child.userData.noReceiveShadow = true;
    }
  });
}

/**
 * Builds a low-poly curved stylized hair sheet/wave mesh (tapered, cupped around skull/back,
 * zero stiff boxy corners) for female ponytails, back hair cascades, bangs, and temple locks.
 */
export function createCurvedHairSheetGeo(opts: {
  widthTop: number;
  widthBot: number;
  length: number;
  thickness: number;
  cupDepth?: number;
  waveZ?: number;
  segX?: number;
  segY?: number;
}): THREE.BufferGeometry {
  const segX = opts.segX ?? 4;
  const segY = opts.segY ?? 6;
  const geo = new THREE.BoxGeometry(opts.widthTop, opts.length, opts.thickness, segX, segY, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfLen = opts.length * 0.5 || 0.001;
  const halfW = opts.widthTop * 0.5 || 0.001;
  const cup = opts.cupDepth ?? 0.025;
  const waveZ = opts.waveZ ?? 0.02;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const t = THREE.MathUtils.clamp((halfLen - y) / opts.length, 0, 1);
    const widthRatio =
      opts.widthBot >= opts.widthTop
        ? THREE.MathUtils.lerp(1.0, opts.widthBot / opts.widthTop, t)
        : 1.0 - (1.0 - opts.widthBot / opts.widthTop) * Math.pow(t, 1.45);
    x *= widthRatio;
    z *= 1.0 - 0.45 * Math.pow(t, 1.35);

    const nx = x / halfW;
    z += cup * (1.0 - nx * nx * 1.15) - Math.sin(t * Math.PI * 1.15) * waveZ;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shared sculpted V-chin low-poly anime female head (`BoxGeometry(0.42, 0.46, 0.40, 4, 5, 4)`
 * with subtle corner bevel ~0.35, crisp planar-faceted front cheeks, and 58% progressive V-chin taper).
 */
export function createStylizedFemaleHeadGeometry(): THREE.BufferGeometry {
  return getSharedFemaleGeos().vChinHeadGeo;
}

function buildSculptedVChinHeadGeo(): THREE.BufferGeometry {
  const w = 0.42;
  const h = 0.46;
  const d = 0.40;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 4, 5, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    const isFrontFace = nor.getZ(i) > 0.5;

    const nx = ox / hx;
    const ny = oy / hy;
    const nz = oz / hz;

    // Subtle edge bevel (~0.35), keeping front face flat-faceted & top crown softly angled
    const maxC = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) || 1;
    const rad = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const bevelWeight = ny > 0.35 ? 0.46 : nz > 0.35 ? 0.30 : 0.36;
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, bevelWeight);

    let vx = ox * rScale;
    let vy = oy * rScale;
    let vz = oz * rScale;

    // Progressive V-line jaw taper on lower half (oy < -0.02): narrows ~58% toward chin line
    if (oy < -0.02) {
      const chinT = THREE.MathUtils.clamp((-0.02 - oy) / (hy - 0.02), 0, 1);
      const xNarrow = 1.0 - 0.58 * Math.pow(chinT, 1.18);
      vx *= xNarrow;

      // Tuck outer lower cheeks back & sculpt gentle forward-tapered V-chin tip
      const cheekSide = Math.min(1, Math.abs(nx) * 1.15);
      vz *= 1.0 - 0.22 * chinT * cheekSide;
      const chinCenter = Math.max(0, 1.0 - Math.abs(nx) * 1.85);
      vy -= 0.020 * Math.pow(chinT, 1.45) * chinCenter;
      if (oz > 0) {
        vz -= 0.026 * Math.pow(chinT, 1.85);
      }
    }

    // Gentle low-poly 0.90 scale (~0.37w x 0.42h x 0.35d) for graceful shoulder proportions
    const sx = vx * 0.90;
    const sy = vy * 0.90;
    const sz = vz * 0.90;
    pos.setXYZ(i, sx, sy, sz);

    // Planar distortion-free UVs for group 4 (+Z front face)
    if (isFrontFace) {
      const u = THREE.MathUtils.clamp(0.5 + sx / 0.34, 0.04, 0.96);
      const v = THREE.MathUtils.clamp(0.51 + sy / 0.40, 0.04, 0.96);
      uv.setXY(i, u, v);
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a clean low-poly faceted top-crown hair shell (smooth beveled cap, NO sphere & NO cat ears).
 */
function buildFacetedHairCrownGeo(): THREE.BufferGeometry {
  const w = 0.43;
  const h = 0.24;
  const d = 0.41;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 4, 3, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / hx;
    const ny = y / hy;
    const nz = z / hz;

    const maxC = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) || 1;
    const rad = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    // Gently round upper dome smoothly so corners never jut upward like ears
    const roundW = ny > 0 ? 0.58 : 0.36;
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, roundW);
    x *= rScale;
    y *= rScale;
    z *= rScale;

    // Arch front opening upward cleanly over forehead so top of hair wraps temples without dipping into brow
    if (y < 0 && z > 0.03) {
      const frontAmt = THREE.MathUtils.clamp((z - 0.03) / hz, 0, 1) * Math.max(0, 1 - Math.abs(nx) * 0.65);
      y += 0.055 * frontAmt;
    }

    pos.setXYZ(i, x * 0.92, y * 0.92, z * 0.92);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered faceted back-of-head hair shell wrapping from temples behind ears down to nape.
 */
function buildFacetedHairBackGeo(): THREE.BufferGeometry {
  const w = 0.43;
  const h = 0.40;
  const d = 0.16;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 4, 4, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / hx;
    const ny = y / hy;
    const nz = z / hz;
    const maxC = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) || 1;
    const rad = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, 0.38);

    x *= rScale;
    y *= rScale;
    z *= rScale;

    if (y < 0) {
      const botT = THREE.MathUtils.clamp(-y / hy, 0, 1);
      x *= 1.0 - 0.24 * botT * botT;
    }
    // Cup subtly forward at side edges around ears
    z += 0.045 * nx * nx;

    pos.setXYZ(i, x * 0.92, y * 0.92, z * 0.92);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getSharedFemaleGeos(): SharedFemaleGeometryCache {
  if (!sharedFemaleGeos) {
    const bustContouredGeo = new THREE.CylinderGeometry(0.115, 0.132, 0.24, 10);
    bustContouredGeo.rotateZ(Math.PI / 2);
    bustContouredGeo.scale(1.0, 0.84, 0.58);

    const bangMainGeo = createCurvedHairSheetGeo({
      widthTop: 0.22,
      widthBot: 0.075,
      length: 0.115,
      thickness: 0.028,
      cupDepth: 0.024,
      waveZ: -0.010,
      segX: 4,
      segY: 4,
    });

    const bangSideGeo = createCurvedHairSheetGeo({
      widthTop: 0.10,
      widthBot: 0.028,
      length: 0.15,
      thickness: 0.026,
      cupDepth: 0.016,
      waveZ: -0.008,
      segX: 3,
      segY: 4,
    });

    const templeLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.068,
      widthBot: 0.018,
      length: 0.32,
      thickness: 0.038,
      cupDepth: 0.016,
      waveZ: 0.014,
      segX: 3,
      segY: 5,
    });

    const longFrameLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.072,
      widthBot: 0.014,
      length: 0.40,
      thickness: 0.040,
      cupDepth: 0.018,
      waveZ: 0.018,
      segX: 3,
      segY: 6,
    });

    sharedFemaleGeos = {
      vChinHeadGeo: buildSculptedVChinHeadGeo(),
      neckGeo: new THREE.CylinderGeometry(0.058, 0.072, 0.145, 10),
      shoulderSphereGeo: new THREE.SphereGeometry(0.070, 10, 8),
      bustContouredGeo,
      hairCrownHoodGeo: buildFacetedHairCrownGeo(),
      hairBackHoodGeo: buildFacetedHairBackGeo(),
      bangMainGeo,
      bangSideGeo,
      templeLockGeo,
      longFrameLockGeo,
      hairPinBarGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6),
      gemTipGeo: new THREE.OctahedronGeometry(0.015, 0),
    };
  }
  return sharedFemaleGeos;
}

/**
 * Generates an expressive, sharp anime female face texture (256x256 canvas)
 * with +28% larger slanted almond eyes, role-matched brows, dual specular catchlights,
 * pastel cheek blush, and confident clean coral-pink lips.
 */
function buildFemaleFaceTextures(role: FemaleFaceRole): {
  map: THREE.CanvasTexture;
} {
  const palette = FEMALE_FACE_PALETTES[role];
  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Spotless warm bright peach fill (ZERO dark chin/cheek shading)
  ctx.fillStyle = palette.skinBase;
  ctx.fillRect(0, 0, size, size);

  // Delicate pastel pink blush beneath outer eyes
  const drawBlush = (cx: number, cy: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 26);
    grad.addColorStop(0, palette.blushRgba);
    grad.addColorStop(1, 'rgba(255, 130, 150, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(56, 159);
  drawBlush(200, 159);

  // Large (+28%) Expressive Slanted Almond Anime Eyes
  const drawEye = (cx: number, isRightFace: boolean) => {
    const sign = isRightFace ? 1 : -1;
    const cy = 126;

    // Role-specific expressive slender eyebrow
    ctx.strokeStyle = palette.browColor;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (role === 'rogue') {
      // Sharp focused Kunoichi brow
      ctx.moveTo(cx - 25 * sign, cy - 33);
      ctx.quadraticCurveTo(cx + 2 * sign, cy - 41, cx + 27 * sign, cy - 44);
    } else if (role === 'mage') {
      // Alluring softly arched Mystic brow
      ctx.moveTo(cx - 24 * sign, cy - 35);
      ctx.quadraticCurveTo(cx + 2 * sign, cy - 46, cx + 25 * sign, cy - 36);
    } else {
      // Confident resolute Valkyrie brow
      ctx.moveTo(cx - 25 * sign, cy - 34);
      ctx.quadraticCurveTo(cx + 1 * sign, cy - 44, cx + 26 * sign, cy - 38);
    }
    ctx.stroke();

    // Subtle delicate upper eyelid crease
    ctx.strokeStyle = 'rgba(165, 102, 86, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 21 * sign, cy - 26);
    ctx.quadraticCurveTo(cx, cy - 33, cx + 24 * sign, cy - 24);
    ctx.stroke();

    // Crisp almond eye path (~+28% larger & gently slanted outer-up)
    const defineAlmondPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx - 27 * sign, cy + 3);
      ctx.bezierCurveTo(cx - 12 * sign, cy - 27, cx + 14 * sign, cy - 28, cx + 29 * sign, cy - 6);
      ctx.bezierCurveTo(cx + 16 * sign, cy + 25, cx - 14 * sign, cy + 25, cx - 27 * sign, cy + 3);
      ctx.closePath();
    };

    // Bright sclera clipped cleanly for sharp iris
    ctx.save();
    defineAlmondPath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.clip();

    // Rich vivid iris inside almond frame
    const irisCx = cx + sign * -0.5;
    const irisCy = cy + 0.5;
    const irisGrad = ctx.createRadialGradient(irisCx, irisCy + 7, 2, irisCx, irisCy, 21);
    irisGrad.addColorStop(0, palette.irisInner);
    irisGrad.addColorStop(0.58, palette.irisOuter);
    irisGrad.addColorStop(1, '#110d24');

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 19.2, 21.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous lower iris crescent reflection
    ctx.fillStyle = palette.irisAccent;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy + 9, 10.5, 5.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Deep crisp pupil
    ctx.fillStyle = '#0d0b1e';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 7.6, 9.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid inner tint inside sclera
    ctx.fillStyle = 'rgba(20, 14, 34, 0.14)';
    ctx.fillRect(cx - 32, cy - 28, 64, 11);

    ctx.restore();

    // Dual crisp white catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisCx - 6.8, irisCy - 7.5, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisCx + 7.2, irisCy + 7.2, 2.9, 0, Math.PI * 2);
    ctx.fill();

    // Sharp winged upper lash line
    ctx.strokeStyle = palette.lashColor;
    ctx.lineWidth = role === 'rogue' ? 5.8 : 5.2;
    ctx.beginPath();
    ctx.moveTo(cx - 26 * sign, cy + 2);
    ctx.bezierCurveTo(cx - 12 * sign, cy - 27, cx + 14 * sign, cy - 28, cx + 31 * sign, cy - 9);
    ctx.stroke();

    // Elegant outer cat-eye wing lash flick
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx + 26 * sign, cy - 8);
    ctx.lineTo(cx + 35 * sign, cy - 16);
    ctx.stroke();

    // Subtle delicate lower lash line
    ctx.strokeStyle = 'rgba(65, 36, 40, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 17 * sign, cy + 20);
    ctx.quadraticCurveTo(cx + 2 * sign, cy + 23, cx + 21 * sign, cy + 16);
    ctx.stroke();
  };

  drawEye(72, false);
  drawEye(184, true);

  // Subtle nose tip hint
  ctx.strokeStyle = 'rgba(205, 130, 112, 0.50)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(127, 155);
  ctx.quadraticCurveTo(128, 159, 130, 157);
  ctx.stroke();

  // Confident slender natural coral-pink smile lips
  ctx.strokeStyle = palette.lipColor;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(113, 184);
  ctx.quadraticCurveTo(128, 191, 145, 183);
  ctx.stroke();

  ctx.fillStyle = palette.lipHighlightRgba;
  ctx.beginPath();
  ctx.ellipse(128, 190, 7.0, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  return { map };
}

/**
 * Shared warm bright peach female skin material (shadow-immune stylized shading).
 */
export function getFemaleSkinMaterial(role: FemaleFaceRole): THREE.MeshLambertMaterial {
  let mat = cachedSkinMaterials[role];
  if (!mat) {
    const palette = FEMALE_FACE_PALETTES[role];
    mat = new THREE.MeshLambertMaterial({
      color: palette.skinHex,
      emissive: new THREE.Color(0x3a241b),
      emissiveIntensity: 0.22,
    });
    cachedSkinMaterials[role] = mat;
  }
  return mat;
}

/**
 * Shared 6-slot material array for sculpted V-chin BoxGeometry female heads
 * (index 4 is +Z front face; 0..3 & 5 use matching bright peach skin).
 */
export function getFemaleHeadMaterials(role: FemaleFaceRole): THREE.Material[] {
  let mats = cachedHeadMaterialArrays[role];
  if (!mats) {
    const skinMat = getFemaleSkinMaterial(role);
    const { map } = buildFemaleFaceTextures(role);
    const frontFaceMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map,
      emissive: new THREE.Color(0x3a241b),
      emissiveIntensity: 0.22,
    });
    mats = [skinMat, skinMat, skinMat, skinMat, frontFaceMat, skinMat];
    cachedHeadMaterialArrays[role] = mats;
  }
  return mats;
}

/**
 * Adds a slender neck, faceted crown/back hair hood (NO sphere caps / NO cat ears),
 * non-clipping front bangs, and long tapered cheek-framing locks onto a female head group.
 */
export function attachFemaleHeadDetails(
  headGroup: THREE.Object3D,
  options: {
    headMesh: THREE.Mesh;
    headCenterY?: number;
    headScale?: number;
    headSize?: [number, number, number];
    role: FemaleFaceRole;
    hairMat: THREE.Material;
    hairShadeMat?: THREE.Material;
    includeNeck?: boolean;
    neckY?: number;
    asymmetricBangs?: boolean;
    bangStyle?: 'knight_neat' | 'mage_swept' | 'rogue_sharp';
  }
): void {
  const geos = getSharedFemaleGeos();
  const skinMat = getFemaleSkinMaterial(options.role);
  const headCenterY = options.headCenterY ?? 0;
  const s = options.headScale ?? 1.0;
  const backHairMat = options.hairShadeMat ?? options.hairMat;
  const style = options.bangStyle ?? (options.role === 'knight' ? 'knight_neat' : options.role === 'rogue' ? 'rogue_sharp' : 'mage_swept');

  // 1. Protect head mesh completely against dark shadows
  disableMeshShadows(options.headMesh);

  // 2. Compact slender neck anchored seamlessly between chest collar and jaw
  if (options.includeNeck) {
    const neckMesh = new THREE.Mesh(geos.neckGeo, skinMat);
    neckMesh.position.set(0, options.neckY ?? headCenterY - 0.215 * s, 0);
    neckMesh.scale.set(s, 1.0, s);
    disableMeshShadows(neckMesh);
    headGroup.add(neckMesh);
  }

  // 3. Faceted smooth top-crown & back-skull hair hood (ZERO cat-ear peaks & ZERO tight sphere swim cap)
  const skullShell = new THREE.Group();
  skullShell.name = 'FacetedHairSkullShell';
  skullShell.position.set(0, headCenterY, 0);
  skullShell.scale.set(s, s, s);

  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, options.hairMat);
  crownHood.position.set(0, 0.105, -0.012);

  const backHood = new THREE.Mesh(geos.hairBackHoodGeo, backHairMat);
  backHood.position.set(0, 0.015, -0.132);

  skullShell.add(crownHood, backHood);
  disableMeshShadows(skullShell);
  headGroup.add(skullShell);

  // 4. Crisp role-tailored front bangs & framing side locks
  const bangsGroup = new THREE.Group();
  bangsGroup.name = 'FemaleFrontBangs';
  bangsGroup.position.set(0, headCenterY, 0);
  bangsGroup.scale.set(s, s, s);

  if (style === 'knight_neat') {
    // Neat parted golden bangs positioned cleanly above eyebrows (zero eye/face clipping!)
    const bangLeft = new THREE.Mesh(geos.bangSideGeo, options.hairMat);
    bangLeft.position.set(0.068, 0.136, 0.168);
    bangLeft.rotation.set(-0.22, 0.26, -0.26);
    const bangRight = new THREE.Mesh(geos.bangSideGeo, options.hairMat);
    bangRight.position.set(-0.068, 0.136, 0.168);
    bangRight.rotation.set(-0.22, -0.26, 0.26);
    bangsGroup.add(bangLeft, bangRight);
  } else if (style === 'rogue_sharp') {
    // Sharp asymmetric slanted Kunoichi bangs covering upper forehead cleanly + pointy side lock
    const bangSlash = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
    bangSlash.position.set(-0.025, 0.118, 0.172);
    bangSlash.rotation.set(-0.22, 0.05, -0.34);
    const bangAccent = new THREE.Mesh(geos.bangSideGeo, backHairMat);
    bangAccent.position.set(0.108, 0.106, 0.156);
    bangAccent.rotation.set(-0.18, 0.36, 0.28);
    bangsGroup.add(bangSlash, bangAccent);
  } else {
    // Soft diagonal swept Witch bangs framing amethyst eyes cleanly
    const bangMain = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
    bangMain.position.set(0.018, 0.128, 0.170);
    bangMain.rotation.set(-0.20, 0.04, -0.18);
    const bangSide = new THREE.Mesh(geos.bangSideGeo, backHairMat);
    bangSide.position.set(-0.112, 0.110, 0.152);
    bangSide.rotation.set(-0.18, -0.34, 0.24);
    bangsGroup.add(bangMain, bangSide);
  }

  // Face-framing front side locks (longer & sleeker for Assassin/Mage to accentuate V-chin silhouette)
  const lockGeo = style === 'knight_neat' ? geos.templeLockGeo : geos.longFrameLockGeo;
  const lockY = style === 'knight_neat' ? -0.025 : -0.048;

  const leftTempleLock = new THREE.Mesh(lockGeo, options.hairMat);
  leftTempleLock.position.set(0.168, lockY, 0.068);
  leftTempleLock.rotation.set(0.06, 0.30, -0.08);

  const rightTempleLock = new THREE.Mesh(lockGeo, options.hairMat);
  rightTempleLock.position.set(-0.168, lockY, 0.068);
  rightTempleLock.rotation.set(0.06, -0.30, 0.08);

  bangsGroup.add(leftTempleLock, rightTempleLock);
  disableMeshShadows(bangsGroup);
  headGroup.add(bangsGroup);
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
  joint.position.set(0, -0.008, 0);
  joint.scale.set(scale, scale, scale);
  joint.castShadow = true;
  armGroup.add(joint);
}

/**
 * Adds a sleek sculpted low-poly female bust contour onto a female torso mesh.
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

