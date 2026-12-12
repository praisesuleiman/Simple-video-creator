import type { ProjectState, VideoClip } from '../types/editor';

export interface ActiveSlideTransform {
  clip: VideoClip;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  alpha: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function computeClipAlpha(clip: VideoClip, timeSec: number): number {
  const localTime = timeSec - clip.startTime;
  if (localTime < 0 || localTime > clip.duration) return 0;

  let alpha = 1;
  if (clip.fadeInDuration > 0 && localTime < clip.fadeInDuration) {
    alpha = Math.min(alpha, clamp(localTime / clip.fadeInDuration, 0, 1));
  }
  const timeLeft = clip.duration - localTime;
  if (clip.fadeOutDuration > 0 && timeLeft < clip.fadeOutDuration) {
    alpha = Math.min(alpha, clamp(timeLeft / clip.fadeOutDuration, 0, 1));
  }
  return alpha;
}

export function computeClipGeometry(
  clip: VideoClip,
  imgWidth: number,
  imgHeight: number,
  frameWidth: number,
  frameHeight: number,
  timeSec: number
): { drawX: number; drawY: number; drawWidth: number; drawHeight: number } {
  const imgAspect = imgWidth / Math.max(1, imgHeight);
  const frameAspect = frameWidth / Math.max(1, frameHeight);

  let baseWidth = frameWidth;
  let baseHeight = frameHeight;

  if (clip.fitMode === 'contain') {
    if (imgAspect > frameAspect) {
      baseWidth = frameWidth;
      baseHeight = frameWidth / imgAspect;
    } else {
      baseHeight = frameHeight;
      baseWidth = frameHeight * imgAspect;
    }
  } else {
    if (imgAspect > frameAspect) {
      baseHeight = frameHeight;
      baseWidth = frameHeight * imgAspect;
    } else {
      baseWidth = frameWidth;
      baseHeight = frameWidth / imgAspect;
    }
  }

  const rawProgress = clamp((timeSec - clip.startTime) / Math.max(0.01, clip.duration), 0, 1);
  const p = easeInOutQuad(rawProgress);
  const intensity = clamp(clip.animationIntensity, 0.05, 1);

  let animScale = 1;
  let animPanX = 0;
  let animPanY = 0;

  const zoomDelta = 0.28 * intensity;
  const panShift = 0.14 * intensity;

  switch (clip.animationType) {
    case 'zoom-in':
      animScale = 1 + zoomDelta * p;
      break;
    case 'zoom-out':
      animScale = 1 + zoomDelta * (1 - p);
      break;
    case 'pan-left':
      animScale = 1 + panShift * 1.35;
      animPanX = (0.5 - p) * panShift * frameWidth;
      break;
    case 'pan-right':
      animScale = 1 + panShift * 1.35;
      animPanX = (p - 0.5) * panShift * frameWidth;
      break;
    case 'pan-up':
      animScale = 1 + panShift * 1.35;
      animPanY = (0.5 - p) * panShift * frameHeight;
      break;
    case 'pan-down':
      animScale = 1 + panShift * 1.35;
      animPanY = (p - 0.5) * panShift * frameHeight;
      break;
    case 'none':
    default:
      break;
  }

  const drawWidth = baseWidth * clip.scale * animScale;
  const drawHeight = baseHeight * clip.scale * animScale;

  const centerX = frameWidth / 2 + (clip.offsetX / 100) * frameWidth + animPanX;
  const centerY = frameHeight / 2 + (clip.offsetY / 100) * frameHeight + animPanY;

  return {
    drawX: centerX - drawWidth / 2,
    drawY: centerY - drawHeight / 2,
    drawWidth,
    drawHeight,
  };
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text.trim()) return [];
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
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
  return lines;
}

function drawTitleOverlay(
  ctx: CanvasRenderingContext2D,
  clip: VideoClip,
  width: number,
  height: number,
  alpha: number
) {
  const ov = clip.titleOverlay;
  if (!ov.enabled || (!ov.title.trim() && !ov.subtitle.trim())) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const scaleFactor = Math.min(width, height) / 1080;
  const titleSize = Math.round(ov.fontSize * scaleFactor);
  const subtitleSize = Math.round(titleSize * 0.46);
  const padX = Math.round(width * 0.065);
  const padY = Math.round(height * 0.08);
  const maxTextWidth = width - padX * 2;

  if (ov.showScrim) {
    if (ov.position === 'top-center') {
      const scrim = ctx.createLinearGradient(0, 0, 0, height * 0.42);
      scrim.addColorStop(0, 'rgba(7, 10, 15, 0.82)');
      scrim.addColorStop(1, 'rgba(7, 10, 15, 0)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height * 0.42);
    } else if (ov.position === 'center') {
      ctx.fillStyle = 'rgba(7, 10, 15, 0.46)';
      ctx.fillRect(0, 0, width, height);
    } else {
      const scrim = ctx.createLinearGradient(0, height * 0.52, 0, height);
      scrim.addColorStop(0, 'rgba(7, 10, 15, 0)');
      scrim.addColorStop(1, 'rgba(7, 10, 15, 0.86)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, height * 0.52, width, height * 0.48);
    }
  }

  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  const titleLines = wrapLines(ctx, ov.title, maxTextWidth);

  ctx.font = `400 ${subtitleSize}px "DM Sans", sans-serif`;
  const subLines = wrapLines(ctx, ov.subtitle, maxTextWidth);

  const titleLineHeight = titleSize * 1.18;
  const subLineHeight = subtitleSize * 1.38;
  const gapBetween = titleLines.length > 0 && subLines.length > 0 ? Math.round(titleSize * 0.28) : 0;
  const totalBlockHeight =
    titleLines.length * titleLineHeight + gapBetween + subLines.length * subLineHeight;

  const isCentered = ov.position !== 'bottom-left';
  ctx.textAlign = isCentered ? 'center' : 'left';
  ctx.textBaseline = 'top';
  const anchorX = isCentered ? width / 2 : padX;

  let startY = padY;
  if (ov.position === 'center') {
    startY = (height - totalBlockHeight) / 2;
  } else if (ov.position === 'bottom-left' || ov.position === 'bottom-center') {
    startY = height - padY - totalBlockHeight;
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 14 * scaleFactor;
  ctx.shadowOffsetY = 2 * scaleFactor;

  ctx.fillStyle = ov.textColor || '#F8FAFC';
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, anchorX, startY + idx * titleLineHeight);
  });

  if (subLines.length > 0) {
    const subY = startY + titleLines.length * titleLineHeight + gapBetween;
    ctx.globalAlpha = alpha * 0.88;
    ctx.font = `400 ${subtitleSize}px "DM Sans", sans-serif`;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, anchorX, subY + idx * subLineHeight);
    });
  }

  ctx.restore();
}

export function renderFrameAtTime(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  project: ProjectState,
  imageCache: Map<string, HTMLImageElement>,
  timeSec: number
): ActiveSlideTransform | null {
  ctx.save();
  ctx.fillStyle = project.backgroundColor || '#0B0E14';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const activeClips = project.videoClips
    .filter((c) => timeSec >= c.startTime && timeSec <= c.startTime + c.duration)
    .sort((a, b) => a.startTime - b.startTime);

  let topTransform: ActiveSlideTransform | null = null;

  for (const clip of activeClips) {
    const img = imageCache.get(clip.assetId);
    if (!img || !img.complete || img.naturalWidth === 0) continue;

    const alpha = computeClipAlpha(clip, timeSec);
    if (alpha <= 0.001) continue;

    const geom = computeClipGeometry(
      clip,
      img.naturalWidth,
      img.naturalHeight,
      width,
      height,
      timeSec
    );

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, geom.drawX, geom.drawY, geom.drawWidth, geom.drawHeight);
    ctx.restore();

    drawTitleOverlay(ctx, clip, width, height, alpha);

    topTransform = {
      clip,
      ...geom,
      alpha,
    };
  }

  ctx.restore();
  return topTransform;
}

export function getTimelineDuration(project: ProjectState): number {
  let maxEnd = 0;
  for (const clip of project.videoClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  for (const clip of project.audioClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  return Math.max(maxEnd, 5);
}

export function getContentEndTime(project: ProjectState): number {
  let maxEnd = 0;
  for (const clip of project.videoClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  for (const clip of project.audioClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  return maxEnd;
}
