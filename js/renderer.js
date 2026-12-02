import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FONTS,
  GAME_IDENTITY,
  GAME_STATES,
  INTERACTION_STATES,
  MENU_LAYOUT,
  PALETTE,
} from './config.js';
import { EnvironmentRenderer } from './environment.js';

/**
 * Coordinates all Canvas 2D rendering while preserving the 1000x600 logical space.
 */
export class Renderer {
  #canvas;
  #ctx;
  #environment;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d');
    this.#environment = new EnvironmentRenderer();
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
      game.state === GAME_STATES.MENU ? game.menuTime : game.playTime;
    const isMenu = game.state === GAME_STATES.MENU;

    this.#environment.render(ctx, ambientPhase, {
      showPlayfieldGuide: !isMenu,
    });

    if (isMenu) {
      this.#drawMenuScreen(ctx, game);
      return;
    }

    this.#drawPlayingPlaceholder(ctx, game);

    if (game.state === GAME_STATES.PAUSED) {
      this.#drawOverlayModal(
        ctx,
        'PAUSED',
        'Machinery halted. Press P or Esc to resume, or M for Menu.'
      );
    } else if (game.state === GAME_STATES.LEVEL_COMPLETE) {
      this.#drawOverlayModal(
        ctx,
        'CISTERN FILLED',
        'Level complete state ready. Press M to return to Menu.'
      );
    } else if (game.state === GAME_STATES.GAME_OVER) {
      this.#drawOverlayModal(
        ctx,
        'BEACON EXTINGUISHED',
        'Game over state ready. Press M to return to Menu.'
      );
    }
  }

  #updateCursor(game) {
    if (!this.#canvas || !this.#canvas.style) {
      return;
    }
    const menuHover = game.state === GAME_STATES.MENU && game.isStartHovered;
    const playHover =
      game.state === GAME_STATES.PLAYING &&
      game.interaction?.hoveredId !== null;
    this.#canvas.style.cursor = menuHover || playHover ? 'pointer' : 'default';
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

  #drawPlayingPlaceholder(ctx, game) {
    // Top status bar
    ctx.fillStyle = 'rgba(7, 21, 33, 0.88)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 48);
    ctx.strokeStyle = 'rgba(181, 132, 56, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(CANVAS_WIDTH, 48);
    ctx.stroke();

    ctx.font = `bold 15px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(GAME_IDENTITY.TITLE, 24, 24);

    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.textAlign = 'center';
    ctx.fillText(
      `LEVEL ${game.currentLevel} / ${game.totalLevels}   |   TIME ${game.playTime.toFixed(1)}s`,
      CANVAS_WIDTH / 2,
      24
    );

    ctx.font = `13px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.textAlign = 'right';
    ctx.fillText('P / Esc: Pause', CANVAS_WIDTH - 24, 24);

    this.#drawInteractionDemo(ctx, game);

    // Compact bottom status banner showing live interaction state and controls
    const bannerW = 680;
    const bannerH = 44;
    const bannerX = (CANVAS_WIDTH - bannerW) / 2;
    const bannerY = CANVAS_HEIGHT - 64;

    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    this.#roundRect(ctx, bannerX, bannerY, bannerW, bannerH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `13px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(
      `${game.interactionStatus}   |   Arrows: Nav • Enter/Space: Confirm • C: Clear`,
      CANVAS_WIDTH / 2,
      bannerY + bannerH / 2 + 1
    );
  }

  #drawInteractionDemo(ctx, game) {
    const items = game.interaction?.getInteractables?.() ?? [];
    for (const item of items) {
      const state = game.interaction.getObjectState(item.id);
      const { x, y, width, height } = item.bounds;

      ctx.save();
      if (state === INTERACTION_STATES.SELECTED) {
        ctx.fillStyle = 'rgba(33, 93, 104, 0.92)';
        ctx.strokeStyle = PALETTE.brassBright;
        ctx.lineWidth = 2.5;
      } else if (state === INTERACTION_STATES.HOVERED) {
        ctx.fillStyle = 'rgba(24, 74, 84, 0.9)';
        ctx.strokeStyle = PALETTE.seaFoam;
        ctx.lineWidth = 2;
      } else if (state === INTERACTION_STATES.DISABLED) {
        ctx.fillStyle = 'rgba(12, 27, 38, 0.65)';
        ctx.strokeStyle = 'rgba(120, 148, 160, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
      } else {
        ctx.fillStyle = PALETTE.panelBg;
        ctx.strokeStyle = PALETTE.brassMid;
        ctx.lineWidth = 1.5;
      }

      this.#roundRect(ctx, x, y, width, height, 6);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass corner rivets on active nodes
      if (state !== INTERACTION_STATES.DISABLED) {
        ctx.fillStyle =
          state === INTERACTION_STATES.SELECTED
            ? PALETTE.brassBright
            : PALETTE.copper;
        for (const [rx, ry] of [
          [x + 8, y + 8],
          [x + width - 8, y + 8],
          [x + 8, y + height - 8],
          [x + width - 8, y + height - 8],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 14px ${FONTS.ui}`;
      ctx.fillStyle =
        state === INTERACTION_STATES.DISABLED
          ? PALETTE.textMuted
          : PALETTE.textPrimary;
      ctx.fillText(item.label, x + width / 2, y + height / 2 - 12);

      ctx.font = `12px ${FONTS.mono}`;
      ctx.fillStyle =
        state === INTERACTION_STATES.SELECTED
          ? PALETTE.brassBright
          : state === INTERACTION_STATES.HOVERED
            ? PALETTE.seaFoam
            : PALETTE.textMuted;
      ctx.fillText(`[${state}]`, x + width / 2, y + height / 2 + 14);
      ctx.restore();
    }
  }

  #drawOverlayModal(ctx, heading, bodyText) {
    ctx.fillStyle = 'rgba(4, 12, 20, 0.68)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const w = 480;
    const h = 156;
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
    ctx.fillText(heading, CANVAS_WIDTH / 2, y + 54);

    ctx.font = `15px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(bodyText, CANVAS_WIDTH / 2, y + 104);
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
