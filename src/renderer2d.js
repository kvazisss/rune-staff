import { GRID_COLS, GRID_ROWS, BOARD_SOCKETS, GEM_DEFS, DEFAULT_EQUIPPED_GEMS } from './constants.js?v=wall1';
import { sprites } from './sprites.js?v=pol2';
import { arcade } from './arcadeAssets.js?v=vfx3';

// Virtual stage dimensions (matching crisp 2D battle + puzzle split)
export const STAGE_W = 720;
export const STAGE_H = 980;
export const BATTLE_SPLIT_Y = 402;
export const GROUND_Y = 368;

// 5x5 Staff Board geometry in stage coordinates
export const BOARD_RECT = { x: 24, y: 422, w: 672, h: 404 };
export const CELL_SIZE = 72;
export const GRID_ORIGIN_X = 176;
export const GRID_ORIGIN_Y = 444;
export const CRYSTAL_POS = { x: 100, y: GRID_ORIGIN_Y + CELL_SIZE * 2.5 };

export const SOCKET_POS = [
  { x: 616, y: GRID_ORIGIN_Y + CELL_SIZE * 0.5 },
  { x: 616, y: GRID_ORIGIN_Y + CELL_SIZE * 2.5 },
  { x: 616, y: GRID_ORIGIN_Y + CELL_SIZE * 4.5 }
];

export const TOWER_X = 610;
export const GATE_HIT_X = 554;
export const WIZARD_BALCONY_X = 595;
export const WIZARD_BALCONY_Y = 207;

const RAILING_RECT = { x: 536.34, y: 180.06, w: 153.31, h: 31.93 };

const BIOME_BACKGROUNDS = {
  'Опушка': './assets/battle_bg_hibit.png',
  'Перевал': './assets/battle_bg_pass.jpg',
  'Ледник': './assets/battle_bg_glacier.jpg',
  'Цитадель': './assets/battle_bg_citadel.jpg'
};

const BIOME_SKY_GRADIENTS = {
  'Опушка': ['#3289cc', '#57afe3'],
  'Перевал': ['#3d8fd1', '#6cb8e6'],
  'Ледник': ['#45a0e0', '#79c6f0'],
  'Цитадель': ['#4a221c', '#8a462b']
};

// Exact calibrated wooden double-door bounds in 720x402 base space per biome backdrop
const BIOME_GATE_RECTS = {
  'Опушка': { gx: 587, gy: 364.5, w: 37, h: 61 },
  'Перевал': { gx: 593, gy: 368, w: 39, h: 63 },
  'Ледник': { gx: 593, gy: 368, w: 39, h: 63 },
  'Цитадель': { gx: 593.5, gy: 369, w: 40, h: 64 }
};

const INK = '#19110c';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Hand-inked 2D Cartoon Fantasy Renderer & VFX system for "Рунный посох".
 * Zero 3D dependencies — pure high-DPI HTML5 Canvas 2D.
 */
export class Renderer2D {
  constructor(canvas, container) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext('2d');

    this.viewW = 720;
    this.viewH = 980;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;

    // Preload all 4 modern hi-bit biome battle backdrops + extracted wooden balcony railing foreground
    this.activeBiome = 'Опушка';
    this.bgImages = {};
    for (const [biomeKey, src] of Object.entries(BIOME_BACKGROUNDS)) {
      const entry = { img: new Image(), ready: false };
      entry.img.onload = () => { entry.ready = true; };
      entry.img.src = src;
      this.bgImages[biomeKey] = entry;
    }

    this.railingImg = new Image();
    this.railingReady = false;
    this.railingImg.onload = () => { this.railingReady = true; };
    this.railingImg.src = './assets/balcony_railing.png';

    // Ambient clouds & grass tufts
    this.clouds = [
      { x: 95, y: 78, s: 0.9, speed: 10 },
      { x: 315, y: 58, s: 1.15, speed: 7.5 },
      { x: 525, y: 84, s: 0.78, speed: 12 },
      { x: -60, y: 105, s: 0.72, speed: 9 }
    ];
    this.pines = [
      { x: 36, s: 1.05, c: '#2e6b37', phase: 0.1 },
      { x: 112, s: 0.88, c: '#3d8642', phase: 1.2 },
      { x: 186, s: 1.15, c: '#285e33', phase: 2.3 },
      { x: 266, s: 0.86, c: '#408c45', phase: 3.1 },
      { x: 344, s: 1.06, c: '#2e6c38', phase: 4.0 },
      { x: 424, s: 0.9, c: '#3a8040', phase: 5.2 },
      { x: 682, s: 1.0, c: '#285e33', phase: 0.8 }
    ];
    this.grassTufts = Array.from({ length: 18 }, (_, i) => ({
      x: 18 + i * 31 + (i % 3) * 5,
      y: GROUND_Y - 2 + (i % 2) * 5,
      h: 10 + (i % 4) * 3,
      phase: i * 0.65
    }));
    this.motes = Array.from({ length: 34 }, () => ({
      x: Math.random() * STAGE_W,
      y: Math.random() * STAGE_H,
      r: 2 + Math.random() * 2.5,
      vy: 14 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2
    }));

    // 2D VFX pools
    this.particles = [];
    this.bolts = [];
    this.rings = [];
    this.projectiles = [];
    this.burns = [];
    this.arcs = [];
    this.popups = [];
    this.spriteBursts = [];
    this.lightningArcs = [];
    this.lightPillars = [];
    this.windWaves = [];

    // Pre-bake seamless 32-Bit Arcade pixel-art flowing mana texture strips (cyan & molten gold)
    this.manaTexCyan = this.bakeManaTexture('cyan');
    this.manaTexGold = this.bakeManaTexture('gold');

    this.resize();
  }

  setBiome(biomeName) {
    this.activeBiome = BIOME_BACKGROUNDS[biomeName] ? biomeName : 'Опушка';
  }

  /**
   * Generates a crisp seamless 96x16 32-bit pixel-art liquid mana stream texture
   * with deep channel shadow edges, undulating current ribbons, bright foam waves & plasma cores.
   */
  bakeManaTexture(mode = 'cyan') {
    const w = 96;
    const h = 16;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const pal = mode === 'gold'
      ? {
          edge: '#9c4c0a',
          deep: '#d97a16',
          mid: '#ffbe33',
          bright: '#ffea7a',
          core: '#fffdf0'
        }
      : {
          edge: '#0a48a8',
          deep: '#1076de',
          mid: '#26c9ff',
          bright: '#98f5ff',
          core: '#f2ffff'
        };

    // 2px crisp pixel grid blocks for authentic 32-Bit Arcade liquid texture!
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const u = (x / w) * Math.PI * 2;
        const v = (y + 1) / h; // 0..1 across trough width
        const centerDist = Math.abs(v - 0.5) * 2; // 0 at center, 1 at wall
        const wave1 = Math.sin(u * 2 + v * 5.2);
        const wave2 = Math.sin(u * 3 - v * 4.0 + 1.4);
        const ripple = Math.sin(u * 4 + Math.sin(u * 2) * 1.5);
        const energy = (1 - centerDist * 0.88) + wave1 * 0.19 + wave2 * 0.14 + ripple * 0.08;

        let col = pal.edge;
        if (centerDist > 0.82) col = pal.edge;
        else if (energy > 1.04) col = pal.core;
        else if (energy > 0.82) col = pal.bright;
        else if (energy > 0.54) col = pal.mid;
        else col = pal.deep;

        ctx.fillStyle = col;
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Crisp directional pixel-art foam chevrons & sparkling bubbles baked seamlessly into the loop
    ctx.fillStyle = pal.core;
    for (const bx of [10, 34, 62, 82]) {
      const by = 4 + ((bx * 3) % 6);
      ctx.fillRect(bx, by, 6, 2);
      ctx.fillRect((bx + 4) % w, Math.max(2, by - 2), 2, 2);
    }
    ctx.fillStyle = pal.bright;
    for (const bx of [22, 48, 74]) {
      ctx.fillRect(bx, 10, 8, 2);
      ctx.fillRect((bx + 2) % w, 4, 4, 2);
    }
    return c;
  }

  /**
   * Draws a chiseled weathered granite conduit bridge (sampled directly from tile_straight.png)
   * so crystal inlet & rune socket outlets visually match the stone board tiles seamlessly!
   */
  drawStoneConduitBridge(ctx, x0, yCenter, width) {
    const stImg = arcade.get('tileStraight');
    const h = 34; // outer stone lip + trough height matching tile_straight's middle 48%
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (stImg) {
      const iw = stImg.naturalWidth;
      const ih = stImg.naturalHeight;
      // Crop exact horizontal stone trough band (top granite lip + dark channel + bottom granite lip)
      ctx.drawImage(stImg, 6, ih * 0.27, iw - 12, ih * 0.46, x0, yCenter - h / 2, width, h);
    } else {
      ctx.fillStyle = '#4a433d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(x0, yCenter - 12, width, 24);
      ctx.strokeRect(x0, yCenter - 12, width, 24);
    }
    ctx.restore();
  }

  /**
   * Renders scrolling pixel-textured animated mana inside a straight horizontal trough
   * spanning [x0 .. x0 + length] centered at y=0 (caller translates/rotates to flow direction!).
   */
  drawFlowingManaStrip(ctx, x0, length, halfH, t, isGold = false, flowDir = 1, phaseOff = 0) {
    const tex = isGold ? this.manaTexGold : this.manaTexCyan;
    const tw = tex.width;
    const speed = isGold ? 54 : 38;
    const scroll = ((t * speed * flowDir + phaseOff * 22) % tw + tw) % tw;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, -halfH, length, halfH * 2);
    ctx.clip();

    // 1) Scrolling pixel-art liquid mana base texture
    ctx.imageSmoothingEnabled = false;
    const startX = x0 - tw + scroll;
    for (let tx = startX; tx < x0 + length + tw; tx += tw) {
      ctx.drawImage(tex, Math.round(tx), -halfH, tw, halfH * 2);
    }

    // 2) Secondary faster translucent caustic wave for rich liquid depth
    const scroll2 = ((t * (speed * 1.48) * flowDir + phaseOff * 37 + 30) % tw + tw) % tw;
    ctx.globalAlpha = 0.38;
    ctx.globalCompositeOperation = 'lighter';
    for (let tx = x0 - tw + scroll2; tx < x0 + length + tw; tx += tw) {
      ctx.drawImage(tex, Math.round(tx), -halfH + 1, tw, halfH * 2 - 2);
    }

    // 3) Smoothly gliding luminous mana pulses / energy beads traveling along the current
    ctx.globalAlpha = 0.85;
    const spacing = 36;
    const beadOff = ((t * (speed * 1.25) * flowDir + phaseOff * 19) % spacing + spacing) % spacing;
    for (let bx = x0 - spacing + beadOff; bx < x0 + length + spacing; bx += spacing) {
      const by = Math.sin(bx * 0.12 + t * 3.5) * (halfH * 0.28);
      const grad = ctx.createRadialGradient(bx, by, 1, bx, by, 9);
      grad.addColorStop(0, isGold ? '#ffffff' : '#ffffff');
      grad.addColorStop(0.45, isGold ? 'rgba(255, 224, 102, 0.8)' : 'rgba(130, 245, 255, 0.8)');
      grad.addColorStop(1, 'rgba(60, 210, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 9, halfH * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 4) Soft cyan/gold glow kissing the inner stone trough lips
    ctx.save();
    ctx.globalAlpha = 0.24 + 0.08 * Math.sin(t * 4.2 + phaseOff);
    ctx.fillStyle = isGold ? '#ffdf6b' : '#58e8ff';
    ctx.fillRect(x0, -halfH - 2, length, 2);
    ctx.fillRect(x0, halfH, length, 2);
    ctx.restore();
  }

  /**
   * Renders animated textured flowing mana curving smoothly around a 90-degree L-bend (W <-> N)
   * in local tile coordinates, with true directional flow (flowSign = +1 for W->N, -1 for N->W)!
   */
  drawFlowingManaCurve(ctx, halfSpan, troughHalfH, t, isGold = false, flowSign = 1, phaseOff = 0) {
    // Center of circular arc is the NW corner (-halfSpan, -halfSpan), radius = halfSpan
    // Arc runs from angle PI/2 (West midpoint (-halfSpan, 0)) counter-clockwise to angle 0 (North midpoint (0, -halfSpan))
    const cx = -halfSpan;
    const cy = -halfSpan;
    const rad = halfSpan;
    const wFull = troughHalfH * 2;
    const speed = isGold ? 54 : 38;
    const arcLen = rad * (Math.PI / 2);

    ctx.save();
    ctx.lineCap = 'butt';

    // 1) Deep outer channel edge
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI / 2);
    ctx.strokeStyle = isGold ? '#a6540c' : '#0b4eb8';
    ctx.lineWidth = wFull + 1;
    ctx.stroke();

    // 2) Rich electric liquid mana body
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI / 2);
    ctx.strokeStyle = isGold ? '#f5aa22' : '#18a8f5';
    ctx.lineWidth = wFull - 2.5;
    ctx.stroke();

    // 3) Scrolling pixel-textured wave ribbon 1 along the curved arc
    const dash1 = ((t * speed * flowSign + phaseOff * 18) % 24 + 24) % 24;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 1.5, 0, Math.PI / 2);
    ctx.strokeStyle = isGold ? '#ffdf66' : '#5ce8ff';
    ctx.lineWidth = wFull * 0.56;
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = dash1;
    ctx.stroke();

    // 4) Scrolling counter-phase bright foam streak along outer/inner curve
    const dash2 = ((t * speed * 1.45 * flowSign + phaseOff * 29 + 9) % 20 + 20) % 20;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 1.8, 0, Math.PI / 2);
    ctx.strokeStyle = isGold ? '#fff4b8' : '#b8fbff';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([7, 13]);
    ctx.lineDashOffset = dash2;
    ctx.stroke();
    ctx.restore();

    // 5) Bright pulsing plasma core & gliding luminous energy beads along the 90-degree curve
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI / 2);
    ctx.strokeStyle = isGold ? 'rgba(255, 252, 232, 0.72)' : 'rgba(224, 253, 255, 0.7)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const beadCount = 2;
    for (let i = 0; i < beadCount; i++) {
      // u goes 0..1 along W->N (flowSign > 0) or 1..0 along N->W (flowSign < 0)
      let u = ((t * (speed / arcLen) * 1.15 + phaseOff * 0.31 + i / beadCount) % 1 + 1) % 1;
      if (flowSign < 0) u = 1 - u;
      const ang = (Math.PI / 2) * (1 - u); // PI/2 at West -> 0 at North
      const bx = cx + Math.cos(ang) * rad;
      const by = cy + Math.sin(ang) * rad;
      const grad = ctx.createRadialGradient(bx, by, 1, bx, by, 8.5);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, isGold ? 'rgba(255, 224, 102, 0.8)' : 'rgba(130, 245, 255, 0.85)');
      grad.addColorStop(1, 'rgba(60, 210, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  resize() {
    this.viewW = this.container.clientWidth || 720;
    this.viewH = this.container.clientHeight || 980;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);

    this.scale = Math.min(this.viewW / STAGE_W, this.viewH / STAGE_H);
    this.offsetX = (this.viewW - STAGE_W * this.scale) * 0.5;
    // Pin battle arena cleanly to top on portrait mobile so there is zero empty sky gap above the backdrop
    const vertExtra = this.viewH - STAGE_H * this.scale;
    this.offsetY = (typeof window !== 'undefined' && window.innerWidth <= 1024 && vertExtra > 0)
      ? 0
      : vertExtra * 0.5;

    // Auto-scale bottom 3-tile tray & Shake button so they NEVER overlap the 5x5 board on 4:3 or mobile landscape!
    if (typeof document !== 'undefined') {
      const bottomCtrl = document.getElementById('bottom-controls');
      if (bottomCtrl) {
        const boardBottomPx = this.offsetY + (BOARD_RECT.y + BOARD_RECT.h) * this.scale;
        const availBelow = Math.max(42, this.viewH - boardBottomPx - 8);
        const trayScale = Math.max(0.42, Math.min(1.0, availBelow / 118));
        const trayBottom = trayScale < 0.72 ? 6 : (trayScale < 0.9 ? 10 : 18);
        bottomCtrl.style.setProperty('--tray-scale', trayScale.toFixed(3));
        bottomCtrl.style.setProperty('--tray-bottom', `${trayBottom}px`);
        const tutCard = document.getElementById('tutorial-card');
        if (tutCard) {
          const baseTrayH = window.innerWidth <= 395 ? 82 : (window.innerWidth <= 600 ? 90 : 102);
          const tutBottom = Math.round(trayBottom + baseTrayH * trayScale + 10);
          tutCard.style.setProperty('--tut-bottom', `${tutBottom}px`);
        }
      }
    }
  }

  clientToStage(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale
    };
  }

  stageToContainer(sx, sy) {
    return {
      x: this.offsetX + sx * this.scale,
      y: this.offsetY + sy * this.scale
    };
  }

  getCellCenter(col, row) {
    return {
      x: GRID_ORIGIN_X + (col + 0.5) * CELL_SIZE,
      y: GRID_ORIGIN_Y + (row + 0.5) * CELL_SIZE
    };
  }

  hitTestBoardCell(clientX, clientY) {
    const p = this.clientToStage(clientX, clientY);
    const col = Math.floor((p.x - GRID_ORIGIN_X) / CELL_SIZE);
    const row = Math.floor((p.y - GRID_ORIGIN_Y) / CELL_SIZE);
    if (col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS) {
      return { col, row };
    }
    return null;
  }

  hitTestGemSocket(clientX, clientY) {
    const p = this.clientToStage(clientX, clientY);
    for (let i = 0; i < SOCKET_POS.length; i++) {
      const s = SOCKET_POS[i];
      if (Math.hypot(p.x - s.x, p.y - s.y) <= 36) return i;
    }
    return -1;
  }

  // ==================== VFX SPAWNERS ====================
  spawnPopup(x, y, text, color = '#ffe37a', size = 20) {
    this.popups.push({ x, y, text, color, size, age: 0, dur: 1.05 });
  }

  spawnBurst(x, y, color, count = 12, speed = 130, size = 5, gravity = 280) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: size * (0.7 + Math.random() * 0.6),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color,
        gravity,
        shape: 'diamond',
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  spawnStepDust(x, y, style = 'dirt') {
    if (style === 'frost') {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y - 4 - Math.random() * 14,
          vx: -18 - Math.random() * 24,
          vy: -14 - Math.random() * 18,
          size: 3.5 + Math.random() * 2.5,
          rot: Math.random() * Math.PI,
          vrot: 4,
          color: i === 0 ? '#b8f4ff' : '#63d5ff',
          gravity: -8,
          shape: 'diamond',
          life: 0.42 + Math.random() * 0.2,
          maxLife: 0.62
        });
      }
      return;
    }
    if (style === 'ember') {
      this.particles.push({
        x: x - 14 + (Math.random() - 0.5) * 18,
        y: y + 6 + (Math.random() - 0.5) * 14,
        vx: -32 - Math.random() * 28,
        vy: 14 + Math.random() * 18,
        size: 3.5 + Math.random() * 2.5,
        rot: Math.random() * Math.PI,
        vrot: 5,
        color: Math.random() < 0.5 ? '#ff9d2e' : '#ff551a',
        gravity: 30,
        shape: 'diamond',
        life: 0.38 + Math.random() * 0.22,
        maxLife: 0.6
      });
      return;
    }
    // Dirt road footstep / wheel puff
    const count = style === 'heavy' ? 3 : 2;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x - 6 + (Math.random() - 0.5) * 12,
        y: y - 1 - Math.random() * 4,
        vx: -24 - Math.random() * 34,
        vy: -18 - Math.random() * (style === 'heavy' ? 32 : 20),
        size: (style === 'heavy' ? 4.8 : 3.6) + Math.random() * 2.5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 6,
        color: i % 2 === 0 ? '#c4aa82' : '#9c815c',
        gravity: 85,
        shape: 'circle',
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44
      });
    }
  }

  spawnTileShatter(x, y, baseColor = '#b3a792', count = 8) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 32,
        vx: (Math.random() - 0.5) * 190,
        vy: -120 - Math.random() * 140,
        size: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: i % 3 === 0 ? '#65e4ff' : baseColor,
        gravity: 560,
        shape: 'chunk',
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85
      });
    }
  }

  spawnShockwave(x, y, color, maxRadius = 110, duration = 0.58) {
    this.rings.push({ x, y, color, maxRadius, age: 0, duration });
    if (color === '#ff8c26' || color === '#ff4514') {
      this.spawnSpriteBurst(x, y - 24, 'explosion', maxRadius * 1.45, 0.68);
    }
  }

  spawnSpriteBurst(x, y, assetKey, size = 72, duration = 0.56) {
    this.spriteBursts.push({ x, y, assetKey, size, age: 0, duration });
  }

  spawnCircuitBolt(waypoints, color, onArrive) {
    this.bolts.push({
      points: waypoints,
      color,
      progress: 0,
      speed: Math.max(6.2, waypoints.length * 2.1),
      onArrive,
      sparkAcc: 0
    });
  }

  spawnInterferenceArc(start, end, color, onHit) {
    this.arcs.push({ start, end, color, t: 0, duration: 0.68, onHit });
  }

  spawnProjectile(opts) {
    this.projectiles.push({
      ...opts,
      x: opts.start.x,
      y: opts.start.y,
      trailAcc: 0
    });
  }

  spawnScorchedPatch(x, duration, dps, onTick) {
    this.burns.push({
      x,
      radius: 92,
      remaining: duration,
      dps,
      tickAcc: 0,
      emberAcc: 0,
      onTick
    });
  }

  spawnLightningArc(start, end, color = '#ffe64d', duration = 0.32) {
    const segs = 7;
    const pts = [{ x: start.x, y: start.y }];
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      pts.push({
        x: start.x + (end.x - start.x) * f + (Math.random() - 0.5) * 24,
        y: start.y + (end.y - start.y) * f + (Math.random() - 0.5) * 24
      });
    }
    pts.push({ x: end.x, y: end.y });
    this.lightningArcs.push({ pts, color, age: 0, duration });
  }

  spawnLightPillar(x, groundY, width = 64, duration = 0.72) {
    this.lightPillars.push({ x, groundY, width, age: 0, duration });
  }

  spawnWindWave(startX, range = 360, tier = 1) {
    this.windWaves.push({
      x: startX,
      startX,
      range,
      tier,
      age: 0,
      duration: tier >= 3 ? 0.85 : 0.65
    });
  }

  clearVfx() {
    this.particles = [];
    this.bolts = [];
    this.rings = [];
    this.projectiles = [];
    this.burns = [];
    this.arcs = [];
    this.popups = [];
    this.spriteBursts = [];
    this.lightningArcs = [];
    this.lightPillars = [];
    this.windWaves = [];
  }

  updateVfx(rawDt, battleDt, isSlowMo) {
    for (const c of this.clouds) {
      c.x += c.speed * battleDt;
      if (c.x > STAGE_W + 90) c.x = -90;
    }

    if (isSlowMo) {
      for (const m of this.motes) {
        m.y -= m.vy * rawDt;
        if (m.y < -10) {
          m.y = STAGE_H + 10;
          m.x = Math.random() * STAGE_W;
        }
      }
    }

    // Circuit bolts (real-time)
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.progress += rawDt * b.speed;
      const seg = Math.floor(b.progress);
      if (seg >= b.points.length - 1) {
        const end = b.points[b.points.length - 1];
        this.spawnBurst(end.x, end.y, b.color, 14, 150, 6, 120);
        this.bolts.splice(i, 1);
        if (b.onArrive) b.onArrive();
        continue;
      }
      const f = b.progress - seg;
      b.curX = b.points[seg].x + (b.points[seg + 1].x - b.points[seg].x) * f;
      b.curY = b.points[seg].y + (b.points[seg + 1].y - b.points[seg].y) * f;
      b.sparkAcc += rawDt;
      if (b.sparkAcc > 0.024) {
        b.sparkAcc = 0;
        this.spawnBurst(b.curX, b.curY, '#99f3ff', 1, 55, 4, 20);
      }
    }

    // Interference arcs
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.t += Math.max(rawDt * 0.35, battleDt) / a.duration;
      if (a.t >= 1) {
        this.spawnBurst(a.end.x, a.end.y, a.color, 14, 150, 6, 180);
        this.arcs.splice(i, 1);
        if (a.onHit) a.onHit();
      }
    }

    // Projectiles (battle time)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.target.x - p.x;
      const dy = p.target.y - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * battleDt;
      if (dist <= step + 8) {
        this.projectiles.splice(i, 1);
        if (p.onImpact) p.onImpact(p.target);
        continue;
      }
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      p.angle = Math.atan2(dy, dx);
      if (p.type !== 'bolt') {
        p.trailAcc += battleDt;
        if (p.trailAcc > 0.025) {
          p.trailAcc = 0;
          this.spawnBurst(p.x, p.y, p.type === 'meteor' ? '#ff6a1a' : '#ffc940', 1, 50, 5, -35);
        }
      }
    }

    // Elemental timed VFX pools (lightning arcs, light pillars, wind waves)
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].age += rawDt;
      if (this.lightningArcs[i].age >= this.lightningArcs[i].duration) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.lightPillars.length - 1; i >= 0; i--) {
      this.lightPillars[i].age += rawDt;
      if (this.lightPillars[i].age >= this.lightPillars[i].duration) this.lightPillars.splice(i, 1);
    }
    for (let i = this.windWaves.length - 1; i >= 0; i--) {
      const ww = this.windWaves[i];
      ww.age += battleDt;
      const f = Math.min(1, ww.age / ww.duration);
      ww.x = ww.startX - f * ww.range;
      if (ww.age >= ww.duration) this.windWaves.splice(i, 1);
    }

    // Scorched-earth burning patches
    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i];
      b.remaining -= battleDt;
      b.tickAcc += battleDt;
      b.emberAcc += battleDt;
      if (b.emberAcc > 0.1) {
        b.emberAcc = 0;
        this.spawnBurst(b.x + (Math.random() - 0.5) * 110, GROUND_Y - 4, '#ff7b1f', 1, 45, 5, -140);
      }
      if (b.tickAcc >= 0.5) {
        b.tickAcc -= 0.5;
        if (b.onTick) b.onTick(b.x, b.radius, b.dps * 0.5);
      }
      if (b.remaining <= 0) this.burns.splice(i, 1);
    }

    // Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += rawDt;
      if (r.age >= r.duration) this.rings.splice(i, 1);
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= rawDt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * rawDt;
      pt.x += pt.vx * rawDt;
      pt.y += pt.vy * rawDt;
      pt.rot += pt.vrot * rawDt;
    }

    // Floating combat popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += rawDt;
      pop.y -= 42 * rawDt;
      if (pop.age >= pop.dur) this.popups.splice(i, 1);
    }

    // 32-Bit Arcade Sprite Bursts (explosions, frost bursts, hit stars)
    for (let i = this.spriteBursts.length - 1; i >= 0; i--) {
      const sb = this.spriteBursts[i];
      sb.age += rawDt;
      if (sb.age >= sb.duration) this.spriteBursts.splice(i, 1);
    }
  }

  // ==================== MAIN RENDER FRAME ====================
  render(frame) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1) Full-bleed edge-to-edge background (no ugly letterboxing on wide or tall screens!)
    const splitScreenY = this.offsetY + BATTLE_SPLIT_Y * this.scale;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(120, splitScreenY));
    skyGrad.addColorStop(0, '#5ea9d1');
    skyGrad.addColorStop(0.55, '#8fd1dd');
    skyGrad.addColorStop(1, '#cdebd4');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.viewW, Math.max(0, splitScreenY));

    // Cobblestone base for bottom section edge-to-edge
    ctx.fillStyle = '#1b2633';
    ctx.fillRect(0, Math.max(0, splitScreenY), this.viewW, this.viewH - Math.max(0, splitScreenY));
    this.drawCobblePattern(ctx, 0, Math.max(0, splitScreenY), this.viewW, this.viewH - Math.max(0, splitScreenY), this.scale);

    // 2) Enter virtual 720x980 stage space with optional Slow-Mo zoom (+3.5%) & Camera Shake
    const zoom = frame.zoom || 1.0;
    const shakeX = frame.shakeX || 0;
    const shakeY = frame.shakeY || 0;
    const cx = this.viewW * 0.5;
    const cy = this.viewH * 0.5;

    ctx.translate(cx + shakeX, cy + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx + this.offsetX, -cy + this.offsetY);
    ctx.scale(this.scale, this.scale);

    // 3) Top 42%: 2D Battle Diorama
    this.drawBattleZone(ctx, frame);

    // 4) Bottom 58%: 2D Carved Staff Board
    ctx.save();
    ctx.translate(frame.boardShakeX || 0, frame.boardShakeY || 0);
    this.drawStaffBoard(ctx, frame);
    ctx.restore();

    // 5) Global 2D VFX (bolts, arcs, projectiles, particles, shockwaves, popups, slow-mo motes)
    this.drawVfx(ctx, frame);

    ctx.restore();
  }

  drawCobblePattern(ctx, x, y, w, h, scale) {
    const bw = Math.max(24, 44 * scale);
    const bh = Math.max(18, 30 * scale);
    const rows = Math.ceil(h / bh) + 1;
    const cols = Math.ceil(w / bw) + 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.strokeStyle = '#111820';
    for (let r = 0; r < rows; r++) {
      const ox = (r % 2) * (bw * 0.5);
      for (let c = -1; c < cols; c++) {
        const bx = x + c * bw + ox;
        const by = y + r * bh;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#243242' : '#1f2b3a';
        roundRectPath(ctx, bx + 2, by + 2, bw - 4, bh - 4, 6 * scale);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ==================== BATTLE ZONE (MODERN HI-BIT PIXEL ART BACKDROP) ====================
  withBgTransform(ctx, fn) {
    const bg = this._bgRect || { x: 0, y: 0, w: STAGE_W, h: BATTLE_SPLIT_Y };
    ctx.save();
    ctx.translate(bg.x, bg.y);
    ctx.scale(bg.w / STAGE_W, bg.h / BATTLE_SPLIT_Y);
    fn();
    ctx.restore();
  }

  drawBattleZone(ctx, frame) {
    const t = frame.time;

    // 1) Painted Hi-Bit Pixel Art Biome Backdrop & Stone Wizard Tower (smart uniform cover, zero mirroring)
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const activeEntry = this.bgImages[this.activeBiome];
    const fallbackEntry = this.bgImages['Опушка'];
    const bgEntry = (activeEntry && activeEntry.ready) ? activeEntry : (fallbackEntry && fallbackEntry.ready ? fallbackEntry : null);
    const skyCols = BIOME_SKY_GRADIENTS[this.activeBiome] || BIOME_SKY_GRADIENTS['Опушка'];

    const visLeft = -this.offsetX / this.scale;
    const visRight = (this.viewW - this.offsetX) / this.scale;
    const visTop = -this.offsetY / this.scale;
    const visW = visRight - visLeft;

    const skyGrad = ctx.createLinearGradient(0, Math.min(-60, visTop), 0, 20);
    skyGrad.addColorStop(0, skyCols[0]);
    skyGrad.addColorStop(1, skyCols[1]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(visLeft - 2, Math.min(-60, visTop) - 2, visW + 4, BATTLE_SPLIT_Y - Math.min(-60, visTop) + 4);

    if (bgEntry) {
      const bgImg = bgEntry.img;
      const iw = bgImg.naturalWidth;
      const ih = bgImg.naturalHeight;
      // Keep the battle backdrop strictly bounded vertically so the wizard & tower roof NEVER get cropped.
      // Never duplicate or stretch image slices into side/top margins!
      const availH = BATTLE_SPLIT_Y - Math.min(0, visTop);
      const maxDrawW = availH * (iw / ih);
      const drawW = Math.max(STAGE_W, Math.min(visW, maxDrawW));
      const drawH = drawW * (ih / iw);
      const drawX = (STAGE_W - drawW) * 0.5;
      const drawY = BATTLE_SPLIT_Y - drawH;
      this._bgRect = { x: drawX, y: drawY, w: drawW, h: drawH };

      // 1) Clean dark-walnut letterbox margins on ultra-wide / short screens (zero duplicated scenery)
      if (visLeft < drawX || visRight > drawX + drawW) {
        ctx.fillStyle = '#150d08';
        if (visLeft < drawX) {
          ctx.fillRect(visLeft - 2, Math.min(-60, visTop) - 2, drawX - visLeft + 4, BATTLE_SPLIT_Y - Math.min(-60, visTop) + 4);
        }
        if (visRight > drawX + drawW) {
          ctx.fillRect(drawX + drawW - 2, Math.min(-60, visTop) - 2, visRight - (drawX + drawW) + 4, BATTLE_SPLIT_Y - Math.min(-60, visTop) + 4);
        }
      }

      // 2) Main crisp painted biome backdrop & wizard tower (drawn ONCE, zero stretching)
      ctx.drawImage(bgImg, 0, 0, iw, ih, drawX, drawY, drawW, drawH);

      // 3) Soft sky-blend feather at the top edge of bgImg when tall viewport shows sky above drawY
      if (visTop < drawY - 1) {
        const featherH = 44;
        const topFade = ctx.createLinearGradient(0, drawY, 0, drawY + featherH);
        topFade.addColorStop(0, skyCols[1]);
        topFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = topFade;
        ctx.fillRect(drawX, drawY - 1, drawW, featherH + 1);
      }

      // 4) Subtle dark vignette + crisp walnut border on left/right edges when letterboxed
      if (visLeft < drawX - 1) {
        const lFade = ctx.createLinearGradient(drawX, 0, drawX + 26, 0);
        lFade.addColorStop(0, 'rgba(21, 13, 8, 0.85)');
        lFade.addColorStop(1, 'rgba(21, 13, 8, 0)');
        ctx.fillStyle = lFade;
        ctx.fillRect(drawX, drawY, 26, drawH);
      }
      if (visRight > drawX + drawW + 1) {
        const rFade = ctx.createLinearGradient(drawX + drawW, 0, drawX + drawW - 26, 0);
        rFade.addColorStop(0, 'rgba(21, 13, 8, 0.85)');
        rFade.addColorStop(1, 'rgba(21, 13, 8, 0)');
        ctx.fillStyle = rFade;
        ctx.fillRect(drawX + drawW - 26, drawY, 26, drawH);
      }
    } else {
      this._bgRect = { x: 0, y: 0, w: STAGE_W, h: BATTLE_SPLIT_Y };
    }
    ctx.restore();

    // 2) Scorched-earth burning lava crater on dirt road (Meteor Ultimate — 32-Bit Arcade sprite!)
    for (const b of this.burns) {
      const craterImg = arcade.get('crater');
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (craterImg) {
        const pulse = 1 + 0.03 * Math.sin(t * 5.2);
        const w = 136 * pulse;
        const h = w * (craterImg.naturalHeight / craterImg.naturalWidth);
        ctx.globalAlpha = Math.min(1, b.remaining * 1.4);
        ctx.drawImage(craterImg, b.x - w / 2, GROUND_Y - h * 0.64, w, h);
      } else {
        ctx.fillStyle = '#24120c';
        ctx.beginPath();
        ctx.ellipse(b.x, GROUND_Y + 4, b.radius * 0.7, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2b) 16-Bit Bubbling Acid / Poison Puddles (Poison T2)
    const pudImg = arcade.get('poisonPuddle');
    for (const pz of (frame.poisonZones || [])) {
      const a = Math.min(1, pz.life * 1.3);
      ctx.save();
      ctx.globalAlpha = a * 0.94;
      if (pudImg) {
        ctx.imageSmoothingEnabled = false;
        const pulse = 1 + 0.03 * Math.sin(t * 5.2 + pz.x * 0.05);
        const w = Math.round(pz.radius * 1.75 * pulse);
        const h = Math.round(w * (pudImg.naturalHeight / pudImg.naturalWidth) * 0.56);
        ctx.drawImage(pudImg, Math.round(pz.x - w * 0.5), Math.round(GROUND_Y - h * 0.56), w, h);
      } else {
        ctx.fillStyle = '#4c1b70';
        ctx.beginPath();
        ctx.ellipse(pz.x, GROUND_Y + 4, pz.radius * 0.86, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8ef030';
        ctx.beginPath();
        ctx.ellipse(pz.x, GROUND_Y + 3, pz.radius * 0.68, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 4; i++) {
        const bx = pz.x + Math.sin(t * 2.1 + i * 1.9) * (pz.radius * 0.48);
        const phase = ((t * 1.4 + i * 0.23) % 1);
        const by = GROUND_Y - 2 - phase * 22;
        ctx.fillStyle = i % 2 === 0 ? '#d8ff78' : '#c978ff';
        ctx.beginPath();
        ctx.arc(bx, by, 3.0 * (1 - phase * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2c) Stage Mini-Ballista (from ПОДМОГА L >= 9) tucked on background layer behind the tilted gate spikes
    if (frame.ballista) {
      const bAlpha = Math.max(0, Math.min(1, (frame.ballista.life ?? 6) / 0.7));
      this.withBgTransform(ctx, () => {
        this.drawMiniBallista(ctx, frame.ballista.x, 348, t, bAlpha);
      });
    }

    // 3) Dynamic Tower Gate overlays (impact flash, damage cracks, Armory iron bands & wall-mounted spikes)
    this.drawTowerGateOverlays(ctx, frame);

    // 3b) Active 3-Tier Hi-Bit Spiked Stone Barricade (stands cleanly in front of crossbow & ballista!)
    if (frame.state.stoneWallHp > 0 && frame.state.stoneWallTimer > 0) {
      this.drawStoneBarricade(
        ctx,
        frame.stoneWallX || 454,
        GROUND_Y + 4,
        frame.state.stoneWallHp,
        frame.state.stoneWallMaxHp,
        frame.state.stoneWallTier || 1,
        t
      );
    }

    // 4) Live animated Hi-Bit Wizard standing INSIDE the balcony + real wooden railing over his legs (locked to bg tower!)
    this.withBgTransform(ctx, () => {
      this.drawWizard(ctx, WIZARD_BALCONY_X, WIZARD_BALCONY_Y, frame.wizard, t);
      if (this.railingReady) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.railingImg, RAILING_RECT.x, RAILING_RECT.y, RAILING_RECT.w, RAILING_RECT.h);
        ctx.restore();
      }
      // 4b) Mobile-only Gate HP & Shield bar anchored directly above the wizard tower
      if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
        this.drawTowerMobileHpBar(ctx, frame.state);
      }
      // 5) Permanent 3-Tier Hi-Bit Siege Crossbow on foreground layer to the right of the tower gate
      if (frame.state.upgrades.tower_crossbow > 0) {
        this.drawTowerCrossbow(ctx, 666, 384, frame.state.upgrades.tower_crossbow, frame.crossbowRecoil || 0);
      }
    });

    // 7) Allied Goblins & Enemies marching along the hi-bit cobblestone-dirt road
    for (const a of frame.allies) {
      this.drawAllyGoblin(ctx, a, t);
    }
    for (const e of frame.enemies) {
      this.drawEnemy(ctx, e, t);
    }

    // 8) Active Shield Dome around tower (locked to bg tower!)
    if (frame.state.shieldHp > 0 && frame.state.shieldTimer > 0) {
      this.withBgTransform(ctx, () => {
        this.drawTowerDome(ctx, frame.state.shieldTier, frame.state.shieldHp / Math.max(1, frame.state.shieldMaxHp), t);
      });
    }

    // 9) Active Storm Clouds (Lightning T3)
    for (const sc of (frame.stormClouds || [])) {
      this.drawStormCloud(ctx, sc.x, sc.y, Math.min(1, sc.life * 1.2), t);
    }

    // 10) Active Blizzard Weather (Frost T3)
    if (frame.blizzardTimer > 0) {
      const ba = Math.min(1, frame.blizzardTimer * 0.8);
      ctx.save();
      ctx.fillStyle = `rgba(170, 238, 255, ${0.14 * ba})`;
      ctx.fillRect(-100, 0, STAGE_W + 200, BATTLE_SPLIT_Y);
      ctx.fillStyle = `rgba(235, 252, 255, ${0.85 * ba})`;
      for (let i = 0; i < 36; i++) {
        const sx = (((i * 67 - t * 230) % (STAGE_W + 120)) + (STAGE_W + 120)) % (STAGE_W + 120) - 60;
        const sy = ((i * 43 + t * 140) % (BATTLE_SPLIT_Y - 12));
        const r = 2 + (i % 3);
        ctx.fillRect(sx, sy, r, r);
      }
      ctx.restore();
    }

    // 9) Clean carved wooden divider bar separating Battle Zone from Staff Board
    ctx.fillStyle = '#472a18';
    ctx.fillRect(-220, BATTLE_SPLIT_Y - 8, STAGE_W + 440, 12);
    ctx.fillStyle = '#6d4426';
    ctx.fillRect(-220, BATTLE_SPLIT_Y - 8, STAGE_W + 440, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-220, BATTLE_SPLIT_Y - 8);
    ctx.lineTo(STAGE_W + 220, BATTLE_SPLIT_Y - 8);
    ctx.moveTo(-220, BATTLE_SPLIT_Y + 4);
    ctx.lineTo(STAGE_W + 220, BATTLE_SPLIT_Y + 4);
    ctx.stroke();
  }

  drawTowerMobileHpBar(ctx, state) {
    if (!state) return;
    const hp = Math.max(0, Math.ceil(state.gateHp));
    const maxHp = Math.max(1, state.maxGateHp || 120);
    const ratio = Math.max(0, Math.min(1, hp / maxHp));

    const barW = 148;
    const barH = 22;
    // Place centered in the top battle sky cleanly between the left wave pill and right 1x/pause buttons
    const cx = STAGE_W * 0.5;
    const topPx = (16 - this.offsetY) / Math.max(0.25, this.scale);
    const barY = Math.max(topPx, 8);
    const barX = cx - barW / 2;

    ctx.save();
    // Carved dark walnut & brass frame
    ctx.fillStyle = '#180f0a';
    roundRectPath(ctx, barX - 3, barY - 3, barW + 6, barH + 6, 7);
    ctx.fill();
    ctx.strokeStyle = '#c89643';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner track
    ctx.fillStyle = '#2d1c14';
    roundRectPath(ctx, barX, barY, barW, barH, 4);
    ctx.fill();

    // Ruby HP fill
    if (ratio > 0) {
      const fillW = Math.max(6, barW * ratio);
      const grad = ctx.createLinearGradient(0, barY, 0, barY + barH);
      grad.addColorStop(0, '#ec5e48');
      grad.addColorStop(0.55, '#c93424');
      grad.addColorStop(1, '#8c1d13');
      ctx.fillStyle = grad;
      roundRectPath(ctx, barX, barY, fillW, barH, 4);
      ctx.fill();

      // Top highlight
      ctx.fillStyle = 'rgba(255, 224, 198, 0.25)';
      ctx.fillRect(barX + 2, barY + 2, Math.max(0, fillW - 4), 4);
    }

    // Crisp HP value text
    ctx.font = '700 13px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#140b06';
    ctx.fillText(`${hp}/${maxHp}`, cx, barY + barH / 2 + 1.5);
    ctx.fillStyle = '#fff8eb';
    ctx.fillText(`${hp}/${maxHp}`, cx, barY + barH / 2 + 0.5);

    // Optional active shield bar directly below HP bar
    if (state.shieldHp > 0 && state.shieldTimer > 0) {
      const shMax = Math.max(100, state.shieldMaxHp || state.shieldHp);
      const shRatio = Math.max(0.05, Math.min(1, state.shieldHp / shMax));
      const shY = barY + barH + 6;
      const shH = 16;

      ctx.fillStyle = '#101824';
      roundRectPath(ctx, barX - 2, shY - 2, barW + 4, shH + 4, 5);
      ctx.fill();
      ctx.strokeStyle = '#74c4f5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const shGrad = ctx.createLinearGradient(0, shY, 0, shY + shH);
      shGrad.addColorStop(0, '#62c4ff');
      shGrad.addColorStop(1, '#1e69b0');
      ctx.fillStyle = shGrad;
      roundRectPath(ctx, barX, shY, barW * shRatio, shH, 3);
      ctx.fill();

      ctx.font = '700 11px Nunito, sans-serif';
      ctx.fillStyle = '#091524';
      ctx.fillText(`${Math.ceil(state.shieldHp)} · ${state.shieldTimer.toFixed(0)}с`, cx, shY + shH / 2 + 1);
      ctx.fillStyle = '#edf8ff';
      ctx.fillText(`${Math.ceil(state.shieldHp)} · ${state.shieldTimer.toFixed(0)}с`, cx, shY + shH / 2);
    }
    ctx.restore();
  }

  drawTowerGateOverlays(ctx, frame) {
    const state = frame.state;
    const bg = this._bgRect || { x: 0, y: 0, w: STAGE_W, h: BATTLE_SPLIT_Y };
    const gate = BIOME_GATE_RECTS[this.activeBiome] || BIOME_GATE_RECTS['Опушка'];
    const s = bg.w / STAGE_W;
    const gx = bg.x + bg.w * (gate.gx / STAGE_W);
    const gy = bg.y + bg.h * (gate.gy / BATTLE_SPLIT_Y);
    const recoil = frame.doorRecoil * 4 * s;
    const hw = gate.w * 0.5;

    ctx.save();
    ctx.translate(gx + recoil, gy);
    ctx.scale(s, s);

    // Subtle wooden recoil hit flash when damaged
    if (frame.doorRecoil > 0.15) {
      ctx.fillStyle = `rgba(255, 224, 165, ${frame.doorRecoil * 0.45})`;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-hw, -(gate.h - hw));
      ctx.arc(0, -(gate.h - hw), hw, Math.PI, 0);
      ctx.lineTo(hw, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Armory Upgrade: Modern Hi-Bit Forged-Iron Arched Gate Straps ("Стяжки ворот")
    if (state.upgrades.tower_reinforce > 0) {
      const bandsImg = arcade.get('gateBands');
      if (bandsImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Match the subtle 3/4 perspective slope of the stone threshold
        ctx.transform(1, 0.04, 0, 1, 0, 0);
        ctx.drawImage(bandsImg, -hw, -gate.h, gate.w, gate.h);
        ctx.restore();
      }
    }

    // Armory Upgrade: Modern Hi-Bit Bolted Steel Gate Spikes ("Шипы ворот")
    // Tilted slightly (+7.5 deg) to hug the tapered stone wall of the castle tower
    if (state.upgrades.tower_spikes > 0) {
      const spImg = arcade.get('gateSpikes');
      if (spImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.translate(-hw - 3, 2);
        ctx.rotate(0.13);
        ctx.drawImage(spImg, -38, -66, 38, 66);
        ctx.restore();
      }
    }

    // Progressive damage cracks when Gate HP drops below 72%
    const hpRatio = state.gateHp / state.maxGateHp;
    if (hpRatio < 0.72) {
      ctx.strokeStyle = '#170d07';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, -42);
      ctx.lineTo(-3, -30);
      ctx.lineTo(-8, -18);
      if (hpRatio < 0.4) {
        ctx.moveTo(9, -46);
        ctx.lineTo(2, -32);
        ctx.lineTo(10, -14);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  drawTowerCrossbow(ctx, x, y, level = 1, recoil = 0) {
    const tier = Math.min(3, Math.max(1, level));
    const key = tier === 3 ? 'crossbowT3' : tier === 2 ? 'crossbowT2' : 'crossbowT1';
    const cbImg = arcade.get(key) || arcade.get('crossbow');
    const biome = this.activeBiome || 'Опушка';

    ctx.save();
    ctx.translate(x, y);

    // 1) Biome-matched soft cast shadow + tight contact shadow beneath wooden trestle feet
    const shadowCol = biome === 'Ледник'
      ? 'rgba(22, 42, 68, 0.34)'
      : biome === 'Цитадель'
        ? 'rgba(14, 8, 8, 0.48)'
        : 'rgba(26, 22, 12, 0.36)';
    ctx.fillStyle = shadowCol;
    ctx.beginPath();
    ctx.ellipse(2, 2.5, 48, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(14, 10, 6, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-1, 2, 36, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2) Hi-bit 3-tier siege crossbow sprite positioned behind the left flank of the tower
    const kickX = recoil * 3.8;
    if (cbImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const w = 96;
      const h = Math.round(w * (cbImg.naturalHeight / cbImg.naturalWidth));
      ctx.drawImage(cbImg, Math.round(-w * 0.5 + kickX), -h + 5, w, h);
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#854e24';
      ctx.fillRect(-30 + kickX, -36, 60, 30);
      ctx.strokeRect(-30 + kickX, -36, 60, 30);
    }

    // 3) Environmental ground tufts / pebbles / snow overlapping wooden feet so it blends into the backdrop!
    if (biome === 'Ледник') {
      ctx.fillStyle = '#d7eefc';
      ctx.beginPath();
      ctx.ellipse(-24, 3.5, 13, 4, -0.1, 0, Math.PI * 2);
      ctx.ellipse(23, 4, 14, 4.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9ec7e3';
      ctx.fillRect(-34, 4.5, 16, 2);
      ctx.fillRect(15, 5, 17, 2);
    } else if (biome === 'Цитадель') {
      ctx.fillStyle = '#3b2c2a';
      ctx.fillRect(-34, 2, 13, 4);
      ctx.fillRect(16, 2.5, 16, 4);
      ctx.fillStyle = '#5c4642';
      ctx.fillRect(-31, 1.5, 8, 2);
      ctx.fillRect(20, 2, 9, 2);
    } else if (biome === 'Перевал') {
      ctx.fillStyle = '#9b7b48';
      ctx.fillRect(-35, 2, 13, 3.5);
      ctx.fillRect(16, 2.5, 15, 3.5);
      ctx.fillStyle = '#c8a76a';
      ctx.fillRect(-32, 1.5, 8, 1.8);
      ctx.fillRect(19, 2, 9, 1.8);
      ctx.fillStyle = '#6c7330';
      ctx.fillRect(-30, -3, 2.5, 6);
      ctx.fillRect(-26, -1.5, 2.5, 4.5);
      ctx.fillRect(24, -3, 2.5, 6);
    } else {
      // Опушка: sunlit olive-green meadow grass blades & pebbles hugging the wooden feet
      ctx.fillStyle = '#4c6e24';
      ctx.fillRect(-33, -3, 2.5, 7);
      ctx.fillRect(-29, -5.5, 2.5, 8.5);
      ctx.fillRect(-23, -2, 2.5, 6);
      ctx.fillRect(18, -3, 2.5, 7);
      ctx.fillRect(24, -4.5, 2.5, 7.5);
      ctx.fillRect(30, -2, 2.5, 6);
      ctx.fillStyle = '#7ba139';
      ctx.fillRect(-29, -5.5, 2, 3.5);
      ctx.fillRect(24, -4.5, 2, 3.5);
    }

    ctx.restore();
  }

  drawWizard(ctx, x, y, wiz, t) {
    const cheerHop = wiz.state === 'cheer' ? -Math.abs(Math.sin(t * 9)) * 6 : 0;
    let animState = 'walk';
    if (wiz.state === 'flinch') {
      animState = 'hurt';
    } else if (wiz.state === 'cast') {
      animState = wiz.timer > 0.48 ? 'attack_windup' : 'attack_strike';
    }
    sprites.draw(ctx, 'wizard', animState, t, x, y + cheerHop, {
      scale: 0.64,
      hitFlash: wiz.state === 'flinch' && wiz.timer > 0.34
    });
  }

  drawTowerDome(ctx, tier, ratio, t) {
    const key = tier >= 3 ? 'domeGold' : tier === 2 ? 'domeIce' : 'domeMana';
    const img = arcade.get(key);
    ctx.save();
    ctx.translate(TOWER_X - 24, GROUND_Y - 12);
    const pulse = 1 + 0.018 * Math.sin(t * 2.8);
    ctx.scale(pulse, pulse);
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0.42, Math.min(0.95, 0.52 + ratio * 0.43));
      const w = tier >= 3 ? 236 : 216;
      const h = w * (img.naturalHeight / img.naturalWidth);
      ctx.drawImage(img, -w / 2, -h + 18, w, h);
    } else {
      ctx.strokeStyle = tier >= 3 ? '#ffd24d' : '#52d6ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -64, 110, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 2D SPRITE-SHEET ENEMIES & ALLIES ====================
  drawEnemy(ctx, e, t) {
    const x = e.x;
    const baseY = e.def.flying ? 156 : GROUND_Y + e.yOff;
    const hitFlash = e.hitFlashTimer > 0;
    const slowed = e.slowTimer > 0;
    const isMoving = !e.atRange;
    const animState = e.animState || 'walk';
    const animTime = e.animTime || 0;
    const kin = sprites.getWalkKinematics(e.type, animState, animTime, isMoving);

    ctx.save();
    ctx.translate(x, baseY);

    // Dynamic ground contact shadow scaled to hop / levitation / flight height
    if (!e.def.flying) {
      const shRx = (e.type === 'battering_ram' ? 44 : 20) * kin.shadowScale;
      const shRy = 6 * kin.shadowScale;
      ctx.fillStyle = `rgba(20, 32, 16, ${e.type === 'ice_mage' ? 0.24 : 0.34})`;
      ctx.beginPath();
      ctx.ellipse(0, 3, shRx, shRy, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(20, 32, 16, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, GROUND_Y - baseY + 6, 34 * kin.shadowScale, 7 * kin.shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw sprite frame from assets/characters_sheet.png with full gait kinematics
    sprites.draw(ctx, e.type, animState, animTime, 0, 0, {
      hitFlash,
      slowed: slowed || e.freezeTimer > 0,
      isMoving: isMoving && e.freezeTimer <= 0 && e.stunTimer <= 0
    });

    // Elemental status overlays on enemy
    if (e.freezeTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(110, 235, 255, 0.42)';
      ctx.strokeStyle = '#dffbff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-24, 4); ctx.lineTo(-28, -32); ctx.lineTo(-10, -56);
      ctx.lineTo(14, -58); ctx.lineTo(28, -30); ctx.lineTo(24, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (e.poisonTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.5 + i * 0.33) % 1;
        const px = Math.sin(t * 3 + i * 2.1) * 14;
        const py = -12 - ph * 46;
        ctx.fillStyle = i % 2 === 0 ? '#a8ff47' : '#c66bff';
        ctx.beginPath(); ctx.arc(px, py, 3.2 * (1 - ph * 0.4), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (e.goldMarkTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe159';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -64 + Math.sin(t * 5) * 2.5, 18, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (e.blindTimer > 0 || e.stunTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = t * 6 + i * (Math.PI * 2 / 3);
        const sx = Math.cos(ang) * 16;
        const sy = -58 + Math.sin(ang) * 5;
        ctx.fillStyle = e.stunTimer > 0 ? '#ffe64d' : '#fff7cf';
        ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
      }
    }

    // In-canvas crisp HP Bar & circular attack telegraph directly above sprite
    const topY = (e.type === 'dragon' ? -66 : e.type === 'knight' || e.type === 'ice_mage' ? -96 : e.type === 'battering_ram' ? -84 : -72) + kin.bobY * 0.45;
    const barW = e.type === 'dragon' || e.type === 'battering_ram' ? 58 : 46;
    ctx.fillStyle = '#18100c';
    roundRectPath(ctx, -barW / 2 - 2, topY - 2, barW + 4, 10, 4);
    ctx.fill();
    const hpPct = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = e.type === 'dragon' || e.type === 'battering_ram' ? '#e8532a' : '#58c93a';
    roundRectPath(ctx, -barW / 2, topY, barW * hpPct, 6, 2.5);
    ctx.fill();

    // Circular attack telegraph ring
    if (e.atRange && e.telegraphProgress > 0.06) {
      const ty = topY - 18;
      ctx.fillStyle = 'rgba(20, 12, 8, 0.55)';
      ctx.beginPath(); ctx.arc(0, ty, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.type === 'dragon' ? '#ff4622' : e.type === 'ice_mage' ? '#58e4ff' : '#ffa126';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, ty, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, e.telegraphProgress));
      ctx.stroke();
    }

    ctx.restore();
  }

  drawAllyGoblin(ctx, a, t) {
    ctx.save();
    ctx.translate(a.x, GROUND_Y + a.yOff);
    ctx.fillStyle = 'rgba(20, 32, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    sprites.draw(ctx, 'ally_goblin', a.animState || 'walk', a.animTime || t, 0, 0, {
      scale: a.role === 'warrior' ? 0.62 : 0.56
    });
    ctx.restore();
  }

  drawMiniBallista(ctx, x, y, t, alpha = 1) {
    const img = arcade.get('ballista');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20, 32, 16, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 30, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      ctx.imageSmoothingEnabled = true;
      const w = 78;
      const h = w * (img.naturalHeight / img.naturalWidth);
      ctx.drawImage(img, -w * 0.5, -h + 4, w, h);
    } else {
      ctx.fillStyle = '#854f24';
      ctx.fillRect(-22, -24, 44, 16);
    }
    ctx.restore();
  }

  drawStoneBarricade(ctx, x, y, hp, maxHp, tier = 1, t = 0) {
    const wallTier = Math.min(3, Math.max(1, tier));
    const key = wallTier === 3 ? 'stoneWallT3' : wallTier === 2 ? 'stoneWallT2' : 'stoneWallT1';
    const img = arcade.get(key);
    const biome = this.activeBiome || 'Опушка';

    ctx.save();
    ctx.translate(x, y);

    // Biome-matched grounded shadow (scaled for imposing barricade size)
    const shadowCol = biome === 'Ледник' ? 'rgba(22, 42, 68, 0.36)' : 'rgba(18, 16, 10, 0.44)';
    const w = wallTier === 3 ? 116 : wallTier === 2 ? 104 : 92;
    ctx.fillStyle = shadowCol;
    ctx.beginPath();
    ctx.ellipse(3, 2.5, w * 0.48, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    let topY = -92;
    if (img) {
      ctx.imageSmoothingEnabled = false;
      const h = Math.round(w * (img.naturalHeight / img.naturalWidth));
      topY = -h + 5;
      ctx.drawImage(img, Math.round(-w * 0.5), topY, w, h);
    } else {
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#8a6f52';
      roundRectPath(ctx, -28, -84, 56, 84, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Grounded tufts/snow/ash overlapping the base of the stone barricade
    if (biome === 'Ледник') {
      ctx.fillStyle = '#d7eefc';
      ctx.beginPath();
      ctx.ellipse(-26, 3.5, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(24, 4, 14, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (biome === 'Цитадель') {
      ctx.fillStyle = '#3b2c2a';
      ctx.fillRect(-34, 2, 16, 3.5);
      ctx.fillRect(16, 2, 16, 3.5);
    } else if (biome === 'Перевал') {
      ctx.fillStyle = '#9b7b48';
      ctx.fillRect(-32, 2, 14, 3);
      ctx.fillRect(16, 2, 14, 3);
    } else {
      ctx.fillStyle = '#4c6e24';
      ctx.fillRect(-32, -2, 2.5, 6);
      ctx.fillRect(-27, -4, 2.5, 7);
      ctx.fillRect(22, -2, 2.5, 6);
      ctx.fillRect(28, -3.5, 2.5, 6.5);
    }

    // Crisp HP bar above the stone barricade
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const barY = topY - 12;
    ctx.fillStyle = '#18100c';
    roundRectPath(ctx, -28, barY, 56, 8, 3);
    ctx.fill();
    ctx.fillStyle = wallTier === 3 ? '#ffd24d' : '#e8a43a';
    roundRectPath(ctx, -26, barY + 2, 52 * ratio, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  drawStormCloud(ctx, x, y, alpha, t) {
    const cloudImg = arcade.get('stormCloud');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x + Math.sin(t * 1.4) * 18, y + Math.sin(t * 2.6) * 3);
    if (cloudImg) {
      ctx.imageSmoothingEnabled = false;
      const w = 186;
      const h = Math.round(w * (cloudImg.naturalHeight / cloudImg.naturalWidth));
      ctx.drawImage(cloudImg, Math.round(-w * 0.5), Math.round(-h * 0.5), w, h);
    } else {
      ctx.fillStyle = '#334057';
      roundRectPath(ctx, -56, -16, 112, 34, 14);
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== CARVED 2D STAFF BOARD ====================
  drawStaffBoard(ctx, frame) {
    const t = frame.time;
    const { x, y, w, h } = BOARD_RECT;

    // Board drop shadow on cobblestones
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRectPath(ctx, x + 4, y + 10, w, h, 18);
    ctx.fill();

    // Carved Walnut Wood Board Body (Seamless 32-Bit Arcade Plank Texture!)
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.clip();
    const woodImg = arcade.get('boardWood');
    if (woodImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const pw = 216;
      const ph = 50;
      for (let ty = y; ty < y + h; ty += ph) {
        for (let tx = x; tx < x + w; tx += pw) {
          ctx.drawImage(woodImg, tx, ty, pw + 1, ph + 1);
        }
      }
      // Subtle top/bottom vignette for 3D board bevel
      const bv = ctx.createLinearGradient(x, y, x, y + h);
      bv.addColorStop(0, 'rgba(255, 224, 170, 0.1)');
      bv.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      bv.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      ctx.fillStyle = bv;
      ctx.fillRect(x, y, w, h);
    } else {
      ctx.fillStyle = '#522f18';
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();

    // Thick dark ink outline + inner brass bevel trim
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(222, 176, 102, 0.42)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, x + 6, y + 6, w - 12, h - 12, 10);
    ctx.stroke();

    // 4 Hammered 32-Bit Arcade Brass Corner Brackets
    const cornerImg = arcade.get('boardCorner');
    if (cornerImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const cs = 54;
      // TL
      ctx.drawImage(cornerImg, x - 3, y - 3, cs, cs);
      // TR
      ctx.save(); ctx.translate(x + w + 3, y - 3); ctx.scale(-1, 1); ctx.drawImage(cornerImg, 0, 0, cs, cs); ctx.restore();
      // BL
      ctx.save(); ctx.translate(x - 3, y + h + 3); ctx.scale(1, -1); ctx.drawImage(cornerImg, 0, 0, cs, cs); ctx.restore();
      // BR
      ctx.save(); ctx.translate(x + w + 3, y + h + 3); ctx.scale(-1, -1); ctx.drawImage(cornerImg, 0, 0, cs, cs); ctx.restore();
      ctx.restore();
    }

    // Recessed 5x5 Grid Pit
    const gridW = GRID_COLS * CELL_SIZE;
    const gridH = GRID_ROWS * CELL_SIZE;
    ctx.fillStyle = '#1e130c';
    roundRectPath(ctx, GRID_ORIGIN_X - 8, GRID_ORIGIN_Y - 8, gridW + 16, gridH + 16, 10);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();

    // 5x5 Carved 32-Bit Stone Socket Cells (high-quality anti-swim downsampling)
    const sockImg = arcade.get('boardSocket');
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const sx = GRID_ORIGIN_X + c * CELL_SIZE;
        const sy = GRID_ORIGIN_Y + r * CELL_SIZE;
        if (sockImg) {
          ctx.drawImage(sockImg, sx + 1, sy + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#362216' : '#301d12';
          roundRectPath(ctx, sx + 3, sy + 3, CELL_SIZE - 6, CELL_SIZE - 6, 6);
          ctx.fill();
        }

        // Tutorial pulse guide on target cell if active
        if (frame.tutorialHighlightCell && frame.tutorialHighlightCell.col === c && frame.tutorialHighlightCell.row === r) {
          const pAlpha = 0.5 + 0.35 * Math.sin(t * 6);
          ctx.strokeStyle = `rgba(245, 206, 98, ${pAlpha})`;
          ctx.lineWidth = 3;
          roundRectPath(ctx, sx + 4, sy + 4, CELL_SIZE - 8, CELL_SIZE - 8, 6);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Left Mana Crystal + Seamless Stone Inlet Spout into [0,2]
    const entryEnergized = !!frame.evalRes?.energized?.has('0,2');
    const entryCircuitGlow = !!frame.evalRes?.allCircuitKeys?.has('0,2');
    this.drawManaCrystal(ctx, t, entryEnergized, entryCircuitGlow);

    // Optional Stone Board Guard rim around the 5x5 pit
    if (frame.state.boardGuardTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(245, 198, 92, ${0.55 + 0.3 * Math.sin(t * 6)})`;
      ctx.lineWidth = 4;
      roundRectPath(ctx, GRID_ORIGIN_X - 10, GRID_ORIGIN_Y - 10, gridW + 20, gridH + 20, 12);
      ctx.stroke();
      ctx.restore();
    }

    // Optional Wind Ultimate "+2" next-chain badge near Mana Crystal
    if (frame.state.nextChainBonus > 0) {
      ctx.save();
      ctx.fillStyle = '#133d34';
      ctx.strokeStyle = '#6ef5cd';
      ctx.lineWidth = 2;
      roundRectPath(ctx, CRYSTAL_POS.x - 24, CRYSTAL_POS.y + 30, 48, 20, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8ffe4';
      ctx.font = '700 12px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${frame.state.nextChainBonus} цепь`, CRYSTAL_POS.x, CRYSTAL_POS.y + 40.5);
      ctx.restore();
    }

    // Right 3 Dynamic Gem Sockets (Top / Mid / Bottom)
    const activeSlots = new Set((frame.evalRes?.circuits || []).map(c => c.slotIndex));
    const equipped = frame.state.equippedGems || DEFAULT_EQUIPPED_GEMS;
    for (const sock of BOARD_SOCKETS) {
      const gemId = equipped[sock.slotIndex] || DEFAULT_EQUIPPED_GEMS[sock.slotIndex];
      const gemDef = GEM_DEFS[gemId] || GEM_DEFS.fire;
      this.drawRuneSocket(ctx, sock, gemDef, activeSlots.has(sock.slotIndex), t);
    }

    // Placed Conduit Tiles + Scorched / Frozen overlays
    const energized = frame.evalRes?.energized;
    const allCircuitKeys = frame.evalRes?.allCircuitKeys;
    const isCircuitPreview = (frame.evalRes?.circuits?.length || 0) > 0;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = frame.grid[r][c];
        const center = this.getCellCenter(c, r);

        if (cell.scorchedTimer > 0) {
          this.drawScorchedCell(ctx, center.x, center.y, cell.scorchedTimer, t);
        }

        if (cell.tile) {
          const key = `${c},${r}`;
          const info = energized ? energized.get(key) : null;
          const slamScale = cell.slamAnim > 0 ? 1 + Math.sin(cell.slamAnim * Math.PI) * 0.14 : 1;
          const slamY = cell.slamAnim > 0 ? -Math.pow(cell.slamAnim, 2) * 14 : 0;
          this.drawConduitTile(
            ctx,
            center.x,
            center.y + slamY,
            cell.tile.type,
            cell.rotAnim,
            slamScale,
            false,
            info,
            isCircuitPreview && allCircuitKeys?.has(key),
            t
          );
        }

        if (cell.frozenTimer > 0) {
          this.drawFrozenOverlay(ctx, center.x, center.y, cell.frozenTimer, t);
        }
      }
    }

    // Hovering Translucent Ghost Tile
    if (frame.ghost) {
      const g = frame.ghost;
      const center = this.getCellCenter(g.col, g.row);
      const key = `${g.col},${g.row}`;
      const info = energized ? energized.get(key) : null;

      // Clean target socket rim
      ctx.strokeStyle = isCircuitPreview ? '#ffd966' : '#65e4ff';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, center.x - CELL_SIZE / 2 + 2, center.y - CELL_SIZE / 2 + 2, CELL_SIZE - 4, CELL_SIZE - 4, 8);
      ctx.stroke();

      this.drawConduitTile(
        ctx,
        center.x,
        center.y - 3,
        g.type,
        g.rotAnim,
        g.scaleSpring,
        true,
        info,
        isCircuitPreview && allCircuitKeys?.has(key),
        t
      );
    }
  }

  drawManaCrystal(ctx, t, entryEnergized = false, entryCircuitGlow = false) {
    const { x, y } = CRYSTAL_POS;
    const pulse = 0.88 + 0.12 * Math.sin(t * 2.6);
    const spoutStartX = x + 22;
    const spoutEndX = GRID_ORIGIN_X + 4; // overlaps cleanly into [0,2] entrance!
    const spoutLen = spoutEndX - spoutStartX;

    // 1) Blue mana ambient wash over left board & column 0
    const wash = ctx.createRadialGradient(x + 12, y - 6, 8, x + 28, y, 136);
    wash.addColorStop(0, entryCircuitGlow ? `rgba(255, 224, 110, ${0.38 * pulse})` : `rgba(74, 212, 255, ${0.42 * pulse})`);
    wash.addColorStop(0.55, `rgba(60, 145, 255, ${0.15 * pulse})`);
    wash.addColorStop(1, 'rgba(60, 145, 255, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(x + 28, y, 136, 0, Math.PI * 2);
    ctx.fill();

    // 2) Seamless Chiseled Granite Conduit Bridge from Crystal Pedestal right into cell [0, 2]!
    this.drawStoneConduitBridge(ctx, spoutStartX - 6, y, spoutLen + 8);

    // 3) Stationary Carved Stone Pedestal (solid masonry bolted to the wooden board!)
    const pedImg = arcade.get('manaPedestal');
    const gemImg = arcade.get('manaGem');
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (pedImg) {
      const pw = 66;
      const ph = pw * (pedImg.naturalHeight / pedImg.naturalWidth);
      // Soft contact shadow under pedestal on wood planks
      ctx.fillStyle = 'rgba(18, 10, 6, 0.36)';
      roundRectPath(ctx, x - pw / 2 + 2, y + ph * 0.32, pw - 2, 10, 5);
      ctx.fill();
      ctx.drawImage(pedImg, x - pw / 2, y - ph * 0.44, pw, ph);
    }
    ctx.restore();

    // 4) Glowing Mana Source Aperture & Continuous Animated Flowing Mana pouring into [0, 2]!
    ctx.save();
    ctx.translate(0, y);
    const streamLen = entryEnergized ? spoutLen + 4 : spoutLen - 5;
    this.drawFlowingManaStrip(ctx, spoutStartX - 4, streamLen, 6.5, t, entryCircuitGlow, 1, 0);

    // Glowing source nozzle flare where mana leaves the pedestal
    const nozzle = ctx.createRadialGradient(spoutStartX, 0, 1, spoutStartX + 4, 0, 15);
    nozzle.addColorStop(0, '#ffffff');
    nozzle.addColorStop(0.45, entryCircuitGlow ? 'rgba(255, 224, 110, 0.85)' : 'rgba(105, 240, 255, 0.85)');
    nozzle.addColorStop(1, 'rgba(40, 180, 255, 0)');
    ctx.fillStyle = nozzle;
    ctx.beginPath();
    ctx.arc(spoutStartX + 2, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    // If [0,2] is still empty, render a soft shimmering mana meniscus + tiny sparks waiting at the entrance!
    if (!entryEnergized) {
      const tipX = spoutStartX + streamLen - 2;
      const tipGlow = ctx.createRadialGradient(tipX, 0, 1, tipX, 0, 11);
      tipGlow.addColorStop(0, '#e8ffff');
      tipGlow.addColorStop(0.55, 'rgba(72, 225, 255, 0.65)');
      tipGlow.addColorStop(1, 'rgba(40, 175, 255, 0)');
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(tipX, 0, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5) Levitating Faceted Blue Mana Crystal hovering smoothly above the stationary stone pedestal!
    const bob = Math.sin(t * 2.1) * 3.0;
    ctx.save();
    // Breathing blue crystal glow pool on top of the stone altar
    const altarGlow = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, 22);
    altarGlow.addColorStop(0, `rgba(128, 244, 255, ${0.65 * pulse})`);
    altarGlow.addColorStop(1, 'rgba(60, 180, 255, 0)');
    ctx.fillStyle = altarGlow;
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 20 - bob * 0.6, 10 - bob * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (gemImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const gw = 44;
      const gh = gw * (gemImg.naturalHeight / gemImg.naturalWidth);
      ctx.drawImage(gemImg, x - gw / 2, y - gh * 0.96 - 4 + bob, gw, gh);
    } else {
      const fallbackImg = arcade.get('manaCrystal');
      if (fallbackImg) {
        const w = 74;
        const h = w * (fallbackImg.naturalHeight / fallbackImg.naturalWidth);
        ctx.drawImage(fallbackImg, x - w / 2, y - h * 0.58 + bob, w, h);
      }
    }

    // Gentle rising arcane micro-sparkles around the levitating crystal
    for (let i = 0; i < 4; i++) {
      const phase = ((t * 0.55 + i * 0.25) % 1);
      const sx = x + Math.sin(t * 1.7 + i * 2.1) * 18;
      const sy = y - 12 - phase * 62;
      const a = Math.sin(phase * Math.PI) * 0.85;
      ctx.fillStyle = i % 2 === 0 ? `rgba(210, 253, 255, ${a})` : `rgba(110, 224, 255, ${a})`;
      const r = 2 + (1 - phase) * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.7, sy); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.7, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawRuneSocket(ctx, sock, gemDef, lit, t) {
    const pos = SOCKET_POS[sock.slotIndex] || SOCKET_POS[0];
    const pulse = lit ? 1 + 0.055 * Math.sin(t * 5.5) : 1;
    const bridgeStartX = GRID_ORIGIN_X + GRID_COLS * CELL_SIZE - 4;
    const bridgeLen = (pos.x - 32) - bridgeStartX;

    // Seamless chiseled stone conduit bridge from col 4 into the brass gem socket
    this.drawStoneConduitBridge(ctx, bridgeStartX, pos.y, bridgeLen + 6);
    if (lit) {
      ctx.save();
      ctx.translate(0, pos.y);
      this.drawFlowingManaStrip(ctx, bridgeStartX - 2, bridgeLen + 6, 6.5, t, true, 1, sock.row * 1.7);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(pulse, pulse);

    // Soft colored elemental halo when energized
    if (lit) {
      const halo = ctx.createRadialGradient(0, 0, 24, 0, 0, 56);
      halo.addColorStop(0, gemDef.hex);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fill();
    }

    // Carved Brass Gem Cradle Bezel (consistent across all 9 gems!)
    ctx.fillStyle = '#1b110b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const bezelGrad = ctx.createLinearGradient(-28, -28, 28, 28);
    bezelGrad.addColorStop(0, lit ? '#ffdf88' : '#d6a44e');
    bezelGrad.addColorStop(0.5, '#9e6b29');
    bezelGrad.addColorStop(1, '#5e3c15');
    ctx.strokeStyle = bezelGrad;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke();

    // Inner recessed dark velvet cradle with subtle gem-color glow
    const wellGrad = ctx.createRadialGradient(0, -4, 4, 0, 0, 28);
    wellGrad.addColorStop(0, lit ? gemDef.hex : '#322015');
    wellGrad.addColorStop(1, '#120a06');
    ctx.fillStyle = wellGrad;
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();

    // 4 tiny riveted brass prongs holding the gemstone
    ctx.fillStyle = '#f2c86b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const rx = Math.cos(ang) * 32;
      const ry = Math.sin(ang) * 32;
      ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Crisp 32-bit transparent faceted Gem sprite centered in the cradle
    const gemImg = arcade.get(gemDef.assetKey);
    if (gemImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const gs = 50;
      ctx.drawImage(gemImg, -gs / 2, -gs / 2, gs, gs);
    } else {
      ctx.fillStyle = gemDef.hex;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Clean Russian label directly underneath socket
    ctx.save();
    ctx.fillStyle = '#1b110b';
    ctx.strokeStyle = lit ? gemDef.hex : 'rgba(214, 174, 110, 0.55)';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, pos.x - 42, pos.y + 42, 84, 20, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5ead4';
    ctx.font = '700 11.5px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gemDef.boardLabel, pos.x, pos.y + 52.5);
    ctx.restore();
  }

  drawConduitTile(ctx, cx, cy, type, rotRad, scale, isGhost, energizedInfo, isCircuitGlow, t) {
    const s = CELL_SIZE - 4;
    const hs = s / 2;
    // Seamless river span reaches exact full CELL_SIZE edges so adjacent tiles have ZERO black break in the mana!
    const fullHalf = CELL_SIZE / 2 + 1;
    const fullSpan = CELL_SIZE + 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(rotRad);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isGhost) ctx.globalAlpha = 0.74;

    // 1) Draw crisp 32-Bit Arcade Textured Conduit Tile PNG (dry granite base; live animated mana flows inside!)
    const keyMap = {
      straight: 'tileStraight',
      curve: 'tileCurve',
      cross: 'tileCross',
      splitter: 'tileSplitter',
      accumulator: 'tileAccumulator'
    };
    const tileImg = arcade.get(keyMap[type] || 'tileStraight');
    if (tileImg) {
      ctx.drawImage(tileImg, -hs, -hs, s, s);
    }

    // 2) True Direction-Aware Animated Pixel-Art Flowing Mana Stream!
    if (energizedInfo) {
      const rotSteps = ((Math.round(rotRad / (Math.PI / 2)) % 4) + 4) % 4;
      const toLocalDir = (worldDir) => (worldDir - rotSteps + 4) % 4;
      const flows = energizedInfo.flows || [];
      const phaseOff = energizedInfo.step || 0;

      ctx.save();
      if (type === 'straight' || type === 'accumulator') {
        // Determine flow direction along local W(3) <-> E(1)
        let dirSign = 1; // +1 = W -> E, -1 = E -> W
        for (const fl of flows) {
          if (toLocalDir(fl.in) === 1) dirSign = -1;
        }
        this.drawFlowingManaStrip(ctx, -fullHalf, fullSpan, 6.5, t, isCircuitGlow, dirSign, phaseOff);
        // Re-draw glowing faceted crystal core on top for Accumulator
        if (type === 'accumulator' && tileImg) {
          ctx.drawImage(
            tileImg,
            tileImg.naturalWidth * 0.25, tileImg.naturalHeight * 0.18,
            tileImg.naturalWidth * 0.50, tileImg.naturalHeight * 0.64,
            -hs * 0.50, -hs * 0.64, s * 0.50, s * 0.64
          );
          // Subtle pulsing crystal halo
          const aGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
          aGlow.addColorStop(0, isCircuitGlow ? 'rgba(255, 240, 150, 0.55)' : 'rgba(130, 245, 255, 0.5)');
          aGlow.addColorStop(1, 'rgba(60, 200, 255, 0)');
          ctx.fillStyle = aGlow;
          ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
        }
      } else if (type === 'curve') {
        // Local curve connects W(3) <-> N(0)
        let flowSign = 1; // +1 = W -> N, -1 = N -> W
        for (const fl of flows) {
          if (toLocalDir(fl.in) === 0) flowSign = -1;
        }
        this.drawFlowingManaCurve(ctx, fullHalf, 6.5, t, isCircuitGlow, flowSign, phaseOff);
      } else if (type === 'splitter') {
        // Local T-splitter connects W(3), N(0), E(1)
        // Determine dominant entry direction so both outgoing arms flow outward!
        let inLocal = 3;
        if (flows.length > 0) inLocal = toLocalDir(flows[0].in);
        if (inLocal === 3) {
          // Entering W -> flows right to E AND curves up to N!
          this.drawFlowingManaStrip(ctx, -fullHalf, fullSpan, 6.0, t, isCircuitGlow, 1, phaseOff);
          ctx.save();
          ctx.rotate(-Math.PI / 2);
          this.drawFlowingManaStrip(ctx, 0, fullHalf, 6.0, t, isCircuitGlow, 1, phaseOff + 0.5);
          ctx.restore();
        } else if (inLocal === 1) {
          // Entering E -> flows left to W AND up to N!
          this.drawFlowingManaStrip(ctx, -fullHalf, fullSpan, 6.0, t, isCircuitGlow, -1, phaseOff);
          ctx.save();
          ctx.rotate(-Math.PI / 2);
          this.drawFlowingManaStrip(ctx, 0, fullHalf, 6.0, t, isCircuitGlow, 1, phaseOff + 0.5);
          ctx.restore();
        } else {
          // Entering N -> flows down to center then splits left to W and right to E!
          ctx.save();
          ctx.rotate(Math.PI / 2);
          this.drawFlowingManaStrip(ctx, -fullHalf, fullHalf + 4, 6.0, t, isCircuitGlow, 1, phaseOff);
          ctx.restore();
          this.drawFlowingManaStrip(ctx, 0, fullHalf, 6.0, t, isCircuitGlow, 1, phaseOff + 0.5);
          this.drawFlowingManaStrip(ctx, -fullHalf, fullHalf, 6.0, t, isCircuitGlow, -1, phaseOff + 0.5);
        }
        // Bright swirling junction orb at the T center
        const jGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 9);
        jGrad.addColorStop(0, '#ffffff');
        jGrad.addColorStop(0.5, isCircuitGlow ? 'rgba(255, 224, 102, 0.8)' : 'rgba(110, 240, 255, 0.85)');
        jGrad.addColorStop(1, 'rgba(60, 200, 255, 0)');
        ctx.fillStyle = jGrad;
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'cross') {
        // Local cross: N(0)<->S(2) underpass + W(3)<->E(1) wooden bridge overpass!
        let localV = false;
        let localH = false;
        let vSign = 1;
        let hSign = 1;
        for (const fl of flows) {
          const li = toLocalDir(fl.in);
          if (li === 0 || li === 2) {
            localV = true;
            vSign = li === 0 ? 1 : -1;
          } else {
            localH = true;
            hSign = li === 3 ? 1 : -1;
          }
        }
        if (localV) {
          ctx.save();
          ctx.rotate(Math.PI / 2);
          this.drawFlowingManaStrip(ctx, -fullHalf, fullSpan, 5.5, t, isCircuitGlow, vSign, phaseOff);
          ctx.restore();
          // Re-draw central wooden bridge arch OVER the vertical underpass stream!
          if (tileImg) {
            ctx.drawImage(
              tileImg,
              0, tileImg.naturalHeight * 0.25,
              tileImg.naturalWidth, tileImg.naturalHeight * 0.50,
              -hs, -hs * 0.50, s, s * 0.50
            );
          }
        }
        if (localH) {
          this.drawFlowingManaStrip(ctx, -fullHalf, fullSpan, 5.5, t, isCircuitGlow, hSign, phaseOff);
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawScorchedCell(ctx, cx, cy, timer, t) {
    const img = arcade.get('cellScorched');
    const s = CELL_SIZE - 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.imageSmoothingEnabled = false;
    if (img) {
      const pulse = 1 + 0.03 * Math.sin(t * 8);
      ctx.drawImage(img, -(s * pulse) / 2, -(s * pulse) / 2 - 4, s * pulse, s * pulse + 4);
    }
    ctx.fillStyle = 'rgba(20, 10, 6, 0.85)';
    roundRectPath(ctx, -14, s / 2 - 18, 28, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#ffe5cc';
    ctx.font = '600 11px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(timer)}с`, 0, s / 2 - 7);
    ctx.restore();
  }

  drawFrozenOverlay(ctx, cx, cy, timer, t) {
    const img = arcade.get('cellFrozen');
    const s = CELL_SIZE + 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.imageSmoothingEnabled = false;
    if (img) {
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
    }
    ctx.fillStyle = 'rgba(12, 35, 54, 0.86)';
    roundRectPath(ctx, -14, s / 2 - 20, 28, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#dffbff';
    ctx.font = '600 10px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(timer)}с`, 0, s / 2 - 9);
    ctx.restore();
  }

  // ==================== 2D VFX DRAWING ====================
  drawVfx(ctx, frame) {
    // Slow-Mo floating arcane dust motes
    if (frame.slowMoAlpha > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(145, 232, 255, ${0.55 * frame.slowMoAlpha})`;
      for (const m of this.motes) {
        ctx.beginPath();
        ctx.arc(m.x + Math.sin(frame.time * 2 + m.phase) * 6, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Circuit light bolts (32-Bit Arcade golden-blue electric bolt!)
    const boltImg = arcade.get('manaBolt');
    for (const b of this.bolts) {
      if (b.curX === undefined) continue;
      ctx.save();
      ctx.translate(b.curX, b.curY);
      ctx.imageSmoothingEnabled = false;
      if (boltImg) {
        const seg = Math.min(b.points.length - 2, Math.floor(b.progress));
        const ang = Math.atan2(b.points[seg + 1].y - b.points[seg].y, b.points[seg + 1].x - b.points[seg].x);
        ctx.rotate(ang);
        ctx.drawImage(boltImg, -46, -18, 60, 36);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Enemy interference arcs (Battle -> Board)
    for (const a of this.arcs) {
      const px = a.start.x + (a.end.x - a.start.x) * a.t;
      const py = a.start.y + (a.end.y - a.start.y) * a.t - Math.sin(a.t * Math.PI) * 58;
      const arcKey = a.color === '#62ebff' ? 'frostBurst' : a.color === '#ff9d24' ? 'shockRing' : 'fireball0';
      const arcImg = arcade.get(arcKey);
      ctx.save();
      ctx.translate(px, py);
      ctx.imageSmoothingEnabled = false;
      if (arcImg) {
        ctx.drawImage(arcImg, -22, -22, 44, 44);
      } else {
        ctx.fillStyle = a.color;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Projectiles (32-Bit Arcade Fireballs, Meteors, Bolts)
    const fbImg = arcade.get(Math.floor(frame.time * 7.5) % 2 === 0 ? 'fireball0' : 'fireball1');
    const metImg = arcade.get('meteor');
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.imageSmoothingEnabled = false;
      if (p.type === 'bolt') {
        const boltImg = arcade.get('bolt');
        ctx.rotate((p.angle || 0) + Math.PI);
        // Subtle crisp tier-colored flight trail behind the feathered bolt
        const trailCol = p.tier === 'emerald'
          ? 'rgba(110, 245, 130, 0.58)'
          : p.tier === 3
            ? 'rgba(255, 218, 96, 0.65)'
            : p.tier === 2
              ? 'rgba(102, 212, 255, 0.62)'
              : 'rgba(255, 244, 210, 0.45)';
        ctx.fillStyle = trailCol;
        ctx.fillRect(10, -1.5, 16, 3);
        if (boltImg) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(boltImg, -17, -4, 34, 8);
        } else {
          ctx.fillStyle = '#ffe999';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.fillRect(-12, -2.5, 24, 5);
          ctx.strokeRect(-12, -2.5, 24, 5);
        }
      } else if (p.type === 'poison_flask') {
        const flaskImg = arcade.get('poisonFlask');
        ctx.rotate((frame.time * 9) % (Math.PI * 2));
        if (flaskImg) {
          ctx.imageSmoothingEnabled = false;
          const w = 24;
          const h = Math.round(w * (flaskImg.naturalHeight / flaskImg.naturalWidth));
          ctx.drawImage(flaskImg, Math.round(-w * 0.5), Math.round(-h * 0.5), w, h);
        } else {
          ctx.fillStyle = '#9a3ae0';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#a4ff40';
          ctx.beginPath(); ctx.arc(0, 4, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#d6b482';
          ctx.fillRect(-3.5, -12, 7, 6);
          ctx.strokeRect(-3.5, -12, 7, 6);
        }
      } else if (p.type === 'meteor' && metImg) {
        const w = 96;
        const h = w * (metImg.naturalHeight / metImg.naturalWidth);
        ctx.drawImage(metImg, -w * 0.45, -h * 0.55, w, h);
      } else if (fbImg) {
        ctx.rotate(p.angle || 0);
        const w = p.type === 'explosive' ? 76 : 54;
        const h = w * (fbImg.naturalHeight / fbImg.naturalWidth);
        ctx.drawImage(fbImg, -w * 0.65, -h / 2, w, h);
      }
      ctx.restore();
    }

    // 32-Bit Arcade Sprite Bursts (explosions, frost bursts, hit stars)
    for (const sb of this.spriteBursts) {
      const img = arcade.get(sb.assetKey);
      if (!img) continue;
      const f = sb.age / sb.duration;
      const sc = 0.55 + Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.5) * 0.65;
      const w = sb.size * sc;
      const h = w * (img.naturalHeight / img.naturalWidth);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = f < 0.6 ? 1 : Math.max(0, (1 - f) / 0.4);
      ctx.drawImage(img, sb.x - w / 2, sb.y - h / 2, w, h);
      ctx.restore();
    }

    // Lightning Arcs (Topaz)
    for (const la of this.lightningArcs) {
      const a = 1 - la.age / la.duration;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = la.color;
      ctx.lineWidth = 7 * a + 2;
      ctx.beginPath();
      la.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * a + 1;
      ctx.stroke();
      ctx.restore();
    }

    // 16-Bit Light Pillars (Opal)
    const lpImg = arcade.get('lightPillar');
    for (const lp of this.lightPillars) {
      const f = lp.age / lp.duration;
      const a = f < 0.2 ? f / 0.2 : Math.max(0, 1 - (f - 0.2) / 0.8);
      ctx.save();
      ctx.globalAlpha = a * 0.94;
      if (lpImg) {
        ctx.imageSmoothingEnabled = false;
        const w = Math.max(76, lp.width * 1.45);
        const h = lp.groundY + 26;
        ctx.drawImage(lpImg, Math.round(lp.x - w * 0.5), -14, Math.round(w), Math.round(h));
      } else {
        const grad = ctx.createLinearGradient(lp.x - lp.width / 2, 0, lp.x + lp.width / 2, 0);
        grad.addColorStop(0, 'rgba(255, 240, 170, 0)');
        grad.addColorStop(0.5, `rgba(255, 248, 200, ${0.72 * a})`);
        grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(lp.x - lp.width / 2, 0, lp.width, lp.groundY + 12);
      }
      ctx.restore();
    }

    // 16-Bit Wind Waves (Jade)
    const wwImg = arcade.get('windWave');
    for (const ww of this.windWaves) {
      const f = ww.age / ww.duration;
      const a = Math.sin(f * Math.PI);
      ctx.save();
      ctx.globalAlpha = a * 0.95;
      if (wwImg) {
        ctx.imageSmoothingEnabled = false;
        const w = ww.tier >= 3 ? 196 : ww.tier === 2 ? 146 : 104;
        const h = Math.round(w * (wwImg.naturalHeight / wwImg.naturalWidth));
        const wy = GROUND_Y - h + (ww.tier >= 3 ? 6 : 2);
        ctx.drawImage(wwImg, Math.round(ww.x - w * 0.45), wy, w, h);
      } else {
        const hSpan = ww.tier >= 3 ? 210 : ww.tier === 2 ? 150 : 96;
        ctx.strokeStyle = '#6ef5cd';
        ctx.lineWidth = ww.tier >= 3 ? 5 : 3.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const wy = GROUND_Y - 24 - i * (hSpan / 4);
          const wx = ww.x + i * 16;
          ctx.beginPath();
          ctx.moveTo(wx + 58, wy);
          ctx.quadraticCurveTo(wx + 12, wy - 18, wx - 16, wy + 6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Shockwave rings
    for (const r of this.rings) {
      const f = r.age / r.duration;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 1 - f;
      ctx.lineWidth = 6 * (1 - f) + 1.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 12 + f * r.maxRadius, (12 + f * r.maxRadius) * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles & debris chunks
    for (const pt of this.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'chunk') {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
        ctx.strokeRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      } else if (pt.shape === 'circle') {
        const rad = pt.size * (1.25 - a * 0.45);
        ctx.globalAlpha = a * 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -pt.size); ctx.lineTo(pt.size * 0.7, 0); ctx.lineTo(0, pt.size); ctx.lineTo(-pt.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating combat popups
    for (const pop of this.popups) {
      const f = pop.age / pop.dur;
      ctx.save();
      ctx.globalAlpha = f < 0.7 ? 1 : Math.max(0, (1 - f) / 0.3);
      ctx.font = `700 ${pop.size}px "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}
