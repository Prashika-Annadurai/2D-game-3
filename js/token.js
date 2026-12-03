import { TOKEN_DEFAULTS } from './config.js';

/**
 * Reusable lightweight token affected by periodic wind gusts,
 * gravity, and guarded/unguarded platform ledges.
 */
export class Token {
  #id;
  #label;
  #spawnX;
  #spawnY;
  #x;
  #y;
  #width;
  #height;
  #vx = 0;
  #vy = 0;
  #mass;
  #windResistance;
  #respawnDelay;
  #respawnTimer = 0;
  #active = true;
  #grounded = false;
  #falling = false;
  #sliding = false;
  #draggable;
  #dragging = false;
  #dragTargetX = null;
  #dragTargetY = null;

  constructor({
    id,
    label = id,
    x,
    y,
    width = TOKEN_DEFAULTS.defaultWidth,
    height = TOKEN_DEFAULTS.defaultHeight,
    mass = TOKEN_DEFAULTS.defaultMass,
    windResistance = TOKEN_DEFAULTS.defaultWindResistance,
    respawnDelay = TOKEN_DEFAULTS.respawnDelay,
    draggable = true,
  }) {
    if (!id) {
      throw new Error('Token requires a unique id.');
    }

    this.#id = id;
    this.#label = label;
    this.#spawnX = x;
    this.#spawnY = y;
    this.#x = x;
    this.#y = y;
    this.#width = Math.max(8, width);
    this.#height = Math.max(8, height);
    this.#mass = Math.max(0.1, mass);
    this.#windResistance = Math.max(0.1, windResistance);
    this.#respawnDelay = Math.max(0.1, respawnDelay);
    this.#draggable = Boolean(draggable);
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

  get vx() {
    return this.#vx;
  }

  get vy() {
    return this.#vy;
  }

  get mass() {
    return this.#mass;
  }

  get windResistance() {
    return this.#windResistance;
  }

  get active() {
    return this.#active;
  }

  get grounded() {
    return this.#grounded;
  }

  get falling() {
    return this.#falling;
  }

  get sliding() {
    return this.#sliding;
  }

  get respawnTimer() {
    return this.#respawnTimer;
  }

  get spawnX() {
    return this.#spawnX;
  }

  get spawnY() {
    return this.#spawnY;
  }

  get draggable() {
    return this.#draggable;
  }

  get dragging() {
    return this.#dragging;
  }

  setDragging(dragging, targetX = null, targetY = null) {
    if (!this.#draggable || !this.#active) {
      this.#dragging = false;
      this.#dragTargetX = null;
      this.#dragTargetY = null;
      return false;
    }
    this.#dragging = Boolean(dragging);
    if (this.#dragging) {
      this.#dragTargetX = Number.isFinite(targetX) ? targetX : this.#x + this.#width / 2;
      this.#dragTargetY = Number.isFinite(targetY) ? targetY : this.#y + this.#height / 2;
    } else {
      this.#dragTargetX = null;
      this.#dragTargetY = null;
    }
    return this.#dragging;
  }

  updateDragTarget(targetX, targetY) {
    if (!this.#dragging) {
      return;
    }
    if (Number.isFinite(targetX)) {
      this.#dragTargetX = targetX;
    }
    if (Number.isFinite(targetY)) {
      this.#dragTargetY = targetY;
    }
  }

  getBounds() {
    return {
      type: 'rect',
      x: this.#x,
      y: this.#y,
      width: this.#width,
      height: this.#height,
    };
  }

  reset() {
    this.#x = this.#spawnX;
    this.#y = this.#spawnY;
    this.#vx = 0;
    this.#vy = 0;
    this.#respawnTimer = 0;
    this.#active = true;
    this.#grounded = false;
    this.#falling = false;
    this.#sliding = false;
    this.#dragging = false;
    this.#dragTargetX = null;
    this.#dragTargetY = null;
  }

  update(dt, windState, ledges = []) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return null;
    }

    if (!this.#active) {
      this.#respawnTimer = Math.max(0, this.#respawnTimer - dt);
      if (this.#respawnTimer === 0) {
        this.reset();
        return { type: 'respawn', tokenId: this.#id };
      }
      return null;
    }

    const support = this.#findSupportingLedge(ledges);
    const exposure = support ? support.windExposure ?? 1.0 : 1.0;
    const signedForce = windState?.signedForce ?? 0;
    const inertia = this.#mass * this.#windResistance;
    const windAccel = (signedForce * exposure) / inertia;

    if (this.#dragging && this.#dragTargetX !== null && this.#dragTargetY !== null) {
      const centerX = this.#x + this.#width / 2;
      const centerY = this.#y + this.#height / 2;
      const maxSpeed = 420;
      const gain = 12;
      this.#vx = Math.max(
        -maxSpeed,
        Math.min(maxSpeed, (this.#dragTargetX - centerX) * gain)
      );
      this.#vy = Math.max(
        -maxSpeed,
        Math.min(maxSpeed, (this.#dragTargetY - centerY) * gain)
      );
      this.#grounded = Boolean(support);
      this.#falling = false;
    } else {
      this.#vx += windAccel * dt;

      // Apply surface friction when supported
      if (support) {
        const frictionDelta = TOKEN_DEFAULTS.friction * dt;
        if (Math.abs(this.#vx) <= frictionDelta && Math.abs(windAccel) < 5) {
          this.#vx = 0;
        } else if (this.#vx > 0) {
          this.#vx = Math.max(0, this.#vx - frictionDelta);
        } else if (this.#vx < 0) {
          this.#vx = Math.min(0, this.#vx + frictionDelta);
        }
        this.#vy = 0;
        this.#grounded = true;
        this.#falling = false;
      } else {
        this.#vy += TOKEN_DEFAULTS.gravity * dt;
        this.#grounded = false;
        this.#falling = true;
        this.#sliding = false;
      }
    }

    const prevBottom = this.#y + this.#height;
    let nextX = this.#x + this.#vx * dt;
    let nextY = this.#y + this.#vy * dt;

    // Platform / ledge top landing collision
    let landedLedge = support;
    if (this.#vy >= 0) {
      for (const ledge of ledges) {
        const overlapsX =
          nextX + this.#width > ledge.x && nextX < ledge.x + ledge.width;
        if (
          overlapsX &&
          prevBottom <= ledge.y + 4 &&
          nextY + this.#height >= ledge.y
        ) {
          nextY = ledge.y - this.#height;
          this.#vy = 0;
          this.#grounded = true;
          this.#falling = false;
          landedLedge = ledge;
          break;
        }
      }
    }

    // Re-check horizontal support after moving
    if (landedLedge) {
      if (landedLedge.guardLeft && nextX < landedLedge.x + 3) {
        nextX = landedLedge.x + 3;
        if (this.#vx < 0) {
          this.#vx = 0;
        }
      }
      if (
        landedLedge.guardRight &&
        nextX + this.#width > landedLedge.x + landedLedge.width - 3
      ) {
        nextX = landedLedge.x + landedLedge.width - 3 - this.#width;
        if (this.#vx > 0) {
          this.#vx = 0;
        }
      }

      const stillOverLedge =
        nextX + this.#width > landedLedge.x &&
        nextX < landedLedge.x + landedLedge.width;
      if (!stillOverLedge) {
        this.#grounded = false;
        this.#falling = true;
      }
    }

    this.#x = nextX;
    this.#y = nextY;
    this.#sliding = this.#grounded && Math.abs(this.#vx) > 2;

    if (this.#y > TOKEN_DEFAULTS.fallOutY) {
      this.#active = false;
      this.#grounded = false;
      this.#falling = false;
      this.#sliding = false;
      this.#vx = 0;
      this.#vy = 0;
      this.#respawnTimer = this.#respawnDelay;
      return { type: 'fell', tokenId: this.#id };
    }

    return null;
  }

  #findSupportingLedge(ledges) {
    const bottom = this.#y + this.#height;
    for (const ledge of ledges) {
      const overlapsX =
        this.#x + this.#width > ledge.x && this.#x < ledge.x + ledge.width;
      if (overlapsX && Math.abs(bottom - ledge.y) <= 2 && this.#vy >= 0) {
        return ledge;
      }
    }
    return null;
  }

  getState() {
    return {
      id: this.#id,
      label: this.#label,
      x: this.#x,
      y: this.#y,
      width: this.#width,
      height: this.#height,
      vx: this.#vx,
      vy: this.#vy,
      mass: this.#mass,
      windResistance: this.#windResistance,
      active: this.#active,
      grounded: this.#grounded,
      falling: this.#falling,
      sliding: this.#sliding,
      draggable: this.#draggable,
      dragging: this.#dragging,
      respawnTimer: this.#respawnTimer,
      spawnX: this.#spawnX,
      spawnY: this.#spawnY,
    };
  }
}

/**
 * Manages a collection of ledges and independent tokens under wind hazards.
 */
export class TokenManager {
  #tokens = new Map();
  #ledges = [];

  addToken(token) {
    if (!token || !token.id) {
      throw new Error('TokenManager requires a valid Token with an id.');
    }
    if (this.#tokens.has(token.id)) {
      return false;
    }
    this.#tokens.set(token.id, token);
    return true;
  }

  removeToken(id) {
    return this.#tokens.delete(id);
  }

  getToken(id) {
    return this.#tokens.get(id) ?? null;
  }

  getTokens() {
    return [...this.#tokens.values()];
  }

  setLedges(ledges = []) {
    this.#ledges = ledges.map((ledge) => ({
      windExposure: 1.0,
      guardLeft: false,
      guardRight: false,
      height: 14,
      ...ledge,
    }));
  }

  getLedges() {
    return this.#ledges.map((ledge) => ({ ...ledge }));
  }

  clear() {
    this.#tokens.clear();
    this.#ledges = [];
  }

  reset() {
    for (const token of this.#tokens.values()) {
      token.reset();
    }
  }

  update(dt, windState) {
    if (!Number.isFinite(dt) || dt <= 0) {
      return [];
    }

    const events = [];
    for (const token of this.#tokens.values()) {
      const event = token.update(dt, windState, this.#ledges);
      if (event) {
        events.push(event);
      }
    }
    return events;
  }
}
