import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  OPTICS_DEFAULTS,
} from './config.js';

const TAU = Math.PI * 2;

export function normalizeAngle(radians) {
  const wrapped = radians % TAU;
  return wrapped < 0 ? wrapped + TAU : wrapped;
}

/**
 * Computes the closest positive ray-circle intersection distance t > minT.
 * Returns null if the ray does not intersect the circle.
 */
export function intersectRayCircle(ox, oy, dx, dy, cx, cy, radius, minT = 1) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const discriminant = b * b - 4 * c;

  if (discriminant < 0) {
    return null;
  }

  const sqrtDisc = Math.sqrt(discriminant);
  const t1 = (-b - sqrtDisc) / 2;
  const t2 = (-b + sqrtDisc) / 2;

  if (t1 >= minT) {
    return t1;
  }
  if (t2 >= minT) {
    return t2;
  }
  return null;
}

/**
 * Computes distance from (ox, oy) along unit ray (dx, dy) to the canvas boundary.
 */
function intersectRayBounds(ox, oy, dx, dy) {
  let minT = Infinity;

  if (dx > 1e-6) {
    minT = Math.min(minT, (CANVAS_WIDTH - ox) / dx);
  } else if (dx < -1e-6) {
    minT = Math.min(minT, (0 - ox) / dx);
  }

  if (dy > 1e-6) {
    minT = Math.min(minT, (CANVAS_HEIGHT - oy) / dy);
  } else if (dy < -1e-6) {
    minT = Math.min(minT, (0 - oy) / dy);
  }

  return Number.isFinite(minT) && minT > 0 ? minT : 0;
}

/**
 * Reusable optical prism model that redirects an intersecting lighthouse beam
 * deterministically according to its orientation angle.
 */
export class BeaconPrism {
  #id;
  #label;
  #x;
  #y;
  #radius;
  #angle;
  #rotationSpeed;
  #enabled;
  #selected;
  #isHit = false;
  #initialConfig;

  constructor({
    id,
    label = id,
    x,
    y,
    radius = OPTICS_DEFAULTS.prismRadius,
    angle = Math.PI / 4,
    rotationSpeed = OPTICS_DEFAULTS.rotationSpeed,
    enabled = true,
    selected = false,
  }) {
    if (!id) {
      throw new Error('BeaconPrism requires a unique id.');
    }

    this.#id = id;
    this.#label = label;
    this.#x = x;
    this.#y = y;
    this.#radius = Math.max(10, radius);
    this.#angle = normalizeAngle(angle);
    this.#rotationSpeed = Math.max(0.2, rotationSpeed);
    this.#enabled = Boolean(enabled);
    this.#selected = this.#enabled && Boolean(selected);

    this.#initialConfig = Object.freeze({
      angle: this.#angle,
      enabled: this.#enabled,
      selected: this.#selected,
    });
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

  get angle() {
    return this.#angle;
  }

  get rotationSpeed() {
    return this.#rotationSpeed;
  }

  get enabled() {
    return this.#enabled;
  }

  get selected() {
    return this.#selected;
  }

  get isHit() {
    return this.#isHit;
  }

  setAngle(radians) {
    if (!this.#enabled || !Number.isFinite(radians)) {
      return false;
    }
    this.#angle = normalizeAngle(radians);
    return true;
  }

  rotateBy(deltaRadians) {
    if (!this.#enabled || !Number.isFinite(deltaRadians)) {
      return false;
    }
    this.#angle = normalizeAngle(this.#angle + deltaRadians);
    return true;
  }

  rotateClockwise(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return false;
    }
    return this.rotateBy(this.#rotationSpeed * dt);
  }

  rotateCounterclockwise(dt) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return false;
    }
    return this.rotateBy(-this.#rotationSpeed * dt);
  }

  setEnabled(enabled) {
    this.#enabled = Boolean(enabled);
    if (!this.#enabled) {
      this.#selected = false;
      this.#isHit = false;
    }
    return this.#enabled;
  }

  setSelected(selected) {
    if (!this.#enabled) {
      this.#selected = false;
      return false;
    }
    this.#selected = Boolean(selected);
    return this.#selected;
  }

  setHit(hit) {
    this.#isHit = this.#enabled && Boolean(hit);
  }

  /**
   * Returns deterministic outgoing beam angle (in radians) aligned with this prism's orientation.
   */
  getOutgoingAngle(_incomingAngle) {
    return this.#angle;
  }

  reset() {
    this.#angle = this.#initialConfig.angle;
    this.#enabled = this.#initialConfig.enabled;
    this.#selected = this.#initialConfig.selected;
    this.#isHit = false;
  }

  getBounds() {
    return {
      type: 'circle',
      cx: this.#x,
      cy: this.#y,
      radius: this.#radius + 8,
    };
  }

  getControlZones() {
    const btnW = 46;
    const btnH = 24;
    const gap = 8;
    const totalW = btnW * 2 + gap;
    const startX = this.#x - totalW / 2;
    const y = this.#y + this.#radius + 14;

    return {
      ccw: { type: 'rect', x: startX, y, width: btnW, height: btnH },
      cw: { type: 'rect', x: startX + btnW + gap, y, width: btnW, height: btnH },
    };
  }

  getOpticalState() {
    return {
      id: this.#id,
      x: this.#x,
      y: this.#y,
      radius: this.#radius,
      angle: this.#angle,
      enabled: this.#enabled,
      selected: this.#selected,
      isHit: this.#isHit,
    };
  }
}

/**
 * Traces the lighthouse source beam through all registered BeaconPrism instances,
 * producing deterministic optical segments and intersection points.
 */
export class OpticalSystem {
  #source;
  #prisms = new Map();
  #segments = [];
  #hitPoints = [];

  constructor({
    sourceX = OPTICS_DEFAULTS.sourceX,
    sourceY = OPTICS_DEFAULTS.sourceY,
    beamAngle = OPTICS_DEFAULTS.defaultBeamAngle,
    enabled = true,
  } = {}) {
    this.#source = {
      x: sourceX,
      y: sourceY,
      angle: normalizeAngle(beamAngle),
      enabled: Boolean(enabled),
    };
  }

  get source() {
    return { ...this.#source };
  }

  setSourceAngle(angle) {
    if (Number.isFinite(angle)) {
      this.#source.angle = normalizeAngle(angle);
    }
  }

  setSourceEnabled(enabled) {
    this.#source.enabled = Boolean(enabled);
  }

  addPrism(prism) {
    if (!prism || !prism.id) {
      throw new Error('OpticalSystem requires a valid BeaconPrism with an id.');
    }
    if (this.#prisms.has(prism.id)) {
      return false;
    }
    this.#prisms.set(prism.id, prism);
    return true;
  }

  removePrism(id) {
    return this.#prisms.delete(id);
  }

  getPrism(id) {
    return this.#prisms.get(id) ?? null;
  }

  getPrisms() {
    return [...this.#prisms.values()];
  }

  clear() {
    this.#prisms.clear();
    this.#segments = [];
    this.#hitPoints = [];
  }

  reset() {
    for (const prism of this.#prisms.values()) {
      prism.reset();
    }
    this.traceBeam();
  }

  getSegments() {
    return this.#segments.map((seg) => ({ ...seg }));
  }

  getHitPoints() {
    return this.#hitPoints.map((pt) => ({ ...pt }));
  }

  traceBeam() {
    this.#segments = [];
    this.#hitPoints = [];

    for (const prism of this.#prisms.values()) {
      prism.setHit(false);
    }

    if (!this.#source.enabled) {
      return this.getSegments();
    }

    let ox = this.#source.x;
    let oy = this.#source.y;
    let angle = this.#source.angle;
    const visited = new Set();

    for (let bounce = 0; bounce <= OPTICS_DEFAULTS.maxBounces; bounce++) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const edgeT = intersectRayBounds(ox, oy, dx, dy);

      let closestT = edgeT;
      let hitPrism = null;

      for (const prism of this.#prisms.values()) {
        if (!prism.enabled || visited.has(prism.id)) {
          continue;
        }
        const t = intersectRayCircle(
          ox,
          oy,
          dx,
          dy,
          prism.x,
          prism.y,
          prism.radius,
          1
        );
        if (t !== null && t < closestT) {
          closestT = t;
          hitPrism = prism;
        }
      }

      const endX = ox + dx * closestT;
      const endY = oy + dy * closestT;

      this.#segments.push({
        x1: ox,
        y1: oy,
        x2: endX,
        y2: endY,
        angle,
        hitPrismId: hitPrism ? hitPrism.id : null,
        bounceIndex: bounce,
      });

      if (!hitPrism) {
        break;
      }

      visited.add(hitPrism.id);
      hitPrism.setHit(true);
      this.#hitPoints.push({
        prismId: hitPrism.id,
        x: endX,
        y: endY,
      });

      ox = hitPrism.x;
      oy = hitPrism.y;
      angle = hitPrism.getOutgoingAngle(angle);
    }

    return this.getSegments();
  }
}
