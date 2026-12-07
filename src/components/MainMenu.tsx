import React, { useState, useEffect } from 'react';
import {
    Shield,
    Settings,
    Users,
    ArrowLeft,
    Trash2,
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
} from 'lucide-react';
import { CharacterClass, GenderType, PlayerStats } from '../types/game';
import { soundManager } from '../game/audio';
import { CHARACTER_SKINS, isSkinCompatibleWith } from '../game/skinData';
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
}) => {
    const { isMobileLandscape, isMobileUi } = useMobileViewport();
    const [view, setView] = useState<'main' | 'singleplayer_slots' | 'character_select' | 'multiplayer'>('main');
    const [saveSlots, setSaveSlots] = useState<SaveSlotData[]>(() => loadSaveSlots());
    const [selectedSlotId, setSelectedSlotId] = useState<number>(1);
    const [selectedRole, setSelectedRole] = useState<'warrior' | 'mage' | 'rogue'>(selectedPreviewRole);
    const [selectedGender, setSelectedGender] = useState<GenderType>(selectedPreviewGender);
    const [activeTooltip, setActiveTooltip] = useState<SkillInfo | null>(null);
    const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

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
        return () => window.removeEventListener('eldoria_guest_save_changed', syncData);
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
        } else {
            onMenuModeChange?.('main_menu');
        }
    }, [view, isOpen, onMenuModeChange]);

    // Whenever Main Menu opens (e.g. from Pause Menu Exit), reset view explicitly to 'main'
    useEffect(() => {
        if (isOpen) {
            setView('main');
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleOpenSinglePlayer = () => {
        soundManager.playChestOpen();
        setView('character_select');
    };

    const getLaunchSkinForRole = (role: CharacterClass, gender: GenderType): string | null => {
        const chosen = previewSkinByClass[role] ?? null;
        if (!chosen) return null;
        if (!isSkinCompatibleWith(chosen, role, gender)) return null;
        const rSave = roleSaves[role];
        const unlocked = rSave?.unlockedSkins ?? rSave?.stats?.unlockedSkins ?? [];
        return unlocked.includes(chosen) ? chosen : null;
    };

    const handleContinueRole = (role: CharacterClass) => {
        const activeGender = selectedGender;
        const launchSkin = getLaunchSkinForRole(role, activeGender);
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

    const handleSelectSlotForNewGame = (slotId: number) => {
        soundManager.playChestOpen();
        setSelectedSlotId(slotId);
        setView('character_select');
    };

    const handleLoadSlot = (slot: SaveSlotData) => {
        if (slot.isEmpty || !slot.role) return;
        soundManager.playLevelUp();
        setIsFadingOut(true);
        setTimeout(() => {
            onStartSinglePlayer(slot.role!, slot, false, selectedGender);
            setIsFadingOut(false);
        }, 900);
    };

    const handleDeleteSlot = (slotId: number) => {
        soundManager.playDash();
        const updated = saveSlots.map((s) => (s.id === slotId ? { id: slotId, isEmpty: true } : s));
        setSaveSlots(updated);
        try {
            localStorage.setItem(STORAGE_KEY_SLOTS, JSON.stringify(updated));
        } catch { }
    };

    const handleConfirmRole = (role: 'warrior' | 'mage' | 'rogue') => {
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
        const launchSkin = getLaunchSkinForRole(role, selectedGender);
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

                        {/* Stacked Vertical Interactive Buttons */}
                        <div className={`w-full flex flex-col ${isMobileLandscape ? 'gap-2 my-2' : 'gap-3.5 my-4'}`}>
                            {/* 1. SINGLE PLAYER */}
                            <button
                                type="button"
                                onClick={handleOpenSinglePlayer}
                                className={`group relative w-full rounded-xl font-black tracking-wider uppercase transition-all duration-200 transform active:scale-95 cursor-pointer flex items-center justify-center shadow-lg ${isMobileLandscape ? 'py-2 px-3 text-xs' : 'py-3.5 px-4 text-sm sm:text-base'
                                    }`}
                                style={{
                                    background: 'linear-gradient(180deg, #f59e0b 0%, #d97706 60%, #b45309 100%)',
                                    border: '2px solid #fde047',
                                    color: '#1c1917',
                                    boxShadow: '0 4px 0 #78350f, 0 8px 20px rgba(245,158,11,0.3)',
                                }}
                            >
                                <span className="drop-shadow-sm group-hover:scale-105 transition-transform">SINGLE PLAYER</span>
                            </button>

                            {/* 2. MULTIPLAYER */}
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
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* 2. SUB-MENU SINGLE PLAYER (5 SAVE SLOTS)                       */}
            {/* ============================================================== */}
            {view === 'singleplayer_slots' && (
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
                                className="text-lg sm:text-2xl font-black text-amber-300 tracking-wider uppercase text-center"
                                style={{
                                    fontFamily: 'serif',
                                    textShadow: '0 2px 4px rgba(0,0,0,0.8)',
                                }}
                            >
                                PILIH DATA PETUALANGAN
                            </h2>

                            <div className="w-16" />
                        </div>

                        {/* Quick "NEW GAME" Action */}
                        <div className="mb-5">
                            <button
                                type="button"
                                onClick={() => {
                                    // Find first empty slot or default to slot 1
                                    const firstEmpty = saveSlots.find((s) => s.isEmpty);
                                    handleSelectSlotForNewGame(firstEmpty ? firstEmpty.id : 1);
                                }}
                                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-stone-950 font-black text-sm tracking-wider uppercase shadow-lg shadow-amber-500/20 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer border border-yellow-300"
                            >
                                <Plus className="w-4 h-4 text-stone-950" />
                                <span>MULAI PETUALANGAN BARU (NEW GAME)</span>
                            </button>
                        </div>

                        {/* 5 Save Slots List */}
                        <div className="flex flex-col gap-3">
                            {saveSlots.map((slot) => (
                                <div
                                    key={slot.id}
                                    className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${slot.isEmpty
                                        ? 'border-stone-800/80 bg-stone-950/50 hover:border-amber-900/60 hover:bg-stone-900/40'
                                        : 'border-amber-700/60 bg-gradient-to-r from-stone-950/90 to-amber-950/30 hover:border-amber-500/80'
                                        }`}
                                >
                                    {/* Slot Info */}
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shadow ${slot.isEmpty
                                                ? 'bg-stone-900 text-stone-500 border border-stone-800'
                                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                                                }`}
                                        >
                                            {slot.isEmpty ? slot.id : slot.role === 'warrior' ? '⚔️' : slot.role === 'mage' ? '🔮' : '🗡️'}
                                        </div>

                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-extrabold text-sm sm:text-base text-stone-100">Slot {slot.id}:</span>
                                                {slot.isEmpty ? (
                                                    <span className="text-stone-400 text-xs sm:text-sm italic">Slot Kosong</span>
                                                ) : (
                                                    <span className="text-amber-300 font-black text-xs sm:text-sm">
                                                        {slot.roleName} - Lv. {slot.level}
                                                    </span>
                                                )}
                                            </div>

                                            {!slot.isEmpty && (
                                                <div className="text-[11px] text-stone-400 flex items-center gap-3 mt-0.5">
                                                    <span>Waktu: {slot.playTimeFormatted || '00:00:00'}</span>
                                                    <span>•</span>
                                                    <span>Tersimpan: {slot.lastSaved || 'Hari ini'}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Slot Actions */}
                                    <div className="flex items-center gap-2">
                                        {slot.isEmpty ? (
                                            <button
                                                type="button"
                                                onClick={() => handleSelectSlotForNewGame(slot.id)}
                                                className="py-1.5 px-3.5 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/50 text-amber-300 text-xs font-bold transition active:scale-95 cursor-pointer"
                                            >
                                                [ Mulai Baru ]
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => handleLoadSlot(slot)}
                                                    className="py-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-black text-xs tracking-wider uppercase transition active:scale-95 shadow cursor-pointer"
                                                >
                                                    LOAD
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteSlot(slot.id)}
                                                    title="Hapus progres ini"
                                                    className="p-1.5 rounded-xl bg-stone-900 hover:bg-red-950/80 text-stone-500 hover:text-red-400 border border-stone-800 hover:border-red-500/50 transition active:scale-95 cursor-pointer"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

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
                        className={`relative w-full h-[100dvh] flex flex-col justify-between animate-fade-in pointer-events-none ${isMobileLandscape ? '' : 'p-4 sm:p-6 md:p-8'
                            }`}
                    >
                        {/* Top Bar: Button Kembali, Judul, & Badge Akun */}
                        <div className="w-full flex items-center justify-between gap-2 pointer-events-auto shrink-0">
                            <button
                                type="button"
                                onClick={() => setView('main')}
                                className={`rounded-xl bg-stone-950/90 hover:bg-stone-900 border-2 border-stone-300 text-white font-black tracking-widest shadow-xl active:scale-95 transition cursor-pointer shrink-0 ${isMobileLandscape ? 'px-2.5 py-1 text-[10.5px]' : 'px-5 py-2 text-xs sm:text-sm'
                                    }`}
                            >
                                KEMBALI
                            </button>

                            <div className={`flex ${isMobileLandscape ? 'flex-row items-center gap-2 flex-wrap justify-center' : 'flex-col items-center'}`}>
                                <h1
                                    className={`font-black text-white uppercase drop-shadow-[0_4px_8px_rgba(0,0,0,0.95)] ${isMobileLandscape ? 'text-sm tracking-wider' : 'text-xl sm:text-3xl tracking-widest'
                                        }`}
                                    style={{
                                        fontFamily: 'serif',
                                        textShadow: '0 2px 4px #000, 0 4px 12px rgba(0,0,0,0.9)',
                                    }}
                                >
                                    PILIH ROLE KARAKTER
                                </h1>
                                {/* Badge Status Akun & Cloud Sync */}
                                {!cloudUser ? (
                                    <div className={`flex flex-wrap items-center justify-center gap-1 ${isMobileLandscape ? '' : 'mt-1 gap-1.5'}`}>
                                        <div
                                            className={`inline-flex items-center gap-1 rounded-full bg-emerald-950/90 border border-emerald-500/50 font-sans text-emerald-300 shadow ${isMobileLandscape ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-0.5 text-[10.5px] gap-1.5'
                                                }`}
                                        >
                                            <span>👤</span>
                                            <span className="font-bold">{isMobileLandscape ? guestProfile.displayName : `Mode Guest (${guestProfile.displayName})`}</span>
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
                                                className={`inline-flex items-center gap-1 rounded-full bg-indigo-950/90 hover:bg-indigo-900 border border-indigo-400/50 font-sans font-bold text-indigo-200 hover:text-white transition cursor-pointer shadow active:scale-95 ${isMobileLandscape ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-0.5 text-[10px] gap-1.5'
                                                    }`}
                                            >
                                                <Cloud className="w-2.5 h-2.5 text-indigo-400" />
                                                <span>Login Cloud</span>
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className={`flex flex-wrap items-center justify-center gap-1 ${isMobileLandscape ? '' : 'mt-1 gap-1.5'}`}>
                                        <div
                                            className={`inline-flex items-center gap-1 rounded-full bg-indigo-950/90 border border-indigo-500/50 font-sans text-indigo-200 shadow ${isMobileLandscape ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-0.5 text-[10.5px] gap-1.5'
                                                }`}
                                        >
                                            <Cloud className="w-3 h-3 text-indigo-400" />
                                            <span className="font-bold">{cloudUser.displayName || cloudUser.email.split('@')[0]}</span>
                                            {!isMobileLandscape && (
                                                <>
                                                    <span className="text-indigo-400">•</span>
                                                    {syncStatus === 'syncing' ? (
                                                        <span className="text-cyan-300 flex items-center gap-1 font-semibold text-[10px]">
                                                            <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Menyinkronkan...
                                                        </span>
                                                    ) : syncStatus === 'synced' ? (
                                                        <span className="text-emerald-300 flex items-center gap-1 font-semibold text-[10px]">
                                                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" /> Tersimpan di Cloud
                                                        </span>
                                                    ) : (
                                                        <span className="text-amber-300 flex items-center gap-1 font-semibold text-[10px]">
                                                            <AlertTriangle className="w-2.5 h-2.5 text-amber-400" /> Offline
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                soundManager.playChestOpen();
                                                await cloudSyncManager.logout();
                                            }}
                                            title="Keluar dari akun Cloud"
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-900/90 hover:bg-red-950/80 border border-stone-700 hover:border-red-600/50 text-[9px] font-sans text-stone-300 hover:text-red-200 transition cursor-pointer active:scale-95"
                                        >
                                            <LogOut className="w-2.5 h-2.5" />
                                            <span>Logout</span>
                                        </button>
                                    </div>
                                )}
                                {!isMobileLandscape && (
                                    <div className="mt-1.5 pointer-events-none text-[11px] font-semibold text-amber-200/95 bg-stone-950/90 border border-amber-500/40 px-3 py-0.5 rounded-full shadow-lg select-none">
                                        💡 Geser mouse / drag untuk memutar karakter 360° • Klik role untuk memilih
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <div className="flex items-center gap-1 bg-stone-950/90 border border-stone-700/80 rounded-xl p-1 shadow-xl">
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
                                            className={`px-2.5 py-1 rounded-lg font-black transition cursor-pointer ${isMobileLandscape ? 'text-[10px]' : 'text-xs'
                                                } ${selectedGender === g.id
                                                    ? g.activeCls
                                                    : 'text-stone-300 hover:text-white hover:bg-stone-800/80'
                                                }`}
                                        >
                                            {g.label}
                                        </button>
                                    ))}
                                </div>

                                {/* Pemilih Skin 360° langsung di layar Pilih Role (Mage Wanita -> Standar / Alia) */}
                                {(() => {
                                    const compatibleSkins = CHARACTER_SKINS.filter((s) =>
                                        isSkinCompatibleWith(s.id, selectedRole, selectedGender)
                                    );
                                    if (compatibleSkins.length === 0) return null;

                                    const activeSkinPreview = previewSkinByClass[selectedRole] ?? null;
                                    const unlockedList =
                                        roleSaves[selectedRole]?.unlockedSkins ??
                                        roleSaves[selectedRole]?.stats?.unlockedSkins ??
                                        [];

                                    const handlePickPreviewSkin = (nextSkinId: string | null) => {
                                        soundManager.playChestOpen();
                                        setPreviewSkinByClass((prev) => {
                                            const next = { ...prev, [selectedRole]: nextSkinId };
                                            onSyncPreviewSkins?.(next);
                                            return next;
                                        });
                                    };

                                    return (
                                        <div className="flex flex-col items-end gap-1">
                                            <div className="flex items-center gap-1 bg-stone-950/95 border border-pink-500/45 rounded-xl p-1 shadow-xl">
                                                <span className={`px-1.5 font-extrabold text-pink-300 ${isMobileLandscape ? 'text-[9.5px]' : 'text-[11px]'}`}>
                                                    ✨ Skin:
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handlePickPreviewSkin(null)}
                                                    className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer ${isMobileLandscape ? 'text-[9.5px]' : 'text-[11px]'} ${
                                                        !activeSkinPreview
                                                            ? 'bg-stone-200 text-stone-950 shadow'
                                                            : 'text-stone-300 hover:text-white hover:bg-stone-800'
                                                    }`}
                                                >
                                                    Standar
                                                </button>
                                                {compatibleSkins.map((sk) => {
                                                    const isSelected = activeSkinPreview === sk.id;
                                                    const isOwned = unlockedList.includes(sk.id);
                                                    const shortName = sk.name.split(' — ')[0];
                                                    return (
                                                        <button
                                                            key={sk.id}
                                                            type="button"
                                                            onClick={() => handlePickPreviewSkin(sk.id)}
                                                            className={`px-2 py-0.5 rounded-lg font-black transition cursor-pointer flex items-center gap-1 ${isMobileLandscape ? 'text-[9.5px]' : 'text-[11px]'} ${
                                                                isSelected
                                                                    ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-stone-950 shadow'
                                                                    : 'text-emerald-200 hover:text-white hover:bg-stone-800'
                                                            }`}
                                                        >
                                                            <span>{shortName}</span>
                                                            {!isOwned && (
                                                                <span className={`text-[9px] font-bold ${isSelected ? 'text-stone-900' : 'text-amber-300'}`}>
                                                                    🔒 {sk.price}G
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            {activeSkinPreview && !unlockedList.includes(activeSkinPreview) && (
                                                <div className="px-2 py-0.5 rounded-md bg-stone-950/90 border border-amber-500/40 text-[9.5px] font-semibold text-amber-200 shadow">
                                                    👁️ Pratinjau 360° — Buka skin lewat menu [C] atau Mode Developer
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Interactive Floating Skill Tooltip */}
                        {activeTooltip && (
                            <div
                                className="absolute z-50 pointer-events-auto transition-all duration-150 animate-fade-in"
                                style={{
                                    top: isMobileLandscape ? '44px' : undefined,
                                    bottom: isMobileLandscape ? undefined : '160px',
                                    left: '50%',
                                    transform: 'translateX(-50%)',
                                    maxWidth: isMobileLandscape ? '340px' : '380px',
                                    width: '90%',
                                }}
                                onClick={() => setActiveTooltip(null)}
                            >
                                <div
                                    className={`relative rounded-xl shadow-2xl text-left ${isMobileLandscape ? 'p-2.5' : 'p-4'}`}
                                    style={{
                                        background: 'linear-gradient(180deg, #2a1a11f6 0%, #170e08f8 100%)',
                                        border: '2px solid #f59e0b',
                                        boxShadow: '0 12px 30px rgba(0,0,0,0.9), inset 0 0 15px rgba(245,158,11,0.2)',
                                    }}
                                >
                                    <div className="absolute top-1 left-1 w-2 h-2 border-t-2 border-l-2 border-amber-300" />
                                    <div className="absolute top-1 right-1 w-2 h-2 border-t-2 border-r-2 border-amber-300" />
                                    <div className="absolute bottom-1 left-1 w-2 h-2 border-b-2 border-l-2 border-amber-300" />
                                    <div className="absolute bottom-1 right-1 w-2 h-2 border-b-2 border-r-2 border-amber-300" />

                                    <h4 className="text-amber-400 font-black text-xs tracking-wider uppercase mb-1 flex items-center gap-1.5">
                                        <span>{activeTooltip.icon}</span>
                                        <span>{activeTooltip.title}:</span>
                                    </h4>
                                    <p className={`text-stone-200 leading-snug ${isMobileLandscape ? 'text-[11px]' : 'text-xs sm:text-[13px] leading-relaxed'}`}>
                                        {activeTooltip.description}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Mobile Landscape Compact Bottom Dock vs Full Desktop Bottom Dock */}
                        {isMobileLandscape ? (
                            <div className="w-full flex flex-col items-center gap-1.5 pointer-events-none z-20 shrink-0">
                                {/* Tiny non-obtrusive 360° swipe caption */}
                                <div className="pointer-events-none text-[9.5px] font-semibold text-amber-200/85 bg-stone-950/75 border border-amber-500/30 px-2.5 py-0.5 rounded-full shadow select-none">
                                    💡 Geser area tengah untuk putar 3D 360° • Ketuk ikon skill untuk info
                                </div>

                                {/* Slim Role Switcher Tabs + Start / Continue Action Row */}
                                <div className="pointer-events-auto flex items-center justify-center gap-1.5 flex-wrap bg-stone-950/85 backdrop-blur-md px-2 py-1 rounded-2xl border border-stone-700/80 shadow-2xl">
                                    {(
                                        [
                                            { id: 'warrior' as const, label: 'KNIGHT', icon: '⚔️', activeCls: 'bg-amber-500 text-stone-950 border-amber-200 shadow-amber-500/30' },
                                            { id: 'mage' as const, label: 'MAGE', icon: '🔮', activeCls: 'bg-purple-500 text-stone-950 border-purple-200 shadow-purple-500/30' },
                                            { id: 'rogue' as const, label: 'ASSASSIN', icon: '🗡️', activeCls: 'bg-emerald-500 text-stone-950 border-emerald-200 shadow-emerald-500/30' },
                                        ]
                                    ).map((roleBtn) => {
                                        const isSelected = selectedRole === roleBtn.id;
                                        const save = roleSaves[roleBtn.id];
                                        return (
                                            <button
                                                key={roleBtn.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedRole(roleBtn.id);
                                                    onSelectPreviewRole?.(roleBtn.id);
                                                    setConfirmResetRole(null);
                                                    setActiveTooltip(null);
                                                }}
                                                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-black tracking-wide transition-all active:scale-95 cursor-pointer ${isSelected
                                                    ? `${roleBtn.activeCls} shadow-lg scale-[1.03]`
                                                    : 'bg-stone-900/90 text-stone-300 border-stone-700 hover:text-white'
                                                    }`}
                                            >
                                                <span>{roleBtn.icon}</span>
                                                <span>{roleBtn.label}</span>
                                                {save && (
                                                    <span className={`text-[9px] font-mono px-1 rounded ${isSelected ? 'bg-black/20 text-stone-950' : 'bg-stone-800 text-amber-300'}`}>
                                                        Lv.{save.stats.level}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}

                                    <div className="w-px h-5 bg-stone-700/80 mx-0.5" />

                                    {activeRoleSave ? (
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => handleContinueRole(selectedRole)}
                                                className={`px-3 py-1 rounded-xl border font-black text-[11px] tracking-wider uppercase shadow-lg active:scale-95 transition cursor-pointer bg-gradient-to-r ${roleMeta.ctaBg}`}
                                            >
                                                ▶ LANJUTKAN ({roleMeta.label})
                                            </button>
                                            {confirmResetRole === selectedRole ? (
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleResetRoleSave(selectedRole)}
                                                        className="px-2 py-1 rounded-lg bg-red-600 text-white text-[9.5px] font-bold uppercase cursor-pointer"
                                                    >
                                                        Reset?
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmResetRole(null)}
                                                        className="px-1.5 py-1 rounded-lg bg-stone-800 text-stone-300 text-[9.5px] font-bold cursor-pointer"
                                                    >
                                                        Batal
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmResetRole(selectedRole)}
                                                    title="Mulai Ulang Role"
                                                    className="p-1.5 rounded-xl border border-red-900/60 bg-stone-900 hover:bg-red-950/80 text-red-300 transition cursor-pointer"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleConfirmRole(selectedRole)}
                                            className={`px-3.5 py-1 rounded-xl border font-black text-[11px] tracking-wider uppercase shadow-lg active:scale-95 transition cursor-pointer bg-gradient-to-r ${roleMeta.ctaBg}`}
                                        >
                                            PILIH {roleMeta.label}
                                        </button>
                                    )}
                                </div>

                                {/* ONLY 1 Row of Skills for the currently selected role (0% stacking / truncation) */}
                                <div
                                    className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-stone-950/95 border shadow-2xl max-w-[96vw] overflow-x-auto ${roleMeta.border} ring-1 ${roleMeta.ring}`}
                                >
                                    {selectedRoleSkills.map((skill) => (
                                        <button
                                            key={skill.id}
                                            type="button"
                                            onClick={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : skill))}
                                            className={`pointer-events-auto shrink-0 min-w-[60px] h-[40px] px-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${activeTooltip?.id === skill.id
                                                ? 'bg-amber-500/30 border-2 border-amber-400 scale-105 shadow-md'
                                                : 'bg-stone-900/75 hover:bg-stone-800 border border-stone-700/80'
                                                }`}
                                        >
                                            <span className="text-sm leading-none">{skill.icon}</span>
                                            <span className="text-[8.5px] font-bold text-stone-200 whitespace-nowrap leading-tight mt-0.5">
                                                {skill.shortName}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            /* Desktop Full Role Select Bottom Dock */
                            <div className="w-full flex flex-col items-center gap-2.5 pointer-events-none pb-2 z-20">
                                <div className="w-full max-w-4xl mx-auto grid grid-cols-3 gap-3 sm:gap-6 px-4 pointer-events-none">
                                    {/* 1. Knight Column */}
                                    <div className="flex justify-center pointer-events-auto">
                                        {roleSaves.warrior ? (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5 animate-fade-in">
                                                <div className="px-2 py-1 rounded-lg bg-stone-950/90 border border-amber-500/50 text-center shadow">
                                                    <div className="text-[11px] font-black text-amber-300">
                                                        Knight • Lv. {roleSaves.warrior.stats.level} • 💰 {roleSaves.warrior.stats.gold}
                                                    </div>
                                                    <div className="text-[10px] text-stone-300 truncate">
                                                        📍 {roleSaves.warrior.lastRegion || 'Desa Sanctuary'}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('warrior');
                                                        onSelectPreviewRole?.('warrior');
                                                        handleContinueRole('warrior');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('warrior');
                                                        onSelectPreviewRole?.('warrior');
                                                    }}
                                                    className="w-full py-2 px-2 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-xl active:scale-95 transition cursor-pointer text-center bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 border-amber-200 text-stone-950 hover:brightness-110"
                                                >
                                                    ▶ LANJUTKAN
                                                </button>

                                                {confirmResetRole === 'warrior' ? (
                                                    <div className="flex items-center gap-1 animate-fade-in">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetRoleSave('warrior')}
                                                            className="flex-1 py-1 px-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold uppercase transition"
                                                        >
                                                            Yakin Reset?
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmResetRole(null)}
                                                            className="py-1 px-1.5 rounded-lg bg-stone-800 text-stone-300 text-[10px] font-bold uppercase transition"
                                                        >
                                                            Batal
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmResetRole('warrior')}
                                                        className="w-full py-1 px-1.5 rounded-lg border border-red-900/60 bg-stone-950/80 hover:bg-red-950/80 text-red-300 text-[10px] font-bold tracking-wide uppercase transition active:scale-95 cursor-pointer text-center"
                                                    >
                                                        ↺ MULAI ULANG ROLE
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5">
                                                <div className="px-2 py-0.5 rounded-lg bg-stone-950/60 border border-stone-800 text-center text-[10px] text-stone-400 italic">
                                                    Belum Ada Progres
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('warrior');
                                                        onSelectPreviewRole?.('warrior');
                                                        handleConfirmRole('warrior');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('warrior');
                                                        onSelectPreviewRole?.('warrior');
                                                    }}
                                                    className={`w-full py-2.5 px-3 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-2xl active:scale-95 transition cursor-pointer text-center ${selectedRole === 'warrior'
                                                        ? 'bg-amber-500/90 border-amber-200 text-stone-950 shadow-amber-500/40 ring-2 ring-amber-400/60 scale-105'
                                                        : 'bg-stone-950/85 hover:bg-stone-900 border-stone-400/60 text-white'
                                                        }`}
                                                >
                                                    PILIH KNIGHT
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* 2. Mage Column */}
                                    <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
                                        {selectedGender === 'female' && (() => {
                                            const mageSkins = CHARACTER_SKINS.filter((s) =>
                                                isSkinCompatibleWith(s.id, 'mage', 'female')
                                            );
                                            if (mageSkins.length === 0) return null;
                                            const activeMageSkin = previewSkinByClass.mage ?? null;
                                            const unlockedMageSkins =
                                                roleSaves.mage?.unlockedSkins ??
                                                roleSaves.mage?.stats?.unlockedSkins ??
                                                [];
                                            const pickMageSkin = (skinId: string | null) => {
                                                soundManager.playChestOpen();
                                                setSelectedRole('mage');
                                                onSelectPreviewRole?.('mage');
                                                setPreviewSkinByClass((prev) => {
                                                    const next = { ...prev, mage: skinId };
                                                    onSyncPreviewSkins?.(next);
                                                    return next;
                                                });
                                            };
                                            return (
                                                <div className="w-full max-w-[215px] flex items-center justify-between gap-1 bg-stone-950/95 border border-pink-500/45 rounded-xl px-1.5 py-1 shadow-xl">
                                                    <span className="text-[10px] font-extrabold text-pink-300 pl-1">✨ Skin</span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => pickMageSkin(null)}
                                                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                                                                !activeMageSkin
                                                                    ? 'bg-stone-200 text-stone-950 shadow'
                                                                    : 'text-stone-300 hover:text-white hover:bg-stone-800'
                                                            }`}
                                                        >
                                                            Standar
                                                        </button>
                                                        {mageSkins.map((sk) => {
                                                            const isSelected = activeMageSkin === sk.id;
                                                            const isOwned = unlockedMageSkins.includes(sk.id);
                                                            const shortName = sk.name.split(' — ')[0];
                                                            return (
                                                                <button
                                                                    key={sk.id}
                                                                    type="button"
                                                                    onClick={() => pickMageSkin(sk.id)}
                                                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition cursor-pointer flex items-center gap-0.5 ${
                                                                        isSelected
                                                                            ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-stone-950 shadow'
                                                                            : 'text-emerald-200 hover:text-white hover:bg-stone-800'
                                                                    }`}
                                                                >
                                                                    <span>{shortName}</span>
                                                                    {!isOwned && (
                                                                        <span className={`text-[9px] ${isSelected ? 'text-stone-900' : 'text-amber-300'}`}>
                                                                            🔒
                                                                        </span>
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                        {roleSaves.mage ? (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5 animate-fade-in">
                                                <div className="px-2 py-1 rounded-lg bg-stone-950/90 border border-purple-500/50 text-center shadow">
                                                    <div className="text-[11px] font-black text-purple-300">
                                                        Mage • Lv. {roleSaves.mage.stats.level} • 💰 {roleSaves.mage.stats.gold}
                                                    </div>
                                                    {(roleSaves.mage.equippedSkin ?? roleSaves.mage.stats?.equippedSkin) === 'alia_mage_female' && (
                                                        <div className="text-[9.5px] font-bold text-pink-300">
                                                            ✨ Skin: Alia
                                                        </div>
                                                    )}
                                                    <div className="text-[10px] text-stone-300 truncate">
                                                        📍 {roleSaves.mage.lastRegion || 'Desa Sanctuary'}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('mage');
                                                        onSelectPreviewRole?.('mage');
                                                        handleContinueRole('mage');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('mage');
                                                        onSelectPreviewRole?.('mage');
                                                    }}
                                                    className="w-full py-2 px-2 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-xl active:scale-95 transition cursor-pointer text-center bg-gradient-to-r from-purple-500 via-purple-400 to-indigo-500 border-purple-200 text-stone-950 hover:brightness-110"
                                                >
                                                    ▶ LANJUTKAN
                                                </button>

                                                {confirmResetRole === 'mage' ? (
                                                    <div className="flex items-center gap-1 animate-fade-in">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetRoleSave('mage')}
                                                            className="flex-1 py-1 px-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold uppercase transition"
                                                        >
                                                            Yakin Reset?
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmResetRole(null)}
                                                            className="py-1 px-1.5 rounded-lg bg-stone-800 text-stone-300 text-[10px] font-bold uppercase transition"
                                                        >
                                                            Batal
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmResetRole('mage')}
                                                        className="w-full py-1 px-1.5 rounded-lg border border-red-900/60 bg-stone-950/80 hover:bg-red-950/80 text-red-300 text-[10px] font-bold tracking-wide uppercase transition active:scale-95 cursor-pointer text-center"
                                                    >
                                                        ↺ MULAI ULANG ROLE
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5">
                                                <div className="px-2 py-0.5 rounded-lg bg-stone-950/60 border border-stone-800 text-center text-[10px] text-stone-400 italic">
                                                    Belum Ada Progres
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('mage');
                                                        onSelectPreviewRole?.('mage');
                                                        handleConfirmRole('mage');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('mage');
                                                        onSelectPreviewRole?.('mage');
                                                    }}
                                                    className={`w-full py-2.5 px-3 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-2xl active:scale-95 transition cursor-pointer text-center ${selectedRole === 'mage'
                                                        ? 'bg-purple-500/90 border-purple-200 text-stone-950 shadow-purple-500/40 ring-2 ring-purple-400/60 scale-105'
                                                        : 'bg-stone-950/85 hover:bg-stone-900 border-stone-400/60 text-white'
                                                        }`}
                                                >
                                                    PILIH MAGE
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. Assassin Column */}
                                    <div className="flex justify-center pointer-events-auto">
                                        {roleSaves.rogue ? (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5 animate-fade-in">
                                                <div className="px-2 py-1 rounded-lg bg-stone-950/90 border border-emerald-500/50 text-center shadow">
                                                    <div className="text-[11px] font-black text-emerald-300">
                                                        Assassin • Lv. {roleSaves.rogue.stats.level} • 💰 {roleSaves.rogue.stats.gold}
                                                    </div>
                                                    <div className="text-[10px] text-stone-300 truncate">
                                                        📍 {roleSaves.rogue.lastRegion || 'Desa Sanctuary'}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('rogue');
                                                        onSelectPreviewRole?.('rogue');
                                                        handleContinueRole('rogue');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('rogue');
                                                        onSelectPreviewRole?.('rogue');
                                                    }}
                                                    className="w-full py-2 px-2 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-xl active:scale-95 transition cursor-pointer text-center bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-500 border-emerald-200 text-stone-950 hover:brightness-110"
                                                >
                                                    ▶ LANJUTKAN
                                                </button>

                                                {confirmResetRole === 'rogue' ? (
                                                    <div className="flex items-center gap-1 animate-fade-in">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleResetRoleSave('rogue')}
                                                            className="flex-1 py-1 px-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold uppercase transition"
                                                        >
                                                            Yakin Reset?
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmResetRole(null)}
                                                            className="py-1 px-1.5 rounded-lg bg-stone-800 text-stone-300 text-[10px] font-bold uppercase transition"
                                                        >
                                                            Batal
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmResetRole('rogue')}
                                                        className="w-full py-1 px-1.5 rounded-lg border border-red-900/60 bg-stone-950/80 hover:bg-red-950/80 text-red-300 text-[10px] font-bold tracking-wide uppercase transition active:scale-95 cursor-pointer text-center"
                                                    >
                                                        ↺ MULAI ULANG ROLE
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="w-full max-w-[215px] flex flex-col gap-1.5">
                                                <div className="px-2 py-0.5 rounded-lg bg-stone-950/60 border border-stone-800 text-center text-[10px] text-stone-400 italic">
                                                    Belum Ada Progres
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole('rogue');
                                                        onSelectPreviewRole?.('rogue');
                                                        handleConfirmRole('rogue');
                                                    }}
                                                    onMouseEnter={() => {
                                                        setSelectedRole('rogue');
                                                        onSelectPreviewRole?.('rogue');
                                                    }}
                                                    className={`w-full py-2.5 px-3 rounded-xl border-2 font-black text-xs sm:text-sm tracking-wider uppercase shadow-2xl active:scale-95 transition cursor-pointer text-center ${selectedRole === 'rogue'
                                                        ? 'bg-emerald-500/90 border-emerald-200 text-stone-950 shadow-emerald-500/40 ring-2 ring-emerald-400/60 scale-105'
                                                        : 'bg-stone-950/85 hover:bg-stone-900 border-stone-400/60 text-white'
                                                        }`}
                                                >
                                                    PILIH ASSASSIN
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Desktop 3 Skill Bars */}
                                <div className="w-full flex items-center justify-center gap-2 sm:gap-4 md:gap-6 flex-wrap pointer-events-none">
                                    <div
                                        className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-stone-950/95 border shadow-2xl transition-all cursor-pointer ${selectedRole === 'warrior'
                                            ? 'border-amber-400 ring-1 ring-amber-400/50 scale-[1.02]'
                                            : 'border-amber-600/30'
                                            }`}
                                        onClick={() => {
                                            setSelectedRole('warrior');
                                            onSelectPreviewRole?.('warrior');
                                        }}
                                    >
                                        {KNIGHT_SKILLS.map((skill) => (
                                            <button
                                                key={skill.id}
                                                type="button"
                                                onMouseEnter={() => setActiveTooltip(skill)}
                                                onMouseLeave={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : prev))}
                                                onClick={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : skill))}
                                                className={`pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${activeTooltip?.id === skill.id
                                                    ? 'bg-amber-500/30 border-2 border-amber-400 scale-105 shadow-lg shadow-amber-500/30'
                                                    : 'bg-stone-900/60 hover:bg-stone-800 border border-stone-700/70 hover:border-amber-500/60'
                                                    }`}
                                            >
                                                <span className="text-base sm:text-lg">{skill.icon}</span>
                                                <span className="text-[7.5px] sm:text-[8px] font-bold text-stone-300 line-clamp-1 max-w-[46px] text-center">
                                                    {skill.shortName}
                                                </span>
                                            </button>
                                        ))}
                                    </div>

                                    <div
                                        className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-stone-950/95 border shadow-2xl transition-all cursor-pointer ${selectedRole === 'mage'
                                            ? 'border-blue-400 ring-1 ring-blue-400/50 scale-[1.02]'
                                            : 'border-blue-600/30'
                                            }`}
                                        onClick={() => {
                                            setSelectedRole('mage');
                                            onSelectPreviewRole?.('mage');
                                        }}
                                    >
                                        {MAGE_SKILLS.map((skill) => (
                                            <button
                                                key={skill.id}
                                                type="button"
                                                onMouseEnter={() => setActiveTooltip(skill)}
                                                onMouseLeave={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : prev))}
                                                onClick={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : skill))}
                                                className={`pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${activeTooltip?.id === skill.id
                                                    ? 'bg-blue-500/30 border-2 border-blue-400 scale-105 shadow-lg shadow-blue-500/30'
                                                    : 'bg-stone-900/60 hover:bg-stone-800 border border-stone-700/70 hover:border-blue-500/60'
                                                    }`}
                                            >
                                                <span className="text-base sm:text-lg">{skill.icon}</span>
                                                <span className="text-[7.5px] sm:text-[8px] font-bold text-stone-300 line-clamp-1 max-w-[46px] text-center">
                                                    {skill.shortName}
                                                </span>
                                            </button>
                                        ))}
                                    </div>

                                    <div
                                        className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-stone-950/95 border shadow-2xl transition-all cursor-pointer ${selectedRole === 'rogue'
                                            ? 'border-emerald-400 ring-1 ring-emerald-400/50 scale-[1.02]'
                                            : 'border-emerald-600/30'
                                            }`}
                                        onClick={() => {
                                            setSelectedRole('rogue');
                                            onSelectPreviewRole?.('rogue');
                                        }}
                                    >
                                        {ASSASSIN_SKILLS.map((skill) => (
                                            <button
                                                key={skill.id}
                                                type="button"
                                                onMouseEnter={() => setActiveTooltip(skill)}
                                                onMouseLeave={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : prev))}
                                                onClick={() => setActiveTooltip((prev) => (prev?.id === skill.id ? null : skill))}
                                                className={`pointer-events-auto w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${activeTooltip?.id === skill.id
                                                    ? 'bg-emerald-500/30 border-2 border-emerald-400 scale-105 shadow-lg shadow-emerald-500/30'
                                                    : 'bg-stone-900/60 hover:bg-stone-800 border border-stone-700/70 hover:border-emerald-500/60'
                                                    }`}
                                            >
                                                <span className="text-base sm:text-lg">{skill.icon}</span>
                                                <span className="text-[7.5px] sm:text-[8px] font-bold text-stone-300 line-clamp-1 max-w-[46px] text-center">
                                                    {skill.shortName}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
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
