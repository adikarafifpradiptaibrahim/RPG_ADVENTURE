import { RegionInfo, MapMarker } from '../types/game';
import { isDesertBiome } from './mapSampler';
import {
  isMainContinentLand,
  getSnowWeight,
  getSwContinentSD,
  getFortundKeepSD,
  getLamangloSD,
  getNEFortressSD,
  getDalgerOutpostSD,
  getTulwindHeightsSD,
} from './3d/worldData';
import { ISLAND_ANCHORS } from './3d/worldLayoutConfig';

export const REGIONS: RegionInfo[] = [
  {
    id: 'desa_eldoria',
    name: 'Sanctuary Village & Central Plains',
    nameId: 'Desa Utama & Padang Rumput Eldoria',
    icon: '🏡',
    description: 'A thriving coastal settlement with wooden cottages, busy harbor docks, merchant galleons, and wide open grassland plains.',
    descriptionId: 'Pusat desa damai dan padang rumput hijau luas Eldoria dengan rumah panggung kayu, pelabuhan kapal dagang, bengkel tempa, serta perbukitan landai terbuka di pesisir selatan.',
    color: '#65a30d',
    bounds: { minX: -40, maxX: 80, minZ: -100, maxZ: 60 },
    center: [20, -50],
    recommendedLevel: 1,
  },
  {
    id: 'pantai_azure',
    name: 'Azure Coast & South Ocean',
    nameId: 'Laut Biru & Samudra Azure',
    icon: '🌊',
    description: 'Sandy shores with gentle sea breezes, wooden docks, and shimmering ocean waves separating the mainland from the volcanic island.',
    descriptionId: 'Hamparan pasir pantai keemasan, dermaga kayu nelayan, perahu kayu, dan deburan ombak samudra biru luas yang memisahkan daratan utara dengan pulau vulkanik selatan.',
    color: '#0284c7',
    bounds: { minX: -600, maxX: 700, minZ: 50, maxZ: 700 },
    center: [0, 300],
    recommendedLevel: 2,
  },
  {
    id: 'desa_valkragor',
    name: 'Fortress Village Val-Kragor',
    nameId: 'Desa Benteng Val-Kragor',
    icon: '🛡️',
    description: 'A heavily fortified 110x110 stronghold with stone ramparts, integrated corner watchtowers, barracks, combat training yard, blacksmith, and commander keep.',
    descriptionId: 'Desa benteng megah 110x110 di tenggara! Dilengkapi 4 menara sudut kokoh, barak prajurit, lapangan latihan, bengkel tempa, rumah warga, serta Aula Komandan & Pandai Besi yang dapat dimasuki.',
    color: '#64748b',
    bounds: { minX: 520, maxX: 640, minZ: 70, maxZ: 190 },
    center: [580, 130],
    recommendedLevel: 8,
  },
  {
    id: 'kerajaan_astraea',
    name: 'Grand Imperial Kingdom of Astraea',
    nameId: 'Ibukota Kerajaan Emas Astraea & Istana Kaisar',
    icon: '👑',
    description: 'A colossal 170x170 imperial metropolis featuring Grand Marble Plaza, medieval districts, bazaar shops & tavern, and Emperor Aurelius 2x Grand Sun Palace with twin-stair balconies.',
    descriptionId: 'Ibukota kerajaan medieval raksasa (~170x170) dengan Alun-Alun Utama marmer, distrik pasar & tavern, serta Istana Kaisar Aurelius 2x lebih megah lengkap dengan balkon Lantai 2!',
    color: '#fbbf24',
    bounds: { minX: 490, maxX: 660, minZ: -580, maxZ: -410 },
    center: [575, -495],
    recommendedLevel: 14,
  },
  {
    id: 'danau_titan',
    name: 'Ancient Titan Lake Valley',
    nameId: 'Lembah Danau Titan Kuno & Pegunungan Salju',
    icon: '🏔️',
    description: 'A crystalline glacial mountain lake surrounded by snow-capped peaks in the far north-central highlands, headwaters of the Eldorian rivers.',
    descriptionId: 'Danau purba berair biru jernih di kaki pegunungan salju utara tengah, hulu utama aliran sungai Eldoria.',
    color: '#38bdf8',
    bounds: { minX: -180, maxX: 260, minZ: -950, maxZ: -640 },
    center: [60, -820],
    recommendedLevel: 16,
  },
  {
    id: 'ancient_canyon',
    name: 'Ancient Canyon',
    nameId: 'Kanyon Kuno',
    icon: '🏜️',
    description: 'Sheer towering terracotta canyon cliffs and sandstone mesas in the far northern reaches of the west desert.',
    descriptionId: 'Jurang bebatuan cadas merah terjal dan tebing sandstone di perbatasan gurun paling utara benua.',
    color: '#ea580c',
    bounds: { minX: -460, maxX: -300, minZ: -720, maxZ: -560 },
    center: [-380, -640],
    recommendedLevel: 24,
  },
  {
    id: 'hutan_kabut',
    name: 'Eldoria Mist Forest',
    nameId: 'Hutan Kabut Eldoria',
    icon: '🌲',
    description: 'Dense dark spruce wilderness draped in perpetual mysterious fog in the eastern hills.',
    descriptionId: 'Hutan pinus lebat yang senantiasa diselimuti kabut tebal misterius di perbukitan timur.',
    color: '#15803d',
    bounds: { minX: 590, maxX: 760, minZ: -345, maxZ: -185 },
    center: [668, -265],
    recommendedLevel: 10,
  },
  {
    id: 'puing_kastil',
    name: 'Abandoned Castle Ruins',
    nameId: 'Puing Kastil Terbengkalai',
    icon: '🏰',
    description: 'Ancient dilapidated castle walls, broken watchtowers, and weathered slate courtyards.',
    descriptionId: 'Reruntuhan kastil megah masa lalu dengan benteng runtuh dan pilar batu kuno berlumut.',
    color: '#64748b',
    bounds: { minX: 520, maxX: 640, minZ: -110, maxZ: -10 },
    center: [580, -60],
    recommendedLevel: 11,
  },
  {
    id: 'lembah_batu_lumut',
    name: 'Moss Rock Valley',
    nameId: 'Lembah Batu Lumut',
    icon: '🪨',
    description: 'A secluded sanctuary of giant mossy megaliths, blooming glade flora, and glowing spores.',
    descriptionId: 'Lembah tersembunyi penuh gugusan batu purba berlumut dan pendar spora mistis.',
    color: '#65a30d',
    bounds: { minX: 520, maxX: 640, minZ: -170, maxZ: -70 },
    center: [580, -120],
    recommendedLevel: 11,
  },
  {
    id: 'gurun_solaria',
    name: 'Solaria Golden Desert & Palace',
    nameId: 'Gurun Emas Solaria, Piramida & Istana Sultan',
    icon: '🕌',
    description: 'Endless rolling golden sand dunes, the bustling mud-brick Desert Village of Solaria, the Grand Palace of Sultan Malik, and the ancient pharaoh pyramid.',
    descriptionId: 'Hamparan padang pasir emas di wilayah barat benua! Menampung Piramida Emas, Oase Solaria, dan Istana Megah Sultan Malik.',
    color: '#eab308',
    bounds: { minX: -1150, maxX: -240, minZ: -750, maxZ: 150 },
    center: [-500, -420],
    recommendedLevel: 24,
  },
  {
    id: 'kaldera_naga_api',
    name: 'Dragonfang Caldera Archipelago',
    nameId: 'Kepulauan Kaldera Naga (Lv. 35)',
    icon: '🐉',
    description: 'A colossal volcanic caldera across the south sea featuring an enlarged obsidian arena island ringed by a blazing lava lake, crossed via a grand north obsidian bridge.',
    descriptionId: 'Kaldera vulkanik megah di samudra selatan dengan pulau altar basalt-obsidian luas dikelilingi danau lahar pijar, dihubungkan jembatan batu obsidian kolosal menuju sarang Naga Purba Ignis.',
    color: '#dc2626',
    bounds: {
      minX: -195 + ISLAND_ANCHORS.caldera.dx,
      maxX: 195 + ISLAND_ANCHORS.caldera.dx,
      minZ: 700 + ISLAND_ANCHORS.caldera.dz,
      maxZ: 995 + ISLAND_ANCHORS.caldera.dz,
    },
    center: [ISLAND_ANCHORS.caldera.x, ISLAND_ANCHORS.caldera.z],
    recommendedLevel: 35,
  },
  {
    id: 'kawah_cacing_purba',
    name: 'Ancient Titan Colosseum Arena',
    nameId: 'Arena Colosseum Titan Kuno (Lv. 20)',
    icon: '🗿',
    description: 'A colossal ancient colosseum arena in the north rocky mountains, domain of the legendary Boss Titan Kuno.',
    descriptionId: 'Arena reruntuhan colosseum kuno megah di dataran tinggi pegunungan timur-utara, arena World Boss Titan Kuno.',
    color: '#ea580c',
    bounds: { minX: 140, maxX: 270, minZ: -585, maxZ: -450 },
    center: [205, -518],
    recommendedLevel: 20,
  },
  {
    id: 'benua_barat_daya',
    name: 'Dawmer Western Continent',
    nameId: 'Benua Barat Daya (Lv. 10-22)',
    icon: '🌲',
    description: 'A sprawling western continent across Dawmer Ocean containing Drevon Walls, Feeders Inn bay, Elemrone port, and Cobblers Way.',
    descriptionId: 'Benua subur di seberang Samudra Dawmer dengan hutan pinus, sungai jernih, benteng Drevon Walls, Feeders Inn, Elemrone, dan Cobblers Way.',
    color: '#22c55e',
    bounds: { minX: -2750, maxX: -1580, minZ: -260, maxZ: 1220 },
    center: [ISLAND_ANCHORS.sw_continent.x, ISLAND_ANCHORS.sw_continent.z],
    recommendedLevel: 16,
  },
  {
    id: 'fortund_keep',
    name: 'Fortund Keep',
    nameId: 'Benteng Fortund Keep (Lv. 25-33)',
    icon: '🛡️',
    description: 'An imposing northern fortress isle across northwest Dawmer Ocean with crimson crag peaks and a sheltered southern bay.',
    descriptionId: 'Pulau berbukit benteng di pojok barat laut Samudra Dawmer dengan jembatan batu barat & teluk pelabuhan selatan.',
    color: '#b45309',
    bounds: { minX: -2680, maxX: -1820, minZ: -1290, maxZ: -560 },
    center: [ISLAND_ANCHORS.fortund_keep.x, ISLAND_ANCHORS.fortund_keep.z],
    recommendedLevel: 30,
  },
  {
    id: 'lamanglo',
    name: 'Lamanglo',
    nameId: 'Pulau Karat Lamanglo (Lv. 22-26)',
    icon: '🪨',
    description: 'A rust-red plateau island northwest of Balvec harboring ironstone mesas and coastal coves.',
    descriptionId: 'Pulau kecil bertanah merah karat dengan reruntuhan batu kuno & pos perkemahan pemburu di utara-barat laut Benua Utama.',
    color: '#c2410c',
    bounds: { minX: -1210, maxX: -750, minZ: -1280, maxZ: -870 },
    center: [ISLAND_ANCHORS.lamanglo.x, ISLAND_ANCHORS.lamanglo.z],
    recommendedLevel: 24,
  },
  {
    id: 'pulau_benteng_timur_laut',
    name: 'Northeast Bastion Island',
    nameId: 'Pulau Benteng Timur Laut (Lv. 32-38)',
    icon: '❄️',
    description: 'An elongated fortress island across Dalger Ocean featuring northern ramparts and a pale snowy southern shoreline.',
    descriptionId: 'Pulau memanjang utara-selatan di seberang Samudra Dalger dengan tembok benteng panjang & pantai selatan bersalju pucat.',
    color: '#cbd5e1',
    bounds: { minX: 1140, maxX: 1540, minZ: -1270, maxZ: -480 },
    center: [ISLAND_ANCHORS.ne_fortress_island.x, ISLAND_ANCHORS.ne_fortress_island.z],
    recommendedLevel: 35,
  },
  {
    id: 'dalger_outpost',
    name: 'Dalger Outpost',
    nameId: 'Pulau Pos Timur / Dalger (Lv. 18-22)',
    icon: '🗼',
    description: 'A rocky twin-peaked sea waystation standing watch in the middle of Dalger Ocean.',
    descriptionId: 'Pulau karang kecil persinggahan pelaut dengan menara pengintai karang di tengah Samudra Dalger.',
    color: '#38bdf8',
    bounds: { minX: 1175, maxX: 1510, minZ: -115, maxZ: 195 },
    center: [ISLAND_ANCHORS.dalger_outpost.x, ISLAND_ANCHORS.dalger_outpost.z],
    recommendedLevel: 20,
  },
  {
    id: 'tulwind_heights',
    name: 'Tulwind Heights',
    nameId: 'Pegunungan Tulwind Heights (Lv. 40-55+)',
    icon: '⛰️',
    description: 'A craggy grey mountain island southeast of Balvec with a dark volcanic ash apron on its southeastern shore.',
    descriptionId: 'Pulau pegunungan batu kelabu terjal di pojok tenggara dengan kolam lava bercahaya & monster elit level tinggi.',
    color: '#78716c',
    bounds: { minX: 430, maxX: 1290, minZ: 480, maxZ: 1290 },
    center: [ISLAND_ANCHORS.tulwind_heights.x, ISLAND_ANCHORS.tulwind_heights.z],
    recommendedLevel: 48,
  },
];

export const WAYPOINTS: {
  id: string;
  nameId: string;
  regionId: string;
  icon: string;
  pos: [number, number]; // [x, z]
  desc: string;
}[] = [
  {
    id: 'wp_village',
    nameId: 'Desa Utama & Padang Rumput Eldoria',
    regionId: 'desa_eldoria',
    icon: '🏡',
    pos: [20, -48],
    desc: 'Alun-alun terbuka Desa Utama Eldoria di selatan air mancur Sanctuary',
  },
  {
    id: 'wp_harbor',
    nameId: 'Pelabuhan Sanctuary',
    regionId: 'desa_eldoria',
    icon: '⛵',
    pos: [20, 12],
    desc: 'Promenade Pelabuhan Sanctuary menghadap ke Samudra Azure terbuka',
  },
  {
    id: 'wp_titan',
    nameId: 'Lembah Danau Titan Kuno',
    regionId: 'danau_titan',
    icon: '🏔️',
    pos: [60, -820],
    desc: 'Danau purba berair jernih di ketinggian pegunungan salju utara tengah',
  },
  {
    id: 'wp_astraea',
    nameId: 'Alun-Alun Ibukota Astraea',
    regionId: 'kerajaan_astraea',
    icon: '👑',
    pos: [575, -447],
    desc: 'Alun-alun marmer luas di dalam gerbang selatan Ibukota Astraea menghadap Istana Kaisar',
  },
  {
    id: 'wp_canyon',
    nameId: 'Kanyon Kuno',
    regionId: 'ancient_canyon',
    icon: '🏜️',
    pos: [-380, -640],
    desc: 'Tebing bebatuan cadas merah terjal bertingkat di perbatasan utara gurun barat',
  },
  {
    id: 'wp_pyramid',
    nameId: 'Kompleks Piramida Agung Solaria',
    regionId: 'gurun_solaria',
    icon: '🏛️',
    pos: [-358, -455],
    desc: 'Kompleks Piramida Agung Solaria dengan obelisk pasir kuno di gurun emas timur',
  },
  {
    id: 'wp_oasis',
    nameId: 'Oase Solaria',
    regionId: 'gurun_solaria',
    icon: '🌴',
    pos: [-420, -350],
    desc: 'Sumber mata air tawar pirus segar dinaungi pohon kurma di gurun barat',
  },
  {
    id: 'wp_boss_crater',
    nameId: 'Gerbang Luar Colosseum Titan Kuno (Lv. 10)',
    regionId: 'kawah_cacing_purba',
    icon: '🗿',
    pos: [205, -436],
    desc: 'Gerbang luar selatan Colosseum Titan Kuno (aman dari aggro langsung boss)',
  },
  {
    id: 'wp_sandworm',
    nameId: 'Tepi Kawah Pusaran Solaria (Jarrus)',
    regionId: 'gurun_solaria',
    icon: '🪱',
    pos: [-840, -184],
    desc: 'Punggung bukit pasir aman di tepi luar Kawah Jarrus gurun barat',
  },
  {
    id: 'wp_solaria_village',
    nameId: 'Desa Gurun & Bazaar Solaria',
    regionId: 'gurun_solaria',
    icon: '🏘️',
    pos: [-540, -448],
    desc: 'Gerbang pasar dan pemukiman Kerajaan Gurun Solaria barat',
  },
  {
    id: 'wp_sultan_palace',
    nameId: 'Alun-Alun Kota Gurun Sultan',
    regionId: 'gurun_solaria',
    icon: '🕌',
    pos: [-540, -468],
    desc: 'Pelataran batu pasir utama selatan Kolam Refleksi menghadap Istana Sultan Malik',
  },
  {
    id: 'wp_mist_forest',
    nameId: 'Hutan Kabut Eldoria',
    regionId: 'hutan_kabut',
    icon: '🌲',
    pos: [668, -265],
    desc: 'Hutan pinus lebat berkabut hijau-kelabu atmosferik di pedalaman perbukitan timur',
  },
  {
    id: 'wp_abandoned_castle',
    nameId: 'Puing Kastil Terbengkalai',
    regionId: 'puing_kastil',
    icon: '🏰',
    pos: [580, -60],
    desc: 'Reruntuhan benteng kastil masa lalu dengan pilar batu slate runtuh',
  },
  {
    id: 'wp_valkragor',
    nameId: 'Alun-Alun Benteng Val-Kragor',
    regionId: 'desa_valkragor',
    icon: '🛡️',
    pos: [580, 118],
    desc: 'Pelataran tengah Benteng Val-Kragor yang aman di perbatasan tenggara',
  },
  {
    id: 'wp_moss_valley',
    nameId: 'Lembah Batu Lumut',
    regionId: 'lembah_batu_lumut',
    icon: '🪨',
    pos: [580, -120],
    desc: 'Lembah tersembunyi penuh gugusan batu purba berlumut di timur dekat sungai',
  },
  {
    id: 'wp_thunderpeak',
    nameId: 'Bundaran Mage Tower Puncak Halilintar',
    regionId: 'desa_eldoria',
    icon: '⚡',
    pos: [270, -236],
    desc: 'Pelataran bundar lapang di depan pintu Menara Penyihir Puncak Halilintar',
  },
  {
    id: 'wp_dragoncaldera',
    nameId: 'Gerbang Jembatan Obsidian Kaldera (Lv. 12)',
    regionId: 'kaldera_naga_api',
    icon: '🐉',
    pos: [ISLAND_ANCHORS.caldera.x, 738 + ISLAND_ANCHORS.caldera.dz],
    desc: 'Kepala jalan utara di depan gerbang Jembatan Obsidian menuju Kaldera Naga Ignis',
  },
  {
    id: 'wp_lighthouse_island',
    nameId: 'Pulau Mercusuar & Karang Pelaut',
    regionId: 'pantai_azure',
    icon: '🗼',
    pos: [ISLAND_ANCHORS.lighthouse_island.x + 8, ISLAND_ANCHORS.lighthouse_island.z],
    desc: 'Pulau berbukit hijau dengan mercusuar pemandu kapal melewati Selat Werner Pass',
  },
  {
    id: 'wp_pirate_island',
    nameId: 'Pulau Reruntuhan Bajak Laut',
    regionId: 'pantai_azure',
    icon: '🏴‍☠️',
    pos: [ISLAND_ANCHORS.pirate_island.x + 12, ISLAND_ANCHORS.pirate_island.z],
    desc: 'Pulau bulan sabit dengan bangkai kapal karam dan sarang bajak laut',
  },
  {
    id: 'wp_rocky_reef',
    nameId: 'Pulau Karang Terjal',
    regionId: 'pantai_azure',
    icon: '🪨',
    pos: [ISLAND_ANCHORS.rocky_reef_island.x + 8, ISLAND_ANCHORS.rocky_reef_island.z],
    desc: 'Gugusan batu karang terjal dan gerbang alami di Samudra Barat',
  },
  {
    id: 'wp_drevon_walls',
    nameId: 'Benteng Drevon Walls',
    regionId: 'benua_barat_daya',
    icon: '🏰',
    pos: [ISLAND_ANCHORS.drevon_walls.x, ISLAND_ANCHORS.drevon_walls.z + 24],
    desc: 'Tembok pertahanan utara Benua Barat Daya yang menghadap Samudra Dawmer',
  },
  {
    id: 'wp_feeders_inn',
    nameId: 'Teluk Feeders Inn',
    regionId: 'benua_barat_daya',
    icon: '⚓',
    pos: [ISLAND_ANCHORS.feeders_inn.x, ISLAND_ANCHORS.feeders_inn.z + 4],
    desc: 'Dermaga kedai teluk timur Benua Barat Daya tempat singgah kapal penjelajah',
  },
  {
    id: 'wp_elemrone',
    nameId: 'Pesisir Elemrone',
    regionId: 'benua_barat_daya',
    icon: '⛵',
    pos: [ISLAND_ANCHORS.elemrone.x, ISLAND_ANCHORS.elemrone.z],
    desc: 'Pelabuhan pesisir barat daya yang dikelilingi hutan pinus subur',
  },
  {
    id: 'wp_cobblers_way',
    nameId: 'Jalur Cobblers Way',
    regionId: 'benua_barat_daya',
    icon: '🏡',
    pos: [ISLAND_ANCHORS.cobblers_way.x + 6, ISLAND_ANCHORS.cobblers_way.z],
    desc: 'Pos pengembara selatan di antara padang rumput Cobblers Way',
  },
  {
    id: 'wp_fortund_keep',
    nameId: 'Benteng Fortund Keep',
    regionId: 'fortund_keep',
    icon: '🛡️',
    pos: [-2230, -915],
    desc: 'Teluk selatan dan kastil tebing merah Fortund Keep di pojok barat laut',
  },
  {
    id: 'wp_lamanglo',
    nameId: 'Pulau Karat Lamanglo',
    regionId: 'lamanglo',
    icon: '🪨',
    pos: [ISLAND_ANCHORS.lamanglo.x - 10, ISLAND_ANCHORS.lamanglo.z + 14],
    desc: 'Pulau bertanah merah karat & batu tua di utara-barat laut Benua Utama',
  },
  {
    id: 'wp_ne_fortress',
    nameId: 'Pulau Benteng Timur Laut',
    regionId: 'pulau_benteng_timur_laut',
    icon: '❄️',
    pos: [1330, -800],
    desc: 'Benteng pulau memanjang di seberang Samudra Dalger dengan pantai selatan bersalju',
  },
  {
    id: 'wp_dalger_outpost',
    nameId: 'Pulau Pos Timur (Dalger)',
    regionId: 'dalger_outpost',
    icon: '🗼',
    pos: [1290, 26],
    desc: 'Menara pengawas pelaut di tengah perairan Samudra Dalger',
  },
  {
    id: 'wp_tulwind_heights',
    nameId: 'Pegunungan Tulwind Heights',
    regionId: 'tulwind_heights',
    icon: '⛰️',
    pos: [ISLAND_ANCHORS.tulwind_heights.x, ISLAND_ANCHORS.tulwind_heights.z + 10],
    desc: 'Pegunungan batu kelabu terjal dan dataran vulkanik di tenggara',
  },
];

export function getCurrentRegion(x: number, z: number): RegionInfo {
  // 1. Dragonfang Caldera Archipelago (via ISLAND_ANCHORS)
  const cal = ISLAND_ANCHORS.caldera;
  const distDragonMain = Math.hypot(x - cal.x, z - cal.z);
  const distDragonSW = Math.hypot(x - (-138 + cal.dx), z - (892 + cal.dz));
  const distDragonNW = Math.hypot(x - (-128 + cal.dx), z - (772 + cal.dz));
  if (distDragonMain <= 148 || distDragonSW <= 55 || distDragonNW <= 50) {
    return REGIONS.find((r) => r.id === 'kaldera_naga_api') || REGIONS[10];
  }

  // 1B. 6 Wilayah Kepulauan / Benua Baru
  if (getSwContinentSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'benua_barat_daya') || REGIONS[0];
  }
  if (getFortundKeepSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'fortund_keep') || REGIONS[0];
  }
  if (getLamangloSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'lamanglo') || REGIONS[0];
  }
  if (getNEFortressSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'pulau_benteng_timur_laut') || REGIONS[0];
  }
  if (getDalgerOutpostSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'dalger_outpost') || REGIONS[0];
  }
  if (getTulwindHeightsSD(x, z) < 0) {
    return REGIONS.find((r) => r.id === 'tulwind_heights') || REGIONS[0];
  }

  // 2. Arena Colosseum World Boss Titan Kuno [205, -518]
  if (Math.hypot(x - 205, z - -518) <= 78) {
    return REGIONS.find((r) => r.id === 'kawah_cacing_purba') || REGIONS[11];
  }

  // 3. Kanyon Batu Merah Kuno [-380, -640]
  if (Math.hypot(x - -380, z - -640) <= 85) {
    return REGIONS.find((r) => r.id === 'ancient_canyon') || REGIONS[5];
  }

  // 4. Lembah Danau Titan Kuno & Pegunungan Salju Utara (Organik domain-warped)
  if (getSnowWeight(x, z) >= 0.45 || Math.hypot(x - 60, z - -820) <= 120) {
    return REGIONS.find((r) => r.id === 'danau_titan') || REGIONS[4];
  }

  // 5. Kerajaan Emas Astraea [575, -495]
  if (Math.hypot(x - 575, z - -495) <= 105) {
    return REGIONS.find((r) => r.id === 'kerajaan_astraea') || REGIONS[3];
  }

  // 6. Hutan Kabut Eldoria [668, -265]
  if (Math.hypot(x - 668, z - -265) <= 90) {
    return REGIONS.find((r) => r.id === 'hutan_kabut') || REGIONS[6];
  }

  // 7. Puing Kastil Terbengkalai [580, -60]
  if (Math.hypot(x - 580, z - -60) <= 60) {
    return REGIONS.find((r) => r.id === 'puing_kastil') || REGIONS[7];
  }

  // 8. Benteng Val-Kragor [580, 130]
  if (Math.hypot(x - 580, z - 130) <= 85) {
    return REGIONS.find((r) => r.id === 'desa_valkragor') || REGIONS[2];
  }

  // 9. Lembah Batu Lumut [580, -120]
  if (Math.hypot(x - 580, z - -120) <= 65) {
    return REGIONS.find((r) => r.id === 'lembah_batu_lumut') || REGIONS[8];
  }

  // 10. Gurun Pasir Emas Solaria (Barat Benua)
  if (isDesertBiome(x, z)) {
    return REGIONS.find((r) => r.id === 'gurun_solaria') || REGIONS[9];
  }

  // 11. Samudra & Laut Lepas 360° yang mengelilingi Benua Utama & Kepulauan
  if (!isMainContinentLand(x, z)) {
    return REGIONS[1]; // Azure Coast / Dawmer & Dalger Ocean
  }

  // Default: Desa Utama & Padang Rumput Eldoria
  return REGIONS[0];
}
