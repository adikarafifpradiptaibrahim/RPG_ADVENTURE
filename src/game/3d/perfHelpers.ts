import * as THREE from 'three';
import type { PlayerMeshObjects } from './models';
import type { GraphicsPresetId } from '../graphicsSettings';

// ============================================================================
// 1. ZERO-GC BODY/BONE CACHE PER playerMesh.group
// ============================================================================

const bodyNodesCache = new WeakMap<THREE.Object3D, THREE.Object3D[]>();

export function getCachedBodyNodes(playerMesh: PlayerMeshObjects | null | undefined): THREE.Object3D[] {
  if (!playerMesh?.group) return [];
  let cached = bodyNodesCache.get(playerMesh.group);
  if (cached) return cached;

  cached = [];
  const bodyRef = (playerMesh as unknown as { body?: THREE.Object3D }).body;
  playerMesh.group.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Group) {
      const lc = child.name.toLowerCase();
      if (
        lc.includes('body') ||
        lc.includes('torso') ||
        lc.includes('chest') ||
        child === bodyRef
      ) {
        cached!.push(child);
      }
    }
  });
  bodyNodesCache.set(playerMesh.group, cached);
  return cached;
}

export function sanitizePlayerPitchRollCached(
  playerMesh: PlayerMeshObjects | null | undefined,
  keepPitch: boolean
): void {
  const nodes = getCachedBodyNodes(playerMesh);
  for (let i = 0; i < nodes.length; i++) {
    const child = nodes[i];
    if (!keepPitch) child.rotation.x = 0;
    child.rotation.z = 0;
  }
}

// ============================================================================
// 2. NAMEPLATE CREATION PER-FRAME BUDGET (MAX 1 CanvasTexture PER FRAME)
// ============================================================================

let nameplateBudgetFrame = -1;
let nameplateCreatedCount = 0;

export function canCreateNameplateThisFrame(frameCount: number): boolean {
  if (nameplateBudgetFrame !== frameCount) {
    nameplateBudgetFrame = frameCount;
    nameplateCreatedCount = 0;
  }
  return nameplateCreatedCount < 1;
}

export function markNameplateCreatedThisFrame(frameCount: number): void {
  if (nameplateBudgetFrame !== frameCount) {
    nameplateBudgetFrame = frameCount;
    nameplateCreatedCount = 0;
  }
  nameplateCreatedCount++;
}

// ============================================================================
// 3. DYNAMIC POINTLIGHT BUDGETER & REGISTRATION (ZERO-ALLOCATION)
// ============================================================================

const _scratchLightPos = new THREE.Vector3();
const _topLightIndices = new Int32Array(8);
const _topLightDistSq = new Float64Array(8);

function isDecorativeLampColor(hex: number): boolean {
  return (
    hex === 0xffecb3 ||
    hex === 0xffd600 ||
    hex === 0xf59e0b ||
    hex === 0xff7700 ||
    hex === 0xff8800 ||
    hex === 0xffaa00 ||
    hex === 0xff7a00 ||
    hex === 0xffb74d ||
    hex === 0xfffbeb
  );
}

export function collectExteriorPointLights(
  root: THREE.Object3D | null | undefined,
  targetList: THREE.PointLight[]
): void {
  if (!root) return;
  const seen = new Set<THREE.PointLight>(targetList);
  root.updateMatrixWorld(true);
  root.traverse((child) => {
    if ((child as THREE.PointLight).isPointLight) {
      const pl = child as THREE.PointLight;
      if (!seen.has(pl)) {
        seen.add(pl);
        targetList.push(pl);
      }
      pl.getWorldPosition(_scratchLightPos);
      pl.userData._wx = _scratchLightPos.x;
      pl.userData._wz = _scratchLightPos.z;
    }
  });
}

export function applyPointLightBudget(
  lights: THREE.PointLight[],
  playerX: number,
  playerZ: number,
  isNightOrDusk: boolean,
  preset: GraphicsPresetId,
  isInInterior: boolean
): void {
  if (isInInterior || lights.length === 0) return;

  const isLow = preset === 'low';
  const isMedium = preset === 'medium';

  const maxActive = isLow ? 1 : isMedium ? (isNightOrDusk ? 3 : 1) : 6;
  const maxDist = isLow ? 32 : isMedium ? 42 : 90;
  const maxDistSq = maxDist * maxDist;

  for (let k = 0; k < maxActive; k++) {
    _topLightIndices[k] = -1;
    _topLightDistSq[k] = maxDistSq;
  }

  for (let i = 0; i < lights.length; i++) {
    const light = lights[i];
    if (light.visible) light.visible = false;

    const hex = light.color.getHex();
    const isLamp = isDecorativeLampColor(hex);
    // Decorative village/path lanterns stay off in daytime on Low & Medium
    if (isLamp && !isNightOrDusk && (isLow || isMedium)) {
      continue;
    }

    let wx = light.userData._wx as number | undefined;
    let wz = light.userData._wz as number | undefined;
    if (wx === undefined || wz === undefined) {
      light.getWorldPosition(_scratchLightPos);
      wx = _scratchLightPos.x;
      wz = _scratchLightPos.z;
      light.userData._wx = wx;
      light.userData._wz = wz;
    }

    const dx = wx - playerX;
    const dz = wz - playerZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > maxDistSq) continue;

    // Insert into fixed-size nearest array without allocating
    let worstSlot = -1;
    let worstDist = -1;
    for (let k = 0; k < maxActive; k++) {
      if (_topLightIndices[k] === -1) {
        worstSlot = k;
        break;
      }
      if (_topLightDistSq[k] > worstDist) {
        worstDist = _topLightDistSq[k];
        worstSlot = k;
      }
    }
    if (worstSlot !== -1 && (_topLightIndices[worstSlot] === -1 || dSq < _topLightDistSq[worstSlot])) {
      _topLightIndices[worstSlot] = i;
      _topLightDistSq[worstSlot] = dSq;
    }
  }

  for (let k = 0; k < maxActive; k++) {
    const idx = _topLightIndices[k];
    if (idx !== -1) {
      lights[idx].visible = true;
    }
  }
}

// ============================================================================
// 4. ZERO-GC PERFORMANCE TELEMETRY SNAPSHOT (window.__eldoriaPerfDebug)
// ============================================================================

export interface EldoriaPerfDebug {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  activePointLights: number;
  visibleEnemies: number;
  preset: string;
}

const perfDebugSingleton: EldoriaPerfDebug = {
  fps: 60,
  frameTimeMs: 16.7,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  activePointLights: 0,
  visibleEnemies: 0,
  preset: 'medium',
};

export function updatePerfDebugSnapshot(opts: {
  fps: number;
  avgFrameMs: number;
  renderer: THREE.WebGLRenderer;
  lights: THREE.PointLight[];
  skillVfxLight?: THREE.PointLight | null;
  enemies: Array<{ mesh: { visible: boolean } }>;
  preset: string;
}): void {
  let activeLights = 0;
  for (let i = 0; i < opts.lights.length; i++) {
    if (opts.lights[i].visible) activeLights++;
  }
  if (opts.skillVfxLight && opts.skillVfxLight.visible && opts.skillVfxLight.intensity > 0.01) {
    activeLights++;
  }

  let visEnemies = 0;
  for (let i = 0; i < opts.enemies.length; i++) {
    if (opts.enemies[i].mesh.visible) visEnemies++;
  }

  const info = opts.renderer.info;
  perfDebugSingleton.fps = opts.fps;
  perfDebugSingleton.frameTimeMs = Math.round(opts.avgFrameMs * 10) / 10;
  perfDebugSingleton.drawCalls = info.render.calls;
  perfDebugSingleton.triangles = info.render.triangles;
  perfDebugSingleton.geometries = info.memory.geometries;
  perfDebugSingleton.textures = info.memory.textures;
  perfDebugSingleton.activePointLights = activeLights;
  perfDebugSingleton.visibleEnemies = visEnemies;
  perfDebugSingleton.preset = opts.preset;

  if (typeof window !== 'undefined') {
    (window as unknown as { __eldoriaPerfDebug?: EldoriaPerfDebug }).__eldoriaPerfDebug = perfDebugSingleton;
  }
}
