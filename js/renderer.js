import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FONTS,
  GAME_IDENTITY,
  GAME_STATES,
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
    this.#canvas.style.cursor =
      game.state === GAME_STATES.MENU && game.isStartHovered
        ? 'pointer'
        : 'default';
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

    // Development placeholder card
    const cardW = 580;
    const cardH = 210;
    const cardX = (CANVAS_WIDTH - cardW) / 2;
    const cardY = (CANVAS_HEIGHT - cardH) / 2 + 10;

    ctx.fillStyle = PALETTE.panelBg;
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 2;
    this.#roundRect(ctx, cardX, cardY, cardW, cardH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `bold 24px ${FONTS.display}`;
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fillText('LIGHTHOUSE MACHINERY BAY — PHASE 01', CANVAS_WIDTH / 2, cardY + 52);

    ctx.font = `16px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textPrimary;
    ctx.fillText(
      'Core canvas architecture, game loop, and input pipeline active.',
      CANVAS_WIDTH / 2,
      cardY + 98
    );

    ctx.font = `14px ${FONTS.ui}`;
    ctx.fillStyle = PALETTE.textSecondary;
    ctx.fillText(
      'Archimedes screw-pumps, water parcels, prism optics, and wind hazards',
      CANVAS_WIDTH / 2,
      cardY + 132
    );
    ctx.fillText(
      'will arrive in upcoming development phases.',
      CANVAS_WIDTH / 2,
      cardY + 156
    );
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
