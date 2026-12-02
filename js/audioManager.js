import { AUDIO_DEFAULTS } from './config.js';

const SFX_COOLDOWNS_MS = Object.freeze({
  uiSelect: 60,
  pumpStart: 100,
  pumpStop: 100,
  pumpRotate: 160,
  waterCapture: 120,
  waterDelivery: 140,
  prismRotate: 140,
  prismHit: 250,
  windWarning: 500,
  windGust: 600,
  tokenFall: 200,
  tokenRespawn: 200,
  levelComplete: 400,
  campaignComplete: 400,
});

/**
 * Procedural Web Audio manager with autoplay-safe unlocking,
 * mute/volume controls, anti-overlap cooldowns, and pause/resume lifecycle.
 */
export class AudioManager {
  #ctx = null;
  #masterGain = null;
  #ambienceNodes = null;
  #unlocked = false;
  #muted = false;
  #paused = false;
  #ambienceActive = false;
  #volume = AUDIO_DEFAULTS.masterVolume;
  #lastPlayedAt = new Map();
  #playedCount = 0;
  #lastEvent = null;

  get isUnlocked() {
    return this.#unlocked;
  }

  get isMuted() {
    return this.#muted;
  }

  get isPaused() {
    return this.#paused;
  }

  get isAmbienceActive() {
    return this.#ambienceActive;
  }

  get volume() {
    return this.#volume;
  }

  get playedCount() {
    return this.#playedCount;
  }

  get lastEvent() {
    return this.#lastEvent;
  }

  unlock() {
    if (this.#unlocked) {
      if (this.#ctx && this.#ctx.state === 'suspended' && !this.#paused) {
        this.#ctx.resume?.().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext
        : null;

    if (!AudioCtx) {
      this.#unlocked = true;
      return false;
    }

    try {
      this.#ctx = new AudioCtx();
      this.#masterGain = this.#ctx.createGain();
      this.#masterGain.gain.value = this.#muted ? 0 : this.#volume;
      this.#masterGain.connect(this.#ctx.destination);
      if (this.#ctx.state === 'suspended') {
        this.#ctx.resume?.().catch(() => {});
      }
      this.#unlocked = true;
      return true;
    } catch {
      this.#ctx = null;
      this.#masterGain = null;
      return false;
    }
  }

  setMuted(muted) {
    this.#muted = Boolean(muted);
    this.#syncMasterGain();
    return this.#muted;
  }

  toggleMute() {
    return this.setMuted(!this.#muted);
  }

  setVolume(volume) {
    if (!Number.isFinite(volume)) {
      return this.#volume;
    }
    this.#volume = Math.max(0, Math.min(1, volume));
    this.#syncMasterGain();
    return this.#volume;
  }

  pause() {
    this.#paused = true;
    this.stopAmbience();
    if (this.#ctx && this.#ctx.state === 'running') {
      this.#ctx.suspend?.().catch(() => {});
    }
  }

  resume() {
    this.#paused = false;
    if (this.#ctx && this.#ctx.state === 'suspended') {
      this.#ctx.resume?.().catch(() => {});
    }
  }

  startAmbience() {
    if (this.#ambienceActive) {
      return;
    }
    this.#ambienceActive = true;
    if (!this.#ctx || !this.#masterGain || this.#paused) {
      return;
    }

    try {
      const osc = this.#ctx.createOscillator();
      const gain = this.#ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 65.41; // soft low C2 coastal drone
      gain.gain.value = AUDIO_DEFAULTS.ambienceVolume * 0.25;
      osc.connect(gain);
      gain.connect(this.#masterGain);
      osc.start();
      this.#ambienceNodes = { osc, gain };
    } catch {
      this.#ambienceNodes = null;
    }
  }

  stopAmbience() {
    this.#ambienceActive = false;
    if (this.#ambienceNodes) {
      try {
        this.#ambienceNodes.osc.stop();
        this.#ambienceNodes.osc.disconnect();
        this.#ambienceNodes.gain.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      this.#ambienceNodes = null;
    }
  }

  playSfx(name, nowMs = Date.now()) {
    const cooldown = SFX_COOLDOWNS_MS[name] ?? 80;
    const prev = this.#lastPlayedAt.get(name) ?? -Infinity;
    if (nowMs - prev < cooldown) {
      return false;
    }
    this.#lastPlayedAt.set(name, nowMs);
    this.#playedCount += 1;
    this.#lastEvent = name;

    if (this.#muted || this.#paused || !this.#unlocked || !this.#ctx || !this.#masterGain) {
      return true;
    }

    this.#synthesize(name);
    return true;
  }

  destroy() {
    this.stopAmbience();
    if (this.#ctx) {
      try {
        this.#ctx.close?.().catch(() => {});
      } catch {
        // Ignore close errors
      }
      this.#ctx = null;
    }
    this.#masterGain = null;
    this.#unlocked = false;
    this.#lastPlayedAt.clear();
  }

  #syncMasterGain() {
    if (this.#masterGain && this.#ctx) {
      this.#masterGain.gain.setValueAtTime(
        this.#muted ? 0 : this.#volume,
        this.#ctx.currentTime
      );
    }
  }

  #synthesize(name) {
    const ctx = this.#ctx;
    const t = ctx.currentTime;

    const tone = (freqStart, freqEnd, duration, type = 'sine', peak = 0.22, delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t + delay);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, freqEnd),
          t + delay + duration
        );
      }
      gain.gain.setValueAtTime(0.001, t + delay);
      gain.gain.linearRampToValueAtTime(peak, t + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + duration);
      osc.connect(gain);
      gain.connect(this.#masterGain);
      osc.start(t + delay);
      osc.stop(t + delay + duration + 0.02);
    };

    switch (name) {
      case 'uiSelect':
        tone(520, 660, 0.06, 'triangle', 0.14);
        break;
      case 'pumpStart':
        tone(140, 220, 0.12, 'triangle', 0.2);
        break;
      case 'pumpStop':
        tone(200, 110, 0.12, 'triangle', 0.18);
        break;
      case 'pumpRotate':
        tone(180, 150, 0.05, 'sine', 0.08);
        break;
      case 'waterCapture':
        tone(340, 520, 0.1, 'sine', 0.16);
        break;
      case 'waterDelivery':
        tone(440, 660, 0.16, 'sine', 0.22);
        tone(660, 880, 0.18, 'sine', 0.18, 0.08);
        break;
      case 'prismRotate':
        tone(620, 740, 0.06, 'sine', 0.08);
        break;
      case 'prismHit':
        tone(880, 1180, 0.14, 'sine', 0.12);
        break;
      case 'windWarning':
        tone(240, 320, 0.28, 'sine', 0.14);
        break;
      case 'windGust':
        tone(180, 120, 0.35, 'sawtooth', 0.08);
        break;
      case 'tokenFall':
        tone(360, 120, 0.22, 'triangle', 0.2);
        break;
      case 'tokenRespawn':
        tone(320, 480, 0.14, 'sine', 0.15);
        break;
      case 'levelComplete':
        tone(392, 392, 0.18, 'triangle', 0.2, 0);
        tone(493.88, 493.88, 0.18, 'triangle', 0.2, 0.1);
        tone(587.33, 587.33, 0.28, 'triangle', 0.22, 0.2);
        break;
      case 'campaignComplete':
        tone(392, 392, 0.16, 'triangle', 0.2, 0);
        tone(493.88, 493.88, 0.16, 'triangle', 0.2, 0.09);
        tone(587.33, 587.33, 0.16, 'triangle', 0.2, 0.18);
        tone(783.99, 783.99, 0.36, 'triangle', 0.24, 0.27);
        break;
      default:
        tone(440, 440, 0.08, 'sine', 0.1);
        break;
    }
  }
}
