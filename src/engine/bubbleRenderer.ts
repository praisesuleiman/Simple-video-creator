import { bubbleHasPointer } from '../types/editor';
import type { BubbleClip, ProjectState } from '../types/editor';

export interface BubbleGeometry {
  cx: number;
  cy: number;
  w: number;
  h: number;
  hasPointer: boolean;
  /** Tail anchor point on perimeter in frame pixel coordinates (unrotated relative to body center) */
  anchorX: number;
  anchorY: number;
  /** Tail tip point in frame pixel coordinates (absolute on canvas) */
  tipX: number;
  tipY: number;
  /** Frame-scaled border width */
  scaleFactor: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return c3 * t * t * t - c1 * t * t;
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = (hex || '#FFFFFF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(255,255,255,${opacity})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${clamp(opacity, 0, 1)})`;
}

export function getBubblePerimeterPoint(
  rx: number,
  ry: number,
  angleRad: number,
  style: BubbleClip['style'],
  cornerRadius: number
): { px: number; py: number } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  if (style === 'round' || style === 'thought' || style === 'shout') {
    // Exact ellipse point along ray
    return { px: rx * cos, py: ry * sin };
  }

  // Ray vs rounded-rect approximation (axis-aligned box clamped smoothly by corner)
  const tx = Math.abs(cos) > 1e-5 ? rx / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 1e-5 ? ry / Math.abs(sin) : Infinity;
  const t = Math.min(tx, ty);
  let px = cos * t;
  let py = sin * t;

  const cr = Math.min(cornerRadius, rx * 0.48, ry * 0.48);
  const innerX = Math.max(0, rx - cr);
  const innerY = Math.max(0, ry - cr);
  if (Math.abs(px) > innerX && Math.abs(py) > innerY) {
    const sx = Math.sign(px);
    const sy = Math.sign(py);
    const dx = px - sx * innerX;
    const dy = py - sy * innerY;
    const d = Math.hypot(dx, dy);
    if (d > cr && d > 0) {
      px = sx * innerX + (dx / d) * cr;
      py = sy * innerY + (dy / d) * cr;
    }
  }

  return { px, py };
}

export function getBubbleGeometry(
  clip: BubbleClip,
  frameWidth: number,
  frameHeight: number
): BubbleGeometry {
  const cx = (clip.x / 100) * frameWidth;
  const cy = (clip.y / 100) * frameHeight;
  const w = (clip.width / 100) * frameWidth;
  const h = (clip.height / 100) * frameHeight;
  const scaleFactor = Math.min(frameWidth, frameHeight) / 1080;
  const hasPointer = bubbleHasPointer(clip.style);

  const localAngleRad = ((clip.pointerAngle - (clip.rotation || 0)) * Math.PI) / 180;
  const worldAngleRad = (clip.pointerAngle * Math.PI) / 180;
  const rx = w / 2;
  const ry = h / 2;
  const cr = clip.cornerRadius * scaleFactor;

  const perim = getBubblePerimeterPoint(rx, ry, localAngleRad, clip.style, cr);
  const rotRad = ((clip.rotation || 0) * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  const anchorX = cx + perim.px * cosR - perim.py * sinR;
  const anchorY = cy + perim.px * sinR + perim.py * cosR;
  const tailDist = (Math.max(0, clip.pointerLength) / 100) * Math.min(frameWidth, frameHeight);
  const tipX = anchorX + Math.cos(worldAngleRad) * tailDist;
  const tipY = anchorY + Math.sin(worldAngleRad) * tailDist;

  return { cx, cy, w, h, hasPointer, anchorX, anchorY, tipX, tipY, scaleFactor };
}

export function computeBubbleAnimationState(
  clip: BubbleClip,
  timeSec: number
): { alpha: number; scale: number } {
  const localTime = timeSec - clip.startTime;
  if (localTime < 0 || localTime > clip.duration) {
    return { alpha: 0, scale: 1 };
  }

  let alpha = 1;
  let scale = 1;

  if (clip.animInType !== 'none' && clip.animInDuration > 0 && localTime < clip.animInDuration) {
    const u = clamp(localTime / clip.animInDuration, 0, 1);
    if (clip.animInType === 'fade') {
      alpha *= u;
    } else if (clip.animInType === 'pop') {
      scale *= Math.max(0.01, easeOutBack(u));
      alpha *= clamp(u * 2.2, 0, 1);
    }
  }

  const timeLeft = clip.duration - localTime;
  if (clip.animOutType !== 'none' && clip.animOutDuration > 0 && timeLeft < clip.animOutDuration) {
    const u = clamp(timeLeft / clip.animOutDuration, 0, 1);
    if (clip.animOutType === 'fade') {
      alpha *= u;
    } else if (clip.animOutType === 'pop') {
      const inv = 1 - u;
      scale *= Math.max(0.01, 1 - easeInBack(inv) * 0.9);
      alpha *= clamp(u * 2.0, 0, 1);
    }
  }

  return { alpha, scale };
}

export function hitTestBubble(
  clip: BubbleClip,
  frameWidth: number,
  frameHeight: number,
  px: number,
  py: number
): boolean {
  const geom = getBubbleGeometry(clip, frameWidth, frameHeight);
  const dx = px - geom.cx;
  const dy = py - geom.cy;
  const rotRad = -((clip.rotation || 0) * Math.PI) / 180;
  const lx = dx * Math.cos(rotRad) - dy * Math.sin(rotRad);
  const ly = dx * Math.sin(rotRad) + dy * Math.cos(rotRad);
  return Math.abs(lx) <= geom.w / 2 + 12 * geom.scaleFactor && Math.abs(ly) <= geom.h / 2 + 12 * geom.scaleFactor;
}

function wrapBubbleText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.trim().split(/\s+/);
    let current = '';

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  radius: number
) {
  const r = clamp(radius, 0, Math.min(rx, ry));
  ctx.beginPath();
  ctx.moveTo(-rx + r, -ry);
  ctx.lineTo(rx - r, -ry);
  ctx.quadraticCurveTo(rx, -ry, rx, -ry + r);
  ctx.lineTo(rx, ry - r);
  ctx.quadraticCurveTo(rx, ry, rx - r, ry);
  ctx.lineTo(-rx + r, ry);
  ctx.quadraticCurveTo(-rx, ry, -rx, ry - r);
  ctx.lineTo(-rx, -ry + r);
  ctx.quadraticCurveTo(-rx, -ry, -rx + r, -ry);
  ctx.closePath();
}

function buildRoundedRectWithTailPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  radius: number,
  localAngleRad: number,
  tipLocalX: number,
  tipLocalY: number,
  tailDist: number
) {
  const r = clamp(radius, 0, Math.min(rx, ry));
  const samples: { x: number; y: number }[] = [];
  const cornerSteps = 10;

  const pushArc = (cx: number, cy: number, startA: number, endA: number) => {
    for (let i = 0; i <= cornerSteps; i++) {
      const a = startA + ((endA - startA) * i) / cornerSteps;
      samples.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  };

  pushArc(rx - r, -ry + r, -Math.PI / 2, 0);
  pushArc(rx - r, ry - r, 0, Math.PI / 2);
  pushArc(-rx + r, ry - r, Math.PI / 2, Math.PI);
  pushArc(-rx + r, -ry + r, Math.PI, (Math.PI * 3) / 2);

  if (tailDist <= 2) {
    ctx.beginPath();
    samples.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    return;
  }

  // Normalize angle difference to find perimeter sample nearest to localAngleRad
  const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.atan2(samples[i].y, samples[i].x);
    const diff = Math.abs(norm(a - localAngleRad));
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }

  const baseHalfSpan = Math.max(2, Math.round(Math.min(rx, ry) * 0.12));
  const halfAngle = clamp(0.18, 0.1, 0.28);
  const perim = samples[bestIdx];
  const tangentX = -Math.sin(localAngleRad);
  const tangentY = Math.cos(localAngleRad);
  const halfBasePx = Math.min(rx, ry) * Math.sin(halfAngle) * 0.92;
  const base1 = { x: perim.x - tangentX * halfBasePx, y: perim.y - tangentY * halfBasePx };
  const base2 = { x: perim.x + tangentX * halfBasePx, y: perim.y + tangentY * halfBasePx };

  const skipRadius = Math.max(1, Math.min(3, Math.floor(baseHalfSpan / 2)));
  const ordered: { x: number; y: number }[] = [];
  const total = samples.length;

  for (let step = 0; step < total; step++) {
    const idx = (bestIdx + skipRadius + step) % total;
    if (step === total - skipRadius * 2) {
      ordered.push(base1, { x: tipLocalX, y: tipLocalY }, base2);
      break;
    }
    ordered.push(samples[idx]);
  }

  ctx.beginPath();
  ordered.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.closePath();
}

function buildEllipseWithTailPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  localAngleRad: number,
  tipLocalX: number,
  tipLocalY: number,
  tailDist: number
) {
  const segs = 96;
  ctx.beginPath();

  if (tailDist <= 2) {
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }

  const halfGap = 0.17;
  const startA = localAngleRad + halfGap;
  const endA = localAngleRad + Math.PI * 2 - halfGap;

  for (let i = 0; i <= segs; i++) {
    const a = startA + ((endA - startA) * i) / segs;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.lineTo(tipLocalX, tipLocalY);
  ctx.closePath();
}

function buildThoughtCloudPath(ctx: CanvasRenderingContext2D, rx: number, ry: number) {
  const lobes = 12;
  ctx.beginPath();
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    points.push({ x: Math.cos(a) * rx * 0.92, y: Math.sin(a) * ry * 0.92 });
  }

  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < lobes; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % lobes];
    const midAngle = ((i + 0.5) / lobes) * Math.PI * 2;
    const bulge = 1.2;
    const cx = Math.cos(midAngle) * rx * bulge;
    const cy = Math.sin(midAngle) * ry * bulge;
    ctx.quadraticCurveTo(cx, cy, p2.x, p2.y);
    void p1;
  }
  ctx.closePath();
}

function buildBurstPolygonPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  spikes: number,
  innerFactor: number,
  outerFactor: number,
  tail?: { localAngleRad: number; tipLocalX: number; tipLocalY: number; tailDist: number }
) {
  const totalVerts = spikes * 2;
  let nearestOuterIdx = -1;
  if (tail && tail.tailDist > 2) {
    const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    let bestDiff = Infinity;
    for (let i = 0; i < totalVerts; i += 2) {
      const a = (i / totalVerts) * Math.PI * 2;
      const diff = Math.abs(norm(a - tail.localAngleRad));
      if (diff < bestDiff) {
        bestDiff = diff;
        nearestOuterIdx = i;
      }
    }
  }

  ctx.beginPath();
  for (let i = 0; i < totalVerts; i++) {
    const isOuter = i % 2 === 0;
    const a = (i / totalVerts) * Math.PI * 2;
    if (isOuter && i === nearestOuterIdx && tail && tail.tailDist > 2) {
      ctx.lineTo(tail.tipLocalX, tail.tipLocalY);
    } else {
      const jitter = isOuter ? 0.94 + ((i * 7) % 5) * 0.035 : 0.95 + ((i * 3) % 3) * 0.03;
      const mult = (isOuter ? outerFactor : innerFactor) * jitter;
      const x = Math.cos(a) * rx * mult;
      const y = Math.sin(a) * ry * mult;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

export function renderBubbleClip(
  ctx: CanvasRenderingContext2D,
  clip: BubbleClip,
  frameWidth: number,
  frameHeight: number,
  timeSec: number
) {
  const anim = computeBubbleAnimationState(clip, timeSec);
  if (anim.alpha <= 0.005) return;

  const geom = getBubbleGeometry(clip, frameWidth, frameHeight);
  const { cx, cy, w, h, scaleFactor } = geom;
  const rx = w / 2;
  const ry = h / 2;
  const rotRad = ((clip.rotation || 0) * Math.PI) / 180;
  const localAngleRad = ((clip.pointerAngle - (clip.rotation || 0)) * Math.PI) / 180;
  const tailDist = (Math.max(0, clip.pointerLength) / 100) * Math.min(frameWidth, frameHeight);

  const dxTip = geom.tipX - cx;
  const dyTip = geom.tipY - cy;
  const tipLocalX = dxTip * Math.cos(-rotRad) - dyTip * Math.sin(-rotRad);
  const tipLocalY = dxTip * Math.sin(-rotRad) + dyTip * Math.cos(-rotRad);

  const fillStyle = hexToRgba(clip.fillColor, clip.fillOpacity);
  const borderWidth = Math.max(0, clip.borderWidth * scaleFactor);

  ctx.save();
  ctx.globalAlpha = anim.alpha;
  ctx.translate(cx, cy);
  if (rotRad !== 0) ctx.rotate(rotRad);
  if (anim.scale !== 1) ctx.scale(anim.scale, anim.scale);

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Draw Bubble Shape / SFX Backdrop ---
  if (clip.style === 'sfx') {
    if (clip.sfxShowBurst !== false) {
      if (clip.sfxShowShadow !== false) {
        ctx.save();
        ctx.translate(8 * scaleFactor, 9 * scaleFactor);
        buildBurstPolygonPath(ctx, rx, ry, 14, 0.72, 1.18);
        ctx.fillStyle = clip.borderColor || '#111827';
        ctx.fill();
        ctx.restore();
      }
      buildBurstPolygonPath(ctx, rx, ry, 14, 0.72, 1.18);
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (borderWidth > 0) {
        ctx.strokeStyle = clip.borderColor || '#111827';
        ctx.lineWidth = Math.max(2 * scaleFactor, borderWidth * 0.6);
        ctx.stroke();
      }
    }

    // Draw bold Comic SFX lettering
    const fontSize = Math.round(clip.fontSize * scaleFactor);
    const weight = clip.fontWeight === 'normal' ? '700' : '900';
    const italic = clip.fontStyle === 'italic' ? 'italic ' : '';
    ctx.font = `${italic}${weight} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = clip.textAlign;
    ctx.textBaseline = 'middle';

    const maxTextWidth = w * 1.12;
    const lines = wrapBubbleText(ctx, clip.text || '', maxTextWidth);
    const lineHeight = fontSize * 1.05;
    const totalH = lines.length * lineHeight;
    const textX =
      clip.textAlign === 'left' ? -rx * 0.85 : clip.textAlign === 'right' ? rx * 0.85 : 0;
    const startY = -totalH / 2 + lineHeight / 2;

    const strokeW = Math.max(2 * scaleFactor, borderWidth * 1.7);
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    if (clip.sfxShowShadow !== false) {
      ctx.fillStyle = clip.borderColor || '#111827';
      ctx.strokeStyle = clip.borderColor || '#111827';
      ctx.lineWidth = strokeW;
      lines.forEach((line, idx) => {
        const y = startY + idx * lineHeight;
        ctx.strokeText(line, textX + 6 * scaleFactor, y + 7 * scaleFactor);
        ctx.fillText(line, textX + 6 * scaleFactor, y + 7 * scaleFactor);
      });
    }

    if (borderWidth > 0) {
      ctx.strokeStyle = clip.borderColor || '#111827';
      ctx.lineWidth = strokeW;
      lines.forEach((line, idx) => {
        ctx.strokeText(line, textX, startY + idx * lineHeight);
      });
    }

    ctx.fillStyle = clip.textColor || '#EF4444';
    lines.forEach((line, idx) => {
      ctx.fillText(line, textX, startY + idx * lineHeight);
    });

    ctx.restore();
    return;
  }

  // Standard 5 speech / narration / thought / shout bubbles
  if (clip.style === 'narration') {
    drawRoundedRectPath(ctx, rx, ry, clip.cornerRadius * scaleFactor);
  } else if (clip.style === 'round') {
    buildEllipseWithTailPath(ctx, rx, ry, localAngleRad, tipLocalX, tipLocalY, tailDist);
  } else if (clip.style === 'rounded-rect') {
    buildRoundedRectWithTailPath(
      ctx,
      rx,
      ry,
      clip.cornerRadius * scaleFactor,
      localAngleRad,
      tipLocalX,
      tipLocalY,
      tailDist
    );
  } else if (clip.style === 'thought') {
    buildThoughtCloudPath(ctx, rx, ry);
  } else if (clip.style === 'shout') {
    buildBurstPolygonPath(ctx, rx, ry, 14, 0.78, 1.12, {
      localAngleRad,
      tipLocalX,
      tipLocalY,
      tailDist,
    });
  }

  // Subtle contact shadow for legibility over bright imagery
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 12 * scaleFactor;
  ctx.shadowOffsetY = 4 * scaleFactor;
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();

  if (borderWidth > 0) {
    ctx.strokeStyle = clip.borderColor || '#0F172A';
    ctx.lineWidth = borderWidth;
    ctx.stroke();
  }

  // Thought cloud graduated dot trail pointer
  if (clip.style === 'thought' && tailDist > 4) {
    const perim = getBubblePerimeterPoint(rx, ry, localAngleRad, 'thought', 0);
    const dotFracs = [0.22, 0.56, 0.88];
    const dotRadii = [14, 10, 6.5];

    dotFracs.forEach((f, i) => {
      const dotX = perim.px + (tipLocalX - perim.px) * f;
      const dotY = perim.py + (tipLocalY - perim.py) * f;
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadii[i] * scaleFactor, 0, Math.PI * 2);
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (borderWidth > 0) {
        ctx.strokeStyle = clip.borderColor || '#0F172A';
        ctx.lineWidth = Math.max(1.5 * scaleFactor, borderWidth * 0.85);
        ctx.stroke();
      }
    });
  }

  // Render bubble text inside padded safe box
  const padFactorX =
    clip.style === 'narration' || clip.style === 'rounded-rect' ? 0.86 : 0.74;
  const maxTextWidth = Math.max(40, w * padFactorX);
  const fontSize = Math.round(clip.fontSize * scaleFactor);
  const weight = clip.fontWeight === 'bold' ? '700' : '400';
  const italic = clip.fontStyle === 'italic' ? 'italic ' : '';

  ctx.font = `${italic}${weight} ${fontSize}px "DM Sans", sans-serif`;
  ctx.fillStyle = clip.textColor || '#0F172A';
  ctx.textAlign = clip.textAlign;
  ctx.textBaseline = 'middle';

  const lines = wrapBubbleText(ctx, clip.text || '', maxTextWidth);
  const lineHeight = fontSize * 1.24;
  const totalTextHeight = lines.length * lineHeight;
  const startY = -totalTextHeight / 2 + lineHeight / 2;
  const textX =
    clip.textAlign === 'left'
      ? -maxTextWidth / 2
      : clip.textAlign === 'right'
      ? maxTextWidth / 2
      : 0;

  lines.forEach((line, idx) => {
    ctx.fillText(line, textX, startY + idx * lineHeight);
  });

  ctx.restore();
}

export function renderBubbleClips(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: ProjectState,
  timeSec: number
) {
  if (project.bubbleTrackHidden) return;
  const clips = project.bubbleClips;
  if (!clips || clips.length === 0) return;

  const active = clips
    .filter((c) => timeSec >= c.startTime && timeSec <= c.startTime + c.duration)
    .sort((a, b) => a.startTime - b.startTime);

  for (const clip of active) {
    renderBubbleClip(ctx, clip, width, height, timeSec);
  }
}
