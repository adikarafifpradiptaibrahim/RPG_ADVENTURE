/**
 * Lead 3D World Architect & Technical Tooling Engineer
 * Centralized Single Source of Truth for World Layout Coordinates, Rotations & Scales.
 * 
 * In Dev Mode (localhost), this file is automatically written by the In-Game Visual World Editor
 * via the Vite Dev Server middleware endpoint (POST /__api/save-world-layout).
 */

export interface IslandAnchorDef {
  id: string;
  name: string;
  nameId: string;
  baseX: number;
  baseZ: number;
  dx: number;
  dz: number;
  x: number;
  z: number;
  radius: number;
}

function makeIslandAnchor(
  id: string,
  name: string,
  nameId: string,
  baseX: number,
  baseZ: number,
  dx: number,
  dz: number,
  radius: number
): IslandAnchorDef {
  return { id, name, nameId, baseX, baseZ, dx, dz, x: baseX + dx, z: baseZ + dz, radius };
}

/**
 * SINGLE SOURCE OF TRUTH: Pusat koordinat & delta relokasi atomik seluruh kepulauan
 * di luar Benua Utama (Benua Utama tetap terkunci pada koordinat aslinya).
 */
export const ISLAND_ANCHORS = {
  // 4 Kepulauan Selatan eksisting (direlokasi atomik bersama seluruh prop, dermaga, & Boss Naga)
  caldera: makeIslandAnchor(
    'caldera',
    'Dragonfang Caldera (The Kalton Lands)',
    'Kepulauan Kaldera Naga',
    40,
    840,
    -140,
    220,
    185
  ),
  lighthouse_island: makeIslandAnchor(
    'lighthouse_island',
    'House Werner (Lighthouse Island)',
    'Pulau Mercusuar & Karang Pelaut',
    -220,
    460,
    -120,
    80,
    78
  ),
  pirate_island: makeIslandAnchor(
    'pirate_island',
    'Pirate Ruins Island',
    'Pulau Reruntuhan Bajak Laut',
    -520,
    620,
    -200,
    180,
    92
  ),
  rocky_reef_island: makeIslandAnchor(
    'rocky_reef_island',
    'Craggy Reef Stacks',
    'Pulau Karang Terjal',
    -780,
    280,
    -160,
    120,
    82
  ),

  // 6 Wilayah Kepulauan / Benua Baru (Samudra Dawmer & Samudra Dalger)
  sw_continent: makeIslandAnchor(
    'sw_continent',
    'Dawmer Western Mainland',
    'Benua Barat Daya',
    -2140,
    440,
    0,
    0,
    780
  ),
  drevon_walls: makeIslandAnchor(
    'drevon_walls',
    'Drevon Walls',
    'Benteng Drevon Walls',
    -2060,
    -100,
    0,
    0,
    140
  ),
  feeders_inn: makeIslandAnchor(
    'feeders_inn',
    'Feeders Inn Bay',
    'Teluk Feeders Inn',
    -1780,
    320,
    0,
    0,
    130
  ),
  elemrone: makeIslandAnchor(
    'elemrone',
    'Elemrone Harbor',
    'Pesisir Elemrone',
    -2460,
    740,
    0,
    0,
    150
  ),
  cobblers_way: makeIslandAnchor(
    'cobblers_way',
    'Cobblers Way',
    'Jalur Selatan Cobblers Way',
    -2040,
    1020,
    0,
    0,
    140
  ),
  fortund_keep: makeIslandAnchor(
    'fortund_keep',
    'Fortund Keep',
    'Benteng Utara Fortund Keep',
    -2240,
    -900,
    0,
    0,
    435
  ),
  lamanglo: makeIslandAnchor(
    'lamanglo',
    'Lamanglo',
    'Pulau Karat Lamanglo',
    -980,
    -1100,
    0,
    0,
    225
  ),
  ne_fortress_island: makeIslandAnchor(
    'ne_fortress_island',
    'Northeast Bastion Island',
    'Pulau Benteng Timur Laut',
    1340,
    -860,
    0,
    0,
    390
  ),
  dalger_outpost: makeIslandAnchor(
    'dalger_outpost',
    'Dalger Outpost',
    'Pulau Pos Timur (Dalger)',
    1340,
    40,
    0,
    0,
    180
  ),
  tulwind_heights: makeIslandAnchor(
    'tulwind_heights',
    'Tulwind Heights',
    'Pegunungan Tulwind Heights',
    860,
    920,
    0,
    0,
    450
  ),
} as const;

export type IslandAnchorId = keyof typeof ISLAND_ANCHORS;

export function getIslandAnchor(id: IslandAnchorId): IslandAnchorDef {
  return ISLAND_ANCHORS[id];
}

export interface WernerPassAnchorDef {
  x: number;
  z: number;
  visualRadius: number;
  pullRadius: number;
  angularSpeed: number;
  radialPull: number;
}

export const WERNER_PASS_ANCHOR: WernerPassAnchorDef = {
  x: -285,
  z: 290,
  visualRadius: 42,
  pullRadius: 76,
  angularSpeed: 0.72,
  radialPull: 1.55,
};

export interface WorldLandmarkLayout {
  id: string;
  name: string;
  nameId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number; // in radians
  scale: number;
  flattenRadius: number;
  category: 'village' | 'castle' | 'desert' | 'boss' | 'island' | 'landmark';
}

export interface WorldBridgeLayout {
  id: string;
  name: string;
  nameId: string;
  x: number;
  y: number;
  z: number;
  rotationY: number; // in radians
  length: number;
  width: number;
  scale: number;
  type: 'stone' | 'suspension' | 'wood';
}

export interface WorldLayoutConfig {
  version: number;
  lastUpdated: string;
  landmarks: Record<string, WorldLandmarkLayout>;
  bridges: Record<string, WorldBridgeLayout>;
}

export const WORLD_LAYOUT_CONFIG: WorldLayoutConfig = {
  version: 2,
  lastUpdated: '2026-11-24T12:00:00.000Z',
  landmarks: {
    village: {
      id: 'village',
      name: 'Sanctuary Village & Central Plains',
      nameId: 'Desa Utama & Padang Rumput Eldoria',
      x: 20,
      y: 2.10,
      z: -60,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 44,
      category: 'village',
    },
    harbor: {
      id: 'harbor',
      name: 'Sanctuary Coastal Harbor',
      nameId: 'Pelabuhan Sanctuary',
      x: 20,
      y: 0.25,
      z: 20,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 10,
      category: 'village',
    },
    astraea: {
      id: 'astraea',
      name: 'Grand Imperial Kingdom of Astraea',
      nameId: 'Ibukota Kerajaan Emas Astraea & Istana Kaisar',
      x: 575,
      y: 3.20,
      z: -495,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 122,
      category: 'castle',
    },
    valkragor: {
      id: 'valkragor',
      name: 'Fortress Village Val-Kragor',
      nameId: 'Desa Benteng Val-Kragor',
      x: 580,
      y: 3.80,
      z: 130,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 86,
      category: 'castle',
    },
    abandoned_castle: {
      id: 'abandoned_castle',
      name: 'Abandoned Castle Ruins',
      nameId: 'Puing Kastil Terbengkalai',
      x: 580,
      y: 2.40,
      z: -60,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 35,
      category: 'landmark',
    },
    desert_village: {
      id: 'desert_village',
      name: 'Solaria Desert Village & Bazaar',
      nameId: 'Desa Gurun & Bazaar Solaria',
      x: -540,
      y: 2.00,
      z: -420,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 62,
      category: 'desert',
    },
    oasis: {
      id: 'oasis',
      name: 'Hidden Solaria Oasis',
      nameId: 'Oase Solaria',
      x: -420,
      y: 0.85,
      z: -350,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 30,
      category: 'desert',
    },
    pyramid: {
      id: 'pyramid',
      name: 'Great Pyramid Complex of Solaria',
      nameId: 'Kompleks Piramida Agung Solaria',
      x: -358,
      y: 2.20,
      z: -492,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 56,
      category: 'desert',
    },
    sultan_palace: {
      id: 'sultan_palace',
      name: 'Sultan Malik Grand Palace',
      nameId: 'Istana Sultan Malik',
      x: -540,
      y: 2.00,
      z: -540,
      rotationY: -1.5707963267948966, // -90 deg, facing South towards Desert Village
      scale: 1.0,
      flattenRadius: 95,
      category: 'desert',
    },
    bossGolem: {
      id: 'bossGolem',
      name: 'Ancient Titan Colosseum Arena',
      nameId: 'Arena Colosseum Titan Kuno (Lv. 10)',
      x: 205,
      y: 4.50,
      z: -518,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 68,
      category: 'boss',
    },
    kawah_boss: {
      id: 'kawah_boss',
      name: 'Ancient Titan Colosseum Arena',
      nameId: 'Arena Colosseum Titan Kuno (Lv. 10)',
      x: 205,
      y: 4.50,
      z: -518,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 68,
      category: 'boss',
    },
    desert_sandworm: {
      id: 'desert_sandworm',
      name: 'Solaria Whirlwind Crater',
      nameId: 'Kawah Pusaran Solaria (Sarang Jarrus)',
      x: -840,
      y: 0.50,
      z: -260,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 55,
      category: 'boss',
    },
    danau_titan: {
      id: 'danau_titan',
      name: 'Ancient Titan Lake Valley',
      nameId: 'Lembah Danau Titan Kuno',
      x: 60,
      y: -2.50,
      z: -820,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 55,
      category: 'landmark',
    },
    canyon: {
      id: 'canyon',
      name: 'Ancient Canyon',
      nameId: 'Kanyon Kuno',
      x: -380,
      y: 3.50,
      z: -640,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 50,
      category: 'landmark',
    },
    mage_tower: {
      id: 'mage_tower',
      name: 'Thunderpeak Mage Tower',
      nameId: 'Mage Tower Puncak Halilintar',
      x: 270,
      y: 5.50,
      z: -260,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 50,
      category: 'landmark',
    },
    mist_forest: {
      id: 'mist_forest',
      name: 'Eldoria Mist Forest',
      nameId: 'Hutan Kabut Eldoria',
      x: 668,
      y: 3.20,
      z: -265,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 48,
      category: 'landmark',
    },
    moss_valley: {
      id: 'moss_valley',
      name: 'Moss Rock Valley',
      nameId: 'Lembah Batu Lumut',
      x: 580,
      y: 3.60,
      z: -120,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 55,
      category: 'landmark',
    },
    caldera: {
      id: 'caldera',
      name: 'Dragonfang Caldera Main Island (Altar)',
      nameId: 'Kepulauan Kaldera Naga (Lv. 12)',
      x: ISLAND_ANCHORS.caldera.x,
      y: 2.50,
      z: ISLAND_ANCHORS.caldera.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 54,
      category: 'boss',
    },
    caldera_sw_satellite: {
      id: 'caldera_sw_satellite',
      name: 'Caldera SW Satellite Island',
      nameId: 'Pulau Satelit Barat Daya Kaldera',
      x: -138 + ISLAND_ANCHORS.caldera.dx,
      y: 6.50,
      z: 892 + ISLAND_ANCHORS.caldera.dz,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 25,
      category: 'island',
    },
    caldera_nw_satellite: {
      id: 'caldera_nw_satellite',
      name: 'Caldera NW Satellite Island',
      nameId: 'Pulau Satelit Barat Laut Kaldera',
      x: -128 + ISLAND_ANCHORS.caldera.dx,
      y: 5.50,
      z: 772 + ISLAND_ANCHORS.caldera.dz,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 22,
      category: 'island',
    },
    caldera_dock: {
      id: 'caldera_dock',
      name: 'Caldera North Bay Charred Dock',
      nameId: 'Dermaga Kayu Hangus Teluk Utara',
      x: 40 + ISLAND_ANCHORS.caldera.dx,
      y: 0.45,
      z: 716 + ISLAND_ANCHORS.caldera.dz,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 15,
      category: 'island',
    },
    lighthouse_island: {
      id: 'lighthouse_island',
      name: 'Sailor Reef & Lighthouse Island',
      nameId: 'Pulau Mercusuar & Karang Pelaut',
      x: ISLAND_ANCHORS.lighthouse_island.x,
      y: 6.20,
      z: ISLAND_ANCHORS.lighthouse_island.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 28,
      category: 'island',
    },
    pirate_island: {
      id: 'pirate_island',
      name: 'Pirate Ruins Island',
      nameId: 'Pulau Reruntuhan Bajak Laut',
      x: ISLAND_ANCHORS.pirate_island.x,
      y: 0.50,
      z: ISLAND_ANCHORS.pirate_island.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 32,
      category: 'island',
    },
    rocky_reef_island: {
      id: 'rocky_reef_island',
      name: 'Craggy Reef Stacks',
      nameId: 'Pulau Karang Terjal',
      x: ISLAND_ANCHORS.rocky_reef_island.x,
      y: 4.50,
      z: ISLAND_ANCHORS.rocky_reef_island.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 25,
      category: 'island',
    },
    drevon_walls: {
      id: 'drevon_walls',
      name: 'Drevon Walls',
      nameId: 'Benteng Utara Drevon Walls',
      x: ISLAND_ANCHORS.drevon_walls.x,
      y: 5.40,
      z: ISLAND_ANCHORS.drevon_walls.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 36,
      category: 'island',
    },
    feeders_inn: {
      id: 'feeders_inn',
      name: 'Feeders Inn Bay',
      nameId: 'Teluk Feeders Inn',
      x: ISLAND_ANCHORS.feeders_inn.x,
      y: 2.20,
      z: ISLAND_ANCHORS.feeders_inn.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 30,
      category: 'island',
    },
    elemrone: {
      id: 'elemrone',
      name: 'Elemrone Harbor',
      nameId: 'Pesisir Elemrone',
      x: ISLAND_ANCHORS.elemrone.x,
      y: 2.60,
      z: ISLAND_ANCHORS.elemrone.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 36,
      category: 'island',
    },
    cobblers_way: {
      id: 'cobblers_way',
      name: 'Cobblers Way',
      nameId: 'Jalur Selatan Cobblers Way',
      x: ISLAND_ANCHORS.cobblers_way.x,
      y: 3.80,
      z: ISLAND_ANCHORS.cobblers_way.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 28,
      category: 'island',
    },
    fortund_keep: {
      id: 'fortund_keep',
      name: 'Fortund Keep',
      nameId: 'Benteng Fortund Keep',
      x: ISLAND_ANCHORS.fortund_keep.x,
      y: 5.50,
      z: ISLAND_ANCHORS.fortund_keep.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 34,
      category: 'island',
    },
    lamanglo: {
      id: 'lamanglo',
      name: 'Lamanglo Rust Isle',
      nameId: 'Pulau Karat Lamanglo',
      x: ISLAND_ANCHORS.lamanglo.x,
      y: 5.00,
      z: ISLAND_ANCHORS.lamanglo.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 24,
      category: 'island',
    },
    ne_fortress_island: {
      id: 'ne_fortress_island',
      name: 'Northeast Bastion Island',
      nameId: 'Pulau Benteng Timur Laut',
      x: ISLAND_ANCHORS.ne_fortress_island.x,
      y: 5.20,
      z: ISLAND_ANCHORS.ne_fortress_island.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 32,
      category: 'island',
    },
    dalger_outpost: {
      id: 'dalger_outpost',
      name: 'Dalger Outpost',
      nameId: 'Pulau Pos Timur (Dalger)',
      x: ISLAND_ANCHORS.dalger_outpost.x,
      y: 3.40,
      z: ISLAND_ANCHORS.dalger_outpost.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 22,
      category: 'island',
    },
    tulwind_heights: {
      id: 'tulwind_heights',
      name: 'Tulwind Heights',
      nameId: 'Pegunungan Tulwind Heights',
      x: ISLAND_ANCHORS.tulwind_heights.x,
      y: 7.50,
      z: ISLAND_ANCHORS.tulwind_heights.z,
      rotationY: 0,
      scale: 1.0,
      flattenRadius: 36,
      category: 'island',
    },
  },
  bridges: {
    bridge_desert: {
      id: 'bridge_desert',
      name: 'Solaria West River Crossing',
      nameId: 'Jembatan 1: Penyeberangan Gurun Solaria',
      x: -120,
      y: 2.35,
      z: -170,
      rotationY: 1.1324, // Tegak lurus Sungai Gurun Barat & segaris jalur [-129.5,-149.5] -> [-110.5,-190.5]
      length: 30,
      width: 6.8,
      scale: 1.0,
      type: 'stone',
    },
    bridge_astraea_east: {
      id: 'bridge_astraea_east',
      name: 'Astraea East River Bridge',
      nameId: 'Jembatan 2: Jembatan Poros Timur Astraea',
      x: 95,
      y: 2.35,
      z: -60,
      rotationY: 0, // Tegak lurus Sungai Hilir Muara & segaris jalur [76,-60] -> [114,-60]
      length: 30,
      width: 6.8,
      scale: 1.0,
      type: 'stone',
    },
    bridge_mage_approach: {
      id: 'bridge_mage_approach',
      name: 'Mage Tower River Bridge',
      nameId: 'Jembatan 3: Jembatan Menara Sihir Timur',
      x: 200,
      y: 2.55,
      z: -168,
      rotationY: Math.PI / 2, // Tegak lurus Sungai Kerajaan Timur & segaris jalur [200,-148] -> [200,-188]
      length: 30,
      width: 6.8,
      scale: 1.0,
      type: 'stone',
    },
    bridge_valkragor_river: {
      id: 'bridge_valkragor_river',
      name: 'Val-Kragor North River Bridge',
      nameId: 'Jembatan 4: Jembatan Benteng Val-Kragor',
      x: 380,
      y: 2.55,
      z: -190,
      rotationY: -Math.PI / 2, // Tegak lurus Sungai Kerajaan Timur & segaris jalur [380,-210] -> [380,-170]
      length: 30,
      width: 6.8,
      scale: 1.0,
      type: 'stone',
    },
    bridge_caldera_north: {
      id: 'bridge_caldera_north',
      name: 'Caldera Grand Obsidian Lava Bridge',
      nameId: 'Jembatan Obsidian Agung Kaldera Naga',
      x: 40 + ISLAND_ANCHORS.caldera.dx,
      y: 2.85,
      z: 769 + ISLAND_ANCHORS.caldera.dz,
      rotationY: Math.PI / 2, // Membentang lurus Utara -> Selatan melintasi Danau Lahar
      length: 40,
      width: 9.0,
      scale: 1.0,
      type: 'stone',
    },
    bridge_caldera_sw: {
      id: 'bridge_caldera_sw',
      name: 'Caldera SW Volcanic Chain Bridge',
      nameId: 'Jembatan Rantai Vulkanik Barat Daya',
      x: -97 + ISLAND_ANCHORS.caldera.dx,
      y: 3.10,
      z: 873 + ISLAND_ANCHORS.caldera.dz,
      rotationY: 0.3218, // Vektor di luar tebing barat kaldera
      length: 34,
      width: 4.6,
      scale: 1.0,
      type: 'stone',
    },
    bridge_caldera_nw: {
      id: 'bridge_caldera_nw',
      name: 'Caldera NW Volcanic Chain Bridge',
      nameId: 'Jembatan Rantai Vulkanik Barat Laut',
      x: -87 + ISLAND_ANCHORS.caldera.dx,
      y: 3.10,
      z: 790 + ISLAND_ANCHORS.caldera.dz,
      rotationY: -0.3218, // Vektor di luar tebing barat laut kaldera
      length: 34,
      width: 4.6,
      scale: 1.0,
      type: 'stone',
    },
  },
};

/**
 * Helper to retrieve a landmark's current layout with fallback
 */
export function getLandmarkLayout(id: string): WorldLandmarkLayout | undefined {
  return WORLD_LAYOUT_CONFIG.landmarks[id];
}

/**
 * Helper to retrieve a bridge's current layout with fallback
 */
export function getBridgeLayout(id: string): WorldBridgeLayout | undefined {
  return WORLD_LAYOUT_CONFIG.bridges[id];
}

/**
 * 5. DEFINISI RESMI PEMUKIMAN AMAN (SAFE_SETTLEMENTS), SAFE_ZONES, & TITIK MASUK BOSS AMAN
 * Seluruh plazaPos berada di alun-alun terbuka yang tervalidasi bebas tabrakan bangunan/air mancur.
 */
export interface SafeSettlementDef {
  id: string;
  waypointId: string;
  name: string;
  nameId: string;
  x: number;
  z: number;
  radius: number;
  plazaPos: { x: number; z: number; rotationY: number };
}

export const SAFE_SETTLEMENTS: SafeSettlementDef[] = [
  {
    id: 'town_sanctuary',
    waypointId: 'wp_village',
    name: 'Sanctuary Village',
    nameId: 'Desa Utama Eldoria',
    x: 20,
    z: -60,
    radius: 120,
    plazaPos: { x: 20, z: -48, rotationY: 0 },
  },
  {
    id: 'town_harbor',
    waypointId: 'wp_harbor',
    name: 'Sanctuary Coastal Harbor',
    nameId: 'Pelabuhan Sanctuary',
    x: 20,
    z: 20,
    radius: 85,
    plazaPos: { x: 20, z: 12, rotationY: 0 },
  },
  {
    id: 'town_valkragor',
    waypointId: 'wp_valkragor',
    name: 'Fortress Val-Kragor',
    nameId: 'Benteng Val-Kragor',
    x: 580,
    z: 130,
    radius: 110,
    plazaPos: { x: 580, z: 118, rotationY: 0 },
  },
  {
    id: 'town_astraea',
    waypointId: 'wp_astraea',
    name: 'Grand Imperial Capital Astraea',
    nameId: 'Ibukota Astraea',
    x: 575,
    z: -495,
    radius: 130,
    plazaPos: { x: 575, z: -447, rotationY: Math.PI },
  },
  {
    id: 'town_sultan_palace',
    waypointId: 'wp_sultan_palace',
    name: 'Solaria Sultanate City',
    nameId: 'Kota Gurun Sultan',
    x: -540,
    z: -506,
    radius: 135,
    plazaPos: { x: -540, z: -468, rotationY: Math.PI },
  },
  {
    id: 'town_mage_tower',
    waypointId: 'wp_thunderpeak',
    name: 'Thunderpeak Mage Tower Plaza',
    nameId: 'Bundaran Mage Tower',
    x: 270,
    z: -260,
    radius: 65,
    plazaPos: { x: 270, z: -236, rotationY: Math.PI },
  },
];

export interface SafeZoneDef {
  id: string;
  waypointId: string;
  name: string;
  nameId: string;
  x: number;
  z: number;
  radius: number;
  respawnX: number;
  respawnZ: number;
  rotationY?: number;
}

export const SAFE_ZONES: SafeZoneDef[] = SAFE_SETTLEMENTS.map((s) => ({
  id: s.id,
  waypointId: s.waypointId,
  name: s.name,
  nameId: s.nameId,
  x: s.x,
  z: s.z,
  radius: s.radius,
  respawnX: s.plazaPos.x,
  respawnZ: s.plazaPos.z,
  rotationY: s.plazaPos.rotationY,
}));

export interface BossSafeEntranceDef {
  bossId: 'boss_dragonfang' | 'boss_titan' | 'boss_jarrus';
  presetId: 'ignis' | 'titan' | 'jarrus';
  waypointId: string;
  label: string;
  x: number;
  z: number;
  rotationY: number;
}

export const BOSS_SAFE_ENTRANCES: Record<'boss_dragonfang' | 'boss_titan' | 'boss_jarrus', BossSafeEntranceDef> = {
  boss_dragonfang: {
    bossId: 'boss_dragonfang',
    presetId: 'ignis',
    waypointId: 'wp_dragoncaldera',
    label: `Gerbang Luar Jembatan Obsidian Kaldera [${40 + ISLAND_ANCHORS.caldera.dx}, ${738 + ISLAND_ANCHORS.caldera.dz}]`,
    x: 40 + ISLAND_ANCHORS.caldera.dx,
    z: 738 + ISLAND_ANCHORS.caldera.dz,
    rotationY: 0, // Facing South straight across Obsidian Bridge toward Ignis
  },
  boss_titan: {
    bossId: 'boss_titan',
    presetId: 'titan',
    waypointId: 'wp_boss_crater',
    label: 'Gerbang Luar Selatan Colosseum Titan [205, -436]',
    x: 205,
    z: -436,
    rotationY: Math.PI, // Facing North straight into South Colosseum Gate
  },
  boss_jarrus: {
    bossId: 'boss_jarrus',
    presetId: 'jarrus',
    waypointId: 'wp_sandworm',
    label: 'Punggung Bukit Pasir Luar Kawah Jarrus [-840, -184]',
    x: -840,
    z: -184,
    rotationY: Math.PI, // Facing North toward Swirling Crater
  },
};

export function getSettlementById(id?: string | null): SafeSettlementDef {
  if (id) {
    const found = SAFE_SETTLEMENTS.find((s) => s.id === id);
    if (found) return found;
  }
  return SAFE_SETTLEMENTS[0];
}

/**
 * Cek apakah sebuah koordinat berada di dalam salah satu SAFE_ZONE pemukiman.
 */
export function isInsideSafeZone(x: number, z: number): boolean {
  for (let i = 0; i < SAFE_ZONES.length; i++) {
    const sz = SAFE_ZONES[i];
    const dx = x - sz.x;
    const dz = z - sz.z;
    if (dx * dx + dz * dz <= sz.radius * sz.radius) {
      return true;
    }
  }
  return false;
}

/**
 * Cari Safe Zone terdekat untuk fallback checkpoint/respawn
 */
export function getClosestSafeZone(x: number, z: number): SafeZoneDef {
  let closest = SAFE_ZONES[0];
  let minDistSq = Infinity;
  for (let i = 0; i < SAFE_ZONES.length; i++) {
    const sz = SAFE_ZONES[i];
    const dx = x - sz.x;
    const dz = z - sz.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) {
      minDistSq = dSq;
      closest = sz;
    }
  }
  return closest;
}

