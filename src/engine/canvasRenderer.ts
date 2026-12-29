import { isEffectClip } from '../types/editor';
import type { ProjectState, TransitionType, VideoClip, VideoTrack } from '../types/editor';
import { renderBubbleClips } from './bubbleRenderer';
import { renderBlurEffect, renderParticleEffect } from './effectRenderer';

export interface ActiveSlideTransform {
  clip: VideoClip;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  alpha: number;
}

export interface ClipChainInfo {
  groupId: string;
  index: number;
  length: number;
  isChainStart: boolean;
  isChainEnd: boolean;
  prevClip: VideoClip | null;
  nextClip: VideoClip | null;
  reframeDuration: number;
}

interface ClipRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ClipTransitionResult {
  alpha: number;
  translateX: number;
  translateY: number;
  clipRect: ClipRect | null;
}

export function getVideoTracks(project: ProjectState): VideoTrack[] {
  return project.videoTracks && project.videoTracks.length > 0
    ? project.videoTracks
    : [{ id: 'video-1', name: 'Slides 1', hidden: false }];
}

export function getClipTrackId(clip: VideoClip, tracks: VideoTrack[]): string {
  if (clip.trackId && tracks.some((t) => t.id === clip.trackId)) {
    return clip.trackId;
  }
  // Legacy / unassigned clips live on the bottom base track so adding a foreground track stays on top.
  return tracks[tracks.length - 1].id;
}

export function resolveClipChains(project: ProjectState): Map<string, ClipChainInfo> {
  const result = new Map<string, ClipChainInfo>();
  const tracks = getVideoTracks(project);

  for (const track of tracks) {
    const trackClips = project.videoClips
      .filter((c) => !isEffectClip(c) && getClipTrackId(c, tracks) === track.id)
      .sort((a, b) => a.startTime - b.startTime);

    let run: VideoClip[] = [];

    const flushRun = () => {
      if (run.length >= 2) {
        const groupId = run[0].chainGroupId!;
        for (let i = 0; i < run.length; i++) {
          const clip = run[i];
          const safeReframe = clamp(
            clip.reframeDuration ?? 0.8,
            0.1,
            Math.max(0.1, clip.duration - 0.1)
          );
          result.set(clip.id, {
            groupId,
            index: i,
            length: run.length,
            isChainStart: i === 0,
            isChainEnd: i === run.length - 1,
            prevClip: i > 0 ? run[i - 1] : null,
            nextClip: i < run.length - 1 ? run[i + 1] : null,
            reframeDuration: safeReframe,
          });
        }
      }
      run = [];
    };

    for (const clip of trackClips) {
      if (!clip.chainGroupId) {
        flushRun();
        continue;
      }

      if (run.length === 0) {
        run.push(clip);
        continue;
      }

      const prev = run[run.length - 1];
      const prevEnd = prev.startTime + prev.duration;
      const gap = clip.startTime - prevEnd;
      const isContiguous = gap <= 0.15;

      if (
        prev.chainGroupId === clip.chainGroupId &&
        prev.assetId === clip.assetId &&
        isContiguous
      ) {
        run.push(clip);
      } else {
        flushRun();
        run.push(clip);
      }
    }

    flushRun();
  }

  return result;
}

export function findPreviousSameImageClip(
  project: ProjectState,
  targetClip: VideoClip
): VideoClip | null {
  if (isEffectClip(targetClip)) return null;
  const tracks = getVideoTracks(project);
  const trackId = getClipTrackId(targetClip, tracks);
  const sorted = project.videoClips
    .filter((c) => !isEffectClip(c) && getClipTrackId(c, tracks) === trackId)
    .sort((a, b) => a.startTime - b.startTime);

  const idx = sorted.findIndex((c) => c.id === targetClip.id);
  if (idx <= 0) return null;
  const prev = sorted[idx - 1];
  return prev.assetId === targetClip.assetId ? prev : null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function resolveTransitionType(
  explicit: TransitionType | undefined,
  duration: number
): TransitionType {
  if (explicit !== undefined) return explicit;
  return duration > 0 ? 'fade' : 'none';
}

function intersectRect(a: ClipRect | null, b: ClipRect): ClipRect {
  if (!a) return b;
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  return {
    x: x1,
    y: y1,
    w: Math.max(0, x2 - x1),
    h: Math.max(0, y2 - y1),
  };
}

export function computeClipTransition(
  clip: VideoClip,
  frameWidth: number,
  frameHeight: number,
  timeSec: number,
  options?: { suppressIn?: boolean; suppressOut?: boolean }
): ClipTransitionResult {
  const localTime = timeSec - clip.startTime;
  if (localTime < 0 || localTime > clip.duration) {
    return { alpha: 0, translateX: 0, translateY: 0, clipRect: null };
  }

  let alpha = 1;
  let translateX = 0;
  let translateY = 0;
  let clipRect: ClipRect | null = null;

  const inType = resolveTransitionType(clip.transitionInType, clip.fadeInDuration);
  if (
    !options?.suppressIn &&
    inType !== 'none' &&
    clip.fadeInDuration > 0 &&
    localTime < clip.fadeInDuration
  ) {
    const u = clamp(localTime / clip.fadeInDuration, 0, 1);
    const e = easeInOutCubic(u);
    switch (inType) {
      case 'fade':
        alpha *= u;
        break;
      case 'slide-left':
        translateX += (1 - e) * frameWidth;
        break;
      case 'slide-right':
        translateX -= (1 - e) * frameWidth;
        break;
      case 'slide-up':
        translateY += (1 - e) * frameHeight;
        break;
      case 'slide-down':
        translateY -= (1 - e) * frameHeight;
        break;
      case 'wipe-left':
        clipRect = intersectRect(clipRect, {
          x: frameWidth * (1 - e),
          y: 0,
          w: frameWidth * e,
          h: frameHeight,
        });
        break;
      case 'wipe-right':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: 0,
          w: frameWidth * e,
          h: frameHeight,
        });
        break;
      case 'wipe-up':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: frameHeight * (1 - e),
          w: frameWidth,
          h: frameHeight * e,
        });
        break;
      case 'wipe-down':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: 0,
          w: frameWidth,
          h: frameHeight * e,
        });
        break;
    }
    if (inType !== 'fade' && clip.transitionInFadeBlend) {
      alpha *= u;
    }
  }

  const timeLeft = clip.duration - localTime;
  const outType = resolveTransitionType(clip.transitionOutType, clip.fadeOutDuration);
  if (
    !options?.suppressOut &&
    outType !== 'none' &&
    clip.fadeOutDuration > 0 &&
    timeLeft < clip.fadeOutDuration
  ) {
    const u = clamp(timeLeft / clip.fadeOutDuration, 0, 1);
    const e = easeInOutCubic(1 - u);
    switch (outType) {
      case 'fade':
        alpha *= u;
        break;
      case 'slide-left':
        translateX -= e * frameWidth;
        break;
      case 'slide-right':
        translateX += e * frameWidth;
        break;
      case 'slide-up':
        translateY -= e * frameHeight;
        break;
      case 'slide-down':
        translateY += e * frameHeight;
        break;
      case 'wipe-left':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: 0,
          w: frameWidth * (1 - e),
          h: frameHeight,
        });
        break;
      case 'wipe-right':
        clipRect = intersectRect(clipRect, {
          x: frameWidth * e,
          y: 0,
          w: frameWidth * (1 - e),
          h: frameHeight,
        });
        break;
      case 'wipe-up':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: 0,
          w: frameWidth,
          h: frameHeight * (1 - e),
        });
        break;
      case 'wipe-down':
        clipRect = intersectRect(clipRect, {
          x: 0,
          y: frameHeight * e,
          w: frameWidth,
          h: frameHeight * (1 - e),
        });
        break;
    }
    if (outType !== 'fade' && clip.transitionOutFadeBlend) {
      alpha *= u;
    }
  }

  return { alpha, translateX, translateY, clipRect };
}

export function computeClipAlpha(clip: VideoClip, timeSec: number): number {
  return computeClipTransition(clip, 1920, 1080, timeSec).alpha;
}

function computeClipGeometryAtProgress(
  clip: VideoClip,
  imgWidth: number,
  imgHeight: number,
  frameWidth: number,
  frameHeight: number,
  rawProgress: number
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

  const clampedProgress = clamp(rawProgress, 0, 1);
  const p = easeInOutQuad(clampedProgress);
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
    case 'ken-burns':
      animScale = 1 + zoomDelta * 0.85 * p + panShift * 0.8;
      animPanX = (p - 0.5) * panShift * 0.85 * frameWidth;
      animPanY = (0.5 - p) * panShift * 0.45 * frameHeight;
      break;
    case 'breathe': {
      const wave = Math.sin(clampedProgress * Math.PI);
      animScale = 1 + zoomDelta * 0.75 * wave;
      break;
    }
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

export function computeClipGeometry(
  clip: VideoClip,
  imgWidth: number,
  imgHeight: number,
  frameWidth: number,
  frameHeight: number,
  timeSec: number,
  chainInfo?: ClipChainInfo
): { drawX: number; drawY: number; drawWidth: number; drawHeight: number } {
  const localTime = timeSec - clip.startTime;

  if (chainInfo && !chainInfo.isChainStart && chainInfo.prevClip) {
    const glideDur = chainInfo.reframeDuration;
    if (localTime < glideDur) {
      const prevEnd = computeClipGeometryAtProgress(
        chainInfo.prevClip,
        imgWidth,
        imgHeight,
        frameWidth,
        frameHeight,
        1
      );
      const currStart = computeClipGeometryAtProgress(
        clip,
        imgWidth,
        imgHeight,
        frameWidth,
        frameHeight,
        0
      );

      const u = clamp(localTime / Math.max(0.01, glideDur), 0, 1);
      const e = easeInOutCubic(u);

      const prevCx = prevEnd.drawX + prevEnd.drawWidth / 2;
      const prevCy = prevEnd.drawY + prevEnd.drawHeight / 2;
      const currCx = currStart.drawX + currStart.drawWidth / 2;
      const currCy = currStart.drawY + currStart.drawHeight / 2;

      const drawWidth = prevEnd.drawWidth + (currStart.drawWidth - prevEnd.drawWidth) * e;
      const drawHeight = prevEnd.drawHeight + (currStart.drawHeight - prevEnd.drawHeight) * e;
      const cx = prevCx + (currCx - prevCx) * e;
      const cy = prevCy + (currCy - prevCy) * e;

      return {
        drawX: cx - drawWidth / 2,
        drawY: cy - drawHeight / 2,
        drawWidth,
        drawHeight,
      };
    }

    const postGlideDur = Math.max(0.01, clip.duration - glideDur);
    const animProgress = clamp((localTime - glideDur) / postGlideDur, 0, 1);
    return computeClipGeometryAtProgress(
      clip,
      imgWidth,
      imgHeight,
      frameWidth,
      frameHeight,
      animProgress
    );
  }

  const rawProgress = clamp(localTime / Math.max(0.01, clip.duration), 0, 1);
  return computeClipGeometryAtProgress(
    clip,
    imgWidth,
    imgHeight,
    frameWidth,
    frameHeight,
    rawProgress
  );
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
  timeSec: number,
  preferredClipId?: string | null
): ActiveSlideTransform | null {
  ctx.save();
  ctx.fillStyle = project.backgroundColor || '#0B0E14';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const tracks = getVideoTracks(project);
  const chainMap = resolveClipChains(project);

  let topTransform: ActiveSlideTransform | null = null;
  let preferredTransform: ActiveSlideTransform | null = null;

  // Render tracks from bottom (highest index) to top (index 0 = foreground)
  for (let t = tracks.length - 1; t >= 0; t--) {
    const track = tracks[t];
    if (track.hidden) continue;

    const activeClips = project.videoClips
      .filter(
        (c) =>
          getClipTrackId(c, tracks) === track.id &&
          timeSec >= c.startTime &&
          timeSec <= c.startTime + c.duration
      )
      .sort((a, b) => {
        const order = (c: VideoClip) =>
          c.clipKind === 'particle' ? 2 : c.clipKind === 'blur' ? 1 : 0;
        const diff = order(a) - order(b);
        return diff !== 0 ? diff : a.startTime - b.startTime;
      });

    for (const clip of activeClips) {
      if (clip.clipKind === 'particle') {
        renderParticleEffect(ctx, width, height, clip, timeSec);
        continue;
      }
      if (clip.clipKind === 'blur') {
        renderBlurEffect(ctx, width, height, clip, timeSec);
        continue;
      }

      const img = imageCache.get(clip.assetId);
      if (!img || !img.complete || img.naturalWidth === 0) continue;

      const chainInfo = chainMap.get(clip.id);
      const trans = computeClipTransition(clip, width, height, timeSec, {
        suppressIn: Boolean(chainInfo && !chainInfo.isChainStart),
        suppressOut: Boolean(chainInfo && !chainInfo.isChainEnd),
      });
      if (trans.alpha <= 0.001) continue;
      if (trans.clipRect && (trans.clipRect.w <= 0.5 || trans.clipRect.h <= 0.5)) continue;

      const geom = computeClipGeometry(
        clip,
        img.naturalWidth,
        img.naturalHeight,
        width,
        height,
        timeSec,
        chainInfo
      );

      ctx.save();
      if (trans.clipRect) {
        ctx.beginPath();
        ctx.rect(trans.clipRect.x, trans.clipRect.y, trans.clipRect.w, trans.clipRect.h);
        ctx.clip();
      }
      if (trans.translateX !== 0 || trans.translateY !== 0) {
        ctx.translate(trans.translateX, trans.translateY);
      }

      ctx.save();
      ctx.globalAlpha = trans.alpha;
      ctx.drawImage(img, geom.drawX, geom.drawY, geom.drawWidth, geom.drawHeight);
      ctx.restore();

      drawTitleOverlay(ctx, clip, width, height, trans.alpha);
      ctx.restore();

      const slideTransform: ActiveSlideTransform = {
        clip,
        drawX: geom.drawX + trans.translateX,
        drawY: geom.drawY + trans.translateY,
        drawWidth: geom.drawWidth,
        drawHeight: geom.drawHeight,
        alpha: trans.alpha,
      };
      topTransform = slideTransform;
      if (preferredClipId && clip.id === preferredClipId) {
        preferredTransform = slideTransform;
      }
    }
  }

  renderBubbleClips(ctx, width, height, project, timeSec);

  ctx.restore();
  return preferredTransform ?? topTransform;
}

export function getTimelineDuration(project: ProjectState): number {
  let maxEnd = 0;
  for (const clip of project.videoClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  for (const clip of project.bubbleClips ?? []) {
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
  for (const clip of project.bubbleClips ?? []) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  for (const clip of project.audioClips) {
    maxEnd = Math.max(maxEnd, clip.startTime + clip.duration);
  }
  return maxEnd;
}
