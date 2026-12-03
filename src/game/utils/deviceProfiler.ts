/**
 * Principal WebGL Performance Engineer & Browser Architecture Specialist
 * Device Profiler & Hardware Capability Detection
 *
 * Automatically detects integrated GPUs (Intel UHD/HD/Iris, Radeon Vega/Graphics)
 * via WEBGL_debug_renderer_info and device performance tier (Low, Medium, High)
 * to adapt loading budgets, instanced mesh densities, shadow resolutions,
 * and pixel ratios so PC Medium runs smoothly at 50-60 FPS on iGPU.
 */

export type DeviceTier = 'low' | 'medium' | 'high';

export interface DeviceProfile {
  tier: DeviceTier;
  isMobile: boolean;
  isIntegratedGpu: boolean;
  gpuRenderer: string;
  cores: number;
  memory: number; // in GB
  loadFrameBudgetMs: number;
  propDensityScale: number;
  maxPixelRatio: number;
  shadowMapSize: number;
  drawDistanceScale: number;
}

let cachedProfile: DeviceProfile | null = null;
let cachedGpuInfo: { isIntegratedGpu: boolean; gpuRenderer: string } | null = null;

function detectGpuCapabilities(): { isIntegratedGpu: boolean; gpuRenderer: string } {
  if (cachedGpuInfo) return cachedGpuInfo;
  if (typeof document === 'undefined') {
    cachedGpuInfo = { isIntegratedGpu: false, gpuRenderer: '' };
    return cachedGpuInfo;
  }

  let gpuRenderer = '';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        gpuRenderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      } else {
        gpuRenderer = String(gl.getParameter(gl.RENDERER) || '');
      }
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      loseCtx?.loseContext();
    }
  } catch {
    // Ignore probe failure
  }

  const isDiscreteGpu = /\b(rtx|gtx|quadro|radeon\s+rx\s+\d|rx\s*\d{3,4}|arc\s+a\d{3})\b/i.test(gpuRenderer);
  const matchesIGpu =
    /\b(intel.*(uhd|hd|iris|graphics)|radeon(\(tm\))?\s+vega(\s+\d+)?|amd\s+radeon(\(tm\))?\s+graphics|radeon\s+graphics)\b/i.test(
      gpuRenderer
    );
  const isIntegratedGpu = !isDiscreteGpu && matchesIGpu;

  cachedGpuInfo = { isIntegratedGpu, gpuRenderer };
  return cachedGpuInfo;
}

export function detectDeviceCapabilities(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      tier: 'medium',
      isMobile: false,
      isIntegratedGpu: false,
      gpuRenderer: '',
      cores: 4,
      memory: 4,
      loadFrameBudgetMs: 7,
      propDensityScale: 0.75,
      maxPixelRatio: 1.0,
      shadowMapSize: 1024,
      drawDistanceScale: 0.85,
    };
  }

  const hasTouch =
    typeof navigator !== 'undefined' &&
    ('ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0);
  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    window.innerWidth < 768 ||
    (hasTouch && window.innerHeight <= 580 && window.innerWidth <= 1100);

  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 4;
  const { isIntegratedGpu, gpuRenderer } = detectGpuCapabilities();

  let tier: DeviceTier = 'medium';

  if (isMobile) {
    tier = cores <= 4 || memory <= 4 ? 'low' : 'medium';
  } else if (isIntegratedGpu) {
    // Integrated GPUs (Intel UHD 620 / HD / Iris / Radeon Vega) target iGPU-tuned Medium profile
    tier = memory <= 2 && cores <= 2 ? 'low' : 'medium';
  } else if (cores <= 4 && memory <= 4) {
    tier = 'low';
  } else if (cores > 8) {
    tier = 'high';
  } else {
    tier = 'medium';
  }

  // Check if player has manual override in localStorage
  try {
    const savedQuality = localStorage.getItem('game_graphics_tier') || localStorage.getItem('graphics_quality');
    if (savedQuality === 'low' || savedQuality === 'medium' || savedQuality === 'high') {
      tier = savedQuality;
    }
  } catch {
    // Ignore localStorage access errors
  }

  const windowPixelRatio = window.devicePixelRatio || 1;

  if (tier === 'low') {
    return {
      tier: 'low',
      isMobile,
      isIntegratedGpu,
      gpuRenderer,
      cores,
      memory,
      loadFrameBudgetMs: 4,
      propDensityScale: 0.45,
      maxPixelRatio: isMobile ? 0.75 : 0.8,
      shadowMapSize: 0,
      drawDistanceScale: 0.65,
    };
  }

  if (tier === 'medium') {
    return {
      tier: 'medium',
      isMobile,
      isIntegratedGpu,
      gpuRenderer,
      cores,
      memory,
      loadFrameBudgetMs: isIntegratedGpu ? 5 : 7,
      propDensityScale: isIntegratedGpu ? 0.55 : 0.75,
      maxPixelRatio: 1.0,
      shadowMapSize: isMobile ? 512 : 1024,
      drawDistanceScale: isIntegratedGpu ? 0.72 : 0.85,
    };
  }

  return {
    tier: 'high',
    isMobile,
    isIntegratedGpu,
    gpuRenderer,
    cores,
    memory,
    loadFrameBudgetMs: 12,
    propDensityScale: 1.0,
    maxPixelRatio: Math.min(windowPixelRatio, 2.0),
    shadowMapSize: 2048,
    drawDistanceScale: 1.0,
  };
}

export function getDeviceProfile(): DeviceProfile {
  if (!cachedProfile) {
    cachedProfile = detectDeviceCapabilities();
  }
  return cachedProfile;
}

export function setDeviceTierOverride(tier: DeviceTier): DeviceProfile {
  try {
    localStorage.setItem('game_graphics_tier', tier);
  } catch {
    // Ignore localStorage errors
  }
  cachedProfile = null;
  return getDeviceProfile();
}
