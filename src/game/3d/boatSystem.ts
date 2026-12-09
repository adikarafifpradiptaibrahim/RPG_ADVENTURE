import * as THREE from 'three';
import { BoatHudState, BoatTier, MapMarker } from '../../types/game';
import { WATER_LEVEL, WORLD_BOUNDS, getBiomeAt, isFarOcean } from './worldData';
import { ISLAND_ANCHORS, WERNER_PASS_ANCHOR } from './worldLayoutConfig';
import { computeRawOceanWave, WaterQualityTier } from './waterSystem';
import { registerWalkableSurface } from './walkableSurfaceSystem';
import { soundManager } from '../audio';

export const BOAT_CARAVEL_COST = 1200;

export const BOAT_SPECS: Record<
  BoatTier,
  {
    name: string;
    nameId: string;
    cruiseSpeed: number;
    fullSailSpeed: number;
    reverseSpeed: number;
    turnRate: number;
    bowOffset: number;
    sternOffset: number;
    seatOffset: [number, number, number];
    cameraZoomExtra: number;
  }
> = {
  sloop: {
    name: 'Starter Sloop',
    nameId: 'Perahu Layar Kayu',
    cruiseSpeed: 11.5,
    fullSailSpeed: 16.5,
    reverseSpeed: 4.5,
    turnRate: 1.85,
    bowOffset: 2.35,
    sternOffset: 1.95,
    seatOffset: [0, 0.56, -0.88],
    cameraZoomExtra: 3.8,
  },
  caravel: {
    name: 'Eldoria Caravel',
    nameId: 'Kapal Layar Cepat Eldoria',
    cruiseSpeed: 16.7, // +45% faster than Starter Sloop
    fullSailSpeed: 24.0, // +45% faster Full Sail
    reverseSpeed: 6.2,
    turnRate: 2.05,
    bowOffset: 2.95,
    sternOffset: 2.35,
    seatOffset: [0, 0.72, -1.20],
    cameraZoomExtra: 5.0,
  },
};

export interface BoatCoastDock {
  id: string;
  nameId: string;
  landX: number;
  landZ: number;
  moorX: number;
  moorZ: number;
  moorRotY: number;
  npcPos: [number, number, number];
  npcRotY: number;
  npcName: string;
  group: THREE.Group;
  npcGroup: THREE.Group;
}

export interface BoatSystemOptions {
  scene: THREE.Scene;
  parentGroup: THREE.Group;
  getTerrainHeight: (x: number, z: number) => number;
  getWaterQuality?: () => WaterQualityTier;
  initialTier?: BoatTier;
  initialPosition?: { x: number; z: number; rotationY?: number };
}

interface WakeSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  driftX: number;
  driftZ: number;
}

interface BoatSharedPalette {
  oakHull: THREE.MeshLambertMaterial;
  darkOak: THREE.MeshLambertMaterial;
  deckWood: THREE.MeshLambertMaterial;
  mastWood: THREE.MeshLambertMaterial;
  royalNavy: THREE.MeshLambertMaterial;
  gildedGold: THREE.MeshStandardMaterial;
  sailCream: THREE.MeshLambertMaterial;
  sailAstral: THREE.MeshLambertMaterial;
  pennantBlue: THREE.MeshLambertMaterial;
  rope: THREE.MeshLambertMaterial;
  iron: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshBasicMaterial;
  sailorCoat: THREE.MeshLambertMaterial;
  sailorTrim: THREE.MeshLambertMaterial;
  skin: THREE.MeshLambertMaterial;
  hat: THREE.MeshLambertMaterial;
}

function createBoatPalette(): BoatSharedPalette {
  return {
    oakHull: new THREE.MeshLambertMaterial({ color: 0x6d4329, flatShading: true }),
    darkOak: new THREE.MeshLambertMaterial({ color: 0x452818, flatShading: true }),
    deckWood: new THREE.MeshLambertMaterial({ color: 0x9c6b43, flatShading: true }),
    mastWood: new THREE.MeshLambertMaterial({ color: 0x5c3a21, flatShading: true }),
    royalNavy: new THREE.MeshLambertMaterial({ color: 0x1e3a6e, flatShading: true }),
    gildedGold: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.78,
      roughness: 0.28,
      emissive: 0x713f12,
      emissiveIntensity: 0.22,
      flatShading: true,
    }),
    sailCream: new THREE.MeshLambertMaterial({
      color: 0xf7efe0,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    sailAstral: new THREE.MeshLambertMaterial({
      color: 0xf0f9ff,
      emissive: 0x0284c7,
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    pennantBlue: new THREE.MeshLambertMaterial({
      color: 0x0ea5e9,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    rope: new THREE.MeshLambertMaterial({ color: 0xc2a878, flatShading: true }),
    iron: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 }),
    lanternGlow: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    sailorCoat: new THREE.MeshLambertMaterial({ color: 0x1e40af, flatShading: true }),
    sailorTrim: new THREE.MeshLambertMaterial({ color: 0xf59e0b, flatShading: true }),
    skin: new THREE.MeshLambertMaterial({ color: 0xf5cba7, flatShading: true }),
    hat: new THREE.MeshLambertMaterial({ color: 0x1e293b, flatShading: true }),
  };
}

/** Builds a curved low-poly billowing canvas sail oriented so belly swells forward (+Z). */
function createBillowingSailGeometry(width: number, height: number, curveDepth = 0.22): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = (x / (width * 0.5)) || 0;
    const ny = (y / (height * 0.5)) || 0;
    const belly = Math.max(0, 1 - nx * nx * 0.85) * Math.max(0.15, 1 - ny * ny * 0.75);
    pos.setZ(i, belly * curveDepth);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Builds a graceful tapered boat hull mesh facing +Z bow with dry inner cockpit deck. */
function createBoatHullShapeMesh(
  length: number,
  beamHalf: number,
  depth: number,
  mat: THREE.Material
): THREE.Mesh {
  const halfLen = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, halfLen); // Bow tip (+Z once rotated)
  shape.quadraticCurveTo(beamHalf * 0.92, halfLen * 0.42, beamHalf, -halfLen * 0.12);
  shape.quadraticCurveTo(beamHalf * 0.86, -halfLen * 0.78, beamHalf * 0.58, -halfLen);
  shape.lineTo(-beamHalf * 0.58, -halfLen);
  shape.quadraticCurveTo(-beamHalf * 0.86, -halfLen * 0.78, -beamHalf, -halfLen * 0.12);
  shape.quadraticCurveTo(-beamHalf * 0.92, halfLen * 0.42, 0, halfLen);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
    curveSegments: 6,
  });
  // Rotate so X stays width, local Y becomes Z (+bow along +Z), and extrude depth spans vertical Y
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth * 0.58, 0);
  // Subtle flare widening toward upper gunwale
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const heightFactor = THREE.MathUtils.clamp((y + depth * 0.5) / (depth + 0.16), 0, 1);
    const keelTaper = THREE.MathUtils.lerp(0.68, 1.06, heightFactor);
    pos.setXYZ(i, x * keelTaper, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Builds Tier 1: Starter Sloop (Perahu Layar Kayu) facing +Z */
function buildStarterSloopModel(pal: BoatSharedPalette): {
  group: THREE.Group;
  sails: THREE.Mesh[];
  rudder: THREE.Object3D;
} {
  const g = new THREE.Group();
  g.name = 'Boat_StarterSloop';
  const sails: THREE.Mesh[] = [];

  // Curved wooden hull (bottom keel ~ -0.34, top gunwale ~ +0.44)
  const hull = createBoatHullShapeMesh(4.4, 0.88, 0.62, pal.oakHull);
  g.add(hull);

  // Inner raised deck plank surface (so water never pokes through deck)
  const deck = createBoatHullShapeMesh(3.85, 0.72, 0.14, pal.deckWood);
  deck.position.y = 0.25;
  g.add(deck);

  // Dark oak gunwale cap rails left & right + bowsprit spar
  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 3.2), pal.darkOak);
    rail.position.set(side * 0.86, 0.45, -0.35);
    g.add(rail);
  });
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.35, 6), pal.mastWood);
  bowsprit.rotation.x = Math.PI / 2 - 0.14;
  bowsprit.position.set(0, 0.50, 2.50);
  g.add(bowsprit);

  // Wooden thwart benches (front & stern helm bench)
  const frontBench = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.40), pal.darkOak);
  frontBench.position.set(0, 0.42, 0.65);
  const sternBench = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.48), pal.darkOak);
  sternBench.position.set(0, 0.42, -1.05);
  g.add(frontBench, sternBench);

  // Main Mast + Yardarm + Billowing Cream Sail + Lantern (0 PointLight)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 3.7, 7), pal.mastWood);
  mast.position.set(0, 2.05, 0.25);
  mast.castShadow = true;
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 6), pal.mastWood);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 3.45, 0.30);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.15, 6), pal.mastWood);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(0, 1.35, 0.30);

  const mainSail = new THREE.Mesh(createBillowingSailGeometry(2.05, 1.98, 0.34), pal.sailCream);
  mainSail.position.set(0, 2.40, 0.34);
  mainSail.castShadow = true;
  sails.push(mainSail);

  // Stern mooring lantern post (emissive glow only, 0 PointLight)
  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5), pal.darkOak);
  lanternPost.position.set(0.55, 0.78, -1.85);
  const lanternBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), pal.lanternGlow);
  lanternBulb.position.set(0.55, 1.30, -1.85);

  // Rudder blade & steering tiller at stern (-Z)
  const rudderGroup = new THREE.Group();
  rudderGroup.position.set(0, 0.10, -2.18);
  const rudderBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.45), pal.darkOak);
  rudderBlade.position.set(0, -0.18, -0.14);
  const tillerBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.78), pal.mastWood);
  tillerBar.position.set(0, 0.38, 0.26);
  rudderGroup.add(rudderBlade, tillerBar);

  g.add(mast, yard, boom, mainSail, lanternPost, lanternBulb, rudderGroup);
  return { group: g, sails, rudder: rudderGroup };
}

/** Builds Tier 2: Eldoria Caravel (Kapal Layar Cepat) facing +Z with twin sails & royal pennant */
function buildEldoriaCaravelModel(pal: BoatSharedPalette): {
  group: THREE.Group;
  sails: THREE.Mesh[];
  rudder: THREE.Object3D;
  wheel: THREE.Object3D;
  pennant: THREE.Object3D;
} {
  const g = new THREE.Group();
  g.name = 'Boat_EldoriaCaravel';
  const sails: THREE.Mesh[] = [];

  // Stately sleek blue-navy curved hull (5.6m long x 2.1m beam)
  const hull = createBoatHullShapeMesh(5.6, 1.04, 0.76, pal.royalNavy);
  g.add(hull);

  // Lower teak deck + raised stern quarterdeck
  const deck = createBoatHullShapeMesh(5.0, 0.88, 0.16, pal.deckWood);
  deck.position.y = 0.34;
  const quarterDeck = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.22, 1.75), pal.deckWood);
  quarterDeck.position.set(0, 0.48, -1.55);
  g.add(deck, quarterDeck);

  // Gilded gold side strakes & proud bow figurehead trim
  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 4.1), pal.gildedGold);
    rail.position.set(side * 1.02, 0.56, -0.40);
    g.add(rail);
  });
  const bowCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), pal.gildedGold);
  bowCrest.position.set(0, 0.62, 2.75);
  bowCrest.scale.set(0.65, 1.15, 1.4);
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.075, 1.75, 6), pal.mastWood);
  bowsprit.rotation.x = Math.PI / 2 - 0.16;
  bowsprit.position.set(0, 0.62, 3.25);
  g.add(bowCrest, bowsprit);

  // Main Mast (Tall square sail + top royal sail)
  const mainMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.6, 8), pal.mastWood);
  mainMast.position.set(0, 2.65, -0.05);
  mainMast.castShadow = true;

  const mainYard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.75, 6), pal.mastWood);
  mainYard.rotation.z = Math.PI / 2;
  mainYard.position.set(0, 3.85, 0.04);
  const mainBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.60, 6), pal.mastWood);
  mainBoom.rotation.z = Math.PI / 2;
  mainBoom.position.set(0, 1.55, 0.04);

  const mainSail = new THREE.Mesh(createBillowingSailGeometry(2.50, 2.15, 0.40), pal.sailAstral);
  mainSail.position.set(0, 2.70, 0.10);
  mainSail.castShadow = true;
  sails.push(mainSail);

  // Gold heraldic stripe emblem across main sail
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.16, 0.06), pal.gildedGold);
  stripe.position.set(0, 2.70, 0.42);
  g.add(stripe);

  // Secondary Fore Mast + Crisp Fore Sail
  const foreMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 3.4, 7), pal.mastWood);
  foreMast.position.set(0, 2.05, 1.45);
  foreMast.castShadow = true;
  const foreYard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 6), pal.mastWood);
  foreYard.rotation.z = Math.PI / 2;
  foreYard.position.set(0, 3.22, 1.50);
  const foreSail = new THREE.Mesh(createBillowingSailGeometry(1.75, 1.55, 0.30), pal.sailCream);
  foreSail.position.set(0, 2.38, 1.56);
  foreSail.castShadow = true;
  sails.push(foreSail);

  // Fluttering Eldoria Pennant Flag at Main Masthead
  const pennantGroup = new THREE.Group();
  pennantGroup.position.set(0, 4.78, -0.05);
  const pennantBody = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, 0.95), pal.pennantBlue);
  pennantBody.position.z = -0.48;
  const pennantTrim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.96), pal.gildedGold);
  pennantTrim.position.set(0, -0.10, -0.48);
  pennantGroup.add(pennantBody, pennantTrim);

  // Helm Stand & Spoked Wheel on Quarterdeck
  const helmStand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.24), pal.darkOak);
  helmStand.position.set(0, 0.94, -0.82);
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 1.24, -0.96);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 12), pal.gildedGold);
  wheelGroup.add(wheelRing);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 5), pal.mastWood);
    spoke.rotation.z = (i * Math.PI) / 4;
    wheelGroup.add(spoke);
  }

  // Twin Glowing Brass Lanterns at Stern Quarterdeck Corners (0 PointLight)
  [-0.78, 0.78].forEach((lx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.95, 5), pal.darkOak);
    post.position.set(lx, 0.96, -2.55);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 6), pal.gildedGold);
    cap.position.set(lx, 1.56, -2.55);
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), pal.lanternGlow);
    glow.position.set(lx, 1.44, -2.55);
    g.add(post, cap, glow);
  });

  // Rudder at Stern
  const rudderGroup = new THREE.Group();
  rudderGroup.position.set(0, 0.15, -2.72);
  const rudderBlade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.86, 0.56), pal.darkOak);
  rudderBlade.position.set(0, -0.22, -0.18);
  rudderGroup.add(rudderBlade);

  g.add(
    mainMast,
    mainYard,
    mainBoom,
    mainSail,
    foreMast,
    foreYard,
    foreSail,
    pennantGroup,
    helmStand,
    wheelGroup,
    rudderGroup
  );
  return { group: g, sails, rudder: rudderGroup, wheel: wheelGroup, pennant: pennantGroup };
}

/** Builds a lightweight coastal wooden dock jetty + warm glowing lantern post (0 PointLight). */
function buildCoastalPierMesh(pal: BoatSharedPalette, length = 11.5, width = 3.8): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CoastalBoatDock';

  // Main wooden plank deck centered at y = 0 (thickness 0.24 => top = +0.12)
  const plankGeo = new THREE.BoxGeometry(width, 0.24, length);
  const deck = new THREE.Mesh(plankGeo, pal.deckWood);
  deck.receiveShadow = true;
  deck.castShadow = true;
  deck.userData.walkableSurface = true;
  g.add(deck);

  // Subtle cross plank trim lines & mooring bollards
  const plankCount = Math.floor(length / 1.4);
  for (let i = 0; i < plankCount; i++) {
    const pz = -length * 0.45 + i * 1.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.08, 0.16), pal.darkOak);
    beam.position.set(0, -0.12, pz);
    beam.userData.nonWalkable = true;
    g.add(beam);
  }

  // Deep timber support pilings down into sea bed
  for (let row = 0; row <= 3; row++) {
    const pz = -length * 0.44 + (row / 3) * (length * 0.88);
    [-width * 0.44, width * 0.44].forEach((px) => {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 6), pal.darkOak);
      piling.position.set(px, -2.9, pz);
      piling.userData.nonWalkable = true;
      g.add(piling);
    });
  }

  // Mooring bollards & glowing brass harbor lantern post at dock head
  const postX = -width * 0.42;
  const postZ = length * 0.42;
  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.75, 6), pal.darkOak);
  lanternPost.position.set(postX, 1.45, postZ);
  lanternPost.userData.nonWalkable = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.10, 0.10), pal.darkOak);
  arm.position.set(postX + 0.30, 2.72, postZ);
  arm.userData.nonWalkable = true;
  const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.20, 7, 6), pal.lanternGlow);
  lampGlow.position.set(postX + 0.56, 2.48, postZ);
  lampGlow.userData.nonWalkable = true;
  const bollardR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.52, 6), pal.iron);
  bollardR.position.set(width * 0.42, 0.35, postZ);
  bollardR.userData.nonWalkable = true;
  g.add(lanternPost, arm, lampGlow, bollardR);

  return g;
}

/** Builds a lightweight Harbor Master ("Penjaga Dermaga") sailor NPC mesh. */
function buildHarborMasterNpcMesh(pal: BoatSharedPalette): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HarborMasterNPC';

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.24), pal.hat);
  legs.position.y = 0.36;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.28), pal.sailorCoat);
  torso.position.y = 1.06;
  torso.castShadow = true;
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.16, 8), pal.sailorTrim);
  scarf.position.y = 1.38;

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.16), pal.sailorCoat);
  armL.position.set(0.34, 1.05, 0);
  armL.rotation.z = 0.10;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.16), pal.sailorCoat);
  armR.position.set(-0.34, 1.05, 0);
  armR.rotation.z = -0.10;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), pal.skin);
  head.position.y = 1.62;
  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 10), pal.hat);
  capBrim.position.set(0, 1.80, 0.04);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.16, 10), pal.hat);
  capTop.position.set(0, 1.88, 0);
  const capBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), pal.gildedGold);
  capBadge.position.set(0, 1.88, 0.21);

  g.add(legs, torso, scarf, armL, armR, head, capBrim, capTop, capBadge);
  return g;
}

export class BoatSystem {
  private scene: THREE.Scene;
  private parentGroup: THREE.Group;
  private getTerrainHeight: (x: number, z: number) => number;
  private getWaterQuality: () => WaterQualityTier;

  private palette: BoatSharedPalette;
  private boatRoot: THREE.Group;
  private sloopVisual: { group: THREE.Group; sails: THREE.Mesh[]; rudder: THREE.Object3D };
  private caravelVisual: {
    group: THREE.Group;
    sails: THREE.Mesh[];
    rudder: THREE.Object3D;
    wheel: THREE.Object3D;
    pennant: THREE.Object3D;
  };

  private wakePool: WakeSlot[] = [];
  private wakeCursor = 0;
  private wakeSpawnTimer = 0;

  private docks: BoatCoastDock[] = [];

  // Active boat state
  public ownedTier: BoatTier = 'sloop';
  public isSailing = false;
  public isFullSail = false;
  public mobileFullSailToggle = false;
  private wasFullSailLastFrame = false;

  public boatPos = new THREE.Vector3(34.5, WATER_LEVEL, 75.5);
  public boatRotY = 0;
  public forwardSpeed = 0;
  private currentRoll = 0;
  private currentPitch = 0;
  private elapsedTime = 0;
  private wakePulseAccum = 0;

  // Steering inputs fed per frame
  private steerForward = 0;
  private steerRight = 0;
  private steerSprint = false;

  constructor(options: BoatSystemOptions) {
    this.scene = options.scene;
    this.parentGroup = options.parentGroup;
    this.getTerrainHeight = options.getTerrainHeight;
    this.getWaterQuality = options.getWaterQuality ?? (() => 'medium');
    this.ownedTier = options.initialTier ?? 'sloop';

    this.palette = createBoatPalette();
    this.boatRoot = new THREE.Group();
    this.boatRoot.name = 'PlayerShipRoot';

    this.sloopVisual = buildStarterSloopModel(this.palette);
    this.caravelVisual = buildEldoriaCaravelModel(this.palette);
    this.boatRoot.add(this.sloopVisual.group, this.caravelVisual.group);
    this.applyActiveTierVisibility();

    this.scene.add(this.boatRoot);

    this.initWakePool();
    this.discoverAndBuildDocks();

    if (options.initialPosition && this.isNavigableWater(options.initialPosition.x, options.initialPosition.z, 1.1)) {
      this.boatPos.set(options.initialPosition.x, WATER_LEVEL, options.initialPosition.z);
      this.boatRotY = options.initialPosition.rotationY ?? 0;
    } else {
      const sanctuary = this.docks[0];
      if (sanctuary) {
        this.boatPos.set(sanctuary.moorX, WATER_LEVEL, sanctuary.moorZ);
        this.boatRotY = sanctuary.moorRotY;
      }
    }
    this.syncBoatTransformImmediate();
  }

  private initWakePool(): void {
    const ringGeo = new THREE.RingGeometry(0.28, 0.72, 12);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f7ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      this.wakePool.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 1.0,
        baseScale: 1.0,
        driftX: 0,
        driftZ: 0,
      });
    }
  }

  /** Automatically places wooden coastal docks + Penjaga Dermaga at true WATER_LEVEL coastlines. */
  private discoverAndBuildDocks(): void {
    // 1. Sanctuary Harbor (Desa Utama South Harbor): beside existing east player berth slot (wingEast1)
    const sanctNpc = buildHarborMasterNpcMesh(this.palette);
    sanctNpc.position.set(24.2, 1.85, 67.2);
    sanctNpc.rotation.y = Math.PI * 0.25;
    this.parentGroup.add(sanctNpc);
    this.docks.push({
      id: 'dock_sanctuary',
      nameId: 'Pelabuhan Sanctuary (Desa Utama)',
      landX: 24.2,
      landZ: 67.2,
      moorX: 34.5,
      moorZ: 75.5,
      moorRotY: 0,
      npcPos: [24.2, 1.85, 67.2],
      npcRotY: Math.PI * 0.25,
      npcName: 'Kapten Bima (Penjaga Dermaga)',
      group: new THREE.Group(),
      npcGroup: sanctNpc,
    });

    // Helper to raycast radially outward from land toward sea until hitting true WATER_LEVEL shoreline
    const placeShorelineDock = (cfg: {
      id: string;
      nameId: string;
      startX: number;
      startZ: number;
      dirX: number;
      dirZ: number;
      npcName: string;
    }) => {
      const len = Math.hypot(cfg.dirX, cfg.dirZ) || 1;
      const dx = cfg.dirX / len;
      const dz = cfg.dirZ / len;
      let shoreX = cfg.startX;
      let shoreZ = cfg.startZ;
      let shoreFound = false;

      for (let dist = 0; dist <= 220; dist += 2.5) {
        const px = cfg.startX + dx * dist;
        const pz = cfg.startZ + dz * dist;
        const h = this.getTerrainHeight(px, pz);
        const hSea = this.getTerrainHeight(px + dx * 12, pz + dz * 12);
        const hDeep = this.getTerrainHeight(px + dx * 28, pz + dz * 28);
        if (h >= WATER_LEVEL - 0.15 && h <= WATER_LEVEL + 1.4 && hSea <= WATER_LEVEL - 0.45 && hDeep <= WATER_LEVEL - 0.7) {
          shoreX = px;
          shoreZ = pz;
          shoreFound = true;
          break;
        }
      }

      if (!shoreFound) return;

      const rotY = Math.atan2(dx, dz);
      const dockLen = 12.0;
      const dockWidth = 3.8;
      const dockCenterX = shoreX + dx * (dockLen * 0.5 - 0.5);
      const dockCenterZ = shoreZ + dz * (dockLen * 0.5 - 0.5);
      const beachX = shoreX - dx * 2.4;
      const beachZ = shoreZ - dz * 2.4;
      const beachGroundY = this.getTerrainHeight(beachX, beachZ);
      const landGroundY = this.getTerrainHeight(shoreX, shoreZ);
      const deckY = THREE.MathUtils.clamp(
        Math.max(WATER_LEVEL + 0.88, Math.max(landGroundY, beachGroundY) + 0.14),
        WATER_LEVEL + 0.85,
        WATER_LEVEL + 1.50
      );

      const dockMesh = buildCoastalPierMesh(this.palette, dockLen, dockWidth);
      dockMesh.position.set(dockCenterX, deckY, dockCenterZ);
      dockMesh.rotation.y = rotY;
      dockMesh.userData.dockBounds = {
        cx: dockCenterX,
        cz: dockCenterZ,
        dx,
        dz,
        halfW: dockWidth * 0.5,
        halfL: dockLen * 0.5,
      };
      this.parentGroup.add(dockMesh);
      registerWalkableSurface(dockMesh, { label: `Dermaga ${cfg.nameId}` });

      // Connect land end cleanly with a sloped timber ramp + ground sill (zero floating step!)
      const landEndX = shoreX - dx * 0.5;
      const landEndZ = shoreZ - dz * 0.5;
      const rampSpan = 2.6;
      const rampDeltaY = (deckY + 0.06) - beachGroundY;
      const rampSlopeLen = Math.hypot(rampSpan, rampDeltaY) + 0.45;
      const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, rampSlopeLen), this.palette.deckWood);
      rampMesh.position.set((landEndX + beachX) * 0.5, (deckY + 0.06 + beachGroundY) * 0.5 - 0.06, (landEndZ + beachZ) * 0.5);
      rampMesh.rotation.order = 'YXZ';
      rampMesh.rotation.y = rotY;
      rampMesh.rotation.x = -Math.atan2(rampDeltaY, rampSpan);
      rampMesh.userData.walkableSurface = true;
      this.parentGroup.add(rampMesh);
      registerWalkableSurface(rampMesh, { label: `Tangga Dermaga ${cfg.nameId}` });

      const npcPosX = shoreX + dx * 1.4 + dz * 1.1;
      const npcPosZ = shoreZ + dz * 1.4 - dx * 1.1;
      const npcY = deckY + 0.12;
      const npc = buildHarborMasterNpcMesh(this.palette);
      npc.position.set(npcPosX, npcY, npcPosZ);
      npc.rotation.y = rotY + Math.PI * 0.65;
      this.parentGroup.add(npc);

      // Find guaranteed navigable deep-water berth beside the seaward half of the dock
      const sideX = -dz;
      const sideZ = dx;
      const berthBaseX = dockCenterX + dx * (dockLen * 0.25);
      const berthBaseZ = dockCenterZ + dz * (dockLen * 0.25);
      let moorX = berthBaseX + sideX * 3.7;
      let moorZ = berthBaseZ + sideZ * 3.7;
      const candidates: [number, number][] = [
        [berthBaseX + sideX * 3.7, berthBaseZ + sideZ * 3.7],
        [berthBaseX - sideX * 3.7, berthBaseZ - sideZ * 3.7],
        [berthBaseX + dx * 3.5 + sideX * 3.9, berthBaseZ + dz * 3.5 + sideZ * 3.9],
        [berthBaseX + dx * 3.5 - sideX * 3.9, berthBaseZ + dz * 3.5 - sideZ * 3.9],
        [dockCenterX + dx * (dockLen * 0.5 + 4.8), dockCenterZ + dz * (dockLen * 0.5 + 4.8)],
      ];
      for (const [cx, cz] of candidates) {
        if (this.isNavigableWater(cx, cz, 0.8)) {
          moorX = cx;
          moorZ = cz;
          break;
        }
      }

      this.docks.push({
        id: cfg.id,
        nameId: cfg.nameId,
        landX: npcPosX,
        landZ: npcPosZ,
        moorX,
        moorZ,
        moorRotY: rotY,
        npcPos: [npcPosX, npcY, npcPosZ],
        npcRotY: rotY + Math.PI * 0.65,
        npcName: cfg.npcName,
        group: dockMesh,
        npcGroup: npc,
      });
    };

    // 2. Pesisir Teluk Gurun Solaria (South-Southeast of Solaria Desert Village)
    placeShorelineDock({
      id: 'dock_solaria',
      nameId: 'Pelabuhan Gurun Solaria',
      startX: -480,
      startZ: -115,
      dirX: 0.38,
      dirZ: 0.92,
      npcName: 'Karim (Penjaga Dermaga Solaria)',
    });

    // 3. Pesisir Timur Kerajaan Astraea (East Coast near Capital Astraea)
    placeShorelineDock({
      id: 'dock_astraea',
      nameId: 'Dermaga Timur Astraea',
      startX: 685,
      startZ: -495,
      dirX: 0.96,
      dirZ: 0.28,
      npcName: 'Alden (Penjaga Dermaga Astraea)',
    });

    // 4. Pesisir Tenggara Benteng Val-Kragor (Val-Kragor Southern/Eastern Shore)
    placeShorelineDock({
      id: 'dock_valkragor',
      nameId: 'Dermaga Selatan Val-Kragor',
      startX: 595,
      startZ: 215,
      dirX: 0.32,
      dirZ: 0.95,
      npcName: 'Bran (Penjaga Dermaga Val-Kragor)',
    });

    // 5. Dermaga Pulau Mercusuar (relokasi atomik via ISLAND_ANCHORS)
    const lhDx = ISLAND_ANCHORS.lighthouse_island.dx;
    const lhDz = ISLAND_ANCHORS.lighthouse_island.dz;
    const lhNpc = buildHarborMasterNpcMesh(this.palette);
    lhNpc.position.set(-185.5 + lhDx, 1.88, 458.9 + lhDz);
    lhNpc.rotation.y = Math.PI * 0.15;
    this.parentGroup.add(lhNpc);
    const lhStub = new THREE.Group();
    lhStub.position.set(-181.0 + lhDx, -0.35, 460.0 + lhDz);
    lhStub.userData.dockBounds = {
      cx: -181.0 + lhDx,
      cz: 460.0 + lhDz,
      dx: 1,
      dz: 0,
      halfW: 2.1,
      halfL: 7.0,
    };
    this.docks.push({
      id: 'dock_lighthouse',
      nameId: 'Dermaga Pulau Mercusuar',
      landX: -185.5 + lhDx,
      landZ: 458.9 + lhDz,
      moorX: -175.5 + lhDx,
      moorZ: 464.5 + lhDz,
      moorRotY: Math.PI / 2,
      npcPos: [-185.5 + lhDx, 1.88, 458.9 + lhDz],
      npcRotY: Math.PI * 0.15,
      npcName: 'Milo (Penjaga Mercusuar)',
      group: lhStub,
      npcGroup: lhNpc,
    });

    // 6. Dermaga Pulau Reruntuhan Bajak Laut (Timur Teluk)
    const pir = ISLAND_ANCHORS.pirate_island;
    placeShorelineDock({
      id: 'dock_pirate',
      nameId: 'Dermaga Teluk Bajak Laut',
      startX: pir.x + 12,
      startZ: pir.z,
      dirX: 1,
      dirZ: 0,
      npcName: 'Kapten Vane (Bekas Perompak)',
    });

    // 7. Dermaga Kaldera Naga Utara (menghadap ke dermaga hangus utara)
    const cal = ISLAND_ANCHORS.caldera;
    const calNpc = buildHarborMasterNpcMesh(this.palette);
    calNpc.position.set(cal.x + 2.6, 1.65, 718 + cal.dz);
    calNpc.rotation.y = Math.PI;
    this.parentGroup.add(calNpc);
    const calStub = new THREE.Group();
    calStub.position.set(cal.x, 0.45, 716 + cal.dz);
    calStub.userData.dockBounds = {
      cx: cal.x,
      cz: 716 + cal.dz,
      dx: 0,
      dz: -1,
      halfW: 2.4,
      halfL: 8.0,
    };
    this.docks.push({
      id: 'dock_caldera',
      nameId: 'Dermaga Teluk Kaldera Naga',
      landX: cal.x + 2.6,
      landZ: 718 + cal.dz,
      moorX: cal.x + 5.8,
      moorZ: 706 + cal.dz,
      moorRotY: Math.PI,
      npcPos: [cal.x + 2.6, 1.65, 718 + cal.dz],
      npcRotY: Math.PI,
      npcName: 'Kaelen (Pengawas Kaldera)',
      group: calStub,
      npcGroup: calNpc,
    });

    // 8. Benua Barat Daya: Dermaga Feeders Inn (Teluk Timur) & Dermaga Elemrone (Barat Daya)
    placeShorelineDock({
      id: 'dock_feeders_inn',
      nameId: 'Dermaga Feeders Inn (Benua Barat Daya)',
      startX: -1775,
      startZ: 320,
      dirX: 1,
      dirZ: 0,
      npcName: 'Garrett (Penjaga Dermaga Feeders)',
    });
    placeShorelineDock({
      id: 'dock_elemrone',
      nameId: 'Dermaga Pesisir Elemrone',
      startX: -2420,
      startZ: 880,
      dirX: 0.25,
      dirZ: 0.97,
      npcName: 'Lyra (Syahbandar Elemrone)',
    });

    // 9. Fortund Keep: Dermaga Teluk Selatan
    placeShorelineDock({
      id: 'dock_fortund',
      nameId: 'Dermaga Teluk Fortund Keep',
      startX: -2230,
      startZ: -945,
      dirX: 0,
      dirZ: 1,
      npcName: 'Torin (Penjaga Fortund)',
    });

    // 10. Lamanglo: Dermaga Teluk Karat Tenggara
    placeShorelineDock({
      id: 'dock_lamanglo',
      nameId: 'Dermaga Pulau Lamanglo',
      startX: -945,
      startZ: -1105,
      dirX: 0.45,
      dirZ: 0.89,
      npcName: 'Soran (Pelaut Lamanglo)',
    });

    // 11. Pulau Benteng Timur Laut: Dermaga Teluk Barat Daya
    placeShorelineDock({
      id: 'dock_ne_fortress',
      nameId: 'Dermaga Pulau Benteng Timur Laut',
      startX: 1320,
      startZ: -740,
      dirX: -0.78,
      dirZ: 0.62,
      npcName: 'Ronan (Komandan Pelabuhan Timur)',
    });

    // 12. Pulau Pos Timur (Dalger): Dermaga Barat
    placeShorelineDock({
      id: 'dock_dalger',
      nameId: 'Dermaga Pos Timur (Dalger)',
      startX: 1320,
      startZ: 30,
      dirX: -0.98,
      dirZ: 0.18,
      npcName: 'Dax (Pemantau Samudra Dalger)',
    });

    // 13. Tulwind Heights: Dermaga Barat Laut
    placeShorelineDock({
      id: 'dock_tulwind',
      nameId: 'Dermaga Teluk Tulwind Heights',
      startX: 675,
      startZ: 805,
      dirX: -0.45,
      dirZ: -0.89,
      npcName: 'Hector (Pandu Tulwind)',
    });
  }

  private applyActiveTierVisibility(): void {
    this.sloopVisual.group.visible = this.ownedTier === 'sloop';
    this.caravelVisual.group.visible = this.ownedTier === 'caravel';
  }

  public setOwnedBoatTier(tier: BoatTier): void {
    if (this.ownedTier === tier) return;
    this.ownedTier = tier;
    this.applyActiveTierVisibility();
  }

  public setBoatPosition(x: number, z: number, rotationY = 0): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this.isNavigableWater(x, z, 1.0)) {
      this.boatPos.set(x, WATER_LEVEL, z);
      this.boatRotY = rotationY;
      this.forwardSpeed = 0;
      this.syncBoatTransformImmediate();
    }
  }

  public getDocks(): BoatCoastDock[] {
    return this.docks;
  }

  public setSteeringInput(forward: number, right: number, sprintPressed: boolean): void {
    this.steerForward = forward;
    this.steerRight = right;
    this.steerSprint = sprintPressed;
  }

  public toggleFullSail(): boolean {
    if (!this.isSailing) return false;
    this.mobileFullSailToggle = !this.mobileFullSailToggle;
    if (this.mobileFullSailToggle) {
      soundManager.playBoatFullSail();
    }
    return this.mobileFullSailToggle;
  }

  /** Checks whether world coordinates have enough navigable deep ocean water (prevents beaching). */
  public isNavigableWater(x: number, z: number, extraMargin = 0): boolean {
    if (x < WORLD_BOUNDS.minX + 20 || x > WORLD_BOUNDS.maxX - 20 || z < WORLD_BOUNDS.minZ + 20 || z > WORLD_BOUNDS.maxZ - 20) {
      return false;
    }
    // Keep clear of Sanctuary West Merchant Galleon hull box & piers
    if (x >= -1.8 - extraMargin && x <= 5.4 + extraMargin && z >= 67.0 - extraMargin && z <= 86.8 + extraMargin) {
      return false;
    }
    if (x >= 14.5 - extraMargin && x <= 25.5 + extraMargin && z >= 18.0 - extraMargin && z <= 75.5 + extraMargin) {
      return false;
    }
    if (x >= 22.0 - extraMargin && x <= 38.8 + extraMargin && z >= 65.4 - extraMargin && z <= 70.6 + extraMargin) {
      return false;
    }

    // Check coastal dock plank footprints (oriented OBB check so hull never clips pilings)
    for (let i = 1; i < this.docks.length; i++) {
      const dock = this.docks[i];
      const b = dock.group.userData?.dockBounds as
        | { cx: number; cz: number; dx: number; dz: number; halfW: number; halfL: number }
        | undefined;
      if (b) {
        const relX = x - b.cx;
        const relZ = z - b.cz;
        const along = relX * b.dx + relZ * b.dz;
        const side = relX * -b.dz + relZ * b.dx;
        if (Math.abs(along) < b.halfL + extraMargin + 0.6 && Math.abs(side) < b.halfW + extraMargin + 0.5) {
          return false;
        }
      } else {
        const dx = x - dock.group.position.x;
        const dz = z - dock.group.position.z;
        if (dx * dx + dz * dz < (2.5 + extraMargin) * (2.5 + extraMargin)) {
          return false;
        }
      }
    }

    // Fast path for open far ocean
    if (isFarOcean(x, z)) return true;

    const h = this.getTerrainHeight(x, z);
    return h <= WATER_LEVEL - 0.35;
  }

  private checkHullNavigable(x: number, z: number, rotY: number): boolean {
    const spec = BOAT_SPECS[this.ownedTier];
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    // Sample center, bow tip, bow shoulders, and stern
    return (
      this.isNavigableWater(x, z, 0.3) &&
      this.isNavigableWater(x + fwdX * spec.bowOffset, z + fwdZ * spec.bowOffset, 0.25) &&
      this.isNavigableWater(x + fwdX * (spec.bowOffset * 0.55) + rightX * 0.85, z + fwdZ * (spec.bowOffset * 0.55) + rightZ * 0.85, 0) &&
      this.isNavigableWater(x + fwdX * (spec.bowOffset * 0.55) - rightX * 0.85, z + fwdZ * (spec.bowOffset * 0.55) - rightZ * 0.85, 0) &&
      this.isNavigableWater(x - fwdX * spec.sternOffset, z - fwdZ * spec.sternOffset, 0.2)
    );
  }

  /** Returns prompt & action if player is near boat (within 4.5u) or near a Harbor Master dock NPC. */
  public getNearestInteractable(
    playerPos: THREE.Vector3,
    onOpenDockShop: (dock: BoatCoastDock) => void
  ): { prompt: string; action: () => void; kind: 'board' | 'dismount' | 'dock_npc'; dock?: BoatCoastDock } | null {
    if (this.isSailing) {
      return {
        prompt: '⛵ [E] Turun dari Perahu',
        kind: 'dismount',
        action: () => {},
      };
    }

    const distBoat = Math.hypot(playerPos.x - this.boatPos.x, playerPos.z - this.boatPos.z);
    if (distBoat <= 4.5) {
      const label = this.ownedTier === 'caravel' ? 'Naik Eldoria Caravel' : 'Naik Perahu';
      return {
        prompt: `⛵ [E] ${label}`,
        kind: 'board',
        action: () => {
          this.boardBoat();
        },
      };
    }

    for (let i = 0; i < this.docks.length; i++) {
      const d = this.docks[i];
      const distNpc = Math.hypot(playerPos.x - d.npcPos[0], playerPos.z - d.npcPos[2]);
      if (distNpc <= 4.0) {
        return {
          prompt: `⚓ [E] / [F] Bicara: ${d.npcName}`,
          kind: 'dock_npc',
          dock: d,
          action: () => onOpenDockShop(d),
        };
      }
    }

    return null;
  }

  public boardBoat(): boolean {
    if (this.isSailing) return false;
    this.isSailing = true;
    this.forwardSpeed = 0;
    this.mobileFullSailToggle = false;
    this.wasFullSailLastFrame = false;
    soundManager.playBoatBoard(true);
    return true;
  }

  /**
   * Disembarks cleanly to the nearest dry dock/beach within 6.5m if available,
   * or slips into navigable ocean beside the boat for immediate swimming.
   */
  public dismountBoat(
    getSolidY: (x: number, z: number, curY?: number) => number
  ): { x: number; y: number; z: number; inWater: boolean } {
    this.isSailing = false;
    this.isFullSail = false;
    this.mobileFullSailToggle = false;
    this.wasFullSailLastFrame = false;
    // Gently halt residual momentum when mooring/disembarking
    this.forwardSpeed = 0;

    soundManager.playBoatBoard(false);

    // 1. Scan 16 directions at radii 2.2m..6.2m for elevated dock deck or dry shoreline
    let bestLand: { x: number; y: number; z: number; score: number } | null = null;
    const radii = [2.4, 3.6, 5.0, 6.2];
    for (const r of radii) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const cx = this.boatPos.x + Math.cos(ang) * r;
        const cz = this.boatPos.z + Math.sin(ang) * r;
        const solidY = getSolidY(cx, cz, this.boatPos.y + 2.0);
        const terrY = this.getTerrainHeight(cx, cz);
        // Valid dry landing: dock planks (>= WATER_LEVEL + 0.45) or shoreline dry land (>= WATER_LEVEL + 0.15)
        if (solidY >= WATER_LEVEL + 0.25 && terrY < WATER_LEVEL + 5.0) {
          const score = r - (solidY > terrY + 0.35 ? 1.8 : 0); // strongly prefer wooden dock planks!
          if (!bestLand || score < bestLand.score) {
            bestLand = { x: cx, y: solidY, z: cz, score };
          }
        }
      }
    }

    if (bestLand) {
      return { x: bestLand.x, y: bestLand.y, z: bestLand.z, inWater: false };
    }

    // 2. Otherwise step off the port/starboard side directly into ocean surface for swimming
    const sideAngle = this.boatRotY + Math.PI * 0.5;
    const wx = this.boatPos.x + Math.sin(sideAngle) * 2.4;
    const wz = this.boatPos.z + Math.cos(sideAngle) * 2.4;
    return { x: wx, y: WATER_LEVEL - 0.35, z: wz, inWater: true };
  }

  public recallBoatToDock(dockId: string): BoatCoastDock | null {
    const dock = this.docks.find((d) => d.id === dockId) ?? this.docks[0];
    if (!dock) return null;
    this.isSailing = false;
    this.forwardSpeed = 0;
    this.boatPos.set(dock.moorX, WATER_LEVEL, dock.moorZ);
    this.boatRotY = dock.moorRotY;
    this.syncBoatTransformImmediate();
    soundManager.playBoatBoard(true);
    return dock;
  }

  public upgradeToCaravel(): boolean {
    if (this.ownedTier === 'caravel') return false;
    this.ownedTier = 'caravel';
    this.applyActiveTierVisibility();
    soundManager.playBoatFullSail();
    return true;
  }

  public resetToStarter(): void {
    this.isSailing = false;
    this.forwardSpeed = 0;
    this.currentRoll = 0;
    this.currentPitch = 0;
    this.isFullSail = false;
    this.mobileFullSailToggle = false;
    this.wasFullSailLastFrame = false;
    this.ownedTier = 'sloop';
    this.applyActiveTierVisibility();
    for (let i = 0; i < this.wakePool.length; i++) {
      this.wakePool[i].active = false;
      this.wakePool[i].mesh.visible = false;
    }
    const sanctuary = this.docks[0];
    this.boatPos.set(sanctuary?.moorX ?? 34.5, WATER_LEVEL, sanctuary?.moorZ ?? 75.5);
    this.boatRotY = sanctuary?.moorRotY ?? Math.PI * 0.85;
    this.syncBoatTransformImmediate();
  }

  /** Computes world position & facing rotation for rider on helm deck. */
  public getSeatWorldTransform(): { x: number; y: number; z: number; rotationY: number } {
    const spec = BOAT_SPECS[this.ownedTier];
    const [sx, sy, sz] = spec.seatOffset;
    const v = new THREE.Vector3(sx, sy, sz);
    v.applyEuler(this.boatRoot.rotation);
    return {
      x: this.boatRoot.position.x + v.x,
      y: this.boatRoot.position.y + v.y,
      z: this.boatRoot.position.z + v.z,
      rotationY: this.boatRotY,
    };
  }

  private syncBoatTransformImmediate(): void {
    this.boatRoot.position.copy(this.boatPos);
    this.boatRoot.rotation.set(this.currentPitch, this.boatRotY, this.currentRoll, 'YXZ');
  }

  private spawnWakeFoam(): void {
    const slot = this.wakePool[this.wakeCursor];
    this.wakeCursor = (this.wakeCursor + 1) % this.wakePool.length;
    const spec = BOAT_SPECS[this.ownedTier];
    const fwdX = Math.sin(this.boatRotY);
    const fwdZ = Math.cos(this.boatRotY);
    const wakeX = this.boatPos.x - fwdX * (spec.sternOffset * 0.92);
    const wakeZ = this.boatPos.z - fwdZ * (spec.sternOffset * 0.92);

    slot.active = true;
    slot.age = 0;
    slot.maxAge = this.isFullSail ? 1.15 : 0.90;
    slot.baseScale = this.ownedTier === 'caravel' ? 1.15 : 0.92;
    slot.driftX = -fwdX * 0.9;
    slot.driftZ = -fwdZ * 0.9;
    slot.mesh.position.set(wakeX, WATER_LEVEL + 0.045, wakeZ);
    slot.mesh.rotation.y = this.boatRotY;
    slot.mesh.scale.set(slot.baseScale, 1, slot.baseScale * 1.35);
    slot.mat.opacity = this.isFullSail ? 0.62 : 0.44;
    slot.mesh.visible = true;
  }

  public update(
    delta: number,
    elapsedTime: number,
    currentStamina: number,
    onDrainStamina?: (amount: number) => void
  ): void {
    this.elapsedTime = elapsedTime;
    const spec = BOAT_SPECS[this.ownedTier];
    const waterTier = this.getWaterQuality();

    if (this.isSailing) {
      const wantsFullSail = (this.steerSprint || this.mobileFullSailToggle) && this.steerForward > 0.1;
      if (wantsFullSail && currentStamina > 0.5) {
        this.isFullSail = true;
        if (!this.wasFullSailLastFrame) {
          soundManager.playBoatFullSail();
        }
        onDrainStamina?.(delta * 6.5);
      } else {
        this.isFullSail = false;
        if (this.mobileFullSailToggle && currentStamina <= 0.5) {
          this.mobileFullSailToggle = false;
        }
      }
      this.wasFullSailLastFrame = this.isFullSail;

      const maxFwd = this.isFullSail ? spec.fullSailSpeed : spec.cruiseSpeed;
      if (this.steerForward > 0.08) {
        this.forwardSpeed = THREE.MathUtils.lerp(
          this.forwardSpeed,
          maxFwd * Math.min(1, this.steerForward),
          Math.min(1, delta * (this.isFullSail ? 2.4 : 1.9))
        );
      } else if (this.steerForward < -0.08) {
        const brakeTarget = this.forwardSpeed > 1.0 ? 0 : -spec.reverseSpeed * Math.min(1, -this.steerForward);
        this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, brakeTarget, Math.min(1, delta * 3.0));
      } else {
        // Authentic oceanic water inertia & viscous drag
        this.forwardSpeed *= Math.exp(-1.15 * delta);
        if (Math.abs(this.forwardSpeed) < 0.05) this.forwardSpeed = 0;
      }

      // Smooth steering & realistic hull banking roll into turns
      const steerFactor = 0.45 + 0.55 * Math.min(1, Math.abs(this.forwardSpeed) / 6.0);
      if (Math.abs(this.steerRight) > 0.08) {
        const yawDir = this.forwardSpeed < -0.4 ? 1 : -1;
        this.boatRotY += yawDir * this.steerRight * spec.turnRate * steerFactor * delta;
      }
      const targetRoll = THREE.MathUtils.clamp(
        this.steerRight * (Math.abs(this.forwardSpeed) / spec.cruiseSpeed) * 0.095,
        -0.11,
        0.11
      );
      this.currentRoll = THREE.MathUtils.lerp(this.currentRoll, targetRoll, Math.min(1, delta * 5.0));

      // Integrate hull displacement with shoreline collision & tangential slide
      if (Math.abs(this.forwardSpeed) > 0.01) {
        const fwdX = Math.sin(this.boatRotY);
        const fwdZ = Math.cos(this.boatRotY);
        const nextX = this.boatPos.x + fwdX * this.forwardSpeed * delta;
        const nextZ = this.boatPos.z + fwdZ * this.forwardSpeed * delta;

        if (this.checkHullNavigable(nextX, nextZ, this.boatRotY)) {
          this.boatPos.x = nextX;
          this.boatPos.z = nextZ;
        } else if (this.checkHullNavigable(nextX, this.boatPos.z, this.boatRotY)) {
          this.boatPos.x = nextX;
          this.forwardSpeed *= 0.72;
        } else if (this.checkHullNavigable(this.boatPos.x, nextZ, this.boatRotY)) {
          this.boatPos.z = nextZ;
          this.forwardSpeed *= 0.72;
        } else {
          // Smooth coastal stop (prevents climbing land or sticking)
          this.forwardSpeed *= 0.25;
        }
      }

      // Werner Pass Whirlpool mild swirl & pull current (escapes easily at cruise speed)
      const wDx = this.boatPos.x - WERNER_PASS_ANCHOR.x;
      const wDz = this.boatPos.z - WERNER_PASS_ANCHOR.z;
      const wDist = Math.hypot(wDx, wDz);
      if (wDist > 3.5 && wDist < WERNER_PASS_ANCHOR.pullRadius) {
        const pullStrength = 1 - wDist / WERNER_PASS_ANCHOR.pullRadius;
        const invD = 1 / wDist;
        const rx = wDx * invD;
        const rz = wDz * invD;
        // Clockwise tangential current (-rz, rx) + gentle radial pull toward center
        const tangentMag = WERNER_PASS_ANCHOR.angularSpeed * 5.2 * pullStrength * delta;
        const radialMag = WERNER_PASS_ANCHOR.radialPull * pullStrength * delta;
        const driftX = -rz * tangentMag - rx * radialMag;
        const driftZ = rx * tangentMag - rz * radialMag;
        const candX = this.boatPos.x + driftX;
        const candZ = this.boatPos.z + driftZ;
        if (this.checkHullNavigable(candX, candZ, this.boatRotY)) {
          this.boatPos.x = candX;
          this.boatPos.z = candZ;
        }
        this.boatRotY += 0.24 * pullStrength * delta;
      }

      // Dynamic rudder & wheel animation
      const rudderAngle = THREE.MathUtils.clamp(-this.steerRight * 0.48, -0.5, 0.5);
      if (this.ownedTier === 'sloop') {
        this.sloopVisual.rudder.rotation.y = THREE.MathUtils.lerp(this.sloopVisual.rudder.rotation.y, rudderAngle, Math.min(1, delta * 8));
      } else {
        this.caravelVisual.rudder.rotation.y = THREE.MathUtils.lerp(this.caravelVisual.rudder.rotation.y, rudderAngle, Math.min(1, delta * 8));
        this.caravelVisual.wheel.rotation.z -= this.steerRight * delta * 3.8;
      }
    } else {
      this.isFullSail = false;
      this.forwardSpeed *= Math.exp(-2.4 * delta);
      if (Math.abs(this.forwardSpeed) < 0.03) this.forwardSpeed = 0;
      this.currentRoll = THREE.MathUtils.lerp(this.currentRoll, Math.sin(elapsedTime * 1.3) * 0.025, Math.min(1, delta * 3.0));
    }

    // Ocean wave bobbing & bow pitch
    const waveH =
      waterTier === 'low'
        ? Math.sin(elapsedTime * 1.6 + this.boatPos.x * 0.06) * 0.09
        : computeRawOceanWave(this.boatPos.x, this.boatPos.z, elapsedTime, waterTier) * 0.65;
    this.boatPos.y = WATER_LEVEL + waveH;

    const speedPitch = -Math.min(0.065, Math.max(-0.02, this.forwardSpeed * 0.0028));
    const wavePitch = Math.cos(elapsedTime * 1.45 + this.boatPos.z * 0.05) * 0.022;
    this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, speedPitch + wavePitch, Math.min(1, delta * 4.5));

    this.boatRoot.position.copy(this.boatPos);
    this.boatRoot.rotation.set(this.currentPitch, this.boatRotY, this.currentRoll, 'YXZ');

    // Sail billowing wind pulse & Caravel masthead pennant flutter
    const activeSails = this.ownedTier === 'sloop' ? this.sloopVisual.sails : this.caravelVisual.sails;
    const sailStretchZ = this.isFullSail ? 1.32 : Math.abs(this.forwardSpeed) > 1.5 ? 1.12 : 0.85;
    const sailPulse = sailStretchZ + Math.sin(elapsedTime * (this.isFullSail ? 5.2 : 2.3)) * 0.06;
    for (let i = 0; i < activeSails.length; i++) {
      activeSails[i].scale.z = THREE.MathUtils.lerp(activeSails[i].scale.z, sailPulse, Math.min(1, delta * 6.0));
    }
    if (this.ownedTier === 'caravel') {
      this.caravelVisual.pennant.rotation.y = Math.sin(elapsedTime * (this.isFullSail ? 8.5 : 4.2)) * 0.24;
    }

    // Idle gentle Harbor Master NPC sway
    for (let i = 0; i < this.docks.length; i++) {
      this.docks[i].npcGroup.rotation.z = Math.sin(elapsedTime * 1.6 + i) * 0.025;
    }

    // Update Wake Foam Object Pool (zero allocation!)
    const absSpeed = Math.abs(this.forwardSpeed);
    if (absSpeed > 1.4) {
      this.wakeSpawnTimer -= delta;
      if (this.wakeSpawnTimer <= 0) {
        this.wakeSpawnTimer = this.isFullSail ? 0.11 : 0.18;
        this.spawnWakeFoam();
      }
      this.wakePulseAccum += delta;
    }

    for (let i = 0; i < this.wakePool.length; i++) {
      const slot = this.wakePool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const p = slot.age / slot.maxAge;
      const expand = slot.baseScale * (1.0 + p * 1.85);
      slot.mesh.position.x += slot.driftX * delta;
      slot.mesh.position.z += slot.driftZ * delta;
      slot.mesh.scale.set(expand, 1.0, expand * 1.35);
      slot.mat.opacity = (1 - p) * (1 - p) * 0.52;
    }
  }

  public getCameraExtraZoom(): number {
    if (!this.isSailing) return 0;
    return BOAT_SPECS[this.ownedTier].cameraZoomExtra;
  }

  public getHudState(): BoatHudState {
    const spec = BOAT_SPECS[this.ownedTier];
    const maxKnots = Math.round(spec.fullSailSpeed * 1.35);
    const knots = Math.round(Math.abs(this.forwardSpeed) * 1.35 * 10) / 10;
    let nearestHarborName: string | null = null;
    for (let i = 0; i < this.docks.length; i++) {
      const d = this.docks[i];
      if (Math.hypot(this.boatPos.x - d.moorX, this.boatPos.z - d.moorZ) <= 22) {
        nearestHarborName = d.nameId;
        break;
      }
    }
    return {
      isSailing: this.isSailing,
      boatTier: this.ownedTier,
      boatName: spec.nameId,
      speedKnots: knots,
      maxSpeedKnots: maxKnots,
      speedRatio: THREE.MathUtils.clamp(Math.abs(this.forwardSpeed) / spec.fullSailSpeed, 0, 1),
      isFullSail: this.isFullSail,
      canDisembark: Math.abs(this.forwardSpeed) <= 5.5,
      nearestHarborName,
      boatPos: {
        x: Math.round(this.boatPos.x * 10) / 10,
        z: Math.round(this.boatPos.z * 10) / 10,
        rotationY: this.boatRotY,
      },
    };
  }

  public getMapMarker(): MapMarker {
    return {
      id: 'player_boat',
      title: `${BOAT_SPECS[this.ownedTier].nameId} (Kapalmu)`,
      type: 'boat',
      x: this.boatPos.x,
      z: this.boatPos.z,
      icon: '⛵',
      color: this.ownedTier === 'caravel' ? '#38bdf8' : '#fbbf24',
      description: 'Lokasi perahu tertambat — dekati lalu tekan [E] untuk berlayar',
    };
  }

  public dispose(): void {
    this.scene.remove(this.boatRoot);
    for (let i = 0; i < this.wakePool.length; i++) {
      this.scene.remove(this.wakePool[i].mesh);
      this.wakePool[i].mat.dispose();
    }
    this.wakePool = [];
  }
}
