/**
 * WORLD_DATA - Single Source of Truth for Chronicles of Eldoria
 * Batas Dunia Samudra Kepulauan Penuh: X: [-2900, 1750], Z: [-1400, 1600] (Skala 4650 x 3000 Unit)
 *
 * Mengontrol secara mutlak:
 * 1. Definisi Bioma & Garis Pantai Benua Utama 360° Lautan + 6 Kepulauan Baru (getBiomeAt, isMainContinentLand)
 * 2. Elevasi Medan 3D (getProceduralContinentHeight)
 * 3. Alur 4 Cabang Sungai Benua Utama + Sungai Benua Barat Daya (RIVER_SPLINES)
 * 4. Jaringan Jalan Raya & Jembatan (ROAD_SPLINES & BRIDGE_CONFIGS)
 * 5. Landmark & Wilayah Interaktif (WORLD_LANDMARKS)
 * 6. Proyeksi Peta 2D (worldToMapPercent, mapPercentToWorld)
 */

import {
  ISLAND_ANCHORS,
  WORLD_LAYOUT_CONFIG,
  WorldLandmarkLayout,
  WorldBridgeLayout,
} from './worldLayoutConfig';
export { WORLD_LAYOUT_CONFIG };

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WORLD_BOUNDS: WorldBounds = {
  minX: -2900,
  maxX: 1750,
  minZ: -1400,
  maxZ: 1600,
};

export const WORLD_WIDTH = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX; // 4650
export const WORLD_HEIGHT = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ; // 3000

export type BiomeType =
  | 'ocean'
  | 'volcano'
  | 'snow'
  | 'desert'
  | 'grassland'
  | 'lake'
  | 'rust_red'
  | 'crag'
  | 'volcanic_ash';

export interface BiomeInfo {
  id: BiomeType;
  name: string;
  nameId: string;
  colorHex: string;
  colorRgb: [number, number, number];
}

export const BIOMES: Record<BiomeType, BiomeInfo> = {
  ocean: {
    id: 'ocean',
    name: 'Azure Ocean',
    nameId: 'Samudra Dawmer & Dalger',
    colorHex: '#0284c7',
    colorRgb: [2, 132, 199],
  },
  volcano: {
    id: 'volcano',
    name: 'Dragonfang Volcano Island',
    nameId: 'Pulau Kaldera Sarang Naga',
    colorHex: '#dc2626',
    colorRgb: [220, 38, 38],
  },
  snow: {
    id: 'snow',
    name: 'Ancient Titan Snow & Pale Bastion',
    nameId: 'Salju Kuno & Pantai Pucat',
    colorHex: '#e2e8f0',
    colorRgb: [226, 232, 240],
  },
  lake: {
    id: 'lake',
    name: 'Titan Glacial Lake',
    nameId: 'Danau Air Tawar Titan',
    colorHex: '#38bdf8',
    colorRgb: [56, 189, 248],
  },
  desert: {
    id: 'desert',
    name: 'Solaria Golden Desert',
    nameId: 'Gurun Pasir Emas Solaria',
    colorHex: '#eab308',
    colorRgb: [234, 179, 8],
  },
  rust_red: {
    id: 'rust_red',
    name: 'Lamanglo Rust Highlands',
    nameId: 'Tanah Merah Karat Lamanglo',
    colorHex: '#b4532a',
    colorRgb: [180, 83, 42],
  },
  crag: {
    id: 'crag',
    name: 'Rocky Crag Peaks',
    nameId: 'Pegunungan Batu Kelabu',
    colorHex: '#6b6761',
    colorRgb: [107, 103, 97],
  },
  volcanic_ash: {
    id: 'volcanic_ash',
    name: 'Dark Volcanic Apron',
    nameId: 'Dataran Vulkanik Gelap',
    colorHex: '#4b3832',
    colorRgb: [75, 56, 50],
  },
  grassland: {
    id: 'grassland',
    name: 'Eldoria Central Grasslands',
    nameId: 'Padang Rumput Eldoria',
    colorHex: '#559e48',
    colorRgb: [85, 158, 72],
  },
};

/**
 * Bentuk Garis Pantai Polar Organik Benua Utama Eldoria.
 * Pusat: (X: 0, Z: -320). Dikelilingi lautan luas 360°.
 * Menghasilkan teluk melengkung dalam & tanjung/semenanjung runcing alami.
 */
export const SEA_BED_HEIGHT = -6.0;

/**
 * Fast O(1) bounding check to detect deep ocean waters far from any landmass.
 * Skips all expensive Domain-Warped FBM noise, spline evaluation, and road checks.
 */
export function isFarOcean(x: number, z: number): boolean {
  // 1. Fast check for main continent (center [0, -320], max radius 1250 mencakup ekspansi gurun barat)
  const cdx = x;
  const cdz = z - (-320);
  if (cdx * cdx + cdz * cdz <= 1562500) {
    return false;
  }

  // 2. Relocated Southern Islands (via ISLAND_ANCHORS Single Source of Truth)
  const cal = ISLAND_ANCHORS.caldera;
  const ddx = x - cal.x;
  const ddz = z - cal.z;
  if (ddx * ddx + ddz * ddz <= 255 * 255) {
    return false;
  }

  const lh = ISLAND_ANCHORS.lighthouse_island;
  const lhx = x - lh.x;
  const lhz = z - lh.z;
  if (lhx * lhx + lhz * lhz <= 85 * 85) {
    return false;
  }

  const pir = ISLAND_ANCHORS.pirate_island;
  const pix = x - pir.x;
  const piz = z - pir.z;
  if (pix * pix + piz * piz <= 95 * 95) {
    return false;
  }

  const reef = ISLAND_ANCHORS.rocky_reef_island;
  const rrx = x - reef.x;
  const rrz = z - reef.z;
  if (rrx * rrx + rrz * rrz <= 85 * 85) {
    return false;
  }

  // 3. Six New Island Continents / Outposts
  const swc = ISLAND_ANCHORS.sw_continent;
  if ((x - swc.x) ** 2 + (z - swc.z) ** 2 <= 830 * 830) return false;

  const fk = ISLAND_ANCHORS.fortund_keep;
  if ((x - fk.x) ** 2 + (z - fk.z) ** 2 <= 470 * 470) return false;

  const lam = ISLAND_ANCHORS.lamanglo;
  if ((x - lam.x) ** 2 + (z - lam.z) ** 2 <= 255 * 255) return false;

  const nef = ISLAND_ANCHORS.ne_fortress_island;
  if ((x - nef.x) ** 2 + (z - nef.z) ** 2 <= 430 * 430) return false;

  const dal = ISLAND_ANCHORS.dalger_outpost;
  if ((x - dal.x) ** 2 + (z - dal.z) ** 2 <= 210 * 210) return false;

  const tul = ISLAND_ANCHORS.tulwind_heights;
  if ((x - tul.x) ** 2 + (z - tul.z) ** 2 <= 490 * 490) return false;

  return true;
}

function wrapAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function getContinentCoastRadius(angle: number, x: number, z: number): number {
  let r = 480;

  // 1. Barat Laut: Semenanjung Menjorok Melengkung ke Barat-Utara (Istana Sultan [-540, -540] & Kanyon [-280, -760])
  const nwCape = Math.exp(-Math.pow((angle - (-2.60)) / 0.38, 2)) * 320;

  // 1b. Ekspansi Pedalaman Gurun Barat (-X): memperluas gurun hingga X ~ -1080 agar Kawah Pusaran Solaria [-840, -260] jauh dari pantai (> 90+ unit)
  const westDesertExpansion = Math.exp(-Math.pow(wrapAngleDiff(angle, 3.04) / 0.44, 2)) * 560;

  // 2. Barat Daya: Tanjung Gurun Meruncing ke Laut Selatan (Desa Gurun [-560, -110])
  const swCape = Math.exp(-Math.pow((angle - 2.75) / 0.32, 2)) * 190;

  // 3. Barat Daya: Teluk Melengkung Dalam antara semenanjung gurun dan pelabuhan (angle ~ 2.15, inward delta -220)
  const swDeepBay = Math.exp(-Math.pow((angle - 2.15) / 0.28, 2)) * -220;

  // 4. Selatan: Teluk Pelabuhan Sanctuary Luas & Terbuka (angle ~ 1.54, dilebarkan untuk manuver kapal)
  const sHarbor = Math.exp(-Math.pow((angle - 1.54) / 0.36, 2)) * -185;

  // 5. Tenggara: Semenanjung Benteng Val-Kragor [580, 130] (angle ~ 0.62)
  const seCape = Math.exp(-Math.pow((angle - 0.62) / 0.45, 2)) * 380;

  // 6. Timur: Hubungan Daratan Halus Val-Kragor ke Hutan Kabut (tidak ada teluk cekung tajam yang menenggelamkan daratan timur)
  const eastBay = 0;

  // 7. Timur: Tanjung Hutan Kabut [760, -280] (angle ~ -0.08)
  const eastMistCape = Math.exp(-Math.pow((angle - (-0.08)) / 0.22, 2)) * 330;

  // 8. Timur Laut: Semenanjung Kembar Runcing & Tanjung Kekaisaran Astraea [575, -495]
  const neAstraeaCape = Math.exp(-Math.pow((angle - (-0.33)) / 0.26, 2)) * 310;
  const neSpire1 = Math.exp(-Math.pow((angle - (-0.60)) / 0.17, 2)) * 270;
  const neInlet = Math.exp(-Math.pow((angle - (-0.78)) / 0.12, 2)) * -120;
  const neSpire2 = Math.exp(-Math.pow((angle - (-0.95)) / 0.16, 2)) * 265;

  // 9. Utara: Teluk Cekung halus antara Timur Laut dan Pegunungan Titan (angle ~ -1.14)
  const northBay = Math.exp(-Math.pow((angle - (-1.14)) / 0.16, 2)) * -55;

  // 10. Utara: Pesisir Pegunungan Salju Titan Lebar Barat Laut & Timur Laut
  const northTitan = Math.exp(-Math.pow((angle - (-1.54)) / 0.60, 2)) * 335;

  // 11. Barat Laut: Teluk Cekung sebelum Tanjung Barat Laut (angle ~ -2.05)
  const nwBay = Math.exp(-Math.pow((angle - (-2.05)) / 0.22, 2)) * -170;

  r += nwCape + westDesertExpansion + swCape + swDeepBay + sHarbor + seCape + eastBay + eastMistCape + neAstraeaCape + neSpire1 + neInlet + neSpire2 + northBay + northTitan + nwBay;

  // Domain-Warped Multi-Octave FBM Noise
  const warpX = Math.sin(x * 0.007 + z * 0.005) * 36 + Math.cos(z * 0.014) * 18;
  const warpZ = Math.cos(x * 0.006 - z * 0.008) * 36 + Math.sin(x * 0.012) * 18;
  const fbm1 = Math.sin((x + warpX) * 0.015 + (z + warpZ) * 0.012) * 28;
  const fbm2 = Math.cos((x - warpX) * 0.030 - (z + warpZ) * 0.026) * 16;
  const fbm3 = Math.sin(x * 0.060 + z * 0.060) * 8;

  return r + fbm1 + fbm2 + fbm3;
}

/**
 * Pemeriksaan apakah titik (x, z) berada di dalam daratan Benua Utama Eldoria.
 */
export function isMainContinentLand(x: number, z: number): boolean {
  // Teluk Pelabuhan Sanctuary terbuka & landai ke selatan (bebas tebing curam di belakang dermaga)
  if (x > -72 && x < 80 && z > 18 && z < 170) {
    const bayCurveZ = 18 + Math.pow((x - 20) / 58, 2) * 18;
    if (z > bayCurveZ) {
      return false;
    }
  }

  // Guaranteed continent land around all expanded capitals, fortresses, palaces & eastern landmarks
  if (
    Math.hypot(x - 580, z - 130) < 155 ||
    Math.hypot(x - 600, z - -50) < 150 ||
    Math.hypot(x - 575, z - -495) < 165 ||
    Math.hypot(x - -540, z - -505) < 145
  ) {
    return true;
  }

  const dx = x;
  const dz = z - (-320);
  const distSq = dx * dx + dz * dz;
  if (distSq > 1562500) return false; // > 1250 units: definitely ocean
  if (distSq < 90000) return true;    // < 300 units: definitely continent core
  const dist = Math.sqrt(distSq);
  const angle = Math.atan2(dz, dx);
  const coastR = getContinentCoastRadius(angle, x, z);
  return dist < coastR;
}

/**
 * Faktor salju organik domain-warped (0..1) mengikuti lekukan punggungan pegunungan utara.
 * - Diperluas ke Barat Laut & Timur Laut dengan transisi noise-warped organik.
 * - Memberi pemisahan lembah bebas salju >= 55 unit dari dinding luar Colosseum Titan [205, -518].
 */
export function getSnowWeight(x: number, z: number): number {
  if (!isMainContinentLand(x, z)) return 0;

  const wX = x + Math.sin(z * 0.011 + x * 0.005) * 44 + Math.cos(z * 0.024 - x * 0.008) * 18;
  const wZ = z + Math.sin(x * 0.015 + z * 0.007) * 28 + Math.cos(x * 0.031 - z * 0.012) * 14;

  const dxNorm = Math.abs(wX - 10) / 365;
  if (dxNorm >= 1.08) return 0;

  // Batas selatan melengkung organik utara Colosseum Titan [205, -518]
  const southArch = -658 + 26 * Math.cos((wX - 10) * 0.0052) - 34 * dxNorm * dxNorm;
  const zMargin = southArch - wZ;
  const xMargin = (1.0 - dxNorm) * 290;

  // Jaga lembah penyangga >= 55+ unit dari dinding terluar Colosseum Titan (radius ~68 -> min 134 unit dari pusat)
  const distTitan = Math.hypot(x - 205, z - -518);
  const titanClearance = (distTitan - 134) * 1.45;

  const signedDist = Math.min(zMargin, xMargin, titanClearance);
  if (signedDist <= 0) return 0;
  return smoothstepBlend(0, 62, signedDist);
}

export function isSnowBiome(x: number, z: number): boolean {
  return getSnowWeight(x, z) >= 0.45;
}

/**
 * Faktor gradasi bioma Gurun Solaria kontinu (0.0 padang rumput -> 1.0 gurun pasir emas).
 * Digunakan untuk gradasi mulus permukaan jalan Desa Utama <-> Gurun Solaria.
 */
export function getDesertFactor(x: number, z: number): number {
  if (z >= 210 || getSnowWeight(x, z) > 0.35) return 0;
  const wave = Math.sin(z * 0.006) * 110 + Math.cos(z * 0.015) * 35;
  const warp = Math.sin(x * 0.01 + z * 0.012) * 45;
  const signedDesertDist = -240 - (x + wave + warp);
  return smoothstepBlend(-72, 48, signedDesertDist);
}

/**
 * Validator Bioma Gurun Solaria:
 * Organik, bergelombang sinusoidal + noise alami, memisahkan daratan pasir di Barat dari daratan hijau di Timur.
 */
export function isDesertBiome(x: number, z: number): boolean {
  if (!isMainContinentLand(x, z)) return false;
  // Dilarang mengklaim wilayah pegunungan salju utara
  if (getSnowWeight(x, z) > 0.22) return false;
  // Perbatasan digeser ke Barat sebesar ~80 unit (dari -160 menjadi -240)
  const wave = Math.sin(z * 0.006) * 110 + Math.cos(z * 0.015) * 35;
  const warp = Math.sin(x * 0.01 + z * 0.012) * 45;
  // 100% seluruh daratan benua di barat perbatasan ini (sampai pesisir barat daya) adalah Gurun Solaria
  return (x + wave + warp < -240) && (z < 180);
}

/**
 * 1. FUNGSI PENENTU BIOME (getBiomeAt)
 * 100% Organik, Benua Utama dikelilingi lautan 360°, Gurun Solaria di sisi Barat!
 */
export type NewArchipelagoId =
  | 'sw_continent'
  | 'fortund_keep'
  | 'lamanglo'
  | 'ne_fortress_island'
  | 'dalger_outpost'
  | 'tulwind_heights';

function smin(a: number, b: number, k = 38): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function sdCap(px: number, pz: number, ax: number, az: number, bx: number, bz: number, r: number): number {
  const pax = px - ax;
  const paz = pz - az;
  const bax = bx - ax;
  const baz = bz - az;
  const denom = bax * bax + baz * baz;
  const h = denom > 0 ? Math.max(0, Math.min(1, (pax * bax + paz * baz) / denom)) : 0;
  return Math.hypot(pax - bax * h, paz - baz * h) - r;
}

function coastWobble(x: number, z: number, amp = 20): number {
  return (
    Math.sin(x * 0.017 + z * 0.013) * amp +
    Math.cos(x * 0.031 - z * 0.024) * (amp * 0.45)
  );
}

/** Benua Barat Daya signed coastline distance (<0 = daratan, 0 = garis pantai, >0 = laut). */
export function getSwContinentSD(x: number, z: number): number {
  const swc = ISLAND_ANCHORS.sw_continent;
  if (Math.abs(x - swc.x) > 840 || Math.abs(z - swc.z) > 840) return 999;
  const dDrevon = sdCap(x, z, -2200, -110, -1930, -45, 148);
  const dSpine = sdCap(x, z, -2175, 55, -2140, 580, 260);
  const dFeeders = sdCap(x, z, -1990, 240, -1790, 320, 128);
  const dElemrone = sdCap(x, z, -2470, 560, -2420, 810, 182);
  const dElemIsle = Math.hypot(x - -2590, z - 945) - 68;
  const dCobblers = sdCap(x, z, -2120, 740, -2035, 1055, 162);

  let d = smin(dDrevon, dSpine, 48);
  d = smin(d, dFeeders, 44);
  d = smin(d, dElemrone, 52);
  d = smin(d, dCobblers, 46);
  d = Math.min(d, dElemIsle);

  // Teluk alami NE (antara Drevon Walls dan Feeders Inn) & cekungan SE/Barat
  const bayNE = Math.hypot(x - -1865, z - 85) - 140;
  const bayW = Math.hypot(x - -2525, z - 245) - 135;
  const baySE = Math.hypot(x - -1795, z - 680) - 155;
  d = Math.max(d, -bayNE, -bayW, -baySE);

  return d + coastWobble(x, z, 20);
}

export function getFortundKeepSD(x: number, z: number): number {
  const fk = ISLAND_ANCHORS.fortund_keep;
  if (Math.abs(x - fk.x) > 480 || Math.abs(z - fk.z) > 480) return 999;
  const dWest = sdCap(x, z, -2450, -900, -2420, -690, 142);
  const dNwSpit = sdCap(x, z, -2455, -965, -2585, -1180, 76);
  const dKeepNorth = sdCap(x, z, -2310, -1040, -1975, -1010, 138);
  const dEastHill = sdCap(x, z, -2035, -860, -1990, -745, 120);

  let d = smin(dWest, dNwSpit, 34);
  d = smin(d, dKeepNorth, 42);
  d = smin(d, dEastHill, 38);

  // Teluk pelabuhan terlindung di sisi selatan (-2230, -650)
  const baySouth = Math.hypot(x - -2230, z - -645) - 138;
  d = Math.max(d, -baySouth);
  return d + coastWobble(x, z, 15);
}

export function getLamangloSD(x: number, z: number): number {
  const lam = ISLAND_ANCHORS.lamanglo;
  if (Math.abs(x - lam.x) > 260 || Math.abs(z - lam.z) > 260) return 999;
  const dPlateau = sdCap(x, z, -1010, -1135, -885, -1110, 102);
  const dTail = sdCap(x, z, -1025, -1060, -1145, -950, 52);
  let d = smin(dPlateau, dTail, 24);
  const coveSE = Math.hypot(x - -905, z - -990) - 42;
  d = Math.max(d, -coveSE);
  return d + coastWobble(x, z, 11);
}

export function getNEFortressSD(x: number, z: number): number {
  const nef = ISLAND_ANCHORS.ne_fortress_island;
  if (Math.abs(x - nef.x) > 430 || Math.abs(z - nef.z) > 430) return 999;
  const dNorth = sdCap(x, z, 1410, -1195, 1315, -955, 76);
  const dBastion = sdCap(x, z, 1315, -955, 1335, -750, 114);
  const dSouth = sdCap(x, z, 1325, -735, 1410, -590, 92);
  let d = smin(dNorth, dBastion, 32);
  d = smin(d, dSouth, 34);
  const baySW = Math.hypot(x - 1218, z - -625) - 72;
  d = Math.max(d, -baySW);
  return d + coastWobble(x, z, 14);
}

export function getDalgerOutpostSD(x: number, z: number): number {
  const dal = ISLAND_ANCHORS.dalger_outpost;
  if (Math.abs(x - dal.x) > 215 || Math.abs(z - dal.z) > 215) return 999;
  const dMain = sdCap(x, z, 1295, 12, 1405, 65, 80);
  const dNorthCrag = Math.hypot(x - 1405, z - -42) - 44;
  const dSouthCrag = Math.hypot(x - 1315, z - 122) - 38;
  let d = smin(dMain, dNorthCrag, 20);
  d = smin(d, dSouthCrag, 18);
  const bayWest = Math.hypot(x - 1205, z - 35) - 52;
  d = Math.max(d, -bayWest);
  return d + coastWobble(x, z, 10);
}

export function getTulwindHeightsSD(x: number, z: number): number {
  const tul = ISLAND_ANCHORS.tulwind_heights;
  if (Math.abs(x - tul.x) > 495 || Math.abs(z - tul.z) > 495) return 999;
  const dMain = sdCap(x, z, 790, 690, 1025, 1025, 198);
  const dWestArm = sdCap(x, z, 745, 825, 535, 795, 74);
  const dSwFlank = sdCap(x, z, 735, 925, 665, 1075, 102);
  const dSeVolcanic = sdCap(x, z, 865, 1105, 1145, 1135, 118);

  let d = smin(dMain, dWestArm, 36);
  d = smin(d, dSwFlank, 38);
  d = smin(d, dSeVolcanic, 42);

  // Teluk selatan / laguna cekung di tengah selatan Tulwind Heights
  const lagoonSouth = Math.hypot(x - 900, z - 1005) - 66;
  const bayNW = Math.hypot(x - 595, z - 710) - 58;
  d = Math.max(d, -lagoonSouth, -bayNW);
  return d + coastWobble(x, z, 18);
}

/** Sungai kecil organik di tengah Benua Barat Daya bermuara ke Teluk Feeders Inn. */
export function getSwContinentRiverDist(x: number, z: number): number {
  if (x > -1650 || x < -2500 || z < -50 || z > 520) return 999;
  let minD = 999;
  const pts: [number, number][] = [
    [-2260, 185],
    [-2165, 250],
    [-2055, 245],
    [-1970, 165],
    [-1915, 105],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

/** Mengembalikan true untuk seluruh bioma daratan kering (Benua Utama maupun kepulauan). */
export function isDryLandBiome(biome: BiomeType): boolean {
  return biome !== 'ocean' && biome !== 'lake';
}

/** Mengecek cepat apakah koordinat berada di daratan mana saja (Benua Utama atau Kepulauan). */
export function isAnyLandmass(x: number, z: number): boolean {
  if (isFarOcean(x, z)) return false;
  return isDryLandBiome(getBiomeAt(x, z));
}

/**
 * 1. FUNGSI PENENTU BIOME (getBiomeAt)
 * 100% Organik, Benua Utama dikelilingi lautan 360°, + 4 Kepulauan Selatan + 6 Wilayah Baru.
 */
export function getBiomeAt(x: number, z: number): BiomeType {
  // Fast ocean check: skip all checks if point is in far ocean
  if (isFarOcean(x, z)) {
    return 'ocean';
  }

  // A. Gugusan 3 Pulau Vulkanik Kaldera Naga di Laut Selatan (relokasi atomik via ISLAND_ANCHORS)
  const cal = ISLAND_ANCHORS.caldera;
  const distDragonMain = Math.hypot(x - cal.x, z - cal.z);
  const distDragonSW = Math.hypot(x - (-138 + cal.dx), z - (892 + cal.dz));
  const distDragonNW = Math.hypot(x - (-128 + cal.dx), z - (772 + cal.dz));
  if (distDragonMain < 148 || distDragonSW < 55 || distDragonNW < 50) {
    return 'volcano';
  }

  // B. Kepulauan Perantara di Selatan & Barat (Archipelago, via ISLAND_ANCHORS)
  const lh = ISLAND_ANCHORS.lighthouse_island;
  if (Math.hypot(x - lh.x, z - lh.z) < 58) {
    return 'grassland';
  }
  const pir = ISLAND_ANCHORS.pirate_island;
  if (Math.hypot(x - pir.x, z - pir.z) < 70) {
    return 'grassland';
  }
  const reef = ISLAND_ANCHORS.rocky_reef_island;
  if (Math.hypot(x - reef.x, z - reef.z) < 65) {
    return 'crag';
  }

  // B2. 6 Wilayah Kepulauan / Benua Baru
  if (getSwContinentSD(x, z) < 0) {
    if (getSwContinentRiverDist(x, z) < 8.5) return 'lake';
    // Puncak batu karang di utara Drevon Walls
    if (z < -110 && x > -2160 && x < -1940) return 'crag';
    return 'grassland';
  }

  if (getFortundKeepSD(x, z) < 0) {
    // Punggungan batu merah & tebing benteng di sisi utara-timur Fortund Keep
    if (z < -945 && x > -2290) return 'rust_red';
    if (x > -2050 && z < -820) return 'crag';
    return 'grassland';
  }

  if (getLamangloSD(x, z) < 0) {
    // Dataran merah karat di sisi utama timurlaut, ekor hijau kecoklatan di barat daya
    if (x + z * 0.45 > -1545) return 'rust_red';
    return 'grassland';
  }

  if (getNEFortressSD(x, z) < 0) {
    // Pantai pucat bersalju di sisi selatan, benteng & punggungan hijau-batu di tengah-utara
    if (z > -690 && x > 1295) return 'snow';
    if (z < -970 || Math.hypot(x - 1330, z - -820) < 62) return 'crag';
    return 'grassland';
  }

  if (getDalgerOutpostSD(x, z) < 0) {
    if (Math.hypot(x - 1395, z - -35) < 48 || Math.hypot(x - 1385, z - 60) < 42) return 'crag';
    return 'grassland';
  }

  if (getTulwindHeightsSD(x, z) < 0) {
    // Dataran vulkanik gelap di sisi tenggara Tulwind Heights
    if (z > 1035 && x > 820) return 'volcanic_ash';
    return 'crag';
  }

  // C. Samudra & Laut Lepas 360° yang mengelilingi Benua Utama
  if (!isMainContinentLand(x, z)) {
    return 'ocean';
  }

  // D. Danau Air Tawar Titan Kuno di Bagian Utara-Tengah [60, -820]
  if (Math.hypot(x - 60, z - -820) < 55) {
    return 'lake';
  }

  // E. Pegunungan Salju Utara di Sekitar Danau Titan (Organik & domain-warped)
  if (getSnowWeight(x, z) >= 0.45) {
    return 'snow';
  }

  // F. Bioma Gurun Emas Solaria di Sisi Barat (Kiri) Benua Utama (100% Pasir Emas tanpa Hijau Nyempil)
  if (isDesertBiome(x, z)) {
    return 'desert';
  }

  // G. Padang Rumput Hijau Eldoria (Sisi Tengah, Timur, dan Selatan Benua)
  return 'grassland';
}

/**
 * 2. SISTEM 4 CABANG SUNGAI BERKELOK (RIVER_SPLINES)
 * Mengalir berkelok alami dari Danau Titan Kuno ke Samudra Selatan, Estuari Timur, dan Teluk Barat Daya tanpa ujung buntu.
 */
export interface RiverSplineDef {
  id: string;
  name: string;
  points: [number, number][];
}

export const RIVER_NW_BRANCH: [number, number][] = [
  [60, -766],   // Tepi bibir saluran keluar selatan Danau Titan Kuno (0% menembus tengah danau)
  [44, -732],
  [15, -645],
  [46, -545],   // Berkelok lembut menjauhi barat Colosseum Titan [205, -518]
  [-10, -440],
  [-45, -335],
  [-15, -225],
  [25, -110],   // Titik Temu Tengah (Confluence)
];

export const RIVER_DESERT_BRANCH: [number, number][] = [
  [25, -110],   // Titik Temu Tengah
  [-50, -140],
  [-120, -170], // Lokasi Jembatan 1 Penyeberangan Gurun Solaria
  [-200, -208],
  [-268, -220], // Mengalir membelok ke selatan gurun
  [-310, -175],
  [-295, -105],
  [-265, -45],
  [-245, -5],
  [-230, 32],   // Tembus garis pantai bermuara ke Teluk Dalam Barat Daya (+30u ke laut dalam)
];

export const RIVER_EAST_BRANCH: [number, number][] = [
  [25, -110],   // Titik Temu Tengah
  [85, -142],
  [155, -162],
  [200, -168],  // Lokasi Jembatan 3 Menara Sihir Timur
  [290, -182],
  [380, -190],  // Lokasi Jembatan 4 Benteng Val-Kragor
  [465, -222],
  [555, -275],  // Mengalir di antara Ibukota Astraea [575,-495] dan Hutan Kabut [668,-265]
  [635, -345],
  [725, -395],
  [835, -395],
  [948, -360],  // Tembus garis pantai bermuara jauh ke Pesisir Laut Timur (+35u)
];

export const RIVER_SOUTH_BRANCH: [number, number][] = [
  [25, -110],   // Titik Temu Tengah (Confluence)
  [72, -92],
  [95, -60],    // Lokasi Jembatan 2 Poros Timur Astraea
  [92, -25],
  [84, 15],
  [74, 65],
  [68, 102],    // Tembus garis pantai bermuara ke perairan laut dalam selatan (+35u)
];

export const RIVER_SPLINES: RiverSplineDef[] = [
  { id: 'river_nw', name: 'Sungai Titan Hulu', points: RIVER_NW_BRANCH },
  { id: 'river_desert', name: 'Sungai Gurun Barat', points: RIVER_DESERT_BRANCH },
  { id: 'river_east', name: 'Sungai Kerajaan Timur', points: RIVER_EAST_BRANCH },
  { id: 'river_south', name: 'Sungai Hilir Muara', points: RIVER_SOUTH_BRANCH },
];

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function getDistanceToRiver(px: number, pz: number): number {
  let minDist = Infinity;
  for (const branch of RIVER_SPLINES) {
    const pts = branch.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

export function isRiverZone(px: number, pz: number, margin = 8.5): boolean {
  return getDistanceToRiver(px, pz) < margin;
}

export const WATER_LEVEL = -0.25;

/**
 * Validator ketat penempatan objek darat:
 * Memastikan koordinat bukan di zona laut, bukan di palung sungai/danau, dan berada aman di atas permukaan air.
 */
export function isStrictLandForProps(
  x: number,
  z: number,
  getHeight?: (x: number, z: number) => number
): boolean {
  if (isFarOcean(x, z)) return false;
  const biome = getBiomeAt(x, z);
  if (!isDryLandBiome(biome)) return false;
  if (isRiverZone(x, z, 12.0)) return false;
  if (getSwContinentRiverDist(x, z) < 11.5) return false;
  // Perairan Danau Titan Kuno [60, -820]
  if (Math.hypot(x - 60, z - -820) < 58) return false;
  const h = getHeight ? getHeight(x, z) : getProceduralContinentHeight(x, z);
  return h >= WATER_LEVEL + 0.85; // h >= 0.60
}

/**
 * 3. JARINGAN JALAN RAYA & JEMBATAN (ROAD_SPLINES & BRIDGE_CONFIGS)
 * Menghubungkan seluruh lokasi baru di Benua Utama dengan rapi dan logis.
 */
export interface RoadSplineDef {
  id: string;
  name: string;
  width: number;
  points: [number, number][];
}

export const ROAD_SPLINES: RoadSplineDef[] = [
  // 1. POROS SELATAN: Desa Utama [20, -60] -> Pelabuhan Sanctuary [20, 18]
  {
    id: 'road_village_harbor',
    name: 'Jalan Poros Selatan: Desa - Pelabuhan',
    width: 6.8,
    points: [
      [20, -60],   // Alun-Alun Air Mancur Desa Utama
      [20, -40],
      [20, -20],
      [20, 0],
      [20, 18],    // Tersambung 100% ke boardwalk pangkal Dermaga Pelabuhan
    ],
  },

  // 2A. POROS TIMUR BAGIAN BARAT: Desa Utama [20, -60] -> Jembatan [95, -60] -> Jembatan [200, -168] -> Jalan Lingkar Mage Tower [247, -237]
  {
    id: 'road_village_astraea',
    name: 'Jalan Poros Timur: Desa - Lingkar Mage Tower',
    width: 7.4,
    points: [
      [20, -60],   // Gerbang Timur Desa Utama
      [76, -60],   // Pangkal Barat Jembatan Poros Timur
      [114, -60],  // Pangkal Timur Jembatan Poros Timur
      [165, -108],
      [200, -148], // Pangkal Selatan Jembatan Menara Sihir Timur
      [200, -188], // Pangkal Utara Jembatan Menara Sihir Timur
      [226, -218],
      [247, -237], // Tersambung mulus ke sisi Barat Daya Jalan Lingkar Bundaran Sihir (radius 32)
    ],
  },

  // 2B. JALAN LINGKAR BUNDARAN SIHIR MAGE TOWER (Circular Arcane Ring Plaza radius 32 mengitari [270, -260])
  {
    id: 'road_mage_plaza_ring',
    name: 'Jalan Lingkar Bundaran Sihir Mage Tower',
    width: 7.5,
    points: [
      [247, -237], // Barat Daya (Sambungan dari Desa)
      [270, -228], // Selatan (Depan Tangga Gerbang Mage Tower)
      [293, -237], // Tenggara (Persimpangan ke Val-Kragor)
      [302, -260], // Timur
      [293, -283], // Timur Laut (Persimpangan ke Astraea)
      [270, -292], // Utara
      [247, -283], // Barat Laut
      [238, -260], // Barat
      [247, -237], // Tutup lingkaran kembali ke Barat Daya
      [260, -230], // Overlap tangent penutup lingkaran mulus
    ],
  },

  // 2C. POROS TIMUR BAGIAN UTARA: Keluar Bundaran Mage Tower [293, -283] -> Perbukitan -> Gerbang Selatan Ibukota Astraea [575, -410]
  {
    id: 'road_mage_astraea',
    name: 'Jalan Poros Kekaisaran: Lingkar Mage Tower - Ibukota Astraea',
    width: 7.8,
    points: [
      [293, -283], // Persimpangan Timur Laut Bundaran Mage Tower
      [355, -320],
      [425, -342],
      [495, -366],
      [554, -392],
      [575, -402],
      [575, -409], // Berhenti Tegak Lurus Tepat di Depan Gerbang Selatan Kota Megah Astraea [575, -495]
    ],
  },

  // 3. POROS TENGGARA: Keluar Bundaran Mage Tower [293, -237] -> Jembatan [380, -190] -> Puing Kastil [535, -45] -> Gerbang Utara Val-Kragor [580, 72]
  {
    id: 'road_mage_valkragor',
    name: 'Jalan Poros Tenggara: Mage Tower - Puing Kastil - Val-Kragor',
    width: 7.2,
    points: [
      [293, -237], // Persimpangan Tenggara Bundaran Mage Tower (bebas badan menara!)
      [355, -222],
      [380, -210], // Pangkal Utara Jembatan Val-Kragor
      [380, -170], // Pangkal Selatan Jembatan Val-Kragor
      [440, -125],
      [535, -45],  // Halaman Depan Puing Kastil Terbengkalai
      [562, 22],
      [580, 72],   // Berhenti Tegak Lurus di Depan Gerbang Besi Utara Benteng Val-Kragor (Z=75)
    ],
  },

  // 4. CABANG HUTAN KABUT: Puing Kastil [535, -45] -> Lembah Lumut [580, -120] -> Hutan Kabut Pedalaman [668, -265]
  {
    id: 'road_puing_mist_forest',
    name: 'Jalan Setapak Puing Kastil - Hutan Kabut',
    width: 5.4,
    points: [
      [535, -45],  // Halaman Depan Puing Kastil
      [560, -80],
      [580, -120], // Lembah Batu Lumut Kering
      [626, -192],
      [668, -265], // Glade Pedalaman Hutan Kabut Eldoria (>= 45+ unit dari pesisir)
    ],
  },

  // 5. POROS BARAT: Desa Utama [20, -60] -> Jembatan 1 [-120, -170] -> Mengitari Tepi Kering Oase -> Desa Gurun [-540, -420]
  {
    id: 'road_plains_desert',
    name: 'Jalan Poros Kafilah: Desa Utama - Oase - Desa Gurun Solaria',
    width: 7.6,
    points: [
      [20, -60],        // Gerbang Barat Desa Utama
      [-40, -100],
      [-129.5, -149.5], // Pangkal Selatan Jembatan Gurun Solaria (tegak lurus sungai)
      [-110.5, -190.5], // Pangkal Utara Jembatan Gurun Solaria (tegak lurus sungai)
      [-220, -245],     // Mengitari sisi utara Sungai Gurun Barat (0% menyentuh air)
      [-310, -295],     // Jalur Kafilah Barat
      [-375, -312],     // Mengitari tepi kering timur laut Oase [-420, -350]
      [-428, -312],     // Utaranya Oase (0% menembus kolam air oase)
      [-482, -352],     // Mengitari tepi barat Oase menuju Bazaar
      [-540, -420],     // Alun-Alun Desa Gurun Solaria
    ],
  },

  // 6. POROS UTARA GURUN: Desa Gurun [-540, -420] -> Berhenti di Depan Gerbang Kota Kerajaan Gurun [-540, -434]
  {
    id: 'road_desert_north',
    name: 'Jalan Kafilah Pasir Emas: Desa Gurun - Gerbang Kota & Istana Sultan',
    width: 7.0,
    points: [
      [-540, -420], // Desa Gurun Solaria
      [-540, -428], // Sumbu Lurus Pendekatan dari Selatan
      [-540, -434], // Berhenti di Gerbang Plaza Kerajaan Gurun & Kolam Refleksi Istana Sultan
    ],
  },
];

export const ROAD_NETWORK = ROAD_SPLINES;

export function getDistanceToRoad(px: number, pz: number): number {
  let minDist = Infinity;
  for (const road of ROAD_SPLINES) {
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

function getRoadCorridorInfo(px: number, pz: number): { dist: number; width: number } {
  let minDist = Infinity;
  let nearestWidth = 7.2;
  for (const road of ROAD_SPLINES) {
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < minDist) {
        minDist = d;
        nearestWidth = road.width;
      }
    }
  }
  return { dist: minDist, width: nearestWidth };
}

export const getDistanceToNearestRoad = getDistanceToRoad;

export function isPointOnRoad(px: number, pz: number, margin = 2.0): boolean {
  return getDistanceToRoad(px, pz) <= margin;
}

export interface BridgeDef {
  id: string;
  name: string;
  nameId: string;
  x: number;
  z: number;
  y: number;
  rotationY: number;
  length: number;
  width: number;
  type: 'stone' | 'suspension' | 'wood';
}

export const BRIDGE_CONFIGS: BridgeDef[] = Object.values(WORLD_LAYOUT_CONFIG.bridges).map((b) => ({
  id: b.id,
  name: b.name,
  nameId: b.nameId,
  get x() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.x ?? b.x; },
  get y() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.y ?? b.y; },
  get z() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.z ?? b.z; },
  get rotationY() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.rotationY ?? b.rotationY; },
  get length() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.length ?? b.length; },
  get width() { return WORLD_LAYOUT_CONFIG.bridges[b.id]?.width ?? b.width; },
  type: b.type,
}));

/**
 * Memproyeksikan titik dunia (px, pz) ke koordinat lokal jembatan (lx searah bentang, lz searah lebar).
 * Mengingat rotasi Y Three.js memetakan lokal (+lx, +lz) -> (lx cos θ + lz sin θ, -lx sin θ + lz cos θ),
 * inversinya adalah: lx = dx cos θ - dz sin θ, lz = dx sin θ + dz cos θ.
 */
export function worldToBridgeLocal(
  px: number,
  pz: number,
  b: { x: number; z: number; rotationY: number }
): { lx: number; lz: number } {
  const dx = px - b.x;
  const dz = pz - b.z;
  const cos = Math.cos(b.rotationY);
  const sin = Math.sin(b.rotationY);
  return {
    lx: dx * cos - dz * sin,
    lz: dx * sin + dz * cos,
  };
}

export function isPointOnBridgeDeck(px: number, pz: number, margin = 0): boolean {
  for (const b of BRIDGE_CONFIGS) {
    const { lx, lz } = worldToBridgeLocal(px, pz, b);
    const halfLen = b.length * 0.50 + margin;
    const halfWid = b.width * 0.52 + margin;
    if (Math.abs(lx) <= halfLen && Math.abs(lz) <= halfWid) {
      return true;
    }
  }
  return false;
}

/**
 * 4. DAFTAR 14 WILAYAH & LANDMARK INTERAKTIF (WORLD_LANDMARKS)
 * Posisi Presisi 100% Mengikuti Denah Benua Baru
 */
export interface LandmarkDef {
  id: string;
  name: string;
  nameId: string;
  x: number;
  z: number;
  level: number;
  type:
  | 'lake'
  | 'capital'
  | 'canyon'
  | 'pyramid'
  | 'oasis'
  | 'boss'
  | 'palace'
  | 'forest'
  | 'ruins'
  | 'fortress'
  | 'valley'
  | 'village'
  | 'harbor'
  | 'tower';
  icon: string;
  color: string;
  description: string;
  descriptionId: string;
  isBoss?: boolean;
  isSafeZone?: boolean;
  isSubLocation?: boolean;
  waypointId?: string;
  labelPosition?: 'above' | 'below';
}

const RAW_WORLD_LANDMARKS: LandmarkDef[] = [
  {
    id: 'danau_titan',
    name: 'Ancient Titan Lake Valley',
    nameId: 'Lembah Danau Titan Kuno',
    x: 60,
    z: -820,
    level: 6,
    type: 'lake',
    icon: '🏔️',
    color: '#38bdf8',
    description: 'A crystalline glacial mountain lake surrounded by snow-capped peaks in the north-central ranges, headwaters of the Eldorian rivers.',
    descriptionId: 'Danau air tawar purba berair jernih di pegunungan es utara-tengah, hulu utama sungai benua Eldoria.',
    waypointId: 'wp_titan',
    labelPosition: 'above',
  },
  {
    id: 'canyon',
    name: 'Ancient Canyon',
    nameId: 'Kanyon Kuno',
    x: -380,
    z: -640,
    level: 8,
    type: 'canyon',
    icon: '🏜️',
    color: '#ea580c',
    description: 'Towering terracotta canyon cliffs and sandstone chasms in the northern reaches of the desert.',
    descriptionId: 'Tebing bebatuan cadas merah terjal bertingkat dan ngarai jurang sandstone di perbatasan utara gurun.',
    waypointId: 'wp_canyon',
    labelPosition: 'above',
  },
  {
    id: 'sultan_palace',
    name: 'Solaria Desert City & Sultan Palace',
    nameId: 'Kota Gurun & Istana Sultan Solaria',
    x: -540,
    z: -540,
    level: 8,
    type: 'palace',
    icon: '🕌',
    color: '#d97706',
    description: 'The vast golden desert kingdom and white marble domed palace of Sultan Malik with reflecting pools, silk bazaar, and exotic interiors.',
    descriptionId: 'Kota kerajaan padang pasir Solaria (~150x150 unit) lengkap dengan kolam refleksi air, bazar tenda sutra, rumah kubah, serta Istana Sultan Malik yang megah dan dapat dimasuki.',
    waypointId: 'wp_sultan_palace',
    labelPosition: 'above',
  },
  {
    id: 'pyramid',
    name: 'Solaria Golden Pyramid',
    nameId: 'Piramida Emas Solaria',
    x: -360,
    z: -520,
    level: 7,
    type: 'pyramid',
    icon: '🏛️',
    color: '#eab308',
    description: 'Twin ancient golden sandstone pyramids built by the Sun Pharaohs among rolling west dunes.',
    descriptionId: 'Dua monumen piramida emas kuno peninggalan peradaban matahari di bukit pasir gurun barat.',
    waypointId: 'wp_pyramid',
    labelPosition: 'below',
  },
  {
    id: 'kawah_boss',
    name: 'Ancient Titan Colosseum Arena',
    nameId: 'Arena Colosseum Titan Kuno (Lv. 10)',
    x: 205,
    z: -518,
    level: 10,
    type: 'boss',
    icon: '🗿',
    color: '#ea580c',
    description: 'A colossal ancient colosseum ruins arena in the rocky mountain plateau, domain of World Boss Titan Kuno.',
    descriptionId: 'Arena reruntuhan Colosseum Kuno megah berpagar tebing batu di dataran terbuka terisolasi, arena pertempuran World Boss Titan Kuno.',
    isBoss: true,
    waypointId: 'wp_boss_crater',
    labelPosition: 'below',
  },
  {
    id: 'oasis',
    name: 'Hidden Solaria Oasis',
    nameId: 'Oase Solaria',
    x: -420,
    z: -350,
    level: 5,
    type: 'oasis',
    icon: '🌴',
    color: '#14b8a6',
    description: 'A natural freshwater turquoise spring shaded by date palms providing sanctuary in the western desert.',
    descriptionId: 'Kolam mata air tawar pirus jernih dinaungi rumpun pohon palem kurma di tengah daratan gurun barat.',
    isSubLocation: true,
    waypointId: 'wp_oasis',
    labelPosition: 'below',
  },
  {
    id: 'desert_village',
    name: 'Solaria Desert Village & Bazaar',
    nameId: 'Bazar & Desa Gurun Solaria',
    x: -540,
    z: -420,
    level: 7,
    type: 'village',
    icon: '🏘️',
    color: '#f59e0b',
    description: 'The bustling mud-brick merchant crossroads and silk bazaar of Solaria in the western desert.',
    descriptionId: 'Pemukiman rumah tanah liat dan pasar kafilah sutra & rempah di tengah gurun barat.',
    isSafeZone: true,
    isSubLocation: true,
    waypointId: 'wp_solaria_village',
    labelPosition: 'below',
  },
  {
    id: 'desert_sandworm',
    name: 'Solaria Whirlwind Crater',
    nameId: 'Kawah Pusaran Solaria (Jarrus)',
    x: -840,
    z: -260,
    level: 10,
    type: 'boss',
    icon: '🪱',
    color: '#ea580c',
    description: 'A vast sunken desert crater surrounded by high dunes and colossal ancient ribs in deep western Solaria, lair of World Boss Jarrus.',
    descriptionId: 'Cekungan kawah pasir raksasa berbukit pasir tinggi dan kerangka fosil raksasa di pedalaman gurun barat, sarang World Boss Jarrus Sang Cacing Purba.',
    isBoss: true,
    waypointId: 'wp_sandworm',
    labelPosition: 'above',
  },
  {
    id: 'astraea',
    name: 'Imperial Capital Astraea & Sun Palace',
    nameId: 'Ibukota Kerajaan Emas Astraea & Istana Kaisar',
    x: 575,
    z: -495,
    level: 5,
    type: 'capital',
    icon: '👑',
    color: '#fbbf24',
    description: 'The monumental 170x170 golden imperial city of Emperor Aurelius with Grand Plaza, medieval districts, market tavern, and twin-balcony Sun Palace.',
    descriptionId: 'Kota benteng medieval raksasa (~170x170 unit) dengan Alun-Alun Utama marmer, distrik pasar & tavern, serta Istana Kaisar 2x lebih megah lengkap dengan aula tahta & balkon Lantai 2.',
    isSafeZone: true,
    waypointId: 'wp_astraea',
    labelPosition: 'above',
  },
  {
    id: 'mage_tower',
    name: 'Thunderpeak Mage Tower',
    nameId: 'Mage Tower Puncak Halilintar',
    x: 270,
    z: -260,
    level: 4,
    type: 'tower',
    icon: '⚡',
    color: '#8b5cf6',
    description: 'Colossal arcane spire circled by a smooth ring plaza, outdoor spell training grounds, and a 4-floor multi-zone magical interior.',
    descriptionId: 'Menara penyihir raksasa di tengah bundaran Jalan Lingkar Sihir dengan area pelatihan sihir outdoor serta interior 4 zona bertingkat (Basement, Perpustakaan, Lab Latihan, & Observatorium).',
    waypointId: 'wp_thunderpeak',
    labelPosition: 'below',
  },
  {
    id: 'abandoned_castle',
    name: 'Abandoned Castle Ruins',
    nameId: 'Puing Kastil Terbengkalai',
    x: 580,
    z: -60,
    level: 4,
    type: 'ruins',
    icon: '🏰',
    color: '#64748b',
    description: 'Weathered fortress battlements, broken watchtowers, and collapsed slate pillars from an ancient war.',
    descriptionId: 'Reruntuhan tembok benteng masa lalu, menara patah berlumut, dan pilar batu roboh.',
    waypointId: 'wp_abandoned_castle',
    labelPosition: 'below',
  },
  {
    id: 'valkragor',
    name: 'Fortress Village Val-Kragor',
    nameId: 'Desa Benteng Val-Kragor',
    x: 580,
    z: 130,
    level: 3,
    type: 'fortress',
    icon: '🛡️',
    color: '#3b82f6',
    description: 'A vast 110x110 fortified highland stronghold with 4 integrated corner watchtowers, barracks, combat yard, command hall, and forge interior.',
    descriptionId: 'Desa benteng megah seluas ~110x110 unit dengan 4 menara sudut menyatu tembok, barak prajurit, lapangan latihan, rumah warga, Aula Komandan, & Bengkel Tempa yang bisa dimasuki.',
    waypointId: 'wp_valkragor',
    labelPosition: 'below',
  },
  {
    id: 'mist_forest',
    name: 'Eldoria Mist Forest',
    nameId: 'Hutan Kabut Eldoria',
    x: 760,
    z: -280,
    level: 5,
    type: 'forest',
    icon: '🌲',
    color: '#15803d',
    description: 'Ancient dark spruce and oak wilderness draped in thick atmospheric low ground mist on the eastern cape.',
    descriptionId: 'Hutan pinus & oak raksasa lebat yang senantiasa diselimuti kabut misterius di semenanjung timur.',
    waypointId: 'wp_mist_forest',
    labelPosition: 'above',
  },
  {
    id: 'moss_valley',
    name: 'Moss Rock Valley',
    nameId: 'Lembah Batu Lumut',
    x: 580,
    z: -120,
    level: 5,
    type: 'valley',
    icon: '🪨',
    color: '#65a30d',
    description: 'A serene secluded valley enclosed by smooth green cliffs, home to giant ancient mossy megaliths.',
    descriptionId: 'Lembah hijau terisolasi di timur, dipagari tebing hijau halus, penuh batu megalit berlumut.',
    waypointId: 'wp_moss_valley',
    labelPosition: 'below',
  },
  {
    id: 'village',
    name: 'Sanctuary Village & Central Plains',
    nameId: 'Desa Utama & Padang Rumput Eldoria',
    x: 20,
    z: -60,
    level: 1,
    type: 'village',
    icon: '🏡',
    color: '#65a30d',
    description: 'The peaceful starting settlement of adventurers on the lush southern plains with wooden houses and windmills.',
    descriptionId: 'Pemukiman sentral awal para petualang di padang rumput hijau Eldoria.',
    isSafeZone: true,
    waypointId: 'wp_village',
    labelPosition: 'above',
  },
  {
    id: 'harbor',
    name: 'Sanctuary Harbor',
    nameId: 'Pelabuhan Sanctuary',
    x: 20,
    z: 20,
    level: 1,
    type: 'harbor',
    icon: '⛵',
    color: '#06b6d4',
    description: 'The bustling coastal wooden boardwalk docks where merchant galleons arrive, facing the southern archipelago.',
    descriptionId: 'Dermaga kayu pelabuhan menjorok ke teluk pantai selatan, menghadap langsung ke Pulau Mercusuar dan Kaldera Naga.',
    waypointId: 'wp_harbor',
    labelPosition: 'below',
  },
  {
    id: 'caldera',
    name: 'Dragonfang Caldera Archipelago',
    nameId: 'Kepulauan Kaldera Naga (Lv. 12)',
    x: ISLAND_ANCHORS.caldera.x,
    z: ISLAND_ANCHORS.caldera.z,
    level: 12,
    type: 'boss',
    icon: '🐉',
    color: '#dc2626',
    description: 'A colossal volcanic archipelago across the south sea, lair of World Boss Ancient Dragon Ignis.',
    descriptionId: 'Gugusan 3 pulau vulkanik magma lahar merah di laut selatan jauh, sarang bertarung World Boss Ignis Sang Naga Purba.',
    isBoss: true,
    waypointId: 'wp_dragoncaldera',
    labelPosition: 'below',
  },
  {
    id: 'lighthouse_island',
    name: 'Sailor Reef & Lighthouse Island',
    nameId: 'Pulau Mercusuar & Karang Pelaut',
    x: ISLAND_ANCHORS.lighthouse_island.x,
    z: ISLAND_ANCHORS.lighthouse_island.z,
    level: 6,
    type: 'tower',
    icon: '🗼',
    color: '#38bdf8',
    description: 'A verdant hilly island with a beacon lighthouse guiding ships through the southern sea passages.',
    descriptionId: 'Pulau berbukit hijau dengan mercusuar pemandu pelayaran kapal melewati Selat Werner.',
    waypointId: 'wp_lighthouse_island',
    labelPosition: 'below',
  },
  {
    id: 'pirate_island',
    name: 'Pirate Ruins Island',
    nameId: 'Pulau Reruntuhan Bajak Laut',
    x: ISLAND_ANCHORS.pirate_island.x,
    z: ISLAND_ANCHORS.pirate_island.z,
    level: 8,
    type: 'ruins',
    icon: '🏴‍☠️',
    color: '#f97316',
    description: 'A crescent-shaped island in the southwest ocean, featuring steep cliffs, shipwrecks, and a pirate encampment.',
    descriptionId: 'Pulau bulan sabit dengan tebing curam, bangkai kapal karam di teluk, dan perkemahan bajak laut.',
    waypointId: 'wp_pirate_island',
    labelPosition: 'below',
  },
  {
    id: 'rocky_reef_island',
    name: 'Craggy Reef Stacks',
    nameId: 'Pulau Karang Terjal',
    x: ISLAND_ANCHORS.rocky_reef_island.x,
    z: ISLAND_ANCHORS.rocky_reef_island.z,
    level: 7,
    type: 'ruins',
    icon: '🪨',
    color: '#94a3b8',
    description: 'Jagged rocky sea stacks and natural stone arches rising from the west ocean.',
    descriptionId: 'Gugusan pulau karang terjal dan gerbang batu alami di Samudra Barat.',
    waypointId: 'wp_rocky_reef',
    labelPosition: 'below',
  },
  {
    id: 'drevon_walls',
    name: 'Drevon Walls',
    nameId: 'Benteng Drevon Walls',
    x: ISLAND_ANCHORS.drevon_walls.x,
    z: ISLAND_ANCHORS.drevon_walls.z,
    level: 21,
    type: 'fortress',
    icon: '🏰',
    color: '#9ca3af',
    description: 'Northern stone fortifications guarding the upper cliffs of the Southwest Continent across Dawmer Ocean.',
    descriptionId: 'Benteng batu dengan gerbang atap merah di kaki bukit utara Benua Barat Daya.',
    waypointId: 'wp_drevon_walls',
    labelPosition: 'above',
  },
  {
    id: 'feeders_inn',
    name: 'Feeders Inn Bay',
    nameId: 'Teluk Feeders Inn',
    x: ISLAND_ANCHORS.feeders_inn.x,
    z: ISLAND_ANCHORS.feeders_inn.z,
    level: 12,
    type: 'harbor',
    icon: '⚓',
    color: '#f59e0b',
    description: 'Welcoming east-coast inn and landing pier greeting voyagers arriving from Balvec across Dawmer Ocean.',
    descriptionId: 'Penginapan kayu tepi dermaga & perahu sandar di teluk timur Benua Barat Daya.',
    waypointId: 'wp_feeders_inn',
    labelPosition: 'below',
  },
  {
    id: 'elemrone',
    name: 'Elemrone Harbor',
    nameId: 'Pesisir Elemrone',
    x: ISLAND_ANCHORS.elemrone.x,
    z: ISLAND_ANCHORS.elemrone.z,
    level: 18,
    type: 'village',
    icon: '⛵',
    color: '#22c55e',
    description: 'Sprawling emerald coastal port on the southwestern shore overlooking lush pines and crescent coves.',
    descriptionId: 'Kota pesisir megah bermenara putih berkubah hijau-emas di ujung barat daya Benua Barat Daya.',
    waypointId: 'wp_elemrone',
    labelPosition: 'above',
  },
  {
    id: 'cobblers_way',
    name: 'Cobblers Way',
    nameId: 'Jalur Cobblers Way',
    x: ISLAND_ANCHORS.cobblers_way.x,
    z: ISLAND_ANCHORS.cobblers_way.z,
    level: 15,
    type: 'village',
    icon: '🏡',
    color: '#84cc16',
    description: 'Southern cobbled ridge settlement connecting Elemrone harbor pastures with highland timber trails.',
    descriptionId: 'Jalan berbatu melintasi perbukitan & rumah pedesaan di sisi selatan Benua Barat Daya.',
    waypointId: 'wp_cobblers_way',
    labelPosition: 'below',
  },
  {
    id: 'fortund_keep',
    name: 'Fortund Keep',
    nameId: 'Fortund Keep',
    x: ISLAND_ANCHORS.fortund_keep.x,
    z: ISLAND_ANCHORS.fortund_keep.z,
    level: 30,
    type: 'fortress',
    icon: '🛡️',
    color: '#b45309',
    description: 'Northwestern fortress isle crowned by craggy crimson-stone ramparts and a calm southern bay.',
    descriptionId: 'Kastil benteng besar dengan jembatan batu barat & pelabuhan kecil di selatan Fortund Keep.',
    waypointId: 'wp_fortund_keep',
    labelPosition: 'below',
  },
  {
    id: 'lamanglo',
    name: 'Lamanglo',
    nameId: 'Lamanglo',
    x: ISLAND_ANCHORS.lamanglo.x,
    z: ISLAND_ANCHORS.lamanglo.z,
    level: 24,
    type: 'ruins',
    icon: '🪨',
    color: '#c2410c',
    description: 'Windswept terracotta-red island north of Solaria hiding ancient rust-stone monoliths.',
    descriptionId: 'Reruntuhan batu merah karat & pos perkemahan pemburu di utara-barat laut Benua Utama.',
    waypointId: 'wp_lamanglo',
    labelPosition: 'below',
  },
  {
    id: 'ne_fortress_island',
    name: 'Northeast Bastion Island',
    nameId: 'Benteng Timur Laut',
    x: ISLAND_ANCHORS.ne_fortress_island.x,
    z: ISLAND_ANCHORS.ne_fortress_island.z,
    level: 35,
    type: 'fortress',
    icon: '❄️',
    color: '#cbd5e1',
    description: 'Elongated fortress isle across Dalger Ocean crowned by ancient battlements and a pale snowy southern cove.',
    descriptionId: 'Tembok benteng memanjang di punggung bukit dengan menara pengawas & pantai selatan bersalju.',
    waypointId: 'wp_ne_fortress',
    labelPosition: 'below',
  },
  {
    id: 'dalger_outpost',
    name: 'Dalger Outpost',
    nameId: 'Pulau Pos Dalger',
    x: ISLAND_ANCHORS.dalger_outpost.x,
    z: ISLAND_ANCHORS.dalger_outpost.z,
    level: 20,
    type: 'harbor',
    icon: '🗼',
    color: '#38bdf8',
    description: 'Small rugged waystation rising in the middle of Dalger Ocean to resupply deep-sea captains.',
    descriptionId: 'Menara pengintai karang & pos peti suplai pelaut di tengah Samudra Dalger.',
    waypointId: 'wp_dalger_outpost',
    labelPosition: 'below',
  },
  {
    id: 'tulwind_heights',
    name: 'Tulwind Heights',
    nameId: 'Tulwind Heights',
    x: ISLAND_ANCHORS.tulwind_heights.x,
    z: ISLAND_ANCHORS.tulwind_heights.z,
    level: 48,
    type: 'boss',
    icon: '⛰️',
    color: '#78716c',
    description: 'Forbidding grey crag peaks east of Dragonfang Caldera descending into a dark volcanic southern plain.',
    descriptionId: 'Puncak tebing basalt terjal & kolam lava bercahaya oranye-merah di dataran tenggara.',
    waypointId: 'wp_tulwind_heights',
    labelPosition: 'above',
  },
];

export const WORLD_LANDMARKS: LandmarkDef[] = RAW_WORLD_LANDMARKS.map((lm) => {
  const cfg = WORLD_LAYOUT_CONFIG.landmarks[lm.id];
  if (cfg) {
    return {
      ...lm,
      get x() { return WORLD_LAYOUT_CONFIG.landmarks[lm.id]?.x ?? lm.x; },
      get z() { return WORLD_LAYOUT_CONFIG.landmarks[lm.id]?.z ?? lm.z; },
    };
  }
  return lm;
});

export interface NaturalPondSite {
  id: string;
  x: number;
  z: number;
  radius: number;
  biome: 'plains' | 'desert';
  name: string;
}

export const NATURAL_POND_SITES: NaturalPondSite[] = [
  { id: 'pond_nw_meadow', x: -55, z: -295, radius: 13.5, biome: 'plains', name: 'Telaga Lembah Utara-Barat' },
  { id: 'pond_north_glade', x: 350, z: -365, radius: 12.5, biome: 'plains', name: 'Telaga Lembah Timur' },
  { id: 'pond_south_woods', x: 395, z: 48, radius: 14.0, biome: 'plains', name: 'Telaga Hutan Selatan' },
  { id: 'oasis_solaria_main', x: -420, z: -350, radius: 14.5, biome: 'desert', name: 'Oase Solaria Utama' },
  { id: 'oasis_dune_west', x: -665, z: -325, radius: 12.0, biome: 'desert', name: 'Oase Lembah Pasir Barat' },
  { id: 'oasis_dune_east', x: -295, z: -435, radius: 11.5, biome: 'desert', name: 'Oase Bukit Pasir Timur' },
];

function smoothstepBlend(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Kontur Perbukitan Alami Multi-Oktaf (Grassland & Forest: amplitudo +4 s.d. +16 unit)
 */
function sampleGrasslandFbm(x: number, z: number): { rolling: number; slow: number } {
  const wx = Math.sin(z * 0.008) * 28 + Math.cos(x * 0.011) * 16;
  const wz = Math.cos(x * 0.009) * 28 + Math.sin(z * 0.012) * 16;
  const sx = x + wx;
  const sz = z + wz;

  const hill1 = Math.sin(sx * 0.0075 + sz * 0.0055) * 0.5 + 0.5;
  const hill2 = Math.cos(sx * 0.014 - sz * 0.012) * 0.5 + 0.5;
  const slow = 2.25 + hill1 * 7.6 + hill2 * 4.0;

  const ridge = Math.sin(x * 0.025 + z * 0.021) * 2.2 + Math.cos(x * 0.044 - z * 0.037) * 1.05;
  const valleyDip = -Math.sin(x * 0.011 - z * 0.016) * 1.45;
  const rolling = Math.max(2.05, Math.min(18.5, slow + ridge + valleyDip));

  return { rolling, slow: Math.max(2.15, slow) };
}

/**
 * Kontur Bukit Pasir Gurun Solaria Memanjang (Sand Dunes: amplitudo +3 s.d. +12 unit)
 */
function sampleSandDunesFbm(x: number, z: number): { duneH: number; slowDuneH: number } {
  const u = x * 0.78 + z * 0.62 + Math.sin(z * 0.0085 - x * 0.004) * 32;
  const v = -x * 0.62 + z * 0.78;

  const primaryCrest = Math.pow(0.5 + 0.5 * Math.sin(u * 0.023 + Math.sin(v * 0.009) * 1.8), 1.35);
  const secondaryCrest = Math.pow(0.5 + 0.5 * Math.cos(u * 0.041 - v * 0.017), 1.2);
  const broadSwell = 0.5 + 0.5 * Math.sin(v * 0.012 + u * 0.007);

  const slowDuneH = 2.25 + primaryCrest * 6.9 + broadSwell * 2.3;
  const duneH = Math.max(2.05, Math.min(14.5, slowDuneH + secondaryCrest * 2.7));
  return { duneH, slowDuneH };
}

function blendLandmarkPlateau(
  currentH: number,
  x: number,
  z: number,
  cx: number,
  cz: number,
  innerR: number,
  skirtSpan: number,
  targetY: number
): number {
  const d = Math.hypot(x - cx, z - cz);
  if (d <= innerR) return targetY;
  if (d < innerR + skirtSpan) {
    const t = smoothstepBlend(innerR, innerR + skirtSpan, d);
    return lerpVal(targetY, currentH, t);
  }
  return currentH;
}

/**
 * Box Plateau Flattening anti-longsor untuk kota bertembok persegi (Solaria, Astraea, Val-Kragor).
 * Meratakan penuh area persegi panjang (halfW, halfD) dengan transisi smoothstep lembut selebar skirtSpan.
 */
function blendBoxPlateau(
  currentH: number,
  x: number,
  z: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  skirtSpan: number,
  targetY: number
): number {
  const dx = Math.max(0, Math.abs(x - cx) - halfW);
  const dz = Math.max(0, Math.abs(z - cz) - halfD);
  const d = Math.hypot(dx, dz);
  if (d <= 0) return targetY;
  if (d < skirtSpan) {
    const t = smoothstepBlend(0, skirtSpan, d);
    return lerpVal(targetY, currentH, t);
  }
  return currentH;
}

/**
 * 5. FUNGSI ELEVASI MEDAN 3D KONTINU (getProceduralContinentHeight)
 * Menghasilkan tinggi Y fisik terrain 3D untuk Three.js vertex deformation dan pergerakan karakter.
 */
export function getProceduralContinentHeight(x: number, z: number): number {
  if (isFarOcean(x, z)) {
    return SEA_BED_HEIGHT;
  }
  const biome = getBiomeAt(x, z);
  const lm = WORLD_LAYOUT_CONFIG.landmarks;

  // B. Gugusan 3 Pulau Vulkanik Kaldera Naga di Laut Selatan (relokasi atomik via ISLAND_ANCHORS)
  if (biome === 'volcano') {
    const cal = ISLAND_ANCHORS.caldera;
    const dxCal = cal.dx;
    const dzCal = cal.dz;
    // Tumpuan tebing ujung jembatan rantai SW & NW di lereng tebing barat kaldera -> satelit
    if (
      Math.hypot(x - (-112 + dxCal), z - (878 + dzCal)) <= 7.0 ||
      Math.hypot(x - (-82 + dxCal), z - (868 + dzCal)) <= 7.0 ||
      Math.hypot(x - (-102 + dxCal), z - (785 + dzCal)) <= 7.0 ||
      Math.hypot(x - (-72 + dxCal), z - (795 + dzCal)) <= 7.0
    ) {
      return 3.00;
    }

    const distSW =
      Math.hypot(x - (lm.caldera_sw_satellite?.x ?? (-138 + dxCal)), z - (lm.caldera_sw_satellite?.z ?? (892 + dzCal))) +
      Math.sin(x * 0.06 - z * 0.05) * 3.0;
    if (distSW <= 46) {
      if (distSW <= 18) return lm.caldera_sw_satellite?.y ?? 6.50;
      if (distSW <= 34) {
        const t = smoothstepBlend(18, 34, distSW);
        return lerpVal(lm.caldera_sw_satellite?.y ?? 6.50, 0.35, t);
      }
      const t = smoothstepBlend(34, 46, distSW);
      return lerpVal(0.35, -4.50, t);
    }

    const distNW =
      Math.hypot(x - (lm.caldera_nw_satellite?.x ?? (-128 + dxCal)), z - (lm.caldera_nw_satellite?.z ?? (772 + dzCal))) +
      Math.cos(x * 0.05 + z * 0.06) * 2.8;
    if (distNW <= 42) {
      if (distNW <= 16) return lm.caldera_nw_satellite?.y ?? 5.50;
      if (distNW <= 30) {
        const t = smoothstepBlend(16, 30, distNW);
        return lerpVal(lm.caldera_nw_satellite?.y ?? 5.50, 0.35, t);
      }
      const t = smoothstepBlend(30, 42, distNW);
      return lerpVal(0.35, -4.50, t);
    }

    const cx = lm.caldera?.x ?? cal.x;
    const cz = lm.caldera?.z ?? cal.z;
    const radialDist = Math.hypot(x - cx, z - cz);

    // Saluran laut dalam persis di utara dermaga hangus kaldera agar kapal berlabuh mulus tanpa kandas
    if (Math.abs(x - cx) <= 22 && z >= 686 + dzCal && z <= 714 + dzCal) {
      return lerpVal(-4.50, -0.45, smoothstepBlend(696 + dzCal, 714 + dzCal, z));
    }

    // Koridor Akses Utara dari Dermaga -> Kepala Jembatan Obsidian Agung -> Pulau Arena
    const inNorthApproachHeadland = Math.abs(x - cx) <= 13.5 && z >= 714 + dzCal && z <= 753 + dzCal;
    if (inNorthApproachHeadland) {
      if (z >= 730 + dzCal) return 2.50;
      const shoreT = smoothstepBlend(716 + dzCal, 730 + dzCal, z);
      return lerpVal(0.50, 2.50, shoreT);
    }

    // 1. Pulau Utama Arena Kaldera Naga (Radius rata ~54 unit, elevasi datar Y = 2.50)
    if (radialDist <= 53.5) {
      return 2.50;
    }
    if (radialDist <= 56.5) {
      const cliffT = smoothstepBlend(53.5, 56.5, radialDist);
      return lerpVal(2.50, -2.20, cliffT);
    }

    // 2. Dasar Danau / Parit Lahar Lebar Mengelilingi Seluruh Pulau Arena (Radius 56.5 .. 88.0)
    if (radialDist <= 88.0) {
      return -2.20;
    }

    // 3. Dinding Tebing Kawah Vulkanik Tinggi Mengitari Danau Lahar (Radius 88 .. 142)
    const rimNoise = Math.sin(x * 0.055 + z * 0.045) * 4.0 + Math.cos(x * 0.09 - z * 0.08) * 2.2;
    const outerDist = radialDist + rimNoise;
    if (outerDist <= 116) {
      const ridgeT = Math.max(0, Math.min(1, (radialDist - 88) / 28));
      const ridgeH = 2.50 + Math.sin(ridgeT * Math.PI) * 16.5 + Math.sin((x + z) * 0.06) * 2.5;
      return Math.max(2.50, ridgeH);
    }
    if (outerDist <= 130) {
      const t = smoothstepBlend(116, 130, outerDist);
      return lerpVal(4.50, 0.35, t);
    }
    if (outerDist <= 146) {
      const t = smoothstepBlend(130, 146, outerDist);
      return lerpVal(0.35, -4.50, t);
    }
    return -4.50;
  }

  // B2. Kepulauan Perantara di Selatan & Barat (relokasi atomik via ISLAND_ANCHORS)
  // 1. Pulau Mercusuar & Karang Pelaut
  const lhx = lm.lighthouse_island?.x ?? ISLAND_ANCHORS.lighthouse_island.x;
  const lhz = lm.lighthouse_island?.z ?? ISLAND_ANCHORS.lighthouse_island.z;
  const distLH = Math.hypot(x - lhx, z - lhz) + Math.sin(x * 0.05 + z * 0.04) * 3.0;
  if (distLH <= 56) {
    if (distLH <= 18) return lm.lighthouse_island?.y ?? 6.20;
    if (x > lhx + 15) {
      const t = smoothstepBlend(18, 42, distLH);
      return lerpVal(lm.lighthouse_island?.y ?? 6.20, 0.50, t);
    }
    if (distLH <= 44) {
      const t = smoothstepBlend(18, 44, distLH);
      return lerpVal(lm.lighthouse_island?.y ?? 6.20, 0.35, t);
    }
    const tDown = smoothstepBlend(44, 56, distLH);
    return lerpVal(0.35, -4.50, tDown);
  }

  // 2. Pulau Reruntuhan Bajak Laut
  const pix = lm.pirate_island?.x ?? ISLAND_ANCHORS.pirate_island.x;
  const piz = lm.pirate_island?.z ?? ISLAND_ANCHORS.pirate_island.z;
  const distPirate = Math.hypot(x - pix, z - piz) + Math.cos(x * 0.04 - z * 0.05) * 4.0;
  if (distPirate <= 68) {
    const distCove = Math.hypot(x - (pix + 25), z - piz);
    if (distCove <= 22) return 0.50;
    if (distPirate <= 26) return 11.5;
    if (distPirate <= 54) {
      const t = smoothstepBlend(26, 54, distPirate);
      return lerpVal(11.5, 0.35, t);
    }
    const tDown = smoothstepBlend(54, 68, distPirate);
    return lerpVal(0.35, -4.50, tDown);
  }

  // 3. Pulau Karang Terjal
  const rrx = lm.rocky_reef_island?.x ?? ISLAND_ANCHORS.rocky_reef_island.x;
  const rrz = lm.rocky_reef_island?.z ?? ISLAND_ANCHORS.rocky_reef_island.z;
  const distReef = Math.hypot(x - rrx, z - rrz) + Math.sin(x * 0.06) * 3.5;
  if (distReef <= 62) {
    const stackNoise = Math.sin(x * 0.12) * Math.cos(z * 0.12) * 4.5;
    const stackH = Math.max(0.40, 7.5 + stackNoise);
    if (distReef <= 28) return stackH;
    if (distReef <= 50) {
      const t = smoothstepBlend(28, 50, distReef);
      return lerpVal(stackH, 0.35, t);
    }
    const tDown = smoothstepBlend(50, 62, distReef);
    return lerpVal(0.35, -4.50, tDown);
  }

  // B3. 6 Wilayah Kepulauan / Benua Baru (Samudra Dawmer & Dalger)
  const sdSW = getSwContinentSD(x, z);
  const sdFortund = getFortundKeepSD(x, z);
  const sdLamanglo = getLamangloSD(x, z);
  const sdNE = getNEFortressSD(x, z);
  const sdDalger = getDalgerOutpostSD(x, z);
  const sdTulwind = getTulwindHeightsSD(x, z);
  const minNewSD = Math.min(sdSW, sdFortund, sdLamanglo, sdNE, sdDalger, sdTulwind);

  if (minNewSD < 26) {
    // Jika di tepian pantai luar (shelf 0..26), transisi landai menuju dasar samudra
    if (minNewSD >= 0) {
      const shelfT = smoothstepBlend(0, 22, minNewSD);
      return lerpVal(0.24, -4.50, shelfT);
    }

    const inland = -minNewSD;
    const grass = sampleGrasslandFbm(x, z).rolling;
    let islandH = 2.4;

    if (sdSW <= minNewSD + 0.01) {
      const northHill = z < 40 ? smoothstepBlend(40, -140, z) * 4.2 : 0;
      islandH = 2.3 + Math.max(0, grass - 1.5) * 0.68 + northHill;
      islandH = blendLandmarkPlateau(islandH, x, z, lm.drevon_walls?.x ?? ISLAND_ANCHORS.drevon_walls.x, lm.drevon_walls?.z ?? ISLAND_ANCHORS.drevon_walls.z, 26, 20, lm.drevon_walls?.y ?? 5.40);
      islandH = blendLandmarkPlateau(islandH, x, z, lm.feeders_inn?.x ?? ISLAND_ANCHORS.feeders_inn.x, lm.feeders_inn?.z ?? ISLAND_ANCHORS.feeders_inn.z, 24, 18, lm.feeders_inn?.y ?? 2.20);
      islandH = blendLandmarkPlateau(islandH, x, z, lm.elemrone?.x ?? ISLAND_ANCHORS.elemrone.x, lm.elemrone?.z ?? ISLAND_ANCHORS.elemrone.z, 32, 22, lm.elemrone?.y ?? 2.60);
      islandH = blendLandmarkPlateau(islandH, x, z, lm.cobblers_way?.x ?? ISLAND_ANCHORS.cobblers_way.x, lm.cobblers_way?.z ?? ISLAND_ANCHORS.cobblers_way.z, 24, 18, lm.cobblers_way?.y ?? 3.80);
      // Sungai kecil Benua Barat Daya
      const dSwRiv = getSwContinentRiverDist(x, z);
      if (dSwRiv < 10.5) {
        islandH = Math.min(islandH, lerpVal(-2.10, islandH, smoothstepBlend(2.6, 10.5, dSwRiv)));
      }
    } else if (sdFortund <= minNewSD + 0.01) {
      const northRidgeBoost = z < -920 ? smoothstepBlend(-920, -1090, z) * 6.5 : 0;
      const cragNoise = Math.abs(Math.sin(x * 0.032 + z * 0.025)) * 3.8;
      islandH = 2.2 + Math.max(0, grass - 1.5) * 0.55 + northRidgeBoost + (z < -950 ? cragNoise : 0);
      islandH = blendLandmarkPlateau(islandH, x, z, -2230, -920, 18, 16, 2.20); // Dataran teluk pelabuhan selatan Fortund Keep
      islandH = blendLandmarkPlateau(islandH, x, z, -2120, -1015, 24, 20, 6.40); // Pelataran Fortund Keep utara
    } else if (sdLamanglo <= minNewSD + 0.01) {
      const mesa = 3.2 + Math.max(0, grass - 1.4) * 0.52 + Math.sin(x * 0.045) * Math.cos(z * 0.045) * 2.2;
      islandH = blendLandmarkPlateau(mesa, x, z, lm.lamanglo?.x ?? ISLAND_ANCHORS.lamanglo.x, lm.lamanglo?.z ?? ISLAND_ANCHORS.lamanglo.z, 20, 16, lm.lamanglo?.y ?? 5.0);
    } else if (sdNE <= minNewSD + 0.01) {
      const ridgeNoise = Math.abs(Math.cos(x * 0.035 - z * 0.028)) * 4.2;
      const snowSlope = z > -690 ? 0.45 : 1.0;
      islandH = (2.1 + Math.max(0, grass - 1.4) * 0.58 + ridgeNoise) * snowSlope;
      islandH = blendLandmarkPlateau(islandH, x, z, 1330, -835, 24, 20, lm.ne_fortress_island?.y ?? 5.20);
    } else if (sdDalger <= minNewSD + 0.01) {
      const twinPeak = Math.exp(-((x - 1395) ** 2 + (z + 35) ** 2) / 1400) * 9.5 +
        Math.exp(-((x - 1390) ** 2 + (z - 75) ** 2) / 1300) * 7.8;
      islandH = 2.1 + twinPeak + Math.max(0, grass - 1.6) * 0.4;
      islandH = blendLandmarkPlateau(islandH, x, z, 1290, 22, 16, 12, lm.dalger_outpost?.y ?? 3.40);
    } else {
      // Tulwind Heights: punggungan batu kelabu curam + dataran vulkanik tenggara
      const isVolcanicAsh = z > 1035 && x > 820;
      const ridgedPeak =
        Math.pow(1 - Math.abs(Math.sin(x * 0.024 + z * 0.019)), 1.6) * (isVolcanicAsh ? 3.5 : 16.5) +
        Math.abs(Math.cos(x * 0.048 - z * 0.041)) * (isVolcanicAsh ? 1.8 : 6.2);
      islandH = (isVolcanicAsh ? 2.4 : 4.2) + ridgedPeak;
      islandH = blendLandmarkPlateau(islandH, x, z, lm.tulwind_heights?.x ?? ISLAND_ANCHORS.tulwind_heights.x, lm.tulwind_heights?.z ?? ISLAND_ANCHORS.tulwind_heights.z, 22, 18, lm.tulwind_heights?.y ?? 7.50);
    }

    // Pantai landai di tepi pulau baru (inland 0..16 -> 0.24..islandH)
    if (inland < 16) {
      const tShore = smoothstepBlend(0, 16, inland);
      islandH = lerpVal(0.24, islandH, tShore);
    }
    return islandH;
  }

  // C. Samudra 360° Mengelilingi Benua Utama
  const dx = x - 0;
  const dz = z - (-320);
  const distCenter = Math.hypot(dx, dz);
  const angleCenter = Math.atan2(dz, dx);
  const coastR = getContinentCoastRadius(angleCenter, x, z);

  if (biome === 'ocean') {
    const edgeFromValOut = Math.hypot(x - 580, z - 130) - 155;
    const edgeFromRuinsOut = Math.hypot(x - 600, z - -50) - 150;
    const edgeFromAstraeaOut = Math.hypot(x - 575, z - -495) - 165;
    const edgeFromSultanOut = Math.hypot(x - -540, z - -505) - 145;
    const dBayCarve = x > -72 && x < 80 && z > 18 && z < 170 ? z - (18 + Math.pow((x - 20) / 58, 2) * 18) : -999;
    const dCoast = dBayCarve > 0
      ? Math.max(dBayCarve, distCenter - coastR)
      : Math.min(distCenter - coastR, edgeFromValOut, edgeFromRuinsOut, edgeFromAstraeaOut, edgeFromSultanOut);
    const shelfSpan = dBayCarve > 0 ? 32 : 18;
    let oceanH = dCoast <= shelfSpan ? lerpVal(0.05, -4.50, smoothstepBlend(0, shelfSpan, Math.max(0, dCoast))) : -4.50;
    // Pastikan palung muara seluruh sungai tetap tergali mulus menembus garis pantai ke laut dalam!
    const dRivOcean = getDistanceToRiver(x, z);
    if (dRivOcean < 12.5) {
      const tRivBank = smoothstepBlend(3.2, 12.5, dRivOcean);
      oceanH = Math.min(oceanH, lerpVal(-2.45, oceanH, tRivBank));
    }
    return oceanH;
  }

  // D. Danau Air Tawar Titan Kuno [60, -820] & celah saluran keluar selatan menuju sungai
  if (biome === 'lake') {
    const distLake = Math.hypot(x - (lm.danau_titan?.x ?? 60), z - (lm.danau_titan?.z ?? -820));
    const dOutlet = distToSegment(x, z, 60, -792, 60, -752);
    let lakeH = lm.danau_titan?.y ?? -2.50;
    if (distLake > 42) {
      const t = smoothstepBlend(42, 60, distLake);
      lakeH = lerpVal(lm.danau_titan?.y ?? -2.50, 2.20, t);
    }
    if (dOutlet < 12.0) {
      const tOut = smoothstepBlend(3.0, 12.0, dOutlet);
      lakeH = Math.min(lakeH, lerpVal(-2.40, lakeH, tOut));
    }
    return lakeH;
  }

  const grassSample = sampleGrasslandFbm(x, z);
  const duneSample = sampleSandDunesFbm(x, z);
  const basePlainsHeight = grassSample.rolling;
  const smoothRoadPlainsH = grassSample.slow;

  // Hitung elevasi daratan murni (termasuk landmark & jalan) sebelum dipotong tepi pantai & palung sungai halus
  const applySettlementAndRoadHeight = (rawFieldH: number, rawSlowFieldH: number): number => {
    let fieldH = rawFieldH;
    let slowFieldH = rawSlowFieldH;

    const applyPlateau = (cx: number, cz: number, innerR: number, skirtSpan: number, targetY: number) => {
      fieldH = blendLandmarkPlateau(fieldH, x, z, cx, cz, innerR, skirtSpan, targetY);
      slowFieldH = blendLandmarkPlateau(slowFieldH, x, z, cx, cz, innerR, skirtSpan, targetY);
    };

    const applyBoxPlateau = (cx: number, cz: number, halfW: number, halfD: number, skirtSpan: number, targetY: number) => {
      fieldH = blendBoxPlateau(fieldH, x, z, cx, cz, halfW, halfD, skirtSpan, targetY);
      slowFieldH = blendBoxPlateau(slowFieldH, x, z, cx, cz, halfW, halfD, skirtSpan, targetY);
    };

    if (biome === 'desert') {
      const canyonX = lm.canyon?.x ?? -380;
      const canyonZ = lm.canyon?.z ?? -640;
      const distCanyon = Math.hypot(x - canyonX, z - canyonZ);
      if (distCanyon <= 90) {
        const canyonNoise = Math.sin(x * 0.04) * Math.cos(z * 0.035) * 3.5;
        const mesaHeight = Math.max(3.5, Math.min(12.0, (lm.canyon?.y ?? 3.5) + canyonNoise));
        const flatR = lm.canyon?.flattenRadius ?? 50;
        if (distCanyon <= flatR) {
          fieldH = mesaHeight;
        } else {
          fieldH = lerpVal(mesaHeight, fieldH, smoothstepBlend(flatR, 90, distCanyon));
        }
      }

      // Box Plateau Flattening untuk Kota Kerajaan Gurun Solaria & Bazaar (halfW + 26, halfD + 26, skirt 35)
      const solariaY = lm.sultan_palace?.y ?? 2.00;
      applyBoxPlateau(-540, -502, 74 + 26, 84 + 26, 35, solariaY);
      // Kompleks Piramida Agung Solaria [-358, -492] (jauh dari Kawah Jarrus >= 130+ unit)
      applyBoxPlateau(lm.pyramid?.x ?? -358, (lm.pyramid?.z ?? -492) + 8, 56, 48, 28, lm.pyramid?.y ?? 2.20);

      // Oase Solaria & Oase Bukit Pasir cekung lembut
      for (const pond of NATURAL_POND_SITES) {
        if (pond.biome !== 'desert') continue;
        const dP = Math.hypot(x - pond.x, z - pond.z);
        if (dP < pond.radius * 1.45) {
          if (pond.id === 'oasis_solaria_main') {
            if (dP < 12.5) fieldH = 0.65;
            else if (dP < 24) fieldH = lerpVal(0.65, 2.20, smoothstepBlend(12.5, 24, dP));
            else fieldH = lerpVal(2.20, fieldH, smoothstepBlend(24, 34, dP));
          } else {
            const innerP = pond.radius * 0.62;
            const outerP = pond.radius * 1.45;
            if (dP <= innerP) fieldH = -0.82;
            else fieldH = lerpVal(-0.82, fieldH, smoothstepBlend(innerP, outerP, dP));
          }
        }
      }

      // Kawah Pusaran Sandworm Jarrus
      const sandwormX = lm.desert_sandworm?.x ?? -840;
      const sandwormZ = lm.desert_sandworm?.z ?? -260;
      const sandwormFloorRadius = lm.desert_sandworm?.flattenRadius ?? 55;
      const sandwormFloorY = lm.desert_sandworm?.y ?? 0.50;
      const distSandworm = Math.hypot(x - sandwormX, z - sandwormZ);
      if (distSandworm <= sandwormFloorRadius) {
        return sandwormFloorY;
      }
      if (distSandworm <= 98) {
        const angDune = Math.atan2(z - sandwormZ, x - sandwormX);
        const rimCrest = 7.4 + Math.sin(angDune * 5.0) * 0.85;
        if (distSandworm <= 72) {
          return lerpVal(sandwormFloorY, rimCrest, smoothstepBlend(sandwormFloorRadius, 72, distSandworm));
        }
        return lerpVal(rimCrest, fieldH, smoothstepBlend(72, 98, distSandworm));
      }
    } else {
      // Padang Rumput & Lembah Timur/Tengah
      applyPlateau(lm.village?.x ?? 20, lm.village?.z ?? -60, lm.village?.flattenRadius ?? 44, 28, Math.max(2.10, lm.village?.y ?? 2.10));

      // Area pekarangan bertani SW Desa Utama (-66..-20, -48..-10) datar rapi agar pagar tidak miring
      if (x >= -72 && x <= -16 && z >= -52 && z <= -6) {
        const farmPadX = Math.max(0, Math.abs(x - -44) - 24);
        const farmPadZ = Math.max(0, Math.abs(z - -29) - 18);
        const farmDist = Math.hypot(farmPadX, farmPadZ);
        if (farmDist <= 0.1) {
          fieldH = 2.10;
          slowFieldH = 2.10;
        } else if (farmDist < 12) {
          const ft = smoothstepBlend(0, 12, farmDist);
          fieldH = lerpVal(2.10, fieldH, ft);
          slowFieldH = lerpVal(2.10, slowFieldH, ft);
        }
      }

      // Pelabuhan Sanctuary Cove [20, 20]
      applyPlateau(lm.harbor?.x ?? 20, lm.harbor?.z ?? 20, lm.harbor?.flattenRadius ?? 10, 18, lm.harbor?.y ?? 0.25);

      // Ibukota Kerajaan Emas Astraea [575, -495] — Box Plateau 170x170 (half 85 + 26 = 111, skirt 35)
      applyBoxPlateau(lm.astraea?.x ?? 575, lm.astraea?.z ?? -495, 85 + 26, 85 + 26, 35, lm.astraea?.y ?? 3.20);

      // Arena Colosseum Reruntuhan Boss Titan Kuno [205, -518]
      const titanX = lm.bossGolem?.x ?? lm.kawah_boss?.x ?? 205;
      const titanZ = lm.bossGolem?.z ?? lm.kawah_boss?.z ?? -518;
      const titanR = lm.bossGolem?.flattenRadius ?? lm.kawah_boss?.flattenRadius ?? 68;
      applyPlateau(titanX, titanZ, titanR, 34, 4.50);

      // Benteng Val-Kragor [580, 130] — Box Plateau 110x110 (half 55 + 26 = 81, skirt 35)
      applyBoxPlateau(lm.valkragor?.x ?? 580, lm.valkragor?.z ?? 130, 55 + 26, 55 + 26, 35, Math.max(3.80, lm.valkragor?.y ?? 3.80));

      // Puing Kastil Terbengkalai [580, -60]
      applyPlateau(lm.abandoned_castle?.x ?? 580, lm.abandoned_castle?.z ?? -60, lm.abandoned_castle?.flattenRadius ?? 36, 22, Math.max(2.40, lm.abandoned_castle?.y ?? 2.40));

      // Mage Tower Puncak Halilintar [270, -260] (di puncak bukit halus)
      applyPlateau(lm.mage_tower?.x ?? 270, lm.mage_tower?.z ?? -260, lm.mage_tower?.flattenRadius ?? 42, 30, lm.mage_tower?.y ?? 5.50);

      // Lembah Batu Lumut [580, -120]
      applyPlateau(lm.moss_valley?.x ?? 580, lm.moss_valley?.z ?? -120, lm.moss_valley?.flattenRadius ?? 50, 24, Math.max(3.60, lm.moss_valley?.y ?? 3.60));

      // Hutan Kabut Eldoria Pedalaman [668, -265]
      const distMist = Math.hypot(x - (lm.mist_forest?.x ?? 668), z - (lm.mist_forest?.z ?? -265));
      if (distMist <= 82) {
        const mistHill = 3.2 + Math.sin(x * 0.032 + z * 0.028) * 1.9;
        fieldH = lerpVal(mistHill, fieldH, smoothstepBlend(45, 82, distMist));
      }

      // Telaga alami di cekungan lembah padang rumput
      for (const pond of NATURAL_POND_SITES) {
        if (pond.biome !== 'plains') continue;
        const dP = Math.hypot(x - pond.x, z - pond.z);
        const outerP = pond.radius * 1.45;
        if (dP < outerP) {
          const innerP = pond.radius * 0.62;
          if (dP <= innerP) {
            fieldH = -0.82;
          } else {
            fieldH = lerpVal(-0.82, fieldH, smoothstepBlend(innerP, outerP, dP));
          }
        }
      }
    }

    // Perataan Koridor Jalan Raya (selebar roadWidth + 6 unit + bahu smoothstep) & pangkal mulut jembatan
    const roadInfo = getRoadCorridorInfo(x, z);
    const flatHalfSpan = roadInfo.width * 0.5 + 3.0; // Total lebar rata = roadWidth + 6.0 unit
    const roadOuterSpan = flatHalfSpan + 4.8;
    if (roadInfo.dist < roadOuterSpan) {
      let roadGrade = slowFieldH * 0.65 + (biome === 'desert' ? 2.6 : 2.95) * 0.35;
      if (z > -22 && Math.abs(x - 20) < 22) {
        const harborT = smoothstepBlend(-20, 17, z);
        roadGrade = lerpVal(2.10, 0.72, harborT);
      }
      for (const b of BRIDGE_CONFIGS) {
        const dBr = Math.hypot(x - b.x, z - b.z);
        if (dBr < b.length * 0.5 + 32.0) {
          const tBr = smoothstepBlend(b.length * 0.5 + 32.0, b.length * 0.5 + 2.0, dBr);
          roadGrade = lerpVal(roadGrade, Math.max(1.95, b.y - 0.10), tBr);
        }
      }
      const roadBlend = smoothstepBlend(flatHalfSpan, roadOuterSpan, roadInfo.dist);
      fieldH = lerpVal(roadGrade, fieldH, roadBlend);
    }

    return fieldH;
  };

  let rawLandH = biome === 'desert' ? duneSample.duneH : basePlainsHeight;
  let rawSlowH = biome === 'desert' ? duneSample.slowDuneH : smoothRoadPlainsH;
  let landH = applySettlementAndRoadHeight(rawLandH, rawSlowH);

  // E. Pegunungan Salju Utara Domain-Warped (Diperluas Barat Laut & Timur Laut, Jauh dari Colosseum Titan)
  const snowMask = getSnowWeight(x, z);
  if (snowMask > 0.001) {
    const distLake = Math.hypot(x - (lm.danau_titan?.x ?? 60), z - (lm.danau_titan?.z ?? -820));
    const peakSum =
      52 * Math.exp(-((x - -230) * (x - -230) + (z - -830) * (z - -830)) / (2 * 102 * 102)) +
      56 * Math.exp(-((x - -155) * (x - -155) + (z - -880) * (z - -880)) / (2 * 98 * 98)) +
      62 * Math.exp(-((x - -90) * (x - -90) + (z - -960) * (z - -960)) / (2 * 105 * 105)) +
      66 * Math.exp(-((x - 45) * (x - 45) + (z - -995) * (z - -995)) / (2 * 114 * 114)) +
      60 * Math.exp(-((x - 165) * (x - 165) + (z - -945) * (z - -945)) / (2 * 105 * 105)) +
      55 * Math.exp(-((x - 245) * (x - 245) + (z - -870) * (z - -870)) / (2 * 98 * 98)) +
      46 * Math.exp(-((x - 310) * (x - 310) + (z - -810) * (z - -810)) / (2 * 92 * 92)) +
      36 * Math.exp(-((x - -155) * (x - -155) + (z - -760) * (z - -760)) / (2 * 82 * 82)) +
      34 * Math.exp(-((x - 235) * (x - 235) + (z - -745) * (z - -745)) / (2 * 80 * 80));

    const ridged1 = (1.0 - Math.abs(Math.sin(x * 0.020 + z * 0.015))) * 10.5;
    const ridged2 = (1.0 - Math.abs(Math.cos(x * 0.036 - z * 0.030))) * 6.5;
    const microDetail = Math.sin((x + z) * 0.055) * 2.2;
    const targetPeakH = Math.max(8.0, Math.min(74.0, peakSum + ridged1 + ridged2 + microDetail));

    let mountainTargetH = targetPeakH;
    if (distLake < 118) {
      const lakeValleyT = smoothstepBlend(58, 118, distLake);
      mountainTargetH = lerpVal(2.35, targetPeakH, lakeValleyT);
    }
    const distTitanArena = Math.hypot(x - (lm.bossGolem?.x ?? 205), z - (lm.bossGolem?.z ?? -518));
    if (distTitanArena < 138) {
      mountainTargetH = lerpVal(4.50, mountainTargetH, smoothstepBlend(68, 138, distTitanArena));
    }

    landH = lerpVal(landH, mountainTargetH, snowMask);
  }

  // Pita pantai tipis di pinggir garis pantai benua (inCoast 0..16 unit dari garis laut)
  const edgeInVal = 155 - Math.hypot(x - 580, z - 130);
  const edgeInRuins = 150 - Math.hypot(x - 600, z - -50);
  const edgeInAst = 165 - Math.hypot(x - 575, z - -495);
  const edgeInSlt = 145 - Math.hypot(x - -540, z - -505);
  const inBayMargin =
    x > -72 && x < 80 && z > -16 && z <= 38
      ? Math.max(0, 18 + Math.pow((x - 20) / 58, 2) * 18 - z)
      : 999;
  const inCoast = Math.min(
    Math.max(coastR - distCenter, edgeInVal, edgeInRuins, edgeInAst, edgeInSlt),
    inBayMargin
  );
  const beachWidth = inBayMargin < 34 ? 34 : 16;
  if (inCoast < beachWidth) {
    const tBeach = smoothstepBlend(0, beachWidth, Math.max(0, inCoast));
    landH = lerpVal(0.18, landH, tBeach);
  }

  // Celah saluran keluar Danau Titan Kuno di bibir selatan [60, -766] agar air sungai menyambung tanpa gundukan salju
  const distOutletCut = distToSegment(x, z, 60, -786, 60, -756);
  if (distOutletCut < 12.0) {
    const tOutCut = smoothstepBlend(3.0, 12.0, distOutletCut);
    landH = Math.min(landH, lerpVal(-2.35, landH, tOutCut));
  }

  // A. Palung Sungai Halus & Area Bawah Jembatan (smoothstep bank falloff tanpa gigi gergaji)
  const distRiver = getDistanceToRiver(x, z);

  for (const b of BRIDGE_CONFIGS) {
    const distB = Math.hypot(x - b.x, z - b.z);
    if (distB < b.length * 0.65 + 16.0) {
      const { lx, lz } = worldToBridgeLocal(x, z, b);

      // Area tepat di bawah dek jembatan: palung sungai / selat dalam Y = -2.50
      if (Math.abs(lx) <= b.length * 0.42 && Math.abs(lz) <= b.width * 0.78) {
        return -2.50;
      }
      // Zona tepi pendekatan pangkal & ramp jembatan: landai mulus dari bukit menuju dek
      if (Math.abs(lz) <= b.width * 1.15 && Math.abs(lx) > b.length * 0.42) {
        const approachT = smoothstepBlend(b.length * 0.65 + 16.0, b.length * 0.44, distB);
        return lerpVal(landH, Math.max(2.00, b.y - 0.10), approachT);
      }
      if (distRiver < 11.5) {
        const tBank = smoothstepBlend(2.8, 11.5, distRiver);
        return lerpVal(-2.50, Math.max(2.00, b.y - 0.10), tBank);
      }
      return lerpVal(landH, Math.max(2.00, b.y - 0.10), smoothstepBlend(b.length * 0.65 + 16.0, b.length * 0.50, distB));
    }
  }

  // Palung Sungai Reguler: smoothstep bank falloff dari -2.40 ke elevasi daratan landH (0% cliff atau zig-zag)
  if (distRiver < 11.5) {
    const tBank = smoothstepBlend(2.8, 11.5, distRiver);
    return lerpVal(-2.40, landH, tBank);
  }

  return landH;
}

/**
 * 6. PROYEKSI KOORDINAT PERSENTASE PETA (worldToMapPercent & mapPercentToWorld)
 */
export function worldToMapPercent(x: number, z: number): {
  xPercent: number;
  yPercent: number;
  left: string;
  top: string;
} {
  const normX = (x - WORLD_BOUNDS.minX) / WORLD_WIDTH;
  const normZ = (z - WORLD_BOUNDS.minZ) / WORLD_HEIGHT;
  const pctX = Math.max(0, Math.min(100, normX * 100));
  const pctY = Math.max(0, Math.min(100, normZ * 100));
  return {
    xPercent: pctX,
    yPercent: pctY,
    left: `${pctX.toFixed(2)}%`,
    top: `${pctY.toFixed(2)}%`,
  };
}

export function mapPercentToWorld(pctX: number, pctY: number): { x: number; z: number } {
  const normX = pctX / 100;
  const normZ = pctY / 100;
  const x = WORLD_BOUNDS.minX + normX * WORLD_WIDTH;
  const z = WORLD_BOUNDS.minZ + normZ * WORLD_HEIGHT;
  return { x, z };
}
