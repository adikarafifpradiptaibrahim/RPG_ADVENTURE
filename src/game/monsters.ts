import { EnemyData } from '../types/game';
import { getLandmarkLayout } from './3d/worldLayoutConfig';

export interface MonsterSpawnConfig {
  id: string;
  name: string;
  nameId: string;
  type: EnemyData['type'];
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  expReward: number;
  goldReward: number;
  pos: [number, number]; // [x, z]
  patrolRadius: number;
  aggroRange: number;
}

import { SAFE_ZONES, isInsideSafeZone as isInsideConfigSafeZone } from './3d/worldLayoutConfig';
export { SAFE_ZONES };

/**
 * Checks if a world coordinate (x, z) is inside the Sanctuary Village & Harbor Safe Zone.
 * Radius: 120 units around village plaza + 95 units around coastal harbor.
 */
export function isInsideSanctuarySafeZone(x: number, z: number): boolean {
  return Math.hypot(x - 20, z - -60) < 120 || Math.hypot(x - 20, z - 20) < 95;
}

export function isInsideValKragorSafeZone(x: number, z: number): boolean {
  return Math.hypot(x - 580, z - 130) < 110;
}

export function isInsideAstraeaSafeZone(x: number, z: number): boolean {
  return Math.hypot(x - 575, z - -495) < 130;
}

export function isInsideSolariaSafeZone(x: number, z: number): boolean {
  return Math.hypot(x - -540, z - -420) < 110 || Math.hypot(x - -540, z - -540) < 110;
}

/**
 * Global combined check for all inhabited civilization safe zones.
 * Ensures monsters do not harass players inside Sanctuary, Val-Kragor, Solaria, or Astraea Capital.
 */
export function isInsideSafeZone(x: number, z: number): boolean {
  return isInsideConfigSafeZone(x, z);
}


/**
 * 1. Meadow Slimes (Lv. 1)
 * Relocated to the Eastern Plains & Outer Meadows (> 140 units from Sanctuary Village and Harbor)
 */
export const MEADOW_SLIME_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'slime_0',
    name: 'Meadow Slime',
    nameId: 'Slime Lembah Hijau',
    type: 'slime',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 7,
    defense: 2,
    expReward: 25,
    goldReward: 12,
    pos: [165, 15],
    patrolRadius: 8,
    aggroRange: 12,
  },
  {
    id: 'slime_1',
    name: 'Meadow Slime',
    nameId: 'Slime Lembah Hijau',
    type: 'slime',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 7,
    defense: 2,
    expReward: 25,
    goldReward: 12,
    pos: [175, 25],
    patrolRadius: 9,
    aggroRange: 12,
  },
  {
    id: 'slime_2',
    name: 'Meadow Slime',
    nameId: 'Slime Lembah Hijau',
    type: 'slime',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 7,
    defense: 2,
    expReward: 25,
    goldReward: 12,
    pos: [180, 8],
    patrolRadius: 8,
    aggroRange: 12,
  },
  {
    id: 'slime_3',
    name: 'Meadow Slime',
    nameId: 'Slime Lembah Hijau',
    type: 'slime',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 7,
    defense: 2,
    expReward: 25,
    goldReward: 12,
    pos: [168, -5],
    patrolRadius: 10,
    aggroRange: 12,
  },
  {
    id: 'slime_4',
    name: 'Meadow Slime',
    nameId: 'Slime Lembah Hijau',
    type: 'slime',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 7,
    defense: 2,
    expReward: 25,
    goldReward: 12,
    pos: [185, 30],
    patrolRadius: 10,
    aggroRange: 12,
  },
];

/**
 * 2. Northern Caldera Magma Slimes (Lv. 3)
 * Relocated deep into northern volcanic crags (> 85 units north from village)
 */
export const MAGMA_SLIME_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'magma_slime_0',
    name: 'Magma Slime',
    nameId: 'Slime Lava Pijar',
    type: 'magma_slime',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 6,
    expReward: 65,
    goldReward: 35,
    pos: [140, -410],
    patrolRadius: 8,
    aggroRange: 14,
  },
  {
    id: 'magma_slime_1',
    name: 'Magma Slime',
    nameId: 'Slime Lava Pijar',
    type: 'magma_slime',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 6,
    expReward: 65,
    goldReward: 35,
    pos: [150, -420],
    patrolRadius: 8,
    aggroRange: 14,
  },
  {
    id: 'magma_slime_2',
    name: 'Magma Slime',
    nameId: 'Slime Lava Pijar',
    type: 'magma_slime',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 6,
    expReward: 65,
    goldReward: 35,
    pos: [135, -430],
    patrolRadius: 9,
    aggroRange: 14,
  },
  {
    id: 'magma_slime_3',
    name: 'Magma Slime',
    nameId: 'Slime Lava Pijar',
    type: 'magma_slime',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 6,
    expReward: 65,
    goldReward: 35,
    pos: [145, -440],
    patrolRadius: 9,
    aggroRange: 14,
  },
];

/**
 * 3. Ancient Ruins Skeleton Sentinels (Lv. 2)
 * Relocated to the upstream outer Ancient Ruins of Vael (> 110 units west from village)
 */
export const SKELETON_SENTINEL_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'skeleton_0',
    name: 'Skeleton Sentinel',
    nameId: 'Prajurit Tengkorak Kuno',
    type: 'skeleton',
    level: 2,
    hp: 85,
    maxHp: 85,
    attack: 14,
    defense: 5,
    expReward: 55,
    goldReward: 30,
    pos: [-108, 28],
    patrolRadius: 10,
    aggroRange: 14,
  },
  {
    id: 'skeleton_1',
    name: 'Skeleton Sentinel',
    nameId: 'Prajurit Tengkorak Kuno',
    type: 'skeleton',
    level: 2,
    hp: 85,
    maxHp: 85,
    attack: 14,
    defense: 5,
    expReward: 55,
    goldReward: 30,
    pos: [-116, 36],
    patrolRadius: 11,
    aggroRange: 14,
  },
  {
    id: 'skeleton_2',
    name: 'Skeleton Sentinel',
    nameId: 'Prajurit Tengkorak Kuno',
    type: 'skeleton',
    level: 2,
    hp: 85,
    maxHp: 85,
    attack: 14,
    defense: 5,
    expReward: 55,
    goldReward: 30,
    pos: [-124, 44],
    patrolRadius: 10,
    aggroRange: 14,
  },
  {
    id: 'skeleton_3',
    name: 'Skeleton Sentinel',
    nameId: 'Prajurit Tengkorak Kuno',
    type: 'skeleton',
    level: 2,
    hp: 85,
    maxHp: 85,
    attack: 14,
    defense: 5,
    expReward: 55,
    goldReward: 30,
    pos: [-112, 50],
    patrolRadius: 10,
    aggroRange: 14,
  },
];

/**
 * 4. Deep Ruins Skeleton Necromancers (Lv. 4)
 * Located deep inside the ancient ruined sanctuary (> 130 units west)
 */
export const SKELETON_MAGE_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'skeleton_mage_0',
    name: 'Necromancer Lich',
    nameId: 'Penyihir Kematian Tengkorak',
    type: 'skeleton_mage',
    level: 4,
    hp: 120,
    maxHp: 120,
    attack: 22,
    defense: 4,
    expReward: 90,
    goldReward: 55,
    pos: [-128, 26],
    patrolRadius: 12,
    aggroRange: 18,
  },
  {
    id: 'skeleton_mage_1',
    name: 'Necromancer Lich',
    nameId: 'Penyihir Kematian Tengkorak',
    type: 'skeleton_mage',
    level: 4,
    hp: 120,
    maxHp: 120,
    attack: 22,
    defense: 4,
    expReward: 90,
    goldReward: 55,
    pos: [-136, 38],
    patrolRadius: 12,
    aggroRange: 18,
  },
  {
    id: 'skeleton_mage_2',
    name: 'Necromancer Lich',
    nameId: 'Penyihir Kematian Tengkorak',
    type: 'skeleton_mage',
    level: 4,
    hp: 120,
    maxHp: 120,
    attack: 22,
    defense: 4,
    expReward: 90,
    goldReward: 55,
    pos: [-132, 52],
    patrolRadius: 12,
    aggroRange: 18,
  },
];

/**
 * 5. Outer Coast Beach Goblins (Lv. 2)
 * Relocated along the distant coral coastline (> 110 units south-east)
 */
export const BEACH_GOBLIN_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'beach_goblin_0',
    name: 'Coast Crawler Goblin',
    nameId: 'Goblin Penjarah Pantai',
    type: 'goblin',
    level: 2,
    hp: 70,
    maxHp: 70,
    attack: 11,
    defense: 4,
    expReward: 40,
    goldReward: 22,
    pos: [88, 68],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'beach_goblin_1',
    name: 'Coast Crawler Goblin',
    nameId: 'Goblin Penjarah Pantai',
    type: 'goblin',
    level: 2,
    hp: 70,
    maxHp: 70,
    attack: 11,
    defense: 4,
    expReward: 40,
    goldReward: 22,
    pos: [98, 76],
    patrolRadius: 11,
    aggroRange: 13,
  },
  {
    id: 'beach_goblin_2',
    name: 'Coast Crawler Goblin',
    nameId: 'Goblin Penjarah Pantai',
    type: 'goblin',
    level: 2,
    hp: 70,
    maxHp: 70,
    attack: 11,
    defense: 4,
    expReward: 40,
    goldReward: 22,
    pos: [82, 84],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'beach_goblin_3',
    name: 'Coast Crawler Goblin',
    nameId: 'Goblin Penjarah Pantai',
    type: 'goblin',
    level: 2,
    hp: 70,
    maxHp: 70,
    attack: 11,
    defense: 4,
    expReward: 40,
    goldReward: 22,
    pos: [106, 88],
    patrolRadius: 12,
    aggroRange: 13,
  },
];

/**
 * 6. Mystic Forest Stone Golems (Lv. 4)
 * Relocated deep into eastern ancient pine forest (> 95 units east)
 */
export const FOREST_GOLEM_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'forest_golem_0',
    name: 'Ancient Stone Guardian',
    nameId: 'Golem Penjaga Hutan',
    type: 'golem',
    level: 4,
    hp: 175,
    maxHp: 175,
    attack: 20,
    defense: 12,
    expReward: 110,
    goldReward: 65,
    pos: [88, -38],
    patrolRadius: 10,
    aggroRange: 15,
  },
  {
    id: 'forest_golem_1',
    name: 'Ancient Stone Guardian',
    nameId: 'Golem Penjaga Hutan',
    type: 'golem',
    level: 4,
    hp: 175,
    maxHp: 175,
    attack: 20,
    defense: 12,
    expReward: 110,
    goldReward: 65,
    pos: [96, -48],
    patrolRadius: 11,
    aggroRange: 15,
  },
  {
    id: 'forest_golem_2',
    name: 'Ancient Stone Guardian',
    nameId: 'Golem Penjaga Hutan',
    type: 'golem',
    level: 4,
    hp: 175,
    maxHp: 175,
    attack: 20,
    defense: 12,
    expReward: 110,
    goldReward: 65,
    pos: [92, -26],
    patrolRadius: 10,
    aggroRange: 15,
  },
];

/**
 * 7. Deep Pine Canopy Venomous Spiders (Lv. 3)
 * Relocated deep into northern forest hollows (> 105 units north-east)
 */
export const FOREST_SPIDER_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'forest_spider_0',
    name: 'Venomfang Weaver',
    nameId: 'Laba-laba Racun Belantara',
    type: 'spider',
    level: 3,
    hp: 80,
    maxHp: 80,
    attack: 15,
    defense: 3,
    expReward: 60,
    goldReward: 32,
    pos: [82, -72],
    patrolRadius: 10,
    aggroRange: 16,
  },
  {
    id: 'forest_spider_1',
    name: 'Venomfang Weaver',
    nameId: 'Laba-laba Racun Belantara',
    type: 'spider',
    level: 3,
    hp: 80,
    maxHp: 80,
    attack: 15,
    defense: 3,
    expReward: 60,
    goldReward: 32,
    pos: [90, -80],
    patrolRadius: 10,
    aggroRange: 16,
  },
  {
    id: 'forest_spider_2',
    name: 'Venomfang Weaver',
    nameId: 'Laba-laba Racun Belantara',
    type: 'spider',
    level: 3,
    hp: 80,
    maxHp: 80,
    attack: 15,
    defense: 3,
    expReward: 60,
    goldReward: 32,
    pos: [96, -68],
    patrolRadius: 11,
    aggroRange: 16,
  },
  {
    id: 'forest_spider_3',
    name: 'Venomfang Weaver',
    nameId: 'Laba-laba Racun Belantara',
    type: 'spider',
    level: 3,
    hp: 80,
    maxHp: 80,
    attack: 15,
    defense: 3,
    expReward: 60,
    goldReward: 32,
    pos: [84, -88],
    patrolRadius: 10,
    aggroRange: 16,
  },
];

/**
 * 8. Frostpeak Glacier Frostfang Wolves (Lv. 5)
 * Positioned across the snowy mountain wilderness between Val-Kragor
 * and the relocated northern citadel of Astraea.
 */
export const FROST_WOLF_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'frost_wolf_0',
    name: 'Frostfang Glacier Wolf Alpha',
    nameId: 'Serigala Es Frostfang Alpha',
    type: 'frost_wolf',
    level: 5,
    hp: 150,
    maxHp: 150,
    attack: 24,
    defense: 12,
    expReward: 65,
    goldReward: 35,
    pos: [115, -75],
    patrolRadius: 10,
    aggroRange: 14,
  },
  {
    id: 'frost_wolf_1',
    name: 'Frostfang Glacier Stalker',
    nameId: 'Serigala Es Frostfang Pemburu',
    type: 'frost_wolf',
    level: 5,
    hp: 135,
    maxHp: 135,
    attack: 22,
    defense: 10,
    expReward: 55,
    goldReward: 28,
    pos: [135, -120],
    patrolRadius: 12,
    aggroRange: 14,
  },
  {
    id: 'frost_wolf_2',
    name: 'Frostfang Ridge Wolf',
    nameId: 'Serigala Es Punggung Frostpeak',
    type: 'frost_wolf',
    level: 5,
    hp: 140,
    maxHp: 140,
    attack: 23,
    defense: 11,
    expReward: 58,
    goldReward: 30,
    pos: [142, -170],
    patrolRadius: 11,
    aggroRange: 14,
  },
  {
    id: 'frost_wolf_3',
    name: 'Frostfang Snow Rover',
    nameId: 'Serigala Es Lembah Salju',
    type: 'frost_wolf',
    level: 5,
    hp: 130,
    maxHp: 130,
    attack: 21,
    defense: 10,
    expReward: 52,
    goldReward: 26,
    pos: [122, -220],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'frost_wolf_4',
    name: 'Frostfang Ice Hunter',
    nameId: 'Serigala Es Tebing Beku',
    type: 'frost_wolf',
    level: 5,
    hp: 138,
    maxHp: 138,
    attack: 22,
    defense: 11,
    expReward: 56,
    goldReward: 28,
    pos: [135, -250],
    patrolRadius: 12,
    aggroRange: 14,
  },
];

/**
 * 9. Shadowfen Gloom Marsh Crawlers & Bog Lurkers (Lv. 4 - 6)
 * Positioned across the murky swamp pools and glowing mushroom thickets
 */
export const SWAMP_CRAWLER_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'swamp_crawler_0',
    name: 'Toxic Marsh Crawler',
    nameId: 'Monster Lintah Rawa Bayangan',
    type: 'swamp_crawler',
    level: 4,
    hp: 110,
    maxHp: 110,
    attack: 18,
    defense: 6,
    expReward: 85,
    goldReward: 48,
    pos: [-95, 12],
    patrolRadius: 10,
    aggroRange: 14,
  },
  {
    id: 'swamp_crawler_1',
    name: 'Toxic Marsh Crawler',
    nameId: 'Monster Lintah Rawa Bayangan',
    type: 'swamp_crawler',
    level: 4,
    hp: 110,
    maxHp: 110,
    attack: 18,
    defense: 6,
    expReward: 85,
    goldReward: 48,
    pos: [-135, 22],
    patrolRadius: 12,
    aggroRange: 14,
  },
  {
    id: 'swamp_crawler_2',
    name: 'Gloomfen Bog Lurker',
    nameId: 'Pemangsa Rawa Gelap Gloomfen',
    type: 'swamp_crawler',
    level: 5,
    hp: 140,
    maxHp: 140,
    attack: 22,
    defense: 8,
    expReward: 105,
    goldReward: 60,
    pos: [-185, 15],
    patrolRadius: 12,
    aggroRange: 15,
  },
  {
    id: 'swamp_crawler_3',
    name: 'Gloomfen Bog Lurker',
    nameId: 'Pemangsa Rawa Gelap Gloomfen',
    type: 'swamp_crawler',
    level: 5,
    hp: 140,
    maxHp: 140,
    attack: 22,
    defense: 8,
    expReward: 105,
    goldReward: 60,
    pos: [-240, 32],
    patrolRadius: 14,
    aggroRange: 15,
  },
  {
    id: 'swamp_crawler_4',
    name: 'Ancient Abyssal Mire Fiend',
    nameId: 'Iblis Rawa Purba Abyssal',
    type: 'swamp_crawler',
    level: 6,
    hp: 175,
    maxHp: 175,
    attack: 26,
    defense: 10,
    expReward: 135,
    goldReward: 78,
    pos: [-285, 20],
    patrolRadius: 15,
    aggroRange: 16,
  },
];

export interface BossSkill {
  id: string;
  name: string;
  nameId: string;
  description: string;
  telegraphType: 'cone' | 'circle' | 'line';
  telegraphDuration: number;
  cooldown: number;
  damage: number;
  effect?: 'burn' | 'stun' | 'knockback' | 'knockup' | 'slow';
  effectDuration?: number;
}

export interface BossConfig {
  id: string;
  name: string;
  nameId: string;
  title: string;
  titleId: string;
  type: 'dragon' | 'titan' | 'worm';
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  attackRange: number;
  detectRange: number;
  expReward: number;
  goldReward: number;
  pos: [number, number];
  scale: [number, number, number];
  skills: BossSkill[];
}

export const IGNIS_DRAGON_BOSS_CONFIG: BossConfig = {
  id: 'boss_dragonfang',
  name: 'Ignis, The Primal Dragon',
  nameId: 'Ignis, Sang Naga Purba',
  title: 'Sovereign of the Molten Caldera',
  titleId: 'Penguasa Kaldera Lahar Purba',
  type: 'dragon',
  level: 12,
  hp: 1800,
  maxHp: 1800,
  attack: 46,
  defense: 22,
  speed: 2.8,
  attackRange: 5.5,
  detectRange: 64,
  expReward: 2200,
  goldReward: 1600,
  pos: [40, 840],
  scale: [4.2, 4.2, 4.2],
  skills: [
    {
      id: 'meteor_dive',
      name: 'Meteor Dive / Sky Crash',
      nameId: 'Terjun Meteor / Sky Crash',
      description: 'Naga melesat naik vertikal ke udara 14 unit, spiral hover, lalu menukik tajam menghantam tanah dengan direct damage 85 dan seismic shockwave 16 unit',
      telegraphType: 'circle',
      telegraphDuration: 1.0,
      cooldown: 18.0,
      damage: 85,
      effect: 'knockup',
      effectDuration: 1.2,
    },
    {
      id: 'dragon_claw',
      name: 'Dragon Claw Strike',
      nameId: 'Sabetan Cakar Naga',
      description: 'Menyabetkan cakar tajam ke arah pemain di jarak dekat dengan damage masif',
      telegraphType: 'circle',
      telegraphDuration: 0.7,
      cooldown: 2.5,
      damage: 50,
      effect: 'knockback',
      effectDuration: 0.3,
    },
    {
      id: 'flying_dash',
      name: 'Flying Dash / Gap Closer',
      nameId: 'Terbang Menukik Cepat',
      description: 'Naga mengepakkan sayap, terbang melayang 3 unit di atas tanah, lalu meluncur menukik cepat ke koordinat pemain untuk menutup jarak secara instan',
      telegraphType: 'line',
      telegraphDuration: 1.1,
      cooldown: 9.0,
      damage: 45,
      effect: 'knockback',
      effectDuration: 0.6,
    },
    {
      id: 'fireball_barrage',
      name: 'Fireball Barrage',
      nameId: 'Rentetan Bola Api Magma',
      description: 'Menembakkan 2 bola api magma berkecepatan tinggi ke arah pemain yang meledak di area benturan',
      telegraphType: 'circle',
      telegraphDuration: 0.9,
      cooldown: 5.0,
      damage: 42,
      effect: 'burn',
      effectDuration: 3.0,
    },
    {
      id: 'flame_breath',
      name: 'Flame Breath / Semburan Kipas',
      nameId: 'Semburan Lidah Api Kipas',
      description: 'Menarik nafas dan menyemburkan lidah api tebal berbentuk kerucut kipas 60 derajat ke depan selama 2.5 detik (Burn DoT)',
      telegraphType: 'cone',
      telegraphDuration: 2.5,
      cooldown: 10.0,
      damage: 32,
      effect: 'burn',
      effectDuration: 4.0,
    },
  ],
};

export const ANCIENT_TITAN_BOSS_CONFIG: BossConfig = {
  id: 'boss_titan',
  name: 'Obsidian Titan Golem',
  nameId: 'Sang Titan Kuno Obsidian',
  title: 'Ancient Colossus of the Colosseum Ruins',
  titleId: 'Raksasa Megalit Penguasa Colosseum',
  type: 'titan',
  level: 10,
  hp: 1350,
  maxHp: 1350,
  attack: 44,
  defense: 20,
  speed: 3.1,
  attackRange: 8.5,
  detectRange: 44,
  expReward: 1200,
  goldReward: 850,
  get pos(): [number, number] {
    const cfg = getLandmarkLayout('bossGolem') || getLandmarkLayout('kawah_boss');
    return [cfg?.x ?? 180, cfg?.z ?? -560];
  },
  scale: [1.0, 1.0, 1.0],
  skills: [
    {
      id: 'heavy_punch',
      name: 'Colossus Sweeping Cleave',
      nameId: 'Sapuan Lengan Raksasa',
      description: 'Ayunan lengan batu kolosal selebar 160° yang menghantam pemain sejauh 10 unit dengan knockback kuat',
      telegraphType: 'cone',
      telegraphDuration: 0.9,
      cooldown: 2.5,
      damage: 48,
      effect: 'knockback',
      effectDuration: 0.65,
    },
    {
      id: 'boulder_hurl',
      name: 'Molten Monolith Hurl',
      nameId: 'Lemparan Bongkah Megalit',
      description: 'Mengangkat bongkahan batu obsidian magma dan melemparnya secara parabola terukur ke arah pemain (Stun 0.7s)',
      telegraphType: 'circle',
      telegraphDuration: 1.0,
      cooldown: 6.5,
      damage: 55,
      effect: 'stun',
      effectDuration: 0.7,
    },
    {
      id: 'earth_fissure',
      name: 'Cascading Earth Fissure',
      nameId: 'Gelombang Retakan Bumi',
      description: 'Meninju lantai memicu jalur garis retakan sepanjang 44 unit dengan 10 pilar batu mencuat berurutan mengejar pemain',
      telegraphType: 'line',
      telegraphDuration: 1.1,
      cooldown: 8.0,
      damage: 55,
      effect: 'knockup',
      effectDuration: 1.0,
    },
    {
      id: 'seismic_slam',
      name: 'Cataclysmic Double Slam',
      nameId: 'Bogem Ganda Gempa Bumi',
      description: 'Mengangkat kedua lengan kolosal lalu membanting lantai Colosseum memicu ledakan magma & gelombang kejut merambat (2x beruntun di Fase 2)',
      telegraphType: 'circle',
      telegraphDuration: 1.4,
      cooldown: 12.5,
      damage: 70,
      effect: 'knockback',
      effectDuration: 1.0,
    },
    {
      id: 'titan_leap_slam',
      name: 'Colossal Leap Slam',
      nameId: 'Lompatan Kolosal Penghancur Tanah',
      description: 'Merunduk lalu melompat tinggi membentuk parabola berat setinggi 18 unit menghantam target (75 dmg) + cincin gelombang tanah merambat (lompati dengan Spasi!)',
      telegraphType: 'circle',
      telegraphDuration: 1.1,
      cooldown: 9.5,
      damage: 75,
      effect: 'knockup',
      effectDuration: 1.2,
    },
  ],
};

export const SPAWN_SANDWORM = {
  get x() { return getLandmarkLayout('desert_sandworm')?.x ?? -840; },
  get y() { return getLandmarkLayout('desert_sandworm')?.y ?? 0.5; },
  get z() { return getLandmarkLayout('desert_sandworm')?.z ?? -260; },
  get homeX() { return getLandmarkLayout('desert_sandworm')?.x ?? -840; },
  get homeZ() { return getLandmarkLayout('desert_sandworm')?.z ?? -260; },
  leashRadius: 68, // Bebas di Kawah Pusaran Solaria gurun barat yang luas
};

export const SPAWN_TITAN = {
  get x() { return getLandmarkLayout('bossGolem')?.x ?? 180; },
  get y() { return getLandmarkLayout('bossGolem')?.y ?? 4.5; },
  get z() { return getLandmarkLayout('bossGolem')?.z ?? -560; },
  get homeX() { return getLandmarkLayout('bossGolem')?.x ?? 180; },
  get homeZ() { return getLandmarkLayout('bossGolem')?.z ?? -560; },
  leashRadius: 68, // Terkunci aman di dalam Arena Colosseum raksasa (r=60..64)
};

export const SPAWN_DRAGON = {
  x: 40,
  y: 2.5,
  z: 840,
  homeX: 40,
  homeZ: 840,
  leashRadius: 64,
};

export const JARRUS_WORM_BOSS_CONFIG: BossConfig = {
  id: 'boss_jarrus',
  name: 'Jarrus, The Devourer Sandworm',
  nameId: 'Jarrus, Sang Cacing Purba Solaria',
  title: 'The Great Devourer of the Golden Dunes',
  titleId: 'Penguasa Kawah Pusaran Gurun Purba',
  type: 'worm',
  level: 10,
  hp: 1450,
  maxHp: 1450,
  attack: 48,
  defense: 22,
  speed: 14.5,
  attackRange: 6.5,
  detectRange: SPAWN_SANDWORM.leashRadius,
  expReward: 1600,
  goldReward: 1100,
  pos: [SPAWN_SANDWORM.x, SPAWN_SANDWORM.z], // Kawah Pusaran Solaria (Sarang Jarrus)
  scale: [1.0, 1.0, 1.0], // Full 1:1 Scale dengan diameter 3.8 unit & 10 segmen Follow-the-Leader
  skills: [
    {
      id: 'dolphin_breach',
      name: 'Dolphin Sand-Breach',
      nameId: 'Lompatan Lumba-Lumba Pasir',
      description: 'Meloncat keluar dari pasir membentuk busur parabola mulus setinggi ~15 unit lalu menghunjam ke posisi pemain (2x beruntun di Fase 2)',
      telegraphType: 'circle',
      telegraphDuration: 0.9,
      cooldown: 5.5,
      damage: 55,
      effect: 'knockup',
      effectDuration: 0.9,
    },
    {
      id: 'towering_body_slam',
      name: 'Towering Coil & Body Slam',
      nameId: 'Hantaman Tubuh Menjulang',
      description: 'Tegak menjulang ~14 unit lalu menghantamkan tubuh kolosal sepanjang jalur merah ke pasir dengan efek Knockback & Stun',
      telegraphType: 'line',
      telegraphDuration: 1.1,
      cooldown: 7.5,
      damage: 65,
      effect: 'stun',
      effectDuration: 0.6,
    },
    {
      id: 'tail_whip',
      name: 'Sand-Whip Tail Thrash',
      nameId: 'Sabetan Ekor Badai Pasir',
      description: 'Menyabetkan separuh tubuh belakang bagai cambuk pasir menyapu busur 250° di jarak dekat dengan Knockback kuat',
      telegraphType: 'cone',
      telegraphDuration: 0.85,
      cooldown: 4.0,
      damage: 45,
      effect: 'knockback',
      effectDuration: 0.7,
    },
    {
      id: 'sand_spike_barrage',
      name: 'Sand Spike Barrage',
      nameId: 'Hujan Duri Pasir Beruntun',
      description: 'Menyembulkan 6 duri batu pasir runcing beruntun dari dalam tanah mengitari pemain dengan efek Slow -50%',
      telegraphType: 'circle',
      telegraphDuration: 0.8,
      cooldown: 7.0,
      damage: 32,
      effect: 'slow',
      effectDuration: 2.5,
    },
    {
      id: 'sand_whirlpool',
      name: 'Quicksand Vortex & Sand Bomb',
      nameId: 'Pusaran Pasir Hisap & Bom Pasir',
      description: 'Menyelam ke pusat kawah menciptakan pusaran pasir hisap radius 38u yang menyedot pemain selama 4.5s sebelum meledakkan Bom Pasir dahsyat berbasis jarak',
      telegraphType: 'circle',
      telegraphDuration: 4.5,
      cooldown: 18.0,
      damage: 115,
      effect: 'knockup',
      effectDuration: 1.0,
    },
  ],
};

/**
 * ZONA SARANG MONSTER LIAR / BEAST LAIR (X: -170 s.d. -230, Z: 70 s.d. 130)
 * Hewan buas padang rumput & serigala liar level 2-4
 */
export const BEAST_LAIR_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'beast_wolf_0',
    name: 'Wild Plains Wolf',
    nameId: 'Serigala Padang Rumput',
    type: 'frost_wolf',
    level: 2,
    hp: 65,
    maxHp: 65,
    attack: 11,
    defense: 4,
    expReward: 35,
    goldReward: 16,
    pos: [-185, 90],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'beast_wolf_1',
    name: 'Dire Lair Wolf',
    nameId: 'Serigala Liar Sarang',
    type: 'frost_wolf',
    level: 3,
    hp: 85,
    maxHp: 85,
    attack: 14,
    defense: 5,
    expReward: 42,
    goldReward: 20,
    pos: [-210, 105],
    patrolRadius: 12,
    aggroRange: 14,
  },
  {
    id: 'beast_crawler_0',
    name: 'Den Lurker',
    nameId: 'Monster Perayap Sarang',
    type: 'swamp_crawler',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 15,
    defense: 7,
    expReward: 46,
    goldReward: 22,
    pos: [-195, 115],
    patrolRadius: 8,
    aggroRange: 12,
  },
  {
    id: 'beast_wolf_alpha',
    name: 'Lair Alpha Beast',
    nameId: 'Serigala Buas Pemimpin Sarang',
    type: 'frost_wolf',
    level: 4,
    hp: 125,
    maxHp: 125,
    attack: 18,
    defense: 8,
    expReward: 60,
    goldReward: 32,
    pos: [-205, 85],
    patrolRadius: 10,
    aggroRange: 15,
  },
];

/**
 * ZONA A: KOMPLEKS PERKEMAHAN MONSTER / BANDIT OUTPOST (X: -220 s.d. -280, Z: -10 s.d. -60)
 * Pasukan perkemahan bandit / monster bersenjata level 3-5
 */
export const BANDIT_OUTPOST_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'bandit_goblin_0',
    name: 'Outpost Bandit Scout',
    nameId: 'Pengintai Gerbang Bandit',
    type: 'goblin',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 7,
    expReward: 42,
    goldReward: 20,
    pos: [-236, -26],
    patrolRadius: 8,
    aggroRange: 13,
  },
  {
    id: 'bandit_goblin_1',
    name: 'Outpost Watcher Goblin',
    nameId: 'Penjaga Menara Pengawas',
    type: 'goblin',
    level: 4,
    hp: 115,
    maxHp: 115,
    attack: 19,
    defense: 8,
    expReward: 52,
    goldReward: 26,
    pos: [-264, -40],
    patrolRadius: 8,
    aggroRange: 15,
  },
  {
    id: 'bandit_skeleton_0',
    name: 'Armed Orc Marauder',
    nameId: 'Perompak Orc Bersenjata',
    type: 'skeleton',
    level: 4,
    hp: 130,
    maxHp: 130,
    attack: 21,
    defense: 10,
    expReward: 60,
    goldReward: 32,
    pos: [-252, -32],
    patrolRadius: 9,
    aggroRange: 14,
  },
  {
    id: 'bandit_chief_0',
    name: 'Outpost Bandit Captain',
    nameId: 'Kapten Perkemahan Bandit',
    type: 'skeleton',
    level: 5,
    hp: 175,
    maxHp: 175,
    attack: 27,
    defense: 13,
    expReward: 88,
    goldReward: 46,
    pos: [-256, -44],
    patrolRadius: 8,
    aggroRange: 15,
  },
];

/**
 * ZONA B: SABANA & LERENG BUKIT PADANG RUMPUT (X: -290 s.d. -350, Z: 80 s.d. 150)
 * Hewan buas padang rumput: Serigala Liar & Babi Hutan (Level 2-3)
 */
export const SAVANNA_HILL_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'savanna_wolf_0',
    name: 'Wild Grassland Wolf',
    nameId: 'Serigala Liar Padang Rumput',
    type: 'frost_wolf',
    level: 2,
    hp: 65,
    maxHp: 65,
    attack: 12,
    defense: 5,
    expReward: 28,
    goldReward: 14,
    pos: [-305, 110],
    patrolRadius: 12,
    aggroRange: 12,
  },
  {
    id: 'savanna_wolf_1',
    name: 'Pack Hunter Wolf',
    nameId: 'Serigala Pemburu Sabana',
    type: 'frost_wolf',
    level: 2,
    hp: 70,
    maxHp: 70,
    attack: 13,
    defense: 5,
    expReward: 30,
    goldReward: 16,
    pos: [-320, 128],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'savanna_boar_0',
    name: 'Plains Wild Boar',
    nameId: 'Babi Hutan Padang Rumput',
    type: 'frost_wolf',
    level: 3,
    hp: 95,
    maxHp: 95,
    attack: 16,
    defense: 8,
    expReward: 42,
    goldReward: 22,
    pos: [-335, 95],
    patrolRadius: 11,
    aggroRange: 12,
  },
  {
    id: 'savanna_boar_1',
    name: 'Iron Tusk Boar',
    nameId: 'Babi Hutan Taring Besi',
    type: 'frost_wolf',
    level: 3,
    hp: 105,
    maxHp: 105,
    attack: 17,
    defense: 9,
    expReward: 46,
    goldReward: 25,
    pos: [-342, 135],
    patrolRadius: 12,
    aggroRange: 13,
  },
];

/**
 * ZONA C: WILAYAH PESISIR BARAT & TEBING PANTAI (X: -400 s.d. -450, Z: -50 s.d. -240)
 * Monster kepiting pantai & hewan pesisir (Level 1-3)
 */
export const COASTAL_BEACH_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'beach_crab_0',
    name: 'Shoreline Sand Crab',
    nameId: 'Kepiting Pasir Pantai',
    type: 'swamp_crawler',
    level: 1,
    hp: 45,
    maxHp: 45,
    attack: 8,
    defense: 6,
    expReward: 20,
    goldReward: 10,
    pos: [-415, -75],
    patrolRadius: 10,
    aggroRange: 10,
  },
  {
    id: 'beach_crab_1',
    name: 'Coastal Shell Crawler',
    nameId: 'Kepiting Karang Pesisir',
    type: 'swamp_crawler',
    level: 2,
    hp: 68,
    maxHp: 68,
    attack: 12,
    defense: 8,
    expReward: 32,
    goldReward: 16,
    pos: [-425, -125],
    patrolRadius: 12,
    aggroRange: 12,
  },
  {
    id: 'beach_crab_2',
    name: 'Tidepool Clasper',
    nameId: 'Kepiting Pasang Surut',
    type: 'swamp_crawler',
    level: 2,
    hp: 75,
    maxHp: 75,
    attack: 14,
    defense: 9,
    expReward: 35,
    goldReward: 18,
    pos: [-432, -165],
    patrolRadius: 11,
    aggroRange: 12,
  },
  {
    id: 'beach_crab_3',
    name: 'Giant Reef Scuttler',
    nameId: 'Kepiting Raksasa Terumbu',
    type: 'swamp_crawler',
    level: 3,
    hp: 110,
    maxHp: 110,
    attack: 18,
    defense: 12,
    expReward: 50,
    goldReward: 26,
    pos: [-438, -210],
    patrolRadius: 12,
    aggroRange: 14,
  },
];

/**
 * ZONA G: CEKUNGAN MONSTER LIAR PADANG RUMPUT UTARA (X: -80 s.d. -110, Z: -50 s.d. -80)
 * Hewan buas padang rumput: Serigala Belantara & Alpha Prowler (Level 3-4)
 * Ditempatkan di cekungan bukit berbatu gelap, berjarak > 190 unit dari pusat desa
 */
export const PLAINS_WOLF_SPAWNS: MonsterSpawnConfig[] = [
  {
    id: 'plains_wolf_alpha',
    name: 'Dire Plains Wolf Alpha',
    nameId: 'Serigala Belantara Alpha',
    type: 'frost_wolf',
    level: 4,
    hp: 115,
    maxHp: 115,
    attack: 20,
    defense: 8,
    expReward: 52,
    goldReward: 26,
    pos: [-170, -55],
    patrolRadius: 14,
    aggroRange: 15,
  },
  {
    id: 'plains_wolf_1',
    name: 'Plains Stalker Wolf',
    nameId: 'Serigala Pemburu Padang',
    type: 'frost_wolf',
    level: 3,
    hp: 85,
    maxHp: 85,
    attack: 16,
    defense: 6,
    expReward: 38,
    goldReward: 18,
    pos: [-162, -45],
    patrolRadius: 10,
    aggroRange: 13,
  },
  {
    id: 'plains_wolf_2',
    name: 'Plains Ridge Wolf',
    nameId: 'Serigala Tebing Padang',
    type: 'frost_wolf',
    level: 3,
    hp: 85,
    maxHp: 85,
    attack: 16,
    defense: 6,
    expReward: 38,
    goldReward: 18,
    pos: [-178, -65],
    patrolRadius: 11,
    aggroRange: 13,
  },
  {
    id: 'plains_wolf_3',
    name: 'Feral Grassland Wolf',
    nameId: 'Serigala Liar Padang Luas',
    type: 'frost_wolf',
    level: 3,
    hp: 80,
    maxHp: 80,
    attack: 15,
    defense: 6,
    expReward: 35,
    goldReward: 16,
    pos: [-155, -62],
    patrolRadius: 9,
    aggroRange: 12,
  },
];
