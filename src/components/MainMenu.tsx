import React, { useState, useEffect } from 'react';
import {
    Shield,
    Settings,
    Users,
    ArrowLeft,
    Play,
    RotateCcw,
    Sparkles,
    AlertCircle,
    Server,
    Globe,
    Plus,
    Cloud,
    LogOut,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    Eye,
    X,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ChevronRight,
    FolderOpen,
} from 'lucide-react';
import { CharacterClass, GenderType, PlayerStats } from '../types/game';
import { soundManager } from '../game/audio';
import {
    CHARACTER_SKINS,
    getSkinById,
    isGlobalUnlockAllSkinsEnabled,
    isSkinCompatibleWith,
    isSkinUnlockedFor,
    setGlobalUnlockAllSkinsEnabled,
    subscribeGlobalUnlockAllSkins,
} from '../game/skinData';
import { getSharedDayNightSystem } from '../game/3d/dayNightSystem';
import {
    getGuestProfile,
    getRoleSave,
    resetRoleSave,
    GuestProfile,
    RoleSaveData,
} from '../game/storage/guestSaveManager';
import {
    cloudSyncManager,
    CloudSyncStatus,
    CloudUser,
} from '../game/storage/cloudSyncManager';
import { useMobileViewport } from '../game/utils/mobileViewport';

export interface MultiplayerStartOptions {
    playerName: string;
    roomName: string;
    serverUrl: string;
    charClass: CharacterClass;
    gender?: GenderType;
}

export interface SaveSlotData {
    id: number;
    isEmpty: boolean;
    role?: CharacterClass;
    roleName?: string;
    level?: number;
    playTimeFormatted?: string;
    lastSaved?: string;
    gold?: number;
    hp?: number;
    maxHp?: number;
    mp?: number;
    maxMp?: number;
}

export interface SkillInfo {
    id: string;
    name: string;
    shortName: string;
    icon: string;
    color: string;
    title: string;
    description: string;
}

export const KNIGHT_SKILLS: SkillInfo[] = [
    {
        id: 'k_slash',
        name: 'Tebasan/Charge',
        shortName: 'Tebas/Charge',
        icon: '⚔️',
        color: '#f59e0b',
        title: 'TEBASAN PEDANG / CHARGE ATTACK',
        description:
            'Tebasan pedang beruntun ke musuh di depan. Tahan tombol serangan untuk menghimpun energi dan melancarkan retakan pemecah tanah dahsyat berbentuk sektor kipas.',
    },
    {
        id: 'k_crescent',
        name: 'Triple Crescent',
        shortName: 'Triple Crescent',
        icon: '🌙',
        color: '#fbbf24',
        title: 'TRIPLE CRESCENT GALE',
        description:
            'Mengayunkan pedang untuk meluncurkan tiga gelombang angin berbentuk bulan sabit yang menebas musuh di depan, memberikan kerusakan beruntun.',
    },
    {
        id: 'k_leap',
        name: 'Cataclysmic Leap',
        shortName: 'Cataclysmic Leap',
        icon: '💥',
        color: '#ef4444',
        title: 'CATACLYSMIC LEAP SLAM',
        description:
            'Melompat tinggi ke udara dan menghantam tanah dengan kekuatan dahsyat, memicu gelombang kejut dan retakan tanah berapi di area luas.',
    },
    {
        id: 'k_aegis',
        name: 'Aegis',
        shortName: 'Aegis',
        icon: '🛡️',
        color: '#3b82f6',
        title: 'AEGIS RETRIBUTION',
        description:
            'Mengangkat perisai suci, menangkis serangan musuh serta memantulkan gelombang energi balasan yang melumpuhkan lawan di sekitar.',
    },
    {
        id: 'k_dash',
        name: 'Dash',
        shortName: 'Dash',
        icon: '🦘',
        color: '#e2e8f0',
        title: 'SWIFT DASH',
        description:
            'Melesat cepat ke depan untuk menghindari serangan musuh seketika dengan kelincahan tinggi.',
    },
];

export const MAGE_SKILLS: SkillInfo[] = [
    {
        id: 'm_beam',
        name: 'Arcane Beam',
        shortName: 'Arcane Beam',
        icon: '🔮',
        color: '#8b5cf6',
        title: 'ARCANE BEAM [KLIK / J]',
        description:
            'Serangan Dasar [Klik / J]: Menembakkan berkas laser sihir murni menembus lurus tanpa biaya MP.',
    },
    {
        id: 'm_slot1',
        name: 'Glacial Crystal Barrage',
        shortName: 'Glacial Barrage',
        icon: '💠',
        color: '#38bdf8',
        title: 'GLACIAL CRYSTAL BARRAGE [Q]',
        description:
            'Slot Skill 1 [Q]: Merapal 12 bilah kristal es runcing di udara di atas dan di belakang penyihir yang dapat diarahkan bebas, lalu menembakkannya secara bertubi-tubi ke arah target dengan efek memperlambat musuh (Biaya: 18 MP, CD: 7.5s).',
    },
    {
        id: 'm_blink',
        name: 'Arcane Blink',
        shortName: 'Arcane Blink',
        icon: '🌌',
        color: '#06b6d4',
        title: 'ARCANE BLINK [E]',
        description:
            'Slot Skill 2 [E]: Teleportasi instan menembus musuh dengan perlindungan iFrame 0.2s untuk menghindari bahaya (Biaya: 15 Stamina / CD).',
    },
    {
        id: 'm_cahaya',
        name: 'Cahaya Suci',
        shortName: 'Cahaya Suci',
        icon: '✨',
        color: '#38bdf8',
        title: 'CAHAYA SUCI (SANCTUARY) [R]',
        description:
            'Slot Skill 3 [R]: Memulihkan HP, menyucikan 1 debuff, mengubah sisa overheal menjadi Perisai Astral (6s), dan mengembalikan +30 Mana Astral (Biaya: 25 MP).',
    },
    {
        id: 'm_apocalypse',
        name: 'Celestial Apocalypse',
        shortName: 'Apocalypse',
        icon: '☄️',
        color: '#a855f7',
        title: 'CELESTIAL APOCALYPSE (ULTIMATE) [F]',
        description:
            'Slot Skill 4 (Ultimate) [F]: Membuka lingkaran sihir radius 14.5 unit. Menghujani 14 kristal es (slow 55% & brittle +20%), diakhiri Meteor Raksasa yang meledak di seluruh area (240% Spell Power, Stun Boss 1.2s, Knock-Up mob, dan kawah membara 3s) (Biaya: 45 MP, CD: 18s).',
    },
];

export const ASSASSIN_SKILLS: SkillInfo[] = [
    {
        id: 'a_dagger',
        name: 'Kombo 4-Hit',
        shortName: 'Kombo 4-Hit',
        icon: '🗡️',
        color: '#10b981',
        title: 'KOMBO 4-HIT BELATI & BACKSTAB',
        description:
            '4 rangkaian serangan belati super cepat (bisa Animation Cancel ke Dash/Lompat). Menyerang dari belakang punggung memicu BACKSTAB (+30% Crit, +25% Damage)!',
    },
    {
        id: 'a_dagger_q',
        name: 'Shadow Step',
        shortName: 'Step/Fan [Q]',
        icon: '🌑',
        color: '#a855f7',
        title: 'SHADOW STEP / FAN OF KNIVES [Q]',
        description:
            'Tap Cepat: Blink ke belakang musuh terdekat & auto-Backstab + Bleed 4s. Tahan: Lempar kipas 5 belati bercahaya yang memberi efek Bleed!',
    },
    {
        id: 'a_dash',
        name: 'Pengecoh',
        shortName: 'Pengecoh [E]',
        icon: '👥',
        color: '#e2e8f0',
        title: 'BAYANGAN PENGECOH (2 CHARGE) [E]',
        description:
            'Dash bayangan kilat yang meninggalkan klon bayangan penarik aggro musuh untuk mempermudah posisi Backstab.',
    },
    {
        id: 'a_smoke',
        name: 'Bom Asap',
        shortName: 'Bom Asap [R]',
        icon: '💨',
        color: '#2dd4bf',
        title: 'BOM ASAP / SMOKE VEIL [R]',
        description:
            'Meledakkan kabut asap Stealth, +20% Movement Speed, & serangan pertama keluar stealth menjadi Ambush Crit mematikan!',
    },
    {
        id: 'a_ult',
        name: 'Eclipse',
        shortName: 'Eclipse [F]',
        icon: '💠',
        color: '#38bdf8',
        title: 'TEBASAN DIMENSI (JUDGMENT ECLIPSE) [F]',
        description:
            'Ultimate Mode Belati: Mengunci musuh dalam kubah dimensi, melancarkan 30 tebasan kecepatan cahaya, menyarungkan bilah (*KLIK*), lalu meledakkan dimensi kristal!',
    },
];

interface MainMenuProps {
    isOpen: boolean;
    onStartSinglePlayer: (
        charClass: CharacterClass,
        slotData?: SaveSlotData,
        continueRole?: boolean,
        gender?: GenderType,
        skinId?: string | null
    ) => void;
    onStartMultiplayer: (options: MultiplayerStartOptions) => void;
    onOpenSettings: () => void;
    onOpenAuth?: () => void;
    onMenuModeChange?: (mode: 'main_menu' | 'character_select' | 'gameplay') => void;
    onPlayRoleAction?: (role: 'warrior' | 'mage' | 'rogue') => void;
    onSelectPreviewRole?: (role: 'warrior' | 'mage' | 'rogue') => void;
    selectedPreviewRole?: 'warrior' | 'mage' | 'rogue';
    onSelectPreviewGender?: (gender: GenderType) => void;
    selectedPreviewGender?: GenderType;
    onSyncPreviewSkins?: (skins: Partial<Record<CharacterClass, string | null>>) => void;
    onInspectModeChange?: (enabled: boolean) => void;
}

const STORAGE_KEY_SLOTS = 'ancients_quest_save_slots_v1';

function loadSaveSlots(): SaveSlotData[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_SLOTS);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length === 5) {
                return parsed;
            }
        }
    } catch { }

    // Default sample slot setup: Slot 1 filled as example (matches user request), Slots 2-5 empty
    const defaults: SaveSlotData[] = [
        {
            id: 1,
            isEmpty: false,
            role: 'warrior',
            roleName: 'Knight',
            level: 12,
            playTimeFormatted: '04:20:12',
            lastSaved: 'Hari Ini',
            gold: 240,
            hp: 280,
            maxHp: 280,
            mp: 120,
            maxMp: 120,
        },
        { id: 2, isEmpty: true },
        { id: 3, isEmpty: true },
        { id: 4, isEmpty: true },
        { id: 5, isEmpty: true },
    ];
    try {
        localStorage.setItem(STORAGE_KEY_SLOTS, JSON.stringify(defaults));
    } catch { }
    return defaults;
}

export const MainMenu: React.FC<MainMenuProps> = ({
    isOpen,
    onStartSinglePlayer,
    onStartMultiplayer,
    onOpenSettings,
    onOpenAuth,
    onMenuModeChange,
    onPlayRoleAction,
    onSelectPreviewRole,
    selectedPreviewRole = 'warrior',
    onSelectPreviewGender,
    selectedPreviewGender = 'male',
    onSyncPreviewSkins,
    onInspectModeChange,
}) => {
    const { isMobileLandscape, isMobileUi } = useMobileViewport();
    const [view, setView] = useState<'main' | 'singleplayer_slots' | 'character_select' | 'multiplayer'>('main');
    const [isInspectMode, setIsInspectMode] = useState<boolean>(false);
    const [isInspectBarCollapsed, setIsInspectBarCollapsed] = useState<boolean>(false);
    const [confirmOverwriteNewGameRole, setConfirmOverwriteNewGameRole] = useState<CharacterClass | null>(null);
    const [saveSlots, setSaveSlots] = useState<SaveSlotData[]>(() => loadSaveSlots());
    const [selectedSlotId, setSelectedSlotId] = useState<number>(1);
    const [selectedRole, setSelectedRole] = useState<'warrior' | 'mage' | 'rogue'>(selectedPreviewRole);
    const [selectedGender, setSelectedGender] = useState<GenderType>(selectedPreviewGender);
    const [activeTooltip, setActiveTooltip] = useState<SkillInfo | null>(null);
    const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
    const [globalUnlockAllSkins, setGlobalUnlockAllSkins] = useState<boolean>(() => isGlobalUnlockAllSkinsEnabled());

    // Cloud Account & Sync State
    const [cloudUser, setCloudUser] = useState<CloudUser | null>(() => cloudSyncManager.getUser());
    const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() => cloudSyncManager.getStatus());

    // Guest Account & Role Saves State
    const [guestProfile, setGuestProfile] = useState<GuestProfile>(() => getGuestProfile());
    const [roleSaves, setRoleSaves] = useState(() => ({
        warrior: getRoleSave('warrior'),
        mage: getRoleSave('mage'),
        rogue: getRoleSave('rogue'),
    }));
    const [confirmResetRole, setConfirmResetRole] = useState<CharacterClass | null>(null);
    const [previewSkinByClass, setPreviewSkinByClass] = useState<Partial<Record<CharacterClass, string | null>>>(() => ({
        warrior: roleSaves.warrior?.equippedSkin ?? roleSaves.warrior?.stats?.equippedSkin ?? null,
        mage: roleSaves.mage?.equippedSkin ?? roleSaves.mage?.stats?.equippedSkin ?? null,
        rogue: roleSaves.rogue?.equippedSkin ?? roleSaves.rogue?.stats?.equippedSkin ?? null,
    }));

    // Subscribe to Cloud Sync Manager
    useEffect(() => {
        const unsubUser = cloudSyncManager.subscribeUser(setCloudUser);
        const unsubStatus = cloudSyncManager.subscribeStatus(setSyncStatus);
        return () => {
            unsubUser();
            unsubStatus();
        };
    }, []);

    // Sync Guest Data whenever opened or changed
    useEffect(() => {
        const syncData = () => {
            setGuestProfile(getGuestProfile());
            const nextSaves = {
                warrior: getRoleSave('warrior'),
                mage: getRoleSave('mage'),
                rogue: getRoleSave('rogue'),
            };
            setRoleSaves(nextSaves);
            const nextSkins: Partial<Record<CharacterClass, string | null>> = {
                warrior: nextSaves.warrior?.equippedSkin ?? nextSaves.warrior?.stats?.equippedSkin ?? null,
                mage: nextSaves.mage?.equippedSkin ?? nextSaves.mage?.stats?.equippedSkin ?? null,
                rogue: nextSaves.rogue?.equippedSkin ?? nextSaves.rogue?.stats?.equippedSkin ?? null,
            };
            setPreviewSkinByClass(nextSkins);
            onSyncPreviewSkins?.(nextSkins);
        };
        if (isOpen) {
            syncData();
        }
        window.addEventListener('eldoria_guest_save_changed', syncData);
        const unsubGlobalSkins = subscribeGlobalUnlockAllSkins(setGlobalUnlockAllSkins);
        const onGlobalSkinEvent = () => setGlobalUnlockAllSkins(isGlobalUnlockAllSkinsEnabled());
        window.addEventListener('eldoria_unlock_all_skins_changed', onGlobalSkinEvent);
        return () => {
            window.removeEventListener('eldoria_guest_save_changed', syncData);
            unsubGlobalSkins();
            window.removeEventListener('eldoria_unlock_all_skins_changed', onGlobalSkinEvent);
        };
    }, [isOpen, onSyncPreviewSkins]);

    // Synchronize 24-hour Day-Night world time with Main Menu & Character Select
    const [dayNight, setDayNight] = useState(() => getSharedDayNightSystem().getState());
    useEffect(() => {
        const timer = setInterval(() => {
            setDayNight(getSharedDayNightSystem().getState());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (selectedPreviewRole) {
            setSelectedRole(selectedPreviewRole);
        }
    }, [selectedPreviewRole]);

    useEffect(() => {
        if (selectedPreviewGender) {
            setSelectedGender(selectedPreviewGender);
        }
    }, [selectedPreviewGender]);

    // Multiplayer inputs
    const [playerName, setPlayerName] = useState(() => `Hero_${Math.floor(1000 + Math.random() * 9000)}`);
    const [roomName, setRoomName] = useState('Eldoria-Alpha');
    const [multiplayerClass, setMultiplayerClass] = useState<CharacterClass>('warrior');
    const [multiplayerGender, setMultiplayerGender] = useState<GenderType>('male');
    const [useCustomServer, setUseCustomServer] = useState(false);
    const [customServerUrl, setCustomServerUrl] = useState('');
    const [serverTestStatus, setServerTestStatus] = useState<'idle' | 'testing' | 'success' | 'failed'>('idle');
    const [serverTestMessage, setServerTestMessage] = useState('');

    // Sync 3D camera mode with view
    useEffect(() => {
        if (!isOpen) return;
        if (view === 'character_select') {
            onMenuModeChange?.('character_select');
            onSyncPreviewSkins?.(previewSkinByClass);
        } else {
            onMenuModeChange?.('main_menu');
        }
    }, [view, isOpen, onMenuModeChange, onSyncPreviewSkins, previewSkinByClass]);

    // Whenever Main Menu opens (e.g. from Pause Menu Exit), reset view explicitly to 'main'
    useEffect(() => {
        if (isOpen) {
            setView('main');
            setIsInspectMode(false);
            setConfirmOverwriteNewGameRole(null);
        }
    }, [isOpen]);

    // Sync Mode Pratinjau 360° camera zoom & Esc key shortcut
    useEffect(() => {
        const active = isOpen && view === 'character_select' && isInspectMode;
        onInspectModeChange?.(active);
        if (!active) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsInspectMode(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, view, isInspectMode, onInspectModeChange]);

    useEffect(() => {
        if (view !== 'character_select') {
            setIsInspectMode(false);
            setConfirmOverwriteNewGameRole(null);
        }
    }, [view]);

    if (!isOpen) return null;

    const handleOpenNewGame = () => {
        soundManager.playChestOpen();
        setIsInspectMode(false);
        setConfirmOverwriteNewGameRole(null);
        setActiveTooltip(null);
        setView('character_select');
    };

    const handleOpenLoadGame = () => {
        soundManager.playChestOpen();
        setConfirmResetRole(null);
        setView('singleplayer_slots');
    };

    const handleToggleGlobalUnlockAllSkins = () => {
        soundManager.playLevelUp();
        const next = setGlobalUnlockAllSkinsEnabled(!globalUnlockAllSkins);
        setGlobalUnlockAllSkins(next);
    };

    const getLaunchSkinForRole = (role: CharacterClass, gender: GenderType): string | null => {
        const chosen = previewSkinByClass[role] ?? null;
        if (!chosen) return null;
        if (!isSkinCompatibleWith(chosen, role, gender)) return null;
        const rSave = roleSaves[role];
        const unlocked = rSave?.unlockedSkins ?? rSave?.stats?.unlockedSkins ?? [];
        return isSkinUnlockedFor(chosen, unlocked) ? chosen : null;
    };

    const handleContinueRole = (role: CharacterClass, useSavedProfile = false) => {
        const saved = roleSaves[role];
        const activeGender: GenderType =
            useSavedProfile && saved?.stats?.gender
                ? saved.stats.gender
                : selectedGender;
        const savedSkin = saved?.equippedSkin ?? saved?.stats?.equippedSkin ?? null;
        const launchSkin = useSavedProfile
            ? (savedSkin && isSkinCompatibleWith(savedSkin, role, activeGender) ? savedSkin : null)
            : getLaunchSkinForRole(role, activeGender);
        onPlayRoleAction?.(role);
        soundManager.playLevelUp();
        setIsFadingOut(true);
        setTimeout(() => {
            onStartSinglePlayer(role, undefined, true, activeGender, launchSkin);
            setIsFadingOut(false);
        }, 1000);
    };

    const handleResetRoleSave = (role: CharacterClass) => {
        resetRoleSave(role);
        setRoleSaves((prev) => {
            const next = { ...prev, [role]: null };
            const nextSkins: Partial<Record<CharacterClass, string | null>> = {
                warrior: next.warrior?.equippedSkin ?? next.warrior?.stats?.equippedSkin ?? null,
                mage: next.mage?.equippedSkin ?? next.mage?.stats?.equippedSkin ?? null,
                rogue: next.rogue?.equippedSkin ?? next.rogue?.stats?.equippedSkin ?? null,
            };
            setPreviewSkinByClass(nextSkins);
            onSyncPreviewSkins?.(nextSkins);
            return next;
        });
        setConfirmResetRole(null);
        soundManager.playDash();
    };

    const handleOpenMultiplayer = () => {
        soundManager.playChestOpen();
        setView('multiplayer');
    };

    const handleStartNewRole = (role: CharacterClass) => {
        const launchSkin = getLaunchSkinForRole(role, selectedGender);
        if (roleSaves[role]) {
            resetRoleSave(role);
            setRoleSaves((prev) => ({ ...prev, [role]: null }));
        }
        setConfirmOverwriteNewGameRole(null);
        handleConfirmRole(role, launchSkin);
    };

    const handleConfirmRole = (role: 'warrior' | 'mage' | 'rogue', explicitLaunchSkin?: string | null) => {
        // 1. Play attack/action pose animation on the 3D model
        onPlayRoleAction?.(role);

        // 2. Play sound effect
        soundManager.playLevelUp();

        // 3. Save new game to selected slot
        const roleNames: Record<string, string> = {
            warrior: 'Knight',
            mage: 'Mage',
            rogue: 'Assassin',
        };
        const now = new Date();
        const formattedDate = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

        const newSlotData: SaveSlotData = {
            id: selectedSlotId,
            isEmpty: false,
            role,
            roleName: roleNames[role] || 'Knight',
            level: 1,
            playTimeFormatted: '00:00:01',
            lastSaved: formattedDate,
            gold: 50,
            hp: role === 'warrior' ? 130 : role === 'mage' ? 100 : 110,
            maxHp: role === 'warrior' ? 130 : role === 'mage' ? 100 : 110,
            mp: role === 'warrior' ? 50 : role === 'mage' ? 110 : 60,
            maxMp: role === 'warrior' ? 50 : role === 'mage' ? 110 : 60,
        };

        const updated = saveSlots.map((s) => (s.id === selectedSlotId ? newSlotData : s));
        setSaveSlots(updated);
        try {
            localStorage.setItem(STORAGE_KEY_SLOTS, JSON.stringify(updated));
        } catch { }

        // 4. Fade to black for 1 second, then launch gameplay
        const launchSkin =
            explicitLaunchSkin !== undefined
                ? explicitLaunchSkin
                : getLaunchSkinForRole(role, selectedGender);
        setIsFadingOut(true);
        setTimeout(() => {
            onStartSinglePlayer(role, newSlotData, false, selectedGender, launchSkin);
            setIsFadingOut(false);
        }, 1000);
    };

    const handleTestServerConnection = async () => {
        setServerTestStatus('testing');
        setServerTestMessage('Mencoba menghubungi server...');
        const targetUrl = useCustomServer && customServerUrl.trim() ? customServerUrl.trim() : window.location.origin;

        try {
            const cleanUrl = targetUrl.startsWith('http') ? targetUrl : `http://${targetUrl}`;
            const res = await fetch(`${cleanUrl}/api/multiplayer/status`, {
                method: 'GET',
                headers: { Accept: 'application/json' },
            });

            if (res.ok) {
                const data = await res.json();
                setServerTestStatus('success');
                setServerTestMessage(`Terhubung! Server Online (${data.totalPlayers || 0} pemain online).`);
            } else {
                setServerTestStatus('success');
                setServerTestMessage('Server Socket.io terdeteksi.');
            }
        } catch {
            setServerTestStatus('failed');
            setServerTestMessage('Koneksi gagal atau server belum berjalan di alamat tersebut.');
        }
    };

    const handleLaunchMultiplayer = () => {
        soundManager.playLevelUp();
        setIsFadingOut(true);
        setTimeout(() => {
            onStartMultiplayer({
                playerName: playerName.trim() || 'Pahlawan',
                roomName: roomName.trim() || 'Eldoria-Alpha',
                serverUrl: useCustomServer ? customServerUrl.trim() : '',
                charClass: multiplayerClass,
                gender: multiplayerGender,
            });
            setIsFadingOut(false);
        }, 900);
    };

    return (
        <div
            className={`fixed inset-0 z-50 select-none overflow-hidden font-sans ${view === 'character_select' ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
        >
            {/* Fade To Black Overlay for 1-Second Cinematic Transition */}
            <div
                className={`fixed inset-0 z-[100] bg-black pointer-events-none transition-opacity duration-1000 ease-in-out ${isFadingOut ? 'opacity-100' : 'opacity-0'
                    }`}
            />

            {/* ============================================================== */}
            {/* 2D FANTASY PANORAMA BACKDROP & DAY-NIGHT ATMOSPHERE (0% GPU)     */}
            {/* Tampil saat berada di Main Menu, Save Slots, Settings, MP Setup  */}
            {/* ============================================================== */}
            {view !== 'character_select' ? (
                <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10 transition-colors duration-1000">
                    {/* Dynamic Sky Gradient according to Day/Night phase */}
                    <div
                        className="absolute inset-0 transition-all duration-1000"
                        style={{
                            background:
                                dayNight.phase === 'day'
                                    ? 'radial-gradient(ellipse at 50% 20%, #38bdf8 0%, #1d4ed8 45%, #0f172a 100%)'
                                    : dayNight.phase === 'sunset'
                                        ? 'radial-gradient(ellipse at 50% 35%, #ea580c 0%, #7f1d1d 35%, #311042 70%, #090314 100%)'
                                        : dayNight.phase === 'dawn'
                                            ? 'radial-gradient(ellipse at 50% 30%, #f472b6 0%, #818cf8 35%, #312e81 70%, #030712 100%)'
                                            : 'radial-gradient(ellipse at 50% 15%, #1e1b4b 0%, #0f172a 45%, #020617 100%)',
                        }}
                    />

                    {/* Celestial Orb: Sun or Moon */}
                    <div
                        className="absolute rounded-full transition-all duration-1000 pointer-events-none"
                        style={{
                            top: dayNight.phase === 'night' ? '12%' : '14%',
                            left: dayNight.phase === 'night' ? '78%' : '72%',
                            width: dayNight.phase === 'night' ? '64px' : '90px',
                            height: dayNight.phase === 'night' ? '64px' : '90px',
                            background:
                                dayNight.phase === 'night'
                                    ? 'radial-gradient(circle, #f8fafc 40%, #cbd5e1 70%, rgba(203,213,225,0) 100%)'
                                    : dayNight.phase === 'sunset'
                                        ? 'radial-gradient(circle, #fef08a 25%, #f97316 65%, rgba(249,115,22,0) 100%)'
                                        : dayNight.phase === 'dawn'
                                            ? 'radial-gradient(circle, #fef08a 30%, #f472b6 65%, rgba(244,114,182,0) 100%)'
                                            : 'radial-gradient(circle, #fffbeb 30%, #fde047 60%, rgba(253,224,71,0) 100%)',
                            boxShadow:
                                dayNight.phase === 'night'
                                    ? '0 0 45px rgba(226, 232, 240, 0.45)'
                                    : '0 0 75px rgba(251, 191, 36, 0.6)',
                        }}
                    />

                    {/* Distant Mountain Silhouettes (SVGs) */}
                    <svg
                        className="absolute bottom-0 left-0 w-full h-[65%] object-cover pointer-events-none opacity-40"
                        viewBox="0 0 1440 600"
                        preserveAspectRatio="none"
                    >
                        {/* Far Range Mountains */}
                        <path
                            d="M0,600 L0,320 L160,190 L340,310 L520,150 L680,270 L890,120 L1080,260 L1260,140 L1440,280 L1440,600 Z"
                            fill={dayNight.phase === 'night' ? '#0b0f19' : dayNight.phase === 'sunset' ? '#2d0e29' : '#1e293b'}
                        />
                        {/* Mid Range Mountain Ridges */}
                        <path
                            d="M0,600 L0,380 L120,280 L290,410 L480,250 L640,360 L820,220 L1010,340 L1200,210 L1360,330 L1440,290 L1440,600 Z"
                            fill={dayNight.phase === 'night' ? '#060911' : dayNight.phase === 'sunset' ? '#1c071a' : '#111827'}
                            opacity="0.75"
                        />
                        {/* Near Ridge & Eldoria Castle / Pine Canopy Horizon */}
                        <path
                            d="M0,600 L0,480 Q140,430 300,470 T620,440 T960,480 T1280,450 T1440,470 L1440,600 Z"
                            fill={dayNight.phase === 'night' ? '#030712' : dayNight.phase === 'sunset' ? '#120410' : '#0a0f1d'}
                        />
                    </svg>

                    {/* Pure CSS Light Dust & Fireflies Floating Particles (0% GPU) */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden">
                        {[...Array(18)].map((_, i) => {
                            const left = (i * 5.7 + 3) % 96;
                            const size = (i % 3) + 2;
                            const duration = 7 + (i % 5) * 1.8;
                            const delay = (i % 6) * 0.9;
                            const isFirefly = dayNight.phase === 'night' || dayNight.phase === 'sunset';
                            return (
                                <div
                                    key={i}
                                    className="absolute rounded-full pointer-events-none animate-float-dust"
                                    style={{
                                        left: `${left}%`,
                                        bottom: '-20px',
                                        width: `${size}px`,
                                        height: `${size}px`,
                                        backgroundColor: isFirefly ? '#fde047' : '#e0f2fe',
                                        boxShadow: isFirefly
                                            ? '0 0 8px #f59e0b, 0 0 16px rgba(245, 158, 11, 0.6)'
                                            : '0 0 8px #38bdf8, 0 0 16px rgba(56, 189, 248, 0.5)',
                                        animationDuration: `${duration}s`,
                                        animationDelay: `${delay}s`,
                                        animationIterationCount: 'infinite',
                                        animationTimingFunction: 'ease-in-out',
                                    }}
                                />
                            );
                        })}
                    </div>

                    {/* Atmospheric Fog / Color Overlay */}
                    <div
                        className="absolute inset-0 pointer-events-none transition-colors duration-1000"
                        style={{
                            backgroundColor:
                                dayNight.phase === 'night'
                                    ? 'rgba(2, 6, 23, 0.35)'
                                    : dayNight.phase === 'sunset'
                                        ? 'rgba(124, 45, 18, 0.18)'
                                        : dayNight.phase === 'dawn'
                                            ? 'rgba(112, 26, 117, 0.15)'
                                            : 'rgba(14, 116, 144, 0.08)',
                        }}
                    />

                    {/* Cinematic Vignette */}
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                            background: 'radial-gradient(circle at 50% 50%, transparent 40%, rgba(0, 0, 0, 0.75) 100%)',
                        }}
                    />
                </div>
            ) : (
                /* Transparent Studio Vignette Overlay (3D Canvas + Twilight Gradient stay 100% visible behind UI) */
                <div
                    className="absolute inset-0 pointer-events-none -z-10 transition-opacity duration-700"
                    style={{
                        background:
                            'radial-gradient(ellipse 74% 62% at 50% 48%, rgba(147, 197, 253, 0.06) 0%, rgba(19, 27, 51, 0.18) 62%, rgba(9, 13, 27, 0.68) 100%)',
                    }}
                />
            )}

            {/* ============================================================== */}
            {/* 1. MAIN MENU SCREEN                                            */}
            {/* ============================================================== */}
            {view === 'main' && (
                <div
                    style={
                        isMobileLandscape
                            ? { paddingLeft: 'max(18px, env(safe-area-inset-left, 0px))' }
                            : undefined
                    }
                    className={`relative w-full h-[100dvh] flex items-center justify-start animate-fade-in ${isMobileLandscape ? 'py-2 pr-4' : 'p-6 sm:p-12 md:p-16'
                        }`}
                >
                    {/* Left-Aligned Floating Dark Wooden Fantasy Menu Box */}
                    <div
                        className={`relative w-full rounded-2xl shadow-2xl flex flex-col items-center ${isMobileLandscape
                            ? 'max-w-[295px] max-h-[94dvh] p-3.5 overflow-y-auto modal-scroll-area'
                            : 'max-w-[340px] sm:max-w-[360px] p-6 sm:p-7'
                            }`}
                        style={{
                            background: 'linear-gradient(180deg, #2b1d14ee 0%, #1c130bee 60%, #120c07f4 100%)',
                            border: '3px solid #785233',
                            boxShadow: '0 20px 50px rgba(0,0,0,0.85), inset 0 0 25px rgba(0,0,0,0.6)',
                        }}
                    >
                        {/* Ornamental Corner Brackets (Gold / Brass Metal Corners) */}
                        <div className={`absolute -top-1.5 -left-1.5 border-t-4 border-l-4 border-amber-400 pointer-events-none ${isMobileLandscape ? 'w-4 h-4' : 'w-6 h-6'}`} />
                        <div className={`absolute -top-1.5 -right-1.5 border-t-4 border-r-4 border-amber-400 pointer-events-none ${isMobileLandscape ? 'w-4 h-4' : 'w-6 h-6'}`} />
                        <div className={`absolute -bottom-1.5 -left-1.5 border-b-4 border-l-4 border-amber-400 pointer-events-none ${isMobileLandscape ? 'w-4 h-4' : 'w-6 h-6'}`} />
                        <div className={`absolute -bottom-1.5 -right-1.5 border-b-4 border-r-4 border-amber-400 pointer-events-none ${isMobileLandscape ? 'w-4 h-4' : 'w-6 h-6'}`} />

                        {/* Inner Gold Studs */}
                        <div className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow" />
                        <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow" />
                        <div className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow" />
                        <div className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow" />

                        {/* Title: ANCIENT'S QUEST */}
                        <div className={`text-center ${isMobileLandscape ? 'my-1' : 'my-3 sm:my-4'}`}>
                            <h1
                                className={`font-black tracking-widest uppercase ${isMobileLandscape ? 'text-[22px] leading-[1.08]' : 'text-3xl sm:text-4xl leading-tight'
                                    }`}
                                style={{
                                    color: '#fbbf24',
                                    textShadow: '0 3px 0 #92400e, 0 6px 12px rgba(0,0,0,0.9), 0 0 20px rgba(245,158,11,0.4)',
                                    fontFamily: 'serif',
                                }}
                            >
                                ANCIENT'S
                                <br />
                                QUEST
                            </h1>

                            {/* World Time & Atmosphere Synchronization Pill */}
                            <div
                                className={`inline-flex items-center gap-1 rounded-full bg-stone-900/80 border border-amber-500/40 font-mono text-amber-300 shadow ${isMobileLandscape ? 'mt-1.5 px-2.5 py-0.5 text-[9.5px]' : 'mt-2.5 gap-1.5 px-3 py-1 text-[11px]'
                                    }`}
                            >
                                <span>{dayNight.icon}</span>
                                <span className="font-bold">{dayNight.timeString}</span>
                                <span className="text-stone-500">•</span>
                                <span className={`text-amber-200/90 font-sans ${isMobileLandscape ? 'text-[9px]' : 'text-[10px]'}`}>{dayNight.phaseNameId}</span>
                            </div>

                            {/* Badge Status Akun & Cloud Sync Header Indicator */}
                            {!cloudUser ? (
                                <div className={`flex flex-wrap items-center justify-center gap-1 ${isMobileLandscape ? 'mt-1.5' : 'mt-2 gap-1.5'}`}>
                                    <div
                                        className={`inline-flex items-center gap-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 font-sans text-emerald-300 shadow ${isMobileLandscape ? 'px-2 py-0.5 text-[9.5px]' : 'px-3 py-1 text-[10.5px] gap-1.5'
                                            }`}
                                    >
                                        <span>👤</span>
                                        <span className="font-bold">{isMobileLandscape ? `Guest (${guestProfile.displayName})` : `Mode Guest (${guestProfile.displayName})`}</span>
                                        {!isMobileLandscape && (
                                            <>
                                                <span className="text-emerald-500">•</span>
                                                <span className="text-emerald-200/90 text-[10px]">Lokal Browser</span>
                                            </>
                                        )}
                                    </div>
                                    {onOpenAuth && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                soundManager.playChestOpen();
                                                onOpenAuth();
                                            }}
                                            className={`inline-flex items-center gap-1 rounded-full bg-indigo-950/90 hover:bg-indigo-900 border border-indigo-400/50 hover:border-indigo-300 font-sans font-bold text-indigo-200 hover:text-white transition cursor-pointer shadow active:scale-95 ${isMobileLandscape ? 'px-2 py-0.5 text-[9.5px]' : 'px-3 py-1 text-[10.5px] gap-1.5'
                                                }`}
                                        >
                                            <Cloud className="w-3 h-3 text-indigo-400" />
                                            <span>{isMobileLandscape ? 'Login Cloud' : '☁️ Login untuk Simpan Lintas Perangkat'}</span>
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className={`flex flex-wrap items-center justify-center gap-1 ${isMobileLandscape ? 'mt-1.5' : 'mt-2 gap-1.5'}`}>
                                    <div
                                        className={`inline-flex items-center gap-1 rounded-full bg-indigo-950/90 border border-indigo-500/50 font-sans text-indigo-200 shadow ${isMobileLandscape ? 'px-2 py-0.5 text-[9.5px]' : 'px-3 py-1 text-[10.5px] gap-1.5'
                                            }`}
                                    >
                                        <Cloud className="w-3 h-3 text-indigo-400" />
                                        <span className="font-bold">{cloudUser.displayName || cloudUser.email.split('@')[0]}</span>
                                        <span className="text-indigo-400">•</span>
                                        {syncStatus === 'syncing' ? (
                                            <span className="text-cyan-300 flex items-center gap-1 font-semibold">
                                                <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Sync...
                                            </span>
                                        ) : syncStatus === 'synced' ? (
                                            <span className="text-emerald-300 flex items-center gap-1 font-semibold">
                                                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" /> Cloud
                                            </span>
                                        ) : (
                                            <span className="text-amber-300 flex items-center gap-1 font-semibold">
                                                <AlertTriangle className="w-2.5 h-2.5 text-amber-400" /> Offline
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            soundManager.playChestOpen();
                                            await cloudSyncManager.logout();
                                        }}
                                        title="Keluar dari akun Cloud"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-900/90 hover:bg-red-950/80 border border-stone-700 hover:border-red-600/50 text-[9.5px] font-sans text-stone-300 hover:text-red-200 transition cursor-pointer active:scale-95"
                                    >
                                        <LogOut className="w-2.5 h-2.5" />
                                        <span>Logout</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* 4 Main Menu Actions (Single Player divided into New Game & Load Game + Multiplayer + Settings) */}
                        <div className={`w-full flex flex-col ${isMobileLandscape ? 'gap-2 my-1.5' : 'gap-3 my-3.5'}`}>
                            {/* 1 & 2. SINGLE PLAYER: NEW GAME | LOAD GAME */}
                            <div className="w-full flex flex-col gap-1.5">
                                <div className="flex items-center gap-2 px-1">
                                    <div className="h-px flex-1 bg-amber-700/40" />
                                    <span className={`font-black tracking-widest uppercase text-amber-300/90 ${isMobileLandscape ? 'text-[9px]' : 'text-[10px]'}`}>
                                        SINGLE PLAYER
                                    </span>
                                    <div className="h-px flex-1 bg-amber-700/40" />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={handleOpenNewGame}
                                        className={`group relative w-full rounded-xl font-black tracking-wide uppercase transition-all duration-200 transform active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shadow-lg ${isMobileLandscape ? 'py-2 px-2 text-[11px]' : 'py-3 px-2.5 text-xs sm:text-sm'
                                            }`}
                                        style={{
                                            background: 'linear-gradient(180deg, #f59e0b 0%, #d97706 60%, #b45309 100%)',
                                            border: '2px solid #fde047',
                                            color: '#1c1917',
                                            boxShadow: '0 4px 0 #78350f, 0 8px 18px rgba(245,158,11,0.28)',
                                        }}
                                    >
                                        <span>🆕</span>
                                        <span className="drop-shadow-sm">NEW GAME</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleOpenLoadGame}
                                        className={`group relative w-full rounded-xl font-black tracking-wide uppercase transition-all duration-200 transform active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 text-emerald-100 shadow-lg ${isMobileLandscape ? 'py-2 px-2 text-[11px]' : 'py-3 px-2.5 text-xs sm:text-sm'
                                            }`}
                                        style={{
                                            background: 'linear-gradient(180deg, #065f46 0%, #064e3b 60%, #022c22 100%)',
                                            border: '2px solid #34d399',
                                            boxShadow: '0 4px 0 #022c22, 0 8px 18px rgba(16,185,129,0.22)',
                                        }}
                                    >
                                        <FolderOpen className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                        <span>LOAD GAME</span>
                                        {(['warrior', 'mage', 'rogue'] as CharacterClass[]).filter((c) => Boolean(roleSaves[c])).length > 0 && (
                                            <span className="px-1.5 py-0.2 rounded-full bg-emerald-400/25 border border-emerald-300/60 text-[9.5px] font-mono text-emerald-100">
                                                {(['warrior', 'mage', 'rogue'] as CharacterClass[]).filter((c) => Boolean(roleSaves[c])).length}
                                            </span>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* 3. MULTIPLAYER */}
                            <button
                                type="button"
                                onClick={handleOpenMultiplayer}
                                className={`group relative w-full rounded-xl font-bold tracking-wider uppercase transition-all duration-200 transform active:scale-95 cursor-pointer flex items-center justify-center gap-2 text-amber-100 shadow-md ${isMobileLandscape ? 'py-2 px-3 text-xs' : 'py-3 px-4 text-sm sm:text-base gap-2.5'
                                    }`}
                                style={{
                                    background: 'linear-gradient(180deg, #3d2a1d 0%, #291a11 60%, #190f09 100%)',
                                    border: '2px solid #634329',
                                    boxShadow: '0 4px 0 #140b06, 0 6px 15px rgba(0,0,0,0.5)',
                                }}
                            >
                                <Users className={`${isMobileLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} text-amber-300/80 group-hover:scale-110 transition-transform duration-200`} />
                                <span className="font-extrabold tracking-wide drop-shadow text-amber-100 group-hover:text-amber-300 transition-colors">
                                    MULTIPLAYER
                                </span>
                            </button>

                            {/* 3. SETTINGS */}
                            <button
                                type="button"
                                onClick={() => {
                                    soundManager.initContext();
                                    soundManager.playMenuClick();
                                    onOpenSettings();
                                }}
                                className={`group relative w-full rounded-xl font-bold tracking-wider uppercase transition-all duration-200 transform active:scale-95 cursor-pointer flex items-center justify-center gap-2 text-amber-100 shadow-md ${isMobileLandscape ? 'py-2 px-3 text-xs' : 'py-3 px-4 text-sm sm:text-base gap-2.5'
                                    }`}
                                style={{
                                    background: 'linear-gradient(180deg, #3d2a1d 0%, #291a11 60%, #190f09 100%)',
                                    border: '2px solid #634329',
                                    boxShadow: '0 4px 0 #140b06, 0 6px 15px rgba(0,0,0,0.5)',
                                }}
                            >
                                <Settings className={`${isMobileLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} text-stone-300 group-hover:rotate-45 transition-transform duration-300`} />
                                <span className="font-extrabold tracking-wide drop-shadow text-amber-100 group-hover:text-amber-300 transition-colors">
                                    SETTINGS
                                </span>
                            </button>

                            {/* Quick Global Unlock All Skins Toggle */}
                            <button
                                type="button"
                                onClick={handleToggleGlobalUnlockAllSkins}
                                className={`w-full rounded-xl font-bold tracking-wide transition-all active:scale-95 cursor-pointer flex items-center justify-between border shadow ${isMobileLandscape ? 'py-1.5 px-2.5 text-[10.5px]' : 'py-2 px-3 text-xs'
                                    } ${globalUnlockAllSkins
                                        ? 'bg-pink-950/80 border-pink-400/70 text-pink-100 shadow-pink-500/20'
                                        : 'bg-stone-900/80 border-stone-700/80 text-stone-300 hover:border-pink-400/50 hover:text-pink-200'
                                    }`}
                            >
                                <span className="flex items-center gap-1.5">
                                    <Sparkles className={`w-3.5 h-3.5 ${globalUnlockAllSkins ? 'text-pink-300' : 'text-stone-400'}`} />
                                    <span>Buka Semua Skin</span>
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${globalUnlockAllSkins
                                        ? 'bg-emerald-400 text-stone-950'
                                        : 'bg-stone-800 text-stone-400 border border-stone-700'
                                        }`}
                                >
                                    {globalUnlockAllSkins ? 'ON ✓' : 'OFF'}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* 2. LOAD GAME PANEL (SAVED PROGRESS PER ROLE)                   */}
            {/* ============================================================== */}
            {view === 'singleplayer_slots' && (() => {
                const savedRolesList = (
                    [
                        { id: 'warrior' as CharacterClass, label: 'Knight', icon: '⚔️', borderCls: 'border-amber-600/60 hover:border-amber-400', titleCls: 'text-amber-300', btnCls: 'from-amber-500 via-amber-400 to-yellow-500 border-amber-200 text-stone-950' },
                        { id: 'mage' as CharacterClass, label: 'Mage', icon: '🔮', borderCls: 'border-purple-600/60 hover:border-purple-400', titleCls: 'text-purple-300', btnCls: 'from-purple-500 via-purple-400 to-indigo-500 border-purple-200 text-stone-950' },
                        { id: 'rogue' as CharacterClass, label: 'Assassin', icon: '🗡️', borderCls: 'border-emerald-600/60 hover:border-emerald-400', titleCls: 'text-emerald-300', btnCls: 'from-emerald-500 via-emerald-400 to-teal-500 border-emerald-200 text-stone-950' },
                    ]
                ).filter((r) => Boolean(roleSaves[r.id]));

                return (
                    <div className={`relative w-full h-[100dvh] flex items-center justify-center animate-fade-in ${isMobileLandscape ? 'p-2' : 'p-4 sm:p-8'}`}>
                        <div
                            className={`relative w-full max-w-xl overflow-y-auto modal-scroll-area shadow-2xl flex flex-col ${isMobileLandscape ? 'max-h-[94dvh] rounded-2xl p-3.5' : 'max-h-[90vh] rounded-3xl p-6 sm:p-8'
                                }`}
                            style={{
                                background: 'linear-gradient(180deg, #2b1d14f2 0%, #1c130bf2 60%, #120c07fa 100%)',
                                border: '3px solid #785233',
                                boxShadow: '0 25px 60px rgba(0,0,0,0.9), inset 0 0 30px rgba(0,0,0,0.7)',
                            }}
                        >
                            {/* Top Navigation & Title */}
                            <div className={`flex items-center justify-between border-b border-amber-900/50 ${isMobileLandscape ? 'pb-2.5 mb-3' : 'pb-4 mb-5'}`}>
                                <button
                                    type="button"
                                    onClick={() => setView('main')}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/85 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700 text-xs sm:text-sm font-bold transition active:scale-95 cursor-pointer"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    <span>KEMBALI</span>
                                </button>

                                <div className="text-center">
                                    <h2
                                        className={`font-black text-amber-300 tracking-wider uppercase ${isMobileLandscape ? 'text-base' : 'text-lg sm:text-2xl'}`}
                                        style={{
                                            fontFamily: 'serif',
                                            textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                                        }}
                                    >
                                        LOAD GAME
                                    </h2>
                                    <p className="text-[10.5px] text-stone-400">
                                        {cloudUser ? `☁️ Cloud Sync: ${cloudUser.displayName || cloudUser.email.split('@')[0]}` : `👤 Simpanan Lokal (${guestProfile.displayName})`}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleOpenNewGame}
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-[11px] font-bold transition cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">New Game</span>
                                </button>
                            </div>

                            {savedRolesList.length === 0 ? (
                                <div className="py-8 px-4 rounded-2xl border border-stone-800 bg-stone-950/60 flex flex-col items-center text-center gap-3">
                                    <div className="text-4xl">🗺️</div>
                                    <div>
                                        <h3 className="text-base sm:text-lg font-black text-amber-200">
                                            Belum Ada Petualangan Tersimpan
                                        </h3>
                                        <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-sm">
                                            Kamu belum memiliki karakter yang tersimpan di perangkat ini maupun Cloud. Mulai petualangan pertamamu sekarang!
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleOpenNewGame}
                                        className="mt-1 py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 text-stone-950 font-black text-xs sm:text-sm tracking-wider uppercase shadow-lg cursor-pointer active:scale-95 transition flex items-center gap-2 border border-yellow-200"
                                    >
                                        <span>🆕</span>
                                        <span>MULAI PETUALANGAN BARU</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-3">
                                    {savedRolesList.map((roleMeta) => {
                                        const save = roleSaves[roleMeta.id]!;
                                        const equippedSkinId = save.equippedSkin ?? save.stats.equippedSkin ?? null;
                                        const skinInfo = equippedSkinId ? getSkinById(equippedSkinId) : null;
                                        const savedGender = save.stats.gender === 'female' ? '♀ Wanita' : '♂ Pria';

                                        return (
                                            <div
                                                key={roleMeta.id}
                                                className={`rounded-2xl border-2 bg-gradient-to-r from-stone-950/90 to-stone-900/75 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isMobileLandscape ? 'p-3' : 'p-4'} ${roleMeta.borderCls}`}
                                            >
                                                <div className="flex items-start sm:items-center gap-3 min-w-0">
                                                    <div className="w-11 h-11 rounded-xl bg-stone-900 border border-stone-700 flex items-center justify-center text-2xl shrink-0 shadow">
                                                        {roleMeta.icon}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className={`font-black text-sm sm:text-base ${roleMeta.titleCls}`}>
                                                                {roleMeta.label}
                                                            </span>
                                                            <span className="px-2 py-0.5 rounded-md bg-stone-900 border border-stone-700 text-[11px] font-bold text-amber-200">
                                                                Lv. {save.stats.level}
                                                            </span>
                                                            <span className="text-[11px] font-bold text-yellow-300">
                                                                💰 {save.stats.gold}G
                                                            </span>
                                                            <span className="text-[10.5px] text-stone-400">
                                                                {savedGender}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2 flex-wrap mt-1 text-[11px] text-stone-300">
                                                            <span className="truncate">📍 {save.lastRegion || 'Desa Sanctuary'}</span>
                                                            {skinInfo && (
                                                                <span className="px-1.5 py-0.2 rounded bg-pink-500/20 border border-pink-400/40 text-[10px] text-pink-200">
                                                                    ✨ {skinInfo.name.split(' — ')[0]}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0 justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleContinueRole(roleMeta.id, true)}
                                                        className={`py-2 px-4 rounded-xl border-2 font-black text-xs tracking-wider uppercase shadow-lg active:scale-95 transition cursor-pointer bg-gradient-to-r ${roleMeta.btnCls} hover:brightness-110 flex items-center gap-1.5`}
                                                    >
                                                        <Play className="w-3.5 h-3.5 fill-current" />
                                                        <span>LANJUTKAN</span>
                                                    </button>

                                                    {confirmResetRole === roleMeta.id ? (
                                                        <div className="flex items-center gap-1 animate-fade-in">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleResetRoleSave(roleMeta.id)}
                                                                className="py-2 px-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold uppercase cursor-pointer"
                                                            >
                                                                Yakin Hapus?
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setConfirmResetRole(null)}
                                                                className="py-2 px-2 rounded-xl bg-stone-800 text-stone-300 text-[10.5px] font-bold cursor-pointer"
                                                            >
                                                                Batal
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmResetRole(roleMeta.id)}
                                                            title="Hapus / Reset save role ini"
                                                            className="p-2 rounded-xl bg-stone-900 hover:bg-red-950/80 text-stone-400 hover:text-red-300 border border-stone-700 hover:border-red-500/50 transition active:scale-95 cursor-pointer"
                                                        >
                                                            <RotateCcw className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* ============================================================== */}
            {/* 3. SCREEN SELEKSI ROLE KARAKTER                                */}
            {/* ============================================================== */}
            {view === 'character_select' && (() => {
                const selectedRoleSkills =
                    selectedRole === 'warrior'
                        ? KNIGHT_SKILLS
                        : selectedRole === 'mage'
                            ? MAGE_SKILLS
                            : ASSASSIN_SKILLS;
                const activeRoleSave = roleSaves[selectedRole];
                const roleMeta = {
                    warrior: {
                        label: 'KNIGHT',
                        icon: '⚔️',
                        border: 'border-amber-400',
                        ring: 'ring-amber-400/50',
                        ctaBg: 'from-amber-500 via-amber-400 to-yellow-500 border-amber-200 text-stone-950',
                        pillActive: 'bg-amber-500 text-stone-950 border-amber-200',
                    },
                    mage: {
                        label: 'MAGE',
                        icon: '🔮',
                        border: 'border-purple-400',
                        ring: 'ring-purple-400/50',
                        ctaBg: 'from-purple-500 via-purple-400 to-indigo-500 border-purple-200 text-stone-950',
                        pillActive: 'bg-purple-500 text-stone-950 border-purple-200',
                    },
                    rogue: {
                        label: 'ASSASSIN',
                        icon: '🗡️',
                        border: 'border-emerald-400',
                        ring: 'ring-emerald-400/50',
                        ctaBg: 'from-emerald-500 via-emerald-400 to-teal-500 border-emerald-200 text-stone-950',
                        pillActive: 'bg-emerald-500 text-stone-950 border-emerald-200',
                    },
                }[selectedRole];

                const directSkins = CHARACTER_SKINS.filter((s) =>
                    isSkinCompatibleWith(s.id, selectedRole, selectedGender)
                );
                const fallbackRole: CharacterClass | null =
                    directSkins.length > 0
                        ? selectedRole
                        : (['mage', 'warrior', 'rogue'] as CharacterClass[]).find((cls) =>
                            CHARACTER_SKINS.some((s) => isSkinCompatibleWith(s.id, cls, selectedGender))
                        ) ?? null;
                const compatibleSkins = fallbackRole
                    ? CHARACTER_SKINS.filter((s) => isSkinCompatibleWith(s.id, fallbackRole, selectedGender))
                    : [];
                const activeSkinPreview = fallbackRole ? (previewSkinByClass[fallbackRole] ?? null) : null;
                const unlockedList = fallbackRole
                    ? (roleSaves[fallbackRole]?.unlockedSkins ?? roleSaves[fallbackRole]?.stats?.unlockedSkins ?? [])
                    : [];
                const roleShortLabel =
                    fallbackRole === 'mage' ? 'Mage' : fallbackRole === 'warrior' ? 'Knight' : 'Assassin';

                const handlePickPreviewSkin = (nextSkinId: string | null) => {
                    if (!fallbackRole) return;
                    soundManager.playChestOpen();
                    setSelectedRole(fallbackRole);
                    onSelectPreviewRole?.(fallbackRole);
                    const next = { ...previewSkinByClass, [fallbackRole]: nextSkinId };
                    setPreviewSkinByClass(next);
                    onSyncPreviewSkins?.(next);
                };

                if (isInspectMode) {
                    const inspectPresets: Array<{
                        role: CharacterClass;
                        gender: GenderType;
                        skinId: string | null;
                        label: string;
                    }> = [];
                    const roleDisplay: Record<CharacterClass, { icon: string; name: string }> = {
                        warrior: { icon: '⚔️', name: 'Knight' },
                        mage: { icon: '🔮', name: 'Mage' },
                        rogue: { icon: '🗡️', name: 'Assassin' },
                    };
                    (['warrior', 'mage', 'rogue'] as CharacterClass[]).forEach((r) => {
                        (['male', 'female'] as GenderType[]).forEach((g) => {
                            const gLabel = g === 'male' ? '♂ Pria' : '♀ Wanita';
                            inspectPresets.push({
                                role: r,
                                gender: g,
                                skinId: null,
                                label: `${roleDisplay[r].icon} ${roleDisplay[r].name} (${gLabel}) • Standar`,
                            });
                            CHARACTER_SKINS.filter((sk) => isSkinCompatibleWith(sk.id, r, g)).forEach((sk) => {
                                inspectPresets.push({
                                    role: r,
                                    gender: g,
                                    skinId: sk.id,
                                    label: `${roleDisplay[r].icon} ${roleDisplay[r].name} (${gLabel}) • ✨ ${sk.name.split(' — ')[0]}`,
                                });
                            });
                        });
                    });

                    const currentSkinForRole = previewSkinByClass[selectedRole] ?? null;
                    const activeResolvedSkin =
                        currentSkinForRole && isSkinCompatibleWith(currentSkinForRole, selectedRole, selectedGender)
                            ? currentSkinForRole
                            : null;
                    const currentPresetIdx = Math.max(
                        0,
                        inspectPresets.findIndex(
                            (p) => p.role === selectedRole && p.gender === selectedGender && p.skinId === activeResolvedSkin
                        )
                    );
                    const activePreset = inspectPresets[currentPresetIdx] || inspectPresets[0];

                    const applyInspectPreset = (idx: number) => {
                        const wrapped = (idx + inspectPresets.length) % inspectPresets.length;
                        const preset = inspectPresets[wrapped];
                        if (!preset) return;
                        soundManager.playChestOpen();
                        setSelectedRole(preset.role);
                        onSelectPreviewRole?.(preset.role);
                        setSelectedGender(preset.gender);
                        onSelectPreviewGender?.(preset.gender);
                        const nextSkins = { ...previewSkinByClass, [preset.role]: preset.skinId };
                        setPreviewSkinByClass(nextSkins);
                        onSyncPreviewSkins?.(nextSkins);
                    };

                    return (
                        <div
                            style={
                                isMobileLandscape
                                    ? {
                                        paddingTop: 'max(6px, env(safe-area-inset-top, 0px))',
                                        paddingBottom: 'max(6px, env(safe-area-inset-bottom, 0px))',
                                        paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
                                        paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
                                    }
                                    : undefined
                            }
                            className={`relative w-full h-[100dvh] flex flex-col justify-between pointer-events-none ${isMobileLandscape ? '' : 'p-3 sm:p-5'}`}
                        >
                            {/* Top Minimalist Controls */}
                            <div className="w-full flex items-start justify-between gap-2 pointer-events-none">
                                <div className="pointer-events-auto flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            soundManager.playMenuClick();
                                            setIsInspectMode(false);
                                        }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-950/80 hover:bg-stone-900 border border-amber-400/60 text-amber-200 font-black text-xs shadow-xl backdrop-blur-md transition active:scale-95 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        <span>Keluar Pratinjau (Esc)</span>
                                    </button>
                                </div>

                                <div className="pointer-events-auto flex flex-col items-end gap-1">
                                    <div className="flex items-center gap-1 bg-stone-950/75 backdrop-blur-md border border-stone-700/70 rounded-xl p-1 shadow-xl">
                                        <span className="px-1.5 text-[10px] font-bold text-stone-300">
                                            🔄 Drag Orbit 360° • Scroll/Pinch Zoom
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setIsInspectBarCollapsed((v) => !v)}
                                            title={isInspectBarCollapsed ? 'Tampilkan kontrol cepat' : 'Sembunyikan kontrol cepat'}
                                            className="p-1 rounded-lg bg-stone-900/90 hover:bg-stone-800 text-stone-200 border border-stone-700 cursor-pointer"
                                        >
                                            {isInspectBarCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>

                                    {!isInspectBarCollapsed && (
                                        <div className="flex flex-col items-end gap-1 bg-stone-950/75 backdrop-blur-md border border-stone-700/70 rounded-xl p-1.5 shadow-xl max-w-[78vw]">
                                            <div className="flex items-center gap-1 flex-wrap justify-end">
                                                {(
                                                    [
                                                        { id: 'warrior' as const, icon: '⚔️', label: 'Knight' },
                                                        { id: 'mage' as const, icon: '🔮', label: 'Mage' },
                                                        { id: 'rogue' as const, icon: '🗡️', label: 'Assassin' },
                                                    ]
                                                ).map((r) => (
                                                    <button
                                                        key={r.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedRole(r.id);
                                                            onSelectPreviewRole?.(r.id);
                                                        }}
                                                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition cursor-pointer ${selectedRole === r.id
                                                            ? 'bg-amber-400 text-stone-950'
                                                            : 'bg-stone-900/80 text-stone-300 hover:text-white'
                                                            }`}
                                                    >
                                                        {r.icon} {r.label}
                                                    </button>
                                                ))}
                                                <div className="w-px h-3.5 bg-stone-700 mx-0.5" />
                                                {(
                                                    [
                                                        { id: 'male' as const, label: '♂', cls: 'bg-sky-500 text-stone-950' },
                                                        { id: 'female' as const, label: '♀', cls: 'bg-pink-500 text-stone-950' },
                                                    ]
                                                ).map((g) => (
                                                    <button
                                                        key={g.id}
                                                        type="button"
                                                        onClick={() => {
                                                            soundManager.playChestOpen();
                                                            setSelectedGender(g.id);
                                                            onSelectPreviewGender?.(g.id);
                                                        }}
                                                        className={`px-2 py-0.5 rounded-lg text-[10.5px] font-black transition cursor-pointer ${selectedGender === g.id
                                                            ? g.cls
                                                            : 'bg-stone-900/80 text-stone-300 hover:text-white'
                                                            }`}
                                                    >
                                                        {g.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {fallbackRole && compatibleSkins.length > 0 && (
                                                <div className="flex flex-wrap items-center justify-end gap-1 pt-0.5 border-t border-stone-800 w-full">
                                                    <span className="text-[9.5px] font-bold text-pink-300 px-1">
                                                        ✨ {roleShortLabel}:
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handlePickPreviewSkin(null)}
                                                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${!activeSkinPreview ? 'bg-stone-200 text-stone-950' : 'bg-stone-900/80 text-stone-300 hover:text-white'}`}
                                                    >
                                                        Standar
                                                    </button>
                                                    {compatibleSkins.map((sk) => {
                                                        const isSelected = activeSkinPreview === sk.id;
                                                        return (
                                                            <button
                                                                key={sk.id}
                                                                type="button"
                                                                onClick={() => handlePickPreviewSkin(sk.id)}
                                                                className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer ${isSelected
                                                                    ? 'bg-emerald-400 text-stone-950'
                                                                    : 'bg-stone-900/80 text-emerald-200 hover:text-white'
                                                                    }`}
                                                            >
                                                                {sk.name.split(' — ')[0]}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Left & Right < > Character/Skin Cycling Arrows */}
                            <button
                                type="button"
                                aria-label="Karakter atau skin sebelumnya"
                                onClick={() => applyInspectPreset(currentPresetIdx - 1)}
                                className="pointer-events-auto absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-stone-950/75 hover:bg-stone-900/95 border border-amber-400/60 text-amber-200 hover:text-white flex items-center justify-center shadow-2xl backdrop-blur-md transition active:scale-90 cursor-pointer"
                            >
                                <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
                            </button>

                            <button
                                type="button"
                                aria-label="Karakter atau skin berikutnya"
                                onClick={() => applyInspectPreset(currentPresetIdx + 1)}
                                className="pointer-events-auto absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-stone-950/75 hover:bg-stone-900/95 border border-amber-400/60 text-amber-200 hover:text-white flex items-center justify-center shadow-2xl backdrop-blur-md transition active:scale-90 cursor-pointer"
                            >
                                <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
                            </button>

                            {/* Bottom Minimalist Active Character/Skin Label */}
                            <div className="w-full flex justify-center pointer-events-none pb-1">
                                <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950/80 backdrop-blur-md border border-amber-400/45 shadow-xl">
                                    <span className="text-[11px] sm:text-xs font-black text-amber-200">
                                        {activePreset?.label}
                                    </span>
                                    <span className="text-[10px] font-mono text-stone-400">
                                        ({currentPresetIdx + 1}/{inspectPresets.length})
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                }

                return (
                    <div
                        style={
                            isMobileLandscape
                                ? {
                                    paddingTop: 'max(6px, env(safe-area-inset-top, 0px))',
                                    paddingBottom: 'max(6px, env(safe-area-inset-bottom, 0px))',
                                    paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
                                    paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
                                }
                                : undefined
                        }
                        className={`relative w-full h-[100dvh] flex flex-col justify-between animate-fade-in pointer-events-none ${isMobileLandscape ? '' : 'px-4 py-3 sm:px-6 sm:py-4'
                            }`}
                    >
                        {/* Compact 1-Row Top Bar (Zero overlap with character heads/hats) */}
                        <div className="w-full flex items-center justify-between gap-2 pointer-events-auto shrink-0">
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setView('main')}
                                    className={`rounded-xl bg-stone-950/90 hover:bg-stone-900 border border-stone-400/70 text-white font-black tracking-wider shadow-xl active:scale-95 transition cursor-pointer shrink-0 ${isMobileLandscape ? 'px-2.5 py-1 text-[10.5px]' : 'px-3.5 py-1.5 text-xs'
                                        }`}
                                >
                                    ← KEMBALI
                                </button>
                                <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950/85 border border-stone-700/80 text-[10.5px] font-bold text-stone-200 shadow">
                                    <span>{cloudUser ? '☁️' : '👤'}</span>
                                    <span>{cloudUser ? (cloudUser.displayName || cloudUser.email.split('@')[0]) : guestProfile.displayName}</span>
                                </div>
                            </div>

                            <h1
                                className={`font-black text-amber-200 uppercase drop-shadow-[0_3px_6px_rgba(0,0,0,0.95)] text-center truncate ${isMobileLandscape ? 'text-xs tracking-wider' : 'text-base sm:text-xl tracking-widest'
                                    }`}
                                style={{
                                    fontFamily: 'serif',
                                    textShadow: '0 2px 4px #000, 0 4px 12px rgba(0,0,0,0.9)',
                                }}
                            >
                                NEW GAME • PILIH ROLE
                            </h1>

                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                                <div className="flex items-center gap-0.5 bg-stone-950/90 border border-stone-700/80 rounded-xl p-0.5 shadow-xl">
                                    {(
                                        [
                                            { id: 'male' as const, label: '♂ Pria', activeCls: 'bg-sky-500 text-stone-950 shadow' },
                                            { id: 'female' as const, label: '♀ Wanita', activeCls: 'bg-pink-500 text-stone-950 shadow' },
                                        ]
                                    ).map((g) => (
                                        <button
                                            key={g.id}
                                            type="button"
                                            onClick={() => {
                                                soundManager.playChestOpen();
                                                setSelectedGender(g.id);
                                                onSelectPreviewGender?.(g.id);
                                            }}
                                            className={`px-2 py-1 rounded-lg font-black transition cursor-pointer ${isMobileLandscape ? 'text-[9.5px]' : 'text-[11px]'
                                                } ${selectedGender === g.id
                                                    ? g.activeCls
                                                    : 'text-stone-300 hover:text-white hover:bg-stone-800/80'
                                                }`}
                                        >
                                            {g.label}
                                        </button>
                                    ))}
                                </div>

                                {fallbackRole && compatibleSkins.length > 0 && (
                                    <div className="flex flex-wrap items-center justify-end gap-1 bg-stone-950/90 border border-pink-500/45 rounded-xl p-0.5 shadow-xl">
                                        <span className={`px-1 font-extrabold text-pink-300 whitespace-nowrap ${isMobileLandscape ? 'text-[9px]' : 'text-[10.5px]'}`}>
                                            ✨ {roleShortLabel}:
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handlePickPreviewSkin(null)}
                                            className={`px-1.5 py-0.5 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${isMobileLandscape ? 'text-[9px]' : 'text-[10.5px]'} ${!activeSkinPreview
                                                ? 'bg-stone-200 text-stone-950 shadow'
                                                : 'text-stone-300 hover:text-white hover:bg-stone-800'
                                                }`}
                                        >
                                            Standar
                                        </button>
                                        {compatibleSkins.map((sk) => {
                                            const isSelected = activeSkinPreview === sk.id;
                                            const isOwned = isSkinUnlockedFor(sk.id, unlockedList);
                                            const shortName = sk.name.split(' — ')[0];
                                            return (
                                                <button
                                                    key={sk.id}
                                                    type="button"
                                                    onClick={() => handlePickPreviewSkin(sk.id)}
                                                    className={`px-1.5 py-0.5 rounded-lg font-black transition cursor-pointer flex items-center gap-1 whitespace-nowrap ${isMobileLandscape ? 'text-[9px]' : 'text-[10.5px]'} ${isSelected
                                                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-stone-950 shadow'
                                                        : 'text-emerald-200 hover:text-white hover:bg-stone-800'
                                                        }`}
                                                >
                                                    <span>{shortName}</span>
                                                    {!isOwned && (
                                                        <span className={`text-[8.5px] font-bold ${isSelected ? 'text-stone-900' : 'text-amber-300'}`}>
                                                            🔒
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={handleToggleGlobalUnlockAllSkins}
                                    title="Buka kunci semua skin kosmetik secara global"
                                    className={`flex items-center gap-1 rounded-xl border font-black shadow-xl active:scale-95 transition cursor-pointer ${isMobileLandscape ? 'px-2 py-1 text-[9.5px]' : 'px-2.5 py-1 text-[11px]'
                                        } ${globalUnlockAllSkins
                                            ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                                            : 'bg-stone-950/90 hover:bg-stone-800 border-stone-700 text-stone-300'
                                        }`}
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-pink-300" />
                                    <span>{globalUnlockAllSkins ? 'Skin: Semua Terbuka' : 'Buka Semua Skin'}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        soundManager.playChestOpen();
                                        setIsInspectBarCollapsed(false);
                                        setIsInspectMode(true);
                                    }}
                                    title="Sembunyikan UI untuk inspeksi karakter 360° penuh"
                                    className={`flex items-center gap-1 rounded-xl bg-stone-950/90 hover:bg-stone-800 border border-amber-400/60 text-amber-200 font-black shadow-xl active:scale-95 transition cursor-pointer ${isMobileLandscape ? 'px-2 py-1 text-[9.5px]' : 'px-2.5 py-1 text-[11px]'}`}
                                >
                                    <Eye className="w-3.5 h-3.5 text-amber-300" />
                                    <span>Mode Pratinjau</span>
                                </button>
                            </div>
                        </div>

                        {/* Interactive Floating Skill Tooltip */}
                        {activeTooltip && (
                            <div
                                className="absolute z-50 pointer-events-auto transition-all duration-150 animate-fade-in"
                                style={{
                                    bottom: isMobileLandscape ? '106px' : '128px',
                                    left: '50%',
                                    transform: 'translateX(-50%)',
                                    maxWidth: isMobileLandscape ? '340px' : '380px',
                                    width: '90%',
                                }}
                                onClick={() => setActiveTooltip(null)}
                            >
                                <div
                                    className={`relative rounded-xl shadow-2xl text-left ${isMobileLandscape ? 'p-2.5' : 'p-3.5'}`}
                                    style={{
                                        background: 'linear-gradient(180deg, #2a1a11f6 0%, #170e08f8 100%)',
                                        border: '2px solid #f59e0b',
                                        boxShadow: '0 12px 30px rgba(0,0,0,0.9), inset 0 0 15px rgba(245,158,11,0.2)',
                                    }}
                                >
                                    <h4 className="text-amber-400 font-black text-xs tracking-wider uppercase mb-1 flex items-center gap-1.5">
                                        <span>{activeTooltip.icon}</span>
                                        <span>{activeTooltip.title}</span>
                                    </h4>
                                    <p className={`text-stone-200 leading-snug ${isMobileLandscape ? 'text-[11px]' : 'text-xs leading-relaxed'}`}>
                                        {activeTooltip.description}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Compact Unified Bottom Dock (Zero overlap with character boots) */}
                        <div className="w-full flex flex-col items-center gap-1.5 pointer-events-none z-20 shrink-0">
                            <div className={`pointer-events-none font-semibold text-amber-200/85 bg-stone-950/75 border border-amber-500/30 px-2.5 py-0.5 rounded-full shadow select-none ${isMobileLandscape ? 'text-[9px]' : 'text-[10.5px]'}`}>
                                💡 Drag area tengah untuk putar 360° • Ketuk ikon skill untuk detail
                            </div>

                            {/* Slim Role Tabs + Primary New Game CTA */}
                            <div className="pointer-events-auto flex items-center justify-center gap-1.5 flex-wrap bg-stone-950/90 backdrop-blur-md px-2.5 py-1.5 rounded-2xl border border-stone-700/80 shadow-2xl max-w-[96vw]">
                                {(
                                    [
                                        { id: 'warrior' as const, label: 'KNIGHT', icon: '⚔️', activeCls: 'bg-amber-500 text-stone-950 border-amber-200 shadow-amber-500/30' },
                                        { id: 'mage' as const, label: 'MAGE', icon: '🔮', activeCls: 'bg-purple-500 text-stone-950 border-purple-200 shadow-purple-500/30' },
                                        { id: 'rogue' as const, label: 'ASSASSIN', icon: '🗡️', activeCls: 'bg-emerald-500 text-stone-950 border-emerald-200 shadow-emerald-500/30' },
                                    ]
                                ).map((roleBtn) => {
                                    const isSelected = selectedRole === roleBtn.id;
                                    const existingSave = roleSaves[roleBtn.id];
                                    return (
                                        <button
                                            key={roleBtn.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedRole(roleBtn.id);
                                                onSelectPreviewRole?.(roleBtn.id);
                                                setConfirmOverwriteNewGameRole(null);
                                                setActiveTooltip(null);
                                            }}
                                            className={`flex items-center gap-1 rounded-xl border font-black tracking-wide transition-all active:scale-95 cursor-pointer ${isMobileLandscape ? 'px-2.5 py-1 text-[10.5px]' : 'px-3 py-1.5 text-xs'} ${isSelected
                                                ? `${roleBtn.activeCls} shadow-lg scale-[1.03]`
                                                : 'bg-stone-900/90 text-stone-300 border-stone-700 hover:text-white'
                                                }`}
                                        >
                                            <span>{roleBtn.icon}</span>
                                            <span>{roleBtn.label}</span>
                                            {existingSave && (
                                                <span className={`text-[9px] font-mono px-1 rounded ${isSelected ? 'bg-black/20 text-stone-950' : 'bg-stone-800 text-amber-300'}`}>
                                                    Lv.{existingSave.stats.level}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}

                                <div className="w-px h-5 bg-stone-700/80 mx-0.5" />

                                {confirmOverwriteNewGameRole === selectedRole && activeRoleSave ? (
                                    <div className="flex items-center gap-1.5 animate-fade-in">
                                        <span className="text-[10.5px] font-bold text-amber-200">
                                            Timpa save Lv.{activeRoleSave.stats.level}?
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleStartNewRole(selectedRole)}
                                            className="px-2.5 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-[10.5px] uppercase cursor-pointer shadow"
                                        >
                                            Ya, Mulai Baru
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmOverwriteNewGameRole(null)}
                                            className="px-2 py-1 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-[10.5px] cursor-pointer"
                                        >
                                            Batal
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (activeRoleSave) {
                                                soundManager.playMenuClick();
                                                setConfirmOverwriteNewGameRole(selectedRole);
                                            } else {
                                                handleStartNewRole(selectedRole);
                                            }
                                        }}
                                        className={`rounded-xl border-2 font-black tracking-wider uppercase shadow-lg active:scale-95 transition cursor-pointer bg-gradient-to-r ${roleMeta.ctaBg} hover:brightness-110 ${isMobileLandscape ? 'px-3 py-1 text-[10.5px]' : 'px-4 py-1.5 text-xs sm:text-sm'}`}
                                    >
                                        ▶ MULAI SEBAGAI {roleMeta.label}
                                    </button>
                                )}
                            </div>

                            {/* ONLY 1 Row of Skills for the currently selected role */}
                            <div
                                className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-stone-950/95 border shadow-2xl max-w-[96vw] overflow-x-auto ${roleMeta.border} ring-1 ${roleMeta.ring}`}
                            >
                                {selectedRoleSkills.map((skill) => (
                                    <button
                                        key={skill.id}
                                        type="button"
                                        onMouseEnter={() => { if (!isMobileUi) setActiveTooltip(skill); }}
                                        onMouseLeave={() => { if (!isMobileUi) setActiveTooltip((prev) => (prev?.id === skill.id ? null : prev)); }}
                                        onClick={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : skill))}
                                        className={`pointer-events-auto shrink-0 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${isMobileLandscape ? 'min-w-[58px] h-[38px] px-1.5' : 'min-w-[68px] h-[44px] px-2'} ${activeTooltip?.id === skill.id
                                            ? 'bg-amber-500/30 border-2 border-amber-400 scale-105 shadow-md'
                                            : 'bg-stone-900/75 hover:bg-stone-800 border border-stone-700/80'
                                            }`}
                                    >
                                        <span className={isMobileLandscape ? 'text-sm leading-none' : 'text-base leading-none'}>{skill.icon}</span>
                                        <span className="text-[8.5px] font-bold text-stone-200 whitespace-nowrap leading-tight mt-0.5">
                                            {skill.shortName}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ============================================================== */}
            {/* 4. MULTIPLAYER CONNECTION SCREEN                               */}
            {/* ============================================================== */}
            {view === 'multiplayer' && (
                <div className={`relative w-full h-[100dvh] flex items-center justify-center animate-fade-in ${isMobileLandscape ? 'p-2' : 'p-4 sm:p-8'}`}>
                    <div
                        className={`relative w-full max-w-lg overflow-y-auto modal-scroll-area shadow-2xl flex flex-col ${isMobileLandscape ? 'max-h-[94dvh] rounded-2xl p-3.5' : 'max-h-[92vh] rounded-3xl p-6 sm:p-8'
                            }`}
                        style={{
                            background: 'linear-gradient(180deg, #2b1d14f2 0%, #1c130bf2 60%, #120c07fa 100%)',
                            border: '3px solid #785233',
                            boxShadow: '0 25px 60px rgba(0,0,0,0.9), inset 0 0 30px rgba(0,0,0,0.7)',
                        }}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-amber-900/50 mb-5">
                            <button
                                type="button"
                                onClick={() => setView('main')}
                                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700 text-xs sm:text-sm font-bold transition active:scale-95 cursor-pointer"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                <span>KEMBALI</span>
                            </button>

                            <h2
                                className="text-lg sm:text-xl font-black text-amber-300 tracking-wider uppercase text-center"
                                style={{
                                    fontFamily: 'serif',
                                    textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                                }}
                            >
                                MULTIPLAYER ONLINE
                            </h2>

                            <div className="w-16" />
                        </div>

                        {/* Inputs */}
                        <div className="space-y-4 text-xs sm:text-sm">
                            <div>
                                <label className="block text-stone-300 font-bold mb-1">Nama Pahlawan:</label>
                                <input
                                    type="text"
                                    value={playerName}
                                    onChange={(e) => setPlayerName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-stone-700 text-stone-100 font-bold focus:border-amber-500 focus:outline-none"
                                    placeholder="Masukkan nama karakter..."
                                />
                            </div>

                            <div>
                                <label className="block text-stone-300 font-bold mb-1">Nama Room Server:</label>
                                <input
                                    type="text"
                                    value={roomName}
                                    onChange={(e) => setRoomName(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-stone-950/80 border border-stone-700 text-stone-100 font-bold focus:border-amber-500 focus:outline-none"
                                    placeholder="Contoh: Eldoria-Alpha"
                                />
                            </div>

                            <div>
                                <label className="block text-stone-300 font-bold mb-1">Pilih Kelas Petualang:</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: 'warrior' as CharacterClass, label: 'Ksatria', icon: '⚔️' },
                                        { id: 'mage' as CharacterClass, label: 'Penyihir', icon: '🔮' },
                                        { id: 'rogue' as CharacterClass, label: 'Pemburu', icon: '🗡️' },
                                    ].map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => setMultiplayerClass(c.id)}
                                            className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 font-bold text-xs transition cursor-pointer ${multiplayerClass === c.id
                                                ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                                                : 'border-stone-800 bg-stone-900/50 text-stone-400 hover:border-stone-700'
                                                }`}
                                        >
                                            <span className="text-lg">{c.icon}</span>
                                            <span>{c.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-stone-300 font-bold mb-1">Pilih Gender Karakter:</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { id: 'male' as GenderType, label: '♂ Pria', active: 'border-sky-400 bg-sky-950/50 text-sky-200' },
                                        { id: 'female' as GenderType, label: '♀ Wanita', active: 'border-pink-400 bg-pink-950/50 text-pink-200' },
                                    ].map((g) => (
                                        <button
                                            key={g.id}
                                            type="button"
                                            onClick={() => setMultiplayerGender(g.id)}
                                            className={`py-2 px-3 rounded-xl border font-bold text-xs transition cursor-pointer ${multiplayerGender === g.id
                                                ? g.active
                                                : 'border-stone-800 bg-stone-900/50 text-stone-400 hover:border-stone-700'
                                                }`}
                                        >
                                            {g.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Custom Server Toggle */}
                            <div className="pt-2 border-t border-stone-800/80">
                                <label className="flex items-center gap-2 cursor-pointer text-stone-300 text-xs">
                                    <input
                                        type="checkbox"
                                        checked={useCustomServer}
                                        onChange={(e) => setUseCustomServer(e.target.checked)}
                                        className="rounded border-stone-700 text-amber-500 focus:ring-0"
                                    />
                                    <span>Gunakan Alamat Server Khusus (Custom Server)</span>
                                </label>

                                {useCustomServer && (
                                    <div className="mt-2 flex gap-2">
                                        <input
                                            type="text"
                                            value={customServerUrl}
                                            onChange={(e) => setCustomServerUrl(e.target.value)}
                                            placeholder="http://192.168.1.5:3001"
                                            className="flex-1 px-3 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-stone-200 text-xs focus:border-amber-500 focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleTestServerConnection}
                                            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 ${serverTestStatus === 'testing' ? 'animate-spin' : ''}`} />
                                            <span>Tes</span>
                                        </button>
                                    </div>
                                )}

                                {serverTestMessage && (
                                    <p
                                        className={`mt-1.5 text-[11px] ${serverTestStatus === 'success' ? 'text-emerald-400' : 'text-red-400'
                                            }`}
                                    >
                                        {serverTestMessage}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="button"
                            onClick={handleLaunchMultiplayer}
                            className="mt-6 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-stone-950 font-black text-sm tracking-wider uppercase shadow-xl active:scale-95 transition cursor-pointer border border-yellow-300"
                        >
                            GABUNG KE SERVER ONLINE
                        </button>
                    </div>
                </div>
            )}

            {/* FOOTER ANNOTATIONS */}
            {!isMobileUi && (
                <>
                    <div className="absolute bottom-2.5 left-4 text-[11px] font-bold text-stone-400/80 drop-shadow pointer-events-none">
                        v1.0.4
                    </div>
                    <div className="absolute bottom-2.5 right-4 text-[11px] font-bold text-stone-400/80 drop-shadow pointer-events-none">
                        © 2022 - All Rights Reserved.
                    </div>
                </>
            )}
        </div>
    );
};

export default MainMenu;