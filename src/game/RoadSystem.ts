import * as THREE from 'three';
import {
  createInstancedStreetLamps,
  createDesertOilLanternMesh,
  createSuspensionBridgeMesh,
  createStoneArchBridgeMesh,
  createStoneBridgePierMesh,
} from './3d/models';
import { WorldCollider } from './3d/world';
import {
  ROAD_NETWORK,
  ROAD_SPLINES,
  BRIDGE_CONFIGS,
  WORLD_LANDMARKS,
  BridgeDef,
  isPointOnBridgeDeck,
  getDistanceToRiver,
  getDesertFactor,
  WATER_LEVEL,
} from './3d/worldData';

export type RoadBiomeType = 'plains' | 'desert';

export interface RoadRouteDef {
  id: string;
  name: string;
  biome: RoadBiomeType;
  width: number;
  controlPoints: [number, number][]; // [X, Z] waypoints
  colorHex: number;
  canvasStroke: string;
  canvasDash: number[];
  canvasWidth: number;
}

export interface RoadJunctionDef {
  id: string;
  name: string;
  pos: [number, number]; // [X, Z] waypoint intersection
  signPos: [number, number]; // [X, Z] exact signpost world position beside the road
  signDirections: Array<{ label: string; angle: number }>;
}

export function isRiverZone(x: number, z: number, margin = 8.5): boolean {
  return getDistanceToRiver(x, z) < margin;
}

/**
 * 1. TATA LETAK RUTE EKSPLISIT (ROAD_NETWORK)
 * Terhubung langsung ke gerbang setiap lokasi dan tidak memotong sungai sembarangan.
 */
export const ROAD_ROUTE_DEFS: RoadRouteDef[] = ROAD_NETWORK.map((r) => {
  const isDesert = r.id.includes('solaria') || r.id.includes('desert');
  return {
    id: r.id,
    name: r.name,
    biome: isDesert ? 'desert' : 'plains',
    width: r.width,
    controlPoints: r.points,
    colorHex: isDesert ? 0xd9be8b : 0x8c7a65,
    canvasStroke: isDesert ? '#d9be8b' : '#a3917a',
    canvasDash: r.id.includes('moss') ? [3, 3] : (isDesert ? [] : [6, 4]),
    canvasWidth: isDesert ? 3.4 : 2.8,
  };
});

/**
 * Persimpangan Jalan Utama & Papan Petunjuk Arah
 */
export const ROAD_JUNCTIONS: RoadJunctionDef[] = [
  {
    id: 'jct_village_east',
    name: 'Gerbang Timur Desa Utama',
    pos: [52, -60],
    signPos: [52, -66.5],
    signDirections: [
      { label: 'Mage Tower & Astraea ->', angle: 0.0 },
      { label: '<- Alun-Alun Sanctuary', angle: Math.PI },
    ],
  },
  {
    id: 'jct_bridge_east',
    name: 'Pangkal Timur Jembatan Astraea',
    pos: [122, -62],
    signPos: [122, -69],
    signDirections: [
      { label: 'Puncak Mage Tower ->', angle: -Math.PI * 0.25 },
      { label: '<- Jembatan & Desa Utama', angle: Math.PI },
    ],
  },
  {
    id: 'jct_mage_ring_sw',
    name: 'Gerbang Barat Daya Bundaran Sihir',
    pos: [244, -241],
    signPos: [237, -245],
    signDirections: [
      { label: 'Mage Tower & Astraea ->', angle: -Math.PI * 0.25 },
      { label: '<- Jembatan & Desa Utama', angle: Math.PI * 0.75 },
    ],
  },
  {
    id: 'jct_mage_ring_ne',
    name: 'Simpang Kekaisaran Bundaran Mage Tower',
    pos: [298, -286],
    signPos: [291, -294],
    signDirections: [
      { label: 'Ibukota Emas Astraea ->', angle: -0.35 },
      { label: 'Val-Kragor & Puing Kastil ->', angle: Math.PI * 0.35 },
      { label: '<- Mage Tower', angle: Math.PI * 0.85 },
    ],
  },
  {
    id: 'jct_astraea_gate',
    name: 'Gerbang Selatan Ibukota Astraea',
    pos: [575, -400],
    signPos: [567, -400],
    signDirections: [
      { label: 'Gerbang Selatan Astraea ->', angle: -Math.PI * 0.5 },
      { label: '<- Bundaran Mage Tower', angle: Math.PI * 0.72 },
    ],
  },
  {
    id: 'jct_valkragor_bridge',
    name: 'Simpang Selatan Jembatan Val-Kragor',
    pos: [384, -165],
    signPos: [391, -162],
    signDirections: [
      { label: 'Puing Kastil & Val-Kragor ->', angle: Math.PI * 0.3 },
      { label: '<- Jembatan & Mage Tower', angle: -Math.PI * 0.5 },
    ],
  },
  {
    id: 'jct_puing_kastil',
    name: 'Persimpangan Puing Kastil & Hutan Kabut',
    pos: [533, -43],
    signPos: [525, -40],
    signDirections: [
      { label: 'Lembah Lumut & Hutan Kabut ->', angle: -Math.PI * 0.35 },
      { label: 'Benteng Val-Kragor ->', angle: Math.PI * 0.4 },
      { label: '<- Mage Tower', angle: -Math.PI * 0.8 },
    ],
  },
  {
    id: 'jct_valkragor_gate',
    name: 'Ambang Luar Gerbang Benteng Val-Kragor',
    pos: [580, 64],
    signPos: [572, 62],
    signDirections: [
      { label: 'Gerbang Utara Val-Kragor ->', angle: Math.PI * 0.5 },
      { label: '<- Puing Kastil & Hutan Kabut', angle: -Math.PI * 0.55 },
    ],
  },
  {
    id: 'jct_harbor_apron',
    name: 'Pangkal Jalan Pelabuhan Sanctuary',
    pos: [20, -6],
    signPos: [13.5, -6],
    signDirections: [
      { label: 'Dermaga Pelabuhan & Kapal ->', angle: Math.PI * 0.5 },
      { label: '<- Alun-Alun Desa Utama', angle: -Math.PI * 0.5 },
    ],
  },
  {
    id: 'jct_desert_bridge',
    name: 'Simpang Utara Jembatan Gurun Solaria',
    pos: [-106, -196],
    signPos: [-98, -192],
    signDirections: [
      { label: 'Oase & Desa Gurun Solaria ->', angle: -Math.PI * 0.85 },
      { label: '<- Jembatan & Desa Utama', angle: 0.45 },
    ],
  },
  {
    id: 'jct_desert_village',
    name: 'Gerbang Bazaar Desa Gurun Solaria',
    pos: [-532, -412],
    signPos: [-524, -408],
    signDirections: [
      { label: 'Istana Sultan Malik ->', angle: -Math.PI * 0.5 },
      { label: '<- Oase Solaria & Kafilah', angle: 0.55 },
    ],
  },
];

export interface SampledRoad {
  def: RoadRouteDef;
  curve: THREE.CatmullRomCurve3;
  points: THREE.Vector3[]; // Dense spline points spaced ~1.4 units
  points2D: [number, number][]; // [X, Z] for 2D map
  coarsePoints2D: [number, number][]; // [X, Z] spaced ~3.5 units for fast collision
  bbox: { minX: number; maxX: number; minZ: number; maxZ: number };
}

let cachedSampledRoads: SampledRoad[] | null = null;

export function getSampledRoads(): SampledRoad[] {
  if (cachedSampledRoads) return cachedSampledRoads;

  cachedSampledRoads = ROAD_ROUTE_DEFS.map((route) => {
    const v3s = route.controlPoints.map((p) => new THREE.Vector3(p[0], 0, p[1]));
    const curve = new THREE.CatmullRomCurve3(v3s, false, 'centripetal');
    const length = curve.getLength();

    // 1. DENSE CURVE SAMPLING (setiap interval ~1.2 s/d 1.5 unit)
    const divisions = Math.max(8, Math.floor(length / 1.4));
    const points = curve.getSpacedPoints(divisions);
    const points2D: [number, number][] = points.map((p) => [p.x, p.z]);

    // 2. Coarse points for fast O(1) collision query (step ~3.5 units)
    const coarseDivisions = Math.max(4, Math.floor(length / 3.5));
    const coarsePoints = curve.getSpacedPoints(coarseDivisions);
    const coarsePoints2D: [number, number][] = coarsePoints.map((p) => [p.x, p.z]);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const pad = route.width * 0.5 + 2.0;

    return {
      def: route,
      curve,
      points,
      points2D,
      coarsePoints2D,
      bbox: {
        minX: minX - pad,
        maxX: maxX + pad,
        minZ: minZ - pad,
        maxZ: maxZ + pad,
      },
    };
  });

  return cachedSampledRoads;
}

// Distance from point (px, pz) to line segment (x1, z1)-(x2, z2) squared
function distToSegmentSq(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const l2 = dx * dx + dz * dz;
  if (l2 === 0) return (px - x1) * (px - x1) + (pz - z1) * (pz - z1);
  let t = ((px - x1) * dx + (pz - z1) * dz) / l2;
  t = Math.max(0, Math.min(1, t));
  const ex = px - (x1 + t * dx);
  const ez = pz - (z1 + t * dz);
  return ex * ex + ez * ez;
}

/**
 * CLEARING VEGETASI & ASSET & VELOCITY BOOST
 * Helper ultra-cepat untuk mendeteksi apakah suatu titik (x, z) berada di atas jalan.
 */
export function isPointOnRoad(x: number, z: number): boolean {
  const roads = getSampledRoads();

  for (let r = 0; r < roads.length; r++) {
    const road = roads[r];
    // Quick AABB test first
    if (x < road.bbox.minX || x > road.bbox.maxX || z < road.bbox.minZ || z > road.bbox.maxZ) {
      continue;
    }

    const thresholdSq = Math.pow(road.def.width * 0.5 + 0.6, 2);
    const pts = road.coarsePoints2D;

    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= thresholdSq) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Smooth terrain vertex-color path blending factor (0..1) along ROAD_NETWORK.
 * Returns warm earthy brown inside plains/forest, light sand in desert, and warm stone near towns.
 */
export function getRoadVertexColorBlend(
  x: number,
  z: number
): { blend: number; isDesert: boolean; isNearCity: boolean } {
  const roads = getSampledRoads();
  let maxBlend = 0;
  let isDesert = getDesertFactor(x, z) >= 0.45;

  for (let r = 0; r < roads.length; r++) {
    const road = roads[r];
    const outerMargin = 2.0;
    if (
      x < road.bbox.minX - outerMargin ||
      x > road.bbox.maxX + outerMargin ||
      z < road.bbox.minZ - outerMargin ||
      z > road.bbox.maxZ + outerMargin
    ) {
      continue;
    }

    const halfW = road.def.width * 0.5;
    const innerR = halfW * 0.62;
    const outerR = halfW + 1.65;
    const outerRSq = outerR * outerR;
    const pts = road.coarsePoints2D;
    let bestDistSq = Infinity;

    for (let i = 0; i < pts.length - 1; i++) {
      const dSq = distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (dSq < bestDistSq) bestDistSq = dSq;
    }

    if (bestDistSq < outerRSq) {
      const dist = Math.sqrt(bestDistSq);
      let b = 1.0;
      if (dist > innerR) {
        const t = Math.max(0, Math.min(1, (dist - innerR) / (outerR - innerR)));
        b = 1.0 - t * t * (3 - 2 * t);
      }
      if (b > maxBlend) {
        maxBlend = b;
        if (road.def.biome === 'desert') isDesert = true;
      }
    }
  }

  if (maxBlend <= 0.001) {
    return { blend: 0, isDesert, isNearCity: false };
  }

  const isNearCity =
    Math.hypot(x - 20, z - -60) <= 52 ||
    Math.hypot(x - 575, z - -495) <= 122 ||
    Math.hypot(x - 580, z - 130) <= 86 ||
    Math.hypot(x - -540, z - -470) <= 95 ||
    Math.hypot(x - 270, z - -260) <= 42;

  return { blend: maxBlend, isDesert, isNearCity };
}

/**
 * Mendeteksi apakah titik berada terlalu dekat dengan jalan (buffer margin).
 * Digunakan agar penempatan vegetasi instanced mesh tidak menabrak jalur pejalan kaki.
 */
export function isPointNearRoad(x: number, z: number, margin = 3.5): boolean {
  const roads = getSampledRoads();

  for (let r = 0; r < roads.length; r++) {
    const road = roads[r];
    if (
      x < road.bbox.minX - margin ||
      x > road.bbox.maxX + margin ||
      z < road.bbox.minZ - margin ||
      z > road.bbox.maxZ + margin
    ) {
      continue;
    }

    const thresholdSq = Math.pow(road.def.width * 0.5 + margin, 2);
    const pts = road.coarsePoints2D;

    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= thresholdSq) {
        return true;
      }
    }
  }

  return false;
}

/**
 * CONTINUOUS RIBBON STRIP DENGAN DENSE SAMPLING & BEBAS Z-FIGHTING
 * Membangun pita geometri tunggal bersambung:
 * - Kerapatan sampling ~1.4 unit mengikuti kurva spline Catmull-Rom.
 * - Tangent & normal horizontal dihitung di setiap titik untuk quad strip presisi.
 * - Proyeksi ketinggian: vertex.y = getTerrainHeight(x, z) + 0.05.
 * - Pada bentang jembatan gantung [136..154, 47], ketinggian dikunci rata dengan dek kayu (Y = 1.35).
 * - Polygon offset (factor: -3, units: -3) agar renderer GPU memprioritaskan render jalan di atas tanah.
 */
function createContinuousRibbonMesh(
  points: THREE.Vector3[],
  width: number,
  yFunc: (x: number, z: number) => number,
  biome: RoadBiomeType
): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  const halfW = width * 0.5;
  const stoneColor = new THREE.Color(0x7c7972); // Batu abu-abu alami Desa Utama & padang rumput
  const desertColor = new THREE.Color(0xd9be8b); // Pasir keemasan Gurun Solaria
  const tmpColor = new THREE.Color();

  let totalDist = 0;

  for (let i = 0; i < points.length; i++) {
    const cur = points[i];

    let dx = 0;
    let dz = 0;
    if (i < points.length - 1) {
      dx = points[i + 1].x - cur.x;
      dz = points[i + 1].z - cur.z;
    } else {
      dx = cur.x - points[i - 1].x;
      dz = cur.z - points[i - 1].z;
    }
    const len = Math.hypot(dx, dz) || 1;
    if (i > 0) totalDist += Math.hypot(cur.x - points[i - 1].x, cur.z - points[i - 1].z);

    const nx = -dz / len;
    const nz = dx / len;

    const leftX = cur.x + nx * halfW;
    const leftZ = cur.z + nz * halfW;
    const rightX = cur.x - nx * halfW;
    const rightZ = cur.z - nz * halfW;

    const centerY = yFunc(cur.x, cur.z);
    let leftY = Math.max(yFunc(leftX, leftZ), centerY) + 0.065;
    let rightY = Math.max(yFunc(rightX, rightZ), centerY) + 0.065;

    // PENYELARASAN HALUS PANGKAL JEMBATAN AGAR TIDAK ADA PUNCAK TANAH MENEMBUS JALAN:
    for (const b of BRIDGE_CONFIGS) {
      const dxB = cur.x - b.x;
      const dzB = cur.z - b.z;
      const cos = Math.cos(b.rotationY);
      const sin = Math.sin(b.rotationY);
      const lx = dxB * cos - dzB * sin;
      const lz = dxB * sin + dzB * cos;
      if (Math.abs(lx) <= b.length * 0.5 + 8.0 && Math.abs(lz) <= b.width * 0.95) {
        const edgeDist = Math.max(0, Math.abs(lx) - b.length * 0.5);
        const lipT = Math.max(0, Math.min(1, 1 - edgeDist / 8.0));
        const targetBridgeY = b.y + 0.04;
        leftY = leftY + (targetBridgeY - leftY) * lipT;
        rightY = rightY + (targetBridgeY - rightY) * lipT;
      }
    }

    positions.push(leftX, leftY, leftZ, rightX, rightY, rightZ);
    uvs.push(0, totalDist / 3.2, 1, totalDist / 3.2);

    const dFactorL = biome === 'desert' ? Math.max(getDesertFactor(leftX, leftZ), leftX < -310 ? 1 : 0) : getDesertFactor(leftX, leftZ);
    const dFactorR = biome === 'desert' ? Math.max(getDesertFactor(rightX, rightZ), rightX < -310 ? 1 : 0) : getDesertFactor(rightX, rightZ);
    tmpColor.copy(stoneColor).lerp(desertColor, dFactorL);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    tmpColor.copy(stoneColor).lerp(desertColor, dFactorR);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b);

    // Quad Strip Triangles: Hentikan pita jalan di bentang jembatan, ramp, dan zona air sungai agar 0% tembusan
    if (i < points.length - 1) {
      const next = points[i + 1];
      const midX = (cur.x + next.x) * 0.5;
      const midZ = (cur.z + next.z) * 0.5;
      const midY = (leftY + rightY) * 0.5;
      const insideBridgeSpan =
        isPointOnBridgeDeck(midX, midZ, 1.6) ||
        isPointOnBridgeDeck(cur.x, cur.z, 0.8) ||
        isPointOnBridgeDeck(next.x, next.z, 0.8);
      const insideRiverWater = midY <= WATER_LEVEL + 0.25 && isRiverZone(midX, midZ, 9.0);
      if (!insideBridgeSpan && !insideRiverWater) {
        const v0 = i * 2;
        const v1 = i * 2 + 1;
        const v2 = (i + 1) * 2;
        const v3 = (i + 1) * 2 + 1;
        indices.push(v0, v1, v2);
        indices.push(v2, v1, v3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const isPlains = biome === 'plains';
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: isPlains ? 0.95 : 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 2A. EFEK BATU KERIKIL & LEMPENGAN BATU CEPER (PLAINS MEDIEVAL COBBLESTONE DIRT TRAIL)
 * Generate instanced mesh berupa lempengan batu ceper pipih (low-poly round pebbles & stone slabs,
 * ukuran acak 0.3 - 0.7 unit, warna abu-abu batu #6b6965) dengan kepadatan 3-5 batu per meter jalan
 * serta batu batas jalan (border stones) di tepian jalan.
 */
function createCobblestoneDetailMesh(
  roads: SampledRoad[],
  yFunc: (x: number, z: number) => number
): THREE.InstancedMesh {
  const stoneGeo = new THREE.CylinderGeometry(0.48, 0.54, 0.05, 6);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b6965, // Abu-abu batu (#6b6965)
    roughness: 0.88,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const dummy = new THREE.Object3D();
  const matrices: THREE.Matrix4[] = [];

  let seed = 42;
  function prng(): number {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  roads.forEach((road) => {
    const pts = road.points;
    const halfW = road.def.width * 0.5;

    for (let i = 0; i < pts.length - 1; i++) {
      const cur = pts[i];
      const next = pts[i + 1];
      if (getDesertFactor(cur.x, cur.z) >= 0.65) continue;

      // Jangan spawn batu di atas jembatan, ramp pendekatan, zona air sungai, atau di dalam tembok benteng/istana
      if (Math.abs(cur.z - 47) <= 3.0 && cur.x >= 135.5 && cur.x <= 154.5) continue;
      if (isPointOnBridgeDeck(cur.x, cur.z, 3.8)) continue;
      if (isRiverZone(cur.x, cur.z, 9.0)) continue;
      if (yFunc(cur.x, cur.z) <= WATER_LEVEL + 0.25) continue;

      const dx = next.x - cur.x;
      const dz = next.z - cur.z;
      const segLen = Math.hypot(dx, dz) || 1;
      const nx = -dz / segLen;
      const nz = dx / segLen;

      // Kepadatan: 3-5 batu per meter jalan
      const numStones = Math.max(3, Math.min(6, Math.round(segLen * 3.6)));

      for (let k = 0; k < numStones; k++) {
        const s = (k + 0.3 + prng() * 0.5) / numStones;
        const cx = cur.x + dx * s;
        const cz = cur.z + dz * s;

        // Sebar acak lempengan batu ceper di permukaan jalan
        const lateral = (prng() - 0.5) * (halfW * 1.55);
        const px = cx + nx * lateral;
        const pz = cz + nz * lateral;
        const py = yFunc(px, pz) + 0.052;

        const stoneSize = 0.32 + prng() * 0.36; // Ukuran acak 0.3 - 0.7 unit
        const stoneHeight = 0.5 + prng() * 0.5;
        const rotY = prng() * Math.PI * 2;

        dummy.position.set(px, py, pz);
        dummy.rotation.set((prng() - 0.5) * 0.06, rotY, (prng() - 0.5) * 0.06);
        dummy.scale.set(stoneSize, stoneHeight, stoneSize);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }

      // Batu batas jalan (border stones) sesekali di tepian kiri-kanan jalan
      if (i % 2 === 0) {
        const side = i % 4 === 0 ? 1 : -1;
        const borderLateral = side * (halfW * 0.94 + prng() * 0.22);
        const bx = cur.x + nx * borderLateral;
        const bz = cur.z + nz * borderLateral;
        const by = yFunc(bx, bz) + 0.054;
        const bSize = 0.42 + prng() * 0.32;

        dummy.position.set(bx, by, bz);
        dummy.rotation.set((prng() - 0.5) * 0.1, prng() * Math.PI * 2, (prng() - 0.5) * 0.1);
        dummy.scale.set(bSize, 0.7 + prng() * 0.5, bSize);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
  });

  const instancedMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, matrices.length);
  for (let m = 0; m < matrices.length; m++) {
    instancedMesh.setMatrixAt(m, matrices[m]);
  }
  instancedMesh.instanceMatrix.needsUpdate = true;
  instancedMesh.geometry.computeBoundingSphere();
  instancedMesh.frustumCulled = false;
  instancedMesh.castShadow = false;
  instancedMesh.userData.noCastShadow = true;
  instancedMesh.receiveShadow = true;
  return instancedMesh;
}

/**
 * 2B. LEMPENGAN BATU PASIR (SANDSTONE PAVERS) DI JALUR GURUN
 * Menaburkan lempengan batu pipih warna pasir bakar (#bfa16a) di dekat area bazaar dan istana sultan.
 */
function createSandstonePaversMesh(
  road: SampledRoad,
  yFunc: (x: number, z: number) => number
): THREE.InstancedMesh {
  const paverGeo = new THREE.CylinderGeometry(0.65, 0.72, 0.05, 7);
  const paverMat = new THREE.MeshStandardMaterial({
    color: 0xbfa16a, // Pasir bakar (#bfa16a)
    roughness: 0.84,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const dummy = new THREE.Object3D();
  const matrices: THREE.Matrix4[] = [];

  let seed = 137;
  function prng(): number {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  const pts = road.points;
  const halfW = road.def.width * 0.5;

  for (let i = 0; i < pts.length - 1; i++) {
    const cur = pts[i];
    const next = pts[i + 1];

    // Bebaskan pita jembatan, ramp pendekatan, dan zona perairan dari taburan batu pasir
    if (getDesertFactor(cur.x, cur.z) < 0.45) continue;
    if (isPointOnBridgeDeck(cur.x, cur.z, 3.8)) continue;
    if (isRiverZone(cur.x, cur.z, 9.0)) continue;
    if (yFunc(cur.x, cur.z) <= WATER_LEVEL + 0.25) continue;

    const dx = next.x - cur.x;
    const dz = next.z - cur.z;
    const segLen = Math.hypot(dx, dz) || 1;
    const nx = -dz / segLen;
    const nz = dx / segLen;

    // Konsentrasi tinggi di dekat bazaar Desa Gurun (X: 105..165, Z: -255..-235) dan dekat Istana Sultan (X >= 365, Z <= -440)
    const isNearBazaar = cur.x >= 105 && cur.x <= 165 && Math.abs(cur.z - (-245)) <= 25;
    const isNearPalace = cur.x >= 365 && cur.z <= -440;
    const paverCount = isNearBazaar || isNearPalace
      ? Math.max(2, Math.round(segLen * 2.2))
      : (i % 2 === 0 ? 1 : 0);

    for (let k = 0; k < paverCount; k++) {
      const s = (k + 0.4 + prng() * 0.4) / (paverCount || 1);
      const cx = cur.x + dx * s;
      const cz = cur.z + dz * s;

      const lateral = (prng() - 0.5) * (halfW * 1.5);
      const px = cx + nx * lateral;
      const pz = cz + nz * lateral;
      const py = yFunc(px, pz) + 0.052;

      const paverSize = 0.55 + prng() * 0.45;
      const rotY = prng() * Math.PI * 2;

      dummy.position.set(px, py, pz);
      dummy.rotation.set((prng() - 0.5) * 0.05, rotY, (prng() - 0.5) * 0.05);
      dummy.scale.set(paverSize, 0.6 + prng() * 0.4, paverSize);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
  }

  const instancedMesh = new THREE.InstancedMesh(paverGeo, paverMat, matrices.length);
  for (let m = 0; m < matrices.length; m++) {
    instancedMesh.setMatrixAt(m, matrices[m]);
  }
  instancedMesh.instanceMatrix.needsUpdate = true;
  instancedMesh.geometry.computeBoundingSphere();
  instancedMesh.frustumCulled = false;
  instancedMesh.castShadow = false;
  instancedMesh.userData.noCastShadow = true;
  instancedMesh.receiveShadow = true;
  return instancedMesh;
}

/**
 * Papan Petunjuk Arah Kayu Abad Pertengahan
 */
export function createRoadSignpostMesh(junction: RoadJunctionDef): THREE.Group {
  const group = new THREE.Group();
  group.name = `Signpost_${junction.id}`;

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4a3525,
    roughness: 0.85,
    metalness: 0.05,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    color: 0xa07855,
    roughness: 0.8,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2b2d42,
    roughness: 0.6,
    metalness: 0.8,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.9,
  });

  const baseMound = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.25, 7), stoneMat);
  baseMound.position.y = 0.12;
  group.add(baseMound);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.5, 6), woodMat);
  post.position.y = 1.25;
  post.castShadow = true;
  group.add(post);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 5), ironMat);
  cap.position.y = 2.6;
  group.add(cap);

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 0.04), ironMat);
  bracket.position.set(0.18, 2.45, 0);
  group.add(bracket);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.22, 5), ironMat);
  lantern.position.set(0.32, 2.3, 0);
  group.add(lantern);

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
  const lanternGlow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), glowMat);
  lanternGlow.position.set(0.32, 2.3, 0);
  group.add(lanternGlow);

  junction.signDirections.forEach((dir, idx) => {
    const armGroup = new THREE.Group();
    armGroup.position.y = 1.55 + idx * 0.26;
    armGroup.rotation.y = dir.angle;

    const plankLength = 0.72;
    const plankHeight = 0.18;
    const plankDepth = 0.038;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(plankLength, plankHeight, plankDepth),
      plankMat
    );
    plank.position.x = plankLength / 2 + 0.08;
    plank.castShadow = true;
    armGroup.add(plank);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.24, 3), plankMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.set(plankLength + 0.16, 0, 0);
    armGroup.add(tip);

    const nail1 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 4, 4), ironMat);
    nail1.position.set(0.2, 0, plankDepth / 2 + 0.005);
    const nail2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 4, 4), ironMat);
    nail2.position.set(0.35, 0, plankDepth / 2 + 0.005);
    armGroup.add(nail1, nail2);

    group.add(armGroup);
  });

  return group;
}

/**
 * IMPLEMENTASI 3D CONTINUOUS ROAD STRIP (world.ts)
 */
export function buildWorldRoadNetwork(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number) => number,
  colliders: WorldCollider[]
): THREE.Group {
  const roadSystemGroup = new THREE.Group();
  roadSystemGroup.name = 'Eldoria_Road_Network';

  const roads = getSampledRoads();
  const streetLampsData: { x: number; y: number; z: number }[] = [];

  // 1. Jalur jalan menyatu mulus ke warna vertex terrain (tanpa pita jalan abu-abu kaku mengambang)
  // & Lentera Tepi Jalan setiap ~45 unit di jalur Padang Rumput utama
  roads.forEach((road) => {
    if (road.def.biome === 'plains') {
      for (let i = 0; i < road.points.length - 1; i++) {
        if (i > 0 && i % 32 === 0) {
          const cur = road.points[i];
          const next = road.points[i + 1];
          const dx = next.x - cur.x;
          const dz = next.z - cur.z;
          const len = Math.hypot(dx, dz) || 1;
          const nx = -dz / len;
          const nz = dx / len;
          const side = i % 2 === 0 ? 1 : -1;

          const lampX = cur.x + nx * (road.def.width * 0.5 + 1.2) * side;
          const lampZ = cur.z + nz * (road.def.width * 0.5 + 1.2) * side;

          // Filter rintangan: Jangan spawn di jembatan, sungai, kota, atau di dalam tembok kastil
          if (isRiverZone(lampX, lampZ, 11.0)) continue;
          if (getTerrainHeight(lampX, lampZ) < 0.60) continue;
          if (Math.hypot(lampX - 25, lampZ - -110) < 28.0) continue; // Confluence exclusion
          if (isPointOnBridgeDeck(lampX, lampZ, 4.2)) continue;
          const astLm = WORLD_LANDMARKS.find((l) => l.id === 'astraea');
          const vkLm = WORLD_LANDMARKS.find((l) => l.id === 'valkragor');
          const mtLm = WORLD_LANDMARKS.find((l) => l.id === 'mage_tower');
          if (astLm && Math.abs(lampX - astLm.x) < 92 && Math.abs(lampZ - astLm.z) < 92) continue;
          if (vkLm && Math.abs(lampX - vkLm.x) < 62 && Math.abs(lampZ - vkLm.z) < 62) continue;
          if (mtLm && Math.hypot(lampX - mtLm.x, lampZ - mtLm.z) < 26) continue;
          if (Math.hypot(lampX - 20, lampZ - -60) <= 36.0) continue; // Alun-alun Desa Utama
          if (Math.hypot(lampX - 20, lampZ - 20) <= 22.0) continue; // Area Pelabuhan
          if (isPointOnRoad(lampX, lampZ)) continue;

          const lampY = getTerrainHeight(lampX, lampZ);
          streetLampsData.push({ x: lampX, y: lampY, z: lampZ });
          colliders.push({
            type: 'circle',
            x: lampX,
            z: lampZ,
            radius: 0.35,
            label: 'Lentera Tepi Jalan',
          });
        }
      }
    }
  });

  // 2A. Upgraded Visuals: Instanced Cobblestones & Border Stones di Padang Rumput
  const cobblestoneMesh = createCobblestoneDetailMesh(roads, getTerrainHeight);
  if (cobblestoneMesh.count > 0) {
    roadSystemGroup.add(cobblestoneMesh);
  }

  // 2B. Upgraded Visuals: Instanced Sandstone Pavers di Jalur Gurun
  const desertRoad = roads.find((r) => r.def.biome === 'desert');
  if (desertRoad) {
    const sandstonePaversMesh = createSandstonePaversMesh(desertRoad, getTerrainHeight);
    if (sandstonePaversMesh.count > 0) {
      roadSystemGroup.add(sandstonePaversMesh);
    }
  }

  // Lentera tepi jalan instanced (anti-flicker frustum)
  if (streetLampsData.length > 0) {
    const instancedLamps = createInstancedStreetLamps(streetLampsData);
    instancedLamps.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.computeBoundingSphere();
      }
    });
    roadSystemGroup.add(instancedLamps);
  }

  // 3. Papan Penunjuk Arah (Signposts) di Persimpangan Jalan Utama (Posisi presisi di tepi jalan)
  ROAD_JUNCTIONS.forEach((jct) => {
    const signX = jct.signPos[0];
    const signZ = jct.signPos[1];
    const signY = getTerrainHeight(signX, signZ);

    const signMesh = createRoadSignpostMesh(jct);
    signMesh.position.set(signX, signY, signZ);
    signMesh.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.computeBoundingSphere();
      }
    });
    roadSystemGroup.add(signMesh);

    colliders.push({
      type: 'circle',
      x: signX,
      z: signZ,
      radius: 0.5,
      label: `Plang Arah: ${jct.name}`,
    });
  });

  scene.add(roadSystemGroup);
  return roadSystemGroup;
}

/**
 * 2D CANVAS RENDERING UNTUK PETA BENUA (WorldMapModal.tsx)
 */
export function drawRoadsOnWorldMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): void {
  const roads = getSampledRoads();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Bayangan dasar
  roads.forEach((road) => {
    if (road.points2D.length < 2) return;
    ctx.beginPath();
    const p0 = road.points2D[0];
    const sx0 = ((p0[0] - minX) / (maxX - minX)) * width;
    const sy0 = ((p0[1] - minZ) / (maxZ - minZ)) * height;
    ctx.moveTo(sx0, sy0);

    for (let i = 1; i < road.points2D.length; i++) {
      const p = road.points2D[i];
      const sx = ((p[0] - minX) / (maxX - minX)) * width;
      const sy = ((p[1] - minZ) / (maxZ - minZ)) * height;
      ctx.lineTo(sx, sy);
    }

    ctx.strokeStyle = 'rgba(20, 20, 20, 0.45)';
    ctx.lineWidth = road.def.canvasWidth + 2.0;
    ctx.stroke();
  });

  // 2. Garis jalan utama
  roads.forEach((road) => {
    if (road.points2D.length < 2) return;
    ctx.beginPath();
    const p0 = road.points2D[0];
    const sx0 = ((p0[0] - minX) / (maxX - minX)) * width;
    const sy0 = ((p0[1] - minZ) / (maxZ - minZ)) * height;
    ctx.moveTo(sx0, sy0);

    for (let i = 1; i < road.points2D.length; i++) {
      const p = road.points2D[i];
      const sx = ((p[0] - minX) / (maxX - minX)) * width;
      const sy = ((p[1] - minZ) / (maxZ - minZ)) * height;
      ctx.lineTo(sx, sy);
    }

    ctx.strokeStyle = road.def.canvasStroke;
    ctx.lineWidth = road.def.canvasWidth;
    ctx.setLineDash(road.def.canvasDash);
    ctx.stroke();
  });

  // 3. Simpul persimpangan
  ctx.setLineDash([]);
  ROAD_JUNCTIONS.forEach((jct) => {
    const sx = ((jct.pos[0] - minX) / (maxX - minX)) * width;
    const sy = ((jct.pos[1] - minZ) / (maxZ - minZ)) * height;

    ctx.beginPath();
    ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, sy, 5.0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // 4. JEMBATAN KAYU / STONE BRIDGES (Sesuai BRIDGE_CONFIGS Single Source of Truth)
  BRIDGE_CONFIGS.forEach((b) => {
    const sx = ((b.x - minX) / (maxX - minX)) * width;
    const sy = ((b.z - minZ) / (maxZ - minZ)) * height;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-b.rotationY);

    // Deck kayu cokelat tebal dengan bayangan
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(-b.length / 2 - 1, -4.5, b.length + 2, 9);

    ctx.fillStyle = b.type === 'stone' ? '#64748b' : '#8b5a2b';
    ctx.fillRect(-b.length / 2, -3.5, b.length, 7);

    // Garis balok papan melintang / batu
    ctx.strokeStyle = b.type === 'stone' ? '#475569' : '#5c3a1e';
    ctx.lineWidth = 1;
    for (let px = -b.length / 2 + 2; px <= b.length / 2 - 2; px += 2.5) {
      ctx.beginPath();
      ctx.moveTo(px, -3.5);
      ctx.lineTo(px, 3.5);
      ctx.stroke();
    }

    // Pagar tepi jembatan
    ctx.strokeStyle = b.type === 'stone' ? '#334155' : '#3e2723';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-b.length / 2, -3.5);
    ctx.lineTo(b.length / 2, -3.5);
    ctx.moveTo(-b.length / 2, 3.5);
    ctx.lineTo(b.length / 2, 3.5);
    ctx.stroke();

    ctx.restore();
  });

  ctx.restore();
}

/**
 * 2D CANVAS RENDERING UNTUK MINIMAP (MiniMap.tsx)
 */
export function drawRoadsOnMiniMap(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerZ: number,
  radarRadius: number,
  canvasSize: number
): void {
  const roads = getSampledRoads();
  const halfSize = canvasSize / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  roads.forEach((road) => {
    if (
      playerX + radarRadius < road.bbox.minX ||
      playerX - radarRadius > road.bbox.maxX ||
      playerZ + radarRadius < road.bbox.minZ ||
      playerZ - radarRadius > road.bbox.maxZ
    ) {
      return;
    }

    ctx.beginPath();
    let hasStarted = false;

    for (let i = 0; i < road.points2D.length; i++) {
      const p = road.points2D[i];
      const dx = p[0] - playerX;
      const dz = p[1] - playerZ;

      const mx = halfSize + (dx / radarRadius) * halfSize;
      const my = halfSize + (dz / radarRadius) * halfSize;

      if (!hasStarted) {
        ctx.moveTo(mx, my);
        hasStarted = true;
      } else {
        ctx.lineTo(mx, my);
      }
    }

    if (hasStarted) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
      ctx.lineWidth = road.def.canvasWidth + 1.8;
      ctx.setLineDash([]);
      ctx.stroke();

      ctx.strokeStyle = road.def.canvasStroke;
      ctx.lineWidth = Math.max(1.8, road.def.canvasWidth * 0.9);
      ctx.setLineDash(road.def.canvasDash.length > 0 ? [5, 3] : []);
      ctx.stroke();
    }
  });

  ctx.restore();
}
