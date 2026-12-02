import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  ENVIRONMENT_LAYOUT,
  PALETTE,
} from './config.js';

const STAR_POSITIONS = Object.freeze([
  [92, 64, 1.3],
  [196, 48, 1.0],
  [284, 96, 1.5],
  [372, 58, 1.2],
  [486, 82, 1.4],
  [578, 46, 1.1],
  [664, 94, 1.6],
  [756, 60, 1.2],
  [842, 88, 1.5],
  [926, 52, 1.3],
  [952, 134, 1.1],
  [428, 132, 1.0],
  [718, 140, 1.2],
]);

const CLOUD_BANKS = Object.freeze([
  { x: 290, y: 242, rx: 115, ry: 20 },
  { x: 520, y: 214, rx: 145, ry: 22 },
  { x: 810, y: 256, rx: 130, ry: 18 },
]);

const WAVE_LAYERS = Object.freeze([
  { baseY: 428, amplitude: 2.2, wavelength: 0.022, speed: 0.7, alpha: 0.2 },
  { baseY: 458, amplitude: 3.0, wavelength: 0.017, speed: 0.95, alpha: 0.24 },
  { baseY: 494, amplitude: 3.6, wavelength: 0.014, speed: 1.15, alpha: 0.28 },
  { baseY: 536, amplitude: 4.4, wavelength: 0.011, speed: 1.35, alpha: 0.32 },
  { baseY: 576, amplitude: 5.0, wavelength: 0.009, speed: 1.55, alpha: 0.25 },
]);

/**
 * Renders the layered coastal lighthouse environment, separating static
 * architectural/coastal composition from future puzzle mechanics.
 */
export class EnvironmentRenderer {
  #cachedCtx = null;
  #gradients = null;

  render(
    ctx,
    phase = 0,
    { showPlayfieldGuide = false, reducedMotion = false } = {}
  ) {
    if (!ctx) {
      return;
    }

    const effectivePhase = reducedMotion ? 0 : phase;
    this.#ensureGradients(ctx);

    this.#drawSky(ctx, effectivePhase);
    this.#drawDistantHeadlands(ctx);
    this.#drawHorizonMist(ctx, effectivePhase);
    this.#drawOcean(ctx, effectivePhase);
    this.#drawCoastlineAndCliffs(ctx);
    this.#drawBreakwaterFoam(ctx, effectivePhase);
    this.#drawLighthouseStructure(ctx, effectivePhase);
    this.#drawBeaconLighting(ctx, effectivePhase);
    this.#drawMechanicalBayFoundation(ctx, showPlayfieldGuide);
    this.#drawBrassFrameCorners(ctx);
  }

  #ensureGradients(ctx) {
    if (this.#cachedCtx === ctx && this.#gradients) {
      return;
    }

    const horizonY = ENVIRONMENT_LAYOUT.horizonY;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.58, PALETTE.skyMid);
    sky.addColorStop(0.88, PALETTE.skyHorizon);
    sky.addColorStop(1, PALETTE.duskGlow);

    const sea = ctx.createLinearGradient(0, horizonY, 0, CANVAS_HEIGHT);
    sea.addColorStop(0, PALETTE.seaSurface);
    sea.addColorStop(0.42, PALETTE.seaMid);
    sea.addColorStop(1, PALETTE.seaDeep);

    const lh = ENVIRONMENT_LAYOUT.lighthouse;
    const tower = ctx.createLinearGradient(
      lh.baseX - lh.baseHalfWidth,
      0,
      lh.baseX + lh.baseHalfWidth,
      0
    );
    tower.addColorStop(0, PALETTE.stoneDark);
    tower.addColorStop(0.55, PALETTE.stoneMid);
    tower.addColorStop(1, PALETTE.stoneLight);

    const cliff = ctx.createLinearGradient(0, 320, 0, CANVAS_HEIGHT);
    cliff.addColorStop(0, PALETTE.cliffHighlight);
    cliff.addColorStop(0.45, PALETTE.cliffMid);
    cliff.addColorStop(1, PALETTE.cliffDark);

    const beaconBeam = ctx.createLinearGradient(0, 0, 820, 0);
    beaconBeam.addColorStop(0, 'rgba(255, 240, 188, 0.28)');
    beaconBeam.addColorStop(0.42, 'rgba(232, 193, 116, 0.11)');
    beaconBeam.addColorStop(0.75, 'rgba(130, 225, 232, 0.05)');
    beaconBeam.addColorStop(1, 'rgba(130, 225, 232, 0)');

    const beaconHalo = ctx.createRadialGradient(
      lh.baseX,
      lh.lanternCenterY,
      4,
      lh.baseX,
      lh.lanternCenterY,
      86
    );
    beaconHalo.addColorStop(0, 'rgba(255, 243, 196, 0.55)');
    beaconHalo.addColorStop(0.35, 'rgba(232, 193, 116, 0.18)');
    beaconHalo.addColorStop(1, 'rgba(232, 193, 116, 0)');

    const horizonMist = ctx.createLinearGradient(
      0,
      horizonY - 32,
      0,
      horizonY + 12
    );
    horizonMist.addColorStop(0, 'rgba(121, 178, 184, 0)');
    horizonMist.addColorStop(0.65, 'rgba(121, 178, 184, 0.12)');
    horizonMist.addColorStop(1, 'rgba(121, 178, 184, 0)');

    this.#cachedCtx = ctx;
    this.#gradients = {
      sky,
      sea,
      tower,
      cliff,
      beaconBeam,
      beaconHalo,
      horizonMist,
    };
  }

  #drawSky(ctx, phase) {
    ctx.save();
    ctx.fillStyle = this.#gradients.sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, ENVIRONMENT_LAYOUT.horizonY);

    for (let i = 0; i < STAR_POSITIONS.length; i++) {
      const [x, y, r] = STAR_POSITIONS[i];
      const twinkle = 0.28 + 0.2 * Math.sin(phase * 1.15 + i * 1.7);
      ctx.fillStyle = `rgba(243, 234, 211, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(24, 65, 82, 0.32)';
    for (let i = 0; i < CLOUD_BANKS.length; i++) {
      const cloud = CLOUD_BANKS[i];
      const driftX = Math.sin(phase * 0.08 + i * 2.1) * 14;
      ctx.beginPath();
      ctx.ellipse(cloud.x + driftX, cloud.y, cloud.rx, cloud.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawDistantHeadlands(ctx) {
    const horizonY = ENVIRONMENT_LAYOUT.horizonY;
    ctx.save();

    // Far eastern headland silhouette
    ctx.fillStyle = '#0e2836';
    ctx.beginPath();
    ctx.moveTo(640, horizonY);
    ctx.quadraticCurveTo(730, horizonY - 46, 845, horizonY - 24);
    ctx.quadraticCurveTo(935, horizonY - 52, CANVAS_WIDTH, horizonY - 28);
    ctx.lineTo(CANVAS_WIDTH, horizonY);
    ctx.closePath();
    ctx.fill();

    // Mid-distance sea stacks
    ctx.fillStyle = '#0b212e';
    ctx.beginPath();
    ctx.moveTo(410, horizonY);
    ctx.lineTo(432, horizonY - 24);
    ctx.lineTo(462, horizonY - 14);
    ctx.lineTo(486, horizonY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  #drawHorizonMist(ctx, phase) {
    const horizonY = ENVIRONMENT_LAYOUT.horizonY;
    ctx.save();
    ctx.fillStyle = this.#gradients.horizonMist;
    ctx.fillRect(0, horizonY - 32, CANVAS_WIDTH, 44);

    // Subtle drifting mist wisps
    const offset = (phase * 10) % 240;
    ctx.fillStyle = 'rgba(180, 203, 211, 0.06)';
    for (let x = -120; x < CANVAS_WIDTH + 120; x += 240) {
      ctx.beginPath();
      ctx.ellipse(x + offset, horizonY - 6, 95, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawOcean(ctx, phase) {
    const horizonY = ENVIRONMENT_LAYOUT.horizonY;
    ctx.save();

    ctx.fillStyle = this.#gradients.sea;
    ctx.fillRect(0, horizonY, CANVAS_WIDTH, CANVAS_HEIGHT - horizonY);

    // Subtle horizon shimmer line
    ctx.strokeStyle = 'rgba(121, 178, 184, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 0.5);
    ctx.lineTo(CANVAS_WIDTH, horizonY + 0.5);
    ctx.stroke();

    // Layered animated wave bands
    ctx.lineWidth = 1.5;
    for (let i = 0; i < WAVE_LAYERS.length; i++) {
      const layer = WAVE_LAYERS[i];
      ctx.strokeStyle = `rgba(121, 178, 184, ${layer.alpha})`;
      ctx.beginPath();
      for (let x = 0; x <= CANVAS_WIDTH; x += 20) {
        const y =
          layer.baseY +
          Math.sin(x * layer.wavelength + phase * layer.speed + i) *
            layer.amplitude;
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  #drawCoastlineAndCliffs(ctx) {
    ctx.save();

    // Main coastal cliff supporting the lighthouse
    ctx.fillStyle = this.#gradients.cliff;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT);
    ctx.lineTo(0, 336);
    ctx.lineTo(68, 344);
    ctx.lineTo(106, 366);
    ctx.lineTo(192, 366);
    ctx.lineTo(244, 396);
    ctx.lineTo(298, 434);
    ctx.lineTo(356, 466);
    ctx.lineTo(276, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Faceted rock highlight planes
    ctx.fillStyle = 'rgba(121, 178, 184, 0.08)';
    ctx.beginPath();
    ctx.moveTo(106, 366);
    ctx.lineTo(192, 366);
    ctx.lineTo(222, 424);
    ctx.lineTo(132, 442);
    ctx.closePath();
    ctx.fill();

    // Foreground breakwater boulders (right edge)
    ctx.fillStyle = PALETTE.cliffDark;
    ctx.beginPath();
    ctx.moveTo(875, CANVAS_HEIGHT);
    ctx.lineTo(908, 514);
    ctx.lineTo(954, 492);
    ctx.lineTo(CANVAS_WIDTH, 476);
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Stone masonry foundation plinth beneath lighthouse
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.fillRect(102, 354, 80, 22);
    ctx.strokeStyle = PALETTE.brassDark;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(102, 354, 80, 22);

    ctx.restore();
  }

  #drawBreakwaterFoam(ctx, phase) {
    const pulse = 0.25 + 0.14 * Math.sin(phase * 1.6);
    ctx.save();
    ctx.strokeStyle = `rgba(180, 224, 228, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(276, 444 + Math.sin(phase * 1.4) * 2);
    ctx.quadraticCurveTo(318, 456, 356, 468 + Math.cos(phase * 1.2) * 2);
    ctx.stroke();
    ctx.restore();
  }

  #drawLighthouseStructure(ctx, _phase) {
    const lh = ENVIRONMENT_LAYOUT.lighthouse;
    ctx.save();

    // Tapered masonry tower
    ctx.fillStyle = this.#gradients.tower;
    ctx.beginPath();
    ctx.moveTo(lh.baseX - lh.baseHalfWidth, lh.baseY - 14);
    ctx.lineTo(lh.baseX - lh.topHalfWidth, lh.topY);
    ctx.lineTo(lh.baseX + lh.topHalfWidth, lh.topY);
    ctx.lineTo(lh.baseX + lh.baseHalfWidth, lh.baseY - 14);
    ctx.closePath();
    ctx.fill();

    // Subtle stone course rings
    ctx.strokeStyle = 'rgba(10, 26, 36, 0.45)';
    ctx.lineWidth = 1;
    for (let y = lh.topY + 28; y < lh.baseY - 24; y += 28) {
      const t = (y - lh.topY) / (lh.baseY - 14 - lh.topY);
      const halfW = lh.topHalfWidth + (lh.baseHalfWidth - lh.topHalfWidth) * t;
      ctx.beginPath();
      ctx.moveTo(lh.baseX - halfW + 1, y);
      ctx.lineTo(lh.baseX + halfW - 1, y);
      ctx.stroke();
    }

    // Recessed tower windows
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fillRect(lh.baseX - 3, 224, 6, 12);
    ctx.fillRect(lh.baseX - 3, 282, 6, 12);

    // Brass gallery deck and railing
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(lh.baseX - 27, lh.topY - 6, 54, 7);
    ctx.strokeStyle = PALETTE.brassMid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lh.baseX - 25, lh.topY - 14, 50, 8);

    // Lantern room housing
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(lh.baseX - 16, lh.topY - 34, 32, 28);
    ctx.fillStyle = PALETTE.beaconCore;
    ctx.fillRect(lh.baseX - 10, lh.topY - 29, 20, 18);

    // Lantern vertical mullions
    ctx.strokeStyle = PALETTE.brassMid;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lh.baseX, lh.topY - 29);
    ctx.lineTo(lh.baseX, lh.topY - 11);
    ctx.stroke();

    // Copper cupola dome and finial
    ctx.fillStyle = PALETTE.copper;
    ctx.beginPath();
    ctx.moveTo(lh.baseX - 20, lh.topY - 34);
    ctx.quadraticCurveTo(lh.baseX, lh.topY - 56, lh.baseX + 20, lh.topY - 34);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = PALETTE.copperBright;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lh.baseX, lh.topY - 48);
    ctx.lineTo(lh.baseX, lh.topY - 58);
    ctx.stroke();

    ctx.restore();
  }

  #drawBeaconLighting(ctx, phase) {
    const lh = ENVIRONMENT_LAYOUT.lighthouse;
    const beamAngle = -0.16 + Math.sin(phase * 0.42) * 0.085;
    const haloPulse = 0.85 + 0.15 * Math.sin(phase * 1.4);

    // Sweeping volumetric lighthouse beam
    ctx.save();
    ctx.translate(lh.baseX, lh.lanternCenterY);
    ctx.rotate(beamAngle);
    ctx.fillStyle = this.#gradients.beaconBeam;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(820, -140);
    ctx.lineTo(820, 140);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Warm Fresnel lens radial halo
    ctx.save();
    ctx.globalAlpha = haloPulse;
    ctx.fillStyle = this.#gradients.beaconHalo;
    ctx.beginPath();
    ctx.arc(lh.baseX, lh.lanternCenterY, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  #drawMechanicalBayFoundation(ctx, showPlayfieldGuide) {
    const bay = ENVIRONMENT_LAYOUT.playfieldBounds;
    ctx.save();

    // Subtle brass-and-copper gantry piers framing the future gameplay bay
    ctx.strokeStyle = 'rgba(181, 132, 56, 0.24)';
    ctx.lineWidth = 1.5;

    // Upper cistern support rail silhouette
    ctx.beginPath();
    ctx.moveTo(bay.x, bay.y + 8);
    ctx.lineTo(bay.x + bay.width, bay.y + 8);
    ctx.stroke();

    // Lower intake channel rail silhouette
    ctx.beginPath();
    ctx.moveTo(bay.x, bay.y + bay.height - 6);
    ctx.lineTo(bay.x + bay.width, bay.y + bay.height - 6);
    ctx.stroke();

    // Brass rivet mounts at bay corners
    const mounts = [
      [bay.x + 8, bay.y + 8],
      [bay.x + bay.width - 8, bay.y + 8],
      [bay.x + 8, bay.y + bay.height - 6],
      [bay.x + bay.width - 8, bay.y + bay.height - 6],
    ];
    ctx.fillStyle = 'rgba(184, 102, 66, 0.55)';
    for (const [mx, my] of mounts) {
      ctx.beginPath();
      ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (showPlayfieldGuide) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(121, 178, 184, 0.22)';
      ctx.strokeRect(bay.x, bay.y, bay.width, bay.height);
    }

    ctx.restore();
  }

  #drawBrassFrameCorners(ctx) {
    const pad = 14;
    const len = 26;
    ctx.save();
    ctx.strokeStyle = 'rgba(181, 132, 56, 0.55)';
    ctx.lineWidth = 2;

    const corners = [
      [pad, pad, 1, 1],
      [CANVAS_WIDTH - pad, pad, -1, 1],
      [pad, CANVAS_HEIGHT - pad, 1, -1],
      [CANVAS_WIDTH - pad, CANVAS_HEIGHT - pad, -1, -1],
    ];

    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy * len);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * len, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
