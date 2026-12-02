import { INTERACTION_STATES } from './config.js';

/**
 * Tests whether a logical point lies inside an interactable's bounds.
 * Supports rectangular bounds by default and is extensible for custom shapes.
 */
export function hitTestBounds(point, bounds) {
  if (!point || !bounds) {
    return false;
  }

  if (bounds.type === 'circle') {
    const dx = point.x - bounds.cx;
    const dy = point.y - bounds.cy;
    return dx * dx + dy * dy <= bounds.radius * bounds.radius;
  }

  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  );
}

/**
 * Reusable interaction manager for pointer hover, click hit-testing,
 * selection state, and deterministic overlap priority.
 */
export class InteractionManager {
  #items = new Map();
  #nextOrder = 1;
  #hoveredId = null;
  #selectedId = null;

  get hoveredId() {
    return this.#hoveredId;
  }

  get selectedId() {
    return this.#selectedId;
  }

  register(interactable) {
    if (!interactable || !interactable.id || !interactable.bounds) {
      throw new Error('Interactable must provide an id and bounds.');
    }

    const entry = {
      ...interactable,
      enabled: interactable.enabled !== false,
      visible: interactable.visible !== false,
      priority: Number.isFinite(interactable.priority) ? interactable.priority : 0,
      order: this.#nextOrder++,
    };

    this.#items.set(entry.id, entry);
    return entry;
  }

  unregister(id) {
    const removed = this.#items.delete(id);
    if (removed) {
      if (this.#hoveredId === id) {
        this.#hoveredId = null;
      }
      if (this.#selectedId === id) {
        this.#selectedId = null;
      }
    }
    return removed;
  }

  clear() {
    this.#items.clear();
    this.#hoveredId = null;
    this.#selectedId = null;
  }

  reset() {
    this.#hoveredId = null;
    this.#selectedId = null;
  }

  setEnabled(id, enabled) {
    const item = this.#items.get(id);
    if (!item) {
      return false;
    }
    item.enabled = Boolean(enabled);
    if (!item.enabled) {
      if (this.#hoveredId === id) {
        this.#hoveredId = null;
      }
      if (this.#selectedId === id) {
        this.#selectedId = null;
      }
    }
    return true;
  }

  getObject(id) {
    return this.#items.get(id) ?? null;
  }

  getHoveredObject() {
    return this.#hoveredId ? this.getObject(this.#hoveredId) : null;
  }

  getSelectedObject() {
    return this.#selectedId ? this.getObject(this.#selectedId) : null;
  }

  getInteractables() {
    return [...this.#items.values()].sort(
      (a, b) => a.priority - b.priority || a.order - b.order
    );
  }

  getObjectState(id) {
    const item = this.#items.get(id);
    if (!item || !item.enabled) {
      return INTERACTION_STATES.DISABLED;
    }
    if (this.#selectedId === id) {
      return INTERACTION_STATES.SELECTED;
    }
    if (this.#hoveredId === id) {
      return INTERACTION_STATES.HOVERED;
    }
    return INTERACTION_STATES.NORMAL;
  }

  select(id) {
    const item = this.#items.get(id);
    if (!item || !item.enabled || !item.visible) {
      return false;
    }
    this.#selectedId = id;
    return true;
  }

  deselect() {
    const hadSelection = this.#selectedId !== null;
    this.#selectedId = null;
    return hadSelection;
  }

  clearSelection() {
    return this.deselect();
  }

  navigateSelection(step = 1) {
    const active = this.getInteractables().filter(
      (item) => item.enabled && item.visible
    );
    if (active.length === 0) {
      this.#selectedId = null;
      return null;
    }

    const currentIndex = active.findIndex((item) => item.id === this.#selectedId);
    if (currentIndex === -1) {
      const target = step >= 0 ? active[0] : active[active.length - 1];
      this.#selectedId = target.id;
      return target;
    }

    const nextIndex = (currentIndex + step + active.length) % active.length;
    this.#selectedId = active[nextIndex].id;
    return active[nextIndex];
  }

  /**
   * Returns the highest-priority enabled, visible interactable under the point.
   */
  hitTest(point) {
    if (!point) {
      return null;
    }

    const candidates = this.getInteractables();
    // Iterate highest priority / top-most order first
    for (let i = candidates.length - 1; i >= 0; i--) {
      const item = candidates[i];
      if (!item.enabled || !item.visible) {
        continue;
      }
      const hit =
        typeof item.hitTest === 'function'
          ? item.hitTest(point)
          : hitTestBounds(point, item.bounds);
      if (hit) {
        return item;
      }
    }

    return null;
  }

  /**
   * Updates hover and processes queued clicks against active interactables.
   * Returns a summary of click/selection events from this frame.
   */
  update(pointer, clicks = []) {
    if (this.#selectedId) {
      const selected = this.#items.get(this.#selectedId);
      if (!selected || !selected.enabled || !selected.visible) {
        this.#selectedId = null;
      }
    }

    if (pointer && pointer.inside) {
      const hovered = this.hitTest(pointer);
      this.#hoveredId = hovered ? hovered.id : null;
    } else {
      this.#hoveredId = null;
    }

    const events = [];
    for (const click of clicks) {
      const target = this.hitTest(click);
      if (target) {
        const previousId = this.#selectedId;
        this.#selectedId = target.id;
        events.push({
          type: 'select',
          targetId: target.id,
          previousId,
        });
      } else if (this.#selectedId !== null) {
        const previousId = this.#selectedId;
        this.#selectedId = null;
        events.push({
          type: 'deselect',
          previousId,
        });
      }
    }

    return events;
  }
}
