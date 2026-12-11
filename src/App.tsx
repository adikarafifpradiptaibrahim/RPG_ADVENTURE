import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Smartphone, Sparkles, Maximize2, Anchor, Ship, X } from 'lucide-react';
import { GameEngine } from './game/3d/gameEngine';
import { InteriorRoomInfoPayload } from './game/3d/interiorSystem';
import { HUD } from './components/HUD';
import { InventoryModal } from './components/InventoryModal';
import { StatsModal } from './components/StatsModal';
import { QuestModal } from './components/QuestModal';
import { DialogueModal } from './components/DialogueModal';
import { HelpModal } from './components/HelpModal';
import { GuildModal } from './components/GuildModal';
import { WorldMapModal } from './components/WorldMapModal';
import { ShopModal } from './components/ShopModal';
import { MainMenu, MultiplayerStartOptions, SaveSlotData } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { LoadingScreen } from './components/LoadingScreen';
import { GraphicsSettingsModal } from './components/GraphicsSettingsModal';
import { MultiplayerChat } from './components/MultiplayerChat';
import { VirtualJoystick } from './components/TouchControls';
import { CameraControls } from './components/CameraControls';
import { soundManager } from './game/audio';
import { preloadAllGameAssets } from './game/storage/assetPreloader';
import { multiplayerClient, RemotePlayerData, ChatMessage } from './game/multiplayer';
import { GraphicsSettings, loadGraphicsSettings } from './game/graphicsSettings';
import { getSavedControlMode } from './components/VirtualJoystick';
import {
  ActiveGuildContract,
  BoatHudState,
  CharacterClass,
  DialogueNode,
  DockShopState,
  FloatingText,
  GenderType,
  GuildContractDef,
  Item,
  MapMarker,
  MountHudState,
  MountId,
  PetId,
  PlayerStats,
  Quest,
  QuickSlotsTuple,
  RegionInfo,
  SkillSlotKey,
  SubclassId,
  WeatherCondition,
  WeatherHudState,
} from './types/game';
import { MOUNT_CATALOG, PET_CATALOG } from './game/3d/mountPetSystem';
import {
  GUILD_RANKS,
  advanceGuildContractProgress,
  createActiveContract,
  rankFromGuildPoints,
  rollBoardContracts,
} from './game/guildSystem';
import {
  CHARACTER_SKINS,
  getAllSkinIds,
  getSkinById,
  isGlobalUnlockAllSkinsEnabled,
  isSkinCompatibleWith,
  isSkinUnlockedFor,
  resolveCompatibleSkinId,
  setGlobalUnlockAllSkinsEnabled,
} from './game/skinData';
import {
  MAX_LEVEL,
  SUBCLASS_DEFINITIONS,
  SUBCLASS_UNLOCK_LEVEL,
  createInitialPlayerStats,
  sanitizePlayerStats,
  grantPlayerExp,
  recalculateStatsForLevel,
  computeGearRecalculatedStats,
} from './game/player';
import { MAX_SKILL_UPGRADE_LEVEL } from './game/skillCooldownManager';
import { DIALOGUES, INITIAL_ITEMS, INITIAL_QUESTS } from './game/data';
import {
  ALL_BLUEPRINT_IDS,
  MATERIAL_CATALOG,
  WeaponRecipe,
  addItemToInventory,
  applyEnhanceAttempt,
  buildWeaponInstance,
  canEquipItem,
  consumeMaterialsFromInventory,
  getEnhanceCost,
  getStarterItemsForClass,
  inferWeaponClassAndSlot,
  migrateLegacyInventory,
} from './game/craftingSystem';
import {
  CONSUMABLE_CATALOG,
  COOKING_INGREDIENTS,
  CookingRecipe,
  autoAssignQuickSlots,
  resolveConsumableCanonicalId,
  resolveConsumableItem,
  sharedConsumableBuffManager,
} from './game/consumableSystem';
import { QUEST_REGISTRY, toQuestModel } from './game/data/questRegistry';
import { resolveDialogueNodeForNpc } from './game/data/npcs';
import { REGIONS } from './game/mapData';
import { ShopId } from './game/shopData';
import {
  getGuestSaveData,
  saveRoleProgress,
  getRoleSave,
  getDeviceSettings,
  updateDeviceSettings,
  applyDeviceSettings,
  resetAllGuestData,
  RoleSaveData,
  EldoriaGuestSaveData,
} from './game/storage/guestSaveManager';
import { AuthModal } from './components/AuthModal';
import {
  cloudSyncManager,
  MigrationDialogData,
} from './game/storage/cloudSyncManager';
import {
  DevTestingSettings,
  getDevTestingSettings,
  getEffectiveDevTestingSettings,
  subscribeDevTestingSettings,
  updateDevTestingSettings,
} from './game/storage/devTestingManager';
import { DevDebugOverlay } from './components/DevDebugOverlay';
import { DevTeleportPreset } from './components/DeveloperSettingsSection';
import { useMobileViewport } from './game/utils/mobileViewport';

export default function App() {
  const { isMobileUi, isMobileLandscape } = useMobileViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Cloud Auth & Migration State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [migrationDialogData, setMigrationDialogData] = useState<MigrationDialogData | null>(null);

  // Game Start & Mode State
  const [hasStarted, setHasStarted] = useState(false);
  const [gameMode, setGameMode] = useState<'singleplayer' | 'multiplayer'>('singleplayer');
  const [characterClass, setCharacterClass] = useState<CharacterClass>('warrior');
  const [previewRole, setPreviewRole] = useState<'warrior' | 'mage' | 'rogue'>('warrior');
  const [previewGender, setPreviewGender] = useState<GenderType>('male');
  const [multiplayerConfig, setMultiplayerConfig] = useState<MultiplayerStartOptions | null>(null);
  const [multiplayerPlayers, setMultiplayerPlayers] = useState<Record<string, RemotePlayerData>>({});
  const [multiplayerMessages, setMultiplayerMessages] = useState<ChatMessage[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Player Stats State
  const [stats, setStats] = useState<PlayerStats>(() => createInitialPlayerStats('warrior'));

  const statsRef = useRef(stats);
  statsRef.current = stats;
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;

  // Items, Quick-Slots & Quests
  const [inventory, setInventory] = useState<Item[]>(INITIAL_ITEMS);
  const [quickSlots, setQuickSlots] = useState<QuickSlotsTuple>([
    'potion_hp_small',
    'food_astraea_wheat_bread',
    'potion_mp_small',
  ]);
  const quickSlotsRef = useRef<QuickSlotsTuple>(quickSlots);
  quickSlotsRef.current = quickSlots;
  const [quests, setQuests] = useState<Quest[]>(INITIAL_QUESTS);

  // Modals & UI States
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isQuestsOpen, setIsQuestsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [shopState, setShopState] = useState<{
    isOpen: boolean;
    shopId: ShopId;
  }>({
    isOpen: false,
    shopId: 'blacksmith',
  });
  const [dialogueState, setDialogueState] = useState<{
    isOpen: boolean;
    node: DialogueNode | null;
  }>({
    isOpen: false,
    node: null,
  });

  // Regional Checkpoints & Waypoint Teleportation State
  const [unlockedCheckpoints, setUnlockedCheckpoints] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('eldoria_unlocked_checkpoints');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { }
    return ['wp_village'];
  });

  // Spectator Mode State & Cinematic UI Toggle
  const [isSpectatorMode, setIsSpectatorMode] = useState(false);
  const [spectatorSpeed, setSpectatorSpeed] = useState(22);
  const [isUIVisible, setIsUIVisible] = useState(true);
  const lastSettlementIdRef = useRef<string>((() => {
    try {
      const saved = localStorage.getItem('eldoria_last_visited_town');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.id === 'string') return parsed.id;
      }
    } catch { }
    return 'town_sanctuary';
  })());
  const [interiorFading, setInteriorFading] = useState(false);
  const [interiorPortal, setInteriorPortal] = useState<{ label: string; kind: 'enter' | 'exit' | 'floor'; promptText: string } | null>(null);
  const [interiorRoomInfo, setInteriorRoomInfo] = useState<InteriorRoomInfoPayload | null>(null);

  // World Map & Minimap Live Position State
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0, z: 4, rotationY: 0 });
  const [currentRegion, setCurrentRegion] = useState<RegionInfo>(REGIONS[0]);
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;
  const questsRef = useRef(quests);
  questsRef.current = quests;
  const playerPosRef = useRef(playerPos);
  playerPosRef.current = playerPos;
  const currentRegionRef = useRef(currentRegion);
  currentRegionRef.current = currentRegion;
  const playTimeRef = useRef(0);
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const [hunterWeaponMode, setHunterWeaponMode] = useState<'dagger' | 'bow'>('dagger');
  const [isWeaponDrawn, setIsWeaponDrawn] = useState<boolean>(false);
  const [castingState, setCastingState] = useState<{ isCasting: boolean; progress: number; text: string } | null>(null);
  const [isGlacialAiming, setIsGlacialAiming] = useState(false);
  const [glacialTarget, setGlacialTarget] = useState<{ name: string; hp: number; maxHp: number; isBoss?: boolean } | null>(null);
  const [isBowAiming, setIsBowAiming] = useState(false);
  const [isArrowVolleyAiming, setIsArrowVolleyAiming] = useState(false);
  const [bowChargeRatio, setBowChargeRatio] = useState(0);

  // Pause Menu State
  const [isPauseMenuOpen, setIsPauseMenuOpen] = useState(false);

  // Loading Screen & Shader Precompilation State
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingGameplay, setIsLoadingGameplay] = useState(false);
  const [isLoadingFadeOut, setIsLoadingFadeOut] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('Memeriksa Data Game Lokal...');
  const [initialLoadProgress, setInitialLoadProgress] = useState<number | undefined>(0);
  const [initialLoadSubMessage, setInitialLoadSubMessage] = useState<string | undefined>(undefined);

  // Graphics Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() => loadGraphicsSettings());
  const [isStealthActive, setIsStealthActive] = useState(false);

  // Local-Only Developer & Testing Mode State (Always defaults to OFF / false)
  const [devTesting, setDevTesting] = useState<DevTestingSettings>(() => getEffectiveDevTestingSettings());
  useEffect(() => {
    setDevTesting(getEffectiveDevTestingSettings());
    return subscribeDevTestingSettings(() => {
      setDevTesting(getEffectiveDevTestingSettings());
    });
  }, []);

  // Touch Controls State (Default OFF on PC, ON on Mobile/Touchscreen)
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('eldoria_touch_controls');
      if (saved !== null) {
        return saved === 'true';
      }
      if (typeof window !== 'undefined') {
        return (
          'ontouchstart' in window ||
          navigator.maxTouchPoints > 0 ||
          window.matchMedia('(pointer: coarse)').matches
        );
      }
    } catch { }
    return false;
  });

  const handleToggleTouchControls = () => {
    setShowTouchControls((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('eldoria_touch_controls', String(next));
      } catch { }
      updateDeviceSettings({
        controls: {
          touchControlMode: getSavedControlMode(),
          showTouchControls: next,
        },
      });
      return next;
    });
  };

  // Apply saved device settings on launch & keep Main Menu <-> In-Game settings 100% synchronized
  useEffect(() => {
    const syncFromStore = () => {
      const devSettings = getDeviceSettings();
      applyDeviceSettings(devSettings);
      if (devSettings.graphics) {
        setGraphicsSettings(devSettings.graphics);
        engineRef.current?.applyGraphicsSettings(devSettings.graphics);
      }
      if (typeof devSettings.controls?.showTouchControls === 'boolean') {
        setShowTouchControls(devSettings.controls.showTouchControls);
      }
      if (devSettings.audio && typeof devSettings.audio.isMuted === 'boolean') {
        setIsMuted(devSettings.audio.isMuted);
      }
    };

    syncFromStore();
    window.addEventListener('eldoria_guest_save_changed', syncFromStore);
    return () => window.removeEventListener('eldoria_guest_save_changed', syncFromStore);
  }, []);

  // Helper: Request Landscape Screen Orientation Lock (Paksa Landscape pada HP)
  const lockLandscapeOrientation = useCallback(async () => {
    try {
      if (screen?.orientation && 'lock' in screen.orientation) {
        await (screen.orientation as any).lock('landscape');
      } else if ((screen as any)?.mozLockOrientation) {
        (screen as any).mozLockOrientation('landscape');
      } else if ((screen as any)?.msLockOrientation) {
        (screen as any).msLockOrientation('landscape');
      }
    } catch {
      // Browser may require fullscreen or user gesture first; handled gracefully
    }
  }, []);

  // Portrait Detection State (Layar HP dalam posisi tegak / @media (orientation: portrait))
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isPortraitMedia = window.matchMedia?.('(orientation: portrait)')?.matches ?? false;
    return (isPortraitMedia || window.innerHeight > window.innerWidth) && window.innerWidth <= 1024;
  });
  const [bypassPortrait, setBypassPortrait] = useState<boolean>(false);

  useEffect(() => {
    const mql = window.matchMedia?.('(orientation: portrait)');
    const checkOrientation = () => {
      const isPortraitMedia = mql?.matches ?? (window.innerHeight > window.innerWidth);
      const portrait = isPortraitMedia && window.innerWidth <= 1024;
      setIsPortrait(portrait);
      if (!portrait) {
        lockLandscapeOrientation();
      }
    };

    checkOrientation();
    mql?.addEventListener?.('change', checkOrientation);
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);

    // Kunci landscape saat interaksi sentuhan pertama kali
    const handleFirstTouch = () => {
      lockLandscapeOrientation();
      window.removeEventListener('pointerdown', handleFirstTouch);
      window.removeEventListener('touchstart', handleFirstTouch);
    };
    window.addEventListener('pointerdown', handleFirstTouch);
    window.addEventListener('touchstart', handleFirstTouch);

    return () => {
      mql?.removeEventListener?.('change', checkOrientation);
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      window.removeEventListener('pointerdown', handleFirstTouch);
      window.removeEventListener('touchstart', handleFirstTouch);
    };
  }, [lockLandscapeOrientation]);

  // Disable right-click context menu & long-press inspect globally
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    document.addEventListener('contextmenu', handleContextMenu);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  // Fullscreen Support for Mobile & Desktop
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Main Menu BGM initialization
  useEffect(() => {
    soundManager.playMenuBGM(1.5);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        lockLandscapeOrientation();
      }).catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  };

  const [boatState, setBoatState] = useState<BoatHudState | null>(null);
  const [dockShopState, setDockShopState] = useState<DockShopState | null>(null);
  const [mountHudState, setMountHudState] = useState<MountHudState | null>(null);
  const [isGuildModalOpen, setIsGuildModalOpen] = useState(false);
  const [guildBoardContracts, setGuildBoardContracts] = useState<GuildContractDef[]>(() =>
    rollBoardContracts('F', [], 4)
  );
  const [weatherState, setWeatherState] = useState<WeatherHudState | null>(null);

  const isAnyModalOpen =
    !hasStarted ||
    isPauseMenuOpen ||
    isSettingsOpen ||
    isInventoryOpen ||
    isStatsOpen ||
    isQuestsOpen ||
    isHelpOpen ||
    isMapOpen ||
    dialogueState.isOpen ||
    shopState.isOpen ||
    Boolean(dockShopState?.isOpen) ||
    isGuildModalOpen;

  useEffect(() => {
    engineRef.current?.setControlsLocked(isAnyModalOpen);
  }, [isAnyModalOpen]);

  // Synchronize pause state with 3D engine:
  // - Single Player: Hentikan loop animasi Three.js & pergerakan monster AI
  // - Multiplayer: Jangan hentikan loop karena server Socket.io berjalan real-time
  useEffect(() => {
    if (!engineRef.current) return;
    if (isPauseMenuOpen && gameMode === 'singleplayer') {
      engineRef.current.setPaused(true);
    } else {
      engineRef.current.setPaused(false);
    }
  }, [isPauseMenuOpen, gameMode]);

  // Floating Combat & Notification Texts
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);

  // Nearby Interactive Prompts (NPC, Chest)
  const [nearbyPrompt, setNearbyPrompt] = useState<string | null>(null);
  const promptActionRef = useRef<(() => void) | undefined>(undefined);

  // Boss Combat Bar
  const [bossState, setBossState] = useState<{
    active: boolean;
    name?: string;
    title?: string;
    hp?: number;
    maxHp?: number;
    combatActive?: boolean;
    level?: number;
  }>({
    active: false,
  });
  const [bossVictoryName, setBossVictoryName] = useState<string | null>(null);

  // Sound Settings
  const [isMuted, setIsMuted] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(true);
  const [worldCacheToast, setWorldCacheToast] = useState<string | null>(null);

  useEffect(() => {
    let timerId: number | null = null;
    const onWorldCacheSaved = (e: Event) => {
      const msg =
        (e as CustomEvent<{ message?: string }>).detail?.message ||
        '⚡ Cache dunia disimpan di browser ini untuk loading berikutnya';
      setWorldCacheToast(msg);
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        setWorldCacheToast(null);
        timerId = null;
      }, 4000);
    };
    window.addEventListener('eldoria_world_cache_saved', onWorldCacheSaved);
    return () => {
      window.removeEventListener('eldoria_world_cache_saved', onWorldCacheSaved);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  // Add floating combat text helper (streamlined to max 3 items to avoid screen clutter)
  const addFloatingText = useCallback(
    (text: string, color: string, type: FloatingText['type']) => {
      const id = `${Date.now()}_${Math.random()}`;
      const newText: FloatingText = {
        id,
        text,
        x: 48 + (Math.random() - 0.5) * 8,
        y: 42 + (Math.random() - 0.5) * 6,
        color,
        type,
        createdAt: Date.now(),
      };
      setFloatingTexts((prev) => [...prev.slice(-2), newText]);

      setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((ft) => ft.id !== id));
      }, 950);
    },
    []
  );

  // Helper to initialize class base stats
  const applyClassStats = (cls: CharacterClass, gender: GenderType = 'male') => {
    setCharacterClass(cls);
    const fresh = createInitialPlayerStats(cls, gender);
    setStats(fresh);
    statsRef.current = fresh;
    engineRef.current?.setPlayerGender(gender);
    engineRef.current?.syncPlayerStats(fresh);
  };

  // Resume game from Pause Modal
  const handleResumeGame = () => {
    setIsPauseMenuOpen(false);
    if (engineRef.current) {
      engineRef.current.setPaused(false);
    }
  };

  // Play time tracker for active gameplay
  useEffect(() => {
    if (!hasStarted || gameMode !== 'singleplayer') return;
    const timer = setInterval(() => {
      playTimeRef.current += 1;
    }, 1000);
    return () => clearInterval(timer);
  }, [hasStarted, gameMode]);

  // Register Cloud Migration Handler & Cloud Save Listener
  useEffect(() => {
    cloudSyncManager.setMigrationHandler((data) => {
      setMigrationDialogData(data);
      setIsAuthModalOpen(true);
    });

    const handleCloudSaveLoaded = (e: Event) => {
      const customEvt = e as CustomEvent<EldoriaGuestSaveData>;
      const cloudData = customEvt.detail;
      if (!cloudData) return;
      const currentRole = statsRef.current.characterClass;
      if (cloudData.roleSaves && cloudData.roleSaves[currentRole]) {
        const rData = cloudData.roleSaves[currentRole]!;
        if (rData.stats) {
          const clean = sanitizePlayerStats(rData.stats, currentRole);
          // Preserve locally chosen gender if already in session/preview
          const preservedGender: GenderType =
            statsRef.current?.gender === 'female' ? 'female' : clean.gender;
          const syncedClean: PlayerStats = { ...clean, gender: preservedGender };
          setStats(syncedClean);
          statsRef.current = syncedClean;
          engineRef.current?.syncPlayerStats(syncedClean);
        }
        if (rData.inventory) {
          const migrated = migrateLegacyInventory(rData.inventory, currentRole);
          setInventory(migrated);
          inventoryRef.current = migrated;
          engineRef.current?.syncEquippedWeapons(migrated);
          const restoredSlots = autoAssignQuickSlots(
            rData.quickSlots || [null, null, null],
            migrated
          );
          setQuickSlots(restoredSlots);
          quickSlotsRef.current = restoredSlots;
        }
        sharedConsumableBuffManager.hydrate(rData.activeBuffs);
        if (rData.quests) setQuests([...rData.quests]);
      }
      addFloatingText('☁️ Save Data Cloud Berhasil Dimuat!', '#38bdf8', 'info');
    };

    window.addEventListener('eldoria_cloud_save_loaded', handleCloudSaveLoaded);
    return () => window.removeEventListener('eldoria_cloud_save_loaded', handleCloudSaveLoaded);
  }, [addFloatingText]);

  // Centralized save function for the current active role
  const handleSaveRoleProgress = useCallback(
    (isManual = false, milestoneReason?: string) => {
      if (!hasStarted || gameModeRef.current !== 'singleplayer') return;
      const currentStats = statsRef.current;
      const role = currentStats.characterClass || characterClass;
      const pos = playerPosRef.current;
      const safeExterior = engineRef.current?.getSafeExteriorSavePosition();
      const regionName = currentRegionRef.current?.nameId || currentRegionRef.current?.name || 'Desa Utama Eldoria';

      const boatSave = engineRef.current?.getBoatSaveData();
      const roleData: RoleSaveData = {
        stats: { ...currentStats },
        inventory: [...inventoryRef.current],
        quests: [...questsRef.current],
        lastPosition: safeExterior ? { x: safeExterior.x, y: safeExterior.y, z: safeExterior.z } : { x: pos.x, y: 0, z: pos.z },
        lastSafeExteriorPos: safeExterior
          ? { x: safeExterior.x, y: safeExterior.y, z: safeExterior.z, rotationY: safeExterior.rotationY }
          : { x: pos.x, y: 0, z: pos.z, rotationY: pos.rotationY },
        lastVisitedSettlementId: safeExterior?.settlementId || lastSettlementIdRef.current || 'town_sanctuary',
        lastRegion: regionName,
        savedAt: Date.now(),
        playTimeSeconds: playTimeRef.current,
        quickSlots: [...quickSlotsRef.current] as QuickSlotsTuple,
        activeBuffs: sharedConsumableBuffManager.serialize(),
        ownedBoatTier: boatSave?.ownedBoatTier ?? 'sloop',
        boatPosition: boatSave?.boatPosition,
        ownedMounts: currentStats.ownedMounts || [],
        activeMountId: currentStats.activeMountId ?? null,
        ownedPets: currentStats.ownedPets || [],
        activePetId: currentStats.activePetId ?? null,
        guildRank: currentStats.guildRank || 'F',
        guildPoints: currentStats.guildPoints ?? 0,
        activeGuildContracts: currentStats.activeGuildContracts || [],
        equippedSkin: currentStats.equippedSkin ?? null,
        unlockedSkins: currentStats.unlockedSkins || [],
        showWeaponOnSkin: currentStats.showWeaponOnSkin ?? false,
      };

      const success = saveRoleProgress(role, roleData);
      if (isManual) {
        if (success) {
          addFloatingText('💾 Game Berhasil Disimpan!', '#38bdf8', 'info');
          soundManager.playLevelUp();
          cloudSyncManager.syncLocalToCloud(true);
        } else {
          addFloatingText('Gagal menyimpan game!', '#ef4444', 'crit');
        }
      } else if (milestoneReason) {
        cloudSyncManager.triggerMilestoneSync(milestoneReason);
      } else {
        cloudSyncManager.markDirty();
      }
    },
    [hasStarted, characterClass, addFloatingText]
  );

  // Background auto-save every 10 seconds in single player
  useEffect(() => {
    if (!hasStarted || gameMode !== 'singleplayer') return;
    const timer = setInterval(() => {
      handleSaveRoleProgress(false);
    }, 10000);
    return () => clearInterval(timer);
  }, [hasStarted, gameMode, handleSaveRoleProgress]);

  // Auto-save on page refresh / tab close
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (hasStarted && gameModeRef.current === 'singleplayer') {
        handleSaveRoleProgress(false);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [hasStarted, handleSaveRoleProgress]);

  // Start Single Player Mode (100% Client-Side offline, no server/WebSocket connection)
  const handleStartSinglePlayer = async (
    selectedClass: CharacterClass,
    slotData?: SaveSlotData,
    continueRole = false,
    selectedGender: GenderType = previewGender,
    selectedSkin?: string | null
  ) => {
    setIsPauseMenuOpen(false);
    setGameMode('singleplayer');
    multiplayerClient.disconnect();

    const resolvedGender: GenderType =
      selectedGender === 'female' || selectedGender === 'male'
        ? selectedGender
        : previewGender || 'male';

    let finalLaunchStats: PlayerStats;
    const savedRole = getRoleSave(selectedClass);
    if (continueRole && savedRole && savedRole.stats) {
      sharedConsumableBuffManager.hydrate(savedRole.activeBuffs);
      const migratedInv = migrateLegacyInventory(savedRole.inventory || [], selectedClass);
      const sanitizedStats = sanitizePlayerStats(
        {
          ...savedRole.stats,
          ownedMounts: savedRole.ownedMounts ?? savedRole.stats.ownedMounts,
          activeMountId: savedRole.activeMountId !== undefined ? savedRole.activeMountId : savedRole.stats.activeMountId,
          ownedPets: savedRole.ownedPets ?? savedRole.stats.ownedPets,
          activePetId: savedRole.activePetId !== undefined ? savedRole.activePetId : savedRole.stats.activePetId,
          guildRank: savedRole.guildRank ?? savedRole.stats.guildRank,
          guildPoints: savedRole.guildPoints ?? savedRole.stats.guildPoints,
          activeGuildContracts: savedRole.activeGuildContracts ?? savedRole.stats.activeGuildContracts,
          equippedSkin: savedRole.equippedSkin !== undefined ? savedRole.equippedSkin : savedRole.stats.equippedSkin,
          unlockedSkins: savedRole.unlockedSkins ?? savedRole.stats.unlockedSkins,
          showWeaponOnSkin:
            savedRole.showWeaponOnSkin !== undefined
              ? savedRole.showWeaponOnSkin
              : savedRole.stats.showWeaponOnSkin,
        },
        selectedClass
      );
      setGuildBoardContracts(
        rollBoardContracts(
          sanitizedStats.guildRank || 'F',
          (sanitizedStats.activeGuildContracts || []).map((c) => c.id),
          4
        )
      );
      let resolvedEquippedSkin = resolveCompatibleSkinId(
        sanitizedStats.equippedSkin ?? null,
        selectedClass,
        resolvedGender
      );
      if (selectedSkin === null) {
        resolvedEquippedSkin = null;
      } else if (
        typeof selectedSkin === 'string' &&
        isSkinUnlockedFor(selectedSkin, sanitizedStats.unlockedSkins) &&
        isSkinCompatibleWith(selectedSkin, selectedClass, resolvedGender)
      ) {
        resolvedEquippedSkin = selectedSkin;
      }
      const nextUnlockedSkins = isGlobalUnlockAllSkinsEnabled()
        ? Array.from(new Set([...(sanitizedStats.unlockedSkins || []), ...getAllSkinIds()]))
        : sanitizedStats.unlockedSkins;

      const cleanStats = computeGearRecalculatedStats(
        {
          ...sanitizedStats,
          gender: resolvedGender,
          equippedSkin: resolvedEquippedSkin,
          unlockedSkins: nextUnlockedSkins,
        },
        migratedInv
      );
      if (
        savedRole.stats.gender !== resolvedGender ||
        (savedRole.stats.equippedSkin ?? null) !== resolvedEquippedSkin ||
        isGlobalUnlockAllSkinsEnabled()
      ) {
        saveRoleProgress(selectedClass, {
          ...savedRole,
          equippedSkin: resolvedEquippedSkin,
          unlockedSkins: nextUnlockedSkins,
          stats: cleanStats,
        });
      }
      finalLaunchStats = cleanStats;
      setCharacterClass(selectedClass);
      setStats(cleanStats);
      statsRef.current = cleanStats;
      setPreviewGender(resolvedGender);
      engineRef.current?.setPlayerGender(resolvedGender);
      engineRef.current?.setShowWeaponOnSkin(Boolean(cleanStats.showWeaponOnSkin));
      engineRef.current?.setPlayerSkin(resolveCompatibleSkinId(cleanStats.equippedSkin, selectedClass, resolvedGender));
      engineRef.current?.syncPlayerStats(cleanStats);
      setInventory(migratedInv);
      inventoryRef.current = migratedInv;
      const syncedSlots = autoAssignQuickSlots(
        savedRole.quickSlots || [null, null, null],
        migratedInv
      );
      setQuickSlots(syncedSlots);
      quickSlotsRef.current = syncedSlots;
      if (Array.isArray(savedRole.quests) && savedRole.quests.length > 0) {
        setQuests(savedRole.quests);
        questsRef.current = savedRole.quests;
      }
      playTimeRef.current = savedRole.playTimeSeconds || 0;
    } else {
      sharedConsumableBuffManager.reset();
      const starterInv = getStarterItemsForClass(selectedClass);
      setCharacterClass(selectedClass);
      const prevSavedUnlocked = savedRole?.unlockedSkins ?? savedRole?.stats?.unlockedSkins ?? [];
      const compatibleNewSkin = resolveCompatibleSkinId(selectedSkin, selectedClass, resolvedGender);
      const launchEquippedSkin =
        compatibleNewSkin && isSkinUnlockedFor(compatibleNewSkin, prevSavedUnlocked)
          ? compatibleNewSkin
          : null;
      const initialUnlockedSkins = isGlobalUnlockAllSkinsEnabled()
        ? getAllSkinIds()
        : Array.from(
            new Set([
              ...prevSavedUnlocked,
              ...(launchEquippedSkin ? [launchEquippedSkin] : []),
            ])
          );
      const freshBase = createInitialPlayerStats(selectedClass, resolvedGender);
      const starterStats = computeGearRecalculatedStats(
        {
          ...freshBase,
          equippedSkin: launchEquippedSkin,
          unlockedSkins: initialUnlockedSkins,
        },
        starterInv
      );
      finalLaunchStats = starterStats;
      setStats(starterStats);
      statsRef.current = starterStats;
      setPreviewGender(resolvedGender);
      engineRef.current?.setPlayerGender(resolvedGender);
      engineRef.current?.setShowWeaponOnSkin(Boolean(starterStats.showWeaponOnSkin));
      engineRef.current?.setPlayerSkin(launchEquippedSkin);
      engineRef.current?.syncPlayerStats(starterStats);
      setInventory(starterInv);
      inventoryRef.current = starterInv;
      const starterSlots = autoAssignQuickSlots([null, null, null], starterInv);
      setQuickSlots(starterSlots);
      quickSlotsRef.current = starterSlots;
      setQuests(INITIAL_QUESTS);
      questsRef.current = INITIAL_QUESTS;
      playTimeRef.current = 0;

      if (slotData && !slotData.isEmpty && slotData.level) {
        const slotMerged: PlayerStats = {
          ...starterStats,
          level: slotData.level || 1,
          hp: slotData.hp || starterStats.hp,
          maxHp: slotData.maxHp || starterStats.maxHp,
          mp: slotData.mp || starterStats.mp,
          maxMp: slotData.maxMp || starterStats.maxMp,
          gold: slotData.gold || starterStats.gold,
          gender: resolvedGender,
        };
        finalLaunchStats = slotMerged;
        setStats(slotMerged);
        statsRef.current = slotMerged;
      }
    }

    setHasStarted(true);

    // Time-Sliced Async World Loading Pipeline (Anti-Freeze 15% -> 100%)
    setIsLoadingGameplay(true);
    setIsLoadingFadeOut(false);
    setLoadingProgress(5);
    setLoadingMessage('Mempersiapkan Benua Eldoria...');

    if (engineRef.current) {
      engineRef.current.setPaused(true);
      await engineRef.current.initFullWorldAsync((percent, text) => {
        setLoadingProgress(percent);
        setLoadingMessage(text);
      });
      engineRef.current.setGameMode('singleplayer', 'Pahlawan');
      engineRef.current.setPlayerGender(resolvedGender);
      engineRef.current.syncPlayerStats(finalLaunchStats);
      engineRef.current.setCharacterClass(selectedClass);
      engineRef.current.setPlayerSkin(
        resolveCompatibleSkinId(finalLaunchStats.equippedSkin, selectedClass, resolvedGender)
      );
      engineRef.current.syncEquippedWeapons(inventoryRef.current);
      engineRef.current.clearRemotePlayers();
      engineRef.current.setMenuMode('gameplay');

      // Re-apply latest Main Menu / Guest settings live upon entering gameplay
      const latestDev = getDeviceSettings();
      applyDeviceSettings(latestDev);
      setGraphicsSettings(latestDev.graphics);
      engineRef.current.applyGraphicsSettings(latestDev.graphics);

      // Smart Safe-Resume: validate saved coordinates (interior/lava/ocean/boss -> safe edge or settlement plaza)
      if (continueRole && savedRole) {
        if (savedRole.lastVisitedSettlementId) {
          lastSettlementIdRef.current = savedRole.lastVisitedSettlementId;
        }
        setBoatState(null);
        setDockShopState(null);
        engineRef.current.resolveAndTeleportSavedResume(savedRole);
        setTimeout(() => {
          addFloatingText(`Melanjutkan petualangan Lv. ${savedRole.stats.level}!`, '#38bdf8', 'info');
        }, 300);
      } else {
        setBoatState(null);
        setDockShopState(null);
        setMountHudState(null);
        setIsGuildModalOpen(false);
        setGuildBoardContracts(rollBoardContracts('F', [], 4));
        engineRef.current.resetBoatToStarter();
      }

      // Final shader compilation at exact spawn camera frustum right before closing loading screen (0% first-turn stutter)
      engineRef.current.compileAllShaders();
    }

    soundManager.playOverworldBGM(1.5);
    setIsMusicPlaying(true);
    setIsLoadingFadeOut(true);
    if (engineRef.current) {
      engineRef.current.setPaused(false);
    }
    setTimeout(() => {
      setIsLoadingGameplay(false);
      setIsLoadingFadeOut(false);
    }, 500);
  };

  // Start Multiplayer Mode (Socket.io client-server synchronization)
  const handleStartMultiplayer = async (options: MultiplayerStartOptions) => {
    setIsPauseMenuOpen(false);
    setGameMode('multiplayer');
    setMultiplayerConfig(options);
    sharedConsumableBuffManager.reset();
    const mpGender: GenderType = options.gender === 'female' ? 'female' : 'male';
    const starterInv = getStarterItemsForClass(options.charClass);
    setCharacterClass(options.charClass);
    const freshBase = createInitialPlayerStats(options.charClass, mpGender);
    const starterStats = computeGearRecalculatedStats(freshBase, starterInv);
    setStats(starterStats);
    statsRef.current = starterStats;
    setPreviewGender(mpGender);
    engineRef.current?.setPlayerGender(mpGender);
    engineRef.current?.setPlayerSkin(null);
    engineRef.current?.syncPlayerStats(starterStats);
    setInventory(starterInv);
    inventoryRef.current = starterInv;
    const starterSlots = autoAssignQuickSlots([null, null, null], starterInv);
    setQuickSlots(starterSlots);
    quickSlotsRef.current = starterSlots;
    setHasStarted(true);

    // Time-Sliced Async World Loading Pipeline (Anti-Freeze 15% -> 100%)
    setIsLoadingGameplay(true);
    setIsLoadingFadeOut(false);
    setLoadingProgress(5);
    setLoadingMessage('Menghubungkan ke Server & Mempersiapkan Dunia...');

    if (engineRef.current) {
      engineRef.current.setPaused(true);
      await engineRef.current.initFullWorldAsync((percent, text) => {
        setLoadingProgress(percent);
        setLoadingMessage(text);
      });
      engineRef.current.setGameMode('multiplayer', options.playerName);
      engineRef.current.setPlayerGender(mpGender);
      engineRef.current.syncPlayerStats(starterStats);
      engineRef.current.setCharacterClass(options.charClass);
      engineRef.current.syncEquippedWeapons(inventoryRef.current);
      engineRef.current.setMenuMode('gameplay');
      setBoatState(null);
      setDockShopState(null);
      setMountHudState(null);
      engineRef.current.resetBoatToStarter();

      const latestDev = getDeviceSettings();
      applyDeviceSettings(latestDev);
      setGraphicsSettings(latestDev.graphics);
      engineRef.current.applyGraphicsSettings(latestDev.graphics);
      engineRef.current.compileAllShaders();
    }

    soundManager.playOverworldBGM(1.5);
    setIsMusicPlaying(true);
    setIsLoadingFadeOut(true);
    if (engineRef.current) {
      engineRef.current.setPaused(false);
    }
    setTimeout(() => {
      setIsLoadingGameplay(false);
      setIsLoadingFadeOut(false);
    }, 500);
  };

  // Return to Main Menu from Single Player
  const handleReturnToMainMenu = () => {
    if (hasStarted && gameMode === 'singleplayer') {
      handleSaveRoleProgress(false);
    }
    setIsPauseMenuOpen(false);
    setHasStarted(false);
    soundManager.playMenuBGM(1.5);
    if (engineRef.current) {
      engineRef.current.dismountBoat(true);
      engineRef.current.dismountMountSafely(undefined, true);
      engineRef.current.setPaused(false);
      engineRef.current.clearCombatState();
      engineRef.current.setGameMode('singleplayer');
      engineRef.current.clearRemotePlayers();
      engineRef.current.setMenuMode('main_menu');
    }
    setBoatState(null);
    setDockShopState(null);
    setMountHudState(null);
    setIsGuildModalOpen(false);
    setMultiplayerPlayers({});
    setIsChatOpen(false);
    setFloatingTexts([]);
  };

  // Disconnect & Return to Main Menu from Multiplayer (Disconnects Socket.io client)
  const handleDisconnectAndReturnToMainMenu = () => {
    setIsPauseMenuOpen(false);
    multiplayerClient.disconnect();
    setHasStarted(false);
    soundManager.playMenuBGM(1.5);
    if (engineRef.current) {
      engineRef.current.dismountBoat(true);
      engineRef.current.dismountMountSafely(undefined, true);
      engineRef.current.setPaused(false);
      engineRef.current.clearCombatState();
      engineRef.current.setGameMode('singleplayer');
      engineRef.current.clearRemotePlayers();
      engineRef.current.setMenuMode('main_menu');
    }
    setBoatState(null);
    setDockShopState(null);
    setMountHudState(null);
    setIsGuildModalOpen(false);
    setMultiplayerPlayers({});
    setIsChatOpen(false);
    setFloatingTexts([]);
    addFloatingText('Terputus dari server. Kembali ke Menu Utama.', '#f59e0b', 'info');
  };

  const handleToggleSpectator = useCallback((landAtCamera = false) => {
    if (!engineRef.current) return;
    const nextState = engineRef.current.toggleSpectatorMode(undefined, landAtCamera);
    setIsSpectatorMode(nextState);
    if (nextState) {
      setSpectatorSpeed(engineRef.current.getSpectatorSpeed());
    } else {
      setIsUIVisible(true);
    }
    if (getDevTestingSettings().enabled) {
      updateDevTestingSettings({ spectatorMode: nextState });
    }
  }, []);

  const handleDevForceBossPhase2 = useCallback(() => {
    if (!engineRef.current) return { ok: false, message: 'Engine 3D belum siap.' };
    const res = engineRef.current.devForceNearestBossPhase2();
    addFloatingText(res.message, res.ok ? '#fb923c' : '#f87171', res.ok ? 'crit' : 'info');
    return res;
  }, []);

  const handleDevResetBoss = useCallback(() => {
    if (!engineRef.current) return { ok: false, message: 'Engine 3D belum siap.' };
    const res = engineRef.current.devResetNearestBoss();
    addFloatingText(res.message, res.ok ? '#38bdf8' : '#f87171', 'info');
    return res;
  }, []);

  const handleDevTeleportPreset = useCallback((preset: DevTeleportPreset) => {
    if (!engineRef.current) return { ok: false, label: 'Belum siap' };
    const res = engineRef.current.devTeleportToPreset(preset);
    addFloatingText(`✨ Teleport ke ${res.label}`, '#34d399', 'info');
    setIsPauseMenuOpen(false);
    setIsSettingsOpen(false);
    return res;
  }, []);

  const handleDevSetSpectator = useCallback((next: boolean) => {
    if (!engineRef.current) return;
    const actual = engineRef.current.toggleSpectatorMode(next, false);
    setIsSpectatorMode(actual);
    if (actual) {
      setSpectatorSpeed(engineRef.current.getSpectatorSpeed());
    } else {
      setIsUIVisible(true);
    }
  }, []);

  const handleDevSetTimeOfDay = useCallback((normalizedTime: number) => {
    engineRef.current?.devSetTimeOfDay(normalizedTime);
  }, []);

  const handleDevSetCharacterLevel = useCallback((targetLevelRaw: number) => {
    if (!hasStarted || !engineRef.current) {
      return { ok: false, message: 'Masuki dunia permainan terlebih dahulu.' };
    }
    const targetLevel = Math.max(1, Math.min(MAX_LEVEL, Math.round(targetLevelRaw)));
    const activeRogueMode = engineRef.current?.getHunterWeaponMode?.() || 'dagger';
    setStats((prev) => {
      const updated = recalculateStatsForLevel(prev, targetLevel, inventoryRef.current, activeRogueMode);
      engineRef.current?.syncPlayerStats(updated);
      engineRef.current?.setPlayerLevel(targetLevel);
      return updated;
    });
    soundManager.playLevelUp();
    addFloatingText(`🛠️ Level Diatur: Lv.${targetLevel}`, '#34d399', 'crit');
    return { ok: true, message: `Level karakter diterapkan ke Lv.${targetLevel} (HP/MP penuh).` };
  }, [hasStarted, addFloatingText]);

  const handleDevGrantCraftingPack = useCallback(() => {
    if (!hasStarted) {
      return { ok: false, message: 'Masuki dunia permainan terlebih dahulu.' };
    }
    setStats((prev) => {
      const nextBlueprints = Array.from(
        new Set([...(prev.unlockedBlueprints || []), ...ALL_BLUEPRINT_IDS])
      );
      const updated = {
        ...prev,
        gold: prev.gold + 5000,
        unlockedBlueprints: nextBlueprints,
      };
      statsRef.current = updated;
      engineRef.current?.syncPlayerStats(updated);
      return updated;
    });
    setInventory((prev) => {
      let next = prev;
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_enhance_stone, 15);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_iron_ore, 10);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_mana_crystal, 10);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_bone_shard, 8);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_goblin_ear, 8);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_spider_silk, 8);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_golem_stone, 6);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_wolf_pelt, 6);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_crawler_chitin, 6);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_magic_dust, 6);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_magma_core, 6);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_obsidian_shard, 8);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_titan_core, 3);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_jarrus_fang, 3);
      next = addItemToInventory(next, MATERIAL_CATALOG.mat_ignis_scale, 3);
      next = addItemToInventory(next, COOKING_INGREDIENTS.mat_wheat_flour, 8);
      next = addItemToInventory(next, COOKING_INGREDIENTS.mat_raw_meat, 8);
      next = addItemToInventory(next, COOKING_INGREDIENTS.mat_solaria_spice, 6);
      next = addItemToInventory(next, COOKING_INGREDIENTS.mat_herbal_leaf, 8);
      next = addItemToInventory(next, COOKING_INGREDIENTS.mat_oasis_date, 6);
      next = addItemToInventory(next, CONSUMABLE_CATALOG.elixir_sacred_eldoria, 2);
      next = addItemToInventory(next, CONSUMABLE_CATALOG.food_roasted_steak, 2);
      next = addItemToInventory(next, CONSUMABLE_CATALOG.drink_tower_herbal_tea, 2);
      inventoryRef.current = next;
      const autoSlots = autoAssignQuickSlots(quickSlotsRef.current, next);
      setQuickSlots(autoSlots);
      quickSlotsRef.current = autoSlots;
      return next;
    });
    soundManager.playLevelUp();
    addFloatingText('🎁 Paket Bahan Tempa, Batu Tempa, & Semua Resep Diberikan!', '#fbbf24', 'crit');
    setTimeout(() => handleSaveRoleProgress(false, 'dev_crafting_pack'), 50);
    return {
      ok: true,
      message: 'Berhasil menambahkan +5.000 Gold, 15 Batu Tempa, seluruh material, dan semua cetak biru!',
    };
  }, [hasStarted, addFloatingText, handleSaveRoleProgress]);

  const handleBuyMount = useCallback(
    (mountId: MountId): { ok: boolean; message: string } => {
      const spec = MOUNT_CATALOG[mountId];
      if (!spec) return { ok: false, message: 'Tunggangan tidak ditemukan.' };
      const curOwned = statsRef.current.ownedMounts || [];
      if (curOwned.includes(mountId)) {
        return { ok: true, message: `${spec.nameId} sudah dimiliki!` };
      }
      if (statsRef.current.gold < spec.price) {
        return { ok: false, message: `Gold tidak cukup! Butuh ${spec.price.toLocaleString('id-ID')} Gold.` };
      }
      const nextOwned = [...curOwned, mountId];
      const nextStats: PlayerStats = {
        ...statsRef.current,
        gold: statsRef.current.gold - spec.price,
        ownedMounts: nextOwned,
        activeMountId: mountId,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.syncPlayerStats(nextStats);
      soundManager.playMountSummon(spec.isWolf);
      addFloatingText(`${spec.icon} ${spec.nameId} Dibeli! Tekan [V] untuk menunggang.`, '#fbbf24', 'crit');
      setTimeout(() => handleSaveRoleProgress(false, 'buy_mount'), 50);
      return { ok: true, message: `Berhasil membeli ${spec.nameId}! Tekan [V] kapan saja di ruang terbuka.` };
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleBuyPet = useCallback(
    (petId: PetId): { ok: boolean; message: string } => {
      const spec = PET_CATALOG[petId];
      if (!spec) return { ok: false, message: 'Pet tidak ditemukan.' };
      const curOwned = statsRef.current.ownedPets || [];
      if (curOwned.includes(petId)) {
        return { ok: true, message: `${spec.nameId} sudah diadopsi!` };
      }
      if (statsRef.current.gold < spec.price) {
        return { ok: false, message: `Gold tidak cukup! Butuh ${spec.price.toLocaleString('id-ID')} Gold.` };
      }
      const nextOwned = [...curOwned, petId];
      const nextStats: PlayerStats = {
        ...statsRef.current,
        gold: statsRef.current.gold - spec.price,
        ownedPets: nextOwned,
        activePetId: petId,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.syncPlayerStats(nextStats);
      soundManager.playLevelUp();
      addFloatingText(`${spec.icon} ${spec.nameId} kini menemanimu! (${spec.passiveBadgeId})`, '#38bdf8', 'crit');
      setTimeout(() => handleSaveRoleProgress(false, 'buy_pet'), 50);
      return { ok: true, message: `Berhasil mengadopsi ${spec.nameId}!` };
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleSelectMount = useCallback(
    (mountId: MountId) => {
      if (!(statsRef.current.ownedMounts || []).includes(mountId)) return;
      const spec = MOUNT_CATALOG[mountId];
      const nextStats: PlayerStats = { ...statsRef.current, activeMountId: mountId };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.syncPlayerStats(nextStats);
      addFloatingText(`${spec.icon} Tunggangan aktif: ${spec.nameId}`, '#fbbf24', 'info');
      setTimeout(() => handleSaveRoleProgress(false), 50);
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleSelectPet = useCallback(
    (petId: PetId | null) => {
      if (petId && !(statsRef.current.ownedPets || []).includes(petId)) return;
      const nextStats: PlayerStats = { ...statsRef.current, activePetId: petId };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.syncPlayerStats(nextStats);
      if (petId) {
        const spec = PET_CATALOG[petId];
        addFloatingText(`${spec.icon} Pet aktif: ${spec.nameId}`, '#38bdf8', 'info');
      } else {
        addFloatingText('🐾 Pet diistirahatkan sementara.', '#94a3b8', 'info');
      }
      setTimeout(() => handleSaveRoleProgress(false), 50);
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleDevUnlockMountsPets = useCallback(() => {
    if (!hasStarted) {
      return { ok: false, message: 'Masuki dunia permainan terlebih dahulu.' };
    }
    const allMounts: MountId[] = ['meadow_steed', 'royal_warhorse', 'frost_direwolf'];
    const allPets: PetId[] = ['ember_fox', 'arcane_owl', 'ember_drake'];
    const nextStats: PlayerStats = {
      ...statsRef.current,
      ownedMounts: allMounts,
      activeMountId: statsRef.current.activeMountId ?? 'royal_warhorse',
      ownedPets: allPets,
      activePetId: statsRef.current.activePetId ?? 'ember_fox',
    };
    setStats(nextStats);
    statsRef.current = nextStats;
    engineRef.current?.syncPlayerStats(nextStats);
    soundManager.playMountSummon(false);
    addFloatingText('🐎 Seluruh 3 Mount & 3 Pet Terbuka! Tekan [V] untuk menunggang.', '#34d399', 'crit');
    setTimeout(() => handleSaveRoleProgress(false, 'dev_unlock_mounts_pets'), 50);
    return {
      ok: true,
      message: 'Berhasil membuka 3 Tunggangan & 3 Peliharaan! Tekan [V] untuk langsung menunggang atau atur di tab [C] Mount & Pet.',
    };
  }, [hasStarted, addFloatingText, handleSaveRoleProgress]);

  const handlePurchaseSkin = useCallback(
    (skinId: string) => {
      const skin = getSkinById(skinId);
      if (!skin) return { ok: false, message: 'Skin tidak ditemukan.' };
      const curUnlocked = statsRef.current.unlockedSkins || [];
      if (curUnlocked.includes(skinId)) {
        return { ok: true, message: `${skin.name} sudah dimiliki.` };
      }
      if ((statsRef.current.gold || 0) < skin.price) {
        addFloatingText(`Gold tidak cukup! Butuh ${skin.price.toLocaleString('id-ID')} G.`, '#ef4444', 'crit');
        return { ok: false, message: 'Gold tidak cukup.' };
      }

      const nextUnlocked = Array.from(new Set([...curUnlocked, skinId]));
      const compatible = isSkinCompatibleWith(
        skinId,
        statsRef.current.characterClass,
        statsRef.current.gender
      );
      const nextEquippedSkin = compatible ? skinId : statsRef.current.equippedSkin ?? null;
      const nextStats: PlayerStats = {
        ...statsRef.current,
        gold: statsRef.current.gold - skin.price,
        unlockedSkins: nextUnlocked,
        equippedSkin: nextEquippedSkin,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.syncPlayerStats(nextStats);
      if (compatible) {
        engineRef.current?.setPlayerSkin(skinId);
        engineRef.current?.syncEquippedWeapons(inventoryRef.current);
      }
      soundManager.playLevelUp();
      addFloatingText(
        compatible
          ? `✨ Skin Aktif: ${skin.name}!`
          : `✨ ${skin.name} berhasil dibeli & disimpan di lemari!`,
        '#f472b6',
        'crit'
      );
      setTimeout(() => handleSaveRoleProgress(false, 'buy_skin'), 50);
      return { ok: true, message: `Berhasil membeli ${skin.name}!` };
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleEquipSkin = useCallback(
    (skinId: string | null) => {
      if (skinId === null) {
        const nextStats: PlayerStats = {
          ...statsRef.current,
          equippedSkin: null,
        };
        setStats(nextStats);
        statsRef.current = nextStats;
        engineRef.current?.setPlayerSkin(null);
        engineRef.current?.syncPlayerStats(nextStats);
        engineRef.current?.syncEquippedWeapons(inventoryRef.current);
        addFloatingText('🎭 Penampilan kembali ke Standar Role.', '#cbd5e1', 'info');
        setTimeout(() => handleSaveRoleProgress(false, 'equip_skin'), 50);
        return;
      }

      const skin = getSkinById(skinId);
      if (!skin) return;
      if (!isSkinUnlockedFor(skinId, statsRef.current.unlockedSkins)) {
        addFloatingText('Beli skin ini terlebih dahulu untuk memasangnya.', '#f59e0b', 'info');
        return;
      }
      if (!isSkinCompatibleWith(skinId, statsRef.current.characterClass, statsRef.current.gender)) {
        addFloatingText(`Skin ${skin.name} tidak cocok dengan role/gender aktif.`, '#f59e0b', 'info');
        return;
      }

      const nextUnlocked = Array.from(new Set([...(statsRef.current.unlockedSkins || []), skinId]));
      const nextStats: PlayerStats = {
        ...statsRef.current,
        unlockedSkins: nextUnlocked,
        equippedSkin: skinId,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.setPlayerSkin(skinId);
      engineRef.current?.syncPlayerStats(nextStats);
      engineRef.current?.syncEquippedWeapons(inventoryRef.current);
      soundManager.playLevelUp();
      addFloatingText(`✨ Skin Terpasang: ${skin.name}!`, '#f472b6', 'crit');
      setTimeout(() => handleSaveRoleProgress(false, 'equip_skin'), 50);
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleToggleSkinWeapon = useCallback(
    (show: boolean) => {
      const nextStats: PlayerStats = {
        ...statsRef.current,
        showWeaponOnSkin: show,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      engineRef.current?.setShowWeaponOnSkin(show);
      engineRef.current?.syncPlayerStats(nextStats);
      engineRef.current?.syncEquippedWeapons(inventoryRef.current);
      addFloatingText(
        show ? '🪄 Senjata pada skin ditampilkan (ON).' : '🪄 Senjata pada skin disembunyikan (OFF) — Stat tetap aktif.',
        '#a7f3d0',
        'info'
      );
      setTimeout(() => handleSaveRoleProgress(false, 'toggle_skin_weapon'), 50);
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleSyncPreviewSkins = useCallback(
    (skins: Partial<Record<CharacterClass, string | null>>) => {
      engineRef.current?.setPreviewSkins(skins);
    },
    []
  );

  const handleMenuModeChange = useCallback(
    (mode: 'main_menu' | 'character_select' | 'gameplay') => {
      engineRef.current?.setMenuMode(mode);
    },
    []
  );

  const handleSelectPreviewRole = useCallback(
    (role: 'warrior' | 'mage' | 'rogue') => {
      setPreviewRole(role);
      engineRef.current?.setSelectedPreviewRole(role);
    },
    []
  );

  const handleSelectPreviewGender = useCallback(
    (gender: GenderType) => {
      setPreviewGender(gender);
      engineRef.current?.setPreviewGender(gender);
    },
    []
  );

  const handleInspectModeChange = useCallback(
    (enabled: boolean) => {
      engineRef.current?.setCharacterInspectMode(enabled);
    },
    []
  );

  const handleDevUnlockAllSkins = useCallback(() => {
    setGlobalUnlockAllSkinsEnabled(true);
    if (!hasStarted) {
      return { ok: true, message: 'Semua skin kosmetik dibuka secara global! Pilih di layar Karakter atau di dalam game.' };
    }
    const allSkinIds = getAllSkinIds();
    const nextUnlocked = Array.from(new Set([...(statsRef.current.unlockedSkins || []), ...allSkinIds]));
    const currentCompatible = resolveCompatibleSkinId(
      statsRef.current.equippedSkin,
      statsRef.current.characterClass,
      statsRef.current.gender
    );
    const firstCompatibleSkin = CHARACTER_SKINS.find((s) =>
      isSkinCompatibleWith(s.id, statsRef.current.characterClass, statsRef.current.gender)
    );
    const autoSkinId = currentCompatible ?? firstCompatibleSkin?.id ?? statsRef.current.equippedSkin ?? null;

    const nextStats: PlayerStats = {
      ...statsRef.current,
      unlockedSkins: nextUnlocked,
      equippedSkin: autoSkinId,
    };
    setStats(nextStats);
    statsRef.current = nextStats;
    engineRef.current?.setPlayerSkin(resolveCompatibleSkinId(autoSkinId, nextStats.characterClass, nextStats.gender));
    engineRef.current?.syncPlayerStats(nextStats);
    engineRef.current?.syncEquippedWeapons(inventoryRef.current);
    soundManager.playLevelUp();
    addFloatingText(
      firstCompatibleSkin
        ? `✨ Semua Skin (${allSkinIds.length}) Terbuka & ${firstCompatibleSkin.name.split(' — ')[0]} dipasang!`
        : `✨ Semua Skin (${allSkinIds.length}) Terbuka! Cek tab [C] → ✨ Skin Kosmetik.`,
      '#f472b6',
      'crit'
    );
    setTimeout(() => handleSaveRoleProgress(false, 'dev_unlock_skins'), 50);
    return {
      ok: true,
      message: firstCompatibleSkin
        ? `Semua skin kosmetik (${allSkinIds.length}) terbuka & ${firstCompatibleSkin.name.split(' — ')[0]} langsung terpasang live! Cek tab [C] → ✨ Skin Kosmetik.`
        : `Semua skin kosmetik (${allSkinIds.length}) terbuka di lemari [C] → ✨ Skin Kosmetik!`,
    };
  }, [hasStarted, addFloatingText, handleSaveRoleProgress]);

  const handleDevSelectSkin = useCallback(
    (skinId: string | null) => {
      if (!hasStarted) {
        return { ok: false, message: 'Masuki dunia permainan terlebih dahulu.' };
      }
      if (skinId === null) {
        const nextStats: PlayerStats = {
          ...statsRef.current,
          equippedSkin: null,
        };
        setStats(nextStats);
        statsRef.current = nextStats;
        engineRef.current?.setPlayerSkin(null);
        engineRef.current?.syncPlayerStats(nextStats);
        engineRef.current?.syncEquippedWeapons(inventoryRef.current);
        addFloatingText('🎭 Penampilan kembali ke Default Role.', '#cbd5e1', 'info');
        setTimeout(() => handleSaveRoleProgress(false, 'dev_select_skin'), 50);
        return { ok: true, message: 'Penampilan diubah ke Default Role.' };
      }

      const skin = getSkinById(skinId);
      if (!skin) {
        return { ok: false, message: `Skin "${skinId}" tidak ditemukan.` };
      }

      const targetClass = skin.allowedClass;
      const targetGender = skin.allowedGender;
      const classChanged = targetClass !== statsRef.current.characterClass;
      const genderChanged = targetGender !== (statsRef.current.gender ?? previewGender);
      const nextUnlocked = Array.from(new Set([...(statsRef.current.unlockedSkins || []), skinId]));

      const nextStats: PlayerStats = {
        ...statsRef.current,
        characterClass: targetClass,
        gender: targetGender,
        unlockedSkins: nextUnlocked,
        equippedSkin: skinId,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      if (classChanged) {
        setCharacterClass(targetClass);
      }
      if (genderChanged) {
        setPreviewGender(targetGender);
        engineRef.current?.setPlayerGender(targetGender);
      }
      engineRef.current?.syncPlayerStats(nextStats);
      if (classChanged) {
        engineRef.current?.setCharacterClass(targetClass);
      }
      engineRef.current?.setPlayerSkin(skinId);
      engineRef.current?.syncEquippedWeapons(inventoryRef.current);
      soundManager.playLevelUp();
      addFloatingText(`✨ Dev Skin Terpasang: ${skin.name}!`, '#f472b6', 'crit');
      setTimeout(() => handleSaveRoleProgress(false, 'dev_select_skin'), 50);
      return {
        ok: true,
        message: `Skin ${skin.name.split(' — ')[0]} langsung terpasang!`,
      };
    },
    [hasStarted, previewGender, addFloatingText, handleSaveRoleProgress]
  );

  const applyGuildProgressEvent = useCallback(
    (eventTag: string, amount = 1) => {
      const curContracts = statsRef.current.activeGuildContracts || [];
      if (!curContracts.length) return;
      const res = advanceGuildContractProgress(curContracts, eventTag, amount);
      if (!res.changed) return;

      const nextStats: PlayerStats = {
        ...statsRef.current,
        activeGuildContracts: res.nextContracts,
      };
      setStats(nextStats);
      statsRef.current = nextStats;
      res.newlyCompleted.forEach((c) => {
        soundManager.playGuildFanfare(false);
        addFloatingText(`📜 Kontrak Guild Selesai: ${c.titleId}! (Klaim di Papan Guild)`, '#34d399', 'crit');
      });
      setTimeout(() => handleSaveRoleProgress(false, 'guild_contract_progress'), 50);
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleAcceptGuildContract = useCallback(
    (def: GuildContractDef): { ok: boolean; message: string } => {
      const existing = (statsRef.current.activeGuildContracts || []).filter((c) => !c.claimed);
      if (existing.length >= 3) {
        return { ok: false, message: 'Maksimal 3 kontrak aktif bersamaan! Selesaikan atau klaim dulu.' };
      }
      if (existing.some((c) => c.id === def.id)) {
        return { ok: false, message: 'Kontrak ini sudah sedang diambil.' };
      }
      const nextContracts: ActiveGuildContract[] = [...existing, createActiveContract(def)];
      const nextStats: PlayerStats = { ...statsRef.current, activeGuildContracts: nextContracts };
      setStats(nextStats);
      statsRef.current = nextStats;
      addFloatingText(`📜 Kontrak Diterima: ${def.titleId}`, '#fbbf24', 'info');
      setTimeout(() => handleSaveRoleProgress(false, 'guild_accept'), 50);
      return { ok: true, message: `Kontrak "${def.titleId}" aktif! Progres tercatat otomatis.` };
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleRefreshGuildBoard = useCallback((): { ok: boolean; message: string } => {
    const activeIds = (statsRef.current.activeGuildContracts || []).map((c) => c.id);
    const nextBoard = rollBoardContracts(statsRef.current.guildRank || 'F', activeIds, 4);
    setGuildBoardContracts(nextBoard);
    return { ok: true, message: 'Daftar kontrak Papan Misi Guild berhasil diperbarui!' };
  }, []);

  const handleClaimGuildContract = useCallback(
    (contractId: string): { ok: boolean; message: string } => {
      const list = statsRef.current.activeGuildContracts || [];
      const target = list.find((c) => c.id === contractId && c.completed && !c.claimed);
      if (!target) {
        return { ok: false, message: 'Kontrak belum selesai atau sudah diklaim.' };
      }

      const prevRank = statsRef.current.guildRank || 'F';
      const nextPoints = (statsRef.current.guildPoints ?? 0) + target.rewardGuildPoints;
      const nextRank = rankFromGuildPoints(nextPoints);
      const rankedUp = nextRank !== prevRank;

      const expResult = grantPlayerExp(statsRef.current, target.rewardExp, target.rewardGold);
      const remainingContracts = list.filter((c) => c.id !== contractId);
      const rankRecalculated = computeGearRecalculatedStats(
        {
          ...expResult.nextStats,
          guildPoints: nextPoints,
          guildRank: nextRank,
          activeGuildContracts: remainingContracts,
        },
        inventoryRef.current
      );

      setStats(rankRecalculated);
      statsRef.current = rankRecalculated;
      engineRef.current?.syncPlayerStats(rankRecalculated);

      if (target.rewardEnhanceStones > 0) {
        setInventory((prevInv) => {
          const updatedInv = addItemToInventory(prevInv, MATERIAL_CATALOG.mat_enhance_stone, target.rewardEnhanceStones);
          inventoryRef.current = updatedInv;
          return updatedInv;
        });
      }

      soundManager.playGuildFanfare(rankedUp);
      if (rankedUp) {
        const rankDef = GUILD_RANKS[nextRank];
        addFloatingText(
          `🏆 NAIK RANK GUILD ${prevRank} → ${nextRank}: ${rankDef.titleId}!`,
          rankDef.badgeColor,
          'crit'
        );
      } else {
        addFloatingText(
          `🎁 Kontrak Klaim: +${target.rewardGuildPoints} GP, +${target.rewardGold} Gold`,
          '#34d399',
          'crit'
        );
      }

      setTimeout(() => handleSaveRoleProgress(false, rankedUp ? 'guild_rank_up' : 'guild_claim'), 50);
      return {
        ok: true,
        message: rankedUp
          ? `Selamat! Rank Guild naik ke ${nextRank} (${GUILD_RANKS[nextRank].titleId})!`
          : `Hadiah kontrak "${target.titleId}" diklaim! (+${target.rewardGuildPoints} GP, +${target.rewardGold} Gold, +${target.rewardEnhanceStones} Batu Tempa)`,
      };
    },
    [addFloatingText, handleSaveRoleProgress]
  );

  const handleDevSetWeatherOverride = useCallback(
    (mode: WeatherCondition | null): { ok: boolean; message: string } => {
      if (!hasStarted || !engineRef.current) {
        return { ok: false, message: 'Masuki dunia permainan terlebih dahulu.' };
      }
      engineRef.current.setWeatherOverride(mode);
      const label = mode === null ? 'Otomatis Bioma' : mode.toUpperCase();
      return { ok: true, message: `Cuaca diatur ke: ${label}` };
    },
    [hasStarted]
  );

  const getDevDebugTelemetry = useCallback(() => {
    return engineRef.current?.getDevDebugTelemetry() ?? null;
  }, []);

  const getSkillCooldowns = useCallback(() => {
    return engineRef.current?.getHudCooldowns() ?? null;
  }, []);

  const subscribeSkillCooldowns = useCallback((listener: () => void) => {
    return engineRef.current?.subscribeCooldownUpdates(listener) ?? (() => { });
  }, []);

  const getStealthState = useCallback(() => {
    return engineRef.current?.getStealthState() ?? null;
  }, []);

  // Initialize Three.js engine when canvas container mounts
  useEffect(() => {
    if (!containerRef.current || engineRef.current) return;

    const engine = new GameEngine(containerRef.current, characterClass, {
      onUpdateStats: (updater) => {
        setStats((prev) => {
          const next = updater(prev);
          engine.syncPlayerStats(next);
          if (
            next.level > prev.level ||
            next.statPoints !== prev.statPoints ||
            next.skillPoints !== prev.skillPoints
          ) {
            setTimeout(() => handleSaveRoleProgress(false, 'level_up'), 50);
          }
          return next;
        });
      },
      onUpdateQuests: (updater) => {
        setQuests((prev) => {
          const next = updater(prev);
          setTimeout(() => handleSaveRoleProgress(false, 'quest_update'), 50);
          return next;
        });
      },
      onAddItem: (item) => {
        if (item.type === 'blueprint' && item.blueprintId) {
          const bpId = item.blueprintId;
          setStats((prev) => {
            if (prev.unlockedBlueprints?.includes(bpId)) return prev;
            const nextStats = {
              ...prev,
              unlockedBlueprints: [...(prev.unlockedBlueprints || []), bpId],
            };
            statsRef.current = nextStats;
            return nextStats;
          });
          soundManager.playLevelUp();
          addFloatingText(`📜 Resep Terbuka: ${item.nameId}!`, '#fbbf24', 'crit');
          setTimeout(() => handleSaveRoleProgress(false, 'blueprint_unlocked'), 50);
          return;
        }
        setInventory((prev) => {
          const next = addItemToInventory(prev, item, 1);
          inventoryRef.current = next;
          if (item.type === 'consumable') {
            const autoSlots = autoAssignQuickSlots(quickSlotsRef.current, next);
            setQuickSlots(autoSlots);
            quickSlotsRef.current = autoSlots;
          }
          if (item.type === 'material') {
            applyGuildProgressEvent(`material:${item.templateId || item.id}`, item.quantity || 1);
          }
          setTimeout(() => handleSaveRoleProgress(false, 'item_added'), 50);
          return next;
        });
      },
      onAddFloatingText: addFloatingText,
      onInteractNPC: (dialogueIdOrNpcId, actualNpcId) => {
        const npcKey = actualNpcId || dialogueIdOrNpcId;
        const dlg = resolveDialogueNodeForNpc(
          npcKey,
          dialogueIdOrNpcId,
          questsRef.current,
          statsRef.current.level,
          DIALOGUES
        );
        if (dlg) {
          setDialogueState({
            isOpen: true,
            node: dlg,
          });
        }
      },
      onNearbyPrompt: (prompt, action) => {
        promptActionRef.current = action;
        setNearbyPrompt((prev) => (prev === prompt ? prev : prompt));
      },
      onEnemyStatsUpdate: () => { },
      onBossEncounter: (active, name, hp, maxHp, title, combatActive, bossLevel) => {
        setBossState((prev) => {
          if (
            prev.active === active &&
            prev.name === name &&
            prev.hp === hp &&
            prev.maxHp === maxHp &&
            prev.title === title &&
            prev.combatActive === combatActive &&
            prev.level === bossLevel
          ) {
            return prev;
          }
          return { active, name, title, hp, maxHp, combatActive, level: bossLevel };
        });
      },
      onBossDefeated: (name) => {
        setBossVictoryName(name || 'SANG TITAN KUNO OBSIDIAN');
        setTimeout(() => {
          setBossVictoryName(null);
        }, 4500);
      },
      onSpectatorModeChange: (active) => {
        setIsSpectatorMode(active);
        if (engineRef.current) {
          setSpectatorSpeed(engineRef.current.getSpectatorSpeed());
        }
      },
      onPlayerPositionUpdate: (posData) => {
        setPlayerPos((prev) => {
          if (
            Math.abs(prev.x - posData.x) < 0.08 &&
            Math.abs(prev.z - posData.z) < 0.08 &&
            Math.abs((prev.y ?? 0) - (posData.y ?? 0)) < 0.08 &&
            Math.abs(prev.rotationY - posData.rotationY) < 0.05
          ) {
            return prev;
          }
          return { x: posData.x, y: posData.y ?? 0, z: posData.z, rotationY: posData.rotationY };
        });
        setCurrentRegion((prev) => (prev.id === posData.region.id ? prev : posData.region));
        setMapMarkers((prev) => (prev.length === posData.markers.length ? prev : posData.markers));
      },
      onHunterWeaponSwitch: (mode) => {
        setHunterWeaponMode(mode);
        recalculateGearStats(inventoryRef.current, mode);
      },
      onWeaponDrawnChange: (drawn) => {
        setIsWeaponDrawn(drawn);
      },
      onStealthChange: (active) => {
        setIsStealthActive(active);
      },
      onGlacialAimChange: (aiming, targetInfo) => {
        setIsGlacialAiming(aiming);
        setGlacialTarget(targetInfo || null);
      },
      onBowAimChange: (aiming, ratio) => {
        setIsBowAiming(aiming);
        setBowChargeRatio(ratio);
      },
      onArrowVolleyAimChange: (aiming) => {
        setIsArrowVolleyAiming(aiming);
      },
      onCastingUpdate: (casting) => {
        setCastingState(casting);
      },
      onPreviewRoleSelected: (role) => {
        setPreviewRole(role);
      },
      onBoatStateChange: (state) => {
        setBoatState(state);
      },
      onOpenDockShop: (payload) => {
        setDockShopState(payload);
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      },
      onMountHudChange: (st) => {
        setMountHudState(st);
      },
      onOpenStableShop: () => {
        setShopState({ isOpen: true, shopId: 'stable' });
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      },
      onOpenGuildModal: () => {
        setIsGuildModalOpen(true);
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      },
      onGuildProgressEvent: (eventTag, amount) => {
        applyGuildProgressEvent(eventTag, amount ?? 1);
      },
      onWeatherChange: (w) => {
        setWeatherState(w);
      },
      onInteriorFadeChange: (fadingOut) => {
        setInteriorFading(fadingOut);
      },
      onInteriorPortalState: (portalInfo) => {
        setInteriorPortal((prev) => {
          if (!prev && !portalInfo) return prev;
          if (
            prev &&
            portalInfo &&
            prev.label === portalInfo.label &&
            prev.kind === portalInfo.kind &&
            prev.promptText === portalInfo.promptText
          ) {
            return prev;
          }
          return portalInfo;
        });
      },
      onInteriorRoomChange: (roomInfo) => {
        setInteriorRoomInfo(roomInfo);
      },
      onSettlementCheckpointChange: (settlementId) => {
        lastSettlementIdRef.current = settlementId;
      },
      onCheckpointUnlocked: (id, nameId) => {
        setUnlockedCheckpoints((prev) => {
          if (prev.includes(id)) return prev;
          const next = [...prev, id];
          try {
            localStorage.setItem('eldoria_unlocked_checkpoints', JSON.stringify(next));
          } catch { }
          return next;
        });
      },
      onLocalPlayerMove: (moveData) => {
        if (gameModeRef.current === 'multiplayer') {
          multiplayerClient.sendMove({
            ...moveData,
            hp: statsRef.current.hp,
            maxHp: statsRef.current.maxHp,
            level: statsRef.current.level,
          });
        }
      },
      onLocalPlayerAttack: (attackData) => {
        if (gameModeRef.current === 'multiplayer') {
          multiplayerClient.sendAttack(attackData);
        }
      },
      onLocalMonsterHit: (hitData) => {
        if (gameModeRef.current === 'multiplayer') {
          multiplayerClient.sendMonsterHit(hitData);
        }
      },
    });

    if (hasStarted) {
      engine.initFullWorld();
      if (gameMode === 'multiplayer' && multiplayerConfig) {
        engine.setGameMode('multiplayer', multiplayerConfig.playerName);
      } else {
        engine.setGameMode('singleplayer', 'Pahlawan');
      }
      engine.setMenuMode('gameplay');
    } else {
      engine.setMenuMode('main_menu');
    }

    // Asynchronous Staggered Loading + Browser Cache API Asset Preloading (Anti-Freeze)
    let isCancelled = false;
    const runStaggeredInit = async () => {
      // Step 0: Unduh / Verifikasi Aset Statis ke Cache API (`eldoria-assets-v1`, 1x per perangkat)
      await preloadAllGameAssets({
        onProgress: (p) => {
          if (isCancelled) return;
          setInitialLoadProgress(p.percent);
          setLoadingMessage(p.statusText);
          setInitialLoadSubMessage(
            p.fromCache
              ? `Cache API Lokal (${p.totalFiles} berkas • 0% kuota internet)`
              : p.currentFile
                ? `Berkas (${p.loadedFiles}/${p.totalFiles}): ${p.currentFile}`
                : undefined
          );
        },
      });
      if (isCancelled) return;

      // Step 1: Pre-decode all Mage skill SFX audio buffers from local cache into AudioBuffer memory
      await soundManager.preloadMageAudioBuffers();
      if (isCancelled) return;

      // Yield main thread
      await new Promise((r) => requestAnimationFrame(r));
      if (isCancelled) return;

      // Step 2: If starting directly in gameplay, prewarm & compile shaders
      if (hasStarted) {
        engine.prewarmMageShadersInFrustum();
        engine.compileAllShaders();
        if (isCancelled) return;
        await new Promise((r) => requestAnimationFrame(r));
        if (isCancelled) return;
      }

      // Step 3: Wait for 3 stable render frames before dismissing initial loading screen
      let frameCount = 0;
      const countFrames = () => {
        frameCount++;
        if (frameCount >= 3) {
          if (!isCancelled) {
            setIsInitialLoading(false);
          }
        } else {
          requestAnimationFrame(countFrames);
        }
      };
      requestAnimationFrame(countFrames);
    };

    runStaggeredInit();

    engineRef.current = engine;
    engine.syncPlayerStats(stats);

    return () => {
      isCancelled = true;
      engine.destroy();
      engineRef.current = null;
    };
  }, [addFloatingText]);

  // Synchronize player stats with 3D engine mirror for zero-lag combat logic
  useEffect(() => {
    if (engineRef.current && stats) {
      engineRef.current.syncPlayerStats(stats);
    }
  }, [stats]);

  // Synchronize player character class model if changed dynamically
  useEffect(() => {
    if (engineRef.current && hasStarted) {
      engineRef.current.setCharacterClass(characterClass);
    }
  }, [characterClass, hasStarted]);

  // Connect to Socket.io when entering Multiplayer Mode
  useEffect(() => {
    if (!hasStarted || gameMode !== 'multiplayer' || !multiplayerConfig) return;

    multiplayerClient.connect(
      {
        serverUrl: multiplayerConfig.serverUrl,
        roomName: multiplayerConfig.roomName,
        playerName: multiplayerConfig.playerName,
        charClass: multiplayerConfig.charClass,
        gender: stats.gender || multiplayerConfig.gender || 'male',
        subclass: stats.subclass || null,
        level: stats.level,
        hp: stats.hp,
        maxHp: stats.maxHp,
        initialPos: { x: playerPos.x, y: 0.5, z: playerPos.z, rotationY: playerPos.rotationY },
      },
      {
        onConnected: () => {
          addFloatingText(`Online! Terhubung ke room: ${multiplayerConfig.roomName}`, '#4ade80', 'crit');
          soundManager.playLevelUp();
        },
        onConnectError: (err) => {
          addFloatingText(`Koneksi Gagal: ${err}`, '#ef4444', 'damage');
        },
        onDisconnected: (reason) => {
          addFloatingText(`Terputus dari server: ${reason}`, '#f87171', 'damage');
        },
        onCurrentPlayers: (players) => {
          setMultiplayerPlayers(players);
          Object.values(players).forEach((p) => {
            if (p.name !== multiplayerConfig.playerName) {
              engineRef.current?.addOrUpdateRemotePlayer(p);
            }
          });
        },
        onPlayerJoined: (player) => {
          setMultiplayerPlayers((prev) => ({ ...prev, [player.id]: player }));
          if (player.name !== multiplayerConfig.playerName) {
            engineRef.current?.addOrUpdateRemotePlayer(player);
            addFloatingText(`Player "${player.name}" bergabung!`, '#38bdf8', 'info');
          }
        },
        onPlayerMoved: (data) => {
          engineRef.current?.addOrUpdateRemotePlayer(data as any);
        },
        onRemotePlayerAttack: (data) => {
          engineRef.current?.triggerRemotePlayerAttack(data);
        },
        onMonsterDamaged: (data) => {
          engineRef.current?.applyRemoteMonsterDamage(data);
        },
        onMonstersSync: (monsters) => {
          engineRef.current?.applyRemoteMonsterPositions(monsters);
        },
        onPlayerLeft: (id) => {
          setMultiplayerPlayers((prev) => {
            const next = { ...prev };
            const leftPlayer = next[id];
            if (leftPlayer) {
              addFloatingText(`Player "${leftPlayer.name}" meninggalkan room.`, '#94a3b8', 'info');
            }
            delete next[id];
            return next;
          });
          engineRef.current?.removeRemotePlayer(id);
        },
        onChatReceived: (msg) => {
          setMultiplayerMessages((prev) => [...prev, msg]);
          if (!isChatOpen) {
            setUnreadChatCount((prev) => prev + 1);
          }
        },
      }
    );

    return () => {
      multiplayerClient.disconnect();
    };
  }, [hasStarted, gameMode, multiplayerConfig]);

  // Synchronize player level with 3D engine (for visual tier evolutions)
  useEffect(() => {
    if (engineRef.current && stats.level) {
      engineRef.current.setPlayerLevel(stats.level);
    }
  }, [stats.level]);

  // Recalculate stats when gear is equipped/unequipped or consumable maxHp/def buff changes
  const recalculateGearStats = useCallback((items: Item[], explicitRogueMode?: 'dagger' | 'bow') => {
    const mode = explicitRogueMode || engineRef.current?.getHunterWeaponMode?.() || 'dagger';
    setStats((prev) => {
      const updated = computeGearRecalculatedStats(prev, items, mode);
      statsRef.current = updated;
      engineRef.current?.syncPlayerStats(updated);
      return updated;
    });
  }, []);

  const prevBuffVitalsRef = useRef<{ maxHpMult: number; defMult: number }>({
    maxHpMult: 1,
    defMult: 1,
  });

  useEffect(() => {
    return sharedConsumableBuffManager.subscribe(() => {
      const mults = sharedConsumableBuffManager.getActiveBuffMultipliers();
      if (
        mults.maxHpMult !== prevBuffVitalsRef.current.maxHpMult ||
        mults.defMult !== prevBuffVitalsRef.current.defMult
      ) {
        prevBuffVitalsRef.current = { maxHpMult: mults.maxHpMult, defMult: mults.defMult };
        recalculateGearStats(inventoryRef.current);
      }
    });
  }, [recalculateGearStats]);

  const handleEquipItem = (item: Item) => {
    const check = canEquipItem(item, statsRef.current.characterClass, statsRef.current.level);
    if (!item.equipped && !check.allowed) {
      soundManager.playEnhanceFail();
      addFloatingText(check.reasonId || 'Syarat pemakaian belum terpenuhi!', '#ef4444', 'crit');
      return;
    }
    soundManager.playChestOpen();
    const targetSlot = item.type === 'weapon' ? inferWeaponClassAndSlot(item).weaponSlot : null;
    setInventory((prev) => {
      const updated = prev.map((it) => {
        if (it.id === item.id) {
          return { ...it, equipped: !it.equipped };
        }
        if (!item.equipped && it.type === item.type) {
          if (item.type === 'weapon') {
            const itSlot = inferWeaponClassAndSlot(it).weaponSlot;
            if (itSlot === targetSlot) {
              return { ...it, equipped: false };
            }
          } else {
            return { ...it, equipped: false };
          }
        }
        return it;
      });

      inventoryRef.current = updated;
      recalculateGearStats(updated);
      engineRef.current?.syncEquippedWeapons(updated);
      return updated;
    });
  };

  const handleLearnBlueprint = (item: Item) => {
    if (!item.blueprintId) return;
    const bpId = item.blueprintId;
    setStats((prev) => {
      if (prev.unlockedBlueprints?.includes(bpId)) return prev;
      const next = { ...prev, unlockedBlueprints: [...(prev.unlockedBlueprints || []), bpId] };
      statsRef.current = next;
      return next;
    });
    setInventory((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id);
      if (idx === -1) return prev;
      const next = [...prev];
      next.splice(idx, 1);
      inventoryRef.current = next;
      return next;
    });
    soundManager.playLevelUp();
    addFloatingText(`📜 Resep Terbuka: ${item.nameId}!`, '#fbbf24', 'crit');
  };

  const handleAssignQuickSlot = useCallback((slotIndex: 0 | 1 | 2, templateId: string | null) => {
    setQuickSlots((prev) => {
      const next: QuickSlotsTuple = [...prev] as QuickSlotsTuple;
      if (templateId) {
        for (let i = 0; i < 3; i++) {
          if (i !== slotIndex && next[i] === templateId) {
            next[i] = null;
          }
        }
      }
      next[slotIndex] = templateId;
      quickSlotsRef.current = next;
      return next;
    });
    soundManager.playMenuClick();
    setTimeout(() => handleSaveRoleProgress(false, 'quickslot_updated'), 50);
  }, [handleSaveRoleProgress]);

  const handleUseConsumable = useCallback((rawItem: Item) => {
    const item = resolveConsumableItem(rawItem);
    if (!item.consumableEffect) return;

    const consumeRes = sharedConsumableBuffManager.consume(item);
    if (!consumeRes.ok) {
      soundManager.playEnhanceFail();
      addFloatingText(consumeRes.reasonId || 'Masih Cooldown!', '#f59e0b', 'info');
      return;
    }

    const eff = consumeRes.resolved.consumableEffect!;
    if (consumeRes.category === 'food') {
      soundManager.playEatFood();
    } else {
      soundManager.playDrinkPotion(eff.cooldownGroup === 'elixir');
    }

    const mode = engineRef.current?.getHunterWeaponMode?.() || 'dagger';
    const mults = sharedConsumableBuffManager.getActiveBuffMultipliers();
    prevBuffVitalsRef.current = { maxHpMult: mults.maxHpMult, defMult: mults.defMult };

    let gainedHp = 0;
    let gainedMp = 0;
    let gainedStm = eff.staminaRestore || 0;

    setStats((prev) => {
      const recomputed = computeGearRecalculatedStats(
        prev,
        inventoryRef.current,
        mode,
        mults.maxHpMult,
        mults.defMult
      );
      gainedHp =
        (eff.hpRestore || 0) +
        (eff.hpRestorePercent ? Math.round(recomputed.maxHp * eff.hpRestorePercent) : 0);
      gainedMp =
        (eff.mpRestore || 0) +
        (eff.mpRestorePercent ? Math.round(recomputed.maxMp * eff.mpRestorePercent) : 0);
      const next: PlayerStats = {
        ...recomputed,
        hp: Math.min(recomputed.maxHp, recomputed.hp + gainedHp),
        mp: Math.min(recomputed.maxMp, recomputed.mp + gainedMp),
        stamina: Math.min(recomputed.maxStamina, recomputed.stamina + gainedStm),
      };
      statsRef.current = next;
      engineRef.current?.syncPlayerStats(next);
      return next;
    });

    if (gainedHp > 0) {
      addFloatingText(`+${gainedHp} HP`, '#66bb6a', 'heal');
    }
    if (gainedMp > 0) {
      addFloatingText(`+${gainedMp} MP`, '#4fc3f7', 'heal');
    }
    if (gainedStm > 0) {
      addFloatingText(`+${gainedStm} Stamina`, '#fbbf24', 'info');
    }
    if (consumeRes.category === 'food' || consumeRes.category === 'drink') {
      addFloatingText(
        `${item.icon} Buff Aktif: ${eff.buffSummaryId || item.nameId}`,
        consumeRes.category === 'food' ? '#fbbf24' : '#22d3ee',
        'crit'
      );
    }

    // Consume 1 unit cleanly (supports stacked quantities)
    const targetTpl = resolveConsumableCanonicalId(item);
    setInventory((prev) => {
      const idx = prev.findIndex(
        (i) => i.id === item.id || (i.type === 'consumable' && resolveConsumableCanonicalId(i) === targetTpl)
      );
      if (idx === -1) return prev;
      const copy = [...prev];
      const currentQty = copy[idx].quantity || 1;
      if (currentQty > 1) {
        copy[idx] = { ...copy[idx], quantity: currentQty - 1 };
      } else {
        copy.splice(idx, 1);
      }
      inventoryRef.current = copy;
      return copy;
    });

    setTimeout(() => handleSaveRoleProgress(false, 'consumable_used'), 50);
  }, [addFloatingText, handleSaveRoleProgress]);

  const handleTriggerQuickSlot = useCallback((slotIndex: 0 | 1 | 2) => {
    const tplId = quickSlotsRef.current[slotIndex];
    if (!tplId) {
      addFloatingText(`Quick-Slot [${slotIndex + 1}] kosong — pasang dari Tas [I]`, '#9ca3af', 'info');
      return;
    }
    const found = inventoryRef.current.find(
      (it) => it.type === 'consumable' && resolveConsumableCanonicalId(it) === tplId
    );
    if (!found) {
      soundManager.playEnhanceFail();
      addFloatingText(`Stok Quick-Slot [${slotIndex + 1}] habis!`, '#ef4444', 'info');
      return;
    }
    handleUseConsumable(found);
  }, [addFloatingText, handleUseConsumable]);

  const handleAllocateStatPoint = (stat: 'strength' | 'agility' | 'intelligence') => {
    setStats((prev) => {
      if (prev.statPoints <= 0) return prev;
      const next = {
        ...prev,
        statPoints: prev.statPoints - 1,
        [stat]: prev[stat] + 1,
      };

      if (stat === 'strength') {
        next.baseAttack += 1.5;
        next.maxHp += 5;
        next.hp = Math.min(next.maxHp, next.hp + 5);
      } else if (stat === 'intelligence') {
        next.maxMp += 8;
        next.mp = Math.min(next.maxMp, next.mp + 8);
      }

      engineRef.current?.syncPlayerStats(next);
      return next;
    });
  };

  const handleUpgradeSkill = (slot: SkillSlotKey) => {
    setStats((prev) => {
      if ((prev.skillPoints ?? 0) <= 0) return prev;
      const curSkills = prev.skillLevels || { basic: 1, q: 1, e: 1, r: 1, f: 1 };
      const curLv = curSkills[slot] ?? 1;
      if (curLv >= MAX_SKILL_UPGRADE_LEVEL) return prev;
      const next: PlayerStats = {
        ...prev,
        skillPoints: prev.skillPoints - 1,
        skillLevels: {
          ...curSkills,
          [slot]: curLv + 1,
        },
      };
      engineRef.current?.syncPlayerStats(next);
      return next;
    });
    setTimeout(() => handleSaveRoleProgress(false, 'skill_upgrade'), 50);
  };

  const handleChangeGender = (gender: GenderType) => {
    setPreviewGender(gender);
    engineRef.current?.setPlayerGender(gender);
    engineRef.current?.syncEquippedWeapons(inventoryRef.current);
    setStats((prev) => {
      const next: PlayerStats = { ...prev, gender };
      statsRef.current = next;
      engineRef.current?.syncPlayerStats(next);
      return next;
    });
    addFloatingText(
      gender === 'female' ? 'Penampilan: Wanita ♀' : 'Penampilan: Pria ♂',
      '#e879f9',
      'info'
    );
    setTimeout(() => handleSaveRoleProgress(false, 'gender_change'), 50);
  };

  const handleSelectSubclass = (subclass: SubclassId) => {
    const def = SUBCLASS_DEFINITIONS[subclass];
    if (!def) return;
    setStats((prev) => {
      if (prev.level < SUBCLASS_UNLOCK_LEVEL || def.charClass !== prev.characterClass) {
        return prev;
      }
      const withSub: PlayerStats = { ...prev, subclass };
      const recomputed = computeGearRecalculatedStats(withSub, inventoryRef.current);
      if (subclass === 'vanguard') {
        recomputed.hp = recomputed.maxHp;
      }
      statsRef.current = recomputed;
      engineRef.current?.syncPlayerStats(recomputed);
      return recomputed;
    });
    addFloatingText(`✨ Subclass Aktif: ${def.name} (${def.title})!`, def.accentHex, 'crit');
    setTimeout(() => handleSaveRoleProgress(false, 'subclass_select'), 50);
  };

  const handleClaimQuestReward = (questId: string) => {
    setQuests((prev) =>
      prev.map((q) => {
        if (q.id === questId && q.completed && !q.claimed) {
          // Grant rewards with full Lv. 1-100 progression & multi-level-up handling
          setStats((st) => {
            const { nextStats, levelsGained, newLevel } = grantPlayerExp(st, q.rewardExp, q.rewardGold);
            engineRef.current?.syncPlayerStats(nextStats);
            if (levelsGained > 0) {
              soundManager.playLevelUp();
              addFloatingText(`LEVEL UP! Level ${newLevel}`, '#ffd700', 'crit');
            }
            return nextStats;
          });

          if (q.rewardItem) {
            setInventory((inv) => [...inv, q.rewardItem!]);
            addFloatingText(`Dapat: ${q.rewardItem.nameId}!`, '#ffd700', 'info');
          }

          addFloatingText(`+${q.rewardExp} EXP!`, '#42a5f5', 'exp');
          addFloatingText(`+${q.rewardGold} Gold!`, '#ffca28', 'exp');
          setTimeout(() => handleSaveRoleProgress(false, 'quest_claimed'), 50);

          return { ...q, claimed: true };
        }
        return q;
      })
    );
  };

  const handleBuyItem = (item: Item, totalCost: number, quantity: number) => {
    if (stats.gold < totalCost) {
      addFloatingText('Emas tidak cukup!', '#ef4444', 'crit');
      return;
    }
    if (item.type === 'blueprint' && item.blueprintId) {
      const bpId = item.blueprintId;
      if (stats.unlockedBlueprints?.includes(bpId)) {
        addFloatingText('Resep ini sudah kamu kuasai!', '#f59e0b', 'info');
        return;
      }
      setStats((prev) => {
        const nextStats = {
          ...prev,
          gold: prev.gold - totalCost,
          unlockedBlueprints: [...(prev.unlockedBlueprints || []), bpId],
        };
        statsRef.current = nextStats;
        return nextStats;
      });
      soundManager.playLevelUp();
      addFloatingText(`📜 Resep Terbuka: ${item.nameId}!`, '#fbbf24', 'crit');
      setTimeout(() => handleSaveRoleProgress(false, 'blueprint_bought'), 50);
      return;
    }

    setStats((prev) => ({ ...prev, gold: prev.gold - totalCost }));
    setInventory((prev) => {
      const next = addItemToInventory(prev, item, quantity);
      inventoryRef.current = next;
      if (item.type === 'consumable') {
        const autoSlots = autoAssignQuickSlots(quickSlotsRef.current, next);
        setQuickSlots(autoSlots);
        quickSlotsRef.current = autoSlots;
      }
      return next;
    });
    soundManager.playChestOpen();
    addFloatingText(`Beli: ${item.nameId} (${quantity}x)`, '#ffd700', 'info');
    setTimeout(() => handleSaveRoleProgress(false, 'shop_purchase'), 50);
  };

  const handleSellItem = (item: Item, sellPrice: number) => {
    setStats((prev) => ({ ...prev, gold: prev.gold + sellPrice }));
    setInventory((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id);
      if (idx === -1) return prev;
      const updated = [...prev];
      const currentQty = updated[idx].quantity || 1;
      let removedEquipped = false;
      if (currentQty > 1) {
        updated[idx] = { ...updated[idx], quantity: currentQty - 1 };
      } else {
        const [removed] = updated.splice(idx, 1);
        removedEquipped = Boolean(removed.equipped);
      }
      inventoryRef.current = updated;
      if (removedEquipped) {
        recalculateGearStats(updated);
        engineRef.current?.syncEquippedWeapons(updated);
      }
      return updated;
    });
    soundManager.playLevelUp();
    addFloatingText(`+${sellPrice} Gold (Terjual: ${item.nameId})`, '#4caf50', 'exp');
    setTimeout(() => handleSaveRoleProgress(false, 'shop_sell'), 50);
  };

  const handleCraftWeapon = (recipe: WeaponRecipe): { ok: boolean; message: string } => {
    const unlocked = statsRef.current.unlockedBlueprints || [];
    if (recipe.requiresBlueprintUnlock && !unlocked.includes(recipe.blueprintId)) {
      return { ok: false, message: `Butuh ${recipe.blueprintNameId} terlebih dahulu!` };
    }
    if (statsRef.current.gold < recipe.goldCost) {
      return { ok: false, message: 'Gold tidak mencukupi untuk menempa senjata ini.' };
    }
    const consumeRes = consumeMaterialsFromInventory(inventoryRef.current, recipe.materials);
    if (!consumeRes.ok) {
      return { ok: false, message: 'Bahan tempa belum mencukupi.' };
    }
    const forgedWeapon = buildWeaponInstance(recipe.resultItemId);
    if (!forgedWeapon) {
      return { ok: false, message: 'Resep senjata tidak ditemukan.' };
    }

    const nextInv = [...consumeRes.updated, forgedWeapon];
    setInventory(nextInv);
    inventoryRef.current = nextInv;
    setStats((prev) => {
      const next = { ...prev, gold: Math.max(0, prev.gold - recipe.goldCost) };
      statsRef.current = next;
      return next;
    });
    soundManager.playAnvilForge(false);
    addFloatingText(`🔨 Berhasil Menempa ${forgedWeapon.nameId}!`, '#fb923c', 'crit');
    setTimeout(() => handleSaveRoleProgress(false, 'weapon_crafted'), 50);
    return {
      ok: true,
      message: `Berhasil menempa ${forgedWeapon.nameId}! Cek Tas Penyimpanan untuk memakainya.`,
    };
  };

  const handleEnhanceItem = (
    item: Item
  ): { ok: boolean; success: boolean; message: string; newLevel: number } => {
    const plan = getEnhanceCost(item);
    if (plan.isMax) {
      return { ok: false, success: false, message: 'Senjata sudah mencapai level maksimal (+15).', newLevel: plan.currentLevel };
    }
    if (statsRef.current.gold < plan.gold) {
      addFloatingText('Gold tidak cukup!', '#ef4444', 'crit');
      return { ok: false, success: false, message: 'Gold tidak mencukupi.', newLevel: plan.currentLevel };
    }

    const consumeRes = consumeMaterialsFromInventory(inventoryRef.current, [
      { itemId: 'mat_enhance_stone', count: plan.stones },
    ]);
    if (!consumeRes.ok) {
      addFloatingText('Butuh Batu Tempa!', '#ef4444', 'crit');
      return {
        ok: false,
        success: false,
        message: `Butuh ${plan.stones}x Batu Tempa untuk enhance ini.`,
        newLevel: plan.currentLevel,
      };
    }

    setStats((prev) => {
      const next = { ...prev, gold: Math.max(0, prev.gold - plan.gold) };
      statsRef.current = next;
      return next;
    });

    const attempt = applyEnhanceAttempt(item);
    const updatedInv = consumeRes.updated.map((it) =>
      it.id === item.id ? attempt.updatedItem : it
    );
    setInventory(updatedInv);
    inventoryRef.current = updatedInv;

    if (attempt.success) {
      if (item.equipped) {
        recalculateGearStats(updatedInv);
        engineRef.current?.syncEquippedWeapons(updatedInv);
      }
      soundManager.playAnvilForge(true);
      const auraNote =
        attempt.newLevel === 7
          ? ' ✨ Aura Kilau Senjata Aktif!'
          : attempt.newLevel === 12
            ? ' 🌟 Aura Mitik +12 Aktif!'
            : '';
      addFloatingText(
        `✨ Enhance Berhasil! ${attempt.updatedItem.nameId} (+${attempt.newLevel})${auraNote}`,
        '#38bdf8',
        'crit'
      );
      setTimeout(() => handleSaveRoleProgress(false, 'item_enhanced'), 50);
      return {
        ok: true,
        success: true,
        message: `Sukses! ${attempt.updatedItem.nameId} meningkat ke +${attempt.newLevel}.${auraNote}`,
        newLevel: attempt.newLevel,
      };
    } else {
      soundManager.playEnhanceFail();
      addFloatingText(
        `Tempa Gagal — ${item.nameId} tetap aman di +${attempt.previousLevel}!`,
        '#f59e0b',
        'info'
      );
      setTimeout(() => handleSaveRoleProgress(false, 'item_enhance_fail'), 50);
      return {
        ok: true,
        success: false,
        message: `Tempa Gagal! Untungnya ${item.nameId} tidak hancur dan tetap utuh di +${attempt.previousLevel}.`,
        newLevel: attempt.previousLevel,
      };
    }
  };

  const handleCookRecipe = (recipe: CookingRecipe): { ok: boolean; message: string } => {
    const resultDef = CONSUMABLE_CATALOG[recipe.resultItemId];
    if (!resultDef) {
      return { ok: false, message: 'Resep masakan tidak ditemukan.' };
    }
    if (statsRef.current.gold < recipe.goldCost) {
      return { ok: false, message: 'Gold tidak mencukupi untuk memasak resep ini.' };
    }
    const consumeRes = consumeMaterialsFromInventory(inventoryRef.current, recipe.ingredients);
    if (!consumeRes.ok) {
      return { ok: false, message: 'Bahan masakan belum mencukupi.' };
    }

    const nextInv = addItemToInventory(consumeRes.updated, resultDef, recipe.outputCount);
    setInventory(nextInv);
    inventoryRef.current = nextInv;
    const autoSlots = autoAssignQuickSlots(quickSlotsRef.current, nextInv);
    setQuickSlots(autoSlots);
    quickSlotsRef.current = autoSlots;

    setStats((prev) => {
      const next = { ...prev, gold: Math.max(0, prev.gold - recipe.goldCost) };
      statsRef.current = next;
      return next;
    });

    soundManager.playEatFood();
    addFloatingText(`🍳 Berhasil Membuat ${recipe.outputCount}x ${resultDef.nameId}!`, '#fbbf24', 'crit');
    setTimeout(() => handleSaveRoleProgress(false, 'cooked_item'), 50);
    return {
      ok: true,
      message: `Berhasil membuat ${recipe.outputCount}x ${resultDef.nameId}! Tersimpan ke Tas & Quick-Slot.`,
    };
  };

  const handleDialogueOption = (option: DialogueNode['options'][0]) => {
    if (option.action === 'close') {
      engineRef.current?.endNpcConversation();
      setDialogueState({ isOpen: false, node: null });
    } else if (option.action === 'openShop') {
      engineRef.current?.endNpcConversation();
      setDialogueState({ isOpen: false, node: null });
      setShopState({
        isOpen: true,
        shopId: option.shopType || 'blacksmith',
      });
    } else if (option.action === 'heal') {
      setStats((prev) => ({ ...prev, hp: prev.maxHp, mp: prev.maxMp }));
      addFloatingText('Sembuh Sepenuhnya!', '#66bb6a', 'heal');
      setDialogueState({ isOpen: true, node: DIALOGUES['healed_blessing'] });
    } else if (option.action === 'completeQuest') {
      if (option.questId) {
        handleClaimQuestReward(option.questId);
      }
      engineRef.current?.endNpcConversation();
      setDialogueState({ isOpen: false, node: null });
    } else if (option.action === 'acceptQuest') {
      if (option.questId) {
        const targetId = option.questId;
        const existing = questsRef.current.find((q) => q.id === targetId);
        if (existing) {
          if (targetId === 'quest_talk_elder') {
            setQuests((prev) =>
              prev.map((q) => (q.id === targetId ? { ...q, currentCount: 1, completed: true } : q))
            );
            addFloatingText('Misi Selesai: Panggilan Lembah Kuno!', '#69f0ae', 'crit');
          } else {
            addFloatingText(`Misi Aktif: ${existing.titleId}`, '#fbbf24', 'info');
          }
        } else if (QUEST_REGISTRY[targetId]) {
          const newQuest = toQuestModel(QUEST_REGISTRY[targetId]);
          setQuests((prev) => {
            if (prev.some((q) => q.id === newQuest.id)) return prev;
            return [newQuest, ...prev];
          });
          soundManager.playLevelUp();
          addFloatingText(`📜 Misi Sampingan Diterima: ${newQuest.titleId}`, '#38bdf8', 'crit');
        }
      }
      engineRef.current?.endNpcConversation();
      setDialogueState({ isOpen: false, node: null });
    } else if (option.nextId && DIALOGUES[option.nextId]) {
      setDialogueState({ isOpen: true, node: DIALOGUES[option.nextId] });
    }
  };

  useEffect(() => {
    engineRef.current?.syncNpcQuestIndicators(quests, stats.level);
  }, [quests, stats.level, isLoadingGameplay]);

  // Keyboard shortcut listener for UI toggles
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      // 1. Cek apakah user sedang mengetik di input box / chat / text field
      const activeElement = document.activeElement as HTMLElement | null;
      const activeTag = (activeElement?.tagName || '').toLowerCase();
      const isTyping =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        Boolean(activeElement?.isContentEditable);

      if (isTyping) {
        if (e.key === 'Escape') {
          activeElement?.blur();
        }
        return;
      }

      // 2. Escape key handling
      if (e.key === 'Escape') {
        if (!hasStarted) return;

        // If settings modal is open, close it
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
          return;
        }

        // If UI was hidden, restore it first on Escape
        if (!isUIVisible) {
          setIsUIVisible(true);
          engineRef.current?.setHudHidden(false);
          return;
        }

        // If any sub-modal is open, close that first
        if (
          isInventoryOpen ||
          isStatsOpen ||
          isQuestsOpen ||
          isHelpOpen ||
          isMapOpen ||
          shopState.isOpen ||
          dockShopState?.isOpen ||
          isGuildModalOpen ||
          dialogueState.isOpen
        ) {
          setIsInventoryOpen(false);
          setIsStatsOpen(false);
          setIsQuestsOpen(false);
          setIsHelpOpen(false);
          setIsMapOpen(false);
          setShopState((prev) => ({ ...prev, isOpen: false }));
          setDockShopState(null);
          setIsGuildModalOpen(false);
          setDialogueState({ isOpen: false, node: null });
          return;
        }

        // Toggle Pause Menu:
        // - Single Player: Hentikan loop animasi Three.js & monster
        // - Multiplayer: Tampilkan menu tanpa menghentikan waktu/loop game
        setIsPauseMenuOpen((prev) => !prev);
        return;
      }

      // 3. Jika game belum dimulai, atau sedang di Pause menu / Settings / Dialog, jangan picu shortcut game
      if (!hasStarted || isPauseMenuOpen || isSettingsOpen || dialogueState.isOpen) {
        return;
      }

      // 4. Shortcut toggles
      if (e.key === 'F3' || e.code === 'F3') {
        e.preventDefault();
        handleToggleSpectator(false);
        return;
      }

      const key = e.key.toLowerCase();
      if (!isInventoryOpen && !isStatsOpen && !isQuestsOpen && !isHelpOpen && !isMapOpen && !shopState.isOpen && !dockShopState?.isOpen && !isGuildModalOpen && !isChatOpen) {
        if (e.code === 'Digit1' || key === '1') {
          e.preventDefault();
          handleTriggerQuickSlot(0);
          return;
        } else if (e.code === 'Digit2' || key === '2') {
          e.preventDefault();
          handleTriggerQuickSlot(1);
          return;
        } else if (e.code === 'Digit3' || key === '3') {
          e.preventDefault();
          handleTriggerQuickSlot(2);
          return;
        }
      }
      if (key === 'i') {
        setIsInventoryOpen((prev) => !prev);
      } else if (key === 'b') {
        setShopState((prev) => ({ ...prev, isOpen: !prev.isOpen }));
      } else if (key === 'c') {
        setIsStatsOpen((prev) => !prev);
      } else if (key === 'l') {
        setIsQuestsOpen((prev) => !prev);
      } else if (key === 'h') {
        if (isSpectatorMode || !isUIVisible) {
          e.preventDefault();
          setIsUIVisible((prev) => {
            const next = !prev;
            engineRef.current?.setHudHidden(!next);
            return next;
          });
        } else {
          setIsHelpOpen((prev) => !prev);
        }
      } else if (key === 'm') {
        setIsMapOpen((prev) => !prev);
      } else if (key === 'k') {
        handleToggleTouchControls();
        addFloatingText(showTouchControls ? 'Kontroler Layar: Disembunyikan (Off)' : 'Kontroler Layar: Ditampilkan (On)', '#f59e0b', 'info');
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [
    hasStarted,
    isPauseMenuOpen,
    isSettingsOpen,
    isInventoryOpen,
    isStatsOpen,
    isQuestsOpen,
    isHelpOpen,
    isMapOpen,
    shopState.isOpen,
    dockShopState?.isOpen,
    isGuildModalOpen,
    dialogueState.isOpen,
    showTouchControls,
    isSpectatorMode,
    isUIVisible,
    isChatOpen,
    handleToggleSpectator,
    handleTriggerQuickSlot,
  ]);

  const isLoadingScreenActive = isInitialLoading || isLoadingGameplay || isLoadingFadeOut;
  const isPortraitBlocking = isPortrait && !bypassPortrait;
  const isFullModalOpen =
    isPauseMenuOpen ||
    isSettingsOpen ||
    isInventoryOpen ||
    isStatsOpen ||
    isQuestsOpen ||
    isHelpOpen ||
    isMapOpen ||
    dialogueState.isOpen ||
    shopState.isOpen ||
    Boolean(dockShopState?.isOpen) ||
    isGuildModalOpen ||
    isAuthModalOpen;
  const isGameplayHudVisible = hasStarted && !isLoadingScreenActive && !isPortraitBlocking;
  const isGameplayTouchControlsActive =
    isGameplayHudVisible &&
    !isFullModalOpen &&
    !isSpectatorMode &&
    showTouchControls;

  return (
    <div
      style={
        !hasStarted
          ? {
            background:
              'radial-gradient(ellipse 75% 52% at 50% 48%, rgba(147, 197, 253, 0.18) 0%, rgba(19, 27, 51, 0) 68%), linear-gradient(180deg, #131b33 0%, #1f2b4d 54%, #131b33 100%)',
          }
          : undefined
      }
      className={`relative w-full h-[100dvh] overflow-hidden bg-stone-950 select-none ${isMobileUi ? 'is-mobile-ui' : ''
        } ${isMobileLandscape ? 'is-mobile-landscape' : ''}`}
    >
      {/* 3D WebGL Canvas Viewport - Strictly isolated at base layer (z-index: 0) */}
      <div
        ref={containerRef}
        id="webgl-canvas-container"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          opacity: 1,
          visibility: 'visible',
          zIndex: 0,
          pointerEvents: 'auto',
        }}
        className="absolute inset-0 w-full h-full cursor-crosshair z-0 pointer-events-auto"
      />

      {/* Main Menu Overlay (Single Player & Multiplayer Mode Selection) */}
      <MainMenu
        isOpen={!hasStarted}
        onStartSinglePlayer={handleStartSinglePlayer}
        onStartMultiplayer={handleStartMultiplayer}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onMenuModeChange={handleMenuModeChange}
        onPlayRoleAction={(role) => engineRef.current?.playRoleSelectAction(role)}
        onSelectPreviewRole={handleSelectPreviewRole}
        selectedPreviewRole={previewRole}
        onSelectPreviewGender={handleSelectPreviewGender}
        selectedPreviewGender={previewGender}
        onSyncPreviewSkins={handleSyncPreviewSkins}
        onInspectModeChange={handleInspectModeChange}
      />

      {/* Initial Website Pre-Render & Gameplay Transition Loading Screen Overlay */}
      <LoadingScreen
        isLoading={isInitialLoading || isLoadingGameplay}
        isFadingOut={isLoadingFadeOut}
        progress={isInitialLoading ? initialLoadProgress : loadingProgress}
        message={loadingMessage}
        subMessage={isInitialLoading ? initialLoadSubMessage : undefined}
      />

      {/* Primary In-Game HUD Overlay (strictly unmounted during Loading, Menu, RoleSelect, & Portrait lock) */}
      {isGameplayHudVisible && (
        <>
          <HUD
            stats={stats}
            quests={quests}
            floatingTexts={floatingTexts}
            nearbyPrompt={nearbyPrompt}
            interiorPortal={interiorPortal}
            interiorRoomInfo={interiorRoomInfo}
            onExitInterior={() => engineRef.current?.exitCurrentInterior()}
            onPromptClick={() => {
              if (promptActionRef.current) {
                promptActionRef.current();
              }
            }}
            onOpenInventory={() => setIsInventoryOpen(true)}
            onOpenShop={() => setShopState((prev) => ({ ...prev, isOpen: true }))}
            onOpenStats={() => setIsStatsOpen(true)}
            onOpenQuests={() => setIsQuestsOpen(true)}
            onOpenHelp={() => setIsHelpOpen(true)}
            onOpenMap={() => setIsMapOpen(true)}
            onPerformAttack={() => engineRef.current?.performBasicAttack()}
            onAttackStart={() => engineRef.current?.startBasicAttack()}
            onAttackEnd={() => engineRef.current?.releaseBasicAttack()}
            onCastSkill={(slot) => engineRef.current?.castSkill(slot)}
            onAimSkillStart={(slot) => {
              if (slot === 1) {
                if (characterClass === 'mage') {
                  engineRef.current?.startAimGlacialBarrage();
                } else if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.startAimAstralEagle();
                } else if (characterClass === 'rogue') {
                  engineRef.current?.startDaggerQHold();
                }
              } else if (slot === 4) {
                if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.startAimArrowVolley();
                }
              }
            }}
            onAimSkillMove={(slot, delta) => {
              if (slot === 1) {
                if (characterClass === 'mage') {
                  engineRef.current?.updateAimGlacialBarrage(delta.x, delta.y);
                } else if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.rotateCameraByDelta(-delta.x * 0.45, -delta.y * 0.45);
                }
              } else if (slot === 4) {
                if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.updateAimArrowVolley(delta.x, delta.y);
                }
              }
            }}
            onAimSkillEnd={(slot, isCancelled) => {
              if (slot === 1) {
                if (characterClass === 'mage') {
                  engineRef.current?.releaseAimGlacialBarrage(isCancelled);
                } else if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.releaseAimAstralEagle(isCancelled);
                } else if (characterClass === 'rogue') {
                  engineRef.current?.releaseDaggerQHold(isCancelled);
                }
              } else if (slot === 4) {
                if (characterClass === 'rogue' && hunterWeaponMode === 'bow') {
                  engineRef.current?.releaseAimArrowVolley(isCancelled);
                }
              }
            }}
            onMobileAimStart={(slot) => engineRef.current?.startMobileSkillAim(slot)}
            onMobileAimMove={(slot, nx, ny, overCancel) =>
              engineRef.current?.updateMobileSkillAim(slot, nx, ny, overCancel)
            }
            onMobileAimEnd={(slot, isCancelled, isQuickTap) =>
              engineRef.current?.releaseMobileSkillAim(slot, isCancelled, isQuickTap)
            }
            isTouchControlsVisible={isGameplayTouchControlsActive}
            isModalOpen={isFullModalOpen}
            isGlacialAiming={isGlacialAiming}
            glacialTarget={glacialTarget}
            isBowAiming={isBowAiming}
            bowChargeRatio={bowChargeRatio}
            isArrowVolleyAiming={isArrowVolleyAiming}
            onJump={() => engineRef.current?.jump()}
            onDash={() => engineRef.current?.performDash()}
            onRotateCamera={(dx, dy) => engineRef.current?.rotateCameraByDelta(dx, dy)}
            onZoomCamera={(dz) => engineRef.current?.zoomCameraByDelta(dz)}
            bossState={bossState}
            bossVictoryName={bossVictoryName}
            isMuted={isMuted}
            onToggleMute={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              soundManager.setMuted(nextMuted);
              updateDeviceSettings({
                audio: {
                  isMuted: nextMuted,
                  bgmVolume: soundManager.getBgmVolume(),
                  sfxVolume: soundManager.getSfxVolume(),
                },
              });
            }}
            isMusicPlaying={isMusicPlaying}
            onToggleMusic={() => {
              const active = soundManager.toggleBGM();
              setIsMusicPlaying(active);
            }}
            playerPos={playerPos}
            currentRegion={currentRegion}
            mapMarkers={mapMarkers}
            hunterWeaponMode={hunterWeaponMode}
            onSwitchHunterWeapon={() => engineRef.current?.switchHunterWeapon()}
            isWeaponDrawn={isWeaponDrawn}
            onToggleWeaponDrawn={() => engineRef.current?.toggleWeaponDrawn()}
            isSpectatorMode={isSpectatorMode}
            isUIVisible={isUIVisible}
            onToggleSpectator={() => handleToggleSpectator(false)}
            onLandSpectator={() => handleToggleSpectator(true)}
            castingState={castingState}
            gameMode={gameMode}
            multiplayerInfo={
              gameMode === 'multiplayer' && multiplayerConfig
                ? {
                  isConnected: multiplayerClient.isConnectedStatus(),
                  roomName: multiplayerConfig.roomName,
                  onlineCount: Object.keys(multiplayerPlayers).length + 1,
                  playerName: multiplayerConfig.playerName,
                }
                : undefined
            }
            onToggleChat={() => {
              setIsChatOpen((prev) => !prev);
              setUnreadChatCount(0);
            }}
            unreadChatCount={unreadChatCount}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenMenu={() => setIsPauseMenuOpen(true)}
            onSaveGame={() => handleSaveRoleProgress(true)}
            stealthActive={isStealthActive}
            getSkillCooldowns={getSkillCooldowns}
            subscribeSkillCooldowns={subscribeSkillCooldowns}
            getStealthState={getStealthState}
            showTouchControls={showTouchControls}
            onToggleTouchControls={handleToggleTouchControls}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            quickSlots={quickSlots}
            inventory={inventory}
            onTriggerQuickSlot={handleTriggerQuickSlot}
            boatState={boatState}
            onToggleBoatFullSail={() => engineRef.current?.toggleBoatFullSail()}
            onDismountBoat={() => engineRef.current?.dismountBoat()}
            mountHudState={mountHudState}
            onToggleMount={() => engineRef.current?.togglePlayerMount()}
            weatherState={weatherState}
            activeGuildContracts={stats.activeGuildContracts || []}
            onOpenGuild={() => setIsGuildModalOpen(true)}
          />

          {/* Spectator Freecam HUD & Speed Controls Overlay */}
          <CameraControls
            isSpectatorMode={isSpectatorMode}
            spectatorSpeed={spectatorSpeed}
            isUIVisible={isUIVisible}
            playerPos={playerPos}
            currentRegion={currentRegion}
            onToggleUIVisibility={() => {
              setIsUIVisible((prev) => {
                const next = !prev;
                engineRef.current?.setHudHidden(!next);
                return next;
              });
            }}
            onToggleSpectator={() => handleToggleSpectator(false)}
            onLandSpectator={() => handleToggleSpectator(true)}
            onAdjustSpeed={(delta) => {
              engineRef.current?.adjustSpectatorSpeed(delta);
              if (engineRef.current) {
                setSpectatorSpeed(engineRef.current.getSpectatorSpeed());
              }
            }}
            gameEngine={engineRef.current}
          />

          {/* Multiplayer In-Game Chat Box */}
          {gameMode === 'multiplayer' && (
            <div className={`transition-opacity duration-200 ${isUIVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
              <MultiplayerChat
                isOpen={isChatOpen}
                onClose={() => setIsChatOpen(false)}
                messages={multiplayerMessages}
                onSendMessage={(text) => {
                  multiplayerClient.sendChat(text);
                }}
                localPlayerName={multiplayerConfig?.playerName || 'Pahlawan'}
                roomName={multiplayerConfig?.roomName || 'World-1'}
                onlineCount={Object.keys(multiplayerPlayers).length + 1}
              />
            </div>
          )}

          {/* Virtual Joystick for Touch / Mobile devices (Strictly non-rendered outside active gameplay) */}
          {isGameplayTouchControlsActive && (
            <div className={`transition-opacity duration-200 ${isUIVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
              <VirtualJoystick
                isVisible={isGameplayTouchControlsActive && isUIVisible}
                onMove={(vec) => {
                  if (engineRef.current) {
                    engineRef.current.joystickVector = vec;
                  }
                }}
                onHide={handleToggleTouchControls}
                quickSlots={quickSlots}
                inventory={inventory}
                onTriggerQuickSlot={handleTriggerQuickSlot}
                mountHudState={boatState?.isSailing ? null : mountHudState}
                onToggleMount={() => engineRef.current?.togglePlayerMount()}
              />
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <InventoryModal
        isOpen={isInventoryOpen}
        onClose={() => setIsInventoryOpen(false)}
        inventory={inventory}
        stats={stats}
        quickSlots={quickSlots}
        onEquipItem={handleEquipItem}
        onUseConsumable={handleUseConsumable}
        onAssignQuickSlot={handleAssignQuickSlot}
        onLearnBlueprint={handleLearnBlueprint}
      />

      <StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        stats={stats}
        onAllocatePoint={handleAllocateStatPoint}
        onUpgradeSkill={handleUpgradeSkill}
        onChangeGender={handleChangeGender}
        onSelectSubclass={handleSelectSubclass}
        onSelectMount={handleSelectMount}
        onSelectPet={handleSelectPet}
        onPurchaseSkin={handlePurchaseSkin}
        onEquipSkin={handleEquipSkin}
        onToggleSkinWeapon={handleToggleSkinWeapon}
      />

      <QuestModal
        isOpen={isQuestsOpen}
        onClose={() => setIsQuestsOpen(false)}
        quests={quests}
        onClaimReward={handleClaimQuestReward}
      />

      <WorldMapModal
        isOpen={isMapOpen}
        onClose={() => setIsMapOpen(false)}
        playerPos={playerPos}
        currentRegion={currentRegion}
        markers={mapMarkers}
        unlockedCheckpoints={unlockedCheckpoints}
        onFastTravel={(x, z) => {
          engineRef.current?.teleportTo(x, z);
          addFloatingText('Teleportasi Berhasil!', '#00e5ff', 'crit');
        }}
      />

      <DialogueModal
        isOpen={dialogueState.isOpen}
        dialogue={dialogueState.node}
        onSelectOption={handleDialogueOption}
        onClose={() => {
          engineRef.current?.endNpcConversation();
          setDialogueState({ isOpen: false, node: null });
        }}
      />

      {/* RPG Shops & Blacksmith Enhancement Modal */}
      <ShopModal
        isOpen={shopState.isOpen}
        initialShopId={shopState.shopId}
        playerGold={stats.gold}
        playerLevel={stats.level}
        playerClass={stats.characterClass}
        inventory={inventory}
        unlockedBlueprints={stats.unlockedBlueprints}
        onClose={() => setShopState((prev) => ({ ...prev, isOpen: false }))}
        onBuyItem={handleBuyItem}
        onSellItem={handleSellItem}
        onCraftWeapon={handleCraftWeapon}
        onCookRecipe={handleCookRecipe}
        onEnhanceItem={handleEnhanceItem}
        ownedMounts={stats.ownedMounts || []}
        activeMountId={stats.activeMountId ?? null}
        ownedPets={stats.ownedPets || []}
        activePetId={stats.activePetId ?? null}
        onBuyMount={handleBuyMount}
        onBuyPet={handleBuyPet}
        onSelectMount={handleSelectMount}
        onSelectPet={handleSelectPet}
      />

      {dockShopState?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-cyan-500/40 bg-slate-900/95 text-slate-100 shadow-2xl shadow-cyan-950/50 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-700/80 bg-gradient-to-r from-cyan-950/80 via-slate-900 to-slate-900 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300">
                  <Anchor className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-cyan-200">{dockShopState.harborNameId}</h2>
                  <p className="text-xs text-slate-400">{dockShopState.npcName || 'Penjaga Dermaga'}</p>
                </div>
              </div>
              <button
                onClick={() => setDockShopState(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                aria-label="Tutup Dermaga"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-slate-700/70 bg-slate-950/70 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Kapal Aktif</div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5 mt-0.5">
                    <Ship className="h-4 w-4 text-cyan-400" />
                    {dockShopState.ownedBoatTier === 'caravel' ? 'Eldoria Caravel (Tier 2)' : 'Perahu Layar Kayu (Starter)'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Jarak Kapal</div>
                  <div className="text-sm font-semibold text-cyan-300">{Math.round(dockShopState.boatDistanceMeters)} m</div>
                </div>
              </div>

              <button
                onClick={() => {
                  const recalled = engineRef.current?.recallBoatToDock(dockShopState.harborId);
                  if (recalled) {
                    setDockShopState((prev) => (prev ? { ...prev, boatDistanceMeters: 0 } : prev));
                    handleSaveRoleProgress(false);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-600/25 hover:bg-cyan-600/40 px-4 py-3 text-sm font-bold text-cyan-200 transition active:scale-[0.98]"
              >
                <Anchor className="h-4 w-4" />
                Panggil Perahu ke Dermaga Ini
              </button>

              <div className="rounded-xl border border-amber-500/35 bg-gradient-to-br from-amber-950/35 to-slate-950/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-300">Eldoria Caravel</span>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300 border border-amber-400/30">
                    {dockShopState.upgradeCost.toLocaleString('id-ID')} Gold
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Kapal penjelajah biru-emas bertiang ganda dengan kecepatan pelayaran <span className="text-amber-300 font-semibold">+45% lebih cepat</span> & lambung lebih stabil di ombak lautan dalam.
                </p>

                {dockShopState.ownedBoatTier === 'caravel' ? (
                  <div className="w-full rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-2.5 text-center text-xs font-bold text-emerald-300">
                    Sudah Dimiliki — Kapal Tertinggi Aktif
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Gold Kamu:</span>
                      <span className={stats.gold >= dockShopState.upgradeCost ? 'text-amber-300 font-bold' : 'text-rose-400 font-bold'}>
                        {stats.gold.toLocaleString('id-ID')} Gold
                      </span>
                    </div>
                    <button
                      disabled={stats.gold < dockShopState.upgradeCost}
                      onClick={() => {
                        if (statsRef.current.gold < dockShopState.upgradeCost) {
                          addFloatingText(`Gold tidak cukup! Butuh ${dockShopState.upgradeCost.toLocaleString('id-ID')} Gold.`, '#ef4444', 'crit');
                          return;
                        }
                        const upgraded = engineRef.current?.upgradeBoatCaravel();
                        if (!upgraded) return;
                        const nextStats = {
                          ...statsRef.current,
                          gold: statsRef.current.gold - dockShopState.upgradeCost,
                        };
                        setStats(nextStats);
                        statsRef.current = nextStats;
                        engineRef.current?.syncPlayerStats(nextStats);
                        setDockShopState((prev) => (prev ? { ...prev, ownedBoatTier: 'caravel' } : prev));
                        handleSaveRoleProgress(false, 'boat_upgrade');
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-bold text-slate-950 transition shadow-lg shadow-amber-950/30 active:scale-[0.98]"
                    >
                      <Sparkles className="h-4 w-4" />
                      Upgrade ke Eldoria Caravel ({dockShopState.upgradeCost.toLocaleString('id-ID')} Gold)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      <GuildModal
        isOpen={isGuildModalOpen}
        onClose={() => setIsGuildModalOpen(false)}
        guildRank={stats.guildRank || 'F'}
        guildPoints={stats.guildPoints ?? 0}
        boardContracts={guildBoardContracts}
        activeContracts={stats.activeGuildContracts || []}
        onAcceptContract={handleAcceptGuildContract}
        onRefreshBoard={handleRefreshGuildBoard}
        onClaimContract={handleClaimGuildContract}
      />

      {/* Pause Menu Modal (Triggered by Esc or Top Menu Button) */}
      <PauseModal
        isOpen={hasStarted && isPauseMenuOpen}
        gameMode={gameMode}
        multiplayerRoom={multiplayerConfig?.roomName}
        playerName={multiplayerConfig?.playerName || 'Pahlawan'}
        connectedPlayersCount={Object.keys(multiplayerPlayers).length + 1}
        showTouchControls={showTouchControls}
        onToggleTouchControls={handleToggleTouchControls}
        graphicsSettings={graphicsSettings}
        onApplyGraphicsSettings={(newSettings) => {
          setGraphicsSettings(newSettings);
          engineRef.current?.applyGraphicsSettings(newSettings);
          addFloatingText('Pengaturan Diterapkan! ⚙️', '#38bdf8', 'info');
        }}
        onResume={handleResumeGame}
        onReturnToMainMenu={handleReturnToMainMenu}
        onDisconnectAndReturnToMainMenu={handleDisconnectAndReturnToMainMenu}
        onSaveGame={() => handleSaveRoleProgress(true)}
        currentPlayerLevel={stats.level}
        onForceBossPhase2={handleDevForceBossPhase2}
        onResetBoss={handleDevResetBoss}
        onTeleportPreset={handleDevTeleportPreset}
        onToggleSpectator={handleDevSetSpectator}
        onSetTimeOfDay={handleDevSetTimeOfDay}
        onSetCharacterLevel={handleDevSetCharacterLevel}
        onGrantCraftingPack={handleDevGrantCraftingPack}
        onUnlockMountsPets={handleDevUnlockMountsPets}
        onUnlockAllSkins={handleDevUnlockAllSkins}
        currentClass={stats.characterClass}
        currentGender={stats.gender ?? previewGender}
        currentEquippedSkin={stats.equippedSkin ?? null}
        onSelectSkin={handleDevSelectSkin}
        onSetWeatherOverride={handleDevSetWeatherOverride}
      />

      {/* Graphics & Performance Settings Modal (Optimization for Low-End PCs) */}
      <GraphicsSettingsModal
        isOpen={isSettingsOpen}
        currentSettings={graphicsSettings}
        onApply={(newSettings) => {
          setGraphicsSettings(newSettings);
          engineRef.current?.applyGraphicsSettings(newSettings);
          addFloatingText('Pengaturan Grafis Diterapkan! âš™ï¸', '#38bdf8', 'info');
        }}
        onClose={() => setIsSettingsOpen(false)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onResetGuest={() => {
          handleReturnToMainMenu();
          addFloatingText('Data Guest Lokal Direset!', '#ef4444', 'crit');
        }}
        isInGameplay={hasStarted}
        currentPlayerLevel={stats.level}
        onForceBossPhase2={handleDevForceBossPhase2}
        onResetBoss={handleDevResetBoss}
        onTeleportPreset={handleDevTeleportPreset}
        onToggleSpectator={handleDevSetSpectator}
        onSetTimeOfDay={handleDevSetTimeOfDay}
        onSetCharacterLevel={handleDevSetCharacterLevel}
        onGrantCraftingPack={handleDevGrantCraftingPack}
        onUnlockMountsPets={handleDevUnlockMountsPets}
        onUnlockAllSkins={handleDevUnlockAllSkins}
        currentClass={stats.characterClass}
        currentGender={stats.gender ?? previewGender}
        currentEquippedSkin={stats.equippedSkin ?? null}
        onSelectSkin={handleDevSelectSkin}
        onSetWeatherOverride={handleDevSetWeatherOverride}
      />

      <DevDebugOverlay
        isVisible={hasStarted && !isLoadingGameplay && devTesting.enabled && devTesting.showDebugOverlay}
        getTelemetry={getDevDebugTelemetry}
      />

      {/* Cloud Authentication & Cross-Device Account Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setMigrationDialogData(null);
        }}
        migrationData={migrationDialogData}
        onResolveMigration={() => setMigrationDialogData(null)}
        onSuccess={() => {
          addFloatingText('☁️ Terhubung ke Akun Cloud!', '#38bdf8', 'info');
        }}
      />

      {worldCacheToast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-[160] px-4 py-2 rounded-xl bg-stone-950/90 border border-cyan-500/60 text-cyan-200 text-xs font-bold shadow-xl backdrop-blur-md animate-in fade-in duration-200">
          {worldCacheToast}
        </div>
      )}

      {/* ============================================================== */}
      {/* PORTRAIT WARNING OVERLAY: PERINGATAN PUTAR HP KE LANDSCAPE     */}
      {/* Muncul otomatis jika pengguna membuka game di HP dalam mode    */}
      {/* portrait untuk memastikan kenyamanan kontrol sentuh dua jempol */}
      {/* ============================================================== */}
      {isPortrait && !bypassPortrait && (
        <div
          style={{ zIndex: 100000 }}
          className="portrait-orientation-warning fixed inset-0 z-[100000] flex flex-col items-center justify-center p-6 bg-gradient-to-b from-stone-950 via-stone-900 to-black text-center backdrop-blur-2xl animate-fade-in font-sans select-none"
        >
          <div className="relative mb-6">
            <div className="w-24 h-24 rounded-3xl bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center shadow-2xl shadow-amber-500/20">
              <Smartphone className="w-12 h-12 text-amber-400 animate-rotate-phone" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center font-black text-xs shadow-lg">
              â†»
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Mode Landscape Diperlukan</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-amber-100 mb-2 max-w-sm tracking-wide">
            Harap Putar HP Anda ke Posisi Miring (Landscape) untuk Memulai Permainan
          </h2>

          <p className="text-xs sm:text-sm text-stone-400 max-w-sm mb-6 leading-relaxed">
            Untuk kenyamanan kontrol sentuh dua jempol tangan dan pandangan dunia 3D Eldoria yang luas, silakan putar perangkat Anda ke posisi horizontal (Landscape).
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={async () => {
                try {
                  if (!document.fullscreenElement) {
                    await document.documentElement.requestFullscreen();
                  }
                  await lockLandscapeOrientation();
                } catch { }
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-stone-950 font-black text-sm shadow-xl active:scale-95 transition cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Layar Penuh (Landscape)</span>
            </button>

            <button
              type="button"
              onClick={() => setBypassPortrait(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-stone-200 border border-stone-800 text-xs font-semibold transition cursor-pointer"
            >
              Tetap Lanjut (Abaikan)
            </button>
          </div>
        </div>
      )}

      {/* Smooth 0.35s GTA Interior Transition Blackout Overlay */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[120] bg-black pointer-events-none transition-opacity duration-[350ms] ease-in-out ${interiorFading ? 'opacity-100' : 'opacity-0'
          }`}
      />
    </div>
  );
}
