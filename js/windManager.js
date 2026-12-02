import { WIND_DEFAULTS, WIND_PHASES } from './config.js';

function smoothstep(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Deterministic periodic wind-gust hazard simulation.
 * Cycles through CALM -> WARNING -> GUST with smooth strength transitions,
 * independent of Canvas rendering.
 */
export class WindManager {
  #direction;
  #calmDuration;
  #warningDuration;
  #gustDuration;
  #maxStrength;
  #rampTime;
  #enabled;

  #phase = WIND_PHASES.CALM;
  #phaseTimer = 0;
  #strength = 0;

  constructor({
    direction = WIND_DEFAULTS.direction,
    calmDuration = WIND_DEFAULTS.calmDuration,
    warningDuration = WIND_DEFAULTS.warningDuration,
    gustDuration = WIND_DEFAULTS.gustDuration,
    maxStrength = WIND_DEFAULTS.maxStrength,
    rampTime = WIND_DEFAULTS.rampTime,
    enabled = true,
  } = {}) {
    this.#direction = direction === -1 ? -1 : 1;
    this.#calmDuration = Math.max(0.1, calmDuration);
    this.#warningDuration = Math.max(0.1, warningDuration);
    this.#gustDuration = Math.max(0.2, gustDuration);
    this.#maxStrength = Math.max(0, maxStrength);
    this.#rampTime = Math.max(0.05, Math.min(rampTime, this.#gustDuration * 0.45));
    this.#enabled = Boolean(enabled);
  }

  get phase() {
    return this.#phase;
  }

  get direction() {
    return this.#direction;
  }

  get strength() {
    return this.#strength;
  }

  get signedForce() {
    return this.#enabled ? this.#direction * this.#strength : 0;
  }

  get enabled() {
    return this.#enabled;
  }

  get normalizedIntensity() {
    if (!this.#enabled || this.#maxStrength <= 0) {
      return 0;
    }
    return this.#strength / this.#maxStrength;
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    if (!this.#enabled) {
      this.#strength = 0;
    }
    return this.#enabled;
  }

  configure(options = {}) {
    if (options.direction === 1 || options.direction === -1) {
      this.#direction = options.direction;
    }
    if (Number.isFinite(options.calmDuration)) {
      this.#calmDuration = Math.max(0.1, options.calmDuration);
    }
    if (Number.isFinite(options.warningDuration)) {
      this.#warningDuration = Math.max(0.1, options.warningDuration);
    }
    if (Number.isFinite(options.gustDuration)) {
      this.#gustDuration = Math.max(0.2, options.gustDuration);
    }
    if (Number.isFinite(options.maxStrength)) {
      this.#maxStrength = Math.max(0, options.maxStrength);
    }
    if (Number.isFinite(options.rampTime)) {
      this.#rampTime = Math.max(
        0.05,
        Math.min(options.rampTime, this.#gustDuration * 0.45)
      );
    }
  }

  reset() {
    this.#phase = WIND_PHASES.CALM;
    this.#phaseTimer = 0;
    this.#strength = 0;
  }

  update(dt) {
    if (!this.#enabled || !Number.isFinite(dt) || dt <= 0) {
      return;
    }

    let remaining = dt;
    while (remaining > 0) {
      const duration = this.#getCurrentPhaseDuration();
      const timeLeft = duration - this.#phaseTimer;

      if (remaining < timeLeft) {
        this.#phaseTimer += remaining;
        remaining = 0;
      } else {
        remaining -= timeLeft;
        this.#advancePhase();
      }
    }

    this.#strength = this.#computeStrength();
  }

  #getCurrentPhaseDuration() {
    if (this.#phase === WIND_PHASES.CALM) {
      return this.#calmDuration;
    }
    if (this.#phase === WIND_PHASES.WARNING) {
      return this.#warningDuration;
    }
    return this.#gustDuration;
  }

  #advancePhase() {
    this.#phaseTimer = 0;
    if (this.#phase === WIND_PHASES.CALM) {
      this.#phase = WIND_PHASES.WARNING;
    } else if (this.#phase === WIND_PHASES.WARNING) {
      this.#phase = WIND_PHASES.GUST;
    } else {
      this.#phase = WIND_PHASES.CALM;
    }
  }

  #computeStrength() {
    if (!this.#enabled) {
      return 0;
    }

    if (this.#phase === WIND_PHASES.CALM) {
      return 0;
    }

    if (this.#phase === WIND_PHASES.WARNING) {
      const progress = this.#phaseTimer / this.#warningDuration;
      return this.#maxStrength * 0.14 * smoothstep(progress);
    }

    // GUST phase: smooth ramp-up from warning level to maxStrength, then smooth ramp-down
    const t = this.#phaseTimer;
    const ramp = this.#rampTime;
    const endRampStart = this.#gustDuration - ramp;

    if (t < ramp) {
      const factor = smoothstep(t / ramp);
      return this.#maxStrength * (0.14 + 0.86 * factor);
    }

    if (t > endRampStart) {
      const factor = smoothstep((this.#gustDuration - t) / ramp);
      return this.#maxStrength * factor;
    }

    return this.#maxStrength;
  }

  getState() {
    const duration = this.#getCurrentPhaseDuration();
    let timeUntilGust = 0;
    if (this.#phase === WIND_PHASES.CALM) {
      timeUntilGust =
        this.#calmDuration - this.#phaseTimer + this.#warningDuration;
    } else if (this.#phase === WIND_PHASES.WARNING) {
      timeUntilGust = this.#warningDuration - this.#phaseTimer;
    }

    return {
      phase: this.#phase,
      direction: this.#direction,
      strength: this.#strength,
      maxStrength: this.#maxStrength,
      signedForce: this.signedForce,
      normalizedIntensity: this.normalizedIntensity,
      phaseProgress: duration > 0 ? this.#phaseTimer / duration : 0,
      timeUntilGust,
      enabled: this.#enabled,
    };
  }
}
