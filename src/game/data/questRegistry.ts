import { Quest, QuestCategory, Item, DialogueNode } from '../../types/game';

/**
 * Modular Quest & Story Registry for Chronicles of Eldoria.
 * Separates Main Story, World Exploration Quests, and NPC Side Quests into data-driven entries
 * so future storylines only require adding entries here without refactoring gameEngine or UI.
 */
export interface QuestObjectiveDef {
  type: 'kill' | 'collect' | 'talk' | 'boss' | 'visit';
  targetId?: string;
  count: number;
}

export interface QuestDefinition {
  id: string;
  category: QuestCategory;
  autoTrackAtStart: boolean;
  requiredLevel: number;
  prerequisites?: string[];
  giverNpcId?: string;
  turnInNpcId?: string;
  title: string;
  titleId: string;
  description: string;
  descriptionId: string;
  objective: QuestObjectiveDef;
  rewards: {
    exp: number;
    gold: number;
    item?: Item;
  };
  dialogueNodes?: Record<string, DialogueNode>;
}

export const QUEST_REGISTRY: Record<string, QuestDefinition> = {
  // ============================================================================
  // 1. MAIN STORY & WORLD QUESTS (Auto-tracked core progression)
  // ============================================================================
  quest_talk_elder: {
    id: 'quest_talk_elder',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 1,
    giverNpcId: 'elder_vaelen',
    turnInNpcId: 'elder_vaelen',
    title: 'Call of the Valley',
    titleId: 'Panggilan Lembah Kuno',
    description: 'Speak with Elder Vaelen at the Sanctuary Plaza.',
    descriptionId: 'Temui Tetua Vaelen di Alun-Alun Desa Sanctuary.',
    objective: { type: 'talk', targetId: 'elder_vaelen', count: 1 },
    rewards: { exp: 120, gold: 40 },
  },
  quest_cull_slimes: {
    id: 'quest_cull_slimes',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 1,
    giverNpcId: 'guard_ronald',
    title: 'Slime Menace',
    titleId: 'Ancaman Monster Lendir',
    description: 'Defeat 4 Grassland Slimes infesting the outer meadows.',
    descriptionId: 'Kalahkan 4 Slime Rumput yang mengganggu padang rumput luar.',
    objective: { type: 'kill', targetId: 'slime', count: 4 },
    rewards: {
      exp: 320,
      gold: 60,
      item: {
        id: 'potion_hp_medium',
        name: 'Vitality Draught',
        nameId: 'Ramuan Vitalitas',
        type: 'consumable',
        rarity: 'common',
        description: 'Restores 75 HP.',
        descriptionId: 'Memulihkan 75 HP.',
        icon: '🧪',
        value: 30,
        consumableEffect: { hpRestore: 75 },
      },
    },
  },
  quest_skeleton_threat: {
    id: 'quest_skeleton_threat',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 3,
    title: 'Cursed Crypt Sentinels',
    titleId: 'Kutukan Prajurit Tengkorak',
    description: 'Purge 3 Skeleton Warriors wandering near the ancient ruins stone pillars.',
    descriptionId: 'Basmi 3 Prajurit Tengkorak yang berkeliaran di dekat pilar reruntuhan kuno.',
    objective: { type: 'kill', targetId: 'skeleton', count: 3 },
    rewards: { exp: 650, gold: 120 },
  },
  quest_cull_goblins: {
    id: 'quest_cull_goblins',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 2,
    title: 'Coastal Raiders',
    titleId: 'Serbuan Goblin Pesisir',
    description: 'Defeat 4 Goblins lurking along the southern beach and docks.',
    descriptionId: 'Kalahkan 4 Goblin yang mengintai di sepanjang pantai selatan dan dermaga.',
    objective: { type: 'kill', targetId: 'goblin', count: 4 },
    rewards: { exp: 580, gold: 150 },
  },
  quest_magma_cull: {
    id: 'quest_magma_cull',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 28,
    title: 'Crater Inferno',
    titleId: 'Pembersihan Magma Slime',
    description: 'Extinguish 3 blazing Magma Slimes patrolling the northern caldera slope.',
    descriptionId: 'Padamkan 3 Magma Slime berapi yang berpatroli di lereng kawah vulkanik.',
    objective: { type: 'kill', targetId: 'magma_slime', count: 3 },
    rewards: { exp: 32000, gold: 900 },
  },
  quest_golem_hunt: {
    id: 'quest_golem_hunt',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 12,
    title: 'Heart of Stone',
    titleId: 'Penjaga Batu Kuno Golem',
    description: 'Shatter 2 Ancient Stone Golems guarding the eastern mystic forest.',
    descriptionId: 'Hancurkan 2 Golem Batu Kuno penjaga hutan mistis timur.',
    objective: { type: 'kill', targetId: 'golem', count: 2 },
    rewards: { exp: 7500, gold: 480 },
  },
  quest_spider_nest: {
    id: 'quest_spider_nest',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 8,
    title: 'Venomous Shadows',
    titleId: 'Sarang Laba-Laba Raksasa',
    description: 'Exterminate 3 Giant Forest Spiders in the eastern forest depths.',
    descriptionId: 'Basmi 3 Laba-laba Raksasa di kedalaman hutan timur.',
    objective: { type: 'kill', targetId: 'spider', count: 3 },
    rewards: { exp: 3200, gold: 320 },
  },
  quest_defeat_boss: {
    id: 'quest_defeat_boss',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 18,
    giverNpcId: 'elder_vaelen',
    title: 'The Titan of the Abyss',
    titleId: 'Kebangkitan Sang Titan Kuno',
    description: 'Venture into the ancient colosseum crater and slay the Colossal Obsidian Titan (Lv. 20)!',
    descriptionId: 'Masuki arena kawah colosseum utara dan kalahkan Sang Titan Kuno Obsidian (Lv. 20)!',
    objective: { type: 'boss', targetId: 'boss_titan', count: 1 },
    rewards: {
      exp: 26000,
      gold: 1200,
      item: {
        id: 'sword_titanslayer',
        name: 'Titanslayer Solar Edge',
        nameId: 'Pedang Surya Pembasmi Titan',
        type: 'weapon',
        rarity: 'legendary',
        description: 'The supreme blade radiating blinding solar flames.',
        descriptionId: 'Pedang agung legendaris yang bersinar dengan bara api surya.',
        icon: '🔥',
        value: 500,
        stats: { attack: 45, defense: 10, hp: 50 },
      },
    },
  },
  quest_discover_valkragor: {
    id: 'quest_discover_valkragor',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 5,
    title: 'Southeastern Frontier',
    titleId: 'Perjalanan ke Benteng Val-Kragor',
    description: 'Cross the eastern frontier road and discover Fortress Val-Kragor bordering the misty woods.',
    descriptionId: 'Lintasi jembatan timur menyusuri jalur hutan tenggara dan temukan Benteng Perbatasan Hutan Val-Kragor.',
    objective: { type: 'visit', targetId: 'valkragor', count: 1 },
    rewards: { exp: 1800, gold: 250 },
  },
  quest_frostpeak_wolves: {
    id: 'quest_frostpeak_wolves',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 10,
    giverNpcId: 'vk_command_officer',
    title: 'Borderland Wolf Pack',
    titleId: 'Perburuan Serigala Perbatasan Val-Kragor',
    description: 'Purge 4 fierce wolves prowling the eastern borderland roads and mist forest outskirts.',
    descriptionId: 'Kalahkan 4 serigala liar yang berkeliaran di jalur perbatasan hutan timur sekitar Val-Kragor.',
    objective: { type: 'kill', targetId: 'frost_wolf', count: 4 },
    rewards: {
      exp: 4800,
      gold: 420,
      item: {
        id: 'potion_elixir_supreme',
        name: 'Glacial Elixir of Vigor',
        nameId: 'Eliksir Es Pembasmi Beku',
        type: 'consumable',
        rarity: 'rare',
        description: 'Restores 180 HP and 60 Mana instantly.',
        descriptionId: 'Memulihkan 180 HP dan 60 Mana secara instan.',
        icon: '❄️',
        value: 120,
        consumableEffect: { hpRestore: 180, mpRestore: 60 },
      },
    },
  },
  quest_shadowfen_hydra: {
    id: 'quest_shadowfen_hydra',
    category: 'world_quest',
    autoTrackAtStart: true,
    requiredLevel: 9,
    giverNpcId: 'npc_elora',
    title: 'Marsh of Shadows',
    titleId: 'Pembersihan Rawa Bayangan',
    description: 'Defeat 3 Toxic Swamp Crawlers infesting the dark waters of Shadowfen Marsh.',
    descriptionId: 'Basmi 3 Monster Rawa Beracun yang mencemari air gelap di Rawa Bayangan barat.',
    objective: { type: 'kill', targetId: 'swamp_crawler', count: 3 },
    rewards: { exp: 3800, gold: 340 },
  },
  quest_discover_astraea: {
    id: 'quest_discover_astraea',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 14,
    title: 'Crown of the East',
    titleId: 'Perjalanan ke Ibukota Kerajaan Emas Astraea',
    description: 'Reach the majestic imperial capital of Astraea and the Grand Sun Palace.',
    descriptionId: 'Telusuri jalur benteng timur dari Val-Kragor melewati Lembah Batu Lumut dan Hutan Kabut menuju Ibukota Megah Astraea dan Istana Kaisar Aurelius.',
    objective: { type: 'visit', targetId: 'astraea', count: 1 },
    rewards: { exp: 12500, gold: 800 },
  },
  quest_defeat_jarrus: {
    id: 'quest_defeat_jarrus',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 26,
    giverNpcId: 'npc_tariq',
    title: 'Devourer of the Solaria Vortex',
    titleId: 'Penaklukan Sang Cacing Purba Jarrus',
    description: 'Brave the Solaria Vortex Crater and defeat Jarrus, The Devourer Sandworm (Lv. 28)!',
    descriptionId: 'Masuki Kawah Pusaran Gurun Solaria dan taklukkan Boss Jarrus Sang Cacing Purba (Lv. 28)!',
    objective: { type: 'boss', targetId: 'boss_jarrus', count: 1 },
    rewards: { exp: 52000, gold: 2200 },
  },
  quest_defeat_ignis: {
    id: 'quest_defeat_ignis',
    category: 'main_story',
    autoTrackAtStart: true,
    requiredLevel: 33,
    giverNpcId: 'astraea_indoor_emperor',
    title: 'Sovereign of Dragonfire Caldera',
    titleId: 'Penguasa Kaldera: Naga Purba Ignis',
    description: 'Cross the Obsidian Bridge to the Southern Volcanic Caldera and slay Ignis, The Primal Dragon (Lv. 35)!',
    descriptionId: 'Seberangi Jembatan Obsidian ke Kaldera Vulkanik Selatan dan kalahkan Boss Ignis Sang Naga Purba (Lv. 35)!',
    objective: { type: 'boss', targetId: 'boss_dragonfang', count: 1 },
    rewards: { exp: 88000, gold: 4500 },
  },

  // ============================================================================
  // 2. NPC SIDE QUESTS (Accepted directly from Regional NPCs — Golden '!')
  // ============================================================================
  side_anya_herbs: {
    id: 'side_anya_herbs',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 1,
    giverNpcId: 'alchemist_anya',
    turnInNpcId: 'alchemist_anya',
    title: 'Herbal Essence Extraction',
    titleId: 'Ekstrak Herbal Alkemis Anya',
    description: 'Defeat 3 Slimes near Eldoria meadow so Anya can distill purified healing essences.',
    descriptionId: 'Kalahkan 3 Slime di padang rumput sekitar Desa Utama agar Anya dapat menyuling ekstrak penyembuh murni.',
    objective: { type: 'kill', targetId: 'slime', count: 3 },
    rewards: {
      exp: 360,
      gold: 160,
      item: {
        id: 'potion_hp_anya_gift',
        name: 'Anya Pure Vitality Tonic',
        nameId: 'Tonik Herbal Murni Anya',
        type: 'consumable',
        rarity: 'rare',
        description: 'Restores 140 HP instantly.',
        descriptionId: 'Memulihkan 140 HP secara instan.',
        icon: '🌿',
        value: 85,
        consumableEffect: { hpRestore: 140 },
      },
    },
  },
  side_fisher_nets: {
    id: 'side_fisher_nets',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 2,
    giverNpcId: 'fisherman_joko',
    turnInNpcId: 'fisherman_joko',
    title: 'Clear the Southern Pier',
    titleId: 'Bersihkan Jaring Dermaga Pak Joko',
    description: 'Drive away 3 Goblins raiding fishing nets along the southern shore for Pak Joko.',
    descriptionId: 'Usir 3 Goblin pencuri jaring ikan di pesisir pantai selatan demi keselamatan nelayan Pelabuhan Sanctuary.',
    objective: { type: 'kill', targetId: 'goblin', count: 3 },
    rewards: {
      exp: 680,
      gold: 210,
      item: {
        id: 'charm_harbor_pearl',
        name: 'Azure Harbor Pearl',
        nameId: 'Mutiara Pelabuhan Selatan',
        type: 'accessory',
        rarity: 'rare',
        description: 'Talisman blessed by sea winds.',
        descriptionId: 'Jimat keberuntungan nelayan laut selatan penambah kelincahan & MP.',
        icon: '🦪',
        value: 140,
        stats: { speed: 2, mp: 25 },
      },
    },
  },
  side_brann_wolves: {
    id: 'side_brann_wolves',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 10,
    giverNpcId: 'vk_command_officer',
    turnInNpcId: 'vk_command_officer',
    title: 'Borderland Supply Patrol',
    titleId: 'Patroli Jalur Besi Val-Kragor',
    description: 'Eliminate 3 wild wolves prowling the forest road outside Val-Kragor fortress gates.',
    descriptionId: 'Basmi 3 serigala liar di jalur perbatasan hutan luar gerbang benteng agar kereta pasokan baja Goran selamat tiba.',
    objective: { type: 'kill', targetId: 'frost_wolf', count: 3 },
    rewards: {
      exp: 5600,
      gold: 420,
      item: {
        id: 'armor_valkragor_bulwark',
        name: 'Val-Kragor Ironclad Cuirass',
        nameId: 'Zirah Baja Benteng Val-Kragor',
        type: 'armor',
        rarity: 'epic',
        description: 'Thick steel cuirass worn by Val-Kragor officers.',
        descriptionId: 'Zirah tempur baja tebal kebanggaan perwira pertahanan Val-Kragor.',
        icon: '🛡️',
        value: 260,
        stats: { defense: 22, hp: 75 },
      },
    },
  },
  side_sultan_pyramid: {
    id: 'side_sultan_pyramid',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 22,
    giverNpcId: 'npc_tariq',
    turnInNpcId: 'npc_tariq',
    title: 'Cursed Caravan Relics',
    titleId: 'Ancaman Kutukan Kafilah Solaria',
    description: 'Defeat 3 Skeleton Warriors threatening the ancient trade trail between Ruins and Solaria.',
    descriptionId: 'Kalahkan 3 Prajurit Tengkorak di reruntuhan jalur kafilah antara Lembah dan Gurun Solaria.',
    objective: { type: 'kill', targetId: 'skeleton', count: 3 },
    rewards: {
      exp: 24000,
      gold: 980,
      item: {
        id: 'ring_solaria_mirage',
        name: 'Solaria Sunstone Signet',
        nameId: 'Cincin Surya Emas Solaria',
        type: 'accessory',
        rarity: 'epic',
        description: 'Jeweled desert ring boosting attack and speed.',
        descriptionId: 'Cincin batu permata gurun penambah serangan dan kelincahan.',
        icon: '💍',
        value: 300,
        stats: { attack: 12, speed: 3 },
      },
    },
  },
  side_eldrin_arcane: {
    id: 'side_eldrin_arcane',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 13,
    giverNpcId: 'mt_indoor_eldrin',
    turnInNpcId: 'mt_indoor_eldrin',
    title: 'Lightning Spire Resonance',
    titleId: 'Resonansi Inti Golem Menara Sihir',
    description: 'Shatter 2 Ancient Stone Golems in the eastern mist forest to stabilize Thunderpeak Spire crystals.',
    descriptionId: 'Hancurkan 2 Golem Batu Kuno di hutan mistis untuk menstabilkan resonansi kristal Menara Halilintar.',
    objective: { type: 'kill', targetId: 'golem', count: 2 },
    rewards: {
      exp: 8800,
      gold: 620,
      item: {
        id: 'staff_thunderpeak_spark',
        name: 'Thunderpeak Arcane Conduit',
        nameId: 'Jimat Inti Petir Halilintar',
        type: 'accessory',
        rarity: 'epic',
        description: 'Supercharges arcane MP capacity and strike potency.',
        descriptionId: 'Artefak kristal halilintar penambah MP dan kekuatan sihir.',
        icon: '🔮',
        value: 340,
        stats: { attack: 14, mp: 45 },
      },
    },
  },
  side_astraea_chronicle: {
    id: 'side_astraea_chronicle',
    category: 'side_quest',
    autoTrackAtStart: false,
    requiredLevel: 30,
    giverNpcId: 'astraea_indoor_emperor',
    turnInNpcId: 'astraea_indoor_emperor',
    title: 'Imperial Dragonfire Vanguard',
    titleId: 'Mandat Kaisar: Bara Kaldera Utara',
    description: 'Extinguish 4 Magma Slimes near the Dragonfire Caldera to clear the path to Ignis & the Titan.',
    descriptionId: 'Tumpas 4 Magma Slime di lereng Kaldera Naga agar pasukan ekspedisi Astraea aman mengamankan perbatasan.',
    objective: { type: 'kill', targetId: 'magma_slime', count: 4 },
    rewards: {
      exp: 44000,
      gold: 1650,
      item: {
        id: 'crest_astraea_sovereign',
        name: 'Astraea Imperial Sovereign Medal',
        nameId: 'Medali Kebesaran Kaisar Astraea',
        type: 'accessory',
        rarity: 'legendary',
        description: 'Royal emblem awarded to champions of the Golden Capital.',
        descriptionId: 'Medali emas kehormatan tertinggi dari Kaisar Aurelius Astraea.',
        icon: '👑',
        value: 480,
        stats: { attack: 16, defense: 10, hp: 60 },
      },
    },
  },
};

export function toQuestModel(def: QuestDefinition): Quest {
  return {
    id: def.id,
    category: def.category,
    title: def.title,
    titleId: def.titleId,
    description: def.description,
    descriptionId: def.descriptionId,
    targetType: def.objective.type,
    targetEnemy: def.objective.type === 'kill' || def.objective.type === 'boss' ? def.objective.targetId : undefined,
    targetLocationId: def.objective.type === 'visit' ? def.objective.targetId : undefined,
    targetNpcId: def.objective.type === 'talk' ? def.objective.targetId : undefined,
    giverNpcId: def.giverNpcId,
    turnInNpcId: def.turnInNpcId,
    prerequisites: def.prerequisites,
    targetCount: def.objective.count,
    currentCount: 0,
    rewardExp: def.rewards.exp,
    rewardGold: def.rewards.gold,
    rewardItem: def.rewards.item,
    completed: false,
    claimed: false,
    requiredLevel: def.requiredLevel,
  };
}

export function buildInitialQuestsFromRegistry(): Quest[] {
  return Object.values(QUEST_REGISTRY)
    .filter((def) => def.autoTrackAtStart)
    .map(toQuestModel);
}

export function getSideQuestsForNpc(npcId: string): QuestDefinition[] {
  return Object.values(QUEST_REGISTRY).filter(
    (def) => def.category === 'side_quest' && (def.giverNpcId === npcId || def.turnInNpcId === npcId)
  );
}
