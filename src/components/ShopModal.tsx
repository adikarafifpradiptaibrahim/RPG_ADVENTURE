import React, { useMemo, useState } from 'react';
import {
  Anvil,
  Check,
  Coins,
  Flame,
  Hammer,
  Lock,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Sword,
  X,
} from 'lucide-react';
import { CharacterClass, Item, MountId, PetId } from '../types/game';
import { MOUNT_LIST, PET_LIST } from '../game/3d/mountPetSystem';
import { SHOPS, ShopConfig, ShopId, ShopItem } from '../game/shopData';
import { soundManager } from '../game/audio';
import {
  CONSUMABLE_CATALOG,
  COOKING_INGREDIENTS,
  COOKING_RECIPES,
  CookingRecipe,
} from '../game/consumableSystem';
import {
  MATERIAL_CATALOG,
  MAX_ENHANCE_LEVEL,
  STARTER_BLUEPRINTS,
  WEAPON_CATALOG,
  WEAPON_RECIPES,
  WeaponRecipe,
  computeEnhancedWeaponStats,
  countMaterialInInventory,
  getCanonicalTemplateId,
  getEnhanceCost,
  inferWeaponClassAndSlot,
} from '../game/craftingSystem';

interface ShopModalProps {
  isOpen: boolean;
  initialShopId?: ShopId;
  playerGold: number;
  playerLevel: number;
  playerClass: CharacterClass;
  inventory: Item[];
  unlockedBlueprints?: string[];
  onClose: () => void;
  onBuyItem: (item: Item, totalCost: number, quantity: number) => void;
  onSellItem: (item: Item, sellPrice: number) => void;
  onCraftWeapon?: (recipe: WeaponRecipe) => { ok: boolean; message: string };
  onCookRecipe?: (recipe: CookingRecipe) => { ok: boolean; message: string };
  onEnhanceItem: (item: Item) => { ok: boolean; success: boolean; message: string; newLevel: number };
  ownedMounts?: MountId[];
  activeMountId?: MountId | null;
  ownedPets?: PetId[];
  activePetId?: PetId | null;
  onBuyMount?: (id: MountId) => { ok: boolean; message: string };
  onBuyPet?: (id: PetId) => { ok: boolean; message: string };
  onSelectMount?: (id: MountId) => void;
  onSelectPet?: (id: PetId | null) => void;
}

const RARITY_STYLES: Record<string, { border: string; badge: string; label: string }> = {
  common: { border: 'border-stone-700/80', badge: 'text-stone-400', label: 'Biasa' },
  rare: { border: 'border-sky-500/60', badge: 'text-sky-400', label: 'Langka' },
  epic: { border: 'border-purple-500/70', badge: 'text-purple-400', label: 'Epik' },
  legendary: {
    border: 'border-amber-400/80 shadow-[0_0_20px_rgba(245,158,11,0.18)]',
    badge: 'text-amber-400',
    label: 'Legendaris',
  },
};

export const ShopModal: React.FC<ShopModalProps> = ({
  isOpen,
  initialShopId = 'blacksmith',
  playerGold,
  playerLevel,
  playerClass,
  inventory,
  unlockedBlueprints = STARTER_BLUEPRINTS,
  onClose,
  onBuyItem,
  onSellItem,
  onCraftWeapon,
  onCookRecipe,
  onEnhanceItem,
  ownedMounts = [],
  activeMountId = null,
  ownedPets = [],
  activePetId = null,
  onBuyMount,
  onBuyPet,
  onSelectMount,
  onSelectPet,
}) => {
  const [activeShopId, setActiveShopId] = useState<ShopId>(initialShopId);
  const [activeTab, setActiveTab] = useState<'buy' | 'sell' | 'craft' | 'enhance' | 'cook'>('buy');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'weapon' | 'armor' | 'accessory' | 'consumable' | 'material'
  >('all');
  const [craftRoleFilter, setCraftRoleFilter] = useState<'all' | 'knight' | 'mage' | 'rogue'>('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedEnhanceItemId, setSelectedEnhanceItemId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    if (initialShopId) {
      setActiveShopId(initialShopId);
      const targetShop = SHOPS[initialShopId];
      if (targetShop) {
        if ((activeTab === 'enhance' || activeTab === 'craft') && !targetShop.canEnhance) {
          setActiveTab('buy');
        } else if (activeTab === 'cook' && !targetShop.canCook) {
          setActiveTab('buy');
        }
      }
    }
  }, [initialShopId, isOpen]);

  const currentShop: ShopConfig = SHOPS[activeShopId] || SHOPS.blacksmith;

  const enhanceStoneCount = useMemo(
    () => countMaterialInInventory(inventory, 'mat_enhance_stone'),
    [inventory]
  );

  const filteredShopItems = useMemo(() => {
    return currentShop.items.filter((entry) => {
      if (categoryFilter === 'all') return true;
      if (categoryFilter === 'material') {
        return entry.item.type === 'material' || entry.item.type === 'blueprint';
      }
      return entry.item.type === categoryFilter;
    });
  }, [currentShop.items, categoryFilter]);

  const sortedRecipes = useMemo(() => {
    return WEAPON_RECIPES.filter((r) => {
      if (craftRoleFilter === 'all') return true;
      return r.weaponClass === craftRoleFilter;
    }).sort((a, b) => a.requiredLevel - b.requiredLevel);
  }, [craftRoleFilter]);

  const enhanceableItems = useMemo(() => {
    return inventory
      .filter((i) => i.type === 'weapon' || i.type === 'armor' || i.type === 'accessory')
      .sort((a, b) => {
        if (a.type === 'weapon' && b.type !== 'weapon') return -1;
        if (a.type !== 'weapon' && b.type === 'weapon') return 1;
        if (a.equipped && !b.equipped) return -1;
        if (!a.equipped && b.equipped) return 1;
        return (b.enhancementLevel || 0) - (a.enhancementLevel || 0);
      });
  }, [inventory]);

  const selectedEnhanceItem = useMemo(() => {
    if (!enhanceableItems.length) return null;
    if (selectedEnhanceItemId) {
      const found = enhanceableItems.find((i) => i.id === selectedEnhanceItemId);
      if (found) return found;
    }
    return enhanceableItems[0];
  }, [enhanceableItems, selectedEnhanceItemId]);

  if (!isOpen) return null;

  const showToast = (ok: boolean, text: string) => {
    setFeedbackBanner({ ok, text });
    setTimeout(() => setFeedbackBanner(null), 3500);
  };

  const getQty = (itemId: string) => quantities[itemId] || 1;
  const setQty = (itemId: string, val: number) => {
    setQuantities((prev) => ({ ...prev, [itemId]: Math.max(1, Math.min(20, val)) }));
  };

  const handleBuy = (entry: ShopItem) => {
    const qty = entry.item.type === 'blueprint' ? 1 : getQty(entry.item.id);
    const total = entry.price * qty;
    if (playerGold < total) return;
    soundManager.playChestOpen();
    onBuyItem(entry.item, total, qty);
    showToast(true, `Berhasil membeli ${qty}x ${entry.item.nameId}!`);
  };

  const handleSell = (item: Item) => {
    const sellPrice = Math.max(2, Math.floor((item.value || 10) * 0.6));
    soundManager.playChestOpen();
    onSellItem(item, sellPrice);
    showToast(true, `Menjual ${item.nameId} seharga +${sellPrice} Gold.`);
  };

  const handleForge = (recipe: WeaponRecipe) => {
    if (!onCraftWeapon) return;
    const res = onCraftWeapon(recipe);
    if (res.ok) {
      soundManager.playAnvilForge(false);
    } else {
      soundManager.playEnhanceFail();
    }
    showToast(res.ok, res.message);
  };

  const handleCook = (recipe: CookingRecipe) => {
    if (!onCookRecipe) return;
    const res = onCookRecipe(recipe);
    if (res.ok) {
      soundManager.playEatFood();
    } else {
      soundManager.playEnhanceFail();
    }
    showToast(res.ok, res.message);
  };

  const handleEnhance = () => {
    if (!selectedEnhanceItem) return;
    const res = onEnhanceItem(selectedEnhanceItem);
    if (res.ok && res.success) {
      soundManager.playAnvilForge(true);
    } else {
      soundManager.playEnhanceFail();
    }
    showToast(res.ok && res.success, res.message);
  };

  const enhancePlan = selectedEnhanceItem ? getEnhanceCost(selectedEnhanceItem) : null;
  const previewEnhancedStats =
    selectedEnhanceItem && enhancePlan && !enhancePlan.isMax
      ? computeEnhancedWeaponStats(selectedEnhanceItem, enhancePlan.nextLevel)
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/75 backdrop-blur-sm font-sans pointer-events-auto">
      <div className="game-modal-card relative w-full max-w-5xl max-h-[88vh] bg-stone-950 border-2 border-amber-500/50 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-stone-100 animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-stone-900 via-amber-950/50 to-stone-900 px-5 py-3.5 border-b border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-2xl shadow-inner">
              {currentShop.avatarIcon}
            </div>
            <div>
              <h2 className="text-base md:text-lg font-extrabold text-amber-300 tracking-wide">
                {currentShop.title}
              </h2>
              <p className="text-xs text-stone-300 font-medium">
                {currentShop.npcName} — {currentShop.npcRole}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-xl bg-stone-900/90 border border-cyan-500/40 flex items-center gap-1.5 text-xs font-bold text-cyan-300">
              <span>💎</span>
              <span>{enhanceStoneCount}</span>
            </div>
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-950/60 border border-amber-500/50 flex items-center gap-1.5 shadow-inner">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-amber-300 text-xs md:text-sm">
                {playerGold.toLocaleString()} Gold
              </span>
            </div>
            <button
              onClick={() => {
                soundManager.playMenuClick();
                onClose();
              }}
              className="p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Shop Switcher */}
        <div className="px-5 py-2 bg-stone-900/80 border-b border-stone-800/80 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-stone-400 font-semibold shrink-0 mr-1">Kunjungi Pedagang:</span>
          {(Object.keys(SHOPS) as ShopId[]).map((sId) => {
            const shop = SHOPS[sId];
            const isSelected = activeShopId === sId;
            return (
              <button
                key={sId}
                onClick={() => {
                  soundManager.playMenuClick();
                  setActiveShopId(sId);
                  if ((activeTab === 'enhance' || activeTab === 'craft') && !shop.canEnhance) {
                    setActiveTab('buy');
                  } else if (activeTab === 'cook' && !shop.canCook) {
                    setActiveTab('buy');
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl font-medium border transition cursor-pointer shrink-0 ${isSelected
                  ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow'
                  : 'bg-stone-900/80 hover:bg-stone-800 text-stone-300 border-stone-700/80'
                  }`}
              >
                <span>{shop.avatarIcon}</span>
                <span>{shop.npcName.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 bg-stone-950 border-b border-stone-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setActiveTab('buy')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer ${activeTab === 'buy'
                ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-stone-950 border-amber-300 shadow'
                : 'bg-stone-900 text-stone-400 hover:text-stone-200 border-stone-800'
                }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Beli Barang</span>
            </button>

            <button
              onClick={() => setActiveTab('sell')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer ${activeTab === 'sell'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400 shadow'
                : 'bg-stone-900 text-stone-400 hover:text-stone-200 border-stone-800'
                }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Jual ({inventory.length})</span>
            </button>

            {currentShop.canEnhance && (
              <>
                <button
                  onClick={() => setActiveTab('craft')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer ${activeTab === 'craft'
                    ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white border-orange-300 shadow'
                    : 'bg-stone-900 text-stone-400 hover:text-stone-200 border-stone-800'
                    }`}
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Tempa Senjata</span>
                </button>

                <button
                  onClick={() => setActiveTab('enhance')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer ${activeTab === 'enhance'
                    ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white border-cyan-300 shadow'
                    : 'bg-stone-900 text-stone-400 hover:text-stone-200 border-stone-800'
                    }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Enhance (+1..+15)</span>
                </button>
              </>
            )}

            {currentShop.canCook && (
              <button
                onClick={() => setActiveTab('cook')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs border transition cursor-pointer ${activeTab === 'cook'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-stone-950 border-amber-200 shadow'
                  : 'bg-stone-900 text-stone-400 hover:text-stone-200 border-stone-800'
                  }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>🍳 Masak / Racik</span>
              </button>
            )}
          </div>

          {activeTab === 'buy' && activeShopId !== 'stable' && (
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'weapon', label: 'Senjata' },
                  { id: 'armor', label: 'Zirah' },
                  { id: 'consumable', label: 'Ramuan' },
                  { id: 'material', label: 'Bahan & Resep' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer shrink-0 ${categoryFilter === cat.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
                    }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'craft' && (
            <div className="flex items-center gap-1 text-[11px]">
              {(
                [
                  { id: 'all', label: 'Semua Role' },
                  { id: 'knight', label: 'Knight' },
                  { id: 'mage', label: 'Mage' },
                  { id: 'rogue', label: 'Assassin' },
                ] as const
              ).map((rf) => (
                <button
                  key={rf.id}
                  onClick={() => setCraftRoleFilter(rf.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${craftRoleFilter === rf.id
                    ? 'bg-orange-500/25 text-orange-200 border border-orange-400/50'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
                    }`}
                >
                  {rf.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Feedback Toast */}
        {feedbackBanner && (
          <div
            className={`mx-5 mt-3 px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${feedbackBanner.ok
              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
              : 'bg-amber-950/70 border-amber-500/50 text-amber-200'
              }`}
          >
            <span>{feedbackBanner.ok ? '✅' : '⚠️'}</span>
            <span>{feedbackBanner.text}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* BUY TAB (or STABLE MASTER MOUNT & PET SHOP) */}
          {activeTab === 'buy' && activeShopId === 'stable' ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 mb-2.5 flex items-center gap-1.5">
                  <span>🐎</span> Tunggangan (Tekan [V] untuk Naik/Turun)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {MOUNT_LIST.map((m) => {
                    const owned = ownedMounts.includes(m.id);
                    const isActive = activeMountId === m.id;
                    const canAfford = playerGold >= m.price;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col justify-between p-4 rounded-2xl bg-stone-900/90 border ${
                          isActive
                            ? 'border-amber-400/80 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                            : 'border-stone-700/80'
                        }`}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-xl bg-amber-950/50 border border-amber-500/40 flex items-center justify-center text-2xl shrink-0">
                              {m.icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-stone-100">{m.nameId}</h4>
                              <div className="text-[11px] font-semibold text-emerald-300 mt-0.5">{m.bonusBadgeId}</div>
                            </div>
                          </div>
                          <p className="text-xs text-stone-400 mt-2">{m.descId}</p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                          {owned ? (
                            <span className="text-xs font-bold text-emerald-400">✓ Sudah Dimiliki</span>
                          ) : (
                            <span className="text-amber-300 font-bold text-xs flex items-center gap-1">
                              <Coins className="w-3.5 h-3.5" />
                              {m.price.toLocaleString('id-ID')} Gold
                            </span>
                          )}
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playMenuClick();
                                onSelectMount?.(m.id);
                                setFeedbackBanner({ ok: true, text: `${m.icon} ${m.nameId} dipasang sebagai tunggangan aktif!` });
                              }}
                              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                                isActive
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                              }`}
                            >
                              {isActive ? '✓ Sedang Dipakai' : 'Gunakan'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => {
                                const res = onBuyMount?.(m.id);
                                if (res) setFeedbackBanner(res);
                              }}
                              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                                canAfford
                                  ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-stone-950'
                                  : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              Beli Tunggangan
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300 mb-2.5 flex items-center gap-1.5">
                  <span>🐾</span> Peliharaan Pendamping (Bonus Pasif Aktif)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {PET_LIST.map((p) => {
                    const owned = ownedPets.includes(p.id);
                    const isActive = activePetId === p.id;
                    const canAfford = playerGold >= p.price;
                    return (
                      <div
                        key={p.id}
                        className={`flex flex-col justify-between p-4 rounded-2xl bg-stone-900/90 border ${
                          isActive
                            ? 'border-cyan-400/80 shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                            : 'border-stone-700/80'
                        }`}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-xl bg-cyan-950/50 border border-cyan-500/40 flex items-center justify-center text-2xl shrink-0">
                              {p.icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-stone-100">{p.nameId}</h4>
                              <div className="text-[11px] font-semibold text-cyan-300 mt-0.5">{p.passiveBadgeId}</div>
                            </div>
                          </div>
                          <p className="text-xs text-stone-400 mt-2">{p.descId}</p>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                          {owned ? (
                            <span className="text-xs font-bold text-emerald-400">✓ Sudah Dimiliki</span>
                          ) : (
                            <span className="text-amber-300 font-bold text-xs flex items-center gap-1">
                              <Coins className="w-3.5 h-3.5" />
                              {p.price.toLocaleString('id-ID')} Gold
                            </span>
                          )}
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playMenuClick();
                                onSelectPet?.(isActive ? null : p.id);
                                setFeedbackBanner({
                                  ok: true,
                                  text: isActive ? `${p.nameId} diistirahatkan.` : `${p.icon} ${p.nameId} kini menemanimu!`,
                                });
                              }}
                              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                                isActive
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 hover:bg-stone-800'
                                  : 'bg-cyan-500 hover:bg-cyan-400 text-stone-950'
                              }`}
                            >
                              {isActive ? '✓ Aktif (Lepas)' : 'Panggil Pet'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => {
                                const res = onBuyPet?.(p.id);
                                if (res) setFeedbackBanner(res);
                              }}
                              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                                canAfford
                                  ? 'bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-stone-950'
                                  : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              Adopsi Pet
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : activeTab === 'buy' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredShopItems.length === 0 ? (
                <div className="col-span-full py-12 text-center text-stone-500 text-sm">
                  Tidak ada barang di kategori ini.
                </div>
              ) : (
                filteredShopItems.map((entry) => {
                  const it = entry.item;
                  const rStyle = RARITY_STYLES[it.rarity] || RARITY_STYLES.common;
                  const qty = it.type === 'blueprint' ? 1 : getQty(it.id);
                  const total = entry.price * qty;
                  const canAfford = playerGold >= total;
                  const reqLvl = it.requiredLevel ?? entry.requiredLevel ?? 1;
                  const isBlueprint = it.type === 'blueprint';
                  const alreadyUnlocked =
                    isBlueprint && it.blueprintId && unlockedBlueprints.includes(it.blueprintId);
                  const isClassMatched =
                    !entry.forClass || entry.forClass === 'all' || entry.forClass === playerClass;

                  return (
                    <div
                      key={it.id}
                      className={`flex flex-col justify-between p-4 rounded-2xl bg-stone-900/90 border ${rStyle.border}`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-stone-800/90 border border-stone-700/80 flex items-center justify-center text-2xl shrink-0">
                              {it.icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-stone-100 leading-tight">{it.nameId}</h4>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className={`text-[10px] font-bold uppercase ${rStyle.badge}`}>
                                  {rStyle.label}
                                </span>
                                {reqLvl > 1 && (
                                  <span
                                    className={`text-[10px] px-1.5 rounded ${playerLevel >= reqLvl
                                      ? 'bg-stone-800 text-amber-300'
                                      : 'bg-red-950/60 text-red-400'
                                      }`}
                                  >
                                    Lv.{reqLvl}+
                                  </span>
                                )}
                                {!isClassMatched && (
                                  <span className="text-[10px] px-1.5 rounded bg-red-950/50 text-red-300">
                                    Role Lain
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {entry.tag && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold shrink-0">
                              {entry.tag}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-400 mt-2">{it.descriptionId}</p>

                        {it.stats && (
                          <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                            {it.stats.attack ? <span className="text-red-400">ATK +{it.stats.attack}</span> : null}
                            {it.stats.defense ? <span className="text-sky-400">DEF +{it.stats.defense}</span> : null}
                            {it.stats.hp ? <span className="text-emerald-400">HP +{it.stats.hp}</span> : null}
                            {it.stats.mp ? <span className="text-indigo-400">MP +{it.stats.mp}</span> : null}
                            {it.stats.speed ? <span className="text-cyan-400">SPD +{it.stats.speed}</span> : null}
                          </div>
                        )}
                        {it.passiveEffect && (
                          <div className="mt-1.5 text-[11px] text-amber-300 bg-amber-950/35 border border-amber-500/25 rounded px-2 py-0.5">
                            ✨ {it.passiveEffect.labelId}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-amber-300 font-bold text-xs flex items-center gap-1">
                            <Coins className="w-3.5 h-3.5" />
                            {total.toLocaleString()} Gold
                          </span>
                          {(it.type === 'consumable' || it.type === 'material') && (
                            <div className="flex items-center bg-stone-950 rounded-lg border border-stone-700 overflow-hidden">
                              <button
                                onClick={() => setQty(it.id, qty - 1)}
                                className="px-2 py-0.5 text-stone-300 hover:bg-stone-800 cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-2 text-xs font-bold">{qty}</span>
                              <button
                                onClick={() => setQty(it.id, qty + 1)}
                                className="px-2 py-0.5 text-stone-300 hover:bg-stone-800 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>

                        {alreadyUnlocked ? (
                          <span className="px-3 py-1.5 rounded-xl bg-stone-800 text-emerald-400 text-xs font-bold border border-emerald-500/30">
                            ✓ Terbuka
                          </span>
                        ) : (
                          <button
                            disabled={!canAfford}
                            onClick={() => handleBuy(entry)}
                            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                          >
                            {canAfford ? (isBlueprint ? 'Buka Resep' : 'Beli') : 'Gold Kurang'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* SELL TAB */}
          {activeTab === 'sell' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inventory.length === 0 ? (
                <div className="col-span-full py-12 text-center text-stone-500 text-sm">Tas kosong.</div>
              ) : (
                inventory.map((it) => {
                  const sellPrice = Math.max(2, Math.floor((it.value || 10) * 0.6));
                  const enhLv = it.enhancementLevel || 0;
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl shrink-0">{it.icon}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-stone-100 truncate">
                            {it.nameId}{' '}
                            {enhLv > 0 && <span className="text-amber-300">+{enhLv}</span>}
                            {(it.quantity || 1) > 1 && (
                              <span className="text-stone-400 ml-1">x{it.quantity}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            Harga Jual: <span className="text-emerald-400 font-bold">+{sellPrice} Gold</span>
                          </div>
                        </div>
                      </div>
                      {it.equipped ? (
                        <span className="text-[11px] px-2.5 py-1 rounded-lg bg-stone-800 text-stone-400 font-semibold shrink-0">
                          Dipakai
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSell(it)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer shrink-0"
                        >
                          Jual
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* CRAFT TAB */}
          {activeTab === 'craft' && currentShop.canEnhance && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-orange-950/50 to-amber-950/30 border border-orange-500/35 text-xs text-orange-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Anvil className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>
                    Tempa senjata tingkat lanjut menggunakan Material Monster & Cetak Biru!
                  </span>
                </div>
                <span className="text-stone-300 shrink-0">
                  Resep Terbuka: <strong className="text-amber-300">{unlockedBlueprints.length}</strong> /{' '}
                  {WEAPON_RECIPES.length}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {sortedRecipes.map((recipe) => {
                  const weapon = WEAPON_CATALOG[recipe.resultItemId];
                  if (!weapon) return null;
                  const rStyle = RARITY_STYLES[weapon.rarity] || RARITY_STYLES.rare;
                  const blueprintUnlocked =
                    !recipe.requiresBlueprintUnlock || unlockedBlueprints.includes(recipe.blueprintId);
                  const hasAllMats = recipe.materials.every(
                    (req) => countMaterialInInventory(inventory, req.itemId) >= req.count
                  );
                  const canAffordGold = playerGold >= recipe.goldCost;
                  const canCraft = blueprintUnlocked && hasAllMats && canAffordGold;
                  const roleLabel =
                    recipe.weaponClass === 'knight'
                      ? 'Knight'
                      : recipe.weaponClass === 'mage'
                        ? 'Mage'
                        : recipe.weaponSlot === 'bow'
                          ? 'Assassin • Busur'
                          : 'Assassin • Belati';

                  return (
                    <div
                      key={recipe.recipeId}
                      className={`p-4 rounded-2xl bg-stone-900/90 border ${rStyle.border} flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-stone-800 border border-stone-700 flex items-center justify-center text-2xl">
                              {weapon.icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-amber-100">{weapon.nameId}</h4>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10px]">
                                <span className={`font-bold uppercase ${rStyle.badge}`}>{rStyle.label}</span>
                                <span className="px-1.5 rounded bg-stone-800 text-stone-300 font-semibold">
                                  {roleLabel}
                                </span>
                                <span className="px-1.5 rounded bg-amber-950/60 text-amber-300 font-bold">
                                  Lv.{recipe.requiredLevel}+
                                </span>
                                {weapon.setId && (
                                  <span className="px-1.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 font-semibold">
                                    Set Bonus
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {blueprintUnlocked ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold flex items-center gap-1 shrink-0">
                              <Check className="w-3 h-3" /> Resep Siap
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-950/60 text-red-300 border border-red-500/40 font-bold flex items-center gap-1 shrink-0">
                              <Lock className="w-3 h-3" /> Resep Terkunci
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                          {weapon.stats?.attack ? (
                            <span className="text-red-400">ATK +{weapon.stats.attack}</span>
                          ) : null}
                          {weapon.stats?.defense ? (
                            <span className="text-sky-400">DEF +{weapon.stats.defense}</span>
                          ) : null}
                          {weapon.stats?.hp ? <span className="text-emerald-400">HP +{weapon.stats.hp}</span> : null}
                          {weapon.stats?.mp ? <span className="text-indigo-400">MP +{weapon.stats.mp}</span> : null}
                          {weapon.stats?.speed ? (
                            <span className="text-cyan-400">SPD +{weapon.stats.speed}</span>
                          ) : null}
                        </div>

                        {weapon.passiveEffect && (
                          <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/25 rounded px-2 py-1">
                            ✨ {weapon.passiveEffect.labelId}
                          </div>
                        )}

                        {/* Materials Checklist */}
                        <div className="pt-1 space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Bahan yang Dibutuhkan:
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {recipe.materials.map((req) => {
                              const matDef = MATERIAL_CATALOG[req.itemId];
                              const owned = countMaterialInInventory(inventory, req.itemId);
                              const ok = owned >= req.count;
                              return (
                                <div
                                  key={req.itemId}
                                  className={`px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-1 ${ok
                                    ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                                    : 'bg-stone-950/70 border-red-500/30 text-stone-300'
                                    }`}
                                >
                                  <span className="truncate">
                                    {matDef?.icon || '📦'} {matDef?.nameId || req.itemId}
                                  </span>
                                  <span className={`font-black shrink-0 ${ok ? 'text-emerald-400' : 'text-red-400'}`}>
                                    {owned}/{req.count}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {!blueprintUnlocked && (
                          <p className="text-[10px] text-amber-300/90 italic">
                            💡 Sumber Resep: {recipe.sourceHintId} (atau beli di Tab Beli → Bahan & Resep)
                          </p>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold flex items-center gap-1 ${canAffordGold ? 'text-amber-300' : 'text-red-400'
                            }`}
                        >
                          <Coins className="w-3.5 h-3.5" /> {recipe.goldCost.toLocaleString()} Gold
                        </span>

                        <button
                          disabled={!canCraft}
                          onClick={() => handleForge(recipe)}
                          className={`px-4 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer ${canCraft
                            ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-stone-950 shadow'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                            }`}
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          <span>{blueprintUnlocked ? 'Tempa Senjata' : 'Butuh Resep'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ENHANCE TAB (+1..+15) */}
          {activeTab === 'enhance' && currentShop.canEnhance && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Item Picker */}
              <div className="lg:col-span-5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Pilih Senjata / Perlengkapan
                </div>
                {enhanceableItems.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-500">
                    Tidak ada senjata atau perlengkapan di tas.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {enhanceableItems.map((it) => {
                      const isSelected = selectedEnhanceItem?.id === it.id;
                      const lv = it.enhancementLevel || 0;
                      const slotTag =
                        it.type === 'weapon'
                          ? inferWeaponClassAndSlot(it).weaponSlot === 'bow'
                            ? 'Busur'
                            : inferWeaponClassAndSlot(it).weaponSlot === 'dagger'
                              ? 'Belati'
                              : 'Utama'
                          : it.type === 'armor'
                            ? 'Zirah'
                            : 'Cincin';
                      return (
                        <button
                          key={it.id}
                          onClick={() => setSelectedEnhanceItemId(it.id)}
                          className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${isSelected
                            ? 'bg-cyan-950/50 border-cyan-400 shadow'
                            : 'bg-stone-900/80 border-stone-800 hover:bg-stone-800'
                            }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl shrink-0">{it.icon}</span>
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-stone-100 truncate">
                                {it.nameId} {lv > 0 && <span className="text-amber-300">+{lv}</span>}
                              </div>
                              <div className="text-[10px] text-stone-400 flex items-center gap-2">
                                <span>{slotTag}</span>
                                {it.stats?.attack ? <span className="text-red-400">ATK +{it.stats.attack}</span> : null}
                                {it.equipped && <span className="text-emerald-400 font-bold">• Dipakai</span>}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-stone-950 border border-stone-700 text-amber-300 font-bold shrink-0">
                            +{lv}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail & Enhance Action */}
              <div className="lg:col-span-7">
                {selectedEnhanceItem && enhancePlan ? (
                  <div className="p-5 rounded-2xl bg-gradient-to-b from-stone-900 to-stone-950 border border-cyan-500/40 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-stone-800 border border-cyan-500/40 flex items-center justify-center text-2xl">
                          {selectedEnhanceItem.icon}
                        </div>
                        <div>
                          <h4 className="font-black text-base text-amber-200">{selectedEnhanceItem.nameId}</h4>
                          <p className="text-xs text-stone-400">
                            Level Tempa: <strong className="text-amber-300">+{enhancePlan.currentLevel}</strong> / +
                            {MAX_ENHANCE_LEVEL}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-stone-400 uppercase font-bold">Peluang Sukses</div>
                        <div
                          className={`text-lg font-black ${enhancePlan.successRate >= 1
                            ? 'text-emerald-400'
                            : enhancePlan.successRate >= 0.8
                              ? 'text-sky-400'
                              : enhancePlan.successRate >= 0.6
                                ? 'text-amber-400'
                                : 'text-orange-400'
                            }`}
                        >
                          {Math.round(enhancePlan.successRate * 100)}%
                        </div>
                      </div>
                    </div>

                    {enhancePlan.isMax ? (
                      <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-400/50 text-center text-sm font-bold text-amber-200">
                        ✨ Senjata ini telah mencapai batas maksimal (+15) dengan Aura Mitik Penuh!
                      </div>
                    ) : (
                      <>
                        {/* Stat Preview */}
                        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-stone-950/90 border border-stone-800 text-xs">
                          <div>
                            <div className="text-[10px] text-stone-400 uppercase font-bold mb-1">Sekarang (+{enhancePlan.currentLevel})</div>
                            <div className="space-y-0.5 font-semibold">
                              {selectedEnhanceItem.stats?.attack ? (
                                <div className="text-stone-200">ATK: +{selectedEnhanceItem.stats.attack}</div>
                              ) : null}
                              {selectedEnhanceItem.stats?.defense ? (
                                <div className="text-stone-300">DEF: +{selectedEnhanceItem.stats.defense}</div>
                              ) : null}
                              {selectedEnhanceItem.stats?.hp ? (
                                <div className="text-stone-300">HP: +{selectedEnhanceItem.stats.hp}</div>
                              ) : null}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-cyan-400 uppercase font-bold mb-1">
                              Setelah Berhasil (+{enhancePlan.nextLevel})
                            </div>
                            <div className="space-y-0.5 font-bold">
                              {previewEnhancedStats?.attack ? (
                                <div className="text-emerald-400">ATK: +{previewEnhancedStats.attack} (+8% base)</div>
                              ) : null}
                              {previewEnhancedStats?.defense ? (
                                <div className="text-sky-300">DEF: +{previewEnhancedStats.defense}</div>
                              ) : null}
                              {previewEnhancedStats?.hp ? (
                                <div className="text-emerald-300">HP: +{previewEnhancedStats.hp}</div>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Aura Progression Info */}
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`px-2.5 py-1 rounded-lg border ${enhancePlan.nextLevel >= 7
                              ? 'bg-cyan-950/50 border-cyan-400/50 text-cyan-200 font-bold'
                              : 'bg-stone-900 border-stone-800 text-stone-400'
                              }`}
                          >
                            +7 s.d. +11: Aura Kilau Senjata 3D
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg border ${enhancePlan.nextLevel >= 12
                              ? 'bg-amber-950/60 border-amber-400/60 text-amber-200 font-bold'
                              : 'bg-stone-900 border-stone-800 text-stone-400'
                              }`}
                          >
                            +12 s.d. +15: Cincin Energi Mitik Bercahaya!
                          </span>
                        </div>

                        {/* Safe Fail Guarantee */}
                        <div className="px-3 py-2 rounded-xl bg-emerald-950/35 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-center gap-2">
                          <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>
                            <strong>Sistem Enhance Aman:</strong> Kegagalan hanya menghabiskan Batu Tempa & Gold —{' '}
                            <strong>senjata tidak pernah hancur atau turun level (+)</strong>.
                          </span>
                        </div>

                        {/* Costs & Action */}
                        <div className="pt-2 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 text-xs font-bold">
                            <span
                              className={`flex items-center gap-1 ${enhanceStoneCount >= enhancePlan.stones ? 'text-cyan-300' : 'text-red-400'
                                }`}
                            >
                              💎 {enhancePlan.stones} Batu Tempa
                            </span>
                            <span
                              className={`flex items-center gap-1 ${playerGold >= enhancePlan.gold ? 'text-amber-300' : 'text-red-400'
                                }`}
                            >
                              🪙 {enhancePlan.gold.toLocaleString()} Gold
                            </span>
                          </div>

                          <button
                            disabled={
                              enhanceStoneCount < enhancePlan.stones || playerGold < enhancePlan.gold
                            }
                            onClick={handleEnhance}
                            className={`px-5 py-2 rounded-xl font-black text-xs transition flex items-center gap-1.5 cursor-pointer ${enhanceStoneCount >= enhancePlan.stones && playerGold >= enhancePlan.gold
                              ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-lg'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                          >
                            <Sword className="w-3.5 h-3.5" />
                            <span>✨ Enhance (+{enhancePlan.nextLevel})</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="p-8 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-400">
                    Pilih senjata di panel sebelah kiri untuk mulai menempa kekuatan!
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COOK / BREW TAB */}
          {activeTab === 'cook' && currentShop.canCook && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-950/60 to-orange-950/40 border border-amber-500/40 text-xs text-amber-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>
                    Olahan Dapur Tavern & Racikan Herbal: buat makanan buff (10–15 mnt), minuman regen, & eliksir dari bahan dasar!
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {COOKING_RECIPES.map((recipe) => {
                  const resultItem = CONSUMABLE_CATALOG[recipe.resultItemId];
                  if (!resultItem) return null;
                  const rStyle = RARITY_STYLES[resultItem.rarity] || RARITY_STYLES.common;
                  const hasAllIngs = recipe.ingredients.every(
                    (req) => countMaterialInInventory(inventory, req.itemId) >= req.count
                  );
                  const canAfford = playerGold >= recipe.goldCost;
                  const canCook = hasAllIngs && canAfford;
                  const pillarBadge =
                    recipe.category === 'food'
                      ? '🍖 Makanan Buff'
                      : recipe.category === 'drink'
                        ? '🍺 Minuman Regen'
                        : '⚗️ Eliksir / Potion';

                  return (
                    <div
                      key={recipe.recipeId}
                      className={`p-4 rounded-2xl bg-stone-900/90 border ${rStyle.border} flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-stone-800 border border-stone-700 flex items-center justify-center text-2xl shrink-0">
                              {resultItem.icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-sm text-amber-100">
                                {resultItem.nameId}{' '}
                                {recipe.outputCount > 1 && (
                                  <span className="text-emerald-400 font-black">x{recipe.outputCount}</span>
                                )}
                              </h4>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                                <span className={`font-bold uppercase ${rStyle.badge}`}>{rStyle.label}</span>
                                <span className="px-1.5 rounded bg-stone-800 text-amber-300 font-semibold">
                                  {pillarBadge}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-stone-300">{resultItem.descriptionId}</p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {recipe.ingredients.map((req) => {
                            const ing = COOKING_INGREDIENTS[req.itemId] || MATERIAL_CATALOG[req.itemId];
                            const owned = countMaterialInInventory(inventory, req.itemId);
                            const ok = owned >= req.count;
                            return (
                              <div
                                key={req.itemId}
                                className={`px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-1 ${
                                  ok
                                    ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                                    : 'bg-stone-950/70 border-red-500/30 text-stone-300'
                                }`}
                              >
                                <span className="truncate">
                                  {ing?.icon || '🧺'} {ing?.nameId || req.itemId}
                                </span>
                                <span className={`font-black shrink-0 ${ok ? 'text-emerald-400' : 'text-red-400'}`}>
                                  {owned}/{req.count}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold flex items-center gap-1 ${canAfford ? 'text-amber-300' : 'text-red-400'}`}>
                          <Coins className="w-3.5 h-3.5" /> {recipe.goldCost} Gold
                        </span>
                        <button
                          disabled={!canCook}
                          onClick={() => handleCook(recipe)}
                          className={`px-4 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer ${
                            canCook
                              ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 shadow'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>Masak / Racik</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
