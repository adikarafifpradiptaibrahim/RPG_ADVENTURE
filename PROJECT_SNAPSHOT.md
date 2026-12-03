# Project Snapshot: Chronicles of Eldoria (Web Game)

Snapshot arsitektur sistem, struktur modul, skema data, konfigurasi role & boss, serta sinkronisasi multiplayer.

---

## 1. Daftar Lengkap File di `src/` & Fungsinya

### Root (`src/`)
- `src/App.tsx`: Komponen utama React pengatur lifecycle aplikasi, state HUD/modal, pemilihan karakter, loop audio, dan inisialisasi 3D GameEngine.
- `src/index.css`: Aturan global styling CSS, Tailwind utilitas, scanline HUD CRT, animasi bar status, dan font RPG.
- `src/main.tsx`: Entry point React 18 / Vite untuk me-mount aplikasi ke DOM `#root`.
- `src/soundManager.ts`: Bridge helper kompatibilitas legacy untuk delegasi audio ke sistem audio modern.
- `src/vite-env.d.ts`: Deklarasi TypeScript environment dan referensi tipe bawaan Vite client.

### Assets (`src/assets/`)
- `src/assets/audio/Basalt_and_Brimstone.mp3`: BGM tema pertempuran Kaldera Vulkanik & Boss Naga Ignis.
- `src/assets/audio/The_Iron_Maw.mp3`: BGM tema pertempuran Kawah Pasir Solaria & Boss Cacing Purba Jarrus.
- `src/assets/audio/The_Quiet_Archive.mp3`: BGM tema atmosferik Mage Tower & ruang perpustakaan interior.
- `src/assets/audio/Titan_s_Heavy_Tread.mp3`: BGM tema arena Colosseum Kuno & Boss Obsidian Titan Golem.
- `src/assets/audio/Where_the_River_Bends.mp3`: BGM tema eksplorasi alam terbuka padang rumput & Desa Sanctuary.
- `src/assets/images/1c0c5afc-239a-45a4-b086-037637bd88af.png`: Banner visual seni karakter Eldoria.
- `src/assets/images/fantasy_character_lineup_1792297165456.jpg`: Ilustrasi splash lineup role petualang.
- `src/assets/models/knight3D_test.glb`: Aset 3D model eksternal GLTF/GLB untuk pengujian mesh ksatria.
- `src/assets/sfx/mage/arcane beam/magic_beam.wav`: SFX laser energi sihir berkelanjutan Mage.
- `src/assets/sfx/mage/blink/blink_magic.wav`: SFX perpindahan dimensi instan (Blink) Mage.
- `src/assets/sfx/mage/cahaya/casting_spell.wav`: SFX mantra pemulihan Cahaya Suci Mage.
- `src/assets/sfx/mage/starfall/Magic_circle_casting.wav`: SFX pembukaan lingkaran magis Starfall/Apocalypse.
- `src/assets/sfx/mage/starfall/Meteor_Boom.wav`: SFX ledakan benturan meteor ke daratan.
- `src/assets/sfx/mage/starfall/meteor_fall.wav`: SFX desingan meteor jatuh dari langit ke bumi.

### UI & Komponen HUD (`src/components/`)
- `src/components/ActionBar.tsx`: Bar aksi bawah alternatif untuk pintasan item dan kemampuan.
- `src/components/AuthModal.tsx`: Modal login, registrasi, dan integrasi cloud storage akun Supabase.
- `src/components/BrowserCacheSettingsSection.tsx`: Pengaturan manajemen cache browser dan IndexedDB asset storage.
- `src/components/CameraControls.tsx`: Tombol navigasi kamera sentuh di layar (zoom, reset sudut pandang, POV).
- `src/components/CharacterLineupModal.tsx`: Modal inspeksi pameran model 3D seluruh kelas karakter bersenjata lengkap.
- `src/components/ClassSelectModal.tsx`: Modal dialog pemilihan role awal karakter (Knight, Mage, Rogue).
- `src/components/DevDebugOverlay.tsx`: Overlay real-time metrik FPS, draw calls, koordinat X/Y/Z, bioma, dan info engine.
- `src/components/DeveloperSettingsSection.tsx`: Menu toggle pengujian developer (godmode, noclip, teleport, wireframe).
- `src/components/DialogueModal.tsx`: Dialog interaktif percakapan dengan NPC, pemilihan opsi cerita, dan buka toko.
- `src/components/GraphicsSettingsModal.tsx`: Modal konfigurasi grafis (preset Low/Med/High/Ultra, render distance, shadow, water).
- `src/components/HelpModal.tsx`: Panduan kontrol keyboard/mouse/touchscreen serta tutorial bermain.
- `src/components/HUD.tsx`: Heads-Up Display utama yang menampilkan HP/MP/Stamina, minimap, kompas, dan bar boss aktif.
- `src/components/InventoryModal.tsx`: Modal inventaris grid interaktif untuk perlengkapan, konsumsi, enhance, dan gold.
- `src/components/LoadingScreen.tsx`: Layar loading transisi sinematik dengan progress bar dan tips petualangan.
- `src/components/MainMenu.tsx`: Menu awal permainan untuk mode Singleplayer, Multiplayer, Pilih Role, dan Opsi.
- `src/components/MainMenuModal.tsx`: Wrapper modal menu utama yang dapat dipanggil kembali saat di dalam permainan.
- `src/components/MiniMap.tsx`: Radar mini-map sudut kanan atas yang menampilkan posisi pemain, orientasi, NPC, musuh, dan landmark.
- `src/components/MultiplayerChat.tsx`: Kotak obrolan teks real-time antar pemain dan broadcast log sistem dunia.
- `src/components/PauseModal.tsx`: Menu jeda (Esc) untuk melanjutkan, simpan peran, setelan, atau keluar ke menu.
- `src/components/QuestModal.tsx`: Buku jurnal quest lengkap (Main Story, World Quests, Side Quests) beserta daftar hadiah.
- `src/components/QuestTracker.tsx`: Widget ringkas di sisi layar penampil target quest yang sedang aktif dilacak.
- `src/components/RoleSelection.tsx`: Karusel visual pemilihan role lengkap dengan preview 3D interaktif dan ringkasan atribut.
- `src/components/ShopModal.tsx`: Jendela transaksi pedagang untuk membeli ramuan, senjata, zirah, dan menjual drop monster.
- `src/components/SkillBar.tsx`: Skillbar 60 FPS performa tinggi dengan efek tirai cooldown swipe-down, counter charges, dan indikator stealth.
- `src/components/StatsModal.tsx`: Modal statistik pemain untuk alokasi poin atribut (Strength, Agility, Intelligence).
- `src/components/TouchControls.tsx`: Tombol virtual layar sentuh (serang, lompat, dash, skill aim, switch senjata) untuk mobile.
- `src/components/VirtualJoystick.tsx`: Analog joystick virtual layar sentuh untuk pergerakan karakter di perangkat mobile.
- `src/components/WorldMapModal.tsx`: Peta dunia terilustrasi layar penuh interaktif dilengkapi batas kerajaan, ikon markah, dan waypoint teleportasi.

### Inti Gameplay & Logika Sistem (`src/game/`)
- `src/game/audio.ts`: Utilitas pemanggil efek suara (SFX) dan pengatur volume master/SFX/BGM.
- `src/game/BossManager.ts`: Master engine pertarungan 3 Boss besar: fase pertempuran, telegraph bahaya (lingkaran, garis, cincin), dan proyektil.
- `src/game/CameraControls.ts`: Pengontrol kamera sudut pandang orang ketiga (third-person) berbasis Three.js dengan redaman halus.
- `src/game/CameraControls.tsx`: Wrapper komponen React untuk CameraControls.
- `src/game/controls.ts`: Pengelola event input keyboard dan mouse yang memetakan tombol fisik ke perintah game.
- `src/game/data.ts`: Tabel data statis game (inventaris awal, dialog NPC default, pool loot peti, deskripsi wilayah).
- `src/game/gameEngine.ts`: Root orchestrator game 3D (Three.js scene, physics, loop render, navigasi, dan integrasi komponen).
- `src/game/graphicsSettings.ts`: Definisi konfigurasi grafis, penyesuaian preset perangkat, dan persistensi LocalStorage.
- `src/game/MageTower.tsx`: Definisi komponen 3D prosedural struktur eksterior landmark Menara Penyihir.
- `src/game/mapData.ts`: Database koordinat peta, poligon wilayah 5 kerajaan, markah jalan, dan titik checkpoint.
- `src/game/mapIllustratedRenderer.ts`: Renderer kanvas 2D prosedural gaya peta kartografi fantasi untuk WorldMapModal.
- `src/game/mapSampler.ts`: Sampler ketinggian tanah dan bioma untuk pembacaan akurat pada peta minimap/worldmap.
- `src/game/monsterAI.ts`: Mesin kecerdasan buatan monster umum (patroli, pengejaran aggro, jarak serangan, regenerasi).
- `src/game/monsters.ts`: Konfigurasi stat musuh biasa dan Boss besar (Ignis, Obsidian Titan, Jarrus Sandworm).
- `src/game/multiplayer.ts`: Singleton klien Socket.IO (`multiplayerClient`) penghubung sinkronisasi posisi, serangan, monster, dan obrolan.
- `src/game/pbrMaterials.ts`: Generator material Physically Based Rendering (PBR) Three.js untuk tekstur lingkungan.
- `src/game/player.ts`: Pengendali fisika gerak pemain (kecepatan per role, gravitasi, momentum lompat, dan batasan medan).
- `src/game/Player.tsx`: Komponen React visual karakter pemain.
- `src/game/postProcessing.ts`: Pipeline pasca-pemrosesan visual (Bloom, Vignette, Tone Mapping) untuk grafis sinematik.
- `src/game/RoadSystem.ts`: Generator prosedural jalan batu dan setapak tanah penghubung antar kota di daratan.
- `src/game/shopData.ts`: Konfigurasi katalog dagangan merchant kota dan harga barang/ramuan.
- `src/game/skillCooldownManager.ts`: Pengelola cooldown skill independen 60 FPS dengan dukungan multi-charge untuk 3 role.
- `src/game/skills.ts`: Shader VFX sihir (Starfall circuit/apocalypse), pooling efek visual, dan logika proyektil skill karakter.
- `src/game/soundManager.ts`: Sound manager berbasis Web Audio API synthesizer dan audio player MP3 dengan crossfade halus.
- `src/game/world.ts`: Generator struktur dunia, perakit mesh kota benteng, dan dekorasi alam.

### Sub-sistem 3D (`src/game/3d/`)
- `src/game/3d/AssassinModel.tsx`: Model 3D prosedural, skeleton, dan animasi tempur untuk Assassin/Rogue (belati & busur).
- `src/game/3d/assetLoader.ts`: Sistem pemuat aset asinkron untuk GLTF model dan tekstur dengan in-memory cache.
- `src/game/3d/BossManager.ts`: Re-export facade yang menghubungkan modul sub-sistem 3D ke master `BossManager.ts`.
- `src/game/3d/characterPipeline.ts`: Pipeline optimasi mesh karakter, level of detail (LOD), dan instancing material.
- `src/game/3d/dayNightSystem.ts`: Pengontrol siklus 24 jam siang-malam, rotasi pencahayaan matahari/bulan, dan ambient outdoor.
- `src/game/3d/frameBudget.ts`: Penjaga anggaran frame render (frame budgeting) agar komputasi berat tidak memicu lag.
- `src/game/3d/gameEngine.backup.ts`: Cadangan riwayat file implementasi gameEngine 3D.
- `src/game/3d/gameEngine.ts`: Core 3D engine Three.js utama tempat eksekusi render loop, physics raycast, collision, dan pertempuran.
- `src/game/3d/HunterModel.tsx`: Model 3D modern procedural dual-mode (Dagger & Bow) Hunter/Rogue beserta animasi transisinya.
- `src/game/3d/HunterModelLegacy.tsx`: Model prosedural versi legacy untuk kelas Hunter.
- `src/game/3d/interiorSystem.ts`: Manajer interior ala GTA untuk 7 bangunan besar, portal pintu masuk/keluar, collider 3D berlantai, dan NPC dalam ruang.
- `src/game/3d/KnightModel.tsx`: Model 3D prosedural ksatria berbaju zirah pelat, perisai, pedang, dan animasi tebas kombo.
- `src/game/3d/KnightModelLegacy.tsx`: Model prosedural versi legacy untuk kelas Knight.
- `src/game/3d/MageModel.backup.tsx`: Cadangan riwayat implementasi model 3D Mage.
- `src/game/3d/MageModel.tsx`: Model 3D prosedural penyihir dengan jubah, tongkat kristal bercahaya, dan animasi mantra.
- `src/game/3d/MageModel_v1_backup.tsx`: Cadangan riwayat model 3D Mage versi awal.
- `src/game/3d/MageTower.tsx`: Builder mesh 3D struktural menara bertingkat Mage Tower di Puncak Halilintar.
- `src/game/3d/models.backup.ts`: Cadangan riwayat pembentuk primitif 3D.
- `src/game/3d/models.ts`: Koleksi builder geometri dasar untuk prop bangunan, perabot, dan ornamen dunia.
- `src/game/3d/npcModels.ts`: Builder 3D prosedural NPC beragam profesi (penjaga, pedagang, pandai besi, penyihir, penduduk) dengan obor malam.
- `src/game/3d/npcSystem.ts`: Manajer runtime populasi NPC eksterior & interior, penanda ikon tanda tanya/seru, rutinitas kerja, dan jadwal malam.
- `src/game/3d/pbrMaterials.ts`: Factory material PBR Three.js untuk komponen arsitektur dan interior.
- `src/game/3d/Player.backup.tsx`: Cadangan riwayat komponen perender 3D Player.
- `src/game/3d/Player.tsx`: Komponen visual 3D perender avatar pemain di dunia.
- `src/game/3d/playerModel.ts`: Pembentuk rangka hierarki tubuh karakter dan pengendali animasi berbasis tulang/posisi.
- `src/game/3d/skyDomeSystem.ts`: Kubah langit kustom (ShaderMaterial) 4 gradien waktu, matahari & bulan timur-barat, bintang, dan awan prosedural.
- `src/game/3d/spatialGrid.ts`: Struktur data Spatial Hash Grid untuk optimasi pencarian jarak dekat dan culling entitas.
- `src/game/3d/swimAnimation.ts`: Pengontrol animasi berenang gaya dada dan mengapung di permukaan air yang digunakan bersama oleh semua karakter.
- `src/game/3d/walkableSurfaceSystem.ts`: Registri permukaan dapat dipijak (walkable surfaces) untuk tangga, panggung istana, dan jembatan.
- `src/game/3d/waterSystem.ts`: Registri perairan terpadu (laut ombak GPU, sungai mengalir, danau tenang, kolam kawah) + kolam riak & cipratan air.
- `src/game/3d/world.ts`: Generator markah tanah dunia luar (Kota Emas Astraea, Benteng Val-Kragor, Kesultanan Solaria, Kaldera).
- `src/game/3d/worldConfig.ts`: Konstanta dimensi dunia, resolusi chunk, batasan koordinat, dan ketinggian terrain.
- `src/game/3d/worldData.ts`: Peta koordinat lokasi kunci, posisi landmark, parameter spline, dan ketinggian air global (`WATER_LEVEL`).
- `src/game/3d/worldEnvironment.ts`: Generator bentang alam prosedural berbukit (Simplex Noise), vegetasi instanced multi-bioma, dan bebatuan alam.
- `src/game/3d/worldLayoutConfig.ts`: Konfigurasi penataan tapak kota, perataan tapak bangunan, gerbang tembok, dan kolam kota.
- `src/game/3d/legacy/legacyHunterModel.ts.bak`: Arsip backup kode lama model Hunter.

### Modul Pendukung Data, Audio, Penyimpanan & Utilitas
- `src/game/audio/audioManager.ts`: Manajer audio berorientasi objek untuk pemutaran suara posisi 3D.
- `src/game/audio/soundManager.ts`: Modul audio terpadu untuk trigger efek suara dan musik latar.
- `src/game/data/npcs.ts`: Roster lengkap NPC eksterior (44+ karakter) & interior beserta dialog, rutinitas, dan keterkaitan quest.
- `src/game/data/questRegistry.ts`: Registri modular Quest & Cerita terbagi atas Main Story, World Quests, dan NPC Side Quests.
- `src/game/storage/cloudSyncManager.ts`: Sinkronisasi otomatis data simpanan progres karakter ke Supabase.
- `src/game/storage/devTestingManager.ts`: Manajer state khusus mode pengujian developer lokal.
- `src/game/storage/guestSaveManager.ts`: Manajer penyimpanan progres lokal di LocalStorage (multi-slot role save).
- `src/game/storage/supabaseClient.ts`: Inisialisasi klien SDK Supabase untuk autentikasi dan database.
- `src/game/storage/worldCacheManager.ts`: Utilitas cache IndexedDB untuk menyimpan cache komputasi medan dunia.
- `src/game/ui/MainMenu.tsx`: Modul sub-antarmuka menu utama game.
- `src/game/ui/SpectatorHUD.tsx`: HUD khusus mode kamera bebas (Spectator Freecam) penampil kecepatan terbang dan koordinat.
- `src/game/ui/WorldEditorPanel.tsx`: Panel inspeksi dan modifikasi tata letak objek dunia saat masa pengujian.
- `src/game/ui/WorldMap.tsx`: Komponen visual penampil peta dunia 2D.
- `src/game/utils/asyncLoader.ts`: Helper eksekusi pemuatan asinkron non-blocking.
- `src/game/utils/deviceProfiler.ts`: Profiler performa perangkat keras klien untuk penyesuaian kualitas otomatis.
- `src/game/utils/mobileViewport.ts`: Hook pendeteksi orientasi layar, ukuran viewport mobile, dan kemampuan input sentuh.
- `src/types/game.ts`: Deklarasi tipe TypeScript inti (`CharacterClass`, `PlayerStats`, `Item`, `Quest`, `EnemyData`, `DialogueNode`, `RegionInfo`, `MapMarker`).

---

## 2. Skema TypeScript & Data Registri

### Interface Inti (`src/types/game.ts` & `src/game/data/questRegistry.ts`)

```typescript
// 1. Skema Quest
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

export interface QuestDefinition {
  id: string;
  category: QuestCategory;
  autoTrackAtStart: boolean;
  requiredLevel: number;
  prerequisites?: string[];
  giverNpcId?: string;
  turnInNpcId?: string;
  title: string;
  titleId: string;
  description: string;
  descriptionId: string;
  objective: {
    type: 'kill' | 'collect' | 'talk' | 'boss' | 'visit';
    targetId?: string;
    count: number;
  };
  rewards: {
    exp: number;
    gold: number;
    item?: Item;
  };
}

// 2. Skema Item & Loot
export type ItemType = 'weapon' | 'armor' | 'accessory' | 'consumable' | 'quest' | 'material';
export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Item {
  id: string;
  name: string;
  nameId: string;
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
  consumableEffect?: {
    hpRestore?: number;
    mpRestore?: number;
  };
  equipped?: boolean;
  enhancementLevel?: number;
}

// 3. Skema NPC Eksterior, Interior & Dialog
export interface ExteriorNpcSpawnDef {
  id: string;
  name: string;
  nameId: string;
  role: string;
  regionLabel: string;
  archetype: 'guard' | 'merchant' | 'blacksmith' | 'scholar_mage' | 'villager' | 'worker';
  theme: 'eldoria' | 'astraea' | 'valkragor' | 'solaria' | 'mage_tower';
  behavior: 'ambient' | 'worker' | 'patrol' | 'trader' | 'quest_dialogue';
  interactable: boolean;
  position: [number, number]; // [x, z]
  rotationY?: number;
  dialogueId?: string;
  shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
  questIds?: string[];
  isElder?: boolean;
  icon?: string;
}

export interface InteriorNPCData {
  id: string;
  name: string;
  nameId: string;
  title: string;
  titleId: string;
  archetype: 'guard' | 'merchant' | 'blacksmith' | 'scholar_mage' | 'villager' | 'worker';
  theme: 'eldoria' | 'astraea' | 'valkragor' | 'solaria' | 'mage_tower';
  position: [number, number, number]; // [x, y, z] dalam ruang interior
  rotationY: number;
  dialogueId: string;
  shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
  questIds?: string[];
  isElder?: boolean;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  speakerTitle: string;
  text: string;
  textId: string;
  avatarIcon: string;
  options: {
    label: string;
    labelId: string;
    nextId?: string;
    action?: 'acceptQuest' | 'completeQuest' | 'openShop' | 'close' | 'heal';
    questId?: string;
    shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
  }[];
}
```

### Ekspor Fungsi Utama Modul Inti

1. **`src/game/3d/waterSystem.ts` (`WaterSystem`)**:
   - `setQualityTier(tier: WaterQualityTier): void`
   - `getQualityTier(): WaterQualityTier`
   - `getOceanPrimaryMesh(): THREE.Mesh | null`
   - `getOceanWaveHeight(x: number, z: number, time: number): number`
   - `registerCalmCircle(def: CalmCircleWaterDef): void`
   - `registerCalmBox(def: CalmBoxWaterDef): void`
   - `getRiverMaterial(): THREE.ShaderMaterial`
   - `getCalmWaterMaterial(preset, width, depth): THREE.ShaderMaterial`
   - `update(delta: number, playerPos: THREE.Vector3, isSwimming: boolean): void`
   - `getWaterInfoAt(x: number, z: number, playerY?: number): WaterInfoResult`
   - `computeRawOceanWave(x: number, z: number, time: number): number`

2. **`src/game/3d/interiorSystem.ts` (`InteriorManager`)**:
   - `createDoorMarkerMesh(colorHex?: number): DoorMarkerParts`
   - `registerEntrancePortal(portal: EntrancePortalConfig): void`
   - `requestEnterRoom(roomId: string, playerPosRef: THREE.Vector3): boolean`
   - `requestExitCurrentRoom(playerPosRef: THREE.Vector3): boolean`
   - `getSolidInteriorFloorHeight(x: number, currentY: number, z: number): number | null`
   - `checkInteriorCollisions(newPos: THREE.Vector3, radius: number): boolean`
   - `update(delta: number, playerPos: THREE.Vector3): void`

3. **`src/game/BossManager.ts` (`BossManager`)**:
   - `updateBossEncounter(bossId: string, enemy, delta: number, playerPos: THREE.Vector3): void`
   - `registerBossMesh(bossId: string, mesh: THREE.Group): void`
   - `resetBoss(bossId: string, enemy): void`
   - `setBossCombatActive(bossId: string, active: boolean): void`
   - `onBossDamaged(bossId: string, enemy, damage: number): void`
   - `getBossDebugState(bossId: string): any`
   - `hideJarrusTelegraphs(): void`

### Daftar ID Interior Tersedia (7 Bangunan Besar)
1. `mage_tower_interior`: Menara Penyihir Puncak Halilintar (3 Lantai: Perpustakaan Bawah, Aula Dummy Latihan Energi, Observatorium Langit Atas).
2. `valkragor_command_hall`: Aula Komandan Benteng Val-Kragor (Meja taktik perang, perapian batu bara).
3. `valkragor_blacksmith`: Bengkel Pandai Besi Val-Kragor (Paron tempa baja, rak senjata salju).
4. `astraea_imperial_palace`: Istana Kaisar Ibukota Astraea (Singgasana emas bertingkat, pilar marmer, karpet merah, ruang cendekiawan).
5. `astraea_tavern`: Tavern & Toko Mewah Astraea (Dapur perapian hangat, konter minuman, meja perjamuan).
6. `solaria_sultan_palace`: Istana Sultan Solaria (Kubah emas gurun, air mancur mosaik pirus, majlis permadani sutra).
7. `solaria_merchant_bazaar`: Bazar & Toko Rempah/Sutra Solaria (Kios kain tenun, guci rempah, meja saudagar).

### Daftar ID NPC Kunci & Tokoh Penting
- **Desa Sanctuary & Lembah Eldoria**:
  - `elder_vaelen`: Tetua Vaelen (Penjaga Kuil Eldoria, pemberi quest utama Titan & Naga).
  - `guard_ronald`: Kapten Ronald (Panglima gerbang desa, pemberi quest Slime Menace).
  - `blacksmith_torvald`: Master Torvald (Pandai besi legenda desa, toko senjata pemula).
  - `alchemist_anya`: Anya the Herbalist (Toko ramuan vitalitas & quest herbal).
  - `bard_lyra`: Penyair Lyra (Balada Titan Kuno & legenda permata magma).
  - `fisherman_joko`: Joko si Nelayan (Dermaga selatan, quest goblin pesisir).
- **Ibukota Kerajaan Emas Astraea**:
  - `emperor_aurelius`: Paduka Kaisar Aurelius Astraea (Penguasa Tahta Emas, interior istana).
  - `marshal_vane`: Panglima Perang Vane (Jenderal militer Astraea, interior istana).
  - `merchant_lyra`: Saudagar Lyra (Pemilik Tavern & Toko Eliksir Masterwork).
  - `npc_astraea_herald`: Bentara Kerajaan Astraea (Penjaga gerbang & informasi markah peta).
  - `astraea_potions_claire`: Claire Ahli Alkimia (Toko ramuan kerajaan).
- **Benteng Gunung Es Val-Kragor**:
  - `commander_brann`: Komandan Taktik Brann (Pemimpin benteng salju, interior markas).
  - `frostsmith_goran`: Goran Pandai Besi Salju (Penempa zirah es & senjata berat).
- **Kesultanan Gurun Solaria**:
  - `sultan_malik`: Paduka Sultan Malik al-Solaria (Penguasa Solaria, interior istana).
  - `weaver_zahra`: Zahra Penenun Sutra Solaria (Saudagar bazar sutra & permata gurun).
  - `npc_tariq` / `npc_amina`: Penjaga gerbang oasis & pelayan majlis teh istana.
- **Puncak Halilintar (Mage Tower)**:
  - `grand_mage_eldrin`: Grand Mage Eldrin (Lantai 1 Perpustakaan Agung Menara).
  - `archmage_pyro`: Archmage Pyro (Lantai 2 Lab Penelitian Sihir & Dummy Latihan).
  - `sorceress_maya`: Sorceress Maya (Lantai 3 Observatorium Bintang & Astrologi).

---

## 3. Konfigurasi Role & Boss

### Tabel Stat & Kemampuan 3 Role

| Role / Kelas | HP (Maks) | MP (Maks) | Stamina | STR | AGI | INT | ATK | DEF | Kecepatan (Jalan/Lari) | Sumber Daya Utama |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Knight (Warrior)** | 130 | 50 | 100 | 7 | 4 | 3 | 14 | 10 | 6.8 / 19.0 | Aura (Au) / Stamina |
| **Mage** | 100 | 110 | 100 | 3 | 4 | 9 | 16 | 6 | 7.3 / 16.0 | Mana (MP) |
| **Assassin (Rogue / Hunter)** | 110 | 60 | 100 | 5 | 9 | 3 | 13 | 7 | 8.8 / 24.0 | Stamina & Mana (MP) |

#### Rincian Skill per Role

1. **Knight (Warrior)**:
   - **Serangan Dasar**: *Tebas / Charge* (Sabetan pedang beruntun, klik kiri / tombol serang).
   - **Skill 1 [Q]**: *Triple Crescent* — Tebasan sabit aura beruntun (**3 Charges**, 5.0 detik recharge per charge, 0.35s internal CD, biaya: 20 Au).
   - **Dash [E]**: *Shield Dash* — Terjangan maju menerobos musuh dengan perisai (5.0s CD, 1 charge, biaya: Stamina).
   - **Skill 3 [R]**: *Aegis Shield* — Mengaktifkan barrier pelindung yang menyerap kerusakan (12.0s CD, biaya: 25 Au).
   - **Ultimate [F]**: *Cataclysmic Strike* — Hantaman pedang tanah menghancurkan area sekitar (20.0s CD, biaya: 30 Au).

2. **Mage**:
   - **Serangan Dasar**: *Arcane Beam* — Pancaran sinar laser sihir ungu berkesinambungan (klik kiri ditahan).
   - **Skill 1 [Q]**: *Glacial Barrage* — Bidikan area lingkaran es proyektil tombak beku dari langit (6.0s CD, biaya: 18 MP).
   - **Dash / Blink [E]**: *Arcane Blink* — Teleportasi dimensi instan searah hadap (5.5s CD, biaya: 15 Stamina).
   - **Skill 3 [R]**: *Cahaya Suci* — Lingkaran aura pemulihan HP diri dan sekutu secara instan (12.0s CD, biaya: 25 MP).
   - **Ultimate [F]**: *Celestial Apocalypse (Starfall)* — Pemanggilan lingkaran rune dodekagram raksasa berdiameter 30m diikuti hujan meteor beruntun (22.0s CD, biaya: 45 MP).

3. **Assassin / Rogue (Hunter)** — *Memiliki Stance Dual-Weapon yang Dapat Diganti*:
   - **Mode Belati (Dual Daggers)**:
     * *Serangan Dasar*: Belati 360° (Sayatan sirkular ganda jarak dekat).
     * *Skill 1 [Q]*: Tarian Belati (6.0s CD, biaya: 15 MP).
     * *Dash [E]*: Bayangan / Decoy Dash (2 Charges, 5.5s recharge, 0.4s internal CD, biaya: 12 Stamina, meninggalkan klon umpan bayangan).
     * *Skill 3 [R]*: Bom Asap / Smoke Veil (12.0s CD, biaya: 20 MP, masuk mode Stealth transparan selama 3 detik).
     * *Ultimate [F]*: Eksekusi (22.0s CD, biaya: 0 MP, serangan kilat mematikan di belakang target).
   - **Mode Busur Astral (Astral Bow)**:
     * *Serangan Dasar*: Tarik Busur (Bidikan proyektil panah jarak jauh).
     * *Skill 1 [Q]*: Rajawali / Astral Eagle (6.0s CD, biaya: 20 MP, proyektil burung elang astral tembus musuh).
     * *Dash [E]*: Bayangan / Decoy Dash (Berbagi charge dengan mode belati: 2 Charges, 5.5s recharge).
     * *Skill 3 [R]*: Bom Asap / Smoke Veil (Berbagi cooldown dengan mode belati: 12.0s CD).
     * *Ultimate [F]*: Badai Panah / Skyward Volley (22.0s CD, biaya: 45 MP, hujan anak panah dari langit ke area bidikan).

---

### Tabel Parameter 3 Boss Utama

| Nama Boss & ID | Gelar & Tipe | Level | HP | ATK | DEF | Kecepatan | Koordinat Arena [X, Z] | Leash / Radius Arena | Hadiah & Drop Loot |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Obsidian Titan Golem**<br>`boss_titan` | *Ancient Colossus of the Colosseum Ruins*<br>(Titan Megalit) | 10 | 1350 | 44 | 20 | 3.1 | `X: 180`<br>`Z: -560` | 68 unit (Colosseum utara) | **1200 EXP, 850 Gold**<br>• Guaranteed: `sword_crystal` (*Azure Crystal Claymore*, Epic, 100%)<br>• Material Utama: `mat_titan_core` (*Inti Jiwa Titan Obsidian*, Legendary) |
| **Jarrus the Sandworm**<br>`boss_jarrus` | *The Great Devourer of the Golden Dunes*<br>(Cacing Pasir Purba 10 Segmen) | 10 | 1450 | 48 | 22 | 14.5 | `X: -840`<br>`Z: -260` | 68 unit (Kawah Pusaran Solaria) | **1650 EXP, 1200 Gold**<br>• Guaranteed: `sword_crystal` (Epic, 100%)<br>• Guaranteed: `ring_valiant` (*Ring of the Swift Wind*, Rare, 100%) |
| **Ignis, The Primal Dragon**<br>`boss_dragonfang` / `boss_dragon` | *Sovereign of the Molten Caldera*<br>(Naga Berkepak Skala 4.2x) | 12 | 1200 | 46 | 22 | 2.8 / 5.8 | `X: 40`<br>`Z: 840` | 74 unit (Kawah Kaldera Lahar) | **1200 EXP, 850 Gold**<br>• Guaranteed: `sword_crystal` (Epic, 100%)<br>• Guaranteed: `armor_plate_knight` (*Aegis Guardian Armor*, Rare, 100%) |

---

## 4. Sinkronisasi Event Socket.IO (Multiplayer)

Server Socket.IO beroperasi secara autoritatif (port default 3000) dengan loop monster 10 Hz (100ms) dan pembagian ruang (`roomName`).

### Event dari Klien ke Server (`Client -> Server`)
1. **`join_game`**:
   - **Payload**: `{ room: string, name: string, charClass: string, tier: number, level: number, hp: number, maxHp: number, pos: { x: number, y: number, z: number, rotationY: number } }`
   - **Fungsi**: Mendaftarkan socket ke room permainan tertentu, mengalokasikan data pemain pada server, dan memicu broadcast kehadiran.
2. **`player_move`**:
   - **Payload**: `{ x: number, y: number, z: number, rotationY: number, isMoving: boolean, isRunning?: boolean, tier?: number, hp?: number, maxHp?: number, level?: number }`
   - **Fungsi**: Mengirimkan transformasi posisi, sudut rotasi, status lari, dan kesehatan pemain lokal secara kontinu ke server.
3. **`player_attack`**:
   - **Payload**: `{ attackType: string, skillSlot?: number, charClass?: string, hunterWeaponMode?: string, x: number, y: number, z: number, rotationY: number }`
   - **Fungsi**: Memberitahu aksi serangan dasar atau pelepasan skill (Q, E, R, F) beserta orientasi bidikan agar animasi dan partikel VFX dapat diproduksi di layar pemain lain.
4. **`monster_hit`**:
   - **Payload**: `{ monsterId: string, damage: number, isCrit: boolean, attackerName: string, newHp?: number }`
   - **Fungsi**: Mengirimkan pengurangan HP akibat serangan terhadap monster/boss; server memvalidasi kematian dan timer respawn (30s musuh biasa, 180s boss).
5. **`send_chat`**:
   - **Payload**: `{ text: string, sender?: string }`
   - **Fungsi**: Mengirim pesan obrolan ke seluruh petualang di room yang sama.

### Event dari Server ke Klien (`Server -> Client`)
1. **`current_players`**:
   - **Payload**: `Record<string, MultiplayerPlayer> | MultiplayerPlayer[]`
   - **Penerima**: Klien yang baru bergabung saja.
   - **Fungsi**: Memberikan snapshot instan posisi dan status semua pemain yang sudah berada di room tersebut saat pemain masuk.
2. **`player_joined`**:
   - **Payload**: `MultiplayerPlayer`
   - **Penerima**: Seluruh pemain lain di room (`socket.to(roomId)`).
   - **Fungsi**: Menambahkan mesh avatar pemain baru ke scene Three.js klien lain.
3. **`player_moved`**:
   - **Payload**: `{ id: string, x: number, y: number, z: number, rotationY: number, isMoving: boolean, isRunning: boolean, tier: number, hp: number, maxHp: number, level: number }`
   - **Penerima**: Seluruh pemain lain di room.
   - **Fungsi**: Menginterpolasi pergerakan posisi dan pose animasi berjalan/berlari avatar pemain jarak jauh.
4. **`remote_player_attack`**:
   - **Payload**: `{ id: string, attackType: string, skillSlot?: number, charClass: string, hunterWeaponMode?: string, x: number, y: number, z: number, rotationY: number }`
   - **Penerima**: Seluruh pemain lain di room.
   - **Fungsi**: Memainkan animasi tebasan, busur, tembakan laser Mage, atau ledakan meteor Starfall dari avatar rekan satu tim.
5. **`monster_damaged`**:
   - **Payload**: `{ monsterId: string, damage: number, isCrit: boolean, attackerName: string, newHp: number }`
   - **Penerima**: Seluruh pemain di room.
   - **Fungsi**: Menampilkan teks angka kerusakan melayang (floating damage number) dan menyinkronkan bar HP monster/boss lokal.
6. **`monsters_sync`**:
   - **Payload**: `Array<{ id: string, x: number, y: number, z: number, rotationY: number, hp: number, isDead: boolean }>`
   - **Penerima**: Seluruh pemain di room (disiarkan tiap interval 100ms).
   - **Fungsi**: Sinkronisasi autoritatif posisi X/Z dan status hidup/mati seluruh monster di alam liar.
7. **`player_left`**:
   - **Payload**: `{ id: string }`
   - **Penerima**: Seluruh pemain di room.
   - **Fungsi**: Menghapus objek mesh dan label avatar pemain yang disconnect dari scene 3D.
8. **`chat_broadcast`**:
   - **Payload**: `{ id: string, sender: string, text: string, isSystem: boolean, timestamp: number }`
   - **Penerima**: Seluruh pemain di room (`io.to(roomId)`).
   - **Fungsi**: Menampilkan pesan chat dan pengumuman sistem (notifikasi respawn boss, level up, atau kedatangan pemain).
9. **Koneksi Socket Bawaan**:
   - `connect`, `disconnect`, `connect_error`: Penanganan status koneksi jaringan dan rekoneksi otomatis dengan toleransi latensi.
