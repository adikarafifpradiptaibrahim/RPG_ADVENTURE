import React, { useMemo, useState } from 'react';
import { Backpack, Check, Lock, Shield, Sparkles, Sword, X } from 'lucide-react';
import { Item, PlayerStats, QuickSlotsTuple } from '../types/game';
import {
  canEquipItem,
  doesWeaponMatchClass,
  getActiveAssassinSetBonus,
  getEquippedWeapons,
  inferWeaponClassAndSlot,
} from '../game/craftingSystem';
import {
  CONSUMABLE_CATALOG,
  LEGACY_CONSUMABLE_METADATA,
  getConsumableCategory,
  resolveConsumableCanonicalId,
  resolveConsumableItem,
} from '../game/consumableSystem';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: Item[];
  stats: PlayerStats;
  quickSlots?: QuickSlotsTuple;
  onEquipItem: (item: Item) => void;
  onUseConsumable: (item: Item) => void;
  onAssignQuickSlot?: (slotIndex: 0 | 1 | 2, templateId: string | null) => void;
  onLearnBlueprint?: (item: Item) => void;
}

const RARITY_STYLES: Record<string, { border: string; badge: string; label: string }> = {
  common: { border: 'border-stone-700', badge: 'text-stone-400', label: 'Biasa' },
  rare: { border: 'border-sky-500/60', badge: 'text-sky-400', label: 'Langka' },
  epic: { border: 'border-purple-500/70', badge: 'text-purple-400', label: 'Epik' },
  legendary: {
    border: 'border-amber-400/80 shadow-[0_0_16px_rgba(245,158,11,0.2)]',
    badge: 'text-amber-400',
    label: 'Legendaris',
  },
};

function getEnhanceBadgeClass(lv: number): string {
  if (lv >= 12) {
    return 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.7)]';
  }
  if (lv >= 7) {
    return 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-cyan-300 shadow-[0_0_8px_rgba(56,189,248,0.6)]';
  }
  return 'bg-amber-900/90 text-amber-200 border-amber-500/60';
}

function getWeaponRoleLabel(weaponClass?: 'knight' | 'mage' | 'rogue'): string {
  if (weaponClass === 'knight') return 'Khusus Knight';
  if (weaponClass === 'mage') return 'Khusus Mage';
  if (weaponClass === 'rogue') return 'Khusus Assassin';
  return 'Semua Role';
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  inventory,
  stats,
  quickSlots = [null, null, null],
  onEquipItem,
  onUseConsumable,
  onAssignQuickSlot,
  onLearnBlueprint,
}) => {
  const [bagFilter, setBagFilter] = useState<'all' | 'weapon' | 'gear' | 'consumable' | 'material'>('all');

  const isRogue = stats.characterClass === 'rogue';
  const equippedWeapons = useMemo(
    () => getEquippedWeapons(inventory, stats.characterClass),
    [inventory, stats.characterClass]
  );
  const equippedArmor = useMemo(
    () => inventory.find((i) => i.type === 'armor' && i.equipped),
    [inventory]
  );
  const equippedAcc = useMemo(
    () => inventory.find((i) => i.type === 'accessory' && i.equipped),
    [inventory]
  );
  const activeSetBonus = useMemo(
    () => getActiveAssassinSetBonus(inventory, stats.characterClass),
    [inventory, stats.characterClass]
  );

  const filteredItems = useMemo(() => {
    return inventory.filter((item) => {
      if (bagFilter === 'all') return true;
      if (bagFilter === 'weapon') return item.type === 'weapon';
      if (bagFilter === 'gear') return item.type === 'armor' || item.type === 'accessory';
      if (bagFilter === 'consumable') return item.type === 'consumable';
      if (bagFilter === 'material') return item.type === 'material' || item.type === 'blueprint' || item.type === 'quest';
      return true;
    });
  }, [inventory, bagFilter]);

  if (!isOpen) return null;

  const renderEquippedSlotCard = (
    title: string,
    emptyText: string,
    item: Item | undefined,
    accentClass: string
  ) => {
    const enhLv = item?.enhancementLevel || 0;
    return (
      <div
        className={`flex flex-col justify-between p-3 rounded-xl border transition ${
          item
            ? `bg-stone-900/95 ${accentClass}`
            : 'bg-stone-900/50 border-stone-800/80 border-dashed'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{title}</span>
          {item && enhLv > 0 && (
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-black border ${getEnhanceBadgeClass(enhLv)}`}>
              +{enhLv}
            </span>
          )}
        </div>
        {item ? (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xl shrink-0">{item.icon}</span>
              <span className="font-bold text-xs sm:text-sm text-amber-200 leading-tight line-clamp-1">
                {item.nameId}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              {item.stats?.attack ? <span className="text-red-400">ATK +{item.stats.attack}</span> : null}
              {item.stats?.defense ? <span className="text-sky-400">DEF +{item.stats.defense}</span> : null}
              {item.stats?.hp ? <span className="text-emerald-400">HP +{item.stats.hp}</span> : null}
              {item.stats?.mp ? <span className="text-indigo-400">MP +{item.stats.mp}</span> : null}
              {item.stats?.speed ? <span className="text-cyan-400">SPD +{item.stats.speed}</span> : null}
            </div>
            {item.passiveEffect && (
              <div className="text-[10px] text-amber-300/90 bg-amber-950/40 border border-amber-500/30 rounded px-1.5 py-0.5 line-clamp-1">
                ✨ {item.passiveEffect.labelId}
              </div>
            )}
          </div>
        ) : (
          <div className="py-2 text-[11px] text-stone-500 italic">{emptyText}</div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 md:p-5 pointer-events-auto">
      <div className="game-modal-card w-full max-w-4xl max-h-[88vh] bg-stone-950/95 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-amber-950/80 via-stone-900 to-stone-900 border-b border-amber-500/30">
          <div className="flex items-center gap-3">
            <Backpack className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="text-lg font-bold text-amber-100 tracking-wide">Tas Penyimpanan & Perlengkapan</h2>
              <p className="text-[11px] text-stone-400">
                Role Aktif:{' '}
                <span className="text-amber-300 font-semibold">
                  {stats.characterClass === 'warrior'
                    ? 'Knight'
                    : stats.characterClass === 'mage'
                      ? 'Mage'
                      : 'Assassin'}
                </span>{' '}
                (Lv.{stats.level})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-xs md:text-sm flex items-center gap-1.5">
              <span>🪙</span>
              <span>{stats.gold.toLocaleString()} Gold</span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Equipped Slots */}
        <div className="p-4 bg-stone-900/60 border-b border-stone-800 space-y-3">
          <div className={`grid gap-2.5 ${isRogue ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
            {isRogue ? (
              <>
                {renderEquippedSlotCard(
                  '🗡️ Slot Belati Assassin',
                  'Belum ada Belati terpasang',
                  equippedWeapons.dagger,
                  'border-emerald-500/50'
                )}
                {renderEquippedSlotCard(
                  '🏹 Slot Busur Assassin',
                  'Belum ada Busur terpasang',
                  equippedWeapons.bow,
                  'border-cyan-500/50'
                )}
              </>
            ) : (
              renderEquippedSlotCard(
                stats.characterClass === 'mage' ? '🪄 Tongkat Sihir Utama' : '⚔️ Pedang Utama Knight',
                'Kosong',
                equippedWeapons.main,
                'border-amber-500/50'
              )
            )}
            {renderEquippedSlotCard('🛡️ Zirah', 'Belum ada Zirah', equippedArmor, 'border-sky-500/40')}
            {renderEquippedSlotCard('💍 Aksesori', 'Belum ada Aksesori', equippedAcc, 'border-purple-500/40')}
          </div>

          {/* Assassin Set Synergy Banner */}
          {isRogue && activeSetBonus && (
            <div className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-950/70 via-amber-950/50 to-purple-950/70 border border-amber-400/50 flex items-center justify-between gap-3 shadow-[0_0_18px_rgba(245,158,11,0.16)]">
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <div>
                  <span className="font-black text-amber-300 uppercase tracking-wide">{activeSetBonus.nameId}</span>
                  <span className="text-stone-300 ml-2">{activeSetBonus.descriptionId}</span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-300 shrink-0">
                AKTIF
              </span>
            </div>
          )}

          {/* Quick-Slot Preview Strip [1] [2] [3] */}
          {onAssignQuickSlot && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-950/80 border border-stone-800">
              <span className="text-[11px] font-bold text-stone-300">
                Quick-Slot Aksi Cepat (<span className="text-amber-300 font-mono">[1] [2] [3]</span>):
              </span>
              <div className="flex items-center gap-2">
                {([0, 1, 2] as const).map((slotIdx) => {
                  const tplId = quickSlots[slotIdx];
                  const bagMatch = tplId
                    ? inventory.find(
                        (it) => it.type === 'consumable' && resolveConsumableCanonicalId(it) === tplId
                      )
                    : undefined;
                  const meta =
                    bagMatch ||
                    (tplId ? CONSUMABLE_CATALOG[tplId] || (LEGACY_CONSUMABLE_METADATA[tplId] as Item | undefined) : undefined);
                  return (
                    <div
                      key={slotIdx}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-700 text-[11px]"
                    >
                      <span className="px-1 rounded bg-amber-500/20 text-amber-300 font-mono font-black text-[10px]">
                        {slotIdx + 1}
                      </span>
                      {meta ? (
                        <>
                          <span>{meta.icon}</span>
                          <span className="text-stone-200 font-semibold max-w-[90px] truncate">{meta.nameId}</span>
                          <button
                            onClick={() => onAssignQuickSlot(slotIdx, null)}
                            className="text-stone-500 hover:text-red-400 ml-0.5 cursor-pointer"
                            title="Kosongkan Slot"
                          >
                            ✕
                          </button>
                        </>
                      ) : (
                        <span className="text-stone-500 italic">Kosong</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Category Filter Bar */}
        <div className="px-4 py-2.5 bg-stone-950 border-b border-stone-800/80 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'weapon', label: '⚔️ Senjata' },
              { id: 'gear', label: '🛡️ Zirah & Cincin' },
              { id: 'consumable', label: '🧪 Ramuan' },
              { id: 'material', label: '💎 Bahan & Resep' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setBagFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border transition shrink-0 cursor-pointer ${
                bagFilter === tab.id
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                  : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Item Grid */}
        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-stone-500">
              <p className="text-sm">Tidak ada item di kategori ini.</p>
              <p className="text-xs mt-1">Kalahkan monster atau tempa senjata baru di Pandai Besi!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item) => {
                const rStyle = RARITY_STYLES[item.rarity] || RARITY_STYLES.common;
                const isEquippable =
                  item.type === 'weapon' || item.type === 'armor' || item.type === 'accessory';
                const isConsumable = item.type === 'consumable';
                const isBlueprint = item.type === 'blueprint';
                const enhLv = item.enhancementLevel || 0;
                const qty = item.quantity || 1;
                const { weaponClass, weaponSlot } =
                  item.type === 'weapon'
                    ? inferWeaponClassAndSlot(item)
                    : { weaponClass: undefined, weaponSlot: undefined };
                const equipCheck = isEquippable
                  ? canEquipItem(item, stats.characterClass, stats.level)
                  : { allowed: false };
                const roleMatches =
                  item.type !== 'weapon' || doesWeaponMatchClass(weaponClass, stats.characterClass);
                const levelMet =
                  typeof item.requiredLevel !== 'number' || stats.level >= item.requiredLevel;
                const isBlueprintUnlocked =
                  isBlueprint &&
                  item.blueprintId &&
                  stats.unlockedBlueprints?.includes(item.blueprintId);

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between p-3.5 rounded-xl bg-stone-900/90 border ${rStyle.border} transition hover:bg-stone-800/80`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="relative w-10 h-10 rounded-lg bg-stone-800 border border-stone-700 flex items-center justify-center text-xl shrink-0">
                            <span>{item.icon}</span>
                            {enhLv > 0 && (
                              <span
                                className={`absolute -top-1.5 -right-1.5 px-1 rounded text-[9px] font-black border ${getEnhanceBadgeClass(enhLv)}`}
                              >
                                +{enhLv}
                              </span>
                            )}
                            {qty > 1 && (
                              <span className="absolute -bottom-1 -right-1 px-1 rounded bg-stone-950/90 border border-stone-600 text-[9px] font-bold text-stone-200">
                                x{qty}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-stone-100">{item.nameId}</span>
                              {item.equipped && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold flex items-center gap-0.5">
                                  <Check className="w-2.5 h-2.5" /> Dipakai
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <span className={`text-[10px] font-bold uppercase ${rStyle.badge}`}>
                                {rStyle.label}
                              </span>
                              {item.type === 'weapon' && (
                                <>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.2 rounded border font-semibold ${
                                      roleMatches
                                        ? 'bg-stone-800 border-stone-700 text-stone-300'
                                        : 'bg-red-950/60 border-red-500/50 text-red-300'
                                    }`}
                                  >
                                    {getWeaponRoleLabel(weaponClass)}
                                  </span>
                                  {weaponClass === 'rogue' && (
                                    <span className="text-[10px] px-1.5 rounded bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 font-semibold">
                                      {weaponSlot === 'bow' ? 'Slot Busur' : 'Slot Belati'}
                                    </span>
                                  )}
                                </>
                              )}
                              {typeof item.requiredLevel === 'number' && item.requiredLevel > 1 && (
                                <span
                                  className={`text-[10px] px-1.5 rounded border font-bold ${
                                    levelMet
                                      ? 'bg-stone-800 border-stone-700 text-amber-300'
                                      : 'bg-red-950/70 border-red-500/60 text-red-300'
                                  }`}
                                >
                                  Lv.{item.requiredLevel}+
                                </span>
                              )}
                              {item.setId && (
                                <span className="text-[10px] px-1.5 rounded bg-amber-950/50 border border-amber-500/40 text-amber-300 font-semibold">
                                  Set {item.setId === 'jarrus_fang' ? 'Jarrus' : 'Obsidian'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-stone-400 mt-2 leading-relaxed">{item.descriptionId}</p>

                      {item.stats && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-medium">
                          {item.stats.attack ? <span className="text-red-400">ATK +{item.stats.attack}</span> : null}
                          {item.stats.defense ? <span className="text-sky-400">DEF +{item.stats.defense}</span> : null}
                          {item.stats.hp ? <span className="text-emerald-400">HP +{item.stats.hp}</span> : null}
                          {item.stats.mp ? <span className="text-indigo-400">MP +{item.stats.mp}</span> : null}
                          {item.stats.speed ? <span className="text-cyan-400">SPD +{item.stats.speed}</span> : null}
                        </div>
                      )}

                      {item.passiveEffect && (
                        <div className="mt-2 px-2 py-1 rounded-lg bg-amber-950/35 border border-amber-500/30 text-[11px] text-amber-200 font-medium">
                          ✨ Pasif: {item.passiveEffect.labelId}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-stone-800 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-stone-500">Nilai: {item.value} Gold</span>

                      {isEquippable ? (
                        item.equipped ? (
                          <button
                            onClick={() => onEquipItem(item)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold transition bg-stone-700 hover:bg-stone-600 text-stone-200 cursor-pointer"
                          >
                            Lepas
                          </button>
                        ) : equipCheck.allowed ? (
                          <button
                            onClick={() => onEquipItem(item)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold transition bg-amber-600 hover:bg-amber-500 text-stone-950 cursor-pointer"
                          >
                            Pakai
                          </button>
                        ) : (
                          <span
                            title={equipCheck.reasonId}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-800 text-red-400 border border-red-500/30 flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" /> Terkunci
                          </span>
                        )
                      ) : isConsumable ? (
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          {(() => {
                            const resolved = resolveConsumableItem(item);
                            const tplId = resolveConsumableCanonicalId(resolved);
                            const cat = getConsumableCategory(resolved);
                            const catBadge =
                              cat === 'food'
                                ? '🍖 Makanan'
                                : cat === 'drink'
                                  ? '🍺 Minuman'
                                  : `⚗️ Potion (CD ${resolved.consumableEffect?.cooldownSeconds || 8}s)`;
                            return (
                              <>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700 text-stone-300 font-semibold">
                                  {catBadge}
                                </span>
                                {onAssignQuickSlot &&
                                  ([0, 1, 2] as const).map((slotIdx) => {
                                    const activeInSlot = quickSlots[slotIdx] === tplId;
                                    return (
                                      <button
                                        key={slotIdx}
                                        onClick={() => onAssignQuickSlot(slotIdx, activeInSlot ? null : tplId)}
                                        className={`px-2 py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
                                          activeInSlot
                                            ? 'bg-amber-500 text-stone-950 border-amber-300 shadow'
                                            : 'bg-stone-800 hover:bg-stone-700 text-stone-300 border-stone-600'
                                        }`}
                                        title={`Pasang ke Quick-Slot ${slotIdx + 1}`}
                                      >
                                        Slot {slotIdx + 1}
                                      </button>
                                    );
                                  })}
                                <button
                                  onClick={() => onUseConsumable(resolved)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                                >
                                  Gunakan
                                </button>
                              </>
                            );
                          })()}
                        </div>
                      ) : isBlueprint && onLearnBlueprint ? (
                        <button
                          disabled={Boolean(isBlueprintUnlocked)}
                          onClick={() => onLearnBlueprint(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            isBlueprintUnlocked
                              ? 'bg-stone-800 text-emerald-400 border border-emerald-500/30 cursor-default'
                              : 'bg-purple-600 hover:bg-purple-500 text-white cursor-pointer'
                          }`}
                        >
                          {isBlueprintUnlocked ? '✓ Sudah Dipelajari' : '📜 Pelajari Resep'}
                        </button>
                      ) : item.type === 'material' ? (
                        <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                          <Sword className="w-3 h-3 opacity-0" />
                          <Shield className="w-3 h-3 opacity-0" />
                          Bahan Tempa
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
