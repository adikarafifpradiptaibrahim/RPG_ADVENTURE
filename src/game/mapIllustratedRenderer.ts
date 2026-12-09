/**
 * High-Resolution Vector Illustrated World Map Renderer
 * Single Source of Truth: Driven 100% by src/game/3d/worldData.ts
 *
 * Renders:
 * 1. Deep Azure Ocean background (#0284c7) with gentle southern wave ripples
 * 2. Continental Silhouette & Shoreline with warm sandy beach fringe (#fef08a / #fde047)
 * 3. Vibrant Eldoria Grasslands (#65a30d / #70a827) with gentle contour lines
 * 4. Solaria Golden Desert with rolling dunes & sunlight crest highlights
 * 5. Ancient Canyon with stratified terracotta mesas & drop shadows
 * 6. Northwest Snowy Mountains & Glacial Titan Lake with center islet
 * 7. Eastern Green Mountains framing Moss Valley
 * 8. Eldoria Mist Forest with deep dark canopies and atmospheric floating mist clouds
 * 9. Ancient Sandworm Sinkhole / World Boss Crater with concentric rings & fissures
 * 10. Sultan Malik's Grand Palace with golden onion dome & minarets
 * 11. Astraea Imperial Castle & Sun Palace with stone curtain walls & golden cones
 * 12. Abandoned Castle Ruins with broken battlements
 * 13. Fortress Village Val-Kragor with timber palisades & red-roofed keep
 * 14. Moss Rock Valley with moss-capped standing megaliths
 * 15. Sanctuary Village (thatched cottages & red Torii gate) & Sanctuary Harbor (piers & ships)
 * 16. Dragonfang Caldera volcanic island with fiery molten lava pit
 * 17. Jembatan Dermaga Kayu Kaldera Naga (-70, 225) -> (-70, 300)
 * 18. 4-Branch Meandering River Network (RIVER_SPLINES) with dark banks & light water
 * 19. Road Network (ROAD_SPLINES) with dashed lines
 * 20. Wooden Bridges (BRIDGE_CONFIGS) across river intersections
 * 21. Clean Outlined Landmark Titles (white text + crisp black outline, 26px above/below pins)
 */

import {
  WORLD_BOUNDS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WORLD_LANDMARKS,
  RIVER_SPLINES,
  ROAD_SPLINES,
  BRIDGE_CONFIGS,
  worldToMapPercent,
  LandmarkDef,
  getBiomeAt,
  getProceduralContinentHeight,
  getSnowWeight,
} from './3d/worldData';
import { ISLAND_ANCHORS, WERNER_PASS_ANCHOR } from './3d/worldLayoutConfig';

let cachedTerrainRasterCanvas: HTMLCanvasElement | null = null;

export function getCachedTerrainRasterCanvas(): HTMLCanvasElement | null {
  return cachedTerrainRasterCanvas;
}

/**
 * Mengisi cache raster peta 512x512 langsung dari Blob IndexedDB tanpa mengulang rasterisasi CPU.
 */
export async function hydrateWorldMapRasterFromBlob(blob: Blob): Promise<boolean> {
  if (typeof document === 'undefined' || !blob || blob.size === 0) return false;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      ctx.drawImage(bitmap, 0, 0, 512, 512);
      bitmap.close();
      cachedTerrainRasterCanvas = canvas;
      return true;
    }

    return await new Promise<boolean>((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, 512, 512);
        URL.revokeObjectURL(url);
        cachedTerrainRasterCanvas = canvas;
        resolve(true);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(false);
      };
      img.src = url;
    });
  } catch (err) {
    console.warn('[MapRenderer] Gagal memuat raster peta dari cache Blob:', err);
    return false;
  }
}

/**
 * Mengekspor hasil rasterisasi peta 512x512 menjadi Blob biner untuk disimpan di IndexedDB.
 */
export async function exportWorldMapRasterToBlob(): Promise<Blob | null> {
  const canvas = getOrCreateTerrainRasterCanvas();
  if (!canvas) return null;

  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export function getOrCreateTerrainRasterCanvas(): HTMLCanvasElement | null {
  if (cachedTerrainRasterCanvas) return cachedTerrainRasterCanvas;
  if (typeof document === 'undefined') return null;

  const rasterW = 512;
  const rasterH = 512;
  const canvas = document.createElement('canvas');
  canvas.width = rasterW;
  canvas.height = rasterH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(rasterW, rasterH);
  const data = imgData.data;
  const SEA_LEVEL = 0.0;

  for (let gy = 0; gy < rasterH; gy++) {
    const normZ = (gy + 0.5) / rasterH;
    const wz = WORLD_BOUNDS.minZ + normZ * WORLD_HEIGHT;

    for (let gx = 0; gx < rasterW; gx++) {
      const normX = (gx + 0.5) / rasterW;
      const wx = WORLD_BOUNDS.minX + normX * WORLD_WIDTH;
      const idx = (gy * rasterW + gx) * 4;

      const biome = getBiomeAt(wx, wz);
      let r = 2, g = 132, b = 199; // Azure Ocean #0284c7

      if (biome === 'ocean') {
        r = 2; g = 132; b = 199;
      } else if (biome === 'lake') {
        r = 56; g = 189; b = 248; // #38bdf8 Titan Lake / SW River
      } else if (biome === 'volcano') {
        const distDragon = Math.hypot(wx - ISLAND_ANCHORS.caldera.x, wz - ISLAND_ANCHORS.caldera.z);
        if (distDragon < 24) {
          r = 220; g = 38; b = 38; // Molten lava core #dc2626
        } else {
          r = 39; g = 39; b = 42; // Volcanic dark basalt #27272a
        }
      } else if (biome === 'rust_red') {
        const rustN = 0.5 + 0.5 * Math.sin(wx * 0.04 - wz * 0.035);
        r = Math.round(160 + rustN * 34);
        g = Math.round(70 + rustN * 22);
        b = Math.round(36 + rustN * 14);
      } else if (biome === 'crag') {
        const hCrag = getProceduralContinentHeight(wx, wz);
        const cragN = 0.5 + 0.5 * Math.sin(wx * 0.05 + wz * 0.04);
        const elevBoost = Math.max(0, Math.min(28, (hCrag - 3) * 1.3));
        r = Math.round(92 + cragN * 24 + elevBoost);
        g = Math.round(88 + cragN * 22 + elevBoost);
        b = Math.round(84 + cragN * 20 + elevBoost);
      } else if (biome === 'volcanic_ash') {
        const ashN = 0.5 + 0.5 * Math.cos(wx * 0.06 + wz * 0.05);
        r = Math.round(62 + ashN * 24);
        g = Math.round(45 + ashN * 15);
        b = Math.round(40 + ashN * 12);
      } else if (biome === 'snow') {
        const paleN = 0.5 + 0.5 * Math.sin(wx * 0.04 + wz * 0.035);
        r = Math.round(230 + paleN * 14);
        g = Math.round(238 + paleN * 11);
        b = Math.round(245 + paleN * 8);
      } else {
        const h = getProceduralContinentHeight(wx, wz);
        const snowW = getSnowWeight(wx, wz);
        if (h <= SEA_LEVEL) {
          r = 2; g = 132; b = 199; // Azure ocean
        } else if (h <= SEA_LEVEL + 0.45 && snowW < 0.25) {
          // STRICT Shore Beach Ribbon: HANYA pada pita tipis height > SEA_LEVEL && height <= SEA_LEVEL + 0.45
          r = 230; g = 210; b = 150; // #e6d296
        } else {
          // Warna Tegas Bioma: Gurun (#e2be6e..#d4a64c) vs Padang Rumput/Hutan (#569e46..#438537)
          const duneNoise = 0.5 + 0.5 * Math.sin(wx * 0.035 + wz * 0.028);
          const dr = 212 + (226 - 212) * duneNoise;
          const dg = 166 + (190 - 166) * duneNoise;
          const db = 76 + (110 - 76) * duneNoise;

          const grassNoise = 0.5 + 0.5 * Math.sin(wx * 0.025 - wz * 0.03);
          let gr = 67 + (86 - 67) * grassNoise;
          let gg = 133 + (158 - 133) * grassNoise;
          let gb = 55 + (70 - 55) * grassNoise;
          if (wx > 340 && wz < -80 && wz > -200) {
            // Forest dark lush green accent (#438537)
            gr = 54; gg = 122; gb = 48;
          }

          const wave = Math.sin(wz * 0.006) * 110 + Math.cos(wz * 0.015) * 35;
          const warp = Math.sin(wx * 0.01 + wz * 0.012) * 45;
          const boundaryDist = (wx + wave + warp) - (-240);

          if (wz < 180 && Math.abs(boundaryDist) <= 15) {
            const t = Math.max(0, Math.min(1, (boundaryDist + 15) / 30));
            const blend = t * t * (3 - 2 * t);
            r = Math.round(dr * (1 - blend) + gr * blend);
            g = Math.round(dg * (1 - blend) + gg * blend);
            b = Math.round(db * (1 - blend) + gb * blend);
          } else if (biome === 'desert') {
            r = Math.round(dr);
            g = Math.round(dg);
            b = Math.round(db);
          } else {
            r = Math.round(gr);
            g = Math.round(gg);
            b = Math.round(gb);
          }

          if (snowW > 0.01) {
            const tSnow = Math.min(1, snowW);
            const smoothS = tSnow * tSnow * (3 - 2 * tSnow);
            r = Math.round(r * (1 - smoothS) + 242 * smoothS);
            g = Math.round(g * (1 - smoothS) + 247 * smoothS);
            b = Math.round(b * (1 - smoothS) + 251 * smoothS);
          }
        }
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  cachedTerrainRasterCanvas = canvas;
  return canvas;
}

export function worldToCanvas(wx: number, wz: number, width: number, height: number): [number, number] {
  const normX = (wx - WORLD_BOUNDS.minX) / WORLD_WIDTH;
  const normZ = (wz - WORLD_BOUNDS.minZ) / WORLD_HEIGHT;
  return [normX * width, normZ * height];
}

export function normToCanvas(nx: number, ny: number, width: number, height: number): [number, number] {
  return [nx * width, ny * height];
}

/**
 * Draws a smooth Catmull-Rom spline through an array of 2D points.
 */
function drawSmoothSpline(ctx: CanvasRenderingContext2D, points: [number, number][], close = false) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i < points.length - 2 ? points[i + 2] : p2;

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
  }

  if (close) {
    ctx.closePath();
  }
}

/**
 * Renders crisp outlined typography: pure white fill with a thick black stroke (#0f172a).
 * Guarantees high readability on any background with ZERO ugly black boxes.
 */
export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize = 12,
  color = '#ffffff',
  align: CanvasTextAlign = 'center'
) {
  ctx.save();
  ctx.font = `bold ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  // Thick crisp dark stroke
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(3.2, fontSize * 0.28);
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(text, x, y);

  // Pure white fill
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * MASTER RENDER FUNCTION
 * Draws the high-res illustrated map onto any 2D canvas context.
 */
export function renderIllustratedMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  showLandmarkLabels: boolean = true
) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const wToC = (wx: number, wz: number): [number, number] => worldToCanvas(wx, wz, width, height);

  // Proyeksi koordinat ternormalisasi lawas [1200 x 950] ke koordinat dunia presisi
  const oldNormToWorld = (nx: number, ny: number): [number, number] => [
    -600 + nx * 1200,
    -600 + ny * 950,
  ];
  const toC = (nx: number, ny: number): [number, number] => {
    const [wx, wz] = oldNormToWorld(nx, ny);
    return wToC(wx, wz);
  };

  // ==========================================================================
  // 1. AZURE OCEAN BACKGROUND
  // ==========================================================================
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#0284c7');
  oceanGrad.addColorStop(0.65, '#0284c7');
  oceanGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle wave ripple arcs in the southern ocean waters
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.3;
  const rippleZones: { pos: [number, number]; r: number }[] = [
    { pos: toC(0.18, 0.86), r: width * 0.045 },
    { pos: toC(0.32, 0.88), r: width * 0.055 },
    { pos: toC(0.65, 0.86), r: width * 0.060 },
    { pos: toC(0.78, 0.90), r: width * 0.050 },
    { pos: toC(0.12, 0.92), r: width * 0.040 },
    { pos: toC(0.92, 0.72), r: width * 0.045 },
    { pos: wToC(-650, 480), r: width * 0.050 },
    { pos: wToC(-380, 800), r: width * 0.060 },
    { pos: wToC(-120, 1020), r: width * 0.045 },
  ];
  rippleZones.forEach(({ pos, r }) => {
    ctx.beginPath();
    ctx.ellipse(pos[0], pos[1], r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  // ==========================================================================
  // 2. CONTINENTAL LANDMASS & BIOMES RASTERIZED BASE (SINGLE SOURCE OF TRUTH)
  // Direct sampling from 3D world: getProceduralContinentHeight & getBiomeAt
  // Eliminates all overflowing desert splines, sharp triangles, and mismatched coastlines.
  // ==========================================================================
  const terrainRaster = getOrCreateTerrainRasterCanvas();
  if (terrainRaster) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(terrainRaster, 0, 0, width, height);
    ctx.restore();
  }

  // Rolling Sand Dune Curves in West Desert
  ctx.save();
  const duneCurves: [number, number][][] = [
    [[-200, -700], [-260, -720], [-320, -700]],
    [[-220, -580], [-280, -600], [-340, -580]],
    [[-360, -640], [-420, -660], [-480, -640]],
    [[-200, -440], [-260, -460], [-320, -440]],
    [[-360, -500], [-420, -520], [-480, -500]],
    [[-220, -300], [-280, -320], [-340, -300]],
    [[-380, -360], [-440, -380], [-500, -360]],
    [[-480, -240], [-540, -260], [-600, -240]],
    [[-260, -180], [-320, -200], [-380, -180]],
    [[-400, -180], [-460, -200], [-520, -180]],
    [[-660, -380], [-720, -400], [-780, -380]],
    [[-680, -200], [-740, -220], [-800, -200]],
    [[-900, -340], [-960, -360], [-1020, -340]],
  ];
  duneCurves.forEach((d) => {
    const pts = d.map((p) => wToC(p[0], p[1]));
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.8;
    drawSmoothSpline(ctx, pts);
    ctx.stroke();

    // Sunlight crest highlight
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1] - 1);
    ctx.lineTo(pts[1][0], pts[1][1] - 1);
    ctx.lineTo(pts[2][0], pts[2][1] - 1);
    ctx.stroke();
  });
  ctx.restore();

  // ==========================================================================
  // 4. KANYON KUNO (NORTH-WEST RED CANYON MESAS & STRATIFIED CLIFFS)
  // Center: [-380, -640] (100% di atas Daratan Pasir Kering Gurun)
  // ==========================================================================
  ctx.save();
  const canyonCenter = wToC(-380, -640);
  const mesaBlocks = [
    { ox: -40, oy: -15, w: 46, h: 34 },
    { ox: 0, oy: -20, w: 52, h: 38 },
    { ox: 44, oy: -14, w: 48, h: 34 },
    { ox: -20, oy: 16, w: 42, h: 28 },
    { ox: 26, oy: 18, w: 46, h: 30 },
  ];
  mesaBlocks.forEach((m) => {
    const mx = canyonCenter[0] + m.ox;
    const my = canyonCenter[1] + m.oy;

    // Drop shadow
    ctx.fillStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.fillRect(mx - m.w / 2 + 2, my - m.h / 2 + 3, m.w, m.h);

    // Terracotta cliff face
    const mesaGrad = ctx.createLinearGradient(mx, my - m.h / 2, mx, my + m.h / 2);
    mesaGrad.addColorStop(0, '#ea580c');
    mesaGrad.addColorStop(0.5, '#c2410c');
    mesaGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = mesaGrad;
    ctx.beginPath();
    ctx.roundRect(mx - m.w / 2, my - m.h / 2, m.w, m.h, 4);
    ctx.fill();

    // Strata geological lines
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mx - m.w / 2 + 2, my);
    ctx.lineTo(mx + m.w / 2 - 2, my);
    ctx.moveTo(mx - m.w / 2 + 4, my + m.h * 0.25);
    ctx.lineTo(mx + m.w / 2 - 4, my + m.h * 0.25);
    ctx.stroke();

    // Top rim highlight
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(mx - m.w / 2, my - m.h / 2);
    ctx.lineTo(mx + m.w / 2, my - m.h / 2);
    ctx.stroke();
  });
  ctx.restore();

  // ==========================================================================
  // 5. NORTH HIGHLANDS SNOWY MOUNTAINS & TITAN LAKE
  // Titan Lake center: [80, -760]
  // Rangkaian puncak salju melingkari penuh sisi barat, utara, dan timur Danau Titan
  // ==========================================================================
  ctx.save();
  const snowPeakWorldCoords: [number, number, number, number][] = [
    [-125, -830, 70, 55],
    [-65, -860, 75, 60],
    [5, -880, 80, 65],
    [75, -890, 85, 68],
    [145, -875, 80, 65],
    [215, -855, 75, 60],
    [270, -825, 68, 54],
    [-115, -755, 65, 50],
    [-95, -715, 58, 46],
    [245, -760, 62, 48],
  ];
  snowPeakWorldCoords.forEach(([wx, wz, pw, ph]) => {
    const [px, py] = wToC(wx, wz);

    // Mountain body
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + pw / 2, py);
    ctx.lineTo(px - pw / 2, py);
    ctx.closePath();
    ctx.fillStyle = '#64748b';
    ctx.fill();

    // Shadowed slope (East/Right half)
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + pw / 2, py);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = '#475569';
    ctx.fill();

    // Snow Cap
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + pw * 0.22, py - ph * 0.55);
    ctx.lineTo(px + pw * 0.08, py - ph * 0.50);
    ctx.lineTo(px - pw * 0.10, py - ph * 0.58);
    ctx.lineTo(px - pw * 0.22, py - ph * 0.55);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Ancient Titan Alpine Lake [60, -820]
  const [tlx, tly] = wToC(60, -820);
  const tlrX = width * 0.045;
  const tlrY = height * 0.038;

  // Shore rim
  ctx.beginPath();
  ctx.ellipse(tlx, tly, tlrX + 4, tlrY + 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();

  // Lake water fill
  ctx.beginPath();
  ctx.ellipse(tlx, tly, tlrX, tlrY, 0, 0, Math.PI * 2);
  const lakeGrad = ctx.createRadialGradient(tlx, tly, 4, tlx, tly, tlrX);
  lakeGrad.addColorStop(0, '#38bdf8');
  lakeGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = lakeGrad;
  ctx.fill();
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center islet in Titan Lake
  ctx.beginPath();
  ctx.ellipse(tlx, tly, tlrX * 0.22, tlrY * 0.22, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#15803d';
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // ==========================================================================
  // 6. EASTERN GREEN MOUNTAIN RIDGES
  // Mengapit Lembah Batu Lumut [600, -120] dan Pesisir Timur
  // ==========================================================================
  ctx.save();
  const greenPeaks: [number, number, number, number][] = [
    [690, -260, 60, 48],
    [720, -190, 56, 44],
    [690, -120, 58, 46],
    [710, -50, 54, 42],
    [680, 20, 56, 44],
    [650, 80, 52, 40],
  ];
  greenPeaks.forEach(([wx, wz, pw, ph]) => {
    const [px, py] = wToC(wx, wz);

    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + pw / 2, py);
    ctx.lineTo(px - pw / 2, py);
    ctx.closePath();
    ctx.fillStyle = '#4d7c0f';
    ctx.fill();

    // Shaded side
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + pw / 2, py);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = '#365314';
    ctx.fill();
  });
  ctx.restore();

  // ==========================================================================
  // 7. SOUTHWEST LUSH FOREST (OAK TREE CLUSTERS)
  // ==========================================================================
  ctx.save();
  const swTrees: [number, number, number][] = [
    [0, 10, 12], [30, 20, 14], [60, 15, 13], [80, 25, 15],
    [-20, 30, 14], [10, 40, 16], [50, 45, 14], [70, 50, 13],
    [-10, 60, 13], [20, 65, 15], [40, 70, 14], [60, 75, 12],
  ];
  swTrees.forEach(([wx, wz, r]) => {
    const [cx, cy] = wToC(wx, wz);

    // Drop shadow
    ctx.fillStyle = 'rgba(20, 40, 15, 0.35)';
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 2, r, 0, Math.PI * 2);
    ctx.fill();

    // Canopy layers
    ctx.fillStyle = '#1b4d20';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d8a3e';
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // ==========================================================================
  // 8. ELDORIA MIST FOREST (EAST CANOPY & CLOUD COVER)
  // Center: [760, -280]
  // ==========================================================================
  ctx.save();
  const [mfx, mfy] = wToC(760, -280);
  const mfr = width * 0.045;

  const mistForestClusters = [
    [mfx - mfr * 0.40, mfy - mfr * 0.30, mfr * 0.50],
    [mfx + mfr * 0.40, mfy - mfr * 0.35, mfr * 0.52],
    [mfx, mfy, mfr * 0.65],
    [mfx - mfr * 0.45, mfy + mfr * 0.30, mfr * 0.55],
    [mfx + mfr * 0.40, mfy + mfr * 0.35, mfr * 0.52],
    [mfx, mfy - mfr * 0.50, mfr * 0.45],
    [mfx, mfy + mfr * 0.50, mfr * 0.48],
  ];
  mistForestClusters.forEach(([cx, cy, r]) => {
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft mystical mist clouds floating across the canopy
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  const mistPuffs = [
    [mfx - mfr * 0.20, mfy - mfr * 0.10, mfr * 0.48, mfr * 0.26],
    [mfx + mfr * 0.20, mfy + mfr * 0.10, mfr * 0.50, mfr * 0.28],
    [mfx, mfy, mfr * 0.58, mfr * 0.32],
  ];
  mistPuffs.forEach(([cx, cy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // ==========================================================================
  // 9. ORGANIC MEANDERING RIVERS (4 BRANCHES)
  // Driven 100% by RIVER_SPLINES in worldData.ts
  // ==========================================================================
  ctx.save();
  const riverBranches = RIVER_SPLINES.map((s) => s.points.map((p) => wToC(p[0], p[1])));

  // Pass 1: Dark Blue Edge
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = Math.max(5.5, width * 0.009);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  riverBranches.forEach((b) => {
    drawSmoothSpline(ctx, b);
    ctx.stroke();
  });

  // Pass 2: Light Blue Water Body
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(3.6, width * 0.006);
  riverBranches.forEach((b) => {
    drawSmoothSpline(ctx, b);
    ctx.stroke();
  });

  // Pass 3: Delicate Water Shimmer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.3;
  riverBranches.forEach((b) => {
    drawSmoothSpline(ctx, b);
    ctx.stroke();
  });
  ctx.restore();

  // ==========================================================================
  // 10. WOODEN BRIDGES & CALDERA PIER BRIDGE
  // Driven 100% by BRIDGE_CONFIGS in worldData.ts
  // ==========================================================================
  ctx.save();
  BRIDGE_CONFIGS.forEach((br) => {
    const [bx, by] = wToC(br.x, br.z);
    const bLen = Math.max(18, width * 0.024);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-br.rotationY);

    // Standard Bridge spanning perpendicularly across river
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(-bLen / 2 - 1, -5, bLen + 2, 10);

    ctx.fillStyle = br.type === 'stone' ? '#94a3b8' : '#854d0e';
    ctx.fillRect(-bLen / 2, -4, bLen, 8);

    ctx.strokeStyle = br.type === 'stone' ? '#475569' : '#451a03';
    ctx.lineWidth = 1.0;
    for (let px = -bLen / 2 + 2; px <= bLen / 2 - 2; px += 3) {
      ctx.beginPath();
      ctx.moveTo(px, -4);
      ctx.lineTo(px, 4);
      ctx.stroke();
    }

    ctx.strokeStyle = br.type === 'stone' ? '#334155' : '#713f12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-bLen / 2, -4);
    ctx.lineTo(bLen / 2, -4);
    ctx.moveTo(-bLen / 2, 4);
    ctx.lineTo(bLen / 2, 4);
    ctx.stroke();

    ctx.restore();
  });
  ctx.restore();

  // ==========================================================================
  // 11. ROAD NETWORK (ROADS OVER CONTINENT)
  // Driven 100% by ROAD_SPLINES in worldData.ts
  // ==========================================================================
  ctx.save();
  ROAD_SPLINES.forEach((road) => {
    const pts = road.points.map((p) => wToC(p[0], p[1]));
    const isDesert = road.id.includes('solaria') || road.id.includes('desert');

    ctx.strokeStyle = isDesert ? 'rgba(180, 130, 50, 0.45)' : 'rgba(74, 54, 38, 0.45)';
    ctx.lineWidth = isDesert ? 3.6 : 4.0;
    drawSmoothSpline(ctx, pts);
    ctx.stroke();

    ctx.strokeStyle = isDesert ? '#d9be8b' : '#a3917a';
    ctx.lineWidth = isDesert ? 2.2 : 2.4;
    ctx.setLineDash([5, 4]);
    drawSmoothSpline(ctx, pts);
    ctx.stroke();
    ctx.setLineDash([]);
  });
  ctx.restore();

  // ==========================================================================
  // 12. ILLUSTRATED LANDMARK STRUCTURES & FEATURES
  // ==========================================================================
  ctx.save();

  // 12A. Golden Pyramids [-360, -520]
  const [pyrX, pyrY] = wToC(-360, -520);
  ctx.beginPath();
  ctx.moveTo(pyrX, pyrY - 16);
  ctx.lineTo(pyrX + 18, pyrY + 7);
  ctx.lineTo(pyrX - 18, pyrY + 7);
  ctx.closePath();
  ctx.fillStyle = '#eab308';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pyrX, pyrY - 16);
  ctx.lineTo(pyrX + 18, pyrY + 7);
  ctx.lineTo(pyrX + 2, pyrY + 7);
  ctx.closePath();
  ctx.fillStyle = '#ca8a04';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pyrX + 20, pyrY - 7);
  ctx.lineTo(pyrX + 34, pyrY + 9);
  ctx.lineTo(pyrX + 9, pyrY + 9);
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pyrX + 20, pyrY - 7);
  ctx.lineTo(pyrX + 34, pyrY + 9);
  ctx.lineTo(pyrX + 22, pyrY + 9);
  ctx.closePath();
  ctx.fillStyle = '#b45309';
  ctx.fill();

  // 12B. Solaria Oasis Pool & Palms [-420, -350]
  const [oasX, oasY] = wToC(-420, -350);
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.ellipse(oasX, oasY, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Palm trees
  const palmCoords = [
    [oasX - 11, oasY - 5],
    [oasX + 9, oasY - 7],
    [oasX + 12, oasY + 4],
  ];
  palmCoords.forEach(([px, py]) => {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py + 8);
    ctx.quadraticCurveTo(px + 2, py + 3, px, py);
    ctx.stroke();

    ctx.fillStyle = '#16a34a';
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(ang) * 4, py + Math.sin(ang) * 4, 4.5, 1.8, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 12C. World Boss Colosseum Titan Kuno [180, -560]
  const [cratX, cratY] = wToC(180, -560);
  ctx.fillStyle = '#9a3412';
  ctx.beginPath();
  ctx.ellipse(cratX, cratY, 34, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.ellipse(cratX, cratY, 25, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(cratX, cratY, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crater fissures
  ctx.strokeStyle = '#291003';
  ctx.lineWidth = 1.3;
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cratX + Math.cos(ang) * 15, cratY + Math.sin(ang) * 10);
    ctx.lineTo(cratX + Math.cos(ang) * 36, cratY + Math.sin(ang) * 24);
    ctx.stroke();
  }

  // 12C2. Sandworm Sinkhole Vortex (Kawah Pusaran Solaria [-840, -260])
  const [swX, swY] = wToC(-840, -260);
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.ellipse(swX, swY, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.ellipse(swX, swY, 15, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 12C2. Solaria Desert Village & Bazaar [-540, -420]
  const [desVilX, desVilY] = wToC(-540, -420);
  ctx.fillStyle = '#b45309';
  // Adobe mudbrick houses cluster
  ctx.fillRect(desVilX - 12, desVilY - 8, 10, 8);
  ctx.fillRect(desVilX + 3, desVilY - 9, 11, 9);
  ctx.fillRect(desVilX - 8, desVilY + 3, 9, 8);
  ctx.fillRect(desVilX + 4, desVilY + 4, 10, 7);
  // Village Oasis Well & Date Palms
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(desVilX, desVilY, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15803d';
  [-14, 14].forEach((px) => {
    ctx.beginPath();
    ctx.arc(desVilX + px, desVilY - 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 12D. Sultan Malik Grand Desert Kingdom & Reflecting Pool [-540, -540] (~150x150)
  const [sultX, sultY] = wToC(-540, -540);
  const [sultPlazaX, sultPlazaY] = wToC(-540, -495);
  // Courtyard low sandstone plaza frame
  ctx.fillStyle = 'rgba(217, 178, 120, 0.55)';
  ctx.fillRect(sultPlazaX - 32, sultPlazaY - 32, 64, 64);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(sultPlazaX - 32, sultPlazaY - 32, 64, 64);
  // Twin Symmetrical Turquoise Reflecting Pools flanking central marble walkway
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(sultX - 2.5, sultY + 10, 5, 24);
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(sultX - 8.5, sultY + 11, 4.5, 22);
  ctx.fillRect(sultX + 4.0, sultY + 11, 4.5, 22);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(sultX - 20, sultY - 7, 40, 18);
  // Onion dome
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(sultX, sultY - 9, 11, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sultX - 11, sultY - 9);
  ctx.quadraticCurveTo(sultX, sultY - 24, sultX, sultY - 24);
  ctx.quadraticCurveTo(sultX, sultY - 24, sultX + 11, sultY - 9);
  ctx.fill();
  // Spire
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sultX, sultY - 24);
  ctx.lineTo(sultX, sultY - 30);
  ctx.stroke();
  // Minarets
  [-18, 18].forEach((mx) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sultX + mx - 2.5, sultY - 20, 5, 31);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(sultX + mx, sultY - 20, 3.5, Math.PI, 0);
    ctx.fill();
  });

  // 12E. Astraea Expanded Imperial Capital City (170x170 at [575, -495])
  const [astX, astY] = wToC(575, -495);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(astX - 38, astY - 36, 76, 72);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(astX - 34, astY - 32, 68, 64);
  // Royal Districts & Grand Sun Palace in north quarter
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(astX - 16, astY - 31, 32, 20);
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(astX, astY - 24, 9, 0, Math.PI * 2);
  ctx.fill();
  // Central Marble Fountain Plaza
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(astX, astY + 4, 5, 0, Math.PI * 2);
  ctx.fill();
  // South Gate
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(astX, astY + 36, 6, Math.PI, 0);
  ctx.fill();
  // Corner towers with gold cones
  const astTowers = [
    [astX - 38, astY - 36],
    [astX + 38, astY - 36],
    [astX - 38, astY + 36],
    [astX + 38, astY + 36],
  ];
  astTowers.forEach(([tx, ty]) => {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(tx - 6.5, ty);
    ctx.lineTo(tx + 6.5, ty);
    ctx.lineTo(tx, ty - 13);
    ctx.closePath();
    ctx.fill();
  });

  // 12F. Puing Kastil Terbengkalai [580, -60]
  const [ruinX, ruinY] = wToC(580, -60);
  ctx.fillStyle = '#475569';
  ctx.fillRect(ruinX - 12, ruinY - 7, 24, 14);
  ctx.clearRect(ruinX - 5, ruinY - 7, 10, 5);
  ctx.fillStyle = '#334155';
  ctx.fillRect(ruinX - 14, ruinY - 14, 7, 21);

  // 12F2. Mage Tower Puncak Halilintar & Circular Arcane Ring Plaza [270, -260]
  const [mtX, mtY] = wToC(270, -260);
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.75)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(mtX, mtY, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#475569';
  ctx.fillRect(mtX - 8, mtY - 15, 16, 30);
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(mtX - 10, mtY - 15);
  ctx.lineTo(mtX + 10, mtY - 15);
  ctx.lineTo(mtX, mtY - 28);
  ctx.closePath();
  ctx.fill();

  // 12G. Desa Benteng Val-Kragor (110x110 at [580, 130], 4 Integrated Corner Watchtowers)
  const [valX, valY] = wToC(580, 130);
  ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
  ctx.fillRect(valX - 26, valY - 26, 52, 52);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.8;
  ctx.strokeRect(valX - 26, valY - 26, 52, 52);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(valX + 4, valY + 6);
  ctx.lineTo(valX + 14, valY - 9);
  ctx.lineTo(valX + 24, valY + 6);
  ctx.closePath();
  ctx.fill();
  [
    [-26, -26], [26, -26], [-26, 26], [26, 26],
  ].forEach(([wx, wy]) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(valX + wx - 4, valY + wy - 4, 8, 8);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(valX + wx - 4.5, valY + wy - 4);
    ctx.lineTo(valX + wx + 4.5, valY + wy - 4);
    ctx.lineTo(valX + wx, valY + wy - 11);
    ctx.closePath();
    ctx.fill();
  });

  // 12H. Lembah Batu Lumut [580, -120]
  const [mosX, mosY] = wToC(580, -120);
  ctx.fillStyle = '#65a30d';
  ctx.beginPath();
  ctx.ellipse(mosX, mosY, 22, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  const megaliths = [
    [mosX - 9, mosY - 2, 4.5, 12],
    [mosX + 2, mosY - 7, 5.5, 15],
    [mosX + 10, mosY + 1, 4.5, 11],
  ];
  megaliths.forEach(([gx, gy, gw, gh]) => {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(gx - gw / 2, gy - gh, gw, gh, 2);
    ctx.fill();
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(gx, gy - gh + 2, gw / 2, Math.PI, 0);
    ctx.fill();
  });

  // 12I. Desa Utama Sanctuary [20, -60]
  const [vilX, vilY] = wToC(20, -60);
  [-14, 8].forEach((hx) => {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(vilX + hx - 5, vilY - 2, 10, 8);
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(vilX + hx - 7, vilY - 2);
    ctx.lineTo(vilX + hx + 7, vilY - 2);
    ctx.lineTo(vilX + hx, vilY - 10);
    ctx.closePath();
    ctx.fill();
  });
  // Torii Gate
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(vilX + 18, vilY + 6);
  ctx.lineTo(vilX + 18, vilY - 6);
  ctx.moveTo(vilX + 26, vilY + 6);
  ctx.lineTo(vilX + 26, vilY - 6);
  ctx.moveTo(vilX + 15, vilY - 4);
  ctx.lineTo(vilX + 29, vilY - 4);
  ctx.stroke();

  // 12J. Pelabuhan Sanctuary [20, 20]
  const [harbX, harbY] = wToC(20, 20);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(harbX - 18, harbY, 36, 5);
  ctx.fillRect(harbX - 9, harbY + 5, 6, 15);
  ctx.fillRect(harbX + 9, harbY + 5, 6, 15);
  [-20, 20].forEach((sx) => {
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(harbX + sx - 8, harbY + 15);
    ctx.lineTo(harbX + sx + 8, harbY + 15);
    ctx.lineTo(harbX + sx + 6, harbY + 20);
    ctx.lineTo(harbX + sx - 6, harbY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(harbX + sx, harbY + 8);
    ctx.lineTo(harbX + sx, harbY + 15);
    ctx.stroke();
  });

  // ==========================================================================
  // 12K. NAUTICAL SHIPPING ROUTES (JALUR PELAYARAN KAPAL LAUT SELATAN & BARAT)
  // Rute garis putus-putus bahari menghubungkan Pelabuhan Sanctuary ke seluruh Kepulauan Nusantara
  // ==========================================================================
  const cal = ISLAND_ANCHORS.caldera;
  const calDx = cal.dx;
  const calDz = cal.dz;
  const lh = ISLAND_ANCHORS.lighthouse_island;
  const pir = ISLAND_ANCHORS.pirate_island;
  const reef = ISLAND_ANCHORS.rocky_reef_island;
  const feeders = ISLAND_ANCHORS.feeders_inn;
  const fk = ISLAND_ANCHORS.fortund_keep;
  const lam = ISLAND_ANCHORS.lamanglo;
  const nef = ISLAND_ANCHORS.ne_fortress_island;
  const dal = ISLAND_ANCHORS.dalger_outpost;
  const tul = ISLAND_ANCHORS.tulwind_heights;

  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 2.0;
  ctx.setLineDash([7, 5]);

  // Rute 1: Pelabuhan Sanctuary [20, 20] -> Pulau Mercusuar (melewati sisi Werner Pass)
  drawSmoothSpline(ctx, [
    wToC(20, 20),
    wToC(-130, 240),
    wToC(lh.x + 25, lh.z - 80),
    wToC(lh.x, lh.z),
  ]);
  ctx.stroke();

  // Rute 2: Pulau Mercusuar -> Dermaga Teluk Utara Kaldera Naga
  drawSmoothSpline(ctx, [
    wToC(lh.x, lh.z),
    wToC(lh.x + 90, lh.z + 170),
    wToC(cal.x - 45, 650 + calDz),
    wToC(cal.x, 716 + calDz),
  ]);
  ctx.stroke();

  // Rute 3: Pulau Mercusuar -> Pulau Reruntuhan Bajak Laut
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
  drawSmoothSpline(ctx, [
    wToC(lh.x, lh.z),
    wToC((lh.x + pir.x) * 0.5, (lh.z + pir.z) * 0.5 - 20),
    wToC(pir.x, pir.z),
  ]);
  ctx.stroke();

  // Rute 4: Samudra Barat -> Karang Terjal -> Benua Barat Daya (Feeders Inn)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
  drawSmoothSpline(ctx, [
    wToC(-560, 60),
    wToC(reef.x, reef.z),
    wToC(-1320, 360),
    wToC(feeders.x + 80, feeders.z),
  ]);
  ctx.stroke();

  // Rute 5: Dawmer Ocean (Feeders Inn -> Fortund Keep & Lamanglo -> Solaria Barat)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  drawSmoothSpline(ctx, [
    wToC(feeders.x + 60, feeders.z),
    wToC(-1880, -340),
    wToC(fk.x + 10, -780),
  ]);
  ctx.stroke();
  drawSmoothSpline(ctx, [
    wToC(-540, -540),
    wToC(-790, -860),
    wToC(lam.x + 30, lam.z + 65),
  ]);
  ctx.stroke();

  // Rute 6: Samudra Dalger (Astraea/Val-Kragor -> Dalger Outpost -> Benteng Timur Laut & Tulwind Heights)
  drawSmoothSpline(ctx, [
    wToC(685, -495),
    wToC(980, -280),
    wToC(1245, 25),
    wToC(1235, -670),
  ]);
  ctx.stroke();
  drawSmoothSpline(ctx, [
    wToC(595, 215),
    wToC(620, 520),
    wToC(620, 760),
  ]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // ==========================================================================
  // 12K-B. PUSARAN AIR WERNER PASS & LABEL NAMA SAMUDRA (DAWMER & DALGER OCEAN)
  // ==========================================================================
  {
    const [wpX, wpY] = wToC(WERNER_PASS_ANCHOR.x, WERNER_PASS_ANCHOR.z);
    ctx.save();
    const gVortex = ctx.createRadialGradient(wpX, wpY, 2, wpX, wpY, 16);
    gVortex.addColorStop(0, '#082f49');
    gVortex.addColorStop(0.45, 'rgba(14, 116, 144, 0.72)');
    gVortex.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = gVortex;
    ctx.beginPath();
    ctx.arc(wpX, wpY, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.4;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      const baseAngle = (arm / 3) * Math.PI * 2;
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const rad = 2 + t * 13;
        const a = baseAngle + t * 2.6;
        const px = wpX + Math.cos(a) * rad;
        const py = wpY + Math.sin(a) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Sea names
    ctx.font = 'italic bold 13px serif';
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.textAlign = 'center';
    const [dwX, dwY] = wToC(-1460, -290);
    ctx.fillText('Dawmer Ocean', dwX, dwY);
    const [dgX, dgY] = wToC(1380, -300);
    ctx.fillText('Dalger Ocean', dgX, dgY);
    ctx.restore();
  }

  // ==========================================================================
  // 12L. KEPULAUAN PERANTARA DI SELATAN & BARAT (RELOKASI ATOMIK)
  // ==========================================================================

  // 1. Pulau Mercusuar & Karang Pelaut (House Werner)
  const [lhX, lhY] = wToC(lh.x, lh.z);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(lhX, lhY, 24, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#65a30d';
  ctx.beginPath();
  ctx.ellipse(lhX - 2, lhY, 19, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(lhX + 12, lhY - 2, 12, 4);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(lhX - 4, lhY - 11, 8, 14);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(lhX - 4, lhY - 6, 8, 3);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(lhX - 3, lhY - 15, 6, 4);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
  ctx.beginPath();
  ctx.arc(lhX, lhY - 13, 14, 0, Math.PI * 2);
  ctx.fill();

  // 2. Pulau Reruntuhan Bajak Laut
  const [pirX, pirY] = wToC(pir.x, pir.z);
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(pirX, pirY, 24, 0.4 * Math.PI, 1.8 * Math.PI);
  ctx.lineTo(pirX - 6, pirY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(pirX + 8, pirY, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3e2723';
  ctx.save();
  ctx.translate(pirX + 9, pirY);
  ctx.rotate(0.35);
  ctx.fillRect(-6, -3, 12, 6);
  ctx.restore();

  // 3. Pulau Karang Terjal
  const [rfX, rfY] = wToC(reef.x, reef.z);
  ctx.fillStyle = '#334155';
  [-10, 0, 10].forEach((rx, i) => {
    ctx.beginPath();
    ctx.ellipse(rfX + rx, rfY + (i % 2) * 4, 8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(rfX, rfY - 2, 9, Math.PI, 0);
  ctx.stroke();

  // ==========================================================================
  // 12M. GUGUSAN 3 PULAU VULKANIK KALDERA NAGA (RELOKASI ATOMIK)
  // ==========================================================================
  const [swvX, swvY] = wToC(-138 + calDx, 892 + calDz);
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.ellipse(swvX, swvY, 16, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#44403c';
  ctx.beginPath();
  ctx.ellipse(swvX, swvY, 11, 9, -0.2, 0, Math.PI * 2);
  ctx.fill();

  const [nwvX, nwvY] = wToC(-128 + calDx, 772 + calDz);
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.ellipse(nwvX, nwvY, 15, 12, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.ellipse(nwvX, nwvY, 10, 8, 0.3, 0, Math.PI * 2);
  ctx.fill();

  const [br1StartX, br1StartY] = wToC(-112 + calDx, 878 + calDz);
  const [br1EndX, br1EndY] = wToC(-82 + calDx, 868 + calDz);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(br1StartX, br1StartY);
  ctx.lineTo(br1EndX, br1EndY);
  ctx.stroke();

  const [br2StartX, br2StartY] = wToC(-102 + calDx, 785 + calDz);
  const [br2EndX, br2EndY] = wToC(-72 + calDx, 795 + calDz);
  ctx.beginPath();
  ctx.moveTo(br2StartX, br2StartY);
  ctx.lineTo(br2EndX, br2EndY);
  ctx.stroke();

  const [volX, volY] = wToC(cal.x, cal.z);
  const [dockX, dockY] = wToC(cal.x, 716 + calDz);
  const [bridgeStartX, bridgeStartY] = wToC(cal.x, 749 + calDz);
  const [bridgeEndX, bridgeEndY] = wToC(cal.x, 789 + calDz);
  const [rimN_X, rimN_Y] = wToC(cal.x, cal.z - 88);
  const [rimE_X] = wToC(cal.x + 88, cal.z);
  const [islE_X] = wToC(cal.x + 54, cal.z);
  const outerPx = Math.max(36, (rimE_X - volX) * 1.32);
  const lavaPx = Math.max(24, rimE_X - volX);
  const islandPx = Math.max(15, islE_X - volX);

  // ==========================================================================
  // 12N. AKSEN ILUSTRASI 6 WILAYAH KEPULAUAN BARU (RELATIF TERHADAP ISLAND_ANCHORS)
  // ==========================================================================
  // 0. Benua Barat Daya: Elemrone (menara putih-hijau-emas), Drevon Walls (gerbang atap merah), Feeders Inn & Cobblers Way
  {
    const elemAnc = ISLAND_ANCHORS.elemrone;
    const drevAnc = ISLAND_ANCHORS.drevon_walls;
    const cobbAnc = ISLAND_ANCHORS.cobblers_way;

    // Elemrone menara putih berkubah hijau-emas
    const [elX, elY] = wToC(elemAnc.x, elemAnc.z);
    for (const [ox, oy, r] of [[-7, -4, 3.2], [7, -4, 3.2], [0, -8, 4.2], [-6, 4, 2.8], [6, 4, 2.8]]) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(elX + ox - r * 0.65, elY + oy - r * 1.4, r * 1.3, r * 1.8);
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(elX + ox, elY + oy - r * 1.4, r * 0.75, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(elX + ox, elY + oy - r * 2.1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drevon Walls gerbang atap merah
    const [drX, drY] = wToC(drevAnc.x, drevAnc.z);
    ctx.fillStyle = '#475569';
    ctx.fillRect(drX - 11, drY - 3, 22, 6);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(drX - 5, drY - 8, 10, 6);

    // Feeders Inn dermaga & kedai kayu
    const [fdX, fdY] = wToC(feeders.x, feeders.z);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(fdX - 6, fdY - 4, 12, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(fdX + 8, fdY - 2, 10, 4);

    // Cobblers Way jalan berbatu selatan
    ctx.strokeStyle = 'rgba(180, 165, 140, 0.78)';
    ctx.lineWidth = 2.2;
    drawSmoothSpline(ctx, [
      wToC(cobbAnc.x - 16, cobbAnc.z - 80),
      wToC(cobbAnc.x, cobbAnc.z),
      wToC(cobbAnc.x + 10, cobbAnc.z + 55),
    ]);
    ctx.stroke();
  }

  // 1. Fortund Keep (jembatan batu barat + benteng utara + pelabuhan selatan)
  {
    const [fkBridgeA_X, fkBridgeA_Y] = wToC(fk.x - 155, fk.z - 90);
    const [fkBridgeB_X, fkBridgeB_Y] = wToC(fk.x - 115, fk.z - 90);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(fkBridgeA_X, fkBridgeA_Y);
    ctx.lineTo(fkBridgeB_X, fkBridgeB_Y);
    ctx.stroke();

    const [fkKeepX, fkKeepY] = wToC(fk.x + 120, fk.z - 115);
    ctx.fillStyle = '#57534e';
    ctx.fillRect(fkKeepX - 10, fkKeepY - 7, 20, 14);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(fkKeepX - 6, fkKeepY - 10, 12, 6);
  }

  // 2. Lamanglo (monolit merah karat)
  {
    const [lmX, lmY] = wToC(lam.x, lam.z);
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(lmX, lmY, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Pulau Benteng Timur Laut (tembok benteng punggung bukit + kilau es selatan)
  {
    const [nefWallN_X, nefWallN_Y] = wToC(nef.x - 14, nef.z - 115);
    const [nefWallS_X, nefWallS_Y] = wToC(nef.x - 6, nef.z + 82);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(nefWallN_X, nefWallN_Y);
    ctx.lineTo(nefWallS_X, nefWallS_Y);
    ctx.stroke();

    const [nefX, nefY] = wToC(nef.x - 10, nef.z + 25);
    ctx.fillStyle = '#475569';
    ctx.fillRect(nefX - 8, nefY - 8, 16, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(nefX - 5, nefY - 5, 10, 10);
  }

  // 4. Dalger Outpost (menara batu pelaut)
  {
    const [dgOutX, dgOutY] = wToC(dal.x - 48, dal.z - 18);
    ctx.fillStyle = '#334155';
    ctx.fillRect(dgOutX - 4, dgOutY - 6, 8, 12);
  }

  // 5. Tulwind Heights (puncak batu kelabu & kolam lava tenggara)
  {
    const [tlX, tlY] = wToC(tul.x, tul.z - 60);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.moveTo(tlX - 18, tlY + 14);
    ctx.lineTo(tlX, tlY - 18);
    ctx.lineTo(tlX + 18, tlY + 14);
    ctx.closePath();
    ctx.fill();

    for (const [lxOff, lzOff, lr] of [[130, 155, 5], [195, 190, 6], [155, 215, 4.5]]) {
      const [poolX, poolY] = wToC(tul.x + lxOff, tul.z + lzOff);
      ctx.fillStyle = 'rgba(234, 88, 12, 0.9)';
      ctx.beginPath();
      ctx.arc(poolX, poolY, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dinding kawah basalt luar (radius 88..132)
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.ellipse(volX, volY, outerPx, outerPx * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.ellipse(volX, volY, lavaPx * 1.15, lavaPx * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Danau Lahar membara mengelilingi seluruh pulau altar (radius 54..88)
  const lavaGrad = ctx.createRadialGradient(volX, volY, islandPx * 0.85, volX, volY, lavaPx);
  lavaGrad.addColorStop(0, '#ea580c');
  lavaGrad.addColorStop(0.55, '#f97316');
  lavaGrad.addColorStop(0.85, '#dc2626');
  lavaGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = lavaGrad;
  ctx.beginPath();
  ctx.ellipse(volX, volY, lavaPx, lavaPx * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulau Altar Utama Basalt-Obsidian di tengah danau lahar (radius ~54)
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.ellipse(volX, volY, islandPx, islandPx * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Retakan magma & Altar Rune Naga di pusat kawah [40, 840]
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(volX, volY, 8.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Jalan masuk daratan utara & Jembatan Obsidian Agung [40, 749] -> [40, 789] melintasi lahar
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(dockX, dockY);
  ctx.lineTo(rimN_X, rimN_Y);
  ctx.stroke();

  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 7.0;
  ctx.beginPath();
  ctx.moveTo(bridgeStartX, bridgeStartY);
  ctx.lineTo(bridgeEndX, bridgeEndY);
  ctx.stroke();
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(bridgeStartX, bridgeStartY);
  ctx.lineTo(bridgeEndX, bridgeEndY);
  ctx.stroke();

  // Dermaga Kayu Hangus di Teluk Utara [40, 716]
  ctx.fillStyle = '#18181b';
  ctx.fillRect(dockX - 4, dockY - 6, 8, 12);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(dockX - 4, dockY - 6, 8, 12);

  ctx.restore();

  // ==========================================================================
  // 13. CLEAN OUTLINED LANDMARK LABELS WITH DARK BACKDROP PILLS (ANTI-COLLISION)
  // ==========================================================================
  if (showLandmarkLabels) {
    WORLD_LANDMARKS.filter((lm) => !lm.isSubLocation).forEach((lm) => {
      const [lx, ly] = wToC(lm.x, lm.z);
      const textX = lx;
      const textY = lm.labelPosition === 'above' ? ly - 26 : ly + 26;

      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      const textWidth = ctx.measureText(lm.nameId).width;
      const pillW = textWidth + 14;
      const pillH = 18;
      const pillX = textX - pillW / 2;
      const pillY = textY - pillH / 2;

      ctx.fillStyle = 'rgba(10, 15, 29, 0.78)';
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();

      drawOutlinedText(ctx, lm.nameId, textX, textY + 3.5, 11, '#ffffff', 'center');
      ctx.restore();
    });
  }

  ctx.restore();
}
