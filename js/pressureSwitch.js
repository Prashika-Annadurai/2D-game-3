import { ACTIVATION_BEHAVIOURS } from './config.js';

/**
 * Reusable pressure switch that activates when sufficient grounded token
 * weight physically rests on its pad.
 */
export class PressureSwitch {
  #id;
  #label;
  #x;
  #y;
  #width;
  #height;
  #minimumWeight;
  #enabled;
  #initialEnabled;
  #activated = false;
  #appliedWeight = 0;
  #activeTokenIds = [];
  #mechanismLinks;

  constructor({
    id,
    label = id,
    x,
    y,
    width = 52,
    height = 12,
    minimumWeight = 0.75,
    enabled = true,
    mechanismLinks = [],
  }) {
    if (!id) {
      throw new Error('PressureSwitch requires a unique id.');
    }

    this.#id = id;
    this.#label = label;
    this.#x = x;
    this.#y = y;
    this.#width = Math.max(16, width);
    this.#height = Math.max(6, height);
    this.#minimumWeight = Math.max(0.05, minimumWeight);
    this.#enabled = Boolean(enabled);
    this.#initialEnabled = this.#enabled;
    this.#mechanismLinks = Array.isArray(mechanismLinks)
      ? mechanismLinks.map((link) => ({
          targetType: link.targetType,
          targetId: link.targetId,
          behaviour: link.behaviour ?? ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT,
        }))
      : [];
  }

  get id() {
    return this.#id;
  }

  get label() {
    return this.#label;
  }

  get x() {
    return this.#x;
  }

  get y() {
    return this.#y;
  }

  get width() {
    return this.#width;
  }

  get height() {
    return this.#height;
  }

  get minimumWeight() {
    return this.#minimumWeight;
  }

  get enabled() {
    return this.#enabled;
  }

  get activated() {
    return this.#activated;
  }

  get appliedWeight() {
    return this.#appliedWeight;
  }

  get activeTokenIds() {
    return [...this.#activeTokenIds];
  }

  get mechanismLinks() {
    return this.#mechanismLinks.map((link) => ({ ...link }));
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    if (!this.#enabled) {
      this.#activated = false;
      this.#appliedWeight = 0;
      this.#activeTokenIds = [];
    }
    return this.#enabled;
  }

  isTokenOnSwitch(token) {
    if (!token || !token.active || !token.grounded || token.dragging) {
      return false;
    }
    const overlapsX =
      token.x + token.width > this.#x && token.x < this.#x + this.#width;
    if (!overlapsX) {
      return false;
    }
    const tokenBottom = token.y + token.height;
    const switchBottom = this.#y + this.#height;
    return tokenBottom >= this.#y - 4 && tokenBottom <= switchBottom + 4;
  }

  evaluate(tokens = []) {
    if (!this.#enabled) {
      this.#activated = false;
      this.#appliedWeight = 0;
      this.#activeTokenIds = [];
      return false;
    }

    let totalWeight = 0;
    const ids = [];

    for (const token of tokens) {
      if (this.isTokenOnSwitch(token)) {
        totalWeight += token.mass;
        ids.push(token.id);
      }
    }

    this.#appliedWeight = totalWeight;
    this.#activeTokenIds = ids;
    this.#activated = totalWeight >= this.#minimumWeight - 1e-9;
    return this.#activated;
  }

  reset() {
    this.#enabled = this.#initialEnabled;
    this.#activated = false;
    this.#appliedWeight = 0;
    this.#activeTokenIds = [];
  }

  getState() {
    return {
      id: this.#id,
      label: this.#label,
      x: this.#x,
      y: this.#y,
      width: this.#width,
      height: this.#height,
      minimumWeight: this.#minimumWeight,
      appliedWeight: this.#appliedWeight,
      activeTokenIds: [...this.#activeTokenIds],
      enabled: this.#enabled,
      activated: this.#activated,
      mechanismLinks: this.mechanismLinks,
    };
  }
}
