export type CharacterClass = 'warrior' | 'mage' | 'rogue';
export type GenderType = 'male' | 'female';
export type BoatTier = 'sloop' | 'caravel';
export type MountId = 'meadow_steed' | 'royal_warhorse' | 'frost_direwolf';
export type PetId = 'ember_fox' | 'arcane_owl' | 'ember_drake';
export type GuildRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type GuildContractCategory = 'hunt_animal' | 'slay_monster' | 'collect_material' | 'boss_expedition';
export type WeatherCondition = 'clear' | 'rain' | 'mist' | 'snow' | 'sandstorm';
export type SubclassId =
  | 'pyromancer'
  | 'cryomancer'
  | 'arcane_sage'
  | 'vanguard'
  | 'templar'
  | 'shadowblade'
  | 'astral_ranger';

export type SkillSlotKey = 'basic' | 'q' | 'e' | 'r' | 'f';
export type SkillLevels = Record<SkillSlotKey, number>;

export interface PlayerStats {
  level: number;
  exp: number;
  maxExp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  shield?: number;
  maxShield?: number;
  shieldDuration?: number;
  gold: number;
  statPoints: number;
  skillPoints: number;
  skillLevels: SkillLevels;
  strength: number;     // boosts physical attack & max HP
  agility: number;      // boosts movement speed, stamina, crit chance
  intelligence: number; // boosts magic attack, max MP, skill cooldowns
  baseAttack: number;
  baseDefense: number;
  characterClass: CharacterClass;
  gender: GenderType;
  subclass: SubclassId | null;
  unlockedBlueprints?: string[];
  ownedMounts?: MountId[];
  activeMountId?: MountId | null;
  ownedPets?: PetId[];
  activePetId?: PetId | null;
  guildRank?: GuildRank;
  guildPoints?: number;
  activeGuildContracts?: ActiveGuildContract[];
  equippedSkin?: string | null;
  unlockedSkins?: string[];
  showWeaponOnSkin?: boolean;
}

export interface CharacterSkinDef {
  id: string;
  name: string;
  allowedClass: CharacterClass;
  allowedGender: GenderType;
  price: number;
  description: string;
  previewAccentHex?: string;
  badgeLabel?: string;
  hasSignatureWeapon?: boolean;
}

export type WeaponClass = 'knight' | 'mage' | 'rogue';
export type WeaponSlot = 'main' | 'dagger' | 'bow';
export type WeaponPassiveType =
  | 'burn'
  | 'frostbite'
  | 'lifesteal'
  | 'armor_shred'
  | 'crit_surge'
  | 'chain_lightning';

export interface WeaponPassiveEffect {
  type: WeaponPassiveType;
  chance: number;
  value: number;
  labelId: string;
}

export interface WeaponSetBonus {
  setId: string;
  nameId: string;
  descriptionId: string;
  critDamageBonus: number;
  moveSpeedBonus: number;
  attackSpeedBonus: number;
  armorPierceBonus: number;
  attackPercentBonus: number;
}

export type ConsumableCategory = 'potion' | 'food' | 'drink';
export type PotionCooldownGroup = 'hp_potion' | 'mp_potion' | 'elixir';

export interface ConsumableBuffStats {
  atkPercent?: number;
  defPercent?: number;
  maxHpPercent?: number;
  critChanceBonus?: number;
  critDamageBonus?: number;
  outOfCombatHpRegen?: number;
  mpRegenPercent?: number;
  mpCostReduction?: number;
  staminaRegenPercent?: number;
  staminaCostReduction?: number;
  moveSpeedPercent?: number;
  swimSpeedPercent?: number;
  coldResist?: boolean;
}

export interface ConsumableEffect {
  hpRestore?: number;
  mpRestore?: number;
  hpRestorePercent?: number;
  mpRestorePercent?: number;
  staminaRestore?: number;
  category?: ConsumableCategory;
  cooldownGroup?: PotionCooldownGroup;
  cooldownSeconds?: number;
  buffDurationSeconds?: number;
  buffSummaryId?: string;
  buffStats?: ConsumableBuffStats;
}

export interface ActiveConsumableBuff {
  itemId: string;
  templateId: string;
  nameId: string;
  icon: string;
  category: 'food' | 'drink';
  durationSec: number;
  remainingSec: number;
  summaryId: string;
  buffStats: ConsumableBuffStats;
}

export interface PotionCooldownState {
  hpPotionRemaining: number;
  hpPotionTotal: number;
  mpPotionRemaining: number;
  mpPotionTotal: number;
  elixirRemaining: number;
  elixirTotal: number;
}

export type QuickSlotsTuple = [string | null, string | null, string | null];

export interface PersistedActiveBuffs {
  activeFoodBuff: ActiveConsumableBuff | null;
  activeDrinkBuff: ActiveConsumableBuff | null;
  hpPotionCdRemaining?: number;
  mpPotionCdRemaining?: number;
  elixirCdRemaining?: number;
}

export type ItemType = 'weapon' | 'armor' | 'accessory' | 'consumable' | 'quest' | 'material' | 'blueprint';
export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Item {
  id: string;
  name: string;
  nameId: string; // Indonesian name
  type: ItemType;
  rarity: ItemRarity;
  description: string;
  descriptionId: string;
  icon: string;
  value: number;
  stats?: {
    attack?: number;
    defense?: number;
    hp?: number;
    mp?: number;
    speed?: number;
  };
  consumableEffect?: ConsumableEffect;
  consumableCategory?: ConsumableCategory;
  equipped?: boolean;
  enhancementLevel?: number;
  templateId?: string;
  quantity?: number;
  weaponClass?: WeaponClass;
  weaponSlot?: WeaponSlot;
  requiredLevel?: number;
  visualStyle?: string;
  setId?: string;
  passiveEffect?: WeaponPassiveEffect;
  blueprintId?: string;
  baseStats?: {
    attack?: number;
    defense?: number;
    hp?: number;
    mp?: number;
    speed?: number;
  };
}

export type QuestCategory = 'main_story' | 'world_quest' | 'side_quest';

export interface Quest {
  id: string;
  category?: QuestCategory;
  title: string;
  titleId: string;
  description: string;
  descriptionId: string;
  targetType: 'kill' | 'collect' | 'talk' | 'boss' | 'visit';
  targetEnemy?: string;
  targetLocationId?: string;
  targetNpcId?: string;
  giverNpcId?: string;
  turnInNpcId?: string;
  prerequisites?: string[];
  targetCount: number;
  currentCount: number;
  rewardExp: number;
  rewardGold: number;
  rewardItem?: Item;
  completed: boolean;
  claimed: boolean;
  requiredLevel: number;
}

export interface EnemyData {
  id: string;
  name: string;
  nameId: string;
  type: 'slime' | 'magma_slime' | 'skeleton' | 'skeleton_mage' | 'goblin' | 'golem' | 'spider' | 'frost_wolf' | 'swamp_crawler' | 'boss';
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  expReward: number;
  goldReward: number;
  speed: number;
  attackRange: number;
  detectRange: number;
  position: [number, number, number];
  isDead: boolean;
  dropItems: { item: Item; chance: number }[];
}

export interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  type: 'damage' | 'heal' | 'exp' | 'crit' | 'info';
  createdAt: number;
}

export interface DialogueOption {
  label: string;
  labelId: string;
  nextId?: string;
  action?: 'acceptQuest' | 'completeQuest' | 'openShop' | 'close' | 'heal';
  questId?: string;
  shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
}

export interface DialogueNode {
  id: string;
  speaker: string;
  speakerTitle: string;
  text: string;
  textId: string;
  avatarIcon: string;
  options: DialogueOption[];
}

export interface RegionInfo {
  id: string;
  name: string;
  nameId: string;
  icon: string;
  description: string;
  descriptionId: string;
  color: string;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  center: [number, number]; // [x, z]
  recommendedLevel: number;
}

export interface MapMarker {
  id: string;
  title: string;
  type: 'player' | 'npc' | 'enemy' | 'boss' | 'chest' | 'waypoint' | 'fountain' | 'pier' | 'shrine' | 'quest' | 'boat';
  x: number;
  z: number;
  icon?: string;
  color?: string;
  description?: string;
}

export interface BoatHudState {
  isSailing: boolean;
  boatTier: BoatTier;
  boatName: string;
  speedKnots: number;
  maxSpeedKnots: number;
  speedRatio: number;
  isFullSail: boolean;
  canDisembark: boolean;
  nearestHarborName?: string | null;
  boatPos: { x: number; z: number; rotationY: number };
}

export interface DockShopState {
  isOpen: boolean;
  harborId: string;
  harborNameId: string;
  npcName?: string;
  ownedBoatTier: BoatTier;
  boatDistanceMeters: number;
  upgradeCost: number;
}

export interface MountHudState {
  hasMount: boolean;
  isMounted: boolean;
  activeMountId: MountId | null;
  activeMountName: string;
  speedBonusPct: number;
  activePetId: PetId | null;
  activePetName: string;
  canMountNow: boolean;
}

export interface GuildContractDef {
  id: string;
  minRank: GuildRank;
  category: GuildContractCategory;
  titleId: string;
  descriptionId: string;
  targetType: string; // e.g. 'animal:deer', 'slime', 'material:mat_iron_ore', 'boss:boss_titan'
  targetLabelId: string;
  targetCount: number;
  rewardGuildPoints: number;
  rewardGold: number;
  rewardExp: number;
  rewardEnhanceStones: number;
}

export interface ActiveGuildContract extends GuildContractDef {
  currentCount: number;
  completed: boolean;
  claimed: boolean;
}

export interface WeatherHudState {
  condition: WeatherCondition;
  icon: string;
  labelId: string;
  isOverride: boolean;
}

