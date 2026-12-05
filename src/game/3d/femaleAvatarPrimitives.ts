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
  ovalHeadGeo: THREE.BufferGeometry;
  neckGeo: THREE.CylinderGeometry;
  shoulderSphereGeo: THREE.SphereGeometry;
  bustContouredGeo: THREE.CylinderGeometry;
  hairCrownDomeGeo: THREE.BufferGeometry;
  hairBackShellGeo: THREE.BufferGeometry;
  hairCrownCrestGeo: THREE.BufferGeometry;
  bangMainGeo: THREE.BufferGeometry;
  bangSideGeo: THREE.BufferGeometry;
  templeLockGeo: THREE.BufferGeometry;
  outerFrameLockGeo: THREE.BufferGeometry;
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

    // t = 0 at top root, t = 1 at bottom tip
    const t = THREE.MathUtils.clamp((halfLen - y) / opts.length, 0, 1);
    // Smooth width profile: slight widen near upper-mid, gentle rounded taper near tip
    const widthRatio =
      opts.widthBot >= opts.widthTop
        ? THREE.MathUtils.lerp(1.0, opts.widthBot / opts.widthTop, t)
        : 1.0 - (1.0 - opts.widthBot / opts.widthTop) * Math.pow(t, 1.55);
    x *= widthRatio;

    // Gentle thickness taper toward tip so ends look soft, never blunt blocks
    z *= 1.0 - 0.45 * Math.pow(t, 1.4);

    // Wrap curvature around skull/back (outer X edges curve slightly forward/inward cleanly)
    const nx = x / halfW;
    z += cup * (1.0 - nx * nx * 1.15) - Math.sin(t * Math.PI * 1.15) * waveZ;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shared stylized faceted anime female head geometry (~10% slimmer low-poly planes with
 * flattened front face, angled cheek planes, and soft V-chin taper) split into
 * skin group (0) and distortion-free front face UV group (1).
 */
export function createStylizedFemaleHeadGeometry(): THREE.BufferGeometry {
  return getSharedFemaleGeos().ovalHeadGeo;
}

function buildOvalFemaleHeadGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.214, 10, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i) * 0.92;
    let vy = pos.getY(i) * 1.03;
    let vz = pos.getZ(i) * 0.90;

    // Flatten front face plane gently so it reads stylized anime/low-poly, not a round sphere
    if (vz > 0.02) {
      const frontBlend =
        THREE.MathUtils.clamp((vz - 0.02) / 0.16, 0, 1) * Math.max(0, 1.0 - Math.abs(vx) / 0.175);
      vz *= THREE.MathUtils.lerp(1.0, 0.85, frontBlend);
    }

    // Angled side cheekbones & soft V-chin taper below eye level
    if (vy < 0.015) {
      const chinT = THREE.MathUtils.clamp((0.015 - vy) / 0.235, 0, 1);
      const jawTaper = 1.0 - 0.34 * Math.pow(chinT, 1.45);
      vx *= jawTaper;
      if (vz > 0) {
        const chinCenter = Math.max(0, 1.0 - Math.abs(vx) / 0.14);
        vz = vz * (1.0 - 0.22 * Math.pow(chinT, 1.35)) + 0.014 * Math.sin(chinT * Math.PI) * chinCenter;
      } else {
        vz *= 1.0 - 0.24 * Math.pow(chinT, 1.3);
      }
      vy = Math.max(-0.205, vy);
    }

    pos.setXYZ(i, vx, vy, vz);

    if (vz > -0.06) {
      const u = THREE.MathUtils.clamp(0.5 + vx / 0.295, 0.04, 0.96);
      const v = THREE.MathUtils.clamp(0.52 + vy / 0.38, 0.04, 0.96);
      uv.setXY(i, u, v);
    } else {
      uv.setXY(i, 0.04, 0.96);
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();

  const indexAttr = geo.getIndex();
  if (indexAttr) {
    const arr = indexAttr.array;
    const backTris: number[] = [];
    const frontTris: number[] = [];
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i];
      const b = arr[i + 1];
      const c = arr[i + 2];
      const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
      if (cz > 0.02 && cy > -0.195 && cy < 0.16) {
        frontTris.push(a, b, c);
      } else {
        backTris.push(a, b, c);
      }
    }
    const sorted = new Uint16Array(backTris.length + frontTris.length);
    sorted.set(backTris, 0);
    sorted.set(frontTris, backTris.length);
    geo.setIndex(new THREE.BufferAttribute(sorted, 1));
    geo.clearGroups();
    geo.addGroup(0, backTris.length, 0);
    geo.addGroup(backTris.length, frontTris.length, 1);
  }

  return geo;
}

function getSharedFemaleGeos(): SharedFemaleGeometryCache {
  if (!sharedFemaleGeos) {
    const bustContouredGeo = new THREE.CylinderGeometry(0.115, 0.132, 0.24, 10);
    bustContouredGeo.rotateZ(Math.PI / 2);
    bustContouredGeo.scale(1.0, 0.84, 0.58);

    // Volumetric faceted hair cap with natural +0.028..0.04 lift (never clings like a swim cap)
    const hairCrownDomeGeo = new THREE.SphereGeometry(0.242, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.45);
    hairCrownDomeGeo.scale(0.97, 1.05, 0.96);

    const hairBackShellGeo = new THREE.SphereGeometry(
      0.244,
      10,
      7,
      Math.PI * 0.76,
      Math.PI * 1.48,
      Math.PI * 0.22,
      Math.PI * 0.62
    );
    hairBackShellGeo.scale(0.98, 1.06, 0.98);

    const hairCrownCrestGeo = createCurvedHairSheetGeo({
      widthTop: 0.24,
      widthBot: 0.30,
      length: 0.18,
      thickness: 0.052,
      cupDepth: 0.036,
      waveZ: 0.012,
      segX: 4,
      segY: 4,
    });

    const bangMainGeo = createCurvedHairSheetGeo({
      widthTop: 0.235,
      widthBot: 0.095,
      length: 0.115,
      thickness: 0.030,
      cupDepth: 0.028,
      waveZ: -0.012,
      segX: 4,
      segY: 4,
    });

    const bangSideGeo = createCurvedHairSheetGeo({
      widthTop: 0.105,
      widthBot: 0.036,
      length: 0.145,
      thickness: 0.028,
      cupDepth: 0.018,
      waveZ: -0.010,
      segX: 3,
      segY: 4,
    });

    const templeLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.072,
      widthBot: 0.020,
      length: 0.31,
      thickness: 0.042,
      cupDepth: 0.018,
      waveZ: 0.014,
      segX: 3,
      segY: 5,
    });

    const outerFrameLockGeo = createCurvedHairSheetGeo({
      widthTop: 0.068,
      widthBot: 0.018,
      length: 0.26,
      thickness: 0.040,
      cupDepth: 0.016,
      waveZ: 0.016,
      segX: 3,
      segY: 5,
    });

    sharedFemaleGeos = {
      ovalHeadGeo: buildOvalFemaleHeadGeo(),
      neckGeo: new THREE.CylinderGeometry(0.060, 0.074, 0.145, 10),
      shoulderSphereGeo: new THREE.SphereGeometry(0.070, 10, 8),
      bustContouredGeo,
      hairCrownDomeGeo,
      hairBackShellGeo,
      hairCrownCrestGeo,
      bangMainGeo,
      bangSideGeo,
      templeLockGeo,
      outerFrameLockGeo,
      hairPinBarGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6),
      gemTipGeo: new THREE.OctahedronGeometry(0.015, 0),
    };
  }
  return sharedFemaleGeos;
}

/**
 * Generates an expressive, spotless stylized female face texture (256x256 canvas).
 * Lower face, cheeks, and chin stay 100% pure warm peach (#ffe3cc) with zero dark gradients.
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

  // Delicate pastel pink blush high on upper cheekbones right beneath eyes
  const drawBlush = (cx: number, cy: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 28);
    grad.addColorStop(0, palette.blushRgba);
    grad.addColorStop(1, 'rgba(255, 130, 150, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(60, 160);
  drawBlush(196, 160);

  // Expressive anime-fantasy eye pair
  const drawEye = (cx: number, isRightFace: boolean) => {
    const sign = isRightFace ? 1 : -1;
    const cy = 132;

    // Soft slim arched brow
    ctx.strokeStyle = palette.browColor;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 21 * sign, cy - 33);
    ctx.quadraticCurveTo(cx + 1 * sign, cy - 41, cx + 22 * sign, cy - 30);
    ctx.stroke();

    // Subtle delicate eyelid crease
    ctx.strokeStyle = 'rgba(165, 102, 86, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 17 * sign, cy - 22);
    ctx.quadraticCurveTo(cx, cy - 27, cx + 19 * sign, cy - 18);
    ctx.stroke();

    // Bright sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 22.5, 19.5, sign * 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Rich gradient iris
    const irisCx = cx + sign * -1.2;
    const irisCy = cy + 0.5;
    const irisGrad = ctx.createRadialGradient(irisCx, irisCy + 5, 2, irisCx, irisCy, 17);
    irisGrad.addColorStop(0, palette.irisInner);
    irisGrad.addColorStop(0.62, palette.irisOuter);
    irisGrad.addColorStop(1, '#120f24');

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 15.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Role iris shimmer crescent
    ctx.fillStyle = palette.irisAccent;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(irisCx, irisCy + 6.5, 5.2, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    // Deep pupil
    ctx.fillStyle = '#121024';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, 6.4, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dual crisp white catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisCx - 5.2, irisCy - 6.2, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisCx + 5.6, irisCy + 5.8, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Sharp curved upper eyeliner + outer wing lash
    ctx.strokeStyle = palette.lashColor;
    ctx.lineWidth = role === 'rogue' ? 5.0 : 4.4;
    ctx.beginPath();
    ctx.moveTo(cx - 22 * sign, cy - 5);
    ctx.quadraticCurveTo(cx, cy - 24, cx + 24 * sign, cy - 10);
    ctx.stroke();

    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + 20 * sign, cy - 10);
    ctx.lineTo(cx + 28 * sign, cy - 16);
    ctx.stroke();

    // Delicate clean lower rim
    ctx.strokeStyle = 'rgba(72, 42, 42, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 14 * sign, cy + 18);
    ctx.quadraticCurveTo(cx, cy + 20, cx + 16 * sign, cy + 15);
    ctx.stroke();
  };

  drawEye(70, false);
  drawEye(186, true);

  // Tiny soft nose hint
  ctx.strokeStyle = 'rgba(205, 130, 112, 0.48)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(127, 159);
  ctx.quadraticCurveTo(128, 163, 130, 161);
  ctx.stroke();

  // Elegant thin coral-pink curved smile (zero murky spots)
  ctx.strokeStyle = palette.lipColor;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(112, 189);
  ctx.quadraticCurveTo(128, 196, 144, 189);
  ctx.stroke();

  ctx.fillStyle = palette.lipHighlightRgba;
  ctx.beginPath();
  ctx.ellipse(128, 195, 7.5, 2.2, 0, 0, Math.PI * 2);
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
 * Shared 2-slot material array for stylized oval female heads:
 * index 0 = warm skin side/back/top, index 1 = crisp mapped front face.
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
    mats = [skinMat, frontFaceMat];
    cachedHeadMaterialArrays[role] = mats;
  }
  return mats;
}

/**
 * Adds a compact slender neck, curved sphere-cap hair shell, and soft swept curved bangs/temple locks
 * onto a female head group while strictly disabling face/bang shadows.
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
  }
): void {
  const geos = getSharedFemaleGeos();
  const skinMat = getFemaleSkinMaterial(options.role);
  const headCenterY = options.headCenterY ?? 0;
  const s = options.headScale ?? 1.0;
  const backHairMat = options.hairShadeMat ?? options.hairMat;

  // 1. Protect oval head mesh completely against shadow splotches
  disableMeshShadows(options.headMesh);

  // 2. Compact slender neck bridging torso collar into jaw cleanly without air gaps
  if (options.includeNeck) {
    const neckMesh = new THREE.Mesh(geos.neckGeo, skinMat);
    neckMesh.position.set(0, options.neckY ?? headCenterY - 0.24 * s, 0);
    neckMesh.scale.set(s, 1.0, s);
    disableMeshShadows(neckMesh);
    headGroup.add(neckMesh);
  }

  // 3. Voluminous faceted crown & side/back hair shell (lifts cleanly off skull — zero swim-cap look)
  const skullShell = new THREE.Group();
  skullShell.name = 'CurvedHairSkullShell';
  skullShell.position.set(0, headCenterY, 0);
  skullShell.scale.set(s, s, s);

  const crownCap = new THREE.Mesh(geos.hairCrownDomeGeo, options.hairMat);
  crownCap.position.set(0, 0.015, -0.006);
  crownCap.rotation.x = -0.14;

  const crownLift = new THREE.Mesh(geos.hairCrownCrestGeo, options.hairMat);
  crownLift.position.set(0, 0.182, -0.035);
  crownLift.rotation.x = 1.25;

  const backCap = new THREE.Mesh(geos.hairBackShellGeo, backHairMat);
  backCap.position.set(0, 0.004, -0.012);
  backCap.rotation.x = 0.04;

  skullShell.add(crownCap, crownLift, backCap);
  disableMeshShadows(skullShell);
  headGroup.add(skullShell);

  // 4. Clean Non-Clipping Swept Front Bangs (sit cleanly above eyebrows) & Layered Framing Locks
  const bangsGroup = new THREE.Group();
  bangsGroup.name = 'FemaleFrontBangs';
  bangsGroup.position.set(0, headCenterY, 0);
  bangsGroup.scale.set(s, s, s);

  const mainBang = new THREE.Mesh(geos.bangMainGeo, options.hairMat);
  mainBang.position.set(options.asymmetricBangs ? -0.022 : 0.014, 0.132, 0.168);
  mainBang.rotation.set(-0.20, 0.04, options.asymmetricBangs ? -0.26 : -0.14);

  const sideSweep = new THREE.Mesh(geos.bangSideGeo, backHairMat);
  sideSweep.position.set(options.asymmetricBangs ? 0.125 : -0.125, 0.105, 0.148);
  sideSweep.rotation.set(-0.16, options.asymmetricBangs ? 0.42 : -0.42, options.asymmetricBangs ? 0.24 : -0.24);

  const leftTempleLock = new THREE.Mesh(geos.templeLockGeo, options.hairMat);
  leftTempleLock.position.set(0.175, -0.022, 0.072);
  leftTempleLock.rotation.set(0.06, 0.34, -0.10);

  const rightTempleLock = new THREE.Mesh(geos.templeLockGeo, options.hairMat);
  rightTempleLock.position.set(-0.175, -0.022, 0.072);
  rightTempleLock.rotation.set(0.06, -0.34, 0.10);

  const leftOuterWing = new THREE.Mesh(geos.outerFrameLockGeo, backHairMat);
  leftOuterWing.position.set(0.196, 0.012, 0.015);
  leftOuterWing.rotation.set(0.05, 0.15, -0.16);

  const rightOuterWing = new THREE.Mesh(geos.outerFrameLockGeo, backHairMat);
  rightOuterWing.position.set(-0.196, 0.012, 0.015);
  rightOuterWing.rotation.set(0.05, -0.15, 0.16);

  bangsGroup.add(mainBang, sideSweep, leftTempleLock, rightTempleLock, leftOuterWing, rightOuterWing);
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

