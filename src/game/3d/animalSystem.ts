import * as THREE from 'three';
import { Item } from '../../types/game';
import { WATER_LEVEL, getBiomeAt, isMainContinentLand } from './worldData';
import { COOKING_INGREDIENTS, MATERIAL_CATALOG } from '../data';
import { soundManager } from '../audio';

export type AnimalSpecies =
  | 'cow'
  | 'sheep'
  | 'chicken'
  | 'deer'
  | 'rabbit'
  | 'boar'
  | 'fish_school'
  | 'sea_turtle'
  | 'dolphin'
  | 'seagull'
  | 'eagle'
  | 'camel'
  | 'snow_fox';

export type AnimalCategory = 'livestock' | 'huntable' | 'marine' | 'sky' | 'exotic';

export interface HuntingRewardPayload {
  animalNameId: string;
  species: AnimalSpecies;
  exp: number;
  gold: number;
  items: Item[];
  position: THREE.Vector3;
}

export interface PetRewardPayload {
  animalNameId: string;
  species: AnimalSpecies;
  giftItem: Item | null;
  message: string;
  position: THREE.Vector3;
}

export interface AnimalSystemCallbacks {
  onHuntingReward: (reward: HuntingRewardPayload) => void;
  onPetLivestock: (reward: PetRewardPayload) => void;
  onAnimalHitVfx: (position: THREE.Vector3, damage: number, isCrit: boolean, killed: boolean) => void;
  onWildBoarAttackPlayer: (damage: number, attackerName: string) => void;
}

export interface AnimalSystemOptions {
  scene: THREE.Scene;
  parentGroup: THREE.Group;
  getTerrainHeight: (x: number, z: number) => number;
  callbacks: AnimalSystemCallbacks;
}

interface AnimalParts {
  torsoCastShadow?: THREE.Object3D | null;
  head?: THREE.Object3D | null;
  frontLeftLeg?: THREE.Object3D | null;
  frontRightLeg?: THREE.Object3D | null;
  backLeftLeg?: THREE.Object3D | null;
  backRightLeg?: THREE.Object3D | null;
  leftWing?: THREE.Object3D | null;
  rightWing?: THREE.Object3D | null;
  tail?: THREE.Object3D | null;
  fishMembers?: { root: THREE.Object3D; tail: THREE.Object3D; radius: number; speed: number; angleOffset: number; yOffset: number }[];
}

interface AnimalInstance {
  id: string;
  species: AnimalSpecies;
  nameId: string;
  category: AnimalCategory;
  habitat: 'land' | 'water' | 'sky';
  peaceful: boolean;
  huntable: boolean;
  supportsShadow: boolean;
  petGiftKey?: string;
  root: THREE.Group;
  parts: AnimalParts;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  rotY: number;
  maxHp: number;
  hp: number;
  attackDamage: number;
  walkSpeed: number;
  fleeSpeed: number;
  wanderRadius: number;
  hitRadius: number;
  hitHeight: number;
  // Runtime AI state
  tickOffset: number;
  aiMode: 'idle' | 'wander' | 'graze' | 'flee' | 'hostile' | 'swim' | 'leap' | 'fly' | 'dying' | 'dead';
  modeTimer: number;
  targetX: number;
  targetZ: number;
  animPhase: number;
  petBounceTimer: number;
  petCooldown: number;
  woundedTimer: number;
  attackCooldown: number;
  respawnTimer: number;
  deathAnimTimer: number;
  // Marine / sky special state
  leapCooldown: number;
  leapDuration: number;
  leapElapsed: number;
  orbitAngle: number;
  orbitRadius: number;
  orbitAltitude: number;
}

interface HpBarSlot {
  active: boolean;
  group: THREE.Group;
  fillMesh: THREE.Mesh;
}

interface HeartSlot {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  driftX: number;
  driftZ: number;
}

interface SplashSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
}

/** Shared geometry + color-keyed LambertMaterial bank (0 duplicate materials per animal). */
class AnimalAssetBank {
  private materials: Map<number, THREE.MeshLambertMaterial> = new Map();
  private geometries: THREE.BufferGeometry[] = [];
  public readonly unitBox: THREE.BoxGeometry;
  public readonly unitCylinder: THREE.CylinderGeometry;
  public readonly unitCone: THREE.ConeGeometry;
  public readonly unitSphere: THREE.SphereGeometry;

  constructor() {
    this.unitBox = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    this.unitCylinder = this.trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 6));
    this.unitCone = this.trackGeo(new THREE.ConeGeometry(0.5, 1, 5));
    this.unitSphere = this.trackGeo(new THREE.SphereGeometry(0.5, 7, 5));
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  public getMat(hex: number): THREE.MeshLambertMaterial {
    let mat = this.materials.get(hex);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
      this.materials.set(hex, mat);
    }
    return mat;
  }

  public makeBox(
    sx: number,
    sy: number,
    sz: number,
    hex: number,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitBox, this.getMat(hex));
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  public makeCone(rBottom: number, h: number, hex: number, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.unitCone, this.getMat(hex));
    m.scale.set(rBottom * 2, h, rBottom * 2);
    m.position.set(px, py, pz);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  public makeSphere(r: number, hex: number, sx = 1, sy = 1, sz = 1, px = 0, py = 0, pz = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.unitSphere, this.getMat(hex));
    m.scale.set(r * 2 * sx, r * 2 * sy, r * 2 * sz);
    m.position.set(px, py, pz);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries = [];
    this.materials.clear();
  }
}

const DAILY_PET_STORAGE_PREFIX = 'eldoria_daily_pet_gift_v1_';

export class AnimalSystem {
  private readonly scene: THREE.Scene;
  private readonly parentGroup: THREE.Group;
  private readonly rootGroup: THREE.Group;
  private readonly getTerrainHeight: (x: number, z: number) => number;
  private readonly callbacks: AnimalSystemCallbacks;
  private readonly bank: AnimalAssetBank;

  private readonly animals: AnimalInstance[] = [];
  private readonly hpBarPool: HpBarSlot[] = [];
  private readonly heartPool: HeartSlot[] = [];
  private readonly splashPool: SplashSlot[] = [];

  private readonly hpBgGeo: THREE.PlaneGeometry;
  private readonly hpFillGeo: THREE.PlaneGeometry;
  private readonly hpBgMat: THREE.MeshBasicMaterial;
  private readonly hpFillMat: THREE.MeshBasicMaterial;
  private readonly heartGeo: THREE.OctahedronGeometry;
  private readonly heartMat: THREE.MeshBasicMaterial;
  private readonly splashGeo: THREE.RingGeometry;

  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchToTarget = new THREE.Vector3();
  private readonly scratchPos = new THREE.Vector3();
  private frameTick = 0;

  constructor(options: AnimalSystemOptions) {
    this.scene = options.scene;
    this.parentGroup = options.parentGroup;
    this.getTerrainHeight = options.getTerrainHeight;
    this.callbacks = options.callbacks;
    this.bank = new AnimalAssetBank();

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'WildlifeEcosystemRoot';
    this.parentGroup.add(this.rootGroup);

    // Lightweight pooled Mini HP Bars (only active on wounded game)
    this.hpBgGeo = new THREE.PlaneGeometry(1.15, 0.14);
    this.hpFillGeo = new THREE.PlaneGeometry(1.08, 0.09);
    this.hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
    this.hpFillMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      g.visible = false;
      const bg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat);
      const fill = new THREE.Mesh(this.hpFillGeo, this.hpFillMat);
      fill.position.z = 0.01;
      g.add(bg, fill);
      this.rootGroup.add(g);
      this.hpBarPool.push({ active: false, group: g, fillMesh: fill });
    }

    // 16-slot Pooled Love Hearts when petting farm animals (0 allocation!)
    this.heartGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.heartMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(this.heartGeo, this.heartMat);
      mesh.visible = false;
      this.rootGroup.add(mesh);
      this.heartPool.push({ active: false, mesh, age: 0, driftX: 0, driftZ: 0 });
    }

    // 10-slot Pooled White Water Splash Rings for Dolphin jumps
    this.splashGeo = new THREE.RingGeometry(0.55, 1.0, 12);
    this.splashGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.splashGeo, mat);
      mesh.visible = false;
      this.rootGroup.add(mesh);
      this.splashPool.push({ active: false, mesh, mat, age: 0 });
    }

    this.populateWorldEcosystem();
  }

  // ============================================================================
  // LOW-POLY 3D PROCEDURAL ANIMAL MODELS (Shared Geometries & Materials)
  // ============================================================================
  private buildCowModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    const body = this.bank.makeBox(0.95, 0.85, 1.65, 0xf8fafc, 0, 1.05, 0);
    body.castShadow = true;
    parts.torsoCastShadow = body;
    group.add(body);

    // Dairy spots
    group.add(this.bank.makeBox(0.98, 0.42, 0.55, 0x1e293b, 0, 1.15, -0.25));
    group.add(this.bank.makeBox(0.98, 0.34, 0.36, 0x1e293b, 0, 1.02, 0.48));
    // Pink udder
    group.add(this.bank.makeBox(0.45, 0.22, 0.44, 0xfbcfe8, 0, 0.58, -0.35));

    // Neck & Head pivot
    const head = new THREE.Group();
    head.position.set(0, 1.25, 0.85);
    head.add(this.bank.makeBox(0.62, 0.58, 0.62, 0xf8fafc, 0, 0.08, 0.24));
    head.add(this.bank.makeBox(0.64, 0.24, 0.22, 0x1e293b, 0, 0.22, 0.15));
    head.add(this.bank.makeBox(0.56, 0.28, 0.24, 0xfda4af, 0, -0.10, 0.56));
    // Eyes
    head.add(this.bank.makeBox(0.08, 0.08, 0.08, 0x0f172a, -0.26, 0.16, 0.54));
    head.add(this.bank.makeBox(0.08, 0.08, 0.08, 0x0f172a, 0.26, 0.16, 0.54));
    // Ears & Curved Horns
    head.add(this.bank.makeBox(0.24, 0.12, 0.12, 0x1e293b, -0.38, 0.18, 0.18, 0, 0, -0.2));
    head.add(this.bank.makeBox(0.24, 0.12, 0.12, 0x1e293b, 0.38, 0.18, 0.18, 0, 0, 0.2));
    head.add(this.bank.makeCone(0.08, 0.28, 0xfef3c7, -0.24, 0.42, 0.18, 0.2, 0, 0.42));
    head.add(this.bank.makeCone(0.08, 0.28, 0xfef3c7, 0.24, 0.42, 0.18, 0.2, 0, -0.42));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.65, z);
      p.add(this.bank.makeBox(0.22, 0.56, 0.22, 0xf1f5f9, 0, -0.28, 0));
      p.add(this.bank.makeBox(0.23, 0.14, 0.23, 0x334155, 0, -0.58, 0));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.30, 0.58);
    parts.frontRightLeg = addLeg(0.30, 0.58);
    parts.backLeftLeg = addLeg(-0.30, -0.58);
    parts.backRightLeg = addLeg(0.30, -0.58);

    const tail = new THREE.Group();
    tail.position.set(0, 1.25, -0.82);
    tail.add(this.bank.makeBox(0.08, 0.52, 0.08, 0x1e293b, 0, -0.24, -0.04));
    group.add(tail);
    parts.tail = tail;

    return { group, parts };
  }

  private buildSheepModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    // Fluffy cloud wool fleece
    group.add(this.bank.makeBox(0.86, 0.76, 1.08, 0xfefce8, 0, 0.78, 0));
    group.add(this.bank.makeBox(0.96, 0.58, 0.82, 0xfef9c3, 0, 0.82, 0.04));

    const head = new THREE.Group();
    head.position.set(0, 0.92, 0.54);
    head.add(this.bank.makeBox(0.42, 0.42, 0.48, 0x334155, 0, 0, 0.18));
    head.add(this.bank.makeBox(0.38, 0.20, 0.32, 0xfefce8, 0, 0.22, 0.14)); // wool tuft
    head.add(this.bank.makeBox(0.07, 0.07, 0.07, 0xffffff, -0.17, 0.05, 0.41));
    head.add(this.bank.makeBox(0.07, 0.07, 0.07, 0xffffff, 0.17, 0.05, 0.41));
    head.add(this.bank.makeBox(0.16, 0.10, 0.14, 0x334155, -0.26, 0.04, 0.12, 0, 0, -0.25));
    head.add(this.bank.makeBox(0.16, 0.10, 0.14, 0x334155, 0.26, 0.04, 0.12, 0, 0, 0.25));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.45, z);
      p.add(this.bank.makeBox(0.15, 0.45, 0.15, 0x334155, 0, -0.22, 0));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.24, 0.34);
    parts.frontRightLeg = addLeg(0.24, 0.34);
    parts.backLeftLeg = addLeg(-0.24, -0.34);
    parts.backRightLeg = addLeg(0.24, -0.34);

    return { group, parts };
  }

  private buildChickenModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    group.add(this.bank.makeBox(0.36, 0.34, 0.46, 0xffffff, 0, 0.34, 0));
    group.add(this.bank.makeBox(0.22, 0.22, 0.20, 0xf1f5f9, 0, 0.42, -0.26, -0.45, 0, 0)); // tail

    const head = new THREE.Group();
    head.position.set(0, 0.52, 0.18);
    head.add(this.bank.makeBox(0.22, 0.24, 0.22, 0xffffff, 0, 0.06, 0.06));
    head.add(this.bank.makeBox(0.08, 0.10, 0.14, 0xef4444, 0, 0.20, 0.07)); // red comb
    head.add(this.bank.makeBox(0.08, 0.07, 0.12, 0xf59e0b, 0, 0.04, 0.20)); // orange beak
    head.add(this.bank.makeBox(0.05, 0.08, 0.06, 0xef4444, 0, -0.03, 0.17)); // wattle
    head.add(this.bank.makeBox(0.04, 0.04, 0.04, 0x0f172a, -0.10, 0.08, 0.12));
    head.add(this.bank.makeBox(0.04, 0.04, 0.04, 0x0f172a, 0.10, 0.08, 0.12));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.18, 0);
      p.add(this.bank.makeBox(0.05, 0.18, 0.05, 0xf59e0b, 0, -0.09, 0));
      p.add(this.bank.makeBox(0.11, 0.03, 0.14, 0xf59e0b, 0, -0.17, 0.03));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.10);
    parts.frontRightLeg = addLeg(0.10);

    return { group, parts };
  }

  private buildDeerModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    const body = this.bank.makeBox(0.64, 0.66, 1.42, 0xb45309, 0, 1.12, 0);
    body.castShadow = true;
    parts.torsoCastShadow = body;
    group.add(body);
    // Cream underbelly & white tail spot
    group.add(this.bank.makeBox(0.56, 0.22, 1.24, 0xfef3c7, 0, 0.84, 0));
    group.add(this.bank.makeBox(0.28, 0.24, 0.16, 0xf8fafc, 0, 1.22, -0.74));

    const head = new THREE.Group();
    head.position.set(0, 1.42, 0.62);
    // Graceful neck + head
    head.add(this.bank.makeBox(0.32, 0.56, 0.34, 0xb45309, 0, 0.18, 0.08, 0.32, 0, 0));
    head.add(this.bank.makeBox(0.38, 0.34, 0.52, 0xc27029, 0, 0.45, 0.26));
    head.add(this.bank.makeBox(0.22, 0.18, 0.24, 0x451a03, 0, 0.39, 0.54)); // nose
    head.add(this.bank.makeBox(0.06, 0.06, 0.06, 0x0f172a, -0.18, 0.48, 0.36));
    head.add(this.bank.makeBox(0.06, 0.06, 0.06, 0x0f172a, 0.18, 0.48, 0.36));
    // Branching antlers
    head.add(this.bank.makeBox(0.07, 0.48, 0.07, 0x78350f, -0.14, 0.78, 0.14, -0.18, 0, 0.25));
    head.add(this.bank.makeBox(0.06, 0.24, 0.06, 0x78350f, -0.26, 0.86, 0.24, 0.25, 0, 0.65));
    head.add(this.bank.makeBox(0.07, 0.48, 0.07, 0x78350f, 0.14, 0.78, 0.14, -0.18, 0, -0.25));
    head.add(this.bank.makeBox(0.06, 0.24, 0.06, 0x78350f, 0.26, 0.86, 0.24, 0.25, 0, -0.65));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.82, z);
      p.add(this.bank.makeBox(0.14, 0.82, 0.14, 0x92400e, 0, -0.41, 0));
      p.add(this.bank.makeBox(0.15, 0.10, 0.16, 0x1c1917, 0, -0.78, 0));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.20, 0.50);
    parts.frontRightLeg = addLeg(0.20, 0.50);
    parts.backLeftLeg = addLeg(-0.20, -0.50);
    parts.backRightLeg = addLeg(0.20, -0.50);

    return { group, parts };
  }

  private buildRabbitModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    group.add(this.bank.makeBox(0.34, 0.30, 0.48, 0xe7e5e4, 0, 0.24, 0));
    group.add(this.bank.makeBox(0.16, 0.16, 0.16, 0xffffff, 0, 0.24, -0.28)); // fluffy tail

    const head = new THREE.Group();
    head.position.set(0, 0.38, 0.24);
    head.add(this.bank.makeBox(0.26, 0.24, 0.26, 0xf5f5f4, 0, 0.04, 0.04));
    head.add(this.bank.makeBox(0.08, 0.06, 0.06, 0xfda4af, 0, 0.01, 0.18)); // pink nose
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, -0.11, 0.06, 0.12));
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, 0.11, 0.06, 0.12));
    // Long rabbit ears
    head.add(this.bank.makeBox(0.07, 0.28, 0.06, 0xd6d3d1, -0.08, 0.26, -0.02, -0.15, 0, 0.12));
    head.add(this.bank.makeBox(0.07, 0.28, 0.06, 0xd6d3d1, 0.08, 0.26, -0.02, -0.15, 0, -0.12));
    group.add(head);
    parts.head = head;

    const addBackFoot = (x: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.12, -0.12);
      p.add(this.bank.makeBox(0.11, 0.12, 0.22, 0xd6d3d1, 0, -0.06, 0.05));
      group.add(p);
      return p;
    };
    parts.backLeftLeg = addBackFoot(-0.15);
    parts.backRightLeg = addBackFoot(0.15);

    return { group, parts };
  }

  private buildBoarModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    group.add(this.bank.makeBox(0.76, 0.68, 1.24, 0x573b26, 0, 0.68, 0));
    group.add(this.bank.makeBox(0.24, 0.18, 0.96, 0x3b2618, 0, 1.06, -0.02)); // dorsal bristle ridge

    const head = new THREE.Group();
    head.position.set(0, 0.68, 0.62);
    head.add(this.bank.makeBox(0.62, 0.56, 0.54, 0x573b26, 0, 0, 0.18));
    head.add(this.bank.makeBox(0.36, 0.24, 0.22, 0xd9a08b, 0, -0.10, 0.48)); // snout
    // White curved tusks
    head.add(this.bank.makeCone(0.05, 0.26, 0xfef3c7, -0.22, -0.08, 0.48, 0.65, 0, 0.35));
    head.add(this.bank.makeCone(0.05, 0.26, 0xfef3c7, 0.22, -0.08, 0.48, 0.65, 0, -0.35));
    head.add(this.bank.makeBox(0.07, 0.07, 0.07, 0xdc2626, -0.24, 0.10, 0.41));
    head.add(this.bank.makeBox(0.07, 0.07, 0.07, 0xdc2626, 0.24, 0.10, 0.41));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.38, z);
      p.add(this.bank.makeBox(0.18, 0.38, 0.18, 0x3b2618, 0, -0.19, 0));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.24, 0.40);
    parts.frontRightLeg = addLeg(0.24, 0.40);
    parts.backLeftLeg = addLeg(-0.24, -0.40);
    parts.backRightLeg = addLeg(0.24, -0.40);

    return { group, parts };
  }

  private buildCamelModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    const body = this.bank.makeBox(0.86, 0.84, 1.72, 0xd99b52, 0, 1.50, 0);
    body.castShadow = true;
    parts.torsoCastShadow = body;
    group.add(body);
    // Signature desert hump + decorative saddle cloth
    group.add(this.bank.makeCone(0.45, 0.66, 0xc9873c, 0, 2.15, -0.05));
    group.add(this.bank.makeBox(0.92, 0.26, 0.72, 0xb91c1c, 0, 1.84, -0.04));

    const head = new THREE.Group();
    head.position.set(0, 1.56, 0.85);
    head.add(this.bank.makeBox(0.32, 0.92, 0.34, 0xd99b52, 0, 0.34, 0.14, 0.36, 0, 0));
    head.add(this.bank.makeBox(0.36, 0.34, 0.60, 0xe2a85f, 0, 0.78, 0.46));
    head.add(this.bank.makeBox(0.06, 0.06, 0.06, 0x0f172a, -0.18, 0.84, 0.54));
    head.add(this.bank.makeBox(0.06, 0.06, 0.06, 0x0f172a, 0.18, 0.84, 0.54));
    group.add(head);
    parts.head = head;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 1.12, z);
      p.add(this.bank.makeBox(0.20, 1.12, 0.20, 0xc9873c, 0, -0.56, 0));
      p.add(this.bank.makeBox(0.25, 0.12, 0.26, 0x92400e, 0, -1.06, 0.02));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.28, 0.62);
    parts.frontRightLeg = addLeg(0.28, 0.62);
    parts.backLeftLeg = addLeg(-0.28, -0.62);
    parts.backRightLeg = addLeg(0.28, -0.62);

    return { group, parts };
  }

  private buildSnowFoxModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    group.add(this.bank.makeBox(0.42, 0.38, 0.86, 0xf8fafc, 0, 0.48, 0));
    const head = new THREE.Group();
    head.position.set(0, 0.60, 0.44);
    head.add(this.bank.makeBox(0.34, 0.28, 0.34, 0xf8fafc, 0, 0.04, 0.10));
    head.add(this.bank.makeBox(0.18, 0.14, 0.24, 0xe2e8f0, 0, -0.02, 0.30)); // muzzle
    head.add(this.bank.makeBox(0.06, 0.06, 0.06, 0x0f172a, 0, 0.01, 0.42)); // nose
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, -0.14, 0.07, 0.22));
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, 0.14, 0.07, 0.22));
    head.add(this.bank.makeCone(0.08, 0.18, 0xcbd5e1, -0.11, 0.24, 0.05));
    head.add(this.bank.makeCone(0.08, 0.18, 0xcbd5e1, 0.11, 0.24, 0.05));
    group.add(head);
    parts.head = head;

    const tail = new THREE.Group();
    tail.position.set(0, 0.56, -0.44);
    tail.add(this.bank.makeBox(0.22, 0.22, 0.62, 0xf1f5f9, 0, 0.08, -0.26, 0.35, 0, 0));
    group.add(tail);
    parts.tail = tail;

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.30, z);
      p.add(this.bank.makeBox(0.11, 0.30, 0.11, 0xe2e8f0, 0, -0.15, 0));
      group.add(p);
      return p;
    };
    parts.frontLeftLeg = addLeg(-0.14, 0.30);
    parts.frontRightLeg = addLeg(0.14, 0.30);
    parts.backLeftLeg = addLeg(-0.14, -0.30);
    parts.backRightLeg = addLeg(0.14, -0.30);

    return { group, parts };
  }

  private buildFishSchoolModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const colors = [0xf97316, 0x38bdf8, 0xfacc15, 0xf43f5e];
    const fishMembers: NonNullable<AnimalParts['fishMembers']> = [];

    for (let i = 0; i < 4; i++) {
      const fRoot = new THREE.Group();
      const col = colors[i % colors.length];
      fRoot.add(this.bank.makeBox(0.16, 0.20, 0.42, col, 0, 0, 0));
      fRoot.add(this.bank.makeBox(0.06, 0.10, 0.16, 0xffffff, 0, 0.12, -0.02));
      const tail = new THREE.Group();
      tail.position.set(0, 0, -0.22);
      tail.add(this.bank.makeBox(0.05, 0.18, 0.18, col, 0, 0, -0.08));
      fRoot.add(tail);
      group.add(fRoot);
      fishMembers.push({
        root: fRoot,
        tail,
        radius: 1.15 + (i % 2) * 0.65,
        speed: 1.15 + i * 0.18,
        angleOffset: (i * Math.PI) / 2,
        yOffset: (i % 2 === 0 ? 0.08 : -0.12),
      });
    }

    return { group, parts: { fishMembers } };
  }

  private buildSeaTurtleModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    // Olive-emerald carapace shell
    group.add(this.bank.makeBox(0.86, 0.32, 1.06, 0x15803d, 0, 0.08, 0));
    group.add(this.bank.makeBox(0.68, 0.18, 0.84, 0x166534, 0, 0.24, 0));
    // Head
    const head = new THREE.Group();
    head.position.set(0, 0.08, 0.56);
    head.add(this.bank.makeBox(0.28, 0.22, 0.34, 0x4ade80, 0, 0, 0.12));
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, -0.12, 0.05, 0.24));
    head.add(this.bank.makeBox(0.05, 0.05, 0.05, 0x0f172a, 0.12, 0.05, 0.24));
    group.add(head);
    parts.head = head;

    // Wide swimming flippers
    const lf = new THREE.Group();
    lf.position.set(-0.42, 0.02, 0.24);
    lf.add(this.bank.makeBox(0.55, 0.07, 0.26, 0x22c55e, -0.25, 0, -0.05, 0, 0.25, 0));
    group.add(lf);
    parts.leftWing = lf;

    const rf = new THREE.Group();
    rf.position.set(0.42, 0.02, 0.24);
    rf.add(this.bank.makeBox(0.55, 0.07, 0.26, 0x22c55e, 0.25, 0, -0.05, 0, -0.25, 0));
    group.add(rf);
    parts.rightWing = rf;

    group.add(this.bank.makeBox(0.28, 0.06, 0.34, 0x22c55e, -0.24, 0, -0.60, 0, -0.3, 0));
    group.add(this.bank.makeBox(0.28, 0.06, 0.34, 0x22c55e, 0.24, 0, -0.60, 0, 0.3, 0));

    return { group, parts };
  }

  private buildDolphinModel(): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};

    const body = this.bank.makeBox(0.54, 0.50, 1.85, 0x38bdf8, 0, 0, 0);
    body.castShadow = true;
    parts.torsoCastShadow = body;
    group.add(body);
    group.add(this.bank.makeBox(0.46, 0.16, 1.56, 0xe0f2fe, 0, -0.20, 0)); // pale belly
    group.add(this.bank.makeBox(0.24, 0.22, 0.62, 0x0284c7, 0, -0.02, 1.12)); // rostrum beak
    group.add(this.bank.makeCone(0.14, 0.42, 0x0284c7, 0, 0.38, -0.08, -0.35, 0, 0)); // dorsal fin
    // Pectoral fins
    group.add(this.bank.makeBox(0.44, 0.06, 0.26, 0x0284c7, -0.36, -0.08, 0.24, 0, 0.4, -0.3));
    group.add(this.bank.makeBox(0.44, 0.06, 0.26, 0x0284c7, 0.36, -0.08, 0.24, 0, -0.4, 0.3));

    const tail = new THREE.Group();
    tail.position.set(0, 0, -0.92);
    tail.add(this.bank.makeBox(0.76, 0.07, 0.34, 0x0284c7, 0, 0, -0.22));
    group.add(tail);
    parts.tail = tail;

    return { group, parts };
  }

  private buildBirdModel(kind: 'seagull' | 'eagle'): { group: THREE.Group; parts: AnimalParts } {
    const group = new THREE.Group();
    const parts: AnimalParts = {};
    const bodyCol = kind === 'seagull' ? 0xf8fafc : 0x5c3a21;
    const wingCol = kind === 'seagull' ? 0xe2e8f0 : 0x78350f;
    const tipCol = kind === 'seagull' ? 0x334155 : 0x292524;
    const scale = kind === 'eagle' ? 1.55 : 1.0;

    group.add(this.bank.makeBox(0.24 * scale, 0.22 * scale, 0.68 * scale, bodyCol, 0, 0, 0));
    group.add(
      this.bank.makeBox(
        0.18 * scale,
        0.16 * scale,
        0.24 * scale,
        kind === 'seagull' ? 0xf8fafc : 0xfef3c7,
        0,
        0.04 * scale,
        0.38 * scale
      )
    );
    group.add(this.bank.makeBox(0.08 * scale, 0.06 * scale, 0.16 * scale, 0xf59e0b, 0, 0.02 * scale, 0.56 * scale));
    group.add(this.bank.makeBox(0.32 * scale, 0.05 * scale, 0.26 * scale, tipCol, 0, 0.02 * scale, -0.44 * scale));

    const lw = new THREE.Group();
    lw.position.set(-0.12 * scale, 0.06 * scale, 0.04 * scale);
    lw.add(this.bank.makeBox(0.76 * scale, 0.05 * scale, 0.28 * scale, wingCol, -0.38 * scale, 0, 0));
    lw.add(this.bank.makeBox(0.26 * scale, 0.05 * scale, 0.22 * scale, tipCol, -0.84 * scale, 0, -0.02 * scale));
    group.add(lw);
    parts.leftWing = lw;

    const rw = new THREE.Group();
    rw.position.set(0.12 * scale, 0.06 * scale, 0.04 * scale);
    rw.add(this.bank.makeBox(0.76 * scale, 0.05 * scale, 0.28 * scale, wingCol, 0.38 * scale, 0, 0));
    rw.add(this.bank.makeBox(0.26 * scale, 0.05 * scale, 0.22 * scale, tipCol, 0.84 * scale, 0, -0.02 * scale));
    group.add(rw);
    parts.rightWing = rw;

    return { group, parts };
  }

  private buildSpeciesMesh(species: AnimalSpecies): { group: THREE.Group; parts: AnimalParts } {
    switch (species) {
      case 'cow':
        return this.buildCowModel();
      case 'sheep':
        return this.buildSheepModel();
      case 'chicken':
        return this.buildChickenModel();
      case 'deer':
        return this.buildDeerModel();
      case 'rabbit':
        return this.buildRabbitModel();
      case 'boar':
        return this.buildBoarModel();
      case 'camel':
        return this.buildCamelModel();
      case 'snow_fox':
        return this.buildSnowFoxModel();
      case 'fish_school':
        return this.buildFishSchoolModel();
      case 'sea_turtle':
        return this.buildSeaTurtleModel();
      case 'dolphin':
        return this.buildDolphinModel();
      case 'seagull':
        return this.buildBirdModel('seagull');
      case 'eagle':
        return this.buildBirdModel('eagle');
    }
  }

  // ============================================================================
  // SAFE TERRAIN / MARINE PLACEMENT & WORLD POPULATION (~60 ANIMALS)
  // ============================================================================
  private isSafeLandSpot(x: number, z: number): { ok: boolean; y: number } {
    const biome = getBiomeAt(x, z);
    if (biome === 'ocean' || biome === 'lake' || biome === 'volcano') return { ok: false, y: 0 };
    if (!isMainContinentLand(x, z) && Math.hypot(x + 220, z - 460) > 54) return { ok: false, y: 0 };
    const h = this.getTerrainHeight(x, z);
    if (h <= WATER_LEVEL + 0.85) return { ok: false, y: h };
    // Avoid immediate 1px water cliffs on neighbors
    const offsets = [2.4, -2.4];
    for (let i = 0; i < offsets.length; i++) {
      if (this.getTerrainHeight(x + offsets[i], z) <= WATER_LEVEL + 0.45) return { ok: false, y: h };
      if (this.getTerrainHeight(x, z + offsets[i]) <= WATER_LEVEL + 0.45) return { ok: false, y: h };
    }
    return { ok: true, y: h };
  }

  private isSafeOceanSpot(x: number, z: number): boolean {
    const h = this.getTerrainHeight(x, z);
    if (h >= WATER_LEVEL - 1.2) return false;
    // Keep clear of coastal beaches & Sanctuary / Harbor piers
    const margin = 3.2;
    if (
      this.getTerrainHeight(x + margin, z) >= WATER_LEVEL - 1.0 ||
      this.getTerrainHeight(x - margin, z) >= WATER_LEVEL - 1.0 ||
      this.getTerrainHeight(x, z + margin) >= WATER_LEVEL - 1.0 ||
      this.getTerrainHeight(x, z - margin) >= WATER_LEVEL - 1.0
    ) {
      return false;
    }
    return true;
  }

  private resolveSafePosition(
    seedX: number,
    seedZ: number,
    habitat: 'land' | 'water' | 'sky',
    altitude = 0
  ): THREE.Vector3 {
    if (habitat === 'sky') {
      const groundH = Math.max(WATER_LEVEL, this.getTerrainHeight(seedX, seedZ));
      return new THREE.Vector3(seedX, groundH + altitude, seedZ);
    }

    if (habitat === 'land') {
      const direct = this.isSafeLandSpot(seedX, seedZ);
      if (direct.ok) return new THREE.Vector3(seedX, direct.y, seedZ);
      for (let step = 1; step <= 10; step++) {
        const radius = step * 3.5;
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const tx = seedX + Math.cos(ang) * radius;
          const tz = seedZ + Math.sin(ang) * radius;
          const res = this.isSafeLandSpot(tx, tz);
          if (res.ok) return new THREE.Vector3(tx, res.y, tz);
        }
      }
      return new THREE.Vector3(seedX, Math.max(WATER_LEVEL + 1.0, this.getTerrainHeight(seedX, seedZ)), seedZ);
    }

    // Marine spawn verification
    if (this.isSafeOceanSpot(seedX, seedZ)) {
      return new THREE.Vector3(seedX, WATER_LEVEL + altitude, seedZ);
    }
    for (let step = 1; step <= 14; step++) {
      const radius = step * 5.0;
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const tx = seedX + Math.cos(ang) * radius;
        const tz = seedZ + Math.sin(ang) * radius;
        if (this.isSafeOceanSpot(tx, tz)) {
          return new THREE.Vector3(tx, WATER_LEVEL + altitude, tz);
        }
      }
    }
    return new THREE.Vector3(seedX, WATER_LEVEL + altitude, seedZ);
  }

  private spawnAnimal(cfg: {
    id: string;
    species: AnimalSpecies;
    nameId: string;
    category: AnimalCategory;
    habitat: 'land' | 'water' | 'sky';
    x: number;
    z: number;
    altitude?: number;
    peaceful: boolean;
    huntable: boolean;
    maxHp: number;
    attackDamage?: number;
    walkSpeed: number;
    fleeSpeed?: number;
    wanderRadius: number;
    hitRadius?: number;
    hitHeight?: number;
    orbitRadius?: number;
    petGiftKey?: string;
  }): void {
    const startPos = this.resolveSafePosition(cfg.x, cfg.z, cfg.habitat, cfg.altitude ?? 0);
    const { group, parts } = this.buildSpeciesMesh(cfg.species);
    group.position.copy(startPos);
    const initialRot = ((this.animals.length * 1.37) % (Math.PI * 2)) - Math.PI;
    group.rotation.y = initialRot;
    this.rootGroup.add(group);

    const supportsShadow =
      cfg.species === 'cow' || cfg.species === 'deer' || cfg.species === 'camel' || cfg.species === 'dolphin';

    const animal: AnimalInstance = {
      id: cfg.id,
      species: cfg.species,
      nameId: cfg.nameId,
      category: cfg.category,
      habitat: cfg.habitat,
      peaceful: cfg.peaceful,
      huntable: cfg.huntable,
      supportsShadow,
      petGiftKey: cfg.petGiftKey,
      root: group,
      parts,
      homePos: startPos.clone(),
      pos: startPos.clone(),
      rotY: initialRot,
      maxHp: cfg.maxHp,
      hp: cfg.maxHp,
      attackDamage: cfg.attackDamage ?? 0,
      walkSpeed: cfg.walkSpeed,
      fleeSpeed: cfg.fleeSpeed ?? cfg.walkSpeed * 2.2,
      wanderRadius: cfg.wanderRadius,
      hitRadius: cfg.hitRadius ?? 1.15,
      hitHeight: cfg.hitHeight ?? 1.25,
      tickOffset: this.animals.length % 5,
      aiMode:
        cfg.habitat === 'sky'
          ? 'fly'
          : cfg.habitat === 'water'
            ? 'swim'
            : this.animals.length % 2 === 0
              ? 'idle'
              : 'wander',
      modeTimer: 1.5 + (this.animals.length % 4) * 0.9,
      targetX: startPos.x,
      targetZ: startPos.z,
      animPhase: (this.animals.length * 0.85) % (Math.PI * 2),
      petBounceTimer: 0,
      petCooldown: 0,
      woundedTimer: 0,
      attackCooldown: 0,
      respawnTimer: 0,
      deathAnimTimer: 0,
      leapCooldown: 3.5 + (this.animals.length % 5) * 1.4,
      leapDuration: 1.25,
      leapElapsed: 0,
      orbitAngle: (this.animals.length * 1.1) % (Math.PI * 2),
      orbitRadius: cfg.orbitRadius ?? 24,
      orbitAltitude: cfg.altitude ?? 14,
    };

    this.animals.push(animal);
  }

  private populateWorldEcosystem(): void {
    // 1. HEWAN TERNAK DESA (16 ekor: Sapi, Domba, Ayam di pinggir padang Sanctuary & Astraea)
    const cows: [number, number][] = [
      [62, -62],
      [70, -42],
      [-26, -78],
      [518, -510],
      [628, -478],
    ];
    cows.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `cow_${idx}`,
        species: 'cow',
        nameId: 'Sapi Perah Desa',
        category: 'livestock',
        habitat: 'land',
        x,
        z,
        peaceful: true,
        huntable: false,
        maxHp: 120,
        walkSpeed: 1.4,
        wanderRadius: 11,
        petGiftKey: 'cow_milk',
      })
    );

    const sheep: [number, number][] = [
      [54, -84],
      [-28, -46],
      [66, -24],
      [524, -460],
      [630, -525],
    ];
    sheep.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `sheep_${idx}`,
        species: 'sheep',
        nameId: 'Domba Padang',
        category: 'livestock',
        habitat: 'land',
        x,
        z,
        peaceful: true,
        huntable: false,
        maxHp: 80,
        walkSpeed: 1.5,
        wanderRadius: 10,
      })
    );

    const chickens: [number, number][] = [
      [48, -68],
      [44, -40],
      [-16, -64],
      [-20, -78],
      [535, -525],
      [612, -455],
    ];
    chickens.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `chicken_${idx}`,
        species: 'chicken',
        nameId: 'Ayam Kampung',
        category: 'livestock',
        habitat: 'land',
        x,
        z,
        peaceful: true,
        huntable: false,
        maxHp: 30,
        walkSpeed: 1.7,
        wanderRadius: 7,
        petGiftKey: 'chicken_egg',
      })
    );

    // 2. HEWAN BURUAN LIAR (16 ekor: Rusa, Kelinci, Babi Hutan di padang, bukit & hutan kabut)
    const deer: [number, number][] = [
      [115, -140],
      [180, -30],
      [-95, -80],
      [380, -85],
      [440, -340],
    ];
    deer.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `deer_${idx}`,
        species: 'deer',
        nameId: 'Rusa Liar',
        category: 'huntable',
        habitat: 'land',
        x,
        z,
        peaceful: false,
        huntable: true,
        maxHp: 75,
        walkSpeed: 2.3,
        fleeSpeed: 7.8,
        wanderRadius: 22,
        hitRadius: 1.45,
        hitHeight: 1.65,
      })
    );

    const rabbits: [number, number][] = [
      [92, -98],
      [-72, -130],
      [145, -185],
      [490, -390],
      [315, -155],
    ];
    rabbits.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `rabbit_${idx}`,
        species: 'rabbit',
        nameId: 'Kelinci Padang',
        category: 'huntable',
        habitat: 'land',
        x,
        z,
        peaceful: false,
        huntable: true,
        maxHp: 36,
        walkSpeed: 2.4,
        fleeSpeed: 8.6,
        wanderRadius: 16,
        hitRadius: 1.05,
        hitHeight: 0.9,
      })
    );

    const boars: [number, number][] = [
      [220, 45],
      [360, 180],
      [465, -20],
      [-135, 35],
      [175, -340],
      [420, -210],
    ];
    boars.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `boar_${idx}`,
        species: 'boar',
        nameId: 'Babi Hutan',
        category: 'huntable',
        habitat: 'land',
        x,
        z,
        peaceful: false,
        huntable: true,
        maxHp: 118,
        attackDamage: 12,
        walkSpeed: 2.0,
        fleeSpeed: 6.4,
        wanderRadius: 18,
        hitRadius: 1.4,
        hitHeight: 1.3,
      })
    );

    // 3. HEWAN LAUT & PESISIR (12 unit: Kawanan Ikan Karang, Penyu Laut, Lumba-Lumba)
    const fishSchools: [number, number][] = [
      [48, 86],
      [-196, 428],
      [688, -242],
      [-720, -155],
    ];
    fishSchools.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `fish_school_${idx}`,
        species: 'fish_school',
        nameId: 'Kawanan Ikan Karang',
        category: 'marine',
        habitat: 'water',
        x,
        z,
        altitude: -0.60,
        peaceful: true,
        huntable: false,
        maxHp: 999,
        walkSpeed: 1.2,
        wanderRadius: 8,
      })
    );

    const turtles: [number, number][] = [
      [65, 118],
      [-175, 495],
      [-490, 540],
      [625, 195],
    ];
    turtles.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `turtle_${idx}`,
        species: 'sea_turtle',
        nameId: 'Penyu Laut',
        category: 'marine',
        habitat: 'water',
        x,
        z,
        altitude: -0.26,
        peaceful: true,
        huntable: false,
        maxHp: 999,
        walkSpeed: 1.65,
        wanderRadius: 18,
      })
    );

    const dolphins: [number, number][] = [
      [-65, 240],
      [-335, 290],
      [270, 290],
      [-170, 560],
    ];
    dolphins.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `dolphin_${idx}`,
        species: 'dolphin',
        nameId: 'Lumba-Lumba Samudra',
        category: 'marine',
        habitat: 'water',
        x,
        z,
        altitude: -0.25,
        peaceful: true,
        huntable: false,
        maxHp: 999,
        walkSpeed: 4.4,
        wanderRadius: 34,
      })
    );

    // 4. BURUNG LANGIT (8 ekor: Burung Camar Pesisir & Elang Gunung/Mage Tower)
    const seagulls: [number, number, number][] = [
      [35, 85, 13],
      [-215, 455, 15],
      [665, -255, 14],
      [-725, -180, 14],
      [120, 210, 16],
    ];
    seagulls.forEach(([x, z, alt], idx) =>
      this.spawnAnimal({
        id: `seagull_${idx}`,
        species: 'seagull',
        nameId: 'Burung Camar',
        category: 'sky',
        habitat: 'sky',
        x,
        z,
        altitude: alt,
        peaceful: true,
        huntable: false,
        maxHp: 999,
        walkSpeed: 7.5,
        wanderRadius: 28,
        orbitRadius: 26,
      })
    );

    const eagles: [number, number, number][] = [
      [270, -260, 24],
      [55, -760, 28],
      [-260, -680, 27],
    ];
    eagles.forEach(([x, z, alt], idx) =>
      this.spawnAnimal({
        id: `eagle_${idx}`,
        species: 'eagle',
        nameId: 'Elang Puncak',
        category: 'sky',
        habitat: 'sky',
        x,
        z,
        altitude: alt,
        peaceful: true,
        huntable: false,
        maxHp: 999,
        walkSpeed: 9.2,
        wanderRadius: 38,
        orbitRadius: 36,
      })
    );

    // 5. FAUNA EKSOTIS REGIONAL (8 ekor: Unta Gurun Solaria & Rubah Salju Utara)
    const camels: [number, number][] = [
      [-404, -342],
      [-438, -365],
      [-496, -408],
      [-582, -432],
    ];
    camels.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `camel_${idx}`,
        species: 'camel',
        nameId: 'Unta Kafilah Solaria',
        category: 'exotic',
        habitat: 'land',
        x,
        z,
        peaceful: true,
        huntable: false,
        maxHp: 140,
        walkSpeed: 1.35,
        wanderRadius: 12,
      })
    );

    const snowFoxes: [number, number][] = [
      [-65, -670],
      [-210, -640],
      [135, -725],
      [-310, -595],
    ];
    snowFoxes.forEach(([x, z], idx) =>
      this.spawnAnimal({
        id: `snow_fox_${idx}`,
        species: 'snow_fox',
        nameId: 'Rubah Salju Utara',
        category: 'exotic',
        habitat: 'land',
        x,
        z,
        peaceful: false,
        huntable: true,
        maxHp: 82,
        walkSpeed: 2.5,
        fleeSpeed: 8.2,
        wanderRadius: 20,
        hitRadius: 1.25,
        hitHeight: 1.1,
      })
    );
  }

  // ============================================================================
  // POOLED VFX HELPERS (Hearts, Water Splashes, Mini HP Bars)
  // ============================================================================
  private spawnLoveHearts(pos: THREE.Vector3): void {
    let spawned = 0;
    for (let i = 0; i < this.heartPool.length && spawned < 4; i++) {
      const slot = this.heartPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.age = 0;
        slot.driftX = (Math.random() - 0.5) * 0.9;
        slot.driftZ = (Math.random() - 0.5) * 0.9;
        slot.mesh.position.set(
          pos.x + (Math.random() - 0.5) * 0.45,
          pos.y + 1.2 + Math.random() * 0.3,
          pos.z + (Math.random() - 0.5) * 0.45
        );
        slot.mesh.scale.setScalar(1.0);
        slot.mesh.visible = true;
        spawned++;
      }
    }
  }

  private spawnSplashRing(x: number, z: number): void {
    for (let i = 0; i < this.splashPool.length; i++) {
      const slot = this.splashPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.age = 0;
        slot.mesh.position.set(x, WATER_LEVEL + 0.05, z);
        slot.mesh.scale.set(0.6, 1, 0.6);
        slot.mat.opacity = 0.72;
        slot.mesh.visible = true;
        return;
      }
    }
  }

  // ============================================================================
  // INTERACT / PET LIVESTOCK [E] & COMBAT HUNTING
  // ============================================================================
  private canClaimDailyGift(giftKey: string): boolean {
    try {
      const today = new Date().toDateString();
      const stored = window.localStorage.getItem(`${DAILY_PET_STORAGE_PREFIX}${giftKey}`);
      return stored !== today;
    } catch {
      return false;
    }
  }

  private markDailyGiftClaimed(giftKey: string): void {
    try {
      window.localStorage.setItem(`${DAILY_PET_STORAGE_PREFIX}${giftKey}`, new Date().toDateString());
    } catch {
      // ignore storage errors
    }
  }

  public getNearestPetPrompt(playerPos: THREE.Vector3, isSailing: boolean): { prompt: string; animalId: string } | null {
    if (isSailing) return null;
    let bestDist = 3.5;
    let best: AnimalInstance | null = null;
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.peaceful || a.habitat !== 'land' || a.aiMode === 'dead') continue;
      const d = Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    if (!best) return null;
    return {
      prompt: `[E] Elus / Sapa ${best.nameId}`,
      animalId: best.id,
    };
  }

  public petNearestAnimal(playerPos: THREE.Vector3): boolean {
    const prompt = this.getNearestPetPrompt(playerPos, false);
    if (!prompt) return false;
    const animal = this.animals.find((a) => a.id === prompt.animalId);
    if (!animal) return false;

    animal.petBounceTimer = 0.75;
    animal.modeTimer = 2.0;
    animal.aiMode = 'idle';
    // Turn affectionately toward player
    animal.rotY = Math.atan2(playerPos.x - animal.pos.x, playerPos.z - animal.pos.z);

    this.spawnLoveHearts(animal.pos);
    const petSoundSpecies: 'cow' | 'sheep' | 'chicken' | 'camel' =
      animal.species === 'cow' || animal.species === 'sheep' || animal.species === 'chicken' || animal.species === 'camel'
        ? animal.species
        : 'cow';
    soundManager.playAnimalPet(petSoundSpecies);

    let giftItem: Item | null = null;
    let msg = `${animal.nameId} senang disapa! ♥`;

    if (animal.petGiftKey && this.canClaimDailyGift(animal.petGiftKey)) {
      this.markDailyGiftClaimed(animal.petGiftKey);
      if (animal.petGiftKey === 'cow_milk') {
        giftItem = { ...COOKING_INGREDIENTS.mat_fresh_milk, quantity: 1 };
        msg = `${animal.nameId} senang! Mendapat 🥛 Susu Segar Sapi!`;
      } else if (animal.petGiftKey === 'chicken_egg') {
        giftItem = { ...COOKING_INGREDIENTS.mat_fresh_egg, quantity: 1 };
        msg = `${animal.nameId} berkokok riang! Mendapat 🥚 Telur Ayam Segar!`;
      }
    }

    this.callbacks.onPetLivestock({
      animalNameId: animal.nameId,
      species: animal.species,
      giftItem,
      message: msg,
      position: animal.pos.clone(),
    });
    return true;
  }

  private rollHuntingDrops(animal: AnimalInstance): { exp: number; gold: number; items: Item[] } {
    const items: Item[] = [];
    if (animal.species === 'deer') {
      const meatQty = Math.random() < 0.45 ? 2 : 1;
      items.push({ ...COOKING_INGREDIENTS.mat_raw_meat, quantity: meatQty });
      items.push({ ...MATERIAL_CATALOG.mat_animal_hide, quantity: 1 });
      return { exp: 24, gold: 12, items };
    }
    if (animal.species === 'rabbit') {
      items.push({ ...COOKING_INGREDIENTS.mat_raw_meat, quantity: 1 });
      if (Math.random() < 0.75) {
        items.push({ ...MATERIAL_CATALOG.mat_animal_hide, quantity: 1 });
      }
      return { exp: 14, gold: 7, items };
    }
    if (animal.species === 'boar') {
      items.push({ ...COOKING_INGREDIENTS.mat_raw_meat, quantity: 2 });
      items.push({ ...MATERIAL_CATALOG.mat_animal_hide, quantity: 1 });
      if (Math.random() < 0.65) {
        items.push({ ...MATERIAL_CATALOG.mat_boar_tusk, quantity: 1 });
      }
      return { exp: 34, gold: 18, items };
    }
    // Snow Fox
    items.push({ ...COOKING_INGREDIENTS.mat_raw_meat, quantity: 1 });
    items.push({ ...MATERIAL_CATALOG.mat_fox_fur, quantity: 1 });
    return { exp: 32, gold: 16, items };
  }

  private applyDamageToAnimal(animal: AnimalInstance, rawDamage: number, attackerPos: THREE.Vector3, isCrit = false): boolean {
    if (!animal.huntable || animal.aiMode === 'dead' || animal.aiMode === 'dying') return false;
    const dmg = Math.max(4, Math.round(rawDamage));
    animal.hp = Math.max(0, animal.hp - dmg);
    animal.woundedTimer = 6.0;
    const killed = animal.hp <= 0;

    soundManager.playAnimalHuntHit(killed);
    this.callbacks.onAnimalHitVfx(
      this.scratchPos.set(animal.pos.x, animal.pos.y + animal.hitHeight * 0.7, animal.pos.z),
      dmg,
      isCrit,
      killed
    );

    if (killed) {
      animal.aiMode = 'dying';
      animal.deathAnimTimer = 0.75;
      animal.respawnTimer = 90 + Math.random() * 30;
      const drops = this.rollHuntingDrops(animal);
      this.callbacks.onHuntingReward({
        animalNameId: animal.nameId,
        species: animal.species,
        exp: drops.exp,
        gold: drops.gold,
        items: drops.items,
        position: animal.pos.clone(),
      });
    } else if (animal.species === 'boar') {
      // Wild Boar becomes territorial & retaliates!
      animal.aiMode = 'hostile';
      animal.modeTimer = 14.0;
      animal.targetX = attackerPos.x;
      animal.targetZ = attackerPos.z;
    } else {
      // Prey sprints away from attacker
      const dx = animal.pos.x - attackerPos.x;
      const dz = animal.pos.z - attackerPos.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      animal.aiMode = 'flee';
      animal.modeTimer = 5.5;
      animal.targetX = animal.pos.x + (dx / len) * 28;
      animal.targetZ = animal.pos.z + (dz / len) * 28;
    }

    return true;
  }

  /** Called by GameEngine on melee sweeps, dashes, or AoE skills. Returns count of animals hit. */
  public handlePlayerAttack(
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
    damage: number,
    options?: { is360?: boolean; coneDot?: number; isCrit?: boolean }
  ): number {
    let hits = 0;
    const coneDot = options?.coneDot ?? -0.3;
    const is360 = options?.is360 ?? false;
    this.scratchForward.set(forwardDir.x, 0, forwardDir.z);
    if (this.scratchForward.lengthSq() > 0.0001) {
      this.scratchForward.normalize();
    }

    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.huntable || a.aiMode === 'dead' || a.aiMode === 'dying') continue;
      const dx = a.pos.x - origin.x;
      const dz = a.pos.z - origin.z;
      const dy = Math.abs(a.pos.y - origin.y);
      const dist = Math.hypot(dx, dz) - a.hitRadius * 0.6;
      if (dist > range || dy > 4.5) continue;

      if (!is360 && dist > 1.8) {
        this.scratchToTarget.set(dx, 0, dz).normalize();
        if (this.scratchForward.dot(this.scratchToTarget) < coneDot) continue;
      }

      if (this.applyDamageToAnimal(a, damage, origin, options?.isCrit)) {
        hits++;
      }
    }
    return hits;
  }

  /** Called by GameEngine on arrows, arcane bolts, throwing knives, and aerial projectiles. */
  public handleProjectileHit(
    point: THREE.Vector3,
    radius: number,
    damage: number,
    attackerPos: THREE.Vector3,
    isCrit = false
  ): boolean {
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.huntable || a.aiMode === 'dead' || a.aiMode === 'dying') continue;
      const dx = a.pos.x - point.x;
      const dz = a.pos.z - point.z;
      const midY = a.pos.y + a.hitHeight * 0.5;
      const dy = Math.abs(midY - point.y);
      const maxR = radius + a.hitRadius;
      if (dx * dx + dz * dz <= maxR * maxR && dy <= a.hitHeight * 0.85 + radius) {
        return this.applyDamageToAnimal(a, damage, attackerPos, isCrit);
      }
    }
    return false;
  }

  // ============================================================================
  // MAIN AI & ANIMATION TICK (Strict Distance Culling + Throttling)
  // ============================================================================
  private pickNewWanderTarget(a: AnimalInstance): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = 3.5 + Math.random() * a.wanderRadius;
    const tx = a.homePos.x + Math.cos(ang) * dist;
    const tz = a.homePos.z + Math.sin(ang) * dist;

    if (a.habitat === 'land') {
      const h = this.getTerrainHeight(tx, tz);
      if (h > WATER_LEVEL + 0.8) {
        a.targetX = tx;
        a.targetZ = tz;
        return;
      }
    } else if (a.habitat === 'water') {
      if (this.getTerrainHeight(tx, tz) < WATER_LEVEL - 1.2) {
        a.targetX = tx;
        a.targetZ = tz;
        return;
      }
    }
    a.targetX = a.homePos.x;
    a.targetZ = a.homePos.z;
  }

  private moveLandAnimal(a: AnimalInstance, dt: number, speed: number): boolean {
    const dx = a.targetX - a.pos.x;
    const dz = a.targetZ - a.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.45) return false;

    const nx = a.pos.x + (dx / dist) * speed * dt;
    const nz = a.pos.z + (dz / dist) * speed * dt;
    const nh = this.getTerrainHeight(nx, nz);
    const biome = getBiomeAt(nx, nz);

    if (nh > WATER_LEVEL + 0.7 && biome !== 'ocean' && biome !== 'lake' && biome !== 'volcano') {
      a.pos.x = nx;
      a.pos.z = nz;
      a.pos.y = nh;
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - a.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.rotY += diff * Math.min(1, dt * 6.5);
      return true;
    }

    // Bounce away from shoreline / water obstacle
    a.targetX = a.homePos.x;
    a.targetZ = a.homePos.z;
    return false;
  }

  private animateLimbs(a: AnimalInstance, speedRatio: number, isGrazing: boolean): void {
    const swing = Math.sin(a.animPhase) * 0.48 * speedRatio;
    if (a.parts.frontLeftLeg) a.parts.frontLeftLeg.rotation.x = swing;
    if (a.parts.frontRightLeg) a.parts.frontRightLeg.rotation.x = -swing;
    if (a.parts.backLeftLeg) a.parts.backLeftLeg.rotation.x = -swing;
    if (a.parts.backRightLeg) a.parts.backRightLeg.rotation.x = swing;

    if (a.parts.head) {
      if (isGrazing) {
        a.parts.head.rotation.x = 0.46 + Math.sin(a.animPhase * 1.4) * 0.12;
      } else {
        a.parts.head.rotation.x = Math.sin(a.animPhase * 0.6) * 0.08;
      }
    }

    if (a.parts.tail) {
      a.parts.tail.rotation.y = Math.sin(a.animPhase * 1.8) * 0.25;
    }
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPos: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
    isPlayerSailing: boolean
  ): void {
    this.frameTick = (this.frameTick + 1) % 100000;

    // 1. Update pooled hearts & splashes
    for (let i = 0; i < this.heartPool.length; i++) {
      const slot = this.heartPool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= 1.15) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const p = slot.age / 1.15;
      slot.mesh.position.x += slot.driftX * delta;
      slot.mesh.position.y += 1.05 * delta;
      slot.mesh.position.z += slot.driftZ * delta;
      slot.mesh.rotation.y += 3.2 * delta;
      slot.mesh.scale.setScalar(1.0 - p * 0.65);
    }

    for (let i = 0; i < this.splashPool.length; i++) {
      const slot = this.splashPool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= 0.85) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const p = slot.age / 0.85;
      const sc = 0.7 + p * 2.1;
      slot.mesh.scale.set(sc, 1, sc);
      slot.mat.opacity = 0.72 * (1 - p);
    }

    // Clear active HP bar slots cleanly and rebind only visible wounded animals
    let hpSlotCursor = 0;
    for (let i = 0; i < this.hpBarPool.length; i++) {
      this.hpBarPool[i].active = false;
      this.hpBarPool[i].group.visible = false;
    }

    // 2. Iterate animals with Distance Culling (>125u invisible, 65-125u every 5 frames, <65u 60FPS)
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      const dx = a.pos.x - playerPos.x;
      const dz = a.pos.z - playerPos.z;
      const distSq = dx * dx + dz * dz;

      // Handle dead respawn timer naturally while player is away (>45u)
      if (a.aiMode === 'dead') {
        a.respawnTimer -= delta;
        if (a.respawnTimer <= 0 && distSq > 45 * 45) {
          a.aiMode = a.habitat === 'land' ? 'idle' : a.habitat === 'water' ? 'swim' : 'fly';
          a.hp = a.maxHp;
          a.woundedTimer = 0;
          a.pos.copy(a.homePos);
          a.root.position.copy(a.pos);
          a.root.rotation.set(0, a.rotY, 0);
          a.root.scale.setScalar(1);
          a.root.visible = distSq <= 125 * 125;
        } else {
          a.root.visible = false;
        }
        continue;
      }

      if (a.aiMode === 'dying') {
        a.deathAnimTimer -= delta;
        a.root.rotation.z = Math.min(Math.PI * 0.48, (0.75 - a.deathAnimTimer) * 2.6);
        a.root.position.y = a.pos.y + Math.max(-0.25, (a.deathAnimTimer - 0.5) * 0.2);
        if (a.deathAnimTimer <= 0) {
          a.aiMode = 'dead';
          a.root.visible = false;
        }
        continue;
      }

      if (distSq > 125 * 125) {
        if (a.root.visible) a.root.visible = false;
        continue;
      }

      a.root.visible = true;
      const isNear = distSq < 65 * 65;

      // Shadow enforcement: only large species (<52u) cast lightweight torso shadow
      if (a.parts.torsoCastShadow) {
        a.parts.torsoCastShadow.castShadow = a.supportsShadow && distSq < 52 * 52;
      }

      // Throttle medium-distance animals (65-125u) to 1 AI step every 5 frames
      if (!isNear && (this.frameTick + a.tickOffset) % 5 !== 0) {
        continue;
      }
      const dt = isNear ? delta : delta * 5;

      if (a.woundedTimer > 0) a.woundedTimer -= dt;
      if (a.attackCooldown > 0) a.attackCooldown -= dt;
      if (a.petBounceTimer > 0) a.petBounceTimer -= dt;

      // === SKY BIRDS ===
      if (a.habitat === 'sky') {
        a.orbitAngle += (a.walkSpeed / a.orbitRadius) * dt;
        const nextX = a.homePos.x + Math.cos(a.orbitAngle) * a.orbitRadius;
        const nextZ = a.homePos.z + Math.sin(a.orbitAngle) * a.orbitRadius;
        const glideBob = Math.sin(elapsedTime * 1.4 + a.tickOffset) * 1.1;
        a.pos.set(nextX, a.homePos.y + glideBob, nextZ);
        a.rotY = Math.atan2(-Math.sin(a.orbitAngle), Math.cos(a.orbitAngle));
        a.root.position.copy(a.pos);
        a.root.rotation.set(0, a.rotY, Math.sin(elapsedTime * 0.8 + a.tickOffset) * 0.14);

        const flap = Math.sin(elapsedTime * (a.species === 'seagull' ? 7.2 : 4.5) + a.tickOffset) * 0.48;
        if (a.parts.leftWing) a.parts.leftWing.rotation.z = flap;
        if (a.parts.rightWing) a.parts.rightWing.rotation.z = -flap;

        if (a.species === 'seagull' && distSq < 42 * 42 && Math.random() < 0.003) {
          soundManager.playSeagullCall();
        }
        continue;
      }

      // === MARINE CREATURES ===
      if (a.habitat === 'water') {
        if (a.species === 'fish_school') {
          a.root.position.set(a.pos.x, WATER_LEVEL - 0.62, a.pos.z);
          const members = a.parts.fishMembers;
          if (members && isNear) {
            for (let m = 0; m < members.length; m++) {
              const fm = members[m];
              const ang = elapsedTime * fm.speed + fm.angleOffset;
              fm.root.position.set(Math.cos(ang) * fm.radius, fm.yOffset, Math.sin(ang) * fm.radius);
              fm.root.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
              fm.tail.rotation.y = Math.sin(elapsedTime * 10 + m) * 0.42;
            }
          }
          continue;
        }

        if (a.species === 'sea_turtle') {
          a.orbitAngle += (a.walkSpeed / 12) * dt;
          const candX = a.homePos.x + Math.cos(a.orbitAngle) * 11;
          const candZ = a.homePos.z + Math.sin(a.orbitAngle) * 11;
          if (this.getTerrainHeight(candX, candZ) < WATER_LEVEL - 1.2) {
            a.pos.x = candX;
            a.pos.z = candZ;
          }
          a.rotY = Math.atan2(-Math.sin(a.orbitAngle), Math.cos(a.orbitAngle));
          const bob = Math.sin(elapsedTime * 2.1 + a.tickOffset) * 0.05;
          a.root.position.set(a.pos.x, WATER_LEVEL - 0.26 + bob, a.pos.z);
          a.root.rotation.set(0, a.rotY, 0);
          const stroke = Math.sin(elapsedTime * 3.8 + a.tickOffset) * 0.36;
          if (a.parts.leftWing) a.parts.leftWing.rotation.y = stroke;
          if (a.parts.rightWing) a.parts.rightWing.rotation.y = -stroke;
          continue;
        }

        if (a.species === 'dolphin') {
          a.orbitAngle += (a.walkSpeed / 22) * dt;
          const nextX = a.homePos.x + Math.cos(a.orbitAngle) * 22;
          const nextZ = a.homePos.z + Math.sin(a.orbitAngle) * 22;
          if (this.getTerrainHeight(nextX, nextZ) < WATER_LEVEL - 1.3) {
            a.pos.x = nextX;
            a.pos.z = nextZ;
          }
          a.rotY = Math.atan2(-Math.sin(a.orbitAngle), Math.cos(a.orbitAngle));

          if (a.aiMode === 'leap') {
            a.leapElapsed += dt;
            const p = Math.min(1, a.leapElapsed / a.leapDuration);
            const arcY = Math.sin(p * Math.PI) * 3.25;
            const pitch = (p - 0.5) * 1.45; // nose up on exit, dive head-first on entry
            a.root.position.set(a.pos.x, WATER_LEVEL - 0.35 + arcY, a.pos.z);
            a.root.rotation.set(pitch, a.rotY, 0, 'YXZ');
            if (p >= 1) {
              a.aiMode = 'swim';
              a.leapCooldown = isPlayerSailing ? 4.2 + Math.random() * 2.5 : 7.5 + Math.random() * 4.0;
              this.spawnSplashRing(a.pos.x, a.pos.z);
              if (distSq < 55 * 55) soundManager.playDolphinSplash();
            }
          } else {
            a.leapCooldown -= dt;
            const swimBob = Math.sin(elapsedTime * 3.4 + a.tickOffset) * 0.14;
            a.root.position.set(a.pos.x, WATER_LEVEL - 0.30 + swimBob, a.pos.z);
            a.root.rotation.set(swimBob * 0.35, a.rotY, 0, 'YXZ');
            if (a.leapCooldown <= 0 && distSq < 60 * 60) {
              a.aiMode = 'leap';
              a.leapElapsed = 0;
              this.spawnSplashRing(a.pos.x, a.pos.z);
              if (distSq < 55 * 55) soundManager.playDolphinSplash();
            }
          }
          if (a.parts.tail) {
            a.parts.tail.rotation.x = Math.sin(elapsedTime * 8.5 + a.tickOffset) * 0.42;
          }
          continue;
        }
      }

      // === LAND ANIMALS (Livestock, Huntable Game, Camels, Snow Fox) ===
      if (a.huntable && a.species !== 'boar' && a.aiMode !== 'flee' && distSq < 10 * 10) {
        // Deer, Rabbit & Snow Fox startle & flee when player gets close (< 10u)
        const awayLen = Math.max(0.01, Math.sqrt(distSq));
        a.aiMode = 'flee';
        a.modeTimer = 3.8;
        a.targetX = a.pos.x + (dx / awayLen) * 24;
        a.targetZ = a.pos.z + (dz / awayLen) * 24;
      }

      let isMoving = false;
      let isGrazing = false;
      let speedRatio = 0;

      if (a.aiMode === 'hostile') {
        a.modeTimer -= dt;
        const leashDistSq =
          (a.pos.x - a.homePos.x) * (a.pos.x - a.homePos.x) + (a.pos.z - a.homePos.z) * (a.pos.z - a.homePos.z);
        if (a.modeTimer <= 0 || leashDistSq > 28 * 28 || distSq > 28 * 28) {
          a.aiMode = 'wander';
          a.modeTimer = 3.0;
          a.targetX = a.homePos.x;
          a.targetZ = a.homePos.z;
        } else {
          a.targetX = playerPos.x;
          a.targetZ = playerPos.z;
          if (distSq > 2.0 * 2.0) {
            isMoving = this.moveLandAnimal(a, dt, a.fleeSpeed);
            speedRatio = 1.35;
          } else {
            a.rotY = Math.atan2(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
            if (a.attackCooldown <= 0) {
              a.attackCooldown = 1.65;
              this.callbacks.onWildBoarAttackPlayer(a.attackDamage, a.nameId);
            }
          }
        }
      } else if (a.aiMode === 'flee') {
        a.modeTimer -= dt;
        isMoving = this.moveLandAnimal(a, dt, a.fleeSpeed);
        speedRatio = 1.5;
        if (!isMoving || a.modeTimer <= 0) {
          a.aiMode = 'idle';
          a.modeTimer = 2.0;
        }
      } else {
        a.modeTimer -= dt;
        if (a.modeTimer <= 0) {
          const r = Math.random();
          if (r < 0.48) {
            a.aiMode = 'wander';
            a.modeTimer = 2.5 + Math.random() * 3.0;
            this.pickNewWanderTarget(a);
          } else if (r < 0.78) {
            a.aiMode = 'graze';
            a.modeTimer = 2.4 + Math.random() * 2.5;
          } else {
            a.aiMode = 'idle';
            a.modeTimer = 1.8 + Math.random() * 2.2;
          }
        }
        if (a.aiMode === 'wander') {
          isMoving = this.moveLandAnimal(a, dt, a.walkSpeed);
          speedRatio = 1.0;
          if (!isMoving) {
            a.aiMode = 'graze';
            a.modeTimer = 2.0;
          }
        } else if (a.aiMode === 'graze') {
          isGrazing = true;
        }
      }

      if (isMoving) {
        a.animPhase += dt * (a.species === 'rabbit' ? 14.5 : 8.5 * speedRatio);
      } else {
        a.animPhase += dt * 2.6;
      }

      // Cute bounce for rabbits hopping or happy livestock pet reaction
      let extraHopY = 0;
      if (a.petBounceTimer > 0) {
        extraHopY = Math.abs(Math.sin(a.petBounceTimer * Math.PI * 2.6)) * 0.45;
      } else if (a.species === 'rabbit' && isMoving) {
        extraHopY = Math.abs(Math.sin(a.animPhase)) * 0.34;
      }

      a.root.position.set(a.pos.x, a.pos.y + extraHopY, a.pos.z);
      a.root.rotation.set(0, a.rotY, 0);
      if (isNear) {
        this.animateLimbs(a, isMoving ? speedRatio : 0, isGrazing);
      }

      // Mini HP Bar ONLY shown when animal is hurt (woundedTimer > 0 && hp < maxHp)
      if (a.huntable && a.woundedTimer > 0 && a.hp < a.maxHp && hpSlotCursor < this.hpBarPool.length) {
        const slot = this.hpBarPool[hpSlotCursor++];
        slot.active = true;
        slot.group.visible = true;
        slot.group.position.set(a.pos.x, a.pos.y + a.hitHeight + 0.55, a.pos.z);
        slot.group.quaternion.copy(cameraQuat);
        const ratio = Math.max(0.02, a.hp / a.maxHp);
        slot.fillMesh.scale.x = ratio;
        slot.fillMesh.position.x = -(1 - ratio) * 0.54;
      }
    }
  }

  public dispose(): void {
    this.bank.dispose();
    this.hpBgGeo.dispose();
    this.hpFillGeo.dispose();
    this.hpBgMat.dispose();
    this.hpFillMat.dispose();
    this.heartGeo.dispose();
    this.heartMat.dispose();
    this.splashGeo.dispose();
    this.splashPool.forEach((s) => s.mat.dispose());
    this.parentGroup.remove(this.rootGroup);
  }
}
