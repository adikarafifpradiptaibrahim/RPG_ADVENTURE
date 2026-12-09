import * as THREE from 'three';
import { getProceduralContinentHeight, getContinentBiomeSample, getTerrainVertexColor, isDesertBiome, getDistanceToRiver } from '../mapSampler';
import {
  createTreeMesh,
  createAncientPillarMesh,
  createCrystalMonolithMesh,
  createTreasureChestMesh,
  createVillageHouseMesh,
  createPierDockMesh,
  createBoatMesh,
  createAncientArchMesh,
  createBarrelMesh,
  createTavernMesh,
  createBlacksmithMesh,
  createMarketStallMesh,
  createArmorStallMesh,
  createStreetLampMesh,
  createVillageArchMesh,
  createSuspensionBridgeMesh,
  createFortressGatehouseMesh,
  createFortressWatchtowerMesh,
  createFortressKeepMesh,
  createFortressWallMesh,
  createTrainingDummyMesh,
  createBonfireMesh,
  createGiantMushroomMesh,
  createShipwreckMesh,
  createIceCrystalSpireMesh,
  createDesertPyramidMesh,
  createDesertObeliskMesh,
  createDesertPalmMesh,
  createThunderSpireMesh,
  createJadePagodaMesh,
  createToriiGateMesh,
  createDragonSkullBonesMesh,
  createImperialPalaceMesh,
  createImperialFountainMesh,
  createImperialGatehouseMesh,
  createImperialWallMesh,
  createImperialBazaarStallMesh,
  createCherryBlossomTreeMesh,
  createImperialHeroStatueMesh,
  createSnowyPineTreeMesh,
  createIceBoulderMesh,
  createSnowDriftMoundMesh,
  createIceCrystalClusterMesh,
  createDesertMudBrickHouseMesh,
  createDesertPalaceMesh,
  createTajMahalPalaceMesh,
  createDesertPalaceFortressWallMesh,
  createReflectingPoolMesh,
  createDesertOilLanternMesh,
  createThroneRoomInteriorMesh,
  createDesertTentMesh,
  createDesertBazaarStallMesh,
  createDesertOasisWellMesh,
  createDesertCactusMesh,
  createInstancedDesertCacti,
  createInstancedDesertPalms,
  createInstancedStreetLamps,
  createInstancedVillageTrees,
  createSandstonePillarMesh,
  createCamelRestAreaMesh,
  createMageTowerExteriorMesh,
  createMageTowerInteriorMesh,
  createGrandMageEldrinMesh,
  createArchmagePyroMesh,
  createSorceressMayaMesh,
  createBambooClusterMesh,
  createMerchantGalleonMesh,
  createVikingWarshipMesh,
  createRowboatMesh,
  createIceSpikeMountainMesh,
  createWoodBarricadeMesh,
  createStoneBridgePierMesh,
  createStoneArchBridgeMesh,
  createObsidianDragonBridgeMesh,
  createDockStairRampMesh,
  createDockShorelineBoardwalkMesh,
  createBarracksMesh,
  createArcheryTargetMesh,
  createWeaponRackMesh,
  createCircularPlazaMesh,
  createSwampMangroveTreeMesh,
  createMossySwampBoulderMesh,
  createMurkySwampPoolMesh,
  createStoneRoadRibbonMesh,
  createLavaCrackMesh,
  createVolcanicPillarMesh,
  createVolcanicBasaltRockMesh,
  createLightningCrystalMesh,
  createAncientRitualTowerMesh,
  createAncientMonsterRibMesh,
  createCrackedSandstoneObeliskMesh,
  createSandVortexSwirlMesh,
  createMedievalTownhouseMesh,
  createDesertDomeHouseMesh,
  createElemroneSpireTowerMesh,
  createDrevonRedGatehouseMesh,
  createVolcanicLavaPoolMesh,
} from './models';
import { InteriorManager, EntrancePortalConfig } from './interiorSystem';
import { buildWorldRoadNetwork, isPointOnRoad } from '../RoadSystem';
import { checkFrameBudget, yieldIfBudgetExceeded, yieldToChrome, cooperativeYield, hardYield } from './frameBudget';
import { SpatialLookupGrid } from './spatialGrid';
import {
  BRIDGE_CONFIGS,
  isStrictLandForProps,
  WATER_LEVEL,
  WORLD_BOUNDS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  distToSegment,
  getDistanceToNearestRoad,
} from './worldData';
import { getLandmarkLayout, ISLAND_ANCHORS } from './worldLayoutConfig';
import { SmoothLoadScheduler, yieldToMain } from '../utils/asyncLoader';
import type { WorldCachePayload } from '../storage/worldCacheManager';
import { getCachedOrBuildPbrTexture } from './pbrMaterials';
import {
  TERRAIN_GRID,
  setMeshGroundHeights,
  getExactMeshGroundHeight,
  isValidDryLand,
  createAncientTempleRuinsComplex,
} from './worldEnvironment';
import {
  clearWalkableSurfaces,
  registerWalkableSurface,
  getSolidGroundHeight,
} from './walkableSurfaceSystem';
import { createNpcModel, NpcArchetype, NpcRegionTheme } from './npcModels';
import { EXTERIOR_NPC_ROSTER, NpcBehaviorType, NpcWorkActivity } from '../data/npcs';
import { WaterSystem } from './waterSystem';
import { mergeStaticMeshesInGroupAsync } from './meshMergeUtils';

export interface WorldZoneGroup {
  id: string;
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radius?: number;
}

export interface WorldCollider {
  type: 'box' | 'circle';
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
  minY?: number;
  maxY?: number;
  x?: number;
  z?: number;
  radius?: number;
  isStairFoundation?: boolean;
  label?: string;
}

export interface WorldNPC {
  id: string;
  name: string;
  nameId: string;
  role: string;
  roleType: 'elder' | 'guard' | 'alchemist' | 'blacksmith' | 'bard' | 'fisherman' | 'villager' | 'commander' | 'seer' | 'frostsmith' | 'emperor' | 'marshal';
  archetype?: NpcArchetype;
  theme?: NpcRegionTheme;
  behavior?: NpcBehaviorType;
  interactable?: boolean;
  workActivity?: NpcWorkActivity;
  workTarget?: [number, number];
  patrolWaypoints?: [number, number][];
  nightHangout?: [number, number];
  nightPatrolBoost?: boolean;
  shopType?: 'blacksmith' | 'potions' | 'equipment' | 'general' | 'mystic';
  questIds?: string[];
  homePosition?: [number, number];
  homeRotationY?: number;
  group: THREE.Group;
  position: [number, number, number];
  dialogueId: string;
  icon?: string;
}


export interface WorldCheckpoint {
  id: string;
  name: string;
  nameId: string;
  group?: THREE.Group;
  crystal?: THREE.Mesh;
  auraRings?: THREE.Mesh[];
  light?: THREE.PointLight;
  beacon?: THREE.Mesh;
  position: [number, number, number];
  unlocked: boolean;
  setUnlocked?: (unlocked: boolean) => void;
}

export interface WorldObjects {
  scene: THREE.Scene;
  exteriorWorldGroup: THREE.Group;
  zoneGroups?: WorldZoneGroup[];
  interiorManager?: InteriorManager;
  animatedProps?: Array<{ mesh: THREE.Object3D; speed: number; mode?: 'spinY' | 'bobY'; baseY?: number; phase?: number }>;
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  waterSystem?: WaterSystem;
  chests: {
    id: string;
    group: THREE.Group;
    lid: THREE.Group;
    opened: boolean;
    position: [number, number, number];
  }[];
  npc: {
    id: string;
    group: THREE.Group;
    position: [number, number, number];
  };
  npcs: WorldNPC[];
  colliders: WorldCollider[];
  floatingCrystals: THREE.Mesh[];
  checkpoints: WorldCheckpoint[];
  particles: THREE.Points;
  lavaParticles?: THREE.Points;
  lavaSurfaceMat?: THREE.MeshStandardMaterial;
  lavaEmbers?: THREE.Points;
  decorativeProps?: THREE.Object3D[];
  pointLights?: THREE.PointLight[];
  dirLight?: THREE.DirectionalLight;
  hemiLight?: THREE.HemisphereLight;
  getTerrainHeight: (x: number, z: number, currentY?: number) => number;
}

/**
 * Standalone terrain elevation calculator matching procedural continental heights
 */
export function getTerrainHeight(x: number, z: number): number {
  return getExactMeshGroundHeight(x, z);
}

export function buildWorld(scene: THREE.Scene): WorldObjects {
  clearWalkableSurfaces();
  const decorativeProps: THREE.Object3D[] = [];
  const pointLights: THREE.PointLight[] = [];

  // Atmospheric Fog & Sky Color (Linear THREE.Fog matched to PC Medium far=260 on init)
  scene.fog = new THREE.Fog(0xaed581, 90, 260);
  scene.background = new THREE.Color(0xaed581);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xfff8e1, 0x4caf50, 0.7);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff9c4, 1.25);
  dirLight.position.set(50, 90, 45);
  dirLight.castShadow = true;
  const isMobileOrLowEnd = typeof navigator !== 'undefined' && (
    navigator.hardwareConcurrency <= 4 || /Android|iPhone|iPad/i.test(navigator.userAgent)
  );
  const shadowResolution = isMobileOrLowEnd ? 1024 : 1536;
  dirLight.shadow.mapSize.width = shadowResolution;
  dirLight.shadow.mapSize.height = shadowResolution;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 380;
  const d = 110;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  // Expanded World Terrain specifications (Span: X[-1250..650], Z[-650..1150])
  const terrainGeo = new THREE.PlaneGeometry(
    TERRAIN_GRID.width,
    TERRAIN_GRID.depth,
    TERRAIN_GRID.segmentsX,
    TERRAIN_GRID.segmentsZ
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const vertexCount = posAttr.count;

  // 1. Initial procedural heights sampling
  const rawHeights = new Float32Array(vertexCount);
  for (let i = 0; i < vertexCount; i++) {
    const vx = posAttr.getX(i) + TERRAIN_GRID.centerX;
    const vz = posAttr.getZ(i) + TERRAIN_GRID.centerZ;
    rawHeights[i] = getProceduralContinentHeight(vx, vz);
  }

  // 2. Slope clamping and 3x3 smoothing filter to eliminate any vertical cliff wall spikes
  const smoothedHeights = new Float32Array(rawHeights);
  const gridW = TERRAIN_GRID.gridW;
  const gridH = TERRAIN_GRID.gridH;
  const maxSlopeDelta = 2.1;

  for (let pass = 0; pass < 3; pass++) {
    for (let gz = 1; gz < gridH - 1; gz++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        const idx = gz * gridW + gx;
        if (rawHeights[idx] <= -5.8) continue;
        const vx = posAttr.getX(idx) + TERRAIN_GRID.centerX;
        const vz = posAttr.getZ(idx) + TERRAIN_GRID.centerZ;

        // Jangan haluskan pusat dasar palung sungai terdalam (< 3.2), tetapi haluskan tepian sungainya
        const dRiv = getDistanceToRiver(vx, vz);
        if (dRiv < 3.2) continue;

        const left = smoothedHeights[gz * gridW + (gx - 1)];
        const right = smoothedHeights[gz * gridW + (gx + 1)];
        const top = smoothedHeights[(gz - 1) * gridW + gx];
        const bottom = smoothedHeights[(gz + 1) * gridW + gx];

        const avg = (left + right + top + bottom) * 0.25;
        let cur = smoothedHeights[idx];

        if (dRiv < 13.5) {
          cur = cur * 0.45 + avg * 0.55;
        }
        if (cur - avg > maxSlopeDelta) {
          cur = avg + maxSlopeDelta;
        } else if (avg - cur > maxSlopeDelta) {
          cur = avg - maxSlopeDelta;
        }
        smoothedHeights[idx] = cur;
      }
    }
  }

  // Vertex colors generated seamlessly from unified mapSampler
  const colors = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    const vx = posAttr.getX(i) + TERRAIN_GRID.centerX;
    const vz = posAttr.getZ(i) + TERRAIN_GRID.centerZ;
    const vy = smoothedHeights[i];
    posAttr.setY(i, vy);

    const col = getTerrainVertexColor(vx, vz, vy);
    colors[i * 3] = col[0] / 255;
    colors[i * 3 + 1] = col[1] / 255;
    colors[i * 3 + 2] = col[2] / 255;
  }

  posAttr.needsUpdate = true;
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  terrainGeo.computeBoundingSphere();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.08,
    flatShading: true,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  const exteriorWorldGroup = new THREE.Group();
  exteriorWorldGroup.name = 'ExteriorWorldGroup';
  scene.add(exteriorWorldGroup);

  terrainMesh.position.set(TERRAIN_GRID.centerX, 0, TERRAIN_GRID.centerZ);
  terrainMesh.castShadow = false;
  terrainMesh.userData.noCastShadow = true;
  terrainMesh.receiveShadow = true;
  exteriorWorldGroup.add(terrainMesh);

  setMeshGroundHeights(smoothedHeights);
  const getTerrainHeight = getExactMeshGroundHeight;

  let syncWorld: WorldObjects | null = null;
  const syncWorldResult: WorldObjects = {
    scene,
    exteriorWorldGroup,
    terrainMesh,
    oceanMesh: new THREE.Mesh(),
    chests: [],
    npc: { id: 'elder_vaelen', group: new THREE.Group(), position: [-50, 0.25, 120] },
    npcs: [],
    colliders: [],
    floatingCrystals: [],
    checkpoints: [],
    particles: new THREE.Points(),
    decorativeProps,
    pointLights,
    dirLight,
    hemiLight,
    getTerrainHeight: (x: number, z: number, currentY?: number) => getSolidGroundHeight(x, z, currentY),
  };
  populateWorldEntities(scene, exteriorWorldGroup, terrainMesh, getTerrainHeight, dirLight, hemiLight, decorativeProps, pointLights).then((res) => {
    syncWorld = res;
    if (syncWorld) Object.assign(syncWorldResult, syncWorld);
  });

  return syncWorldResult;
}
export async function buildWorldAsync(
  scene: THREE.Scene,
  onProgress?: (percent: number, statusText: string) => void,
  cachedTerrain?: WorldCachePayload | null
): Promise<WorldObjects> {
  clearWalkableSurfaces();
  const decorativeProps: THREE.Object3D[] = [];
  const pointLights: THREE.PointLight[] = [];
  const scheduler = new SmoothLoadScheduler();

  // Atmospheric Fog & Sky Color (Linear THREE.Fog matched to PC Medium far=260 on init)
  scene.fog = new THREE.Fog(0xaed581, 90, 260);
  scene.background = new THREE.Color(0xaed581);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xfff8e1, 0x4caf50, 0.7);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff9c4, 1.25);
  dirLight.position.set(50, 90, 45);
  dirLight.castShadow = true;
  const isMobileOrLowEndAsync = typeof navigator !== 'undefined' && (
    navigator.hardwareConcurrency <= 4 || /Android|iPhone|iPad/i.test(navigator.userAgent)
  );
  const shadowResolutionAsync = isMobileOrLowEndAsync ? 1024 : 1536;
  dirLight.shadow.mapSize.width = shadowResolutionAsync;
  dirLight.shadow.mapSize.height = shadowResolutionAsync;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 380;
  const d = 110;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  const expectedVertexCount = TERRAIN_GRID.gridW * TERRAIN_GRID.gridH;

  const canRestoreCachedTerrain =
    Boolean(cachedTerrain) &&
    cachedTerrain!.terrainPositions?.length === expectedVertexCount * 3 &&
    cachedTerrain!.terrainColors?.length === expectedVertexCount * 3 &&
    cachedTerrain!.terrainNormals?.length === expectedVertexCount * 3 &&
    cachedTerrain!.heightLookupGrid?.length === expectedVertexCount;

  let terrainGeo: THREE.BufferGeometry;

  if (canRestoreCachedTerrain && cachedTerrain) {
    // FAST PATH: Bangun BufferGeometry langsung dari binary buffers IndexedDB tanpa PlaneGeometry/Simplex Noise!
    onProgress?.(20, 'Memuat Data Biner Daratan dari Cache Lokal...');

    if (
      cachedTerrain.terrainUvs &&
      cachedTerrain.terrainUvs.length === expectedVertexCount * 2 &&
      cachedTerrain.terrainIndices &&
      cachedTerrain.terrainIndices.length > 0
    ) {
      terrainGeo = new THREE.BufferGeometry();
      terrainGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(cachedTerrain.terrainPositions), 3)
      );
      terrainGeo.setAttribute(
        'normal',
        new THREE.BufferAttribute(new Float32Array(cachedTerrain.terrainNormals), 3)
      );
      terrainGeo.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(cachedTerrain.terrainColors), 3)
      );
      terrainGeo.setAttribute(
        'uv',
        new THREE.BufferAttribute(new Float32Array(cachedTerrain.terrainUvs), 2)
      );
      terrainGeo.setIndex(
        new THREE.BufferAttribute(new Uint32Array(cachedTerrain.terrainIndices), 1)
      );
      terrainGeo.computeBoundingSphere();
    } else {
      const planeGeo = new THREE.PlaneGeometry(
        TERRAIN_GRID.width,
        TERRAIN_GRID.depth,
        TERRAIN_GRID.segmentsX,
        TERRAIN_GRID.segmentsZ
      );
      planeGeo.rotateX(-Math.PI / 2);
      const posAttr = planeGeo.attributes.position;
      (posAttr.array as Float32Array).set(cachedTerrain.terrainPositions!);
      posAttr.needsUpdate = true;
      planeGeo.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(new Float32Array(cachedTerrain.terrainColors!), 3)
      );
      planeGeo.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(new Float32Array(cachedTerrain.terrainNormals!), 3)
      );
      planeGeo.computeBoundingSphere();
      terrainGeo = planeGeo;
    }

    setMeshGroundHeights(cachedTerrain.heightLookupGrid);

    onProgress?.(25, 'Menyiapkan Permukaan & Spatial Grid Daratan...');
    await yieldToMain();
  } else {
    // Expanded World Terrain specifications (Span: X[-1250..650], Z[-650..1150])
    const planeGeo = new THREE.PlaneGeometry(
      TERRAIN_GRID.width,
      TERRAIN_GRID.depth,
      TERRAIN_GRID.segmentsX,
      TERRAIN_GRID.segmentsZ
    );
    planeGeo.rotateX(-Math.PI / 2);

    const posAttr = planeGeo.attributes.position;
    const vertexCount = posAttr.count;

    // 1. Initial procedural heights sampling (Time-sliced every 12ms)
    onProgress?.(15, 'Membangun Geometri & Heightmap Benua Eldoria (15%)...');
    const rawHeights = new Float32Array(vertexCount);
    const gridW = TERRAIN_GRID.gridW;
    const gridH = TERRAIN_GRID.gridH;
    let tLast = performance.now();

    for (let gz = 0; gz < gridH; gz++) {
      for (let gx = 0; gx < gridW; gx++) {
        const idx = gz * gridW + gx;
        const vx = posAttr.getX(idx) + TERRAIN_GRID.centerX;
        const vz = posAttr.getZ(idx) + TERRAIN_GRID.centerZ;
        rawHeights[idx] = getProceduralContinentHeight(vx, vz);
      }
      if (performance.now() - tLast >= 12) {
        const pct = Math.round(15 + (gz / gridH) * 5);
        onProgress?.(pct, `Membangun Geometri & Heightmap (${pct}%)...`);
        await yieldToMain();
        tLast = performance.now();
      }
    }

    // 2. Slope clamping and 3x3 smoothing filter (Time-sliced every 12ms)
    onProgress?.(20, 'Menghaluskan Kontur Elevasi & Palung Sungai (20%)...');
    const smoothedHeights = new Float32Array(rawHeights);
    const maxSlopeDelta = 2.1;
    tLast = performance.now();

    for (let pass = 0; pass < 3; pass++) {
      for (let gz = 1; gz < gridH - 1; gz++) {
        for (let gx = 1; gx < gridW - 1; gx++) {
          const idx = gz * gridW + gx;
          if (rawHeights[idx] <= -5.8) continue;
          const vx = posAttr.getX(idx) + TERRAIN_GRID.centerX;
          const vz = posAttr.getZ(idx) + TERRAIN_GRID.centerZ;

          const dRiv = getDistanceToRiver(vx, vz);
          if (dRiv < 3.2) continue;

          const left = smoothedHeights[gz * gridW + (gx - 1)];
          const right = smoothedHeights[gz * gridW + (gx + 1)];
          const top = smoothedHeights[(gz - 1) * gridW + gx];
          const bottom = smoothedHeights[(gz + 1) * gridW + gx];

          const avg = (left + right + top + bottom) * 0.25;
          let cur = smoothedHeights[idx];

          if (dRiv < 13.5) {
            cur = cur * 0.45 + avg * 0.55;
          }
          if (cur - avg > maxSlopeDelta) {
            cur = avg + maxSlopeDelta;
          } else if (avg - cur > maxSlopeDelta) {
            cur = avg - maxSlopeDelta;
          }
          smoothedHeights[idx] = cur;
        }
        if (performance.now() - tLast >= 12) {
          const pct = Math.round(20 + ((pass * gridH + gz) / (3 * gridH)) * 5);
          onProgress?.(pct, `Menghaluskan Kontur Elevasi (${pct}%)...`);
          await yieldToMain();
          tLast = performance.now();
        }
      }
    }

    // 3. Vertex colors generated seamlessly (Time-sliced every 12ms)
    onProgress?.(25, 'Mewarnai Bioma Daratan (25%)...');
    const colors = new Float32Array(vertexCount * 3);
    tLast = performance.now();

    for (let gz = 0; gz < gridH; gz++) {
      for (let gx = 0; gx < gridW; gx++) {
        const idx = gz * gridW + gx;
        const vx = posAttr.getX(idx) + TERRAIN_GRID.centerX;
        const vz = posAttr.getZ(idx) + TERRAIN_GRID.centerZ;
        const vy = smoothedHeights[idx];
        posAttr.setY(idx, vy);

        const col = getTerrainVertexColor(vx, vz, vy);
        colors[idx * 3] = col[0] / 255;
        colors[idx * 3 + 1] = col[1] / 255;
        colors[idx * 3 + 2] = col[2] / 255;
      }
      if (performance.now() - tLast >= 12) {
        const pct = Math.round(25 + (gz / gridH) * 5);
        onProgress?.(pct, `Mewarnai Bioma Daratan (${pct}%)...`);
        await yieldToMain();
        tLast = performance.now();
      }
    }

    posAttr.needsUpdate = true;
    planeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    await yieldToMain();
    planeGeo.computeVertexNormals();
    planeGeo.computeBoundingSphere();
    terrainGeo = planeGeo;

    setMeshGroundHeights(smoothedHeights);
  }

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.08,
    flatShading: true,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  const exteriorWorldGroup = new THREE.Group();
  exteriorWorldGroup.name = 'ExteriorWorldGroup';
  scene.add(exteriorWorldGroup);

  terrainMesh.position.set(TERRAIN_GRID.centerX, 0, TERRAIN_GRID.centerZ);
  terrainMesh.castShadow = false;
  terrainMesh.userData.noCastShadow = true;
  terrainMesh.receiveShadow = true;
  exteriorWorldGroup.add(terrainMesh);

  const getTerrainHeight = getExactMeshGroundHeight;

  // 4. Spatial Lookup Grid (2D TypedArray Float32 & Uint8) - Fast hydrate if cached
  const spatial = SpatialLookupGrid.get();
  const hydratedSpatial =
    canRestoreCachedTerrain &&
    cachedTerrain?.spatialHeightGrid &&
    cachedTerrain?.spatialFlagsGrid &&
    spatial.hydrate(cachedTerrain.spatialHeightGrid, cachedTerrain.spatialFlagsGrid);

  if (!hydratedSpatial) {
    onProgress?.(26, 'Membangun Spatial Lookup Grid & Heightmap (TypedArray)...');
    await spatial.buildAsync(getTerrainHeight, onProgress);
  } else {
    onProgress?.(31, 'Memuat dunia dari Cache Browser (Mode Cepat)...');
  }
  await scheduler.yieldIfNeeded(true);

  return await populateWorldEntities(scene, exteriorWorldGroup, terrainMesh, getTerrainHeight, dirLight, hemiLight, decorativeProps, pointLights, onProgress);
}


export async function buildHarbor(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps?: THREE.Object3D[],
  waterSystem?: WaterSystem
): Promise<{ oceanMesh: THREE.Mesh }> {
  await cooperativeYield(4);
  // 1. VAST AZURE OCEAN WATER PLANE (Unified GPU/CPU Wave Shader when WaterSystem is active)
  // ==========================================
  let oceanMesh = waterSystem?.getOceanPrimaryMesh() ?? null;
  if (!oceanMesh) {
    const oceanGeo = new THREE.PlaneGeometry(WORLD_WIDTH + 900, WORLD_HEIGHT + 900, 32, 32);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0096c7,
      roughness: 0.1,
      metalness: 0.45,
      transparent: true,
      opacity: 0.82,
    });
    oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(
      (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5,
      -0.25,
      (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5
    );
    scene.add(oceanMesh);
  }

  // ==========================================
  // 1b. EXTENDED CONTINUOUS COASTAL HARBOR (Sea Shoreline at Z = 18..21, X = 20)
  // Tersambung 100% tanpa celah dari jalan pantai, bentuk T/F kokoh ke laut terbuka
  // ==========================================
  const dockY = -0.375; // Aligns top of 2.1m deck + 0.125m plank exactly at y = 1.85
  const harborX = 20;
  const harborZ = 20;

  // 1. Shoreline Boardwalk & Gentle Sand-to-Dock Ramp + Harbor Wooden Welcome Gate
  const shorelineBoardwalkY = Math.max(0.38, getTerrainHeight(harborX, harborZ - 3.6) - 0.04);
  const shorelineBoardwalk = createDockShorelineBoardwalkMesh(6.2, 5.2);
  shorelineBoardwalk.position.set(harborX, shorelineBoardwalkY, harborZ - 4.0);
  scene.add(shorelineBoardwalk);
  registerWalkableSurface(shorelineBoardwalk, { label: 'Boardwalk Pantai Pelabuhan' });

  const rampStartY = shorelineBoardwalkY + 0.14;
  const rampRise = Math.max(0.45, 1.85 - rampStartY);
  const beachRamp = createDockStairRampMesh(5.2, 4.6, rampRise);
  beachRamp.position.set(harborX, rampStartY - 0.02, harborZ - 1.2);
  scene.add(beachRamp);
  registerWalkableSurface(beachRamp, { label: 'Ramp Tangga Pantai Pelabuhan' });

  // Gerbang Kayu Pelabuhan & Lentera Hangat di Pangkal Dermaga
  const harborGateGroup = new THREE.Group();
  const gateWoodMat = new THREE.MeshLambertMaterial({ color: 0x4e342e, flatShading: true });
  const gateTrimMat = new THREE.MeshLambertMaterial({ color: 0x785135, flatShading: true });
  const gateGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb74d });
  for (const sx of [-3.1, 3.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 7), gateWoodMat);
    post.position.set(harborX + sx, 2.7, harborZ - 5.2);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), gateTrimMat);
    arm.position.set(harborX + sx + (sx > 0 ? -0.45 : 0.45), 4.3, harborZ - 5.2);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 5), gateGlowMat);
    lantern.position.set(harborX + sx + (sx > 0 ? -0.75 : 0.75), 4.05, harborZ - 5.2);
    harborGateGroup.add(post, arm, lantern);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 0.42), gateTrimMat);
  topBeam.position.set(harborX, 4.95, harborZ - 5.2);
  const crestSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 0.22), gateWoodMat);
  crestSign.position.set(harborX, 4.42, harborZ - 5.2);
  harborGateGroup.add(topBeam, crestSign);
  scene.add(harborGateGroup);

  // 2. Extended Main Straight Pier jutting cleanly out into Open Bay (Z: 21..75)
  const pierMain1 = createPierDockMesh({ length: 14.0, width: 5.0, pileDepth: 7.5, hasMooringBollards: true });
  pierMain1.position.set(harborX, dockY, harborZ + 1.0);
  scene.add(pierMain1);
  registerWalkableSurface(pierMain1, { label: 'Dermaga Utama Pelabuhan 1' });

  const pierMain2 = createPierDockMesh({ length: 14.0, width: 5.0, pileDepth: 8.0, hasMooringBollards: true });
  pierMain2.position.set(harborX, dockY, harborZ + 15.0);
  scene.add(pierMain2);
  registerWalkableSurface(pierMain2, { label: 'Dermaga Utama Pelabuhan 2' });

  const pierMain3 = createPierDockMesh({ length: 14.0, width: 5.0, pileDepth: 8.5, hasMooringBollards: true });
  pierMain3.position.set(harborX, dockY, harborZ + 29.0);
  scene.add(pierMain3);
  registerWalkableSurface(pierMain3, { label: 'Dermaga Utama Pelabuhan 3' });

  const pierHeadPlatform = createPierDockMesh({ length: 12.0, width: 10.0, pileDepth: 9.5, hasLantern: true, lanternSide: 'both', hasMooringBollards: true });
  pierHeadPlatform.position.set(harborX, dockY, harborZ + 43.0); // Center [20, 69], Z: 63..75
  scene.add(pierHeadPlatform);
  registerWalkableSurface(pierHeadPlatform, { label: 'Platform Ujung Dermaga Pelabuhan' });

  // 3. T / F Berthing Wings: Left (West) for 1 Parallel Merchant Galleon + Right (East) Empty Player Berth Slot!
  const wingWest1 = createPierDockMesh({ length: 15.0, width: 4.2, pileDepth: 8.0, hasLantern: true, lanternSide: 'left', hasMooringBollards: true });
  wingWest1.position.set(harborX - 2.4, dockY, harborZ + 48.0); // extends West to X ~ 2.6 at Z=68
  wingWest1.rotation.y = Math.PI * 1.5;
  scene.add(wingWest1);
  registerWalkableSurface(wingWest1, { label: 'Sayap Dermaga Kiri Pelabuhan' });

  const fingerWest = createPierDockMesh({ length: 16.0, width: 4.2, pileDepth: 9.0, hasLantern: true, lanternSide: 'both', hasMooringBollards: true });
  fingerWest.position.set(harborX - 13.0, dockY, harborZ + 48.0); // X=7, Z: 68..84 (F-shape arm)
  scene.add(fingerWest);
  registerWalkableSurface(fingerWest, { label: 'Lengan Sandar Kiri Dermaga F' });

  const wingEast1 = createPierDockMesh({ length: 16.0, width: 4.4, pileDepth: 8.5, hasLantern: true, lanternSide: 'both', hasMooringBollards: true });
  wingEast1.position.set(harborX + 2.4, dockY, harborZ + 48.0); // extends East X=22.4..38.4 (Slot Dermaga Kosong Kapal Pemain!)
  wingEast1.rotation.y = Math.PI / 2;
  scene.add(wingEast1);
  registerWalkableSurface(wingEast1, { label: 'Slot Dermaga Kosong Kapal Pemain (Kanan)' });

  // Penanda tambatan hangat pada sisi kanan kosong untuk Kapal Pemain nanti
  const playerSlotMarker = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.85, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
  playerSlotMarker.rotation.x = -Math.PI / 2;
  playerSlotMarker.position.set(harborX + 15.0, dockY + 2.26, harborZ + 48.0);
  scene.add(playerSlotMarker);

  // 4. One Large Sailing Galleon Docked Neatly Parallel Along Left F-Pier (Facing South Open Sea)
  const galleon1 = createMerchantGalleonMesh();
  galleon1.position.set(harborX - 18.2, WATER_LEVEL - 0.12, harborZ + 56.0); // X = 1.8, Z = 76.0 (bow South +Z toward open ocean!)
  galleon1.rotation.y = 0;
  scene.add(galleon1);

  const gangwayMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true });
  const gangwayWest = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.8), gangwayMat);
  gangwayWest.position.set(harborX - 15.2, 1.86, harborZ + 55.0);
  gangwayWest.userData.walkableSurface = true;
  scene.add(gangwayWest);
  registerWalkableSurface(gangwayWest, { label: 'Papan Naik Kapal Niaga Kiri' });

  colliders.push(
    { type: 'circle', x: harborX - 3.1, z: harborZ - 5.2, radius: 0.45, label: 'Tiang Gerbang Pelabuhan Kiri' },
    { type: 'circle', x: harborX + 3.1, z: harborZ - 5.2, radius: 0.45, label: 'Tiang Gerbang Pelabuhan Kanan' },
    // Ship Hull Collider (West Galleon moored neatly alongside Left F-Pier)
    { type: 'box', minX: harborX - 21.0, maxX: harborX - 15.4, minZ: harborZ + 48, maxZ: harborZ + 66, label: 'Lambung Kapal Layar Besar' },
    // Pembatas tepi kiri & kanan dermaga utama (membiarkan jalur tengah & sayap terbuka untuk dilalui!)
    { type: 'box', minX: harborX - 2.75, maxX: harborX - 2.48, minZ: harborZ + 1, maxZ: harborZ + 45.8, label: 'Tepi Barat Dermaga Utama' },
    { type: 'box', minX: harborX + 2.48, maxX: harborX + 2.75, minZ: harborZ + 1, maxZ: harborZ + 45.8, label: 'Tepi Timur Dermaga Utama' }
  );

  for (const hObj of [shorelineBoardwalk, beachRamp, harborGateGroup, pierMain1, pierMain2, pierMain3, pierHeadPlatform, wingWest1, fingerWest, wingEast1, galleon1, gangwayWest]) {
    hObj.traverse((child) => {
      child.frustumCulled = false;
    });
  }

  await cooperativeYield(4);
  return { oceanMesh };
}

function createCookingFirepotProp(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x57534e, flatShading: true });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x451a03, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.75, roughness: 0.35 });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff6b00 });

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52);
    g.add(st);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 5), emberMat);
  flame.position.y = 0.28;
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), ironMat);
  pot.scale.set(1.05, 0.78, 1.05);
  pot.position.y = 0.75;
  for (let t = 0; t < 3; t++) {
    const a = (t / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 4), woodMat);
    leg.position.set(Math.cos(a) * 0.34, 0.62, Math.sin(a) * 0.34);
    leg.rotation.z = Math.cos(a) * 0.25;
    leg.rotation.x = -Math.sin(a) * 0.25;
    g.add(leg);
  }
  g.add(flame, pot);
  return g;
}

function mapArchetypeToRoleType(
  id: string,
  archetype: NpcArchetype,
  theme: NpcRegionTheme
): WorldNPC['roleType'] {
  if (id === 'elder_vaelen') return 'elder';
  if (id === 'npc_elora') return 'seer';
  if (id === 'bard_lyra') return 'bard';
  if (id === 'fisherman_joko') return 'fisherman';
  if (id.includes('alchemist') || id.includes('potions')) return 'alchemist';
  if (archetype === 'guard') return 'guard';
  if (archetype === 'blacksmith') return theme === 'valkragor' ? 'frostsmith' : 'blacksmith';
  if (archetype === 'royalty') return 'emperor';
  if (archetype === 'commander') return 'commander';
  return 'villager';
}

function spawnExteriorNpcRoster(
  scene: THREE.Object3D,
  npcs: WorldNPC[],
  colliders: WorldCollider[]
): void {
  const existingIds = new Set(npcs.map((n) => n.id));
  for (const def of EXTERIOR_NPC_ROSTER) {
    if (existingIds.has(def.id)) continue;

    const rotY = def.rotationY ?? 0;
    const startX = def.position[0];
    const startZ = def.position[1];
    // Sample exact walkable ground height (including docks, bridges, & city courtyards)
    const startY = getSolidGroundHeight(startX, startZ);

    const initialIndicator = !def.interactable
      ? 'none'
      : def.questIds && def.questIds.length > 0
        ? 'quest_avail'
        : def.shopType
          ? 'trader'
          : 'dialogue';

    const mesh = createNpcModel({
      archetype: def.archetype,
      theme: def.theme,
      variantSeed: def.variantSeed ?? Math.abs(Math.round(startX + startZ)),
      hatStyle: def.hatStyle ?? 'auto',
      workProp: def.workProp ?? 'none',
      indicator: initialIndicator,
      isElder: def.isElder,
    });
    mesh.position.set(startX, startY, startZ);
    mesh.rotation.y = rotY;
    scene.add(mesh);

    let resolvedWorkTarget = def.workTarget;
    if (def.hasCampfirePot) {
      const potX = startX + Math.sin(rotY) * 1.15;
      const potZ = startZ + Math.cos(rotY) * 1.15;
      const potY = getSolidGroundHeight(potX, potZ);
      const firepot = createCookingFirepotProp();
      firepot.position.set(potX, potY, potZ);
      scene.add(firepot);
      colliders.push({ type: 'circle', x: potX, z: potZ, radius: 0.65, label: 'Kuali Masak Api' });
      resolvedWorkTarget = [potX, potZ];
    }

    npcs.push({
      id: def.id,
      name: def.name,
      nameId: def.nameId,
      role: def.role,
      roleType: mapArchetypeToRoleType(def.id, def.archetype, def.theme),
      archetype: def.archetype,
      theme: def.theme,
      behavior: def.behavior,
      interactable: def.interactable,
      workActivity: def.workActivity,
      workTarget: resolvedWorkTarget,
      patrolWaypoints: def.patrolWaypoints,
      nightHangout: def.nightHangout,
      nightPatrolBoost: def.nightPatrolBoost,
      shopType: def.shopType,
      questIds: def.questIds,
      homePosition: [startX, startZ],
      homeRotationY: rotY,
      group: mesh,
      position: [startX, startY, startZ],
      dialogueId: def.dialogueId || 'elder_intro',
      icon: def.icon,
    });
  }
}


export async function buildMainVillage(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps: THREE.Object3D[],
  pointLights: THREE.PointLight[],
  _npcs: WorldNPC[],
  waterSystem?: WaterSystem
): Promise<void> {
  const villageMainlandY = 2.00;
  await cooperativeYield(6);

  // Village Center at (X: 20, Z: -60)
  const fountainX = 20;
  const fountainZ = -60;

  // 2.1 Entrance Gates straddling actual main highways perpendicularly
  // A. North-West Solaria Desert Highway Gate (Road: [20, -60] -> [-40, -100], t = 0.55 => [-13, -82])
  const nwArchX = -13;
  const nwArchZ = -82;
  const nwRotY = Math.atan2(60, 40); // Aligns local Z with road vector (-60, -40) so pillars flank road perpendicularly
  const nwCos = Math.cos(nwRotY);
  const nwSin = Math.sin(nwRotY);
  const nwArchY = getTerrainHeight(nwArchX, nwArchZ);

  const villageWestArch = createVillageArchMesh('GERBANG BARAT SOLARIA');
  villageWestArch.position.set(nwArchX, nwArchY, nwArchZ);
  villageWestArch.rotation.y = nwRotY;
  scene.add(villageWestArch);
  colliders.push(
    { type: 'circle', x: nwArchX - 3.5 * nwCos, z: nwArchZ + 3.5 * nwSin, radius: 0.6, label: 'Gerbang Barat Solaria Pilar Kiri' },
    { type: 'circle', x: nwArchX + 3.5 * nwCos, z: nwArchZ - 3.5 * nwSin, radius: 0.6, label: 'Gerbang Barat Solaria Pilar Kanan' }
  );

  // B. East Astraea Imperial Highway Gate (Road: [20, -60] -> [95, -60], at X = 64, Z = -60)
  const eastArchX = 64;
  const eastArchZ = -60;
  const eastArchY = getTerrainHeight(eastArchX, eastArchZ);
  const villageEastArch = createVillageArchMesh('GERBANG TIMUR ASTRAEA');
  villageEastArch.position.set(eastArchX, eastArchY, eastArchZ);
  villageEastArch.rotation.y = Math.PI / 2;
  scene.add(villageEastArch);
  colliders.push(
    { type: 'circle', x: eastArchX, z: eastArchZ - 3.5, radius: 0.6, label: 'Gerbang Timur Pilar Utara' },
    { type: 'circle', x: eastArchX, z: eastArchZ + 3.5, radius: 0.6, label: 'Gerbang Timur Pilar Selatan' }
  );

  // C. South Harbor Promenade Gate (Road: [20, -60] -> [20, 20], at X = 20, Z = -16)
  const southArchX = 20;
  const southArchZ = -16;
  const southArchY = getTerrainHeight(southArchX, southArchZ);
  const villageArch = createVillageArchMesh('GERBANG SELATAN PELABUHAN');
  villageArch.position.set(southArchX, southArchY, southArchZ);
  villageArch.rotation.y = 0;
  scene.add(villageArch);
  colliders.push(
    { type: 'circle', x: southArchX - 3.5, z: southArchZ, radius: 0.6, label: 'Gerbang Selatan Pilar Barat' },
    { type: 'circle', x: southArchX + 3.5, z: southArchZ, radius: 0.6, label: 'Gerbang Selatan Pilar Timur' }
  );

  // 2.2 Sanctuary Grand Fountain in Central Town Plaza (X: 20, Z: -60)
  const waterGeo = waterSystem
    ? new THREE.CircleGeometry(3.6, 24)
    : new THREE.CylinderGeometry(3.6, 3.6, 0.4, 16);
  if (waterSystem) {
    waterGeo.rotateX(-Math.PI / 2);
  }
  const waterMat: THREE.Material =
    waterSystem?.getCalmWaterMaterial('fountain', true) ??
    new THREE.MeshStandardMaterial({
      color: 0x00b4d8,
      roughness: 0.1,
      metalness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(fountainX, villageMainlandY + (waterSystem ? 0.34 : 0.15), fountainZ);
  waterMesh.userData.isWaterMesh = true;
  scene.add(waterMesh);

  const fountainRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.7, 0.35, 8, 20),
    new THREE.MeshLambertMaterial({ color: 0xb0bec5, flatShading: true })
  );
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(fountainX, villageMainlandY + 0.3, fountainZ);
  scene.add(fountainRim);

  const spoutMat = new THREE.MeshLambertMaterial({ color: 0x90a4ae });
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1.6, 8), spoutMat);
  spout.position.set(fountainX, villageMainlandY + 0.8, fountainZ);
  scene.add(spout);
  colliders.push({ type: 'circle', x: fountainX, z: fountainZ, radius: 3.9, label: 'Air Mancur Sanctuary' });

  // 2.2b Pelataran Batu Bundar Alun-Alun di Sekitar Air Mancur Sanctuary
  const sanctuaryPlazaRim = new THREE.Mesh(
    new THREE.RingGeometry(3.8, 8.2, 32),
    new THREE.MeshStandardMaterial({
      color: 0x857563,
      roughness: 0.9,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    })
  );
  sanctuaryPlazaRim.rotation.x = -Math.PI / 2;
  sanctuaryPlazaRim.position.set(fountainX, villageMainlandY + 0.04, fountainZ);
  sanctuaryPlazaRim.receiveShadow = true;
  sanctuaryPlazaRim.userData.walkableSurface = true;
  scene.add(sanctuaryPlazaRim);
  registerWalkableSurface(sanctuaryPlazaRim, { label: 'Alun-Alun Air Mancur Sanctuary' });

  // ==========================================
  // ALL VILLAGE HOUSES & BUILDINGS (>= 15 units clearance from all road centerlines & river)
  // ==========================================
  // 2.3 Balai Tetua Vaelen (North Plaza: X: 22, Z: -88, dist >= 22 from all roads & river)
  const house1 = createVillageHouseMesh();
  const h1Pos = { x: 22, z: -88 };
  const h1Y = getTerrainHeight(h1Pos.x, h1Pos.z);
  house1.position.set(h1Pos.x, h1Y, h1Pos.z);
  house1.rotation.y = 0; // Facing South towards fountain plaza
  scene.add(house1);
  colliders.push({
    type: 'box',
    minX: h1Pos.x - 3.2,
    maxX: h1Pos.x + 3.2,
    minZ: h1Pos.z - 3.2,
    maxZ: h1Pos.z + 3.2,
    label: 'Kediaman Tetua Vaelen',
  });

  // 2.4 Village Tavern & Resting Inn: "Penginapan Eldoria" (North-East Plaza: X: 38, Z: -78)
  const tavern = createTavernMesh();
  const tavernPos = { x: 38, z: -78 };
  const tavernY = getTerrainHeight(tavernPos.x, tavernPos.z);
  tavern.position.set(tavernPos.x, tavernY, tavernPos.z);
  tavern.rotation.y = -Math.PI / 4;
  scene.add(tavern);
  colliders.push({
    type: 'box',
    minX: tavernPos.x - 3.8,
    maxX: tavernPos.x + 3.8,
    minZ: tavernPos.z - 3.6,
    maxZ: tavernPos.z + 3.6,
    label: 'Penginapan Eldoria',
  });

  // 2.5 Master Torvald's Blacksmith Forge (West of Harbor Road: X: 2, Z: -45, dist = 18 from road)
  const blacksmith = createBlacksmithMesh();
  const forgePos = { x: 2, z: -45 };
  const forgeY = getTerrainHeight(forgePos.x, forgePos.z);
  blacksmith.position.set(forgePos.x, forgeY, forgePos.z);
  blacksmith.rotation.y = Math.PI / 2;
  scene.add(blacksmith);
  colliders.push({
    type: 'box',
    minX: forgePos.x - 3.5,
    maxX: forgePos.x + 3.5,
    minZ: forgePos.z - 2.8,
    maxZ: forgePos.z + 2.8,
    label: 'Bengkel Pandai Besi',
  });

  // 2.6 Anya's Alchemy & Potion Stall (South-East Plaza Market: X: 38, Z: -42, dist = 18 from roads)
  const anyaStall = createMarketStallMesh(0x15803d);
  const anyaPos = { x: 38, z: -42 };
  const anyaY = getTerrainHeight(anyaPos.x, anyaPos.z);
  anyaStall.position.set(anyaPos.x, anyaY, anyaPos.z);
  anyaStall.rotation.y = -Math.PI / 2;
  scene.add(anyaStall);
  colliders.push({
    type: 'box',
    minX: anyaPos.x - 1.6,
    maxX: anyaPos.x + 1.6,
    minZ: anyaPos.z - 1.1,
    maxZ: anyaPos.z + 1.1,
    label: 'Kios Alkemis Anya',
  });

  // 2.7 Maya's Armor & Weapon Outfitter Stall (South-East Plaza Market: X: 38, Z: -32, dist = 18 from roads)
  const marketStall2 = createArmorStallMesh(0x1e3a8a);
  const m2Pos = { x: 38, z: -32 };
  const m2Y = getTerrainHeight(m2Pos.x, m2Pos.z);
  marketStall2.position.set(m2Pos.x, m2Y, m2Pos.z);
  marketStall2.rotation.y = -Math.PI / 2;
  scene.add(marketStall2);
  colliders.push({
    type: 'box',
    minX: m2Pos.x - 1.6,
    maxX: m2Pos.x + 1.6,
    minZ: m2Pos.z - 1.1,
    maxZ: m2Pos.z + 1.1,
    label: 'Toko Zirah & Perlengkapan Maya',
  });

  // ==========================================
  // 2.8 SYMMETRICAL RESIDENTIAL WARDS (All >= 15 units from all road centerlines)
  // ==========================================
  // West Quarter
  const house2 = createVillageHouseMesh();
  const h2Pos = { x: -16, z: -54 };
  house2.position.set(h2Pos.x, getTerrainHeight(h2Pos.x, h2Pos.z), h2Pos.z);
  house2.rotation.y = Math.PI / 3;
  scene.add(house2);
  colliders.push({
    type: 'box',
    minX: h2Pos.x - 2.5, maxX: h2Pos.x + 2.5, minZ: h2Pos.z - 2.5, maxZ: h2Pos.z + 2.5,
    label: 'Rumah Pengrajin Barat',
  });

  const house6 = createVillageHouseMesh();
  const h6Pos = { x: -16, z: -34 };
  house6.position.set(h6Pos.x, getTerrainHeight(h6Pos.x, h6Pos.z), h6Pos.z);
  house6.rotation.y = Math.PI / 2;
  scene.add(house6);
  colliders.push({
    type: 'box',
    minX: h6Pos.x - 2.5, maxX: h6Pos.x + 2.5, minZ: h6Pos.z - 2.5, maxZ: h6Pos.z + 2.5,
    label: 'Rumah Kebun Apel Barat',
  });

  const house7 = createVillageHouseMesh();
  const h7Pos = { x: 2, z: -26 };
  house7.position.set(h7Pos.x, getTerrainHeight(h7Pos.x, h7Pos.z), h7Pos.z);
  house7.rotation.y = Math.PI / 2;
  scene.add(house7);
  colliders.push({
    type: 'box',
    minX: h7Pos.x - 2.5, maxX: h7Pos.x + 2.5, minZ: h7Pos.z - 2.5, maxZ: h7Pos.z + 2.5,
    label: 'Pondok Herbalis Barat',
  });

  // East Quarter
  const house3 = createVillageHouseMesh();
  const h3Pos = { x: 56, z: -78 };
  house3.position.set(h3Pos.x, getTerrainHeight(h3Pos.x, h3Pos.z), h3Pos.z);
  house3.rotation.y = 0;
  scene.add(house3);
  colliders.push({
    type: 'box',
    minX: h3Pos.x - 2.5, maxX: h3Pos.x + 2.5, minZ: h3Pos.z - 2.5, maxZ: h3Pos.z + 2.5,
    label: 'Rumah Petani Lembah Timur',
  });

  const house4 = createVillageHouseMesh();
  const h4Pos = { x: 54, z: -40 };
  house4.position.set(h4Pos.x, getTerrainHeight(h4Pos.x, h4Pos.z), h4Pos.z);
  house4.rotation.y = Math.PI;
  scene.add(house4);
  colliders.push({
    type: 'box',
    minX: h4Pos.x - 2.5, maxX: h4Pos.x + 2.5, minZ: h4Pos.z - 2.5, maxZ: h4Pos.z + 2.5,
    label: 'Rumah Padang Rumput Timur',
  });

  const house5 = createVillageHouseMesh();
  const h5Pos = { x: 54, z: -22 };
  house5.position.set(h5Pos.x, getTerrainHeight(h5Pos.x, h5Pos.z), h5Pos.z);
  house5.rotation.y = -Math.PI / 2;
  scene.add(house5);
  colliders.push({
    type: 'box',
    minX: h5Pos.x - 2.5, maxX: h5Pos.x + 2.5, minZ: h5Pos.z - 2.5, maxZ: h5Pos.z + 2.5,
    label: 'Pondok Penjaga Padang Timur',
  });

  // Coastal Lookout Cottage (Moved off Harbor road to dry elevated lawn at X: 38, Z: -18, 18 units east of road)
  const house8 = createVillageHouseMesh();
  const h8Pos = { x: 38, z: -18 };
  house8.position.set(h8Pos.x, getTerrainHeight(h8Pos.x, h8Pos.z), h8Pos.z);
  house8.rotation.y = -Math.PI / 2;
  scene.add(house8);
  colliders.push({
    type: 'box',
    minX: h8Pos.x - 2.5, maxX: h8Pos.x + 2.5, minZ: h8Pos.z - 2.5, maxZ: h8Pos.z + 2.5,
    label: 'Pondok Nelayan Pesisir',
  });

  // 2.9 Street Lamps flanking Plaza, Harbor South, East Highway, & NW Solaria Highway
  const nwL1x = 20 - 15;
  const nwL1z = -60 - 10;
  const nwL2x = 20 - 27;
  const nwL2z = -60 - 18;
  const rawLampPositions: [number, number][] = [
    // Central Fountain Plaza Rim
    [13, -53], [27, -53], [13, -67], [27, -67],
    // South Promenade to Harbor
    [16.5, -44], [23.5, -44],
    [16.5, -30], [23.5, -30],
    [16.5, -20], [23.5, -20],
    [16.5, -4], [23.5, -4],
    // East Astraea Highway
    [34, -63.5], [34, -56.5],
    [48, -63.5], [48, -56.5],
    // NW Solaria Highway
    [nwL1x - 3.4 * nwCos, nwL1z + 3.4 * nwSin], [nwL1x + 3.4 * nwCos, nwL1z - 3.4 * nwSin],
    [nwL2x - 3.4 * nwCos, nwL2z + 3.4 * nwSin], [nwL2x + 3.4 * nwCos, nwL2z - 3.4 * nwSin],
  ];
  const villageLampTransforms = rawLampPositions
    .filter(([lx, lz]) => !isPointOnRoad(lx, lz))
    .map(([lx, lz]) => {
      const ly = getTerrainHeight(lx, lz);
      colliders.push({ type: 'circle', x: lx, z: lz, radius: 0.35, label: 'Lampu Jalan' });
      return { x: lx, y: ly, z: lz };
    });
  const villageLampsMesh = createInstancedStreetLamps(villageLampTransforms);
  scene.add(villageLampsMesh);

  // Village barrels placed neatly beside buildings
  const barrelPositions: [number, number][] = [
    [forgePos.x - 3.5, forgePos.z - 2.0],
    [tavernPos.x - 4.0, tavernPos.z - 2.0],
    [anyaPos.x + 2.0, anyaPos.z],
  ];
  barrelPositions.forEach(([bx, bz]) => {
    const by = getTerrainHeight(bx, bz);
    const barrel = createBarrelMesh();
    barrel.position.set(bx, by, bz);
    scene.add(barrel);
    colliders.push({ type: 'circle', x: bx, z: bz, radius: 0.45, label: 'Tong Kayu' });
  });

  await cooperativeYield(6);
}


function createStoneBenchMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.72), stoneMat);
  legL.position.set(-0.95, 0.24, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.72), stoneMat);
  legR.position.set(0.95, 0.24, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.82), woodMat);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.48, 0.12), woodMat);
  back.position.set(0, 0.85, -0.34);
  g.add(legL, legR, seat, back);
  return g;
}

function createFlowerPlanterMesh(blossomColor = 0xe11d48): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8, flatShading: true });
  const flowerMat = new THREE.MeshStandardMaterial({ color: blossomColor, roughness: 0.65, flatShading: true });

  const basin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 1.3), stoneMat);
  basin.position.y = 0.32;
  basin.castShadow = true;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.0), soilMat);
  soil.position.y = 0.65;
  const hedge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), leafMat);
  hedge.scale.set(1.6, 0.75, 0.9);
  hedge.position.set(0, 0.95, 0);
  g.add(basin, soil, hedge);

  for (let i = -2; i <= 2; i++) {
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), flowerMat);
    fl.position.set(i * 0.36, 1.25 + (i % 2) * 0.08, (i % 2 === 0 ? 0.12 : -0.14));
    g.add(fl);
  }
  return g;
}

function createBannerStandardMesh(clothColor = 0x1e3a8a, trimColor = 0xf59e0b): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.72, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: trimColor, metalness: 0.8, roughness: 0.25 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.45, 8), metalMat);
  base.position.y = 0.22;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 6), metalMat);
  pole.position.y = 2.6;
  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 6), goldMat);
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.y = 4.95;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
  finial.position.y = 5.35;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.75, 0.05), clothMat);
  cloth.position.set(0, 3.55, 0.06);
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), goldMat);
  crest.scale.set(1, 1, 0.35);
  crest.position.set(0, 3.85, 0.10);
  g.add(base, pole, crossBar, finial, cloth, crest);
  return g;
}

function createStandingBrazierMesh(withGlowRing = true): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.35 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, flatShading: true });
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 1.15, 8), stoneMat);
  ped.position.y = 0.58;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.38, 0.46, 8), ironMat);
  bowl.position.y = 1.35;
  const coals = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), fireMat);
  coals.scale.set(1, 0.45, 1);
  coals.position.y = 1.56;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.92, 6), coreMat);
  flame.position.y = 1.98;
  g.add(ped, bowl, coals, flame);

  if (withGlowRing) {
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 1.85, 16),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.06;
    g.add(halo);
  }
  return g;
}

function createCargoClusterMesh(): THREE.Group {
  const g = new THREE.Group();
  const crateMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63, flatShading: true });
  const barrelMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true });
  const sackMat = new THREE.MeshLambertMaterial({ color: 0xd6bfa2, flatShading: true });

  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), crateMat);
  c1.position.set(-0.55, 0.5, 0.25);
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.82, 0.85), crateMat);
  c2.position.set(-0.48, 1.4, 0.22);
  c2.rotation.y = 0.22;
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 1.08, 8), barrelMat);
  b1.position.set(0.55, 0.54, 0.18);
  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), sackMat);
  sack.scale.set(1.1, 0.8, 0.9);
  sack.position.set(0.18, 0.36, -0.58);
  g.add(c1, c2, b1, sack);
  return g;
}

function createMedievalSpecialtyShopMesh(variant: 'bakery' | 'apothecary' | 'library' | 'cottage'): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, flatShading: true });
  const plasterMat = new THREE.MeshStandardMaterial({ color: variant === 'cottage' ? 0xf5f0e1 : 0xf1f5f9, roughness: 0.85, flatShading: true });
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x451a03, flatShading: true });
  const roofColor =
    variant === 'bakery' ? 0x9a3412 :
    variant === 'apothecary' ? 0x0f766e :
    variant === 'library' ? 0x1e3a8a : 0x573b26;
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72, flatShading: true });
  const winMat = new THREE.MeshBasicMaterial({ color: variant === 'apothecary' ? 0x67e8f9 : 0xfde68a });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.8, 6.2), stoneMat);
  plinth.position.y = -0.6;
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.1, 5.4), variant === 'cottage' ? plasterMat : stoneMat);
  wall1.position.y = 1.55;
  wall1.castShadow = true;
  wall1.receiveShadow = true;
  g.add(plinth, wall1);

  if (variant !== 'cottage') {
    const wall2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 6.0), plasterMat);
    wall2.position.y = 4.5;
    wall2.castShadow = true;
    g.add(wall2);
    for (const bx of [-3.3, 0, 3.3]) {
      for (const bz of [-2.9, 2.9]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.85, 0.25), timberMat);
        beam.position.set(bx, 4.5, bz);
        g.add(beam);
      }
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.4, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.6;
    roof.castShadow = true;
    g.add(roof);
  } else {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.9, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.55;
    roof.castShadow = true;
    g.add(roof);
  }

  // Front Door & Glowing Windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.15, 0.22), timberMat);
  door.position.set(0, 1.1, 2.75);
  g.add(door);
  for (const wx of [-1.85, 1.85]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.95, 0.16), winMat);
    w.position.set(wx, 1.85, 2.74);
    g.add(w);
  }

  // Unique exterior shop identity
  if (variant === 'bakery') {
    const oven = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 2.1, 8), new THREE.MeshLambertMaterial({ color: 0x7c2d12, flatShading: true }));
    oven.position.set(-2.3, 1.05, 2.2);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.2), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    glow.position.set(-2.3, 0.85, 3.15);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.8, 0.75), stoneMat);
    chimney.position.set(-2.3, 4.2, 2.2);
    g.add(oven, glow, chimney);
  } else if (variant === 'apothecary') {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.2, 1.7), new THREE.MeshLambertMaterial({ color: 0x0d9488 }));
    awning.position.set(0, 2.75, 3.4);
    awning.rotation.x = 0.24;
    const vial = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    vial.position.set(2.3, 2.6, 3.2);
    g.add(awning, vial);
  } else if (variant === 'library') {
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 0.15), new THREE.MeshLambertMaterial({ color: 0xfbbf24 }));
    signBoard.position.set(0, 2.7, 2.85);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 6.2, 8), stoneMat);
    turret.position.set(2.6, 3.1, 2.1);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.2, 8), roofMat);
    dome.position.set(2.6, 7.2, 2.1);
    g.add(signBoard, turret, dome);
  }

  return g;
}

function createMilitaryFieldTentMesh(clothColor = 0x7f1d1d): THREE.Group {
  const g = new THREE.Group();
  const canvasMat = new THREE.MeshLambertMaterial({ color: clothColor, flatShading: true, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7, flatShading: true });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x451a03 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.3, 2.4, 6), canvasMat);
  body.position.y = 1.2;
  body.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.2, 6), canvasMat);
  roof.position.y = 3.5;
  roof.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.66, 2.66, 0.35, 6), trimMat);
  band.position.y = 2.38;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 5), woodMat);
  pole.position.y = 2.6;
  g.add(body, roof, band, pole);
  return g;
}

function createSupplyWagonMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.4 });
  const canvasMat = new THREE.MeshLambertMaterial({ color: 0xe7e5e4, flatShading: true });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 2.0), woodMat);
  bed.position.y = 0.85;
  bed.castShadow = true;
  const tarp = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 3.4, 8, 1, false, 0, Math.PI), canvasMat);
  tarp.rotation.z = Math.PI / 2;
  tarp.rotation.y = Math.PI / 2;
  tarp.position.set(0, 1.25, 0);
  g.add(bed, tarp);

  for (const wx of [-1.25, 1.25]) {
    for (const wz of [-1.08, 1.08]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 10), ironMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.55, wz);
      g.add(wheel);
    }
  }
  return g;
}

function createHorseStableMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x4e342e, flatShading: true });
  const thatchMat = new THREE.MeshLambertMaterial({ color: 0x854d0e, flatShading: true });
  const hayMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.4, 0.35), woodMat);
  backWall.position.set(0, 1.7, -2.1);
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 4.4), woodMat);
  sideWallL.position.set(-4.0, 1.7, 0);
  const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 4.4), woodMat);
  sideWallR.position.set(4.0, 1.7, 0);
  const stallDivider = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 3.6), woodMat);
  stallDivider.position.set(0, 0.9, -0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.35, 5.2), thatchMat);
  roof.position.set(0, 3.7, 0.1);
  roof.rotation.x = 0.18;
  roof.castShadow = true;

  for (const px of [-4.0, 0, 4.0]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.5, 0.26), woodMat);
    p.position.set(px, 1.75, 2.1);
    g.add(p);
  }
  for (const hx of [-2.0, 2.0]) {
    const hay = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 1.2), hayMat);
    hay.position.set(hx, 0.38, -1.1);
    g.add(hay);
  }
  g.add(backWall, sideWallL, sideWallR, stallDivider, roof);
  return g;
}

function createSolariaArchedGatehouseMesh(): THREE.Group {
  const g = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.82, flatShading: true });
  const copingMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.42, metalness: 0.15 });
  const blazeMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });

  // Twin Towering Golden Sandstone Gate Minarets (center -8.8 and +8.8 -> total X -11.4 .. +11.4, clean 12u opening!)
  for (const gx of [-8.8, 8.8]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 9.2, 5.0), sandMat);
    base.position.set(gx, 4.6, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.7, 5.6), goldMat);
    crown.position.set(gx, 9.5, 0);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 2.4, 12), turquoiseMat);
    drum.position.set(gx, 11.0, 0);
    const domeGeo = new THREE.SphereGeometry(2.15, 16, 12);
    domeGeo.scale(1, 1.35, 1);
    const dome = new THREE.Mesh(domeGeo, goldMat);
    dome.position.set(gx, 13.4, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.8, 6), goldMat);
    spire.position.set(gx, 16.4, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), blazeMat);
    lamp.position.set(gx > 0 ? gx - 2.75 : gx + 2.75, 4.8, 2.55);
    g.add(base, crown, drum, dome, spire, lamp);
  }

  // Grand Overarching Horseshoe Portal Bridge
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(13.6, 3.4, 4.2), sandMat);
  lintel.position.set(0, 7.9, 0);
  lintel.castShadow = true;
  const mosaic = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.8, 4.45), turquoiseMat);
  mosaic.position.set(0, 7.9, 0);
  const goldArchTrim = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.55, 4.6), goldMat);
  goldArchTrim.position.set(0, 9.75, 0);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.85, 4.3), copingMat);
  parapet.position.set(0, 6.0, 0);
  g.add(lintel, mosaic, goldArchTrim, parapet);
  return g;
}

export async function buildAstraeaCastle(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps: THREE.Object3D[],
  _pointLights: THREE.PointLight[],
  npcs: WorldNPC[],
  waterSystem?: WaterSystem
): Promise<void> {
  await cooperativeYield(4);
  const astLm = getLandmarkLayout('astraea');
  const cx = astLm?.x ?? 575;
  const cz = astLm?.z ?? -495;
  const half = 85; // 170x170 relative to (cx, cz)
  const baseY = getTerrainHeight(cx, cz);

  const astraeaStoneMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.82,
    metalness: 0.08,
  });
  const astraeaTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.78,
  });
  const astraeaGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.82,
  });

  // 1. Jaringan Jalan Kota Walkable Terhubung Utuh Tanpa Jalan Buntu
  // Boulevard Selatan-Utara menembus Gerbang Selatan (cz+85) ke jalan raya luar & menyambung sampai Tangga Istana
  const nsAvenue = new THREE.Mesh(new THREE.BoxGeometry(16, 0.16, 124), astraeaStoneMat);
  nsAvenue.position.set(cx, baseY + 0.02, cz + 29); // cz - 33 .. cz + 91
  nsAvenue.receiveShadow = true;
  scene.add(nsAvenue);
  registerWalkableSurface(nsAvenue, { label: 'Boulevard Raya Selatan-Utara Astraea' });

  // Jalan Timur-Barat berujung mulus di Alun-Alun Barat (cx-60) dan Alun-Alun Pasar Timur (cx+52)
  const ewAvenue = new THREE.Mesh(new THREE.BoxGeometry(126, 0.14, 12), astraeaTrimMat);
  ewAvenue.position.set(cx, baseY + 0.015, cz + 18); // cx - 63 .. cx + 63
  ewAvenue.receiveShadow = true;
  scene.add(ewAvenue);
  registerWalkableSurface(ewAvenue, { label: 'Jalan Raya Distrik Barat-Timur Astraea' });

  // Jalan Lintang Pelataran Istana Utara (menghubungkan distrik hunian & toko depan Istana Kaisar)
  const northCrossRoad = new THREE.Mesh(new THREE.BoxGeometry(128, 0.14, 9.5), astraeaTrimMat);
  northCrossRoad.position.set(cx, baseY + 0.015, cz - 24);
  northCrossRoad.receiveShadow = true;
  scene.add(northCrossRoad);
  registerWalkableSurface(northCrossRoad, { label: 'Jalan Pelataran Istana Astraea' });

  // Alun-Alun Utama Radial Marmer & Trim Emas (radius 30)
  const plaza = createCircularPlazaMesh(30);
  plaza.position.set(cx, baseY + 0.04, cz + 18);
  scene.add(plaza);
  registerWalkableSurface(plaza, { label: 'Alun-Alun Agung Ibukota Astraea' });

  const plazaGoldRim = new THREE.Mesh(new THREE.TorusGeometry(30.2, 0.25, 6, 48), astraeaGoldMat);
  plazaGoldRim.rotation.x = Math.PI / 2;
  plazaGoldRim.position.set(cx, baseY + 0.08, cz + 18);
  scene.add(plazaGoldRim);

  // Pelataran Bundaran Barat & Alun-Alun Pasar/Tavern Timur (penutup elegan setiap ujung jalan!)
  const westCourtPlaza = createCircularPlazaMesh(16);
  westCourtPlaza.position.set(cx - 56, baseY + 0.03, cz + 18);
  scene.add(westCourtPlaza);
  registerWalkableSurface(westCourtPlaza, { label: 'Bundaran Distrik Barat Astraea' });

  const eastMarketPlaza = new THREE.Mesh(new THREE.BoxGeometry(44, 0.14, 48), astraeaStoneMat);
  eastMarketPlaza.position.set(cx + 50, baseY + 0.025, cz + 28);
  eastMarketPlaza.receiveShadow = true;
  scene.add(eastMarketPlaza);
  registerWalkableSurface(eastMarketPlaza, { label: 'Alun-Alun Pasar & Tavern Astraea' });

  // Lorong penghubung selatan-barat & selatan-timur dari Gerbang Utama menuju rumah & Tavern
  const southCrossLane = new THREE.Mesh(new THREE.BoxGeometry(122, 0.13, 9.0), astraeaTrimMat);
  southCrossLane.position.set(cx, baseY + 0.015, cz + 56);
  southCrossLane.receiveShadow = true;
  scene.add(southCrossLane);
  registerWalkableSurface(southCrossLane, { label: 'Jalan Distrik Selatan Astraea' });

  // 2. Monumental Emperor's Sun Palace (scaled 1.85x) dengan tangga marmer berkarpet merah walkable
  const imperialPalace = createImperialPalaceMesh();
  imperialPalace.position.set(cx, baseY, cz - 54);
  imperialPalace.scale.set(1.85, 1.85, 1.85);
  imperialPalace.rotation.y = 0;
  scene.add(imperialPalace);
  registerWalkableSurface(imperialPalace, { label: 'Tangga & Podium Istana Kaisar Astraea' });
  colliders.push({ type: 'box', minX: cx - 19, maxX: cx + 19, minZ: cz - 72, maxZ: cz - 38, label: 'Istana Kaisar Astraea' });

  // Patung Penjaga & Anglo Api Emas mengapit tangga Istana Kaisar
  for (const sx of [-11.5, 11.5]) {
    const brazier = createStandingBrazierMesh(true);
    brazier.position.set(cx + sx, baseY, cz - 24.5);
    scene.add(brazier);
    colliders.push({ type: 'circle', x: cx + sx, z: cz - 24.5, radius: 0.75, label: 'Anglo Emas Istana' });
  }

  // 3. Grand Celestial Fountain, Bangku Taman, Pot Bunga, Panji & Patung Pahlawan di Alun-Alun Agung
  const celestialFountain = createImperialFountainMesh();
  celestialFountain.position.set(cx, baseY, cz + 18);
  celestialFountain.scale.set(1.25, 1.25, 1.25);
  if (waterSystem) {
    const fountainCalmMat = waterSystem.getCalmWaterMaterial('fountain', false);
    celestialFountain.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const std = m.material as THREE.MeshStandardMaterial;
        if (std?.transparent && std.color?.getHex?.() === 0x38bdf8) {
          m.material = fountainCalmMat;
          m.userData.isWaterMesh = true;
        }
      }
    });
  }
  scene.add(celestialFountain);
  decorativeProps.push(celestialFountain);
  colliders.push({ type: 'circle', x: cx, z: cz + 18, radius: 4.7, label: 'Air Mancur Alun-Alun Astraea' });

  const statueSpots: [number, number, number][] = [
    [cx - 21, cz + 37, Math.PI * 0.25],
    [cx + 21, cz + 37, -Math.PI * 0.25],
    [cx - 21, cz - 1, Math.PI * 0.75],
    [cx + 21, cz - 1, -Math.PI * 0.75],
  ];
  statueSpots.forEach(([sx, sz, rot]) => {
    const statue = createImperialHeroStatueMesh();
    statue.position.set(sx, baseY, sz);
    statue.rotation.y = rot;
    scene.add(statue);
    colliders.push({ type: 'circle', x: sx, z: sz, radius: 1.8, label: 'Patung Pahlawan Kekaisaran' });
  });

  // 8 Bangku Taman & 8 Pot Bunga Kerajaan melingkari tepi Alun-Alun Agung (radius 25.5 di luar sumbu jalan)
  const plazaAngles = [0.46, 1.11, 2.03, 2.68, 3.60, 4.25, 5.17, 5.82];
  plazaAngles.forEach((ang, idx) => {
    const bx = cx + Math.cos(ang) * 24.8;
    const bz = cz + 18 + Math.sin(ang) * 24.8;
    const bench = createStoneBenchMesh();
    bench.position.set(bx, baseY, bz);
    bench.rotation.y = -ang - Math.PI / 2;
    scene.add(bench);
    colliders.push({ type: 'circle', x: bx, z: bz, radius: 1.1, label: 'Bangku Taman Alun-Alun' });

    const px = cx + Math.cos(ang + 0.14) * 27.5;
    const pz = cz + 18 + Math.sin(ang + 0.14) * 27.5;
    const planter = createFlowerPlanterMesh(idx % 2 === 0 ? 0xe11d48 : 0xfacc15);
    planter.position.set(px, baseY, pz);
    planter.rotation.y = -ang;
    scene.add(planter);
  });

  // 6 Spanduk Panji Kerajaan Biru-Emas di sepanjang Boulevard Utama
  [cz - 22, cz - 8, cz + 46, cz + 68].forEach((bz) => {
    for (const bx of [cx - 9.5, cx + 9.5]) {
      const banner = createBannerStandardMesh(0x1e3a8a, 0xfbbf24);
      banner.position.set(bx, baseY, bz);
      scene.add(banner);
    }
  });

  // 4. Gerbang Selatan Agung Rapat Terintegrasi di Garis Tembok (Hapus Gerbang Timur yang mencuat!)
  const southGate = createImperialGatehouseMesh();
  southGate.position.set(cx, baseY, cz + half);
  southGate.rotation.y = 0;
  scene.add(southGate);
  colliders.push({ type: 'box', minX: cx - 9.2, maxX: cx - 3.6, minZ: cz + half - 3.0, maxZ: cz + half + 3.0, label: 'Menara Kiri Gerbang Selatan Astraea' });
  colliders.push({ type: 'box', minX: cx + 3.6, maxX: cx + 9.2, minZ: cz + half - 3.0, maxZ: cz + half + 3.0, label: 'Menara Kanan Gerbang Selatan Astraea' });

  // 5. Tembok Keliling 170x170 Tertutup Rapat Tanpa Celah Kiri-Kanan Gerbang
  const wallNorth = createImperialWallMesh(170);
  wallNorth.position.set(cx, baseY, cz - half);
  scene.add(wallNorth);
  colliders.push({ type: 'box', minX: cx - half, maxX: cx + half, minZ: cz - half - 2.2, maxZ: cz - half + 2.2, label: 'Tembok Utara Astraea' });

  const wallWest = createImperialWallMesh(170);
  wallWest.position.set(cx - half, baseY, cz);
  wallWest.rotation.y = Math.PI / 2;
  scene.add(wallWest);
  colliders.push({ type: 'box', minX: cx - half - 2.2, maxX: cx - half + 2.2, minZ: cz - half, maxZ: cz + half, label: 'Tembok Barat Astraea' });

  const wallEast = createImperialWallMesh(170);
  wallEast.position.set(cx + half, baseY, cz);
  wallEast.rotation.y = Math.PI / 2;
  scene.add(wallEast);
  colliders.push({ type: 'box', minX: cx + half - 2.2, maxX: cx + half + 2.2, minZ: cz - half, maxZ: cz + half, label: 'Tembok Timur Astraea' });

  // Tembok Selatan Barat & Timur panjang 79 unit mengunci 1.6 unit ke dalam menara gerbang (-7.6..+7.6)
  const wallSouthW = createImperialWallMesh(79);
  wallSouthW.position.set(cx - 45.5, baseY, cz + half);
  scene.add(wallSouthW);
  colliders.push({ type: 'box', minX: cx - half, maxX: cx - 6.0, minZ: cz + half - 2.2, maxZ: cz + half + 2.2, label: 'Tembok Selatan Barat Astraea' });

  const wallSouthE = createImperialWallMesh(79);
  wallSouthE.position.set(cx + 45.5, baseY, cz + half);
  scene.add(wallSouthE);
  colliders.push({ type: 'box', minX: cx + 6.0, maxX: cx + half, minZ: cz + half - 2.2, maxZ: cz + half + 2.2, label: 'Tembok Selatan Timur Astraea' });

  // 6. Menara Penjaga Sudut & Tengah Tembok (termasuk Menara Tengah Timur pengganti gerbang janggal)
  const towerPositions: [number, number][] = [
    [cx - half, cz - half],
    [cx + half, cz - half],
    [cx - half, cz + half],
    [cx + half, cz + half],
    [cx, cz - half],
    [cx - half, cz],
    [cx + half, cz],
  ];
  towerPositions.forEach(([tx, tz]) => {
    const tower = createFortressWatchtowerMesh();
    tower.position.set(tx, baseY, tz);
    tower.scale.set(1.35, 1.35, 1.35);
    scene.add(tower);
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 4.5, label: 'Menara Penjaga Ibukota Astraea' });
  });

  // 7. Distrik Permukiman & Pasar Medieval Padat (21+ Bangunan Bervariasi 1- & 2-Lantai + Toko Khusus + Taman)
  const townHouses: Array<{ x: number; z: number; rot: number; style: 'blue' | 'terracotta'; awning?: boolean; scale?: number }> = [
    // Blok Barat Laut (menghadap Jalan Pelataran Istana & Bundaran Barat)
    { x: cx - 66, z: cz - 62, rot: 0, style: 'blue', scale: 1.05 },
    { x: cx - 44, z: cz - 62, rot: 0, style: 'terracotta', awning: true, scale: 1.1 },
    { x: cx - 68, z: cz - 38, rot: Math.PI / 2, style: 'terracotta', scale: 0.96 },
    { x: cx - 42, z: cz - 38, rot: 0, style: 'blue', awning: true, scale: 1.04 },
    // Blok Barat Daya (menghadap Jalan Distrik Selatan & Bundaran Barat)
    { x: cx - 68, z: cz - 6, rot: Math.PI / 2, style: 'blue', scale: 1.08 },
    { x: cx - 42, z: cz - 6, rot: -Math.PI / 2, style: 'terracotta', scale: 0.94 },
    { x: cx - 68, z: cz + 40, rot: 0, style: 'terracotta', awning: true, scale: 1.02 },
    { x: cx - 42, z: cz + 40, rot: 0, style: 'blue', scale: 1.05 },
    { x: cx - 64, z: cz + 70, rot: Math.PI, style: 'blue', scale: 1.08 },
    { x: cx - 40, z: cz + 70, rot: Math.PI, style: 'terracotta', awning: true, scale: 0.96 },
    // Blok Timur Laut
    { x: cx + 42, z: cz - 62, rot: 0, style: 'terracotta', awning: true, scale: 1.08 },
    { x: cx + 66, z: cz - 62, rot: 0, style: 'blue', scale: 1.04 },
    { x: cx + 66, z: cz - 38, rot: -Math.PI / 2, style: 'blue', scale: 0.98 },
    { x: cx + 42, z: cz - 38, rot: 0, style: 'terracotta', awning: true, scale: 1.06 },
    // Pos Penjaga Gerbang Selatan
    { x: cx - 22, z: cz + 71, rot: Math.PI, style: 'blue', scale: 0.92 },
    { x: cx + 22, z: cz + 71, rot: Math.PI, style: 'terracotta', scale: 0.92 },
  ];
  townHouses.forEach((h) => {
    const s = h.scale ?? 1.0;
    const houseMesh = createMedievalTownhouseMesh(h.style, !!h.awning);
    houseMesh.position.set(h.x, baseY, h.z);
    houseMesh.rotation.y = h.rot;
    houseMesh.scale.setScalar(s);
    scene.add(houseMesh);
    colliders.push({ type: 'box', minX: h.x - 3.6 * s, maxX: h.x + 3.6 * s, minZ: h.z - 3.4 * s, maxZ: h.z + 3.4 * s, label: 'Bangunan Ibukota Astraea' });
  });

  // 4 Bangunan Toko Khusus & Guild Bervariasi (Toko Roti, Apotek Elixir, Guild Peta, Pondok Warga)
  const specialtyShops: Array<{ x: number; z: number; rot: number; kind: 'bakery' | 'apothecary' | 'library' | 'cottage'; label: string }> = [
    { x: cx + 66, z: cz - 6, rot: -Math.PI / 2, kind: 'bakery', label: 'Toko Roti Kerajaan Astraea' },
    { x: cx + 40, z: cz - 6, rot: 0, kind: 'apothecary', label: 'Apotek & Alkemis Kekaisaran' },
    { x: cx - 72, z: cz + 18, rot: Math.PI / 2, kind: 'library', label: 'Guild Cendekia & Peta Astraea' },
    { x: cx + 70, z: cz + 70, rot: Math.PI, kind: 'cottage', label: 'Rumah Pengrajin Astraea' },
  ];
  specialtyShops.forEach((sp) => {
    const mesh = createMedievalSpecialtyShopMesh(sp.kind);
    mesh.position.set(sp.x, baseY, sp.z);
    mesh.rotation.y = sp.rot;
    scene.add(mesh);
    colliders.push({ type: 'box', minX: sp.x - 3.6, maxX: sp.x + 3.6, minZ: sp.z - 3.4, maxZ: sp.z + 3.4, label: sp.label });
  });

  // 8. Grand Tavern & Guildhall (Enterable GTA Door interior 'astraea_tavern' di [cx+48, cz+46])
  const astTavX = cx + 48;
  const astTavZ = cz + 46;
  const tavernY = getTerrainHeight(astTavX, astTavZ);
  const astraeaTavern = createTavernMesh();
  astraeaTavern.position.set(astTavX, tavernY, astTavZ);
  astraeaTavern.scale.set(1.35, 1.35, 1.35);
  astraeaTavern.rotation.y = 0;
  scene.add(astraeaTavern);
  registerWalkableSurface(astraeaTavern, { label: 'Undakan Tavern & Guildhall Astraea' });
  colliders.push({ type: 'box', minX: astTavX - 8, maxX: astTavX + 8, minZ: astTavZ - 8, maxZ: astTavZ + 7.5, label: 'Tavern & Toko Ibukota Astraea' });

  // Merchant Townhouses di tepi Timur Pasar
  const shopBuildings: Array<{ x: number; z: number; rot: number; style: 'blue' | 'terracotta' }> = [
    { x: cx + 71, z: cz + 18, rot: -Math.PI / 2, style: 'terracotta' },
    { x: cx + 71, z: cz + 40, rot: -Math.PI / 2, style: 'blue' },
  ];
  shopBuildings.forEach((s) => {
    const shopMesh = createMedievalTownhouseMesh(s.style, true);
    shopMesh.position.set(s.x, baseY, s.z);
    shopMesh.rotation.y = s.rot;
    scene.add(shopMesh);
    colliders.push({ type: 'box', minX: s.x - 3.6, maxX: s.x + 3.6, minZ: s.z - 3.4, maxZ: s.z + 3.4, label: 'Toko Pedagang Astraea' });
  });

  // 8 Kios Pasar Kerajaan Meriah + Tumpukan Peti/Tong Barang
  const marketStalls = [
    { mesh: createImperialBazaarStallMesh(0x1d4ed8), x: cx + 38, z: cz + 30, rot: Math.PI },
    { mesh: createImperialBazaarStallMesh(0xb91c1c), x: cx + 52, z: cz + 30, rot: Math.PI },
    { mesh: createMarketStallMesh(0xd97706), x: cx + 38, z: cz + 8, rot: 0 },
    { mesh: createArmorStallMesh(), x: cx + 52, z: cz + 8, rot: 0 },
    { mesh: createImperialBazaarStallMesh(0x7c3aed), x: cx + 62, z: cz + 18, rot: -Math.PI / 2 },
    { mesh: createMarketStallMesh(0x15803d), x: cx - 54, z: cz + 8, rot: 0 },
    { mesh: createImperialBazaarStallMesh(0x0284c7), x: cx - 54, z: cz + 28, rot: Math.PI },
    { mesh: createArmorStallMesh(), x: cx + 28, z: cz + 71, rot: Math.PI },
  ];
  marketStalls.forEach((st, idx) => {
    st.mesh.position.set(st.x, baseY, st.z);
    st.mesh.rotation.y = st.rot;
    scene.add(st.mesh);
    colliders.push({ type: 'box', minX: st.x - 2.3, maxX: st.x + 2.3, minZ: st.z - 1.8, maxZ: st.z + 1.8, label: 'Kios Pasar Ibukota Astraea' });
    if (idx < 6) {
      const cargo = createCargoClusterMesh();
      cargo.position.set(st.x + (idx % 2 === 0 ? 2.6 : -2.6), baseY, st.z);
      cargo.rotation.y = idx * 0.9;
      scene.add(cargo);
    }
  });

  // 9. Taman Pohon Sakura, Lampu Jalan Ornamen, & Bangku Distrik
  const gardenTrees: [number, number][] = [
    [cx - 56, cz - 76], [cx - 28, cz - 76], [cx + 28, cz - 76], [cx + 56, cz - 76],
    [cx - 26, cz - 36], [cx + 26, cz - 36], [cx - 26, cz + 44], [cx + 26, cz + 44],
    [cx - 56, cz + 18], [cx - 54, cz - 24], [cx + 54, cz - 24],
  ];
  gardenTrees.forEach(([tx, tz]) => {
    const tree = createCherryBlossomTreeMesh();
    tree.position.set(tx, baseY, tz);
    scene.add(tree);
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 1.0, label: 'Pohon Sakura Taman Ibukota' });
  });

  const lampCoords: [number, number][] = [
    [cx - 9, cz + 74], [cx + 9, cz + 74],
    [cx - 9, cz + 50], [cx + 9, cz + 50],
    [cx - 9, cz - 14], [cx + 9, cz - 14],
    [cx - 9, cz - 30], [cx + 9, cz - 30],
    [cx - 38, cz + 12], [cx - 38, cz + 24],
    [cx + 38, cz + 12], [cx + 38, cz + 24],
    [cx - 38, cz - 24], [cx + 38, cz - 24],
  ];
  lampCoords.forEach(([lx, lz]) => {
    const lamp = createStreetLampMesh();
    lamp.position.set(lx, baseY, lz);
    scene.add(lamp);
  });
}

export async function buildValKragorFort(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps: THREE.Object3D[],
  pointLights: THREE.PointLight[],
  npcs: WorldNPC[],
  floatingCrystals: THREE.Mesh[]
): Promise<void> {
  await cooperativeYield(4);
  const cx = 580;
  const cz = 130;
  const half = 55; // 110x110: X [525..635], Z [75..185]
  const baseY = getTerrainHeight(cx, cz);

  const fortRoadMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.90,
  });
  const fortTrimMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.85,
  });

  // 1. Jaringan Halaman & Jalan Batu Militer Walkable Terhubung Utuh (Gerbang Utara -> Parade -> Keep & Sayap Barat/Timur)
  const nsFortRoad = new THREE.Mesh(new THREE.BoxGeometry(14, 0.16, 94), fortRoadMat);
  nsFortRoad.position.set(cx, baseY + 0.02, 118); // 71..165 menembus gerbang (75) ke jalan raya luar
  nsFortRoad.receiveShadow = true;
  scene.add(nsFortRoad);
  registerWalkableSurface(nsFortRoad, { label: 'Jalan Batu Benteng Val-Kragor' });

  const ewFortRoad = new THREE.Mesh(new THREE.BoxGeometry(92, 0.14, 12), fortRoadMat);
  ewFortRoad.position.set(cx, baseY + 0.015, 118); // 534..626
  ewFortRoad.receiveShadow = true;
  scene.add(ewFortRoad);
  registerWalkableSurface(ewFortRoad, { label: 'Pelataran Tengah Benteng Val-Kragor' });

  const centralParadeCourt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.18, 28), fortTrimMat);
  centralParadeCourt.position.set(cx, baseY + 0.03, 120);
  centralParadeCourt.receiveShadow = true;
  scene.add(centralParadeCourt);
  registerWalkableSurface(centralParadeCourt, { label: 'Alun-Alun Parade Militer Val-Kragor' });

  const trainingArenaFloor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.12, 46), new THREE.MeshStandardMaterial({ color: 0x7c5e3c, roughness: 0.95 }));
  trainingArenaFloor.position.set(612, baseY + 0.01, 134);
  trainingArenaFloor.receiveShadow = true;
  scene.add(trainingArenaFloor);
  registerWalkableSurface(trainingArenaFloor, { label: 'Lantai Tanah Padat Arena Latihan Val-Kragor' });

  // 2. North Iron Gatehouse at (580, 75) facing North (-Z) dengan Tembok Tertutup Rapat 100% Tanpa Celah!
  // Lebar menara kiri-kanan Gerbang adalah -6.6 .. +6.6 -> tembok kiri & kanan sepanjang 49.4 mengunci 1.0 unit ke dalam menara
  const northGate = createFortressGatehouseMesh();
  northGate.position.set(cx, baseY, cz - half);
  northGate.rotation.y = Math.PI;
  scene.add(northGate);
  colliders.push({ type: 'box', minX: cx - 7.0, maxX: cx - 2.6, minZ: cz - half - 3.2, maxZ: cz - half + 3.2, label: 'Menara Kiri Gerbang Val-Kragor' });
  colliders.push({ type: 'box', minX: cx + 2.6, maxX: cx + 7.0, minZ: cz - half - 3.2, maxZ: cz - half + 3.2, label: 'Menara Kanan Gerbang Val-Kragor' });

  // 3. Perimeter Fortress Curtain Walls (110x110 rapat menyatu menara sudut & gerbang)
  const vkWallSouth = createFortressWallMesh(110);
  vkWallSouth.position.set(cx, baseY, cz + half);
  scene.add(vkWallSouth);
  colliders.push({ type: 'box', minX: cx - half, maxX: cx + half, minZ: cz + half - 2.2, maxZ: cz + half + 2.2, label: 'Tembok Selatan Val-Kragor' });

  const vkWallWest = createFortressWallMesh(110);
  vkWallWest.position.set(cx - half, baseY, cz);
  vkWallWest.rotation.y = Math.PI / 2;
  scene.add(vkWallWest);
  colliders.push({ type: 'box', minX: cx - half - 2.2, maxX: cx - half + 2.2, minZ: cz - half, maxZ: cz + half, label: 'Tembok Barat Val-Kragor' });

  const vkWallEast = createFortressWallMesh(110);
  vkWallEast.position.set(cx + half, baseY, cz);
  vkWallEast.rotation.y = Math.PI / 2;
  scene.add(vkWallEast);
  colliders.push({ type: 'box', minX: cx + half - 2.2, maxX: cx + half + 2.2, minZ: cz - half, maxZ: cz + half, label: 'Tembok Timur Val-Kragor' });

  const vkWallNorthW = createFortressWallMesh(49.4);
  vkWallNorthW.position.set(cx - 30.3, baseY, cz - half);
  scene.add(vkWallNorthW);
  colliders.push({ type: 'box', minX: cx - half, maxX: cx - 5.5, minZ: cz - half - 2.2, maxZ: cz - half + 2.2, label: 'Tembok Utara Barat Val-Kragor' });

  const vkWallNorthE = createFortressWallMesh(49.4);
  vkWallNorthE.position.set(cx + 30.3, baseY, cz - half);
  scene.add(vkWallNorthE);
  colliders.push({ type: 'box', minX: cx + 5.5, maxX: cx + half, minZ: cz - half - 2.2, maxZ: cz - half + 2.2, label: 'Tembok Utara Timur Val-Kragor' });

  // 4. 4 Flush Corner Watchtowers
  const cornerTowers: [number, number][] = [
    [cx - half, cz - half],
    [cx + half, cz - half],
    [cx - half, cz + half],
    [cx + half, cz + half],
  ];
  cornerTowers.forEach(([tx, tz]) => {
    const tower = createFortressWatchtowerMesh();
    tower.position.set(tx, baseY, tz);
    scene.add(tower);
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 3.6, label: 'Menara Sudut Benteng Val-Kragor' });
  });

  // 5. Command Keep (Aula Komandan Benteng) + Twin Spanduk Perang Merah & Penjaga
  const fortressKeep = createFortressKeepMesh();
  fortressKeep.position.set(cx, baseY, 166);
  fortressKeep.rotation.y = Math.PI;
  scene.add(fortressKeep);
  registerWalkableSurface(fortressKeep, { label: 'Undakan Kastil Komando Val-Kragor' });
  colliders.push({ type: 'box', minX: 571, maxX: 589, minZ: 155, maxZ: 177, label: 'Aula Komandan Val-Kragor' });

  for (const bx of [cx - 7.5, cx + 7.5]) {
    const banner = createBannerStandardMesh(0x991b1b, 0xfbbf24);
    banner.position.set(bx, baseY, 154);
    scene.add(banner);
  }

  // 6. West Wing: Bengkel Pandai Besi + Distrik Barak Prajurit (4 Bangunan + Tenda Kamp & Perumahan)
  const goranForge = createBlacksmithMesh();
  goranForge.position.set(546, getTerrainHeight(546, 108), 108);
  goranForge.scale.set(1.35, 1.35, 1.35);
  goranForge.rotation.y = Math.PI / 2;
  scene.add(goranForge);
  registerWalkableSurface(goranForge, { label: 'Pelataran Pandai Besi Val-Kragor' });
  colliders.push({ type: 'box', minX: 539, maxX: 552, minZ: 102, maxZ: 114, label: 'Bengkel Pandai Besi Val-Kragor' });

  // Rak senjata, peti besi, dan tumpukan kayu bakar di samping Bengkel Pandai Besi
  const forgeCargo = createCargoClusterMesh();
  forgeCargo.position.set(545, baseY, 99);
  scene.add(forgeCargo);

  const vkBarracks1 = createBarracksMesh();
  vkBarracks1.position.set(544, baseY, 152);
  vkBarracks1.rotation.y = Math.PI / 2;
  scene.add(vkBarracks1);
  colliders.push({ type: 'box', minX: 538, maxX: 550, minZ: 145, maxZ: 159, label: 'Barak Pasukan Selatan Val-Kragor' });

  const vkBarracks2 = createBarracksMesh();
  vkBarracks2.position.set(544, baseY, 130);
  vkBarracks2.rotation.y = Math.PI / 2;
  scene.add(vkBarracks2);
  colliders.push({ type: 'box', minX: 538, maxX: 550, minZ: 123, maxZ: 137, label: 'Barak Pasukan Tengah Val-Kragor' });

  const houseNW = createVillageHouseMesh();
  houseNW.position.set(546, baseY, 88);
  houseNW.scale.set(1.15, 1.15, 1.15);
  houseNW.rotation.y = Math.PI / 2;
  scene.add(houseNW);
  colliders.push({ type: 'box', minX: 541, maxX: 551, minZ: 83, maxZ: 93, label: 'Pos Prajurit Barat' });

  const houseNE = createVillageHouseMesh();
  houseNE.position.set(614, baseY, 88);
  houseNE.scale.set(1.15, 1.15, 1.15);
  houseNE.rotation.y = -Math.PI / 2;
  scene.add(houseNE);
  colliders.push({ type: 'box', minX: 609, maxX: 619, minZ: 83, maxZ: 93, label: 'Pos Prajurit Timur' });

  // Rumah Warga & Pos Medis Benteng (Tenda Putih/Merah & Bangunan)
  const quarterHouse = createVillageHouseMesh();
  quarterHouse.position.set(546, baseY, 170);
  quarterHouse.rotation.y = Math.PI / 2;
  scene.add(quarterHouse);
  colliders.push({ type: 'box', minX: 541, maxX: 551, minZ: 165, maxZ: 175, label: 'Perumahan Warga Benteng' });

  const medicTent = createMilitaryFieldTentMesh(0xf8fafc);
  medicTent.position.set(612, baseY, 169);
  scene.add(medicTent);
  const medicBanner = createBannerStandardMesh(0xdc2626, 0xf8fafc);
  medicBanner.position.set(606, baseY, 168);
  scene.add(medicBanner);
  colliders.push({ type: 'circle', x: 612, z: 169, radius: 3.3, label: 'Pos Medis Benteng Val-Kragor' });

  // 2 Tenda Kamp Militer di Utara Halaman Barat & Timur
  [
    { x: 562, z: 89, color: 0x7f1d1d },
    { x: 598, z: 89, color: 0x3f6212 },
  ].forEach((tc) => {
    const tMesh = createMilitaryFieldTentMesh(tc.color);
    tMesh.position.set(tc.x, baseY, tc.z);
    scene.add(tMesh);
    colliders.push({ type: 'circle', x: tc.x, z: tc.z, radius: 3.2, label: 'Tenda Kamp Militer' });
  });

  // 2 Gerobak Logistik Perbekalan & Menara Lonceng Pengawas Dalam
  [
    { x: 564, z: 144, rot: 0.45 },
    { x: 596, z: 102, rot: -0.35 },
  ].forEach((wg) => {
    const wagon = createSupplyWagonMesh();
    wagon.position.set(wg.x, baseY, wg.z);
    wagon.rotation.y = wg.rot;
    scene.add(wagon);
    colliders.push({ type: 'box', minX: wg.x - 2.0, maxX: wg.x + 2.0, minZ: wg.z - 1.3, maxZ: wg.z + 1.3, label: 'Gerobak Logistik Val-Kragor' });
  });

  const bellWatchtower = createFortressWatchtowerMesh();
  bellWatchtower.position.set(624, baseY, 102);
  bellWatchtower.scale.set(0.88, 0.88, 0.88);
  scene.add(bellWatchtower);
  colliders.push({ type: 'circle', x: 624, z: 102, radius: 2.8, label: 'Menara Lonceng Benteng' });

  // 7. East Wing: Arena Latihan Tempur Berpagar Kayu + 6 Boneka Latihan + 3 Sasaran Panah + Kandang Kuda
  const woodFenceMat = new THREE.MeshLambertMaterial({ color: 0x4e342e, flatShading: true });
  const addFenceRail = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 0.22), woodFenceMat);
    rail.position.set((x1 + x2) * 0.5, baseY + 0.55, (z1 + z2) * 0.5);
    rail.rotation.y = Math.atan2(z2 - z1, x2 - x1);
    rail.castShadow = false;
    rail.userData.noCastShadow = true;
    rail.userData.isFence = true;
    scene.add(rail);
  };
  addFenceRail(597, 111, 628, 111); // Utara arena
  addFenceRail(597, 158, 628, 158); // Selatan arena
  addFenceRail(597, 111, 597, 115); // Barat (menyisakan pintu masuk 115..124)
  addFenceRail(597, 124, 597, 158);

  const horseStable = createHorseStableMesh();
  horseStable.position.set(620, baseY, 151);
  horseStable.rotation.y = Math.PI;
  scene.add(horseStable);
  colliders.push({ type: 'box', minX: 615, maxX: 625, minZ: 148, maxZ: 155, label: 'Kandang Kuda Kavaleri Val-Kragor' });

  const rack1 = createWeaponRackMesh();
  rack1.position.set(600, baseY, 114);
  scene.add(rack1);
  const rack2 = createWeaponRackMesh();
  rack2.position.set(600, baseY, 155);
  scene.add(rack2);
  const rack3 = createWeaponRackMesh();
  rack3.position.set(558, baseY, 114);
  rack3.rotation.y = Math.PI / 2;
  scene.add(rack3);

  const dummyPositions: [number, number][] = [
    [606, 124], [606, 134], [606, 144],
    [614, 126], [614, 136], [614, 146],
  ];
  dummyPositions.forEach(([dx, dz]) => {
    const dummy = createTrainingDummyMesh();
    dummy.position.set(dx, baseY, dz);
    dummy.rotation.y = -Math.PI / 2;
    scene.add(dummy);
    colliders.push({ type: 'circle', x: dx, z: dz, radius: 0.75, label: 'Boneka Latihan Val-Kragor' });
  });

  const archerySpots: [number, number][] = [
    [625, 122], [625, 132], [625, 142],
  ];
  archerySpots.forEach(([ax, az]) => {
    const target = createArcheryTargetMesh();
    target.position.set(ax, baseY, az);
    target.rotation.y = -Math.PI / 2;
    scene.add(target);
    colliders.push({ type: 'circle', x: ax, z: az, radius: 0.85, label: 'Sasaran Panah Val-Kragor' });
  });

  // Api Unggun & 12 Anglo Api Obor Hangat Terangi Seluruh Halaman Benteng
  const campfire = createBonfireMesh();
  campfire.position.set(594, baseY, 134);
  scene.add(campfire);
  colliders.push({ type: 'circle', x: 594, z: 134, radius: 1.2, label: 'Api Unggun Kamp Latihan' });

  const brazierSpots: [number, number][] = [
    [573, 81], [587, 81],
    [572, 108], [588, 108],
    [572, 132], [588, 132],
    [573, 151], [587, 151],
    [555, 113], [596, 120],
    [553, 140], [553, 160],
  ];
  brazierSpots.forEach(([bx, bz]) => {
    const brazier = createStandingBrazierMesh(true);
    brazier.position.set(bx, baseY, bz);
    scene.add(brazier);
  });

  // 1 Cahaya hangat terpusat di tengah alun-alun parade agar benteng tetap terang bersahabat
  const paradeLight = new THREE.PointLight(0xffb74d, 1.35, 78, 1.4);
  paradeLight.position.set(cx, baseY + 8.0, 120);
  scene.add(paradeLight);

  const lampSpots: [number, number][] = [
    [572, 88], [588, 88], [572, 112], [588, 112], [572, 144], [588, 144],
    [554, 96], [602, 106], [602, 148],
  ];
  lampSpots.forEach(([lx, lz]) => {
    const lamp = createStreetLampMesh();
    lamp.position.set(lx, baseY, lz);
    scene.add(lamp);
  });

  // Lighting props completed above; Fortress & Town NPCs populated uniformly via spawnExteriorNpcRoster()

  // ==========================================
  // 2.12 CORAL COVE & PIRATE SHIPWRECK
  // (South Azure Ocean Reef)
  // ==========================================
  const shipwreck = createShipwreckMesh();
  shipwreck.position.set(86, -0.2, 254);
  shipwreck.rotation.y = -0.6;
  scene.add(shipwreck);
  colliders.push({
    type: 'box',
    minX: 82,
    maxX: 90,
    minZ: 249,
    maxZ: 259,
    label: 'Bangkai Kapal Bajak Laut',
  });

  // ==========================================
  // 3. ANCIENT SUNKEN RUINS OF VAEL (Upstream Far-West Outskirts: X: -105..-135, Z: 25..55)
  // Separated far from village settlement border (> 100 units from village plaza)
  // ==========================================
  // Monumental Ancient Archway Gate (Direlokasi ke Daratan Aman Tenggara X: 145, Z: 5)
  if (isValidDryLand(145, 5, 3.0) && getDistanceToNearestRoad(145, 5) >= 9.5) {
    const ancientArch = createAncientArchMesh();
    const archY = getTerrainHeight(145, 5);
    ancientArch.position.set(145, archY, 5);
    ancientArch.rotation.y = Math.PI / 2;
    scene.add(ancientArch);
    colliders.push(
      { type: 'circle', x: 145, z: 2.5, radius: 0.9, label: 'Pilar Gapura Kuno Kiri' },
      { type: 'circle', x: 145, z: 7.5, radius: 0.9, label: 'Pilar Gapura Kuno Kanan' }
    );
  }

  // Spatial Ancient Pillars scattered across the dry ruined sanctuary
  const ruinsPositions = [
    { x: 138, z: -1 },
    { x: 130, z: 5 },
    { x: 135, z: 15 },
    { x: 122, z: -3 },
    { x: 115, z: 9 },
    { x: 120, z: 21 },
    { x: 128, z: 25 },
    { x: 140, z: 21 },
  ];
  ruinsPositions.forEach((pos) => {
    if (!isValidDryLand(pos.x, pos.z, 1.5) || getDistanceToNearestRoad(pos.x, pos.z) < 9.5) return;
    const pillar = createAncientPillarMesh();
    const py = getTerrainHeight(pos.x, pos.z);
    pillar.position.set(pos.x, py, pos.z);
    pillar.rotation.y = Math.random() * Math.PI;
    scene.add(pillar);
    colliders.push({ type: 'circle', x: pos.x, z: pos.z, radius: 0.85, label: 'Pilar Kuno' });
  });

  // ==========================================
  // 4. MYSTIC FOREST & MANA CRYSTALS (Direlokasi ke Daratan Aman X: 128..174, Z: 42..94)
  // ==========================================
  [
    { x: 148, z: 60 },
    { x: 158, z: 76 },
    { x: 138, z: 52 },
  ].forEach(({ x: mx, z: mz }) => {
    if (!isValidDryLand(mx, mz, 2.0) || getDistanceToNearestRoad(mx, mz) < 9.5) return;
    const mono = createCrystalMonolithMesh();
    mono.group.position.set(mx, getTerrainHeight(mx, mz), mz);
    scene.add(mono.group);
    floatingCrystals.push(mono.crystal);
  });

  // Mystic Pine Forest dense groves
  for (let i = 0; i < 45; i++) {
    if (i > 0 && i % 15 === 0) await cooperativeYield(4);
    const px = 128 + Math.random() * 46;
    const pz = 42 + Math.random() * 52;
    if (isDesertBiome(px, pz)) continue;
    if (isPointOnRoad(px, pz) || getDistanceToNearestRoad(px, pz) < 9.5 || !isValidDryLand(px, pz, 1.5)) continue;

    const py = getTerrainHeight(px, pz);
    const pine = createTreeMesh('pine');
    pine.position.set(px, py, pz);
    const s = 0.9 + Math.random() * 0.6;
    pine.scale.set(s, s, s);
    pine.rotation.y = Math.random() * Math.PI * 2;
    scene.add(pine);
    decorativeProps.push(pine);
    colliders.push({ type: 'circle', x: px, z: pz, radius: 0.55 * s, label: 'Pohon Pinus Mistis' });
  }

  // General wilderness trees in plains
  const treeCount = 60;
  for (let i = 0; i < treeCount; i++) {
    if (i > 0 && i % 15 === 0) await cooperativeYield(4);
    const angle = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 120;
    const tx = Math.cos(angle) * dist;
    const tz = -190 + Math.sin(angle) * dist;

    // Strict Anti-Overlap & Cross-Biome Exclusion: hanya daratan kering & bebas jalan >= 9.5 unit
    if (!isValidDryLand(tx, tz, 1.5) || getDistanceToNearestRoad(tx, tz) < 9.5) continue;
    if (isDesertBiome(tx, tz)) continue;
    if (getDistanceToRiver(tx, tz) < 18.0) continue;
    const inSanctuaryMainland = (tx >= -70 && tx <= -10 && tz >= 115 && tz <= 175);
    const inSanctuaryHarborOcean = (Math.abs(tx - -140) <= 45 && tz >= 180);
    const inBridgeHighwayCorridor = (tx >= 115 && tx <= 360 && (Math.abs(tz - 47) <= 12.0 || Math.abs(tz - 75) <= 12.0));
    const inValKragor = (tx >= 518 && tx <= 642 && tz >= 68 && tz <= 192);
    const inDragonCaldera = Math.hypot(tx - -40, tz - 340) < 65;
    const inAstraea = (tx >= 368 && tx <= 552 && tz >= -512 && tz <= -328);
    const inTitan = Math.hypot(tx - 235, tz - -380) < 55;
    const inSandworm = Math.hypot(tx - (-840), tz - (-260)) < 78;
    const inSultanKingdom = (tx >= -622 && tx <= -458 && tz >= -588 && tz <= -422);
    const inMageTower = Math.hypot(tx - 270, tz - -260) < 46;
    const inMossValley = Math.hypot(tx - 465, tz - 35) < 45;
    if (inSanctuaryMainland || inSanctuaryHarborOcean || inBridgeHighwayCorridor || inValKragor || inDragonCaldera || inAstraea || inTitan || inSandworm || inSultanKingdom || inMageTower || inMossValley) continue;

    // Pembersihan rintangan jalan: Jangan spawn pohon padang rumput di atas permukaan jalan
    if (isPointOnRoad(tx, tz)) continue;

    const ty = getTerrainHeight(tx, tz);
    const tree = createTreeMesh(i % 3 === 0 ? 'fantasy' : 'oak');
    tree.position.set(tx, ty, tz);
    const scale = 0.8 + Math.random() * 0.6;
    tree.scale.set(scale, scale, scale);
    tree.rotation.y = Math.random() * Math.PI * 2;
    scene.add(tree);
    decorativeProps.push(tree);

    colliders.push({
      type: 'circle',
      x: tx,
      z: tz,
      radius: 0.55 * scale,
      label: 'Pohon Padang Rumput',
    });
  }

  // Curated Village Landscaping Trees (InstancedMesh - High Performance 60 FPS, Zero Stutter!)
  const curatedVillageTrees: { x: number; z: number; type: 'oak' | 'fantasy' | 'pine'; scale: number }[] = [
    // Pekarangan Barat Desa Utama [20, -60]
    { x: -24, z: -46, type: 'oak', scale: 1.1 },
    { x: -24, z: -58, type: 'oak', scale: 1.2 },
    { x: -24, z: -70, type: 'oak', scale: 1.1 },
    // Pekarangan Timur Desa Utama
    { x: 58, z: -46, type: 'oak', scale: 1.1 },
    { x: 58, z: -58, type: 'oak', scale: 1.2 },
    { x: 58, z: -70, type: 'oak', scale: 1.1 },
    // Gerbang Utara Desa Utama
    { x: 12, z: -88, type: 'pine', scale: 1.2 },
    { x: 28, z: -88, type: 'pine', scale: 1.2 },
    // Taman Belakang Penginapan & Balairung
    { x: 6, z: -92, type: 'oak', scale: 1.0 },
    { x: 34, z: -92, type: 'oak', scale: 1.0 },
    // Pinggiran Pesisir Kering Selatan Desa
    { x: -12, z: -16, type: 'oak', scale: 1.15 },
    { x: 52, z: -16, type: 'oak', scale: 1.15 },
  ];

  const villageTreesData = curatedVillageTrees
    .filter(vt => !isPointOnRoad(vt.x, vt.z) && !isDesertBiome(vt.x, vt.z) && isValidDryLand(vt.x, vt.z, 1.5) && getDistanceToNearestRoad(vt.x, vt.z) >= 9.5)
    .map(vt => {
      colliders.push({
        type: 'circle',
        x: vt.x,
        z: vt.z,
        radius: 0.55 * vt.scale,
        label: 'Pohon Desa',
      });
      return {
        x: vt.x,
        y: getTerrainHeight(vt.x, vt.z),
        z: vt.z,
        scale: vt.scale,
        rotationY: ((vt.x * 17 + vt.z * 23) % 100) / 100 * Math.PI * 2,
      };
    });
  const villageTreesMesh = createInstancedVillageTrees(villageTreesData);
  scene.add(villageTreesMesh);

  await cooperativeYield(4);
}

/**
 * Bangun seluruh Jembatan & Jaringan Jalan secara langsung pada root ExteriorWorldGroup
 * (Bukan di dalam grup Zone Culling kota mana pun agar tidak pernah berkedip/menghilang).
 */
function buildBridgesAndRoadProps(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[]
): void {
  for (const b of BRIDGE_CONFIGS) {
    const cosY = Math.cos(b.rotationY);
    const sinY = Math.sin(b.rotationY);
    let bridgeMesh: THREE.Group;

    if (b.type === 'suspension') {
      bridgeMesh = createSuspensionBridgeMesh(b.length);
      bridgeMesh.position.set(b.x, b.y, b.z);
      bridgeMesh.rotation.y = b.rotationY;
      scene.add(bridgeMesh);

      const chasmStonePier = createStoneBridgePierMesh(4.4);
      chasmStonePier.position.set(b.x, -2.2, b.z);
      chasmStonePier.traverse((obj) => {
        obj.frustumCulled = false;
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.computeBoundingSphere();
        }
      });
      scene.add(chasmStonePier);
    } else {
      const bankProbeOffset = b.length * 0.5 + 3.2;
      const bankLeftX = b.x - bankProbeOffset * cosY;
      const bankLeftZ = b.z + bankProbeOffset * sinY;
      const bankRightX = b.x + bankProbeOffset * cosY;
      const bankRightZ = b.z - bankProbeOffset * sinY;

      const leftTerrainY = getTerrainHeight(bankLeftX, bankLeftZ, true);
      const rightTerrainY = getTerrainHeight(bankRightX, bankRightZ, true);
      const leftBankDropY = leftTerrainY - b.y - 0.14;
      const rightBankDropY = rightTerrainY - b.y - 0.14;

      bridgeMesh =
        b.id === 'bridge_caldera_north'
          ? createObsidianDragonBridgeMesh(b.length, b.width, 5.4, {
            leftBankDropY,
            rightBankDropY,
            rampLength: 4.6,
          })
          : createStoneArchBridgeMesh(b.length, b.width, Math.max(2.7, b.y + 2.6), {
            leftBankDropY,
            rightBankDropY,
            rampLength: 3.4,
          });
      bridgeMesh.position.set(b.x, b.y, b.z);
      bridgeMesh.rotation.y = b.rotationY;
      scene.add(bridgeMesh);
    }

    bridgeMesh.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.computeBoundingSphere();
      }
    });

    // Daftarkan seluruh lantai dek & ramp pendekatan sebagai permukaan solid walkable
    registerWalkableSurface(bridgeMesh, { label: `Jembatan ${b.nameId}` });

    // Pasang collider pagar kiri & kanan akurat mengikuti sudut rotasi jembatan
    const railSideOffset = b.width * 0.5 + 0.28;
    if (Math.abs(sinY) < 0.05) {
      colliders.push(
        { type: 'box', minX: b.x - b.length / 2, maxX: b.x + b.length / 2, minZ: b.z - railSideOffset - 0.15, maxZ: b.z - railSideOffset + 0.15, label: `Pagar ${b.nameId} Sisi Utara` },
        { type: 'box', minX: b.x - b.length / 2, maxX: b.x + b.length / 2, minZ: b.z + railSideOffset - 0.15, maxZ: b.z + railSideOffset + 0.15, label: `Pagar ${b.nameId} Sisi Selatan` }
      );
    } else if (Math.abs(cosY) < 0.05) {
      colliders.push(
        { type: 'box', minX: b.x - railSideOffset - 0.15, maxX: b.x - railSideOffset + 0.15, minZ: b.z - b.length / 2, maxZ: b.z + b.length / 2, label: `Pagar ${b.nameId} Sisi Barat` },
        { type: 'box', minX: b.x + railSideOffset - 0.15, maxX: b.x + railSideOffset + 0.15, minZ: b.z - b.length / 2, maxZ: b.z + b.length / 2, label: `Pagar ${b.nameId} Sisi Timur` }
      );
    } else {
      const halfSpan = b.length * 0.48;
      const step = 1.8;
      for (let lx = -halfSpan; lx <= halfSpan + 0.01; lx += step) {
        const clampedLx = Math.min(halfSpan, lx);
        for (const sideZ of [-railSideOffset, railSideOffset]) {
          const rx = b.x + clampedLx * cosY + sideZ * sinY;
          const rz = b.z - clampedLx * sinY + sideZ * cosY;
          colliders.push({
            type: 'circle',
            x: rx,
            z: rz,
            radius: 0.30,
            label: `Pagar ${b.nameId}`,
          });
        }
      }
    }
  }

  // Jaringan prop jalan (batu kerikil tepi, paving, lentera instanced, papan arah) langsung pada root dunia
  buildWorldRoadNetwork(scene, getTerrainHeight, colliders);
}


export async function buildDesertStructures(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  _decorativeProps: THREE.Object3D[],
  _pointLights: THREE.PointLight[],
  npcs: WorldNPC[],
  waterSystem?: WaterSystem,
  pyramidParent?: THREE.Object3D
): Promise<void> {
  await cooperativeYield(4);

  // ------------------------------------------
  // 9A. KOMPLEKS PIRAMIDA AGUNG SOLARIA (-358, -492) — 520+ unit jauh dari Kawah Jarrus
  // 1 Piramida Utama Agung + 2 Piramida Pendamping + Jalan Batu & Obelisk Pasir Kuno
  // ------------------------------------------
  const pyrTarget = pyramidParent ?? scene;
  const pyrCenter = { x: -358, z: -492 };
  const pyrGroundY = getTerrainHeight(pyrCenter.x, pyrCenter.z);

  const pyramidSpots = [
    { x: -358, z: -514, scale: 1.65, rot: 0 }, // Piramida Utama Agung
    { x: -395, z: -482, scale: 1.0, rot: 0 },  // Piramida Pendamping Barat
    { x: -321, z: -482, scale: 1.0, rot: 0 },  // Piramida Pendamping Timur
  ];
  for (const ps of pyramidSpots) {
    if (!isDesertBiome(ps.x, ps.z)) continue;
    const py = getTerrainHeight(ps.x, ps.z);
    const pyramid = createDesertPyramidMesh();
    pyramid.scale.setScalar(ps.scale);
    pyramid.position.set(ps.x, py, ps.z);
    pyramid.rotation.y = ps.rot;
    pyrTarget.add(pyramid);
    colliders.push({ type: 'circle', x: ps.x, z: ps.z, radius: 12.5 * ps.scale, label: 'Piramida Agung Solaria' });
  }

  // Jalan batu pasir pendek di depan Piramida Utama (siap jadi Gerbang Dungeon Gurun)
  const pyrCauseway = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.28, 44),
    new THREE.MeshStandardMaterial({ color: 0xe6c280, roughness: 0.88 })
  );
  pyrCauseway.position.set(pyrCenter.x, pyrGroundY + 0.08, -472);
  pyrCauseway.receiveShadow = true;
  pyrTarget.add(pyrCauseway);
  registerWalkableSurface(pyrCauseway, { label: 'Jalan Batu Piramida Agung Solaria' });

  // Deretan 6 Obelisk / Pilar Pasir Kuno mengapit Jalan Batu depan Piramida
  const obeliskMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.85, flatShading: true });
  const obeliskTipMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.72, roughness: 0.25 });
  const obeliskZOffsets = [-484, -468, -452];
  for (const oz of obeliskZOffsets) {
    for (const ox of [pyrCenter.x - 6.6, pyrCenter.x + 6.6]) {
      const obGroup = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 2.1), obeliskMat);
      plinth.position.y = 0.45;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 6.2, 4), obeliskMat);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.y = 3.85;
      shaft.castShadow = true;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 4), obeliskTipMat);
      tip.rotation.y = Math.PI / 4;
      tip.position.y = 7.5;
      obGroup.add(plinth, shaft, tip);
      obGroup.position.set(ox, getTerrainHeight(ox, oz), oz);
      pyrTarget.add(obGroup);
      colliders.push({ type: 'circle', x: ox, z: oz, radius: 1.25, label: 'Obelisk Kuno Piramida Solaria' });
    }
  }

  // ------------------------------------------
  // 9B. KERJAAN GURUN SOLARIA & ISTANA SULTAN (150x150 Plaza: X [-615..-465], Z [-580..-430])
  // ------------------------------------------
  const kcX = -540;
  const kcZ = -506;
  const kingdomY = getTerrainHeight(kcX, kcZ);

  const sandstonePlazaMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.86,
  });
  const sandstoneAvenueMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.82,
  });

  // Grand Walkable Sandstone Kingdom Plaza, Main Avenue & District Crosswalks (0 halangan tengah jalan!)
  const kingdomSlab = new THREE.Mesh(new THREE.BoxGeometry(144, 0.16, 144), sandstonePlazaMat);
  kingdomSlab.position.set(kcX, kingdomY + 0.02, kcZ);
  kingdomSlab.receiveShadow = true;
  scene.add(kingdomSlab);
  registerWalkableSurface(kingdomSlab, { label: 'Pelataran Batu Pasir Kerajaan Solaria' });

  // Jalan utama batu pasir krem membentang mulus dari Gerbang Selatan (-424) ke Tangga Istana Sultan (-528)
  const kingdomAxisRoad = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 108), sandstoneAvenueMat);
  kingdomAxisRoad.position.set(kcX, kingdomY + 0.04, -476); // -530 .. -422
  kingdomAxisRoad.receiveShadow = true;
  scene.add(kingdomAxisRoad);
  registerWalkableSurface(kingdomAxisRoad, { label: 'Jalan Utama Marmer Istana Sultan Solaria' });

  // Jalan Lintang Barat-Timur menuju Permukiman & Distrik Bazar
  const ewDesertRoad = new THREE.Mesh(new THREE.BoxGeometry(122, 0.18, 11), sandstoneAvenueMat);
  ewDesertRoad.position.set(kcX, kingdomY + 0.03, -470);
  ewDesertRoad.receiveShadow = true;
  scene.add(ewDesertRoad);
  registerWalkableSurface(ewDesertRoad, { label: 'Jalan Distrik Bazar & Permukiman Solaria' });

  const bazaarSquare = new THREE.Mesh(new THREE.BoxGeometry(36, 0.17, 54), sandstoneAvenueMat);
  bazaarSquare.position.set(-504, kingdomY + 0.03, -482);
  bazaarSquare.receiveShadow = true;
  scene.add(bazaarSquare);
  registerWalkableSurface(bazaarSquare, { label: 'Lapangan Bazar Sutra Solaria' });

  // Monumental Taj Mahal Sultan Palace (scaled 1.15x) menghadap SELATAN (+Z) menuju jalan raya!
  const palaceY = getTerrainHeight(-540, -548);
  const solariaPalace = createTajMahalPalaceMesh();
  solariaPalace.position.set(-540, palaceY, -548);
  solariaPalace.scale.set(1.15, 1.15, 1.15);
  solariaPalace.rotation.y = -Math.PI / 2;
  scene.add(solariaPalace);
  registerWalkableSurface(solariaPalace, { label: 'Undakan & Pelataran Istana Sultan' });
  colliders.push({ type: 'box', minX: -560.5, maxX: -519.5, minZ: -568.5, maxZ: -527.5, label: 'Istana Megah Sultan Solaria' });

  // Kolam Refleksi Kembar Simetris Khas Taj Mahal (mengapit sisi Kiri X:-553 dan Kanan X:-527, jalur tengah X:-540 100% BEBAS AIR!)
  const poolOffsets = [-553, -527];
  poolOffsets.forEach((px, pIdx) => {
    const reflectingPool = createReflectingPoolMesh(34, 5.2);
    reflectingPool.position.set(px, kingdomY + 0.04, -496);
    reflectingPool.rotation.y = Math.PI / 2;
    if (waterSystem) {
      const poolCalmMat = waterSystem.getCalmWaterMaterial('fountain', false);
      reflectingPool.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const std = m.material as THREE.MeshStandardMaterial;
          if (std?.transparent && std.color?.getHex?.() === 0x38bdf8) {
            m.material = poolCalmMat;
            m.userData.isWaterMesh = true;
          }
        }
      });
      waterSystem.registerCalmBox({
        id: `sultan_reflecting_pool_${pIdx}`,
        minX: px - 2.6,
        maxX: px + 2.6,
        minZ: -513.0,
        maxZ: -479.0,
        surfaceY: kingdomY + 0.42,
        bedY: kingdomY + 0.15,
        preset: 'fountain',
      });
    }
    scene.add(reflectingPool);
    colliders.push({
      type: 'box',
      minX: px - 3.3,
      maxX: px + 3.3,
      minZ: -513.5,
      maxZ: -478.5,
      label: pIdx === 0 ? 'Kolam Refleksi Barat Istana Sultan' : 'Kolam Refleksi Timur Istana Sultan',
    });
  });

  // Perimeter Desert Arched Sandstone Walls around 150x150 Kingdom (opening South Gate at x=-540, z=-434)
  const sandWallMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.86, flatShading: true });
  const sandCopingMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.78 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.75, roughness: 0.25 });
  const buildSolariaWall = (len: number, x: number, z: number, rotY = 0) => {
    const wg = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(len, 5.4, 2.2), sandWallMat);
    core.position.y = 2.7;
    core.receiveShadow = true;
    core.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.55, 2.6), sandCopingMat);
    cap.position.y = 5.6;
    wg.add(core, cap);
    wg.position.set(x, kingdomY, z);
    wg.rotation.y = rotY;
    scene.add(wg);
  };
  buildSolariaWall(146, kcX, -578, 0);
  colliders.push({ type: 'box', minX: -613, maxX: -467, minZ: -580.2, maxZ: -575.8, label: 'Tembok Utara Solaria' });

  buildSolariaWall(144, -613, kcZ, Math.PI / 2);
  colliders.push({ type: 'box', minX: -615.2, maxX: -610.8, minZ: -578, maxZ: -434, label: 'Tembok Barat Solaria' });

  buildSolariaWall(144, -467, kcZ, Math.PI / 2);
  colliders.push({ type: 'box', minX: -469.2, maxX: -464.8, minZ: -578, maxZ: -434, label: 'Tembok Timur Solaria' });

  // Tembok Selatan Barat & Timur panjang 64.6 unit mengunci 1.6 unit ke dalam menara gerbang emas
  buildSolariaWall(64.6, -580.7, -434, 0);
  colliders.push({ type: 'box', minX: -613, maxX: -545.8, minZ: -436.2, maxZ: -431.8, label: 'Tembok Selatan Barat Solaria' });

  buildSolariaWall(64.6, -499.3, -434, 0);
  colliders.push({ type: 'box', minX: -534.2, maxX: -467, minZ: -436.2, maxZ: -431.8, label: 'Tembok Selatan Timur Solaria' });

  // Corner Minaret Turrets for Solaria Perimeter
  [[-613, -578], [-467, -578], [-613, -434], [-467, -434]].forEach(([tx, tz]) => {
    const turret = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 9.2, 8), sandWallMat);
    shaft.position.y = 4.6;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), goldTrimMat);
    dome.position.y = 9.8;
    turret.add(shaft, dome);
    turret.position.set(tx, kingdomY, tz);
    scene.add(turret);
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 3.1, label: 'Menara Sudut Kerajaan Solaria' });
  });

  // Gerbang Lengkung Emas Megah Solaria di (-540, -434) menyatu rapat ke tembok selatan
  const solariaMainGate = createSolariaArchedGatehouseMesh();
  solariaMainGate.position.set(-540, kingdomY, -434);
  scene.add(solariaMainGate);
  colliders.push({ type: 'circle', x: -548.8, z: -434, radius: 2.9, label: 'Menara Kiri Gerbang Solaria' });
  colliders.push({ type: 'circle', x: -531.2, z: -434, radius: 2.9, label: 'Menara Kanan Gerbang Solaria' });

  // Deretan Pohon Kurma & Lentera Emas di tepi luar Kolam Refleksi Kembar & Promenade Utama
  for (let pz = -514; pz <= -478; pz += 12) {
    for (const px of [-558.5, -521.5]) {
      const palm = createDesertPalmMesh();
      palm.scale.setScalar(0.95);
      palm.position.set(px, kingdomY, pz);
      scene.add(palm);
      const lantern = createDesertOilLanternMesh();
      lantern.position.set(px < -540 ? -546.8 : -533.2, kingdomY, pz + 4);
      scene.add(lantern);
    }
  }
  for (let pz = -462; pz <= -438; pz += 12) {
    for (const lx of [-546.5, -533.5]) {
      const lantern = createDesertOilLanternMesh();
      lantern.position.set(lx, kingdomY, pz);
      scene.add(lantern);
    }
  }

  // Distrik Permukiman & Villa Gurun Timur Tengah Bervariasi (17+ Bangunan: Kubah Emas/Toska + Rumah Batu Pasir Bertingkat)
  const desertHomes: Array<{ x: number; z: number; rot: number; kind: 'dome' | 'mud'; variant: number }> = [
    // Sayap Barat Permukiman Bangsawan
    { x: -600, z: -560, rot: Math.PI / 2, kind: 'dome', variant: 0 },
    { x: -578, z: -560, rot: 0, kind: 'mud', variant: 1 },
    { x: -600, z: -534, rot: Math.PI / 2, kind: 'mud', variant: 2 },
    { x: -576, z: -534, rot: Math.PI / 2, kind: 'dome', variant: 1 },
    { x: -600, z: -508, rot: Math.PI / 2, kind: 'dome', variant: 2 },
    { x: -576, z: -508, rot: Math.PI / 2, kind: 'mud', variant: 0 },
    { x: -600, z: -484, rot: Math.PI / 2, kind: 'mud', variant: 1 },
    { x: -576, z: -484, rot: 0, kind: 'dome', variant: 0 },
    { x: -598, z: -454, rot: Math.PI, kind: 'dome', variant: 1 },
    { x: -576, z: -454, rot: Math.PI, kind: 'mud', variant: 2 },
    // Sayap Timur Gudang Rempah & Rumah Saudagar
    { x: -480, z: -560, rot: -Math.PI / 2, kind: 'dome', variant: 2 },
    { x: -504, z: -560, rot: 0, kind: 'mud', variant: 1 },
    { x: -480, z: -534, rot: -Math.PI / 2, kind: 'mud', variant: 0 },
    { x: -506, z: -534, rot: 0, kind: 'dome', variant: 0 },
    { x: -480, z: -508, rot: -Math.PI / 2, kind: 'dome', variant: 1 },
    { x: -480, z: -456, rot: Math.PI, kind: 'mud', variant: 2 },
    { x: -502, z: -446, rot: Math.PI, kind: 'dome', variant: 0 },
  ];
  desertHomes.forEach((dh) => {
    const house = dh.kind === 'dome' ? createDesertDomeHouseMesh(dh.variant) : createDesertMudBrickHouseMesh(dh.variant);
    house.position.set(dh.x, kingdomY, dh.z);
    house.rotation.y = dh.rot;
    scene.add(house);
    colliders.push({ type: 'box', minX: dh.x - 3.6, maxX: dh.x + 3.6, minZ: dh.z - 3.4, maxZ: dh.z + 3.4, label: 'Bangunan Kota Gurun Solaria' });
  });

  // East Bazaar & Saudagar Pavilion (Enterable GTA Interior 'solaria_merchant_bazaar' door di [-501.5, -482])
  const bazaarHall = createDesertDomeHouseMesh(2);
  bazaarHall.position.set(-493, kingdomY, -482);
  bazaarHall.scale.set(1.35, 1.35, 1.35);
  bazaarHall.rotation.y = -Math.PI / 2;
  scene.add(bazaarHall);
  colliders.push({ type: 'box', minX: -498.5, maxX: -487.5, minZ: -487.5, maxZ: -476.5, label: 'Gedung Bazar & Saudagar Solaria' });

  // Distrik Bazar Sutra Ramai (10 Kios Bertenda Warna-Warni, Karpet Terbentang, & Guci Rempah)
  const carpetColors = [0x991b1b, 0x0f766e, 0xd97706, 0x4338ca];
  const bazaarStalls = [
    { mesh: createDesertBazaarStallMesh(0x991b1b), x: -514, z: -512, rot: Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0x0d9488), x: -514, z: -500, rot: Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0xd97706), x: -514, z: -488, rot: Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0x7c2d12), x: -514, z: -476, rot: Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0x4338ca), x: -514, z: -456, rot: Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0x15803d), x: -496, z: -502, rot: -Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0xb45309), x: -496, z: -460, rot: Math.PI },
    { mesh: createDesertBazaarStallMesh(0xbe123c), x: -484, z: -468, rot: -Math.PI / 2 },
    { mesh: createDesertBazaarStallMesh(0x0284c7), x: -560, z: -456, rot: Math.PI },
    { mesh: createDesertBazaarStallMesh(0xa16207), x: -560, z: -480, rot: -Math.PI / 2 },
  ];
  bazaarStalls.forEach((st, idx) => {
    st.mesh.position.set(st.x, kingdomY, st.z);
    st.mesh.rotation.y = st.rot;
    scene.add(st.mesh);
    colliders.push({ type: 'box', minX: st.x - 2.3, maxX: st.x + 2.3, minZ: st.z - 1.8, maxZ: st.z + 1.8, label: 'Tenda Kios Bazar Solaria' });

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.04, 2.2),
      new THREE.MeshLambertMaterial({ color: carpetColors[idx % carpetColors.length] })
    );
    rug.position.set(st.x, kingdomY + 0.05, st.z);
    rug.rotation.y = st.rot;
    scene.add(rug);

    if (idx % 2 === 0) {
      const cargo = createCargoClusterMesh();
      cargo.position.set(st.x + 2.5 * Math.cos(st.rot), kingdomY, st.z - 2.5 * Math.sin(st.rot));
      scene.add(cargo);
    }
  });

  const tent1 = createDesertTentMesh(0x991b1b);
  tent1.position.set(-490, kingdomY, -546);
  tent1.rotation.y = -Math.PI / 2;
  scene.add(tent1);
  colliders.push({ type: 'circle', x: -490, z: -546, radius: 3.2, label: 'Tenda Sutra Solaria' });

  const tent2 = createDesertTentMesh(0x0f766e);
  tent2.position.set(-592, kingdomY, -548);
  tent2.rotation.y = Math.PI / 2;
  scene.add(tent2);
  colliders.push({ type: 'circle', x: -592, z: -548, radius: 3.2, label: 'Tenda Kafilah Barat' });

  const kingdomWell = createDesertOasisWellMesh();
  kingdomWell.position.set(-495, kingdomY, -520);
  scene.add(kingdomWell);
  colliders.push({ type: 'circle', x: -495, z: -520, radius: 2.2, label: 'Sumur Air Kota Solaria' });

  const westWell = createDesertOasisWellMesh();
  westWell.position.set(-588, kingdomY, -496);
  scene.add(westWell);
  colliders.push({ type: 'circle', x: -588, z: -496, radius: 2.2, label: 'Sumur Air Distrik Barat Solaria' });

  // Taman Pohon Kurma tambahan di pojok halaman Barat & Timur Laut
  [[-564, -562], [-516, -562], [-482, -520], [-598, -468]].forEach(([px, pz]) => {
    const palm = createDesertPalmMesh();
    palm.position.set(px, kingdomY, pz);
    scene.add(palm);
  });

  // South Approach Caravan Rest Outpost outside gate (-540, -340)
  const oasisY = getTerrainHeight(-540, -340);
  const southWell = createDesertOasisWellMesh();
  southWell.position.set(-548, oasisY, -340);
  scene.add(southWell);
  const camelRest = createCamelRestAreaMesh();
  camelRest.position.set(-532, oasisY, -342);
  scene.add(camelRest);
  colliders.push({ type: 'circle', x: -548, z: -340, radius: 2.4, label: 'Pos Oase Kafilah Selatan' });

  // Desert Solaria exterior NPCs populated uniformly via spawnExteriorNpcRoster()

  // Scatter desert cacti in sandy dunes (0% inside Sultan City, Reflecting Pools, Desert Village, & Caravan Post)
  const cactiList: { x: number; y: number; z: number; scale: number; rotationY: number }[] = [];
  for (let i = 0; i < 65; i++) {
    const cxRand = -900 + (((i * 197) % 450));
    const czRand = -700 + (((i * 263) % 580));
    if (!isDesertBiome(cxRand, czRand)) continue;
    if (cxRand > -640 && cxRand < -445 && czRand > -602 && czRand < -325) continue;
    if (Math.hypot(cxRand - -840, czRand - -260) < 72) continue;
    if (Math.hypot(cxRand - -358, czRand - -492) < 62) continue;
    if (getDistanceToNearestRoad(cxRand, czRand) < 10) continue;
    cactiList.push({
      x: cxRand,
      y: getTerrainHeight(cxRand, czRand),
      z: czRand,
      scale: 0.8 + (i % 4) * 0.25,
      rotationY: i * 1.1,
    });
  }
  if (cactiList.length > 0) {
    scene.add(createInstancedDesertCacti(cactiList));
  }

}

export async function buildTitanLakeAndCanyon(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps: THREE.Object3D[],
  _pointLights: THREE.PointLight[],
  npcs: WorldNPC[],
  animatedProps?: WorldObjects['animatedProps'],
  mageTowerParent?: THREE.Object3D
): Promise<void> {
  // ------------------------------------------
  // 9E. KAWAH PUSARAN PASIR SOLARIA / ARENA JARRUS [-840, -260]
  // ------------------------------------------
  await cooperativeYield(4);
  const sinkholeCenter = { x: -840, z: -260 };
  const sinkholeBaseY = getTerrainHeight(sinkholeCenter.x, sinkholeCenter.z);
  const sandVortex = createSandVortexSwirlMesh();
  sandVortex.position.set(sinkholeCenter.x, sinkholeBaseY + 0.05, sinkholeCenter.z);
  sandVortex.scale.set(1.25, 1.0, 1.25);
  scene.add(sandVortex);
  decorativeProps.push(sandVortex);

  for (let r = 0; r < 12; r++) {
    const angle = (r / 12) * Math.PI * 2 + 0.18;
    const rad = 57.5 + (r % 3) * 2.1;
    const rx = sinkholeCenter.x + Math.cos(angle) * rad;
    const rz = sinkholeCenter.z + Math.sin(angle) * rad;
    if (!isDesertBiome(rx, rz)) continue;
    const ry = getTerrainHeight(rx, rz);
    const rib = createAncientMonsterRibMesh();
    rib.position.set(rx, ry, rz);
    rib.rotation.y = angle + Math.PI / 2;
    const s = 1.45 + (r % 2) * 0.18;
    rib.scale.set(s, s, s);
    scene.add(rib);
    decorativeProps.push(rib);
    colliders.push({ type: 'circle', x: rx, z: rz, radius: 1.5, label: 'Fosil Tulang Rusuk Monster Purba' });
  }

  for (let o = 0; o < 8; o++) {
    const angle = (o / 8) * Math.PI * 2 + 0.12;
    const rad = 60.0 + (o % 2) * 3.5;
    const ox = sinkholeCenter.x + Math.cos(angle) * rad;
    const oz = sinkholeCenter.z + Math.sin(angle) * rad;
    if (!isDesertBiome(ox, oz)) continue;
    const oy = getTerrainHeight(ox, oz) - 0.55;
    const obelisk = createCrackedSandstoneObeliskMesh();
    obelisk.position.set(ox, oy, oz);
    obelisk.rotation.y = angle + 0.4;
    scene.add(obelisk);
    decorativeProps.push(obelisk);
    colliders.push({ type: 'circle', x: ox, z: oz, radius: 1.6, label: 'Obelisk Kuno Kawah Solaria' });
  }

  // ------------------------------------------
  // 9F. GRAND MAGE TOWER & CIRCULAR ARCANE PLAZA [270, -260]
  // ------------------------------------------
  const mtTarget = mageTowerParent ?? scene;
  const mtX = 270;
  const mtZ = -260;
  const mageTowerBaseY = getTerrainHeight(mtX, mtZ);

  // Walkable Circular Arcane Courtyard Slab (r=28.5 inside r=32 circular ring road)
  const arcaneCourtyard = createCircularPlazaMesh(28.5);
  arcaneCourtyard.position.set(mtX, mageTowerBaseY + 0.04, mtZ);
  mtTarget.add(arcaneCourtyard);
  registerWalkableSurface(arcaneCourtyard, { label: 'Pelataran Lingkar Menara Sihir' });

  // 2x Colossal Mage Tower Exterior
  const mageTowerExterior = createMageTowerExteriorMesh();
  mageTowerExterior.position.set(mtX, mageTowerBaseY, mtZ);
  mtTarget.add(mageTowerExterior);
  registerWalkableSurface(mageTowerExterior, { label: 'Undakan & Plinth Mage Tower' });
  colliders.push({ type: 'circle', x: mtX, z: mtZ, radius: 13.6, label: 'Menara Sihir Agung' });

  if (animatedProps) {
    const rings = mageTowerExterior.userData.animatedRings as THREE.Object3D[] | undefined;
    if (rings) {
      rings.forEach((rg, idx) => {
        animatedProps.push({
          mesh: rg,
          speed: (rg.userData.spinSpeed as number) || (idx % 2 === 0 ? 0.5 : -0.6),
          mode: 'spinY',
          phase: idx * 1.1,
        });
      });
    }
    const apex = mageTowerExterior.userData.apexCrystal as THREE.Object3D | undefined;
    if (apex) {
      animatedProps.push({
        mesh: apex,
        speed: 1.2,
        mode: 'bobY',
        baseY: apex.position.y,
        phase: 0,
      });
    }
  }

  // Outdoor Arcane Training Grounds inside plaza (East & West flanks, south door corridor clear)
  const runeDiscGeo = new THREE.RingGeometry(2.6, 3.1, 24);
  runeDiscGeo.rotateX(-Math.PI / 2);
  const cyanRuneMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const violetRuneMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.75, side: THREE.DoubleSide });

  const runeZoneCenters: Array<{ x: number; z: number; mat: THREE.Material }> = [
    { x: mtX + 21, z: mtZ + 2, mat: cyanRuneMat },
    { x: mtX - 21, z: mtZ + 2, mat: violetRuneMat },
  ];
  runeZoneCenters.forEach((rz) => {
    const circle = new THREE.Mesh(runeDiscGeo, rz.mat);
    circle.position.set(rz.x, mageTowerBaseY + 0.08, rz.z);
    mtTarget.add(circle);
  });

  // Outdoor Target Dummies & Mana Crystal Racks
  const mtDummyCoords: [number, number, number][] = [
    [mtX + 22, mtZ - 4, -Math.PI / 2],
    [mtX + 22, mtZ + 8, -Math.PI / 2],
    [mtX - 22, mtZ + 2, Math.PI / 2],
  ];
  mtDummyCoords.forEach(([dx, dz, rot]) => {
    const d = createTrainingDummyMesh();
    d.position.set(dx, mageTowerBaseY, dz);
    d.rotation.y = rot;
    mtTarget.add(d);
    colliders.push({ type: 'circle', x: dx, z: dz, radius: 0.8, label: 'Boneka Target Latihan Sihir' });
  });

  const manaRackCoords: [number, number, number][] = [
    [mtX + 18, mtZ + 12, -Math.PI * 0.7],
    [mtX - 18, mtZ + 12, Math.PI * 0.7],
  ];
  manaRackCoords.forEach(([rx, rz, rot]) => {
    const rack = createWeaponRackMesh();
    rack.position.set(rx, mageTowerBaseY, rz);
    rack.rotation.y = rot;
    mtTarget.add(rack);
  });

  // 4 Rotating Purple-Cyan Obelisks framing Arcane Yard
  const obeliskAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
  obeliskAngles.forEach((ang, idx) => {
    const ox = mtX + Math.cos(ang) * 23.5;
    const oz = mtZ + Math.sin(ang) * 23.5;
    const obObj = createCrystalMonolithMesh();
    obObj.group.position.set(ox, mageTowerBaseY, oz);
    obObj.group.scale.set(0.75, 0.85, 0.75);
    obObj.group.userData.isAnimated = true;
    mtTarget.add(obObj.group);
    colliders.push({ type: 'circle', x: ox, z: oz, radius: 1.2, label: 'Obelisk Mana Menara Sihir' });
    if (animatedProps) {
      animatedProps.push({ mesh: obObj.group, speed: idx % 2 === 0 ? 0.55 : -0.55, mode: 'spinY', phase: idx * 0.8 });
    }
  });

  // 8 Outer Thunder Spires outside circular ring road (avoiding 4 cardinal road spokes!)
  for (let s = 0; s < 8; s++) {
    const ang = (s / 8) * Math.PI * 2 + Math.PI / 8;
    const sx = mtX + Math.cos(ang) * 39;
    const sz = mtZ + Math.sin(ang) * 39;
    const spire = createThunderSpireMesh();
    spire.position.set(sx, getTerrainHeight(sx, sz), sz);
    mtTarget.add(spire);
    colliders.push({ type: 'circle', x: sx, z: sz, radius: 1.4, label: 'Pilar Petir Lingkar Menara' });
  }

  await cooperativeYield(4);
}


export async function buildDragonCaldera(
  scene: THREE.Object3D,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  colliders: WorldCollider[],
  decorativeProps: THREE.Object3D[],
  pointLights: THREE.PointLight[],
  onProgress?: (percent: number, statusText: string) => void,
  chestParent?: THREE.Object3D,
  archipelagoParent?: THREE.Object3D,
  islandZoneGroupsOut?: WorldZoneGroup[]
): Promise<{
  chests: WorldObjects['chests'];
  lavaSurfaceMat?: THREE.MeshStandardMaterial;
  lavaEmbers?: THREE.Points;
}> {
  let tLast = performance.now();
  const checkCalderaYield = async (pct?: number, text?: string) => {
    if (performance.now() - tLast > 6) {
      if (pct && text) onProgress?.(pct, text);
      await hardYield();
      tLast = performance.now();
    }
  };

  await hardYield();
  const cal = ISLAND_ANCHORS.caldera;
  const calDx = cal.dx;
  const calDz = cal.dz;
  const dragonArenaCenter = { x: cal.x, z: cal.z };
  const dragonArenaBaseY = 2.50;

  // ============================================================================
  // 1. PULAU UTAMA KALDERA NAGA [40, 840] (Radius Arena ~54 unit + Danau Lahar + Jembatan Obsidian)
  // ZERO dynamic PointLight! Seluruh cahaya menggunakan MeshBasicMaterial/emissive + pooled particles.
  // ============================================================================

  // A. Platform Pulau Tempur Basalt-Obsidian Berlapis (Radius ~54 unit, 100% Walkable)
  onProgress?.(52, 'Membangun Pulau Basalt-Obsidian & Danau Lahar Kaldera (52%)...');
  const arenaPlatformGroup = new THREE.Group();
  arenaPlatformGroup.name = 'DragonCalderaMainPlatform';
  arenaPlatformGroup.position.set(dragonArenaCenter.x, dragonArenaBaseY, dragonArenaCenter.z);

  const basaltPlatformMat = new THREE.MeshStandardMaterial({
    color: 0x1c1919,
    roughness: 0.88,
    metalness: 0.24,
    flatShading: true,
  });
  const obsidianTrimMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.45,
    metalness: 0.58,
    flatShading: true,
  });
  const magmaFissureMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xf97316,
    emissiveIntensity: 1.55,
    roughness: 0.28,
  });

  // Lapisan tebing basalt utama menyatu hingga dasar danau lahar
  const baseCliffCyl = new THREE.Mesh(new THREE.CylinderGeometry(54.0, 56.8, 4.9, 44), basaltPlatformMat);
  baseCliffCyl.position.y = -2.45; // Top permukaan tepat di +0.0 (world Y = 2.50)
  baseCliffCyl.receiveShadow = true;
  baseCliffCyl.userData.walkableSurface = true;
  arenaPlatformGroup.add(baseCliffCyl);

  // Tepi bingkai batu obsidian luar di pinggiran pulau (r = 52.8..54.4)
  const rimRing = new THREE.Mesh(new THREE.CylinderGeometry(54.3, 54.6, 0.26, 44), obsidianTrimMat);
  rimRing.position.y = -0.13;
  rimRing.receiveShadow = true;
  rimRing.userData.walkableSurface = true;
  arenaPlatformGroup.add(rimRing);

  // Jalur retakan magma bercahaya oranye-merah di permukaan lantai batu altar (100% walkable)
  const crackRadialCount = 12;
  for (let c = 0; c < crackRadialCount; c++) {
    const ang = (c / crackRadialCount) * Math.PI * 2;
    // Sisakan jalur mulut jembatan utara (-Math.PI / 2) bersih dari retakan
    const angDiffNorth = Math.abs(Math.atan2(Math.sin(ang + Math.PI / 2), Math.cos(ang + Math.PI / 2)));
    if (angDiffNorth < 0.20) continue;
    const midR = 31.0;
    const crackLen = 28.0;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, crackLen), magmaFissureMat);
    crack.position.set(Math.cos(ang) * midR, 0.008, Math.sin(ang) * midR);
    crack.rotation.y = -ang + Math.PI / 2;
    crack.userData.walkableSurface = true;
    arenaPlatformGroup.add(crack);
  }
  const outerMagmaVeinRing = new THREE.Mesh(new THREE.RingGeometry(39.6, 40.3, 48), magmaFissureMat);
  outerMagmaVeinRing.rotation.x = -Math.PI / 2;
  outerMagmaVeinRing.position.y = 0.01;
  outerMagmaVeinRing.userData.walkableSurface = true;
  arenaPlatformGroup.add(outerMagmaVeinRing);

  scene.add(arenaPlatformGroup);
  registerWalkableSurface(arenaPlatformGroup, { label: 'Platform Pulau Arena Kaldera Naga' });

  // B. Altar Cincin Rune Naga Kuno di Pusat Arena [40, 840]
  const altarGroup = new THREE.Group();
  altarGroup.name = 'DragonRuneAltar';

  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 16.0, 0.5, 32), obsidianTrimMat);
  daisBase.position.y = 0.25;
  daisBase.userData.walkableSurface = true;
  altarGroup.add(daisBase);

  const daisTop = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 12.6, 0.45, 32), obsidianTrimMat);
  daisTop.position.y = 0.72;
  daisTop.userData.walkableSurface = true;
  altarGroup.add(daisTop);

  // Cincin Rune Naga bercahaya di atas dais (walkable)
  const runeRingGeo = new THREE.RingGeometry(9.6, 11.4, 36);
  runeRingGeo.rotateX(-Math.PI / 2);
  const runeRingMesh = new THREE.Mesh(runeRingGeo, magmaFissureMat);
  runeRingMesh.position.y = 0.96;
  runeRingMesh.userData.walkableSurface = true;
  altarGroup.add(runeRingMesh);

  // Anglo api pemanggil naga kuno di titik paling pusat altar (non-walkable, dihalangi collider r = 2.4)
  const brazierMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.2, 1.3, 8), obsidianTrimMat);
  brazierMesh.position.y = 1.55;
  brazierMesh.userData.nonWalkable = true;
  altarGroup.add(brazierMesh);

  const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.0, 8), new THREE.MeshBasicMaterial({ color: 0xff6d00 }));
  flameMesh.position.y = 3.25;
  flameMesh.userData.nonWalkable = true;
  altarGroup.add(flameMesh);

  const altarHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0xff3d00,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  altarHalo.position.y = 3.2;
  altarHalo.userData.nonWalkable = true;
  altarGroup.add(altarHalo);

  altarGroup.position.set(dragonArenaCenter.x, dragonArenaBaseY, dragonArenaCenter.z);
  scene.add(altarGroup);
  registerWalkableSurface(altarGroup, { label: 'Altar Rune Naga Kaldera' });
  colliders.push({ type: 'circle', x: dragonArenaCenter.x, z: dragonArenaCenter.z, radius: 2.3, label: 'Altar Rune Naga' });

  // C. 7 Pilar Obsidian Anglo Api & Lengkungan Tulang Vulkanik di Pinggiran Paling Luar Platform (r = 50..52.5)
  const perimeterCount = 8;
  const brazierFlameMat = new THREE.MeshBasicMaterial({ color: 0xff6d00 });
  const brazierHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff3d00,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const perimeterPillarPoints: Array<{ x: number; z: number; angle: number }> = [];
  for (let p = 0; p < perimeterCount; p++) {
    await checkCalderaYield(52, 'Menata Pilar Obsidian Pinggiran Kaldera (52%)...');
    const angle = (p / perimeterCount) * Math.PI * 2;
    // Sisakan sisi mulut Jembatan Obsidian Utara (-Math.PI / 2) bersih 100%
    const angDiffNorth = Math.abs(Math.atan2(Math.sin(angle + Math.PI / 2), Math.cos(angle + Math.PI / 2)));
    if (angDiffNorth < 0.35) continue;

    const rPillar = 50.5;
    const px = dragonArenaCenter.x + Math.cos(angle) * rPillar;
    const pz = dragonArenaCenter.z + Math.sin(angle) * rPillar;
    perimeterPillarPoints.push({ x: px, z: pz, angle });

    const pGroup = new THREE.Group();
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.55, 8.8, 6), obsidianTrimMat);
    colMesh.position.y = 4.4;
    colMesh.castShadow = true;
    pGroup.add(colMesh);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.65, 0.7, 8), basaltPlatformMat);
    bowl.position.y = 9.0;
    pGroup.add(bowl);

    const topFlame = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 6), brazierFlameMat);
    topFlame.position.y = 10.0;
    pGroup.add(topFlame);

    const topHalo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 8), brazierHaloMat);
    topHalo.position.y = 9.85;
    pGroup.add(topHalo);

    pGroup.position.set(px, dragonArenaBaseY, pz);
    scene.add(pGroup);
    colliders.push({ type: 'circle', x: px, z: pz, radius: 1.65, label: 'Pilar Obsidian Anglo Kaldera' });
  }

  // Lengkungan batu vulkanik / tulang raksasa di bingkai terluar (r = 52.0, menghadap luar arena)
  for (let a = 0; a < perimeterPillarPoints.length; a++) {
    if (a % 2 !== 0) continue;
    const pt = perimeterPillarPoints[a];
    const archRib = createAncientMonsterRibMesh();
    archRib.position.set(
      dragonArenaCenter.x + Math.cos(pt.angle + 0.36) * 52.0,
      dragonArenaBaseY,
      dragonArenaCenter.z + Math.sin(pt.angle + 0.36) * 52.0
    );
    archRib.rotation.y = pt.angle + 0.36 + Math.PI / 2;
    archRib.scale.set(1.5, 1.5, 1.5);
    scene.add(archRib);
  }

  // Fosil Tengkorak Naga Purba di sisi selatan-barat paling pinggir arena (r = 46, aman dari tengah arena)
  const dragonFossil = createDragonSkullBonesMesh();
  dragonFossil.position.set(dragonArenaCenter.x - 32, dragonArenaBaseY, dragonArenaCenter.z + 32);
  dragonFossil.rotation.y = -Math.PI * 0.25;
  scene.add(dragonFossil);
  colliders.push({
    type: 'circle',
    x: dragonArenaCenter.x - 32,
    z: dragonArenaCenter.z + 32,
    radius: 4.5,
    label: 'Fosil Tengkorak Naga Purba',
  });

  // D. Danau Lahar Lebar Mengelilingi Seluruh Pulau Arena (innerR = 52.5, outerR = 90.0)
  // Tekstur magma prosedural di-bake ke Blob/ImageBitmap IndexedDB via pbrMaterials
  let lavaSurfaceMat: THREE.MeshStandardMaterial | undefined;
  let lavaEmbers: THREE.Points | undefined;
  {
    const lavaTex = getCachedOrBuildPbrTexture({
      key: 'lava_surface_256x256',
      width: 256,
      height: 256,
      draw: (_c, ctx) => {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 48; i++) {
          const x = (i * 53) % 256;
          const y = (i * 97) % 256;
          const r = 18 + (i % 4) * 10;
          const g = ctx.createRadialGradient(x, y, 2, x, y, r);
          g.addColorStop(0, '#fde047');
          g.addColorStop(0.45, '#f97316');
          g.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = '#1c110d';
        ctx.lineWidth = 3.2;
        for (let k = 0; k < 28; k++) {
          const sx = (k * 41) % 256;
          const sy = (k * 73) % 256;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + ((k % 3) - 1) * 32 + 18, sy + ((k % 2) * 2 - 1) * 24);
          ctx.lineTo(sx + ((k % 3) - 1) * 14 + 34, sy + 36);
          ctx.stroke();
        }
      },
      configure: (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(8, 3);
      },
    });

    lavaSurfaceMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      map: lavaTex,
      emissive: 0xea580c,
      emissiveMap: lavaTex,
      emissiveIntensity: 1.85,
      roughness: 0.35,
      metalness: 0.1,
    });
    const lavaMoatGeo = new THREE.RingGeometry(52.5, 90.0, 64, 4);
    lavaMoatGeo.rotateX(-Math.PI / 2);
    const lavaMoatMesh = new THREE.Mesh(lavaMoatGeo, lavaSurfaceMat);
    lavaMoatMesh.position.set(dragonArenaCenter.x, 0.05, dragonArenaCenter.z);
    lavaMoatMesh.userData.nonWalkable = true;
    scene.add(lavaMoatMesh);

    // Pooled bara api naik dari permukaan danau lahar (160 titik, frustumCulled = false)
    const emberCount = 160;
    const emberPos = new Float32Array(emberCount * 3);
    const emberCol = new Float32Array(emberCount * 3);
    for (let e = 0; e < emberCount; e++) {
      const ang = (e / emberCount) * Math.PI * 2 + (e % 7) * 0.21;
      const rad = 54.5 + ((e * 37) % 33);
      emberPos[e * 3] = dragonArenaCenter.x + Math.cos(ang) * rad;
      emberPos[e * 3 + 1] = 0.25 + ((e * 17) % 50) * 0.12;
      emberPos[e * 3 + 2] = dragonArenaCenter.z + Math.sin(ang) * rad;
      emberCol[e * 3] = 1.0;
      emberCol[e * 3 + 1] = 0.38 + (e % 4) * 0.14;
      emberCol[e * 3 + 2] = 0.05;
    }
    const emberGeo = new THREE.BufferGeometry();
    const emberAttr = new THREE.BufferAttribute(emberPos, 3);
    emberAttr.setUsage(THREE.DynamicDrawUsage);
    emberGeo.setAttribute('position', emberAttr);
    emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
    const emberMat = new THREE.PointsMaterial({
      size: 0.65,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    lavaEmbers = new THREE.Points(emberGeo, emberMat);
    lavaEmbers.frustumCulled = false;
    scene.add(lavaEmbers);
  }

  // E. Formasi Kolom Basalt Heksagonal di Tebing Dinding Luar Kawah (Radius 90..114, melewati Danau Lahar)
  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.85,
    metalness: 0.35,
    flatShading: true,
  });
  const basaltBaseGeo = new THREE.CylinderGeometry(0.8, 1.0, 1.0, 6);
  basaltBaseGeo.translate(0, 0.5, 0);
  const basaltInstMesh = new THREE.InstancedMesh(basaltBaseGeo, basaltMat, 32);
  let basaltCount = 0;
  const basaltDummy = new THREE.Object3D();

  for (let i = 0; i < 32; i++) {
    await checkCalderaYield(54, 'Membangun Tebing Kolom Basalt Kaldera (54%)...');
    const angle = (i / 32) * Math.PI * 2;
    const angDiffNorth = Math.abs(Math.atan2(Math.sin(angle + Math.PI / 2), Math.cos(angle + Math.PI / 2)));
    if (angDiffNorth < 0.25) continue;

    const r = 91 + (i % 5) * 4.8;
    const bx = dragonArenaCenter.x + Math.cos(angle) * r;
    const bz = dragonArenaCenter.z + Math.sin(angle) * r;
    const by = getTerrainHeight(bx, bz);

    const colH = 8.0 + (i % 4) * 4.0;
    const colR = 1.6 + (i % 3) * 0.45;

    basaltDummy.position.set(bx, by, bz);
    basaltDummy.scale.set(colR, colH, colR);
    basaltDummy.rotation.set(((i % 3) - 1) * 0.08, 0, (((i + 1) % 3) - 1) * 0.08);
    basaltDummy.updateMatrix();
    basaltInstMesh.setMatrixAt(basaltCount++, basaltDummy.matrix);

    colliders.push({ type: 'circle', x: bx, z: bz, radius: colR, label: 'Tebing Basalt Luar Kaldera' });
  }
  basaltInstMesh.count = basaltCount;
  basaltInstMesh.instanceMatrix.needsUpdate = true;
  basaltInstMesh.computeBoundingSphere();
  scene.add(basaltInstMesh);

  // Jalan Batu Hitam Pendek dari Dermaga Utara menuju Kepala Jembatan Obsidian
  const northRoadSlab = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.28, 22.0), basaltPlatformMat);
  northRoadSlab.position.set(cal.x, 2.38, 738 + calDz);
  northRoadSlab.receiveShadow = true;
  northRoadSlab.userData.walkableSurface = true;
  scene.add(northRoadSlab);
  registerWalkableSurface(northRoadSlab, { label: 'Jalan Batu Gerbang Kaldera Utara' });

  // F. Dermaga Kayu Hangus di Teluk Utara Pulau (Titik Labuh Kapal menuju Jembatan Obsidian)
  const charredDockMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true,
  });
  const dockPier = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.45, 18.0), charredDockMat);
  dockPier.position.set(cal.x, 0.55, 716 + calDz);
  dockPier.userData.walkableSurface = true;
  scene.add(dockPier);
  registerWalkableSurface(dockPier, { label: 'Dermaga Kayu Hangus Kaldera' });

  // Tangga miring penghubung halus dari jalan batu kaldera turun ke dermaga hangus
  const dockRoadBridgeGeo = new THREE.BoxGeometry(5.6, 0.34, 4.4);
  const dockRoadBridge = new THREE.Mesh(dockRoadBridgeGeo, charredDockMat);
  dockRoadBridge.position.set(cal.x, 1.56, 725.8 + calDz);
  dockRoadBridge.rotation.x = -Math.atan2(1.74, 3.6);
  dockRoadBridge.userData.walkableSurface = true;
  scene.add(dockRoadBridge);
  registerWalkableSurface(dockRoadBridge, { label: 'Tangga Penghubung Dermaga Kaldera' });

  const dockPileGeo = new THREE.CylinderGeometry(0.25, 0.25, 4.2, 6);
  const dockPileMesh = new THREE.InstancedMesh(dockPileGeo, charredDockMat, 8);
  dockPileMesh.userData.nonWalkable = true;
  let pileIdx = 0;
  const pileDummy = new THREE.Object3D();
  for (let pz = 709 + calDz; pz <= 723 + calDz; pz += 4.5) {
    await checkCalderaYield();
    pileDummy.position.set(cal.x - 3.2, -1.2, pz);
    pileDummy.updateMatrix();
    dockPileMesh.setMatrixAt(pileIdx++, pileDummy.matrix);

    pileDummy.position.set(cal.x + 3.2, -1.2, pz);
    pileDummy.updateMatrix();
    dockPileMesh.setMatrixAt(pileIdx++, pileDummy.matrix);
  }
  dockPileMesh.count = pileIdx;
  dockPileMesh.instanceMatrix.needsUpdate = true;
  dockPileMesh.computeBoundingSphere();
  scene.add(dockPileMesh);
  colliders.push(
    { type: 'box', minX: cal.x - 3.5, maxX: cal.x - 3.0, minZ: 707 + calDz, maxZ: 725 + calDz, label: 'Tepi Barat Dermaga Kayu Hangus' },
    { type: 'box', minX: cal.x + 3.0, maxX: cal.x + 3.5, minZ: 707 + calDz, maxZ: 725 + calDz, label: 'Tepi Timur Dermaga Kayu Hangus' }
  );

  // H. Lingkungan Pulau Satelit Barat Daya
  const swSatX = -138 + calDx;
  const swSatZ = 892 + calDz;
  const swRock = createVolcanicBasaltRockMesh(2.2);
  swRock.position.set(swSatX, 6.50, swSatZ);
  scene.add(swRock);
  colliders.push({ type: 'circle', x: swSatX, z: swSatZ, radius: 2.8, label: 'Puncak Satelit Vulkanik Barat Daya' });

  // I. Lingkungan Pulau Satelit Barat Laut
  const nwSatX = -128 + calDx;
  const nwSatZ = 772 + calDz;
  const nwSpire = createVolcanicPillarMesh();
  nwSpire.position.set(nwSatX, 5.50, nwSatZ);
  scene.add(nwSpire);
  colliders.push({ type: 'circle', x: nwSatX, z: nwSatZ, radius: 2.2, label: 'Pilar Obsidian Satelit Barat Laut' });

  // ============================================================================
  // 2. KEPULAUAN PERANTARA SELATAN & BARAT (RELOKASI ATOMIK) + 6 WILAYAH BARU
  // ============================================================================
  const archTarget = archipelagoParent ?? scene;
  const addIslandZone = (id: string, cx: number, cz: number, radius: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = `Zone_${id}`;
    archTarget.add(g);
    islandZoneGroupsOut?.push({ id, group: g, centerX: cx, centerZ: cz, radius });
    return g;
  };

  // 1. Pulau Mercusuar & Karang Pelaut (House Werner)
  const lhAnchor = ISLAND_ANCHORS.lighthouse_island;
  const lhZone = addIslandZone('island_lighthouse', lhAnchor.x, lhAnchor.z, 105);
  const lighthouseGroup = new THREE.Group();
  lighthouseGroup.name = 'LighthouseIsland';

  // Menara Mercusuar Batu (Tinggi 18 unit)
  const lhMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7, flatShading: true });
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 16.0, 16), lhMat);
  lhBase.position.y = 8.0;
  lighthouseGroup.add(lhBase);

  // Balkon Galeri Pengawas
  const lhBalconyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
  const lhBalcony = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.5, 16), lhBalconyMat);
  lhBalcony.position.y = 16.25;
  lighthouseGroup.add(lhBalcony);

  // Ruang Lentera Kaca Bersinar (Beacon Room)
  const lhLanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 3.5,
    roughness: 0.1,
  });
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 2.8, 12), lhLanternMat);
  lhLantern.position.y = 17.8;
  lighthouseGroup.add(lhLantern);

  // Atap Kerucut Merah
  const lhRoofMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, flatShading: true });
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 12), lhRoofMat);
  lhRoof.position.y = 20.6;
  lighthouseGroup.add(lhRoof);

  // Cahaya Mercusuar Utama (PointLight Sorot Jauh)
  const lhLight = new THREE.PointLight(0xfffbeb, 4.2, 90);
  lhLight.position.set(0, 18.0, 0);
  lighthouseGroup.add(lhLight);
  pointLights.push(lhLight);

  lighthouseGroup.position.set(lhAnchor.x, 6.20, lhAnchor.z);
  lhZone.add(lighthouseGroup);
  colliders.push({ type: 'circle', x: lhAnchor.x, z: lhAnchor.z, radius: 3.8, label: 'Menara Mercusuar Karang Pelaut' });

  // Dermaga Singgah di Sisi Timur Pulau Mercusuar (relokasi atomik via dx/dz)
  const lhShoreX = -193.5 + lhAnchor.dx;
  const lhDockZ = lhAnchor.z;
  const lhShoreY = getTerrainHeight(lhShoreX, lhDockZ);
  const lhRampRise = Math.max(0.35, 1.88 - lhShoreY);
  const lhRamp = createDockStairRampMesh(4.0, 6.2, lhRampRise);
  lhRamp.position.set(-193.8 + lhAnchor.dx, lhShoreY - 0.04, lhDockZ);
  lhRamp.rotation.y = Math.PI / 2;
  lhZone.add(lhRamp);
  registerWalkableSurface(lhRamp, { label: 'Tangga Dermaga Pulau Mercusuar' });

  const lhDock = createPierDockMesh({ length: 14.0, width: 4.2, pileDepth: 7.2, hasMooringBollards: true });
  lhDock.position.set(-188 + lhAnchor.dx, -0.35, lhDockZ);
  lhDock.rotation.y = Math.PI / 2;
  lhZone.add(lhDock);
  registerWalkableSurface(lhDock, { label: 'Dermaga Pulau Mercusuar' });
  colliders.push(
    { type: 'box', minX: -195 + lhAnchor.dx, maxX: -181 + lhAnchor.dx, minZ: lhDockZ - 2.4, maxZ: lhDockZ - 1.9, label: 'Tepi Utara Dermaga Mercusuar' },
    { type: 'box', minX: -195 + lhAnchor.dx, maxX: -181 + lhAnchor.dx, minZ: lhDockZ + 1.9, maxZ: lhDockZ + 2.4, label: 'Tepi Selatan Dermaga Mercusuar' }
  );

  // Rumpun Palem di Pulau Mercusuar
  const lhPalm1 = createDesertPalmMesh();
  const lhP1X = lhAnchor.x + 6;
  const lhP1Z = lhAnchor.z - 8;
  lhPalm1.position.set(lhP1X, getTerrainHeight(lhP1X, lhP1Z), lhP1Z);
  lhZone.add(lhPalm1);
  const lhPalm2 = createDesertPalmMesh();
  const lhP2X = lhAnchor.x - 6;
  const lhP2Z = lhAnchor.z + 8;
  lhPalm2.position.set(lhP2X, getTerrainHeight(lhP2X, lhP2Z), lhP2Z);
  lhZone.add(lhPalm2);

  // 2. Pulau Reruntuhan Bajak Laut (relokasi atomik via ISLAND_ANCHORS)
  const pirAnchor = ISLAND_ANCHORS.pirate_island;
  const pirZone = addIslandZone('island_pirate', pirAnchor.x, pirAnchor.z, 115);
  const pirWreckX = pirAnchor.x + 30;
  const pirWreckZ = pirAnchor.z;
  const pirateWreck = createShipwreckMesh();
  pirateWreck.position.set(pirWreckX, getTerrainHeight(pirWreckX, pirWreckZ), pirWreckZ);
  pirateWreck.rotation.y = 0.65;
  pirateWreck.rotation.z = 0.22; // Kandas miring di pasir
  pirZone.add(pirateWreck);
  colliders.push({
    type: 'box',
    minX: pirWreckX - 7,
    maxX: pirWreckX + 7,
    minZ: pirWreckZ - 7,
    maxZ: pirWreckZ + 7,
    label: 'Bangkai Kapal Bajak Laut',
  });

  // Perkemahan Bajak Laut di Tepi Teluk
  const pirCampX = pirAnchor.x + 18;
  const pirCampZ = pirAnchor.z + 4;
  const pirateCampfire = createBonfireMesh();
  pirateCampfire.position.set(pirCampX, getTerrainHeight(pirCampX, pirCampZ), pirCampZ);
  pirZone.add(pirateCampfire);

  const barrel1 = createBarrelMesh();
  const pirBarX = pirAnchor.x + 16;
  const pirBarZ = pirAnchor.z + 2;
  barrel1.position.set(pirBarX, getTerrainHeight(pirBarX, pirBarZ), pirBarZ);
  pirZone.add(barrel1);

  // 3. Pulau Karang Terjal (relokasi atomik via ISLAND_ANCHORS)
  const reefAnchor = ISLAND_ANCHORS.rocky_reef_island;
  const reefZone = addIslandZone('island_reef', reefAnchor.x, reefAnchor.z, 105);
  const reefArch = createAncientArchMesh();
  reefArch.position.set(reefAnchor.x, getTerrainHeight(reefAnchor.x, reefAnchor.z), reefAnchor.z);
  reefArch.scale.set(1.5, 1.8, 1.5);
  reefZone.add(reefArch);
  colliders.push({ type: 'circle', x: reefAnchor.x, z: reefAnchor.z, radius: 4.5, label: 'Gerbang Karang Terjal Samudra Barat' });

  // ============================================================================
  // 2B. LANDMARK IKONIK 6 WILAYAH BARU + 4 SUB-WILAYAH BENUA BARAT DAYA (FASE 5B)
  // Semua koordinat diturunkan relatif dari ISLAND_ANCHORS & dikunci ke getTerrainHeight(x, z)
  // ============================================================================
  const placeOnTerrain = (
    zone: THREE.Group,
    mesh: THREE.Object3D,
    x: number,
    z: number,
    rotY = 0,
    scale = 1,
    dy = 0
  ) => {
    const gy = getTerrainHeight(x, z);
    mesh.position.set(x, gy + dy, z);
    if (rotY !== 0) mesh.rotation.y = rotY;
    if (scale !== 1) mesh.scale.setScalar(scale);
    zone.add(mesh);
    return gy + dy;
  };

  // (a) Drevon Walls (Benua Barat Daya Utara — Tembok batu & gerbang benteng beratap merah)
  const drev = ISLAND_ANCHORS.drevon_walls;
  const drevZone = addIslandZone('island_sw_drevon', drev.x, drev.z, 145);
  const drevKeep = createFortressKeepMesh();
  // Tambah mahkota atap genteng merah pada keep utama Drevon
  const drevKeepCap = new THREE.Mesh(
    new THREE.ConeGeometry(6.6, 3.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72, flatShading: true })
  );
  drevKeepCap.position.y = 10.6;
  drevKeepCap.rotation.y = Math.PI / 4;
  drevKeepCap.scale.set(1.22, 1.0, 1.02);
  drevKeep.add(drevKeepCap);
  placeOnTerrain(drevZone, drevKeep, drev.x, drev.z - 14);
  placeOnTerrain(drevZone, createDrevonRedGatehouseMesh(), drev.x, drev.z + 16);
  placeOnTerrain(drevZone, createFortressWallMesh(22), drev.x - 16, drev.z + 16);
  placeOnTerrain(drevZone, createFortressWallMesh(22), drev.x + 16, drev.z + 16);
  placeOnTerrain(drevZone, createFortressWatchtowerMesh(), drev.x - 27, drev.z + 16);
  placeOnTerrain(drevZone, createFortressWatchtowerMesh(), drev.x + 27, drev.z + 16);
  placeOnTerrain(drevZone, createBarracksMesh(), drev.x - 14, drev.z - 2, Math.PI * 0.5);
  placeOnTerrain(drevZone, createTrainingDummyMesh(), drev.x + 12, drev.z + 1);
  placeOnTerrain(drevZone, createWeaponRackMesh(), drev.x + 15, drev.z - 3, -0.4);
  colliders.push(
    { type: 'circle', x: drev.x, z: drev.z - 14, radius: 6.2, label: 'Kastil Drevon Walls' },
    { type: 'circle', x: drev.x - 14, z: drev.z - 2, radius: 4.8, label: 'Barak Penjaga Drevon' },
    { type: 'box', minX: drev.x - 28, maxX: drev.x - 5, minZ: drev.z + 14.4, maxZ: drev.z + 17.6, label: 'Tembok Barat Drevon Walls' },
    { type: 'box', minX: drev.x + 5, maxX: drev.x + 28, minZ: drev.z + 14.4, maxZ: drev.z + 17.6, label: 'Tembok Timur Drevon Walls' }
  );

  // (b) Feeders Inn (Benua Barat Daya Teluk Timur — Penginapan kayu tepi dermaga & perahu sandar)
  const feeders = ISLAND_ANCHORS.feeders_inn;
  const feedersZone = addIslandZone('island_sw_feeders', feeders.x + 40, feeders.z, 155);
  placeOnTerrain(feedersZone, createTavernMesh(), feeders.x - 10, feeders.z - 4, Math.PI * 0.5);
  placeOnTerrain(feedersZone, createBlacksmithMesh(), feeders.x - 18, feeders.z + 16, Math.PI * 0.25);
  placeOnTerrain(feedersZone, createVillageHouseMesh(), feeders.x + 8, feeders.z + 14, -Math.PI * 0.4);
  placeOnTerrain(feedersZone, createBonfireMesh(), feeders.x + 2, feeders.z + 4);
  placeOnTerrain(feedersZone, createStreetLampMesh(), feeders.x + 6, feeders.z - 5);
  placeOnTerrain(feedersZone, createBarrelMesh(), feeders.x + 4, feeders.z + 10);
  placeOnTerrain(feedersZone, createBarrelMesh(), feeders.x + 5.5, feeders.z + 11.2);
  const feedersBoardwalk = createDockShorelineBoardwalkMesh(14, 3.6);
  const fwBx = feeders.x + 104;
  const fwBz = feeders.z;
  const fwBy = Math.max(WATER_LEVEL + 0.55, getTerrainHeight(fwBx, fwBz));
  feedersBoardwalk.position.set(fwBx, fwBy, fwBz);
  feedersBoardwalk.rotation.y = Math.PI / 2;
  feedersZone.add(feedersBoardwalk);
  registerWalkableSurface(feedersBoardwalk, { label: 'Pelataran Kayu Teluk Feeders Inn' });
  const feedersBoat = createBoatMesh();
  feedersBoat.position.set(feeders.x + 135, WATER_LEVEL + 0.08, feeders.z - 5);
  feedersBoat.rotation.y = -0.35;
  feedersZone.add(feedersBoat);
  colliders.push(
    { type: 'circle', x: feeders.x - 10, z: feeders.z - 4, radius: 5.5, label: 'Penginapan Feeders Inn' },
    { type: 'circle', x: feeders.x - 18, z: feeders.z + 16, radius: 4.5, label: 'Bengkel Teluk Feeders' },
    { type: 'circle', x: feeders.x + 8, z: feeders.z + 14, radius: 4.0, label: 'Rumah Pelaut Feeders' }
  );

  // (c) Elemrone (Benua Barat Daya Pesisir Barat Daya — Kota pesisir menara putih berkubah hijau-emas)
  const elem = ISLAND_ANCHORS.elemrone;
  const elemZone = addIslandZone('island_sw_elemrone', elem.x, elem.z + 40, 210);
  const elemPlaza = createCircularPlazaMesh(22, 6.5);
  placeOnTerrain(elemZone, elemPlaza, elem.x, elem.z);
  registerWalkableSurface(elemPlaza, { label: 'Alun-Alun Kota Elemrone' });
  // Menara Utama Pusat & 4 Menara Putih Berkubah Hijau-Emas mengitari kota pesisir
  placeOnTerrain(elemZone, createElemroneSpireTowerMesh(1.38), elem.x, elem.z - 20);
  placeOnTerrain(elemZone, createElemroneSpireTowerMesh(1.08), elem.x - 19, elem.z - 11);
  placeOnTerrain(elemZone, createElemroneSpireTowerMesh(1.08), elem.x + 19, elem.z - 11);
  placeOnTerrain(elemZone, createElemroneSpireTowerMesh(0.95), elem.x - 20, elem.z + 14);
  placeOnTerrain(elemZone, createElemroneSpireTowerMesh(0.95), elem.x + 18, elem.z + 13);
  placeOnTerrain(elemZone, createMedievalTownhouseMesh(), elem.x - 15, elem.z + 1, Math.PI * 0.45);
  placeOnTerrain(elemZone, createVillageHouseMesh(), elem.x + 15, elem.z + 1, -Math.PI * 0.45);
  placeOnTerrain(elemZone, createMarketStallMesh(0x10b981), elem.x - 7, elem.z + 14);
  placeOnTerrain(elemZone, createMarketStallMesh(0xd97706), elem.x + 7, elem.z + 14);
  placeOnTerrain(elemZone, createStreetLampMesh(), elem.x - 10, elem.z - 8);
  placeOnTerrain(elemZone, createStreetLampMesh(), elem.x + 10, elem.z - 8);
  const elemBoat = createBoatMesh();
  elemBoat.position.set(elem.x + 100, WATER_LEVEL + 0.08, elem.z + 295);
  elemBoat.rotation.y = 0.55;
  elemZone.add(elemBoat);
  colliders.push(
    { type: 'circle', x: elem.x, z: elem.z - 20, radius: 5.2, label: 'Menara Kubah Agung Elemrone' },
    { type: 'circle', x: elem.x - 19, z: elem.z - 11, radius: 4.0, label: 'Menara Barat Laut Elemrone' },
    { type: 'circle', x: elem.x + 19, z: elem.z - 11, radius: 4.0, label: 'Menara Timur Laut Elemrone' },
    { type: 'circle', x: elem.x - 15, z: elem.z + 1, radius: 4.2, label: 'Rumah Kota Elemrone' },
    { type: 'circle', x: elem.x + 15, z: elem.z + 1, radius: 4.0, label: 'Balai Pesisir Elemrone' }
  );

  // (d) Cobblers Way (Benua Barat Daya Selatan — Jalan berbatu melintasi perbukitan & rumah pedesaan)
  const cobb = ISLAND_ANCHORS.cobblers_way;
  const cobbZone = addIslandZone('island_sw_cobblers', cobb.x, cobb.z, 165);
  const cobbRoadPoints: Array<[number, number]> = [
    [cobb.x - 18, cobb.z - 90],
    [cobb.x - 10, cobb.z - 62],
    [cobb.x - 2, cobb.z - 32],
    [cobb.x, cobb.z],
    [cobb.x + 6, cobb.z + 28],
    [cobb.x + 12, cobb.z + 55],
  ];
  const cobbRoad = createStoneRoadRibbonMesh(cobbRoadPoints, 4.2, getTerrainHeight, 0x9c8f7d, 0x574c41);
  cobbZone.add(cobbRoad);
  placeOnTerrain(cobbZone, createVillageArchMesh('COBBLERS WAY'), cobb.x - 2, cobb.z - 30);
  placeOnTerrain(cobbZone, createVillageHouseMesh(), cobb.x - 14, cobb.z - 36, Math.PI * 0.42);
  placeOnTerrain(cobbZone, createVillageHouseMesh(), cobb.x + 14, cobb.z - 16, -Math.PI * 0.55);
  placeOnTerrain(cobbZone, createVillageHouseMesh(), cobb.x - 12, cobb.z + 16, Math.PI * 0.38);
  placeOnTerrain(cobbZone, createVillageHouseMesh(), cobb.x + 15, cobb.z + 32, -Math.PI * 0.48);
  placeOnTerrain(cobbZone, createMarketStallMesh(0x84cc16), cobb.x + 10, cobb.z + 4);
  placeOnTerrain(cobbZone, createBonfireMesh(), cobb.x - 8, cobb.z - 8);
  placeOnTerrain(cobbZone, createBarrelMesh(), cobb.x - 10, cobb.z - 5);
  placeOnTerrain(cobbZone, createStreetLampMesh(), cobb.x + 4, cobb.z - 16);
  colliders.push(
    { type: 'circle', x: cobb.x - 14, z: cobb.z - 36, radius: 4.0, label: 'Pondok Utara Cobblers Way' },
    { type: 'circle', x: cobb.x + 14, z: cobb.z - 16, radius: 4.0, label: 'Pondok Timur Cobblers Way' },
    { type: 'circle', x: cobb.x - 12, z: cobb.z + 16, radius: 4.0, label: 'Pondok Barat Cobblers Way' },
    { type: 'circle', x: cobb.x + 15, z: cobb.z + 32, radius: 4.0, label: 'Pondok Selatan Cobblers Way' }
  );

  // (e) Fortund Keep (Barat Laut — Kastil benteng besar, jembatan batu barat, & pelabuhan kecil selatan)
  const fkAnchor = ISLAND_ANCHORS.fortund_keep;
  const fkZone = addIslandZone('island_fortund', fkAnchor.x - 10, fkAnchor.z - 30, 270);
  const fkCitadelX = fkAnchor.x + 120; // -2120
  const fkCitadelZ = fkAnchor.z - 115; // -1015
  placeOnTerrain(fkZone, createFortressKeepMesh(), fkCitadelX, fkCitadelZ, 0, 1.2);
  placeOnTerrain(fkZone, createDrevonRedGatehouseMesh(), fkCitadelX, fkCitadelZ + 25);
  placeOnTerrain(fkZone, createFortressWatchtowerMesh(), fkCitadelX - 24, fkCitadelZ + 4);
  placeOnTerrain(fkZone, createFortressWatchtowerMesh(), fkCitadelX + 24, fkCitadelZ + 4);
  placeOnTerrain(fkZone, createFortressWallMesh(22), fkCitadelX - 18, fkCitadelZ + 22);
  placeOnTerrain(fkZone, createFortressWallMesh(22), fkCitadelX + 18, fkCitadelZ + 22);
  placeOnTerrain(fkZone, createBarracksMesh(), fkCitadelX + 16, fkCitadelZ - 12, -Math.PI * 0.5);
  placeOnTerrain(fkZone, createTrainingDummyMesh(), fkCitadelX - 13, fkCitadelZ + 12);

  // Jembatan Batu Penghubung di sisi barat Fortund Keep (menghubungkan semenanjung barat ke bukit kastil)
  const fkBridgeX = fkAnchor.x - 135; // -2375
  const fkBridgeZ = fkAnchor.z - 90;  // -990
  const fkLeftY = getTerrainHeight(fkBridgeX - 18, fkBridgeZ);
  const fkRightY = getTerrainHeight(fkBridgeX + 18, fkBridgeZ);
  const fkDeckY = Math.max(fkLeftY, fkRightY) + 0.35;
  const fkBridge = createStoneArchBridgeMesh(34, 5.2, 8.0, {
    leftBankDropY: Math.max(-2.2, Math.min(0.05, fkLeftY - fkDeckY)),
    rightBankDropY: Math.max(-2.2, Math.min(0.05, fkRightY - fkDeckY)),
    rampLength: 4.5,
  });
  fkBridge.position.set(fkBridgeX, fkDeckY, fkBridgeZ);
  fkZone.add(fkBridge);
  registerWalkableSurface(fkBridge, { label: 'Jembatan Batu Barat Fortund Keep' });

  // Pelabuhan kecil di sisi selatan Fortund Keep
  const fkHarborX = fkAnchor.x + 10;  // -2230
  const fkHarborZ = fkAnchor.z - 24;  // -924
  placeOnTerrain(fkZone, createVillageHouseMesh(), fkHarborX, fkHarborZ);
  placeOnTerrain(fkZone, createVillageHouseMesh(), fkHarborX - 14, fkHarborZ + 4, Math.PI * 0.3);
  placeOnTerrain(fkZone, createStreetLampMesh(), fkHarborX + 7, fkHarborZ + 8);
  placeOnTerrain(fkZone, createBarrelMesh(), fkHarborX + 6, fkHarborZ + 10);
  const fkBoat = createBoatMesh();
  fkBoat.position.set(fkAnchor.x + 25, WATER_LEVEL + 0.08, fkAnchor.z + 40);
  fkBoat.rotation.y = 0.25;
  fkZone.add(fkBoat);
  colliders.push(
    { type: 'circle', x: fkCitadelX, z: fkCitadelZ, radius: 9.2, label: 'Kastil Utama Fortund Keep' },
    { type: 'circle', x: fkHarborX, z: fkHarborZ, radius: 4.2, label: 'Rumah Pelabuhan Fortund' },
    { type: 'circle', x: fkHarborX - 14, z: fkHarborZ + 4, radius: 4.0, label: 'Pos Nelayan Fortund' }
  );

  // (f) Lamanglo (Utara — Reruntuhan batu merah karat & pos perkemahan pemburu)
  const lam = ISLAND_ANCHORS.lamanglo;
  const lamZone = addIslandZone('island_lamanglo', lam.x, lam.z, 145);
  const { group: lamMono } = createCrystalMonolithMesh();
  placeOnTerrain(lamZone, lamMono, lam.x, lam.z);
  placeOnTerrain(lamZone, createAncientArchMesh(), lam.x + 14, lam.z + 8, 0.35);
  placeOnTerrain(lamZone, createCrackedSandstoneObeliskMesh(), lam.x - 14, lam.z - 12, 0.2);
  placeOnTerrain(lamZone, createCrackedSandstoneObeliskMesh(), lam.x + 18, lam.z - 14, -0.5);
  placeOnTerrain(lamZone, createAncientPillarMesh(), lam.x + 9, lam.z - 16);
  placeOnTerrain(lamZone, createAncientPillarMesh(), lam.x - 6, lam.z - 16);
  // Pos Perkemahan Pemburu Lamanglo
  placeOnTerrain(lamZone, createDesertTentMesh(0x9a3412), lam.x - 16, lam.z + 14, 0.45);
  placeOnTerrain(lamZone, createDesertTentMesh(0x7c2d12), lam.x - 24, lam.z + 5, 1.1);
  placeOnTerrain(lamZone, createBonfireMesh(), lam.x - 12, lam.z + 9);
  placeOnTerrain(lamZone, createArcheryTargetMesh(), lam.x - 21, lam.z + 18, -0.6);
  placeOnTerrain(lamZone, createWeaponRackMesh(), lam.x - 19, lam.z + 10, 0.3);
  placeOnTerrain(lamZone, createBarrelMesh(), lam.x - 14, lam.z + 6);
  colliders.push(
    { type: 'circle', x: lam.x, z: lam.z, radius: 3.5, label: 'Monolit Karat Lamanglo' },
    { type: 'circle', x: lam.x - 16, z: lam.z + 14, radius: 3.2, label: 'Tenda Pemburu Lamanglo' }
  );

  // (g) Pulau Benteng Timur Laut (Tembok benteng memanjang di punggung bukit, menara pengawas & dermaga barat)
  const nef = ISLAND_ANCHORS.ne_fortress_island;
  const nefZone = addIslandZone('island_ne_fortress', nef.x, nef.z + 20, 265);
  placeOnTerrain(nefZone, createFortressKeepMesh(), nef.x - 10, nef.z + 25, -Math.PI * 0.5, 1.15);
  placeOnTerrain(nefZone, createFortressWallMesh(26), nef.x - 12, nef.z - 80, Math.PI * 0.5);
  placeOnTerrain(nefZone, createFortressWallMesh(26), nef.x - 12, nef.z - 15, Math.PI * 0.5);
  placeOnTerrain(nefZone, createFortressWallMesh(24), nef.x - 8, nef.z + 55, Math.PI * 0.5);
  placeOnTerrain(nefZone, createFortressWatchtowerMesh(), nef.x - 15, nef.z - 115);
  placeOnTerrain(nefZone, createFortressWatchtowerMesh(), nef.x - 15, nef.z - 45);
  placeOnTerrain(nefZone, createFortressWatchtowerMesh(), nef.x - 6, nef.z + 82);
  placeOnTerrain(nefZone, createIceCrystalSpireMesh(), nef.x + 15, nef.z + 225, 0.4);
  placeOnTerrain(nefZone, createIceCrystalSpireMesh(), nef.x + 36, nef.z + 236, -0.3, 0.85);
  const nefPierBoard = createDockShorelineBoardwalkMesh(12, 3.4);
  const nefPx = nef.x - 78;
  const nefPz = nef.z + 170;
  nefPierBoard.position.set(nefPx, Math.max(WATER_LEVEL + 0.55, getTerrainHeight(nefPx, nefPz)), nefPz);
  nefPierBoard.rotation.y = -0.65;
  nefZone.add(nefPierBoard);
  registerWalkableSurface(nefPierBoard, { label: 'Pelataran Dermaga Barat Benteng Timur Laut' });
  const nefBoat = createBoatMesh();
  nefBoat.position.set(nef.x - 112, WATER_LEVEL + 0.08, nef.z + 200);
  nefBoat.rotation.y = 0.8;
  nefZone.add(nefBoat);
  colliders.push(
    { type: 'circle', x: nef.x - 10, z: nef.z + 25, radius: 8.5, label: 'Kastil Benteng Timur Laut' },
    { type: 'circle', x: nef.x - 15, z: nef.z - 115, radius: 3.4, label: 'Menara Utara Benteng Timur Laut' },
    { type: 'circle', x: nef.x - 6, z: nef.z + 82, radius: 3.4, label: 'Menara Selatan Benteng Timur Laut' }
  );

  // (h) Pulau Pos Timur / Dalger (Menara pengintai karang & peti suplai pelaut)
  const dal = ISLAND_ANCHORS.dalger_outpost;
  const dalZone = addIslandZone('island_dalger', dal.x, dal.z, 130);
  placeOnTerrain(dalZone, createFortressWatchtowerMesh(), dal.x - 48, dal.z - 18, 0, 1.15);
  placeOnTerrain(dalZone, createVillageHouseMesh(), dal.x - 34, dal.z - 22, Math.PI * 0.25);
  placeOnTerrain(dalZone, createMarketStallMesh(0x0284c7), dal.x - 38, dal.z - 6);
  placeOnTerrain(dalZone, createBonfireMesh(), dal.x - 54, dal.z - 10);
  placeOnTerrain(dalZone, createBarrelMesh(), dal.x - 42, dal.z - 4);
  placeOnTerrain(dalZone, createBarrelMesh(), dal.x - 43.5, dal.z - 5.2);
  placeOnTerrain(dalZone, createBarrelMesh(), dal.x - 41.2, dal.z - 5.8);
  const dalBoat = createBoatMesh();
  dalBoat.position.set(dal.x - 105, WATER_LEVEL + 0.08, dal.z + 2);
  dalBoat.rotation.y = 1.45;
  dalZone.add(dalBoat);
  colliders.push(
    { type: 'circle', x: dal.x - 48, z: dal.z - 18, radius: 4.5, label: 'Menara Pengintai Pos Dalger' },
    { type: 'circle', x: dal.x - 34, z: dal.z - 22, radius: 3.8, label: 'Kabin Pelaut Dalger' }
  );

  // (i) Tulwind Heights (Tenggara — Puncak tebing basalt terjal & kolam/retakan lava bercahaya tenggara)
  const tul = ISLAND_ANCHORS.tulwind_heights;
  const tulZone = addIslandZone('island_tulwind', tul.x + 20, tul.z + 70, 275);
  placeOnTerrain(tulZone, createAncientRitualTowerMesh(), tul.x, tul.z);
  placeOnTerrain(tulZone, createVolcanicPillarMesh(10.5), tul.x - 48, tul.z - 75, 0.2);
  placeOnTerrain(tulZone, createVolcanicPillarMesh(9.0), tul.x + 52, tul.z - 42, -0.4);
  placeOnTerrain(tulZone, createVolcanicPillarMesh(11.5), tul.x - 165, tul.z - 90, 0.7);
  placeOnTerrain(tulZone, createVolcanicPillarMesh(8.0), tul.x - 90, tul.z + 45, 0.1);
  placeOnTerrain(tulZone, createVolcanicBasaltRockMesh(2.4), tul.x - 28, tul.z - 24);
  placeOnTerrain(tulZone, createVolcanicBasaltRockMesh(2.8), tul.x + 38, tul.z + 18);
  placeOnTerrain(tulZone, createDragonSkullBonesMesh(), tul.x + 145, tul.z + 175, -0.4);
  // Kolam & retakan lava emissive oranye-merah di dataran tenggara Tulwind Heights
  placeOnTerrain(tulZone, createVolcanicLavaPoolMesh(7.2), tul.x + 130, tul.z + 155);
  placeOnTerrain(tulZone, createVolcanicLavaPoolMesh(8.5), tul.x + 195, tul.z + 190);
  placeOnTerrain(tulZone, createVolcanicLavaPoolMesh(6.2), tul.x + 155, tul.z + 215);
  placeOnTerrain(tulZone, createLavaCrackMesh(5.8), tul.x + 160, tul.z + 185, 0, 1, 0.08);
  placeOnTerrain(tulZone, createLavaCrackMesh(5.0), tul.x + 108, tul.z + 172, 0.8, 1, 0.08);
  placeOnTerrain(tulZone, createLavaCrackMesh(5.5), tul.x + 225, tul.z + 172, 1.4, 1, 0.08);
  colliders.push(
    { type: 'circle', x: tul.x, z: tul.z, radius: 4.5, label: 'Puncak Kuno Tulwind Heights' },
    { type: 'circle', x: tul.x - 48, z: tul.z - 75, radius: 2.5, label: 'Pilar Basalt Tulwind' },
    { type: 'circle', x: tul.x + 52, z: tul.z - 42, radius: 2.5, label: 'Tebing Basalt Timur Tulwind' }
  );

  // ==========================================
  // 3. TREASURE CHESTS (Across all active continent & archipelago zones)
  // ==========================================
  const chestData = [
    { id: 'chest_village', pos: [14, 2.0, -52] as [number, number, number] }, // Alun-Alun Desa Sanctuary
    { id: 'chest_beach', pos: [20, 1.85, 47] as [number, number, number] }, // Pelabuhan Pier Head Platform
    { id: 'chest_ruins', pos: [145, 0, 5] as [number, number, number] }, // Ancient ruins altar
    { id: 'chest_forest', pos: [148, 0, 60] as [number, number, number] }, // Whispering Mystic Forest
    { id: 'chest_titan', pos: [-182, 0.2, -244] as [number, number, number] }, // Ancient Titan Basin
    { id: 'chest_valkragor', pos: [332, 2.5, 115] as [number, number, number] }, // Val-Kragor Keep Secret Vault
    { id: 'chest_thunderpeak', pos: [110, 4.5, -10] as [number, number, number] }, // Thunderpeak Mage Tower Relic
    { id: 'chest_solaria_palace', pos: [340, 2.0, -280] as [number, number, number] }, // Solaria Sultan Vault
    { id: 'chest_solaria', pos: [-358, 2.2, -456] as [number, number, number] }, // Kompleks Piramida Agung Solaria
    { id: 'chest_solaria_oasis', pos: [20, 0.5, -240] as [number, number, number] }, // Solaria Hidden Oasis
    { id: 'chest_dragoncaldera', pos: [cal.x, 3.0, 829 + calDz] as [number, number, number] }, // Dragon Caldera Hoard (Tepi Altar Rune)
    { id: 'chest_lighthouse', pos: [-218 + lhAnchor.dx, 6.2, 462 + lhAnchor.dz] as [number, number, number] }, // Peti Harta Karun Pulau Mercusuar
    { id: 'chest_pirate', pos: [-495 + pirAnchor.dx, 0.5, 620 + pirAnchor.dz] as [number, number, number] }, // Peti Harta Karun Bajak Laut
    { id: 'chest_astraea', pos: [-220, 2.0, -220] as [number, number, number] }, // Astraea Imperial Vault
    { id: 'chest_harbor_galleon', pos: [20, 1.85, 36] as [number, number, number] }, // Harbor Galleon Stash
    { id: 'chest_bridge', pos: [95, 2.0, -50] as [number, number, number] }, // Eastern River Approach Cache
    { id: 'chest_sandworm_cache', pos: [-840, 0.5, -260] as [number, number, number] }, // Ancient Sandworm Sinkhole Cache
    // Peti Harta Karun Eksplorasi 6 Kepulauan / Sub-Wilayah Baru (relatif terhadap ISLAND_ANCHORS)
    { id: 'chest_drevon_walls', pos: [drev.x + 16, 5.4, drev.z - 8] as [number, number, number] },
    { id: 'chest_feeders_inn', pos: [feeders.x - 2, 2.2, feeders.z - 12] as [number, number, number] },
    { id: 'chest_elemrone', pos: [elem.x, 2.6, elem.z - 6] as [number, number, number] },
    { id: 'chest_cobblers_way', pos: [cobb.x + 4, 3.8, cobb.z - 8] as [number, number, number] },
    { id: 'chest_fortund_keep', pos: [fkAnchor.x + 112, 6.4, fkAnchor.z - 125] as [number, number, number] },
    { id: 'chest_lamanglo', pos: [lam.x + 8, 5.0, lam.z - 6] as [number, number, number] },
    { id: 'chest_ne_fortress', pos: [nef.x - 2, 5.2, nef.z + 32] as [number, number, number] },
    { id: 'chest_dalger_outpost', pos: [dal.x - 40, 3.4, dal.z - 12] as [number, number, number] },
    { id: 'chest_tulwind_heights', pos: [tul.x + 8, 7.5, tul.z - 8] as [number, number, number] },
  ];

  const chestTarget = chestParent ?? scene;
  const chests: WorldObjects['chests'] = [];
  for (let c = 0; c < chestData.length; c++) {
    const cd = chestData[c];
    const { group, lidGroup } = createTreasureChestMesh();
    const cy = getSolidGroundHeight(cd.pos[0], cd.pos[2]);
    group.position.set(cd.pos[0], cy, cd.pos[2]);
    chestTarget.add(group);
    chests.push({
      id: cd.id,
      group,
      lid: lidGroup,
      opened: false,
      position: [cd.pos[0], cy, cd.pos[2]],
    });
    if (c % 2 === 1) {
      await checkCalderaYield(55, `Menempatkan Peti Harta Karun (${c + 1}/${chestData.length})...`);
    }
  }

  await hardYield();
  return { chests, lavaSurfaceMat, lavaEmbers };
}


async function populateWorldEntities(
  trueScene: THREE.Scene,
  scene: THREE.Group,
  terrainMesh: THREE.Mesh,
  getTerrainHeight: (x: number, z: number, forVisualMesh?: boolean) => number,
  dirLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight,
  decorativeProps: THREE.Object3D[],
  pointLights: THREE.PointLight[],
  onProgress?: (percent: number, statusText: string) => void
): Promise<WorldObjects> {
  const colliders: WorldCollider[] = [];
  const npcs: WorldNPC[] = [];
  const floatingCrystals: THREE.Mesh[] = [];
  const animatedProps: NonNullable<WorldObjects['animatedProps']> = [];
  const waterSystem = new WaterSystem((x, z, forVisual) => getTerrainHeight(x, z, forVisual));
  scene.add(waterSystem.group);

  const desaUtamaGroup = new THREE.Group();
  desaUtamaGroup.name = 'Zone_DesaUtama';
  scene.add(desaUtamaGroup);

  const astraeaGroup = new THREE.Group();
  astraeaGroup.name = 'Zone_Astraea';
  scene.add(astraeaGroup);

  const valKragorGroup = new THREE.Group();
  valKragorGroup.name = 'Zone_ValKragor';
  scene.add(valKragorGroup);

  const kotaSultanGroup = new THREE.Group();
  kotaSultanGroup.name = 'Zone_KotaSultan';
  scene.add(kotaSultanGroup);

  const piramidaSolariaGroup = new THREE.Group();
  piramidaSolariaGroup.name = 'Zone_PiramidaSolaria';
  scene.add(piramidaSolariaGroup);

  const mageTowerGroup = new THREE.Group();
  mageTowerGroup.name = 'Zone_MageTower';
  scene.add(mageTowerGroup);

  const sandwormCraterGroup = new THREE.Group();
  sandwormCraterGroup.name = 'Zone_SandwormCrater';
  scene.add(sandwormCraterGroup);

  const kalderaGroup = new THREE.Group();
  kalderaGroup.name = 'Zone_Kaldera';
  scene.add(kalderaGroup);

  const archipelagoGroup = new THREE.Group();
  archipelagoGroup.name = 'Zone_Archipelago';
  scene.add(archipelagoGroup);

  // ==========================================
  // 1. VAST AZURE OCEAN WATER PLANE & COASTAL HARBOR & SANCTUARY VILLAGE (31% - 34%)
  // ==========================================
  onProgress?.(31, 'Membangun Desa Utama & Pelabuhan Sanctuary (31%)...');
  await hardYield();
  const { oceanMesh } = await buildHarbor(desaUtamaGroup, getTerrainHeight, colliders, decorativeProps, waterSystem);
  onProgress?.(34, 'Membangun Alun-Alun & Rumah Desa Sanctuary (34%)...');
  await hardYield();
  await buildMainVillage(desaUtamaGroup, getTerrainHeight, colliders, decorativeProps, pointLights, npcs, waterSystem);

  // ==========================================
  // 2. GRAND IMPERIAL KINGDOM OF ASTRAEA (38%)
  // ==========================================
  onProgress?.(38, 'Membangun Ibukota Kerajaan Emas Astraea (38%)...');
  await hardYield();
  await buildAstraeaCastle(astraeaGroup, getTerrainHeight, colliders, decorativeProps, pointLights, npcs, waterSystem);

  // ==========================================
  // 3. FORTRESS VAL-KRAGOR & CASTLE RUINS (42%)
  // ==========================================
  onProgress?.(42, 'Membangun Desa Benteng Val-Kragor & Puing Kastil (42%)...');
  await hardYield();
  await buildValKragorFort(valKragorGroup, getTerrainHeight, colliders, decorativeProps, pointLights, npcs, floatingCrystals);

  // Jembatan & prop tepi jalan ditambahkan langsung ke root `scene` (ExteriorWorldGroup), bukan grup zona kota
  buildBridgesAndRoadProps(scene, getTerrainHeight, colliders);

  // ==========================================
  // 4. SOLARIA GOLDEN DESERT: VILLAGE, GRAND PALACE & SUNKEN PYRAMID (46%)
  // ==========================================
  onProgress?.(46, 'Membangun Piramida, Oase, & Istana Sultan Malik (46%)...');
  await hardYield();
  await buildDesertStructures(
    kotaSultanGroup,
    getTerrainHeight,
    colliders,
    decorativeProps,
    pointLights,
    npcs,
    waterSystem,
    piramidaSolariaGroup
  );

  // ==========================================
  // 5. TITAN LAKE & CANYON (49%)
  // ==========================================
  onProgress?.(49, 'Membangun Lembah Danau Titan & Kawah Cacing Purba (49%)...');
  await hardYield();
  await buildTitanLakeAndCanyon(
    sandwormCraterGroup,
    getTerrainHeight,
    colliders,
    decorativeProps,
    pointLights,
    npcs,
    animatedProps,
    mageTowerGroup
  );

  // ==========================================
  // 6. DRAGON CALDERA ARCHIPELAGO & 6 WILAYAH KEPULAUAN BARU (52% - 56%)
  // ==========================================
  onProgress?.(52, 'Membangun Gugusan Kepulauan Kaldera Naga & Nusantara (52%)...');
  await hardYield();
  const islandZoneGroups: WorldZoneGroup[] = [];
  const {
    chests,
    lavaSurfaceMat,
    lavaEmbers,
  } = await buildDragonCaldera(
    kalderaGroup,
    getTerrainHeight,
    colliders,
    decorativeProps,
    pointLights,
    onProgress,
    scene,
    archipelagoGroup,
    islandZoneGroups
  );

  // ==========================================
  // 7. SACRED SPRING, REGIONAL LANDMARKS & CHECKPOINTS (57% - 61%)
  // ==========================================
  onProgress?.(57, 'Menata Mata Air Suci & Kolam Teratai (57%)...');
  await hardYield();
  // 10. MATA AIR SUCI & TAMAN BUNGA ELDORIA (Plains Spring: [-144, -270])
  // Kolam air tawar melingkar kecil, tepian batu kali halus berlumut,
  // tumbuhan teratai air terapung, hamparan rumpun bunga liar (lavender, kamomil), dan 2 pohon willow rindang.
  // ==========================================
  const springCenter = { x: -144, z: -270 };
  const springGroup = new THREE.Group();
  springGroup.name = 'SacredSpring_Eldoria';

  // A. Kolam Air Tawar Jernih (Radius 5.5 unit)
  const springWaterGeo = new THREE.CircleGeometry(5.5, 32);
  springWaterGeo.rotateX(-Math.PI / 2);
  const springWaterMat = waterSystem.getCalmWaterMaterial('valley_pond', true);
  const springWater = new THREE.Mesh(springWaterGeo, springWaterMat);
  springWater.position.set(springCenter.x, -0.32, springCenter.z);
  springWater.userData.isWaterMesh = true;
  springGroup.add(springWater);

  // B. Tepian Kolam Batu Kali Halus Berlumut
  const mossyStoneMat = new THREE.MeshStandardMaterial({
    color: 0x576352,
    roughness: 0.85,
    flatShading: true,
  });
  const stoneCount = 28;
  for (let i = 0; i < stoneCount; i++) {
    if (i > 0 && i % 4 === 0) await cooperativeYield(4);
    const angle = (i / stoneCount) * Math.PI * 2;
    const r = 5.4 + (i % 3) * 0.25;
    const sx = springCenter.x + Math.cos(angle) * r;
    const sz = springCenter.z + Math.sin(angle) * r;
    const sy = getTerrainHeight(sx, sz);

    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55 + (i % 4) * 0.15, 0),
      mossyStoneMat
    );
    stone.position.set(sx, Math.max(sy, -0.25) + 0.2, sz);
    stone.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
    stone.castShadow = false;
    stone.userData.noCastShadow = true;
    stone.userData.isSmallProp = true;
    springGroup.add(stone);
  }

  // C. Teratai Air Mengapung di Atas Kolam (Water Lily Pads & Lotus Blossoms)
  const lilyPadMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const lotusPetalMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.5,
  });
  const lotusCenterMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.4,
    emissive: 0xeab308,
    emissiveIntensity: 0.4,
  });

  const lilyOffsets = [
    { dx: -1.8, dz: -1.2, r: 0.65, hasLotus: true },
    { dx: -0.8, dz: 1.5, r: 0.55, hasLotus: false },
    { dx: 1.5, dz: -1.8, r: 0.7, hasLotus: true },
    { dx: 2.2, dz: 0.8, r: 0.6, hasLotus: true },
    { dx: 0.5, dz: -2.4, r: 0.5, hasLotus: false },
    { dx: -2.4, dz: 1.0, r: 0.58, hasLotus: true },
    { dx: -1.2, dz: -2.8, r: 0.48, hasLotus: false },
    { dx: 1.8, dz: 2.1, r: 0.62, hasLotus: true },
  ];

  for (let li = 0; li < lilyOffsets.length; li++) {
    const l = lilyOffsets[li];
    const pad = new THREE.Mesh(new THREE.CircleGeometry(l.r, 14), lilyPadMat);
    pad.rotateX(-Math.PI / 2);
    pad.position.set(springCenter.x + l.dx, -0.28, springCenter.z + l.dz);
    springGroup.add(pad);

    if (l.hasLotus) {
      // Bunga teratai mekar (Lotus flower)
      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(springCenter.x + l.dx, -0.25, springCenter.z + l.dz);

      // Kelopak teratai
      for (let p = 0; p < 6; p++) {
        const pAng = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 4), lotusPetalMat);
        petal.position.set(Math.cos(pAng) * 0.12, 0.12, Math.sin(pAng) * 0.12);
        petal.rotation.set(0.4 * Math.sin(pAng), pAng, -0.4 * Math.cos(pAng));
        flowerGroup.add(petal);
      }
      // Putik kuning di tengah
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6), lotusCenterMat);
      core.position.y = 0.12;
      flowerGroup.add(core);

      springGroup.add(flowerGroup);
    }
    if (li % 3 === 0) await cooperativeYield(4);
  }

  // D. Hamparan Rumpun Bunga Liar Warna-Warni (Lavender Ungu & Kamomil Putih)
  onProgress?.(55, 'Menanam Hamparan Rumpun Bunga & Willow Rindang (55%)...');
  await cooperativeYield(4);

  const lavenderMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.6 });
  const chamomileMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const flowerStemMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8 });

  for (let f = 0; f < 36; f++) {
    if (f > 0 && f % 6 === 0) await cooperativeYield(4);
    const fAng = (f / 36) * Math.PI * 2 + (f % 5) * 0.3;
    const fDist = 6.8 + (f % 7) * 1.5;
    const fx = springCenter.x + Math.cos(fAng) * fDist;
    const fz = springCenter.z + Math.sin(fAng) * fDist;
    const fy = getTerrainHeight(fx, fz);

    const fCluster = new THREE.Group();
    fCluster.position.set(fx, fy, fz);

    const isLavender = f % 2 === 0;
    const blossomMat = isLavender ? lavenderMat : chamomileMat;

    // Batang
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 4), flowerStemMat);
    stem.position.y = 0.27;
    fCluster.add(stem);

    // Kuntum bunga
    if (isLavender) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 5), blossomMat);
      spike.position.y = 0.55;
      fCluster.add(spike);
    } else {
      const daisy = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 7), blossomMat);
      daisy.position.y = 0.55;
      fCluster.add(daisy);
      const daisyCore = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 6), lotusCenterMat);
      daisyCore.position.y = 0.57;
      fCluster.add(daisyCore);
    }

    springGroup.add(fCluster);
  }

  // E. 2 Pohon Willow Rindang Berdaun Teduh (Weeping Willows)
  const willowTreePositions: [number, number][] = [
    [-139, -263],
    [-150, -276],
  ];
  const willowWoodMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9, flatShading: true });
  const willowFoliageMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.8, flatShading: true });

  for (let widx = 0; widx < willowTreePositions.length; widx++) {
    const [wx, wz] = willowTreePositions[widx];
    const wy = getTerrainHeight(wx, wz);
    const willow = new THREE.Group();
    willow.position.set(wx, wy, wz);

    // Batang pohon melengkung anggun
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 4.8, 7), willowWoodMat);
    trunk.position.y = 2.4;
    trunk.rotation.z = widx === 0 ? 0.12 : -0.15;
    trunk.castShadow = true;
    willow.add(trunk);

    // Dahan utama rindang
    const canopyTop = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), willowFoliageMat);
    canopyTop.position.y = 5.6;
    canopyTop.scale.set(1.4, 0.9, 1.4);
    canopyTop.castShadow = true;
    willow.add(canopyTop);

    // Ranting dedaunan melambai menjuntai ke bawah (Cascading Willow Branches)
    for (let d = 0; d < 8; d++) {
      const dAng = (d / 8) * Math.PI * 2;
      const drape = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.8, 5), willowFoliageMat);
      drape.position.set(Math.cos(dAng) * 2.6, 3.8, Math.sin(dAng) * 2.6);
      drape.rotation.x = Math.PI; // Menghadap ke bawah
      drape.castShadow = true;
      willow.add(drape);
    }

    springGroup.add(willow);
    colliders.push({ type: 'circle', x: wx, z: wz, radius: 1.3, label: `Pohon Willow Mata Air ${widx + 1}` });
    await cooperativeYield(4);
  }

  // F. Cahaya Suci Lembut Mata Air (Soft Cyan Sacred Light)
  const springLight = new THREE.PointLight(0x38bdf8, 1.8, 30);
  springLight.position.set(springCenter.x, 2.5, springCenter.z);
  springGroup.add(springLight);

  scene.add(springGroup);

  // ==========================================
  // 10B. REGIONAL LANDMARK: LEMBAH BATU LUMUT (X: 600, Z: -120)
  // Formasi bongkahan granit alami berlumut, pohon rindang teduh, semak bunga, air terjun timur
  // ==========================================
  onProgress?.(58, 'Membentuk Lembah Batu Lumut Granit & Air Terjun (58%)...');
  await hardYield();

  const mossValleyGroup = new THREE.Group();
  mossValleyGroup.name = 'Region_MossValley';
  const mvDX = 135; // 600 - 465
  const mvDZ = -155; // -120 - 35

  const megalithStoneMat = new THREE.MeshStandardMaterial({
    color: 0x475545,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const mossCapMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    roughness: 0.85,
    flatShading: true,
  });

  for (let m = 0; m < 32; m++) {
    if (m > 0 && m % 6 === 0) await cooperativeYield(4);
    const angle = (m / 32) * Math.PI * 2 + ((m * 17) % 7) * 0.15;
    const r = 8.0 + ((m * 19) % 24);
    const mx = 465 + mvDX + Math.cos(angle) * r;
    const mz = 35 + mvDZ + Math.sin(angle) * r;
    const mRadius = 1.1 + ((m * 3) % 4) * 0.35;
    if (!isValidDryLand(mx, mz, mRadius + 0.5) || getDistanceToNearestRoad(mx, mz) < 9.5) continue;
    const my = getTerrainHeight(mx, mz);

    const megalith = new THREE.Group();
    megalith.position.set(mx, my, mz);
    megalith.rotation.y = (((m * 37) % 100) / 100) * Math.PI * 2;
    megalith.rotation.z = ((m % 5) - 2) * 0.06;

    // Natural mossy granite boulder using DodecahedronGeometry
    const boulder = new THREE.Mesh(
      new THREE.DodecahedronGeometry(mRadius * 1.4, 1),
      megalithStoneMat
    );
    boulder.scale.set(1.25, 0.85, 1.15);
    boulder.position.y = (mRadius * 1.4 * 0.85) / 2;
    boulder.castShadow = false;
    boulder.userData.noCastShadow = true;
    boulder.userData.isSmallProp = true;
    boulder.receiveShadow = true;
    megalith.add(boulder);

    // Natural moss cap overlay atop boulder
    const cap = new THREE.Mesh(
      new THREE.DodecahedronGeometry(mRadius * 1.3, 1),
      mossCapMat
    );
    cap.position.y = (mRadius * 1.4 * 0.85) * 0.72;
    cap.scale.set(1.2, 0.42, 1.1);
    megalith.add(cap);

    mossValleyGroup.add(megalith);
    colliders.push({ type: 'circle', x: mx, z: mz, radius: mRadius + 0.4, label: 'Bongkahan Batu Lumut Granit' });
  }

  // Shady trees and peaceful glade in Moss Rock Valley
  for (let tr = 0; tr < 12; tr++) {
    if (tr > 0 && tr % 4 === 0) await cooperativeYield(4);
    const angle = (tr / 12) * Math.PI * 2 + 0.3;
    const dist = 14 + (tr % 3) * 6;
    const tx = 465 + mvDX + Math.cos(angle) * dist;
    const tz = 35 + mvDZ + Math.sin(angle) * dist;
    if (!isValidDryLand(tx, tz, 1.5) || getDistanceToNearestRoad(tx, tz) < 9.5) continue;
    const ty = getTerrainHeight(tx, tz);
    const tree = createTreeMesh(tr % 2 === 0 ? 'fantasy' : 'oak');
    tree.position.set(tx, ty, tz);
    const scale = 0.9 + (tr % 4) * 0.15;
    tree.scale.set(scale, scale, scale);
    tree.rotation.y = tr * 1.3;
    mossValleyGroup.add(tree);
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 0.7 * scale, label: 'Pohon Lembah Batu Lumut' });
  }

  // Lush flowering shrubs & flora
  const shrubGeo = new THREE.DodecahedronGeometry(0.7, 0);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8, flatShading: true });
  const flowerColors = [0xe879f9, 0x38bdf8, 0xfacc15, 0xf43f5e];
  for (let s = 0; s < 18; s++) {
    if (s > 0 && s % 6 === 0) await cooperativeYield(4);
    const sAngle = (s / 18) * Math.PI * 2 + 0.5;
    const sDist = 6 + (s % 5) * 4.5;
    const sx = 465 + mvDX + Math.cos(sAngle) * sDist;
    const sz = 35 + mvDZ + Math.sin(sAngle) * sDist;
    if (!isValidDryLand(sx, sz, 1.0) || getDistanceToNearestRoad(sx, sz) < 9.5) continue;
    const sy = getTerrainHeight(sx, sz);
    const shrub = new THREE.Mesh(shrubGeo, shrubMat);
    shrub.position.set(sx, sy + 0.35, sz);
    const sScale = 0.7 + (s % 3) * 0.3;
    shrub.scale.set(sScale, sScale * 0.8, sScale);
    mossValleyGroup.add(shrub);

    const blossomMat = new THREE.MeshBasicMaterial({ color: flowerColors[s % flowerColors.length] });
    const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), blossomMat);
    blossom.position.set(sx, sy + 0.35 + 0.5 * sScale, sz);
    mossValleyGroup.add(blossom);
  }

  // Air Terjun Kecil dari Dinding Tebing Timur
  const waterfallCliffY = getTerrainHeight(485 + mvDX, 35 + mvDZ);
  const waterfallBasinY = getTerrainHeight(470 + mvDX, 35 + mvDZ);
  const waterfallHeight = Math.max(4.0, waterfallCliffY - waterfallBasinY + 2.0);

  const waterfallGeo = new THREE.PlaneGeometry(3.5, waterfallHeight, 4, 12);
  const waterfallMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.78,
    roughness: 0.1,
  });
  const waterfallMesh = new THREE.Mesh(waterfallGeo, waterfallMat);
  waterfallMesh.position.set(476 + mvDX, (waterfallCliffY + waterfallBasinY) / 2, 35 + mvDZ);
  waterfallMesh.rotation.y = -Math.PI / 2;
  mossValleyGroup.add(waterfallMesh);

  const basinPoolGeo = new THREE.CircleGeometry(6.5, 24);
  basinPoolGeo.rotateX(-Math.PI / 2);
  const basinPool = new THREE.Mesh(basinPoolGeo, waterSystem.getCalmWaterMaterial('valley_pond', true));
  basinPool.position.set(470 + mvDX, waterfallBasinY + 0.1, 35 + mvDZ);
  basinPool.userData.isWaterMesh = true;
  mossValleyGroup.add(basinPool);
  waterSystem.registerCalmCircle({
    id: 'moss_valley_basin',
    x: 470 + mvDX,
    z: 35 + mvDZ,
    radius: 6.5,
    surfaceY: waterfallBasinY + 0.1,
    waterType: 'pond',
    preset: 'valley_pond',
  });

  scene.add(mossValleyGroup);
  await cooperativeYield(4);

  // ==========================================
  // 10C. REGIONAL LANDMARK: HUTAN KABUT ELDORIA PEDALAMAN (X: 668, Z: -265)
  // Digeser jauh ke pedalaman (>= 45+ unit dari pantai); 0% plane kabut datar melayang!
  // ==========================================
  onProgress?.(59, 'Menumbuhkan Hutan Kabut Eldoria & Puing Kastil (59%)...');
  await hardYield();

  const mfCenterX = 668;
  const mfCenterZ = -265;
  const mistForestTreesData: { x: number; y: number; z: number; scale: number; rotationY: number }[] = [];
  for (let t = 0; t < 170; t++) {
    if (t > 0 && t % 20 === 0) await cooperativeYield(4);
    const angle = (t / 170) * Math.PI * 2 * 13;
    const r = 10 + Math.sqrt((t + 1) / 170) * 62;
    const tx = mfCenterX + Math.cos(angle) * r;
    const tz = mfCenterZ + Math.sin(angle) * r;
    if (isPointOnRoad(tx, tz) || getDistanceToNearestRoad(tx, tz) < 8.8 || !isValidDryLand(tx, tz, 1.5)) continue;
    const ty = getTerrainHeight(tx, tz);
    const scale = 0.9 + ((t * 7) % 6) * 0.14;

    mistForestTreesData.push({
      x: tx,
      y: ty,
      z: tz,
      scale,
      rotationY: (((t * 29) % 100) / 100) * Math.PI * 2,
    });
    colliders.push({ type: 'circle', x: tx, z: tz, radius: 0.65 * scale, label: 'Pohon Hutan Kabut' });
  }
  const mistForestTreesMesh = createInstancedVillageTrees(mistForestTreesData);
  mistForestTreesMesh.castShadow = false;
  mistForestTreesMesh.userData.isFarFoliage = true;
  scene.add(mistForestTreesMesh);
  await cooperativeYield(4);

  // ==========================================
  // 10D. REGIONAL LANDMARK: RERUNTUHAN KUIL KUNO TIMUR (X: 456, Z: -62)
  // Direlokasi aman >= 35 unit dari jalan raya, desain kuil terbuka tanpa invisible barrier
  // ==========================================
  const castleRuinsGroup = new THREE.Group();
  castleRuinsGroup.name = 'Region_CastleRuins';
  createAncientTempleRuinsComplex(castleRuinsGroup, 456, -62, getTerrainHeight, colliders, {
    tileCount: 22,
    archCount: 3,
    pillarCount: 8,
    seedOffset: 7,
  });
  scene.add(castleRuinsGroup);

  // ==========================================
  // 11. REGIONAL CHECKPOINT & WAYPOINT TELEPORTATION MONUMENTS (60%)
  // ==========================================
  onProgress?.(60, 'Menyiapkan Pos Penjaga & Monumen Checkpoint (60%)...');
  await hardYield();

  const checkpoints: WorldCheckpoint[] = [];

  const CHECKPOINT_DEFINITIONS: {
    id: string;
    name: string;
    nameId: string;
    pos: [number, number];
  }[] = [
      {
        id: 'wp_village',
        name: 'Sanctuary Village Plaza',
        nameId: 'Alun-Alun Desa Sanctuary Eldoria',
        pos: [40, -40],
      },
      {
        id: 'wp_harbor',
        name: 'Sanctuary Coastal Harbor',
        nameId: 'Dermaga & Pelabuhan Sanctuary',
        pos: [20, 20],
      },
      {
        id: 'wp_sacred_spring',
        name: 'Sacred Spring & Eldoria Flower Gardens',
        nameId: 'Mata Air Suci & Taman Bunga Eldoria',
        pos: [140, -520],
      },
      {
        id: 'wp_titan',
        name: 'Ancient Titan Lake Valley',
        nameId: 'Lembah Danau Titan Kuno',
        pos: [60, -820],
      },
      {
        id: 'wp_astraea',
        name: 'Grand Imperial Capital Astraea',
        nameId: 'Ibukota Kerajaan Emas Astraea',
        pos: [575, -447],
      },
      {
        id: 'wp_valkragor',
        name: 'Val-Kragor Fortress Plaza',
        nameId: 'Alun-Alun Benteng Val-Kragor',
        pos: [580, 130],
      },
      {
        id: 'wp_thunderpeak',
        name: 'Thunderpeak Spire & Mage Tower',
        nameId: 'Mage Tower Puncak Halilintar',
        pos: [270, -236],
      },
      {
        id: 'wp_solaria_village',
        name: 'Solaria Desert Village & Bazaar',
        nameId: 'Desa Bazaar Gurun Solaria',
        pos: [-540, -420],
      },
      {
        id: 'wp_solaria_palace',
        name: 'Solaria Grand Sultan Palace',
        nameId: 'Istana Sultan Malik',
        pos: [-540, -468],
      },
      {
        id: 'wp_solaria',
        name: 'Great Pyramid Complex of Solaria',
        nameId: 'Kompleks Piramida Agung Solaria',
        pos: [-358, -455],
      },
      {
        id: 'wp_solaria_oasis',
        name: 'Solaria Hidden Oasis',
        nameId: 'Oase Solaria',
        pos: [-420, -350],
      },
      {
        id: 'wp_dragoncaldera',
        name: 'Dragonfang Caldera Archipelago',
        nameId: 'Kepulauan Kaldera Naga (Lv. 12)',
        pos: [ISLAND_ANCHORS.caldera.x, 738 + ISLAND_ANCHORS.caldera.dz],
      },
      {
        id: 'wp_lighthouse_island',
        name: 'Sailor Reef & Lighthouse Island',
        nameId: 'Pulau Mercusuar & Karang Pelaut',
        pos: [ISLAND_ANCHORS.lighthouse_island.x + 8, ISLAND_ANCHORS.lighthouse_island.z],
      },
      {
        id: 'wp_pirate_island',
        name: 'Pirate Ruins Island',
        nameId: 'Pulau Reruntuhan Bajak Laut',
        pos: [ISLAND_ANCHORS.pirate_island.x + 12, ISLAND_ANCHORS.pirate_island.z],
      },
      {
        id: 'wp_rocky_reef',
        name: 'Craggy Reef Stacks',
        nameId: 'Pulau Karang Terjal',
        pos: [ISLAND_ANCHORS.rocky_reef_island.x + 8, ISLAND_ANCHORS.rocky_reef_island.z],
      },
      {
        id: 'wp_drevon_walls',
        name: 'Drevon Walls',
        nameId: 'Benteng Drevon Walls',
        pos: [ISLAND_ANCHORS.drevon_walls.x, ISLAND_ANCHORS.drevon_walls.z + 24],
      },
      {
        id: 'wp_feeders_inn',
        name: 'Feeders Inn Bay',
        nameId: 'Teluk Feeders Inn',
        pos: [ISLAND_ANCHORS.feeders_inn.x, ISLAND_ANCHORS.feeders_inn.z + 4],
      },
      {
        id: 'wp_elemrone',
        name: 'Elemrone Harbor',
        nameId: 'Pesisir Elemrone',
        pos: [ISLAND_ANCHORS.elemrone.x, ISLAND_ANCHORS.elemrone.z],
      },
      {
        id: 'wp_cobblers_way',
        name: 'Cobblers Way',
        nameId: 'Jalur Cobblers Way',
        pos: [ISLAND_ANCHORS.cobblers_way.x + 6, ISLAND_ANCHORS.cobblers_way.z],
      },
      {
        id: 'wp_fortund_keep',
        name: 'Fortund Keep',
        nameId: 'Benteng Fortund Keep',
        pos: [-2230, -915],
      },
      {
        id: 'wp_lamanglo',
        name: 'Lamanglo',
        nameId: 'Pulau Karat Lamanglo',
        pos: [ISLAND_ANCHORS.lamanglo.x - 10, ISLAND_ANCHORS.lamanglo.z + 14],
      },
      {
        id: 'wp_ne_fortress',
        name: 'Northeast Bastion Island',
        nameId: 'Pulau Benteng Timur Laut',
        pos: [1330, -800],
      },
      {
        id: 'wp_dalger_outpost',
        name: 'Dalger Outpost',
        nameId: 'Pulau Pos Timur (Dalger)',
        pos: [1290, 26],
      },
      {
        id: 'wp_tulwind_heights',
        name: 'Tulwind Heights',
        nameId: 'Pegunungan Tulwind Heights',
        pos: [ISLAND_ANCHORS.tulwind_heights.x, ISLAND_ANCHORS.tulwind_heights.z + 10],
      },
      {
        id: 'wp_boss_crater',
        name: 'Ancient Colosseum Ruins (Titan Kuno)',
        nameId: 'Gerbang Luar Colosseum World Boss (Lv. 10)',
        pos: [205, -436],
      },
      {
        id: 'wp_sandworm',
        name: 'Solaria Whirlwind Crater',
        nameId: 'Tepi Kawah Pusaran Solaria (Jarrus)',
        pos: [-840, -184],
      },
      {
        id: 'wp_canyon',
        name: 'Ancient Canyon',
        nameId: 'Kanyon Kuno',
        pos: [-320, -650],
      },
      {
        id: 'wp_mist_forest',
        name: 'Eldoria Mist Forest',
        nameId: 'Hutan Kabut Eldoria',
        pos: [668, -265],
      },
      {
        id: 'wp_abandoned_castle',
        name: 'Abandoned Castle Ruins',
        nameId: 'Puing Kastil Terbengkalai',
        pos: [580, -60],
      },
      {
        id: 'wp_moss_valley',
        name: 'Moss Rock Valley',
        nameId: 'Lembah Batu Lumut',
        pos: [680, -160],
      },
    ];

  // Invisible Checkpoint & Fast Travel Destination Metadata (No 3D Meshes Spawned)
  CHECKPOINT_DEFINITIONS.forEach((cpDef) => {
    const cy = getTerrainHeight(cpDef.pos[0], cpDef.pos[1]);
    checkpoints.push({
      id: cpDef.id,
      name: cpDef.name,
      nameId: cpDef.nameId,
      position: [cpDef.pos[0], cy, cpDef.pos[1]],
      unlocked: false,
    });
  });

  // Cuaca & partikel ambien kini ditangani terpadu per bioma oleh Pooled Biome Weather di GameEngine
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xfff59d,
    size: 0.01,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  particles.visible = false;
  scene.add(particles);

  // Frustum Culling on all meshes & Dynamic PointLights registration
  scene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.frustumCulled = true;
    }
    if ((child as THREE.PointLight).isPointLight) {
      pointLights.push(child as THREE.PointLight);
    }
  });

  // Build all 7 GTA-style isolated interiors & glowing exterior entrance markers
  const astLayout = getLandmarkLayout('astraea');
  const astCx = astLayout?.x ?? 575;
  const astCz = astLayout?.z ?? -495;
  const vkBaseY = getTerrainHeight(580, 130);
  const vkForgeY = getTerrainHeight(546, 108);
  const astBaseY = getTerrainHeight(astCx, astCz);
  const astTavY = getTerrainHeight(astCx + 48, astCz + 46);
  const solBaseY = getTerrainHeight(-540, -506);
  const mtBaseY = getTerrainHeight(270, -260);

  const entranceConfigs: Record<string, EntrancePortalConfig> = {
    valkragor_command_hall: {
      id: 'door_valkragor_keep',
      roomId: 'valkragor_command_hall',
      label: 'Aula Komandan Val-Kragor',
      exteriorDoorPos: { x: 580, y: vkBaseY + 0.06, z: 152.2 },
      exteriorReturnSpawn: { x: 580, y: vkBaseY + 0.2, z: 148.2, rotationY: Math.PI },
      colorHex: 0xf59e0b,
    },
    valkragor_blacksmith: {
      id: 'door_valkragor_forge',
      roomId: 'valkragor_blacksmith',
      label: 'Bengkel Pandai Besi Val-Kragor',
      exteriorDoorPos: { x: 554.0, y: vkForgeY + 0.06, z: 108 },
      exteriorReturnSpawn: { x: 557.8, y: vkForgeY + 0.2, z: 108, rotationY: Math.PI / 2 },
      colorHex: 0xf97316,
    },
    astraea_imperial_palace: {
      id: 'door_astraea_palace',
      roomId: 'astraea_imperial_palace',
      label: 'Istana Kaisar Astraea',
      exteriorDoorPos: { x: astCx, y: astBaseY + 0.06, z: astCz - 22.2 },
      exteriorReturnSpawn: { x: astCx, y: astBaseY + 0.2, z: astCz - 17.8, rotationY: 0 },
      colorHex: 0xfbbf24,
    },
    astraea_tavern: {
      id: 'door_astraea_tavern',
      roomId: 'astraea_tavern',
      label: 'Tavern & Toko Ibukota',
      exteriorDoorPos: { x: astCx + 48, y: astTavY + 0.06, z: astCz + 56.2 },
      exteriorReturnSpawn: { x: astCx + 48, y: astTavY + 0.2, z: astCz + 60.5, rotationY: 0 },
      colorHex: 0xf59e0b,
    },
    solaria_sultan_palace: {
      id: 'door_solaria_palace',
      roomId: 'solaria_sultan_palace',
      label: 'Istana Sultan Solaria',
      exteriorDoorPos: { x: -540, y: solBaseY + 0.28, z: -523.5 },
      exteriorReturnSpawn: { x: -540, y: solBaseY + 0.25, z: -518.5, rotationY: Math.PI },
      colorHex: 0xfbbf24,
    },
    solaria_merchant_bazaar: {
      id: 'door_solaria_bazaar',
      roomId: 'solaria_merchant_bazaar',
      label: 'Bazar & Saudagar Gurun',
      exteriorDoorPos: { x: -501.5, y: solBaseY + 0.06, z: -482 },
      exteriorReturnSpawn: { x: -505.8, y: solBaseY + 0.2, z: -482, rotationY: -Math.PI / 2 },
      colorHex: 0x14b8a6,
    },
    mage_tower_interior: {
      id: 'door_mage_tower',
      roomId: 'mage_tower_interior',
      label: 'Menara Sihir (4 Lantai)',
      exteriorDoorPos: { x: 270, y: mtBaseY + 0.06, z: -241.8 },
      exteriorReturnSpawn: { x: 270, y: mtBaseY + 0.2, z: -237.5, rotationY: 0 },
      colorHex: 0x38bdf8,
    },
  };

  const interiorManager = new InteriorManager(trueScene, scene, entranceConfigs);

  // Merge static walls, buildings, & pillars per material in each major city zone with time-slicing (12-14ms)
  onProgress?.(60, 'Menggabungkan Geometri Kota & Benteng...');
  await yieldToMain();
  const mergeExclude: THREE.Object3D[] = [
    ...animatedProps.map((ap) => ap.mesh),
    ...floatingCrystals,
    ...decorativeProps,
    ...chests.map((ch) => ch.group),
  ];
  for (const zg of [
    desaUtamaGroup,
    astraeaGroup,
    valKragorGroup,
    kotaSultanGroup,
    piramidaSolariaGroup,
    mageTowerGroup,
    kalderaGroup,
    castleRuinsGroup,
  ]) {
    await mergeStaticMeshesInGroupAsync(zg, { excludeObjects: mergeExclude, namePrefix: zg.name }, 12);
    await yieldToMain();
  }

  const zoneGroups: WorldZoneGroup[] = [
    { id: 'desa_utama', group: desaUtamaGroup, centerX: 20, centerZ: -20, radius: 95 },
    { id: 'astraea', group: astraeaGroup, centerX: astCx, centerZ: astCz, radius: 130 },
    { id: 'val_kragor', group: valKragorGroup, centerX: 580, centerZ: 130, radius: 90 },
    { id: 'kota_sultan', group: kotaSultanGroup, centerX: -540, centerZ: -506, radius: 115 },
    { id: 'piramida_solaria', group: piramidaSolariaGroup, centerX: -358, centerZ: -492, radius: 75 },
    { id: 'mage_tower', group: mageTowerGroup, centerX: 270, centerZ: -260, radius: 65 },
    { id: 'sandworm_crater', group: sandwormCraterGroup, centerX: -840, centerZ: -260, radius: 100 },
    {
      id: 'kaldera',
      group: kalderaGroup,
      centerX: ISLAND_ANCHORS.caldera.x,
      centerZ: ISLAND_ANCHORS.caldera.z,
      radius: 210,
    },
    ...islandZoneGroups,
    { id: 'castle_ruins', group: castleRuinsGroup, centerX: 456, centerZ: -62, radius: 70 },
  ];

  // Spawn unified 45+ Exterior NPCs across all 5 towns/hubs AFTER all walkable plazas & piers are registered
  spawnExteriorNpcRoster(scene, npcs, colliders);
  const elderNpc = npcs.find((n) => n.id === 'elder_vaelen');
  const fallbackElderGroup = elderNpc ? elderNpc.group : new THREE.Group();
  const fallbackElderPos: [number, number, number] = elderNpc ? elderNpc.position : [22, 2.0, -84.2];

  return {
    scene: trueScene,
    exteriorWorldGroup: scene,
    zoneGroups,
    interiorManager,
    animatedProps,
    terrainMesh,
    oceanMesh,
    waterSystem,
    chests,
    npc: {
      id: 'elder_vaelen',
      group: fallbackElderGroup,
      position: fallbackElderPos,
    },
    npcs,
    colliders,
    floatingCrystals,
    checkpoints,
    particles,
    lavaSurfaceMat,
    lavaEmbers,
    decorativeProps,
    pointLights,
    dirLight,
    hemiLight,
    getTerrainHeight: (x: number, z: number, currentY?: number) => getSolidGroundHeight(x, z, currentY),
  };
}

