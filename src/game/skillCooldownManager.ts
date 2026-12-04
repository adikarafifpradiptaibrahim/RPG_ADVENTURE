import { CharacterClass, SkillSlotKey } from '../types/game';
import { SKILL_COOLDOWNS } from './skills';

export const MAX_SKILL_UPGRADE_LEVEL = 10;

/**
 * Skill effectiveness multiplier (+10% per level from Lv. 1 up to +90% at Lv. 10).
 */
export function getSkillPowerMultiplier(skillLevel: number): number {
  const lvl = Math.max(1, Math.min(MAX_SKILL_UPGRADE_LEVEL, Math.floor(skillLevel || 1)));
  return 1 + (lvl - 1) * 0.10;
}

/**
 * Resource cost multiplier (-3% per level, capped at -25% reduction -> 0.75x cost).
 */
export function getSkillCostMultiplier(skillLevel: number): number {
  const lvl = Math.max(1, Math.min(MAX_SKILL_UPGRADE_LEVEL, Math.floor(skillLevel || 1)));
  return Math.max(0.75, 1 - (lvl - 1) * 0.03);
}

export function getScaledSkillResourceCost(baseCost: number, skillLevel: number): number {
  return Math.max(1, Math.round(baseCost * getSkillCostMultiplier(skillLevel)));
}

export interface SkillAwakeningState {
  tier: 1 | 2 | 3;
  tier2Unlocked: boolean; // Lv. 30
  tier3Unlocked: boolean; // Lv. 60
  vfxRadiusMultiplier: number; // 1.0 (<30), 1.15 (30..59), 1.30 (>=60)
  vfxDurationMultiplier: number;
  label: string;
}

export function getSkillAwakeningState(playerLevel: number): SkillAwakeningState {
  const lvl = Math.max(1, Math.floor(playerLevel || 1));
  if (lvl >= 60) {
    return {
      tier: 3,
      tier2Unlocked: true,
      tier3Unlocked: true,
      vfxRadiusMultiplier: 1.30,
      vfxDurationMultiplier: 1.30,
      label: 'Tier III — Puncak Penguasaan',
    };
  }
  if (lvl >= 30) {
    return {
      tier: 2,
      tier2Unlocked: true,
      tier3Unlocked: false,
      vfxRadiusMultiplier: 1.15,
      vfxDurationMultiplier: 1.15,
      label: 'Tier II — Radius & Efek Ditingkatkan',
    };
  }
  return {
    tier: 1,
    tier2Unlocked: false,
    tier3Unlocked: false,
    vfxRadiusMultiplier: 1.0,
    vfxDurationMultiplier: 1.0,
    label: 'Tier I — Penguasaan Dasar',
  };
}

export interface RoleSkillDefinitionMeta {
  slot: SkillSlotKey;
  keyLabel: string;
  nameId: string;
  icon: string;
  baseCostText: string;
  descriptionId: string;
  effectType: 'damage' | 'shield' | 'heal' | 'utility';
}

export function getRoleSkillMetadata(charClass: CharacterClass): RoleSkillDefinitionMeta[] {
  if (charClass === 'warrior') {
    return [
      {
        slot: 'basic',
        keyLabel: 'LMB',
        nameId: 'Tebasan Pedang & Charge Cleave',
        icon: '⚔️',
        baseCostText: '0 Aura',
        descriptionId: 'Kombo 4-serangan pedang & Tebasan Charge Petir jarak menengah.',
        effectType: 'damage',
      },
      {
        slot: 'q',
        keyLabel: 'Q',
        nameId: 'Triple Crescent Gale',
        icon: '🌙',
        baseCostText: '20 Aura',
        descriptionId: '3 gelombang sabit energi (3 Charge) yang menebas musuh di depan.',
        effectType: 'damage',
      },
      {
        slot: 'e',
        keyLabel: 'E',
        nameId: 'Shield Dash',
        icon: '🛡️',
        baseCostText: '15 Stamina',
        descriptionId: 'Menerjang ke depan dengan perisai, menabrak dan mementalkan musuh.',
        effectType: 'damage',
      },
      {
        slot: 'r',
        keyLabel: 'R',
        nameId: 'Aegis Retribution',
        icon: '🔰',
        baseCostText: '25 Aura + 15 Stm',
        descriptionId: 'Menciptakan Perisai Aegis tebal, reduksi damage & pantulan serangan.',
        effectType: 'shield',
      },
      {
        slot: 'f',
        keyLabel: 'F',
        nameId: 'Cataclysmic Leap Slam',
        icon: '💥',
        baseCostText: '30 Aura',
        descriptionId: 'Lompatan kolosal menghantam tanah dengan ledakan kawah AoE masif.',
        effectType: 'damage',
      },
    ];
  }

  if (charClass === 'mage') {
    return [
      {
        slot: 'basic',
        keyLabel: 'LMB',
        nameId: 'Arcane Laser Beam',
        icon: '🔮',
        baseCostText: '0 MP',
        descriptionId: 'Sinar laser sihir menembus barisan musuh secara beruntun.',
        effectType: 'damage',
      },
      {
        slot: 'q',
        keyLabel: 'Q',
        nameId: 'Glacial Crystal Barrage',
        icon: '💠',
        baseCostText: '18 MP',
        descriptionId: '12 bilah kristal es beruntun yang membidik target & memberi efek Slow.',
        effectType: 'damage',
      },
      {
        slot: 'e',
        keyLabel: 'E',
        nameId: 'Arcane Blink',
        icon: '🌌',
        baseCostText: '15 Stamina',
        descriptionId: 'Teleportasi menembus ruang dimensi dengan iFrame sesaat.',
        effectType: 'utility',
      },
      {
        slot: 'r',
        keyLabel: 'R',
        nameId: 'Cahaya Suci',
        icon: '✨',
        baseCostText: '25 MP (+30 MP)',
        descriptionId: 'Memulihkan HP besar, membersihkan debuff, & mengubah overheal jadi perisai.',
        effectType: 'heal',
      },
      {
        slot: 'f',
        keyLabel: 'F',
        nameId: 'Celestial Apocalypse',
        icon: '☄️',
        baseCostText: '45 MP',
        descriptionId: 'Badai es & meteor raksasa jatuh dari langit menghancurkan area luas.',
        effectType: 'damage',
      },
    ];
  }

  return [
    {
      slot: 'basic',
      keyLabel: 'LMB',
      nameId: 'Kombo Belati 4-Hit / Tarik Busur',
      icon: '🗡️',
      baseCostText: '0 MP',
      descriptionId: 'Kombo 4-hit belati lincah (+Backstab dari belakang) atau panah jarak jauh.',
      effectType: 'damage',
    },
    {
      slot: 'q',
      keyLabel: 'Q',
      nameId: 'Shadow Step / Fan of Knives / Panah Rajawali',
      icon: '🌑',
      baseCostText: '18–20 MP',
      descriptionId: 'Tap: Blink ke belakang musuh + Bleed | Tahan: 5 Belati Kipas (Belati) / Panah Rajawali (Busur).',
      effectType: 'damage',
    },
    {
      slot: 'e',
      keyLabel: 'E',
      nameId: 'Bayangan Pengecoh',
      icon: '👥',
      baseCostText: '12 Stamina',
      descriptionId: 'Dash kilat (2 Charge) meninggalkan bayangan pengecoh penarik aggro.',
      effectType: 'utility',
    },
    {
      slot: 'r',
      keyLabel: 'R',
      nameId: 'Bom Asap (Smoke Veil)',
      icon: '💨',
      baseCostText: '20 MP',
      descriptionId: 'Menghilang dalam kabut asap (Stealth), +20% Speed, & serangan Ambush Crit.',
      effectType: 'utility',
    },
    {
      slot: 'f',
      keyLabel: 'F',
      nameId: 'Judgment Eclipse / Badai Panah',
      icon: '💠',
      baseCostText: '35–45 MP',
      descriptionId: 'Kubah ruang 30 tebasan dimensi & ledakan kristal (Belati) atau hujan panah (Busur).',
      effectType: 'damage',
    },
  ];
}

export type SkillCooldownKey =
  | 'rogue_dagger_q'
  | 'rogue_bow_q'
  | 'rogue_dash'
  | 'rogue_smoke_r'
  | 'rogue_dagger_f'
  | 'rogue_bow_f'
  | 'warrior_q'
  | 'warrior_dash'
  | 'warrior_r'
  | 'warrior_ult'
  | 'mage_q'
  | 'mage_e'
  | 'mage_r'
  | 'mage_f';

export interface HudSkillCooldownSlotState {
  key: SkillCooldownKey;
  remaining: number;
  maxCooldown: number;
  charges: number;
  maxCharges: number;
  internalRemaining: number;
  internalMax: number;
  readyFlash: boolean;
}

export type HudCooldownSlotName = 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'dash';
export type HudSkillCooldownMap = Partial<Record<HudCooldownSlotName, HudSkillCooldownSlotState>>;

interface SkillSlotInternal {
  key: SkillCooldownKey;
  baseMaxCooldown: number;
  maxCooldown: number;
  remaining: number;
  maxCharges: number;
  charges: number;
  internalMax: number;
  internalRemaining: number;
  readyFlashTimer: number;
}

interface SkillSlotDefinition {
  key: SkillCooldownKey;
  maxCooldown: number;
  maxCharges: number;
  internalMax: number;
}

const SKILL_DEFINITIONS: SkillSlotDefinition[] = [
  // Assassin / Hunter (Dual Mode: Q & F per mode, E Dash & R Smoke Veil shared)
  { key: 'rogue_dagger_q', maxCooldown: SKILL_COOLDOWNS.HUNTER_DAGGER_Q, maxCharges: 1, internalMax: 0 },
  { key: 'rogue_bow_q', maxCooldown: SKILL_COOLDOWNS.ASTRAL_EAGLE, maxCharges: 1, internalMax: 0 },
  {
    key: 'rogue_dash',
    maxCooldown: SKILL_COOLDOWNS.HUNTER_DECOY_DASH_RECHARGE,
    maxCharges: 2,
    internalMax: SKILL_COOLDOWNS.HUNTER_DECOY_DASH_INTERNAL,
  },
  { key: 'rogue_smoke_r', maxCooldown: SKILL_COOLDOWNS.HUNTER_SMOKE_VEIL, maxCharges: 1, internalMax: 0 },
  { key: 'rogue_dagger_f', maxCooldown: SKILL_COOLDOWNS.HUNTER_DAGGER_ULT, maxCharges: 1, internalMax: 0 },
  { key: 'rogue_bow_f', maxCooldown: SKILL_COOLDOWNS.SKYWARD_VOLLEY, maxCharges: 1, internalMax: 0 },

  // Knight / Warrior (Q has 3 charges, 5s per charge, 0.35s internal CD)
  {
    key: 'warrior_q',
    maxCooldown: SKILL_COOLDOWNS.WARRIOR_CRESCENT_RECHARGE,
    maxCharges: 3,
    internalMax: SKILL_COOLDOWNS.WARRIOR_CRESCENT_INTERNAL,
  },
  { key: 'warrior_dash', maxCooldown: SKILL_COOLDOWNS.WARRIOR_DASH, maxCharges: 1, internalMax: 0 },
  { key: 'warrior_r', maxCooldown: SKILL_COOLDOWNS.WARRIOR_AEGIS, maxCharges: 1, internalMax: 0 },
  { key: 'warrior_ult', maxCooldown: SKILL_COOLDOWNS.WARRIOR_ULTIMATE, maxCharges: 1, internalMax: 0 },

  // Mage
  { key: 'mage_q', maxCooldown: SKILL_COOLDOWNS.GLACIAL_BARRAGE, maxCharges: 1, internalMax: 0 },
  { key: 'mage_e', maxCooldown: SKILL_COOLDOWNS.ARCANE_BLINK, maxCharges: 1, internalMax: 0 },
  { key: 'mage_r', maxCooldown: SKILL_COOLDOWNS.CAHAYA_SUCI, maxCharges: 1, internalMax: 0 },
  { key: 'mage_f', maxCooldown: SKILL_COOLDOWNS.CELESTIAL_APOCALYPSE, maxCharges: 1, internalMax: 0 },
];

/**
 * Centralized global cooldown & charge manager across all roles.
 * Tracks Dual Mode Assassin Q/F independently while preserving universal Dash & Smoke Veil across weapon switches.
 */
export class SkillCooldownManager {
  private slots: Map<SkillCooldownKey, SkillSlotInternal> = new Map();
  private listeners = new Set<() => void>();

  constructor() {
    for (const def of SKILL_DEFINITIONS) {
      this.slots.set(def.key, {
        key: def.key,
        baseMaxCooldown: def.maxCooldown,
        maxCooldown: def.maxCooldown,
        remaining: 0,
        maxCharges: def.maxCharges,
        charges: def.maxCharges,
        internalMax: def.internalMax,
        internalRemaining: 0,
        readyFlashTimer: 0,
      });
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch { }
    });
  }

  public resetAll(): void {
    this.slots.forEach((slot) => {
      slot.remaining = 0;
      slot.charges = slot.maxCharges;
      slot.internalRemaining = 0;
      slot.readyFlashTimer = 0;
    });
    this.notify();
  }

  public forceZeroAll(): void {
    let changed = false;
    this.slots.forEach((slot) => {
      if (slot.remaining > 0 || slot.internalRemaining > 0 || slot.charges < slot.maxCharges) {
        slot.remaining = 0;
        slot.internalRemaining = 0;
        slot.charges = slot.maxCharges;
        changed = true;
      }
    });
    if (changed) this.notify();
  }

  public canUse(
    key: SkillCooldownKey,
    zeroCooldown: boolean
  ): { ok: boolean; reason?: 'cooldown' | 'internal' | 'no_charges'; remaining: number } {
    if (zeroCooldown) {
      return { ok: true, remaining: 0 };
    }
    const slot = this.slots.get(key);
    if (!slot) return { ok: true, remaining: 0 };

    if (slot.maxCharges > 1) {
      if (slot.charges <= 0) {
        return { ok: false, reason: 'no_charges', remaining: slot.remaining };
      }
      if (slot.internalRemaining > 0) {
        return { ok: false, reason: 'internal', remaining: slot.internalRemaining };
      }
      return { ok: true, remaining: 0 };
    }

    if (slot.remaining > 0) {
      return { ok: false, reason: 'cooldown', remaining: slot.remaining };
    }
    return { ok: true, remaining: 0 };
  }

  public consume(key: SkillCooldownKey, zeroCooldown: boolean, cooldownMult: number = 1.0): boolean {
    const slot = this.slots.get(key);
    if (!slot) return true;

    const effectiveMaxCd = Math.max(0.25, Math.round(slot.baseMaxCooldown * cooldownMult * 100) / 100);
    slot.maxCooldown = effectiveMaxCd;

    if (zeroCooldown) {
      slot.remaining = 0;
      slot.internalRemaining = 0;
      slot.charges = slot.maxCharges;
      return true;
    }

    if (slot.maxCharges > 1) {
      if (slot.charges <= 0 || slot.internalRemaining > 0) return false;
      slot.charges -= 1;
      slot.internalRemaining = slot.internalMax;
      if (slot.remaining <= 0) {
        slot.remaining = effectiveMaxCd;
      }
      this.notify();
      return true;
    }

    if (slot.remaining > 0) return false;
    slot.charges = 0;
    slot.remaining = effectiveMaxCd;
    this.notify();
    return true;
  }

  public update(delta: number, zeroCooldown: boolean): void {
    if (zeroCooldown) {
      this.forceZeroAll();
      return;
    }
    if (delta <= 0) return;

    this.slots.forEach((slot) => {
      if (slot.readyFlashTimer > 0) {
        slot.readyFlashTimer = Math.max(0, slot.readyFlashTimer - delta);
      }

      if (slot.maxCharges > 1) {
        if (slot.internalRemaining > 0) {
          slot.internalRemaining = Math.max(0, slot.internalRemaining - delta);
        }
        if (slot.charges < slot.maxCharges) {
          slot.remaining -= delta;
          while (slot.remaining <= 0 && slot.charges < slot.maxCharges) {
            slot.charges += 1;
            slot.readyFlashTimer = 0.25;
            if (slot.charges < slot.maxCharges) {
              slot.remaining += slot.maxCooldown;
            } else {
              slot.remaining = 0;
            }
          }
        }
      } else if (slot.remaining > 0) {
        slot.remaining = Math.max(0, slot.remaining - delta);
        if (slot.remaining === 0) {
          slot.charges = 1;
          slot.readyFlashTimer = 0.25;
        }
      }
    });
  }

  public hasAnyActive(): boolean {
    for (const slot of this.slots.values()) {
      if (
        slot.remaining > 0 ||
        slot.internalRemaining > 0 ||
        slot.charges < slot.maxCharges ||
        slot.readyFlashTimer > 0
      ) {
        return true;
      }
    }
    return false;
  }

  public getState(key: SkillCooldownKey): HudSkillCooldownSlotState {
    const slot = this.slots.get(key);
    if (!slot) {
      return {
        key,
        remaining: 0,
        maxCooldown: 1,
        charges: 1,
        maxCharges: 1,
        internalRemaining: 0,
        internalMax: 0,
        readyFlash: false,
      };
    }
    return {
      key: slot.key,
      remaining: slot.remaining,
      maxCooldown: slot.maxCooldown,
      charges: slot.charges,
      maxCharges: slot.maxCharges,
      internalRemaining: slot.internalRemaining,
      internalMax: slot.internalMax,
      readyFlash: slot.readyFlashTimer > 0,
    };
  }

  public getHudMap(charClass: CharacterClass, hunterWeaponMode: 'dagger' | 'bow'): HudSkillCooldownMap {
    if (charClass === 'warrior') {
      return {
        skill1: this.getState('warrior_q'),
        skill2: this.getState('warrior_ult'),
        skill3: this.getState('warrior_r'),
        dash: this.getState('warrior_dash'),
      };
    }
    if (charClass === 'mage') {
      return {
        skill1: this.getState('mage_q'),
        skill2: this.getState('mage_e'),
        skill3: this.getState('mage_r'),
        skill4: this.getState('mage_f'),
      };
    }
    return {
      skill1: this.getState(hunterWeaponMode === 'bow' ? 'rogue_bow_q' : 'rogue_dagger_q'),
      skill2: this.getState('rogue_dash'),
      skill3: this.getState('rogue_smoke_r'),
      skill4: this.getState(hunterWeaponMode === 'bow' ? 'rogue_bow_f' : 'rogue_dagger_f'),
    };
  }
}
