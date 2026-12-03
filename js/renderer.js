import {
  CAMPAIGN_LAYOUT,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FONTS,
  GAME_IDENTITY,
  GAME_STATES,
  INTERACTION_STATES,
  MENU_LAYOUT,
  PALETTE,
  WATER_DEFAULTS,
  WATER_PARCEL_STATES,
  WIND_PHASES,
} from './config.js';
import { getCampaignCardRect } from './campaignManager.js';
import { EnvironmentRenderer } from './environment.js';
import { HudRenderer } from './hud.js';
import { getPumpTransportGeometry } from './waterManager.js';

/**
 * Coordinates all Canvas 2D rendering while preserving the 1000x600 logical space.
 */
export class Renderer {
  #canvas;
  #ctx;
  #environment;
  #hud;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    this.#environment = new EnvironmentRenderer();
    this.#hud = new HudRenderer();
    this.syncLogicalResolution();
  }

  syncLogicalResolution() {
    if (this.#canvas.width !== CANVAS_WIDTH) {
      this.#canvas.width = CANVAS_WIDTH;
    }
    if (this.#canvas.height !== CANVAS_HEIGHT) {
      this.#canvas.height = CANVAS_HEIGHT;
    }
  }

  handleResize() {
    this.syncLogicalResolution();
  }

  render(game) {
    const ctx = this.#ctx;
    if (!ctx) {
      return;
    }

    this.#updateCursor(game);
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const ambientPhase =
      game.state === GAME_STATES.MENU ||
      game.state === GAME_STATES.CAMPAIGN_SELECT
        ? game.menuTime
        : game.playTime;
    const isMenuLike =
      game.state === GAME_STATES.MENU ||
      game.state === GAME_STATES.CAMPAIGN_SELECT;

    this.#environment.render(ctx, ambientPhase, {
      showPlayfieldGuide: !isMenuLike,
      reducedMotion: Boolean(game.reducedMotion),
    });

    if (game.state === GAME_STATES.MENU) {
      this.#drawMenuScreen(ctx, game);
      return;
    }

    if (game.state === GAME_STATES.CAMPAIGN_SELECT) {
      this.#drawCampaignSelectScreen(ctx, game);
      return;
    }

    this.#drawPlayingPlaceholder(ctx, game);

    if (game.showControlGuide && game.state === GAME_STATES.PLAYING) {
      this.#drawControlGuideModal(ctx);
      return;
    }

    if (game.state === GAME_STATES.PAUSED) {
      this.#drawOverlayModal(
        ctx,
        'PAUSED',
        'Machinery and wind hazards halted.',
        'P / Esc: Resume   •   R: Restart   •   L: Campaign   •   M: Menu'
      );
    } else if (game.state === GAME_STATES.LEVEL_COMPLETE) {
      const progress = game.objective?.getProgress?.();
      const summary = progress
        ? `Delivered ${progress.delivered} / ${progress.required} water parcels into the upper cisterns.`
        : 'All required water parcels delivered.';
      const hasNext = game.campaign?.hasNextLevel?.(game.currentLevel);
      const footer = hasNext
        ? 'N / Enter: Next Level   •   R: Replay   •   L: Campaign   •   M: Menu'
        : 'R: Replay   •   L: Campaign   •   M: Menu';
      this.#drawOverlayModal(ctx, 'OBJECTIVE COMPLETE', summary, footer);
    } else if (game.state === GAME_STATES.CAMPAIGN_COMPLETE) {
      this.#drawOverlayModal(
        ctx,
        'CAMPAIGN COMPLETE',
        'All 10 coastal lighthouses restored and cisterns filled!',
        'R: Replay Level 10   •   L / Enter: Campaign   •   M: Menu'
      );
    } else if (game.state === GAME_STATES.GAME_OVER) {
      this.#drawOverlayModal(
        ctx,
        'BEACON EXTINGUISHED',
        'Optical and pumping systems offline.',
        'R: Retry   •   L: Campaign   •   M: Menu'
      );
    }
  }

  #updateCursor(game) {
    if (!this.#canvas || !this.#canvas.style) {
      return;
    }
    const menuHover = game.state === GAME_STATES.MENU && game.isStartHovered;
    const campaignHover =
      game.state === GAME_STATES.CAMPAIGN_SELECT &&
      Boolean(game.campaignUi?.hoveredTarget);
    if (game.state === GAME_STATES.PLAYING) {
      if (game.draggedTokenId) {
        this.#canvas.style.cursor = 'grabbing';
        return;
      }
      if (game.hoveredTokenId) {
        this.#canvas.style.cursor = 'grab';
        return;
      }
    }
    const playHover =
      game.state === GAME_STATES.PLAYING &&
      (game.interaction?.hoveredId !== null ||
        game.hoveredCrank !== null ||
        game.hoveredHudButton !== null);
    this.#canvas.style.cursor =
      menuHover || campaignHover || playHover ? 'pointer' : 'default';
  }

  #drawMenuScreen(ctx, game) {
    // Center emblem: stylized Fresnel lens rings
    const cx = CANVAS_WIDTH / 2;
    const cy = 162;

    ctx.save();
    ctx.strokeStyle = 'rgba(232, 193, 116, 0.35)';
    ctx.lineWidth = 1.5;
    for (const radius of [34, 48, 62]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = PALETTE.beaconGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.beaconCore;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.brassMid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 78, cy);
    ctx.lineTo(cx - 22, cy);
    ctx.moveTo(cx + 22, cy);
    ctx.lineTo(cx + 78, cy);
    ctx.stroke();
    ctx.restore();

    // Title & Subtitle
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold 56px ${FONTS.display}`;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillText(GAME_IDENTITY.TITLE, cx + 2, 258);

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(GAME_IDENTITY.TITLE, cx, 256);

    ctx.font = `italic 22px ${FONTS.display}`;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fillText(GAME_IDENTITY.SUBTITLE, cx, 310);

    // START GAME button
    const btn = MENU_LAYOUT.startButton;
    const hovered = game.isStartHovered;

    ctx.fillStyle = hovered ? '#215d68' : '#143c47';
    ctx.strokeStyle = hovered ? PALETTE.brassBright : PALETTE.brassMid;
    ctx.lineWidth = hovered ? 2.5 : 2;

    this.#roundRect(ctx, btn.x, btn.y, btn.width, btn.height, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = `bold 18px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(
      GAME_IDENTITY.START_BUTTON_LABEL,
      btn.x + btn.width / 2,
      btn.y + btn.height / 2 + 1
    );

    // Subtle control hint
    ctx.font = `13px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(
      'Click START GAME or press Enter / Space to begin',
      cx,
      462
    );
  }

  #drawCampaignSelectScreen(ctx, game) {
    const campaign = game.campaign;
    const ui = game.campaignUi ?? {
      cursorLevel: 1,
      hoveredTarget: null,
      feedback: 'Select an unlocked lighthouse level to begin.',
    };
    const summaries = campaign?.getLevelSummaries?.() ?? [];
    const completedCount = campaign?.completedCount ?? 0;

    // Dimmed backdrop panel for readability
    ctx.save();
    ctx.fillStyle = 'rgba(5, 16, 26, 0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Header
    const backBtn = CAMPAIGN_LAYOUT.backButton;
    const backHovered = ui.hoveredTarget === 'back';
    ctx.fillStyle = backHovered ? '#215d68' : '#123440';
    ctx.strokeStyle = backHovered ? PALETTE.brassBright : PALETTE.brassMid;
    ctx.lineWidth = 1.5;
    this.#roundRect(ctx, backBtn.x, backBtn.y, backBtn.width, backBtn.height, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 12px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(
      '← MENU',
      backBtn.x + backBtn.width / 2,
      backBtn.y + backBtn.height / 2 + 0.5
    );

    ctx.font = `bold 24px ${FONTS.display}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText('CAMPAIGN — TEN LIGHTHOUSES', CANVAS_WIDTH / 2, 34);

    ctx.font = `bold 12px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${completedCount} / ${summaries.length || 10} COMPLETED`,
      CANVAS_WIDTH - 36,
      36
    );

    // 10 Level Cards (5x2 grid)
    summaries.forEach((lvl, index) => {
      const rect = getCampaignCardRect(index);
      const isCursor = ui.cursorLevel === lvl.number;
      const isHovered = ui.hoveredTarget === `level-${lvl.number}`;
      const isLocked = !lvl.unlocked;
      const isCompleted = lvl.completed;

      ctx.save();
      if (isLocked) {
        ctx.fillStyle = 'rgba(8, 19, 29, 0.72)';
        ctx.strokeStyle = isCursor
          ? 'rgba(232, 193, 116, 0.55)'
          : 'rgba(120, 148, 160, 0.35)';
        ctx.setLineDash([4, 4]);
      } else if (isCompleted) {
        ctx.fillStyle = isHovered
          ? 'rgba(26, 77, 88, 0.94)'
          : 'rgba(16, 54, 64, 0.9)';
        ctx.strokeStyle =
          isCursor || isHovered ? PALETTE.brassBright : '#6ee7f5';
      } else {
        ctx.fillStyle = isHovered
          ? 'rgba(28, 76, 86, 0.94)'
          : PALETTE.panelBg;
        ctx.strokeStyle =
          isCursor || isHovered ? PALETTE.brassBright : PALETTE.brassMid;
      }

      ctx.lineWidth = isCursor ? 2.5 : 1.5;
      this.#roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 6);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Level number & status pill
      ctx.textAlign = 'left';
      ctx.font = `bold 16px ${FONTS.mono}`;
      ctx.fillStyle = isLocked
        ? PALETTE.textMuted
        : isCompleted
          ? '#8ae4f2'
          : PALETTE.brassBright;
      ctx.fillText(String(lvl.number).padStart(2, '0'), rect.x + 12, rect.y + 22);

      ctx.textAlign = 'right';
      ctx.font = `bold 10px ${FONTS.mono}`;
      ctx.fillStyle = isLocked
        ? PALETTE.textMuted
        : isCompleted
          ? '#8ae4f2'
          : PALETTE.brassBright;
      const badge = isLocked
        ? 'LOCKED'
        : isCompleted
          ? '✓ DONE'
          : 'OPEN';
      ctx.fillText(badge, rect.x + rect.width - 10, rect.y + 22);

      // Level name
      ctx.textAlign = 'left';
      ctx.font = `bold 13px ${FONTS.ui}`;
      ctx.fillStyle = isLocked ? PALETTE.textMuted : PALETTE.textPrimary;
      this.#drawWrappedText(
        ctx,
        lvl.name,
        rect.x + 12,
        rect.y + 48,
        rect.width - 24,
        16,
        2
      );

      // Difficulty
      ctx.font = `11px ${FONTS.mono}`;
      ctx.fillStyle = isLocked ? PALETTE.textMuted : PALETTE.brassBright;
      ctx.fillText(lvl.difficulty, rect.x + 12, rect.y + 92);

      // Short description
      ctx.font = `11.5px ${FONTS.ui}`;
      ctx.fillStyle = isLocked ? 'rgba(120, 148, 160, 0.7)' : PALETTE.textSecondary;
      this.#drawWrappedText(
        ctx,
        lvl.description,
        rect.x + 12,
        rect.y + 116,
        rect.width - 24,
        15,
        4
      );

      ctx.restore();
    });

    // Bottom footer bar & PLAY LEVEL button
    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    this.#roundRect(ctx, 46, 526, 732, 54, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `12.5px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(ui.feedback, 62, 545);

    ctx.font = `11px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(
      'Arrows: Navigate   •   Enter / Space: Start Level   •   Esc / M: Menu',
      62,
      566
    );

    const playBtn = CAMPAIGN_LAYOUT.playButton;
    const cursorSummary = summaries[ui.cursorLevel - 1];
    const canPlay = Boolean(cursorSummary?.unlocked);
    const playHovered = ui.hoveredTarget === 'play';

    ctx.fillStyle = !canPlay
      ? 'rgba(12, 27, 38, 0.7)'
      : playHovered
        ? '#215d68'
        : '#143c47';
    ctx.strokeStyle = !canPlay
      ? 'rgba(120, 148, 160, 0.4)'
      : playHovered
        ? PALETTE.brassBright
        : PALETTE.brassMid;
    ctx.lineWidth = playHovered ? 2.5 : 2;
    this.#roundRect(ctx, playBtn.x, playBtn.y, playBtn.width, playBtn.height, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `bold 13.5px ${FONTS.ui}`;
    ctx.fillStyle = canPlay ? PALETTE.textPrimary : PALETTE.textMuted;
    ctx.fillText(
      canPlay ? 'PLAY LEVEL' : 'LOCKED',
      playBtn.x + playBtn.width / 2,
      playBtn.y + playBtn.height / 2 + 0.5
    );

    ctx.restore();
  }

  #drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text).split(' ');
    let line = '';
    let lineIndex = 0;

    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        if (lineIndex >= maxLines - 1) {
          ctx.fillText(`${line}…`, x, y + lineIndex * lineHeight);
          return;
        }
        ctx.fillText(line, x, y + lineIndex * lineHeight);
        line = words[i];
        lineIndex += 1;
      } else {
        line = testLine;
      }
    }
    if (line && lineIndex < maxLines) {
      ctx.fillText(line, x, y + lineIndex * lineHeight);
    }
  }

  #drawPlayingPlaceholder(ctx, game) {
    this.#drawOpticalBeam(ctx, game.optics);
    this.#drawOpticalReceivers(ctx, game);
    this.#drawWindStreaks(ctx, game.windManager?.getState?.(), game.playTime);
    this.#drawLedgesAndTokens(ctx, game.tokenManager, game);
    this.#drawPressureSwitches(ctx, game);
    this.#drawPumpWaterPorts(ctx, game.pumps ?? []);
    this.#drawIntermediateBasins(ctx, game.basins ?? [], game.pumps ?? []);
    this.#drawCisterns(ctx, game.cisterns ?? []);
    this.#drawScrewPumps(ctx, game);
    this.#drawWaterParcels(ctx, game.waterManager?.getParcels?.() ?? []);
    this.#drawPrisms(ctx, game);
    game.effects?.render?.(ctx);
    this.#hud.render(ctx, game);
  }

  #drawOpticalBeam(ctx, optics) {
    if (!optics) {
      return;
    }

    const segments = optics.getSegments();
    const hitPoints = optics.getHitPoints();

    ctx.save();
    ctx.lineCap = 'round';

    for (const seg of segments) {
      const isPrimary = seg.bounceIndex === 0;
      const outerColor = isPrimary
        ? 'rgba(255, 228, 145, 0.26)'
        : 'rgba(110, 231, 245, 0.28)';
      const coreColor = isPrimary
        ? 'rgba(255, 246, 210, 0.82)'
        : 'rgba(196, 250, 255, 0.88)';

      // Outer atmospheric beam glow
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = isPrimary ? 14 : 12;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Inner optical core
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = isPrimary ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }

    // Beam impact / refraction points
    for (const pt of hitPoints) {
      ctx.fillStyle = 'rgba(255, 245, 200, 0.45)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.beaconCore;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  #drawOpticalReceivers(ctx, game) {
    const receivers = game.receivers ?? [];
    if (receivers.length === 0) {
      return;
    }

    for (const receiver of receivers) {
      const st = receiver.getState();
      ctx.save();

      // Conduit lines to linked mechanisms
      for (const link of st.mechanismLinks) {
        const target =
          link.targetType === 'screwPump'
            ? game.getPump?.(link.targetId)
            : link.targetType === 'intermediateBasin'
              ? game.getBasin?.(link.targetId)
              : game.getCistern?.(link.targetId);
        if (!target) {
          continue;
        }
        const tx = target.x + (target.width ? target.width / 2 : 0);
        const ty = target.y + (target.height ? target.height / 2 : 0);

        ctx.save();
        ctx.setLineDash(st.activated ? [] : [5, 5]);
        ctx.strokeStyle = st.activated
          ? 'rgba(110, 231, 245, 0.72)'
          : 'rgba(181, 132, 56, 0.35)';
        ctx.lineWidth = st.activated ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }

      if (!st.enabled) {
        ctx.globalAlpha = 0.45;
      }

      // Receiver outer dish
      ctx.fillStyle = st.activated
        ? 'rgba(20, 74, 88, 0.92)'
        : 'rgba(8, 23, 34, 0.88)';
      ctx.strokeStyle = st.activated ? '#8ae4f2' : PALETTE.brassMid;
      ctx.lineWidth = st.activated ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner crystal core
      ctx.fillStyle = st.activated ? PALETTE.beaconCore : 'rgba(120, 148, 160, 0.45)';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Beam contact flare
      if (st.activated && st.hitPoint) {
        ctx.fillStyle = 'rgba(196, 250, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(st.hitPoint.x, st.hitPoint.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 10px ${FONTS.mono}`;
      ctx.fillStyle = st.activated ? '#8ae4f2' : PALETTE.textSecondary;
      ctx.fillText(
        !st.enabled ? 'OFF' : st.activated ? `${st.label} • ON` : st.label,
        st.x,
        st.y + st.radius + 12
      );

      ctx.restore();
    }
  }

  #drawPrisms(ctx, game) {
    const prisms = game.prisms ?? [];
    const hoveredCrank = game.hoveredCrank;

    for (const prism of prisms) {
      const interactionState =
        game.interaction?.getObjectState(prism.id) ?? INTERACTION_STATES.NORMAL;
      this.#drawPrismAssembly(ctx, prism, interactionState, hoveredCrank);
    }
  }

  #drawPrismAssembly(ctx, prism, interactionState, hoveredCrank) {
    const isSelected = interactionState === INTERACTION_STATES.SELECTED;
    const isHovered = interactionState === INTERACTION_STATES.HOVERED;
    const isDisabled = interactionState === INTERACTION_STATES.DISABLED;

    ctx.save();
    ctx.translate(prism.x, prism.y);

    if (isDisabled) {
      ctx.globalAlpha = 0.5;
    }

    // Selection / hover ring
    if (isSelected || isHovered) {
      ctx.save();
      ctx.strokeStyle = isSelected ? PALETTE.brassBright : PALETTE.seaFoam;
      ctx.lineWidth = isSelected ? 2 : 1.5;
      ctx.setLineDash(isSelected ? [] : [5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, prism.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Brass mounting bezel
    ctx.fillStyle = prism.isHit
      ? 'rgba(20, 62, 74, 0.88)'
      : 'rgba(8, 23, 34, 0.84)';
    ctx.strokeStyle = isSelected
      ? PALETTE.brassBright
      : isHovered
        ? PALETTE.seaFoam
        : PALETTE.brassMid;
    ctx.lineWidth = isSelected ? 2.5 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, prism.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotated crystal prism & orientation pointer
    ctx.save();
    ctx.rotate(prism.angle);

    const r = prism.radius - 6;
    ctx.fillStyle = prism.isHit
      ? 'rgba(130, 235, 245, 0.36)'
      : 'rgba(121, 178, 184, 0.2)';
    ctx.strokeStyle = prism.isHit ? '#c4faff' : PALETTE.seaFoam;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(-r * 0.65, -r * 0.78);
    ctx.lineTo(-r * 0.65, r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Orientation emitter notch
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r + 4, 0);
    ctx.stroke();

    ctx.fillStyle = prism.isHit ? PALETTE.beaconCore : PALETTE.brassBright;
    ctx.beginPath();
    ctx.arc(r + 3, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();

    // Label and angle readout above prism
    const deg = Math.round((prism.angle * 180) / Math.PI);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 12px ${FONTS.ui}`;
    ctx.fillStyle = isSelected ? PALETTE.brassBright : PALETTE.textPrimary;
    ctx.fillText(prism.label, prism.x, prism.y - prism.radius - 26);

    ctx.font = `11px ${FONTS.mono}`;
    ctx.fillStyle = prism.isHit ? '#8ae4f2' : PALETTE.textSecondary;
    ctx.fillText(
      `${deg}°${prism.isHit ? ' • LIT' : ''}`,
      prism.x,
      prism.y - prism.radius - 13
    );
    ctx.restore();

    // Mouse crank buttons below prism
    const zones = prism.getControlZones();
    this.#drawCrankButton(
      ctx,
      zones.ccw,
      '↺ Q',
      prism.enabled,
      hoveredCrank?.targetId === prism.id && hoveredCrank?.direction === -1,
      false
    );
    this.#drawCrankButton(
      ctx,
      zones.cw,
      'E ↻',
      prism.enabled,
      hoveredCrank?.targetId === prism.id && hoveredCrank?.direction === 1,
      false
    );
  }

  #drawScrewPumps(ctx, game) {
    const pumps = game.pumps ?? [];
    const hoveredCrank = game.hoveredCrank;

    for (const pump of pumps) {
      const interactionState =
        game.interaction?.getObjectState(pump.id) ?? INTERACTION_STATES.NORMAL;
      this.#drawScrewPumpAssembly(ctx, pump, interactionState, hoveredCrank);
    }
  }

  #drawScrewPumpAssembly(ctx, pump, interactionState, hoveredCrank) {
    const bounds = pump.getBounds();
    const isSelected = interactionState === INTERACTION_STATES.SELECTED;
    const isHovered = interactionState === INTERACTION_STATES.HOVERED;
    const isDisabled = interactionState === INTERACTION_STATES.DISABLED;

    // Selection / hover halo frame around pump bounds
    if (isSelected || isHovered) {
      ctx.save();
      ctx.strokeStyle = isSelected ? PALETTE.brassBright : PALETTE.seaFoam;
      ctx.lineWidth = isSelected ? 2 : 1.5;
      ctx.setLineDash(isSelected ? [] : [6, 4]);
      this.#roundRect(ctx, bounds.x, bounds.y, bounds.width, bounds.height, 8);
      ctx.stroke();
      ctx.restore();
    }

    // Main rotated screw-pump body
    const halfL = pump.length / 2;
    const r = pump.radius;
    const casingW = pump.length;
    const casingH = r * 2;

    ctx.save();
    ctx.translate(pump.x, pump.y);
    ctx.rotate(pump.tiltAngle);

    if (isDisabled) {
      ctx.globalAlpha = 0.52;
    }

    // Outer protective trough / casing
    ctx.fillStyle = '#0a1e2b';
    ctx.strokeStyle = isSelected
      ? PALETTE.brassBright
      : isHovered
        ? PALETTE.seaFoam
        : PALETTE.brassMid;
    ctx.lineWidth = isSelected ? 2.5 : 2;
    this.#roundRect(ctx, -halfL, -r, casingW, casingH, 6);
    ctx.fill();
    ctx.stroke();

    // Clipped helical screw flights rotating around central shaft
    ctx.save();
    this.#roundRect(ctx, -halfL + 4, -r + 3, casingW - 8, casingH - 6, 4);
    ctx.clip();

    const pitch = 30;
    const phaseShift = (pump.angle / (Math.PI * 2)) * pitch;

    // Back-side darker flights
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 6;
    for (let x = -halfL - pitch; x <= halfL + pitch * 2; x += pitch) {
      const fx = x + phaseShift;
      ctx.beginPath();
      ctx.moveTo(fx - 7, r - 4);
      ctx.lineTo(fx + 7, -r + 4);
      ctx.stroke();
    }

    // Central rotating shaft
    ctx.fillStyle = PALETTE.brassMid;
    ctx.fillRect(-halfL, -4.5, casingW, 9);
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fillRect(-halfL, -2, casingW, 2.5);

    // Front-side bright copper/brass flights
    ctx.strokeStyle = isSelected ? PALETTE.brassBright : PALETTE.copperBright;
    ctx.lineWidth = 5.5;
    for (let x = -halfL - pitch; x <= halfL + pitch * 2; x += pitch) {
      const fx = x + phaseShift;
      ctx.beginPath();
      ctx.moveTo(fx - 7, -r + 4);
      ctx.lineTo(fx + 7, r - 4);
      ctx.stroke();
    }
    ctx.restore();

    // Supporting end bearings with rivets
    for (const endX of [-halfL - 2, halfL - 10]) {
      ctx.fillStyle = PALETTE.copper;
      ctx.strokeStyle = PALETTE.brassDark;
      ctx.lineWidth = 1.5;
      this.#roundRect(ctx, endX, -r - 3, 12, casingH + 6, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(endX + 6, -r + 5, 1.8, 0, Math.PI * 2);
      ctx.arc(endX + 6, r - 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotating input crank wheel at the drive end
    const wheelX = halfL + 16;
    const wheelR = 14;
    ctx.save();
    ctx.translate(wheelX, 0);
    ctx.rotate(pump.angle);

    ctx.strokeStyle = isSelected ? PALETTE.brassBright : PALETTE.brassMid;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-wheelR, 0);
    ctx.lineTo(wheelR, 0);
    ctx.moveTo(0, -wheelR);
    ctx.lineTo(0, wheelR);
    ctx.stroke();

    ctx.fillStyle = PALETTE.copperBright;
    ctx.beginPath();
    ctx.arc(wheelR - 2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Pump label & mechanical status header above bounds
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 13px ${FONTS.ui}`;
    ctx.fillStyle = isSelected
      ? PALETTE.brassBright
      : isDisabled
        ? PALETTE.textMuted
        : PALETTE.textPrimary;
    ctx.fillText(pump.label, pump.x, bounds.y - 24);

    const dirLabel = pump.isRotating
      ? pump.direction === 1
        ? 'CW ↻'
        : 'CCW ↺'
      : isDisabled
        ? 'LOCKED • NEEDS SIGNAL'
        : isSelected
          ? 'SELECTED • IDLE'
          : 'IDLE';
    ctx.font = `11.5px ${FONTS.mono}`;
    ctx.fillStyle = pump.isRotating
      ? PALETTE.seaFoam
      : isSelected
        ? PALETTE.brassBright
        : PALETTE.textSecondary;
    ctx.fillText(dirLabel, pump.x, bounds.y - 9);
    ctx.restore();

    // Dedicated mouse crank buttons (CCW / CW) below bounds
    const zones = pump.getControlZones();
    this.#drawCrankButton(
      ctx,
      zones.ccw,
      '↺ CCW',
      pump.enabled,
      hoveredCrank?.targetId === pump.id && hoveredCrank?.direction === -1,
      pump.isRotating && pump.direction === -1
    );
    this.#drawCrankButton(
      ctx,
      zones.cw,
      'CW ↻',
      pump.enabled,
      hoveredCrank?.targetId === pump.id && hoveredCrank?.direction === 1,
      pump.isRotating && pump.direction === 1
    );
  }

  #drawPumpWaterPorts(ctx, pumps) {
    for (const pump of pumps) {
      const geom = getPumpTransportGeometry(pump);
      ctx.save();

      // Lower intake basin ring
      ctx.fillStyle = 'rgba(20, 96, 122, 0.25)';
      ctx.strokeStyle = 'rgba(110, 231, 245, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(
        geom.intakeX,
        geom.intakeY,
        WATER_DEFAULTS.intakeCaptureRadius,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();

      // Upper discharge spout ring
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(181, 132, 56, 0.22)';
      ctx.strokeStyle = 'rgba(232, 193, 116, 0.45)';
      ctx.beginPath();
      ctx.arc(geom.exitX, geom.exitY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  #drawWaterParcels(ctx, parcels) {
    for (const parcel of parcels) {
      if (!parcel.active) {
        continue;
      }

      const isMoving =
        parcel.movementState === WATER_PARCEL_STATES.TRANSPORTING ||
        parcel.movementState === WATER_PARCEL_STATES.CAPTURED;
      const isDischarged =
        parcel.movementState === WATER_PARCEL_STATES.DISCHARGED;

      ctx.save();

      // Subtle motion tail when actively transported
      if (isMoving && (parcel.vx !== 0 || parcel.vy !== 0)) {
        const speed = Math.hypot(parcel.vx, parcel.vy) || 1;
        const tx = parcel.x - (parcel.vx / speed) * 14;
        const ty = parcel.y - (parcel.vy / speed) * 14;
        ctx.strokeStyle = 'rgba(110, 231, 245, 0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(parcel.x, parcel.y);
        ctx.stroke();
      }

      // Outer glow when captured/transporting
      if (isMoving) {
        ctx.fillStyle = 'rgba(110, 231, 245, 0.24)';
        ctx.beginPath();
        ctx.arc(parcel.x, parcel.y, parcel.radius + 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parcel body
      ctx.fillStyle = isMoving
        ? '#38cbe8'
        : isDischarged
          ? '#6ee7f5'
          : '#2494b5';
      ctx.strokeStyle = isMoving ? '#d8fbff' : '#8ae4f2';
      ctx.lineWidth = isMoving ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(parcel.x, parcel.y, parcel.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Specular droplet highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(
        parcel.x - parcel.radius * 0.32,
        parcel.y - parcel.radius * 0.32,
        Math.max(1.8, parcel.radius * 0.28),
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.restore();
    }
  }

  #drawCrankButton(ctx, rect, label, enabled, hovered, active) {
    ctx.save();
    if (!enabled) {
      ctx.globalAlpha = 0.45;
    }
    ctx.fillStyle = active
      ? '#215d68'
      : hovered
        ? '#1a4d58'
        : 'rgba(8, 23, 34, 0.88)';
    ctx.strokeStyle = active || hovered ? PALETTE.brassBright : PALETTE.brassMid;
    ctx.lineWidth = active || hovered ? 2 : 1.5;

    this.#roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 11.5px ${FONTS.ui}`;
    ctx.fillStyle = active ? PALETTE.beaconCore : PALETTE.textPrimary;
    ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 0.5);
    ctx.restore();
  }

  #drawIntermediateBasins(ctx, basins, pumps) {
    if (!basins || basins.length === 0) {
      return;
    }

    for (const basin of basins) {
      const st = basin.getState();
      const { x, y, width, height, fillRatio, isEmpty, isFull, enabled, flashTimer } = st;
      const flashing = flashTimer > 0;

      ctx.save();
      if (!enabled) {
        ctx.globalAlpha = 0.5;
      }

      // Link indicator to any connected downstream pump intake
      for (const pump of pumps) {
        const geom = getPumpTransportGeometry(pump);
        if (basin.isPumpConnected(geom)) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(110, 231, 245, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + width, y + height / 2);
          ctx.lineTo(geom.intakeX, geom.intakeY);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Top receiving mouth
      const inlet = basin.getIntakeRegion();
      ctx.strokeStyle = flashing ? '#d8fbff' : 'rgba(110, 231, 245, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(inlet.x, y - 6);
      ctx.lineTo(x + 3, y + 2);
      ctx.lineTo(x + width - 3, y + 2);
      ctx.lineTo(inlet.x + inlet.width, y - 6);
      ctx.stroke();

      // Basin tank body
      ctx.fillStyle = 'rgba(8, 26, 38, 0.9)';
      this.#roundRect(ctx, x, y, width, height, 5);
      ctx.fill();

      // Rising water fill level
      if (fillRatio > 0) {
        ctx.save();
        this.#roundRect(ctx, x + 3, y + 3, width - 6, height - 6, 3);
        ctx.clip();
        const waterH = (height - 6) * fillRatio;
        const waterY = y + height - 3 - waterH;
        ctx.fillStyle = flashing ? '#38cbe8' : '#1b7a96';
        ctx.fillRect(x + 3, waterY, width - 6, waterH);
        ctx.fillStyle = 'rgba(196, 250, 255, 0.5)';
        ctx.fillRect(x + 3, waterY, width - 6, 2.5);
        ctx.restore();
      }

      // Outer border
      ctx.strokeStyle = flashing
        ? '#8ae4f2'
        : isFull
          ? PALETTE.brassBright
          : PALETTE.brassMid;
      ctx.lineWidth = flashing || isFull ? 2 : 1.5;
      this.#roundRect(ctx, x, y, width, height, 5);
      ctx.stroke();

      // Capacity text & status
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 12px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(`${st.storedCount}/${st.capacity}`, x + width / 2, y + height / 2);

      const statusTag = !enabled
        ? 'DISABLED'
        : isFull
          ? 'FULL'
          : isEmpty
            ? 'EMPTY'
            : 'BASIN';
      ctx.font = `10px ${FONTS.mono}`;
      ctx.fillStyle = isFull ? PALETTE.brassBright : PALETTE.textSecondary;
      ctx.fillText(statusTag, x + width / 2, y + height + 11);

      ctx.restore();
    }
  }

  #drawCisterns(ctx, cisterns) {
    for (const cistern of cisterns) {
      const state = cistern.getState();
      const { x, y, width, height, fillRatio, isFull, deliveryFlashTimer } = state;
      const flashing = deliveryFlashTimer > 0;

      ctx.save();

      // Receiving inlet funnel at top mouth
      const inlet = cistern.getIntakeRegion();
      ctx.fillStyle = flashing
        ? 'rgba(110, 231, 245, 0.28)'
        : 'rgba(20, 96, 122, 0.2)';
      ctx.strokeStyle = isFull
        ? PALETTE.brassBright
        : flashing
          ? '#d8fbff'
          : 'rgba(110, 231, 245, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(inlet.x, y - 6);
      ctx.lineTo(x + 4, y + 2);
      ctx.lineTo(x + width - 4, y + 2);
      ctx.lineTo(inlet.x + inlet.width, y - 6);
      ctx.stroke();

      // Cistern tank body
      ctx.fillStyle = 'rgba(8, 23, 34, 0.88)';
      ctx.strokeStyle = flashing
        ? '#8ae4f2'
        : isFull
          ? PALETTE.brassBright
          : PALETTE.brassMid;
      ctx.lineWidth = flashing || isFull ? 2.5 : 2;
      this.#roundRect(ctx, x, y, width, height, 6);
      ctx.fill();

      // Clipped rising water level inside cistern
      if (fillRatio > 0) {
        ctx.save();
        this.#roundRect(ctx, x + 3, y + 3, width - 6, height - 6, 4);
        ctx.clip();

        const waterH = (height - 6) * fillRatio;
        const waterY = y + height - 3 - waterH;
        ctx.fillStyle = flashing ? '#38cbe8' : '#1f89a8';
        ctx.fillRect(x + 3, waterY, width - 6, waterH);

        ctx.fillStyle = 'rgba(196, 250, 255, 0.55)';
        ctx.fillRect(x + 3, waterY, width - 6, 3);
        ctx.restore();
      }

      // Tank outer frame & brass rim
      ctx.strokeStyle = flashing
        ? '#8ae4f2'
        : isFull
          ? PALETTE.brassBright
          : PALETTE.brassMid;
      ctx.lineWidth = flashing || isFull ? 2.5 : 2;
      this.#roundRect(ctx, x, y, width, height, 6);
      ctx.stroke();

      // Capacity counter inside tank
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 13px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(
        `${state.storedCount}/${state.capacity}`,
        x + width / 2,
        y + height / 2
      );

      // Name & status below tank
      ctx.font = `bold 11.5px ${FONTS.ui}`;
      ctx.fillStyle = isFull ? PALETTE.brassBright : PALETTE.textSecondary;
      ctx.fillText(
        isFull ? `${state.name} • FULL` : state.name,
        x + width / 2,
        y + height + 14
      );

      ctx.restore();
    }
  }

  #drawWindStreaks(ctx, windState, playTime) {
    if (!windState || windState.phase === WIND_PHASES.CALM) {
      return;
    }

    const isWarning = windState.phase === WIND_PHASES.WARNING;
    const alpha = isWarning
      ? 0.14 + 0.1 * Math.sin(playTime * 10)
      : 0.18 + 0.28 * windState.normalizedIntensity;

    ctx.save();
    ctx.strokeStyle = isWarning
      ? `rgba(245, 196, 105, ${alpha.toFixed(3)})`
      : `rgba(138, 228, 242, ${alpha.toFixed(3)})`;
    ctx.lineWidth = isWarning ? 1.2 : 1.8;

    const speed = isWarning ? 90 : 280;
    const dir = windState.direction;
    for (let i = 0; i < 6; i++) {
      const y = 86 + i * 42;
      const baseX = ((playTime * speed * dir + i * 130) % 720 + 720) % 720;
      const x = 250 + baseX;
      const len = isWarning ? 26 : 52;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * dir, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawLedgesAndTokens(ctx, tokenManager, game = null) {
    if (!tokenManager) {
      return;
    }

    // Draw platforms / ledges
    for (const ledge of tokenManager.getLedges()) {
      ctx.save();
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.strokeStyle = PALETTE.brassMid;
      ctx.lineWidth = 1.5;
      this.#roundRect(ctx, ledge.x, ledge.y, ledge.width, ledge.height, 3);
      ctx.fill();
      ctx.stroke();

      // Raised brass end-stops on guarded ledges
      ctx.fillStyle = PALETTE.brassBright;
      if (ledge.guardLeft) {
        ctx.fillRect(ledge.x, ledge.y - 10, 5, 12);
      }
      if (ledge.guardRight) {
        ctx.fillRect(ledge.x + ledge.width - 5, ledge.y - 10, 5, 12);
      }

      ctx.textAlign = 'center';
      ctx.font = `10px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.fillText(
        ledge.guardLeft || ledge.guardRight ? 'GUARDED' : 'UNGUARDED',
        ledge.x + ledge.width / 2,
        ledge.y + ledge.height + 10
      );
      ctx.restore();
    }

    // Draw tokens
    for (const token of tokenManager.getTokens()) {
      const st = token.getState();
      ctx.save();

      if (!st.active) {
        // Respawn ghost indicator at spawn position
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(232, 193, 116, 0.5)';
        ctx.lineWidth = 1.5;
        this.#roundRect(ctx, st.spawnX, st.spawnY, st.width, st.height, 4);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `10px ${FONTS.mono}`;
        ctx.fillStyle = PALETTE.brassBright;
        ctx.fillText(
          `${st.respawnTimer.toFixed(1)}s`,
          st.spawnX + st.width / 2,
          st.spawnY + st.height / 2
        );
        ctx.restore();
        continue;
      }

      // Sliding motion trail
      if (st.sliding) {
        ctx.strokeStyle = 'rgba(138, 228, 242, 0.45)';
        ctx.lineWidth = 2.5;
        const tailX = st.x + st.width / 2 - Math.sign(st.vx) * 18;
        ctx.beginPath();
        ctx.moveTo(tailX, st.y + st.height / 2);
        ctx.lineTo(st.x + st.width / 2, st.y + st.height / 2);
        ctx.stroke();
      }

      ctx.fillStyle = st.dragging
        ? '#2d7a8a'
        : st.falling
          ? PALETTE.copperBright
          : st.sliding
            ? '#2a6f7d'
            : PALETTE.copper;
      ctx.strokeStyle =
        st.dragging || game?.hoveredTokenId === st.id
          ? '#d8fbff'
          : st.falling
            ? '#ffd384'
            : st.sliding
              ? '#8ae4f2'
              : PALETTE.brassBright;
      ctx.lineWidth = st.dragging ? 2.5 : 2;
      this.#roundRect(ctx, st.x, st.y, st.width, st.height, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 11px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(st.label, st.x + st.width / 2, st.y + st.height / 2 + 0.5);
      ctx.restore();
    }
  }

  #drawPressureSwitches(ctx, game) {
    const switches = game.switches ?? [];
    if (switches.length === 0) {
      return;
    }

    for (const sw of switches) {
      const st = sw.getState();
      ctx.save();

      // Conduit lines to linked mechanisms
      for (const link of st.mechanismLinks) {
        const target =
          link.targetType === 'screwPump'
            ? game.getPump?.(link.targetId)
            : link.targetType === 'intermediateBasin'
              ? game.getBasin?.(link.targetId)
              : game.getCistern?.(link.targetId);
        if (!target) {
          continue;
        }
        const tx = target.x + (target.width ? target.width / 2 : 0);
        const ty = target.y + (target.height ? target.height / 2 : 0);

        ctx.save();
        ctx.setLineDash(st.activated ? [] : [4, 4]);
        ctx.strokeStyle = st.activated
          ? 'rgba(110, 231, 245, 0.72)'
          : 'rgba(181, 132, 56, 0.35)';
        ctx.lineWidth = st.activated ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(st.x + st.width / 2, st.y + st.height / 2);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }

      const plateOffsetY = st.activated ? 3 : 0;
      ctx.fillStyle = st.activated ? '#237c8f' : PALETTE.brassDark;
      ctx.strokeStyle = st.activated ? '#8ae4f2' : PALETTE.brassBright;
      ctx.lineWidth = st.activated ? 2 : 1.5;
      this.#roundRect(
        ctx,
        st.x,
        st.y + plateOffsetY,
        st.width,
        st.height - plateOffsetY,
        3
      );
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 9.5px ${FONTS.mono}`;
      ctx.fillStyle = st.activated ? '#d8fbff' : PALETTE.brassBright;
      ctx.fillText(
        `${st.label} ${st.appliedWeight.toFixed(1)}/${st.minimumWeight.toFixed(1)}`,
        st.x + st.width / 2,
        st.y - 8
      );

      ctx.restore();
    }
  }

  #drawOverlayModal(ctx, heading, bodyText, footerText = '') {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 12, 20, 0.68)';
    ctx.fillRect(0, 48, CANVAS_WIDTH, CANVAS_HEIGHT - 48);

    const w = 520;
    const h = 168;
    const x = (CANVAS_WIDTH - w) / 2;
    const y = (CANVAS_HEIGHT - h) / 2;

    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    this.#roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 28px ${FONTS.display}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(heading, CANVAS_WIDTH / 2, y + 48);

    ctx.font = `15px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(bodyText, CANVAS_WIDTH / 2, y + 92);

    if (footerText) {
      ctx.font = `bold 12.5px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.brassBright;
      ctx.fillText(footerText, CANVAS_WIDTH / 2, y + 132);
    }
    ctx.restore();
  }

  #drawControlGuideModal(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 12, 20, 0.78)';
    ctx.fillRect(0, 48, CANVAS_WIDTH, CANVAS_HEIGHT - 48);

    const w = 600;
    const h = 300;
    const x = (CANVAS_WIDTH - w) / 2;
    const y = (CANVAS_HEIGHT - h) / 2 + 12;

    ctx.fillStyle = 'rgba(7, 20, 32, 0.96)';
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    this.#roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 22px ${FONTS.display}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText('CONTROLS & ACCESSIBILITY GUIDE', CANVAS_WIDTH / 2, y + 34);

    const lines = [
      ['Select Pump / Prism', 'Click object or press ↑ / ↓  (C / Backspace to clear)'],
      ['Rotate Screw-Pump', 'Hold A / D or ← / →, Space to toggle, or CCW/CW buttons'],
      ['Align Beacon Prism', 'Hold Q / E (or A / D when selected) or prism buttons'],
      ['Wind & Tokens', 'Watch ⚠ GUST countdown; guarded ledges protect tokens'],
      ['Audio & System', 'V or 🔊 MUTE: Mute • R: Restart • P / Esc: Pause • H: Close'],
    ];

    let rowY = y + 84;
    for (const [label, desc] of lines) {
      ctx.textAlign = 'left';
      ctx.font = `bold 12.5px ${FONTS.mono}`;
      ctx.fillStyle = PALETTE.brassBright;
      ctx.fillText(label, x + 28, rowY);

      ctx.font = `12.5px ${FONTS.ui}`;
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(desc, x + 204, rowY);
      rowY += 36;
    }

    ctx.textAlign = 'center';
    ctx.font = `bold 12px ${FONTS.mono}`;
    ctx.fillStyle = '#8ae4f2';
    ctx.fillText('Press H, Esc, or click anywhere to close', CANVAS_WIDTH / 2, y + h - 24);
    ctx.restore();
  }

  #roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}
