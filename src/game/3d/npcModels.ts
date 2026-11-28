import * as THREE from 'three';

export type NpcArchetype =
  | 'guard'
  | 'merchant'
  | 'blacksmith'
  | 'cook'
  | 'scholar_mage'
  | 'royalty'
  | 'commander'
  | 'villager';

export type NpcRegionTheme =
  | 'eldoria'
  | 'astraea'
  | 'valkragor'
  | 'desert'
  | 'harbor'
  | 'mage_tower';

export type NpcIndicatorKind = 'quest_avail' | 'quest_ready' | 'trader' | 'dialogue' | 'none';

export type NpcWorkProp = 'none' | 'hoe' | 'rod' | 'basket' | 'hammer' | 'ladle' | 'staff' | 'tome';

export interface NpcVisualOptions {
  archetype: NpcArchetype;
  theme?: NpcRegionTheme;
  variantSeed?: number;
  hatStyle?: 'auto' | 'straw' | 'hood' | 'helm' | 'crown' | 'turban' | 'chef' | 'wizard' | 'hair' | 'cap';
  workProp?: NpcWorkProp;
  indicator?: NpcIndicatorKind;
  isElder?: boolean;
  isSultan?: boolean;
  scale?: number;
}

export interface NpcRig {
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  torchGroup?: THREE.Group;
  torchFlame?: THREE.Mesh;
  torchGlow?: THREE.Mesh;
  indicatorRoot: THREE.Group;
  indQuestAvail: THREE.Group;
  indQuestReady: THREE.Group;
  indTrader: THREE.Group;
  indDialogue: THREE.Group;
}

// ============================================================================
// SHARED GEOMETRY & MATERIAL CACHE (Zero redundant GPU allocations for 60+ NPCs)
// ============================================================================

const boxCache = new Map<string, THREE.BoxGeometry>();
const cylCache = new Map<string, THREE.CylinderGeometry>();
const sphereCache = new Map<string, THREE.SphereGeometry>();
const coneCache = new Map<string, THREE.ConeGeometry>();
const torusCache = new Map<string, THREE.TorusGeometry>();
const octCache = new Map<string, THREE.OctahedronGeometry>();
const lambertCache = new Map<string, THREE.MeshLambertMaterial>();
const stdCache = new Map<string, THREE.MeshStandardMaterial>();
const basicCache = new Map<string, THREE.MeshBasicMaterial>();

function geoBox(w: number, h: number, d: number): THREE.BoxGeometry {
  const k = `${w}_${h}_${d}`;
  let g = boxCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    boxCache.set(k, g);
  }
  return g;
}

function geoCyl(rt: number, rb: number, h: number, seg = 8): THREE.CylinderGeometry {
  const k = `${rt}_${rb}_${h}_${seg}`;
  let g = cylCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    cylCache.set(k, g);
  }
  return g;
}

function geoSphere(r: number, w = 8, h = 6): THREE.SphereGeometry {
  const k = `${r}_${w}_${h}`;
  let g = sphereCache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(r, w, h);
    sphereCache.set(k, g);
  }
  return g;
}

function geoCone(r: number, h: number, seg = 6): THREE.ConeGeometry {
  const k = `${r}_${h}_${seg}`;
  let g = coneCache.get(k);
  if (!g) {
    g = new THREE.ConeGeometry(r, h, seg);
    coneCache.set(k, g);
  }
  return g;
}

function geoTorus(r: number, tube: number, seg = 14): THREE.TorusGeometry {
  const k = `${r}_${tube}_${seg}`;
  let g = torusCache.get(k);
  if (!g) {
    g = new THREE.TorusGeometry(r, tube, 6, seg);
    torusCache.set(k, g);
  }
  return g;
}

function geoOct(r: number): THREE.OctahedronGeometry {
  const k = `${r}`;
  let g = octCache.get(k);
  if (!g) {
    g = new THREE.OctahedronGeometry(r, 0);
    octCache.set(k, g);
  }
  return g;
}

function matLambert(color: number, doubleSide = false): THREE.MeshLambertMaterial {
  const k = `${color}_${doubleSide ? 1 : 0}`;
  let m = lambertCache.get(k);
  if (!m) {
    m = new THREE.MeshLambertMaterial({
      color,
      flatShading: true,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    lambertCache.set(k, m);
  }
  return m;
}

function matStd(color: number, metalness = 0.25, roughness = 0.65, emissive = 0, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  const k = `${color}_${metalness}_${roughness}_${emissive}_${emissiveIntensity}`;
  let m = stdCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity,
      flatShading: true,
    });
    stdCache.set(k, m);
  }
  return m;
}

function matBasic(color: number, transparent = false, opacity = 1): THREE.MeshBasicMaterial {
  const k = `${color}_${transparent ? 1 : 0}_${opacity}`;
  let m = basicCache.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent,
      opacity,
      depthWrite: !transparent,
      side: THREE.DoubleSide,
    });
    basicCache.set(k, m);
  }
  return m;
}

// Color palettes for varied civilian villagers so crowds never look identical
const VILLAGER_TUNIC_PALETTE = [
  0xc2410c, // Terracotta
  0x15803d, // Forest Leaf
  0x2563eb, // Sky Indigo
  0xd97706, // Ochre Gold
  0x0d9488, // Oasis Teal
  0x9f1239, // Berry Wine
  0x65a30d, // Meadow Olive
  0x7e22ce, // Plum Cloth
  0x0284c7, // Harbor Azure
];

const SKIN_PALETTE = [0xffd180, 0xf3c694, 0xdca56c, 0xffe0b2];
const HAIR_PALETTE = [0x3e2723, 0x78350f, 0xd97706, 0x1e293b, 0x9ca3af];

function buildOverheadIndicatorGroup(): {
  indicatorRoot: THREE.Group;
  indQuestAvail: THREE.Group;
  indQuestReady: THREE.Group;
  indTrader: THREE.Group;
  indDialogue: THREE.Group;
} {
  const indicatorRoot = new THREE.Group();
  indicatorRoot.name = 'questIcon';
  indicatorRoot.position.y = 2.68;

  // 1. Gold Exclamation ('!') -> Side Quest / Main Story available
  const indQuestAvail = new THREE.Group();
  const goldMat = matBasic(0xfacc15);
  const exclBar = new THREE.Mesh(geoBox(0.14, 0.44, 0.14), goldMat);
  exclBar.position.y = 0.22;
  const exclDot = new THREE.Mesh(geoBox(0.14, 0.14, 0.14), goldMat);
  exclDot.position.y = -0.12;
  indQuestAvail.add(exclBar, exclDot);

  // 2. Emerald Green Question ('?') -> Quest Ready to Claim / Turn-in
  const indQuestReady = new THREE.Group();
  const greenMat = matBasic(0x34d399);
  const qTop = new THREE.Mesh(geoBox(0.30, 0.12, 0.12), greenMat);
  qTop.position.set(0, 0.42, 0);
  const qSide = new THREE.Mesh(geoBox(0.12, 0.22, 0.12), greenMat);
  qSide.position.set(0.10, 0.30, 0);
  const qMid = new THREE.Mesh(geoBox(0.22, 0.11, 0.12), greenMat);
  qMid.position.set(0.02, 0.16, 0);
  const qStem = new THREE.Mesh(geoBox(0.12, 0.14, 0.12), greenMat);
  qStem.position.set(0, 0.06, 0);
  const qDot = new THREE.Mesh(geoBox(0.13, 0.13, 0.13), greenMat);
  qDot.position.set(0, -0.13, 0);
  indQuestReady.add(qTop, qSide, qMid, qStem, qDot);

  // 3. Trader Coin / Service Medallion ('🪙')
  const indTrader = new THREE.Group();
  const coinBody = new THREE.Mesh(geoCyl(0.24, 0.24, 0.08, 12), matStd(0xf59e0b, 0.75, 0.25, 0xd97706, 0.45));
  coinBody.rotation.x = Math.PI / 2;
  coinBody.position.y = 0.14;
  const coinInner = new THREE.Mesh(geoBox(0.10, 0.22, 0.10), matBasic(0xfef08a));
  coinInner.position.y = 0.14;
  indTrader.add(coinBody, coinInner);

  // 4. Crisp White Speech Pill ('💬')
  const indDialogue = new THREE.Group();
  const bubble = new THREE.Mesh(geoBox(0.48, 0.30, 0.10), matBasic(0xf8fafc));
  bubble.position.y = 0.16;
  const tail = new THREE.Mesh(geoCone(0.09, 0.14, 4), matBasic(0xf8fafc));
  tail.rotation.x = Math.PI;
  tail.position.set(-0.08, -0.02, 0);
  const dotMat = matBasic(0x334155);
  for (const dx of [-0.13, 0, 0.13]) {
    const dot = new THREE.Mesh(geoBox(0.06, 0.06, 0.12), dotMat);
    dot.position.set(dx, 0.16, 0.01);
    indDialogue.add(dot);
  }
  indDialogue.add(bubble, tail);

  indicatorRoot.add(indQuestAvail, indQuestReady, indTrader, indDialogue);
  return { indicatorRoot, indQuestAvail, indQuestReady, indTrader, indDialogue };
}

export function setNpcIndicatorState(group: THREE.Group, indicator: NpcIndicatorKind): void {
  const rig = group.userData.npcRig as NpcRig | undefined;
  if (!rig) {
    const legacy = group.getObjectByName('questIcon');
    if (legacy) legacy.visible = indicator !== 'none';
    return;
  }
  rig.indQuestAvail.visible = indicator === 'quest_avail';
  rig.indQuestReady.visible = indicator === 'quest_ready';
  rig.indTrader.visible = indicator === 'trader';
  rig.indDialogue.visible = indicator === 'dialogue';
  rig.indicatorRoot.visible = indicator !== 'none';
}

function getGuardThemeColors(theme: NpcRegionTheme) {
  switch (theme) {
    case 'astraea':
      return { armor: 0xdbeafe, trim: 0x1d4ed8, crest: 0xf59e0b, plume: 0x2563eb };
    case 'valkragor':
      return { armor: 0x334155, trim: 0x991b1b, crest: 0xf59e0b, plume: 0xdc2626 };
    case 'desert':
      return { armor: 0xd97706, trim: 0xfef3c7, crest: 0xfbbf24, plume: 0x0d9488 };
    case 'mage_tower':
      return { armor: 0x312e81, trim: 0x38bdf8, crest: 0xc084fc, plume: 0x38bdf8 };
    default:
      return { armor: 0x94a3b8, trim: 0xb91c1c, crest: 0xf59e0b, plume: 0xdc2626 };
  }
}

/**
 * Procedural Profession 3D NPC Builder (guards, merchants, smiths, cooks, mages, royalty, commanders, villagers)
 * Zero dynamic lights and cached shared geometry/materials for rock-solid 60 FPS across 60+ NPCs.
 */
export function createNpcModel(options: NpcVisualOptions): THREE.Group {
  const {
    archetype,
    theme = 'eldoria',
    variantSeed = 1,
    hatStyle = 'auto',
    workProp = 'none',
    indicator = 'none',
    isElder = false,
    isSultan = false,
    scale = 1.0,
  } = options;

  const group = new THREE.Group();
  const seedAbs = Math.abs(Math.floor(variantSeed));
  const skinHex = SKIN_PALETTE[seedAbs % SKIN_PALETTE.length];
  const skinMat = matLambert(skinHex);
  const darkBootMat = matLambert(0x271911);
  const darkWoodMat = matLambert(0x5d4037);
  const goldMat = matStd(0xfbbf24, 0.85, 0.25);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.78;
  group.add(torsoPivot);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.96; // local inside torso -> world 1.74 before head offset
  torsoPivot.add(headPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.17, 0.78, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.17, 0.78, 0);
  group.add(leftLegPivot, rightLegPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.44, 0.72, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.44, 0.72, 0);
  torsoPivot.add(leftArmPivot, rightArmPivot);

  // Determine pants/robe silhouette & colors per archetype
  let torsoColor = VILLAGER_TUNIC_PALETTE[seedAbs % VILLAGER_TUNIC_PALETTE.length];
  let legColor = 0x334155;
  let torsoW = 0.62;
  let torsoH = 0.78;
  let torsoD = 0.38;
  let hasSkirtRobe = false;

  if (archetype === 'guard') {
    const gc = getGuardThemeColors(theme);
    torsoColor = gc.armor;
    legColor = theme === 'desert' ? 0x78350f : 0x475569;
    torsoW = 0.72;
    torsoH = 0.84;
    torsoD = 0.44;
  } else if (archetype === 'blacksmith') {
    torsoColor = theme === 'valkragor' ? 0x374151 : 0x5d4037;
    legColor = 0x1f2937;
    torsoW = 0.82;
    torsoH = 0.86;
    torsoD = 0.50;
  } else if (archetype === 'cook') {
    torsoColor = theme === 'desert' ? 0xb45309 : 0x991b1b;
    legColor = 0x334155;
    torsoW = 0.68;
  } else if (archetype === 'merchant') {
    torsoColor = theme === 'desert' ? 0x0f766e : theme === 'astraea' ? 0x1e40af : 0x15803d;
    legColor = 0x451a03;
    torsoW = 0.66;
  } else if (archetype === 'scholar_mage') {
    torsoColor = isElder ? 0x311b92 : theme === 'mage_tower' ? 0x1e1b4b : 0x312e81;
    legColor = torsoColor;
    hasSkirtRobe = true;
    torsoW = 0.64;
  } else if (archetype === 'royalty') {
    torsoColor = isSultan ? 0x0f766e : isElder ? 0x311b92 : 0xf8fafc;
    legColor = isSultan ? 0xfef3c7 : 0x991b1b;
    hasSkirtRobe = true;
    torsoW = 0.74;
    torsoH = 0.88;
  } else if (archetype === 'commander') {
    torsoColor = 0x1f2937;
    legColor = 0x334155;
    torsoW = 0.80;
    torsoH = 0.90;
    torsoD = 0.50;
  }

  const torsoMat =
    archetype === 'guard' || archetype === 'commander'
      ? matStd(torsoColor, 0.68, 0.32)
      : matLambert(torsoColor);
  const legMat = matLambert(legColor);

  // Legs + Boots (feet grounded at world Y = 0)
  if (hasSkirtRobe) {
    const skirt = new THREE.Mesh(geoCyl(0.34, 0.54, 0.82, 8), torsoMat);
    skirt.position.y = 0.41;
    skirt.castShadow = true;
    group.add(skirt);
    // Keep invisible/small foot tips for silhouette anchor
    for (const lp of [leftLegPivot, rightLegPivot]) {
      const shoe = new THREE.Mesh(geoBox(0.20, 0.14, 0.28), darkBootMat);
      shoe.position.set(0, -0.71, 0.04);
      lp.add(shoe);
    }
  } else {
    for (const lp of [leftLegPivot, rightLegPivot]) {
      const leg = new THREE.Mesh(geoBox(0.24, 0.54, 0.24), legMat);
      leg.position.y = -0.27;
      leg.castShadow = true;
      const boot = new THREE.Mesh(geoBox(0.26, 0.26, 0.30), darkBootMat);
      boot.position.set(0, -0.65, 0.03);
      lp.add(leg, boot);
    }
  }

  // Main Torso
  const chestMesh = new THREE.Mesh(geoBox(torsoW, torsoH, torsoD), torsoMat);
  chestMesh.position.y = 0.42;
  chestMesh.castShadow = true;
  torsoPivot.add(chestMesh);

  // Head + Facial Eyes
  const headMesh = new THREE.Mesh(geoBox(0.44, 0.44, 0.44), skinMat);
  headMesh.position.y = 0.20;
  torsoPivot.updateMatrix();
  headPivot.add(headMesh);

  const eyeMat = matBasic(0x1e293b);
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(geoBox(0.06, 0.06, 0.05), eyeMat);
    eye.position.set(ex, 0.22, 0.22);
    headPivot.add(eye);
  }

  // Arms (left & right with sleeve + hand)
  const buildArm = (pivot: THREE.Group, armMat: THREE.Material) => {
    const upper = new THREE.Mesh(geoBox(0.20, 0.52, 0.22), armMat);
    upper.position.y = -0.22;
    upper.castShadow = true;
    const hand = new THREE.Mesh(
      geoBox(0.17, 0.18, 0.18),
      archetype === 'blacksmith' ? matLambert(0x271911) : skinMat
    );
    hand.position.y = -0.54;
    pivot.add(upper, hand);
  };
  buildArm(leftArmPivot, torsoMat);
  buildArm(rightArmPivot, torsoMat);

  // Belt trim common across roles
  const belt = new THREE.Mesh(geoBox(torsoW + 0.04, 0.12, torsoD + 0.05), darkBootMat);
  belt.position.y = 0.09;
  torsoPivot.add(belt);

  // ============================================================================
  // PROFESSION-SPECIFIC GARMENTS, HEADGEAR & ACCESSORIES
  // ============================================================================
  let torchGroup: THREE.Group | undefined;
  let torchFlame: THREE.Mesh | undefined;
  let torchGlow: THREE.Mesh | undefined;

  if (archetype === 'guard') {
    const gc = getGuardThemeColors(theme);
    const armorTrimMat = matLambert(gc.trim, true);
    const plumeMat = matLambert(gc.plume);

    // Shoulder Pauldrons
    for (const sx of [-torsoW * 0.56, torsoW * 0.56]) {
      const pauldron = new THREE.Mesh(geoBox(0.26, 0.22, 0.34), torsoMat);
      pauldron.position.set(sx, 0.80, 0);
      torsoPivot.add(pauldron);
    }

    // Tabard / Trim
    const tabard = new THREE.Mesh(geoBox(0.36, 0.65, 0.06), armorTrimMat);
    tabard.position.set(0, 0.34, torsoD * 0.5 + 0.02);
    torsoPivot.add(tabard);

    // Headgear: Desert Turban+Crest OR Regional Steel Helmet
    if (theme === 'desert') {
      const turban = new THREE.Mesh(geoCyl(0.29, 0.27, 0.24, 10), matLambert(0xfef3c7));
      turban.position.y = 0.44;
      const band = new THREE.Mesh(geoTorus(0.26, 0.045, 10), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.44;
      const gem = new THREE.Mesh(geoOct(0.07), matBasic(0x0d9488));
      gem.position.set(0, 0.46, 0.27);
      headPivot.add(turban, band, gem);
    } else {
      const helm = new THREE.Mesh(geoBox(0.49, 0.32, 0.49), torsoMat);
      helm.position.y = 0.32;
      const crest = new THREE.Mesh(geoBox(0.11, 0.24, 0.52), plumeMat);
      crest.position.y = 0.54;
      headPivot.add(helm, crest);
      if (theme === 'valkragor') {
        for (const hx of [-0.28, 0.28]) {
          const horn = new THREE.Mesh(geoCone(0.06, 0.28, 5), goldMat);
          horn.position.set(hx, 0.52, 0);
          horn.rotation.z = hx < 0 ? 0.55 : -0.55;
          headPivot.add(horn);
        }
      }
    }

    // Halberd / Spear in right hand
    const shaft = new THREE.Mesh(geoCyl(0.035, 0.035, 2.35, 6), darkWoodMat);
    shaft.position.set(0.04, -0.05, 0.16);
    const spearHead = new THREE.Mesh(geoCone(0.11, 0.44, 4), matStd(0xe2e8f0, 0.85, 0.2));
    spearHead.position.set(0.04, 1.25, 0.16);
    rightArmPivot.add(shaft, spearHead);

    // Regional Shield on left arm outer face
    const shield = new THREE.Mesh(
      geoBox(0.08, 0.62, 0.46),
      theme === 'astraea' ? matLambert(0x1d4ed8) : theme === 'desert' ? goldMat : matLambert(0x475569)
    );
    shield.position.set(-0.14, -0.26, 0.05);
    const shieldBoss = new THREE.Mesh(geoSphere(0.10, 6, 5), goldMat);
    shieldBoss.position.set(-0.19, -0.26, 0.05);
    leftArmPivot.add(shield, shieldBoss);

    // Night Guard Burning Torch (hidden during daylight, enabled dynamically 18:30 - 05:30)
    torchGroup = new THREE.Group();
    torchGroup.position.set(-0.02, -0.45, 0.28);
    torchGroup.rotation.x = 0.65;
    torchGroup.visible = false;
    const tWood = new THREE.Mesh(geoCyl(0.045, 0.035, 0.72, 6), darkWoodMat);
    tWood.position.y = 0.28;
    const tCap = new THREE.Mesh(geoCyl(0.08, 0.05, 0.12, 6), matStd(0x1f2937, 0.7, 0.4));
    tCap.position.y = 0.64;
    torchFlame = new THREE.Mesh(geoCone(0.11, 0.34, 6), matBasic(0xff6b00));
    torchFlame.position.y = 0.82;
    const innerFlame = new THREE.Mesh(geoCone(0.06, 0.22, 5), matBasic(0xfef08a));
    innerFlame.position.y = 0.78;
    torchGlow = new THREE.Mesh(geoSphere(0.24, 6, 6), matBasic(0xff9e00, true, 0.28));
    torchGlow.position.y = 0.82;
    torchGroup.add(tWood, tCap, torchFlame, innerFlame, torchGlow);
    leftArmPivot.add(torchGroup);
  } else if (archetype === 'merchant') {
    const apronColor = theme === 'desert' ? 0xfef3c7 : 0xf5f5f4;
    const apron = new THREE.Mesh(geoBox(0.52, 0.70, 0.06), matLambert(apronColor));
    apron.position.set(0, 0.34, torsoD * 0.5 + 0.02);
    const vest = new THREE.Mesh(geoBox(torsoW + 0.05, 0.52, torsoD + 0.04), matLambert(0x78350f));
    vest.position.y = 0.52;
    // Backpack / spice bundle + coin pouches
    const backpack = new THREE.Mesh(geoBox(0.46, 0.52, 0.24), matLambert(0x92400e));
    backpack.position.set(0, 0.46, -torsoD * 0.5 - 0.12);
    const pouchL = new THREE.Mesh(geoSphere(0.10, 6, 6), goldMat);
    pouchL.position.set(0.32, 0.08, 0.18);
    const pouchR = new THREE.Mesh(geoSphere(0.10, 6, 6), matLambert(0x78350f));
    pouchR.position.set(-0.32, 0.08, 0.18);
    torsoPivot.add(apron, vest, backpack, pouchL, pouchR);

    // Merchant Headgear
    const resolvedHat = hatStyle !== 'auto' ? hatStyle : theme === 'desert' ? 'turban' : theme === 'astraea' ? 'cap' : 'straw';
    if (resolvedHat === 'turban') {
      const turb = new THREE.Mesh(geoCyl(0.29, 0.28, 0.26, 10), matLambert(0xf8fafc));
      turb.position.y = 0.45;
      const jewel = new THREE.Mesh(geoOct(0.06), matBasic(0xef4444));
      jewel.position.set(0, 0.47, 0.28);
      headPivot.add(turb, jewel);
    } else if (resolvedHat === 'straw') {
      const brim = new THREE.Mesh(geoCyl(0.50, 0.50, 0.05, 10), matLambert(0xfde047));
      brim.position.y = 0.42;
      const top = new THREE.Mesh(geoCyl(0.24, 0.28, 0.20, 10), matLambert(0xeab308));
      top.position.y = 0.52;
      headPivot.add(brim, top);
    } else if (resolvedHat === 'hood') {
      const hood = new THREE.Mesh(geoBox(0.51, 0.48, 0.51), matLambert(0x312e81, true));
      hood.position.set(0, 0.24, -0.04);
      headPivot.add(hood);
    } else {
      const cap = new THREE.Mesh(geoCyl(0.28, 0.26, 0.20, 8), matLambert(0xb91c1c));
      cap.position.y = 0.44;
      const feather = new THREE.Mesh(geoBox(0.05, 0.32, 0.05), matBasic(0xfacc15));
      feather.position.set(0.20, 0.56, 0);
      feather.rotation.z = -0.35;
      headPivot.add(cap, feather);
    }

    // Merchant Scroll or Vial in right hand
    const tome = new THREE.Mesh(geoBox(0.22, 0.28, 0.08), matLambert(0xfef3c7));
    tome.position.set(0.02, -0.54, 0.14);
    rightArmPivot.add(tome);
  } else if (archetype === 'blacksmith') {
    const leatherMat = matLambert(0x3e2723);
    const apron = new THREE.Mesh(geoBox(0.68, 0.86, 0.08), leatherMat);
    apron.position.set(0, 0.34, torsoD * 0.5 + 0.03);
    torsoPivot.add(apron);

    // Muscular Beard + Smithing Goggles
    const beard = new THREE.Mesh(geoBox(0.38, 0.32, 0.18), matLambert(theme === 'valkragor' ? 0x94a3b8 : 0x374151));
    beard.position.set(0, 0.02, 0.20);
    const band = new THREE.Mesh(geoBox(0.47, 0.10, 0.47), leatherMat);
    band.position.y = 0.38;
    const goggleL = new THREE.Mesh(geoCyl(0.07, 0.07, 0.06, 8), goldMat);
    goggleL.rotation.x = Math.PI / 2;
    goggleL.position.set(-0.11, 0.38, 0.25);
    const goggleR = goggleL.clone();
    goggleR.position.x = 0.11;
    headPivot.add(beard, band, goggleL, goggleR);

    // Heavy Smithing Hammer attached cleanly to right hand pivot!
    const handle = new THREE.Mesh(geoCyl(0.04, 0.04, 0.78, 6), darkWoodMat);
    handle.position.set(0, -0.56, 0.30);
    handle.rotation.x = Math.PI / 2;
    const headIron = new THREE.Mesh(
      geoBox(0.24, 0.28, 0.44),
      theme === 'valkragor'
        ? matStd(0x93c5fd, 0.7, 0.28, 0x2563eb, 0.35)
        : matStd(0x374151, 0.75, 0.3)
    );
    headIron.position.set(0, -0.56, 0.68);
    rightArmPivot.add(handle, headIron);
  } else if (archetype === 'cook') {
    // White Crisp Chef Apron + Tall Puffy Toque Hat + Ladle Spoon!
    const whiteMat = matLambert(0xf8fafc);
    const apron = new THREE.Mesh(geoBox(0.56, 0.78, 0.07), whiteMat);
    apron.position.set(0, 0.34, torsoD * 0.5 + 0.02);
    const neckerchief = new THREE.Mesh(geoBox(0.32, 0.14, 0.34), matLambert(0xd97706));
    neckerchief.position.y = 0.80;
    torsoPivot.add(apron, neckerchief);

    const toqueBand = new THREE.Mesh(geoCyl(0.24, 0.24, 0.18, 10), whiteMat);
    toqueBand.position.y = 0.48;
    const toquePuff = new THREE.Mesh(geoSphere(0.30, 10, 8), whiteMat);
    toquePuff.scale.set(1.05, 0.85, 1.05);
    toquePuff.position.y = 0.66;
    headPivot.add(toqueBand, toquePuff);

    // Wooden Cooking Ladle Spoon in right hand
    const ladleShaft = new THREE.Mesh(geoCyl(0.03, 0.03, 0.75, 6), matLambert(0xa16207));
    ladleShaft.position.set(0, -0.56, 0.28);
    ladleShaft.rotation.x = Math.PI / 2;
    const ladleBowl = new THREE.Mesh(geoSphere(0.11, 6, 6), matLambert(0x92400e));
    ladleBowl.position.set(0, -0.56, 0.64);
    rightArmPivot.add(ladleShaft, ladleBowl);
  } else if (archetype === 'scholar_mage') {
    const mageColor = isElder ? 0x311b92 : 0x4338ca;
    const collar = new THREE.Mesh(geoBox(0.74, 0.22, 0.50), goldMat);
    collar.position.y = 0.78;
    torsoPivot.add(collar);

    const beardOrHoodMat = matLambert(isElder ? 0xf1f5f9 : mageColor);
    if (isElder) {
      const beard = new THREE.Mesh(geoCone(0.18, 0.56, 6), beardOrHoodMat);
      beard.position.set(0, -0.02, 0.20);
      beard.rotation.x = -0.18;
      headPivot.add(beard);
    }

    const rHat = hatStyle !== 'auto' ? hatStyle : isElder || seedAbs % 2 === 0 ? 'wizard' : 'hood';
    if (rHat === 'wizard') {
      const brim = new THREE.Mesh(geoCyl(0.54, 0.54, 0.06, 10), matLambert(mageColor));
      brim.position.y = 0.43;
      const cone = new THREE.Mesh(geoCone(0.34, 0.78, 8), matLambert(mageColor));
      cone.position.set(0, 0.78, -0.06);
      cone.rotation.x = -0.18;
      headPivot.add(brim, cone);
    } else {
      const hood = new THREE.Mesh(geoBox(0.52, 0.50, 0.52), matLambert(mageColor, true));
      hood.position.set(0, 0.25, -0.03);
      const circlet = new THREE.Mesh(geoTorus(0.25, 0.03, 12), goldMat);
      circlet.rotation.x = Math.PI / 2;
      circlet.position.y = 0.36;
      headPivot.add(hood, circlet);
    }

    // Glowing Crystal Staff in right arm
    const staff = new THREE.Mesh(geoCyl(0.038, 0.038, 1.95, 6), darkWoodMat);
    staff.position.set(0.04, -0.05, 0.16);
    const orb = new THREE.Mesh(
      geoOct(0.17),
      matBasic(theme === 'mage_tower' ? 0x38bdf8 : 0xc084fc)
    );
    orb.position.set(0.04, 0.98, 0.16);
    rightArmPivot.add(staff, orb);
  } else if (archetype === 'royalty') {
    const capeMat = matLambert(isSultan ? 0x0f766e : 0x991b1b, true);
    const chestGold = new THREE.Mesh(geoBox(torsoW + 0.04, 0.52, 0.14), goldMat);
    chestGold.position.set(0, 0.50, torsoD * 0.5 - 0.01);
    const cape = new THREE.Mesh(geoBox(0.88, 1.28, 0.07), capeMat);
    cape.position.set(0, 0.20, -torsoD * 0.5 - 0.04);
    cape.rotation.x = 0.08;
    torsoPivot.add(chestGold, cape);

    if (isSultan) {
      const turban = new THREE.Mesh(geoCyl(0.32, 0.28, 0.30, 10), matLambert(0xfef3c7));
      turban.position.y = 0.48;
      const band = new THREE.Mesh(geoTorus(0.30, 0.05, 12), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.45;
      const gem = new THREE.Mesh(geoOct(0.08), matBasic(0x14b8a6));
      gem.position.set(0, 0.50, 0.30);
      headPivot.add(turban, band, gem);
    } else {
      const crownBase = new THREE.Mesh(geoCyl(0.28, 0.25, 0.18, 8), goldMat);
      crownBase.position.y = 0.48;
      const spikes = new THREE.Mesh(geoCone(0.30, 0.22, 6), goldMat);
      spikes.position.y = 0.62;
      spikes.rotation.x = Math.PI;
      const ruby = new THREE.Mesh(geoOct(0.07), matBasic(0xef4444));
      ruby.position.set(0, 0.52, 0.27);
      headPivot.add(crownBase, spikes, ruby);
    }

    const sceptre = new THREE.Mesh(geoCyl(0.032, 0.032, 1.75, 8), goldMat);
    sceptre.position.set(0.04, -0.05, 0.18);
    const orb = new THREE.Mesh(geoSphere(0.14, 8, 8), matBasic(isSultan ? 0x2dd4bf : 0x38bdf8));
    orb.position.set(0.04, 0.85, 0.18);
    rightArmPivot.add(sceptre, orb);
  } else if (archetype === 'commander') {
    const furMat = matLambert(0xd6d3d1);
    const mantle = new THREE.Mesh(geoBox(1.02, 0.30, 0.60), furMat);
    mantle.position.y = 0.82;
    const blade = new THREE.Mesh(geoBox(0.16, 1.95, 0.05), matStd(0x475569, 0.8, 0.25));
    blade.position.set(0, 0.52, -0.32);
    blade.rotation.z = 0.24;
    const hilt = new THREE.Mesh(geoBox(0.60, 0.10, 0.10), goldMat);
    hilt.position.set(-0.14, 1.38, -0.32);
    torsoPivot.add(mantle, blade, hilt);

    const helm = new THREE.Mesh(geoBox(0.49, 0.34, 0.49), matStd(0x1f2937, 0.75, 0.3));
    helm.position.y = 0.34;
    const hL = new THREE.Mesh(geoCone(0.07, 0.32, 4), goldMat);
    hL.position.set(-0.30, 0.54, 0);
    hL.rotation.z = 0.55;
    const hR = new THREE.Mesh(geoCone(0.07, 0.32, 4), goldMat);
    hR.position.set(0.30, 0.54, 0);
    hR.rotation.z = -0.55;
    headPivot.add(helm, hL, hR);

    const baton = new THREE.Mesh(geoCyl(0.04, 0.04, 0.9, 6), goldMat);
    baton.position.set(0, -0.46, 0.20);
    baton.rotation.x = 0.55;
    rightArmPivot.add(baton);
  } else {
    // Varied Civilian / Farmer / Angler
    const scarfColor = VILLAGER_TUNIC_PALETTE[(seedAbs + 3) % VILLAGER_TUNIC_PALETTE.length];
    const scarf = new THREE.Mesh(geoBox(torsoW * 0.78, 0.16, torsoD + 0.04), matLambert(scarfColor));
    scarf.position.y = 0.72;
    torsoPivot.add(scarf);

    const resolvedHat =
      hatStyle !== 'auto'
        ? hatStyle
        : workProp === 'hoe' || workProp === 'rod'
          ? 'straw'
          : theme === 'desert'
            ? 'turban'
            : seedAbs % 3 === 0
              ? 'cap'
              : 'hair';

    if (resolvedHat === 'straw') {
      const brim = new THREE.Mesh(geoCyl(0.56, 0.56, 0.05, 10), matLambert(0xfef08a));
      brim.position.y = 0.41;
      const top = new THREE.Mesh(geoCone(0.30, 0.26, 8), matLambert(0xfacc15));
      top.position.y = 0.54;
      headPivot.add(brim, top);
    } else if (resolvedHat === 'turban') {
      const wrap = new THREE.Mesh(geoCyl(0.27, 0.26, 0.24, 10), matLambert(seedAbs % 2 === 0 ? 0xf8fafc : 0x0d9488));
      wrap.position.y = 0.43;
      headPivot.add(wrap);
    } else if (resolvedHat === 'cap') {
      const cap = new THREE.Mesh(geoCyl(0.26, 0.25, 0.20, 8), matLambert(scarfColor));
      cap.position.y = 0.42;
      headPivot.add(cap);
    } else {
      const hairMat = matLambert(HAIR_PALETTE[seedAbs % HAIR_PALETTE.length]);
      const hairTop = new THREE.Mesh(geoBox(0.47, 0.20, 0.47), hairMat);
      hairTop.position.y = 0.40;
      const hairBack = new THREE.Mesh(geoBox(0.46, 0.34, 0.14), hairMat);
      hairBack.position.set(0, 0.22, -0.20);
      headPivot.add(hairTop, hairBack);
    }

    if (workProp === 'hoe') {
      const pole = new THREE.Mesh(geoCyl(0.03, 0.03, 1.8, 5), darkWoodMat);
      pole.position.set(0.04, -0.24, 0.24);
      pole.rotation.x = 0.45;
      const blade = new THREE.Mesh(geoBox(0.28, 0.06, 0.22), matStd(0x64748b, 0.7, 0.4));
      blade.position.set(0.04, -0.95, 0.62);
      rightArmPivot.add(pole, blade);
    } else if (workProp === 'rod') {
      const rod = new THREE.Mesh(geoCyl(0.025, 0.04, 2.5, 6), matLambert(0xa16207));
      rod.position.set(0.04, 0.10, 0.45);
      rod.rotation.x = -0.45;
      rightArmPivot.add(rod);
    } else if (workProp === 'basket') {
      const basket = new THREE.Mesh(geoCyl(0.24, 0.18, 0.28, 8), matLambert(0xb45309));
      basket.position.set(-0.04, -0.50, 0.24);
      leftArmPivot.add(basket);
    }
  }

  // Overhead indicator setup
  const inds = buildOverheadIndicatorGroup();
  group.add(inds.indicatorRoot);

  const rig: NpcRig = {
    torsoPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    torchGroup,
    torchFlame,
    torchGlow,
    ...inds,
  };
  group.userData.npcRig = rig;
  setNpcIndicatorState(group, indicator);

  if (scale !== 1.0) {
    group.scale.setScalar(scale);
  }

  return group;
}
