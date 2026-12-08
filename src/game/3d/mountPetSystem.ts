import * as THREE from 'three';
import { MountHudState, MountId, PetId } from '../../types/game';
import { WATER_LEVEL } from './worldData';
import { soundManager } from '../audio';

export interface MountSpec {
  id: MountId;
  name: string;
  nameId: string;
  icon: string;
  price: number;
  moveSpeedBonus: number;
  jumpMultiplier: number;
  sprintStaminaMult: number;
  saddleOffsetY: number;
  saddleOffsetZ: number;
  isWolf: boolean;
  dustColor: number;
  descId: string;
  bonusBadgeId: string;
}

export interface PetSpec {
  id: PetId;
  name: string;
  nameId: string;
  icon: string;
  price: number;
  mode: 'ground' | 'flying';
  moveSpeedBonus: number;
  autoLootRadius: number;
  mpRegenBonus: number;
  expBonus: number;
  atkBonus: number;
  critBonus: number;
  descId: string;
  passiveBadgeId: string;
}

export const MOUNT_CATALOG: Record<MountId, MountSpec> = {
  meadow_steed: {
    id: 'meadow_steed',
    name: 'Meadow Steed',
    nameId: 'Kuda Cokelat Petualang',
    icon: '🐎',
    price: 600,
    moveSpeedBonus: 0.65,
    jumpMultiplier: 1.25,
    sprintStaminaMult: 0.85,
    saddleOffsetY: 0.68,
    saddleOffsetZ: -0.04,
    isWolf: false,
    dustColor: 0xe7d3b0,
    descId: 'Kuda jelajah cokelat tangkas pilihan pengembara Desa Utama Eldoria.',
    bonusBadgeId: '+65% Kecepatan Darat • Lompatan Lebih Tinggi',
  },
  royal_warhorse: {
    id: 'royal_warhorse',
    name: 'Royal Warhorse',
    nameId: 'Kuda Perang Astraea',
    icon: '🦄',
    price: 1800,
    moveSpeedBonus: 0.85,
    jumpMultiplier: 1.30,
    sprintStaminaMult: 0.50,
    saddleOffsetY: 0.69,
    saddleOffsetZ: -0.04,
    isWolf: false,
    dustColor: 0xfef3c7,
    descId: 'Kuda perang bangsawan berzirah pelana perak-emas kebanggaan kesatria Astraea.',
    bonusBadgeId: '+85% Kecepatan • -50% Biaya Stamina Sprint',
  },
  frost_direwolf: {
    id: 'frost_direwolf',
    name: 'Frost Direwolf',
    nameId: 'Serigala Salju Utara',
    icon: '🐺',
    price: 2600,
    moveSpeedBonus: 0.95,
    jumpMultiplier: 1.36,
    sprintStaminaMult: 0.65,
    saddleOffsetY: 0.55,
    saddleOffsetZ: -0.08,
    isWolf: true,
    dustColor: 0xbae6fd,
    descId: 'Serigala alfa berbulu putih-biru es dari Puncak Utara, sangat gesit di tanjakan pegunungan.',
    bonusBadgeId: '+95% Kecepatan • Lincah di Lereng Pegunungan',
  },
};

export const PET_CATALOG: Record<PetId, PetSpec> = {
  ember_fox: {
    id: 'ember_fox',
    name: 'Ember Fox',
    nameId: 'Rubah Mini Eldoria',
    icon: '🦊',
    price: 500,
    mode: 'ground',
    moveSpeedBonus: 0.08,
    autoLootRadius: 10.0,
    mpRegenBonus: 0,
    expBonus: 0,
    atkBonus: 0,
    critBonus: 0,
    descId: 'Rubah mini menggemaskan yang lincah memungut drop item dari kejauhan.',
    passiveBadgeId: '+8% Kecepatan Gerak & Auto-Loot Radius 10 Unit',
  },
  arcane_owl: {
    id: 'arcane_owl',
    name: 'Arcane Owl',
    nameId: 'Burung Hantu Sihir',
    icon: '🦉',
    price: 900,
    mode: 'flying',
    moveSpeedBonus: 0,
    autoLootRadius: 0,
    mpRegenBonus: 0.12,
    expBonus: 0.10,
    atkBonus: 0,
    critBonus: 0,
    descId: 'Pendamping bijak bermata rune biru yang melayang lembut di atas bahumu.',
    passiveBadgeId: '+12% Regen MP & +10% EXP dari Monster',
  },
  ember_drake: {
    id: 'ember_drake',
    name: 'Ember Drake',
    nameId: 'Anak Naga Bara',
    icon: '🐲',
    price: 1600,
    mode: 'flying',
    moveSpeedBonus: 0,
    autoLootRadius: 0,
    mpRegenBonus: 0,
    expBonus: 0,
    atkBonus: 0.08,
    critBonus: 0.05,
    descId: 'Anak naga mungil bersayap api emas yang membakar semangat tempurmu.',
    passiveBadgeId: '+8% Total ATK & +5% Peluang Critical',
  },
};

export const MOUNT_LIST: MountSpec[] = Object.values(MOUNT_CATALOG);
export const PET_LIST: PetSpec[] = Object.values(PET_CATALOG);

export interface PetPassiveBonuses {
  moveSpeedMult: number;
  autoLootRadius: number;
  mpRegenMult: number;
  expMult: number;
  atkMult: number;
  critBonus: number;
}

export interface MountPetSystemOptions {
  scene: THREE.Scene;
  parentGroup: THREE.Group;
  getTerrainHeight: (x: number, z: number) => number;
  onOpenStableShop: () => void;
  onMountHudChange?: (state: MountHudState) => void;
  onToast?: (msg: string, color?: string) => void;
}

interface MountRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  tailPivot: THREE.Group;
}

interface PetRig {
  root: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  frontLeftLeg?: THREE.Group;
  frontRightLeg?: THREE.Group;
  backLeftLeg?: THREE.Group;
  backRightLeg?: THREE.Group;
  tailPivot?: THREE.Group;
}

interface DustPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vz: number;
}

class SharedAssetBank {
  private materials: Map<string, THREE.MeshLambertMaterial> = new Map();
  private geometries: THREE.BufferGeometry[] = [];
  public readonly unitBox: THREE.BoxGeometry;
  public readonly unitCone: THREE.ConeGeometry;

  constructor() {
    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.unitCone = new THREE.ConeGeometry(0.5, 1, 5);
    this.geometries.push(this.unitBox, this.unitCone);
  }

  public getMat(hex: number, emissiveHex = 0x000000, emissiveIntensity = 0): THREE.MeshLambertMaterial {
    const key = `${hex}_${emissiveHex}_${emissiveIntensity}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new THREE.MeshLambertMaterial({
        color: hex,
        emissive: emissiveHex,
        emissiveIntensity,
        flatShading: true,
      });
      this.materials.set(key, m);
    }
    return m;
  }

  public box(
    sx: number,
    sy: number,
    sz: number,
    hex: number,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    emissiveHex = 0,
    emissiveInt = 0
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitBox, this.getMat(hex, emissiveHex, emissiveInt));
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  public cone(
    r: number,
    h: number,
    hex: number,
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    emissiveHex = 0,
    emissiveInt = 0
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitCone, this.getMat(hex, emissiveHex, emissiveInt));
    m.scale.set(r * 2, h, r * 2);
    m.position.set(px, py, pz);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.materials.clear();
  }
}

export class MountPetSystem {
  private readonly parentGroup: THREE.Group;
  private readonly rootGroup: THREE.Group;
  private readonly getTerrainHeight: (x: number, z: number) => number;
  private readonly onOpenStableShop: () => void;
  private readonly onMountHudChange?: (state: MountHudState) => void;
  private readonly onToast?: (msg: string, color?: string) => void;
  private readonly bank: SharedAssetBank;

  private readonly mountRigs: Partial<Record<MountId, MountRig>> = {};
  private readonly petRigs: Partial<Record<PetId, PetRig>> = {};
  private readonly dustPool: DustPuff[] = [];
  private readonly dustGeo: THREE.SphereGeometry;
  private dustCursor = 0;

  // Stable Master NPC inside Sanctuary Pasture
  public readonly stableNpcPos = new THREE.Vector3(37.5, 0, -61.5);
  private stableNpcGroup: THREE.Group | null = null;
  private stableNpcHead: THREE.Object3D | null = null;

  // Owned & Active State
  private ownedMounts: MountId[] = [];
  private activeMountId: MountId | null = null;
  private ownedPets: PetId[] = [];
  private activePetId: PetId | null = null;

  public isMounted = false;
  private canMountRightNow = true;
  private mountStridePhase = 0;
  private dustSpawnAccum = 0;
  private hoofSoundAccum = 0;

  // Companion smooth follow state
  private readonly petPos = new THREE.Vector3(20, 2, -48);
  private petRotY = 0;
  private petInitialized = false;
  private petStridePhase = 0;

  private lastHudSignature = '';

  constructor(options: MountPetSystemOptions) {
    this.parentGroup = options.parentGroup;
    this.getTerrainHeight = options.getTerrainHeight;
    this.onOpenStableShop = options.onOpenStableShop;
    this.onMountHudChange = options.onMountHudChange;
    this.onToast = options.onToast;
    this.bank = new SharedAssetBank();

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'MountAndPetRoot';
    this.parentGroup.add(this.rootGroup);

    // 12-slot pooled running dust particles (0 PointLight, 0 allocation per frame)
    this.dustGeo = new THREE.SphereGeometry(0.19, 5, 4);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe7d3b0,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.dustGeo, mat);
      mesh.visible = false;
      this.rootGroup.add(mesh);
      this.dustPool.push({ mesh, mat, active: false, age: 0, maxAge: 0.55, vx: 0, vz: 0 });
    }

    this.buildAllMounts();
    this.buildAllPets();
    this.buildSanctuaryStableArea();
  }

  // ============================================================================
  // BUILDERS: 3 LOW-POLY 3D MOUNTS + 3 CUTE 3D PETS + STABLE MASTER NPC
  // ============================================================================
  private buildHorseRig(variant: 'meadow_steed' | 'royal_warhorse'): MountRig {
    const isRoyal = variant === 'royal_warhorse';
    const coatHex = isRoyal ? 0xf8fafc : 0x8b4513;
    const maneHex = isRoyal ? 0xfbbf24 : 0x3b2214;
    const trimHex = isRoyal ? 0x1d4ed8 : 0x5c3a21;
    const saddleHex = isRoyal ? 0xf59e0b : 0x6b3a1e;

    const root = new THREE.Group();
    root.visible = false;

    const torso = this.bank.box(0.86, 0.78, 1.88, coatHex, 0, 1.18, 0);
    torso.castShadow = true;
    root.add(torso);

    // Armor caparison / chest plate for Astraea Royal Warhorse
    if (isRoyal) {
      root.add(this.bank.box(0.92, 0.52, 1.48, trimHex, 0, 1.10, -0.05));
      root.add(this.bank.box(0.96, 0.12, 1.50, 0xfbbf24, 0, 0.86, -0.05));
      root.add(this.bank.box(0.84, 0.42, 0.36, 0xcbd5e1, 0, 1.16, 0.88)); // silver breastplate
    }

    // Saddle & stirrup straps
    root.add(this.bank.box(0.94, 0.14, 0.68, saddleHex, 0, 1.56, -0.04));
    root.add(this.bank.box(0.76, 0.18, 0.16, 0x3b2214, 0, 1.62, 0.24)); // saddle pommel
    root.add(this.bank.box(0.96, 0.44, 0.10, 0x3b2214, 0, 1.24, 0.05)); // stirrup leather

    // Neck & Head pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.42, 0.82);
    headPivot.add(this.bank.box(0.40, 0.88, 0.44, coatHex, 0, 0.34, 0.16, 0.42, 0, 0));
    headPivot.add(this.bank.box(0.14, 0.78, 0.14, maneHex, 0, 0.40, -0.06, 0.42, 0, 0)); // flowing mane
    headPivot.add(this.bank.box(0.42, 0.38, 0.66, coatHex, 0, 0.74, 0.50, 0.26, 0, 0)); // head
    if (isRoyal) {
      // Gold knight chanfron & plume
      headPivot.add(this.bank.box(0.44, 0.24, 0.54, 0xcbd5e1, 0, 0.82, 0.48, 0.26, 0, 0));
      headPivot.add(this.bank.cone(0.10, 0.34, 0xfbbf24, 0, 1.06, 0.38, -0.25, 0, 0));
    }
    headPivot.add(this.bank.box(0.32, 0.24, 0.28, isRoyal ? 0xe2e8f0 : 0x5c3a21, 0, 0.62, 0.78, 0.26, 0, 0)); // muzzle
    headPivot.add(this.bank.box(0.06, 0.07, 0.07, 0x0f172a, -0.20, 0.80, 0.56));
    headPivot.add(this.bank.box(0.06, 0.07, 0.07, 0x0f172a, 0.20, 0.80, 0.56));
    headPivot.add(this.bank.cone(0.06, 0.22, coatHex, -0.14, 0.96, 0.34));
    headPivot.add(this.bank.cone(0.06, 0.22, coatHex, 0.14, 0.96, 0.34));
    root.add(headPivot);

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.88, z);
      p.add(this.bank.box(0.20, 0.78, 0.20, coatHex, 0, -0.39, 0));
      p.add(this.bank.box(0.22, 0.14, 0.22, 0x1e293b, 0, -0.81, 0));
      root.add(p);
      return p;
    };
    const frontLeftLeg = addLeg(-0.28, 0.66);
    const frontRightLeg = addLeg(0.28, 0.66);
    const backLeftLeg = addLeg(-0.28, -0.68);
    const backRightLeg = addLeg(0.28, -0.68);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.38, -0.94);
    tailPivot.add(this.bank.box(0.18, 0.74, 0.18, maneHex, 0, -0.34, -0.12, 0.32, 0, 0));
    root.add(tailPivot);

    this.rootGroup.add(root);
    return { root, headPivot, frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg, tailPivot };
  }

  private buildFrostWolfRig(): MountRig {
    const root = new THREE.Group();
    root.visible = false;

    const torso = this.bank.box(0.92, 0.72, 1.86, 0xf1f5f9, 0, 1.06, 0);
    torso.castShadow = true;
    root.add(torso);

    //Thick Arctic fur ruff & ice crystal spikes
    root.add(this.bank.box(1.04, 0.56, 0.76, 0xe0f2fe, 0, 1.18, 0.54));
    root.add(this.bank.box(0.96, 0.14, 0.66, 0x0284c7, 0, 1.42, -0.08)); // frost harness saddle
    root.add(this.bank.cone(0.10, 0.36, 0x38bdf8, -0.38, 1.48, 0.55, 0.2, 0, 0.35, 0x0ea5e9, 0.35));
    root.add(this.bank.cone(0.10, 0.36, 0x38bdf8, 0.38, 1.48, 0.55, 0.2, 0, -0.35, 0x0ea5e9, 0.35));

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.24, 0.88);
    headPivot.add(this.bank.box(0.62, 0.50, 0.58, 0xf8fafc, 0, 0.12, 0.22));
    headPivot.add(this.bank.box(0.32, 0.24, 0.44, 0xcbd5e1, 0, 0.04, 0.60)); // wolf snout
    headPivot.add(this.bank.box(0.12, 0.10, 0.10, 0x0f172a, 0, 0.12, 0.82)); // nose
    headPivot.add(this.bank.box(0.08, 0.07, 0.07, 0x38bdf8, -0.22, 0.22, 0.48, 0, 0, 0, 0x38bdf8, 0.65)); // glowing cyan eyes
    headPivot.add(this.bank.box(0.08, 0.07, 0.07, 0x38bdf8, 0.22, 0.22, 0.48, 0, 0, 0, 0x38bdf8, 0.65));
    headPivot.add(this.bank.cone(0.12, 0.32, 0xe2e8f0, -0.22, 0.48, 0.14));
    headPivot.add(this.bank.cone(0.12, 0.32, 0xe2e8f0, 0.22, 0.48, 0.14));
    root.add(headPivot);

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.78, z);
      p.add(this.bank.box(0.22, 0.68, 0.22, 0xe2e8f0, 0, -0.34, 0));
      p.add(this.bank.box(0.25, 0.14, 0.26, 0x94a3b8, 0, -0.71, 0.03));
      root.add(p);
      return p;
    };
    const frontLeftLeg = addLeg(-0.32, 0.64);
    const frontRightLeg = addLeg(0.32, 0.64);
    const backLeftLeg = addLeg(-0.32, -0.66);
    const backRightLeg = addLeg(0.32, -0.66);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.16, -0.94);
    tailPivot.add(this.bank.box(0.28, 0.28, 0.78, 0xe0f2fe, 0, -0.08, -0.34, -0.35, 0, 0));
    root.add(tailPivot);

    this.rootGroup.add(root);
    return { root, headPivot, frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg, tailPivot };
  }

  private buildAllMounts(): void {
    this.mountRigs.meadow_steed = this.buildHorseRig('meadow_steed');
    this.mountRigs.royal_warhorse = this.buildHorseRig('royal_warhorse');
    this.mountRigs.frost_direwolf = this.buildFrostWolfRig();
  }

  private buildEmberFoxRig(): PetRig {
    const root = new THREE.Group();
    root.visible = false;

    root.add(this.bank.box(0.38, 0.34, 0.74, 0xea580c, 0, 0.40, 0));
    root.add(this.bank.box(0.30, 0.22, 0.32, 0xfef3c7, 0, 0.36, 0.26)); // cream chest
    root.add(this.bank.box(0.34, 0.28, 0.34, 0xf97316, 0, 0.60, 0.42)); // head
    root.add(this.bank.box(0.18, 0.14, 0.20, 0xfef3c7, 0, 0.54, 0.62)); // snout
    root.add(this.bank.box(0.06, 0.06, 0.06, 0x0f172a, 0, 0.57, 0.73)); // nose
    root.add(this.bank.box(0.05, 0.05, 0.05, 0x0f172a, -0.12, 0.64, 0.56));
    root.add(this.bank.box(0.05, 0.05, 0.05, 0x0f172a, 0.12, 0.64, 0.56));
    root.add(this.bank.cone(0.08, 0.20, 0xc2410c, -0.12, 0.80, 0.38));
    root.add(this.bank.cone(0.08, 0.20, 0xc2410c, 0.12, 0.80, 0.38));

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.46, -0.36);
    tailPivot.add(this.bank.box(0.20, 0.20, 0.52, 0xf97316, 0, 0.06, -0.22, 0.38, 0, 0));
    tailPivot.add(this.bank.box(0.18, 0.18, 0.18, 0xfefce8, 0, 0.14, -0.44, 0.38, 0, 0));
    root.add(tailPivot);

    const addLeg = (x: number, z: number): THREE.Group => {
      const p = new THREE.Group();
      p.position.set(x, 0.26, z);
      p.add(this.bank.box(0.10, 0.26, 0.10, 0x7c2d12, 0, -0.13, 0));
      root.add(p);
      return p;
    };
    const frontLeftLeg = addLeg(-0.13, 0.24);
    const frontRightLeg = addLeg(0.13, 0.24);
    const backLeftLeg = addLeg(-0.13, -0.24);
    const backRightLeg = addLeg(0.13, -0.24);

    this.rootGroup.add(root);
    return { root, tailPivot, frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg };
  }

  private buildArcaneOwlRig(): PetRig {
    const root = new THREE.Group();
    root.visible = false;

    root.add(this.bank.box(0.38, 0.46, 0.36, 0x4f46e5, 0, 0, 0));
    root.add(this.bank.box(0.30, 0.32, 0.14, 0xc7d2fe, 0, -0.02, 0.14)); // pale rune chest
    root.add(this.bank.box(0.32, 0.28, 0.30, 0x6366f1, 0, 0.32, 0.04)); // head
    root.add(this.bank.box(0.08, 0.08, 0.08, 0x38bdf8, -0.09, 0.34, 0.20, 0, 0, 0, 0x38bdf8, 0.65)); // glowing owl eyes
    root.add(this.bank.box(0.08, 0.08, 0.08, 0x38bdf8, 0.09, 0.34, 0.20, 0, 0, 0, 0x38bdf8, 0.65));
    root.add(this.bank.box(0.07, 0.07, 0.10, 0xfbbf24, 0, 0.28, 0.22)); // beak
    root.add(this.bank.cone(0.06, 0.14, 0x312e81, -0.13, 0.48, 0.02, 0, 0, 0.35));
    root.add(this.bank.cone(0.06, 0.14, 0x312e81, 0.13, 0.48, 0.02, 0, 0, -0.35));

    const lw = new THREE.Group();
    lw.position.set(-0.20, 0.10, 0);
    lw.add(this.bank.box(0.46, 0.05, 0.26, 0x818cf8, -0.23, 0, -0.04));
    root.add(lw);

    const rw = new THREE.Group();
    rw.position.set(0.20, 0.10, 0);
    rw.add(this.bank.box(0.46, 0.05, 0.26, 0x818cf8, 0.23, 0, -0.04));
    root.add(rw);

    this.rootGroup.add(root);
    return { root, leftWing: lw, rightWing: rw };
  }

  private buildEmberDrakeRig(): PetRig {
    const root = new THREE.Group();
    root.visible = false;

    root.add(this.bank.box(0.36, 0.34, 0.64, 0xb91c1c, 0, 0, 0));
    root.add(this.bank.box(0.28, 0.14, 0.50, 0xfbbf24, 0, -0.14, 0)); // golden belly
    root.add(this.bank.box(0.28, 0.26, 0.34, 0xdc2626, 0, 0.22, 0.40)); // head
    root.add(this.bank.cone(0.05, 0.18, 0xfde047, -0.10, 0.38, 0.32, -0.35, 0, 0.2));
    root.add(this.bank.cone(0.05, 0.18, 0xfde047, 0.10, 0.38, 0.32, -0.35, 0, -0.2));
    root.add(this.bank.box(0.06, 0.06, 0.06, 0xfef08a, -0.11, 0.25, 0.55, 0, 0, 0, 0xf59e0b, 0.6));
    root.add(this.bank.box(0.06, 0.06, 0.06, 0xfef08a, 0.11, 0.25, 0.55, 0, 0, 0, 0xf59e0b, 0.6));

    const lw = new THREE.Group();
    lw.position.set(-0.18, 0.12, 0.04);
    lw.add(this.bank.box(0.56, 0.04, 0.34, 0xf59e0b, -0.28, 0, -0.06));
    root.add(lw);

    const rw = new THREE.Group();
    rw.position.set(0.18, 0.12, 0.04);
    rw.add(this.bank.box(0.56, 0.04, 0.34, 0xf59e0b, 0.28, 0, -0.06));
    root.add(rw);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, -0.34);
    tailPivot.add(this.bank.box(0.12, 0.12, 0.52, 0x991b1b, 0, 0, -0.24));
    tailPivot.add(this.bank.cone(0.09, 0.22, 0xf97316, 0, 0.06, -0.52, -0.7, 0, 0, 0xf97316, 0.45));
    root.add(tailPivot);

    this.rootGroup.add(root);
    return { root, leftWing: lw, rightWing: rw, tailPivot };
  }

  private buildAllPets(): void {
    this.petRigs.ember_fox = this.buildEmberFoxRig();
    this.petRigs.arcane_owl = this.buildArcaneOwlRig();
    this.petRigs.ember_drake = this.buildEmberDrakeRig();
  }

  /** Places Pengurus Kandang NPC Raka & mini rustic stable prop beside Sanctuary grass pastures. */
  private buildSanctuaryStableArea(): void {
    const sy = Math.max(WATER_LEVEL + 1.0, this.getTerrainHeight(this.stableNpcPos.x, this.stableNpcPos.z));
    this.stableNpcPos.y = sy;

    const stableGroup = new THREE.Group();
    stableGroup.position.set(this.stableNpcPos.x, sy, this.stableNpcPos.z);

    // Hitching rail & wooden shelter signboard behind NPC
    stableGroup.add(this.bank.box(0.18, 1.9, 0.18, 0x5c3a21, -2.2, 0.95, -1.5));
    stableGroup.add(this.bank.box(0.18, 1.9, 0.18, 0x5c3a21, 2.2, 0.95, -1.5));
    stableGroup.add(this.bank.box(4.6, 0.18, 0.16, 0x78350f, 0, 1.45, -1.5));
    stableGroup.add(this.bank.box(1.6, 0.55, 0.14, 0xb45309, 0, 2.05, -1.5));
    // Golden hay bales
    stableGroup.add(this.bank.box(1.1, 0.72, 0.85, 0xeab308, -1.7, 0.36, -0.8, 0, 0.25, 0));
    stableGroup.add(this.bank.box(0.95, 0.66, 0.75, 0xfacc15, 1.85, 0.33, -0.9, 0, -0.2, 0));
    // Lantern (emissive without PointLight!)
    stableGroup.add(this.bank.box(0.24, 0.30, 0.24, 0xfde047, -2.2, 2.02, -1.5, 0, 0, 0, 0xfbbf24, 0.75));

    // NPC Raka (Pengurus Kandang)
    const npc = new THREE.Group();
    npc.position.set(0, 0, 0.35);
    npc.rotation.y = -0.35;
    npc.add(this.bank.box(0.46, 0.65, 0.28, 0x78350f, 0, 0.95, 0)); // vest
    npc.add(this.bank.box(0.42, 0.22, 0.30, 0xd97706, 0, 1.18, 0.02)); // scarf
    npc.add(this.bank.box(0.18, 0.62, 0.18, 0x1e293b, -0.14, 0.31, 0)); // left leg
    npc.add(this.bank.box(0.18, 0.62, 0.18, 0x1e293b, 0.14, 0.31, 0)); // right leg
    npc.add(this.bank.box(0.16, 0.54, 0.16, 0x92400e, -0.34, 0.95, 0)); // left arm
    npc.add(this.bank.box(0.16, 0.54, 0.16, 0x92400e, 0.34, 0.95, 0)); // right arm
    const head = new THREE.Group();
    head.position.set(0, 1.46, 0);
    head.add(this.bank.box(0.38, 0.38, 0.38, 0xfdd5b1, 0, 0, 0));
    head.add(this.bank.box(0.72, 0.10, 0.72, 0xf59e0b, 0, 0.22, 0)); // rancher straw hat brim
    head.add(this.bank.box(0.42, 0.24, 0.42, 0xd97706, 0, 0.34, 0));
    npc.add(head);
    this.stableNpcHead = head;
    stableGroup.add(npc);

    this.stableNpcGroup = stableGroup;
    this.rootGroup.add(stableGroup);
  }

  // ============================================================================
  // OWNERSHIP, SELECTION & MOUNTING API
  // ============================================================================
  public syncOwnershipState(state: {
    ownedMounts?: MountId[];
    activeMountId?: MountId | null;
    ownedPets?: PetId[];
    activePetId?: PetId | null;
  }): void {
    this.ownedMounts = Array.isArray(state.ownedMounts) ? [...state.ownedMounts] : [];
    const nextMount = state.activeMountId && this.ownedMounts.includes(state.activeMountId) ? state.activeMountId : this.ownedMounts[0] ?? null;
    if (nextMount !== this.activeMountId) {
      if (this.isMounted && !nextMount) {
        this.dismountMount(undefined, true);
      }
      this.activeMountId = nextMount;
      this.syncActiveMountModelVisibility();
    } else {
      this.activeMountId = nextMount;
    }

    this.ownedPets = Array.isArray(state.ownedPets) ? [...state.ownedPets] : [];
    const nextPet = state.activePetId && this.ownedPets.includes(state.activePetId) ? state.activePetId : null;
    if (nextPet !== this.activePetId) {
      this.activePetId = nextPet;
      this.syncActivePetVisibility();
    }
    this.emitHudState();
  }

  private syncActiveMountModelVisibility(): void {
    (Object.keys(this.mountRigs) as MountId[]).forEach((mId) => {
      const rig = this.mountRigs[mId];
      if (rig) {
        rig.root.visible = this.isMounted && mId === this.activeMountId;
      }
    });
  }

  private syncActivePetVisibility(): void {
    (Object.keys(this.petRigs) as PetId[]).forEach((pId) => {
      const rig = this.petRigs[pId];
      if (rig) {
        rig.root.visible = pId === this.activePetId;
      }
    });
  }

  public getOwnedMounts(): MountId[] {
    return [...this.ownedMounts];
  }

  public getActiveMountId(): MountId | null {
    return this.activeMountId;
  }

  public getActiveMountSpec(): MountSpec | null {
    return this.activeMountId ? MOUNT_CATALOG[this.activeMountId] : null;
  }

  public getActivePetSpec(): PetSpec | null {
    return this.activePetId ? PET_CATALOG[this.activePetId] : null;
  }

  public getActivePetBonuses(): PetPassiveBonuses {
    const pet = this.getActivePetSpec();
    if (!pet) {
      return { moveSpeedMult: 1, autoLootRadius: 0, mpRegenMult: 1, expMult: 1, atkMult: 1, critBonus: 0 };
    }
    return {
      moveSpeedMult: 1 + pet.moveSpeedBonus,
      autoLootRadius: pet.autoLootRadius,
      mpRegenMult: 1 + pet.mpRegenBonus,
      expMult: 1 + pet.expBonus,
      atkMult: 1 + pet.atkBonus,
      critBonus: pet.critBonus,
    };
  }

  public getActiveMountSpeedMult(): number {
    if (!this.isMounted || !this.activeMountId) return 1.0;
    return 1 + MOUNT_CATALOG[this.activeMountId].moveSpeedBonus;
  }

  public getActiveMountJumpMult(): number {
    if (!this.isMounted || !this.activeMountId) return 1.0;
    return MOUNT_CATALOG[this.activeMountId].jumpMultiplier;
  }

  public getActiveMountSprintStaminaMult(): number {
    if (!this.isMounted || !this.activeMountId) return 1.0;
    return MOUNT_CATALOG[this.activeMountId].sprintStaminaMult;
  }

  public getSaddleOffsetY(): number {
    if (!this.isMounted || !this.activeMountId) return 0;
    return MOUNT_CATALOG[this.activeMountId].saddleOffsetY;
  }

  public getSaddleOffsetZ(): number {
    if (!this.isMounted || !this.activeMountId) return 0;
    return MOUNT_CATALOG[this.activeMountId].saddleOffsetZ;
  }

  public getHudState(): MountHudState {
    const mountSpec = this.getActiveMountSpec();
    const petSpec = this.getActivePetSpec();
    return {
      hasMount: this.ownedMounts.length > 0 && Boolean(mountSpec),
      isMounted: this.isMounted,
      activeMountId: this.activeMountId,
      activeMountName: mountSpec?.nameId ?? 'Belum Ada Tunggangan',
      speedBonusPct: mountSpec ? Math.round(mountSpec.moveSpeedBonus * 100) : 0,
      activePetId: this.activePetId,
      activePetName: petSpec?.nameId ?? 'Tidak Ada Pet',
      canMountNow: this.canMountRightNow,
    };
  }

  private emitHudState(): void {
    const st = this.getHudState();
    const sig = `${st.hasMount}|${st.isMounted}|${st.activeMountId}|${st.activePetId}|${st.canMountNow}`;
    if (sig !== this.lastHudSignature) {
      this.lastHudSignature = sig;
      this.onMountHudChange?.(st);
    }
  }

  // ============================================================================
  // POOLED DUST PARTICLES
  // ============================================================================
  private spawnDustPuff(x: number, y: number, z: number, colorHex: number, spread = 0.8): void {
    const slot = this.dustPool[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.48;
    slot.vx = (Math.random() - 0.5) * spread;
    slot.vz = (Math.random() - 0.5) * spread;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.62;
    slot.mesh.position.set(x + (Math.random() - 0.5) * 0.45, y + 0.14, z + (Math.random() - 0.5) * 0.45);
    slot.mesh.scale.setScalar(0.85);
    slot.mesh.visible = true;
  }

  // ============================================================================
  // MOUNT / DISMOUNT & STABLE MASTER INTERACT
  // ============================================================================
  public toggleMount(playerPos: THREE.Vector3, playerRotY: number, ctx: { isInInterior: boolean; isSailing: boolean; isSwimming: boolean }): boolean {
    if (this.isMounted) {
      return this.dismountMount();
    }
    return this.mountActive(playerPos, playerRotY, ctx);
  }

  public mountActive(playerPos: THREE.Vector3, playerRotY: number, ctx: { isInInterior: boolean; isSailing: boolean; isSwimming: boolean }): boolean {
    if (this.isMounted) return false;
    if (this.ownedMounts.length === 0 || !this.activeMountId) {
      this.onToast?.('Belum punya tunggangan! Kunjungi Raka Pengurus Kandang di Desa Utama.', '#fbbf24');
      return false;
    }
    if (ctx.isInInterior) {
      this.onToast?.('Tidak dapat memanggil tunggangan di dalam ruangan.', '#f59e0b');
      return false;
    }
    if (ctx.isSailing || ctx.isSwimming) {
      this.onToast?.('Tidak dapat memanggil tunggangan di atas kapal atau di air dalam!', '#f59e0b');
      return false;
    }
    const groundY = this.getTerrainHeight(playerPos.x, playerPos.z);
    if (groundY < WATER_LEVEL - 0.5) {
      this.onToast?.('Air terlalu dalam untuk menunggang!', '#38bdf8');
      return false;
    }

    const spec = MOUNT_CATALOG[this.activeMountId];
    this.isMounted = true;
    this.mountStridePhase = 0;
    this.syncActiveMountModelVisibility();

    const rig = this.mountRigs[this.activeMountId];
    if (rig) {
      rig.root.position.copy(playerPos);
      rig.root.rotation.set(0, playerRotY, 0);
    }

    for (let i = 0; i < 4; i++) {
      this.spawnDustPuff(playerPos.x, playerPos.y, playerPos.z, spec.dustColor, 2.2);
    }
    soundManager.playMountSummon(spec.isWolf);
    this.onToast?.(`${spec.icon} Menunggangi ${spec.nameId} (+${Math.round(spec.moveSpeedBonus * 100)}% Kecepatan)!`, '#fbbf24');
    this.emitHudState();
    return true;
  }

  public dismountMount(reasonText?: string, silent = false): boolean {
    if (!this.isMounted) return false;
    this.isMounted = false;
    this.syncActiveMountModelVisibility();
    if (!silent && reasonText) {
      this.onToast?.(reasonText, '#38bdf8');
    }
    this.emitHudState();
    return true;
  }

  public getNearestInteractable(playerPos: THREE.Vector3, isInInterior: boolean, isSailing: boolean): { prompt: string; action: () => void } | null {
    if (isInInterior || isSailing) return null;
    const dist = Math.hypot(playerPos.x - this.stableNpcPos.x, playerPos.z - this.stableNpcPos.z);
    if (dist <= 3.9) {
      return {
        prompt: '[E] / [F] Buka Toko Kandang: Mount & Pet (Raka)',
        action: () => this.onOpenStableShop(),
      };
    }
    return null;
  }

  // ============================================================================
  // UPDATE LOOP (Mount Strides, Dust Pool, Pet Companion Following AI)
  // ============================================================================
  public update(
    delta: number,
    elapsedTime: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    isMoving: boolean,
    isSprinting: boolean,
    isGrounded: boolean,
    ctx: { isInInterior: boolean; isSailing: boolean; isSwimming: boolean }
  ): number {
    this.canMountRightNow = !ctx.isInInterior && !ctx.isSailing && !ctx.isSwimming && Boolean(this.activeMountId);

    // 1. Update pooled dust puffs cleanly
    for (let i = 0; i < this.dustPool.length; i++) {
      const slot = this.dustPool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const p = slot.age / slot.maxAge;
      slot.mesh.position.x += slot.vx * delta;
      slot.mesh.position.y += 0.55 * delta;
      slot.mesh.position.z += slot.vz * delta;
      const sc = 0.85 + p * 0.9;
      slot.mesh.scale.setScalar(sc);
      slot.mat.opacity = 0.62 * (1 - p);
    }

    // Subtle idle head nod on Sanctuary Stable Master
    if (this.stableNpcGroup && !ctx.isInInterior) {
      const dStableSq = (playerPos.x - this.stableNpcPos.x) ** 2 + (playerPos.z - this.stableNpcPos.z) ** 2;
      this.stableNpcGroup.visible = dStableSq < 140 * 140;
      if (this.stableNpcHead && this.stableNpcGroup.visible) {
        this.stableNpcHead.rotation.y = Math.sin(elapsedTime * 1.4) * 0.16;
      }
    }

    // 2. Active Mount safety check & 4-legged gallop/trot animation
    let riderBobOffsetY = 0;
    if (this.isMounted && this.activeMountId) {
      const groundH = this.getTerrainHeight(playerPos.x, playerPos.z);
      if (ctx.isInInterior || ctx.isSailing || ctx.isSwimming || groundH < WATER_LEVEL - 0.6) {
        this.dismountMount('⚠️ Turun otomatis dari tunggangan untuk keselamatan!', false);
      } else {
        const spec = MOUNT_CATALOG[this.activeMountId];
        const rig = this.mountRigs[this.activeMountId];
        if (rig) {
          rig.root.visible = true;
          if (isMoving && isGrounded) {
            const strideSpeed = isSprinting ? 14.5 : 9.2;
            this.mountStridePhase += delta * strideSpeed;
            const sinA = Math.sin(this.mountStridePhase);
            const sinB = Math.sin(this.mountStridePhase + Math.PI * 0.75);
            const swingAmp = isSprinting ? 0.72 : 0.46;

            rig.frontLeftLeg.rotation.x = sinA * swingAmp;
            rig.frontRightLeg.rotation.x = (spec.isWolf || isSprinting ? sinB : -sinA) * swingAmp;
            rig.backLeftLeg.rotation.x = -sinA * swingAmp;
            rig.backRightLeg.rotation.x = -(spec.isWolf || isSprinting ? sinB : -sinA) * swingAmp;
            rig.headPivot.rotation.x = 0.08 + Math.sin(this.mountStridePhase * 1.0) * (isSprinting ? 0.14 : 0.07);
            rig.tailPivot.rotation.x = 0.25 + Math.sin(this.mountStridePhase * 0.9) * 0.22;
            riderBobOffsetY = Math.abs(sinA) * (isSprinting ? 0.12 : 0.06);

            // Pooled hoof dust trail + throttled hoof audio
            this.dustSpawnAccum += delta * (isSprinting ? 12 : 6);
            if (this.dustSpawnAccum >= 1) {
              this.dustSpawnAccum = 0;
              this.spawnDustPuff(
                playerPos.x - Math.sin(playerRotY) * 0.85,
                playerPos.y,
                playerPos.z - Math.cos(playerRotY) * 0.85,
                spec.dustColor,
                isSprinting ? 1.4 : 0.7
              );
            }
            this.hoofSoundAccum -= delta;
            if (this.hoofSoundAccum <= 0) {
              this.hoofSoundAccum = isSprinting ? 0.24 : 0.38;
              soundManager.playMountHoofStep(isSprinting, spec.isWolf);
            }
          } else {
            // Calm idle breathing on mount
            rig.frontLeftLeg.rotation.x = THREE.MathUtils.lerp(rig.frontLeftLeg.rotation.x, 0, Math.min(1, delta * 10));
            rig.frontRightLeg.rotation.x = THREE.MathUtils.lerp(rig.frontRightLeg.rotation.x, 0, Math.min(1, delta * 10));
            rig.backLeftLeg.rotation.x = THREE.MathUtils.lerp(rig.backLeftLeg.rotation.x, 0, Math.min(1, delta * 10));
            rig.backRightLeg.rotation.x = THREE.MathUtils.lerp(rig.backRightLeg.rotation.x, 0, Math.min(1, delta * 10));
            rig.headPivot.rotation.x = Math.sin(elapsedTime * 1.8) * 0.05;
            rig.tailPivot.rotation.y = Math.sin(elapsedTime * 2.2) * 0.16;
            riderBobOffsetY = Math.sin(elapsedTime * 2.4) * 0.02;
          }

          rig.root.position.set(playerPos.x, playerPos.y + riderBobOffsetY * 0.65, playerPos.z);
          rig.root.rotation.set(0, playerRotY, 0);
        }
      }
    }

    // 3. Active Pet Companion AI (ground contour following vs hovering beside shoulder)
    if (this.activePetId) {
      const petSpec = PET_CATALOG[this.activePetId];
      const petRig = this.petRigs[this.activePetId];
      if (petRig) {
        if (!this.petInitialized) {
          this.petInitialized = true;
          this.petPos.set(playerPos.x + 1.4, playerPos.y + (petSpec.mode === 'flying' ? 1.85 : 0), playerPos.z - 1.2);
        }

        const fwdX = Math.sin(playerRotY);
        const fwdZ = Math.cos(playerRotY);
        const rightX = Math.cos(playerRotY);
        const rightZ = -Math.sin(playerRotY);

        if (petSpec.mode === 'ground') {
          // Ground pet hides neatly when sailing ocean boat; otherwise trots cleanly beside rear-right heel
          if (ctx.isSailing) {
            petRig.root.visible = false;
          } else {
            petRig.root.visible = true;
            const desiredX = playerPos.x + rightX * 1.18 - fwdX * 1.15;
            const desiredZ = playerPos.z + rightZ * 1.18 - fwdZ * 1.15;
            const dx = desiredX - this.petPos.x;
            const dz = desiredZ - this.petPos.z;
            const dist = Math.hypot(dx, dz);

            if (dist > 22.0) {
              this.petPos.set(desiredX, playerPos.y, desiredZ);
            } else if (dist > 0.35) {
              const followSpeed = Math.max(4.5, dist * 4.2);
              this.petPos.x += (dx / dist) * followSpeed * delta;
              this.petPos.z += (dz / dist) * followSpeed * delta;
              const tgtYaw = Math.atan2(dx, dz);
              let diff = tgtYaw - this.petRotY;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              this.petRotY += diff * Math.min(1, delta * 9.0);
              this.petStridePhase += delta * 13.5;
            } else {
              let diff = playerRotY - this.petRotY;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              this.petRotY += diff * Math.min(1, delta * 6.0);
            }

            const petGround = ctx.isInInterior ? playerPos.y : this.getTerrainHeight(this.petPos.x, this.petPos.z);
            const targetY = Math.max(petGround, WATER_LEVEL - 0.14);
            this.petPos.y = THREE.MathUtils.lerp(this.petPos.y, targetY, Math.min(1, delta * 12.0));

            const legSwing = dist > 0.35 ? Math.sin(this.petStridePhase) * 0.55 : 0;
            const hopY = dist > 0.35 ? Math.abs(Math.sin(this.petStridePhase)) * 0.08 : 0;
            if (petRig.frontLeftLeg) petRig.frontLeftLeg.rotation.x = legSwing;
            if (petRig.frontRightLeg) petRig.frontRightLeg.rotation.x = -legSwing;
            if (petRig.backLeftLeg) petRig.backLeftLeg.rotation.x = -legSwing;
            if (petRig.backRightLeg) petRig.backRightLeg.rotation.x = legSwing;
            if (petRig.tailPivot) petRig.tailPivot.rotation.y = Math.sin(elapsedTime * 5.2) * 0.35;

            petRig.root.position.set(this.petPos.x, this.petPos.y + hopY, this.petPos.z);
            petRig.root.rotation.set(0, this.petRotY, 0);
          }
        } else {
          // Flying pet (Arcane Owl on right shoulder / Ember Drake on left shoulder)
          petRig.root.visible = true;
          const sideSign = this.activePetId === 'ember_drake' ? -1.42 : 1.42;
          const desiredX = playerPos.x + rightX * sideSign - fwdX * 0.68;
          const desiredZ = playerPos.z + rightZ * sideSign - fwdZ * 0.68;
          const desiredY = playerPos.y + 1.85 + Math.sin(elapsedTime * 2.8) * 0.16;

          const distXZ = Math.hypot(desiredX - this.petPos.x, desiredZ - this.petPos.z);
          if (distXZ > 24.0) {
            this.petPos.set(desiredX, desiredY, desiredZ);
          } else {
            this.petPos.x = THREE.MathUtils.lerp(this.petPos.x, desiredX, Math.min(1, delta * 5.5));
            this.petPos.z = THREE.MathUtils.lerp(this.petPos.z, desiredZ, Math.min(1, delta * 5.5));
            this.petPos.y = THREE.MathUtils.lerp(this.petPos.y, desiredY, Math.min(1, delta * 6.5));
          }

          let diff = playerRotY - this.petRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.petRotY += diff * Math.min(1, delta * 7.5);

          const flap = Math.sin(elapsedTime * (this.activePetId === 'ember_drake' ? 11.5 : 8.5)) * 0.55;
          if (petRig.leftWing) petRig.leftWing.rotation.z = flap;
          if (petRig.rightWing) petRig.rightWing.rotation.z = -flap;
          if (petRig.tailPivot) petRig.tailPivot.rotation.y = Math.sin(elapsedTime * 5.5) * 0.25;

          petRig.root.position.copy(this.petPos);
          petRig.root.rotation.set(0, this.petRotY, 0);
        }
      }
    }

    this.emitHudState();
    return riderBobOffsetY;
  }

  public dispose(): void {
    this.bank.dispose();
    this.dustGeo.dispose();
    this.dustPool.forEach((d) => d.mat.dispose());
    this.parentGroup.remove(this.rootGroup);
  }
}
