import * as THREE from 'three';
import {
  WORLD_BOUNDS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WATER_LEVEL,
  NATURAL_POND_SITES,
  RIVER_SPLINES,
  getBiomeAt,
  getDistanceToRiver,
  distToSegment,
} from './worldData';
import { ISLAND_ANCHORS, WERNER_PASS_ANCHOR } from './worldLayoutConfig';

export type WaterQualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type WaterType = 'ocean' | 'river' | 'lake' | 'pond' | 'none';
export type CalmWaterPreset = 'glacial_titan' | 'desert_oasis' | 'valley_pond' | 'fountain';

export interface WaterInfoResult {
  inWater: boolean;
  surfaceY: number;
  depth: number;
  waterType: WaterType;
  flowDirX: number;
  flowDirZ: number;
  biomeTint?: CalmWaterPreset;
}

export interface RiverWaterDef {
  id: string;
  points: [number, number][];
  width: number;
  surfaceY: number;
}

export interface CalmCircleWaterDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  surfaceY: number;
  waterType: 'lake' | 'pond';
  preset: CalmWaterPreset;
}

export interface CalmBoxWaterDef {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  bedY: number;
  preset: CalmWaterPreset;
}

export interface WaterQueryOptions {
  isInInterior?: boolean;
  walkableSurfaceY?: number;
  terrainYHint?: number;
}

// ============================================================================
// OCEAN MASK TEXTURE & BATHYMETRY LOOKUP GRID (512x512, 262KB, WebGL1+2 SAFE)
// ============================================================================
const MASK_W = 512;
const MASK_H = 512;

const RIVER_FLOW_WIDTHS: Record<string, number> = {
  river_nw: 14.5,
  river_desert: 13.8,
  river_east: 14.2,
  river_south: 14.8,
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Exact Ocean Wave Height Function (MUST stay 100% synchronized with Ocean Vertex Shader!).
 * `waveDamp` smoothly scales wave amplitude to 0 along beaches and river estuaries.
 */
export function computeRawOceanWave(
  x: number,
  z: number,
  time: number,
  tier: WaterQualityTier
): number {
  if (tier === 'low') return 0;
  let w = Math.sin(x * 0.085 + z * 0.045 + time * 1.45) * 0.24;
  w += Math.cos(x * 0.04 - z * 0.095 + time * 1.15) * 0.18;
  if (tier === 'high' || tier === 'ultra') {
    w += Math.sin((x - z) * 0.15 + time * 2.1) * 0.08;
  }
  return w;
}

// ============================================================================
// SHARED GLSL SNIPPETS
// ============================================================================
const GLSL_OCEAN_WAVE_FN = /* glsl */ `
float computeOceanWave(vec2 xz, float t, float tier) {
  if (tier < 0.5) return 0.0;
  float w = sin(xz.x * 0.085 + xz.y * 0.045 + t * 1.45) * 0.24;
  w += cos(xz.x * 0.040 - xz.y * 0.095 + t * 1.15) * 0.18;
  if (tier >= 1.5) {
    w += sin((xz.x - xz.y) * 0.150 + t * 2.10) * 0.08;
  }
  return w;
}

vec3 computeOceanWaveNormal(vec2 xz, float t, float tier, float ampScale) {
  if (tier < 0.5) return vec3(0.0, 1.0, 0.0);
  float dwdx = 0.085 * cos(xz.x * 0.085 + xz.y * 0.045 + t * 1.45) * 0.24;
  float dwdz = 0.045 * cos(xz.x * 0.085 + xz.y * 0.045 + t * 1.45) * 0.24;
  float s2 = sin(xz.x * 0.040 - xz.y * 0.095 + t * 1.15) * 0.18;
  dwdx -= 0.040 * s2;
  dwdz += 0.095 * s2;
  if (tier >= 1.5) {
    float c3 = cos((xz.x - xz.y) * 0.150 + t * 2.10) * 0.08;
    dwdx += 0.150 * c3;
    dwdz -= 0.150 * c3;
  }
  return normalize(vec3(-dwdx * ampScale, 1.0, -dwdz * ampScale));
}
`;

const OCEAN_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
uniform vec2 uOceanCenter;
uniform float uIsSkirt;

attribute vec3 aWaterMeta; // x = waveDamp (0..1), y = depth01 (0..1), z = oceanMask (0..1)

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vWaveHeight;
varying float vWaveDamp;
varying float vDepth01;
varying float vMaskHint;

${GLSL_OCEAN_WAVE_FN}

void main() {
  vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
  vec2 wXZ = worldPos4.xz;

  float radialFade = 1.0;
  float waveDamp = 0.0;
  float depth01 = 1.0;
  float maskHint = 1.0;

  if (uIsSkirt < 0.5) {
    // High-detail follow grid fades wave displacement smoothly near its outer edge [140..176]
    // so the join with the distant ocean skirt is completely seamless.
    float maxRel = max(abs(wXZ.x - uOceanCenter.x), abs(wXZ.y - uOceanCenter.y));
    radialFade = 1.0 - smoothstep(140.0, 176.0, maxRel);
    waveDamp = aWaterMeta.x * radialFade;
    depth01 = aWaterMeta.y;
    maskHint = aWaterMeta.z;
  }

  float waveY = computeOceanWave(wXZ, uTime, uQualityTier) * waveDamp;
  worldPos4.y += waveY;

  vWorldPos = worldPos4.xyz;
  vWaveNormal = uIsSkirt < 0.5
    ? computeOceanWaveNormal(wXZ, uTime, uQualityTier, waveDamp)
    : vec3(0.0, 1.0, 0.0);
  vWaveHeight = waveY;
  vWaveDamp = waveDamp;
  vDepth01 = depth01;
  vMaskHint = maskHint;

  gl_Position = projectionMatrix * viewMatrix * worldPos4;
}
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
uniform float uIsSkirt;
uniform vec2 uOceanCenter;
uniform vec2 uCalderaCenter;
uniform sampler2D uOceanMapTex;
uniform vec4 uWorldBounds; // x=minX, y=minZ, z=invWidth, w=invHeight

uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uMoonColor;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uIsNight;

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vWaveHeight;
varying float vWaveDamp;
varying float vDepth01;
varying float vMaskHint;

void main() {
  // Cut inner square from distant skirt so it never overlaps/z-fights high-detail grid
  if (uIsSkirt > 0.5) {
    vec2 rel = abs(vWorldPos.xz - uOceanCenter);
    if (rel.x < 174.0 && rel.y < 174.0) discard;
  }

  // Strictly exclude Dragonfang Caldera interior (lava moat & magma core, relocated atomically)
  if (length(vWorldPos.xz - uCalderaCenter) < 126.0) discard;

  // Sample 256x256 coastline & depth bathymetry mask
  vec2 mapUv = vec2(
    (vWorldPos.x - uWorldBounds.x) * uWorldBounds.z,
    (vWorldPos.z - uWorldBounds.y) * uWorldBounds.w
  );
  vec4 mapData = vec4(1.0, 1.0, 1.0, 1.0);
  if (mapUv.x >= 0.0 && mapUv.x <= 1.0 && mapUv.y >= 0.0 && mapUv.y <= 1.0) {
    mapData = texture2D(uOceanMapTex, clamp(mapUv, 0.002, 0.998));
  }

  float mask = uIsSkirt < 0.5 ? min(mapData.r, vMaskHint + 0.15) : mapData.r;
  if (mask < 0.035) discard;

  float depth01 = clamp(uIsSkirt < 0.5 ? mix(mapData.g, vDepth01, 0.45) : mapData.g, 0.0, 1.0);

  // Depth-based ocean color palette: natural turquoise shoreline -> azure -> deep ocean
  vec3 shallowDay = vec3(0.11, 0.72, 0.72);
  vec3 midDay     = vec3(0.03, 0.48, 0.72);
  vec3 deepDay    = vec3(0.03, 0.18, 0.30);

  vec3 shallowNight = vec3(0.04, 0.22, 0.30);
  vec3 midNight     = vec3(0.025, 0.13, 0.24);
  vec3 deepNight    = vec3(0.015, 0.07, 0.15);

  vec3 shallowCol = mix(shallowDay, shallowNight, uIsNight * 0.85);
  vec3 midCol     = mix(midDay, midNight, uIsNight * 0.85);
  vec3 deepCol    = mix(deepDay, deepNight, uIsNight * 0.85);

  vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.02, 0.35, depth01));
  waterCol = mix(waterCol, deepCol, smoothstep(0.32, 0.85, depth01));

  vec3 camVec = cameraPosition - vWorldPos;
  float camDist = length(camVec);
  vec3 V = camVec / max(camDist, 0.0001);

  // Tier-aware smooth normal: flat calm on Low; distance-attenuated waves on Medium/High (0% horizon moire)
  vec3 N = vec3(0.0, 1.0, 0.0);
  if (uQualityTier >= 0.5) {
    float farSmooth = 1.0 - smoothstep(45.0, 145.0, camDist);
    N = normalize(mix(vec3(0.0, 1.0, 0.0), normalize(vWaveNormal), farSmooth));

    float detailFade = (1.0 - smoothstep(18.0, 90.0, camDist)) * (1.0 - step(0.5, uIsSkirt));
    if (detailFade > 0.01) {
      float wA = sin(dot(vWorldPos.xz, vec2(0.27, 0.19)) + uTime * 1.65);
      float wB = cos(dot(vWorldPos.xz, vec2(-0.21, 0.31)) - uTime * 1.35);
      float rippleAmp = (uQualityTier >= 1.5 ? 0.036 : 0.026) * detailFade;
      N = normalize(N + vec3(wA * rippleAmp, 0.0, wB * rippleAmp));
    }
  }

  float ndotv = max(dot(N, V), 0.0);

  // Fresnel sky reflection
  float fresnel = pow(1.0 - ndotv, uQualityTier < 0.5 ? 2.8 : 3.1);
  vec3 skyReflect = mix(uSkyHorizon, uSkyZenith, 0.35);
  waterCol = mix(waterCol, skyReflect, fresnel * (uQualityTier < 0.5 ? 0.56 : 0.62));

  // Smooth Sun & Moon specular highlights (silky wide radial/fresnel sheen on Low, natural shimmer on Medium/High)
  vec3 specAccum = vec3(0.0);
  if (uSunDir.y > 0.02) {
    vec3 H = normalize(normalize(uSunDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float wideSheen = pow(ndoth, uQualityTier < 0.5 ? 16.0 : 24.0) * (uQualityTier < 0.5 ? 0.36 : 0.25);
    float coreGlint = pow(ndoth, uQualityTier < 0.5 ? 64.0 : 84.0) * (uQualityTier < 0.5 ? 0.52 : 0.78);
    float elevFade = smoothstep(0.02, 0.20, uSunDir.y);
    specAccum += uSunColor * (wideSheen + coreGlint) * elevFade;
  }
  if (uMoonDir.y > 0.02) {
    vec3 H = normalize(normalize(uMoonDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float wideSheen = pow(ndoth, uQualityTier < 0.5 ? 14.0 : 20.0) * (uQualityTier < 0.5 ? 0.32 : 0.24);
    float coreGlint = pow(ndoth, uQualityTier < 0.5 ? 56.0 : 68.0) * (uQualityTier < 0.5 ? 0.42 : 0.52);
    float elevFade = smoothstep(0.02, 0.20, uMoonDir.y);
    specAccum += uMoonColor * (wideSheen + coreGlint) * elevFade * (0.35 + 0.65 * uIsNight);
  }
  waterCol += specAccum;

  // Thin natural shoreline foam ONLY on shallow beach edge (0% big white blobs on open ocean!)
  float foamMask = 0.0;
  if (uQualityTier >= 0.5 && depth01 < 0.075) {
    float shoreWave = 0.75 + 0.25 * sin(vWorldPos.x * 0.38 + vWorldPos.z * 0.34 - uTime * 1.4);
    foamMask = (1.0 - smoothstep(0.0, 0.070, depth01)) * shoreWave * 0.52;
  }

  vec3 foamCol = mix(vec3(0.90, 0.96, 1.0), vec3(0.42, 0.55, 0.72), uIsNight * 0.78);
  waterCol = mix(waterCol, foamCol, clamp(foamMask, 0.0, 0.65));

  // Clear shallow coastlines, opaque deep outer sea so moon/sun never bleed below horizon
  float alpha = mix(0.64, 0.99, smoothstep(0.02, 0.52, depth01));
  alpha *= smoothstep(0.035, 0.18, mask);
  if (uIsSkirt > 0.5) {
    alpha = max(alpha, 0.99 * smoothstep(0.035, 0.18, mask));
  }

  // Atmospheric distance fog
  float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
  waterCol = mix(waterCol, uFogColor, fogFactor);

  gl_FragColor = vec4(waterCol, clamp(alpha, 0.0, 1.0));
}
`;

// Flowing River Shader (uses continuous river UV.x [0..1 across width] & UV.y [0..N downstream])
const RIVER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
  if (uQualityTier >= 0.5) {
    // Subtle flow bob along center channel while keeping bank edges locked
    float centerWeight = smoothstep(0.0, 0.35, min(uv.x, 1.0 - uv.x) * 2.0);
    worldPos4.y += sin(uv.y * 2.5 - uTime * 3.0) * 0.028 * centerWeight;
  }
  vWorldPos = worldPos4.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos4;
}
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uMoonColor;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uIsNight;

varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  float across = min(vUv.x, 1.0 - vUv.x) * 2.0; // 0 at riverbanks -> 1 at middle
  vec3 camVec = cameraPosition - vWorldPos;
  float camDist = length(camVec);
  vec3 V = camVec / max(camDist, 0.0001);

  // Harmonized natural turquoise -> azure river palette matching coastal sea & lakes (no neon cyan!)
  vec3 bankDay   = vec3(0.11, 0.70, 0.71);
  vec3 centerDay = vec3(0.03, 0.48, 0.70);
  vec3 bankNight = vec3(0.04, 0.21, 0.29);
  vec3 centerNight = vec3(0.025, 0.13, 0.24);

  vec3 bankCol = mix(bankDay, bankNight, uIsNight * 0.85);
  vec3 centerCol = mix(centerDay, centerNight, uIsNight * 0.85);
  vec3 col = mix(bankCol, centerCol, smoothstep(0.08, 0.65, across));

  vec3 N = vec3(0.0, 1.0, 0.0);
  float edgeFoamMask = 0.0;

  if (uQualityTier >= 0.5) {
    float flowScroll = vUv.y - uTime * 1.15;
    float flowScroll2 = vUv.y * 1.5 - uTime * 1.75;
    float streak1 = sin(flowScroll * 4.2 + sin(vUv.x * 7.0) * 1.2) * 0.5 + 0.5;
    float streak2 = cos(flowScroll2 * 5.8 - vUv.x * 8.5 + uTime * 0.5) * 0.5 + 0.5;
    float ripple = streak1 * 0.6 + streak2 * 0.4;

    // Gentle natural current shimmer (no neon blowout)
    col += vec3(0.03, 0.07, 0.08) * pow(ripple, 2.5) * (1.0 - uIsNight * 0.8);

    float detailFade = 1.0 - smoothstep(18.0, 95.0, camDist);
    N = normalize(vec3(
      (streak1 - 0.5) * 0.09 * detailFade,
      1.0,
      (streak2 - 0.5) * 0.09 * detailFade
    ));

    edgeFoamMask = (1.0 - smoothstep(0.0, 0.10, across)) * (0.55 + 0.45 * streak1);
  }

  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col = mix(col, mix(uSkyHorizon, uSkyZenith, 0.35), fresnel * 0.48);

  if (uSunDir.y > 0.02) {
    vec3 H = normalize(normalize(uSunDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float spec = pow(ndoth, 20.0) * 0.25 + pow(ndoth, 76.0) * 0.72;
    col += uSunColor * spec * smoothstep(0.02, 0.20, uSunDir.y);
  }
  if (uMoonDir.y > 0.02) {
    vec3 H = normalize(normalize(uMoonDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float spec = pow(ndoth, 18.0) * 0.22 + pow(ndoth, 60.0) * 0.42;
    col += uMoonColor * spec * smoothstep(0.02, 0.20, uMoonDir.y) * (0.35 + 0.65 * uIsNight);
  }

  if (edgeFoamMask > 0.001) {
    vec3 foamCol = mix(vec3(0.90, 0.96, 1.0), vec3(0.42, 0.55, 0.72), uIsNight * 0.78);
    col = mix(col, foamCol, clamp(edgeFoamMask * 0.32, 0.0, 0.45));
  }

  float alpha = mix(0.48, 0.86, smoothstep(0.0, 0.32, across));
  alpha = max(alpha, edgeFoamMask * 0.45);

  col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, camDist));

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
}
`;

// Calm Still-Water Shader (Lakes, Oasis, Valley Ponds, Outdoor Fountains)
const CALM_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
  if (uQualityTier >= 0.5) {
    // Ultra-subtle micro shimmer amplitude (<= 0.022)
    float micro = sin(worldPos4.x * 0.45 + uTime * 1.4) * cos(worldPos4.z * 0.42 - uTime * 1.2) * 0.022;
    worldPos4.y += micro;
  }
  vWorldPos = worldPos4.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos4;
}
`;

const CALM_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQualityTier;
uniform vec3 uShallowColor;
uniform vec3 uDeepColor;
uniform float uUseRadialUv;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunColor;
uniform vec3 uMoonColor;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uIsNight;

varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  // Compute normalized distance from center: CircleGeometry uses uv in [0..1] around center (0.5, 0.5)
  float centerFactor = 1.0;
  if (uUseRadialUv > 0.5) {
    float r = length(vUv - vec2(0.5)) * 2.0; // 0 center -> 1 rim
    centerFactor = clamp(1.0 - r, 0.0, 1.0);
  } else {
    float rx = min(vUv.x, 1.0 - vUv.x) * 2.0;
    float ry = min(vUv.y, 1.0 - vUv.y) * 2.0;
    centerFactor = clamp(min(rx, ry), 0.0, 1.0);
  }

  vec3 shallowTint = mix(uShallowColor, uShallowColor * vec3(0.32, 0.42, 0.58), uIsNight * 0.82);
  vec3 deepTint    = mix(uDeepColor,    uDeepColor * vec3(0.28, 0.38, 0.55), uIsNight * 0.82);

  vec3 col = mix(shallowTint, deepTint, smoothstep(0.04, 0.65, centerFactor));

  vec3 camVec = cameraPosition - vWorldPos;
  float camDist = length(camVec);
  vec3 V = camVec / max(camDist, 0.0001);

  vec3 N = vec3(0.0, 1.0, 0.0);
  float edgeFoam = 0.0;
  if (uQualityTier >= 0.5) {
    float detailFade = 1.0 - smoothstep(18.0, 90.0, camDist);
    float r1 = sin(vWorldPos.x * 0.55 + uTime * 1.1) * cos(vWorldPos.z * 0.50 + uTime * 0.9);
    float r2 = cos(vWorldPos.x * 0.38 - vWorldPos.z * 0.45 - uTime * 1.1);
    N = normalize(vec3(r1 * 0.015 * detailFade, 1.0, r2 * 0.015 * detailFade));

    float rimNoise = 0.65 + 0.35 * sin(vWorldPos.x * 0.85 + vWorldPos.z * 0.75 + uTime * 1.1);
    edgeFoam = (1.0 - smoothstep(0.0, 0.08, centerFactor)) * rimNoise * 0.09;
  }

  // Natural flat pond/lake Fresnel reflection without harsh spherical bulge highlights
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
  vec3 skyReflect = mix(uSkyHorizon, uSkyZenith, 0.45);
  col = mix(col, skyReflect, fresnel * 0.34);

  if (uSunDir.y > 0.02) {
    vec3 H = normalize(normalize(uSunDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float spec = pow(ndoth, 96.0) * 0.16;
    col += uSunColor * spec * smoothstep(0.02, 0.20, uSunDir.y);
  }
  if (uMoonDir.y > 0.02) {
    vec3 H = normalize(normalize(uMoonDir) + V);
    float ndoth = max(dot(N, H), 0.0);
    float spec = pow(ndoth, 64.0) * 0.14;
    col += uMoonColor * spec * smoothstep(0.02, 0.20, uMoonDir.y) * (0.35 + 0.65 * uIsNight);
  }

  if (edgeFoam > 0.001) {
    vec3 foamCol = mix(vec3(0.90, 0.96, 1.0), vec3(0.42, 0.55, 0.72), uIsNight * 0.78);
    col = mix(col, foamCol, clamp(edgeFoam, 0.0, 0.18));
  }

  // Feathered translucent shore edge so valley ponds sit naturally inside the terrain basin
  float alpha = mix(0.12, 0.76, smoothstep(0.0, 0.28, centerFactor));
  alpha = max(alpha, edgeFoam * 0.25);

  col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, camDist));

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}
`;

// ============================================================================
// PRE-ALLOCATED POOLED WATER VFX (RIPPLE RINGS + SPLASH DROPLETS, 0 GC)
// ============================================================================
interface RippleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  maxScale: number;
  x: number;
  z: number;
  waterType: WaterType;
  fixedSurfaceY: number;
}

interface SplashDropletSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
}

// ============================================================================
// UNIFIED WATER SYSTEM CLASS
// ============================================================================
const WERNER_VORTEX_VERTEX_SHADER = /* glsl */ `
varying vec2 vLocalXZ;
varying vec3 vWorldPos;
void main() {
  vLocalXZ = position.xz;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WERNER_VORTEX_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uRadius;
varying vec2 vLocalXZ;
varying vec3 vWorldPos;

void main() {
  float dist = length(vLocalXZ);
  float r = dist / uRadius;
  if (r > 1.0) discard;

  float theta = atan(vLocalXZ.y, vLocalXZ.x);
  // 4 spiraling oceanic foam arms + inner fast rotation
  float spin = theta + 9.5 * pow(max(0.0, 1.0 - r), 1.35) - uTime * 2.15;
  float arm1 = pow(0.5 + 0.5 * sin(spin * 4.0 + sin(r * 14.0 - uTime * 3.0) * 0.4), 2.2);
  float arm2 = pow(0.5 + 0.5 * cos(spin * 7.0 - r * 10.0), 3.0) * 0.55;
  float foam = clamp(arm1 + arm2, 0.0, 1.0);

  vec3 deepEye = vec3(0.015, 0.09, 0.20);
  vec3 swirlBlue = vec3(0.05, 0.34, 0.58);
  vec3 foamWhite = vec3(0.84, 0.96, 1.0);

  vec3 col = mix(deepEye, swirlBlue, smoothstep(0.05, 0.42, r));
  col = mix(col, foamWhite, foam * smoothstep(0.08, 0.32, r) * (1.0 - smoothstep(0.68, 1.0, r)));

  float outerFade = 1.0 - smoothstep(0.64, 1.0, r);
  float innerAlpha = smoothstep(0.0, 0.14, r) * 0.45 + 0.42;
  float alpha = outerFade * clamp(innerAlpha * (0.45 + foam * 0.65), 0.0, 0.92);
  if (alpha < 0.02) discard;

  gl_FragColor = vec4(col, alpha);
}
`;

export class WaterSystem {
  public readonly group: THREE.Group;

  private qualityTier: WaterQualityTier = 'medium';
  private maskTex: THREE.DataTexture;
  private oceanMaskFloat: Float32Array;
  private oceanDepthFloat: Float32Array;
  private oceanWaveDampFloat: Float32Array;

  private riverDefs: RiverWaterDef[] = [];
  private calmCircles: CalmCircleWaterDef[] = [];
  private calmBoxes: CalmBoxWaterDef[] = [];

  // Shared uniform dictionaries
  private sharedUniforms: {
    uTime: { value: number };
    uQualityTier: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uMoonDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uMoonColor: { value: THREE.Color };
    uSkyHorizon: { value: THREE.Color };
    uSkyZenith: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogNear: { value: number };
    uFogFar: { value: number };
    uIsNight: { value: number };
    uOceanCenter: { value: THREE.Vector2 };
    uCalderaCenter: { value: THREE.Vector2 };
    uOceanMapTex: { value: THREE.DataTexture };
    uWorldBounds: { value: THREE.Vector4 };
  };

  private oceanHighGridMesh: THREE.Mesh | null = null;
  private oceanSkirtMesh: THREE.Mesh | null = null;
  private wernerVortexMesh: THREE.Mesh | null = null;
  private oceanHighSegs = 48;
  private oceanSkirtSegs = 16;
  private oceanGridStep = 360 / 48;
  private lastSnapX = Number.NaN;
  private lastSnapZ = Number.NaN;

  private riverShaderMat: THREE.ShaderMaterial | null = null;
  private calmMaterials = new Map<string, THREE.ShaderMaterial>();

  // Pooled VFX (strictly pre-allocated, frustumCulled = false)
  private ripplePool: RippleSlot[] = [];
  private rippleCursor = 0;
  private dropletPool: SplashDropletSlot[] = [];
  private dropletCursor = 0;

  // Scratch cached result to prevent GC inside update loops
  private readonly scratchWaterResult: WaterInfoResult = {
    inWater: false,
    surfaceY: -999,
    depth: 0,
    waterType: 'none',
    flowDirX: 0,
    flowDirZ: 0,
  };

  private terrainHeightSampler: (x: number, z: number, forVisualMesh?: boolean) => number;

  constructor(
    terrainHeightSampler: (x: number, z: number, forVisualMesh?: boolean) => number,
    initialTier: WaterQualityTier = 'medium'
  ) {
    this.terrainHeightSampler = terrainHeightSampler;
    this.qualityTier = initialTier;

    this.group = new THREE.Group();
    this.group.name = 'UnifiedWaterSystem';

    this.oceanMaskFloat = new Float32Array(MASK_W * MASK_H);
    this.oceanDepthFloat = new Float32Array(MASK_W * MASK_H);
    this.oceanWaveDampFloat = new Float32Array(MASK_W * MASK_H);

    const texData = new Uint8Array(MASK_W * MASK_H * 4);
    this.maskTex = new THREE.DataTexture(texData, MASK_W, MASK_H, THREE.RGBAFormat);
    this.maskTex.wrapS = THREE.ClampToEdgeWrapping;
    this.maskTex.wrapT = THREE.ClampToEdgeWrapping;
    this.maskTex.magFilter = THREE.LinearFilter;
    this.maskTex.minFilter = THREE.LinearFilter;
    this.maskTex.generateMipmaps = false;

    this.sharedUniforms = {
      uTime: { value: 0 },
      uQualityTier: { value: this.tierToNumber(initialTier) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.2) },
      uMoonDir: { value: new THREE.Vector3(-0.4, -0.8, -0.2) },
      uSunColor: { value: new THREE.Color(0xfff4d2) },
      uMoonColor: { value: new THREE.Color(0xbfdbfe) },
      uSkyHorizon: { value: new THREE.Color(0xbae6fd) },
      uSkyZenith: { value: new THREE.Color(0x2563eb) },
      uFogColor: { value: new THREE.Color(0xbbe0f8) },
      uFogNear: { value: 180 },
      uFogFar: { value: 520 },
      uIsNight: { value: 0 },
      uOceanCenter: { value: new THREE.Vector2(0, 0) },
      uCalderaCenter: { value: new THREE.Vector2(ISLAND_ANCHORS.caldera.x, ISLAND_ANCHORS.caldera.z) },
      uOceanMapTex: { value: this.maskTex },
      uWorldBounds: {
        value: new THREE.Vector4(
          WORLD_BOUNDS.minX,
          WORLD_BOUNDS.minZ,
          1 / WORLD_WIDTH,
          1 / WORLD_HEIGHT
        ),
      },
    };

    this.bakeBathymetryAndOceanMask(texData);
    this.registerDefaultWaterBodies();
    this.buildOceanMeshes();
    this.initPooledVfx();
  }

  private tierToNumber(tier: WaterQualityTier): number {
    if (tier === 'low') return 0.0;
    if (tier === 'medium') return 1.0;
    if (tier === 'high') return 2.0;
    return 3.0;
  }

  private getOceanSegsForTier(tier: WaterQualityTier): { highSegs: number; skirtSegs: number } {
    if (tier === 'low') return { highSegs: 28, skirtSegs: 12 };
    if (tier === 'medium') return { highSegs: 36, skirtSegs: 14 };
    if (tier === 'high') return { highSegs: 84, skirtSegs: 24 };
    return { highSegs: 112, skirtSegs: 32 };
  }

  public setQualityTier(tier: WaterQualityTier): void {
    this.qualityTier = tier;
    this.sharedUniforms.uQualityTier.value = this.tierToNumber(tier);

    const { highSegs, skirtSegs } = this.getOceanSegsForTier(tier);
    if (this.oceanHighGridMesh && highSegs !== this.oceanHighSegs) {
      this.oceanHighSegs = highSegs;
      this.oceanGridStep = 360 / highSegs;
      const newGeo = new THREE.PlaneGeometry(360, 360, highSegs, highSegs);
      newGeo.rotateX(-Math.PI / 2);
      const count = newGeo.attributes.position.count;
      newGeo.setAttribute('aWaterMeta', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      const oldGeo = this.oceanHighGridMesh.geometry;
      this.oceanHighGridMesh.geometry = newGeo;
      oldGeo.dispose();
      this.lastSnapX = Number.NaN;
      this.lastSnapZ = Number.NaN;
    }
    if (this.oceanSkirtMesh && skirtSegs !== this.oceanSkirtSegs) {
      this.oceanSkirtSegs = skirtSegs;
      const newSkirtGeo = new THREE.PlaneGeometry(WORLD_WIDTH + 900, WORLD_HEIGHT + 900, skirtSegs, skirtSegs);
      newSkirtGeo.rotateX(-Math.PI / 2);
      const skirtCount = newSkirtGeo.attributes.position.count;
      newSkirtGeo.setAttribute('aWaterMeta', new THREE.BufferAttribute(new Float32Array(skirtCount * 3), 3));
      const oldSkirtGeo = this.oceanSkirtMesh.geometry;
      this.oceanSkirtMesh.geometry = newSkirtGeo;
      oldSkirtGeo.dispose();
    }
  }

  public getQualityTier(): WaterQualityTier {
    return this.qualityTier;
  }

  public getOceanPrimaryMesh(): THREE.Mesh | null {
    return this.oceanHighGridMesh;
  }

  /**
   * Builds a 256x256 lookup grid + DataTexture encoding exact coastline bathymetry,
   * ocean exclusion inside Caldera/TitanLake/Ponds/Inland Rivers, and beach wave damping.
   */
  private bakeBathymetryAndOceanMask(texData: Uint8Array): void {
    for (let iz = 0; iz < MASK_H; iz++) {
      const nz = (iz + 0.5) / MASK_H;
      const wz = WORLD_BOUNDS.minZ + nz * WORLD_HEIGHT;

      for (let ix = 0; ix < MASK_W; ix++) {
        const nx = (ix + 0.5) / MASK_W;
        const wx = WORLD_BOUNDS.minX + nx * WORLD_WIDTH;
        const idx = iz * MASK_W + ix;

        // 1. Exclusions: Caldera volcanic crater (via ISLAND_ANCHORS), Titan Lake [60, -820], Natural Ponds
        const distCaldera = Math.hypot(wx - ISLAND_ANCHORS.caldera.x, wz - ISLAND_ANCHORS.caldera.z);
        const distTitanLake = Math.hypot(wx - 60, wz - -820);
        let inInlandBasin = distCaldera < 130 || distTitanLake < 70;

        if (!inInlandBasin) {
          for (const pond of NATURAL_POND_SITES) {
            if (Math.hypot(wx - pond.x, wz - pond.z) < pond.radius + 10) {
              inInlandBasin = true;
              break;
            }
          }
        }
        // Also Sacred Spring [-144, -270] & Moss Waterfall Basin [605, -120]
        if (!inInlandBasin && (Math.hypot(wx - -144, wz - -270) < 12 || Math.hypot(wx - 605, wz - -120) < 14)) {
          inInlandBasin = true;
        }

        const biome = getBiomeAt(wx, wz);
        const groundY = this.terrainHeightSampler(wx, wz, true);
        const distRiv = getDistanceToRiver(wx, wz);

        // Inside continent & away from ocean biome => rivers/valleys handle water cleanly (mask = 0)
        const isInlandRiver = biome !== 'ocean' && distRiv < 18.0;
        const isVolcano = biome === 'volcano';

        let mask = 0;
        if (!inInlandBasin && !isVolcano && !isInlandRiver) {
          if (biome === 'ocean') {
            mask = smoothstep(0.55, -0.30, groundY);
          } else {
            // Very near coastal ocean transitions
            mask = groundY < WATER_LEVEL - 0.05 ? smoothstep(0.15, -0.40, groundY) : 0;
          }
        }

        const depth01 = clamp01((WATER_LEVEL - groundY) / 4.25);
        // Zero waves on shallow beach wash (< 0.15m) & inland river estuaries
        const waveDamp = mask * smoothstep(0.02, 0.36, depth01);

        this.oceanMaskFloat[idx] = mask;
        this.oceanDepthFloat[idx] = depth01;
        this.oceanWaveDampFloat[idx] = waveDamp;

        const bIdx = idx * 4;
        texData[bIdx] = Math.round(mask * 255);
        texData[bIdx + 1] = Math.round(depth01 * 255);
        texData[bIdx + 2] = Math.round(waveDamp * 255);
        texData[bIdx + 3] = 255;
      }
    }
    this.maskTex.needsUpdate = true;
  }

  /**
   * Bilinearly samples the pre-baked 256x256 bathymetry grid on CPU (zero alloc).
   */
  private sampleOceanGridCPU(
    x: number,
    z: number,
    outIndexOffset: Float32Array
  ): number {
    const u = clamp01((x - WORLD_BOUNDS.minX) / WORLD_WIDTH) * (MASK_W - 1);
    const v = clamp01((z - WORLD_BOUNDS.minZ) / WORLD_HEIGHT) * (MASK_H - 1);
    const ix = Math.min(MASK_W - 2, Math.max(0, Math.floor(u)));
    const iz = Math.min(MASK_H - 2, Math.max(0, Math.floor(v)));
    const tx = u - ix;
    const tz = v - iz;

    const i00 = iz * MASK_W + ix;
    const i10 = i00 + 1;
    const i01 = i00 + MASK_W;
    const i11 = i01 + 1;

    const a = outIndexOffset[i00] + (outIndexOffset[i10] - outIndexOffset[i00]) * tx;
    const b = outIndexOffset[i01] + (outIndexOffset[i11] - outIndexOffset[i01]) * tx;
    return a + (b - a) * tz;
  }

  /**
   * CPU-exact Ocean surface height matching the Ocean Vertex Shader.
   */
  public getOceanWaveHeight(x: number, z: number, time: number): number {
    if (Math.hypot(x - ISLAND_ANCHORS.caldera.x, z - ISLAND_ANCHORS.caldera.z) < 126) return 0;
    const damp = this.sampleOceanGridCPU(x, z, this.oceanWaveDampFloat);
    if (damp <= 0.005) return 0;
    return computeRawOceanWave(x, z, time, this.qualityTier) * damp;
  }

  private registerDefaultWaterBodies(): void {
    // 1. 4 Continuous Meandering River Branches
    for (const branch of RIVER_SPLINES) {
      this.riverDefs.push({
        id: branch.id,
        points: branch.points,
        width: RIVER_FLOW_WIDTHS[branch.id] ?? 13.5,
        surfaceY: WATER_LEVEL,
      });
    }

    // 2. Ancient Titan Lake [60, -820] & outlet spring [60, -764]
    this.registerCalmCircle({
      id: 'titan_lake_main',
      x: 60,
      z: -820,
      radius: 58,
      surfaceY: -0.35,
      waterType: 'lake',
      preset: 'glacial_titan',
    });
    this.registerCalmCircle({
      id: 'titan_outlet_pool',
      x: 60,
      z: -766,
      radius: 7.4,
      surfaceY: -0.26,
      waterType: 'pond',
      preset: 'glacial_titan',
    });

    // 3. Natural Valley Ponds & Desert Oases (including Oasis Solaria & North Glade [350,-365] near [338,-346])
    for (const site of NATURAL_POND_SITES) {
      const waterR = site.id === 'oasis_solaria_main' ? 11.8 : site.radius * 0.92;
      this.registerCalmCircle({
        id: site.id,
        x: site.x,
        z: site.z,
        radius: waterR,
        surfaceY: site.id === 'oasis_solaria_main' ? 0.78 : -0.22,
        waterType: 'pond',
        preset: site.biome === 'desert' ? 'desert_oasis' : 'valley_pond',
      });
    }

    // 4. Sacred Spring Eldoria [-144, -270]
    this.registerCalmCircle({
      id: 'sacred_spring_eldoria',
      x: -144,
      z: -270,
      radius: 5.5,
      surfaceY: -0.32,
      waterType: 'pond',
      preset: 'valley_pond',
    });

    // 5. Outdoor Fountains (Sanctuary [20, -60], Astraea [575, -477], Sultan Twin Pools)
    this.registerCalmCircle({
      id: 'fountain_sanctuary',
      x: 20,
      z: -60,
      radius: 3.6,
      surfaceY: 2.35,
      waterType: 'pond',
      preset: 'fountain',
    });
    this.registerCalmCircle({
      id: 'fountain_astraea',
      x: 575,
      z: -477,
      radius: 5.2,
      surfaceY: 4.0,
      waterType: 'pond',
      preset: 'fountain',
    });
  }

  public registerCalmCircle(def: CalmCircleWaterDef): void {
    const existingIdx = this.calmCircles.findIndex((c) => c.id === def.id);
    if (existingIdx >= 0) {
      this.calmCircles[existingIdx] = def;
    } else {
      this.calmCircles.push(def);
    }
  }

  public registerCalmBox(def: CalmBoxWaterDef): void {
    const existingIdx = this.calmBoxes.findIndex((b) => b.id === def.id);
    if (existingIdx >= 0) {
      this.calmBoxes[existingIdx] = def;
    } else {
      this.calmBoxes.push(def);
    }
  }

  /**
   * Builds Tier-Adaptive Camera-Following Ocean Grid (Low 28x28, Medium 48x48, High 84x84, Ultra 112x112)
   * + Lightweight Distant Ocean Skirt.
   */
  private buildOceanMeshes(): void {
    // A. High-detail Ocean Grid following camera in gridStep increments
    const size = 360;
    const { highSegs, skirtSegs } = this.getOceanSegsForTier(this.qualityTier);
    this.oceanHighSegs = highSegs;
    this.oceanSkirtSegs = skirtSegs;
    this.oceanGridStep = size / highSegs;

    const highGeo = new THREE.PlaneGeometry(size, size, highSegs, highSegs);
    highGeo.rotateX(-Math.PI / 2);
    const count = highGeo.attributes.position.count;
    highGeo.setAttribute('aWaterMeta', new THREE.BufferAttribute(new Float32Array(count * 3), 3));

    const highMat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.sharedUniforms,
        uIsSkirt: { value: 0.0 },
      },
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    });

    this.oceanHighGridMesh = new THREE.Mesh(highGeo, highMat);
    this.oceanHighGridMesh.position.set(0, WATER_LEVEL, 0);
    this.oceanHighGridMesh.name = 'OceanHighDetailWaves';
    this.oceanHighGridMesh.renderOrder = 2;
    this.oceanHighGridMesh.frustumCulled = false;
    this.oceanHighGridMesh.userData.isWaterMesh = true;
    this.group.add(this.oceanHighGridMesh);

    // B. Distant Ocean Skirt (low poly horizon coverage, cut out around high-detail grid)
    const skirtGeo = new THREE.PlaneGeometry(WORLD_WIDTH + 900, WORLD_HEIGHT + 900, skirtSegs, skirtSegs);
    skirtGeo.rotateX(-Math.PI / 2);
    const skirtCount = skirtGeo.attributes.position.count;
    skirtGeo.setAttribute('aWaterMeta', new THREE.BufferAttribute(new Float32Array(skirtCount * 3), 3));

    const skirtMat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.sharedUniforms,
        uIsSkirt: { value: 1.0 },
      },
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    });

    this.oceanSkirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    const oceanCenterX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) * 0.5;
    const oceanCenterZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) * 0.5;
    this.oceanSkirtMesh.position.set(oceanCenterX, WATER_LEVEL, oceanCenterZ);
    this.oceanSkirtMesh.name = 'OceanDistantSkirt';
    this.oceanSkirtMesh.renderOrder = 1;
    this.oceanSkirtMesh.frustumCulled = false;
    this.oceanSkirtMesh.userData.isWaterMesh = true;
    this.group.add(this.oceanSkirtMesh);

    // C. Werner Pass Whirlpool (Pusaran Air Selat Werner)
    const vortexGeo = new THREE.CircleGeometry(WERNER_PASS_ANCHOR.visualRadius, 48);
    vortexGeo.rotateX(-Math.PI / 2);
    const vortexMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uRadius: { value: WERNER_PASS_ANCHOR.visualRadius },
      },
      vertexShader: WERNER_VORTEX_VERTEX_SHADER,
      fragmentShader: WERNER_VORTEX_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wernerVortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    this.wernerVortexMesh.position.set(
      WERNER_PASS_ANCHOR.x,
      WATER_LEVEL + 0.08,
      WERNER_PASS_ANCHOR.z
    );
    this.wernerVortexMesh.name = 'WernerPassWhirlpool';
    this.wernerVortexMesh.renderOrder = 4;
    this.wernerVortexMesh.userData.isWaterMesh = true;
    this.group.add(this.wernerVortexMesh);
  }

  /**
   * Shared Flowing River Shader Material
   */
  public getRiverMaterial(): THREE.ShaderMaterial {
    if (this.riverShaderMat) return this.riverShaderMat;
    this.riverShaderMat = new THREE.ShaderMaterial({
      uniforms: { ...this.sharedUniforms },
      vertexShader: RIVER_VERTEX_SHADER,
      fragmentShader: RIVER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return this.riverShaderMat;
  }

  /**
   * Shared Calm Mirror-Surface Shader Material by Biome Preset
   */
  public getCalmWaterMaterial(
    preset: CalmWaterPreset = 'valley_pond',
    useRadialUv = true
  ): THREE.ShaderMaterial {
    const cacheKey = `${preset}_${useRadialUv ? 'rad' : 'box'}`;
    const existing = this.calmMaterials.get(cacheKey);
    if (existing) return existing;

    let shallowHex = 0x1cb2b0;
    let deepHex = 0x076c9c;
    if (preset === 'glacial_titan') {
      shallowHex = 0x1db8b6;
      deepHex = 0x066a9a;
    } else if (preset === 'desert_oasis') {
      shallowHex = 0x22b39c;
      deepHex = 0x0d6b66;
    } else if (preset === 'fountain') {
      shallowHex = 0x26bdd0;
      deepHex = 0x0572a6;
    }

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.sharedUniforms,
        uShallowColor: { value: new THREE.Color(shallowHex) },
        uDeepColor: { value: new THREE.Color(deepHex) },
        uUseRadialUv: { value: useRadialUv ? 1.0 : 0.0 },
      },
      vertexShader: CALM_VERTEX_SHADER,
      fragmentShader: CALM_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.calmMaterials.set(cacheKey, mat);
    return mat;
  }

  /**
   * Pre-allocates pooled Ripple Rings (24) & Splash Droplets (36) for 0% GC stutter.
   */
  private initPooledVfx(): void {
    const rippleGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    rippleGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.userData.pooledVfx = true;
      this.group.add(mesh);

      this.ripplePool.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.75,
        baseScale: 1.0,
        maxScale: 3.4,
        x: 0,
        z: 0,
        waterType: 'none',
        fixedSurfaceY: WATER_LEVEL,
      });
    }

    const dropGeo = new THREE.IcosahedronGeometry(0.095, 0);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(dropGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.userData.pooledVfx = true;
      this.group.add(mesh);

      this.dropletPool.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.55,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 1.0,
      });
    }
  }

  public spawnRipple(
    x: number,
    z: number,
    surfaceY: number,
    waterType: WaterType,
    maxScale = 2.6,
    duration = 0.56
  ): void {
    const slot = this.ripplePool[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripplePool.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.baseScale = 0.72;
    slot.maxScale = maxScale;
    slot.x = x;
    slot.z = z;
    slot.waterType = waterType;
    slot.fixedSurfaceY = surfaceY;

    slot.mesh.rotation.set(0, 0, 0);
    slot.mesh.position.set(x, surfaceY + 0.04, z);
    slot.mesh.scale.setScalar(slot.baseScale);
    slot.mat.opacity = 0.72;
    slot.mesh.visible = true;
  }

  public spawnSplashBurst(
    x: number,
    y: number,
    z: number,
    count = 8,
    speedMul = 1.0,
    scaleMul = 1.0
  ): void {
    const cap = this.qualityTier === 'low' ? Math.max(2, Math.floor(count * 0.4)) : count;
    for (let i = 0; i < cap; i++) {
      const slot = this.dropletPool[this.dropletCursor];
      this.dropletCursor = (this.dropletCursor + 1) % this.dropletPool.length;

      const ang = (i / cap) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
      const horiz = (1.1 + Math.random() * 2.1) * speedMul;

      slot.active = true;
      slot.age = 0;
      slot.maxAge = 0.36 + Math.random() * 0.24;
      slot.x = x + Math.cos(ang) * 0.18;
      slot.y = y + 0.08;
      slot.z = z + Math.sin(ang) * 0.18;
      slot.vx = Math.cos(ang) * horiz;
      slot.vy = (2.4 + Math.random() * 2.4) * speedMul;
      slot.vz = Math.sin(ang) * horiz;
      slot.baseScale = (0.7 + Math.random() * 0.55) * scaleMul;

      slot.mesh.position.set(slot.x, slot.y, slot.z);
      slot.mesh.scale.setScalar(slot.baseScale);
      slot.mat.opacity = 0.88;
      slot.mesh.visible = true;
    }
  }

  /**
   * Unified per-frame update: syncs sky lighting/fog uniforms, snaps ocean high-detail mesh,
   * and steps pooled ripple/splash VFX with 0 allocations.
   */
  public update(
    delta: number,
    time: number,
    cameraPos: THREE.Vector3,
    sunDir: THREE.Vector3,
    moonDir: THREE.Vector3,
    skyHorizon: THREE.Color,
    skyZenith: THREE.Color,
    fogColor: THREE.Color,
    fogNear: number,
    fogFar: number,
    isNight: boolean,
    isInInterior: boolean
  ): void {
    this.group.visible = !isInInterior;
    if (isInInterior) return;

    this.sharedUniforms.uTime.value = time;
    this.sharedUniforms.uSunDir.value.copy(sunDir);
    this.sharedUniforms.uMoonDir.value.copy(moonDir);
    this.sharedUniforms.uSkyHorizon.value.copy(skyHorizon);
    this.sharedUniforms.uSkyZenith.value.copy(skyZenith);
    this.sharedUniforms.uFogColor.value.copy(fogColor);
    this.sharedUniforms.uFogNear.value = fogNear;
    this.sharedUniforms.uFogFar.value = fogFar;
    this.sharedUniforms.uIsNight.value = isNight ? 1.0 : 0.0;

    // Warm golden tint when sun is near horizon, bright solar white high overhead
    const lowSun = clamp01(1.0 - Math.max(0, sunDir.y) / 0.35);
    this.sharedUniforms.uSunColor.value.setRGB(
      1.0,
      0.95 - lowSun * 0.36,
      0.85 - lowSun * 0.55
    );

    // Snap follow-camera Ocean High-Detail Grid to world increments -> zero vertex swim!
    if (this.oceanHighGridMesh) {
      const step = this.oceanGridStep;
      const snapX = Math.round(cameraPos.x / step) * step;
      const snapZ = Math.round(cameraPos.z / step) * step;

      this.oceanHighGridMesh.position.set(snapX, WATER_LEVEL, snapZ);
      this.sharedUniforms.uOceanCenter.value.set(snapX, snapZ);

      if (snapX !== this.lastSnapX || snapZ !== this.lastSnapZ) {
        this.lastSnapX = snapX;
        this.lastSnapZ = snapZ;

        const geo = this.oceanHighGridMesh.geometry as THREE.BufferGeometry;
        const posAttr = geo.attributes.position as THREE.BufferAttribute;
        const metaAttr = geo.attributes.aWaterMeta as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        const metaArr = metaAttr.array as Float32Array;

        for (let i = 0; i < posAttr.count; i++) {
          const vx = posArr[i * 3] + snapX;
          const vz = posArr[i * 3 + 2] + snapZ;

          metaArr[i * 3] = this.sampleOceanGridCPU(vx, vz, this.oceanWaveDampFloat);
          metaArr[i * 3 + 1] = this.sampleOceanGridCPU(vx, vz, this.oceanDepthFloat);
          metaArr[i * 3 + 2] = this.sampleOceanGridCPU(vx, vz, this.oceanMaskFloat);
        }
        metaAttr.needsUpdate = true;
      }
    }

    if (this.wernerVortexMesh) {
      const dxV = cameraPos.x - WERNER_PASS_ANCHOR.x;
      const dzV = cameraPos.z - WERNER_PASS_ANCHOR.z;
      const maxVortexDist = Math.min(760, Math.max(240, fogFar + 110));
      this.wernerVortexMesh.visible = dxV * dxV + dzV * dzV < maxVortexDist * maxVortexDist;
    }

    // Update pooled Ripple Rings
    for (let i = 0; i < this.ripplePool.length; i++) {
      const slot = this.ripplePool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      const t = slot.age / slot.maxAge;
      const sc = slot.baseScale + (slot.maxScale - slot.baseScale) * (1 - (1 - t) * (1 - t));
      slot.mesh.scale.setScalar(sc);
      const y =
        slot.waterType === 'ocean'
          ? WATER_LEVEL + this.getOceanWaveHeight(slot.x, slot.z, time) + 0.04
          : slot.fixedSurfaceY + 0.04;
      slot.mesh.position.set(slot.x, y, slot.z);
      slot.mat.opacity = 0.72 * (1 - t) * (1 - t);
    }

    // Update pooled Splash Droplets
    for (let i = 0; i < this.dropletPool.length; i++) {
      const slot = this.dropletPool[i];
      if (!slot.active) continue;
      slot.age += delta;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }
      slot.vy -= 14.5 * delta;
      slot.x += slot.vx * delta;
      slot.y += slot.vy * delta;
      slot.z += slot.vz * delta;
      slot.mesh.position.set(slot.x, slot.y, slot.z);

      const t = slot.age / slot.maxAge;
      slot.mesh.scale.setScalar(slot.baseScale * (1.0 - t * 0.45));
      slot.mat.opacity = 0.88 * (1 - t);
    }
  }

  /**
   * Fast authoritative query of water body, elevation, submergence depth, and river current
   * at world coordinate (x, z). Excludes Caldera volcanic lava and respects bridges/piers.
   */
  public getWaterInfoAt(
    x: number,
    z: number,
    time: number,
    options?: WaterQueryOptions
  ): WaterInfoResult {
    const out = this.scratchWaterResult;
    out.inWater = false;
    out.surfaceY = -999;
    out.depth = 0;
    out.waterType = 'none';
    out.flowDirX = 0;
    out.flowDirZ = 0;
    out.biomeTint = undefined;

    if (options?.isInInterior) return out;

    // Strictly exclude Dragonfang Caldera magma lake & volcano biome!
    if (Math.hypot(x - ISLAND_ANCHORS.caldera.x, z - ISLAND_ANCHORS.caldera.z) < 128) return out;
    const biome = getBiomeAt(x, z);
    if (biome === 'volcano') return out;

    const rawTerrainY =
      options?.terrainYHint !== undefined
        ? options.terrainYHint
        : this.terrainHeightSampler(x, z, true);
    const walkableY = options?.walkableSurfaceY ?? rawTerrainY;

    // 1. Calm Circular Water Bodies (Titan Lake, Ponds, Oases, Sacred Spring, Fountains)
    for (let i = 0; i < this.calmCircles.length; i++) {
      const c = this.calmCircles[i];
      const dist = Math.hypot(x - c.x, z - c.z);
      if (dist <= c.radius) {
        if (walkableY >= c.surfaceY - 0.15) return out;
        const depth = c.surfaceY - rawTerrainY;
        if (depth > 0.04) {
          out.inWater = true;
          out.surfaceY = c.surfaceY;
          out.depth = depth;
          out.waterType = c.waterType;
          out.biomeTint = c.preset;
          return out;
        }
      }
    }

    // 2. Calm Box Water Bodies (Sultan Twin Reflecting Pools, etc.)
    for (let i = 0; i < this.calmBoxes.length; i++) {
      const b = this.calmBoxes[i];
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        if (walkableY >= b.surfaceY - 0.15) return out;
        const depth = b.surfaceY - Math.min(rawTerrainY, b.bedY);
        if (depth > 0.04) {
          out.inWater = true;
          out.surfaceY = b.surfaceY;
          out.depth = depth;
          out.waterType = 'pond';
          out.biomeTint = b.preset;
          return out;
        }
      }
    }

    // 3. 4 Meandering Rivers (with downstream tangent flow vector!)
    let bestRiverDist = Infinity;
    let bestRiverSurfaceY = WATER_LEVEL;
    let bestFlowX = 0;
    let bestFlowZ = 0;

    for (let r = 0; r < this.riverDefs.length; r++) {
      const riv = this.riverDefs[r];
      const halfW = riv.width * 0.5;
      const pts = riv.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0];
        const az = pts[i][1];
        const bx = pts[i + 1][0];
        const bz = pts[i + 1][1];
        const d = distToSegment(x, z, ax, az, bx, bz);
        if (d <= halfW && d < bestRiverDist) {
          bestRiverDist = d;
          bestRiverSurfaceY = riv.surfaceY;
          const dx = bx - ax;
          const dz = bz - az;
          const len = Math.hypot(dx, dz) || 1;
          bestFlowX = dx / len;
          bestFlowZ = dz / len;
        }
      }
    }

    if (bestRiverDist < Infinity) {
      if (walkableY >= bestRiverSurfaceY - 0.15) return out;
      const depth = bestRiverSurfaceY - rawTerrainY;
      if (depth > 0.04) {
        out.inWater = true;
        out.surfaceY = bestRiverSurfaceY;
        out.depth = depth;
        out.waterType = 'river';
        out.flowDirX = bestFlowX;
        out.flowDirZ = bestFlowZ;
        return out;
      }
    }

    // 4. Open Ocean & Coastal Shorelines
    const oceanMask = this.sampleOceanGridCPU(x, z, this.oceanMaskFloat);
    if (biome === 'ocean' || oceanMask > 0.04) {
      const surfaceY = WATER_LEVEL + this.getOceanWaveHeight(x, z, time);
      if (walkableY >= surfaceY - 0.15) return out;
      const depth = surfaceY - rawTerrainY;
      if (depth > 0.04) {
        out.inWater = true;
        out.surfaceY = surfaceY;
        out.depth = depth;
        out.waterType = 'ocean';
        return out;
      }
    }

    return out;
  }

  public dispose(): void {
    this.maskTex.dispose();
    this.oceanHighGridMesh?.geometry.dispose();
    (this.oceanHighGridMesh?.material as THREE.Material | undefined)?.dispose();
    this.oceanSkirtMesh?.geometry.dispose();
    (this.oceanSkirtMesh?.material as THREE.Material | undefined)?.dispose();
    this.riverShaderMat?.dispose();
    this.calmMaterials.forEach((m) => m.dispose());
    this.calmMaterials.clear();
  }
}
