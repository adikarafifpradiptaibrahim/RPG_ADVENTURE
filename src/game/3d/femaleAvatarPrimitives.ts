import * as THREE from 'three';

export type FemaleFaceRole = 'knight' | 'mage' | 'rogue';

interface FemaleFacePalette {
  skinBase: string;
  skinHex: number;
  browColor: string;
  lashColor: string;
  irisDeep: string;
  irisMid: string;
  irisGlow: string;
  blushRgba: string;
  lipUpper: string;
  lipLower: string;
  lipCrease: string;
  lipHighlightRgba: string;
}

const FEMALE_FACE_PALETTES: Record<FemaleFaceRole, FemaleFacePalette> = {
  knight: {
    skinBase: '#fddcc2',
    skinHex: 0xfddcc2,
    browColor: '#9a6523',
    lashColor: '#261812',
    irisDeep: '#1d4ed8',
    irisMid: '#38bdf8',
    irisGlow: '#e0f2fe',
    blushRgba: 'rgba(240, 128, 134, 0.16)',
    lipUpper: '#d46b6b',
    lipLower: '#e07a7a',
    lipCrease: '#7d2f36',
    lipHighlightRgba: 'rgba(255, 240, 242, 0.62)',
  },
  mage: {
    skinBase: '#ffece2',
    skinHex: 0xffece2,
    browColor: '#6d4fa8',
    lashColor: '#1f122b',
    irisDeep: '#581c87',
    irisMid: '#c026d3',
    irisGlow: '#f5d0fe',
    blushRgba: 'rgba(224, 118, 160, 0.12)',
    lipUpper: '#a6406c',
    lipLower: '#b84d7a',
    lipCrease: '#5c1939',
    lipHighlightRgba: 'rgba(255, 232, 246, 0.66)',
  },
  rogue: {
    skinBase: '#fae2d6',
    skinHex: 0xfae2d6,
    browColor: '#171824',
    lashColor: '#090a10',
    irisDeep: '#7f1d1d',
    irisMid: '#ef4444',
    irisGlow: '#fecdd3',
    blushRgba: 'rgba(220, 96, 112, 0.03)',
    lipUpper: '#912a3e',
    lipLower: '#a3364b',
    lipCrease: '#52101e',
    lipHighlightRgba: 'rgba(255, 224, 230, 0.50)',
  },
};

const cachedSkinMaterials: Partial<Record<FemaleFaceRole, THREE.MeshLambertMaterial>> = {};
const cachedHeadMaterialArrays: Partial<Record<FemaleFaceRole, THREE.Material[]>> = {};

interface SharedFemaleGeometryCache {
  ovalVHeadGeo: THREE.BufferGeometry;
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

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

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
  const cup = opts.cupDepth ?? 0.022;
  const waveZ = opts.waveZ ?? 0.018;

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
 * Shared sculpted Hourglass torso LatheGeometry (10-12 radial segments, flat-faceted stylized curves)
 * contoured smoothly from collarbone -> bust/upper chest -> pinched waist -> curved hips -> pelvis.
 */
export function createFemaleHourglassTorsoGeo(opts: {
  totalHeight?: number;
  widthScale?: number;
  depthScale?: number;
  shoulderR?: number;
  bustR?: number;
  waistR?: number;
  hipR?: number;
  segments?: number;
}): THREE.BufferGeometry {
  const h = opts.totalHeight ?? 0.54;
  const wS = opts.widthScale ?? 1.08;
  const dS = opts.depthScale ?? 0.78;
  const shoulderR = opts.shoulderR ?? 0.146;
  const bustR = opts.bustR ?? 0.150;
  const waistR = opts.waistR ?? 0.110;
  const hipR = opts.hipR ?? 0.162;
  const segs = opts.segments ?? 10;

  // Profile bottom (pelvis) -> hip flare -> tight hourglass waist -> ribcage -> bust -> clavicle top
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -h * 0.50),
    new THREE.Vector2(hipR * 0.74, -h * 0.48),
    new THREE.Vector2(hipR, -h * 0.36),
    new THREE.Vector2(hipR * 0.90, -h * 0.24),
    new THREE.Vector2(waistR * 1.06, -h * 0.12),
    new THREE.Vector2(waistR, -h * 0.02),
    new THREE.Vector2(THREE.MathUtils.lerp(waistR, bustR, 0.55), h * 0.10),
    new THREE.Vector2(bustR, h * 0.23),
    new THREE.Vector2(shoulderR, h * 0.36),
    new THREE.Vector2(shoulderR * 0.72, h * 0.45),
    new THREE.Vector2(shoulderR * 0.44, h * 0.50),
    new THREE.Vector2(0.001, h * 0.50),
  ];

  const geo = new THREE.LatheGeometry(pts, segs);
  // Rotate half segment so front (+Z) sits cleanly centered on a symmetric facet edge
  geo.rotateY(Math.PI / segs);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * wS;
    const y = pos.getY(i);
    let z = pos.getZ(i) * dS;

    // Slightly flatter spine in back, gentle natural feminine projection in front chest & lower hip curve
    const tY = THREE.MathUtils.clamp((y + h * 0.50) / h, 0, 1);
    if (z > 0 && tY > 0.52 && tY < 0.88) {
      const bustArc = Math.sin(((tY - 0.52) / 0.36) * Math.PI);
      z += 0.020 * bustArc;
    } else if (z < 0 && tY < 0.34) {
      const gluteArc = Math.sin((tY / 0.34) * Math.PI);
      z -= 0.016 * gluteArc;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organically tapered cylindrical/lathed limb segment (thigh, calf/boot shaft, upper arm, or forearm)
 * anchored at y = 0 at the proximal joint extending downward to y = -length.
 */
export function createTaperedLimbGeo(opts: {
  length: number;
  radiusTop: number;
  radiusMid: number;
  radiusBot: number;
  midFraction?: number;
  scaleX?: number;
  scaleZ?: number;
  segments?: number;
}): THREE.BufferGeometry {
  const len = opts.length;
  const mf = opts.midFraction ?? 0.42;
  const segs = opts.segments ?? 10;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -len),
    new THREE.Vector2(opts.radiusBot, -len),
    new THREE.Vector2(THREE.MathUtils.lerp(opts.radiusMid, opts.radiusBot, 0.55), -len * THREE.MathUtils.lerp(mf, 1.0, 0.55)),
    new THREE.Vector2(opts.radiusMid, -len * mf),
    new THREE.Vector2(THREE.MathUtils.lerp(opts.radiusTop, opts.radiusMid, 0.45), -len * mf * 0.48),
    new THREE.Vector2(opts.radiusTop, 0),
    new THREE.Vector2(opts.radiusTop * 0.72, 0.012),
    new THREE.Vector2(0.001, 0.016),
  ];

  const geo = new THREE.LatheGeometry(pts, segs);
  const sx = opts.scaleX ?? 1.0;
  const sz = opts.scaleZ ?? 1.0;
  if (sx !== 1.0 || sz !== 1.0) {
    geo.scale(sx, 1.0, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shared adult 1:6 slender "Oval-V" low-poly anime female head
 * (~0.312w x 0.328h x 0.296d, smooth cheekbone-to-chin curve, zero blocky pentagon & zero fat sphere).
 */
export function createStylizedFemaleHeadGeometry(): THREE.BufferGeometry {
  return getSharedFemaleGeos().ovalVHeadGeo;
}

function buildSculptedOvalVHeadGeo(): THREE.BufferGeometry {
  // Proportioned 16-18% smaller & slimmer than chibi sphere (~0.312w x 0.328h x 0.296d)
  const w = 0.365;
  const h = 0.388;
  const d = 0.348;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 6, 8, 6);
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

    // Smooth ellipsoidal cranium with soft oval cheeks (avoids sharp diamond cheek break)
    const maxC = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) || 1;
    const rad = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const ovalWeight = ny > 0.15 ? 0.85 : nz > 0.40 ? 0.74 : 0.80;
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, ovalWeight);

    let vx = ox * rScale;
    let vy = oy * rScale;
    let vz = oz * rScale;

    // Graceful upper temple slimming for adult anime head silhouette
    if (ny > 0.05) {
      const upperT = smoothstep01((ny - 0.05) / 0.95);
      vx *= 1.0 - 0.055 * upperT;
    }

    // Continuous silky oval-V cheekbone-to-chin curve (zero abrupt diamond jaw corner)
    if (oy < 0.035) {
      const jawT = smoothstep01((0.035 - oy) / (hy + 0.035));
      const xTaper = 1.0 - 0.42 * Math.pow(jawT, 1.48);
      vx *= xTaper;

      // Soft lower-cheek depth tuck
      const sideFactor = smoothstep01(Math.abs(nx));
      vz *= 1.0 - 0.14 * jawT * sideFactor;

      // Subtle rounded V-chin curve
      const centerChin = Math.pow(Math.max(0, 1.0 - Math.abs(nx) * 1.35), 1.35);
      vy -= 0.012 * Math.pow(jawT, 1.40) * centerChin;
      if (oz > 0) {
        vz -= 0.015 * Math.pow(jawT, 1.60);
      }
    }

    // Final exact adult heroine dimensions (~0.312w x 0.328h x 0.296d)
    const sx = vx * 0.855;
    const sy = vy * 0.848;
    const sz = vz * 0.852;
    pos.setXYZ(i, sx, sy, sz);

    // Clean planar UVs mapped across +Z front face so 512px texture aligns accurately
    if (isFrontFace) {
      const u = THREE.MathUtils.clamp(0.5 + sx / 0.292, 0.03, 0.97);
      const v = THREE.MathUtils.clamp(0.51 + sy / 0.322, 0.03, 0.97);
      uv.setXY(i, u, v);
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a clean low-poly faceted top-crown hair shell scaled to the slimmer 1:6 oval-V skull.
 */
function buildFacetedHairCrownGeo(): THREE.BufferGeometry {
  const w = 0.352;
  const h = 0.205;
  const d = 0.336;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 5, 3, 5);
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
    const roundW = ny > 0 ? 0.72 : 0.44;
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, roundW);
    x *= rScale;
    y *= rScale;
    z *= rScale;

    // Gentle arch at front hairline so crown sits smoothly without dipping across brows
    if (y < 0 && z > 0.025) {
      const frontAmt = smoothstep01((z - 0.025) / hz) * Math.max(0, 1 - Math.abs(nx) * 0.65);
      y += 0.038 * frontAmt;
    }

    pos.setXYZ(i, x * 0.92, y * 0.92, z * 0.92);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered faceted back-of-head hair shell hugging the 1:6 oval-V nape seamlessly.
 */
function buildFacetedHairBackGeo(): THREE.BufferGeometry {
  const w = 0.348;
  const h = 0.325;
  const d = 0.140;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const geo = new THREE.BoxGeometry(w, h, d, 5, 4, 2);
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
    const rScale = THREE.MathUtils.lerp(1.0, maxC / rad, 0.52);

    x *= rScale;
    y *= rScale;
    z *= rScale;

    if (y < 0) {
      const botT = smoothstep01(-y / hy);
      x *= 1.0 - 0.28 * botT;
    }
    z += 0.036 * nx * nx;

    pos.setXYZ(i, x * 0.92, y * 0.92, z * 0.92);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getSharedFemaleGeos(): SharedFemaleGeometryCache {
  if (!sharedFemaleGeos) {
    const bustContouredGeo = new THREE.CylinderGeometry(0.088, 0.104, 0.21, 10);
    bustContouredGeo.rotateZ(Math.PI / 2);
    bustContouredGeo.scale(1.0, 0.86, 0.62);

    const bangMainGeo = createCurvedHairSheetGeo({
      widthTop: 0.195,
      widthBot: 0.056,
      length: 0.115,
      thickness: 0.024,
      cupDepth: 0.022,
      waveZ: -0.010,
      segX: 4,
      segY: 4,
    });

    const bangSideGeo = createCurvedHairSheetGeo({
      widthTop: 0.092,
      widthBot: 0.022,
      length: 0.145,
      thickness: 0.022,
      cupDepth: 0.015,
      waveZ: -0.008,
      segX: 3,
      segY: 4,
    });

    const templeLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.060,
      widthBot: 0.014,
      length: 0.30,
      thickness: 0.030,
      cupDepth: 0.014,
      waveZ: 0.012,
      segX: 3,
      segY: 5,
    });

    const longFrameLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.062,
      widthBot: 0.012,
      length: 0.37,
      thickness: 0.032,
      cupDepth: 0.015,
      waveZ: 0.015,
      segX: 3,
      segY: 6,
    });

    sharedFemaleGeos = {
      ovalVHeadGeo: buildSculptedOvalVHeadGeo(),
      neckGeo: new THREE.CylinderGeometry(0.044, 0.058, 0.135, 10),
      shoulderSphereGeo: new THREE.SphereGeometry(0.056, 10, 8),
      bustContouredGeo,
      hairCrownHoodGeo: buildFacetedHairCrownGeo(),
      hairBackHoodGeo: buildFacetedHairBackGeo(),
      bangMainGeo,
      bangSideGeo,
      templeLockGeo,
      longFrameLockGeo,
      hairPinBarGeo: new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6),
      gemTipGeo: new THREE.OctahedronGeometry(0.013, 0),
    };
  }
  return sharedFemaleGeos;
}

/**
 * Generates an alluring adult anime heroine face texture (512x512 crisp canvas):
 * - Sleek narrowed feline/almond ("tsurime") eyes with bold winged eyeliner & swept lashes
 * - Deep jewel-toned gradient iris slightly hooded under upper eyelid + 1 crisp catchlight
 * - Poised arched slim brows closer to eyelids
 * - Subtle vertical nose bridge contour & ultra-faint cheekbone warmth (NO cute cheek circles)
 * - Well-defined colored adult lips with cupid's bow & subtle confident smirk
 */
function buildFemaleFaceTextures(role: FemaleFaceRole): {
  map: THREE.CanvasTexture;
} {
  const palette = FEMALE_FACE_PALETTES[role];
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Clean, luminous warm cream-peach base (#fce0ca)
  ctx.fillStyle = palette.skinBase;
  ctx.fillRect(0, 0, size, size);

  // Ultra-faint sculpted cheekbone warmth (zero chibi pink circles)
  const drawCheekTint = (cx: number, cy: number, tilt: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    grad.addColorStop(0, palette.blushRgba);
    grad.addColorStop(1, 'rgba(232, 118, 128, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawCheekTint(120, 316, -0.18);
  drawCheekTint(392, 316, 0.18);

  // Distinct per-role eye styles (+15% expressive scale, 9% closer spacing)
  const drawEye = (cx: number, isRightFace: boolean) => {
    const s = isRightFace ? 1 : -1;
    const cy = 248;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.15, 1.15);
    ctx.translate(-cx, -cy);

    // 1. Role-specific eyebrows (Radiant authoritative / Sultry slim / Cold intense focus)
    ctx.strokeStyle = palette.browColor;
    ctx.lineWidth = role === 'knight' ? 5.4 : role === 'mage' ? 4.3 : 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (role === 'rogue') {
      // Cold intense inner-tilted Kunoichi brow
      ctx.moveTo(cx - 46 * s, cy - 36);
      ctx.quadraticCurveTo(cx + 6 * s, cy - 52, cx + 52 * s, cy - 66);
    } else if (role === 'mage') {
      // Thin graceful dark-lavender witch arch
      ctx.moveTo(cx - 44 * s, cy - 46);
      ctx.quadraticCurveTo(cx + 3 * s, cy - 64, cx + 46 * s, cy - 49);
    } else {
      // Authoritative poised blonde-brown Valkyrie arch
      ctx.moveTo(cx - 44 * s, cy - 50);
      ctx.quadraticCurveTo(cx + 4 * s, cy - 65, cx + 47 * s, cy - 54);
    }
    ctx.stroke();

    // Mage: soft violet-purple upper-lid & outer-corner eyeshadow wash
    if (role === 'mage') {
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(cx + 10 * s, cy - 16, 6, cx + 8 * s, cy - 12, 54);
      shadowGrad.addColorStop(0, 'rgba(147, 51, 234, 0.34)');
      shadowGrad.addColorStop(0.6, 'rgba(168, 85, 247, 0.18)');
      shadowGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx + 6 * s, cy - 14, 52, 20, -0.14 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rogue: crisp thin Kunoichi crimson eye makeup accent swept cleanly on outer eyelid corner
    if (role === 'rogue') {
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.88)';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 22 * s, cy - 23);
      ctx.quadraticCurveTo(cx + 48 * s, cy - 22, cx + 74 * s, cy - 30);
      ctx.stroke();
      ctx.restore();
    }

    // Fine upper eyelid crease shadow
    ctx.strokeStyle = 'rgba(155, 92, 76, 0.24)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - 40 * s, role === 'mage' ? cy - 26 : cy - 31);
    ctx.quadraticCurveTo(cx + 2 * s, role === 'mage' ? cy - 36 : cy - 42, cx + 48 * s, cy - 26);
    ctx.stroke();

    // 2. Role-specific sclera cutout (Knight: open bright almond | Mage: sultry half-lidded | Rogue: sharp cat-eye tsurime)
    const defineAlmondPath = () => {
      ctx.beginPath();
      if (role === 'knight') {
        ctx.moveTo(cx - 50 * s, cy + 7);
        ctx.bezierCurveTo(cx - 24 * s, cy - 31, cx + 22 * s, cy - 31, cx + 54 * s, cy - 11);
        ctx.bezierCurveTo(cx + 32 * s, cy + 23, cx - 22 * s, cy + 23, cx - 50 * s, cy + 7);
      } else if (role === 'mage') {
        // Half-lidded sultry upper curve dropping across top ~20% of iris
        ctx.moveTo(cx - 50 * s, cy + 6);
        ctx.bezierCurveTo(cx - 22 * s, cy - 19, cx + 22 * s, cy - 20, cx + 56 * s, cy - 12);
        ctx.bezierCurveTo(cx + 32 * s, cy + 20, cx - 22 * s, cy + 21, cx - 50 * s, cy + 6);
      } else {
        // Sleek upward-slanted cat-eye / tsurime silhouette
        ctx.moveTo(cx - 51 * s, cy + 11);
        ctx.bezierCurveTo(cx - 22 * s, cy - 22, cx + 22 * s, cy - 26, cx + 60 * s, cy - 21);
        ctx.bezierCurveTo(cx + 34 * s, cy + 15, cx - 20 * s, cy + 19, cx - 51 * s, cy + 11);
      }
      ctx.closePath();
    };

    ctx.save();
    defineAlmondPath();
    ctx.fillStyle = '#fcfcfd';
    ctx.fill();
    ctx.clip();

    // Upper eyelid inner drop shadow across sclera
    const lidGrad = ctx.createLinearGradient(cx, cy - 28, cx, cy + 6);
    lidGrad.addColorStop(0, role === 'mage' ? 'rgba(42, 18, 68, 0.30)' : 'rgba(26, 16, 36, 0.22)');
    lidGrad.addColorStop(1, 'rgba(26, 16, 36, 0)');
    ctx.fillStyle = lidGrad;
    ctx.fillRect(cx - 64, cy - 34, 128, 40);

    // 3. Vivid Jewel Iris customized per role
    const irisCx = cx + s * -1.0;
    const irisCy = role === 'mage' ? cy + 4.0 : role === 'rogue' ? cy + 1.5 : cy + 2.0;
    const irisRx = role === 'knight' ? 30 : 28.5;
    const irisRy = role === 'knight' ? 32 : 30.5;

    const irisGrad = ctx.createRadialGradient(irisCx, irisCy + 10, 3, irisCx, irisCy - 2, 32);
    irisGrad.addColorStop(0, palette.irisGlow);
    irisGrad.addColorStop(role === 'rogue' ? 0.44 : 0.38, palette.irisMid);
    irisGrad.addColorStop(0.80, palette.irisDeep);
    irisGrad.addColorStop(1, '#090714');

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, irisRx, irisRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(8, 6, 18, 0.72)';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Luminous lower crescent reflection
    ctx.fillStyle = palette.irisGlow;
    ctx.globalAlpha = role === 'rogue' ? 0.76 : 0.62;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy + 13, 15, 7, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Deep crisp pupil
    ctx.fillStyle = '#090714';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy - 1, role === 'rogue' ? 9.5 : 10.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp specular light catchlights (Knight gets 2 sharp highlights; Mage & Assassin get 1 sharp highlight)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(irisCx - 10.5, irisCy - 9.5, role === 'rogue' ? 6.4 : 5.4, role === 'rogue' ? 4.4 : 3.8, -0.45, 0, Math.PI * 2);
    ctx.fill();

    if (role === 'knight') {
      ctx.beginPath();
      ctx.arc(irisCx + 10.5, irisCy + 9.0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 4. Winged Eyeliner & Lashes sculpted per role
    ctx.strokeStyle = palette.lashColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    if (role === 'knight') {
      ctx.moveTo(cx - 50 * s, cy + 6);
      ctx.bezierCurveTo(cx - 24 * s, cy - 32, cx + 22 * s, cy - 32, cx + 57 * s, cy - 13);
      ctx.lineTo(cx + 66 * s, cy - 20);
      ctx.bezierCurveTo(cx + 52 * s, cy - 11, cx + 20 * s, cy - 26, cx - 48 * s, cy + 7);
    } else if (role === 'mage') {
      ctx.moveTo(cx - 50 * s, cy + 5);
      ctx.bezierCurveTo(cx - 22 * s, cy - 21, cx + 22 * s, cy - 22, cx + 60 * s, cy - 14);
      ctx.lineTo(cx + 72 * s, cy - 22);
      ctx.bezierCurveTo(cx + 56 * s, cy - 12, cx + 20 * s, cy - 14, cx - 48 * s, cy + 6);
    } else {
      // Bold thick elongated black winged eyeliner slicing outward
      ctx.moveTo(cx - 51 * s, cy + 10);
      ctx.bezierCurveTo(cx - 22 * s, cy - 24, cx + 24 * s, cy - 28, cx + 66 * s, cy - 23);
      ctx.lineTo(cx + 84 * s, cy - 35);
      ctx.bezierCurveTo(cx + 64 * s, cy - 18, cx + 22 * s, cy - 18, cx - 49 * s, cy + 11);
    }
    ctx.closePath();
    ctx.fillStyle = palette.lashColor;
    ctx.fill();

    // Crisp outer lash flicks
    ctx.lineWidth = role === 'rogue' ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + 54 * s, cy - 15);
    ctx.lineTo(cx + (role === 'rogue' ? 74 : 66) * s, cy - (role === 'rogue' ? 34 : 28));
    ctx.moveTo(cx + 45 * s, cy - 20);
    ctx.lineTo(cx + 57 * s, cy - 32);
    ctx.stroke();

    // Delicate lower lash tightline
    ctx.strokeStyle = role === 'rogue' ? 'rgba(30, 14, 22, 0.56)' : 'rgba(46, 24, 34, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 34 * s, cy + 17);
    ctx.quadraticCurveTo(cx + 4 * s, cy + 21, cx + 49 * s, cy + 6);
    ctx.stroke();

    ctx.restore();
  };

  drawEye(156, false);
  drawEye(356, true);

  // Mage: iconic beauty mark tucked neatly beneath left eye outer corner
  if (role === 'mage') {
    ctx.fillStyle = 'rgba(44, 24, 38, 0.90)';
    ctx.beginPath();
    ctx.arc(392, 290, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle Sculpted Nose Bridge Shadow & Tip Accent (adds mature 3D plane separation)
  ctx.strokeStyle = 'rgba(192, 120, 102, 0.28)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(251, 266);
  ctx.quadraticCurveTo(249, 294, 252, 316);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 248, 242, 0.42)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(256, 274);
  ctx.lineTo(256, 308);
  ctx.stroke();

  ctx.fillStyle = 'rgba(176, 102, 86, 0.48)';
  ctx.beginPath();
  ctx.ellipse(257, 318, 4.2, 2.2, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Distinct Role-Matched Adult Lips (Knight gentle confident smile | Mage alluring smirk | Rogue calm serious thin crimson)
  const ly = 380;
  const lipLeftY = role === 'knight' ? -3.0 : role === 'mage' ? 1.0 : 0;
  const lipRightY = role === 'knight' ? -3.5 : role === 'mage' ? -6.5 : 0;
  const lipCenterSag = role === 'knight' ? 7.5 : role === 'mage' ? 5.0 : 1.0;
  const lipWidthHalf = role === 'rogue' ? 30 : role === 'mage' ? 36 : 35;
  const lowerThickness = role === 'mage' ? 19 : role === 'rogue' ? 11 : 15;

  // Soft tinted lower lip fullness
  ctx.fillStyle = palette.lipLower;
  ctx.beginPath();
  ctx.moveTo(256 - lipWidthHalf, ly + lipLeftY);
  ctx.quadraticCurveTo(256, ly + lipCenterSag, 256 + lipWidthHalf, ly + lipRightY);
  ctx.bezierCurveTo(256 + lipWidthHalf * 0.58, ly + lowerThickness, 256 - lipWidthHalf * 0.58, ly + lowerThickness, 256 - lipWidthHalf, ly + lipLeftY);
  ctx.closePath();
  ctx.fill();

  // Upper lip with crisp cupid's bow
  ctx.fillStyle = palette.lipUpper;
  ctx.beginPath();
  ctx.moveTo(256 - lipWidthHalf - 2, ly + lipLeftY);
  ctx.quadraticCurveTo(240, ly - (role === 'rogue' ? 6 : 9), 250, ly - (role === 'rogue' ? 5 : 8));
  ctx.lineTo(256, ly - 3);
  ctx.lineTo(262, ly - (role === 'rogue' ? 5 : 8));
  ctx.quadraticCurveTo(273, ly - (role === 'rogue' ? 6 : 9), 256 + lipWidthHalf + 2, ly + lipRightY);
  ctx.quadraticCurveTo(256, ly + lipCenterSag, 256 - lipWidthHalf - 2, ly + lipLeftY);
  ctx.closePath();
  ctx.fill();

  // Lip parting line
  ctx.strokeStyle = palette.lipCrease;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256 - lipWidthHalf - 3, ly + lipLeftY);
  ctx.quadraticCurveTo(256, ly + lipCenterSag + 0.5, 256 + lipWidthHalf + 3, ly + lipRightY - (role === 'mage' ? 1.5 : 0));
  ctx.stroke();

  // Lower lip glossy catchlight
  ctx.fillStyle = palette.lipHighlightRgba;
  ctx.beginPath();
  ctx.ellipse(255, ly + (role === 'rogue' ? 5.5 : 9.0), role === 'rogue' ? 8.5 : 12.0, role === 'mage' ? 3.2 : 2.6, -0.05, 0, Math.PI * 2);
  ctx.fill();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  return { map };
}

/**
 * Shared warm bright cream-peach female skin material (shadow-immune stylized shading).
 */
export function getFemaleSkinMaterial(role: FemaleFaceRole): THREE.MeshLambertMaterial {
  let mat = cachedSkinMaterials[role];
  if (!mat) {
    const palette = FEMALE_FACE_PALETTES[role];
    mat = new THREE.MeshLambertMaterial({
      color: palette.skinHex,
      emissive: new THREE.Color(palette.skinHex),
      emissiveIntensity: 0.28,
    });
    cachedSkinMaterials[role] = mat;
  }
  return mat;
}

/**
 * Shared 6-slot material array for sculpted oval-V BoxGeometry female heads
 * (index 4 is +Z front face using emissiveMap so eyes/lips stay crisp in shadows).
 */
export function getFemaleHeadMaterials(role: FemaleFaceRole): THREE.Material[] {
  let mats = cachedHeadMaterialArrays[role];
  if (!mats) {
    const skinMat = getFemaleSkinMaterial(role);
    const { map } = buildFemaleFaceTextures(role);
    const frontFaceMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map,
      emissiveMap: map,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.36,
    });
    mats = [skinMat, skinMat, skinMat, skinMat, frontFaceMat, skinMat];
    cachedHeadMaterialArrays[role] = mats;
  }
  return mats;
}

/**
 * Adds a slender neck, faceted crown/back hair hood scaled to the 1:6 oval-V head,
 * lower forehead-framing role bangs (preventing high exposed forehead), and slender cheek locks.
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

  // 2. Slender proportional neck bridging clavicle/collar seamlessly into throat & chin
  if (options.includeNeck) {
    const neckMesh = new THREE.Mesh(geos.neckGeo, skinMat);
    neckMesh.position.set(0, options.neckY ?? headCenterY - 0.178 * s, 0);
    neckMesh.scale.set(s, 1.0, s);
    disableMeshShadows(neckMesh);
    headGroup.add(neckMesh);
  }

  // 3. Faceted smooth top-crown & back-skull hair hood fitting the slimmer 1:6 oval-V cranium
  const skullShell = new THREE.Group();
  skullShell.name = 'FacetedHairSkullShell';
  skullShell.position.set(0, headCenterY, 0);
  skullShell.scale.set(s, s, s);

  const crownHood = new THREE.Mesh(geos.hairCrownHoodGeo, options.hairMat);
  crownHood.position.set(0, 0.088, -0.010);

  const backHood = new THREE.Mesh(geos.hairBackHoodGeo, backHairMat);
  backHood.position.set(0, 0.012, -0.108);

  skullShell.add(crownHood, backHood);
  disableMeshShadows(skullShell);
  headGroup.add(skullShell);

  // 4. Lowered, face-framing front bangs & slender tapered cheek locks
  const bangsGroup = new THREE.Group();
  bangsGroup.name = 'FemaleFrontBangs';
  bangsGroup.position.set(0, headCenterY, 0);
  bangsGroup.scale.set(s, s, s);

  if (style === 'knight_neat') {
    // Softly parted lowered golden bangs framing forehead cleanly right above poised brows
    const bangCenter = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
    bangCenter.position.set(0.015, 0.098, 0.146);
    bangCenter.rotation.set(-0.24, 0.04, -0.16);
    bangCenter.scale.set(0.84, 0.90, 0.90);
    const bangLeft = new THREE.Mesh(geos.bangSideGeo, options.hairMat);
    bangLeft.position.set(0.068, 0.098, 0.142);
    bangLeft.rotation.set(-0.24, 0.24, -0.24);
    const bangRight = new THREE.Mesh(geos.bangSideGeo, options.hairMat);
    bangRight.position.set(-0.068, 0.098, 0.142);
    bangRight.rotation.set(-0.24, -0.24, 0.24);
    bangsGroup.add(bangCenter, bangLeft, bangRight);
  } else if (style === 'rogue_sharp') {
    // Sleek overlapping side-swept Kunoichi bangs across forehead + wispy cheek-framing accents (0 stiff V gap!)
    const bangSweepMain = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
    bangSweepMain.position.set(-0.022, 0.095, 0.148);
    bangSweepMain.rotation.set(-0.23, 0.04, -0.26);
    bangSweepMain.scale.set(1.06, 1.04, 0.92);
    const bangSweepOver = new THREE.Mesh(geos.bangSideGeo, backHairMat);
    bangSweepOver.position.set(0.048, 0.092, 0.146);
    bangSweepOver.rotation.set(-0.22, 0.14, -0.34);
    bangSweepOver.scale.set(1.04, 1.04, 0.92);
    const cheekWispR = new THREE.Mesh(geos.bangSideGeo, options.hairMat);
    cheekWispR.position.set(-0.114, 0.058, 0.114);
    cheekWispR.rotation.set(-0.08, -0.32, 0.10);
    cheekWispR.scale.set(0.76, 1.15, 0.85);
    bangsGroup.add(bangSweepMain, bangSweepOver, cheekWispR);
  } else {
    // Lowered layered diagonal swept Witch bangs framing amethyst eyes softly
    const bangMain = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
    bangMain.position.set(0.016, 0.094, 0.148);
    bangMain.rotation.set(-0.22, 0.05, -0.20);
    bangMain.scale.set(0.94, 1.0, 0.92);
    const bangSide = new THREE.Mesh(geos.bangSideGeo, backHairMat);
    bangSide.position.set(-0.094, 0.084, 0.134);
    bangSide.rotation.set(-0.20, -0.34, 0.24);
    bangsGroup.add(bangMain, bangSide);
  }

  // Slender cheek-framing front locks accentuating the sculpted oval-V jawline
  const lockGeo = style === 'knight_neat' ? geos.templeLockGeo : geos.longFrameLockGeo;
  const lockY = style === 'knight_neat' ? -0.032 : -0.056;

  const leftTempleLock = new THREE.Mesh(lockGeo, options.hairMat);
  leftTempleLock.position.set(0.140, lockY, 0.058);
  leftTempleLock.rotation.set(0.06, 0.28, -0.08);

  const rightTempleLock = new THREE.Mesh(lockGeo, options.hairMat);
  rightTempleLock.position.set(-0.140, lockY, 0.058);
  rightTempleLock.rotation.set(0.06, -0.28, 0.08);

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
  zPos: number = 0.105,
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
  gemA.position.set(0.036, 0.052, 0);
  const gemB = new THREE.Mesh(geos.gemTipGeo, gemMat);
  gemB.position.set(-0.036, 0.052, 0);
  group.add(pinA, pinB, gemA, gemB);
  return group;
}
