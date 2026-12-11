import React, { useState } from 'react';
import { GenderType, MountId, PetId, PlayerStats, SkillSlotKey, SubclassId } from '../types/game';
import { MOUNT_LIST, PET_LIST } from '../game/3d/mountPetSystem';
import { GUILD_RANKS } from '../game/guildSystem';
import {
  CHARACTER_SKINS,
  isSkinCompatibleWith,
  isSkinUnlockedFor,
  resolveCompatibleSkinId,
} from '../game/skinData';
import { X, Plus, Sparkles, Lock, CheckCircle2, Flame } from 'lucide-react';
import { soundManager } from '../game/audio';
import {
  MAX_LEVEL,
  DEFAULT_SKILL_LEVELS,
  SUBCLASS_UNLOCK_LEVEL,
  SUBCLASS_DEFINITIONS,
  getSubclassesForClass,
  computeLevelGapModifiers,
} from '../game/player';
import {
  MAX_SKILL_UPGRADE_LEVEL,
  getRoleSkillMetadata,
  getSkillAwakeningState,
  getSkillCostMultiplier,
  getSkillPowerMultiplier,
} from '../game/skillCooldownManager';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: PlayerStats;
  onAllocatePoint: (stat: 'strength' | 'agility' | 'intelligence') => void;
  onUpgradeSkill?: (slot: SkillSlotKey) => void;
  onChangeGender?: (gender: GenderType) => void;
  onSelectSubclass?: (subclass: SubclassId) => void;
  onSelectMount?: (mountId: MountId) => void;
  onSelectPet?: (petId: PetId | null) => void;
  onPurchaseSkin?: (skinId: string) => { ok: boolean; message: string } | void;
  onEquipSkin?: (skinId: string | null) => void;
  onToggleSkinWeapon?: (show: boolean) => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  isOpen,
  onClose,
  stats,
  onAllocatePoint,
  onUpgradeSkill,
  onChangeGender,
  onSelectSubclass,
  onSelectMount,
  onSelectPet,
  onPurchaseSkin,
  onEquipSkin,
  onToggleSkinWeapon,
}) => {
  const [activeTab, setActiveTab] = useState<'stats' | 'skills' | 'subclass' | 'collection' | 'skins'>('stats');

  if (!isOpen) return null;

  const skillPoints = stats.skillPoints ?? 0;
  const skillLevels = stats.skillLevels ?? DEFAULT_SKILL_LEVELS;
  const roleSkills = getRoleSkillMetadata(stats.characterClass);
  const awakening = getSkillAwakeningState(stats.level);
  const currentGender: GenderType = stats.gender === 'female' ? 'female' : 'male';
  const currentSubclass = stats.subclass ? SUBCLASS_DEFINITIONS[stats.subclass] : null;
  const availableSubclasses = getSubclassesForClass(stats.characterClass);
  const isSubclassUnlocked = stats.level >= SUBCLASS_UNLOCK_LEVEL;
  void computeLevelGapModifiers;

  const classLabel =
    stats.characterClass === 'warrior'
      ? 'Ksatria (Knight)'
      : stats.characterClass === 'mage'
      ? 'Penyihir (Mage)'
      : 'Pemburu (Assassin)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in font-sans">
      <div className="game-modal-card relative w-full max-w-lg max-h-[85vh] bg-stone-950/95 border-2 border-stone-800/80 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 shrink-0 border-b border-stone-800 bg-stone-950/95">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="text-xl sm:text-2xl">{activeTab === 'stats' ? '🛡️' : '⚡'}</span>
              <div>
                <h2 className="text-base sm:text-xl font-black text-stone-100 tracking-wide">
                  Status & Keahlian Karakter
                </h2>
                <p className="text-[10px] sm:text-xs text-stone-400 hidden sm:block">
                  {classLabel} • Batas Maksimal Lv. {MAX_LEVEL}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="flex items-center gap-1 px-2.5 py-1 sm:p-2 rounded-xl bg-stone-900 hover:bg-red-950/80 text-stone-300 hover:text-red-300 border border-stone-700 hover:border-red-500/50 text-xs font-bold transition cursor-pointer active:scale-95"
              title="Tutup Status (C / Esc)"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="sm:hidden">Exit</span>
            </button>
          </div>

          {/* Tab Bar */}
          <div className="flex flex-wrap sm:flex-nowrap px-4 sm:px-6 pb-2.5 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border whitespace-nowrap ${
                activeTab === 'stats'
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 shadow'
                  : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>📊 Status</span>
              {stats.statPoints > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black leading-none">
                  {stats.statPoints}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('skills')}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border whitespace-nowrap ${
                activeTab === 'skills'
                  ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-300 shadow'
                  : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>⚡ Keahlian</span>
              {skillPoints > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-cyan-400 text-stone-950 text-[10px] font-black leading-none">
                  {skillPoints}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('subclass')}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border whitespace-nowrap ${
                activeTab === 'subclass'
                  ? 'bg-purple-500/20 border-purple-400/70 text-purple-200 shadow'
                  : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>✨ Subclass</span>
              {isSubclassUnlocked && !currentSubclass && (
                <span className="px-1.5 py-0.5 rounded-full bg-purple-400 text-stone-950 text-[9px] font-black leading-none animate-pulse">
                  Baru
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('collection')}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border whitespace-nowrap ${
                activeTab === 'collection'
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 shadow'
                  : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>🐎 Mount</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('skins')}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border whitespace-nowrap ${
                activeTab === 'skins'
                  ? 'bg-pink-500/20 border-pink-400/70 text-pink-200 shadow'
                  : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>✨ Skin Kosmetik</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto modal-scroll-area p-4 sm:p-6 space-y-4">
          {activeTab === 'stats' ? (
            <>
              {/* Level, Appearance Gender & Points Banner */}
              <div className="flex items-center justify-between gap-2 p-4 rounded-2xl bg-gradient-to-r from-stone-900 to-stone-900/40 border border-stone-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 shrink-0 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-extrabold text-xl">
                    {stats.level}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-stone-200 truncate">
                      Tingkat Karakter {stats.level >= MAX_LEVEL ? '(MAX)' : ''}
                    </div>
                    <div className="text-xs text-stone-400">
                      EXP: {stats.exp.toLocaleString()} / {stats.maxExp.toLocaleString()}
                    </div>
                    {onChangeGender && (
                      <div className="mt-1.5 inline-flex items-center gap-1 bg-stone-950/80 border border-stone-700/80 rounded-lg p-0.5">
                        {(
                          [
                            { id: 'male' as const, label: '♂ Pria', cls: 'bg-sky-500 text-stone-950' },
                            { id: 'female' as const, label: '♀ Wanita', cls: 'bg-pink-500 text-stone-950' },
                          ]
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              if (currentGender === g.id) return;
                              soundManager.playChestOpen();
                              onChangeGender(g.id);
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black transition cursor-pointer ${
                              currentGender === g.id ? g.cls : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs text-stone-400 block font-medium">Poin Status</span>
                  <span className="text-2xl font-black text-amber-400">
                    {stats.statPoints}
                  </span>
                </div>
              </div>

              {/* Adventurer's Guild Rank & Permanent Passives */}
              {(() => {
                const gRank = GUILD_RANKS[stats.guildRank || 'F'];
                return (
                  <div className="p-3.5 rounded-2xl bg-stone-900/75 border border-amber-500/35 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 shrink-0 rounded-xl border-2 flex items-center justify-center font-black text-lg"
                        style={{ borderColor: gRank.badgeColor, color: gRank.badgeColor }}
                      >
                        {gRank.rank}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-stone-100 truncate">
                          Guild Rank {gRank.rank} — <span style={{ color: gRank.badgeColor }}>{gRank.titleId}</span>
                        </div>
                        <div className="text-[11px] text-emerald-300 font-medium truncate">
                          {gRank.bonusSummaryId}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-stone-400">Guild Pts</div>
                      <div className="text-sm font-mono font-bold text-amber-300">{stats.guildPoints ?? 0}</div>
                    </div>
                  </div>
                );
              })()}

              {/* Core Attributes */}
              <div className="space-y-3">
                {/* Strength */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-950/40 border border-red-800/60 flex items-center justify-center text-lg">
                      💪
                    </div>
                    <div>
                      <div className="text-sm font-bold text-stone-200">Kekuatan (Strength)</div>
                      <div className="text-xs text-stone-400">
                        Meningkatkan Serangan Fisik (+1.5 ATK) & Daya Tahan (+5 HP)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-lg font-black text-stone-200">{stats.strength}</span>
                    <button
                      disabled={stats.statPoints <= 0}
                      onClick={() => {
                        soundManager.playChestOpen();
                        onAllocatePoint('strength');
                      }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-stone-950 transition cursor-pointer ${
                        stats.statPoints > 0
                          ? 'bg-amber-400 hover:bg-amber-300 active:scale-90 shadow-md'
                          : 'bg-stone-800 text-stone-600 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Agility */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-950/40 border border-emerald-800/60 flex items-center justify-center text-lg">
                      ⚡
                    </div>
                    <div>
                      <div className="text-sm font-bold text-stone-200">Kelincahan (Agility)</div>
                      <div className="text-xs text-stone-400">
                        Meningkatkan Kecepatan & Peluang Serangan Kritis (+1% Crit)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-lg font-black text-stone-200">{stats.agility}</span>
                    <button
                      disabled={stats.statPoints <= 0}
                      onClick={() => {
                        soundManager.playChestOpen();
                        onAllocatePoint('agility');
                      }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-stone-950 transition cursor-pointer ${
                        stats.statPoints > 0
                          ? 'bg-amber-400 hover:bg-amber-300 active:scale-90 shadow-md'
                          : 'bg-stone-800 text-stone-600 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Intelligence */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-cyan-950/40 border border-cyan-800/60 flex items-center justify-center text-lg">
                      🔮
                    </div>
                    <div>
                      <div className="text-sm font-bold text-stone-200">Kecerdasan (Intelligence)</div>
                      <div className="text-xs text-stone-400">
                        Meningkatkan Daya Sihir (+4.5 Heal) & Maksimal Mana (+8 MP)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-lg font-black text-stone-200">{stats.intelligence}</span>
                    <button
                      disabled={stats.statPoints <= 0}
                      onClick={() => {
                        soundManager.playChestOpen();
                        onAllocatePoint('intelligence');
                      }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-stone-950 transition cursor-pointer ${
                        stats.statPoints > 0
                          ? 'bg-amber-400 hover:bg-amber-300 active:scale-90 shadow-md'
                          : 'bg-stone-800 text-stone-600 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Combat Stats Overview */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-stone-900/30 border border-stone-800 text-xs">
                <div className="flex justify-between text-stone-400">
                  <span>Daya Serang (ATK):</span>
                  <span className="font-bold text-red-400">{Math.round(stats.baseAttack)}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Pertahanan (DEF):</span>
                  <span className="font-bold text-blue-400">{Math.round(stats.baseDefense)}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Maksimal Darah (HP):</span>
                  <span className="font-bold text-emerald-400">{stats.maxHp}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Maksimal {stats.characterClass === 'warrior' ? 'Aura' : 'Mana (MP)'}:</span>
                  <span className="font-bold text-cyan-400">{stats.maxMp}</span>
                </div>
              </div>
            </>
          ) : activeTab === 'skills' ? (
            <>
              {/* Skill Points Banner */}
              <div className="flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-cyan-950/40 via-stone-900 to-stone-900/40 border border-cyan-800/50">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-stone-100">Penguasaan Keahlian</div>
                    <div className="text-[11px] text-stone-400">
                      +10% Efektivitas & -3% Biaya Energi per level (Maks. Lv. {MAX_SKILL_UPGRADE_LEVEL})
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 ml-2">
                  <span className="text-[11px] text-stone-400 block font-medium">Skill Point</span>
                  <span className="text-2xl font-black text-cyan-400">{skillPoints}</span>
                </div>
              </div>

              {/* Awakening Milestone Badges */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Tonggak Evolusi Skill (Awakening)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Lv 30 Tier II */}
                  <div
                    className={`p-3 rounded-xl border text-xs transition ${
                      awakening.tier2Unlocked
                        ? 'bg-sky-950/40 border-sky-400/60 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.18)]'
                        : 'bg-stone-900/50 border-stone-800 text-stone-400 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="font-black text-[11px] text-sky-300">Lv. 30: Tier II</span>
                      {awakening.tier2Unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400 bg-stone-800/80 px-1.5 py-0.5 rounded">
                          <Lock className="w-2.5 h-2.5" /> Terkunci
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-[11px]">Radius & Efek Ditingkatkan</div>
                    <div className="text-[10px] text-stone-400 mt-0.5">
                      Otomatis +15% radius & durasi efek VFX seluruh skill.
                    </div>
                  </div>

                  {/* Lv 60 Tier III */}
                  <div
                    className={`p-3 rounded-xl border text-xs transition ${
                      awakening.tier3Unlocked
                        ? 'bg-amber-950/40 border-amber-400/70 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                        : 'bg-stone-900/50 border-stone-800 text-stone-400 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="font-black text-[11px] text-amber-300">Lv. 60: Tier III</span>
                      {awakening.tier3Unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400 bg-stone-800/80 px-1.5 py-0.5 rounded">
                          <Lock className="w-2.5 h-2.5" /> Terkunci
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-[11px]">Puncak Penguasaan</div>
                    <div className="text-[10px] text-stone-400 mt-0.5">
                      Total +30% radius & durasi efek VFX seluruh skill tempur.
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Role Skills List */}
              <div className="space-y-2.5">
                {roleSkills.map((sk) => {
                  const curLv = skillLevels[sk.slot] ?? 1;
                  const isMax = curLv >= MAX_SKILL_UPGRADE_LEVEL;
                  const canUpgrade = skillPoints > 0 && !isMax && !!onUpgradeSkill;
                  const powerPct = Math.round((getSkillPowerMultiplier(curLv) - 1) * 100);
                  const costSavePct = Math.round((1 - getSkillCostMultiplier(curLv)) * 100);

                  return (
                    <div
                      key={sk.slot}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-stone-900/70 border border-stone-800 hover:border-stone-700 transition"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="relative w-10 h-10 shrink-0 rounded-xl bg-stone-800/90 border border-stone-700 flex items-center justify-center text-xl">
                          {sk.icon}
                          <span className="absolute -top-1.5 -left-1.5 px-1 py-[1px] rounded bg-stone-950 border border-stone-600 text-[9px] font-mono font-black text-amber-300">
                            {sk.keyLabel}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-stone-100">{sk.nameId}</span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-600/40">
                              Lv. {curLv} / {MAX_SKILL_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                            {sk.descriptionId}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] font-mono">
                            <span className="text-emerald-400 font-bold">
                              Efek: +{powerPct}%
                            </span>
                            <span className="text-sky-300 font-bold">
                              Hemat Biaya: -{costSavePct}% ({sk.baseCostText})
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => {
                          if (!canUpgrade) return;
                          soundManager.playLevelUp();
                          onUpgradeSkill?.(sk.slot);
                        }}
                        className={`shrink-0 px-2.5 h-9 rounded-xl flex items-center justify-center gap-1 font-bold text-xs transition cursor-pointer ${
                          isMax
                            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                            : canUpgrade
                            ? 'bg-cyan-400 hover:bg-cyan-300 text-stone-950 active:scale-90 shadow-md'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                        title={
                          isMax
                            ? 'Level Skill Maksimal'
                            : skillPoints <= 0
                            ? 'Skill Point tidak cukup'
                            : `Tingkatkan ${sk.nameId} ke Lv. ${curLv + 1}`
                        }
                      >
                        {isMax ? (
                          'MAX'
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Up</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : activeTab === 'subclass' ? (
            <div className="space-y-4">
              {/* Subclass Unlock Banner */}
              <div
                className={`p-4 rounded-2xl border ${
                  isSubclassUnlocked
                    ? 'bg-gradient-to-r from-purple-950/50 via-stone-900 to-stone-900/40 border-purple-500/50'
                    : 'bg-stone-900/60 border-stone-800'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-black text-stone-100 flex items-center gap-2">
                      <span>Spesialisasi Subclass (Lv. {SUBCLASS_UNLOCK_LEVEL}+)</span>
                      {currentSubclass && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-black text-stone-950"
                          style={{ backgroundColor: currentSubclass.accentHex }}
                        >
                          {currentSubclass.name}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1">
                      {isSubclassUnlocked
                        ? 'Pilih jalur spesialisasi unik untuk membuka bonus tempur & gaya VFX baru (Aman untuk Solo maupun Multiplayer).'
                        : `Capai Level ${SUBCLASS_UNLOCK_LEVEL} untuk membuka cabang Subclass ${classLabel}. (Bisa diuji cepat via Dev Tools → Atur Level 30)`}
                    </p>
                  </div>
                  {!isSubclassUnlocked && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 text-stone-400 text-xs font-bold">
                      <Lock className="w-3.5 h-3.5" /> Lv. {SUBCLASS_UNLOCK_LEVEL}
                    </span>
                  )}
                </div>
              </div>

              {/* Subclass Cards */}
              <div className="space-y-3">
                {availableSubclasses.map((sub) => {
                  const isActive = stats.subclass === sub.id;
                  const canSelect = isSubclassUnlocked && !!onSelectSubclass;
                  return (
                    <div
                      key={sub.id}
                      className={`p-4 rounded-2xl border transition ${
                        isActive
                          ? 'bg-stone-900/95 border-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.2)]'
                          : isSubclassUnlocked
                            ? 'bg-stone-900/70 border-stone-800 hover:border-stone-600'
                            : 'bg-stone-900/40 border-stone-800/70 opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sub.accentHex }}
                            />
                            <span className="text-sm font-black text-stone-100">
                              {sub.name} ({sub.title})
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700">
                              {sub.roleTag}
                            </span>
                          </div>
                          <p className="text-xs text-stone-300 mt-1.5 leading-snug">{sub.summary}</p>
                          <ul className="mt-2 space-y-1">
                            {sub.bonuses.map((b, idx) => (
                              <li key={idx} className="text-[11px] text-emerald-300 flex items-start gap-1.5">
                                <span className="text-emerald-400 font-black">•</span>
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          disabled={!canSelect || isActive}
                          onClick={() => {
                            if (!canSelect || isActive) return;
                            soundManager.playLevelUp();
                            onSelectSubclass?.(sub.id);
                          }}
                          className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                            isActive
                              ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 cursor-default'
                              : canSelect
                                ? 'bg-purple-500 hover:bg-purple-400 text-stone-950 active:scale-95 shadow-lg'
                                : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          {isActive ? '✓ Aktif' : isSubclassUnlocked ? 'Pilih Jalur' : 'Terkunci'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'collection' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/40 via-stone-900 to-stone-900 border border-amber-500/35">
                <h3 className="text-sm font-black text-amber-200">🐎 Tunggangan & 🐾 Peliharaan</h3>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Pilih tunggangan aktif (tekan [V] untuk naik/turun) atau atur pet pendamping berpasif unik. Kunjungi Bapak Raka di padang timur Desa Utama untuk membeli lainnya.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">Koleksi Tunggangan</div>
                {MOUNT_LIST.map((m) => {
                  const owned = (stats.ownedMounts || []).includes(m.id);
                  const active = stats.activeMountId === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-amber-950/35 border-amber-400/70'
                          : 'bg-stone-900/70 border-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{m.icon}</span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-stone-100 truncate">{m.nameId}</div>
                          <div className="text-[11px] text-emerald-300 truncate">{m.bonusBadgeId}</div>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playMenuClick();
                            onSelectMount?.(m.id);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                            active
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                          }`}
                        >
                          {active ? '✓ Aktif' : 'Pilih'}
                        </button>
                      ) : (
                        <span className="shrink-0 text-[11px] font-semibold text-stone-500">
                          🔒 {m.price.toLocaleString('id-ID')} G
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">Peliharaan Pendamping</div>
                {PET_LIST.map((p) => {
                  const owned = (stats.ownedPets || []).includes(p.id);
                  const active = stats.activePetId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-cyan-950/35 border-cyan-400/70'
                          : 'bg-stone-900/70 border-stone-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{p.icon}</span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-stone-100 truncate">{p.nameId}</div>
                          <div className="text-[11px] text-cyan-300 truncate">{p.passiveBadgeId}</div>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playMenuClick();
                            onSelectPet?.(active ? null : p.id);
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                            active
                              ? 'bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-400/40'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-stone-950'
                          }`}
                        >
                          {active ? 'Istirahatkan' : 'Panggil'}
                        </button>
                      ) : (
                        <span className="shrink-0 text-[11px] font-semibold text-stone-500">
                          🔒 {p.price.toLocaleString('id-ID')} G
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeTab === 'skins' && (() => {
            const effectiveActiveSkin = resolveCompatibleSkinId(
              stats.equippedSkin,
              stats.characterClass,
              currentGender
            );
            const unlockedSet = new Set(stats.unlockedSkins || []);
            const isDefaultActive = !effectiveActiveSkin;

            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-pink-950/40 via-stone-900 to-stone-900 border border-pink-500/35 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-pink-200">✨ Lemari Skin Kosmetik</h3>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      Ubah penampilan avatarmu secara langsung di dunia 3D tanpa memengaruhi statistik tempur.
                    </p>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-xl bg-stone-950/90 border border-amber-500/30">
                    <div className="text-[10px] text-stone-400">Goldmu</div>
                    <div className="text-xs font-black text-amber-300">
                      💰 {Math.floor(stats.gold || 0).toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>

                {/* Kartu Penampilan Standar (Default) */}
                <div
                  className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    isDefaultActive
                      ? 'bg-emerald-950/30 border-emerald-400/60'
                      : 'bg-stone-900/75 border-stone-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-stone-100">
                        🎭 Standar (Default)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 text-[10px] font-bold">
                        {classLabel} • {currentGender === 'female' ? 'Wanita ♀' : 'Pria ♂'}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1">
                      Penampilan heroik bawaan {classLabel} versi standar.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isDefaultActive}
                    onClick={() => {
                      soundManager.playMenuClick();
                      onEquipSkin?.(null);
                    }}
                    className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      isDefaultActive
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 cursor-default'
                        : 'bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-600 cursor-pointer'
                    }`}
                  >
                    {isDefaultActive ? '✓ Terpasang' : 'Pasang'}
                  </button>
                </div>

                {/* Katalog Skin Kosmetik */}
                {CHARACTER_SKINS.map((skin) => {
                  const isOwned = isSkinUnlockedFor(skin.id, stats.unlockedSkins) || unlockedSet.has(skin.id);
                  const isCompatible = isSkinCompatibleWith(skin.id, stats.characterClass, currentGender);
                  const isEquipped = effectiveActiveSkin === skin.id;
                  const canAfford = (stats.gold || 0) >= skin.price;

                  return (
                    <div
                      key={skin.id}
                      className={`p-4 rounded-2xl border space-y-3 transition ${
                        isEquipped
                          ? 'bg-emerald-950/35 border-emerald-400/70 shadow-lg shadow-emerald-950/40'
                          : isOwned
                            ? 'bg-stone-900/80 border-stone-700'
                            : 'bg-stone-900/65 border-stone-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-amber-200">{skin.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-bold">
                              {skin.badgeLabel || 'Eksklusif Mage Wanita'}
                            </span>
                            {isOwned && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                ✓ Dimiliki
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{skin.description}</p>
                        </div>
                      </div>

                      {!isCompatible && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-1.5 text-[11px] text-amber-200">
                          ⚠️ Khusus <strong>Mage Wanita ♀</strong>. Saat memakai role/gender lain, karakter otomatis kembali ke model standar.
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {!isOwned ? (
                          <>
                            <span className="text-xs font-extrabold text-amber-300">
                              💰 {skin.price.toLocaleString('id-ID')} Gold
                            </span>
                            <button
                              type="button"
                              disabled={!canAfford || !onPurchaseSkin}
                              onClick={() => {
                                soundManager.playMenuClick();
                                onPurchaseSkin?.(skin.id);
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                                canAfford
                                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-stone-950 cursor-pointer shadow-lg'
                                  : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                              }`}
                            >
                              {canAfford ? `Beli (${skin.price.toLocaleString('id-ID')} G)` : 'Gold Kurang'}
                            </button>
                          </>
                        ) : isEquipped ? (
                          <div className="w-full flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-emerald-300">✨ Sedang digunakan di dunia 3D</span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundManager.playMenuClick();
                                  onEquipSkin?.(null);
                                }}
                                className="px-4 py-1.5 rounded-xl text-xs font-black bg-rose-950/70 hover:bg-rose-900/80 text-rose-200 border border-rose-400/50 cursor-pointer transition"
                              >
                                Lepas
                              </button>
                            </div>
                            {onToggleSkinWeapon && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundManager.playMenuClick();
                                  onToggleSkinWeapon(!(stats.showWeaponOnSkin ?? false));
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                                  stats.showWeaponOnSkin
                                    ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-200 hover:bg-emerald-900/70'
                                    : 'bg-stone-950/80 border-stone-700 text-stone-300 hover:border-stone-500'
                                }`}
                              >
                                <span>🪄 Gaya Senjata</span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                    stats.showWeaponOnSkin
                                      ? 'bg-emerald-400 text-stone-950'
                                      : 'bg-stone-800 text-amber-200 border border-amber-500/40'
                                  }`}
                                >
                                  {stats.showWeaponOnSkin ? 'Senjata Inventaris' : 'Bawaan Skin'}
                                </span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <>
                            <span className="text-xs text-stone-400">
                              {isCompatible ? 'Siap digunakan langsung.' : 'Tersimpan di lemari kosmetikmu.'}
                            </span>
                            <button
                              type="button"
                              disabled={!isCompatible || !onEquipSkin}
                              onClick={() => {
                                soundManager.playMenuClick();
                                onEquipSkin?.(skin.id);
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                                isCompatible
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-stone-950 cursor-pointer shadow-lg'
                                  : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                              }`}
                            >
                              Pasang
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

