import type { BlurConfig, ParticleConfig, ParticleType, VideoClip } from '../types/editor';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function wrap01(v: number): number {
  return ((v % 1) + 1) % 1;
}

/** Deterministic fast PRNG (Mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

function rgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${clamp(a, 0, 1).toFixed(3)})`;
}

export function computeEffectFadeAlpha(clip: VideoClip, timeSec: number): number {
  const localTime = timeSec - clip.startTime;
  if (localTime < 0 || localTime > clip.duration) return 0;

  let alpha = 1;
  if (clip.fadeInDuration > 0 && localTime < clip.fadeInDuration) {
    alpha *= easeInOutQuad(clamp(localTime / clip.fadeInDuration, 0, 1));
  }
  const timeLeft = clip.duration - localTime;
  if (clip.fadeOutDuration > 0 && timeLeft < clip.fadeOutDuration) {
    alpha *= easeInOutQuad(clamp(timeLeft / clip.fadeOutDuration, 0, 1));
  }
  return clamp(alpha, 0, 1);
}

function drawRainLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: ParticleConfig,
  t: number,
  seedVal: number,
  baseAlpha: number
) {
  const rand = mulberry32(seedVal);
  const count = Math.round(45 + cfg.density * 2.1); // 66..255 drops
  const scale = Math.min(width, height) / 1080;
  const rad = (clamp(cfg.slantAngle, -55, 55) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const breezeAmt = clamp(cfg.breeze, 0, 100) / 100;
  const tint = cfg.colorTint ? parseHexToRgb(cfg.colorTint) : null;
  const rCol = tint?.r ?? 208;
  const gCol = tint?.g ?? 228;
  const bCol = tint?.b ?? 255;

  const spanX = width * 1.36;
  const spanY = height * 1.36;
  const offX = -width * 0.18;
  const offY = -height * 0.18;

  ctx.lineCap = 'round';

  for (let i = 0; i < count; i++) {
    const bx = rand();
    const by = rand();
    const depth = 0.35 + rand() * 0.65; // parallax layer
    const speedFactor = (0.72 + depth * 0.72) * cfg.speed;
    const len = (24 + depth * 44) * cfg.size * scale;
    const thickness = Math.max(0.8, (0.9 + depth * 1.65) * cfg.size * scale);
    const gustPhase = rand() * Math.PI * 2;
    const breezeShift = breezeAmt * 0.08 * Math.sin(t * 2.1 + gustPhase);

    const dropRateY = 1.05 * speedFactor;
    const travel = t * dropRateY;
    const xNorm = wrap01(bx + (dirX / Math.max(0.35, dirY)) * travel * (height / spanX) * 1.05 + breezeShift);
    const yNorm = wrap01(by + travel * 0.92);

    const x = offX + xNorm * spanX;
    const y = offY + yNorm * spanY;
    const dropAlpha = baseAlpha * (0.28 + depth * 0.56);

    const x2 = x + dirX * len;
    const y2 = y + dirY * len;

    const grad = ctx.createLinearGradient(x, y, x2, y2);
    grad.addColorStop(0, rgba(rCol, gCol, bCol, 0));
    grad.addColorStop(1, rgba(rCol, gCol, bCol, dropAlpha));

    ctx.strokeStyle = grad;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

function drawCherryBlossomLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: ParticleConfig,
  t: number,
  seedVal: number,
  baseAlpha: number
) {
  const rand = mulberry32(seedVal);
  const count = Math.round(14 + cfg.density * 0.95); // 24..109 petals
  const scale = Math.min(width, height) / 1080;
  const rad = (clamp(cfg.slantAngle, -55, 55) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const breezeAmt = clamp(cfg.breeze, 0, 100) / 100;
  const tint = cfg.colorTint ? parseHexToRgb(cfg.colorTint) : null;

  const spanX = width * 1.32;
  const spanY = height * 1.32;
  const offX = -width * 0.16;
  const offY = -height * 0.16;

  for (let i = 0; i < count; i++) {
    const bx = rand();
    const by = rand();
    const depth = 0.4 + rand() * 0.6;
    const petalSize = (10 + depth * 13) * cfg.size * scale;
    const speedFactor = (0.14 + depth * 0.12) * cfg.speed;
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;
    const spinSpeed = (rand() * 1.8 - 0.9) * (0.6 + breezeAmt * 1.1);
    const tonePick = rand();

    const swayX =
      breezeAmt *
      (0.06 * Math.sin(t * 1.15 + p1) + 0.032 * Math.sin(t * 2.4 + p2 + bx * 6));
    const swayY = breezeAmt * 0.02 * Math.cos(t * 1.7 + p2);

    const xNorm = wrap01(bx + t * speedFactor * dirX * (height / spanX) * 1.15 + swayX);
    const yNorm = wrap01(by + t * speedFactor * dirY + swayY);

    const x = offX + xNorm * spanX;
    const y = offY + yNorm * spanY;

    const flipX = 0.35 + 0.65 * Math.abs(Math.cos(t * (1.2 + rand() * 0.01 + breezeAmt * 0.9) + p1));
    const angle = p2 + t * spinSpeed + breezeAmt * Math.sin(t * 1.5 + p1) * 0.6;

    const rCol = tint?.r ?? Math.round(252 - tonePick * 10);
    const gCol = tint?.g ?? Math.round(188 + tonePick * 38);
    const bCol = tint?.b ?? Math.round(205 + tonePick * 34);
    const pAlpha = baseAlpha * (0.55 + depth * 0.42);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(flipX, 1);

    // Classic notched sakura petal silhouette
    ctx.beginPath();
    ctx.moveTo(0, petalSize * 0.55);
    ctx.bezierCurveTo(
      -petalSize * 0.85,
      petalSize * 0.15,
      -petalSize * 0.72,
      -petalSize * 0.78,
      -petalSize * 0.16,
      -petalSize * 0.72
    );
    ctx.lineTo(0, -petalSize * 0.42);
    ctx.lineTo(petalSize * 0.16, -petalSize * 0.72);
    ctx.bezierCurveTo(
      petalSize * 0.72,
      -petalSize * 0.78,
      petalSize * 0.85,
      petalSize * 0.15,
      0,
      petalSize * 0.55
    );
    ctx.closePath();

    const grad = ctx.createRadialGradient(0, -petalSize * 0.1, petalSize * 0.1, 0, 0, petalSize);
    grad.addColorStop(0, rgba(255, 240, 245, pAlpha));
    grad.addColorStop(0.65, rgba(rCol, gCol, bCol, pAlpha));
    grad.addColorStop(1, rgba(Math.max(0, rCol - 18), Math.max(0, gCol - 32), Math.max(0, bCol - 20), pAlpha * 0.92));

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }
}

function drawSnowLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: ParticleConfig,
  t: number,
  seedVal: number,
  baseAlpha: number
) {
  const rand = mulberry32(seedVal);
  const count = Math.round(28 + cfg.density * 1.45); // 42..173 flakes
  const scale = Math.min(width, height) / 1080;
  const rad = (clamp(cfg.slantAngle, -55, 55) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const breezeAmt = clamp(cfg.breeze, 0, 100) / 100;
  const tint = cfg.colorTint ? parseHexToRgb(cfg.colorTint) : null;
  const rCol = tint?.r ?? 242;
  const gCol = tint?.g ?? 248;
  const bCol = tint?.b ?? 255;

  const spanX = width * 1.32;
  const spanY = height * 1.32;
  const offX = -width * 0.16;
  const offY = -height * 0.16;

  for (let i = 0; i < count; i++) {
    const bx = rand();
    const by = rand();
    const depth = 0.25 + rand() * 0.75;
    const radius = (2.6 + depth * 6.4) * cfg.size * scale;
    const speedFactor = (0.1 + depth * 0.14) * cfg.speed;
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;

    const swayX =
      breezeAmt *
      (0.045 * Math.sin(t * 0.95 + p1) + 0.022 * Math.cos(t * 2.05 + p2));
    const xNorm = wrap01(bx + t * speedFactor * dirX * (height / spanX) + swayX);
    const yNorm = wrap01(by + t * speedFactor * dirY);

    const x = offX + xNorm * spanX;
    const y = offY + yNorm * spanY;
    const fAlpha = baseAlpha * (0.28 + depth * 0.65);

    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, rgba(rCol, gCol, bCol, fAlpha));
    grad.addColorStop(0.55, rgba(rCol, gCol, bCol, fAlpha * 0.68));
    grad.addColorStop(1, rgba(rCol, gCol, bCol, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmokeLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: ParticleConfig,
  t: number,
  seedVal: number,
  baseAlpha: number,
  densityScale = 1
) {
  const rand = mulberry32(seedVal);
  const count = Math.max(8, Math.round((12 + cfg.density * 0.44) * densityScale));
  const scale = Math.min(width, height) / 1080;
  const rad = (clamp(cfg.slantAngle, -55, 55) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const breezeAmt = clamp(cfg.breeze, 0, 100) / 100;
  const tint = cfg.colorTint ? parseHexToRgb(cfg.colorTint) : null;

  const spanX = width * 1.48;
  const spanY = height * 1.48;
  const offX = -width * 0.24;
  const offY = -height * 0.24;

  for (let i = 0; i < count; i++) {
    const bx = rand();
    const lifeOffset = rand();
    const depth = 0.45 + rand() * 0.55;
    const speedFactor = (0.09 + depth * 0.09) * cfg.speed;
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;
    const tone = rand();

    // Lifecycle 0 (bottom) -> 1 (top)
    const life = wrap01(lifeOffset + t * speedFactor);
    const swayX =
      breezeAmt *
      (0.065 * Math.sin(t * 0.72 + p1 + life * 2.2) +
        0.028 * Math.cos(t * 1.55 + p2));

    // Upward diagonal drift: y moves from 1 (bottom) toward 0 (top)
    const xNorm = wrap01(bx + (life - 0.5) * dirX * 0.75 + swayX);
    const yNorm = 1 - (life * 0.94 + 0.03) * (0.85 + 0.15 * dirY);

    const x = offX + xNorm * spanX;
    const y = offY + yNorm * spanY;

    // Billowing expansion as smoke rises
    const grow = 0.75 + life * 1.15;
    const radius = (72 + depth * 96) * grow * cfg.size * scale;

    // Smooth fade-in at bottom and fade-out at top so zero popping
    const lifeFade = Math.sin(Math.min(1, Math.max(0, life)) * Math.PI);
    const puffAlpha = baseAlpha * lifeFade * (0.14 + depth * 0.16);
    if (puffAlpha <= 0.004) continue;

    const shade = Math.round(135 + tone * 58);
    const rCol = tint?.r ?? shade;
    const gCol = tint?.g ?? shade + 2;
    const bCol = tint?.b ?? Math.min(255, shade + 8);

    const grad = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
    grad.addColorStop(0, rgba(rCol, gCol, bCol, puffAlpha));
    grad.addColorStop(0.45, rgba(rCol, gCol, bCol, puffAlpha * 0.58));
    grad.addColorStop(1, rgba(rCol, gCol, bCol, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAshLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: ParticleConfig,
  t: number,
  seedVal: number,
  baseAlpha: number,
  densityScale = 1
) {
  const rand = mulberry32(seedVal);
  const count = Math.max(12, Math.round((24 + cfg.density * 1.15) * densityScale));
  const scale = Math.min(width, height) / 1080;
  const rad = (clamp(cfg.slantAngle, -55, 55) * Math.PI) / 180;
  const dirX = Math.sin(rad);
  const dirY = Math.cos(rad);
  const breezeAmt = clamp(cfg.breeze, 0, 100) / 100;
  const tint = cfg.colorTint ? parseHexToRgb(cfg.colorTint) : null;

  const spanX = width * 1.36;
  const spanY = height * 1.36;
  const offX = -width * 0.18;
  const offY = -height * 0.18;

  for (let i = 0; i < count; i++) {
    const bx = rand();
    const by = rand();
    const depth = 0.3 + rand() * 0.7;
    const isEmber = rand() < 0.24;
    const speedFactor = (0.14 + depth * 0.18) * cfg.speed * (isEmber ? 1.15 : 1);
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;
    const spinSpeed = (rand() * 3.2 - 1.6) * (0.6 + breezeAmt * 1.2);
    const aspect = 0.45 + rand() * 0.75;
    const flakeSize = (isEmber ? 2.4 + depth * 3.8 : 3.2 + depth * 6.8) * cfg.size * scale;

    const swayX =
      breezeAmt *
      (0.055 * Math.sin(t * 1.35 + p1) + 0.028 * Math.sin(t * 2.9 + p2));
    const swayY = breezeAmt * 0.02 * Math.sin(t * 2.1 + p2);

    // Rising upward diagonally (-Y)
    const xNorm = wrap01(bx + t * speedFactor * dirX * (height / spanX) + swayX);
    const yNorm = wrap01(by - t * speedFactor * dirY + swayY);

    const x = offX + xNorm * spanX;
    const y = offY + yNorm * spanY;

    if (isEmber) {
      const flicker = 0.6 + 0.4 * Math.sin(t * 7.5 + p1);
      const eAlpha = baseAlpha * flicker * (0.65 + depth * 0.35);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, flakeSize * 2.4);
      grad.addColorStop(0, rgba(255, 224, 150, eAlpha));
      grad.addColorStop(0.35, rgba(255, 118, 32, eAlpha * 0.82));
      grad.addColorStop(1, rgba(220, 48, 12, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, flakeSize * 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const fAlpha = baseAlpha * (0.38 + depth * 0.52);
      const shade = Math.round(36 + depth * 72);
      const rCol = tint?.r ?? shade;
      const gCol = tint?.g ?? shade + 2;
      const bCol = tint?.b ?? shade + 6;
      const angle = p2 + t * spinSpeed;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = rgba(rCol, gCol, bCol, fAlpha);
      ctx.beginPath();
      ctx.moveTo(-flakeSize * 0.7, -flakeSize * 0.3 * aspect);
      ctx.lineTo(flakeSize * 0.15, -flakeSize * 0.65 * aspect);
      ctx.lineTo(flakeSize * 0.8, -flakeSize * 0.1 * aspect);
      ctx.lineTo(flakeSize * 0.35, flakeSize * 0.55 * aspect);
      ctx.lineTo(-flakeSize * 0.45, flakeSize * 0.4 * aspect);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

export function renderParticleEffect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: VideoClip,
  timeSec: number
): void {
  const cfg = clip.particleConfig;
  if (!cfg) return;

  const fadeAlpha = computeEffectFadeAlpha(clip, timeSec);
  const baseAlpha = clamp(fadeAlpha * clamp(cfg.opacity, 0.05, 1), 0, 1);
  if (baseAlpha <= 0.002) return;

  const t = Math.max(0, timeSec - clip.startTime);
  const baseSeed = hashString(clip.id) ^ Math.imul(Math.round(cfg.seed || 1), 2654435761);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  const kind: ParticleType = cfg.type;
  switch (kind) {
    case 'rain':
      drawRainLayer(ctx, width, height, cfg, t, baseSeed, baseAlpha);
      break;
    case 'cherry-blossom':
      drawCherryBlossomLayer(ctx, width, height, cfg, t, baseSeed, baseAlpha);
      break;
    case 'snow':
      drawSnowLayer(ctx, width, height, cfg, t, baseSeed, baseAlpha);
      break;
    case 'smoke':
      drawSmokeLayer(ctx, width, height, cfg, t, baseSeed, baseAlpha, 1);
      break;
    case 'ash':
      drawAshLayer(ctx, width, height, cfg, t, baseSeed, baseAlpha, 1);
      break;
    case 'smoke-and-ash':
      drawSmokeLayer(ctx, width, height, cfg, t, baseSeed ^ 0x9e3779b9, baseAlpha * 0.9, 0.85);
      drawAshLayer(ctx, width, height, cfg, t, baseSeed ^ 0x85ebca6b, baseAlpha, 0.95);
      break;
  }

  ctx.restore();
}

// Reusable offscreen buffers for layer-aware Gaussian blur (avoid GC churn per frame)
let snapshotCanvas: HTMLCanvasElement | null = null;
let blurCanvas: HTMLCanvasElement | null = null;
let maskCanvas: HTMLCanvasElement | null = null;

function ensureCanvas(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number
): HTMLCanvasElement {
  const c = existing ?? document.createElement('canvas');
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

/** Draw snapshot with 1px clamped edge padding so Gaussian blur has zero dark borders. */
function drawEdgeExtended(
  bCtx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  w: number,
  h: number,
  pad: number
) {
  bCtx.drawImage(src, 0, 0, w, h, pad, pad, w, h);
  if (pad <= 0) return;
  // Top & Bottom strips
  bCtx.drawImage(src, 0, 0, w, 1, pad, 0, w, pad);
  bCtx.drawImage(src, 0, h - 1, w, 1, pad, pad + h, w, pad);
  // Left & Right strips
  bCtx.drawImage(src, 0, 0, 1, h, 0, pad, pad, h);
  bCtx.drawImage(src, w - 1, 0, 1, h, pad + w, pad, pad, h);
  // Corners
  bCtx.drawImage(src, 0, 0, 1, 1, 0, 0, pad, pad);
  bCtx.drawImage(src, w - 1, 0, 1, 1, pad + w, 0, pad, pad);
  bCtx.drawImage(src, 0, h - 1, 1, 1, 0, pad + h, pad, pad);
  bCtx.drawImage(src, w - 1, h - 1, 1, 1, pad + w, pad + h, pad, pad);
}

export function renderBlurEffect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: VideoClip,
  timeSec: number
): void {
  const cfg: BlurConfig | undefined = clip.blurConfig;
  if (!cfg) return;

  const fadeAlpha = computeEffectFadeAlpha(clip, timeSec);
  const effectiveAlpha = clamp(fadeAlpha * clamp(cfg.opacity, 0.05, 1), 0, 1);
  if (effectiveAlpha <= 0.002) return;

  const scale = Math.min(width, height) / 1080;
  const blurPx = clamp(cfg.strength * scale, 0.5, 90);
  const pad = Math.ceil(blurPx * 2.2);

  snapshotCanvas = ensureCanvas(snapshotCanvas, width, height);
  const sCtx = snapshotCanvas.getContext('2d');
  if (!sCtx) return;
  sCtx.clearRect(0, 0, width, height);
  sCtx.drawImage(ctx.canvas, 0, 0, width, height);

  const paddedW = width + pad * 2;
  const paddedH = height + pad * 2;
  blurCanvas = ensureCanvas(blurCanvas, paddedW, paddedH);
  const bCtx = blurCanvas.getContext('2d');
  if (!bCtx) return;

  bCtx.save();
  bCtx.clearRect(0, 0, paddedW, paddedH);
  if (typeof bCtx.filter === 'string') {
    // Draw edge-extended snapshot into a temp unblurred pass? Simpler: reuse maskCanvas or draw onto snapshotCanvas?
    // If we set filter before drawImage, Canvas 2D blurs each strip independently—so use an unblurred padded canvas via maskCanvas.
    maskCanvas = ensureCanvas(maskCanvas, paddedW, paddedH);
    const pCtx = maskCanvas.getContext('2d');
    if (pCtx) {
      pCtx.clearRect(0, 0, paddedW, paddedH);
      drawEdgeExtended(pCtx, snapshotCanvas, width, height, pad);
      bCtx.filter = `blur(${blurPx.toFixed(1)}px)`;
      bCtx.drawImage(maskCanvas, 0, 0);
      bCtx.filter = 'none';
    }
  } else {
    drawEdgeExtended(bCtx, snapshotCanvas, width, height, pad);
  }
  bCtx.restore();

  const tintRgb = cfg.tintColor ? parseHexToRgb(cfg.tintColor) : null;
  const tintAlpha = tintRgb ? clamp(cfg.tintOpacity ?? 0, 0, 0.65) : 0;

  if (cfg.mode === 'full') {
    ctx.save();
    ctx.globalAlpha = effectiveAlpha;
    ctx.drawImage(blurCanvas, pad, pad, width, height, 0, 0, width, height);
    if (tintRgb && tintAlpha > 0.002) {
      ctx.fillStyle = rgba(tintRgb.r, tintRgb.g, tintRgb.b, tintAlpha);
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
    return;
  }

  // Vignette (Edge Focus) or Band (Tilt-Shift) mask over blurred copy
  maskCanvas = ensureCanvas(maskCanvas, width, height);
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return;

  mCtx.save();
  mCtx.globalCompositeOperation = 'source-over';
  mCtx.clearRect(0, 0, width, height);
  mCtx.drawImage(blurCanvas, pad, pad, width, height, 0, 0, width, height);
  if (tintRgb && tintAlpha > 0.002) {
    mCtx.fillStyle = rgba(tintRgb.r, tintRgb.g, tintRgb.b, tintAlpha);
    mCtx.fillRect(0, 0, width, height);
  }

  mCtx.globalCompositeOperation = 'destination-out';
  const focusRatio = clamp(cfg.focusSize, 15, 80) / 100;

  if (cfg.mode === 'vignette') {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy);
    const innerR = maxR * focusRatio * 0.58;
    const outerR = Math.min(maxR * 1.04, innerR + maxR * 0.42);
    const grad = mCtx.createRadialGradient(cx, cy, innerR, cx, cy, Math.max(innerR + 1, outerR));
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, width, height);
  } else {
    // Horizontal tilt-shift band: keep center sharp, blur top & bottom
    const halfBand = (height * focusRatio) / 2;
    const feather = height * 0.22;
    const topStop = clamp((height / 2 - halfBand - feather) / height, 0, 1);
    const topSharp = clamp((height / 2 - halfBand) / height, 0, 1);
    const botSharp = clamp((height / 2 + halfBand) / height, 0, 1);
    const botStop = clamp((height / 2 + halfBand + feather) / height, 0, 1);

    const grad = mCtx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(topStop, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(topSharp, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(botSharp, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(botStop, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, width, height);
  }
  mCtx.restore();

  ctx.save();
  ctx.globalAlpha = effectiveAlpha;
  ctx.drawImage(maskCanvas, 0, 0, width, height);
  ctx.restore();
}
