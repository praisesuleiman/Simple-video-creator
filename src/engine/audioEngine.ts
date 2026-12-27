import { getMediaBlob } from './storage';
import { getContentEndTime, renderFrameAtTime } from './canvasRenderer';
import { ASPECT_PRESETS } from '../types/editor';
import type { AudioClip, MediaAsset, ProjectState } from '../types/editor';

export class AudioPlaybackController {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeNodes: { source: AudioBufferSourceNode; gain: GainNode }[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async preloadAssets(assets: MediaAsset[]): Promise<void> {
    const audioAssets = assets.filter((a) => a.type === 'audio');
    if (audioAssets.length === 0) return;
    const ctx = this.ensureContext();
    for (const asset of audioAssets) {
      if (this.bufferCache.has(asset.id)) continue;
      try {
        let blob = await getMediaBlob(asset.id);
        if (!blob) {
          const res = await fetch(asset.objectUrl);
          blob = await res.blob();
        }
        const arrayBuf = await blob.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        this.bufferCache.set(asset.id, decoded);
      } catch {
        // Ignore unplayable audio decode failures gracefully
      }
    }
  }

  stopAll(): void {
    for (const node of this.activeNodes) {
      try {
        node.source.stop();
        node.source.disconnect();
        node.gain.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeNodes = [];
  }

  async startFrom(
    timeSec: number,
    clips: AudioClip[],
    assets: MediaAsset[],
    mutedTrackIds: Set<string> = new Set()
  ): Promise<void> {
    this.stopAll();
    if (clips.length === 0) return;

    await this.preloadAssets(assets);
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    for (const clip of clips) {
      const trackId = clip.trackId ?? 'audio-1';
      if (clip.muted || mutedTrackIds.has(trackId)) continue;
      const buf = this.bufferCache.get(clip.assetId);
      if (!buf) continue;

      const clipEnd = clip.startTime + clip.duration;
      if (clipEnd <= timeSec) continue;

      const source = ctx.createBufferSource();
      source.buffer = buf;

      const gain = ctx.createGain();
      const vol = Math.max(0, Math.min(1, clip.volume));

      const startsInFuture = clip.startTime > timeSec;
      const delay = startsInFuture ? clip.startTime - timeSec : 0;
      const offsetInClip = startsInFuture ? 0 : timeSec - clip.startTime;
      const offsetInBuffer = Math.min(buf.duration - 0.01, clip.trimStart + offsetInClip);
      const remainingDuration = Math.max(0.01, clip.duration - offsetInClip);

      const startAudioTime = now + delay;
      const endAudioTime = startAudioTime + remainingDuration;

      // Schedule fade in & fade out envelope
      const fadeInEnd = clip.startTime + clip.fadeInDuration;
      const fadeOutStart = clipEnd - clip.fadeOutDuration;

      if (timeSec < fadeInEnd && clip.fadeInDuration > 0) {
        const initRatio = startsInFuture ? 0 : Math.max(0, (timeSec - clip.startTime) / clip.fadeInDuration);
        gain.gain.setValueAtTime(vol * initRatio, startAudioTime);
        gain.gain.linearRampToValueAtTime(vol, now + Math.max(delay, fadeInEnd - timeSec));
      } else if (timeSec >= fadeOutStart && clip.fadeOutDuration > 0) {
        const remainRatio = Math.max(0, (clipEnd - timeSec) / clip.fadeOutDuration);
        gain.gain.setValueAtTime(vol * remainRatio, startAudioTime);
      } else {
        gain.gain.setValueAtTime(vol, startAudioTime);
      }

      if (clip.fadeOutDuration > 0 && endAudioTime > now) {
        const fadeStartAudioTime = Math.max(startAudioTime, now + (fadeOutStart - timeSec));
        gain.gain.setValueAtTime(
          timeSec >= fadeOutStart ? vol * Math.max(0, (clipEnd - timeSec) / clip.fadeOutDuration) : vol,
          fadeStartAudioTime
        );
        gain.gain.linearRampToValueAtTime(0, endAudioTime);
      }

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(startAudioTime, Math.max(0, offsetInBuffer), remainingDuration);

      this.activeNodes.push({ source, gain });
    }
  }
}

export interface ExportOptions {
  fps: 30 | 60;
  preferredFormat: 'auto' | 'mp4' | 'webm';
  onProgress: (percent: number, currentSec: number, totalSec: number) => void;
  signal: AbortSignal;
}

export function detectSupportedMimeType(preferred: 'auto' | 'mp4' | 'webm'): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  const list =
    preferred === 'mp4'
      ? [...mp4Candidates, ...webmCandidates]
      : preferred === 'webm'
      ? [...webmCandidates, ...mp4Candidates]
      : [...mp4Candidates, ...webmCandidates];

  for (const candidate of list) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) {
      return {
        mimeType: candidate,
        extension: candidate.startsWith('video/mp4') ? 'mp4' : 'webm',
      };
    }
  }

  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function exportTimelineVideo(
  project: ProjectState,
  assets: MediaAsset[],
  imageCache: Map<string, HTMLImageElement>,
  options: ExportOptions
): Promise<{ blob: Blob; mimeType: string; extension: 'mp4' | 'webm' }> {
  const totalDuration = getContentEndTime(project);
  if (totalDuration <= 0.1) {
    throw new Error('Add at least one image or audio clip to the timeline before exporting.');
  }

  const preset = ASPECT_PRESETS[project.aspectPreset];
  const canvas = document.createElement('canvas');
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize canvas rendering context.');

  // Draw initial frame before starting MediaRecorder
  renderFrameAtTime(ctx, preset.width, preset.height, project, imageCache, 0);

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();

  // Decode and schedule all audio clips into the recording destination
  const audioBuffers = new Map<string, AudioBuffer>();
  for (const asset of assets.filter((a) => a.type === 'audio')) {
    try {
      let blob = await getMediaBlob(asset.id);
      if (!blob) {
        const res = await fetch(asset.objectUrl);
        blob = await res.blob();
      }
      const decoded = await audioCtx.decodeAudioData(await blob.arrayBuffer());
      audioBuffers.set(asset.id, decoded);
    } catch {
      // Skip invalid audio
    }
  }

  const startAt = audioCtx.currentTime + 0.05;
  const scheduledSources: AudioBufferSourceNode[] = [];

  const mutedTrackIds = new Set(
    (project.audioTracks ?? []).filter((t) => t.muted).map((t) => t.id)
  );

  for (const clip of project.audioClips) {
    const trackId = clip.trackId ?? 'audio-1';
    if (clip.muted || mutedTrackIds.has(trackId)) continue;
    const buf = audioBuffers.get(clip.assetId);
    if (!buf) continue;
    const source = audioCtx.createBufferSource();
    source.buffer = buf;

    const gain = audioCtx.createGain();
    const vol = Math.max(0, Math.min(1, clip.volume));
    const clipStart = startAt + clip.startTime;
    const clipEnd = clipStart + clip.duration;

    if (clip.fadeInDuration > 0) {
      gain.gain.setValueAtTime(0, clipStart);
      gain.gain.linearRampToValueAtTime(vol, clipStart + Math.min(clip.fadeInDuration, clip.duration));
    } else {
      gain.gain.setValueAtTime(vol, clipStart);
    }

    if (clip.fadeOutDuration > 0) {
      const fadeStart = Math.max(clipStart, clipEnd - clip.fadeOutDuration);
      gain.gain.setValueAtTime(vol, fadeStart);
      gain.gain.linearRampToValueAtTime(0, clipEnd);
    }

    source.connect(gain);
    gain.connect(dest);
    source.start(clipStart, Math.max(0, clip.trimStart), clip.duration);
    scheduledSources.push(source);
  }

  const canvasStream = canvas.captureStream(options.fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const { mimeType, extension } = detectSupportedMimeType(options.preferredFormat);
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: preset.width >= 1920 ? 8_000_000 : 5_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let stopped = false;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      for (const s of scheduledSources) {
        try {
          s.stop();
        } catch {
          // ignore
        }
      }
      void audioCtx.close();
    };

    options.signal.addEventListener('abort', () => {
      if (stopped) return;
      stopped = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      cleanup();
      reject(new Error('Export canceled by user.'));
    });

    recorder.onerror = () => {
      if (stopped) return;
      stopped = true;
      cleanup();
      reject(new Error('Video encoder encountered an error during export.'));
    };

    recorder.onstop = () => {
      if (options.signal.aborted) return;
      cleanup();
      const blob = new Blob(chunks, { type: mimeType });
      resolve({ blob, mimeType, extension });
    };

    const renderStartMs = performance.now();
    recorder.start(250);

    const tick = () => {
      if (stopped || options.signal.aborted) return;
      const elapsedSec = (performance.now() - renderStartMs) / 1000;
      const clampedTime = Math.min(totalDuration, elapsedSec);

      renderFrameAtTime(ctx, preset.width, preset.height, project, imageCache, clampedTime);
      options.onProgress(
        Math.min(100, Math.round((clampedTime / totalDuration) * 100)),
        clampedTime,
        totalDuration
      );

      if (elapsedSec >= totalDuration) {
        stopped = true;
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
