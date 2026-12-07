import * as THREE from 'three';
import { getBiomeAt } from './worldData';
import { GraphicsSettings, isMobileRenderDevice } from '../graphicsSettings';
import { WeatherCondition, WeatherHudState } from '../../types/game';
import { soundManager } from '../audio';

export const MAX_WEATHER_PARTICLES = 600;
const WEATHER_HALF_SPAN = 28;

const WEATHER_LABELS: Record<WeatherCondition, { icon: string; labelId: string }> = {
  clear: { icon: '☀️', labelId: 'Cerah' },
  rain: { icon: '🌧️', labelId: 'Hujan Ringan' },
  mist: { icon: '🌫️', labelId: 'Kabut Mistis' },
  snow: { icon: '❄️', labelId: 'Salju Lembut' },
  sandstorm: { icon: '🌪️', labelId: 'Angin Pasir' },
};

export interface WeatherSystemOptions {
  scene: THREE.Scene;
  onWeatherChange?: (state: WeatherHudState) => void;
}

export class WeatherSystem {
  private readonly scene: THREE.Scene;
  private readonly onWeatherChange?: (state: WeatherHudState) => void;

  private readonly positions = new Float32Array(MAX_WEATHER_PARTICLES * 3);
  private readonly colors = new Float32Array(MAX_WEATHER_PARTICLES * 3);
  private readonly velocities = new Float32Array(MAX_WEATHER_PARTICLES * 3);
  private readonly phases = new Float32Array(MAX_WEATHER_PARTICLES);

  private readonly points: THREE.Points;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture;

  private currentMode: WeatherCondition = 'clear';
  private activeVisualMode: WeatherCondition = 'clear';
  private overrideMode: WeatherCondition | null = null;
  private cycleClock = 0;
  private nextRainCycleSwitch = 165; // ~2.75 mins initially
  private grassRainActive = false;
  private desertBreezeActive = false;
  private nextDesertSwitch = 150;

  private weatherOpacity = 0;
  private activeDrawCount = 0;
  private rainSfxTimer = 0;
  private fogWeatherBlend = 0;
  private lastHudKey = '';

  // Zero-allocation scratch Colors for 4-5s gentle atmospheric fog transitions
  private readonly scratchFogTarget = new THREE.Color(0x9ec5e8);
  private readonly scratchRainFogColor = new THREE.Color(0x7c93ad);
  private readonly scratchSnowFogColor = new THREE.Color(0xd7e8f7);
  private readonly scratchSandFogColor = new THREE.Color(0xd8b47c);
  private readonly scratchMistFogColor = new THREE.Color(0x4b7485);

  constructor(options: WeatherSystemOptions) {
    this.scene = options.scene;
    this.onWeatherChange = options.onWeatherChange;

    // Soft circular particle sprite generated once on startup
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.78)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 32);
    }
    this.texture = new THREE.CanvasTexture(canvas);

    for (let i = 0; i < MAX_WEATHER_PARTICLES; i++) {
      const i3 = i * 3;
      this.positions[i3] = (Math.random() - 0.5) * WEATHER_HALF_SPAN * 2;
      this.positions[i3 + 1] = 1 + Math.random() * 22;
      this.positions[i3 + 2] = (Math.random() - 0.5) * WEATHER_HALF_SPAN * 2;
      this.velocities[i3] = 0;
      this.velocities[i3 + 1] = -4;
      this.velocities[i3 + 2] = 0;
      this.phases[i] = Math.random() * Math.PI * 2;
      this.colors[i3] = 0.9;
      this.colors[i3 + 1] = 0.95;
      this.colors[i3 + 2] = 1.0;
    }

    this.geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', posAttr);
    this.geometry.setAttribute('color', colAttr);

    this.material = new THREE.PointsMaterial({
      size: 0.36,
      map: this.texture,
      alphaTest: 0.03,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    // Single THREE.Points draw call for the entire world weather!
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'UnifiedBiomeWeatherPoints';
    this.points.visible = false;
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  public setWeatherOverride(mode: WeatherCondition | null): void {
    this.overrideMode = mode;
    this.lastHudKey = '';
  }

  public getWeatherOverride(): WeatherCondition | null {
    return this.overrideMode;
  }

  public getHudState(): WeatherHudState {
    const info = WEATHER_LABELS[this.currentMode];
    return {
      condition: this.currentMode,
      icon: info.icon,
      labelId: info.labelId,
      isOverride: this.overrideMode !== null,
    };
  }

  private resolveBudgetCount(settings: GraphicsSettings): number {
    if (settings.preset === 'low') {
      return 180;
    }
    if (settings.preset === 'medium') {
      return isMobileRenderDevice() ? 220 : 350;
    }
    if (settings.preset === 'custom') {
      return settings.particleDensity === 'low' ? 180 : settings.particleDensity === 'medium' ? 350 : 600;
    }
    return isMobileRenderDevice() ? 350 : 600; // High & Ultra
  }

  private reseedMode(mode: WeatherCondition, budgetCount: number, px: number, py: number, pz: number): void {
    this.activeVisualMode = mode;
    const drawCount =
      mode === 'rain'
        ? budgetCount
        : mode === 'snow'
          ? budgetCount
          : mode === 'sandstorm'
            ? Math.min(budgetCount, Math.round(budgetCount * 0.72))
            : Math.min(budgetCount, Math.round(budgetCount * 0.65));

    this.activeDrawCount = Math.max(60, Math.min(MAX_WEATHER_PARTICLES, drawCount));
    this.geometry.setDrawRange(0, this.activeDrawCount);

    for (let i = 0; i < MAX_WEATHER_PARTICLES; i++) {
      const i3 = i * 3;
      this.positions[i3] = px + (Math.random() - 0.5) * WEATHER_HALF_SPAN * 2;
      this.positions[i3 + 2] = pz + (Math.random() - 0.5) * WEATHER_HALF_SPAN * 2;

      if (mode === 'rain') {
        this.positions[i3 + 1] = py + Math.random() * 24;
        this.velocities[i3] = 2.4 + Math.random() * 1.4;
        this.velocities[i3 + 1] = -(17.0 + Math.random() * 5.0);
        this.velocities[i3 + 2] = 1.0 + Math.random() * 0.8;
        this.colors[i3] = 0.76;
        this.colors[i3 + 1] = 0.88;
        this.colors[i3 + 2] = 0.99;
      } else if (mode === 'snow') {
        this.positions[i3 + 1] = py + Math.random() * 20;
        this.velocities[i3] = 1.8 + (Math.random() - 0.3) * 1.8;
        this.velocities[i3 + 1] = -(3.0 + Math.random() * 1.6);
        this.velocities[i3 + 2] = 0.6 + (Math.random() - 0.5) * 1.2;
        this.colors[i3] = 0.96;
        this.colors[i3 + 1] = 0.99;
        this.colors[i3 + 2] = 1.0;
      } else if (mode === 'sandstorm') {
        this.positions[i3 + 1] = py + 0.5 + Math.random() * 9.5;
        this.velocities[i3] = 7.5 + Math.random() * 3.5;
        this.velocities[i3 + 1] = -(0.25 + Math.random() * 0.4);
        this.velocities[i3 + 2] = 1.8 + (Math.random() - 0.5) * 1.8;
        this.colors[i3] = 0.95;
        this.colors[i3 + 1] = 0.76;
        this.colors[i3 + 2] = 0.42;
      } else {
        // Misty Forest spores / fine drizzle
        this.positions[i3 + 1] = py + 0.6 + Math.random() * 12.0;
        this.velocities[i3] = (Math.random() - 0.5) * 1.1;
        this.velocities[i3 + 1] = -(0.9 + Math.random() * 0.9);
        this.velocities[i3 + 2] = (Math.random() - 0.5) * 1.1;
        this.colors[i3] = 0.72;
        this.colors[i3 + 1] = 0.95;
        this.colors[i3 + 2] = 0.88;
      }
    }

    this.material.size = mode === 'rain' ? 0.24 : mode === 'snow' ? 0.42 : mode === 'sandstorm' ? 0.28 : 0.34;
    (this.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public update(params: {
    delta: number;
    elapsed: number;
    focusPos: THREE.Vector3;
    settings: GraphicsSettings;
    isInGameplay: boolean;
    isInInterior: boolean;
    isCalderaStormActive: boolean;
    baseFogNear: number;
    baseFogFar: number;
  }): void {
    const { delta, elapsed, focusPos, settings, isInGameplay, isInInterior, isCalderaStormActive, baseFogNear, baseFogFar } = params;

    // 1. Interior strict guard: INSTANT particle hide (0% weather leaking inside buildings!)
    if (!isInGameplay || isInInterior) {
      this.weatherOpacity = 0;
      this.material.opacity = 0;
      this.points.visible = false;
      this.emitHud();
      return;
    }

    // Check weather setting toggle
    const weatherEnabled = settings.enableWeather !== false;

    // 2. Advance biome weather cycle clocks cleanly
    this.cycleClock += delta;
    if (this.cycleClock >= this.nextRainCycleSwitch) {
      this.grassRainActive = !this.grassRainActive;
      this.nextRainCycleSwitch = this.cycleClock + (this.grassRainActive ? 135 : 195);
    }
    if (this.cycleClock >= this.nextDesertSwitch) {
      this.desertBreezeActive = !this.desertBreezeActive;
      this.nextDesertSwitch = this.cycleClock + (this.desertBreezeActive ? 110 : 175);
    }

    const px = focusPos.x;
    const py = focusPos.y;
    const pz = focusPos.z;
    const biome = getBiomeAt(px, pz);
    const inMistForest = Math.hypot(px - 668, pz - -265) < 115;

    let targetMode: WeatherCondition = 'clear';
    if (!weatherEnabled) {
      targetMode = 'clear';
    } else if (this.overrideMode !== null) {
      targetMode = this.overrideMode;
    } else if (biome === 'snow') {
      targetMode = 'snow';
    } else if (inMistForest) {
      targetMode = 'mist';
    } else if (biome === 'desert') {
      targetMode = this.desertBreezeActive ? 'sandstorm' : 'clear';
    } else if (biome === 'grassland' || biome === 'lake' || biome === 'ocean') {
      targetMode = this.grassRainActive ? 'rain' : 'clear';
    }

    if (targetMode !== this.currentMode) {
      this.currentMode = targetMode;
      this.emitHud();
    }

    // 3. Smooth 4-5 second fog atmospheric tinting when Weather enabled & outdoors
    const targetFogBlend = weatherEnabled && targetMode !== 'clear' ? 1 : 0;
    this.fogWeatherBlend += (targetFogBlend - this.fogWeatherBlend) * Math.min(1, delta * 0.45);
    if (!isCalderaStormActive && settings.enableFog !== false && this.scene.fog instanceof THREE.Fog && this.fogWeatherBlend > 0.01) {
      if (targetMode === 'rain') {
        this.scratchFogTarget.copy(this.scratchRainFogColor);
        this.scene.fog.near = THREE.MathUtils.lerp(baseFogNear, Math.min(baseFogNear, 46), this.fogWeatherBlend);
        this.scene.fog.far = THREE.MathUtils.lerp(baseFogFar, Math.max(130, baseFogFar * 0.78), this.fogWeatherBlend);
      } else if (targetMode === 'snow') {
        this.scratchFogTarget.copy(this.scratchSnowFogColor);
        this.scene.fog.near = THREE.MathUtils.lerp(baseFogNear, Math.min(baseFogNear, 42), this.fogWeatherBlend);
        this.scene.fog.far = THREE.MathUtils.lerp(baseFogFar, Math.max(125, baseFogFar * 0.76), this.fogWeatherBlend);
      } else if (targetMode === 'sandstorm') {
        this.scratchFogTarget.copy(this.scratchSandFogColor);
        this.scene.fog.near = THREE.MathUtils.lerp(baseFogNear, Math.min(baseFogNear, 38), this.fogWeatherBlend);
        this.scene.fog.far = THREE.MathUtils.lerp(baseFogFar, Math.max(120, baseFogFar * 0.72), this.fogWeatherBlend);
      } else if (targetMode === 'mist') {
        this.scratchFogTarget.copy(this.scratchMistFogColor);
      }
      if (targetMode !== 'mist') {
        this.scene.fog.color.lerp(this.scratchFogTarget, Math.min(0.45, this.fogWeatherBlend * 0.25));
      }
    }

    // 4. Particles opacity, reseed & camera-surrounding wrap-around simulation
    const budget = this.resolveBudgetCount(settings);
    const targetOpacity =
      !weatherEnabled || targetMode === 'clear'
        ? 0
        : targetMode === 'rain'
          ? 0.58
          : targetMode === 'snow'
            ? 0.84
            : targetMode === 'sandstorm'
              ? 0.40
              : 0.46;

    if (targetMode !== 'clear' && targetMode !== this.activeVisualMode) {
      this.reseedMode(targetMode, budget, px, py, pz);
    }

    const fadeSpeed = targetOpacity > this.weatherOpacity ? 0.55 : 0.9;
    this.weatherOpacity += (targetOpacity - this.weatherOpacity) * Math.min(1, delta * fadeSpeed);
    this.material.opacity = this.weatherOpacity;

    if (this.weatherOpacity <= 0.015) {
      this.points.visible = false;
      this.emitHud();
      return;
    }

    this.points.visible = true;
    const count = Math.min(this.activeDrawCount || budget, budget);
    this.geometry.setDrawRange(0, count);
    const renderMode = targetMode !== 'clear' ? targetMode : this.activeVisualMode;

    // Gentle optional rain sound trigger every ~1.25s when raining outdoors
    if (renderMode === 'rain' && weatherEnabled) {
      this.rainSfxTimer -= delta;
      if (this.rainSfxTimer <= 0) {
        this.rainSfxTimer = 1.25;
        soundManager.playSoftRainDrop();
      }
    }

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const phase = this.phases[i];

      if (renderMode === 'rain') {
        this.positions[i3] += this.velocities[i3] * delta;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * delta;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * delta;
        if (this.positions[i3 + 1] < py - 2.0) {
          this.positions[i3 + 1] = py + 20 + Math.random() * 5;
        }
      } else if (renderMode === 'snow') {
        this.positions[i3] += (this.velocities[i3] + Math.sin(elapsed * 1.3 + phase) * 0.85) * delta;
        this.positions[i3 + 1] += this.velocities[i3 + 1] * delta;
        this.positions[i3 + 2] += (this.velocities[i3 + 2] + Math.cos(elapsed * 1.1 + phase) * 0.65) * delta;
        if (this.positions[i3 + 1] < py - 1.5) {
          this.positions[i3 + 1] = py + 17 + Math.random() * 5;
        }
      } else if (renderMode === 'sandstorm') {
        this.positions[i3] += this.velocities[i3] * delta;
        this.positions[i3 + 1] += (this.velocities[i3 + 1] + Math.sin(elapsed * 2.0 + phase) * 0.25) * delta;
        this.positions[i3 + 2] += this.velocities[i3 + 2] * delta;
        if (this.positions[i3 + 1] < py + 0.2 || this.positions[i3 + 1] > py + 10.0) {
          this.positions[i3 + 1] = py + 0.8 + Math.random() * 7.5;
        }
      } else {
        // Misty Forest swirling breeze
        this.positions[i3] += (this.velocities[i3] + Math.sin(elapsed * 0.9 + phase) * 0.35) * delta;
        this.positions[i3 + 1] += (this.velocities[i3 + 1] + Math.sin(elapsed * 1.5 + phase) * 0.25) * delta;
        this.positions[i3 + 2] += (this.velocities[i3 + 2] + Math.cos(elapsed * 0.8 + phase) * 0.35) * delta;
        if (this.positions[i3 + 1] < py + 0.2) {
          this.positions[i3 + 1] = py + 8 + Math.random() * 4;
        }
      }

      // Wrap-around local bounding box radius 28u around camera/player
      const dx = this.positions[i3] - px;
      if (dx > WEATHER_HALF_SPAN) this.positions[i3] -= WEATHER_HALF_SPAN * 2;
      else if (dx < -WEATHER_HALF_SPAN) this.positions[i3] += WEATHER_HALF_SPAN * 2;

      const dz = this.positions[i3 + 2] - pz;
      if (dz > WEATHER_HALF_SPAN) this.positions[i3 + 2] -= WEATHER_HALF_SPAN * 2;
      else if (dz < -WEATHER_HALF_SPAN) this.positions[i3 + 2] += WEATHER_HALF_SPAN * 2;
    }

    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.emitHud();
  }

  private emitHud(): void {
    const key = `${this.currentMode}|${this.overrideMode ?? 'auto'}`;
    if (key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onWeatherChange?.(this.getHudState());
    }
  }

  public dispose(): void {
    this.scene.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
