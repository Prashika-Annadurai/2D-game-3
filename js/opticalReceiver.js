import {
  ACTIVATION_BEHAVIOURS,
  MECHANISM_LINK_TYPES,
  RECEIVER_DEFAULTS,
} from './config.js';

/**
 * Computes whether a finite line segment (x1, y1) -> (x2, y2) intersects
 * a circle centered at (cx, cy) with the given radius.
 * Returns { hit, x, y } where (x, y) is the closest point on the segment.
 */
export function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;

  if (lenSq <= 1e-9) {
    const distSq = (cx - x1) * (cx - x1) + (cy - y1) * (cy - y1);
    return {
      hit: distSq <= radius * radius,
      x: x1,
      y: y1,
    };
  }

  const t = Math.max(
    0,
    Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq)
  );
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  const distSq = (cx - closestX) * (cx - closestX) + (cy - closestY) * (cy - closestY);

  return {
    hit: distSq <= radius * radius,
    x: closestX,
    y: closestY,
  };
}

/**
 * Reusable optical receiver that activates when an optical beam segment
 * intersects its detection radius, controlling linked gameplay mechanisms.
 */
export class OpticalReceiver {
  #id;
  #label;
  #x;
  #y;
  #radius;
  #enabled;
  #initialEnabled;
  #activated = false;
  #hitPoint = null;
  #mechanismLinks;

  constructor({
    id,
    label = id,
    x,
    y,
    radius = RECEIVER_DEFAULTS.defaultRadius,
    enabled = true,
    mechanismLinks = [],
  }) {
    if (!id) {
      throw new Error('OpticalReceiver requires a unique id.');
    }

    this.#id = id;
    this.#label = label;
    this.#x = x;
    this.#y = y;
    this.#radius = Math.max(6, radius);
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

  get radius() {
    return this.#radius;
  }

  get enabled() {
    return this.#enabled;
  }

  get activated() {
    return this.#activated;
  }

  get hitPoint() {
    return this.#hitPoint ? { ...this.#hitPoint } : null;
  }

  get mechanismLinks() {
    return this.#mechanismLinks.map((link) => ({ ...link }));
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    if (!this.#enabled) {
      this.#activated = false;
      this.#hitPoint = null;
    }
    return this.#enabled;
  }

  detectBeam(segments = []) {
    if (!this.#enabled) {
      this.#activated = false;
      this.#hitPoint = null;
      return false;
    }

    for (const seg of segments) {
      const result = segmentIntersectsCircle(
        seg.x1,
        seg.y1,
        seg.x2,
        seg.y2,
        this.#x,
        this.#y,
        this.#radius
      );
      if (result.hit) {
        this.#activated = true;
        this.#hitPoint = { x: result.x, y: result.y };
        return true;
      }
    }

    this.#activated = false;
    this.#hitPoint = null;
    return false;
  }

  reset() {
    this.#enabled = this.#initialEnabled;
    this.#activated = false;
    this.#hitPoint = null;
  }

  getState() {
    return {
      id: this.#id,
      label: this.#label,
      x: this.#x,
      y: this.#y,
      radius: this.#radius,
      enabled: this.#enabled,
      activated: this.#activated,
      hitPoint: this.hitPoint,
      mechanismLinks: this.mechanismLinks,
    };
  }
}

/**
 * Evaluates all link sources (optical receivers, pressure switches) and updates
 * target enabled states deterministically without unpredictable overrides.
 */
export function applyMechanismLinks(
  sources = [],
  { getPump, getBasin, getCistern, interaction } = {}
) {
  const targetStates = new Map();

  for (const source of sources) {
    for (const link of source.mechanismLinks) {
      const key = `${link.targetType}:${link.targetId}`;
      const isEnableWhenLit =
        link.behaviour !== ACTIVATION_BEHAVIOURS.DISABLE_WHEN_LIT;

      if (!targetStates.has(key)) {
        targetStates.set(key, {
          targetType: link.targetType,
          targetId: link.targetId,
          hasEnableRule: false,
          anyEnableActive: false,
          anyDisableActive: false,
        });
      }

      const entry = targetStates.get(key);
      if (isEnableWhenLit) {
        entry.hasEnableRule = true;
        if (source.activated) {
          entry.anyEnableActive = true;
        }
      } else if (source.activated) {
        entry.anyDisableActive = true;
      }
    }
  }

  for (const entry of targetStates.values()) {
    const shouldEnable = entry.anyDisableActive
      ? false
      : entry.hasEnableRule
        ? entry.anyEnableActive
        : true;

    let target = null;
    if (entry.targetType === MECHANISM_LINK_TYPES.SCREW_PUMP) {
      target = getPump?.(entry.targetId) ?? null;
    } else if (entry.targetType === MECHANISM_LINK_TYPES.INTERMEDIATE_BASIN) {
      target = getBasin?.(entry.targetId) ?? null;
    } else if (entry.targetType === MECHANISM_LINK_TYPES.CISTERN) {
      target = getCistern?.(entry.targetId) ?? null;
    }

    if (target) {
      target.setEnabled(shouldEnable);
      if (interaction && entry.targetType === MECHANISM_LINK_TYPES.SCREW_PUMP) {
        interaction.setEnabled(entry.targetId, shouldEnable);
      }
    }
  }
}

export function applyReceiverLinks(receivers = [], targets = {}) {
  applyMechanismLinks(receivers, targets);
}
