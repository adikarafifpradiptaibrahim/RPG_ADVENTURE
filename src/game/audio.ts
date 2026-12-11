/**
 * Web Audio API Sound Synthesizer & Dynamic MP3 BGM Manager for 3D RPG
 */
import whereTheRiverBendsUrl from '../assets/audio/Where_the_River_Bends.mp3';
import theQuietArchiveUrl from '../assets/audio/The_Quiet_Archive.mp3';
import titanBossBgmUrl from '../assets/audio/Titan_s_Heavy_Tread.mp3';
import ironMawWormBgmUrl from '../assets/audio/The_Iron_Maw.mp3';
import basaltDragonBgmUrl from '../assets/audio/Basalt_and_Brimstone.mp3';
import arcaneBeamSfxUrl from '../assets/sfx/mage/arcane beam/magic_beam.wav';
import starfallCastingSfxUrl from '../assets/sfx/mage/starfall/Magic_circle_casting.wav';
import starfallImpactSfxUrl from '../assets/sfx/mage/starfall/meteor_fall.wav';
import meteorBoomSfxUrl from '../assets/sfx/mage/starfall/Meteor_Boom.wav';
import cahayaSpellSfxUrl from '../assets/sfx/mage/cahaya/casting_spell.wav';
import blinkMagicSfxUrl from '../assets/sfx/mage/blink/blink_magic.wav';
import { cachedFetchAsset, getCachedAssetObjectUrl } from './storage/assetPreloader';

export {
  whereTheRiverBendsUrl,
  theQuietArchiveUrl,
  titanBossBgmUrl,
  ironMawWormBgmUrl,
  basaltDragonBgmUrl,
  arcaneBeamSfxUrl,
  starfallCastingSfxUrl,
  starfallImpactSfxUrl,
  meteorBoomSfxUrl,
  cahayaSpellSfxUrl,
  blinkMagicSfxUrl,
  whereTheRiverBendsUrl as relaxBgmUrl,
  whereTheRiverBendsUrl as overworldBgmUrl,
  titanBossBgmUrl as bossTitanBgmUrl,
};

export class SoundManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private isMusicPlaying: boolean = true; // Auto-play enabled by default
  private currentBossMusic: 'titan' | 'dragon' | 'worm' | null = null;
  private masterMusicVolume = 0.8;
  private bgmVolume = 0.8;
  private sfxVolume = 0.85;
  private userGestureAttached = false;
  private lastAnimalAmbientMs = 0;

  // --- Overworld & Menu BGM Audio Elements ---
  private menuAudio: HTMLAudioElement | null = null;
  private overworldAudio: HTMLAudioElement | null = null;
  private chillTracks: HTMLAudioElement[] = [];
  private currentChillIndex = 0;

  // --- Boss MP3 Audio Elements ---
  private titanAudio: HTMLAudioElement | null = null;
  private wormAudio: HTMLAudioElement | null = null;
  private dragonAudio: HTMLAudioElement | null = null;

  // --- Web Audio Low-Pass Filter Nodes for Boss Audio ---
  private bossNodes: {
    [K in 'titan' | 'dragon' | 'worm']?: {
      source?: MediaElementAudioSourceNode;
      filter?: BiquadFilterNode;
      gain?: GainNode;
    };
  } = {};

  private isAudioElementsInitialized = false;
  private currentBgmMode: 'menu' | 'overworld' | 'titan' | 'dragon' | 'worm' | 'none' = 'none';
  private crossfadeAnimId: number | null = null;
  private isVictoryPlaying = false;
  private victoryTimeoutId: any = null;
  public isGameplayActive = false;

  private noiseBuffer: AudioBuffer | null = null;

  // --- Arcane Beam SFX Buffer & Pool (magic_beam.wav) ---
  private arcaneBeamBuffer: AudioBuffer | null = null;
  private isArcaneBeamLoading = false;
  private arcaneBeamAudioPool: HTMLAudioElement[] = [];
  private arcaneBeamPoolIndex = 0;

  // --- Starfall SFX Buffers & Pools (Magic_circle_casting.wav & meteor_fall.wav) ---
  private starfallCastingBuffer: AudioBuffer | null = null;
  private starfallImpactBuffer: AudioBuffer | null = null;
  private isStarfallBuffersLoading = false;
  private starfallCastingAudioPool: HTMLAudioElement[] = [];
  private starfallImpactAudioPool: HTMLAudioElement[] = [];
  private starfallCastingPoolIndex = 0;
  private starfallImpactPoolIndex = 0;
  private activeStarfallChargeSource: AudioBufferSourceNode | null = null;
  private activeStarfallChargeAudio: HTMLAudioElement | null = null;

  // --- Cahaya (Celestial Heal) SFX Buffer & Pool (casting_spell.wav) ---
  private cahayaSpellBuffer: AudioBuffer | null = null;
  private isCahayaSpellLoading = false;
  private cahayaSpellAudioPool: HTMLAudioElement[] = [];
  private cahayaSpellPoolIndex = 0;

  // --- Blink (Langkah Dimensi) SFX Buffer & Pool (blink_magic.wav) ---
  private blinkMagicBuffer: AudioBuffer | null = null;
  private isBlinkMagicLoading = false;
  private blinkMagicAudioPool: HTMLAudioElement[] = [];
  private blinkMagicPoolIndex = 0;

  // --- Meteor Boom SFX Buffer & Pool (Meteor_Boom.wav for Giant Meteor Detonation) ---
  private meteorBoomBuffer: AudioBuffer | null = null;
  private isMeteorBoomLoading = false;
  private meteorBoomAudioPool: HTMLAudioElement[] = [];
  private meteorBoomPoolIndex = 0;

  constructor() {
    this.loadSavedSettings();
    this.setupUserGestureAutoplay();
  }

  public loadSavedSettings() {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    try {
      const savedMuted = localStorage.getItem('eldoria_muted');
      if (savedMuted !== null) {
        this.isMuted = savedMuted === 'true';
      }
      const savedBgm = localStorage.getItem('eldoria_bgm_vol');
      if (savedBgm !== null) {
        const val = parseFloat(savedBgm);
        if (!isNaN(val)) {
          this.bgmVolume = Math.max(0, Math.min(1, val));
          this.masterMusicVolume = this.bgmVolume;
        }
      }
      const savedSfx = localStorage.getItem('eldoria_sfx_vol');
      if (savedSfx !== null) {
        const val = parseFloat(savedSfx);
        if (!isNaN(val)) {
          this.sfxVolume = Math.max(0, Math.min(1, val));
        }
      }
    } catch {}
  }

  public get overworldAudioEl(): HTMLAudioElement | null {
    return this.overworldAudio;
  }

  public get titanAudioEl(): HTMLAudioElement | null {
    return this.titanAudio;
  }

  public getCurrentChillAudio(): HTMLAudioElement | null {
    if (this.chillTracks.length === 0) return null;
    return this.chillTracks[this.currentChillIndex] || this.chillTracks[0];
  }

  public getBossAudio(type: 'titan' | 'dragon' | 'worm'): HTMLAudioElement | null {
    if (type === 'titan') return this.titanAudio;
    if (type === 'worm') return this.wormAudio;
    if (type === 'dragon') return this.dragonAudio;
    return null;
  }

  public getCurrentBossAudio(): HTMLAudioElement | null {
    if (!this.currentBossMusic) return null;
    return this.getBossAudio(this.currentBossMusic);
  }

  public initAudioElements() {
    if (this.isAudioElementsInitialized || typeof Audio === 'undefined') return;
    try {
      this.isAudioElementsInitialized = true;

      // 1. Menu BGM: Where the River Bends (Main Menu & Character Select, looping, default volume 0.6)
      this.menuAudio = new Audio(whereTheRiverBendsUrl);
      this.menuAudio.loop = true;
      this.menuAudio.preload = 'auto';
      this.menuAudio.volume = this.isMuted ? 0 : this.bgmVolume * 0.6;

      // 2. Overworld Gameplay BGM: The Quiet Archive (Eldoria Open World, looping, default volume 0.5)
      this.overworldAudio = new Audio(theQuietArchiveUrl);
      this.overworldAudio.loop = true;
      this.overworldAudio.preload = 'auto';
      this.overworldAudio.volume = this.isMuted ? 0 : this.bgmVolume * 0.5;

      this.chillTracks = [this.overworldAudio, this.menuAudio];
      this.currentChillIndex = 0;

      // 2. Boss Audio Tracks (Looping)
      this.titanAudio = new Audio(titanBossBgmUrl);
      this.titanAudio.loop = true;
      this.titanAudio.preload = 'auto';
      this.titanAudio.volume = 0;

      this.wormAudio = new Audio(ironMawWormBgmUrl);
      this.wormAudio.loop = true;
      this.wormAudio.preload = 'auto';
      this.wormAudio.volume = 0;

      this.dragonAudio = new Audio(basaltDragonBgmUrl);
      this.dragonAudio.loop = true;
      this.dragonAudio.preload = 'auto';
      this.dragonAudio.volume = 0;

      // 3. Preload Arcane Beam SFX Audio Pool (magic_beam.wav)
      this.arcaneBeamAudioPool = [];
      for (let i = 0; i < 4; i++) {
        const beam = new Audio(arcaneBeamSfxUrl);
        beam.preload = 'auto';
        beam.volume = this.isMuted ? 0 : 0.9 * this.sfxVolume;
        this.arcaneBeamAudioPool.push(beam);
      }
      this.loadArcaneBeamBuffer();

      // 4. Preload Starfall SFX Audio Pools (Magic_circle_casting.wav & meteor_fall.wav)
      this.starfallCastingAudioPool = [];
      this.starfallImpactAudioPool = [];
      for (let i = 0; i < 3; i++) {
        const castAudio = new Audio(starfallCastingSfxUrl);
        castAudio.preload = 'auto';
        castAudio.volume = this.isMuted ? 0 : 0.9 * this.sfxVolume;
        this.starfallCastingAudioPool.push(castAudio);

        const impactAudio = new Audio(starfallImpactSfxUrl);
        impactAudio.preload = 'auto';
        impactAudio.volume = this.isMuted ? 0 : 0.95 * this.sfxVolume;
        this.starfallImpactAudioPool.push(impactAudio);
      }
      this.loadStarfallAudioBuffers();

      // 5. Preload Cahaya (Celestial Heal) SFX Audio Pool (casting_spell.wav)
      this.cahayaSpellAudioPool = [];
      for (let i = 0; i < 3; i++) {
        const spell = new Audio(cahayaSpellSfxUrl);
        spell.preload = 'auto';
        spell.volume = this.isMuted ? 0 : 0.9 * this.sfxVolume;
        this.cahayaSpellAudioPool.push(spell);
      }
      this.loadCahayaSpellBuffer();

      // 6. Preload Blink (Langkah Dimensi) SFX Audio Pool (blink_magic.wav)
      this.blinkMagicAudioPool = [];
      for (let i = 0; i < 3; i++) {
        const blink = new Audio(blinkMagicSfxUrl);
        blink.preload = 'auto';
        blink.volume = this.isMuted ? 0 : 0.9 * this.sfxVolume;
        this.blinkMagicAudioPool.push(blink);
      }
      this.loadBlinkMagicBuffer();

      // 7. Preload Meteor Boom SFX Audio Pool (Meteor_Boom.wav for Giant Meteor Impact)
      this.meteorBoomAudioPool = [];
      for (let i = 0; i < 3; i++) {
        const boom = new Audio(meteorBoomSfxUrl);
        boom.preload = 'auto';
        boom.volume = this.isMuted ? 0 : 1.0 * this.sfxVolume;
        this.meteorBoomAudioPool.push(boom);
      }
      this.loadMeteorBoomAudioBuffer();

      this.initBossAudioNodes();
    } catch (e) {
      console.warn('[SoundManager] Could not initialize audio elements:', e);
    }
  }

  private initBossAudioNodes() {
    this.initContext();
    if (!this.ctx) return;
    const bosses: ('titan' | 'dragon' | 'worm')[] = ['titan', 'dragon', 'worm'];
    bosses.forEach((type) => {
      if (this.bossNodes[type]?.filter) return;
      const audio = this.getBossAudio(type);
      if (!audio) return;
      try {
        const source = this.ctx!.createMediaElementSource(audio);
        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(20000, this.ctx!.currentTime);
        filter.Q.setValueAtTime(1.0, this.ctx!.currentTime);

        const gain = this.ctx!.createGain();
        gain.gain.setValueAtTime(1.0, this.ctx!.currentTime);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx!.destination);

        this.bossNodes[type] = { source, filter, gain };
      } catch (e) {
        this.bossNodes[type] = {};
      }
    });
  }

  private playNextChillTrack() {
    if (!this.isMusicPlaying || this.currentBgmMode !== 'overworld' || this.isVictoryPlaying) return;
    const prev = this.chillTracks[this.currentChillIndex];
    if (prev) {
      prev.pause();
      prev.currentTime = 0;
    }
    this.currentChillIndex = (this.currentChillIndex + 1) % this.chillTracks.length;
    const next = this.chillTracks[this.currentChillIndex];
    if (next) {
      next.volume = this.isMuted ? 0 : this.masterMusicVolume;
      next.play().catch(() => {});
    }
  }

  private setupUserGestureAutoplay() {
    if (this.userGestureAttached || typeof window === 'undefined') return;
    this.userGestureAttached = true;

    const unlock = () => {
      this.initContext();
      this.initAudioElements();
      this.loadArcaneBeamBuffer();
      this.loadStarfallAudioBuffers();
      this.loadCahayaSpellBuffer();
      this.loadBlinkMagicBuffer();
      if (this.isMusicPlaying && !this.isMuted && !this.isVictoryPlaying) {
        if (this.currentBossMusic) {
          this.playBossMusic(this.currentBossMusic);
        } else if (this.isGameplayActive) {
          this.playOverworldBGM();
        } else {
          this.playMenuBGM();
        }
      }
      const events = ['pointerdown', 'keydown', 'touchstart', 'click'];
      events.forEach((evt) => window.removeEventListener(evt, unlock));
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'click'];
    events.forEach((evt) => window.addEventListener(evt, unlock, { once: true, passive: true }));
  }

  /**
   * Plays Where the River Bends exclusively for Main Menu & Character Select (looping, default vol 0.6)
   */
  public playMenuBGM(duration = 1.5) {
    if (this.isVictoryPlaying) return;
    this.isGameplayActive = false;
    this.isMusicPlaying = true;
    this.initContext();
    this.initAudioElements();
    this.currentBossMusic = null;
    if (this.overworldAudio) {
      this.overworldAudio.pause();
    }
    this.crossfadeBgm('menu', duration, { continueFromPause: true });
    if (this.menuAudio && !this.isMuted) {
      this.menuAudio.play().catch(() => {});
    }
  }

  /**
   * Directly triggers Overworld relax BGM: The Quiet Archive (looping, default vol 0.5).
   * Safe to call inside browser user interaction handlers (Role Selection / Start Game).
   */
  public playOverworldBGM(duration = 1.5) {
    if (this.isVictoryPlaying) return;
    this.isGameplayActive = true;
    this.isMusicPlaying = true;
    this.initContext();
    this.initAudioElements();
    this.currentBossMusic = null;
    if (this.menuAudio) {
      this.menuAudio.pause();
      this.menuAudio.currentTime = 0;
    }
    this.crossfadeBgm('overworld', duration, { continueFromPause: true });
    if (this.overworldAudio && !this.isMuted) {
      this.overworldAudio.play().catch(() => {});
    }
  }

  public playOverworldMusic() {
    this.playOverworldBGM();
  }

  /**
   * Toggles BGM Play / Pause state and returns current playing boolean.
   * Directly synchronized with HUD music icon button.
   */
  public toggleBGM(start?: boolean): boolean {
    this.initContext();
    this.initAudioElements();

    if (start === undefined) {
      this.isMusicPlaying = !this.isMusicPlaying;
    } else {
      this.isMusicPlaying = start;
    }

    if (!this.isMusicPlaying) {
      this.crossfadeBgm('none', 0.5);
      return false;
    }

    if (this.currentBossMusic) {
      this.playBossMusic(this.currentBossMusic);
    } else {
      this.playOverworldBGM();
    }
    return true;
  }

  public toggleAmbientMusic(start?: boolean) {
    return this.toggleBGM(start);
  }

  public isBgmPlaying(): boolean {
    return this.isMusicPlaying;
  }

  public getMusicPlaying(): boolean {
    return this.isMusicPlaying;
  }

  public getCurrentBossMusic(): 'titan' | 'dragon' | 'worm' | null {
    return this.currentBossMusic;
  }

  public playBossMusic(bossType: 'titan' | 'dragon' | 'worm') {
    if (this.isVictoryPlaying) return;
    if (this.currentBossMusic === bossType && this.currentBgmMode === bossType) return;
    this.initContext();
    this.initAudioElements();
    this.initBossAudioNodes();

    this.currentBossMusic = bossType;

    // Reset low-pass filter to 20000Hz (full brightness / open spectrum)
    const node = this.bossNodes[bossType];
    if (node?.filter && this.ctx) {
      node.filter.frequency.cancelScheduledValues(this.ctx.currentTime);
      node.filter.frequency.setValueAtTime(20000, this.ctx.currentTime);
    }
    if (node?.gain && this.ctx) {
      node.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      node.gain.gain.setValueAtTime(1.0, this.ctx.currentTime);
    }

    this.crossfadeBgm(bossType, 1.5);
  }

  public playBossBGM(bossType: 'titan' | 'dragon' | 'worm') {
    return this.playBossMusic(bossType);
  }

  /**
   * Evade / Leash / Reset Boss:
   * When player escapes agro zone without boss dying:
   * 1. Low-Pass Filter Drop: Gradually filters high frequencies down to 320Hz over 2-3s (muffled distance sound)
   * 2. Smooth Crossfade: Fades out boss music while simultaneously fading in Chill music continuing from last pause position.
   */
  public evadeBossMusic(duration = 2.5) {
    if (this.isVictoryPlaying) return;
    if (!this.currentBossMusic) return;
    const activeBossType = this.currentBossMusic;
    this.currentBossMusic = null;

    this.initContext();
    const node = this.bossNodes[activeBossType];

    if (node?.filter && this.ctx) {
      const now = this.ctx.currentTime;
      node.filter.frequency.cancelScheduledValues(now);
      node.filter.frequency.setValueAtTime(Math.max(350, node.filter.frequency.value), now);
      node.filter.frequency.exponentialRampToValueAtTime(320, now + duration);
    }

    this.crossfadeBgm('overworld', duration, {
      continueFromPause: true,
      onComplete: () => {
        if (node?.filter && this.ctx) {
          node.filter.frequency.cancelScheduledValues(this.ctx.currentTime);
          node.filter.frequency.setValueAtTime(20000, this.ctx.currentTime);
        }
      },
    });
  }

  public stopBossMusic() {
    this.evadeBossMusic(2.0);
  }

  /**
   * Absolute Victory Transition (Boss Defeated):
   * 1. Immediately stops boss music at nearest beat
   * 2. Synthesizes a glorious Victory Stinger (synth fanfare with reverb/echo ring-out lasting ~4.0s)
   * 3. Resets and plays Overworld Chill music from beginning (0:00) once stinger completes.
   */
  public playBossVictory(bossName?: string) {
    if (this.isVictoryPlaying) return;
    this.isVictoryPlaying = true;
    this.currentBossMusic = null;

    if (this.crossfadeAnimId !== null) {
      cancelAnimationFrame(this.crossfadeAnimId);
      this.crossfadeAnimId = null;
    }

    // Instantly cut all boss music
    const bosses: ('titan' | 'dragon' | 'worm')[] = ['titan', 'dragon', 'worm'];
    bosses.forEach((type) => {
      const bAudio = this.getBossAudio(type);
      if (bAudio) {
        bAudio.pause();
        bAudio.currentTime = 0;
        bAudio.volume = 0;
      }
    });

    // Pause chill tracks during stinger
    this.chillTracks.forEach((t) => t.pause());

    // Play Victory Stinger
    this.synthesizeVictoryStinger();

    // After stinger completes (~4s), reset and play chill music from 0:00
    if (this.victoryTimeoutId) clearTimeout(this.victoryTimeoutId);
    this.victoryTimeoutId = setTimeout(() => {
      this.isVictoryPlaying = false;
      this.victoryTimeoutId = null;
      if (this.isMusicPlaying && !this.isMuted) {
        this.resetAndPlayChillMusic(0);
      }
    }, 4000);
  }

  public synthesizeVictoryStinger() {
    this.initContext();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Delay & Reverb feedback loop for spatial ring out
    const delay = this.ctx.createDelay();
    delay.delayTime.setValueAtTime(0.26, now);
    const feedback = this.ctx.createGain();
    feedback.gain.setValueAtTime(0.42, now);
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(3200, now);

    delay.connect(feedback);
    feedback.connect(delayFilter);
    delayFilter.connect(delay);
    delay.connect(this.musicGain || this.ctx.destination);

    const stingerMaster = this.ctx.createGain();
    stingerMaster.gain.setValueAtTime(0.55, now);
    stingerMaster.connect(this.musicGain || this.ctx.destination);
    stingerMaster.connect(delay);

    // Heroic Brass & Synth Stabs in D Major
    const stabs = [
      { time: 0.00, duration: 0.24, freqs: [293.66, 369.99, 440.0] },
      { time: 0.28, duration: 0.24, freqs: [369.99, 440.0, 554.37] },
      { time: 0.56, duration: 0.35, freqs: [392.00, 493.88, 587.33] },
      { time: 0.95, duration: 2.80, freqs: [293.66, 440.0, 587.33, 739.99, 880.0] },
    ];

    stabs.forEach((stab) => {
      const stabTime = now + stab.time;
      stab.freqs.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, stabTime);

        gain.gain.setValueAtTime(0.001, stabTime);
        gain.gain.linearRampToValueAtTime(0.25 / stab.freqs.length, stabTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, stabTime + stab.duration);

        osc.connect(gain);
        gain.connect(stingerMaster);
        osc.start(stabTime);
        osc.stop(stabTime + stab.duration + 0.05);
      });
    });

    // Sub-bass kinetic body punch on climax resolution
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(80, now + 0.95);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 1.45);
    subGain.gain.setValueAtTime(0.65, now + 0.95);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    subOsc.connect(subGain);
    subGain.connect(stingerMaster);
    subOsc.start(now + 0.95);
    subOsc.stop(now + 1.48);

    // Shimmering crystal chimes ringing out
    const chimes = [1760.0, 2217.46, 2637.02, 3520.0];
    chimes.forEach((cFreq, cIdx) => {
      const cTime = now + 1.05 + cIdx * 0.08;
      const cOsc = this.ctx!.createOscillator();
      const cGain = this.ctx!.createGain();
      cOsc.type = 'sine';
      cOsc.frequency.setValueAtTime(cFreq, cTime);
      cGain.gain.setValueAtTime(0.14, cTime);
      cGain.gain.exponentialRampToValueAtTime(0.001, cTime + 1.8);
      cOsc.connect(cGain);
      cGain.connect(stingerMaster);
      cOsc.start(cTime);
      cOsc.stop(cTime + 1.85);
    });
  }

  /**
   * Player Respawn:
   * 1. Stops any active boss music
   * 2. Resets and restarts Overworld Chill music from 0:00
   */
  public handlePlayerRespawn() {
    if (this.victoryTimeoutId) {
      clearTimeout(this.victoryTimeoutId);
      this.victoryTimeoutId = null;
    }
    this.isVictoryPlaying = false;
    this.currentBossMusic = null;

    const bosses: ('titan' | 'dragon' | 'worm')[] = ['titan', 'dragon', 'worm'];
    bosses.forEach((type) => {
      const b = this.getBossAudio(type);
      if (b) {
        b.pause();
        b.currentTime = 0;
        b.volume = 0;
      }
      const node = this.bossNodes[type];
      if (node?.filter && this.ctx) {
        node.filter.frequency.setValueAtTime(20000, this.ctx.currentTime);
      }
    });

    this.resetAndPlayChillMusic(0);
  }

  public resetAndPlayChillMusic(index = 0) {
    this.isVictoryPlaying = false;
    this.currentBossMusic = null;
    this.currentBgmMode = 'overworld';
    this.initAudioElements();

    const bosses: ('titan' | 'dragon' | 'worm')[] = ['titan', 'dragon', 'worm'];
    bosses.forEach((type) => {
      const b = this.getBossAudio(type);
      if (b) {
        b.pause();
        b.currentTime = 0;
        b.volume = 0;
      }
    });

    this.chillTracks.forEach((t) => {
      t.pause();
      t.currentTime = 0;
      t.volume = 0;
    });

    this.currentChillIndex = index % Math.max(1, this.chillTracks.length);
    const activeTrack = this.getCurrentChillAudio();
    if (activeTrack && this.isMusicPlaying && !this.isMuted) {
      activeTrack.currentTime = 0;
      activeTrack.play().catch(() => {});
      this.crossfadeBgm('overworld', 1.5);
    }
  }

  public crossfadeBgm(
    targetMode: 'menu' | 'overworld' | 'titan' | 'dragon' | 'worm' | 'none',
    duration = 1.5,
    options?: { continueFromPause?: boolean; onComplete?: () => void }
  ) {
    this.initAudioElements();

    if (this.crossfadeAnimId !== null) {
      cancelAnimationFrame(this.crossfadeAnimId);
      this.crossfadeAnimId = null;
    }

    this.currentBgmMode = targetMode;

    const allBossAudios = [this.titanAudio, this.wormAudio, this.dragonAudio].filter(Boolean) as HTMLAudioElement[];
    const targetBossAudio = targetMode !== 'menu' && targetMode !== 'overworld' && targetMode !== 'none' ? this.getBossAudio(targetMode) : null;

    if (this.isMuted || !this.isMusicPlaying) {
      if (this.menuAudio) this.menuAudio.volume = 0;
      if (this.overworldAudio) this.overworldAudio.volume = 0;
      allBossAudios.forEach((b) => (b.volume = 0));
      if (targetMode === 'none') {
        if (this.menuAudio) this.menuAudio.pause();
        if (this.overworldAudio) this.overworldAudio.pause();
        allBossAudios.forEach((b) => b.pause());
      }
      options?.onComplete?.();
      return;
    }

    const startMenuVol = this.menuAudio ? this.menuAudio.volume : 0;
    const startOverworldVol = this.overworldAudio ? this.overworldAudio.volume : 0;
    const startBossVols = new Map<HTMLAudioElement, number>();
    allBossAudios.forEach((b) => startBossVols.set(b, b.volume));

    const targetMenuVol = targetMode === 'menu' ? 0.6 * this.bgmVolume : 0;
    const targetOverworldVol = targetMode === 'overworld' ? 0.5 * this.bgmVolume : 0;

    if (targetMode === 'menu' && this.menuAudio) {
      if (this.menuAudio.paused) {
        this.menuAudio.play().catch(() => {});
      }
    } else if (targetMode === 'overworld' && this.overworldAudio) {
      if (this.overworldAudio.paused) {
        this.overworldAudio.play().catch(() => {});
      }
    } else if (targetBossAudio) {
      if (targetBossAudio.paused) {
        targetBossAudio.play().catch(() => {});
      }
    }

    const startTime = performance.now();
    const durationMs = Math.max(100, duration * 1000);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const ease = progress * progress * (3 - 2 * progress); // smoothstep

      if (this.menuAudio) {
        this.menuAudio.volume = Math.max(
          0,
          Math.min(1, startMenuVol + (targetMenuVol - startMenuVol) * ease)
        );
      }

      if (this.overworldAudio) {
        this.overworldAudio.volume = Math.max(
          0,
          Math.min(1, startOverworldVol + (targetOverworldVol - startOverworldVol) * ease)
        );
      }

      allBossAudios.forEach((b) => {
        const startB = startBossVols.get(b) || 0;
        const targetB = b === targetBossAudio ? 0.85 * this.bgmVolume : 0;
        b.volume = Math.max(0, Math.min(1, startB + (targetB - startB) * ease));
      });

      if (progress < 1) {
        this.crossfadeAnimId = requestAnimationFrame(step);
      } else {
        this.crossfadeAnimId = null;
        if (targetMode === 'menu') {
          if (this.overworldAudio) this.overworldAudio.pause();
          allBossAudios.forEach((b) => b.pause());
          if (this.menuAudio) this.menuAudio.volume = targetMenuVol;
        } else if (targetMode === 'overworld') {
          if (this.menuAudio) this.menuAudio.pause();
          allBossAudios.forEach((b) => b.pause());
          if (this.overworldAudio) this.overworldAudio.volume = targetOverworldVol;
        } else if (targetBossAudio) {
          if (this.menuAudio) this.menuAudio.pause();
          if (this.overworldAudio) this.overworldAudio.pause();
          allBossAudios.forEach((b) => {
            if (b !== targetBossAudio) b.pause();
          });
          targetBossAudio.volume = 0.85 * this.bgmVolume;
        } else {
          if (this.menuAudio) this.menuAudio.pause();
          if (this.overworldAudio) this.overworldAudio.pause();
          allBossAudios.forEach((b) => b.pause());
        }
        options?.onComplete?.();
      }
    };

    this.crossfadeAnimId = requestAnimationFrame(step);
  }

  public initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.gain.setValueAtTime(this.isMuted ? 0 : this.bgmVolume * 0.25, this.ctx.currentTime);
        this.sfxGain.gain.setValueAtTime(this.isMuted ? 0 : this.sfxVolume * 0.45, this.ctx.currentTime);

        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);

        // Precompute procedural organic noise buffer for realistic whooshes and impacts
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.8);
        this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.03 * white) / 1.03;
          data[i] = white * 0.35 + lastOut * 0.65;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.arcaneBeamBuffer && !this.isArcaneBeamLoading) {
      this.loadArcaneBeamBuffer();
    }
    if ((!this.starfallCastingBuffer || !this.starfallImpactBuffer) && !this.isStarfallBuffersLoading) {
      this.loadStarfallAudioBuffers();
    }
    if (!this.cahayaSpellBuffer && !this.isCahayaSpellLoading) {
      this.loadCahayaSpellBuffer();
    }
    if (!this.blinkMagicBuffer && !this.isBlinkMagicLoading) {
      this.loadBlinkMagicBuffer();
    }
    if (!this.meteorBoomBuffer && !this.isMeteorBoomLoading) {
      this.loadMeteorBoomAudioBuffer();
    }
  }

  public async loadArcaneBeamBuffer() {
    if (this.arcaneBeamBuffer || this.isArcaneBeamLoading || typeof window === 'undefined') return;
    this.isArcaneBeamLoading = true;
    try {
      this.initContext();
      if (!this.ctx) return;
      const response = await cachedFetchAsset(arcaneBeamSfxUrl);
      const arrayBuffer = await response.arrayBuffer();
      if (this.ctx) {
        this.arcaneBeamBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      }
    } catch (e) {
      console.warn('[SoundManager] Could not decode magic_beam.wav buffer, using HTMLAudioElement fallback:', e);
    } finally {
      this.isArcaneBeamLoading = false;
    }
  }

  public async loadStarfallAudioBuffers() {
    if ((this.starfallCastingBuffer && this.starfallImpactBuffer) || this.isStarfallBuffersLoading || typeof window === 'undefined') return;
    this.isStarfallBuffersLoading = true;
    try {
      this.initContext();
      if (!this.ctx) return;

      const [castRes, impactRes] = await Promise.all([
        !this.starfallCastingBuffer ? cachedFetchAsset(starfallCastingSfxUrl) : Promise.resolve(null),
        !this.starfallImpactBuffer ? cachedFetchAsset(starfallImpactSfxUrl) : Promise.resolve(null),
      ]);

      if (castRes && this.ctx) {
        const buf = await castRes.arrayBuffer();
        if (this.ctx) this.starfallCastingBuffer = await this.ctx.decodeAudioData(buf);
      }

      if (impactRes && this.ctx) {
        const buf = await impactRes.arrayBuffer();
        if (this.ctx) this.starfallImpactBuffer = await this.ctx.decodeAudioData(buf);
      }
    } catch (e) {
      console.warn('[SoundManager] Could not decode starfall audio buffers, using HTMLAudioElement fallback:', e);
    } finally {
      this.isStarfallBuffersLoading = false;
    }
  }

  public async loadCahayaSpellBuffer() {
    if (this.cahayaSpellBuffer || this.isCahayaSpellLoading || typeof window === 'undefined') return;
    this.isCahayaSpellLoading = true;
    try {
      this.initContext();
      if (!this.ctx) return;
      const response = await cachedFetchAsset(cahayaSpellSfxUrl);
      const arrayBuffer = await response.arrayBuffer();
      if (this.ctx) {
        this.cahayaSpellBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      }
    } catch (e) {
      console.warn('[SoundManager] Could not decode casting_spell.wav buffer, using HTMLAudioElement fallback:', e);
    } finally {
      this.isCahayaSpellLoading = false;
    }
  }

  public async loadBlinkMagicBuffer() {
    if (this.blinkMagicBuffer || this.isBlinkMagicLoading || typeof window === 'undefined') return;
    this.isBlinkMagicLoading = true;
    try {
      this.initContext();
      if (!this.ctx) return;
      const response = await cachedFetchAsset(blinkMagicSfxUrl);
      const arrayBuffer = await response.arrayBuffer();
      if (this.ctx) {
        this.blinkMagicBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      }
    } catch (e) {
      console.warn('[SoundManager] Could not decode blink_magic.wav buffer, using HTMLAudioElement fallback:', e);
    } finally {
      this.isBlinkMagicLoading = false;
    }
  }

  public async loadMeteorBoomAudioBuffer() {
    if (this.meteorBoomBuffer || this.isMeteorBoomLoading || typeof window === 'undefined') return;
    this.isMeteorBoomLoading = true;
    try {
      this.initContext();
      if (!this.ctx) return;
      const response = await cachedFetchAsset(meteorBoomSfxUrl);
      const arrayBuffer = await response.arrayBuffer();
      if (this.ctx) {
        this.meteorBoomBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      }
    } catch (e) {
      console.warn('[SoundManager] Could not decode Meteor_Boom.wav buffer, using HTMLAudioElement fallback:', e);
    } finally {
      this.isMeteorBoomLoading = false;
    }
  }

  /**
   * Pre-decodes all Mage skill audio buffers into AudioBuffer memory ahead of time
   * and binds idle BGM audio elements to local Cache API ObjectURLs.
   */
  public async preloadMageAudioBuffers(): Promise<void> {
    this.initContext();
    await Promise.allSettled([
      this.loadArcaneBeamBuffer(),
      this.loadStarfallAudioBuffers(),
      this.loadCahayaSpellBuffer(),
      this.loadBlinkMagicBuffer(),
      this.loadMeteorBoomAudioBuffer(),
      this.bindCachedAudioElements(),
    ]);
  }

  public async bindCachedAudioElements(): Promise<void> {
    if (typeof window === 'undefined') return;
    const pairs: Array<[HTMLAudioElement | null, string]> = [
      [this.menuAudio, whereTheRiverBendsUrl],
      [this.overworldAudio, theQuietArchiveUrl],
      [this.titanAudio, titanBossBgmUrl],
      [this.wormAudio, ironMawWormBgmUrl],
      [this.dragonAudio, basaltDragonBgmUrl],
    ];
    await Promise.allSettled(
      pairs.map(async ([audioEl, rawUrl]) => {
        if (!audioEl || !audioEl.paused || audioEl.src.startsWith('blob:')) return;
        const localUrl = await getCachedAssetObjectUrl(rawUrl);
        if (localUrl !== rawUrl && audioEl.paused) {
          audioEl.src = localUrl;
        }
      })
    );
  }

  // Helper for generating organic noise bursts (whooshes, blade friction, gas hiss, explosions)
  private playNoiseBurst(options: {
    duration: number;
    gain: number;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqEnd: number;
    delay?: number;
  }) {
    if (this.isMuted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + (options.delay || 0);

    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = options.filterType || 'bandpass';
    filter.frequency.setValueAtTime(options.freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.freqEnd), now + options.duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(options.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + options.duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    source.start(now);
    source.stop(now + options.duration + 0.02);
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setBgmVolume(val: number) {
    this.bgmVolume = Math.max(0, Math.min(1, val));
    this.masterMusicVolume = this.bgmVolume;
    try {
      localStorage.setItem('eldoria_bgm_vol', this.bgmVolume.toString());
    } catch {}
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(this.isMuted ? 0 : this.bgmVolume * 0.25, this.ctx.currentTime);
    }
    // Main Menu BGM
    if (this.menuAudio) {
      this.menuAudio.volume = this.isMuted ? 0 : this.bgmVolume * 0.6;
    }
    // Overworld BGM
    if (this.overworldAudio) {
      this.overworldAudio.volume = this.isMuted ? 0 : this.bgmVolume * 0.5;
    }
    // Boss BGM
    const currentBoss = this.getCurrentBossAudio();
    if (currentBoss && !this.isMuted) {
      currentBoss.volume = this.bgmVolume * 0.85;
    }
  }

  public setSfxVolume(val: number) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    try {
      localStorage.setItem('eldoria_sfx_vol', this.sfxVolume.toString());
    } catch {}
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.isMuted ? 0 : this.sfxVolume * 0.45, this.ctx.currentTime);
    }
    if (!this.isMuted) {
      this.arcaneBeamAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.starfallCastingAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.starfallImpactAudioPool.forEach((a) => (a.volume = 0.95 * this.sfxVolume));
      this.cahayaSpellAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.blinkMagicAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.meteorBoomAudioPool.forEach((a) => (a.volume = 1.0 * this.sfxVolume));
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    try {
      localStorage.setItem('eldoria_muted', muted ? 'true' : 'false');
    } catch {}
    if (this.musicGain && this.sfxGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(muted ? 0 : this.bgmVolume * 0.25, this.ctx.currentTime);
      this.sfxGain.gain.setValueAtTime(muted ? 0 : this.sfxVolume * 0.45, this.ctx.currentTime);
    }
    const currentBoss = this.getCurrentBossAudio();

    if (muted) {
      if (this.menuAudio) this.menuAudio.volume = 0;
      if (this.overworldAudio) this.overworldAudio.volume = 0;
      if (this.titanAudio) this.titanAudio.volume = 0;
      if (this.wormAudio) this.wormAudio.volume = 0;
      if (this.dragonAudio) this.dragonAudio.volume = 0;
      this.arcaneBeamAudioPool.forEach((a) => (a.volume = 0));
      this.starfallCastingAudioPool.forEach((a) => (a.volume = 0));
      this.starfallImpactAudioPool.forEach((a) => (a.volume = 0));
      this.cahayaSpellAudioPool.forEach((a) => (a.volume = 0));
      this.blinkMagicAudioPool.forEach((a) => (a.volume = 0));
      this.meteorBoomAudioPool.forEach((a) => (a.volume = 0));
    } else {
      if (this.menuAudio) this.menuAudio.volume = this.bgmVolume * 0.6;
      if (this.overworldAudio) this.overworldAudio.volume = this.bgmVolume * 0.5;
      if (this.titanAudio) this.titanAudio.volume = this.bgmVolume * 0.85;
      if (this.wormAudio) this.wormAudio.volume = this.bgmVolume * 0.85;
      if (this.dragonAudio) this.dragonAudio.volume = this.bgmVolume * 0.85;
      this.arcaneBeamAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.starfallCastingAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.starfallImpactAudioPool.forEach((a) => (a.volume = 0.95 * this.sfxVolume));
      this.cahayaSpellAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.blinkMagicAudioPool.forEach((a) => (a.volume = 0.9 * this.sfxVolume));
      this.meteorBoomAudioPool.forEach((a) => (a.volume = 1.0 * this.sfxVolume));

      if (this.isMusicPlaying && !this.isVictoryPlaying) {
        if (this.currentBossMusic && currentBoss) {
          currentBoss.volume = this.bgmVolume * 0.85;
          if (currentBoss.paused) currentBoss.play().catch(() => {});
          if (this.overworldAudio) this.overworldAudio.volume = 0;
          if (this.menuAudio) this.menuAudio.volume = 0;
        } else if (this.currentBgmMode === 'menu' || !this.isGameplayActive) {
          if (this.menuAudio) {
            this.menuAudio.volume = this.bgmVolume * 0.6;
            if (this.menuAudio.paused) this.menuAudio.play().catch(() => {});
          }
          if (this.overworldAudio) this.overworldAudio.volume = 0;
        } else {
          if (this.overworldAudio) {
            this.overworldAudio.volume = this.bgmVolume * 0.5;
            if (this.overworldAudio.paused) this.overworldAudio.play().catch(() => {});
          }
          if (this.menuAudio) this.menuAudio.volume = 0;
        }
      }
    }
  }

  public playMenuClick() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(750, now);
    osc.frequency.exponentialRampToValueAtTime(350, now + 0.05);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public getMuted() {
    return this.isMuted;
  }

  public playSlash() {
    this.playWarriorCleave(1);
  }

  // --- WARRIOR SOUNDS (Heavy, Metallic, Concussive) ---
  public playWarriorCleave(combo: 1 | 2 | 3 = 1) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    if (combo === 3) {
      // Finisher: Massive 360Ã‚Â° Greatsword cleave with metallic blade ring + deep sub-bass thump
      this.playNoiseBurst({
        duration: 0.26,
        gain: 0.38,
        filterType: 'bandpass',
        freqStart: 2400,
        freqEnd: 280,
      });

      // Concussive Heavy Metal Sub-bass impact
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(160, now);
      subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
      subGain.gain.setValueAtTime(0.65, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      subOsc.connect(subGain);
      subGain.connect(this.sfxGain);
      subOsc.start(now);
      subOsc.stop(now + 0.34);

      // Steel resonance ring
      const ringOsc = this.ctx.createOscillator();
      const ringGain = this.ctx.createGain();
      ringOsc.type = 'triangle';
      ringOsc.frequency.setValueAtTime(840, now + 0.04);
      ringOsc.frequency.exponentialRampToValueAtTime(320, now + 0.3);
      ringGain.gain.setValueAtTime(0.3, now + 0.04);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      ringOsc.connect(ringGain);
      ringGain.connect(this.sfxGain);
      ringOsc.start(now + 0.04);
      ringOsc.stop(now + 0.32);
    } else {
      // Combo 1 & 2: Quick, heavy blade whoosh with crisp steel slicing transient
      this.playNoiseBurst({
        duration: 0.16,
        gain: 0.3,
        filterType: 'bandpass',
        freqStart: combo === 1 ? 2200 : 2800,
        freqEnd: 350,
      });

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const startFreq = combo === 1 ? 320 : 380;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.15);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }

  public playWarriorShieldSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Heavy 808-style concussive sub punch
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(150, now);
    subOsc.frequency.exponentialRampToValueAtTime(35, now + 0.28);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.29);

    // 2. Metallic shield clank (resonating metal bell/plate)
    const clankOsc = this.ctx.createOscillator();
    const clankGain = this.ctx.createGain();
    clankOsc.type = 'triangle';
    clankOsc.frequency.setValueAtTime(680, now);
    clankOsc.frequency.exponentialRampToValueAtTime(240, now + 0.2);
    clankGain.gain.setValueAtTime(0.38, now);
    clankGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    clankOsc.connect(clankGain);
    clankGain.connect(this.sfxGain);
    clankOsc.start(now);
    clankOsc.stop(now + 0.23);

    // 3. Air blast noise burst
    this.playNoiseBurst({
      duration: 0.18,
      gain: 0.35,
      filterType: 'lowpass',
      freqStart: 1800,
      freqEnd: 150,
    });
  }

  // ==========================================
  // EPIC CHARACTER ACTIVE SKILL AUDIO SYNTHESIZERS
  // ==========================================

  // 1. TEBAS 360Ã‚Â° (Full 360Ã‚Â° Greatsword Cleave Finisher)
  // Concussive sub-bass punch (75Hz -> 26Hz) + high-velocity razor steel whoosh + resonant harmonic blade ring
  public playSkillTebas360() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // A. Sub-bass kinetic body punch
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(75, now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.32);
    subGain.gain.setValueAtTime(0.65, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.33);

    // B. High-velocity aerodynamic blade slice whoosh
    this.playNoiseBurst({
      duration: 0.32,
      gain: 0.52,
      filterType: 'bandpass',
      freqStart: 3800,
      freqEnd: 220,
    });

    // C. Resonating forged steel blade sing
    const ringOsc = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ringOsc.type = 'triangle';
    ringOsc.frequency.setValueAtTime(1180, now + 0.03);
    ringOsc.frequency.exponentialRampToValueAtTime(440, now + 0.38);
    ringGain.gain.setValueAtTime(0.42, now + 0.03);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    ringOsc.connect(ringGain);
    ringGain.connect(this.sfxGain);
    ringOsc.start(now + 0.03);
    ringOsc.stop(now + 0.39);
  }

  // 2. PUSARAN BADAI BAJA (Skill 1: Whirlwind Cyclone 360Ã‚Â°)
  // Roaring elemental tornado bass drone + multi-layer swirling wind vortex + rapid steel blade friction slices
  public playSkillPusaran() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // A. Low-frequency cyclone rumble drone
    const droneOsc = this.ctx.createOscillator();
    const droneGain = this.ctx.createGain();
    droneOsc.type = 'sawtooth';
    droneOsc.frequency.setValueAtTime(85, now);
    droneOsc.frequency.linearRampToValueAtTime(120, now + 0.25);
    droneOsc.frequency.exponentialRampToValueAtTime(40, now + 0.55);
    droneGain.gain.setValueAtTime(0.45, now);
    droneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    droneOsc.connect(droneGain);
    droneGain.connect(this.sfxGain);
    droneOsc.start(now);
    droneOsc.stop(now + 0.56);

    // B. Multi-burst swirling vortex whooshes (simulates 360-degree rotation)
    [0, 0.1, 0.22, 0.34].forEach((delay, idx) => {
      this.playNoiseBurst({
        duration: 0.24,
        gain: 0.42 - idx * 0.05,
        filterType: 'bandpass',
        freqStart: 1200 + idx * 400,
        freqEnd: 300,
        delay,
      });

      // Steel blade friction sweep
      const sliceOsc = this.ctx!.createOscillator();
      const sliceGain = this.ctx!.createGain();
      sliceOsc.type = 'triangle';
      sliceOsc.frequency.setValueAtTime(700 + idx * 180, now + delay);
      sliceOsc.frequency.exponentialRampToValueAtTime(220, now + delay + 0.18);
      sliceGain.gain.setValueAtTime(0.3, now + delay);
      sliceGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.18);
      sliceOsc.connect(sliceGain);
      sliceGain.connect(this.sfxGain!);
      sliceOsc.start(now + delay);
      sliceOsc.stop(now + delay + 0.19);
    });
  }

  // 3. TERJANGAN PERISAI SUCI (Skill 2: Holy Shield Rush & Concussive Impact)
  // Kinetic sonic charge whoosh + heavy 808 shield impact slam + resonant brass shield clang + compressed air blast
  public playSkillTerjang() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // A. Kinetic charge sonic rush whoosh
    this.playNoiseBurst({
      duration: 0.22,
      gain: 0.45,
      filterType: 'lowpass',
      freqStart: 500,
      freqEnd: 1900,
    });

    // B. Heavy 808 sub-bass concussion slam on impact
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(175, now + 0.12);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    subGain.gain.setValueAtTime(0.72, now + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now + 0.12);
    subOsc.stop(now + 0.43);

    // C. Resonating heavy metal buckler shield clang
    const clangOsc = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clangOsc.type = 'triangle';
    clangOsc.frequency.setValueAtTime(820, now + 0.12);
    clangOsc.frequency.exponentialRampToValueAtTime(180, now + 0.36);
    clangGain.gain.setValueAtTime(0.55, now + 0.12);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    clangOsc.connect(clangGain);
    clangGain.connect(this.sfxGain);
    clangOsc.start(now + 0.12);
    clangOsc.stop(now + 0.37);

    // D. Compressed shockwave air dispersion
    this.playNoiseBurst({
      duration: 0.25,
      gain: 0.48,
      filterType: 'bandpass',
      freqStart: 2600,
      freqEnd: 140,
      delay: 0.12,
    });
  }

  // 4. BENTENG BESI SUCI (Skill 3: Holy Iron Fortress & Divine Barrier Dome)
  // Sacred divine cathedral bell harmony (528Hz + 792Hz) + heavy ground stake slam + radiant glowing forcefield aura shimmer
  public playSkillBenteng() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // A. Heavy ground stake impact thump (sword stabbing earth)
    const thumpOsc = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(120, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(30, now + 0.3);
    thumpGain.gain.setValueAtTime(0.65, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.31);

    // B. Dual harmonic cathedral bell chimes (Solfeggio harmonic 528Hz root + 792Hz pure fifth)
    [528, 792].forEach((freq, idx) => {
      const bellOsc = this.ctx!.createOscillator();
      const bellGain = this.ctx!.createGain();
      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(freq, now + 0.05);
      bellOsc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.65);
      bellGain.gain.setValueAtTime(0.4 - idx * 0.1, now + 0.05);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      bellOsc.connect(bellGain);
      bellGain.connect(this.sfxGain!);
      bellOsc.start(now + 0.05);
      bellOsc.stop(now + 0.66);
    });

    // C. Shimmering divine aura shimmer whoosh
    this.playNoiseBurst({
      duration: 0.55,
      gain: 0.38,
      filterType: 'highpass',
      freqStart: 800,
      freqEnd: 3600,
      delay: 0.06,
    });
  }

  // 5. LOMPAT & DENTUMAN TANAH (Jump & Heavy Ground Slam)
  // Takeoff: kinetic spring leap whoosh + armor plate clatter
  public playSkillLompat() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Upward kinetic swoosh
    const swooshOsc = this.ctx.createOscillator();
    const swooshGain = this.ctx.createGain();
    swooshOsc.type = 'sine';
    swooshOsc.frequency.setValueAtTime(140, now);
    swooshOsc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    swooshGain.gain.setValueAtTime(0.35, now);
    swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    swooshOsc.connect(swooshGain);
    swooshGain.connect(this.sfxGain);
    swooshOsc.start(now);
    swooshOsc.stop(now + 0.19);

    // Armor rustle / step noise
    this.playNoiseBurst({
      duration: 0.14,
      gain: 0.28,
      filterType: 'bandpass',
      freqStart: 1800,
      freqEnd: 600,
    });
  }

  // Ground Landing: Heavy seismic earth impact slam
  public playSkillLompatLand() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Heavy subterranean earth thud
    const landOsc = this.ctx.createOscillator();
    const landGain = this.ctx.createGain();
    landOsc.type = 'sine';
    landOsc.frequency.setValueAtTime(130, now);
    landOsc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    landGain.gain.setValueAtTime(0.68, now);
    landGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    landOsc.connect(landGain);
    landGain.connect(this.sfxGain);
    landOsc.start(now);
    landOsc.stop(now + 0.29);

    // Shattering dust & gravel impact burst
    this.playNoiseBurst({
      duration: 0.22,
      gain: 0.42,
      filterType: 'lowpass',
      freqStart: 1400,
      freqEnd: 110,
    });
  }

  // --- MAGE SOUNDS (Crystalline, Astral, Ethereal) ---
  public playMageBolt() {
    this.playArcaneBeam();
  }

  /**
   * Plays the Mage Arcane Beam SFX using magic_beam.wav with zero latency
   * Uses Web Audio API AudioBuffer with preloaded HTMLAudioElement pooling fallback
   */
  public playArcaneBeam(volume = 0.9) {
    if (this.isMuted) return;
    this.initContext();

    const finalVolume = Math.min(1.0, Math.max(0.0, volume));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, high dynamic range)
    if (this.ctx && this.arcaneBeamBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const source = this.ctx.createBufferSource();
        source.buffer = this.arcaneBeamBuffer;
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(finalVolume, this.ctx.currentTime);
        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }
        source.start(0);
        return;
      } catch (e) {
        // Fallback to HTMLAudioElement pool if Web Audio buffer node fails
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool (Zero GC, rapid-fire safe)
    if (this.arcaneBeamAudioPool.length > 0) {
      const audio = this.arcaneBeamAudioPool[this.arcaneBeamPoolIndex];
      this.arcaneBeamPoolIndex = (this.arcaneBeamPoolIndex + 1) % this.arcaneBeamAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : Math.min(1.0, finalVolume * 0.9);
          audio.play().catch(() => {});
        } catch {}
      }
    } else {
      // On-demand instance if pool not yet initialized
      try {
        const audio = new Audio(arcaneBeamSfxUrl);
        audio.volume = this.isMuted ? 0 : Math.min(1.0, finalVolume * 0.9);
        audio.play().catch(() => {});
        this.arcaneBeamAudioPool.push(audio);
      } catch {}
    }

    // Trigger buffer decoding in background if not already loaded
    if (!this.arcaneBeamBuffer && !this.isArcaneBeamLoading) {
      this.loadArcaneBeamBuffer();
    }
  }

  // Backward-compatible alias for existing callers
  public playMageArcaneLaser(volume = 0.9) {
    this.playArcaneBeam(volume);
  }

  // --- STARFALL METEOR SPELL SFX ---
  // 1. Starfall Casting Phase SFX (Magic_circle_casting.wav for 1.0s duration)
  public playStarfallCharge(duration = 1.0, volume = 0.9) {
    if (this.isMuted) return;
    this.initContext();
    this.stopStarfallCharge();

    const finalVolume = Math.min(1.0, Math.max(0.0, volume));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, exact duration envelope)
    if (this.ctx && this.starfallCastingBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const now = this.ctx.currentTime;
        const source = this.ctx.createBufferSource();
        source.buffer = this.starfallCastingBuffer;
        const gainNode = this.ctx.createGain();

        // 1.0s casting duration envelope
        gainNode.gain.setValueAtTime(finalVolume, now);
        gainNode.gain.setValueAtTime(finalVolume, now + Math.max(0.1, duration - 0.08));
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }

        source.start(now);
        source.stop(now + duration + 0.05);
        this.activeStarfallChargeSource = source;
        return;
      } catch (e) {
        // Fallback to HTMLAudioElement
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool
    if (this.starfallCastingAudioPool.length > 0) {
      const audio = this.starfallCastingAudioPool[this.starfallCastingPoolIndex];
      this.starfallCastingPoolIndex = (this.starfallCastingPoolIndex + 1) % this.starfallCastingAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : Math.min(1.0, finalVolume * 0.9);
          audio.play().catch(() => {});
          this.activeStarfallChargeAudio = audio;

          setTimeout(() => {
            if (this.activeStarfallChargeAudio === audio && !audio.paused) {
              audio.pause();
              audio.currentTime = 0;
            }
          }, duration * 1000);
        } catch {}
      }
    }

    if (!this.starfallCastingBuffer && !this.isStarfallBuffersLoading) {
      this.loadStarfallAudioBuffers();
    }
  }

  public playStarfallCasting(duration = 1.0, volume = 0.9) {
    this.playStarfallCharge(duration, volume);
  }

  public stopStarfallCharge() {
    if (this.activeStarfallChargeSource) {
      try {
        this.activeStarfallChargeSource.stop();
      } catch {}
      this.activeStarfallChargeSource = null;
    }
    if (this.activeStarfallChargeAudio) {
      try {
        this.activeStarfallChargeAudio.pause();
        this.activeStarfallChargeAudio.currentTime = 0;
      } catch {}
      this.activeStarfallChargeAudio = null;
    }
  }

  // 2. Starfall Meteor Impact Phase SFX (meteor_fall.wav for rolling impacts & finisher)
  public playStarfallImpact(isFinisher = false, index = 0, volume = 0.95) {
    if (this.isMuted) return;
    this.initContext();

    const mult = isFinisher ? 1.0 : 0.88;
    const finalVolume = Math.min(1.0, Math.max(0.0, volume * mult));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, high dynamic range)
    if (this.ctx && this.starfallImpactBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const now = this.ctx.currentTime;
        const source = this.ctx.createBufferSource();
        source.buffer = this.starfallImpactBuffer;

        // Finisher has slightly deeper pitch and maximum impact
        if (isFinisher) {
          source.playbackRate.setValueAtTime(0.88, now);
        } else {
          // Subtle pitch variation (+/- 6%) for rolling volley to keep it lively
          const pitch = 0.96 + (index % 5) * 0.025;
          source.playbackRate.setValueAtTime(pitch, now);
        }

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(finalVolume, now);

        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }

        source.start(now);
        return;
      } catch (e) {
        // Fallback to HTMLAudioElement
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool
    if (this.starfallImpactAudioPool.length > 0) {
      const audio = this.starfallImpactAudioPool[this.starfallImpactPoolIndex];
      this.starfallImpactPoolIndex = (this.starfallImpactPoolIndex + 1) % this.starfallImpactAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : Math.min(1.0, finalVolume);
          audio.play().catch(() => {});
        } catch {}
      }
    }

    if (!this.starfallImpactBuffer && !this.isStarfallBuffersLoading) {
      this.loadStarfallAudioBuffers();
    }
  }

  // 3. Meteor Boom SFX for Giant Cataclysmic Meteor Detonation (Meteor_Boom.wav - Volume 1.0)
  public playMeteorBoom(volume = 1.0) {
    if (this.isMuted) return;
    this.initContext();

    const finalVolume = Math.min(1.0, Math.max(0.0, volume));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, high dynamic range)
    if (this.ctx && this.meteorBoomBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const now = this.ctx.currentTime;
        const source = this.ctx.createBufferSource();
        source.buffer = this.meteorBoomBuffer;

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(finalVolume, now);

        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }

        source.start(now);
        return;
      } catch (e) {
        console.warn('[SoundManager] Could not play meteor boom buffer, falling back to Audio pool:', e);
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool
    if (this.meteorBoomAudioPool.length > 0) {
      const audio = this.meteorBoomAudioPool[this.meteorBoomPoolIndex];
      this.meteorBoomPoolIndex = (this.meteorBoomPoolIndex + 1) % this.meteorBoomAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : Math.min(1.0, finalVolume);
          audio.play().catch(() => {});
        } catch {}
      }
    }

    if (!this.meteorBoomBuffer && !this.isMeteorBoomLoading) {
      this.loadMeteorBoomAudioBuffer();
    }
  }

  public playMageNova() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Cosmic sub-bass explosion
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(160, now);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.46);

    // 2. Astral celestial chord explosion
    const celestialChord = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
    celestialChord.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const startTime = now + idx * 0.025;
      osc.frequency.setValueAtTime(freq, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.8, startTime + 0.38);

      gain.gain.setValueAtTime(0.22, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.48);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });

    // 3. Cosmic stardust dispersion noise
    this.playNoiseBurst({
      duration: 0.42,
      gain: 0.35,
      filterType: 'highpass',
      freqStart: 1800,
      freqEnd: 4200,
    });
  }

  // 4. Glacial Crystal Barrage - Ice Shard Launch SFX (Crystalline High Chime Swish)
  public playIceShardLaunch(index = 0, volume = 0.65) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const baseFreq = 1600 + (index % 6) * 110;

    // High crystalline whistle chime
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.12);

      gain.gain.setValueAtTime(volume * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {}

    // Resonant airy swish
    this.playNoiseBurst({
      duration: 0.14,
      gain: volume * 0.4,
      filterType: 'bandpass',
      freqStart: baseFreq,
      freqEnd: baseFreq * 1.6,
    });
  }

  // 5. Glacial Crystal Barrage - Ice Shard Shatter Impact SFX (Glass/Crystal Fracture Crunch)
  public playIceShatter(isBoss = false, volume = 0.85) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const mult = isBoss ? 1.25 : 1.0;
    const finalVol = Math.min(1.0, volume * mult);

    // Multi-frequency glass chime ring
    [2200, 2850, 3600].forEach((freq, idx) => {
      try {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.01;
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.6, start + 0.18);

        gain.gain.setValueAtTime(finalVol * 0.35, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(start);
        osc.stop(start + 0.19);
      } catch {}
    });

    // Sharp crystalline fracture crunch noise
    this.playNoiseBurst({
      duration: isBoss ? 0.28 : 0.20,
      gain: finalVol * 0.55,
      filterType: 'bandpass',
      freqStart: 3800,
      freqEnd: 850,
    });
  }

  /**
   * Plays the Mage Skill 2 'Blink' (Langkah Dimensi) SFX using blink_magic.wav with zero latency
   * Uses Web Audio API AudioBuffer with preloaded HTMLAudioElement pooling fallback
   */
  public playMageBlink(volume = 0.9) {
    if (this.isMuted) return;
    this.initContext();

    const finalVolume = Math.min(1.0, Math.max(0.0, volume));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, high dynamic range)
    if (this.ctx && this.blinkMagicBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const source = this.ctx.createBufferSource();
        source.buffer = this.blinkMagicBuffer;
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(finalVolume, this.ctx.currentTime);
        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }
        source.start();
        return;
      } catch (e) {
        console.warn('[SoundManager] Failed to play decoded blink_magic buffer, falling back to Audio pool:', e);
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool
    if (this.blinkMagicAudioPool.length > 0) {
      const audio = this.blinkMagicAudioPool[this.blinkMagicPoolIndex];
      this.blinkMagicPoolIndex = (this.blinkMagicPoolIndex + 1) % this.blinkMagicAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : finalVolume;
          const p = audio.play();
          if (p !== undefined) {
            p.catch(() => {});
          }
        } catch {
          // Browser autoplay restriction
        }
      }
    }

    // Trigger buffer decoding in background if not already loaded
    if (!this.blinkMagicBuffer && !this.isBlinkMagicLoading) {
      this.loadBlinkMagicBuffer();
    }
    if (!this.meteorBoomBuffer && !this.isMeteorBoomLoading) {
      this.loadMeteorBoomAudioBuffer();
    }
  }

  public playBlink(volume = 0.9) {
    this.playMageBlink(volume);
  }

  /**
   * Plays the Mage Skill 'Cahaya' (Hujan Cahaya Astral / Celestial Heal) SFX using casting_spell.wav with zero latency
   * Uses Web Audio API AudioBuffer with preloaded HTMLAudioElement pooling fallback
   */
  public playCahayaSpell(volume = 0.9) {
    if (this.isMuted) return;
    this.initContext();

    const finalVolume = Math.min(1.0, Math.max(0.0, volume));

    // Priority 1: Web Audio API AudioBuffer (Instant 0ms latency, high dynamic range)
    if (this.ctx && this.cahayaSpellBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        const source = this.ctx.createBufferSource();
        source.buffer = this.cahayaSpellBuffer;
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(finalVolume, this.ctx.currentTime);
        source.connect(gainNode);
        if (this.sfxGain) {
          gainNode.connect(this.sfxGain);
        } else {
          gainNode.connect(this.ctx.destination);
        }
        source.start();
        return;
      } catch (e) {
        console.warn('[SoundManager] Failed to play decoded casting_spell buffer, falling back to Audio pool:', e);
      }
    }

    // Priority 2: Pre-allocated HTMLAudioElement Pool
    if (this.cahayaSpellAudioPool.length > 0) {
      const audio = this.cahayaSpellAudioPool[this.cahayaSpellPoolIndex];
      this.cahayaSpellPoolIndex = (this.cahayaSpellPoolIndex + 1) % this.cahayaSpellAudioPool.length;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = this.isMuted ? 0 : finalVolume;
          const p = audio.play();
          if (p !== undefined) {
            p.catch(() => {});
          }
        } catch {
          // Browser autoplay restriction
        }
      }
    }

    // Trigger buffer decoding in background if not already loaded
    if (!this.cahayaSpellBuffer && !this.isCahayaSpellLoading) {
      this.loadCahayaSpellBuffer();
    }
  }

  public playMageCelestialHeal(volume = 0.9) {
    this.playCahayaSpell(volume);
  }

  // --- ROGUE & HUNTER SOUNDS (Razor-Sharp, Rapid, Aerodynamic) ---
  public playRogueDoubleSlash(combo: 1 | 2 | 3 = 1) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    if (combo === 3) {
      // Finisher: 360Ã‚Â° Shadow Whirlwind double scissor slice
      this.playNoiseBurst({
        duration: 0.22,
        gain: 0.36,
        filterType: 'bandpass',
        freqStart: 4200,
        freqEnd: 480,
      });

      [0, 0.06].forEach((delay, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(idx === 0 ? 840 : 960, now + delay);
        osc.frequency.exponentialRampToValueAtTime(180, now + delay + 0.12);

        gain.gain.setValueAtTime(0.35, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);

        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + delay);
        osc.stop(now + delay + 0.13);
      });

      // Low shadow thud
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(120, now);
      sub.frequency.exponentialRampToValueAtTime(40, now + 0.2);
      subGain.gain.setValueAtTime(0.4, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.21);
    } else {
      // Rapid dual dagger slashes with razor-sharp high frequency whoosh
      [0, 0.055].forEach((delay, idx) => {
        this.playNoiseBurst({
          duration: 0.1,
          gain: 0.28,
          filterType: 'highpass',
          freqStart: 2500,
          freqEnd: 5500,
          delay,
        });

        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(idx === 0 ? 880 : 1020, now + delay);
        osc.frequency.exponentialRampToValueAtTime(260, now + delay + 0.08);

        gain.gain.setValueAtTime(0.3, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.08);

        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + delay);
        osc.stop(now + delay + 0.09);
      });
    }
  }

  public playRogueShadowFlurry() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // 5 rapid-fire slashes with accelerating tempo
    const strikeDelays = [0, 0.06, 0.11, 0.15, 0.18];
    strikeDelays.forEach((delay, idx) => {
      const t = now + delay;

      this.playNoiseBurst({
        duration: 0.07,
        gain: 0.25,
        filterType: 'bandpass',
        freqStart: 3500 + idx * 300,
        freqEnd: 1200,
        delay,
      });

      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680 + idx * 120, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.06);

      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  public playRogueSmoke() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Canister pop
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'square';
    pop.frequency.setValueAtTime(220, now);
    pop.frequency.exponentialRampToValueAtTime(60, now + 0.08);
    popGain.gain.setValueAtTime(0.35, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    pop.connect(popGain);
    popGain.connect(this.sfxGain);
    pop.start(now);
    pop.stop(now + 0.09);

    // 2. Prolonged pressurized gas hiss
    this.playNoiseBurst({
      duration: 0.38,
      gain: 0.35,
      filterType: 'lowpass',
      freqStart: 2800,
      freqEnd: 650,
    });

    // 3. Sinister shadow drone
    const drone = this.ctx.createOscillator();
    const droneGain = this.ctx.createGain();
    drone.type = 'triangle';
    drone.frequency.setValueAtTime(95, now);
    drone.frequency.exponentialRampToValueAtTime(45, now + 0.35);
    droneGain.gain.setValueAtTime(0.3, now);
    droneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    drone.connect(droneGain);
    droneGain.connect(this.sfxGain);
    drone.start(now);
    drone.stop(now + 0.36);
  }

  public playBowDraw() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(460, now + 0.12);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBowShoot(isSkill = false) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Taut string snap (twang)
    const twang = this.ctx.createOscillator();
    const twangGain = this.ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(isSkill ? 720 : 580, now);
    twang.frequency.exponentialRampToValueAtTime(120, now + 0.1);

    twangGain.gain.setValueAtTime(0.42, now);
    twangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    twang.connect(twangGain);
    twangGain.connect(this.sfxGain);
    twang.start(now);
    twang.stop(now + 0.11);

    // 2. Aerodynamic wind whistle whoosh
    this.playNoiseBurst({
      duration: isSkill ? 0.2 : 0.14,
      gain: isSkill ? 0.35 : 0.28,
      filterType: 'bandpass',
      freqStart: 4200,
      freqEnd: 950,
    });

    const whistle = this.ctx.createOscillator();
    const whistleGain = this.ctx.createGain();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(isSkill ? 1400 : 1100, now);
    whistle.frequency.exponentialRampToValueAtTime(320, now + (isSkill ? 0.2 : 0.15));

    whistleGain.gain.setValueAtTime(0.28, now);
    whistleGain.gain.exponentialRampToValueAtTime(0.001, now + (isSkill ? 0.2 : 0.15));

    whistle.connect(whistleGain);
    whistleGain.connect(this.sfxGain);
    whistle.start(now);
    whistle.stop(now + (isSkill ? 0.21 : 0.16));
  }

  public playArrowHit(isCrit = false) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Crisp projectile impact thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isCrit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 480 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.1);

    gain.gain.setValueAtTime(isCrit ? 0.45 : 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // 2. Sharp wood puncture snap
    this.playNoiseBurst({
      duration: 0.08,
      gain: isCrit ? 0.4 : 0.28,
      filterType: 'highpass',
      freqStart: 3500,
      freqEnd: 1500,
    });
  }

  public playHeavySkill() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    // 1. Sub-bass seismic drop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(320, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.38);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.39);

    // 2. Earth-shattering rumble noise
    this.playNoiseBurst({
      duration: 0.32,
      gain: 0.4,
      filterType: 'lowpass',
      freqStart: 1200,
      freqEnd: 120,
    });
  }

  public playMagic(volume = 0.9) {
    this.playCahayaSpell(volume);
  }

  public playCelestialHeal(volume = 0.9) {
    this.playCahayaSpell(volume);
  }

  public playDash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    this.playNoiseBurst({
      duration: 0.16,
      gain: 0.3,
      filterType: 'bandpass',
      freqStart: 1800,
      freqEnd: 350,
    });

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.linearRampToValueAtTime(540, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playHit(isCrit = false) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;

    if (isCrit) {
      // Critical Hit: Ultra punchy bass drop + crunchy glass/armor shatter + ringing metallic chime!
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(180, now);
      sub.frequency.exponentialRampToValueAtTime(40, now + 0.22);
      subGain.gain.setValueAtTime(0.55, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.23);

      // High glass/metal shatter ring
      const chime = this.ctx.createOscillator();
      const chimeGain = this.ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(1240, now);
      chime.frequency.exponentialRampToValueAtTime(620, now + 0.25);
      chimeGain.gain.setValueAtTime(0.4, now);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      chime.connect(chimeGain);
      chimeGain.connect(this.sfxGain);
      chime.start(now);
      chime.stop(now + 0.26);

      this.playNoiseBurst({
        duration: 0.18,
        gain: 0.45,
        filterType: 'highpass',
        freqStart: 4000,
        freqEnd: 1500,
      });
    } else {
      // Normal hit: Solid body impact with crunchy noise transient + pitch drop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);

      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now);
      osc.stop(now + 0.13);

      this.playNoiseBurst({
        duration: 0.08,
        gain: 0.28,
        filterType: 'bandpass',
        freqStart: 1600,
        freqEnd: 300,
      });
    }
  }

  public playEnemyDeath() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [260, 207.65, 164.81, 110];
    const now = this.ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + i * 0.08;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t);
      osc.stop(t + 0.19);
    });

    this.playNoiseBurst({
      duration: 0.35,
      gain: 0.3,
      filterType: 'lowpass',
      freqStart: 800,
      freqEnd: 80,
    });
  }

  public playLevelUp() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    // Victory fanfare arpeggio: C4, E4, G4, B4, C5, E5
    const notes = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25];
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const startTime = now + idx * 0.08;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(startTime);
      osc.stop(startTime + 0.42);
    });
  }

  public playChestOpen() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const notes = [440, 554.37, 659.25, 880];
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + idx * 0.09;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playDoorToggle(opening = true) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 135 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 210 : 95, now + 0.16);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPotion() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.linearRampToValueAtTime(600, now + 0.15);
    osc.frequency.linearRampToValueAtTime(750, now + 0.25);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  // AMBIENT & CREATURE SFX
  // Sandworm Burrow, Burst Out & Acid Spit SFX
  public playWormBurrow() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const rumble = this.ctx.createOscillator();
    const rGain = this.ctx.createGain();
    rumble.type = 'triangle';
    rumble.frequency.setValueAtTime(70, now);
    rumble.frequency.linearRampToValueAtTime(32, now + 1.2);
    rGain.gain.setValueAtTime(0.4, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    rumble.connect(rGain);
    rGain.connect(this.sfxGain);
    rumble.start(now);
    rumble.stop(now + 1.25);
    this.playNoiseBurst({ duration: 1.0, gain: 0.35, filterType: 'lowpass', freqStart: 380, freqEnd: 80 });
  }

  public playWormBurstOut() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.85);
    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.95);
    this.playNoiseBurst({ duration: 0.65, gain: 0.5, filterType: 'bandpass', freqStart: 1800, freqEnd: 120 });
  }

  public playWormAcidSpit() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(650, now);
    osc.frequency.linearRampToValueAtTime(1100, now + 0.35);
    osc.frequency.linearRampToValueAtTime(400, now + 0.7);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.8);
    this.playNoiseBurst({ duration: 0.75, gain: 0.42, filterType: 'highpass', freqStart: 1800, freqEnd: 3200 });
  }

  // Checkpoint Waypoint Unlock Chime
  public playCheckpointUnlock() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const chimeFrequencies = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5, E5, G5, C6, E6
    chimeFrequencies.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const noteTime = now + idx * 0.08;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.001, noteTime);
      gain.gain.linearRampToValueAtTime(0.18, noteTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 1.2);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(noteTime);
      osc.stop(noteTime + 1.25);
    });
  }

  // Primal Dragon Ignis Roar
  public playDragonRoar() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(65, now);
    subOsc.frequency.exponentialRampToValueAtTime(140, now + 0.4);
    subOsc.frequency.exponentialRampToValueAtTime(50, now + 1.5);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.4, now + 0.15);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 1.65);

    this.playNoiseBurst({
      duration: 1.5,
      gain: 0.35,
      filterType: 'bandpass',
      freqStart: 450,
      freqEnd: 180,
    });
  }

  // Dragon Fire Breath Flamethrower
  public playDragonFireBreath() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    this.playNoiseBurst({
      duration: 1.8,
      gain: 0.32,
      filterType: 'lowpass',
      freqStart: 850,
      freqEnd: 280,
    });

    const fireOsc = this.ctx.createOscillator();
    const fireGain = this.ctx.createGain();
    fireOsc.type = 'triangle';
    fireOsc.frequency.setValueAtTime(110, now);
    fireOsc.frequency.linearRampToValueAtTime(75, now + 1.8);

    fireGain.gain.setValueAtTime(0.001, now);
    fireGain.gain.linearRampToValueAtTime(0.2, now + 0.1);
    fireGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

    fireOsc.connect(fireGain);
    fireGain.connect(this.sfxGain);
    fireOsc.start(now);
    fireOsc.stop(now + 1.85);
  }

  // Meteor Strike Impact Explosion
  public playMeteorImpact() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.7);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.95);

    this.playNoiseBurst({
      duration: 0.8,
      gain: 0.45,
      filterType: 'lowpass',
      freqStart: 600,
      freqEnd: 70,
    });
  }

  // Ancient Titan Colossal Ground Slam
  public playTitanGroundSlam() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.8);

    gain.gain.setValueAtTime(0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.9);

    this.playNoiseBurst({
      duration: 0.7,
      gain: 0.38,
      filterType: 'bandpass',
      freqStart: 380,
      freqEnd: 60,
    });
  }

  // Procedural Storm Thunder Crack (Phase 2 Caldera Lightning Audio)
  public playThunderCrack() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. Tajam sambaran petir awal (high-energy electrical snap)
    this.playNoiseBurst({
      duration: 0.24,
      gain: 0.42,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 360,
    });

    // 2. Gemuruh guntur utama bergema lewat low-pass filter (~2.1 detik)
    this.playNoiseBurst({
      duration: 2.1,
      gain: 0.52,
      filterType: 'lowpass',
      freqStart: 540,
      freqEnd: 55,
      delay: 0.04,
    });

    // 3. Pantulan gemuruh kedua di cakrawala kaldera
    this.playNoiseBurst({
      duration: 1.5,
      gain: 0.3,
      filterType: 'lowpass',
      freqStart: 320,
      freqEnd: 45,
      delay: 0.38,
    });

    // 4. Dentuman sub-bass guntur dalam
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(76, now);
    subOsc.frequency.exponentialRampToValueAtTime(24, now + 1.85);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.45, now + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.95);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 2.0);
  }

  /** Heavy dive / plunge splash SFX */
  public playWaterSplash(intensity = 1.0) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.4, Math.min(1.5, intensity));

    // Airy foam burst
    this.playNoiseBurst({
      duration: 0.28 + 0.08 * clamped,
      gain: Math.min(0.42, 0.26 * clamped),
      filterType: 'bandpass',
      freqStart: 1450,
      freqEnd: 420,
    });

    // Deep water plunge displacement
    this.playNoiseBurst({
      duration: 0.34,
      gain: Math.min(0.36, 0.22 * clamped),
      filterType: 'lowpass',
      freqStart: 420,
      freqEnd: 110,
      delay: 0.025,
    });

    // Water bubble plop tone
    const plopOsc = this.ctx.createOscillator();
    const plopGain = this.ctx.createGain();
    plopOsc.type = 'sine';
    plopOsc.frequency.setValueAtTime(240, now);
    plopOsc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    plopGain.gain.setValueAtTime(0.14 * clamped, now);
    plopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    plopOsc.connect(plopGain);
    plopGain.connect(this.sfxGain);
    plopOsc.start(now);
    plopOsc.stop(now + 0.18);
  }

  /** Rhythmic freestyle swim arm-stroke SFX */
  public playSwimStroke(isFast = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    this.playNoiseBurst({
      duration: isFast ? 0.21 : 0.27,
      gain: isFast ? 0.17 : 0.12,
      filterType: 'bandpass',
      freqStart: isFast ? 920 : 680,
      freqEnd: 220,
    });

    this.playNoiseBurst({
      duration: 0.24,
      gain: isFast ? 0.11 : 0.08,
      filterType: 'lowpass',
      freqStart: 320,
      freqEnd: 140,
      delay: 0.04,
    });
  }

  /** Ankle-deep shallow water step / wading SFX */
  public playWaterStep() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    this.playNoiseBurst({
      duration: 0.13,
      gain: 0.14,
      filterType: 'bandpass',
      freqStart: 1350,
      freqEnd: 460,
    });

    this.playNoiseBurst({
      duration: 0.08,
      gain: 0.08,
      filterType: 'highpass',
      freqStart: 1850,
      freqEnd: 920,
      delay: 0.02,
    });
  }

  public playShadowStep() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: 0.14,
      gain: 0.24,
      filterType: 'bandpass',
      freqStart: 2400,
      freqEnd: 780,
    });

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);

    const slashOsc = this.ctx.createOscillator();
    const slashGain = this.ctx.createGain();
    slashOsc.type = 'sawtooth';
    slashOsc.frequency.setValueAtTime(1350, now + 0.04);
    slashOsc.frequency.exponentialRampToValueAtTime(2200, now + 0.12);
    slashGain.gain.setValueAtTime(0.18, now + 0.04);
    slashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    slashOsc.connect(slashGain);
    slashGain.connect(this.sfxGain);
    slashOsc.start(now + 0.04);
    slashOsc.stop(now + 0.14);
  }

  public playFanOfKnives() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.028;
      this.playNoiseBurst({
        duration: 0.06,
        gain: 0.16,
        filterType: 'highpass',
        freqStart: 3600 + i * 350,
        freqEnd: 1800,
        delay,
      });

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250 + i * 160, now + delay);
      osc.frequency.exponentialRampToValueAtTime(1950, now + delay + 0.055);
      gain.gain.setValueAtTime(0.14, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.065);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.07);
    }
  }

  public playDimensionSlashTick(pitchIdx: number = 0) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const baseFreq = 980 + (pitchIdx % 7) * 145;
    this.playNoiseBurst({
      duration: 0.045,
      gain: 0.14,
      filterType: 'highpass',
      freqStart: 4200,
      freqEnd: 2100,
    });

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.045);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playBladeSheatheClick() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Crystalline "SHING... KLIK!" metallic lock
    const shing = this.ctx.createOscillator();
    const shingGain = this.ctx.createGain();
    shing.type = 'sine';
    shing.frequency.setValueAtTime(2400, now);
    shing.frequency.exponentialRampToValueAtTime(3400, now + 0.18);
    shingGain.gain.setValueAtTime(0.22, now);
    shingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    shing.connect(shingGain);
    shingGain.connect(this.sfxGain);
    shing.start(now);
    shing.stop(now + 0.25);

    this.playNoiseBurst({
      duration: 0.03,
      gain: 0.28,
      filterType: 'highpass',
      freqStart: 5200,
      freqEnd: 3200,
      delay: 0.145,
    });

    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1850, now + 0.145);
    clickOsc.frequency.exponentialRampToValueAtTime(920, now + 0.19);
    clickGain.gain.setValueAtTime(0.2, now + 0.145);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxGain);
    clickOsc.start(now + 0.145);
    clickOsc.stop(now + 0.21);
  }

  public playRevolverDraw() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    this.playNoiseBurst({
      duration: 0.055,
      gain: 0.18,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 4600,
    });

    const spin = this.ctx.createOscillator();
    const spinGain = this.ctx.createGain();
    spin.type = 'triangle';
    spin.frequency.setValueAtTime(1400, now + 0.02);
    spin.frequency.exponentialRampToValueAtTime(2200, now + 0.09);
    spinGain.gain.setValueAtTime(0.14, now + 0.02);
    spinGain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    spin.connect(spinGain);
    spinGain.connect(this.sfxGain);
    spin.start(now + 0.02);
    spin.stop(now + 0.11);
  }

  public playRevolverChargeReady() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1760, now);
    chime.frequency.exponentialRampToValueAtTime(2637, now + 0.14);
    chimeGain.gain.setValueAtTime(0.22, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(chimeGain);
    chimeGain.connect(this.sfxGain);
    chime.start(now);
    chime.stop(now + 0.29);

    const hammerClick = this.ctx.createOscillator();
    const hammerGain = this.ctx.createGain();
    hammerClick.type = 'square';
    hammerClick.frequency.setValueAtTime(2400, now);
    hammerClick.frequency.exponentialRampToValueAtTime(1100, now + 0.04);
    hammerGain.gain.setValueAtTime(0.15, now);
    hammerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    hammerClick.connect(hammerGain);
    hammerGain.connect(this.sfxGain);
    hammerClick.start(now);
    hammerClick.stop(now + 0.06);
  }

  public playAstralRevolverShot(chargeRatio = 0) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const r = Math.max(0, Math.min(1, chargeRatio));

    this.playNoiseBurst({
      duration: 0.14 + r * 0.12,
      gain: 0.34 + r * 0.18,
      filterType: 'bandpass',
      freqStart: 3600 + r * 1200,
      freqEnd: 420,
    });

    const punch = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(190 + r * 70, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.18 + r * 0.10);
    punchGain.gain.setValueAtTime(0.32 + r * 0.14, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.20 + r * 0.12);
    punch.connect(punchGain);
    punchGain.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + 0.34);

    if (r >= 0.45) {
      const astral = this.ctx.createOscillator();
      const astralGain = this.ctx.createGain();
      astral.type = 'sine';
      astral.frequency.setValueAtTime(1320 + r * 660, now);
      astral.frequency.exponentialRampToValueAtTime(660, now + 0.22);
      astralGain.gain.setValueAtTime(0.16 * r, now);
      astralGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      astral.connect(astralGain);
      astralGain.connect(this.sfxGain);
      astral.start(now);
      astral.stop(now + 0.25);
    }
  }

  public playDimensionShatter() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(115, now);
    bass.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    bassGain.gain.setValueAtTime(0.42, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    bass.connect(bassGain);
    bassGain.connect(this.sfxGain);
    bass.start(now);
    bass.stop(now + 0.45);

    this.playNoiseBurst({
      duration: 0.28,
      gain: 0.34,
      filterType: 'bandpass',
      freqStart: 3000,
      freqEnd: 520,
    });

    this.playNoiseBurst({
      duration: 0.18,
      gain: 0.24,
      filterType: 'highpass',
      freqStart: 5200,
      freqEnd: 1600,
      delay: 0.035,
    });

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(1760, now + 0.035);
    chime.frequency.exponentialRampToValueAtTime(620, now + 0.2);
    chimeGain.gain.setValueAtTime(0.22, now + 0.035);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    chime.connect(chimeGain);
    chimeGain.connect(this.sfxGain);
    chime.start(now + 0.035);
    chime.stop(now + 0.22);
  }

  /** Metallic anvil strike + bright harmonic ring for weapon crafting / successful enhance */
  public playAnvilForge(isEnhanceSuccess = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const hitCount = isEnhanceSuccess ? 2 : 3;
    for (let i = 0; i < hitCount; i++) {
      const t = now + i * 0.14;
      const clang = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const clangGain = this.ctx.createGain();
      clang.type = 'triangle';
      overtone.type = 'sine';
      const baseFreq = isEnhanceSuccess && i === hitCount - 1 ? 1080 : 760 + i * 95;
      clang.frequency.setValueAtTime(baseFreq, t);
      clang.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, t + 0.26);
      overtone.frequency.setValueAtTime(baseFreq * 2.35, t);
      overtone.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, t + 0.24);
      clangGain.gain.setValueAtTime(0.28, t);
      clangGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      clang.connect(clangGain);
      overtone.connect(clangGain);
      clangGain.connect(this.sfxGain);
      clang.start(t);
      overtone.start(t);
      clang.stop(t + 0.29);
      overtone.stop(t + 0.29);
    }

    this.playNoiseBurst({
      duration: 0.12,
      gain: 0.18,
      filterType: 'highpass',
      freqStart: 2200,
      freqEnd: 4600,
      delay: (hitCount - 1) * 0.14,
    });
  }

  /** Low muted spark + dull metallic clink on safe enhance failure */
  public playEnhanceFail() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.26);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Crisp electric crackle when chain_lightning passive procs */
  public playChainLightning() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: 0.15,
      gain: 0.24,
      filterType: 'bandpass',
      freqStart: 3800,
      freqEnd: 950,
    });
    const zap = this.ctx.createOscillator();
    const zGain = this.ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(1450, now);
    zap.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    zGain.gain.setValueAtTime(0.18, now);
    zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    zap.connect(zGain);
    zGain.connect(this.sfxGain);
    zap.start(now);
    zap.stop(now + 0.15);
  }

  /** Bubbly sparkling liquid sip SFX for Pilar 1 Potions & Pilar 3 Drinks */
  public playDrinkPotion(isElixir = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const notes = isElixir ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 740];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.12);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  /** Warm crunchy bite + cozy stat-buff chord for Pilar 2 Foods */
  public playEatFood() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Soft crisp crunch burst
    this.playNoiseBurst({
      duration: 0.09,
      gain: 0.14,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 750,
    });
    // Warm rising chord (C5 - E5 - G5)
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + 0.06 + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  /** Gentle wooden hull creak & sea splash when boarding/disembarking a boat */
  public playBoatBoard(isBoarding = true) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Soft wave lap
    this.playNoiseBurst({
      duration: 0.24,
      gain: 0.16,
      filterType: 'lowpass',
      freqStart: isBoarding ? 620 : 480,
      freqEnd: 180,
    });
    // Low hollow wooden deck creak
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isBoarding ? 118 : 138, now);
    osc.frequency.exponentialRampToValueAtTime(isBoarding ? 92 : 102, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Crisp canvas sail snap & sea wind rush when engaging Full Sail */
  public playBoatFullSail() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    // Crisp canvas snap
    this.playNoiseBurst({
      duration: 0.14,
      gain: 0.22,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 980,
    });
    // Rising wind gust
    this.playNoiseBurst({
      duration: 0.48,
      gain: 0.15,
      filterType: 'bandpass',
      freqStart: 320,
      freqEnd: 780,
    });
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    gain.gain.setValueAtTime(0.06, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now + 0.03);
    osc.stop(now + 0.31);
  }

  /** Soft gentle animal reaction when petting peaceful farm livestock */
  public playAnimalPet(species: 'cow' | 'sheep' | 'chicken' | 'camel' = 'cow') {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (species === 'cow') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.25);
      osc.frequency.linearRampToValueAtTime(150, now + 0.45);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.50);
    } else if (species === 'sheep') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.setValueAtTime(315, now + 0.07);
      osc.frequency.setValueAtTime(355, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.28);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (species === 'chicken') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
      osc.frequency.setValueAtTime(720, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.21);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(155, now + 0.32);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  }

  /** Soft coastal seagull call throttled at low volume */
  public playSeagullCall() {
    const nowMs = performance.now();
    if (nowMs - this.lastAnimalAmbientMs < 3600) return;
    this.lastAnimalAmbientMs = nowMs;

    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 1180 : 1290, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.15);
      gain.gain.setValueAtTime(0.032, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** Crisp sea splash + playful dolphin chirp when leaping near boats */
  public playDolphinSplash() {
    const nowMs = performance.now();
    if (nowMs - this.lastAnimalAmbientMs < 2200) return;
    this.lastAnimalAmbientMs = nowMs;

    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: 0.26,
      gain: 0.12,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 320,
    });
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1680, now + 0.10);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Crisp hunting hit or clean harvest chime when bagging wild game */
  public playAnimalHuntHit(killed = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    if (killed) {
      [523.25, 659.25].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.05;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    } else {
      this.playNoiseBurst({
        duration: 0.06,
        gain: 0.09,
        filterType: 'lowpass',
        freqStart: 640,
        freqEnd: 240,
      });
    }
  }

  /** Crisp saddle/horn call when summoning a mount or frost wolf */
  public playMountSummon(isWolf = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const notes = isWolf ? [392.0, 523.25] : [329.63, 440.0, 587.33];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isWolf ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  /** Light throttled hoofbeat / wolf paw step during gallop or trot */
  public playMountHoofStep(isSprint = false, isWolf = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: isWolf ? 0.045 : 0.055,
      gain: isSprint ? 0.08 : 0.05,
      filterType: 'lowpass',
      freqStart: isWolf ? 420 : 320,
      freqEnd: isWolf ? 160 : 120,
    });
    if (!isWolf) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isSprint ? 135 : 108, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.05);
      gain.gain.setValueAtTime(isSprint ? 0.07 : 0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  /** Subtle filtered rain shower ambiance pulse (very quiet & heavily throttled) */
  public playSoftRainDrop() {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    this.playNoiseBurst({
      duration: 0.45,
      gain: 0.018,
      filterType: 'bandpass',
      freqStart: 1350,
      freqEnd: 920,
    });
  }

  /** Ceremonial Adventurer's Guild contract claim / Rank-Up chime */
  public playGuildFanfare(isRankUp = false) {
    this.initContext();
    if (this.isMuted || !this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const notes = isRankUp ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 739.99, 880.0];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(isRankUp ? 0.11 : 0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.30);
    });
  }
}

export const soundManager = new SoundManager();
