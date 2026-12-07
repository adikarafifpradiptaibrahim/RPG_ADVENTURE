import {
  CharacterClass,
  Item,
  WeaponClass,
  WeaponPassiveEffect,
  WeaponSetBonus,
  WeaponSlot,
} from '../types/game';
import {
  CONSUMABLE_CATALOG,
  COOKING_INGREDIENTS,
  resolveConsumableCanonicalId,
  resolveConsumableItem,
} from './consumableSystem';

export interface CraftMaterialRequirement {
  itemId: string;
  count: number;
}

export interface WeaponRecipe {
  recipeId: string;
  blueprintId: string;
  blueprintNameId: string;
  resultItemId: string;
  weaponClass: WeaponClass;
  weaponSlot: WeaponSlot;
  requiredLevel: number;
  goldCost: number;
  materials: CraftMaterialRequirement[];
  requiresBlueprintUnlock: boolean;
  sourceHintId: string;
}

export const STARTER_BLUEPRINTS: string[] = [
  'bp_sword_valkragor',
  'bp_staff_lightning',
  'bp_dagger_shadow',
  'bp_bow_astraea',
];

export const WEAPON_SET_BONUSES: Record<string, WeaponSetBonus> = {
  jarrus_fang: {
    setId: 'jarrus_fang',
    nameId: 'Set Taring Jarrus (2/2)',
    descriptionId: 'Sinergi Gurun Solaria: +15% Crit Damage & +10% Kecepatan Gerak/Serang.',
    critDamageBonus: 0.15,
    moveSpeedBonus: 0.1,
    attackSpeedBonus: 0.1,
    armorPierceBonus: 0,
    attackPercentBonus: 0.05,
  },
  obsidian_eclipse: {
    setId: 'obsidian_eclipse',
    nameId: 'Set Gerhana Obsidian (2/2)',
    descriptionId: 'Sinergi Kawah Obsidian: +18% Penetrasi Zirah & +14% Total ATK.',
    critDamageBonus: 0.1,
    moveSpeedBonus: 0.06,
    attackSpeedBonus: 0.08,
    armorPierceBonus: 0.18,
    attackPercentBonus: 0.14,
  },
};

export const MATERIAL_CATALOG: Record<string, Item> = {
  mat_iron_ore: {
    id: 'mat_iron_ore',
    templateId: 'mat_iron_ore',
    name: 'Eldoria Iron Ore',
    nameId: 'Bijih Besi Eldoria',
    type: 'material',
    rarity: 'common',
    description: 'Raw metallic ore mined from rocky highland veins for weapon forging.',
    descriptionId: 'Bijih besi murni dari bebatuan pegunungan untuk bahan dasar penempaan senjata.',
    icon: '⛏️',
    value: 18,
  },
  mat_enhance_stone: {
    id: 'mat_enhance_stone',
    templateId: 'mat_enhance_stone',
    name: 'Forging Enhance Stone',
    nameId: 'Batu Tempa (Enhance Stone)',
    type: 'material',
    rarity: 'rare',
    description: 'Concentrated whetstone infused with runic spark to enhance weapons up to +15.',
    descriptionId: 'Batu asah beraura rune untuk memperkuat senjata (+1 s.d. +15) tanpa merusak senjata.',
    icon: '💎',
    value: 95,
  },
  mat_mana_crystal: {
    id: 'mat_mana_crystal',
    templateId: 'mat_mana_crystal',
    name: 'Pure Mana Crystal',
    nameId: 'Kristal Mana Murni',
    type: 'material',
    rarity: 'rare',
    description: 'Luminous azure crystal humming with arcane resonance.',
    descriptionId: 'Kristal biru bercahaya yang menyimpan resonansi sihir murni.',
    icon: '🔷',
    value: 75,
  },
  mat_slime_gel: {
    id: 'mat_slime_gel',
    templateId: 'mat_slime_gel',
    name: 'Viscous Slime Gel',
    nameId: 'Gel Lendir Slime',
    type: 'material',
    rarity: 'common',
    description: 'Elastic essence extracted from wild slimes.',
    descriptionId: 'Sari pati kenyal dari slime liar untuk pengikat bahan tempa.',
    icon: '💧',
    value: 12,
  },
  mat_magma_core: {
    id: 'mat_magma_core',
    templateId: 'mat_magma_core',
    name: 'Magma Core Fragment',
    nameId: 'Inti Magma Membara',
    type: 'material',
    rarity: 'rare',
    description: 'Glowing volcanic core radiating intense heat.',
    descriptionId: 'Inti lava membara yang menyimpan hawa panas untuk senjata berelemen api.',
    icon: '🔥',
    value: 65,
  },
  mat_bone_shard: {
    id: 'mat_bone_shard',
    templateId: 'mat_bone_shard',
    name: 'Ancient Bone Shard',
    nameId: 'Pecahan Tulang Kuno',
    type: 'material',
    rarity: 'common',
    description: 'Hardened bone relic salvaged from undead warriors.',
    descriptionId: 'Pecahan tulang keras dari prajurit tengkorak kuno.',
    icon: '🦴',
    value: 20,
  },
  mat_magic_dust: {
    id: 'mat_magic_dust',
    templateId: 'mat_magic_dust',
    name: 'Arcane Bone Dust',
    nameId: 'Debu Sihir Gelap',
    type: 'material',
    rarity: 'rare',
    description: 'Sparkling arcane powder left by necromancers.',
    descriptionId: 'Serbuk energi mistis peninggalan penyihir tengkorak.',
    icon: '✨',
    value: 45,
  },
  mat_goblin_ear: {
    id: 'mat_goblin_ear',
    templateId: 'mat_goblin_ear',
    name: 'Goblin Scrap Crest',
    nameId: 'Lencana Logam Goblin',
    type: 'material',
    rarity: 'common',
    description: 'Crude iron crest carried by goblin raiders.',
    descriptionId: 'Lencana besi tua rampasan dari penjarah goblin.',
    icon: '⚙️',
    value: 24,
  },
  mat_golem_stone: {
    id: 'mat_golem_stone',
    templateId: 'mat_golem_stone',
    name: 'Runic Basalt Slab',
    nameId: 'Batu Golem Berukir',
    type: 'material',
    rarity: 'rare',
    description: 'Dense basalt stone etched with guardian runes.',
    descriptionId: 'Batu basal berat berukir rune penjaga kuno.',
    icon: '🪨',
    value: 60,
  },
  mat_spider_silk: {
    id: 'mat_spider_silk',
    templateId: 'mat_spider_silk',
    name: 'Reinforced Spider Silk',
    nameId: 'Sutra Laba-Laba Kuat',
    type: 'material',
    rarity: 'common',
    description: 'High-tension silk strand ideal for bowstrings and hilts.',
    descriptionId: 'Benang sutra super kuat untuk tali busur dan balutan gagang senjata.',
    icon: '🕸️',
    value: 30,
  },
  mat_wolf_pelt: {
    id: 'mat_wolf_pelt',
    templateId: 'mat_wolf_pelt',
    name: 'Frost Wolf Pelt',
    nameId: 'Kulit Serigala Salju',
    type: 'material',
    rarity: 'rare',
    description: 'Frost-infused hide from northern wolves.',
    descriptionId: 'Kulit tebal berhawa dingin dari serigala utara.',
    icon: '🐺',
    value: 48,
  },
  mat_crawler_chitin: {
    id: 'mat_crawler_chitin',
    templateId: 'mat_crawler_chitin',
    name: 'Armored Crawler Chitin',
    nameId: 'Cangkang Keras Rawa',
    type: 'material',
    rarity: 'rare',
    description: 'Acid-resistant chitin plate from swamp beasts.',
    descriptionId: 'Lempengan cangkang keras dari monster rawa.',
    icon: '🐚',
    value: 50,
  },
  mat_obsidian_shard: {
    id: 'mat_obsidian_shard',
    templateId: 'mat_obsidian_shard',
    name: 'Volcanic Obsidian Shard',
    nameId: 'Serpihan Obsidian Hitam',
    type: 'material',
    rarity: 'epic',
    description: 'Razor-sharp black volcanic glass from high-tier craters.',
    descriptionId: 'Kaca vulkanik hitam setajam silet dari kawah berapi.',
    icon: '🖤',
    value: 130,
  },
  mat_titan_core: {
    id: 'mat_titan_core',
    templateId: 'mat_titan_core',
    name: 'Ancient Obsidian Titan Core',
    nameId: 'Inti Titan Obsidian',
    type: 'material',
    rarity: 'legendary',
    description: 'Tectonic relic dropped by the Obsidian Titan.',
    descriptionId: 'Inti energi raksasa milik Boss Sang Titan Obsidian.',
    icon: '🌋',
    value: 320,
  },
  mat_jarrus_fang: {
    id: 'mat_jarrus_fang',
    templateId: 'mat_jarrus_fang',
    name: 'Jarrus Sandworm Fang',
    nameId: 'Taring Purba Jarrus',
    type: 'material',
    rarity: 'legendary',
    description: 'Fossilized golden fang severed from Jarrus the Devourer.',
    descriptionId: 'Taring keemasan raksasa dari Boss Cacing Pasir Jarrus.',
    icon: '🦷',
    value: 380,
  },
  mat_ignis_scale: {
    id: 'mat_ignis_scale',
    templateId: 'mat_ignis_scale',
    name: 'Ignis Primal Dragon Scale',
    nameId: 'Sisik Naga Purba Ignis',
    type: 'material',
    rarity: 'legendary',
    description: 'Indestructible molten scale shed by Ignis.',
    descriptionId: 'Sisik naga abadi berselimut api murni milik Boss Ignis.',
    icon: '🐉',
    value: 460,
  },
  mat_animal_hide: {
    id: 'mat_animal_hide',
    templateId: 'mat_animal_hide',
    name: 'Supple Animal Hide',
    nameId: 'Kulit Hewan',
    type: 'material',
    rarity: 'common',
    description: 'Durable tanned hide harvested from wild game for armor and leatherworking.',
    descriptionId: 'Kulit hewan hasil berburu yang lentur dan kuat untuk bahan kerajinan perlengkapan & tempa.',
    icon: '🟫',
    value: 20,
  },
  mat_boar_tusk: {
    id: 'mat_boar_tusk',
    templateId: 'mat_boar_tusk',
    name: 'Sturdy Wild Boar Tusk',
    nameId: 'Taring Babi Hutan',
    type: 'material',
    rarity: 'rare',
    description: 'Sharp ivory tusk dropped by territorial forest boars.',
    descriptionId: 'Taring tajam kekuningan dari babi hutan teritorial untuk bahan tempa & trofi berburu.',
    icon: '🐗',
    value: 30,
  },
  mat_fox_fur: {
    id: 'mat_fox_fur',
    templateId: 'mat_fox_fur',
    name: 'Silky Snow Fox Fur',
    nameId: 'Kulit Rubah Salju',
    type: 'material',
    rarity: 'rare',
    description: 'Warm frost-resistant snow white pelt prized in northern mountains.',
    descriptionId: 'Kulit berbulu putih hangat khas pegunungan salju utara, bahan langka tahan dingin.',
    icon: '🦊',
    value: 44,
  },
  mat_feather_plume: {
    id: 'mat_feather_plume',
    templateId: 'mat_feather_plume',
    name: 'Crisp Wind Feather',
    nameId: 'Bulu Halus',
    type: 'material',
    rarity: 'common',
    description: 'Light downy feather gathered around birds and village coops.',
    descriptionId: 'Bulu halus ringan untuk pelapis panah maupun kerajinan ringan.',
    icon: '🪶',
    value: 14,
  },
  ...COOKING_INGREDIENTS,
};

export const WEAPON_CATALOG: Record<string, Item> = {
  // =======================
  // KNIGHT (WARRIOR) - MAIN
  // =======================
  sword_knight_iron_t1: {
    id: 'sword_knight_iron_t1',
    templateId: 'sword_knight_iron_t1',
    name: 'Novice Iron Sword',
    nameId: 'Pedang Besi Pemula',
    type: 'weapon',
    rarity: 'common',
    description: 'Balanced iron longsword issued to Eldoria knight recruits.',
    descriptionId: 'Pedang besi seimbang standar ksatria pemula penjaga Eldoria.',
    icon: '🗡️',
    value: 60,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 1,
    visualStyle: 'knight_iron',
    baseStats: { attack: 11, hp: 15 },
    stats: { attack: 11, hp: 15 },
    enhancementLevel: 0,
  },
  sword_knight_valkragor: {
    id: 'sword_knight_valkragor',
    templateId: 'sword_knight_valkragor',
    name: 'Val-Kragor Steel Sword',
    nameId: 'Pedang Baja Val-Kragor',
    type: 'weapon',
    rarity: 'rare',
    description: 'Heavy forged steel edge capable of cracking monster armor.',
    descriptionId: 'Pedang baja tempa keras perbatasan Val-Kragor yang merobek pertahanan musuh.',
    icon: '⚔️',
    value: 420,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 10,
    visualStyle: 'knight_valkragor',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.35,
      value: 0.22,
      labelId: 'Hancur Zirah (35% peluang +22% tembus DEF)',
    },
    baseStats: { attack: 26, defense: 4, hp: 45 },
    stats: { attack: 26, defense: 4, hp: 45 },
    enhancementLevel: 0,
  },
  sword_crystal: {
    id: 'sword_crystal',
    templateId: 'sword_crystal',
    name: 'Azure Crystal Claymore',
    nameId: 'Azure Crystal Claymore',
    type: 'weapon',
    rarity: 'epic',
    description: 'Crystalline greatsword emitting freezing azure shockwaves.',
    descriptionId: 'Pedang besar kristal biru beraura es yang memperlambat gerakan lawan.',
    icon: '❄️',
    value: 980,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 20,
    visualStyle: 'knight_azure_claymore',
    passiveEffect: {
      type: 'frostbite',
      chance: 0.38,
      value: 0.35,
      labelId: 'Beku Kristal (38% peluang slow musuh 35%)',
    },
    baseStats: { attack: 38, mp: 25, hp: 85 },
    stats: { attack: 38, mp: 25, hp: 85 },
    enhancementLevel: 0,
  },
  sword_obsidian_titan: {
    id: 'sword_obsidian_titan',
    templateId: 'sword_obsidian_titan',
    name: 'Obsidian Titan Greatsword',
    nameId: 'Obsidian Titan Greatsword',
    type: 'weapon',
    rarity: 'epic',
    description: 'Colossal volcanic blade infused with the Obsidian Titan core.',
    descriptionId: 'Pedang raksasa berurat lava obsidian dengan tambahan HP masif.',
    icon: '🌋',
    value: 1850,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 28,
    visualStyle: 'knight_obsidian_greatsword',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.42,
      value: 0.3,
      labelId: 'Remuk Titan (42% peluang +30% tembus DEF)',
    },
    baseStats: { attack: 54, defense: 10, hp: 180 },
    stats: { attack: 54, defense: 10, hp: 180 },
    enhancementLevel: 0,
  },
  sword_ignis_emberblade: {
    id: 'sword_ignis_emberblade',
    templateId: 'sword_ignis_emberblade',
    name: 'Ignis Emberblade',
    nameId: 'Ignis Emberblade',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Blazing dragonflame greatsword tempered inside Caldera Ignis.',
    descriptionId: 'Pedang agung berapi abadi dari sisik naga purba Ignis.',
    icon: '🔥',
    value: 3200,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 35,
    visualStyle: 'knight_ignis_emberblade',
    passiveEffect: {
      type: 'burn',
      chance: 0.45,
      value: 0.25,
      labelId: 'Bara Naga (45% peluang Burn DoT api)',
    },
    baseStats: { attack: 74, defense: 12, hp: 150 },
    stats: { attack: 74, defense: 12, hp: 150 },
    enhancementLevel: 0,
  },
  sword_celestial_aegis: {
    id: 'sword_celestial_aegis',
    templateId: 'sword_celestial_aegis',
    name: 'Aethelgard Runeblade',
    nameId: 'Pedang Rune Aethelgard',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Mythic celestial runeblade forged for Benua 2 champions.',
    descriptionId: 'Pedang rune suci tingkat lanjut yang menyerap vitalitas musuh pada tiap tebasan.',
    icon: '⚜️',
    value: 5200,
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 50,
    visualStyle: 'knight_celestial_runeblade',
    passiveEffect: {
      type: 'lifesteal',
      chance: 0.4,
      value: 0.14,
      labelId: 'Hisap Jiwa (40% peluang Lifesteal 14%)',
    },
    baseStats: { attack: 102, defense: 18, hp: 260 },
    stats: { attack: 102, defense: 18, hp: 260 },
    enhancementLevel: 0,
  },

  // =======================
  // MAGE - MAIN
  // =======================
  staff_mage_wood_t1: {
    id: 'staff_mage_wood_t1',
    templateId: 'staff_mage_wood_t1',
    name: 'Scholar Wooden Staff',
    nameId: 'Tongkat Kayu Cendekia',
    type: 'weapon',
    rarity: 'common',
    description: 'Light arcane oak staff fitted with an apprentice focus gem.',
    descriptionId: 'Tongkat kayu cendekia berpermata biru pemusat energi mana pemula.',
    icon: '🪄',
    value: 60,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 1,
    visualStyle: 'mage_scholar_wood',
    baseStats: { attack: 12, mp: 20 },
    stats: { attack: 12, mp: 20 },
    enhancementLevel: 0,
  },
  staff_mage_lightning: {
    id: 'staff_mage_lightning',
    templateId: 'staff_mage_lightning',
    name: 'Lightning Crystal Staff',
    nameId: 'Tongkat Kristal Halilintar',
    type: 'weapon',
    rarity: 'rare',
    description: 'Arcane spire crowned with storm quartz that arcs lightning between foes.',
    descriptionId: 'Tongkat kristal petir yang memercikkan rantai kilat ke musuh di sekitar.',
    icon: '⚡',
    value: 440,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 10,
    visualStyle: 'mage_lightning_crystal',
    passiveEffect: {
      type: 'chain_lightning',
      chance: 0.36,
      value: 0.4,
      labelId: 'Rantai Halilintar (36% sambar 2 musuh sekitar)',
    },
    baseStats: { attack: 28, mp: 45 },
    stats: { attack: 28, mp: 45 },
    enhancementLevel: 0,
  },
  staff_mage_frost_titan: {
    id: 'staff_mage_frost_titan',
    templateId: 'staff_mage_frost_titan',
    name: 'Titan Lake Frost Staff',
    nameId: 'Tongkat Beku Danau Titan',
    type: 'weapon',
    rarity: 'epic',
    description: 'Glacial scepter harvested from northern frost crystals.',
    descriptionId: 'Tongkat kristal es danau utara yang membekukan laju serangan monster.',
    icon: '❄️',
    value: 1050,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 20,
    visualStyle: 'mage_titan_frost',
    passiveEffect: {
      type: 'frostbite',
      chance: 0.42,
      value: 0.35,
      labelId: 'Kristalisasi Es (42% peluang slow musuh 35%)',
    },
    baseStats: { attack: 42, mp: 75, hp: 35 },
    stats: { attack: 42, mp: 75, hp: 35 },
    enhancementLevel: 0,
  },
  staff_mage_solaria_sun: {
    id: 'staff_mage_solaria_sun',
    templateId: 'staff_mage_solaria_sun',
    name: 'Solaria Sun Scepter',
    nameId: 'Tongkat Surya Solaria',
    type: 'weapon',
    rarity: 'epic',
    description: 'Golden desert spire harnessing Solaria solar flares for explosive crits.',
    descriptionId: 'Tongkat emas Gurun Solaria dengan ledakan sihir kritikal menyilaukan.',
    icon: '☀️',
    value: 1950,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 28,
    visualStyle: 'mage_solaria_sun',
    passiveEffect: {
      type: 'crit_surge',
      chance: 0.38,
      value: 0.45,
      labelId: 'Kilau Surya (38% lonjakan Crit Sihir)',
    },
    baseStats: { attack: 58, mp: 105, hp: 50 },
    stats: { attack: 58, mp: 105, hp: 50 },
    enhancementLevel: 0,
  },
  staff_ignis_caldera: {
    id: 'staff_ignis_caldera',
    templateId: 'staff_ignis_caldera',
    name: 'Primal Fire Staff of Ignis',
    nameId: 'Tongkat Api Purba Ignis',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Ancient dragonfire scepter burning with eternal caldera embers.',
    descriptionId: 'Tongkat pusaka kaldera yang membakar musuh dengan api naga purba.',
    icon: '🔥',
    value: 3300,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 35,
    visualStyle: 'mage_ignis_primal',
    passiveEffect: {
      type: 'burn',
      chance: 0.48,
      value: 0.28,
      labelId: 'Api Purba (48% peluang Burn DoT tinggi)',
    },
    baseStats: { attack: 78, mp: 140, hp: 65 },
    stats: { attack: 78, mp: 140, hp: 65 },
    enhancementLevel: 0,
  },
  staff_mage_astral_cosmos: {
    id: 'staff_mage_astral_cosmos',
    templateId: 'staff_mage_astral_cosmos',
    name: 'Astral Cosmos Rod',
    nameId: 'Tongkat Kosmik Astral',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Transcendent starlight spire arcing cosmic lightning across battlefields.',
    descriptionId: 'Tongkat bintang kosmik tingkat tinggi pemanggil badai petir astral.',
    icon: '🌌',
    value: 5400,
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 50,
    visualStyle: 'mage_astral_cosmos',
    passiveEffect: {
      type: 'chain_lightning',
      chance: 0.5,
      value: 0.52,
      labelId: 'Badai Kosmik (50% rantai kilat bertingkat)',
    },
    baseStats: { attack: 108, mp: 200, hp: 90 },
    stats: { attack: 108, mp: 200, hp: 90 },
    enhancementLevel: 0,
  },

  // =======================
  // ASSASSIN (ROGUE) - DAGGER SLOT
  // =======================
  dagger_rogue_iron_t1: {
    id: 'dagger_rogue_iron_t1',
    templateId: 'dagger_rogue_iron_t1',
    name: 'Iron Assassin Dagger',
    nameId: 'Belati Besi',
    type: 'weapon',
    rarity: 'common',
    description: 'Lightweight dual-edge iron dirk for quick close-range combos.',
    descriptionId: 'Belati besi ringan bermata ganda untuk kombo tusukan cepat Assassin.',
    icon: '🗡️',
    value: 60,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 1,
    visualStyle: 'rogue_iron_dagger',
    baseStats: { attack: 8, speed: 2 },
    stats: { attack: 8, speed: 2 },
    enhancementLevel: 0,
  },
  dagger_rogue_shadow: {
    id: 'dagger_rogue_shadow',
    templateId: 'dagger_rogue_shadow',
    name: 'Shadow Mist Daggers',
    nameId: 'Belati Bayangan',
    type: 'weapon',
    rarity: 'rare',
    description: 'Dark-tempered blades engineered for lethal critical strikes.',
    descriptionId: 'Belati gelap berbilah ramping yang memicu lonjakan serangan kritikal.',
    icon: '🌒',
    value: 420,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 10,
    visualStyle: 'rogue_shadow_dagger',
    passiveEffect: {
      type: 'crit_surge',
      chance: 0.36,
      value: 0.4,
      labelId: 'Serangan Bayangan (36% Crit Surge +40%)',
    },
    baseStats: { attack: 21, speed: 3 },
    stats: { attack: 21, speed: 3 },
    enhancementLevel: 0,
  },
  dagger_rogue_frostfang: {
    id: 'dagger_rogue_frostfang',
    templateId: 'dagger_rogue_frostfang',
    name: 'Frostfang Twin Daggers',
    nameId: 'Belati Taring Beku',
    type: 'weapon',
    rarity: 'epic',
    description: 'Razor frost-forged daggers that chill targets on every slash.',
    descriptionId: 'Belati es tajam dari utara yang memperlambat target saat bertarung jarak dekat.',
    icon: '❄️',
    value: 920,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 20,
    visualStyle: 'rogue_frost_dagger',
    passiveEffect: {
      type: 'frostbite',
      chance: 0.38,
      value: 0.32,
      labelId: 'Gigitan Es (38% peluang slow musuh 32%)',
    },
    baseStats: { attack: 32, speed: 4, mp: 20 },
    stats: { attack: 32, speed: 4, mp: 20 },
    enhancementLevel: 0,
  },
  dagger_jarrus_sandfang: {
    id: 'dagger_jarrus_sandfang',
    templateId: 'dagger_jarrus_sandfang',
    name: 'Jarrus Sandfang Daggers',
    nameId: 'Belati Taring Jarrus',
    type: 'weapon',
    rarity: 'epic',
    description: 'Curved desert fang daggers siphoning vitality from every wound.',
    descriptionId: 'Belati lengkung bertaring emas Jarrus yang memulihkan HP saat mengoyak musuh.',
    icon: '🦷',
    value: 1750,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 28,
    visualStyle: 'rogue_jarrus_dagger',
    setId: 'jarrus_fang',
    passiveEffect: {
      type: 'lifesteal',
      chance: 0.4,
      value: 0.14,
      labelId: 'Taring Penghisap (40% Lifesteal 14% dmg)',
    },
    baseStats: { attack: 44, speed: 5, hp: 50 },
    stats: { attack: 44, speed: 5, hp: 50 },
    enhancementLevel: 0,
  },
  dagger_obsidian_kodachi: {
    id: 'dagger_obsidian_kodachi',
    templateId: 'dagger_obsidian_kodachi',
    name: 'Twin Kodachi Obsidian',
    nameId: 'Twin Kodachi Obsidian',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Sleek violet-black volcanic kodachi blades that shear right through armor.',
    descriptionId: 'Sepasang kodachi obsidian ramping pemotong zirah baja lawan.',
    icon: '🌑',
    value: 3100,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 35,
    visualStyle: 'rogue_obsidian_kodachi',
    setId: 'obsidian_eclipse',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.45,
      value: 0.32,
      labelId: 'Sayatan Gerhana (45% tembus DEF +32%)',
    },
    baseStats: { attack: 60, speed: 6, hp: 70 },
    stats: { attack: 60, speed: 6, hp: 70 },
    enhancementLevel: 0,
  },
  dagger_ignis_ember: {
    id: 'dagger_ignis_ember',
    templateId: 'dagger_ignis_ember',
    name: 'Ignis Ember Daggers',
    nameId: 'Belati Bara Ignis',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Molten twin blades quenched in dragon blood for relentless burn damage.',
    descriptionId: 'Belati kembar bara api naga purba yang membakar tubuh musuh.',
    icon: '🔥',
    value: 5000,
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 50,
    visualStyle: 'rogue_ignis_dagger',
    passiveEffect: {
      type: 'burn',
      chance: 0.5,
      value: 0.28,
      labelId: 'Bara Abadi (50% peluang Burn DoT)',
    },
    baseStats: { attack: 80, speed: 8, hp: 100 },
    stats: { attack: 80, speed: 8, hp: 100 },
    enhancementLevel: 0,
  },

  // =======================
  // ASSASSIN (ROGUE) - BOW SLOT
  // =======================
  bow_rogue_wood_t1: {
    id: 'bow_rogue_wood_t1',
    templateId: 'bow_rogue_wood_t1',
    name: 'Hunter Wooden Bow',
    nameId: 'Busur Kayu Pemburu',
    type: 'weapon',
    rarity: 'common',
    description: 'Flexible recurve wooden bow balanced for agile ranger precision.',
    descriptionId: 'Busur kayu lentur pemburu hutan untuk tembakan jarak jauh presisi.',
    icon: '🏹',
    value: 60,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 1,
    visualStyle: 'rogue_wood_bow',
    baseStats: { attack: 9, speed: 1 },
    stats: { attack: 9, speed: 1 },
    enhancementLevel: 0,
  },
  bow_rogue_astraea: {
    id: 'bow_rogue_astraea',
    templateId: 'bow_rogue_astraea',
    name: 'Windbow of Astraea',
    nameId: 'Busur Angin Astraea',
    type: 'weapon',
    rarity: 'rare',
    description: 'Aerodynamic silver-winged bow granting pinpoint critical volleys.',
    descriptionId: 'Busur sayap angin perak dengan peluang panah kritikal tinggi.',
    icon: '🌬️',
    value: 430,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 10,
    visualStyle: 'rogue_astraea_bow',
    passiveEffect: {
      type: 'crit_surge',
      chance: 0.36,
      value: 0.42,
      labelId: 'Panah Badai (36% Crit Surge +42%)',
    },
    baseStats: { attack: 22, speed: 3 },
    stats: { attack: 22, speed: 3 },
    enhancementLevel: 0,
  },
  bow_rogue_crystal: {
    id: 'bow_rogue_crystal',
    templateId: 'bow_rogue_crystal',
    name: 'Glacial Crystal Bow',
    nameId: 'Busur Kristal Hutan',
    type: 'weapon',
    rarity: 'epic',
    description: 'Translucent azure crystal limbs freezing enemies at long range.',
    descriptionId: 'Busur kristal biru bening yang membekukan laju kejaran monster.',
    icon: '❄️',
    value: 940,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 20,
    visualStyle: 'rogue_crystal_bow',
    passiveEffect: {
      type: 'frostbite',
      chance: 0.38,
      value: 0.35,
      labelId: 'Panah Beku (38% peluang slow musuh 35%)',
    },
    baseStats: { attack: 33, speed: 4, mp: 20 },
    stats: { attack: 33, speed: 4, mp: 20 },
    enhancementLevel: 0,
  },
  bow_solaria_sandstorm: {
    id: 'bow_solaria_sandstorm',
    templateId: 'bow_solaria_sandstorm',
    name: 'Jarrus Bone Greatbow',
    nameId: 'Busur Tulang Jarrus',
    type: 'weapon',
    rarity: 'epic',
    description: 'Bone-carved desert greatbow firing armor-cracking sandstorm arrows.',
    descriptionId: 'Busur tulang gurun Jarrus yang menembus pertahanan keras boss.',
    icon: '🦴',
    value: 1800,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 28,
    visualStyle: 'rogue_jarrus_bow',
    setId: 'jarrus_fang',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.4,
      value: 0.28,
      labelId: 'Panah Pemecah Tulang (40% tembus DEF)',
    },
    baseStats: { attack: 46, speed: 5, hp: 45 },
    stats: { attack: 46, speed: 5, hp: 45 },
    enhancementLevel: 0,
  },
  bow_obsidian_eclipse: {
    id: 'bow_obsidian_eclipse',
    templateId: 'bow_obsidian_eclipse',
    name: 'Obsidian Eclipse Bow',
    nameId: 'Busur Gerhana Obsidian',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Dark prism longbow unleashing arcing violet lightning bolts on impact.',
    descriptionId: 'Busur gerhana obsidian pemanggil rantai petir ungu saat panah mengenai target.',
    icon: '⚡',
    value: 3150,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 35,
    visualStyle: 'rogue_obsidian_bow',
    setId: 'obsidian_eclipse',
    passiveEffect: {
      type: 'chain_lightning',
      chance: 0.42,
      value: 0.45,
      labelId: 'Halilintar Gerhana (42% rantai petir)',
    },
    baseStats: { attack: 62, speed: 6, hp: 70 },
    stats: { attack: 62, speed: 6, hp: 70 },
    enhancementLevel: 0,
  },
  bow_caldera_sun: {
    id: 'bow_caldera_sun',
    templateId: 'bow_caldera_sun',
    name: 'Caldera Sunfire Bow',
    nameId: 'Busur Surya Kaldera',
    type: 'weapon',
    rarity: 'legendary',
    description: 'Blazing dragon-horn recurve bow launching solar cinder arrows.',
    descriptionId: 'Busur tanduk naga kaldera dengan ledakan api pembakar berkelanjutan.',
    icon: '☀️',
    value: 5100,
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 50,
    visualStyle: 'rogue_caldera_bow',
    passiveEffect: {
      type: 'burn',
      chance: 0.48,
      value: 0.28,
      labelId: 'Panah Kaldera (48% peluang Burn DoT)',
    },
    baseStats: { attack: 82, speed: 8, hp: 100 },
    stats: { attack: 82, speed: 8, hp: 100 },
    enhancementLevel: 0,
  },
};

export const WEAPON_RECIPES: WeaponRecipe[] = [
  // Tier Lv.10 (Starter blueprints unlocked by default)
  {
    recipeId: 'recipe_sword_valkragor',
    blueprintId: 'bp_sword_valkragor',
    blueprintNameId: 'Cetak Biru: Pedang Baja Val-Kragor',
    resultItemId: 'sword_knight_valkragor',
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 10,
    goldCost: 260,
    materials: [
      { itemId: 'mat_iron_ore', count: 4 },
      { itemId: 'mat_bone_shard', count: 3 },
      { itemId: 'mat_goblin_ear', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Resep Bawaan Pandai Besi',
  },
  {
    recipeId: 'recipe_staff_lightning',
    blueprintId: 'bp_staff_lightning',
    blueprintNameId: 'Cetak Biru: Tongkat Kristal Halilintar',
    resultItemId: 'staff_mage_lightning',
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 10,
    goldCost: 260,
    materials: [
      { itemId: 'mat_mana_crystal', count: 3 },
      { itemId: 'mat_magic_dust', count: 3 },
      { itemId: 'mat_iron_ore', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Resep Bawaan Pandai Besi',
  },
  {
    recipeId: 'recipe_dagger_shadow',
    blueprintId: 'bp_dagger_shadow',
    blueprintNameId: 'Cetak Biru: Belati Bayangan',
    resultItemId: 'dagger_rogue_shadow',
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 10,
    goldCost: 250,
    materials: [
      { itemId: 'mat_iron_ore', count: 3 },
      { itemId: 'mat_spider_silk', count: 3 },
      { itemId: 'mat_bone_shard', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Resep Bawaan Pandai Besi',
  },
  {
    recipeId: 'recipe_bow_astraea',
    blueprintId: 'bp_bow_astraea',
    blueprintNameId: 'Cetak Biru: Busur Angin Astraea',
    resultItemId: 'bow_rogue_astraea',
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 10,
    goldCost: 250,
    materials: [
      { itemId: 'mat_spider_silk', count: 4 },
      { itemId: 'mat_iron_ore', count: 2 },
      { itemId: 'mat_goblin_ear', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Resep Bawaan Pandai Besi',
  },

  // Tier Lv.20 (Purchased or drop)
  {
    recipeId: 'recipe_sword_crystal',
    blueprintId: 'bp_sword_crystal',
    blueprintNameId: 'Cetak Biru: Azure Crystal Claymore',
    resultItemId: 'sword_crystal',
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 20,
    goldCost: 620,
    materials: [
      { itemId: 'mat_iron_ore', count: 5 },
      { itemId: 'mat_mana_crystal', count: 4 },
      { itemId: 'mat_golem_stone', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Toko Pandai Besi / Peti Kuno',
  },
  {
    recipeId: 'recipe_staff_frost_titan',
    blueprintId: 'bp_staff_frost_titan',
    blueprintNameId: 'Cetak Biru: Tongkat Beku Danau Titan',
    resultItemId: 'staff_mage_frost_titan',
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 20,
    goldCost: 620,
    materials: [
      { itemId: 'mat_mana_crystal', count: 5 },
      { itemId: 'mat_wolf_pelt', count: 3 },
      { itemId: 'mat_magic_dust', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Toko Pandai Besi / Pegunungan Utara',
  },
  {
    recipeId: 'recipe_dagger_frostfang',
    blueprintId: 'bp_dagger_frostfang',
    blueprintNameId: 'Cetak Biru: Belati Taring Beku',
    resultItemId: 'dagger_rogue_frostfang',
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 20,
    goldCost: 600,
    materials: [
      { itemId: 'mat_iron_ore', count: 4 },
      { itemId: 'mat_wolf_pelt', count: 3 },
      { itemId: 'mat_mana_crystal', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Toko Pandai Besi / Pegunungan Utara',
  },
  {
    recipeId: 'recipe_bow_crystal',
    blueprintId: 'bp_bow_crystal',
    blueprintNameId: 'Cetak Biru: Busur Kristal Hutan',
    resultItemId: 'bow_rogue_crystal',
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 20,
    goldCost: 600,
    materials: [
      { itemId: 'mat_spider_silk', count: 5 },
      { itemId: 'mat_mana_crystal', count: 3 },
      { itemId: 'mat_wolf_pelt', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Toko Pandai Besi / Peti Kuno',
  },

  // Tier Lv.28 (Boss Titan & Jarrus Blueprints)
  {
    recipeId: 'recipe_sword_obsidian_titan',
    blueprintId: 'bp_sword_obsidian_titan',
    blueprintNameId: 'Cetak Biru: Obsidian Titan Greatsword',
    resultItemId: 'sword_obsidian_titan',
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 28,
    goldCost: 1150,
    materials: [
      { itemId: 'mat_titan_core', count: 1 },
      { itemId: 'mat_obsidian_shard', count: 4 },
      { itemId: 'mat_golem_stone', count: 4 },
      { itemId: 'mat_enhance_stone', count: 2 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Titan Obsidian / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_staff_solaria_sun',
    blueprintId: 'bp_staff_solaria_sun',
    blueprintNameId: 'Cetak Biru: Tongkat Surya Solaria',
    resultItemId: 'staff_mage_solaria_sun',
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 28,
    goldCost: 1150,
    materials: [
      { itemId: 'mat_mana_crystal', count: 5 },
      { itemId: 'mat_magma_core', count: 4 },
      { itemId: 'mat_titan_core', count: 1 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Titan / Jarrus / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_dagger_jarrus',
    blueprintId: 'bp_dagger_jarrus',
    blueprintNameId: 'Cetak Biru: Belati Taring Jarrus',
    resultItemId: 'dagger_jarrus_sandfang',
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 28,
    goldCost: 1100,
    materials: [
      { itemId: 'mat_jarrus_fang', count: 1 },
      { itemId: 'mat_crawler_chitin', count: 4 },
      { itemId: 'mat_iron_ore', count: 4 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Jarrus Sandworm / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_bow_jarrus',
    blueprintId: 'bp_bow_jarrus',
    blueprintNameId: 'Cetak Biru: Busur Tulang Jarrus',
    resultItemId: 'bow_solaria_sandstorm',
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 28,
    goldCost: 1100,
    materials: [
      { itemId: 'mat_jarrus_fang', count: 1 },
      { itemId: 'mat_spider_silk', count: 5 },
      { itemId: 'mat_bone_shard', count: 5 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Jarrus Sandworm / Toko Pandai Besi',
  },

  // Tier Lv.35 (Boss Ignis / Obsidian Eclipse Set)
  {
    recipeId: 'recipe_sword_ignis',
    blueprintId: 'bp_sword_ignis',
    blueprintNameId: 'Cetak Biru: Ignis Emberblade',
    resultItemId: 'sword_ignis_emberblade',
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 35,
    goldCost: 2000,
    materials: [
      { itemId: 'mat_ignis_scale', count: 2 },
      { itemId: 'mat_obsidian_shard', count: 5 },
      { itemId: 'mat_magma_core', count: 5 },
      { itemId: 'mat_enhance_stone', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Naga Ignis / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_staff_ignis',
    blueprintId: 'bp_staff_ignis',
    blueprintNameId: 'Cetak Biru: Tongkat Api Purba Ignis',
    resultItemId: 'staff_ignis_caldera',
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 35,
    goldCost: 2000,
    materials: [
      { itemId: 'mat_ignis_scale', count: 2 },
      { itemId: 'mat_mana_crystal', count: 6 },
      { itemId: 'mat_magma_core', count: 5 },
      { itemId: 'mat_enhance_stone', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Naga Ignis / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_dagger_obsidian',
    blueprintId: 'bp_dagger_obsidian',
    blueprintNameId: 'Cetak Biru: Twin Kodachi Obsidian',
    resultItemId: 'dagger_obsidian_kodachi',
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 35,
    goldCost: 1950,
    materials: [
      { itemId: 'mat_obsidian_shard', count: 6 },
      { itemId: 'mat_titan_core', count: 1 },
      { itemId: 'mat_ignis_scale', count: 1 },
      { itemId: 'mat_enhance_stone', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Ignis / Titan / Toko Pandai Besi',
  },
  {
    recipeId: 'recipe_bow_obsidian',
    blueprintId: 'bp_bow_obsidian',
    blueprintNameId: 'Cetak Biru: Busur Gerhana Obsidian',
    resultItemId: 'bow_obsidian_eclipse',
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 35,
    goldCost: 1950,
    materials: [
      { itemId: 'mat_obsidian_shard', count: 6 },
      { itemId: 'mat_mana_crystal', count: 4 },
      { itemId: 'mat_ignis_scale', count: 1 },
      { itemId: 'mat_enhance_stone', count: 3 },
    ],
    requiresBlueprintUnlock: true,
    sourceHintId: 'Drop Boss Ignis / Titan / Toko Pandai Besi',
  },
];

export const ALL_BLUEPRINT_IDS: string[] = WEAPON_RECIPES.map((r) => r.blueprintId);

export const BLUEPRINT_CATALOG: Record<string, Item> = Object.fromEntries(
  WEAPON_RECIPES.filter((r) => !STARTER_BLUEPRINTS.includes(r.blueprintId)).map((r) => {
    const weapon = WEAPON_CATALOG[r.resultItemId];
    return [
      r.blueprintId,
      {
        id: r.blueprintId,
        templateId: r.blueprintId,
        name: `Blueprint: ${weapon?.name ?? r.resultItemId}`,
        nameId: r.blueprintNameId,
        type: 'blueprint',
        rarity: weapon?.rarity ?? 'epic',
        description: `Teaches the blacksmith how to forge ${weapon?.name ?? r.resultItemId}.`,
        descriptionId: `Membuka resep penempaan ${weapon?.nameId ?? r.resultItemId} (Lv.${r.requiredLevel}+) di Pandai Besi.`,
        icon: '📜',
        value: Math.round(r.goldCost * 0.6),
        blueprintId: r.blueprintId,
      } as Item,
    ];
  })
);

/**
 * Legacy ID mapping for shops, chests, and older save data so every existing weapon
 * cleanly resolves its weaponClass, weaponSlot, visualStyle, requiredLevel, and passives.
 */
export const LEGACY_WEAPON_METADATA: Record<
  string,
  Partial<Pick<Item, 'weaponClass' | 'weaponSlot' | 'requiredLevel' | 'visualStyle' | 'setId' | 'passiveEffect'>>
> = {
  sword_starter: {
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 1,
    visualStyle: 'knight_iron',
  },
  sword_knight_iron: {
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 5,
    visualStyle: 'knight_valkragor',
  },
  sword_flame_crystal: {
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 18,
    visualStyle: 'knight_ignis_emberblade',
    passiveEffect: {
      type: 'burn',
      chance: 0.35,
      value: 0.2,
      labelId: 'Bara Api (35% Burn DoT)',
    },
  },
  axe_berserker: {
    weaponClass: 'knight',
    weaponSlot: 'main',
    requiredLevel: 24,
    visualStyle: 'knight_obsidian_greatsword',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.35,
      value: 0.25,
      labelId: 'Pecah Zirah (35% tembus DEF)',
    },
  },
  staff_apprentice_wood: {
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 1,
    visualStyle: 'mage_scholar_wood',
  },
  staff_azure_starlight: {
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 14,
    visualStyle: 'mage_titan_frost',
    passiveEffect: {
      type: 'frostbite',
      chance: 0.32,
      value: 0.3,
      labelId: 'Beku Bintang (32% slow musuh)',
    },
  },
  staff_tempest_archmage: {
    weaponClass: 'mage',
    weaponSlot: 'main',
    requiredLevel: 26,
    visualStyle: 'mage_lightning_crystal',
    passiveEffect: {
      type: 'chain_lightning',
      chance: 0.38,
      value: 0.42,
      labelId: 'Rantai Petir (38% sambar sekitar)',
    },
  },
  daggers_shadow_twin: {
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 8,
    visualStyle: 'rogue_shadow_dagger',
    passiveEffect: {
      type: 'crit_surge',
      chance: 0.3,
      value: 0.35,
      labelId: 'Kritikal Bayangan (30% Crit Surge)',
    },
  },
  daggers_viper_fang: {
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 22,
    visualStyle: 'rogue_frost_dagger',
    passiveEffect: {
      type: 'armor_shred',
      chance: 0.35,
      value: 0.22,
      labelId: 'Racun Taring (35% tembus DEF)',
    },
  },
  dagger_nether_crystal: {
    weaponClass: 'rogue',
    weaponSlot: 'dagger',
    requiredLevel: 30,
    visualStyle: 'rogue_obsidian_kodachi',
    passiveEffect: {
      type: 'lifesteal',
      chance: 0.35,
      value: 0.12,
      labelId: 'Hisap Bayangan (35% Lifesteal)',
    },
  },
  bow_elven_composite: {
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 8,
    visualStyle: 'rogue_astraea_bow',
  },
  bow_windrunner_legend: {
    weaponClass: 'rogue',
    weaponSlot: 'bow',
    requiredLevel: 25,
    visualStyle: 'rogue_crystal_bow',
    passiveEffect: {
      type: 'crit_surge',
      chance: 0.38,
      value: 0.42,
      labelId: 'Tembakan Badai (38% Crit Surge)',
    },
  },
};

export function doesWeaponMatchClass(
  weaponClass: WeaponClass | undefined,
  charClass: CharacterClass
): boolean {
  if (!weaponClass) return true;
  if (charClass === 'warrior') return weaponClass === 'knight';
  if (charClass === 'mage') return weaponClass === 'mage';
  return weaponClass === 'rogue';
}

export function getCanonicalTemplateId(item: Item): string {
  if (item.templateId) return item.templateId;
  if (item.type === 'consumable') {
    return resolveConsumableCanonicalId(item);
  }
  // Handle bought copies such as `${baseId}_${timestamp}_${i}_${rand}`
  const rawId = item.id || '';
  if (WEAPON_CATALOG[rawId] || MATERIAL_CATALOG[rawId] || BLUEPRINT_CATALOG[rawId] || LEGACY_WEAPON_METADATA[rawId]) {
    return rawId;
  }
  const allKeys = [
    ...Object.keys(WEAPON_CATALOG),
    ...Object.keys(MATERIAL_CATALOG),
    ...Object.keys(BLUEPRINT_CATALOG),
    ...Object.keys(LEGACY_WEAPON_METADATA),
  ].sort((a, b) => b.length - a.length);
  for (const key of allKeys) {
    if (rawId === key || rawId.startsWith(`${key}_`)) return key;
  }
  return rawId;
}

export function inferWeaponClassAndSlot(item: Item): {
  weaponClass: WeaponClass;
  weaponSlot: WeaponSlot;
} {
  if (item.weaponClass && item.weaponSlot) {
    return { weaponClass: item.weaponClass, weaponSlot: item.weaponSlot };
  }
  const tplId = getCanonicalTemplateId(item);
  const catalogMatch = WEAPON_CATALOG[tplId];
  if (catalogMatch?.weaponClass && catalogMatch?.weaponSlot) {
    return { weaponClass: catalogMatch.weaponClass, weaponSlot: catalogMatch.weaponSlot };
  }
  const legacyMatch = LEGACY_WEAPON_METADATA[tplId];
  if (legacyMatch?.weaponClass && legacyMatch?.weaponSlot) {
    return { weaponClass: legacyMatch.weaponClass, weaponSlot: legacyMatch.weaponSlot };
  }
  const lowId = `${tplId} ${item.name || ''} ${item.nameId || ''}`.toLowerCase();
  if (lowId.includes('bow') || lowId.includes('busur')) {
    return { weaponClass: 'rogue', weaponSlot: 'bow' };
  }
  if (lowId.includes('dagger') || lowId.includes('belati') || lowId.includes('kodachi')) {
    return { weaponClass: 'rogue', weaponSlot: 'dagger' };
  }
  if (lowId.includes('staff') || lowId.includes('tongkat') || lowId.includes('wand')) {
    return { weaponClass: 'mage', weaponSlot: 'main' };
  }
  return { weaponClass: 'knight', weaponSlot: 'main' };
}

export function canEquipItem(
  item: Item,
  charClass: CharacterClass,
  playerLevel: number
): { allowed: boolean; reasonId?: string } {
  if (item.type === 'material' || item.type === 'quest' || item.type === 'consumable' || item.type === 'blueprint') {
    return { allowed: false, reasonId: 'Item ini tidak dapat dipakai di slot equipment.' };
  }

  if (item.type === 'weapon') {
    const inferred = inferWeaponClassAndSlot(item);
    const effectiveClass = item.weaponClass || inferred.weaponClass;
    if (!doesWeaponMatchClass(effectiveClass, charClass)) {
      const roleLabel =
        effectiveClass === 'knight' ? 'Knight' : effectiveClass === 'mage' ? 'Mage' : 'Assassin';
      return {
        allowed: false,
        reasonId: `Khusus Role ${roleLabel}! Tidak dapat dipakai oleh karakter ini.`,
      };
    }
  }

  if (typeof item.requiredLevel === 'number' && playerLevel < item.requiredLevel) {
    return {
      allowed: false,
      reasonId: `Membutuhkan Level ${item.requiredLevel} untuk memakai item ini.`,
    };
  }

  return { allowed: true };
}

export function getEquippedWeapons(
  items: Item[],
  charClass: CharacterClass
): { main?: Item; dagger?: Item; bow?: Item } {
  let main: Item | undefined;
  let dagger: Item | undefined;
  let bow: Item | undefined;

  for (const it of items) {
    if (!it.equipped || it.type !== 'weapon') continue;
    const { weaponClass, weaponSlot } = inferWeaponClassAndSlot(it);
    if (!doesWeaponMatchClass(weaponClass, charClass)) continue;
    if (weaponSlot === 'dagger') {
      if (!dagger) dagger = it;
    } else if (weaponSlot === 'bow') {
      if (!bow) bow = it;
    } else {
      if (!main) main = it;
    }
  }

  return { main, dagger, bow };
}

export function getActiveAssassinSetBonus(
  items: Item[],
  charClass: CharacterClass
): WeaponSetBonus | null {
  if (charClass !== 'rogue') return null;
  const { dagger, bow } = getEquippedWeapons(items, 'rogue');
  if (!dagger?.setId || !bow?.setId) return null;
  if (dagger.setId !== bow.setId) return null;
  return WEAPON_SET_BONUSES[dagger.setId] || null;
}

export function getEnhanceSuccessRate(currentEnhanceLevel: number): number {
  const lv = Math.max(0, Math.floor(currentEnhanceLevel || 0));
  if (lv < 5) return 1.0;   // +1 s.d. +5 => 100%
  if (lv < 9) return 0.8;   // +6 s.d. +9 => 80%
  if (lv < 12) return 0.6;  // +10 s.d. +12 => 60%
  return 0.4;               // +13 s.d. +15 => 40%
}

export const MAX_ENHANCE_LEVEL = 15;

export function getEnhanceCost(item: Item): {
  currentLevel: number;
  nextLevel: number;
  isMax: boolean;
  gold: number;
  stones: number;
  successRate: number;
} {
  const currentLevel = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, item.enhancementLevel || 0));
  const isMax = currentLevel >= MAX_ENHANCE_LEVEL;
  const nextLevel = isMax ? MAX_ENHANCE_LEVEL : currentLevel + 1;
  const baseValue = Math.max(80, item.value || 100);
  const tierFactor = Math.max(1, Math.ceil((item.requiredLevel || 1) / 15));
  const gold = Math.round(baseValue * 0.28 + (currentLevel + 1) * 75 * tierFactor);
  const stones = currentLevel < 5 ? 1 : currentLevel < 9 ? 2 : currentLevel < 12 ? 3 : 4;
  return {
    currentLevel,
    nextLevel,
    isMax,
    gold,
    stones,
    successRate: getEnhanceSuccessRate(currentLevel),
  };
}

export function computeEnhancedWeaponStats(
  item: Item,
  targetEnhanceLevel: number
): NonNullable<Item['stats']> {
  const level = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(targetEnhanceLevel)));
  const rawBase = item.baseStats || item.stats || { attack: 10 };
  const baseAtk = rawBase.attack ?? item.stats?.attack ?? 0;
  const nextStats: NonNullable<Item['stats']> = { ...rawBase };

  // Each +1 Enhance adds +8% of base ATK (up to +120% at +15)
  if (baseAtk > 0) {
    nextStats.attack = Math.max(1, Math.round(baseAtk * (1 + 0.08 * level)));
  }
  // Subtle scaling (+4%/lv) for secondary attributes on weapons/armor
  if (rawBase.defense) {
    nextStats.defense = Math.round(rawBase.defense * (1 + 0.04 * level));
  }
  if (rawBase.hp) {
    nextStats.hp = Math.round(rawBase.hp * (1 + 0.04 * level));
  }
  if (rawBase.mp) {
    nextStats.mp = Math.round(rawBase.mp * (1 + 0.04 * level));
  }
  if (rawBase.speed) {
    nextStats.speed = rawBase.speed + Math.floor(level / 4);
  }
  return nextStats;
}

export function applyEnhanceAttempt(
  item: Item,
  forceRoll?: number
): {
  success: boolean;
  previousLevel: number;
  newLevel: number;
  updatedItem: Item;
} {
  const prevLv = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, item.enhancementLevel || 0));
  if (prevLv >= MAX_ENHANCE_LEVEL) {
    return { success: false, previousLevel: prevLv, newLevel: prevLv, updatedItem: item };
  }
  const rate = getEnhanceSuccessRate(prevLv);
  const roll = typeof forceRoll === 'number' ? forceRoll : Math.random();
  const success = roll <= rate;
  const baseStatsSnapshot = item.baseStats || {
    ...(item.stats || {}),
    // Recover original base attack if enhancing an old save item without baseStats saved
    ...(prevLv > 0 && item.stats?.attack && !item.baseStats
      ? { attack: Math.max(1, Math.round(item.stats.attack / (1 + 0.08 * prevLv))) }
      : {}),
  };

  if (!success) {
    // Safe fail: NEVER destroys weapon & NEVER reduces enhance level
    return {
      success: false,
      previousLevel: prevLv,
      newLevel: prevLv,
      updatedItem: {
        ...item,
        baseStats: baseStatsSnapshot,
      },
    };
  }

  const nextLv = prevLv + 1;
  const itemWithBase: Item = {
    ...item,
    baseStats: baseStatsSnapshot,
  };
  return {
    success: true,
    previousLevel: prevLv,
    newLevel: nextLv,
    updatedItem: {
      ...itemWithBase,
      enhancementLevel: nextLv,
      stats: computeEnhancedWeaponStats(itemWithBase, nextLv),
    },
  };
}

export function countMaterialInInventory(inventory: Item[], materialId: string): number {
  let total = 0;
  for (const it of inventory) {
    const tpl = getCanonicalTemplateId(it);
    if (tpl === materialId || it.id === materialId) {
      total += Math.max(1, it.quantity || 1);
    }
  }
  return total;
}

export function addItemToInventory(inventory: Item[], newItem: Item, count = 1): Item[] {
  const qty = Math.max(1, Math.floor(count));
  const templateId = getCanonicalTemplateId(newItem);
  const stackable = newItem.type === 'material' || newItem.type === 'consumable';

  if (stackable) {
    const idx = inventory.findIndex((it) => getCanonicalTemplateId(it) === templateId);
    if (idx !== -1) {
      return inventory.map((it, i) =>
        i === idx
          ? {
              ...it,
              templateId,
              quantity: (it.quantity || 1) + qty,
            }
          : it
      );
    }
    return [
      ...inventory,
      {
        ...newItem,
        id: templateId,
        templateId,
        quantity: qty,
        equipped: false,
      },
    ];
  }

  const created: Item[] = [];
  for (let i = 0; i < qty; i++) {
    created.push({
      ...newItem,
      id: `${templateId}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      templateId,
      baseStats: newItem.baseStats || (newItem.stats ? { ...newItem.stats } : undefined),
      equipped: false,
      quantity: 1,
    });
  }
  return [...inventory, ...created];
}

export function consumeMaterialsFromInventory(
  inventory: Item[],
  requirements: CraftMaterialRequirement[]
): { ok: boolean; updated: Item[] } {
  for (const req of requirements) {
    if (countMaterialInInventory(inventory, req.itemId) < req.count) {
      return { ok: false, updated: inventory };
    }
  }

  const next = inventory.map((it) => ({ ...it }));
  for (const req of requirements) {
    let remaining = req.count;
    for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
      const it = next[i];
      if (getCanonicalTemplateId(it) !== req.itemId && it.id !== req.itemId) continue;
      const stackQty = Math.max(1, it.quantity || 1);
      if (stackQty <= remaining) {
        remaining -= stackQty;
        next.splice(i, 1);
      } else {
        next[i] = { ...it, quantity: stackQty - remaining };
        remaining = 0;
      }
    }
  }
  return { ok: true, updated: next };
}

export function buildWeaponInstance(catalogId: string): Item | null {
  const tpl = WEAPON_CATALOG[catalogId];
  if (!tpl) return null;
  return {
    ...tpl,
    id: `${catalogId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    templateId: catalogId,
    baseStats: tpl.baseStats ? { ...tpl.baseStats } : tpl.stats ? { ...tpl.stats } : undefined,
    stats: tpl.stats ? { ...tpl.stats } : undefined,
    enhancementLevel: 0,
    equipped: false,
    quantity: 1,
  };
}

export function getStarterItemsForClass(charClass: CharacterClass): Item[] {
  const consumablesAndArmor: Item[] = [
    {
      ...CONSUMABLE_CATALOG.potion_hp_small,
      quantity: 3,
    },
    {
      ...CONSUMABLE_CATALOG.potion_mp_small,
      quantity: 2,
    },
    {
      ...CONSUMABLE_CATALOG.food_astraea_wheat_bread,
      quantity: 2,
    },
    {
      id: 'armor_starter',
      templateId: 'armor_starter',
      name: 'Traveler Tunic',
      nameId: 'Jubah Pengembara',
      type: 'armor',
      rarity: 'common',
      description: 'Light leather tunic providing modest defense.',
      descriptionId: 'Zirah kulit ringan pelindung awal petualangan.',
      icon: '🥋',
      value: 40,
      baseStats: { defense: 5, hp: 20 },
      stats: { defense: 5, hp: 20 },
      equipped: true,
    },
    {
      ...MATERIAL_CATALOG.mat_enhance_stone,
      quantity: 3,
    },
  ];

  if (charClass === 'mage') {
    return [
      ...consumablesAndArmor,
      { ...WEAPON_CATALOG.staff_mage_wood_t1, equipped: true },
    ];
  }

  if (charClass === 'rogue') {
    return [
      ...consumablesAndArmor,
      { ...WEAPON_CATALOG.dagger_rogue_iron_t1, equipped: true },
      { ...WEAPON_CATALOG.bow_rogue_wood_t1, equipped: true },
    ];
  }

  return [
    ...consumablesAndArmor,
    { ...WEAPON_CATALOG.sword_knight_iron_t1, equipped: true },
  ];
}

/**
 * Backward-compatible migration for older localStorage & Supabase cloud saves.
 * Preserves all items and upgrades weapon metadata (weaponClass, weaponSlot, visualStyle, baseStats).
 */
export function migrateLegacyInventory(rawItems: Item[], charClass: CharacterClass): Item[] {
  if (!Array.isArray(rawItems)) return getStarterItemsForClass(charClass);

  const seenSlots: { main: boolean; dagger: boolean; bow: boolean; armor: boolean; accessory: boolean } = {
    main: false,
    dagger: false,
    bow: false,
    armor: false,
    accessory: false,
  };

  let migrated: Item[] = rawItems.map((it) => {
    const tplId = getCanonicalTemplateId(it);
    const catalogItem = WEAPON_CATALOG[tplId] || MATERIAL_CATALOG[tplId] || BLUEPRINT_CATALOG[tplId];
    const legacyMeta = LEGACY_WEAPON_METADATA[tplId];
    const enhLv = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, it.enhancementLevel || 0));

    let next: Item = {
      ...it,
      templateId: it.templateId || tplId,
    };

    if (next.type === 'consumable') {
      next = resolveConsumableItem(next);
    } else if (next.type === 'weapon') {
      const inferred = inferWeaponClassAndSlot(next);
      next = {
        ...next,
        weaponClass: next.weaponClass || catalogItem?.weaponClass || legacyMeta?.weaponClass || inferred.weaponClass,
        weaponSlot: next.weaponSlot || catalogItem?.weaponSlot || legacyMeta?.weaponSlot || inferred.weaponSlot,
        requiredLevel: next.requiredLevel ?? catalogItem?.requiredLevel ?? legacyMeta?.requiredLevel ?? 1,
        visualStyle: next.visualStyle || catalogItem?.visualStyle || legacyMeta?.visualStyle,
        setId: next.setId || catalogItem?.setId || legacyMeta?.setId,
        passiveEffect: next.passiveEffect || catalogItem?.passiveEffect || legacyMeta?.passiveEffect,
        baseStats:
          next.baseStats ||
          catalogItem?.baseStats ||
          (next.stats
            ? {
                ...next.stats,
                ...(enhLv > 0 && next.stats.attack
                  ? { attack: Math.max(1, Math.round(next.stats.attack / (1 + 0.08 * enhLv))) }
                  : {}),
              }
            : undefined),
      };

      // Prevent invalid cross-class equips from old saves & enforce single weapon per slot
      if (next.equipped) {
        if (!doesWeaponMatchClass(next.weaponClass, charClass)) {
          next.equipped = false;
        } else if (next.weaponSlot === 'dagger') {
          if (seenSlots.dagger) next.equipped = false;
          else seenSlots.dagger = true;
        } else if (next.weaponSlot === 'bow') {
          if (seenSlots.bow) next.equipped = false;
          else seenSlots.bow = true;
        } else {
          if (seenSlots.main) next.equipped = false;
          else seenSlots.main = true;
        }
      }
    } else if (next.type === 'armor' && next.equipped) {
      if (seenSlots.armor) next.equipped = false;
      else seenSlots.armor = true;
    } else if (next.type === 'accessory' && next.equipped) {
      if (seenSlots.accessory) next.equipped = false;
      else seenSlots.accessory = true;
    }

    return next;
  });

  // Ensure Mage / Rogue old saves that only had generic `sword_starter` receive their starter role weapon(s) safely
  if (charClass === 'mage' && !seenSlots.main) {
    const hasMageWeapon = migrated.some((it) => it.type === 'weapon' && doesWeaponMatchClass(it.weaponClass, 'mage'));
    if (!hasMageWeapon) {
      migrated = [...migrated, { ...WEAPON_CATALOG.staff_mage_wood_t1, equipped: true }];
    }
  } else if (charClass === 'rogue') {
    const hasDagger = migrated.some(
      (it) => it.type === 'weapon' && doesWeaponMatchClass(it.weaponClass, 'rogue') && it.weaponSlot === 'dagger'
    );
    const hasBow = migrated.some(
      (it) => it.type === 'weapon' && doesWeaponMatchClass(it.weaponClass, 'rogue') && it.weaponSlot === 'bow'
    );
    if (!hasDagger) {
      migrated = [...migrated, { ...WEAPON_CATALOG.dagger_rogue_iron_t1, equipped: true }];
    }
    if (!hasBow) {
      migrated = [...migrated, { ...WEAPON_CATALOG.bow_rogue_wood_t1, equipped: true }];
    }
  }

  return migrated;
}
