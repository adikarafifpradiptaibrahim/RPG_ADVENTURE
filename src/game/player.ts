import * as THREE from 'three';
import {
  ActiveGuildContract,
  CharacterClass,
  GenderType,
  GuildRank,
  Item,
  MountId,
  PetId,
  PlayerStats,
  SkillLevels,
  SkillSlotKey,
  SubclassId,
} from '../types/game';
import {
  STARTER_BLUEPRINTS,
  doesWeaponMatchClass,
  getActiveAssassinSetBonus,
  inferWeaponClassAndSlot,
} from './craftingSystem';
import { sharedConsumableBuffManager } from './consumableSystem';
import { computeGuildRankBonuses } from './guildSystem';
import { getSkinById } from './skinData';

export const MAX_LEVEL = 100;
export const MAX_SKILL_LEVEL = 10;
export const SUBCLASS_UNLOCK_LEVEL = 30;

export interface SubclassDefinition {
  id: SubclassId;
  charClass: CharacterClass;
  name: string;
  title: string;
  roleTag: string;
  accentHex: string;
  summary: string;
  bonuses: string[];
}

export const SUBCLASS_DEFINITIONS: Record<SubclassId, SubclassDefinition> = {
  pyromancer: {
    id: 'pyromancer',
    charClass: 'mage',
    name: 'Penyihir Api',
    title: 'Pyromancer',
    roleTag: 'DPS Ledakan & Burn',
    accentHex: '#f97316',
    summary: 'Mengubah seluruh sihir menjadi kobaran api merah-jingga dengan daya hancur tinggi.',
    bonuses: [
      '+18% Skill Damage untuk semua mantra',
      'Efek Burn (DoT api selama 4 detik)',
      'VFX sihir berubah menjadi Merah-Jingga Api',
    ],
  },
  cryomancer: {
    id: 'cryomancer',
    charClass: 'mage',
    name: 'Penyihir Es',
    title: 'Cryomancer',
    roleTag: 'Kontrol Area & Slow',
    accentHex: '#38bdf8',
    summary: 'Menguasai kristal es abadi untuk membekukan laju musuh dalam area lebih luas.',
    bonuses: [
      '+15% Radius AoE semua mantra area',
      'Efek Chill/Slow (-35% kecepatan gerak musuh)',
      'VFX sihir berubah menjadi Biru Es Kristal',
    ],
  },
  arcane_sage: {
    id: 'arcane_sage',
    charClass: 'mage',
    name: 'Cendekiawan Cahaya',
    title: 'Arcane Sage',
    roleTag: 'Hybrid Support (Solo & Co-op)',
    accentHex: '#facc15',
    summary: 'Mantra suci keemasan yang memulihkan diri saat Solo & melindungi tim saat Multiplayer.',
    bonuses: [
      '+12% Damage Suci untuk semua serangan & skill',
      'Solo: Lifesteal/Self-Heal 10% dari damage skill',
      'Multiplayer: Memancarkan aura Heal & Shield ke rekan tim',
    ],
  },
  vanguard: {
    id: 'vanguard',
    charClass: 'warrior',
    name: 'Pelindung Bumi',
    title: 'Vanguard',
    roleTag: 'Tank Benteng & Shockwave',
    accentHex: '#f59e0b',
    summary: 'Memperkokoh pertahanan baja dan mengguncang tanah dengan gelombang kejut raksasa.',
    bonuses: [
      '+25% Max HP & Base DEF permanen',
      'Perisai Aegis Shield 35% lebih tebal',
      'Radius hantaman Ultimate lebih lebar (+25%)',
    ],
  },
  templar: {
    id: 'templar',
    charClass: 'warrior',
    name: 'Ksatria Cahaya',
    title: 'Templar',
    roleTag: 'Bruiser Sustain & Anti-Boss',
    accentHex: '#fde047',
    summary: 'Menyalurkan tebasan cahaya emas yang memulihkan HP dan menghukum Boss & Undead.',
    bonuses: [
      'Memulihkan HP setiap hit kombo tebasan pedang',
      '+15% Damage terhadap Boss & Undead',
      'Tebasan pedang bercahaya Emas Suci',
    ],
  },
  shadowblade: {
    id: 'shadowblade',
    charClass: 'rogue',
    name: 'Bilah Bayangan',
    title: 'Shadowblade',
    roleTag: 'Spesialis Belati & Backstab',
    accentHex: '#a855f7',
    summary: 'Menguasai teknik pembunuhan sunyi dari titik buta dengan pendarahan mematikan.',
    bonuses: [
      '+20% Bonus Backstab Crit Damage Mode Belati',
      'Efek Bleed lebih kuat (+45% damage pendarahan)',
      '-15% Cooldown Shadow Step / Fan of Knives (Q)',
    ],
  },
  astral_ranger: {
    id: 'astral_ranger',
    charClass: 'rogue',
    name: 'Pemanah Astral',
    title: 'Astral Ranger',
    roleTag: 'Spesialis Busur & Elang Astral',
    accentHex: '#22d3ee',
    summary: 'Menembakkan anak panah berkecepatan cahaya dengan Elang Astral penembus barisan.',
    bonuses: [
      '+20% Kecepatan proyektil & damage panah',
      'Astral Eagle menembus dengan lebar area +30%',
      'VFX tembakan panah Astral lebih tajam',
    ],
  },
};

export function getSubclassesForClass(charClass: CharacterClass): SubclassDefinition[] {
  return Object.values(SUBCLASS_DEFINITIONS).filter((s) => s.charClass === charClass);
}

export function sanitizeGender(raw?: unknown): GenderType {
  return raw === 'female' ? 'female' : 'male';
}

export function sanitizeSubclass(raw: unknown, charClass: CharacterClass): SubclassId | null {
  if (typeof raw !== 'string') return null;
  const def = (SUBCLASS_DEFINITIONS as Record<string, SubclassDefinition | undefined>)[raw];
  if (!def || def.charClass !== charClass) return null;
  return def.id;
}

export const DEFAULT_SKILL_LEVELS: SkillLevels = {
  basic: 1,
  q: 1,
  e: 1,
  r: 1,
  f: 1,
};

export interface RoleProgressionProfile {
  baseHp: number;
  baseMp: number;
  baseStr: number;
  baseAgi: number;
  baseInt: number;
  baseAtk: number;
  baseDef: number;
  hpPerLevel: number;
  mpPerLevel: number;
  atkPerLevel: number;
  defPerLevel: number;
  focusAttr: 'strength' | 'intelligence' | 'agility';
}

export const ROLE_PROGRESSION_PROFILES: Record<CharacterClass, RoleProgressionProfile> = {
  warrior: {
    baseHp: 130,
    baseMp: 50,
    baseStr: 7,
    baseAgi: 4,
    baseInt: 3,
    baseAtk: 14,
    baseDef: 10,
    hpPerLevel: 28,
    mpPerLevel: 6,
    atkPerLevel: 2.2,
    defPerLevel: 1.8,
    focusAttr: 'strength',
  },
  mage: {
    baseHp: 100,
    baseMp: 110,
    baseStr: 3,
    baseAgi: 4,
    baseInt: 9,
    baseAtk: 16,
    baseDef: 6,
    hpPerLevel: 14,
    mpPerLevel: 18,
    atkPerLevel: 2.4,
    defPerLevel: 0.9,
    focusAttr: 'intelligence',
  },
  rogue: {
    baseHp: 110,
    baseMp: 60,
    baseStr: 5,
    baseAgi: 9,
    baseInt: 3,
    baseAtk: 13,
    baseDef: 7,
    hpPerLevel: 18,
    mpPerLevel: 10,
    atkPerLevel: 2.5,
    defPerLevel: 1.2,
    focusAttr: 'agility',
  },
};

/**
 * Rumus EXP progresif bertahap Lv. 1 - 100:
 * - Lv. 1–15: cepat & responsif
 * - Lv. 16–50: menuntut penyelesaian misi & mini-boss
 * - Lv. 51–100: ekspedisi Benua 2, Dungeon, & World Boss
 */
export function getExpRequiredForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
  return Math.floor(100 * Math.pow(clamped, 1.65));
}

export function getRoleBaseStatsAtLevel(cls: CharacterClass, levelRaw: number) {
  const profile = ROLE_PROGRESSION_PROFILES[cls] || ROLE_PROGRESSION_PROFILES.warrior;
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(levelRaw || 1)));
  const lvOffset = level - 1;
  const evenBonus = Math.floor(lvOffset / 2);

  return {
    maxHp: Math.round(profile.baseHp + lvOffset * profile.hpPerLevel),
    maxMp: Math.round(profile.baseMp + lvOffset * profile.mpPerLevel),
    baseAttack: Math.round((profile.baseAtk + lvOffset * profile.atkPerLevel) * 10) / 10,
    baseDefense: Math.round((profile.baseDef + lvOffset * profile.defPerLevel) * 10) / 10,
    strength: profile.baseStr + (profile.focusAttr === 'strength' ? evenBonus : 0),
    agility: profile.baseAgi + (profile.focusAttr === 'agility' ? evenBonus : 0),
    intelligence: profile.baseInt + (profile.focusAttr === 'intelligence' ? evenBonus : 0),
  };
}

export function createInitialPlayerStats(cls: CharacterClass = 'warrior', gender: GenderType = 'male'): PlayerStats {
  const base = getRoleBaseStatsAtLevel(cls, 1);
  return {
    level: 1,
    exp: 0,
    maxExp: getExpRequiredForLevel(1),
    hp: base.maxHp,
    maxHp: base.maxHp,
    mp: base.maxMp,
    maxMp: base.maxMp,
    stamina: 100,
    maxStamina: 100,
    gold: 50,
    statPoints: 3,
    skillPoints: 1,
    skillLevels: { ...DEFAULT_SKILL_LEVELS },
    strength: base.strength,
    agility: base.agility,
    intelligence: base.intelligence,
    baseAttack: base.baseAttack,
    baseDefense: base.baseDefense,
    characterClass: cls,
    gender: sanitizeGender(gender),
    subclass: null,
    unlockedBlueprints: [...STARTER_BLUEPRINTS],
    ownedMounts: [],
    activeMountId: null,
    ownedPets: [],
    activePetId: null,
    guildRank: 'F',
    guildPoints: 0,
    activeGuildContracts: [],
    equippedSkin: null,
    unlockedSkins: [],
    showWeaponOnSkin: false,
  };
}

export function sanitizeSkillLevels(raw?: Partial<SkillLevels> | null): SkillLevels {
  const clampSkill = (val: unknown) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 1;
    return Math.max(1, Math.min(MAX_SKILL_LEVEL, n));
  };
  return {
    basic: clampSkill(raw?.basic),
    q: clampSkill(raw?.q),
    e: clampSkill(raw?.e),
    r: clampSkill(raw?.r),
    f: clampSkill(raw?.f),
  };
}

export function getSpentSkillPoints(skillLevels?: Partial<SkillLevels> | null): number {
  const clean = sanitizeSkillLevels(skillLevels);
  return (clean.basic - 1) + (clean.q - 1) + (clean.e - 1) + (clean.r - 1) + (clean.f - 1);
}

/**
 * Backward-compatible sanitizer for localStorage & Supabase cloud saves.
 */
export function sanitizePlayerStats(
  raw: Partial<PlayerStats> | undefined | null,
  fallbackClass: CharacterClass = 'warrior'
): PlayerStats {
  const cls: CharacterClass =
    raw?.characterClass === 'warrior' || raw?.characterClass === 'mage' || raw?.characterClass === 'rogue'
      ? raw.characterClass
      : fallbackClass;
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(raw?.level || 1)));
  const roleBase = getRoleBaseStatsAtLevel(cls, level);
  const skillLevels = sanitizeSkillLevels(raw?.skillLevels);
  const gender = sanitizeGender(raw?.gender);
  const subclass = level >= SUBCLASS_UNLOCK_LEVEL ? sanitizeSubclass(raw?.subclass, cls) : null;
  const spentSkillPoints = getSpentSkillPoints(skillLevels);

  const strength = typeof raw?.strength === 'number' && Number.isFinite(raw.strength) ? raw.strength : roleBase.strength;
  const agility = typeof raw?.agility === 'number' && Number.isFinite(raw.agility) ? raw.agility : roleBase.agility;
  const intelligence = typeof raw?.intelligence === 'number' && Number.isFinite(raw.intelligence) ? raw.intelligence : roleBase.intelligence;

  const maxHp = typeof raw?.maxHp === 'number' && raw.maxHp > 0 ? Math.max(roleBase.maxHp, raw.maxHp) : roleBase.maxHp;
  const maxMp = typeof raw?.maxMp === 'number' && raw.maxMp > 0 ? Math.max(roleBase.maxMp, raw.maxMp) : roleBase.maxMp;
  const maxStamina = typeof raw?.maxStamina === 'number' && raw.maxStamina > 0 ? raw.maxStamina : 100;
  const maxExp = getExpRequiredForLevel(level);
  const exp = typeof raw?.exp === 'number' && Number.isFinite(raw.exp) ? Math.max(0, raw.exp) : 0;

  const skillPoints =
    typeof raw?.skillPoints === 'number' && Number.isFinite(raw.skillPoints)
      ? Math.max(0, Math.floor(raw.skillPoints))
      : Math.max(0, level - spentSkillPoints);

  const statPoints =
    typeof raw?.statPoints === 'number' && Number.isFinite(raw.statPoints)
      ? Math.max(0, Math.floor(raw.statPoints))
      : Math.max(0, level * 3);

  const rawBlueprints = Array.isArray(raw?.unlockedBlueprints)
    ? raw.unlockedBlueprints.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  const unlockedBlueprints = Array.from(new Set([...STARTER_BLUEPRINTS, ...rawBlueprints]));

  const validMounts: MountId[] = ['meadow_steed', 'royal_warhorse', 'frost_direwolf'];
  const ownedMounts = Array.isArray(raw?.ownedMounts)
    ? Array.from(new Set(raw.ownedMounts.filter((id): id is MountId => validMounts.includes(id as MountId))))
    : [];
  const activeMountId =
    raw?.activeMountId && ownedMounts.includes(raw.activeMountId as MountId)
      ? (raw.activeMountId as MountId)
      : ownedMounts[0] ?? null;

  const validPets: PetId[] = ['ember_fox', 'arcane_owl', 'ember_drake'];
  const ownedPets = Array.isArray(raw?.ownedPets)
    ? Array.from(new Set(raw.ownedPets.filter((id): id is PetId => validPets.includes(id as PetId))))
    : [];
  const activePetId =
    raw?.activePetId && ownedPets.includes(raw.activePetId as PetId)
      ? (raw.activePetId as PetId)
      : null;

  const validRanks: GuildRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const guildPoints =
    typeof raw?.guildPoints === 'number' && Number.isFinite(raw.guildPoints) ? Math.max(0, Math.floor(raw.guildPoints)) : 0;
  const guildRank: GuildRank = validRanks.includes(raw?.guildRank as GuildRank)
    ? (raw?.guildRank as GuildRank)
    : 'F';
  const activeGuildContracts: ActiveGuildContract[] = Array.isArray(raw?.activeGuildContracts)
    ? raw.activeGuildContracts.filter((c): c is ActiveGuildContract => Boolean(c && typeof c.id === 'string'))
    : [];

  const unlockedSkins: string[] = Array.isArray(raw?.unlockedSkins)
    ? Array.from(
        new Set(
          raw.unlockedSkins.filter((id): id is string => typeof id === 'string' && Boolean(getSkinById(id)))
        )
      )
    : [];
  const equippedSkin =
    typeof raw?.equippedSkin === 'string' && getSkinById(raw.equippedSkin) ? raw.equippedSkin : null;
  const showWeaponOnSkin = typeof raw?.showWeaponOnSkin === 'boolean' ? raw.showWeaponOnSkin : false;

  return {
    level,
    exp: level >= MAX_LEVEL ? Math.min(exp, maxExp) : exp,
    maxExp,
    hp: typeof raw?.hp === 'number' ? Math.max(0, Math.min(maxHp, raw.hp)) : maxHp,
    maxHp,
    mp: typeof raw?.mp === 'number' ? Math.max(0, Math.min(maxMp, raw.mp)) : maxMp,
    maxMp,
    stamina: typeof raw?.stamina === 'number' ? Math.max(0, Math.min(maxStamina, raw.stamina)) : maxStamina,
    maxStamina,
    shield: raw?.shield,
    maxShield: raw?.maxShield,
    shieldDuration: raw?.shieldDuration,
    gold: typeof raw?.gold === 'number' && Number.isFinite(raw.gold) ? Math.max(0, raw.gold) : 50,
    statPoints,
    skillPoints,
    skillLevels,
    strength,
    agility,
    intelligence,
    baseAttack:
      typeof raw?.baseAttack === 'number' && Number.isFinite(raw.baseAttack)
        ? Math.max(roleBase.baseAttack, raw.baseAttack)
        : roleBase.baseAttack,
    baseDefense:
      typeof raw?.baseDefense === 'number' && Number.isFinite(raw.baseDefense)
        ? Math.max(roleBase.baseDefense, raw.baseDefense)
        : roleBase.baseDefense,
    characterClass: cls,
    gender,
    subclass,
    unlockedBlueprints,
    ownedMounts,
    activeMountId,
    ownedPets,
    activePetId,
    guildRank,
    guildPoints,
    activeGuildContracts,
    equippedSkin,
    unlockedSkins,
    showWeaponOnSkin,
  };
}

/**
 * Grants EXP (and optional Gold) with multi-level-up support up to MAX_LEVEL (100).
 */
export function grantPlayerExp(
  prev: PlayerStats,
  expGain: number,
  goldGain = 0
): { nextStats: PlayerStats; levelsGained: number; newLevel: number } {
  const cls = prev.characterClass || 'warrior';
  let level = Math.max(1, Math.min(MAX_LEVEL, prev.level || 1));
  let exp = Math.max(0, prev.exp + Math.max(0, Math.round(expGain)));
  let maxExp = getExpRequiredForLevel(level);
  let statPoints = prev.statPoints ?? 3;
  let skillPoints = prev.skillPoints ?? Math.max(0, level - getSpentSkillPoints(prev.skillLevels));
  let maxHp = prev.maxHp;
  let maxMp = prev.maxMp;
  let hp = prev.hp;
  let mp = prev.mp;
  let baseAttack = prev.baseAttack;
  let baseDefense = prev.baseDefense;
  let strength = prev.strength;
  let agility = prev.agility;
  let intelligence = prev.intelligence;
  let levelsGained = 0;

  while (level < MAX_LEVEL && exp >= maxExp) {
    const prevBase = getRoleBaseStatsAtLevel(cls, level);
    exp -= maxExp;
    level += 1;
    levelsGained += 1;
    maxExp = getExpRequiredForLevel(level);
    const nextBase = getRoleBaseStatsAtLevel(cls, level);

    statPoints += 3;
    skillPoints += 1;
    maxHp += nextBase.maxHp - prevBase.maxHp;
    maxMp += nextBase.maxMp - prevBase.maxMp;
    baseAttack = Math.round((baseAttack + (nextBase.baseAttack - prevBase.baseAttack)) * 10) / 10;
    baseDefense = Math.round((baseDefense + (nextBase.baseDefense - prevBase.baseDefense)) * 10) / 10;
    strength += nextBase.strength - prevBase.strength;
    agility += nextBase.agility - prevBase.agility;
    intelligence += nextBase.intelligence - prevBase.intelligence;
  }

  if (level >= MAX_LEVEL) {
    level = MAX_LEVEL;
    maxExp = getExpRequiredForLevel(MAX_LEVEL);
    exp = Math.min(exp, maxExp);
  }

  if (levelsGained > 0) {
    hp = maxHp;
    mp = maxMp;
  }

  return {
    nextStats: {
      ...prev,
      level,
      exp,
      maxExp,
      statPoints,
      skillPoints,
      skillLevels: sanitizeSkillLevels(prev.skillLevels),
      maxHp,
      hp,
      maxMp,
      mp,
      baseAttack,
      baseDefense,
      strength,
      agility,
      intelligence,
      gold: Math.max(0, (prev.gold || 0) + goldGain),
    },
    levelsGained,
    newLevel: level,
  };
}

/**
 * Computes aggregated gear stat bonuses with role-lock validation and Assassin dual-slot synergy.
 */
export function computeEquippedGearBonuses(
  items: Item[],
  charClass: CharacterClass,
  rogueActiveMode: 'dagger' | 'bow' = 'dagger'
): { attack: number; defense: number; hp: number; mp: number; setAtkMult: number } {
  let attack = 0;
  let defense = 0;
  let hp = 0;
  let mp = 0;
  let mainWeaponCounted = false;
  let rogueDagger: Item | null = null;
  let rogueBow: Item | null = null;

  for (const it of items) {
    if (!it.equipped) continue;
    if (it.type !== 'weapon') {
      if (it.stats?.attack) attack += it.stats.attack;
      if (it.stats?.defense) defense += it.stats.defense;
      if (it.stats?.hp) hp += it.stats.hp;
      if (it.stats?.mp) mp += it.stats.mp;
      continue;
    }

    const { weaponClass, weaponSlot } = inferWeaponClassAndSlot(it);
    if (!doesWeaponMatchClass(weaponClass, charClass)) continue;

    if (charClass === 'rogue') {
      if (weaponSlot === 'dagger' && !rogueDagger) {
        rogueDagger = it;
      } else if (weaponSlot === 'bow' && !rogueBow) {
        rogueBow = it;
      } else if (!rogueDagger) {
        rogueDagger = it;
      }
    } else if (!mainWeaponCounted) {
      mainWeaponCounted = true;
      if (it.stats?.attack) attack += it.stats.attack;
      if (it.stats?.defense) defense += it.stats.defense;
      if (it.stats?.hp) hp += it.stats.hp;
      if (it.stats?.mp) mp += it.stats.mp;
    }
  }

  if (charClass === 'rogue') {
    const primary = rogueActiveMode === 'bow' ? rogueBow || rogueDagger : rogueDagger || rogueBow;
    const secondary = rogueActiveMode === 'bow' ? rogueDagger : rogueBow;
    if (primary && primary.stats) {
      attack += primary.stats.attack || 0;
      defense += primary.stats.defense || 0;
      hp += primary.stats.hp || 0;
      mp += primary.stats.mp || 0;
    }
    if (secondary && secondary !== primary && secondary.stats) {
      // Backup slot grants secondary stats + 25% resonance ATK so enhancing both slots matters
      attack += Math.round((secondary.stats.attack || 0) * 0.25);
      defense += secondary.stats.defense || 0;
      hp += secondary.stats.hp || 0;
      mp += secondary.stats.mp || 0;
    }
  }

  const activeSetBonus = getActiveAssassinSetBonus(items, charClass);
  const setAtkMult = activeSetBonus ? 1 + activeSetBonus.attackPercentBonus : 1.0;

  return { attack, defense, hp, mp, setAtkMult };
}

/**
 * Recomputes role stats, EXP threshold, Attribute Points, and Skill Points for Dev Tools Set Level (1-100).
 */
export function recalculateStatsForLevel(
  prev: PlayerStats,
  targetLevelRaw: number,
  equippedItems: Item[] = [],
  rogueActiveMode: 'dagger' | 'bow' = 'dagger',
  maxHpBuffMult = sharedConsumableBuffManager.getActiveBuffMultipliers().maxHpMult,
  defBuffMult = sharedConsumableBuffManager.getActiveBuffMultipliers().defMult
): PlayerStats {
  const cls = prev.characterClass || 'warrior';
  const targetLevel = Math.max(1, Math.min(MAX_LEVEL, Math.round(targetLevelRaw)));
  const prevBase = getRoleBaseStatsAtLevel(cls, prev.level || 1);
  const nextBase = getRoleBaseStatsAtLevel(cls, targetLevel);

  const spentStr = Math.max(0, prev.strength - prevBase.strength);
  const spentAgi = Math.max(0, prev.agility - prevBase.agility);
  const spentInt = Math.max(0, prev.intelligence - prevBase.intelligence);
  const totalSpentAttr = spentStr + spentAgi + spentInt;

  const skillLevels = sanitizeSkillLevels(prev.skillLevels);
  const spentSkills = getSpentSkillPoints(skillLevels);

  const gear = computeEquippedGearBonuses(equippedItems, cls, rogueActiveMode);
  const guildPassives = computeGuildRankBonuses(prev.guildRank);

  const vanguardMult = prev.subclass === 'vanguard' && targetLevel >= SUBCLASS_UNLOCK_LEVEL ? 1.25 : 1.0;
  const nextMaxHp = Math.round(
    Math.max(80, nextBase.maxHp + spentStr * 5 + gear.hp) * vanguardMult * Math.max(1, maxHpBuffMult) * guildPassives.maxHpMult
  );
  const nextMaxMp = Math.round(Math.max(40, nextBase.maxMp + spentInt * 8 + gear.mp) * guildPassives.maxMpMult);

  return {
    ...prev,
    level: targetLevel,
    exp: 0,
    maxExp: getExpRequiredForLevel(targetLevel),
    statPoints: Math.max(0, targetLevel * 3 - totalSpentAttr),
    skillPoints: Math.max(0, targetLevel - spentSkills),
    skillLevels,
    subclass: targetLevel >= SUBCLASS_UNLOCK_LEVEL ? prev.subclass ?? null : null,
    strength: nextBase.strength + spentStr,
    agility: nextBase.agility + spentAgi,
    intelligence: nextBase.intelligence + spentInt,
    baseAttack: Math.round((nextBase.baseAttack + spentStr * 1.5 + gear.attack) * gear.setAtkMult * guildPassives.atkMult * 10) / 10,
    baseDefense: Math.round((nextBase.baseDefense + gear.defense) * vanguardMult * Math.max(1, defBuffMult) * guildPassives.defMult * 10) / 10,
    maxHp: nextMaxHp,
    hp: nextMaxHp,
    maxMp: nextMaxMp,
    mp: nextMaxMp,
  };
}

/**
 * Recomputes stats when equipping/unequipping/enhancing gear without losing level growth or allocated points.
 */
export function computeGearRecalculatedStats(
  prev: PlayerStats,
  items: Item[],
  rogueActiveMode: 'dagger' | 'bow' = 'dagger',
  maxHpBuffMult = sharedConsumableBuffManager.getActiveBuffMultipliers().maxHpMult,
  defBuffMult = sharedConsumableBuffManager.getActiveBuffMultipliers().defMult
): PlayerStats {
  const cls = prev.characterClass || 'warrior';
  const roleBase = getRoleBaseStatsAtLevel(cls, prev.level || 1);
  const spentStr = Math.max(0, prev.strength - roleBase.strength);
  const spentInt = Math.max(0, prev.intelligence - roleBase.intelligence);

  const gear = computeEquippedGearBonuses(items, cls, rogueActiveMode);
  const guildPassives = computeGuildRankBonuses(prev.guildRank);

  const vanguardMult = prev.subclass === 'vanguard' && (prev.level || 1) >= SUBCLASS_UNLOCK_LEVEL ? 1.25 : 1.0;
  const nextMaxHp = Math.round(
    Math.max(80, roleBase.maxHp + spentStr * 5 + gear.hp) * vanguardMult * Math.max(1, maxHpBuffMult) * guildPassives.maxHpMult
  );
  const nextMaxMp = Math.round(Math.max(40, roleBase.maxMp + spentInt * 8 + gear.mp) * guildPassives.maxMpMult);

  return {
    ...prev,
    baseAttack: Math.round((roleBase.baseAttack + spentStr * 1.5 + gear.attack) * gear.setAtkMult * guildPassives.atkMult * 10) / 10,
    baseDefense: Math.round((roleBase.baseDefense + gear.defense) * vanguardMult * Math.max(1, defBuffMult) * guildPassives.defMult * 10) / 10,
    maxHp: nextMaxHp,
    hp: Math.min(prev.hp, nextMaxHp),
    maxMp: nextMaxMp,
    mp: Math.min(prev.mp, nextMaxMp),
  };
}

export interface LevelGapCombatModifiers {
  levelDiff: number;
  tier: 'normal' | 'warning' | 'danger';
  playerDamageMult: number;
  enemyDamageMult: number;
  aggroRangeBonus: number;
  isRedSkull: boolean;
}

/**
 * Anti Early-Kill Level-Gap Penalty:
 * - levelDiff <= 3: 100% normal damage
 * - 4 <= levelDiff <= 7: player dmg -25%..-55%, enemy dmg +25%
 * - levelDiff >= 8 (Red Skull): player dmg 12%-15%, enemy dmg 2.0x, alert aggro
 */
export function computeLevelGapModifiers(playerLevel: number, enemyLevel: number): LevelGapCombatModifiers {
  const levelDiff = (enemyLevel || 1) - (playerLevel || 1);
  if (levelDiff <= 3) {
    return {
      levelDiff,
      tier: 'normal',
      playerDamageMult: 1.0,
      enemyDamageMult: 1.0,
      aggroRangeBonus: 0,
      isRedSkull: false,
    };
  }
  if (levelDiff <= 7) {
    const playerDamageMult = Math.max(0.45, Math.round((1.0 - (0.25 + (levelDiff - 4) * 0.10)) * 100) / 100);
    return {
      levelDiff,
      tier: 'warning',
      playerDamageMult,
      enemyDamageMult: 1.25,
      aggroRangeBonus: 2,
      isRedSkull: false,
    };
  }
  const playerDamageMult = Math.max(0.12, Math.round((0.15 - (levelDiff - 8) * 0.0075) * 1000) / 1000);
  return {
    levelDiff,
    tier: 'danger',
    playerDamageMult,
    enemyDamageMult: 2.0,
    aggroRangeBonus: 4,
    isRedSkull: true,
  };
}

export interface PlayerMovementInput {
  forward: number; // +1 = W / Up, -1 = S / Down
  right: number;   // +1 = D / Right, -1 = A / Left
  joyX?: number;
  joyY?: number;
}

export interface LastVisitedTownPos {
  id: string;
  x: number;
  y: number;
  z: number;
  name: string;
}

export interface PlayerStatusDebuffs {
  isStunned: boolean;
  stunTimer: number;
  isBurned: boolean;
  burnTimer: number;
  burnTickTimer: number;
}

export interface PlayerMovementConfig {
  charClass: CharacterClass;
  isDashing: boolean;
  isSprinting?: boolean;
  speedBuffTimer: number;
  isStunned?: boolean;
  isCasting?: boolean;
  isSpectatorMode?: boolean;
  isTeleporting?: boolean;
  isOnRoad?: boolean;
}

/**
 * Player Movement & Physics Controller
 * 
 * Provides consistent, frame-rate independent player physics:
 * 1. Pre-allocates reusable THREE.Vector3, THREE.Quaternion, and THREE.Matrix4 scratch objects
 *    outside the animation loop to eliminate Garbage Collection lag.
 * 2. Strictly relies on deltaTime for horizontal velocity calculations.
 * 3. Instant zero-lag key response (immediate velocity assignment without laggy acceleration curves).
 * 4. Instant braking to zero upon input release (eliminates lingering slide).
 * 5. Decouples character movement logic completely from rendering and post-processing passes.
 */
export class PlayerController {
  // Pre-allocated static reusable scratch objects (Zero GC allocations per frame)
  public static readonly scratchVec1 = new THREE.Vector3();
  public static readonly scratchVec2 = new THREE.Vector3();
  public static readonly scratchVec3 = new THREE.Vector3();
  public static readonly scratchQuat = new THREE.Quaternion();
  public static readonly scratchMat4 = new THREE.Matrix4();

  public static getBaseSpeed(charClass: CharacterClass): number {
    if (charClass === 'warrior') return 6.8;
    if (charClass === 'mage') return 7.3;
    if (charClass === 'rogue') return 8.8;
    return 7.0;
  }

  public static getTargetSpeed(config: PlayerMovementConfig): number {
    if (config.isSpectatorMode || config.isStunned || config.isTeleporting || config.isCasting) return 0;
    let speed = this.getBaseSpeed(config.charClass);
    if (config.speedBuffTimer > 0) {
      speed += 3.2;
    }
    if (config.isDashing) {
      speed = config.charClass === 'rogue' ? 24.0 : config.charClass === 'warrior' ? 19.0 : 16.0;
    } else {
      if (config.isSprinting) {
        speed *= 1.45; // Sprint: +45% movement speed
      }
      if (config.isOnRoad) {
        // Movement speed buff (+15%) on road
        speed *= 1.15;
      }
    }
    return speed;
  }

  /**
   * Computes world-space movement direction relative to camera angle.
   * Completely allocation-free.
   */
  public static computeWorldMoveDirection(
    input: PlayerMovementInput,
    camX: number,
    camZ: number,
    playerX: number,
    playerZ: number
  ): { moveDirX: number; moveDirZ: number; isMoving: boolean; analogSpeedScale: number } {
    // 1. Camera horizontal plane vectors
    const camFwdX = playerX - camX;
    const camFwdZ = playerZ - camZ;
    const camLen = Math.hypot(camFwdX, camFwdZ);
    const fwdX = camLen > 0.001 ? camFwdX / camLen : 0;
    const fwdZ = camLen > 0.001 ? camFwdZ / camLen : -1;

    // Perpendicular camera right vector (90 deg clockwise)
    const rightX = -fwdZ;
    const rightZ = fwdX;

    let totalForward = input.forward;
    let totalRight = input.right;

    // Incorporate analog virtual joystick
    const joyX = input.joyX || 0;
    const joyY = input.joyY || 0;
    const joyMag = Math.hypot(joyX, joyY);
    if (joyMag > 0.04) {
      totalRight += joyX;
      totalForward -= joyY;
    }

    let moveDirX = fwdX * totalForward + rightX * totalRight;
    let moveDirZ = fwdZ * totalForward + rightZ * totalRight;
    const inputMagnitude = Math.hypot(moveDirX, moveDirZ);
    const isMoving = inputMagnitude > 0.05;

    let analogSpeedScale = 1.0;
    if (isMoving) {
      moveDirX /= inputMagnitude;
      moveDirZ /= inputMagnitude;
      if (joyMag > 0.04) {
        analogSpeedScale = Math.min(1.0, Math.max(0.42, joyMag));
      }
    }

    return { moveDirX, moveDirZ, isMoving, analogSpeedScale };
  }

  /**
   * Calculates new horizontal velocity with instant response and zero input lag.
   * Frame-rate independent: integrates strictly with deltaTime.
   */
  public static updateVelocity(
    currentVel: THREE.Vector3,
    isMoving: boolean,
    moveDirX: number,
    moveDirZ: number,
    targetSpeed: number,
    analogScale: number,
    isStunned?: boolean,
    isCasting?: boolean
  ): void {
    if (isStunned || isCasting) {
      currentVel.x = 0;
      currentVel.z = 0;
      return;
    }
    if (isMoving) {
      // Immediate responsive velocity: no sluggish ramp-up delay
      currentVel.x = moveDirX * targetSpeed * analogScale;
      currentVel.z = moveDirZ * targetSpeed * analogScale;
    } else {
      // Instant braking on key release: stops immediately without sliding
      currentVel.x = 0;
      currentVel.z = 0;
    }
  }

  /**
   * Interpolates character mesh rotation towards movement direction.
   */
  public static updateRotation(
    currentRotationY: number,
    moveDirX: number,
    moveDirZ: number,
    delta: number
  ): number {
    const targetAngle = Math.atan2(moveDirX, moveDirZ);
    let angleDiff = targetAngle - currentRotationY;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    if (Math.abs(angleDiff) < 0.05) {
      return targetAngle;
    }
    return currentRotationY + angleDiff * Math.min(1.0, 32 * delta);
  }
}
