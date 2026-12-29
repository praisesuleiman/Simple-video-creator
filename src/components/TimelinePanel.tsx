import { useRef, useState } from 'react';
import {
  Copy,
  Droplets,
  Eye,
  EyeOff,
  Film,
  Layers,
  Link2,
  Magnet,
  MessageSquare,
  Music,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ANIMATION_OPTIONS,
  BLUR_MODE_OPTIONS,
  BUBBLE_STYLE_OPTIONS,
  PARTICLE_OPTIONS,
  TRANSITION_OPTIONS,
  isEffectClip,
} from '../types/editor';
import { getParticleIcon } from './EffectInspector';
import type {
  AudioClip,
  AudioTrack,
  BubbleClip,
  BubbleStyle,
  MediaAsset,
  ParticleType,
  ProjectState,
  VideoClip,
} from '../types/editor';
import {
  getClipTrackId,
  getTimelineDuration,
  getVideoTracks,
  resolveClipChains,
  resolveTransitionType,
} from '../engine/canvasRenderer';

interface TimelinePanelProps {
  project: ProjectState;
  assets: MediaAsset[];
  currentTime: number;
  selectedClipId: string | null;
  selectedTrackType: 'video' | 'audio' | 'bubble' | null;
  onSeek: (timeSec: number) => void;
  onSelectClip: (track: 'video' | 'audio' | 'bubble' | null, clipId: string | null) => void;
  onUpdateVideoClip: (clipId: string, patch: Partial<VideoClip>, commit?: boolean) => void;
  onUpdateAudioClip: (clipId: string, patch: Partial<AudioClip>, commit?: boolean) => void;
  onUpdateBubbleClip: (clipId: string, patch: Partial<BubbleClip>, commit?: boolean) => void;
  onAddBubbleClip: (style: BubbleStyle) => void;
  onAddEffectClip: (kind: ParticleType | 'blur') => void;
  onToggleBubbleTrackHidden: () => void;
  onDropAssetAtTime: (
    assetId: string,
    track: 'video' | 'audio',
    timeSec: number,
    audioTrackId?: string,
    videoTrackId?: string
  ) => void;
  onDropFilesOnTrack: (
    files: FileList,
    track: 'video' | 'audio',
    timeSec: number,
    audioTrackId?: string,
    videoTrackId?: string
  ) => void;
  onSplitSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onPackSlidesSequentially: (overlapSec: number) => void;
  onAddVideoTrack: () => void;
  onToggleVideoTrackHidden: (trackId: string) => void;
  onDeleteVideoTrack: (trackId: string) => void;
  onAddAudioTrack: () => void;
  onToggleAudioTrackMute: (trackId: string) => void;
  onDeleteAudioTrack: (trackId: string) => void;
}

const TRACK_HEADER_WIDTH = 144;

function formatRulerTick(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TimelinePanel({
  project,
  assets,
  currentTime,
  selectedClipId,
  selectedTrackType,
  onSeek,
  onSelectClip,
  onUpdateVideoClip,
  onUpdateAudioClip,
  onUpdateBubbleClip,
  onAddBubbleClip,
  onAddEffectClip,
  onToggleBubbleTrackHidden,
  onDropAssetAtTime,
  onDropFilesOnTrack,
  onSplitSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onPackSlidesSequentially,
  onAddVideoTrack,
  onToggleVideoTrackHidden,
  onDeleteVideoTrack,
  onAddAudioTrack,
  onToggleAudioTrackMute,
  onDeleteAudioTrack,
}: TimelinePanelProps) {
  const [pxPerSec, setPxPerSec] = useState(56);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [dragOverZone, setDragOverZone] = useState<string | null>(null);
  const [bubblePickerAnchor, setBubblePickerAnchor] = useState<{ x: number; y: number } | null>(
    null
  );
  const [effectPickerAnchor, setEffectPickerAnchor] = useState<{ x: number; y: number } | null>(
    null
  );
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const openBubblePicker = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setEffectPickerAnchor(null);
    if (bubblePickerAnchor) {
      setBubblePickerAnchor(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setBubblePickerAnchor({
      x: Math.min(window.innerWidth - 220, Math.max(12, rect.left)),
      y: Math.max(12, rect.top - 228),
    });
  };

  const openEffectPicker = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setBubblePickerAnchor(null);
    if (effectPickerAnchor) {
      setEffectPickerAnchor(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setEffectPickerAnchor({
      x: Math.min(window.innerWidth - 220, Math.max(12, rect.left)),
      y: Math.max(12, rect.top - 274),
    });
  };

  const imageClipCount = project.videoClips.filter((c) => !isEffectClip(c)).length;

  const bubbleClips = project.bubbleClips ?? [];
  const bubbleTrackHidden = Boolean(project.bubbleTrackHidden);
  const videoTracks = getVideoTracks(project);
  const chainMap = resolveClipChains(project);

  const audioTracks: AudioTrack[] =
    project.audioTracks && project.audioTracks.length > 0
      ? project.audioTracks
      : [{ id: 'audio-1', name: 'Audio 1', muted: false }];

  const totalDur = Math.max(getTimelineDuration(project) + 4, 20);
  const timelineWidth = Math.ceil(totalDur * pxPerSec);
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  const tickInterval = pxPerSec >= 80 ? 1 : pxPerSec >= 40 ? 2 : 5;
  const ticks: number[] = [];
  for (let t = 0; t <= totalDur; t += tickInterval) {
    ticks.push(t);
  }

  const getTimeFromClientX = (clientX: number): number => {
    const el = scrollAreaRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft - TRACK_HEADER_WIDTH;
    return Math.max(0, Math.round((x / pxPerSec) * 20) / 20);
  };

  const snapTime = (
    candidate: number,
    ignoreClipId: string,
    track: 'video' | 'audio' | 'bubble'
  ): number => {
    if (!snapEnabled) return Math.max(0, Math.round(candidate * 20) / 20);
    const thresholdSec = 10 / pxPerSec;
    const targets: number[] = [0, currentTime];

    if (track === 'video') {
      for (const c of project.videoClips) {
        if (c.id === ignoreClipId) continue;
        targets.push(c.startTime, c.startTime + c.duration);
      }
    } else if (track === 'bubble') {
      for (const c of bubbleClips) {
        if (c.id === ignoreClipId) continue;
        targets.push(c.startTime, c.startTime + c.duration);
      }
      for (const c of project.videoClips) {
        targets.push(c.startTime, c.startTime + c.duration);
      }
    } else {
      for (const c of project.audioClips) {
        if (c.id === ignoreClipId) continue;
        targets.push(c.startTime, c.startTime + c.duration);
      }
      for (const c of project.videoClips) {
        targets.push(c.startTime, c.startTime + c.duration);
      }
    }

    let best = candidate;
    let bestDist = thresholdSec;
    for (const target of targets) {
      const dist = Math.abs(candidate - target);
      if (dist < bestDist) {
        bestDist = dist;
        best = target;
      }
    }
    return Math.max(0, Math.round(best * 100) / 100);
  };

  const startScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    onSeek(getTimeFromClientX(e.clientX));
    const onMove = (ev: PointerEvent) => onSeek(getTimeFromClientX(ev.clientX));
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startClipDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    track: 'video' | 'audio' | 'bubble',
    clipId: string,
    mode: 'move' | 'trim-left' | 'trim-right',
    initStart: number,
    initDuration: number,
    initTrimStart = 0,
    maxAssetDur = 120,
    initTrackId?: string
  ) => {
    e.stopPropagation();
    onSelectClip(track, clipId);
    const startX = e.clientX;
    let latestTrackId = initTrackId;

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        const nextStart = snapTime(Math.max(0, initStart + dt), clipId, track);
        if (track === 'video') {
          const hitEls = document.elementsFromPoint(ev.clientX, ev.clientY);
          const laneEl = hitEls.find((el) => (el as HTMLElement).dataset?.videoTrackId);
          if (laneEl) {
            latestTrackId = (laneEl as HTMLElement).dataset.videoTrackId;
          }
          onUpdateVideoClip(clipId, { startTime: nextStart, trackId: latestTrackId }, false);
        } else if (track === 'bubble') {
          onUpdateBubbleClip(clipId, { startTime: nextStart }, false);
        } else {
          const hitEls = document.elementsFromPoint(ev.clientX, ev.clientY);
          const laneEl = hitEls.find((el) => (el as HTMLElement).dataset?.audioTrackId);
          if (laneEl) {
            latestTrackId = (laneEl as HTMLElement).dataset.audioTrackId;
          }
          onUpdateAudioClip(clipId, { startTime: nextStart, trackId: latestTrackId }, false);
        }
      } else if (mode === 'trim-right') {
        const minDur = track === 'bubble' ? 0.3 : 0.5;
        const maxDur = track === 'audio' ? maxAssetDur - initTrimStart : 120;
        const nextDur = Math.max(
          minDur,
          Math.min(maxDur, Math.round((initDuration + dt) * 20) / 20)
        );
        if (track === 'video') {
          onUpdateVideoClip(clipId, { duration: nextDur }, false);
        } else if (track === 'bubble') {
          onUpdateBubbleClip(clipId, { duration: nextDur }, false);
        } else {
          onUpdateAudioClip(clipId, { duration: nextDur }, false);
        }
      } else {
        const minDur = track === 'bubble' ? 0.3 : 0.5;
        const maxDelta = initDuration - minDur;
        const clampedDt = Math.max(-initStart, Math.min(maxDelta, dt));
        const nextStart = Math.max(0, Math.round((initStart + clampedDt) * 20) / 20);
        const nextDur = Math.max(
          minDur,
          Math.round((initDuration - (nextStart - initStart)) * 20) / 20
        );
        if (track === 'video') {
          onUpdateVideoClip(clipId, { startTime: nextStart, duration: nextDur }, false);
        } else if (track === 'bubble') {
          onUpdateBubbleClip(clipId, { startTime: nextStart, duration: nextDur }, false);
        } else {
          const nextTrim = Math.max(0, initTrimStart + (nextStart - initStart));
          onUpdateAudioClip(
            clipId,
            { startTime: nextStart, duration: nextDur, trimStart: nextTrim },
            false
          );
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (track === 'video') {
        onUpdateVideoClip(clipId, {}, true);
      } else if (track === 'bubble') {
        onUpdateBubbleClip(clipId, {}, true);
      } else {
        onUpdateAudioClip(clipId, {}, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackDrop = (
    e: React.DragEvent<HTMLDivElement>,
    track: 'video' | 'audio',
    audioTrackId?: string,
    videoTrackId?: string
  ) => {
    e.preventDefault();
    setDragOverZone(null);
    const dropTime = getTimeFromClientX(e.clientX);

    const assetId = e.dataTransfer.getData('application/x-slidereel-asset');
    if (assetId) {
      onDropAssetAtTime(assetId, track, dropTime, audioTrackId, videoTrackId);
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFilesOnTrack(e.dataTransfer.files, track, dropTime, audioTrackId, videoTrackId);
    }
  };

  return (
    <section className="h-[340px] shrink-0 bg-[#121722] border-t border-[#232B3D] flex flex-col select-none relative">
      {/* Timeline Toolbar */}
      <div className="h-10 px-4 border-b border-[#232B3D] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={onSplitSelected}
            disabled={!selectedClipId}
            title="Split clip at playhead (S)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5" />
            Split
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            disabled={!selectedClipId}
            title="Duplicate selected clip"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            title="Delete selected clip (Del)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#94A3B8] hover:text-red-400 bg-[#1A2130] border border-[#232B3D] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>

          <div className="h-4 w-px bg-[#232B3D] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onPackSlidesSequentially(0)}
            disabled={imageClipCount < 2}
            title="Align all slides back-to-back with no gaps (keeps effects in place)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Align Slides
          </button>
          <button
            type="button"
            onClick={() => onPackSlidesSequentially(0.5)}
            disabled={imageClipCount < 2}
            title="Overlap slides by 0.5s with smooth fade transitions (keeps effects in place)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            Crossfade All
          </button>

          <div className="h-4 w-px bg-[#232B3D] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={openEffectPicker}
            title="Add particle weather or Blur effect clip onto the Slides track"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#38BDF8]/50 hover:border-[#38BDF8] rounded transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
            Add Effect
          </button>

          <button
            type="button"
            onClick={openBubblePicker}
            title="Add speech bubble, narration box, or Comic SFX at playhead"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#F59E0B]/50 hover:border-[#F59E0B] rounded transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
            Add Bubble
          </button>

          <button
            type="button"
            onClick={onAddVideoTrack}
            title="Add another image layer track on top (renders in front)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#3B82F6]" />
            Add Image Track
          </button>

          <button
            type="button"
            onClick={onAddAudioTrack}
            title="Add another audio track for layering music, voiceovers, or sound effects"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-emerald-500/70 rounded transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            Add Audio Track
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
              snapEnabled
                ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#F1F5F9]'
                : 'border-[#232B3D] bg-[#1A2130] text-[#94A3B8]'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            Snap
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.max(24, z - 12))}
              className="p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
              title="Zoom out timeline"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={24}
              max={140}
              step={4}
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              aria-label="Timeline zoom"
              className="w-24"
            />
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.min(140, z + 12))}
              className="p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
              title="Zoom in timeline"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Scrollable Ruler + Multi-Track Body */}
      <div
        ref={scrollAreaRef}
        className="flex-1 min-h-0 overflow-auto bg-[#0B0E14] relative"
        onClick={() => onSelectClip(null, null)}
      >
        <div style={{ width: TRACK_HEADER_WIDTH + timelineWidth }} className="min-h-full relative flex flex-col">
          {/* Sticky Ruler Row */}
          <div className="sticky top-0 z-30 h-7 flex shrink-0 bg-[#121722] border-b border-[#232B3D]">
            <div
              style={{ width: TRACK_HEADER_WIDTH }}
              className="sticky left-0 z-40 shrink-0 bg-[#121722] border-r border-[#232B3D] px-3 flex items-center text-[11px] font-medium text-[#94A3B8]"
            >
              Time
            </div>
            <div
              style={{ width: timelineWidth }}
              onPointerDown={startScrub}
              className="relative cursor-ew-resize shrink-0 bg-[#121722]/90"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * pxPerSec }}
                  className="absolute top-0 bottom-0 border-l border-[#232B3D] pl-1.5 flex items-center"
                >
                  <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    {formatRulerTick(t)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Speech Bubbles & Comic SFX Overlay Track */}
          <div className="h-[62px] flex shrink-0 border-b-2 border-[#232B3D]">
            <div
              style={{ width: TRACK_HEADER_WIDTH }}
              className="sticky left-0 z-20 shrink-0 bg-[#121722] border-r border-[#232B3D] px-2.5 flex items-center justify-between gap-1"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <MessageSquare className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span
                  className={`text-xs font-medium truncate ${
                    bubbleTrackHidden ? 'text-[#94A3B8]/60 line-through' : 'text-[#F1F5F9]'
                  }`}
                >
                  Bubbles
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={openBubblePicker}
                  title="Add speech bubble or Comic SFX at playhead"
                  className="p-1 text-[#F59E0B] hover:bg-[#F59E0B]/15 rounded transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleBubbleTrackHidden();
                  }}
                  title={bubbleTrackHidden ? 'Show speech bubbles' : 'Hide speech bubbles'}
                  className={`p-1 rounded transition-colors ${
                    bubbleTrackHidden
                      ? 'text-amber-400 bg-amber-500/10'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {bubbleTrackHidden ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div
              style={{ width: timelineWidth }}
              className={`relative shrink-0 bg-[#17150F]/45 ${
                bubbleTrackHidden ? 'opacity-45' : ''
              }`}
            >
              {bubbleClips.map((clip) => {
                const isSelected =
                  selectedTrackType === 'bubble' && selectedClipId === clip.id;
                const isSfx = clip.style === 'sfx';
                const left = clip.startTime * pxPerSec;
                const width = Math.max(26, clip.duration * pxPerSec);
                const styleOpt = BUBBLE_STYLE_OPTIONS.find((s) => s.value === clip.style);
                const snippet = (clip.text || '').replace(/\s+/g, ' ').trim();

                return (
                  <div
                    key={clip.id}
                    style={{ left, width }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectClip('bubble', clip.id);
                    }}
                    onPointerDown={(e) =>
                      startClipDrag(
                        e,
                        'bubble',
                        clip.id,
                        'move',
                        clip.startTime,
                        clip.duration
                      )
                    }
                    className={`absolute top-1.5 bottom-1.5 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between px-2 py-1 ${
                      isSelected
                        ? isSfx
                          ? 'bg-[#351717] border-red-400 ring-1 ring-red-400 z-10'
                          : 'bg-[#2B2212] border-[#F59E0B] ring-1 ring-[#F59E0B] z-10'
                        : isSfx
                        ? 'bg-[#2A1414] border-red-500/60 hover:border-red-400'
                        : 'bg-[#211B11] border-[#F59E0B]/50 hover:border-[#F59E0B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 pointer-events-none">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold truncate ${
                          isSfx ? 'text-red-300' : 'text-amber-300'
                        }`}
                      >
                        {isSfx && <Zap className="w-2.5 h-2.5 shrink-0" />}
                        {styleOpt?.shortLabel ?? 'Bubble'}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#F1F5F9]/80 shrink-0">
                        {clip.duration.toFixed(1)}s
                      </span>
                    </div>
                    <div className="text-[10px] text-[#F1F5F9]/90 truncate pointer-events-none">
                      {snippet || '(Empty)'}
                    </div>

                    <div
                      onPointerDown={(e) =>
                        startClipDrag(
                          e,
                          'bubble',
                          clip.id,
                          'trim-left',
                          clip.startTime,
                          clip.duration
                        )
                      }
                      title="Drag to trim start"
                      className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#F59E0B]/60"
                    />
                    <div
                      onPointerDown={(e) =>
                        startClipDrag(
                          e,
                          'bubble',
                          clip.id,
                          'trim-right',
                          clip.startTime,
                          clip.duration
                        )
                      }
                      title="Drag to resize duration"
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#F59E0B]/60"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Multiple Stacked Image Track Rows (top = foreground) */}
          {videoTracks.map((track, trackIdx) => {
            const trackClips = project.videoClips
              .filter((c) => getClipTrackId(c, videoTracks) === track.id)
              .sort((a, b) => a.startTime - b.startTime);
            const dropKey = `video:${track.id}`;
            const isLastVideoTrack = trackIdx === videoTracks.length - 1;

            return (
              <div
                key={track.id}
                className={`h-[88px] flex shrink-0 ${
                  isLastVideoTrack ? 'border-b-2 border-[#232B3D]' : 'border-b border-[#232B3D]'
                }`}
              >
                <div
                  style={{ width: TRACK_HEADER_WIDTH }}
                  className="sticky left-0 z-20 shrink-0 bg-[#121722] border-r border-[#232B3D] px-2.5 flex items-center justify-between gap-1"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Film className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
                    <span
                      title={
                        trackIdx === 0 && videoTracks.length > 1
                          ? `${track.name} (Front layer)`
                          : track.name
                      }
                      className={`text-xs font-medium truncate ${
                        track.hidden ? 'text-[#94A3B8]/60 line-through' : 'text-[#F1F5F9]'
                      }`}
                    >
                      {track.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleVideoTrackHidden(track.id);
                      }}
                      title={track.hidden ? 'Show image layer' : 'Hide image layer'}
                      className={`p-1 rounded transition-colors ${
                        track.hidden
                          ? 'text-amber-400 bg-amber-500/10'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {track.hidden ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {videoTracks.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteVideoTrack(track.id);
                        }}
                        title="Remove image track"
                        className="p-1 text-[#94A3B8] hover:text-red-400 rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  data-video-track-id={track.id}
                  style={{ width: timelineWidth }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverZone(dropKey);
                  }}
                  onDragLeave={() => setDragOverZone(null)}
                  onDrop={(e) => handleTrackDrop(e, 'video', undefined, track.id)}
                  className={`relative shrink-0 transition-colors ${
                    dragOverZone === dropKey ? 'bg-[#3B82F6]/10' : ''
                  } ${track.hidden ? 'opacity-45' : ''}`}
                >
                  {(() => {
                    let slideNum = 0;
                    return trackClips.map((clip) => {
                      const isSelected = selectedTrackType === 'video' && selectedClipId === clip.id;
                      const left = clip.startTime * pxPerSec;
                      const width = Math.max(24, clip.duration * pxPerSec);

                      if (clip.clipKind === 'particle' || clip.clipKind === 'blur') {
                        const isBlur = clip.clipKind === 'blur';
                        const pType = clip.particleConfig?.type ?? 'rain';
                        const pOpt = PARTICLE_OPTIONS.find((o) => o.value === pType);
                        const blurStrength = Math.round(clip.blurConfig?.strength ?? 14);
                        const blurModeOpt = BLUR_MODE_OPTIONS.find(
                          (m) => m.value === (clip.blurConfig?.mode ?? 'full')
                        );
                        const clipTitle = isBlur
                          ? `Blur · ${blurStrength}px`
                          : pOpt?.label ?? 'Effect';
                        const clipSub = isBlur
                          ? `${blurModeOpt?.label ?? 'Full Frame'} · Layer blur`
                          : `${pOpt?.direction === 'up' ? 'Rising' : 'Falling'} · ${Math.round(
                              clip.particleConfig?.slantAngle ?? 0
                            )}° slant`;

                        return (
                          <div
                            key={clip.id}
                            style={{ left, width }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectClip('video', clip.id);
                            }}
                            onPointerDown={(e) =>
                              startClipDrag(
                                e,
                                'video',
                                clip.id,
                                'move',
                                clip.startTime,
                                clip.duration,
                                0,
                                120,
                                track.id
                              )
                            }
                            className={`absolute top-2 bottom-2 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between backdrop-blur-[1px] ${
                              isBlur
                                ? isSelected
                                  ? 'bg-[#25213D]/95 border-[#818CF8] ring-1 ring-[#818CF8] z-20'
                                  : 'bg-[#1E1B30]/85 border-[#818CF8]/70 hover:border-[#818CF8] z-[5]'
                                : isSelected
                                ? 'bg-[#162C40]/95 border-[#38BDF8] ring-1 ring-[#38BDF8] z-20'
                                : 'bg-[#132230]/85 border-[#38BDF8]/65 hover:border-[#38BDF8] z-[5]'
                            }`}
                          >
                            {clip.fadeInDuration > 0 && (
                              <div
                                style={{
                                  width: Math.min(width / 2, clip.fadeInDuration * pxPerSec),
                                }}
                                className={`absolute left-0 top-0 bottom-0 pointer-events-none bg-gradient-to-r ${
                                  isBlur
                                    ? 'from-[#818CF8]/40 to-transparent border-r border-[#818CF8]/35'
                                    : 'from-[#38BDF8]/35 to-transparent border-r border-[#38BDF8]/35'
                                }`}
                              />
                            )}
                            {clip.fadeOutDuration > 0 && (
                              <div
                                style={{
                                  width: Math.min(width / 2, clip.fadeOutDuration * pxPerSec),
                                }}
                                className={`absolute right-0 top-0 bottom-0 pointer-events-none bg-gradient-to-l ${
                                  isBlur
                                    ? 'from-[#818CF8]/40 to-transparent border-l border-[#818CF8]/35'
                                    : 'from-[#38BDF8]/35 to-transparent border-l border-[#38BDF8]/35'
                                }`}
                              />
                            )}

                            <div className="relative px-2.5 pt-1.5 flex items-center justify-between gap-1 pointer-events-none">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold truncate ${
                                  isBlur ? 'text-[#C7D2FE]' : 'text-[#BAE6FD]'
                                }`}
                              >
                                {isBlur ? (
                                  <Droplets className="w-3.5 h-3.5 text-[#818CF8] shrink-0" />
                                ) : (
                                  getParticleIcon(pType, 'w-3.5 h-3.5 text-[#38BDF8] shrink-0')
                                )}
                                <span className="truncate">{clipTitle}</span>
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#F1F5F9]/85 shrink-0">
                                {clip.duration.toFixed(1)}s
                              </span>
                            </div>

                            <div className="relative px-2.5 pb-1.5 flex items-center justify-between gap-1 text-[10px] text-[#94A3B8] pointer-events-none truncate">
                              <span className="truncate text-[#F1F5F9]/80">{clipSub}</span>
                            </div>

                            <div
                              onPointerDown={(e) =>
                                startClipDrag(
                                  e,
                                  'video',
                                  clip.id,
                                  'trim-left',
                                  clip.startTime,
                                  clip.duration,
                                  0,
                                  120,
                                  track.id
                                )
                              }
                              title="Drag to trim effect start"
                              className={`absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize ${
                                isBlur ? 'hover:bg-[#818CF8]/60' : 'hover:bg-[#38BDF8]/60'
                              }`}
                            />
                            <div
                              onPointerDown={(e) =>
                                startClipDrag(
                                  e,
                                  'video',
                                  clip.id,
                                  'trim-right',
                                  clip.startTime,
                                  clip.duration,
                                  0,
                                  120,
                                  track.id
                                )
                              }
                              title="Drag to resize effect duration"
                              className={`absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize ${
                                isBlur ? 'hover:bg-[#818CF8]/60' : 'hover:bg-[#38BDF8]/60'
                              }`}
                            />
                          </div>
                        );
                      }

                      slideNum += 1;
                      const asset = assetMap.get(clip.assetId);
                      const animLabel =
                        ANIMATION_OPTIONS.find((a) => a.value === clip.animationType)?.label ??
                        'Static';
                      const chainInfo = chainMap.get(clip.id);
                      const inSuppressed = Boolean(chainInfo && !chainInfo.isChainStart);
                      const outSuppressed = Boolean(chainInfo && !chainInfo.isChainEnd);
                      const inType = resolveTransitionType(
                        clip.transitionInType,
                        clip.fadeInDuration
                      );
                      const outType = resolveTransitionType(
                        clip.transitionOutType,
                        clip.fadeOutDuration
                      );
                      const inLabel =
                        !inSuppressed && inType !== 'none' && inType !== 'fade'
                          ? TRANSITION_OPTIONS.find((t) => t.value === inType)?.label
                          : null;

                      return (
                        <div key={clip.id}>
                          <div
                            style={{ left, width }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectClip('video', clip.id);
                            }}
                            onPointerDown={(e) =>
                              startClipDrag(
                                e,
                                'video',
                                clip.id,
                                'move',
                                clip.startTime,
                                clip.duration,
                                0,
                                120,
                                track.id
                              )
                            }
                            className={`absolute top-2 bottom-2 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between bg-[#1A2130] ${
                              isSelected
                                ? 'border-[#3B82F6] ring-1 ring-[#3B82F6] z-10'
                                : chainInfo
                                ? 'border-[#3B82F6]/55 hover:border-[#3B82F6]'
                                : 'border-[#232B3D] hover:border-[#3B82F6]/60'
                            }`}
                          >
                            {asset && (
                              <img
                                src={asset.objectUrl}
                                alt={asset.name}
                                draggable={false}
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                              />
                            )}

                            {/* Show Glide bar on inner chained segments */}
                            {inSuppressed && chainInfo && (
                              <div
                                style={{
                                  width: Math.min(width / 2, chainInfo.reframeDuration * pxPerSec),
                                }}
                                className="absolute left-0 top-0 bottom-0 bg-[#3B82F6]/20 border-r border-dashed border-[#3B82F6]/60 pointer-events-none"
                              />
                            )}

                            {!inSuppressed && inType !== 'none' && clip.fadeInDuration > 0 && (
                              <div
                                style={{
                                  width: Math.min(width / 2, clip.fadeInDuration * pxPerSec),
                                }}
                                className={`absolute left-0 top-0 bottom-0 pointer-events-none ${
                                  inType === 'fade'
                                    ? 'bg-gradient-to-r from-[#0B0E14]/85 to-transparent'
                                    : 'bg-gradient-to-r from-[#3B82F6]/45 to-transparent border-r border-[#3B82F6]/40'
                                }`}
                              />
                            )}
                            {!outSuppressed && outType !== 'none' && clip.fadeOutDuration > 0 && (
                              <div
                                style={{
                                  width: Math.min(width / 2, clip.fadeOutDuration * pxPerSec),
                                }}
                                className={`absolute right-0 top-0 bottom-0 pointer-events-none ${
                                  outType === 'fade'
                                    ? 'bg-gradient-to-l from-[#0B0E14]/85 to-transparent'
                                    : 'bg-gradient-to-l from-[#3B82F6]/45 to-transparent border-l border-[#3B82F6]/40'
                                }`}
                              />
                            )}

                            <div className="relative px-2.5 pt-1.5 flex items-center justify-between gap-1 pointer-events-none">
                              <span className="text-[11px] font-semibold text-[#F1F5F9] truncate drop-shadow">
                                {slideNum}. {asset?.name ?? 'Slide'}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#F1F5F9]/90 shrink-0 drop-shadow">
                                {clip.duration.toFixed(1)}s
                              </span>
                            </div>

                            <div className="relative px-2.5 pb-1.5 flex items-center justify-between gap-1 text-[10px] text-[#94A3B8] pointer-events-none truncate">
                              <span className="truncate text-[#F1F5F9]/85">
                                {chainInfo
                                  ? `Chain ${chainInfo.index + 1}/${chainInfo.length} · ${animLabel}`
                                  : inLabel
                                  ? `${animLabel} · ${inLabel}`
                                  : animLabel}
                              </span>
                              {clip.scale > 1.01 && (
                                <span className="font-mono-tabular text-[10px] text-[#F1F5F9]/80 shrink-0">
                                  {Math.round(clip.scale * 100)}%
                                </span>
                              )}
                            </div>

                            <div
                              onPointerDown={(e) =>
                                startClipDrag(
                                  e,
                                  'video',
                                  clip.id,
                                  'trim-left',
                                  clip.startTime,
                                  clip.duration,
                                  0,
                                  120,
                                  track.id
                                )
                              }
                              title="Drag to trim slide start"
                              className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#3B82F6]/60"
                            />
                            <div
                              onPointerDown={(e) =>
                                startClipDrag(
                                  e,
                                  'video',
                                  clip.id,
                                  'trim-right',
                                  clip.startTime,
                                  clip.duration,
                                  0,
                                  120,
                                  track.id
                                )
                              }
                              title="Drag to resize slide duration"
                              className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#3B82F6]/60"
                            />
                          </div>

                          {/* Link connector badge spanning chained seam */}
                          {chainInfo && !chainInfo.isChainStart && (
                            <div
                              style={{ left: left - 8 }}
                              title="Linked camera glide from previous sheet"
                              className="absolute top-1/2 -translate-y-1/2 z-20 w-4 h-4 rounded-full bg-[#3B82F6] text-white flex items-center justify-center pointer-events-none border border-[#0B0E14]"
                            >
                              <Link2 className="w-2.5 h-2.5" />
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            );
          })}

          {/* Multiple Audio Track Rows */}
          {audioTracks.map((track, trackIdx) => {
            const trackClips = project.audioClips.filter(
              (c) => (c.trackId ?? audioTracks[0].id) === track.id
            );
            const dropKey = `audio:${track.id}`;

            return (
              <div
                key={track.id}
                className="h-[78px] flex shrink-0 border-b border-[#232B3D]"
              >
                <div
                  style={{ width: TRACK_HEADER_WIDTH }}
                  className="sticky left-0 z-20 shrink-0 bg-[#121722] border-r border-[#232B3D] px-2.5 flex items-center justify-between gap-1"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs font-medium text-[#F1F5F9] truncate">
                      {track.name || `Audio ${trackIdx + 1}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleAudioTrackMute(track.id);
                      }}
                      title={track.muted ? 'Unmute track' : 'Mute track'}
                      className={`p-1 rounded transition-colors ${
                        track.muted
                          ? 'text-red-400 bg-red-500/10'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {track.muted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {audioTracks.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAudioTrack(track.id);
                        }}
                        title="Remove audio track"
                        className="p-1 text-[#94A3B8] hover:text-red-400 rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  data-audio-track-id={track.id}
                  style={{ width: timelineWidth }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverZone(dropKey);
                  }}
                  onDragLeave={() => setDragOverZone(null)}
                  onDrop={(e) => handleTrackDrop(e, 'audio', track.id)}
                  className={`relative shrink-0 transition-colors ${
                    dragOverZone === dropKey ? 'bg-emerald-500/10' : ''
                  } ${track.muted ? 'opacity-55' : ''}`}
                >
                  {trackClips.map((clip) => {
                    const asset = assetMap.get(clip.assetId);
                    const isSelected = selectedTrackType === 'audio' && selectedClipId === clip.id;
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(24, clip.duration * pxPerSec);
                    const peaks = asset?.waveformPeaks ?? [];

                    return (
                      <div
                        key={clip.id}
                        style={{ left, width }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip('audio', clip.id);
                        }}
                        onPointerDown={(e) =>
                          startClipDrag(
                            e,
                            'audio',
                            clip.id,
                            'move',
                            clip.startTime,
                            clip.duration,
                            clip.trimStart,
                            asset?.duration ?? 300,
                            clip.trackId ?? track.id
                          )
                        }
                        className={`absolute top-2 bottom-2 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between bg-[#132221] ${
                          isSelected
                            ? 'border-emerald-400 ring-1 ring-emerald-400 z-10'
                            : 'border-emerald-800/70 hover:border-emerald-500/70'
                        }`}
                      >
                        {peaks.length > 0 && (
                          <div className="absolute inset-0 flex items-center gap-px px-1 opacity-45 pointer-events-none">
                            {peaks.map((peak, i) => (
                              <div
                                key={i}
                                style={{ height: `${Math.round(peak * 78)}%` }}
                                className="flex-1 bg-emerald-400 rounded-xs"
                              />
                            ))}
                          </div>
                        )}

                        <div className="relative px-2.5 pt-1 flex items-center justify-between gap-2 pointer-events-none">
                          <span className="text-[11px] font-medium text-[#F1F5F9] truncate">
                            {asset?.name ?? 'Audio'}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-emerald-200 shrink-0">
                            {clip.muted || track.muted
                              ? 'Muted'
                              : `${Math.round(clip.volume * 100)}%`}
                          </span>
                        </div>

                        <div className="relative px-2.5 pb-1 text-[10px] font-mono-tabular text-emerald-200/80 pointer-events-none">
                          {clip.duration.toFixed(1)}s
                        </div>

                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'audio',
                              clip.id,
                              'trim-left',
                              clip.startTime,
                              clip.duration,
                              clip.trimStart,
                              asset?.duration ?? 300,
                              clip.trackId ?? track.id
                            )
                          }
                          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-emerald-400/60"
                        />
                        <div
                          onPointerDown={(e) =>
                            startClipDrag(
                              e,
                              'audio',
                              clip.id,
                              'trim-right',
                              clip.startTime,
                              clip.duration,
                              clip.trimStart,
                              asset?.duration ?? 300,
                              clip.trackId ?? track.id
                            )
                          }
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-emerald-400/60"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Playhead Needle spanning Ruler + All Tracks */}
          <div
            style={{ left: TRACK_HEADER_WIDTH + currentTime * pxPerSec }}
            className="absolute top-0 bottom-0 w-0.5 bg-[#F59E0B] pointer-events-none z-30"
          >
            <div
              onPointerDown={startScrub}
              className="pointer-events-auto -ml-1.5 w-3.5 h-3.5 bg-[#F59E0B] rounded-b-sm cursor-ew-resize sticky top-0"
            />
          </div>
        </div>
      </div>

      {/* Floating Quick-Picker Popover for 6 Bubble & Comic SFX Styles */}
      {bubblePickerAnchor && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setBubblePickerAnchor(null)}
          />
          <div
            style={{ left: bubblePickerAnchor.x, top: bubblePickerAnchor.y }}
            className="fixed z-50 w-48 rounded-lg bg-[#121722] border border-[#232B3D] shadow-2xl p-1.5 space-y-0.5"
          >
            <div className="px-2 py-1 text-[10px] font-medium text-[#94A3B8]">
              Add at Playhead
            </div>
            {BUBBLE_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onAddBubbleClip(opt.value);
                  setBubblePickerAnchor(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs font-medium text-[#F1F5F9] hover:bg-[#1A2130] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2">
                  {opt.value === 'sfx' ? (
                    <Zap className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <MessageSquare className="w-3.5 h-3.5 text-[#F59E0B]" />
                  )}
                  {opt.label}
                </span>
                {opt.value === 'sfx' && (
                  <span className="text-[10px] text-red-300 font-semibold">!</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Floating Quick-Picker Popover for 6 Particle Effects + Blur */}
      {effectPickerAnchor && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setEffectPickerAnchor(null)}
          />
          <div
            style={{ left: effectPickerAnchor.x, top: effectPickerAnchor.y }}
            className="fixed z-50 w-52 rounded-lg bg-[#121722] border border-[#232B3D] shadow-2xl p-1.5 space-y-0.5"
          >
            <div className="px-2 py-1 text-[10px] font-medium text-[#94A3B8]">
              Add Effect on Slides Track
            </div>
            {PARTICLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onAddEffectClip(opt.value);
                  setEffectPickerAnchor(null);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs font-medium text-[#F1F5F9] hover:bg-[#1A2130] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2">
                  {getParticleIcon(opt.value, 'w-3.5 h-3.5 text-[#38BDF8]')}
                  {opt.label}
                </span>
                <span className="text-[10px] text-[#94A3B8]">
                  {opt.direction === 'up' ? '↑' : '↓'}
                </span>
              </button>
            ))}
            <div className="my-1 border-t border-[#232B3D]" />
            <button
              type="button"
              onClick={() => {
                onAddEffectClip('blur');
                setEffectPickerAnchor(null);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs font-medium text-[#F1F5F9] hover:bg-[#1A2130] transition-colors text-left"
            >
              <span className="inline-flex items-center gap-2">
                <Droplets className="w-3.5 h-3.5 text-[#818CF8]" />
                Blur
              </span>
              <span className="text-[10px] text-[#818CF8]">Layer</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
