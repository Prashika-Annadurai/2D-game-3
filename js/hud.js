import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FONTS,
  GAME_IDENTITY,
  GAME_STATES,
  HUD_LAYOUT,
  PALETTE,
  WIND_PHASES,
} from './config.js';

export function getContextualInstructions(state, selectionKind = 'none') {
  if (state === GAME_STATES.CAMPAIGN_SELECT) {
    return 'Arrows: Navigate • Enter/Space: Play Unlocked • Esc/M: Menu';
  }
  if (state === GAME_STATES.CAMPAIGN_COMPLETE) {
    return 'Campaign Complete — R: Replay Level 10 • L/Enter: Campaign • M: Menu';
  }
  if (state === GAME_STATES.PAUSED) {
    return 'Paused — P/Esc: Resume • R: Restart • L: Campaign • M: Menu';
  }
  if (state === GAME_STATES.LEVEL_COMPLETE) {
    return 'Level Complete — N/Enter: Next Level • R: Replay • L: Campaign • M: Menu';
  }
  if (state === GAME_STATES.GAME_OVER) {
    return 'Beacon Extinguished — R: Retry • L: Campaign • M: Menu';
  }
  if (selectionKind === 'pump') {
    return 'Pump: Hold A/D or ←/→ to rotate • Space: Toggle • ↑/↓: Switch • C: Clear';
  }
  if (selectionKind === 'prism') {
    return 'Prism: Hold Q/E or A/D to align beam • ↑/↓: Switch • C: Clear';
  }
  return 'Click a pump or prism (or ↑/↓) to select • R: Reset • P/Esc: Pause';
}

/**
 * Builds a live, zero-duplication HUD snapshot directly from Game's authoritative models.
 */
export function buildHudSnapshot(game) {
  const progress = game.objective?.getProgress?.() ?? {
    delivered: 0,
    required: 3,
    ratio: 0,
    completed: false,
    label: 'DELIVER WATER: 0 / 3',
  };

  const windState = game.windManager?.getState?.() ?? {
    phase: WIND_PHASES.CALM,
    direction: 1,
    normalizedIntensity: 0,
    timeUntilGust: 0,
  };

  const arrow = windState.direction === 1 ? '→' : '←';
  let windLabel = 'CALM';
  let windColor = PALETTE.textSecondary;
  if (windState.phase === WIND_PHASES.WARNING) {
    windLabel = `⚠ GUST ${arrow} ${windState.timeUntilGust.toFixed(1)}s`;
    windColor = '#f5c469';
  } else if (windState.phase === WIND_PHASES.GUST) {
    windLabel = `» GUST ${arrow} ACTIVE`;
    windColor = '#8ae4f2';
  }

  const selectedId = game.interaction?.selectedId ?? null;
  let selection = {
    kind: 'none',
    id: null,
    label: 'NO SELECTION',
    detail: 'Click pump/prism or ↑/↓',
  };

  if (selectedId) {
    const pump = game.getPump?.(selectedId);
    const prism = game.getPrism?.(selectedId);
    if (pump) {
      const dirText = pump.isRotating
        ? pump.direction === 1
          ? 'ROTATING CW ↻'
          : 'ROTATING CCW ↺'
        : 'IDLE';
      selection = {
        kind: 'pump',
        id: pump.id,
        label: pump.label,
        detail: `${dirText} • ${pump.speed.toFixed(1)} rad/s`,
      };
    } else if (prism) {
      const deg = Math.round((prism.angle * 180) / Math.PI);
      selection = {
        kind: 'prism',
        id: prism.id,
        label: prism.label,
        detail: `${deg}° • ${prism.isHit ? 'LIT' : 'UNLIT'}`,
      };
    }
  }

  const cisterns = (game.cisterns ?? []).map((cistern) => {
    const st = cistern.getState();
    return {
      id: st.id,
      name: st.name,
      storedCount: st.storedCount,
      capacity: st.capacity,
      fillRatio: st.fillRatio,
      isFull: st.isFull,
      isReceiving: st.deliveryFlashTimer > 0,
    };
  });

  return {
    state: game.state,
    levelLabel: `LVL ${game.currentLevel}/${game.totalLevels} • ${game.currentLevelName ?? ''}`.trim(),
    timeLabel: `${game.playTime.toFixed(1)}s`,
    objective: progress,
    wind: {
      phase: windState.phase,
      direction: windState.direction,
      intensity: windState.normalizedIntensity,
      timeUntilGust: windState.timeUntilGust,
      label: windLabel,
      color: windColor,
    },
    selection,
    cisterns,
    statusMessage: game.interactionStatus ?? '',
    instructions: getContextualInstructions(game.state, selection.kind),
    isMuted: Boolean(game.audio?.isMuted),
    hoveredHudButton: game.hoveredHudButton ?? null,
    showControlGuide: Boolean(game.showControlGuide),
  };
}

/**
 * Renders the gameplay HUD panels synchronized with Game's models.
 */
export class HudRenderer {
  render(ctx, game) {
    if (
      !ctx ||
      !game ||
      game.state === GAME_STATES.MENU ||
      game.state === GAME_STATES.CAMPAIGN_SELECT
    ) {
      return;
    }

    const snap = buildHudSnapshot(game);
    this.#drawTopBar(ctx, snap);
    this.#drawLeftStatusPanel(ctx, snap);
    this.#drawBottomStatusBar(ctx, snap);
  }

  #drawTopBar(ctx, snap) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 21, 33, 0.9)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 48);
    ctx.strokeStyle = 'rgba(181, 132, 56, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(CANVAS_WIDTH, 48);
    ctx.stroke();

    // Brand + Level/Time
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `bold 14px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fillText(GAME_IDENTITY.TITLE, 20, 17);

    ctx.font = `11.5px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(`${snap.levelLabel} • ${snap.timeLabel}`, 20, 35);

    // Objective progress + bar in center
    ctx.textAlign = 'center';
    ctx.font = `bold 13px ${FONTS.mono}`;
    ctx.fillStyle = snap.objective.completed ? '#8ae4f2' : PALETTE.textPrimary;
    ctx.fillText(snap.objective.label, CANVAS_WIDTH / 2, 17);

    const barW = 190;
    const barH = 7;
    const barX = CANVAS_WIDTH / 2 - barW / 2;
    const barY = 30;
    ctx.fillStyle = 'rgba(12, 36, 54, 0.95)';
    this.#roundRect(ctx, barX, barY, barW, barH, 3);
    ctx.fill();

    if (snap.objective.ratio > 0) {
      ctx.fillStyle = snap.objective.completed ? '#6ee7f5' : '#38cbe8';
      this.#roundRect(
        ctx,
        barX,
        barY,
        Math.max(6, barW * snap.objective.ratio),
        barH,
        3
      );
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(181, 132, 56, 0.55)';
    ctx.lineWidth = 1;
    this.#roundRect(ctx, barX, barY, barW, barH, 3);
    ctx.stroke();

    // Wind status pill on right-center + clickable Mute & Help buttons
    const pillX = 636;
    const pillY = 10;
    const pillW = 176;
    const pillH = 28;
    ctx.fillStyle = 'rgba(10, 28, 42, 0.94)';
    ctx.strokeStyle =
      snap.wind.phase === WIND_PHASES.CALM
        ? 'rgba(181, 132, 56, 0.45)'
        : snap.wind.color;
    ctx.lineWidth = snap.wind.phase === WIND_PHASES.CALM ? 1 : 1.5;
    this.#roundRect(ctx, pillX, pillY, pillW, pillH, 4);
    ctx.fill();
    if (snap.wind.intensity > 0) {
      ctx.save();
      this.#roundRect(ctx, pillX + 1, pillY + 1, pillW - 2, pillH - 2, 3);
      ctx.clip();
      ctx.fillStyle =
        snap.wind.phase === WIND_PHASES.WARNING
          ? 'rgba(245, 196, 105, 0.16)'
          : 'rgba(138, 228, 242, 0.2)';
      ctx.fillRect(
        pillX + 1,
        pillY + 1,
        (pillW - 2) * snap.wind.intensity,
        pillH - 2
      );
      ctx.restore();
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `bold 11.5px ${FONTS.mono}`;
    ctx.fillStyle = snap.wind.color;
    ctx.fillText(snap.wind.label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

    this.#drawHudButton(
      ctx,
      HUD_LAYOUT.muteButton,
      snap.isMuted ? '🔇 MUTED' : '🔊 MUTE',
      snap.hoveredHudButton === 'mute',
      snap.isMuted
    );
    this.#drawHudButton(
      ctx,
      HUD_LAYOUT.helpButton,
      '? HELP',
      snap.hoveredHudButton === 'help',
      snap.showControlGuide
    );
    ctx.restore();
  }

  #drawHudButton(ctx, rect, label, hovered, active) {
    ctx.fillStyle = active
      ? '#215d68'
      : hovered
        ? '#1a4d58'
        : 'rgba(10, 28, 42, 0.92)';
    ctx.strokeStyle =
      hovered || active ? PALETTE.brassBright : 'rgba(181, 132, 56, 0.55)';
    ctx.lineWidth = hovered || active ? 1.8 : 1.2;
    this.#roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 11px ${FONTS.mono}`;
    ctx.fillStyle = active ? PALETTE.brassBright : PALETTE.textPrimary;
    ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 0.5);
  }

  #drawLeftStatusPanel(ctx, snap) {
    const x = 16;
    const y = 406;
    const w = 216;
    const h = 178;

    ctx.save();
    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    this.#roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Selection section
    ctx.font = `bold 10.5px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('ACTIVE SELECTION', x + 12, y + 18);

    ctx.font = `bold 13px ${FONTS.ui}`;
    ctx.fillStyle =
      snap.selection.kind === 'none'
        ? PALETTE.textSecondary
        : PALETTE.brassBright;
    ctx.fillText(snap.selection.label, x + 12, y + 36);

    ctx.font = `11.5px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(snap.selection.detail, x + 12, y + 54);

    // Divider
    ctx.strokeStyle = 'rgba(181, 132, 56, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 72);
    ctx.lineTo(x + w - 12, y + 72);
    ctx.stroke();

    // Cisterns section
    ctx.font = `bold 10.5px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText('UPPER CISTERNS', x + 12, y + 88);

    let cy = y + 108;
    for (const c of snap.cisterns) {
      ctx.font = `bold 11.5px ${FONTS.ui}`;
      ctx.fillStyle = c.isFull ? PALETTE.brassBright : PALETTE.textPrimary;
      ctx.textAlign = 'left';
      ctx.fillText(c.name, x + 12, cy);

      const tag = c.isFull
        ? 'FULL'
        : c.isReceiving
          ? 'RECEIVING'
          : `${c.storedCount}/${c.capacity}`;
      ctx.font = `11px ${FONTS.mono}`;
      ctx.fillStyle = c.isReceiving
        ? '#8ae4f2'
        : c.isFull
          ? PALETTE.brassBright
          : PALETTE.textSecondary;
      ctx.textAlign = 'right';
      ctx.fillText(tag, x + w - 12, cy);

      // Mini capacity bar
      const barY = cy + 10;
      const barW = w - 24;
      ctx.fillStyle = 'rgba(12, 36, 54, 0.9)';
      ctx.fillRect(x + 12, barY, barW, 5);
      if (c.fillRatio > 0) {
        ctx.fillStyle = c.isFull ? PALETTE.brassBright : '#38cbe8';
        ctx.fillRect(x + 12, barY, barW * c.fillRatio, 5);
      }

      cy += 34;
    }

    ctx.restore();
  }

  #drawBottomStatusBar(ctx, snap) {
    const x = 248;
    const y = CANVAS_HEIGHT - 64;
    const w = 736;
    const h = 48;

    ctx.save();
    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    this.#roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `12.5px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(snap.statusMessage, x + w / 2, y + 16);

    ctx.font = `11.5px ${FONTS.mono}`;
    ctx.fillStyle =
      snap.selection.kind === 'none'
        ? PALETTE.textSecondary
        : PALETTE.brassBright;
    ctx.fillText(snap.instructions, x + w / 2, y + 34);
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
