import {
  CAMPAIGN_LAYOUT,
  CAMPAIGN_STORAGE_KEY,
  CAMPAIGN_STORAGE_VERSION,
  TOTAL_LEVELS,
} from './config.js';
import { getAllLevels } from './levelConfig.js';

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getCampaignCardRect(index) {
  const col = index % CAMPAIGN_LAYOUT.cols;
  const row = Math.floor(index / CAMPAIGN_LAYOUT.cols);
  return {
    x:
      CAMPAIGN_LAYOUT.startX +
      col * (CAMPAIGN_LAYOUT.cardWidth + CAMPAIGN_LAYOUT.gapX),
    y:
      CAMPAIGN_LAYOUT.startY +
      row * (CAMPAIGN_LAYOUT.cardHeight + CAMPAIGN_LAYOUT.gapY),
    width: CAMPAIGN_LAYOUT.cardWidth,
    height: CAMPAIGN_LAYOUT.cardHeight,
  };
}

/**
 * Manages ten-level campaign progression, unlock state, completion tracking,
 * and versioned localStorage persistence with safe fallback.
 */
export class CampaignManager {
  #storage;
  #storageKey;
  #currentLevel = 1;
  #unlockedLevels = new Set([1]);
  #completedLevels = new Set();

  constructor({
    storage = getDefaultStorage(),
    storageKey = CAMPAIGN_STORAGE_KEY,
  } = {}) {
    this.#storage = storage;
    this.#storageKey = storageKey;
    this.load();
  }

  get currentLevel() {
    return this.#currentLevel;
  }

  get totalLevels() {
    return TOTAL_LEVELS;
  }

  get completedCount() {
    return this.#completedLevels.size;
  }

  get isCampaignCompleted() {
    return this.#completedLevels.has(TOTAL_LEVELS);
  }

  isLevelUnlocked(levelNumber) {
    return (
      Number.isInteger(levelNumber) &&
      levelNumber >= 1 &&
      levelNumber <= TOTAL_LEVELS &&
      this.#unlockedLevels.has(levelNumber)
    );
  }

  isLevelCompleted(levelNumber) {
    return (
      Number.isInteger(levelNumber) &&
      levelNumber >= 1 &&
      levelNumber <= TOTAL_LEVELS &&
      this.#completedLevels.has(levelNumber)
    );
  }

  getLevelStatus(levelNumber) {
    if (this.isLevelCompleted(levelNumber)) {
      return 'COMPLETED';
    }
    if (this.isLevelUnlocked(levelNumber)) {
      return 'UNLOCKED';
    }
    return 'LOCKED';
  }

  canSelectLevel(levelNumber) {
    return this.isLevelUnlocked(levelNumber);
  }

  selectLevel(levelNumber) {
    if (!this.isLevelUnlocked(levelNumber)) {
      return false;
    }
    this.#currentLevel = levelNumber;
    this.save();
    return true;
  }

  hasNextLevel(levelNumber = this.#currentLevel) {
    return (
      Number.isInteger(levelNumber) &&
      levelNumber >= 1 &&
      levelNumber < TOTAL_LEVELS &&
      this.isLevelUnlocked(levelNumber + 1)
    );
  }

  completeLevel(levelNumber = this.#currentLevel) {
    if (
      !Number.isInteger(levelNumber) ||
      levelNumber < 1 ||
      levelNumber > TOTAL_LEVELS
    ) {
      return null;
    }

    this.#unlockedLevels.add(levelNumber);
    this.#completedLevels.add(levelNumber);

    const unlockedNext =
      levelNumber < TOTAL_LEVELS ? levelNumber + 1 : null;
    if (unlockedNext !== null) {
      this.#unlockedLevels.add(unlockedNext);
    }

    this.save();

    return {
      completedLevel: levelNumber,
      unlockedNext,
      campaignCompleted: this.isCampaignCompleted,
    };
  }

  getLevelSummaries() {
    return getAllLevels().map((lvl) => ({
      number: lvl.number,
      id: lvl.id,
      name: lvl.name,
      difficulty: lvl.difficulty,
      description: lvl.description,
      unlocked: this.isLevelUnlocked(lvl.number),
      completed: this.isLevelCompleted(lvl.number),
      status: this.getLevelStatus(lvl.number),
    }));
  }

  getState() {
    return {
      currentLevel: this.#currentLevel,
      unlockedLevels: [...this.#unlockedLevels].sort((a, b) => a - b),
      completedLevels: [...this.#completedLevels].sort((a, b) => a - b),
      completedCount: this.completedCount,
      totalLevels: TOTAL_LEVELS,
      campaignCompleted: this.isCampaignCompleted,
    };
  }

  load() {
    this.#resetToDefaults();

    if (!this.#storage || typeof this.#storage.getItem !== 'function') {
      return false;
    }

    try {
      const raw = this.#storage.getItem(this.#storageKey);
      if (!raw) {
        return false;
      }

      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.version !== CAMPAIGN_STORAGE_VERSION
      ) {
        return false;
      }

      if (Array.isArray(parsed.unlockedLevels)) {
        for (const num of parsed.unlockedLevels) {
          if (Number.isInteger(num) && num >= 1 && num <= TOTAL_LEVELS) {
            this.#unlockedLevels.add(num);
          }
        }
      }

      if (Array.isArray(parsed.completedLevels)) {
        for (const num of parsed.completedLevels) {
          if (Number.isInteger(num) && num >= 1 && num <= TOTAL_LEVELS) {
            this.#completedLevels.add(num);
            this.#unlockedLevels.add(num);
            if (num < TOTAL_LEVELS) {
              this.#unlockedLevels.add(num + 1);
            }
          }
        }
      }

      if (
        Number.isInteger(parsed.currentLevel) &&
        this.isLevelUnlocked(parsed.currentLevel)
      ) {
        this.#currentLevel = parsed.currentLevel;
      }

      return true;
    } catch {
      this.#resetToDefaults();
      return false;
    }
  }

  save() {
    if (!this.#storage || typeof this.#storage.setItem !== 'function') {
      return false;
    }

    try {
      const payload = {
        version: CAMPAIGN_STORAGE_VERSION,
        currentLevel: this.#currentLevel,
        unlockedLevels: [...this.#unlockedLevels].sort((a, b) => a - b),
        completedLevels: [...this.#completedLevels].sort((a, b) => a - b),
      };
      this.#storage.setItem(this.#storageKey, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  resetProgress() {
    this.#resetToDefaults();
    this.save();
  }

  #resetToDefaults() {
    this.#currentLevel = 1;
    this.#unlockedLevels = new Set([1]);
    this.#completedLevels = new Set();
  }
}
