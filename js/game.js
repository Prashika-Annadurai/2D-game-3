import {
  CAMPAIGN_LAYOUT,
  GAME_STATES,
  HUD_LAYOUT,
  KEY_BINDINGS,
  MAX_DELTA_TIME,
  MENU_LAYOUT,
  OPTICS_DEFAULTS,
  TOTAL_LEVELS,
  WATER_DEFAULTS,
} from './config.js';
import { AudioManager } from './audioManager.js';
import { BeaconPrism, OpticalSystem } from './beaconPrism.js';
import { CampaignManager, getCampaignCardRect } from './campaignManager.js';
import { Cistern } from './cistern.js';
import { EffectsManager } from './effectsManager.js';
import { InteractionManager, hitTestBounds } from './interaction.js';
import { IntermediateBasin } from './intermediateBasin.js';
import {
  getLevelById,
  getLevelByNumber,
  validateLevelConfig,
} from './levelConfig.js';
import { ObjectiveManager } from './objectiveManager.js';
import {
  OpticalReceiver,
  applyMechanismLinks,
} from './opticalReceiver.js';
import { PressureSwitch } from './pressureSwitch.js';
import { ScrewPump } from './screwPump.js';
import { Token, TokenManager } from './token.js';
import { WaterManager } from './waterManager.js';
import { WaterParcel } from './waterParcel.js';
import { WindManager } from './windManager.js';

const VALID_STATES = new Set(Object.values(GAME_STATES));

function isPointInRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

function hasAnyKey(keys, bindings) {
  return keys.some((code) => bindings.includes(code));
}

function isAnyKeyDown(input, bindings) {
  return bindings.some((code) => input.isKeyDown(code));
}

/**
 * Authoritative game-state controller and update orchestrator.
 */
export class Game {
  #state = GAME_STATES.MENU;
  #menuTime = 0;
  #playTime = 0;
  #currentLevel = 1;
  #currentLevelConfig = null;
  #isStartHovered = false;
  #interaction = new InteractionManager();
  #pumps = [];
  #pumpsById = new Map();
  #waterManager = new WaterManager();
  #optics = new OpticalSystem();
  #cisterns = [];
  #cisternsById = new Map();
  #basins = [];
  #basinsById = new Map();
  #receivers = [];
  #receiversById = new Map();
  #switches = [];
  #switchesById = new Map();
  #objective = new ObjectiveManager({ requiredDeliveries: 3 });
  #windManager = new WindManager();
  #tokenManager = new TokenManager();
  #draggedTokenId = null;
  #hoveredTokenId = null;
  #audio;
  #effects = new EffectsManager();
  #prevWindPhase = null;
  #sparkCooldown = 0;
  #showControlGuide = false;
  #reducedMotion = false;
  #hoveredHudButton = null; // 'mute' | 'help' | null
  #campaign;
  #campaignUi = {
    cursorLevel: 1,
    hoveredTarget: null,
    feedback: 'Select an unlocked lighthouse level to begin.',
  };
  #holdRotatingPumpId = null;
  #activePrismDirection = 0; // -1 | 0 | 1 for selected prism rotation
  #activePrismId = null;
  #hoveredCrank = null; // { targetId, direction: -1 | 1 } | null
  #interactionStatus = '';

  constructor({ initialLevel = null, storage, audio } = {}) {
    this.#audio = audio ?? new AudioManager();
    this.#campaign = new CampaignManager({ storage });
    const startLvl = initialLevel ?? this.#campaign.currentLevel ?? 1;
    this.#campaignUi.cursorLevel = startLvl;
    this.loadLevel(startLvl);
  }

  get state() {
    return this.#state;
  }

  get menuTime() {
    return this.#menuTime;
  }

  get playTime() {
    return this.#playTime;
  }

  get currentLevel() {
    return this.#currentLevel;
  }

  get currentLevelName() {
    return this.#currentLevelConfig?.name ?? `Level ${this.#currentLevel}`;
  }

  get totalLevels() {
    return TOTAL_LEVELS;
  }

  get isStartHovered() {
    return this.#isStartHovered;
  }

  get interaction() {
    return this.#interaction;
  }

  get pumps() {
    return [...this.#pumps];
  }

  get waterManager() {
    return this.#waterManager;
  }

  get optics() {
    return this.#optics;
  }

  get prisms() {
    return this.#optics.getPrisms();
  }

  get cisterns() {
    return [...this.#cisterns];
  }

  get basins() {
    return [...this.#basins];
  }

  get receivers() {
    return [...this.#receivers];
  }

  get switches() {
    return [...this.#switches];
  }

  get draggedTokenId() {
    return this.#draggedTokenId;
  }

  get hoveredTokenId() {
    return this.#hoveredTokenId;
  }

  get objective() {
    return this.#objective;
  }

  get windManager() {
    return this.#windManager;
  }

  get tokenManager() {
    return this.#tokenManager;
  }

  get campaign() {
    return this.#campaign;
  }

  get audio() {
    return this.#audio;
  }

  get effects() {
    return this.#effects;
  }

  get showControlGuide() {
    return this.#showControlGuide;
  }

  get reducedMotion() {
    return this.#reducedMotion;
  }

  get hoveredHudButton() {
    return this.#hoveredHudButton;
  }

  setReducedMotion(enabled) {
    this.#reducedMotion = Boolean(enabled);
    return this.#reducedMotion;
  }

  toggleControlGuide() {
    this.#showControlGuide = !this.#showControlGuide;
    return this.#showControlGuide;
  }

  get campaignUi() {
    return { ...this.#campaignUi };
  }

  get hoveredCrank() {
    return this.#hoveredCrank ? { ...this.#hoveredCrank } : null;
  }

  get interactionStatus() {
    return this.#interactionStatus;
  }

  getPump(id) {
    return this.#pumpsById.get(id) ?? null;
  }

  getPrism(id) {
    return this.#optics.getPrism(id);
  }

  getCistern(id) {
    return this.#cisternsById.get(id) ?? null;
  }

  getBasin(id) {
    return this.#basinsById.get(id) ?? null;
  }

  getReceiver(id) {
    return this.#receiversById.get(id) ?? null;
  }

  getSwitch(id) {
    return this.#switchesById.get(id) ?? null;
  }

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state: ${String(nextState)}`);
    }
    if (nextState !== GAME_STATES.PLAYING && nextState !== GAME_STATES.PAUSED) {
      this.#stopHoldRotation();
      this.#interaction.reset();
      this.#syncSelection();
      this.#hoveredCrank = null;
      this.#hoveredTokenId = null;
      this.#releaseDraggedToken();
      this.#activePrismDirection = 0;
      this.#activePrismId = null;
      this.#showControlGuide = false;
      if (
        nextState === GAME_STATES.GAME_OVER ||
        nextState === GAME_STATES.MENU ||
        nextState === GAME_STATES.CAMPAIGN_SELECT
      ) {
        this.#audio.stopAmbience();
      }
    }
    this.#state = nextState;
  }

  loadLevel(levelOrIdentifier) {
    let config = null;
    if (typeof levelOrIdentifier === 'number') {
      config = getLevelByNumber(levelOrIdentifier);
    } else if (typeof levelOrIdentifier === 'string') {
      config = getLevelById(levelOrIdentifier);
    } else if (levelOrIdentifier && typeof levelOrIdentifier === 'object') {
      validateLevelConfig(levelOrIdentifier);
      config = levelOrIdentifier;
    }

    if (!config) {
      throw new Error(`Level configuration not found: ${String(levelOrIdentifier)}`);
    }

    this.#currentLevelConfig = config;
    this.#currentLevel = config.number;
    this.#playTime = 0;
    this.#holdRotatingPumpId = null;
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;

    // 1. Interaction & Pumps
    this.#interaction.clear();
    this.#pumps = [];
    this.#pumpsById.clear();
    for (const pumpCfg of config.pumps) {
      const pump = new ScrewPump(pumpCfg);
      this.#pumps.push(pump);
      this.#pumpsById.set(pump.id, pump);
      this.#interaction.register({
        id: pump.id,
        label: pump.label,
        bounds: pump.getBounds(),
        priority: 1,
        enabled: pump.enabled,
      });
    }

    // 2. Optical Prisms
    this.#optics.clear();
    this.#optics.setSourceAngle(OPTICS_DEFAULTS.defaultBeamAngle);
    for (const prismCfg of config.prisms) {
      const prism = new BeaconPrism(prismCfg);
      this.#optics.addPrism(prism);
      this.#interaction.register({
        id: prism.id,
        label: prism.label,
        bounds: prism.getBounds(),
        priority: 2,
        enabled: prism.enabled,
      });
    }
    this.#optics.traceBeam();

    // 3. Water Parcels
    this.#waterManager.clear();
    this.#waterManager.setWindDriftFactor(
      config.wind?.waterDriftFactor ?? WATER_DEFAULTS.windDriftFactor
    );
    for (const parcelCfg of config.parcels) {
      this.#waterManager.addParcel(new WaterParcel(parcelCfg));
    }

    // 4. Cisterns, Intermediate Basins & Objective
    this.#cisterns = [];
    this.#cisternsById.clear();
    for (const cisternCfg of config.cisterns) {
      const cistern = new Cistern(cisternCfg);
      this.#cisterns.push(cistern);
      this.#cisternsById.set(cistern.id, cistern);
    }

    this.#basins = [];
    this.#basinsById.clear();
    for (const basinCfg of config.intermediateBasins ?? []) {
      const basin = new IntermediateBasin(basinCfg);
      this.#basins.push(basin);
      this.#basinsById.set(basin.id, basin);
    }

    this.#receivers = [];
    this.#receiversById.clear();
    for (const receiverCfg of config.opticalReceivers ?? []) {
      const receiver = new OpticalReceiver(receiverCfg);
      this.#receivers.push(receiver);
      this.#receiversById.set(receiver.id, receiver);
    }

    this.#switches = [];
    this.#switchesById.clear();
    for (const switchCfg of config.pressureSwitches ?? []) {
      const sw = new PressureSwitch(switchCfg);
      this.#switches.push(sw);
      this.#switchesById.set(sw.id, sw);
    }

    this.#draggedTokenId = null;
    this.#hoveredTokenId = null;
    this.#objective.reset();
    this.#objective.setRequiredDeliveries(config.objective.requiredDeliveries);
    this.#objective.setRequiredLitPrisms(config.objective.requiredLitPrisms ?? 0);
    this.#objective.setCisterns(this.#cisterns);
    this.#objective.setPrisms(this.#optics.getPrisms());

    // 5. Wind & Tokens/Ledges
    this.#windManager.configure(config.wind);
    this.#windManager.setEnabled(config.wind.enabled !== false);
    this.#windManager.reset();
    this.#prevWindPhase = this.#windManager.phase;
    this.#effects.clear();
    this.#sparkCooldown = 0;

    this.#tokenManager.clear();
    this.#tokenManager.setLedges(config.ledges);
    for (const tokenCfg of config.tokens) {
      this.#tokenManager.addToken(new Token(tokenCfg));
    }

    this.#evaluateMechanisms({ emitFeedback: false });

    this.#interactionStatus = `${config.name} — ${config.objective.description}`;
    return true;
  }

  openCampaignSelect() {
    this.#isStartHovered = false;
    this.#showControlGuide = false;
    this.#hoveredHudButton = null;
    this.#stopHoldRotation();
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;
    this.#campaignUi.cursorLevel = this.#campaign.currentLevel;
    this.#campaignUi.hoveredTarget = null;
    this.#updateCampaignFeedback(this.#campaignUi.cursorLevel);
    this.setState(GAME_STATES.CAMPAIGN_SELECT);
  }

  startCampaignLevel(levelNumber) {
    if (!this.#campaign.canSelectLevel(levelNumber)) {
      this.#campaignUi.feedback = `Level ${levelNumber} is locked. Complete Level ${levelNumber - 1} to unlock.`;
      this.#audio.playSfx('uiSelect');
      return false;
    }
    this.#campaign.selectLevel(levelNumber);
    this.loadLevel(levelNumber);
    this.#isStartHovered = false;
    this.#audio.resume();
    this.#audio.startAmbience();
    this.setState(GAME_STATES.PLAYING);
    return true;
  }

  startGame(levelNumber = null) {
    if (Number.isInteger(levelNumber)) {
      return this.startCampaignLevel(levelNumber);
    }
    this.openCampaignSelect();
    return true;
  }

  advanceToNextLevel() {
    if (!this.#campaign.hasNextLevel(this.#currentLevel)) {
      return false;
    }
    return this.startCampaignLevel(this.#currentLevel + 1);
  }

  restartCurrent() {
    this.loadLevel(this.#currentLevelConfig ?? this.#currentLevel);
    this.#isStartHovered = false;
    this.#audio.resume();
    this.#audio.startAmbience();
    this.setState(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.#state === GAME_STATES.PLAYING) {
      this.#stopHoldRotation();
      this.#activePrismDirection = 0;
      this.#activePrismId = null;
      this.#hoveredCrank = null;
      this.#hoveredTokenId = null;
      this.#releaseDraggedToken();
      this.#interaction.update(null, []);
      this.#audio.pause();
      this.setState(GAME_STATES.PAUSED);
      return true;
    }
    return false;
  }

  resume() {
    if (this.#state === GAME_STATES.PAUSED) {
      this.#audio.resume();
      this.#audio.startAmbience();
      this.setState(GAME_STATES.PLAYING);
      return true;
    }
    return false;
  }

  togglePause() {
    if (this.#state === GAME_STATES.PLAYING) {
      return this.pause();
    }
    if (this.#state === GAME_STATES.PAUSED) {
      return this.resume();
    }
    return false;
  }

  returnToMenu() {
    this.#isStartHovered = false;
    this.#stopHoldRotation();
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
    this.#optics.reset();
    this.#resetCisterns();
    this.#resetBasins();
    this.#resetTokensAndWind();
    this.#resetReceiversAndSwitches();
    this.#objective.reset();
    this.#effects.clear();
    this.#audio.stopAmbience();
    this.setState(GAME_STATES.MENU);
  }

  resetSession() {
    this.#isStartHovered = false;
    this.#stopHoldRotation();
    this.#releaseDraggedToken();
    this.#activePrismDirection = 0;
    this.#activePrismId = null;
    this.#hoveredCrank = null;
    this.#hoveredTokenId = null;
    this.#interaction.reset();
    this.#resetPumps();
    this.#waterManager.reset();
    this.#optics.reset();
    this.#resetCisterns();
    this.#resetBasins();
    this.#resetTokensAndWind();
    this.#resetReceiversAndSwitches();
    this.#objective.reset();
    this.#effects.clear();
    this.#audio.destroy();
  }

  /**
   * Advances state-appropriate timers and processes discrete input actions.
   * Gameplay simulation is strictly halted when PAUSED, LEVEL_COMPLETE, or GAME_OVER.
   */
  update(rawDeltaTime, input) {
    const dt = Number.isFinite(rawDeltaTime)
      ? Math.max(0, Math.min(rawDeltaTime, MAX_DELTA_TIME))
      : 0;

    if (input) {
      this.#handleInput(input);
    }

    if (this.#state === GAME_STATES.MENU) {
      this.#menuTime += dt;
      return;
    }

    if (this.#state === GAME_STATES.CAMPAIGN_SELECT) {
      this.#menuTime += dt;
      return;
    }

    if (this.#state === GAME_STATES.PLAYING) {
      this.#playTime += dt;
      this.#updateGameplay(dt);
    }
  }

  #resetPumps() {
    for (const pump of this.#pumps) {
      pump.reset();
    }
  }

  #resetCisterns() {
    for (const cistern of this.#cisterns) {
      cistern.reset();
    }
  }

  #resetBasins() {
    for (const basin of this.#basins) {
      basin.reset();
    }
  }

  #resetTokensAndWind() {
    this.#windManager.reset();
    this.#tokenManager.reset();
  }

  #resetReceiversAndSwitches() {
    for (const receiver of this.#receivers) {
      receiver.reset();
    }
    for (const sw of this.#switches) {
      sw.reset();
    }
    this.#evaluateMechanisms({ emitFeedback: false });
  }

  #releaseDraggedToken() {
    if (this.#draggedTokenId) {
      const token = this.#tokenManager.getToken(this.#draggedTokenId);
      if (token) {
        token.setDragging(false);
      }
      this.#draggedTokenId = null;
    }
  }

  #findDraggableToken(point) {
    if (!point) {
      return null;
    }
    for (const token of this.#tokenManager.getTokens()) {
      if (token.active && token.draggable && hitTestBounds(point, token.getBounds())) {
        return token;
      }
    }
    return null;
  }

  #evaluateMechanisms({ emitFeedback = true } = {}) {
    if (this.#receivers.length === 0 && this.#switches.length === 0) {
      return;
    }

    const segments = this.#optics.getSegments();
    for (const receiver of this.#receivers) {
      const wasActive = receiver.activated;
      const isActive = receiver.detectBeam(segments);
      if (emitFeedback && isActive !== wasActive) {
        if (isActive) {
          this.#audio.playSfx('prismHit');
          this.#effects.emitPrismShimmer(receiver.x, receiver.y);
          this.#interactionStatus = `${receiver.label} activated — linked mechanism online!`;
        } else {
          this.#audio.playSfx('uiSelect');
          this.#interactionStatus = `${receiver.label} lost beam — linked mechanism offline.`;
        }
      }
    }

    const tokens = this.#tokenManager.getTokens();
    for (const sw of this.#switches) {
      const wasActive = sw.activated;
      const isActive = sw.evaluate(tokens);
      if (emitFeedback && isActive !== wasActive) {
        this.#audio.playSfx('uiSelect');
        this.#interactionStatus = isActive
          ? `${sw.label} pressed — linked mechanism online!`
          : `${sw.label} released — linked mechanism offline.`;
      }
    }

    applyMechanismLinks([...this.#receivers, ...this.#switches], {
      getPump: (id) => this.getPump(id),
      getBasin: (id) => this.getBasin(id),
      getCistern: (id) => this.getCistern(id),
      interaction: this.#interaction,
    });
  }

  #syncSelection() {
    const selectedId = this.#interaction.selectedId;
    for (const pump of this.#pumps) {
      pump.setSelected(pump.id === selectedId);
    }
    for (const prism of this.#optics.getPrisms()) {
      prism.setSelected(prism.id === selectedId);
    }
  }

  #stopHoldRotation() {
    if (this.#holdRotatingPumpId) {
      const pump = this.getPump(this.#holdRotatingPumpId);
      if (pump) {
        pump.stop();
      }
      this.#holdRotatingPumpId = null;
    }
  }

  #findCrankHit(point) {
    if (!point) {
      return null;
    }
    for (const pump of this.#pumps) {
      if (!pump.enabled) {
        continue;
      }
      const zones = pump.getControlZones();
      if (hitTestBounds(point, zones.ccw)) {
        return { targetId: pump.id, direction: -1 };
      }
      if (hitTestBounds(point, zones.cw)) {
        return { targetId: pump.id, direction: 1 };
      }
    }
    for (const prism of this.#optics.getPrisms()) {
      if (!prism.enabled) {
        continue;
      }
      const zones = prism.getControlZones();
      if (hitTestBounds(point, zones.ccw)) {
        return { targetId: prism.id, direction: -1 };
      }
      if (hitTestBounds(point, zones.cw)) {
        return { targetId: prism.id, direction: 1 };
      }
    }
    return null;
  }

  #handleInput(input) {
    const pointer = input.pointer;
    const clicks = input.consumeClicks();
    const keys = input.consumeKeys();

    if (clicks.length > 0 || keys.length > 0) {
      this.#audio.unlock();
    }

    if (hasAnyKey(keys, KEY_BINDINGS.MUTE_TOGGLE)) {
      this.#audio.toggleMute();
    }

    if (this.#state === GAME_STATES.MENU) {
      this.#isStartHovered =
        pointer.inside && isPointInRect(pointer, MENU_LAYOUT.startButton);

      const clickedStart = clicks.some((click) =>
        isPointInRect(click, MENU_LAYOUT.startButton)
      );
      const pressedStartKey = hasAnyKey(keys, KEY_BINDINGS.START_GAME);

      if (clickedStart || pressedStartKey) {
        this.openCampaignSelect();
      }
      return;
    }

    this.#isStartHovered = false;

    if (this.#state === GAME_STATES.CAMPAIGN_SELECT) {
      this.#handleCampaignSelectInput(pointer, clicks, keys);
      return;
    }

    if (this.#state === GAME_STATES.PLAYING) {
      if (hasAnyKey(keys, KEY_BINDINGS.HELP_TOGGLE)) {
        this.toggleControlGuide();
        this.#audio.playSfx('uiSelect');
        return;
      }

      if (this.#showControlGuide) {
        if (
          hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE) ||
          clicks.length > 0
        ) {
          this.#showControlGuide = false;
          this.#audio.playSfx('uiSelect');
        }
        return;
      }

      if (hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE)) {
        this.pause();
        return;
      }
      if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
        return;
      }

      this.#hoveredHudButton = pointer.inside
        ? this.#hitTestHudButtons(pointer)
        : null;
      this.#hoveredCrank = pointer.inside ? this.#findCrankHit(pointer) : null;
      this.#hoveredTokenId =
        pointer.inside && !this.#hoveredCrank
          ? (this.#findDraggableToken(pointer)?.id ?? null)
          : null;

      if (input.isPointerDown && this.#draggedTokenId && pointer.inside) {
        const dragged = this.#tokenManager.getToken(this.#draggedTokenId);
        if (dragged && dragged.active) {
          dragged.updateDragTarget(pointer.x, pointer.y);
        } else {
          this.#releaseDraggedToken();
        }
      } else if (!input.isPointerDown && this.#draggedTokenId) {
        this.#releaseDraggedToken();
      }

      const remainingClicks = [];
      for (const click of clicks) {
        const hudHit = this.#hitTestHudButtons(click);
        if (hudHit === 'mute') {
          this.#audio.toggleMute();
          this.#audio.playSfx('uiSelect');
          continue;
        }
        if (hudHit === 'help') {
          this.toggleControlGuide();
          this.#audio.playSfx('uiSelect');
          return;
        }
        const crankHit = this.#findCrankHit(click);
        if (crankHit) {
          this.#interaction.select(crankHit.targetId);
          this.#syncSelection();
          continue;
        }
        const tokenHit = this.#findDraggableToken(click);
        if (tokenHit) {
          this.#releaseDraggedToken();
          tokenHit.setDragging(true, click.x, click.y);
          this.#draggedTokenId = tokenHit.id;
          this.#interactionStatus = `Moving ${tokenHit.label} — release mouse to place.`;
          this.#audio.playSfx('uiSelect');
          continue;
        }

        // Feedback if player clicks a locked pump
        const lockedPump = this.#pumps.find(
          (p) => !p.enabled && hitTestBounds(click, p.getBounds())
        );
        if (lockedPump) {
          this.#interactionStatus = `${lockedPump.label} is locked — activate its linked switch or receiver.`;
          this.#audio.playSfx('uiSelect');
          continue;
        }

        remainingClicks.push(click);
      }

      const events = this.#interaction.update(pointer, remainingClicks);
      if (events.length > 0) {
        this.#syncSelection();
        const lastEvt = events[events.length - 1];
        if (lastEvt.type === 'select') {
          const item = this.#interaction.getObject(lastEvt.targetId);
          this.#interactionStatus = `Selected: ${item?.label ?? lastEvt.targetId}`;
          this.#audio.playSfx('uiSelect');
        } else if (lastEvt.type === 'deselect') {
          this.#stopHoldRotation();
          this.#interactionStatus = 'Selection cleared.';
        }
      }

      if (hasAnyKey(keys, KEY_BINDINGS.SELECT_PREV_PUMP)) {
        const target = this.#interaction.navigateSelection(-1);
        this.#syncSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.SELECT_NEXT_PUMP)) {
        const target = this.#interaction.navigateSelection(1);
        this.#syncSelection();
        if (target) {
          this.#interactionStatus = `Selected: ${target.label}`;
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CLEAR_SELECTION)) {
        this.#stopHoldRotation();
        if (this.#interaction.clearSelection()) {
          this.#syncSelection();
          this.#interactionStatus = 'Selection cleared.';
        }
      } else if (hasAnyKey(keys, KEY_BINDINGS.CONFIRM_SELECTION)) {
        const hovered = this.#interaction.getHoveredObject();
        if (hovered && this.#interaction.select(hovered.id)) {
          this.#syncSelection();
          this.#interactionStatus = `Selected: ${hovered.label}`;
        }
      }

      this.#handlePumpRotationControls(input, keys);
      this.#handlePrismRotationControls(input);
      return;
    }

    if (this.#state === GAME_STATES.PAUSED) {
      if (hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE)) {
        this.resume();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
      } else if (hasAnyKey(keys, KEY_BINDINGS.OPEN_CAMPAIGN)) {
        this.openCampaignSelect();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (this.#state === GAME_STATES.LEVEL_COMPLETE) {
      if (
        (hasAnyKey(keys, KEY_BINDINGS.NEXT_LEVEL) ||
          hasAnyKey(keys, KEY_BINDINGS.START_GAME)) &&
        this.#campaign.hasNextLevel(this.#currentLevel)
      ) {
        this.advanceToNextLevel();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
      } else if (hasAnyKey(keys, KEY_BINDINGS.OPEN_CAMPAIGN)) {
        this.openCampaignSelect();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (this.#state === GAME_STATES.CAMPAIGN_COMPLETE) {
      if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
      } else if (
        hasAnyKey(keys, KEY_BINDINGS.OPEN_CAMPAIGN) ||
        hasAnyKey(keys, KEY_BINDINGS.START_GAME)
      ) {
        this.openCampaignSelect();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
      return;
    }

    if (this.#state === GAME_STATES.GAME_OVER) {
      if (hasAnyKey(keys, KEY_BINDINGS.RESTART_LEVEL)) {
        this.restartCurrent();
      } else if (hasAnyKey(keys, KEY_BINDINGS.OPEN_CAMPAIGN)) {
        this.openCampaignSelect();
      } else if (hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)) {
        this.returnToMenu();
      }
    }
  }

  #handleCampaignSelectInput(pointer, clicks, keys) {
    this.#campaignUi.hoveredTarget = pointer.inside
      ? this.#hitTestCampaignUi(pointer)
      : null;

    for (const click of clicks) {
      const target = this.#hitTestCampaignUi(click);
      if (target === 'back') {
        this.returnToMenu();
        return;
      }
      if (target === 'play') {
        this.startCampaignLevel(this.#campaignUi.cursorLevel);
        return;
      }
      if (target && target.startsWith('level-')) {
        const levelNum = Number(target.slice('level-'.length));
        if (!this.#campaign.isLevelUnlocked(levelNum)) {
          this.#campaignUi.cursorLevel = levelNum;
          this.#updateCampaignFeedback(levelNum);
        } else if (this.#campaignUi.cursorLevel === levelNum) {
          this.startCampaignLevel(levelNum);
          return;
        } else {
          this.#campaignUi.cursorLevel = levelNum;
          this.#updateCampaignFeedback(levelNum);
        }
      }
    }

    if (
      hasAnyKey(keys, KEY_BINDINGS.PAUSE_TOGGLE) ||
      hasAnyKey(keys, KEY_BINDINGS.RETURN_TO_MENU)
    ) {
      this.returnToMenu();
      return;
    }

    let delta = 0;
    if (keys.includes('ArrowLeft') || keys.includes('KeyA')) delta = -1;
    else if (keys.includes('ArrowRight') || keys.includes('KeyD')) delta = 1;
    else if (keys.includes('ArrowUp') || keys.includes('KeyW')) delta = -5;
    else if (keys.includes('ArrowDown') || keys.includes('KeyS')) delta = 5;

    if (keys.includes('Home')) {
      this.#campaignUi.cursorLevel = 1;
      this.#updateCampaignFeedback(1);
    } else if (keys.includes('End')) {
      this.#campaignUi.cursorLevel = TOTAL_LEVELS;
      this.#updateCampaignFeedback(TOTAL_LEVELS);
    } else if (delta !== 0) {
      const next = Math.max(
        1,
        Math.min(TOTAL_LEVELS, this.#campaignUi.cursorLevel + delta)
      );
      this.#campaignUi.cursorLevel = next;
      this.#updateCampaignFeedback(next);
    }

    if (hasAnyKey(keys, KEY_BINDINGS.START_GAME)) {
      this.startCampaignLevel(this.#campaignUi.cursorLevel);
    }
  }

  #hitTestHudButtons(point) {
    if (isPointInRect(point, HUD_LAYOUT.muteButton)) {
      return 'mute';
    }
    if (isPointInRect(point, HUD_LAYOUT.helpButton)) {
      return 'help';
    }
    return null;
  }

  #hitTestCampaignUi(point) {
    if (isPointInRect(point, CAMPAIGN_LAYOUT.backButton)) {
      return 'back';
    }
    if (isPointInRect(point, CAMPAIGN_LAYOUT.playButton)) {
      return 'play';
    }
    for (let i = 0; i < TOTAL_LEVELS; i++) {
      if (isPointInRect(point, getCampaignCardRect(i))) {
        return `level-${i + 1}`;
      }
    }
    return null;
  }

  #updateCampaignFeedback(levelNumber) {
    const summaries = this.#campaign.getLevelSummaries();
    const info = summaries[levelNumber - 1];
    if (!info) {
      return;
    }
    if (!info.unlocked) {
      this.#campaignUi.feedback = `Level ${levelNumber} (${info.name}) is locked. Complete Level ${levelNumber - 1} to unlock.`;
    } else if (info.completed) {
      this.#campaignUi.feedback = `Level ${levelNumber}: ${info.name} [COMPLETED] — Click again or press Enter to replay.`;
    } else {
      this.#campaignUi.feedback = `Level ${levelNumber}: ${info.name} — Click again or press Enter to start.`;
    }
  }

  #handlePumpRotationControls(input, keys) {
    const selectedPump = this.getPump(this.#interaction.selectedId);

    if (input.isPointerDown && this.#hoveredCrank) {
      const crankPump = this.getPump(this.#hoveredCrank.targetId);
      if (crankPump && crankPump.enabled) {
        if (
          this.#holdRotatingPumpId &&
          this.#holdRotatingPumpId !== crankPump.id
        ) {
          this.#stopHoldRotation();
        }
        if (this.#hoveredCrank.direction === 1) {
          crankPump.rotateClockwise();
        } else {
          crankPump.rotateCounterclockwise();
        }
        this.#holdRotatingPumpId = crankPump.id;
        this.#interactionStatus = `${crankPump.label}: Rotating ${this.#hoveredCrank.direction === 1 ? 'CW' : 'CCW'}`;
        return;
      }
    }

    const cwHeld = isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CW);
    const ccwHeld = isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CCW);

    if (selectedPump && selectedPump.enabled && cwHeld !== ccwHeld) {
      if (
        this.#holdRotatingPumpId &&
        this.#holdRotatingPumpId !== selectedPump.id
      ) {
        this.#stopHoldRotation();
      }
      if (cwHeld) {
        selectedPump.rotateClockwise();
        this.#interactionStatus = `${selectedPump.label}: Rotating CW`;
      } else {
        selectedPump.rotateCounterclockwise();
        this.#interactionStatus = `${selectedPump.label}: Rotating CCW`;
      }
      this.#holdRotatingPumpId = selectedPump.id;
      return;
    }

    if (this.#holdRotatingPumpId) {
      this.#stopHoldRotation();
    }

    if (hasAnyKey(keys, KEY_BINDINGS.TOGGLE_PUMP) && selectedPump) {
      if (selectedPump.enabled) {
        const running = selectedPump.toggleRotation(1);
        this.#audio.playSfx(running ? 'pumpStart' : 'pumpStop');
        this.#interactionStatus = running
          ? `${selectedPump.label}: Continuous rotation ON`
          : `${selectedPump.label}: Stopped`;
      }
    }
  }

  #handlePrismRotationControls(input) {
    this.#activePrismDirection = 0;
    this.#activePrismId = null;

    if (input.isPointerDown && this.#hoveredCrank) {
      const crankPrism = this.getPrism(this.#hoveredCrank.targetId);
      if (crankPrism && crankPrism.enabled) {
        this.#activePrismId = crankPrism.id;
        this.#activePrismDirection = this.#hoveredCrank.direction;
        return;
      }
    }

    const selectedPrism = this.getPrism(this.#interaction.selectedId);
    if (!selectedPrism || !selectedPrism.enabled) {
      return;
    }

    const prismCw =
      isAnyKeyDown(input, KEY_BINDINGS.PRISM_ROTATE_CW) ||
      isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CW);
    const prismCcw =
      isAnyKeyDown(input, KEY_BINDINGS.PRISM_ROTATE_CCW) ||
      isAnyKeyDown(input, KEY_BINDINGS.ROTATE_CCW);

    if (prismCw !== prismCcw) {
      this.#activePrismId = selectedPrism.id;
      this.#activePrismDirection = prismCw ? 1 : -1;
    }
  }

  #updateGameplay(dt) {
    this.#effects.update(dt);
    this.#sparkCooldown = Math.max(0, this.#sparkCooldown - dt);

    let anyPumpRotating = false;
    for (const pump of this.#pumps) {
      pump.update(dt);
      if (pump.isRotating) {
        anyPumpRotating = true;
        if (this.#sparkCooldown === 0 && !this.#reducedMotion) {
          this.#effects.emitMechanicalSparks(pump.x, pump.y, 3);
        }
      }
    }
    if (anyPumpRotating && this.#sparkCooldown === 0) {
      this.#sparkCooldown = 0.22;
      this.#audio.playSfx('pumpRotate');
    }

    if (this.#activePrismId && this.#activePrismDirection !== 0) {
      const prism = this.getPrism(this.#activePrismId);
      if (prism && prism.enabled) {
        if (this.#activePrismDirection === 1) {
          prism.rotateClockwise(dt);
        } else {
          prism.rotateCounterclockwise(dt);
        }
        const deg = Math.round((prism.angle * 180) / Math.PI);
        this.#interactionStatus = `${prism.label}: Aligned ${deg}°`;
        this.#audio.playSfx('prismRotate');
        if (prism.isHit) {
          this.#effects.emitPrismShimmer(prism.x, prism.y);
        }
      }
    }

    this.#optics.traceBeam();
    this.#windManager.update(dt);

    const windState = this.#windManager.getState();
    if (windState.phase !== this.#prevWindPhase) {
      if (windState.phase === 'WARNING') {
        this.#audio.playSfx('windWarning');
      } else if (windState.phase === 'GUST') {
        this.#audio.playSfx('windGust');
      }
      this.#prevWindPhase = windState.phase;
    }

    const tokenEvents = this.#tokenManager.update(dt, windState);
    for (const evt of tokenEvents) {
      const token = this.#tokenManager.getToken(evt.tokenId);
      if (evt.type === 'fell') {
        if (this.#draggedTokenId === evt.tokenId) {
          this.#draggedTokenId = null;
        }
        this.#interactionStatus = `${token?.label ?? evt.tokenId} blown off unguarded ledge!`;
        this.#audio.playSfx('tokenFall');
        if (token) {
          this.#effects.emitTokenBurst(token.x + token.width / 2, 585);
        }
      } else if (evt.type === 'respawn') {
        this.#interactionStatus = `${token?.label ?? evt.tokenId} respawned on ledge.`;
        this.#audio.playSfx('tokenRespawn');
        if (token) {
          this.#effects.emitTokenBurst(
            token.spawnX + token.width / 2,
            token.spawnY + token.height / 2,
            '#e8c174'
          );
        }
      }
    }

    this.#evaluateMechanisms({ emitFeedback: true });

    for (const cistern of this.#cisterns) {
      cistern.update(dt);
    }

    const deliveries = this.#waterManager.update(
      dt,
      this.#pumps,
      this.#cisterns,
      windState,
      { basins: this.#basins }
    );

    const prevCompleted = this.#objective.isCompleted;
    const completed = this.#objective.syncFromCisterns(
      this.#optics.getPrisms()
    );

    if (deliveries.length > 0) {
      const progress = this.#objective.getProgress();
      const last = deliveries[deliveries.length - 1];
      const cistern = this.getCistern(last.cisternId);
      this.#interactionStatus = `Delivered to ${cistern?.name ?? last.cisternId} (${progress.delivered}/${progress.required})`;
      this.#audio.playSfx('waterDelivery');
      if (cistern) {
        this.#effects.emitWaterSplash(
          cistern.x + cistern.width / 2,
          cistern.y + 4,
          10
        );
      }
    }

    if (completed && !prevCompleted) {
      this.#stopHoldRotation();
      this.#activePrismDirection = 0;
      this.#activePrismId = null;
      this.#campaign.completeLevel(this.#currentLevel);
      this.#effects.emitCelebrationBurst();
      if (this.#currentLevel === TOTAL_LEVELS) {
        this.#audio.playSfx('campaignComplete');
        this.setState(GAME_STATES.CAMPAIGN_COMPLETE);
      } else {
        this.#audio.playSfx('levelComplete');
        this.setState(GAME_STATES.LEVEL_COMPLETE);
      }
    }
  }
}
