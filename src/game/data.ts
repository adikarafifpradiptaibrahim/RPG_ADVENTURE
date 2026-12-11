import { BERNADETTE_SKILL_OVERRIDES, isBernadetteSkin } from './3d/bernadetteSkillKit';
import { Item, Quest, DialogueNode } from '../types/game';
import { buildInitialQuestsFromRegistry } from './data/questRegistry';
import { EXTRA_NPC_DIALOGUES } from './data/npcs';
import {
  BLUEPRINT_CATALOG,
  MATERIAL_CATALOG,
  WEAPON_CATALOG,
  WEAPON_RECIPES,
  WEAPON_SET_BONUSES,
  getStarterItemsForClass,
} from './craftingSystem';
import {
  CONSUMABLE_CATALOG,
  COOKING_INGREDIENTS,
  COOKING_RECIPES,
} from './consumableSystem';

export {
  BLUEPRINT_CATALOG,
  CONSUMABLE_CATALOG,
  COOKING_INGREDIENTS,
  COOKING_RECIPES,
  MATERIAL_CATALOG,
  WEAPON_CATALOG,
  WEAPON_RECIPES,
  WEAPON_SET_BONUSES,
  getStarterItemsForClass,
};

export const HUNTING_DROPS = {
  rawMeat: COOKING_INGREDIENTS.mat_raw_meat,
  freshMilk: COOKING_INGREDIENTS.mat_fresh_milk,
  freshEgg: COOKING_INGREDIENTS.mat_fresh_egg,
  animalHide: MATERIAL_CATALOG.mat_animal_hide,
  boarTusk: MATERIAL_CATALOG.mat_boar_tusk,
  foxFur: MATERIAL_CATALOG.mat_fox_fur,
  feather: MATERIAL_CATALOG.mat_feather_plume,
} as const;

export const INITIAL_ITEMS: Item[] = [
  { ...CONSUMABLE_CATALOG.potion_hp_small, quantity: 3 },
  { ...CONSUMABLE_CATALOG.potion_mp_small, quantity: 2 },
  { ...CONSUMABLE_CATALOG.food_astraea_wheat_bread, quantity: 2 },
  {
    id: 'sword_starter',
    name: 'Apprentice Steel Blade',
    nameId: 'Pedang Baja Pemula',
    type: 'weapon',
    rarity: 'common',
    description: 'A well-balanced standard sword issued to new adventurers.',
    descriptionId: 'Pedang standar seimbang untuk petualang baru.',
    icon: '🗡️',
    value: 30,
    stats: { attack: 8 },
    equipped: true,
  },
  {
    id: 'armor_starter',
    name: 'Adventurer Tunic',
    nameId: 'Jubah Petualang',
    type: 'armor',
    rarity: 'common',
    description: 'Sturdy leather gear granting light protection.',
    descriptionId: 'Perlengkapan kulit kokoh pemberi pertahanan ringan.',
    icon: '🛡️',
    value: 25,
    stats: { defense: 5, hp: 20 },
    equipped: true,
  },
];

export const CHEST_LOOT_POOL: Item[] = [
  WEAPON_CATALOG.sword_crystal,
  {
    id: 'armor_plate_knight',
    name: 'Aegis Guardian Armor',
    nameId: 'Zirah Pelindung Ksatria',
    type: 'armor',
    rarity: 'rare',
    description: 'Heavy enchanted plate armor blessed by ancient temple wardens.',
    descriptionId: 'Zirah pelat berat dengan berkat pelindung kuil kuno.',
    icon: '🛡️',
    value: 150,
    stats: { defense: 18, hp: 60 },
  },
  {
    id: 'ring_valiant',
    name: 'Ring of the Swift Wind',
    nameId: 'Cincin Angin Gesit',
    type: 'accessory',
    rarity: 'rare',
    description: 'Imbues the wearer with agility and swift movement.',
    descriptionId: 'Memberikan pemakainya kelincahan dan kecepatan gerak ekstra.',
    icon: '💍',
    value: 120,
    stats: { speed: 4, attack: 6 },
  },
  CONSUMABLE_CATALOG.potion_hp_large,
];

export const BOSS_UNIQUE_LOOT = {
  jarrusDagger: WEAPON_CATALOG.dagger_jarrus_sandfang,
  jarrusBow: WEAPON_CATALOG.bow_solaria_sandstorm,
  ignisStaff: WEAPON_CATALOG.staff_ignis_caldera,
  titanSword: WEAPON_CATALOG.sword_obsidian_titan,
  ignisSword: WEAPON_CATALOG.sword_ignis_emberblade,
  obsidianDagger: WEAPON_CATALOG.dagger_obsidian_kodachi,
  obsidianBow: WEAPON_CATALOG.bow_obsidian_eclipse,
  ignisArmor: {
    id: 'armor_ignis_dragonplate',
    name: 'Ignis Obsidian Scaleplate',
    nameId: 'Zirah Sisik Naga Obsidian Ignis',
    type: 'armor' as const,
    rarity: 'legendary' as const,
    description: 'Impenetrable volcanic dragonscale plate forged in caldera fire.',
    descriptionId: 'Zirah tempur sisik naga legendaris tahan api dari Kaldera Ignis.',
    icon: '🐉',
    value: 540,
    stats: { defense: 26, hp: 110 },
  },
};

export const MONSTER_MATERIALS: Record<string, Item> = {
  slime: {
    id: 'mat_slime_gel',
    name: 'Verdant Slime Gel',
    nameId: 'Gel Slime Hijau',
    type: 'material',
    rarity: 'common',
    description: 'A viscous, bouncing jelly fluid useful for alchemy and potion crafting.',
    descriptionId: 'Cairan kental kenyal dari Slime Lembah untuk bahan alkimia ramuan.',
    icon: '🟢',
    value: 12,
  },
  magma_slime: {
    id: 'mat_magma_core',
    name: 'Molten Magma Core',
    nameId: 'Inti Magma Pijar',
    type: 'material',
    rarity: 'rare',
    description: 'A smoldering ember core extracted from magma slimes in volcanic pits.',
    descriptionId: 'Inti bara api panas dari slime lahar untuk bahan tempa api.',
    icon: '🔥',
    value: 28,
  },
  skeleton: {
    id: 'mat_bone_shard',
    name: 'Ancient Rune Bone',
    nameId: 'Pecahan Tulang Kuno',
    type: 'material',
    rarity: 'common',
    description: 'Hardened skeletal fragments engraved with crypt enchantments.',
    descriptionId: 'Serpihan tulang keras dari prajurit makam bertatahkan rune pelindung.',
    icon: '🦴',
    value: 16,
  },
  skeleton_mage: {
    id: 'mat_magic_dust',
    name: 'Cursed Sorcery Dust',
    nameId: 'Debu Sihir Terkutuk',
    type: 'material',
    rarity: 'rare',
    description: 'Glowing amethyst dust left by defeated necromancers.',
    descriptionId: 'Debu ungu berkilau sisa sihir kegelapan penyihir kubur kuno.',
    icon: '🔮',
    value: 36,
  },
  goblin: {
    id: 'mat_goblin_ear',
    name: 'Trophy Goblin Charm',
    nameId: 'Jimat Taring Goblin',
    type: 'material',
    rarity: 'common',
    description: 'A lucky trinket looted from coastal raider goblins.',
    descriptionId: 'Jimat taring keberuntungan rampasan dari goblin perompak pantai.',
    icon: '🦷',
    value: 18,
  },
  golem: {
    id: 'mat_golem_stone',
    name: 'Ancient Golem Heartstone',
    nameId: 'Batu Hati Golem',
    type: 'material',
    rarity: 'rare',
    description: 'A dense resonant chunk of titan stone imbued with terrestrial stamina.',
    descriptionId: 'Pecahan batu granit inti kehidupan golem kuno berdaya tahan tinggi.',
    icon: '🪨',
    value: 45,
  },
  spider: {
    id: 'mat_spider_silk',
    name: 'Venomous Weaver Silk',
    nameId: 'Benang Sutra Beracun',
    type: 'material',
    rarity: 'common',
    description: 'Extremely resilient spider thread woven by toxic forest arachnids.',
    descriptionId: 'Serat sutra sangat kuat dan lentur dari laba-laba hutan rimba.',
    icon: '🕸️',
    value: 22,
  },
  frost_wolf: {
    id: 'mat_wolf_pelt',
    name: 'Glacier Wolf Fur',
    nameId: 'Bulu Serigala Es',
    type: 'material',
    rarity: 'rare',
    description: 'Thick, snow-white pelt that insulates against lethal blizzards.',
    descriptionId: 'Mantel bulu putih salju tebal anti-beku dari serigala kutub es.',
    icon: '🐺',
    value: 42,
  },
  swamp_crawler: {
    id: 'mat_crawler_chitin',
    name: 'Bog Crawler Chitin',
    nameId: 'Cangkang Kitin Rawa',
    type: 'material',
    rarity: 'rare',
    description: 'Acid-resistant carapace plates peeled from deep marsh horrors.',
    descriptionId: 'Lempeng zirah cangkang kitin anti-asam dari monster lintah rawa.',
    icon: '🛡️',
    value: 38,
  },
  boss: {
    id: 'mat_titan_core',
    name: 'Heart of the Obsidian Titan',
    nameId: 'Inti Jiwa Titan Obsidian',
    type: 'material',
    rarity: 'legendary',
    description: 'A blazing celestial obsidian crystal holding primeval volcanic cataclysm powers.',
    descriptionId: 'Kristal pusaka legendaris magma purba dari Sang Titan Kuno Obsidian.',
    icon: '💎',
    value: 250,
  },
  boss_titan: MATERIAL_CATALOG.mat_titan_core,
  boss_jarrus: MATERIAL_CATALOG.mat_jarrus_fang,
  boss_ignis: MATERIAL_CATALOG.mat_ignis_scale,
  ...MATERIAL_CATALOG,
};

export const INITIAL_QUESTS: Quest[] = buildInitialQuestsFromRegistry();

export const DIALOGUES: Record<string, DialogueNode> = {
  ...EXTRA_NPC_DIALOGUES,
  elder_intro: {
    id: 'elder_intro',
    speaker: 'Tetua Vaelen',
    speakerTitle: 'Penjaga Kuil Eldoria',
    text: 'Greetings, young brave wanderer. The ancient crystal obelisks are flickering with ominous shadows.',
    textId: 'Salam, pengelana muda yang pemberani. Menara kristal kuno mulai bergetar karena bayangan kegelapan.',
    avatarIcon: '🧙‍♂️',
    options: [
      {
        label: 'What danger threatens our valley, Elder?',
        labelId: 'Bahaya apa yang mengancam lembah kita, Tetua?',
        nextId: 'elder_lore',
      },
      {
        label: 'I am ready to fight! Tell me what to do.',
        labelId: 'Saya siap bertarung! Berikan saya tugas.',
        nextId: 'elder_quest',
      },
    ],
  },
  elder_lore: {
    id: 'elder_lore',
    speaker: 'Tetua Vaelen',
    speakerTitle: 'Penjaga Kuil Eldoria',
    text: 'A long-slumbering Obsidian Titan has awakened in the northern volcanic crags. Its dark aura is spawning feral slimes and undead skeleton knights.',
    textId: 'Sang Titan Obsidian yang tertidur ribuan tahun kini bangkit di kawah utara. Auranya memanggil monster lendir dan prajurit tengkorak terkutuk.',
    avatarIcon: '🧙‍♂️',
    options: [
      {
        label: 'I will purge the monsters and slay the Titan!',
        labelId: 'Saya akan basmi monster itu dan mengalahkan sang Titan!',
        nextId: 'elder_quest',
      },
      {
        label: 'Could you bless and heal my wounds first?',
        labelId: 'Bisa sembuhkan luka dan pulihkan tenaga saya terlebih dahulu?',
        action: 'heal',
      },
    ],
  },
  elder_quest: {
    id: 'elder_quest',
    speaker: 'Tetua Vaelen',
    speakerTitle: 'Penjaga Kuil Eldoria',
    text: 'Take this knowledge. Start by clearing the slimes near the meadow and harvest treasure chests hidden behind the ancient pillars to strengthen your gear.',
    textId: 'Bagus. Mulailah dengan membersihkan slime di padang rumput dan cari peti harta karun di antara pilar kuno untuk memperkuat senjatamu!',
    avatarIcon: '🧙‍♂️',
    options: [
      {
        label: 'Understood! I will protect Eldoria.',
        labelId: 'Dimengerti! Saya akan lindungi Eldoria.',
        action: 'acceptQuest',
        questId: 'quest_talk_elder',
      },
    ],
  },
  healed_blessing: {
    id: 'healed_blessing',
    speaker: 'Tetua Vaelen',
    speakerTitle: 'Penjaga Kuil Eldoria',
    text: 'May the light of Eldoria renew your vigor! Your wounds are cleansed and your spirit is refreshed.',
    textId: 'Semoga cahaya suci Eldoria memulihkan ragamu! Semua lukamu telah sembuh dan kekuatanmu pulih seutuhnya.',
    avatarIcon: '✨',
    options: [
      {
        label: 'Thank you, Elder!',
        labelId: 'Terima kasih, Tetua!',
        action: 'close',
      },
    ],
  },
  guard_intro: {
    id: 'guard_intro',
    speaker: 'Kapten Ronald',
    speakerTitle: 'Panglima Penjaga Gerbang Eldoria',
    text: 'Halt, adventurer! Beyond this gate lies danger. The northern crags crawl with Magma Slimes, and the ancient western ruins are overrun with Skeletons and Necromancers.',
    textId: 'Berhenti, petualang! Di luar gerbang ini sangat berbahaya. Tebing utara dipenuhi Magma Slime, reruntuhan barat dihuni Prajurit Tengkorak & Penyihir Hitam, dan hutan timur sarang Golem serta Laba-laba raksasa!',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Any tactical advice for combat?',
        labelId: 'Ada saran taktik dalam bertarung melawan mereka?',
        nextId: 'guard_tips',
      },
      {
        label: 'I am ready for anything. I will keep the village safe!',
        labelId: 'Saya siap menghadapi segalanya demi keamanan desa!',
        action: 'close',
      },
    ],
  },
  guard_tips: {
    id: 'guard_tips',
    speaker: 'Kapten Ronald',
    speakerTitle: 'Panglima Penjaga Gerbang Eldoria',
    text: 'Maintain distance against Golems and the Obsidian Titan—their shockwaves are devastating. Against mages, close in fast with dashes! Upgrade your level to 5, 10, and 15 to unlock legendary forms and power!',
    textId: 'Jaga jarak dari Golem dan Sang Titan—serangan gempa mereka mematikan! Hadapi Penyihir Tengkorak dengan mendekat cepat menggunakan Dash! Naikkan levelmu ke 5, 10, dan 15 untuk membuka wujud tempur legendaris dan kemampuan role yang dahsyat!',
    avatarIcon: '⚔️',
    options: [
      {
        label: 'Thank you for the advice, Captain!',
        labelId: 'Terima kasih atas saran taktiknya, Kapten!',
        action: 'close',
      },
    ],
  },
  alchemist_intro: {
    id: 'alchemist_intro',
    speaker: 'Anya',
    speakerTitle: 'Alkemis & Herbalis Eldoria',
    text: 'Greetings, brave soul! I distill herbal potions from rare roots gathered at the eastern forest. Would you like a fresh batch of vitality elixir?',
    textId: 'Salam, pengembara pemberani! Saya meracik ramuan herbal alami dari akar hutan mistis. Mau berbelanja ramuan pemulih atau butuh bantuan penyembuhan luka?',
    avatarIcon: '🌿',
    options: [
      {
        label: 'Open Potion & Elixir Shop',
        labelId: '🧪 Beli Ramuan Darah, Mana & Eliksir (Buka Toko)',
        action: 'openShop',
        shopType: 'potions',
      },
      {
        label: 'Please heal and restore my health, Anya!',
        labelId: '✨ Tolong sembuhkan luka dan pulihkan energiku sekarang!',
        action: 'heal',
      },
      {
        label: 'What ingredients do you recommend?',
        labelId: 'Apa saran racikan herbalmu untuk menghadapi racun laba-laba?',
        nextId: 'alchemist_lore',
      },
      {
        label: 'Good luck with brewing, Anya!',
        labelId: 'Sampai jumpa, Anya!',
        action: 'close',
      },
    ],
  },
  alchemist_lore: {
    id: 'alchemist_lore',
    speaker: 'Anya',
    speakerTitle: 'Alkemis & Herbalis Eldoria',
    text: 'Forest spiders carry lethal neurotoxins. Drink plenty of health potions, and look out for chests scattered across the world—they contain supreme healing elixirs!',
    textId: 'Laba-laba hutan membawa racun mematikan. Selalu bawa ramuan herbal, dan cari peti harta karun tersembunyi di pantai, reruntuhan, dan hutan mistis untuk ramuan penyembuh super!',
    avatarIcon: '🧪',
    options: [
      {
        label: 'Let me check your potions!',
        labelId: '🧪 Tunjukkan persediaan ramuanmu sekarang!',
        action: 'openShop',
        shopType: 'potions',
      },
      {
        label: 'Thank you, Anya!',
        labelId: 'Terima kasih informasinya, Anya!',
        action: 'close',
      },
    ],
  },
  blacksmith_torvald: {
    id: 'blacksmith_torvald',
    speaker: 'Master Torvald',
    speakerTitle: 'Pandai Besi Legendaris',
    text: 'Clang! Hah, you look like you could swing a sword or cast a blazing spell. Keep leveling up—every 5 levels, your armor shines brighter, your weapons glow with elemental runes, and your wings awaken!',
    textId: 'Dentang! Hah, tubuhmu terlatih dengan baik! Butuh senjata baja tajam, tongkat sihir berenergi, busur akurat, atau ingin menempa senjatamu agar semakin mematikan?',
    avatarIcon: '🔨',
    options: [
      {
        label: 'Open Weapon & Forge Shop',
        labelId: '🔨 Buka Toko Senjata & Tempa Perlengkapan',
        action: 'openShop',
        shopType: 'blacksmith',
      },
      {
        label: 'How does weapon evolution work?',
        labelId: 'Bagaimana evolusi senjata dan wujud bekerja saat naik level?',
        nextId: 'blacksmith_lore',
      },
      {
        label: 'I will forge my destiny in battle!',
        labelId: 'Saya akan buktikan kekuatan saya di medan tempur!',
        action: 'close',
      },
    ],
  },
  blacksmith_lore: {
    id: 'blacksmith_lore',
    speaker: 'Master Torvald',
    speakerTitle: 'Pandai Besi Legendaris',
    text: 'At level 5, you achieve Adept rank with glowing rune steel. At level 10, Master rank bestows golden armor and orbiting mana crystals. At level 15, you awaken the Mythic Archon form with divine wings and unmatched damage!',
    textId: 'Pada level 5, kamu meraih gelar Terlatih dengan rune bercahaya. Pada level 10, kamu meraih gelar Elit dengan zirah naga emas dan kristal mengorbit. Pada level 15, kamu membangkitkan Wujud Legenda dengan sayap bercahaya dan daya hancur berlipat ganda!',
    avatarIcon: '🔥',
    options: [
      {
        label: 'Show me your weapons and forge!',
        labelId: '🔨 Tunjukkan senjata dan bengkel tempamu!',
        action: 'openShop',
        shopType: 'blacksmith',
      },
      {
        label: 'Incredible! I will train hard.',
        labelId: 'Luar biasa! Saya akan terus berlatih dan naik level.',
        action: 'close',
      },
    ],
  },
  bard_lyra: {
    id: 'bard_lyra',
    speaker: 'Lyra',
    speakerTitle: 'Penyanyi Kelana & Penutur Kisah',
    text: '🎶 "O ancient crater where obsidian sleeps, a colossus waits while the mountain weeps..." Would you like to hear the ballad of the Obsidian Titan?',
    textId: '🎶 "Dengarkanlah angin berbisik di antara batu kuno... Sang Titan Obsidian terlelap di kawah utara, menunggu pahlawan sejati yang mampu menembus badai magma..." Mau mendengarkan laguku?',
    avatarIcon: '🪕',
    options: [
      {
        label: 'Tell me about the Titan!',
        labelId: 'Ceritakan padaku tentang Sang Titan Obsidian!',
        nextId: 'bard_titan_tale',
      },
      {
        label: 'Beautiful tune, Lyra! Keep singing.',
        labelId: 'Lagu yang merdu, Lyra! Teruslah bernyanyi untuk warga desa.',
        action: 'close',
      },
    ],
  },
  bard_titan_tale: {
    id: 'bard_titan_tale',
    speaker: 'Lyra',
    speakerTitle: 'Penyanyi Kelana & Penutur Kisah',
    text: 'The Obsidian Titan was sealed centuries ago in the northern volcanic caldera. Only warriors who harness their ultimate skill can shatter his volcanic core!',
    textId: 'Titan Obsidian disegel berabad-abad lalu di kawah vulkanik utara. Hanya ksatria berlevel tinggi dengan serangan pamungkas yang sanggup menghancurkan inti magma batu legam miliknya!',
    avatarIcon: '✨',
    options: [
      {
        label: 'I will defeat him!',
        labelId: 'Saya yang akan menuntaskan takdir itu!',
        action: 'close',
      },
    ],
  },
  fisherman_joko: {
    id: 'fisherman_joko',
    speaker: 'Pak Joko',
    speakerTitle: 'Nelayan Pesisir Pantai Selatan',
    text: 'Ah, the fresh sea breeze! Watch your step along the pier. Goblins often scout the shore from the eastern shoals. Open the chest by the dock for some extra supplies!',
    textId: 'Segarnya angin laut selatan! Hati-hati saat berjalan di dermaga kayu ini. Saya punya perbekalan ikan bakar hangat pemulih tenaga dan mutiara laut yang indah!',
    avatarIcon: '🎣',
    options: [
      {
        label: 'Open Seafood & Provisions Store',
        labelId: '🐟 Beli Perbekalan Ikan Bakar & Hasil Laut (Buka Toko)',
        action: 'openShop',
        shopType: 'general',
      },
      {
        label: 'Thanks for the tip, Pak Joko!',
        labelId: 'Terima kasih infonya, Pak Joko! Semoga tangkapan ikannya melimpah.',
        action: 'close',
      },
    ],
  },
  villager_kael: {
    id: 'villager_kael',
    speaker: 'Kael the Scout',
    speakerTitle: 'Pedagang Pasar Gelap & Penjelajah Reruntuhan',
    text: 'Ssst... looking for power beyond ordinary weapons? I trade ancient relics and dangerous obsidian runes from the ruins.',
    textId: 'Ssst... mencari kekuatan di luar batas nalar? Aku mengumpulkan artefak langka, batu rune hitam, dan ramuan darah terlarang dari kedalaman reruntuhan kuno!',
    avatarIcon: '🧑',
    options: [
      {
        label: 'Open Black Market / Relics Shop',
        labelId: '🗝️ Lihat Artefak Langka & Pusaka Rahasia (Buka Toko Gelap)',
        action: 'openShop',
        shopType: 'mystic',
      },
      {
        label: 'Do not worry, I will protect this village.',
        labelId: 'Tetap waspada, Kael! Saya akan pastikan desa ini aman.',
        action: 'close',
      },
    ],
  },
  villager_maya: {
    id: 'villager_maya',
    speaker: 'Maya the Outfitter',
    speakerTitle: 'Pedagang Zirah & Perlengkapan Tempur',
    text: 'Welcome adventurer! I stock heavy steel plate armor, fine mystic robes, stalker vests, and enchanted rings!',
    textId: 'Selamat datang, ksatria! Aku menyediakan berbagai macam pelindung tubuh terbaik: Zirah pelat baja ksatria, jubah sutra magis, rompi kulit pengintai, serta cincin berenergi!',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Open Armor & Equipment Shop',
        labelId: '🛡️ Buka Toko Zirah, Helm & Aksesori Perlengkapan',
        action: 'openShop',
        shopType: 'equipment',
      },
      {
        label: 'Thank you, Maya!',
        labelId: 'Terima kasih keramahannya, Maya!',
        action: 'close',
      },
    ],
  },
  commander_brann: {
    id: 'commander_brann',
    speaker: 'Komandan Brann',
    speakerTitle: 'Panglima Benteng Perbatasan Hutan Val-Kragor',
    text: 'Greetings, traveler! You crossed the eastern stone bridge to reach Val-Kragor. We stand as the frontier forest stronghold shielding the southeastern trade routes from wild beasts and ruins raiders.',
    textId: 'Salam, petualang gagah! Kau berhasil menyeberangi jembatan menuju Desa Benteng Val-Kragor. Kami adalah benteng pertahanan perbatasan hutan tenggara yang menjaga jalur perbatasan dari serbuan serigala liar rimba dan perompak puing kuno.',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'How can I assist the fortress garrison, Commander?',
        labelId: 'Apa yang bisa saya bantu untuk pertahanan benteng ini, Komandan?',
        nextId: 'brann_quest_info',
      },
      {
        label: 'Tell me about the frontier forest and border watch.',
        labelId: 'Ceritakan tentang hutan perbatasan dan pengawalan di sekitar benteng.',
        nextId: 'brann_frostpeak_lore',
      },
      {
        label: 'I will inspect the fortress ramparts.',
        labelId: 'Saya akan berkeliling memeriksa benteng ini.',
        action: 'close',
      },
    ],
  },
  brann_quest_info: {
    id: 'brann_quest_info',
    speaker: 'Komandan Brann',
    speakerTitle: 'Panglima Benteng Perbatasan Hutan Val-Kragor',
    text: 'Fierce borderland wolves have been prowling the misty woodland outskirts and ambushing our supply wagons. Hunt them down to secure our frontier! Visit Goran at the steel smithy for reinforced armor.',
    textId: 'Kawanan serigala liar mulai bermunculan dari tepi Hutan Kabut dan mengancam jalur kereta pasokan benteng. Basmi mereka untuk mengamankan perbatasan! Jangan lupa temui Goran sang pandai besi baja untuk memperkuat persenjataanmu.',
    avatarIcon: '⚔️',
    options: [
      {
        label: 'I will eliminate the borderland wolves!',
        labelId: 'Saya akan tumpas kawanan serigala perbatasan itu!',
        action: 'acceptQuest',
        questId: 'quest_frostpeak_wolves',
      },
      {
        label: 'Understood, Commander!',
        labelId: 'Siap laksanakan, Komandan!',
        action: 'close',
      },
    ],
  },
  brann_frostpeak_lore: {
    id: 'brann_frostpeak_lore',
    speaker: 'Komandan Brann',
    speakerTitle: 'Panglima Benteng Perbatasan Hutan Val-Kragor',
    text: 'North of our bastion lie the Moss Rock Valley, Abandoned Castle Ruins, and the Mist Forest leading toward the Golden Capital Astraea. Stay alert when venturing through the fog.',
    textId: 'Di sebelah utara benteng ini terbentang Puing Kastil Terbengkalai, Lembah Batu Lumut, dan Hutan Kabut menuju Ibukota Astraea. Tetaplah waspada jika menelusuri jalur perbatasan hutan.',
    avatarIcon: '🌲',
    options: [
      {
        label: 'I will scout the frontier valley carefully!',
        labelId: 'Saya akan menelusuri wilayah perbatasan dengan waspada!',
        action: 'close',
      },
    ],
  },
  seer_elora: {
    id: 'seer_elora',
    speaker: 'Peramal Elora',
    speakerTitle: 'Ahli Nujum & Penjaga Bintang Surgawi',
    text: 'The stars whisper of converging fates. The flames in the north and the deep frost here in the east are stirring.',
    textId: 'Bintang-bintang surgawi berbisik... Dua kekuatan purba sedang bergejolak: api kawah Titan di utara dan badai es di puncak timur. Aku bisa menyucikan jiwa dan memulihkan seluruh energimu dengan berkat bintang.',
    avatarIcon: '🔮',
    options: [
      {
        label: 'Bestow your celestial blessing upon me.',
        labelId: 'Berikan berkat bintang untuk menyembuhkan seluruh HP & Mana saya!',
        action: 'heal',
      },
      {
        label: 'What do the stars reveal about the far west?',
        labelId: 'Apa yang dilihat bintang mengenai rawa berkabut di barat jauh?',
        nextId: 'seer_shadowfen_lore',
      },
      {
        label: 'Thank you, Seer Elora.',
        labelId: 'Terima kasih atas bimbingannya, Elora.',
        action: 'close',
      },
    ],
  },
  seer_shadowfen_lore: {
    id: 'seer_shadowfen_lore',
    speaker: 'Peramal Elora',
    speakerTitle: 'Ahli Nujum & Penjaga Bintang Surgawi',
    text: 'Beyond the ancient ruins lies the Shadowfen Marsh. Giant glowing mushrooms pulse with toxic spores. Hidden among the mangrove roots lies a smuggler chest of forgotten gold.',
    textId: 'Di sebelah barat reruntuhan kuno terbentang Rawa Bayangan (Shadowfen). Jamur raksasa bercahaya melepaskan spora beracun. Di balik akar bakau purba, terdapat peti tersembunyi para penyelundup!',
    avatarIcon: '🌌',
    options: [
      {
        label: 'I will brave the poisonous swamp!',
        labelId: 'Saya akan selidiki rawa berkabut itu!',
        action: 'acceptQuest',
        questId: 'quest_shadowfen_hydra',
      },
      {
        label: 'I will be cautious.',
        labelId: 'Saya akan ekstra hati-hati.',
        action: 'close',
      },
    ],
  },
  frostsmith_goran: {
    id: 'frostsmith_goran',
    speaker: 'Goran Pandai Besi Baja',
    speakerTitle: 'Pandai Besi Baja Benteng Perbatasan Hutan Val-Kragor',
    text: 'Clang! Guarding the frontier forest demands tempered steel! I forge heavy borderland broadswords, oak-handled spears, and reinforced steel armor. Want to buy or enhance your gear?',
    textId: 'Dentang! Menjaga benteng perbatasan hutan membutuhkan baja tempa paling tangguh! Aku menempa pedang baja perbatasan, busur berburu rimba, dan zirah pelat besi di perapian arang kayu ek. Butuh senjata baru atau ingin menempa perlengkapanmu?',
    avatarIcon: '🔨',
    options: [
      {
        label: 'Open Frontier Steel Armory & Forge',
        labelId: '⚔️ Buka Bengkel Baja Benteng Val-Kragor (Beli & Tempa)',
        action: 'openShop',
        shopType: 'blacksmith',
      },
      {
        label: 'Your steelwork is remarkable, Goran!',
        labelId: 'Keahlian tempa bajamu sangat hebat, Goran!',
        action: 'close',
      },
    ],
  },
  guard_valkragor: {
    id: 'guard_valkragor',
    speaker: 'Prajurit Penjaga Benteng',
    speakerTitle: 'Garis Depan Pertahanan Val-Kragor',
    text: 'Welcome to Fortress Village Val-Kragor! Commander Brann is waiting near the central keep firepit.',
    textId: 'Selamat datang di Desa Benteng Val-Kragor! Masuklah, Komandan Brann ada di depan perapian utama dan Goran ada di bengkel tempa.',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Thank you, Sentinel!',
        labelId: 'Terima kasih, Penjaga!',
        action: 'close',
      },
    ],
  },
  emperor_aurelius: {
    id: 'emperor_aurelius',
    speaker: 'Kaisar Aurelius Astraea',
    speakerTitle: 'Penguasa Tertinggi Ibukota Kekaisaran Emas',
    text: 'Welcome, champion, to Astraea, the Golden Crown of the Continent! Only those of true valor reach our radiant gates.',
    textId: 'Selamat datang, Sang Pahlawan, di Ibukota Kekaisaran Emas Astraea! Jarang sekali pengelana biasa mampu melintasi benua hingga menginjakkan kaki di istana matahari kami.',
    avatarIcon: '👑',
    options: [
      {
        label: 'Receive the Imperial Sun Blessing (Heal HP & MP)',
        labelId: '✨ Terima Berkat Matahari Kekaisaran (Pulihkan Penuh HP & Mana)',
        action: 'heal',
      },
      {
        label: 'Tell me of this great empire, Your Majesty.',
        labelId: 'Ceritakan tentang kejayaan Kekaisaran Astraea, Paduka Kaisar.',
        nextId: 'aurelius_lore',
      },
      {
        label: 'Honor to Astraea and the Golden Sun!',
        labelId: 'Hormat tertinggi untuk kejayaan Astraea dan Sang Surya Emas!',
        action: 'close',
      },
    ],
  },
  aurelius_lore: {
    id: 'aurelius_lore',
    speaker: 'Kaisar Aurelius Astraea',
    speakerTitle: 'Penguasa Tertinggi Ibukota Kekaisaran Emas',
    text: 'Astraea was built upon celestial ley lines. The Fountain of Immortality before my palace has flowed with life mana for thousands of years.',
    textId: 'Astraea didirikan di atas titik simpul energi kosmik benua. Air Mancur Keabadian di alun-alun istana telah mengalirkan intisari kehidupan murni selama ribuan tahun. Siapa pun yang berjuang dengan kehormatan akan diberkati kekuatan tanpa batas.',
    avatarIcon: '☀️',
    options: [
      {
        label: 'I will honor the kingdom, Your Majesty!',
        labelId: 'Saya akan selalu menjunjung tinggi kehormatan kekaisaran, Paduka!',
        action: 'close',
      },
    ],
  },
  marshal_vane: {
    id: 'marshal_vane',
    speaker: 'Panglima Perang Vane',
    speakerTitle: 'Panglima Tertinggi Legiun Astraea',
    text: 'Halt, warrior! State your allegiance. Ah, I see the light of high tiers upon your armor and skills. Astraea welcomes mighty heroes!',
    textId: 'Berhenti, pendekar! Tunjukkan auramu... Luar biasa, aku merasakan getaran kekuatan dahsyat dari tingkat level dan skill seranganmu. Legiun Emas Astraea menghormati pejuang berkemampuan sepertimu!',
    avatarIcon: '⚔️',
    options: [
      {
        label: 'Where can I find worthy challenges and elite gear?',
        labelId: 'Di mana saya bisa menemukan tantangan dan persenjataan tingkat tinggi?',
        nextId: 'vane_advice',
      },
      {
        label: 'Hail to the Imperial Legion, Marshal!',
        labelId: 'Salam hormat untuk Legiun Kekaisaran, Panglima!',
        action: 'close',
      },
    ],
  },
  vane_advice: {
    id: 'vane_advice',
    speaker: 'Panglima Perang Vane',
    speakerTitle: 'Panglima Tertinggi Legiun Astraea',
    text: 'Visit Merchant Lyra at the Royal Bazaar for masterwork elixirs and celestial goods, or test your prowess in the northern Caldera against the Dragon!',
    textId: 'Kunjungilah Saudagar Lyra di Pasar Kerajaan untuk memperoleh ramuan dan perlengkapan pusaka terbaik, atau uji kekuatan skill tingkat tinggimu melawan naga api purba di Kaldera utara!',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Thank you for the guidance, Marshal!',
        labelId: 'Terima kasih banyak atas arahannya, Panglima Vane!',
        action: 'close',
      },
    ],
  },
  merchant_lyra: {
    id: 'merchant_lyra',
    speaker: 'Saudagar Kerajaan Lyra',
    speakerTitle: 'Penyedia Pusaka & Sutra Emas Kekaisaran',
    text: 'Welcome to the Astraea Royal Bazaar! I have collected the finest relics, elixirs, and wares from all corners of the world.',
    textId: 'Selamat datang di Pasar Kerajaan Astraea! Saya mengumpulkan barang-barang langka, ramuan pemulih legendaris, dan perlengkapan terkuat dari seantero penjuru benua.',
    avatarIcon: '💎',
    options: [
      {
        label: 'Browse Imperial Store & Wares',
        labelId: '🛒 Buka Toko Perlengkapan & Ramuan Kerajaan',
        action: 'openShop',
        shopType: 'mystic',
      },
      {
        label: 'May your business flourish, Lyra!',
        labelId: 'Semoga daganganmu selalu laris, Saudagar Lyra!',
        action: 'close',
      },
    ],
  },
  // --- DESA & ISTANA GURUN SOLARIA NPCS ---
  sultan_malik: {
    id: 'sultan_malik',
    speaker: 'Sultan Malik al-Solaria',
    speakerTitle: 'Penguasa Gurun Emas & Istana Kubah Emas',
    text: 'Welcome, traveler of the dunes. You tread upon the sands of Solaria, where ancient relics rest beneath golden winds.',
    textId: 'Selamat datang di Permata Gurun Solaria! Nikmati segarnya air oase dan ramainya bazaar kami. Berhati-hatilah dengan badai pasir di timur laut.',
    avatarIcon: '👑',
    options: [
      {
        label: 'Tell me about the ancient Pyramid in the dunes, Sultan.',
        labelId: 'Bisa ceritakan tentang Piramida Kuno di timur laut, Paduka?',
        nextId: 'sultan_pyramid_lore',
      },
      {
        label: 'Your palace is breathtaking. Thank you for the shelter.',
        labelId: 'Istana kubah emas ini sungguh menakjubkan. Terima kasih atas perlindungannya.',
        action: 'heal',
      },
      {
        label: 'Farewell, Sultan.',
        labelId: 'Semoga kejayaan selalu menyertai Solaria, Paduka.',
        action: 'close',
      },
    ],
  },
  sultan_pyramid_lore: {
    id: 'sultan_pyramid_lore',
    speaker: 'Sultan Malik al-Solaria',
    speakerTitle: 'Penguasa Gurun Emas & Istana Kubah Emas',
    text: 'The Sunken Pyramid has stood long before our kingdom. It holds sacred pharaoh gold, but mummies and scorpions prowl within.',
    textId: 'Piramida kuno itu telah berdiri ribuan tahun sebelum dinasti kami. Di dalamnya tersimpan emas murni pharaoh, namun dijaga monster kalajengking dan prajurit pasir purba.',
    avatarIcon: '👑',
    options: [
      {
        label: 'I will explore the pyramid with caution.',
        labelId: 'Saya akan menyelidikinya dengan waspada.',
        action: 'close',
      },
    ],
  },
  merchant_tariq: {
    id: 'merchant_tariq',
    speaker: 'Tariq Sang Saudagar',
    speakerTitle: 'Pedagang Rempah & Bazaar Gurun Solaria',
    text: 'Ahlan wa sahlan! Looking for golden dates, saffron spices, or desert heat potions?',
    textId: 'Ahlan wa sahlan! Mencari kurma emas, rempah kuma-kuma berkhasiat, atau ramuan penangkal terik matahari padang pasir?',
    avatarIcon: '👳‍♂️',
    options: [
      {
        label: 'Could you restore my vitality with desert elixirs?',
        labelId: 'Bisa pulihkan stamina dan tenagaku dengan ramuan oasemu?',
        action: 'heal',
      },
      {
        label: 'Just browsing your fine bazaar, Tariq.',
        labelId: 'Hanya melihat-lihat barang daganganmu yang harum, Tariq.',
        action: 'close',
      },
    ],
  },
  guard_solaria: {
    id: 'guard_solaria',
    speaker: 'Prajurit Gurun Solaria',
    speakerTitle: 'Penjaga Gerbang & Benteng Pasir Solaria',
    text: 'Halt, wanderer. You are entering the safe sanctuary of Solaria Village. Sheathe your blades and rest.',
    textId: 'Berhenti sejenak, pengelana. Kau memasuki zona aman Desa Gurun Solaria. Sarungkan senjatamu dan nikmati keteduhan palem kurma.',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Thank you for keeping the oasis peaceful.',
        labelId: 'Terima kasih telah menjaga keamanan desa gurun ini.',
        action: 'close',
      },
    ],
  },
  oasis_amina: {
    id: 'oasis_amina',
    speaker: 'Amina',
    speakerTitle: 'Gadis Pembawa Air Sumur Oase',
    text: 'The water of our central well flows from an ancient underground river. Drink deeply and be refreshed!',
    textId: 'Air dari sumur batu ini mengalir dari mata air bawah tanah yang sangat sejuk. Minumlah, rasa haus dan lelahmu akan hilang seketika!',
    avatarIcon: '🧕',
    options: [
      {
        label: 'Drink fresh oasis water (Restore HP/MP).',
        labelId: 'Minum air sumur oase yang sejuk (Pulihkan HP & MP).',
        action: 'heal',
      },
      {
        label: 'Thank you, Amina.',
        labelId: 'Terima kasih banyak, Amina.',
        action: 'close',
      },
    ],
  },
  weaver_zahra: {
    id: 'weaver_zahra',
    speaker: 'Zahra',
    speakerTitle: 'Penenun Sutra & Kemah Gurun',
    text: 'Our hand-woven tents keep the scorching sun at bay by day and the freezing desert winds away by night.',
    textId: 'Kain kemah tenunan tangan kami melindungimu dari sengatan terik siang hari dan dinginnya angin gurun di malam hari.',
    avatarIcon: '🧕',
    options: [
      {
        label: 'Your craftsmanship is remarkable.',
        labelId: 'Tenunanmu sungguh indah dan rapi, Zahra.',
        action: 'close',
      },
    ],
  },
  guard_astraea: {
    id: 'guard_astraea',
    speaker: 'Prajurit Gerbang Emas',
    speakerTitle: 'Pengawal Kehormatan Astraea',
    text: 'You stand before the gates of Astraea. Walk with reverence in the Emperor’s presence.',
    textId: 'Kau berdiri di hadapan Gerbang Agung Ibukota Astraea. Berjalanlah dengan penuh kehormatan di hadapan Paduka Kaisar.',
    avatarIcon: '🛡️',
    options: [
      {
        label: 'Thank you, Imperial Guard!',
        labelId: 'Terima kasih atas tugasmu, Prajurit!',
        action: 'close',
      },
    ],
  },
  // --- MAGE TOWER PUNCAK HALILINTAR NPCS ---
  grand_mage_eldrin: {
    id: 'grand_mage_eldrin',
    speaker: 'Grand Mage Eldrin',
    speakerTitle: 'Penjaga Kitab Halilintar Purba',
    text: 'Greetings, traveler. You stand within the multi-level spire of Thunderpeak. Let the lightning grant you wisdom and resilience.',
    textId: 'Salam, pengelana. Kau berada di dalam Menara Puncak Halilintar. Di lantai 1 ini tersimpan pustaka kitab kuno dan altar teleportasi. Lantai 2 merupakan laboratorium alkimia, dan di puncak terdapat observatorium bintang.',
    avatarIcon: '🧙‍♂️',
    options: [
      {
        label: 'Seek the Grand Mage’s blessing (Restore HP & MP).',
        labelId: 'Mohon berkah pemulihan energi sihir (Pulihkan HP & MP).',
        action: 'heal',
      },
      {
        label: 'Thank you for your guidance, Grand Mage Eldrin.',
        labelId: 'Terima kasih atas bimbinganmu, Grand Mage Eldrin.',
        action: 'close',
      },
    ],
  },
  sorceress_maya: {
    id: 'sorceress_maya',
    speaker: 'Sorceress Maya',
    speakerTitle: 'Pengkaji Kitab Kuno & Astrologi',
    text: 'The ancient grimoires here chronicle the birth of our continent and the mystical flow of primal lightning.',
    textId: 'Kitab-kitab di perpustakaan ini mencatat asal mula benua dan aliran sihir petir purba. Pelajarilah lembarannya bila kau ingin memahami rahasia alam semesta.',
    avatarIcon: '✨',
    options: [
      {
        label: 'Your library is truly mesmerizing, Maya.',
        labelId: 'Perpustakaan ini sungguh menakjubkan dan sarat ilmu, Maya.',
        action: 'close',
      },
    ],
  },
  archmage_pyro: {
    id: 'archmage_pyro',
    speaker: 'Archmage Pyro',
    speakerTitle: 'Ahli Alkimia & Penghancur Elemen Api',
    text: 'Careful around the crystal table! Primal lightning and volatile alchemical brews do not forgive a careless step.',
    textId: 'Berhati-hatilah di sekitar meja eksperimen! Campuran alkimia dan energi kristal petir purba ini sangat kuat. Kami sedang meneliti cara menstabilkan inti halilintar untuk melindungi kerajaan.',
    avatarIcon: '🔥',
    options: [
      {
        label: 'Keep up the great research, Archmage Pyro.',
        labelId: 'Lanjutkan penelitian hebatmu, Archmage Pyro.',
        action: 'close',
      },
    ],
  },
};

export interface RoleSkillDef {
  slot: 'basic' | 1 | 2 | 3 | 'jump';
  nameId: string;
  descId: string;
  icon: string;
  hotkey: string;
  costText?: string;
  costValue?: number;
  costType?: 'mp' | 'stamina';
}

export interface RoleConfig {
  id: 'warrior' | 'mage' | 'rogue';
  title: string;
  subtitle: string;
  icon: string;
  movementName: string;
  movementDesc: string;
  themeColor: string;
  vfxColor: string;
  basicAttack: RoleSkillDef;
  skill1: RoleSkillDef;
  skill2: RoleSkillDef;
  skill3: RoleSkillDef;
  jump: RoleSkillDef;
}

export function getEffectiveRoleConfig(
  charClass: 'warrior' | 'mage' | 'rogue',
  skinId?: string | null
): RoleConfig {
  const base = ROLE_CONFIGS[charClass];
  if (!isBernadetteSkin(skinId)) return base;

  return {
    ...base,
    basicAttack: {
      ...base.basicAttack,
      nameId: BERNADETTE_SKILL_OVERRIDES.basicAttack.nameId,
      descId: BERNADETTE_SKILL_OVERRIDES.basicAttack.descId,
      icon: BERNADETTE_SKILL_OVERRIDES.basicAttack.icon ?? base.basicAttack.icon,
    },
    skill1: {
      ...base.skill1,
      nameId: BERNADETTE_SKILL_OVERRIDES.skill1.nameId,
      descId: BERNADETTE_SKILL_OVERRIDES.skill1.descId,
    },
    skill2: {
      ...base.skill2,
      nameId: BERNADETTE_SKILL_OVERRIDES.skill2.nameId,
      descId: BERNADETTE_SKILL_OVERRIDES.skill2.descId,
    },
    skill3: {
      ...base.skill3,
      nameId: BERNADETTE_SKILL_OVERRIDES.skill3.nameId,
      descId: BERNADETTE_SKILL_OVERRIDES.skill3.descId,
    },
  };
}

export const ROLE_CONFIGS: Record<'warrior' | 'mage' | 'rogue', RoleConfig> = {
  warrior: {
    id: 'warrior',
    title: 'Ksatria (Warrior)',
    subtitle: 'Ksatria Pelindung & Tebasan Pedang Baja',
    icon: '⚔️',
    movementName: 'Langkah Tegap Ksatria',
    movementDesc: 'Melangkah gagah dengan perisai terangkat menjaga tubuh, siap menangkis segala benturan.',
    themeColor: '#3b82f6',
    vfxColor: '#fbbf24',
    basicAttack: {
      slot: 'basic',
      nameId: 'Tebasan Pedang Baja',
      descId: 'Tebasan busur pedang dua tangan berkekuatan dahsyat dengan gelombang energi busur emas.',
      icon: '🗡️',
      hotkey: 'Klik',
    },
    skill1: {
      slot: 1,
      nameId: 'Pusaran Badai Baja',
      descId: 'Memutar pedang 360 derajat menciptakan tornado badai tajam yang melibas semua musuh di sekitarnya.',
      icon: '🌪️',
      hotkey: 'Q',
      costText: '15 MP',
      costValue: 15,
      costType: 'mp',
    },
    skill2: {
      slot: 2,
      nameId: 'Terjangan Perisai Suci',
      descId: 'Menerjang maju dengan kubah perisai emas memukul mundur musuh di depannya.',
      icon: '🛡️',
      hotkey: 'E',
      costText: '15 Stm',
      costValue: 15,
      costType: 'stamina',
    },
    skill3: {
      slot: 3,
      nameId: 'Benteng Besi Suci',
      descId: 'Menancapkan pedang dan mengangkat perisai memanggil kubah pelindung suci pemulih HP.',
      icon: '✨',
      hotkey: 'R',
      costText: '25 MP',
      costValue: 25,
      costType: 'mp',
    },
    jump: {
      slot: 'jump',
      nameId: 'Lompatan Berat',
      descId: 'Melompat bertenaga dengan dentuman tanah saat mendarat.',
      icon: '🦘',
      hotkey: 'Spasi',
    },
  },
  mage: {
    id: 'mage',
    title: 'Penyihir (Mage)',
    subtitle: 'Penguasa Rune & Laser Beam Arcane',
    icon: '🔮',
    movementName: 'Melayang Anggun (Mystic Hover)',
    movementDesc: 'Melayang mulus di atas tanah dengan partikel sihir berpendar di bawah telapak kaki.',
    themeColor: '#a855f7',
    vfxColor: '#e879f9',
    basicAttack: {
      slot: 'basic',
      nameId: 'Laser Beam Arcane',
      descId: 'Memunculkan lingkaran sihir 3D ungu bercahaya dan menembakkan sinar laser berenergi tinggi selama 1 detik menembus musuh di jalurnya.',
      icon: '🔮',
      hotkey: 'Klik / J',
    },
    skill1: {
      slot: 1,
      nameId: 'Starfall (Hujan Meteor)',
      descId: 'Memusatkan energi sihir selama 1.0 detik lalu memanggil hujan meteor kristal berapi jatuh dari langit menghantam area target.',
      icon: '☄️',
      hotkey: 'Q',
      costText: '15 MP',
      costValue: 15,
      costType: 'mp',
    },
    skill2: {
      slot: 2,
      nameId: 'Langkah Dimensi (Blink)',
      descId: 'Menembus ruang dan waktu untuk teleportasi instan ke depan dengan kilatan cahaya bintang.',
      icon: '⚡',
      hotkey: 'E',
      costText: '15 Stm',
      costValue: 15,
      costType: 'stamina',
    },
    skill3: {
      slot: 3,
      nameId: 'Hujan Cahaya Astral',
      descId: 'Memanggil pilar sinar surgawi dari langit yang memulihkan HP dan MP seketika.',
      icon: '🌟',
      hotkey: 'R',
      costText: '25 MP',
      costValue: 25,
      costType: 'mp',
    },
    jump: {
      slot: 'jump',
      nameId: 'Levitasi Udara',
      descId: 'Melayang anggun ke udara melawan gravitasi bumi.',
      icon: '🕊️',
      hotkey: 'Spasi',
    },
  },
  rogue: {
    id: 'rogue',
    title: 'Pembunuh Bayangan (Rogue)',
    subtitle: 'Siluman Berbelati Kembar & Serangan Kritis',
    icon: '🗡️',
    movementName: 'Sprint Siluman (Ninja Dash)',
    movementDesc: 'Berlari mencondongkan tubuh rendah dengan memegang dua belati terbalik berkecepatan tinggi.',
    themeColor: '#10b981',
    vfxColor: '#34d399',
    basicAttack: {
      slot: 'basic',
      nameId: 'Tebasan Belati Ganda (X-Slash)',
      descId: 'Tebasan silang super cepat menggunakan belati kembar beracun dengan jejak garis hijau zamrud.',
      icon: '⚔️',
      hotkey: 'Klik',
    },
    skill1: {
      slot: 1,
      nameId: 'Tarian 1000 Belati',
      descId: 'Rangkaian tusukan kilat beruntun mematikan dengan kemungkinan serangan kritikal berlipat.',
      icon: '🌪️',
      hotkey: 'Q',
      costText: '15 MP',
      costValue: 15,
      costType: 'mp',
    },
    skill2: {
      slot: 2,
      nameId: 'Langkah Siluman Bayangan',
      descId: 'Melesat maju secepat kilat meninggalkan jejak klon bayangan hitam dan kepulan asap.',
      icon: '💨',
      hotkey: 'E',
      costText: '15 Stm',
      costValue: 15,
      costType: 'stamina',
    },
    skill3: {
      slot: 3,
      nameId: 'Kabut Asap & Eliksir',
      descId: 'Menjatuhkan bom asap siluman, menyembuhkan luka dan meningkatkan kecepatan secara drastis.',
      icon: '🧪',
      hotkey: 'R',
      costText: '25 MP',
      costValue: 25,
      costType: 'mp',
    },
    jump: {
      slot: 'jump',
      nameId: 'Acrobat Roll',
      descId: 'Lompatan jungkir balik akrobatik yang lincah menembus celah musuh.',
      icon: '🤸‍♂️',
      hotkey: 'Spasi',
    },
  },
};
