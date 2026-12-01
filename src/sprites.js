/**
 * Modern Hi-Bit Pixel Art Sprite Sheet Loader & Frame Animator for "Рунный посох".
 * Loads assets/characters_sheet.png (7 columns x 7 rows, 304x164 per cell, true alpha)
 * and renders crisp pixel-art animations (4-frame walk, attack windup, attack strike, hurt).
 */

export const FRAME_W = 304;
export const FRAME_H = 164;
export const SHEET_COLS = 7;
export const SHEET_ROWS = 7;

export const SPRITE_META = {
  wizard: { row: 0, label: 'Маг', anchorX: 152, anchorY: 152, scale: 0.72, walkFps: 3.2 },
  goblin_scout: { row: 1, label: 'Гоблин-разведчик', anchorX: 152, anchorY: 152, scale: 0.56, walkFps: 5.8 },
  knight: { row: 2, label: 'Рыцарь', anchorX: 152, anchorY: 152, scale: 0.66, walkFps: 4.4 },
  battering_ram: { row: 3, label: 'Рыцарь с тараном', anchorX: 152, anchorY: 152, scale: 0.78, walkFps: 4.2 },
  dragon: { row: 4, label: 'Красный дракон', anchorX: 152, anchorY: 82, scale: 0.80, walkFps: 4.8 },
  ice_mage: { row: 5, label: 'Ледяной маг', anchorX: 152, anchorY: 152, scale: 0.68, walkFps: 3.8 },
  ally_goblin: { row: 6, label: 'Гоблин-помощник', anchorX: 152, anchorY: 152, scale: 0.56, walkFps: 5.6 }
};

const WALK_SEQUENCE = [0, 1, 2, 3];

class SpriteSheetManager {
  constructor() {
    this.ready = false;
    this.canvas = null;
    this.flashCanvas = null;
    this.img = new Image();
    this.img.onload = () => this.bakeOffscreen();
    this.img.src = './assets/characters_sheet.png?v=pol2';
  }

  bakeOffscreen() {
    const w = this.img.naturalWidth || SHEET_COLS * FRAME_W;
    const h = this.img.naturalHeight || SHEET_ROWS * FRAME_H;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.img, 0, 0, w, h);
    this.canvas = c;

    // Pre-bake bright hit-flash silhouette copy for hurt feedback
    const fc = document.createElement('canvas');
    fc.width = w;
    fc.height = h;
    const fctx = fc.getContext('2d');
    fctx.imageSmoothingEnabled = false;
    fctx.drawImage(c, 0, 0);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = 'rgba(255, 250, 232, 0.72)';
    fctx.fillRect(0, 0, w, h);
    this.flashCanvas = fc;

    this.ready = true;
  }

  /**
   * Resolves sprite column (0..6):
   * - 'walk' / 'idle' -> 4-frame cycle [0, 1, 2, 3]
   * - 'attack_windup' -> 4
   * - 'attack_strike' -> 5
   * - 'hurt'          -> 6
   */
  resolveColumn(charId, animState, animTime) {
    if (animState === 'hurt') return 6;
    if (animState === 'attack_windup') return 4;
    if (animState === 'attack_strike') return 5;
    const meta = SPRITE_META[charId];
    const fps = meta ? meta.walkFps : 7.5;
    const idx = Math.floor(Math.max(0, animTime) * fps) % WALK_SEQUENCE.length;
    return WALK_SEQUENCE[idx];
  }

  /**
   * Computes expressive per-archetype gait kinematics (bounce, lean, squash/stretch, shadow scale)
   * synchronized directly to the 4-frame sprite cycle.
   */
  getWalkKinematics(charId, animState, animTime, isMoving = true) {
    const neutral = { bobY: 0, tilt: 0, scaleX: 1, scaleY: 1, shadowScale: 1 };
    if (animState !== 'walk' && animState !== 'idle') return neutral;
    const meta = SPRITE_META[charId];
    if (!meta) return neutral;

    // One full 4-frame cycle = 2*PI radians
    const phase = (Math.max(0, animTime) * meta.walkFps / 4) * Math.PI * 2;

    if (charId === 'dragon') {
      // Smooth wingbeat lift: downstroke glides body upward and pitches nose gently
      const lift = Math.sin(phase - 0.65);
      return {
        bobY: lift * 7.5,
        tilt: Math.cos(phase - 0.65) * 0.042,
        scaleX: 1 - lift * 0.014,
        scaleY: 1 + lift * 0.018,
        shadowScale: 1 + lift * 0.12
      };
    }

    if (charId === 'ice_mage') {
      // Serene floating levitation above the road
      const hover = Math.sin(phase);
      return {
        bobY: -5 + hover * 4.2,
        tilt: isMoving ? 0.036 + Math.cos(phase) * 0.015 : Math.cos(phase) * 0.015,
        scaleX: 1,
        scaleY: 1,
        shadowScale: 0.88 + hover * 0.1
      };
    }

    if (!isMoving) return neutral;

    // Smooth C-infinity stride wave (0..1) with zero sharp bounce kinks
    const strideArc = (1 - Math.cos(phase * 2)) * 0.5;
    const squash = Math.cos(phase * 2);

    if (charId === 'goblin_scout') {
      return {
        bobY: -strideArc * 3.8,
        tilt: 0.05 + Math.sin(phase) * 0.028,
        scaleX: 1 + squash * 0.028,
        scaleY: 1 - squash * 0.028,
        shadowScale: 1 - strideArc * 0.13
      };
    }

    if (charId === 'knight') {
      return {
        bobY: -strideArc * 2.6,
        tilt: 0.016 + Math.sin(phase) * 0.024,
        scaleX: 1 + squash * 0.022,
        scaleY: 1 - squash * 0.022,
        shadowScale: 1 - strideArc * 0.08
      };
    }

    if (charId === 'battering_ram') {
      const rumble = (1 - Math.cos(phase * 4)) * 0.5;
      return {
        bobY: -rumble * 1.4,
        tilt: 0.018 + Math.sin(phase) * 0.012,
        scaleX: 1 + (1 - rumble) * 0.01,
        scaleY: 1 - (1 - rumble) * 0.01,
        shadowScale: 1
      };
    }

    if (charId === 'ally_goblin') {
      return {
        bobY: -strideArc * 3.4,
        tilt: -0.04 + Math.sin(phase) * 0.026,
        scaleX: 1 + squash * 0.026,
        scaleY: 1 - squash * 0.026,
        shadowScale: 1 - strideArc * 0.11
      };
    }

    return neutral;
  }

  draw(ctx, charId, animState, animTime, x, y, opts = {}) {
    if (!this.ready || !this.canvas) return false;
    const meta = SPRITE_META[charId];
    if (!meta) return false;

    const col = opts.forcedCol !== undefined
      ? opts.forcedCol
      : this.resolveColumn(charId, animState, animTime);
    const sx = col * FRAME_W;
    const sy = meta.row * FRAME_H;

    const scale = opts.scale || meta.scale;
    const dw = FRAME_W * scale;
    const dh = FRAME_H * scale;
    const dx = -meta.anchorX * scale;
    const dy = -meta.anchorY * scale;

    const isMoving = opts.isMoving !== undefined ? opts.isMoving : (animState === 'walk');
    const kin = opts.forcedCol === undefined
      ? this.getWalkKinematics(charId, animState, animTime, isMoving)
      : { bobY: 0, tilt: 0, scaleX: 1, scaleY: 1, shadowScale: 1 };

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y + kin.bobY);

    if (opts.flipX) ctx.scale(-1, 1);

    if (kin.tilt) ctx.rotate(kin.tilt);

    if (animState === 'hurt') {
      ctx.scale(0.94, 1.06);
    } else if (animState === 'attack_strike') {
      ctx.scale(1.05, 0.96);
    } else if (kin.scaleX !== 1 || kin.scaleY !== 1) {
      ctx.scale(kin.scaleX, kin.scaleY);
    }

    const src = opts.hitFlash && this.flashCanvas ? this.flashCanvas : this.canvas;
    ctx.drawImage(src, sx, sy, FRAME_W, FRAME_H, dx, dy, dw, dh);

    if (opts.slowed) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#70e4ff';
      ctx.beginPath();
      ctx.ellipse(0, -dh * 0.26, dw * 0.14, dh * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return true;
  }
}

export const sprites = new SpriteSheetManager();
