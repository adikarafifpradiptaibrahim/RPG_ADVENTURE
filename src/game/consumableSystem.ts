import {
  ActiveConsumableBuff,
  ConsumableBuffStats,
  ConsumableCategory,
  ConsumableEffect,
  Item,
  PersistedActiveBuffs,
  PotionCooldownGroup,
  PotionCooldownState,
  QuickSlotsTuple,
} from '../types/game';

export interface ActiveBuffMultipliers {
  atkMult: number;
  defMult: number;
  maxHpMult: number;
  critChanceBonus: number;
  critDamageBonus: number;
  outOfCombatHpRegen: number;
  mpRegenMult: number;
  mpCostMult: number;
  staminaRegenMult: number;
  staminaCostMult: number;
  moveSpeedMult: number;
  swimSpeedMult: number;
  coldResist: boolean;
}

export interface CookingIngredientRequirement {
  itemId: string;
  count: number;
}

export interface CookingRecipe {
  recipeId: string;
  resultItemId: string;
  category: ConsumableCategory;
  goldCost: number;
  ingredients: CookingIngredientRequirement[];
  outputCount: number;
  kitchenType: 'tavern' | 'apothecary';
}

export const COOKING_INGREDIENTS: Record<string, Item> = {
  mat_wheat_flour: {
    id: 'mat_wheat_flour',
    templateId: 'mat_wheat_flour',
    name: 'Astraea Golden Wheat',
    nameId: 'Gandum Emas Astraea',
    type: 'material',
    rarity: 'common',
    description: 'Fragrant golden wheat flour harvested from Eldoria & Astraea fields.',
    descriptionId: 'Tepung gandum emas harum hasil panen ladang Astraea untuk memanggang roti.',
    icon: '🌾',
    value: 10,
  },
  mat_raw_meat: {
    id: 'mat_raw_meat',
    templateId: 'mat_raw_meat',
    name: 'Fresh Wild Cut',
    nameId: 'Daging Segar Buruan',
    type: 'material',
    rarity: 'common',
    description: 'Tender wild beast meat prized by tavern chefs for hearty steaks and stews.',
    descriptionId: 'Potongan daging segar hasil buruan untuk memasak steak, sup hangat, & sate rempah.',
    icon: '🥩',
    value: 18,
  },
  mat_solaria_spice: {
    id: 'mat_solaria_spice',
    templateId: 'mat_solaria_spice',
    name: 'Solaria Aromatic Spice',
    nameId: 'Rempah Wangi Solaria',
    type: 'material',
    rarity: 'rare',
    description: 'Warm crimson spice mix traded across the Solaria desert bazaars.',
    descriptionId: 'Bumbu rempah khas gurun Solaria yang membangkitkan fokus kritikal masakan.',
    icon: '🌶️',
    value: 22,
  },
  mat_herbal_leaf: {
    id: 'mat_herbal_leaf',
    templateId: 'mat_herbal_leaf',
    name: 'Tower Mist Herb Leaf',
    nameId: 'Daun Herbal Menara',
    type: 'material',
    rarity: 'common',
    description: 'Soothing aromatic herb infused with faint arcane dew.',
    descriptionId: 'Daun herbal segar kaya mana untuk menyeduh teh pemulih energi & sup hangat.',
    icon: '🌿',
    value: 14,
  },
  mat_oasis_date: {
    id: 'mat_oasis_date',
    templateId: 'mat_oasis_date',
    name: 'Oasis Sweet Dates & Honey',
    nameId: 'Kurma & Madu Oasis',
    type: 'material',
    rarity: 'common',
    description: 'Sun-ripened oasis dates bursting with stamina-restoring nectar.',
    descriptionId: 'Buah kurma manis & madu oasis untuk meracik minuman penyegar stamina & renang.',
    icon: '🌴',
    value: 16,
  },
  mat_fresh_milk: {
    id: 'mat_fresh_milk',
    templateId: 'mat_fresh_milk',
    name: 'Fresh Village Cow Milk',
    nameId: 'Susu Segar Sapi',
    type: 'material',
    rarity: 'common',
    description: 'Warm, creamy fresh milk gifted by friendly village cows.',
    descriptionId: 'Susu segar hangat pemberian sapi ternak desa yang sehat, cocok untuk masakan & minuman bergizi.',
    icon: '🥛',
    value: 16,
  },
  mat_fresh_egg: {
    id: 'mat_fresh_egg',
    templateId: 'mat_fresh_egg',
    name: 'Fresh Farm Egg',
    nameId: 'Telur Ayam Segar',
    type: 'material',
    rarity: 'common',
    description: 'Wholesome farm egg gathered after tending peaceful village hens.',
    descriptionId: 'Telur ayam desa segar hasil merawat ternak, bahan lezat untuk masakan petualang.',
    icon: '🥚',
    value: 14,
  },
};

export const CONSUMABLE_CATALOG: Record<string, Item> = {
  // ======================================================
  // PILAR 1: POTION (PEMULIHAN INSTAN BER-COOLDOWN)
  // ======================================================
  potion_hp_small: {
    id: 'potion_hp_small',
    templateId: 'potion_hp_small',
    name: 'Minor Health Potion',
    nameId: 'Ramuan HP Kecil',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'common',
    description: 'Instantly restores 80 HP during battle (Cooldown: 8s).',
    descriptionId: 'Memulihkan 80 HP seketika saat bertarung (Cooldown: 8 dtk).',
    icon: '🧪',
    value: 22,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'hp_potion',
      cooldownSeconds: 8,
      hpRestore: 80,
      buffSummaryId: '+80 HP Instan (CD 8 dtk)',
    },
  },
  potion_hp_medium: {
    id: 'potion_hp_medium',
    templateId: 'potion_hp_medium',
    name: 'Standard Health Potion',
    nameId: 'Ramuan HP Sedang',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'rare',
    description: 'Instantly restores 220 HP during battle (Cooldown: 8s).',
    descriptionId: 'Memulihkan 220 HP seketika saat bertarung (Cooldown: 8 dtk).',
    icon: '⚗️',
    value: 55,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'hp_potion',
      cooldownSeconds: 8,
      hpRestore: 220,
      buffSummaryId: '+220 HP Instan (CD 8 dtk)',
    },
  },
  potion_hp_large: {
    id: 'potion_hp_large',
    templateId: 'potion_hp_large',
    name: 'Greater Health Potion',
    nameId: 'Ramuan HP Besar',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'epic',
    description: 'Instantly restores 500 HP in intense boss encounters (Cooldown: 8s).',
    descriptionId: 'Memulihkan 500 HP seketika saat melawan Boss (Cooldown: 8 dtk).',
    icon: '💖',
    value: 120,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'hp_potion',
      cooldownSeconds: 8,
      hpRestore: 500,
      buffSummaryId: '+500 HP Instan (CD 8 dtk)',
    },
  },
  potion_mp_small: {
    id: 'potion_mp_small',
    templateId: 'potion_mp_small',
    name: 'Minor Mana Potion',
    nameId: 'Ramuan Mana Kecil',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'common',
    description: 'Instantly restores 60 MP / Aura during battle (Cooldown: 8s).',
    descriptionId: 'Memulihkan 60 MP / Aura seketika (Cooldown: 8 dtk).',
    icon: '💧',
    value: 20,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'mp_potion',
      cooldownSeconds: 8,
      mpRestore: 60,
      buffSummaryId: '+60 MP Instan (CD 8 dtk)',
    },
  },
  potion_mp_large: {
    id: 'potion_mp_large',
    templateId: 'potion_mp_large',
    name: 'Greater Mana Potion',
    nameId: 'Ramuan Mana Besar',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'rare',
    description: 'Instantly restores 180 MP / Aura (Cooldown: 8s).',
    descriptionId: 'Memulihkan 180 MP / Aura seketika (Cooldown: 8 dtk).',
    icon: '🔷',
    value: 75,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'mp_potion',
      cooldownSeconds: 8,
      mpRestore: 180,
      buffSummaryId: '+180 MP Instan (CD 8 dtk)',
    },
  },
  elixir_sacred_eldoria: {
    id: 'elixir_sacred_eldoria',
    templateId: 'elixir_sacred_eldoria',
    name: 'Sacred Elixir of Eldoria',
    nameId: 'Eliksir Suci Eldoria',
    type: 'consumable',
    consumableCategory: 'potion',
    rarity: 'legendary',
    description: 'Instantly restores 50% Max HP and 50% Max MP simultaneously (Cooldown: 15s).',
    descriptionId: 'Memulihkan 50% Max HP + 50% Max MP sekaligus seketika! (Cooldown: 15 dtk).',
    icon: '🌟',
    value: 220,
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'elixir',
      cooldownSeconds: 15,
      hpRestorePercent: 0.5,
      mpRestorePercent: 0.5,
      buffSummaryId: '+50% Max HP & +50% Max MP (CD 15 dtk)',
    },
  },

  // ======================================================
  // PILAR 2: MAKANAN (BUFF STAT 10-15 MENIT + OOC HP REGEN)
  // ======================================================
  food_astraea_wheat_bread: {
    id: 'food_astraea_wheat_bread',
    templateId: 'food_astraea_wheat_bread',
    name: 'Astraea Wheat Loaf',
    nameId: 'Roti Gandum Astraea',
    type: 'consumable',
    consumableCategory: 'food',
    rarity: 'common',
    description: 'Warm baked wheat bread granting +15% DEF & +5 HP/s out of combat for 10 minutes.',
    descriptionId: 'Roti gandum hangat: +15% DEF & +5 HP/dtk di luar tempur (Durasi: 10 Menit).',
    icon: '🍞',
    value: 45,
    consumableEffect: {
      category: 'food',
      hpRestore: 60,
      buffDurationSeconds: 10 * 60,
      buffSummaryId: '+15% DEF • +5 HP/dtk Luar Tempur',
      buffStats: {
        defPercent: 0.15,
        outOfCombatHpRegen: 5,
      },
    },
  },
  food_roasted_steak: {
    id: 'food_roasted_steak',
    templateId: 'food_roasted_steak',
    name: 'Seared Prime Steak',
    nameId: 'Steak Daging Panggang',
    type: 'consumable',
    consumableCategory: 'food',
    rarity: 'rare',
    description: 'Hearty seared steak granting +15% ATK, +10% Crit Damage & OOC HP Regen for 12 minutes.',
    descriptionId: 'Steak panggang berbumbu: +15% ATK, +10% Crit Damage, & +4 HP/dtk luar tempur (12 Menit).',
    icon: '🥩',
    value: 85,
    consumableEffect: {
      category: 'food',
      hpRestore: 80,
      buffDurationSeconds: 12 * 60,
      buffSummaryId: '+15% ATK • +10% Crit Dmg • +4 HP/dtk',
      buffStats: {
        atkPercent: 0.15,
        critDamageBonus: 0.1,
        outOfCombatHpRegen: 4,
      },
    },
  },
  food_mountain_warm_soup: {
    id: 'food_mountain_warm_soup',
    templateId: 'food_mountain_warm_soup',
    name: 'Northern Peak Hearty Soup',
    nameId: 'Sup Hangat Pegunungan',
    type: 'consumable',
    consumableCategory: 'food',
    rarity: 'epic',
    description: 'Hot mountain stew granting +20% Max HP, Cold/Frost Resistance, & +6 HP/s OOC regen for 15 minutes.',
    descriptionId: 'Sup hangat pegunungan: +20% Max HP, Tahan Dingin/Salju, & +6 HP/dtk luar tempur (15 Menit).',
    icon: '🍲',
    value: 110,
    consumableEffect: {
      category: 'food',
      hpRestore: 100,
      buffDurationSeconds: 15 * 60,
      buffSummaryId: '+20% Max HP • Tahan Dingin • +6 HP/dtk',
      buffStats: {
        maxHpPercent: 0.2,
        coldResist: true,
        outOfCombatHpRegen: 6,
      },
    },
  },
  food_solaria_spice_satay: {
    id: 'food_solaria_spice_satay',
    templateId: 'food_solaria_spice_satay',
    name: 'Solaria Spiced Skewers',
    nameId: 'Sate Rempah Solaria',
    type: 'consumable',
    consumableCategory: 'food',
    rarity: 'epic',
    description: 'Smoky Solaria spice skewers granting +12% Crit Chance, +10% ATK & OOC regen for 12 minutes.',
    descriptionId: 'Sate rempah Solaria: +12% Peluang Crit, +10% ATK, & +4 HP/dtk luar tempur (12 Menit).',
    icon: '🍢',
    value: 105,
    consumableEffect: {
      category: 'food',
      hpRestore: 75,
      buffDurationSeconds: 12 * 60,
      buffSummaryId: '+12% Peluang Crit • +10% ATK • +4 HP/dtk',
      buffStats: {
        critChanceBonus: 0.12,
        atkPercent: 0.1,
        outOfCombatHpRegen: 4,
      },
    },
  },

  // ======================================================
  // PILAR 3: MINUMAN (REGEN MP/STAMINA & MOBILITAS 5-8 MENIT)
  // ======================================================
  drink_oasis_date_juice: {
    id: 'drink_oasis_date_juice',
    templateId: 'drink_oasis_date_juice',
    name: 'Oasis Date & Honey Nectar',
    nameId: 'Jus Kurma & Oasis',
    type: 'consumable',
    consumableCategory: 'drink',
    rarity: 'rare',
    description: 'Refreshing oasis nectar granting +40% Stamina Regen & +18% Swim Speed for 6 minutes.',
    descriptionId: 'Minuman segar oasis: +40% Regen Stamina & +18% Kecepatan Berenang (6 Menit).',
    icon: '🧃',
    value: 65,
    consumableEffect: {
      category: 'drink',
      staminaRestore: 35,
      buffDurationSeconds: 6 * 60,
      buffSummaryId: '+40% Regen Stamina • +18% Kecepatan Berenang',
      buffStats: {
        staminaRegenPercent: 0.4,
        swimSpeedPercent: 0.18,
      },
    },
  },
  drink_tower_herbal_tea: {
    id: 'drink_tower_herbal_tea',
    templateId: 'drink_tower_herbal_tea',
    name: 'Arcane Tower Herbal Tea',
    nameId: 'Teh Herbal Menara',
    type: 'consumable',
    consumableCategory: 'drink',
    rarity: 'rare',
    description: 'Fragrant arcane tea granting +45% MP Regen & -10% Skill MP Cost for 8 minutes.',
    descriptionId: 'Teh menara sihir: +45% Regen MP & -10% Biaya MP Skill (8 Menit).',
    icon: '🍵',
    value: 75,
    consumableEffect: {
      category: 'drink',
      mpRestore: 45,
      buffDurationSeconds: 8 * 60,
      buffSummaryId: '+45% Regen MP • -10% Biaya MP Skill',
      buffStats: {
        mpRegenPercent: 0.45,
        mpCostReduction: 0.1,
      },
    },
  },
  drink_tavern_knight_mead: {
    id: 'drink_tavern_knight_mead',
    templateId: 'drink_tavern_knight_mead',
    name: 'Tavern Knight Spiced Mead',
    nameId: 'Mead Ksatria Tavern',
    type: 'consumable',
    consumableCategory: 'drink',
    rarity: 'rare',
    description: 'Bold honeyed tavern brew granting +12% Run Speed & -15% Sprint/Dash Stamina cost for 6 minutes.',
    descriptionId: 'Minuman madu tavern: +12% Kecepatan Lari & -15% Konsumsi Stamina Sprint/Dash (6 Menit).',
    icon: '🍺',
    value: 70,
    consumableEffect: {
      category: 'drink',
      staminaRestore: 35,
      buffDurationSeconds: 6 * 60,
      buffSummaryId: '+12% Lari • -15% Biaya Stamina',
      buffStats: {
        moveSpeedPercent: 0.12,
        staminaCostReduction: 0.15,
      },
    },
  },
  food_hunters_omelette: {
    id: 'food_hunters_omelette',
    templateId: 'food_hunters_omelette',
    name: 'Hearty Hunter Omelette',
    nameId: 'Omelet Hangat Petualang',
    type: 'consumable',
    consumableCategory: 'food',
    rarity: 'rare',
    description: 'Savory farm egg omelette with wild cut granting +12% Max HP & +5 HP/s OOC regen for 10 minutes.',
    descriptionId: 'Omelet telur desa & daging buruan: +12% Max HP & +5 HP/dtk luar tempur (10 Menit).',
    icon: '🍳',
    value: 72,
    consumableEffect: {
      category: 'food',
      hpRestore: 85,
      buffDurationSeconds: 10 * 60,
      buffSummaryId: '+12% Max HP • +5 HP/dtk luar tempur',
      buffStats: {
        maxHpPercent: 0.12,
        outOfCombatHpRegen: 5,
      },
    },
  },
  drink_warm_spiced_milk: {
    id: 'drink_warm_spiced_milk',
    templateId: 'drink_warm_spiced_milk',
    name: 'Warm Honeyed Milk',
    nameId: 'Susu Madu Hangat',
    type: 'consumable',
    consumableCategory: 'drink',
    rarity: 'common',
    description: 'Soothing fresh cow milk with oasis honey granting +25% MP Regen & +18% Stamina Regen for 8 minutes.',
    descriptionId: 'Susu sapi hangat & madu oasis: +25% Regen MP & +18% Regen Stamina (8 Menit).',
    icon: '🥛',
    value: 48,
    consumableEffect: {
      category: 'drink',
      mpRestore: 30,
      staminaRestore: 30,
      buffDurationSeconds: 8 * 60,
      buffSummaryId: '+25% Regen MP • +18% Regen Stamina',
      buffStats: {
        mpRegenPercent: 0.25,
        staminaCostReduction: 0.12,
      },
    },
  },
};

export const LEGACY_CONSUMABLE_METADATA: Record<string, Partial<Item>> = {
  potion_hp_medium: CONSUMABLE_CATALOG.potion_hp_medium,
  potion_mp_medium: {
    consumableCategory: 'potion',
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'mp_potion',
      cooldownSeconds: 8,
      mpRestore: 110,
      buffSummaryId: '+110 MP Instan (CD 8 dtk)',
    },
  },
  potion_rejuvenation_grand: {
    consumableCategory: 'potion',
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'elixir',
      cooldownSeconds: 15,
      hpRestore: 220,
      mpRestore: 160,
      buffSummaryId: '+220 HP & +160 MP (CD 15 dtk)',
    },
  },
  potion_antidote_forest: {
    consumableCategory: 'potion',
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'hp_potion',
      cooldownSeconds: 8,
      hpRestore: 95,
      buffSummaryId: '+95 HP Antidote (CD 8 dtk)',
    },
  },
  elixir_dragon_essence: {
    consumableCategory: 'potion',
    consumableEffect: {
      category: 'potion',
      cooldownGroup: 'elixir',
      cooldownSeconds: 15,
      hpRestore: 380,
      mpRestore: 240,
      buffSummaryId: '+380 HP & +240 MP (CD 15 dtk)',
    },
  },
  food_grilled_fish: {
    consumableCategory: 'food',
    consumableEffect: {
      category: 'food',
      hpRestore: 70,
      mpRestore: 35,
      buffDurationSeconds: 10 * 60,
      buffSummaryId: '+10% DEF • +4 HP/dtk Luar Tempur',
      buffStats: {
        defPercent: 0.1,
        outOfCombatHpRegen: 4,
      },
    },
  },
  food_ocean_stew: {
    consumableCategory: 'food',
    consumableEffect: {
      category: 'food',
      hpRestore: 110,
      mpRestore: 60,
      buffDurationSeconds: 12 * 60,
      buffSummaryId: '+15% Max HP • +5 HP/dtk Luar Tempur',
      buffStats: {
        maxHpPercent: 0.15,
        outOfCombatHpRegen: 5,
      },
    },
  },
};

export const COOKING_RECIPES: CookingRecipe[] = [
  {
    recipeId: 'cook_wheat_bread',
    resultItemId: 'food_astraea_wheat_bread',
    category: 'food',
    goldCost: 15,
    outputCount: 2,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_wheat_flour', count: 2 },
      { itemId: 'mat_oasis_date', count: 1 },
    ],
  },
  {
    recipeId: 'cook_roasted_steak',
    resultItemId: 'food_roasted_steak',
    category: 'food',
    goldCost: 25,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_raw_meat', count: 2 },
      { itemId: 'mat_solaria_spice', count: 1 },
    ],
  },
  {
    recipeId: 'cook_mountain_soup',
    resultItemId: 'food_mountain_warm_soup',
    category: 'food',
    goldCost: 35,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_raw_meat', count: 1 },
      { itemId: 'mat_herbal_leaf', count: 2 },
      { itemId: 'mat_wheat_flour', count: 1 },
    ],
  },
  {
    recipeId: 'cook_solaria_satay',
    resultItemId: 'food_solaria_spice_satay',
    category: 'food',
    goldCost: 30,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_raw_meat', count: 2 },
      { itemId: 'mat_solaria_spice', count: 2 },
    ],
  },
  {
    recipeId: 'brew_date_juice',
    resultItemId: 'drink_oasis_date_juice',
    category: 'drink',
    goldCost: 20,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_oasis_date', count: 2 },
      { itemId: 'mat_herbal_leaf', count: 1 },
    ],
  },
  {
    recipeId: 'brew_herbal_tea',
    resultItemId: 'drink_tower_herbal_tea',
    category: 'drink',
    goldCost: 22,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_herbal_leaf', count: 2 },
      { itemId: 'mat_oasis_date', count: 1 },
    ],
  },
  {
    recipeId: 'brew_knight_mead',
    resultItemId: 'drink_tavern_knight_mead',
    category: 'drink',
    goldCost: 25,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_wheat_flour', count: 1 },
      { itemId: 'mat_oasis_date', count: 2 },
    ],
  },
  {
    recipeId: 'cook_hunters_omelette',
    resultItemId: 'food_hunters_omelette',
    category: 'food',
    goldCost: 18,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_fresh_egg', count: 2 },
      { itemId: 'mat_raw_meat', count: 1 },
    ],
  },
  {
    recipeId: 'brew_warm_spiced_milk',
    resultItemId: 'drink_warm_spiced_milk',
    category: 'drink',
    goldCost: 15,
    outputCount: 1,
    kitchenType: 'tavern',
    ingredients: [
      { itemId: 'mat_fresh_milk', count: 1 },
      { itemId: 'mat_oasis_date', count: 1 },
    ],
  },
  {
    recipeId: 'brew_sacred_elixir',
    resultItemId: 'elixir_sacred_eldoria',
    category: 'potion',
    goldCost: 85,
    outputCount: 1,
    kitchenType: 'apothecary',
    ingredients: [
      { itemId: 'mat_herbal_leaf', count: 3 },
      { itemId: 'mat_mana_crystal', count: 1 },
      { itemId: 'mat_slime_gel', count: 2 },
    ],
  },
];

export function resolveConsumableCanonicalId(item: Item): string {
  if (item.templateId && (CONSUMABLE_CATALOG[item.templateId] || LEGACY_CONSUMABLE_METADATA[item.templateId])) {
    return item.templateId;
  }
  const raw = item.templateId || item.id || '';
  if (raw.startsWith('potion_hp_small')) return 'potion_hp_small';
  const keys = [
    ...Object.keys(CONSUMABLE_CATALOG),
    ...Object.keys(LEGACY_CONSUMABLE_METADATA),
  ].sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (raw === k || raw.startsWith(`${k}_`)) return k;
  }
  return raw;
}

export function resolveConsumableItem(item: Item): Item {
  if (item.type !== 'consumable') return item;
  const canonicalId = resolveConsumableCanonicalId(item);
  const catalogDef = CONSUMABLE_CATALOG[canonicalId];
  const legacyDef = LEGACY_CONSUMABLE_METADATA[canonicalId];

  if (catalogDef) {
    return {
      ...item,
      templateId: item.templateId || canonicalId,
      consumableCategory: catalogDef.consumableCategory,
      consumableEffect: {
        ...catalogDef.consumableEffect,
      },
      descriptionId: catalogDef.descriptionId,
    };
  }
  if (legacyDef) {
    return {
      ...item,
      templateId: item.templateId || canonicalId,
      consumableCategory: legacyDef.consumableCategory || 'potion',
      consumableEffect: {
        ...(item.consumableEffect || {}),
        ...(legacyDef.consumableEffect || {}),
      },
    };
  }

  const eff: ConsumableEffect = item.consumableEffect || {};
  const cat: ConsumableCategory =
    item.consumableCategory || eff.category || (eff.buffStats ? 'food' : 'potion');
  const cdGroup: PotionCooldownGroup =
    eff.cooldownGroup ||
    (eff.hpRestore && eff.mpRestore
      ? 'elixir'
      : eff.mpRestore && !eff.hpRestore
        ? 'mp_potion'
        : 'hp_potion');

  return {
    ...item,
    templateId: item.templateId || canonicalId,
    consumableCategory: cat,
    consumableEffect: {
      ...eff,
      category: cat,
      cooldownGroup: cat === 'potion' ? cdGroup : undefined,
      cooldownSeconds: cat === 'potion' ? eff.cooldownSeconds ?? (cdGroup === 'elixir' ? 15 : 8) : undefined,
    },
  };
}

export function getConsumableCategory(item: Item): ConsumableCategory {
  const resolved = resolveConsumableItem(item);
  return resolved.consumableCategory || resolved.consumableEffect?.category || 'potion';
}

export function formatBuffDurationShort(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s >= 60) {
    const mins = Math.ceil(s / 60);
    return `${mins}m`;
  }
  return `${s}s`;
}

export function autoAssignQuickSlots(
  currentSlots: QuickSlotsTuple,
  inventory: Item[]
): QuickSlotsTuple {
  const consumables = inventory
    .filter((it) => it.type === 'consumable')
    .map((it) => resolveConsumableItem(it));

  const hasInBag = (tplId: string | null) =>
    Boolean(tplId && consumables.some((c) => resolveConsumableCanonicalId(c) === tplId));

  const next: QuickSlotsTuple = [
    hasInBag(currentSlots[0]) ? currentSlots[0] : null,
    hasInBag(currentSlots[1]) ? currentSlots[1] : null,
    hasInBag(currentSlots[2]) ? currentSlots[2] : null,
  ];

  const isAlreadyAssigned = (tplId: string) => next.includes(tplId);

  // Slot 1 priority: HP Potion -> Elixir -> MP Potion
  if (!next[0]) {
    const hpPot =
      consumables.find(
        (c) =>
          c.consumableCategory === 'potion' &&
          c.consumableEffect?.cooldownGroup === 'hp_potion' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      ) ||
      consumables.find(
        (c) =>
          c.consumableCategory === 'potion' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      );
    if (hpPot) next[0] = resolveConsumableCanonicalId(hpPot);
  }

  // Slot 2 priority: Food -> MP Potion -> Elixir
  if (!next[1]) {
    const pick =
      consumables.find(
        (c) =>
          c.consumableCategory === 'food' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      ) ||
      consumables.find(
        (c) =>
          c.consumableCategory === 'potion' &&
          c.consumableEffect?.cooldownGroup === 'mp_potion' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      ) ||
      consumables.find(
        (c) =>
          c.consumableCategory === 'potion' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      );
    if (pick) next[1] = resolveConsumableCanonicalId(pick);
  }

  // Slot 3 priority: Drink -> MP Potion -> Food
  if (!next[2]) {
    const pick =
      consumables.find(
        (c) =>
          c.consumableCategory === 'drink' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      ) ||
      consumables.find(
        (c) =>
          c.consumableCategory === 'potion' &&
          c.consumableEffect?.cooldownGroup === 'mp_potion' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      ) ||
      consumables.find(
        (c) =>
          c.type === 'consumable' &&
          !isAlreadyAssigned(resolveConsumableCanonicalId(c))
      );
    if (pick) next[2] = resolveConsumableCanonicalId(pick);
  }

  return next;
}

const DEFAULT_MULTIPLIERS: ActiveBuffMultipliers = {
  atkMult: 1,
  defMult: 1,
  maxHpMult: 1,
  critChanceBonus: 0,
  critDamageBonus: 0,
  outOfCombatHpRegen: 0,
  mpRegenMult: 1,
  mpCostMult: 1,
  staminaRegenMult: 1,
  staminaCostMult: 1,
  moveSpeedMult: 1,
  swimSpeedMult: 1,
  coldResist: false,
};

/**
 * Manages the 3 consumable pillars:
 * 1) Potion instant recovery + independent cooldown groups (HP/MP: 8s, Elixir: 15s)
 * 2) Food long-duration stat buffs + Out-of-Combat HP regeneration (1 active food)
 * 3) Drink stamina/MP regeneration & mobility buffs (1 active drink, stacks with 1 food)
 */
export class ConsumableBuffManager {
  private activeFoodBuff: ActiveConsumableBuff | null = null;
  private activeDrinkBuff: ActiveConsumableBuff | null = null;
  private hpPotionCdRemaining = 0;
  private mpPotionCdRemaining = 0;
  private elixirCdRemaining = 0;

  private listeners = new Set<() => void>();
  private uiWholeSecAccumulator = 0;
  private cachedMultipliers: ActiveBuffMultipliers = { ...DEFAULT_MULTIPLIERS };

  constructor() {
    this.recomputeMultipliers();
  }

  private recomputeMultipliers(): void {
    const f: ConsumableBuffStats = this.activeFoodBuff?.buffStats || {};
    const d: ConsumableBuffStats = this.activeDrinkBuff?.buffStats || {};
    this.cachedMultipliers = {
      atkMult: 1 + (f.atkPercent || 0) + (d.atkPercent || 0),
      defMult: 1 + (f.defPercent || 0) + (d.defPercent || 0),
      maxHpMult: 1 + (f.maxHpPercent || 0) + (d.maxHpPercent || 0),
      critChanceBonus: (f.critChanceBonus || 0) + (d.critChanceBonus || 0),
      critDamageBonus: (f.critDamageBonus || 0) + (d.critDamageBonus || 0),
      outOfCombatHpRegen: (f.outOfCombatHpRegen || 0) + (d.outOfCombatHpRegen || 0),
      mpRegenMult: 1 + (f.mpRegenPercent || 0) + (d.mpRegenPercent || 0),
      mpCostMult: Math.max(0.5, 1 - (f.mpCostReduction || 0) - (d.mpCostReduction || 0)),
      staminaRegenMult: 1 + (f.staminaRegenPercent || 0) + (d.staminaRegenPercent || 0),
      staminaCostMult: Math.max(0.4, 1 - (f.staminaCostReduction || 0) - (d.staminaCostReduction || 0)),
      moveSpeedMult: 1 + (f.moveSpeedPercent || 0) + (d.moveSpeedPercent || 0),
      swimSpeedMult: 1 + (f.swimSpeedPercent || 0) + (d.swimSpeedPercent || 0),
      coldResist: Boolean(f.coldResist || d.coldResist),
    };
  }

  private notify(): void {
    this.listeners.forEach((cb) => cb());
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getActiveBuffMultipliers(): ActiveBuffMultipliers {
    return this.cachedMultipliers;
  }

  public getCooldownForGroup(group: PotionCooldownGroup): { remaining: number; total: number } {
    if (group === 'hp_potion') return { remaining: this.hpPotionCdRemaining, total: 8 };
    if (group === 'mp_potion') return { remaining: this.mpPotionCdRemaining, total: 8 };
    return { remaining: this.elixirCdRemaining, total: 15 };
  }

  public getCooldownForItem(item: Item): { remaining: number; total: number } {
    const resolved = resolveConsumableItem(item);
    if (resolved.consumableCategory !== 'potion') {
      return { remaining: 0, total: 0 };
    }
    const group = resolved.consumableEffect?.cooldownGroup || 'hp_potion';
    return this.getCooldownForGroup(group);
  }

  public getAllPotionCooldowns(): PotionCooldownState {
    return {
      hpPotionRemaining: this.hpPotionCdRemaining,
      hpPotionTotal: 8,
      mpPotionRemaining: this.mpPotionCdRemaining,
      mpPotionTotal: 8,
      elixirRemaining: this.elixirCdRemaining,
      elixirTotal: 15,
    };
  }

  public getActiveBuffs(): {
    food: ActiveConsumableBuff | null;
    drink: ActiveConsumableBuff | null;
  } {
    return {
      food: this.activeFoodBuff ? { ...this.activeFoodBuff } : null,
      drink: this.activeDrinkBuff ? { ...this.activeDrinkBuff } : null,
    };
  }

  public canConsume(item: Item): { ok: boolean; reasonId?: string; remaining?: number } {
    const resolved = resolveConsumableItem(item);
    if (resolved.type !== 'consumable' || !resolved.consumableEffect) {
      return { ok: false, reasonId: 'Item ini tidak dapat dikonsumsi.' };
    }
    if (resolved.consumableCategory === 'potion') {
      const cd = this.getCooldownForItem(resolved);
      if (cd.remaining > 0.05) {
        return {
          ok: false,
          remaining: cd.remaining,
          reasonId: `${resolved.nameId} masih Cooldown (${cd.remaining.toFixed(1)} dtk)!`,
        };
      }
    }
    return { ok: true };
  }

  public consume(item: Item): {
    ok: boolean;
    category: ConsumableCategory;
    reasonId?: string;
    resolved: Item;
    replacedBuffNameId?: string;
  } {
    const resolved = resolveConsumableItem(item);
    const check = this.canConsume(resolved);
    const cat = resolved.consumableCategory || 'potion';
    if (!check.ok) {
      return { ok: false, category: cat, reasonId: check.reasonId, resolved };
    }

    const eff = resolved.consumableEffect!;
    let replacedBuffNameId: string | undefined;

    if (cat === 'potion') {
      const group = eff.cooldownGroup || 'hp_potion';
      const cdSec = eff.cooldownSeconds ?? (group === 'elixir' ? 15 : 8);
      if (group === 'hp_potion') this.hpPotionCdRemaining = cdSec;
      else if (group === 'mp_potion') this.mpPotionCdRemaining = cdSec;
      else this.elixirCdRemaining = cdSec;
    } else if (cat === 'food') {
      if (this.activeFoodBuff) {
        replacedBuffNameId = this.activeFoodBuff.nameId;
      }
      const dur = eff.buffDurationSeconds || 600;
      this.activeFoodBuff = {
        itemId: resolved.id,
        templateId: resolveConsumableCanonicalId(resolved),
        nameId: resolved.nameId,
        icon: resolved.icon,
        category: 'food',
        durationSec: dur,
        remainingSec: dur,
        summaryId: eff.buffSummaryId || resolved.descriptionId,
        buffStats: eff.buffStats ? { ...eff.buffStats } : {},
      };
    } else if (cat === 'drink') {
      if (this.activeDrinkBuff) {
        replacedBuffNameId = this.activeDrinkBuff.nameId;
      }
      const dur = eff.buffDurationSeconds || 360;
      this.activeDrinkBuff = {
        itemId: resolved.id,
        templateId: resolveConsumableCanonicalId(resolved),
        nameId: resolved.nameId,
        icon: resolved.icon,
        category: 'drink',
        durationSec: dur,
        remainingSec: dur,
        summaryId: eff.buffSummaryId || resolved.descriptionId,
        buffStats: eff.buffStats ? { ...eff.buffStats } : {},
      };
    }

    this.recomputeMultipliers();
    this.notify();
    return {
      ok: true,
      category: cat,
      resolved,
      replacedBuffNameId,
    };
  }

  public update(deltaSec: number): { expiredFood?: string; expiredDrink?: string } {
    if (deltaSec <= 0) return {};

    let changed = false;
    let expiredFood: string | undefined;
    let expiredDrink: string | undefined;

    const prevHasAnyCd =
      this.hpPotionCdRemaining > 0 || this.mpPotionCdRemaining > 0 || this.elixirCdRemaining > 0;

    if (this.hpPotionCdRemaining > 0) {
      this.hpPotionCdRemaining = Math.max(0, this.hpPotionCdRemaining - deltaSec);
      changed = true;
    }
    if (this.mpPotionCdRemaining > 0) {
      this.mpPotionCdRemaining = Math.max(0, this.mpPotionCdRemaining - deltaSec);
      changed = true;
    }
    if (this.elixirCdRemaining > 0) {
      this.elixirCdRemaining = Math.max(0, this.elixirCdRemaining - deltaSec);
      changed = true;
    }

    if (this.activeFoodBuff) {
      this.activeFoodBuff.remainingSec = Math.max(0, this.activeFoodBuff.remainingSec - deltaSec);
      if (this.activeFoodBuff.remainingSec <= 0) {
        expiredFood = this.activeFoodBuff.nameId;
        this.activeFoodBuff = null;
        this.recomputeMultipliers();
        changed = true;
      }
    }

    if (this.activeDrinkBuff) {
      this.activeDrinkBuff.remainingSec = Math.max(0, this.activeDrinkBuff.remainingSec - deltaSec);
      if (this.activeDrinkBuff.remainingSec <= 0) {
        expiredDrink = this.activeDrinkBuff.nameId;
        this.activeDrinkBuff = null;
        this.recomputeMultipliers();
        changed = true;
      }
    }

    this.uiWholeSecAccumulator += deltaSec;
    const nowHasCd =
      this.hpPotionCdRemaining > 0 || this.mpPotionCdRemaining > 0 || this.elixirCdRemaining > 0;
    const hasActiveLongBuff = Boolean(this.activeFoodBuff || this.activeDrinkBuff);

    let shouldNotify = Boolean(expiredFood || expiredDrink || (prevHasAnyCd && !nowHasCd));
    if (nowHasCd && this.uiWholeSecAccumulator >= 0.1) {
      this.uiWholeSecAccumulator = 0;
      shouldNotify = true;
    } else if (!nowHasCd && hasActiveLongBuff && this.uiWholeSecAccumulator >= 1.0) {
      this.uiWholeSecAccumulator = 0;
      shouldNotify = true;
    } else if (!nowHasCd && !hasActiveLongBuff) {
      this.uiWholeSecAccumulator = 0;
    }

    if (shouldNotify) {
      this.notify();
    }

    return { expiredFood, expiredDrink };
  }

  public serialize(): PersistedActiveBuffs {
    return {
      activeFoodBuff: this.activeFoodBuff ? { ...this.activeFoodBuff } : null,
      activeDrinkBuff: this.activeDrinkBuff ? { ...this.activeDrinkBuff } : null,
      hpPotionCdRemaining: this.hpPotionCdRemaining > 0 ? this.hpPotionCdRemaining : 0,
      mpPotionCdRemaining: this.mpPotionCdRemaining > 0 ? this.mpPotionCdRemaining : 0,
      elixirCdRemaining: this.elixirCdRemaining > 0 ? this.elixirCdRemaining : 0,
    };
  }

  public hydrate(persisted?: PersistedActiveBuffs | null): void {
    this.activeFoodBuff =
      persisted?.activeFoodBuff && persisted.activeFoodBuff.remainingSec > 0
        ? { ...persisted.activeFoodBuff }
        : null;
    this.activeDrinkBuff =
      persisted?.activeDrinkBuff && persisted.activeDrinkBuff.remainingSec > 0
        ? { ...persisted.activeDrinkBuff }
        : null;
    this.hpPotionCdRemaining = Math.max(0, persisted?.hpPotionCdRemaining || 0);
    this.mpPotionCdRemaining = Math.max(0, persisted?.mpPotionCdRemaining || 0);
    this.elixirCdRemaining = Math.max(0, persisted?.elixirCdRemaining || 0);
    this.recomputeMultipliers();
    this.notify();
  }

  public reset(): void {
    this.activeFoodBuff = null;
    this.activeDrinkBuff = null;
    this.hpPotionCdRemaining = 0;
    this.mpPotionCdRemaining = 0;
    this.elixirCdRemaining = 0;
    this.recomputeMultipliers();
    this.notify();
  }
}

export const sharedConsumableBuffManager = new ConsumableBuffManager();

export interface QuickSlotDisplayState {
  templateId: string | null;
  item: Item | null;
  icon: string;
  nameId: string;
  summaryId: string;
  stock: number;
  category: ConsumableCategory | null;
  cdRemaining: number;
  cdTotal: number;
  cdPercent: number;
}

/** Resolves icon, bag stock, category, and active cooldown veil for HUD & Mobile Quick-Slots [1..3]. */
export function getQuickSlotDisplayState(
  templateId: string | null,
  inventory: Item[],
  buffManager: ConsumableBuffManager = sharedConsumableBuffManager
): QuickSlotDisplayState {
  if (!templateId) {
    return {
      templateId: null,
      item: null,
      icon: '',
      nameId: 'Kosong',
      summaryId: 'Atur dari Tas [I]',
      stock: 0,
      category: null,
      cdRemaining: 0,
      cdTotal: 0,
      cdPercent: 0,
    };
  }

  let matchedItem: Item | null = null;
  let totalStock = 0;
  for (const it of inventory) {
    if (it.type !== 'consumable') continue;
    if (resolveConsumableCanonicalId(it) === templateId) {
      if (!matchedItem) matchedItem = resolveConsumableItem(it);
      totalStock += Math.max(1, it.quantity || 1);
    }
  }

  const fallbackDef =
    CONSUMABLE_CATALOG[templateId] ||
    (LEGACY_CONSUMABLE_METADATA[templateId]
      ? resolveConsumableItem({
          id: templateId,
          templateId,
          name: templateId,
          nameId: templateId,
          type: 'consumable',
          rarity: 'common',
          description: '',
          descriptionId: '',
          icon: '🧪',
          value: 0,
        })
      : null);

  const meta = matchedItem || fallbackDef;
  const cd = meta ? buffManager.getCooldownForItem(meta) : { remaining: 0, total: 0 };

  return {
    templateId,
    item: matchedItem,
    icon: meta?.icon || '🧪',
    nameId: meta?.nameId || templateId,
    summaryId: meta?.consumableEffect?.buffSummaryId || meta?.descriptionId || '',
    stock: totalStock,
    category: meta ? getConsumableCategory(meta) : null,
    cdRemaining: cd.remaining,
    cdTotal: cd.total,
    cdPercent: cd.total > 0 ? Math.min(100, (cd.remaining / cd.total) * 100) : 0,
  };
}
