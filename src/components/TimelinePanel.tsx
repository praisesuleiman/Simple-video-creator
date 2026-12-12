import { useRef, useState } from 'react';
import {
  Copy,
  Film,
  Layers,
  Magnet,
  Music,
  Scissors,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ANIMATION_OPTIONS } from '../types/editor';
import type { AudioClip, MediaAsset, ProjectState, VideoClip } from '../types/editor';
import { getTimelineDuration } from '../engine/canvasRenderer';

interface TimelinePanelProps {
  project: ProjectState;
  assets: MediaAsset[];
  currentTime: number;
  selectedClipId: string | null;
  selectedTrackType: 'video' | 'audio' | null;
  onSeek: (timeSec: number) => void;
  onSelectClip: (track: 'video' | 'audio' | null, clipId: string | null) => void;
  onUpdateVideoClip: (clipId: string, patch: Partial<VideoClip>, commit?: boolean) => void;
  onUpdateAudioClip: (clipId: string, patch: Partial<AudioClip>, commit?: boolean) => void;
  onDropAssetAtTime: (assetId: string, track: 'video' | 'audio', timeSec: number) => void;
  onDropFilesOnTrack: (files: FileList, track: 'video' | 'audio', timeSec: number) => void;
  onSplitSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onPackSlidesSequentially: (overlapSec: number) => void;
}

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
  onDropAssetAtTime,
  onDropFilesOnTrack,
  onSplitSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onPackSlidesSequentially,
}: TimelinePanelProps) {
  const [pxPerSec, setPxPerSec] = useState(56);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [dragOverTrack, setDragOverTrack] = useState<'video' | 'audio' | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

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
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.round((x / pxPerSec) * 20) / 20);
  };

  const snapTime = (candidate: number, ignoreClipId: string, track: 'video' | 'audio'): number => {
    if (!snapEnabled) return Math.max(0, Math.round(candidate * 20) / 20);
    const thresholdSec = 10 / pxPerSec;
    const targets: number[] = [0, currentTime];

    if (track === 'video') {
      for (const c of project.videoClips) {
        if (c.id === ignoreClipId) continue;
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
    track: 'video' | 'audio',
    clipId: string,
    mode: 'move' | 'trim-left' | 'trim-right',
    initStart: number,
    initDuration: number,
    initTrimStart = 0,
    maxAssetDur = 120
  ) => {
    e.stopPropagation();
    onSelectClip(track, clipId);
    const startX = e.clientX;

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        const nextStart = snapTime(Math.max(0, initStart + dt), clipId, track);
        if (track === 'video') {
          onUpdateVideoClip(clipId, { startTime: nextStart }, false);
        } else {
          onUpdateAudioClip(clipId, { startTime: nextStart }, false);
        }
      } else if (mode === 'trim-right') {
        const maxDur = track === 'audio' ? maxAssetDur - initTrimStart : 120;
        const nextDur = Math.max(0.5, Math.min(maxDur, Math.round((initDuration + dt) * 20) / 20));
        if (track === 'video') {
          onUpdateVideoClip(clipId, { duration: nextDur }, false);
        } else {
          onUpdateAudioClip(clipId, { duration: nextDur }, false);
        }
      } else {
        const maxDelta = initDuration - 0.5;
        const clampedDt = Math.max(-initStart, Math.min(maxDelta, dt));
        const nextStart = Math.max(0, Math.round((initStart + clampedDt) * 20) / 20);
        const nextDur = Math.max(0.5, Math.round((initDuration - (nextStart - initStart)) * 20) / 20);
        if (track === 'video') {
          onUpdateVideoClip(clipId, { startTime: nextStart, duration: nextDur }, false);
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
      } else {
        onUpdateAudioClip(clipId, {}, true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackDrop = (e: React.DragEvent<HTMLDivElement>, track: 'video' | 'audio') => {
    e.preventDefault();
    setDragOverTrack(null);
    const dropTime = getTimeFromClientX(e.clientX);

    const assetId = e.dataTransfer.getData('application/x-slidereel-asset');
    if (assetId) {
      onDropAssetAtTime(assetId, track, dropTime);
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFilesOnTrack(e.dataTransfer.files, track, dropTime);
    }
  };

  return (
    <section className="h-[272px] shrink-0 bg-[#121722] border-t border-[#232B3D] flex flex-col select-none">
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
            disabled={project.videoClips.length < 2}
            title="Align all slides back-to-back with no gaps"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Align Slides
          </button>
          <button
            type="button"
            onClick={() => onPackSlidesSequentially(0.5)}
            disabled={project.videoClips.length < 2}
            title="Overlap slides by 0.5s with smooth fade transitions"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            Crossfade All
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

      {/* Track Headers + Scrollable Lanes */}
      <div className="flex-1 min-h-0 flex">
        {/* Track Labels Column */}
        <div className="w-32 shrink-0 bg-[#121722] border-r border-[#232B3D] flex flex-col">
          <div className="h-7 border-b border-[#232B3D] px-3 flex items-center text-[11px] font-medium text-[#94A3B8]">
            Time
          </div>
          <div className="h-24 border-b border-[#232B3D] px-3 flex items-center gap-2 text-xs font-medium text-[#F1F5F9]">
            <Film className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
            <span>Slides</span>
          </div>
          <div className="flex-1 px-3 flex items-center gap-2 text-xs font-medium text-[#F1F5F9]">
            <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Audio</span>
          </div>
        </div>

        {/* Scrollable Ruler + Tracks */}
        <div
          ref={scrollAreaRef}
          className="flex-1 overflow-x-auto overflow-y-hidden bg-[#0B0E14] relative"
          onClick={() => onSelectClip(null, null)}
        >
          <div style={{ width: timelineWidth }} className="h-full flex flex-col relative">
            {/* Time Ruler */}
            <div
              onPointerDown={startScrub}
              className="h-7 border-b border-[#232B3D] bg-[#121722]/70 relative cursor-ew-resize shrink-0"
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

            {/* Video / Slides Track */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTrack('video');
              }}
              onDragLeave={() => setDragOverTrack(null)}
              onDrop={(e) => handleTrackDrop(e, 'video')}
              className={`h-24 border-b border-[#232B3D] relative transition-colors ${
                dragOverTrack === 'video' ? 'bg-[#3B82F6]/10' : ''
              }`}
            >
              {project.videoClips.map((clip, idx) => {
                const asset = assetMap.get(clip.assetId);
                const isSelected = selectedTrackType === 'video' && selectedClipId === clip.id;
                const left = clip.startTime * pxPerSec;
                const width = Math.max(24, clip.duration * pxPerSec);
                const animLabel =
                  ANIMATION_OPTIONS.find((a) => a.value === clip.animationType)?.label ?? 'Static';

                return (
                  <div
                    key={clip.id}
                    style={{ left, width }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectClip('video', clip.id);
                    }}
                    onPointerDown={(e) =>
                      startClipDrag(e, 'video', clip.id, 'move', clip.startTime, clip.duration)
                    }
                    className={`absolute top-2 bottom-2 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between bg-[#1A2130] ${
                      isSelected
                        ? 'border-[#3B82F6] ring-1 ring-[#3B82F6] z-10'
                        : 'border-[#232B3D] hover:border-[#3B82F6]/60'
                    }`}
                  >
                    {/* Thumbnail backdrop */}
                    {asset && (
                      <img
                        src={asset.objectUrl}
                        alt={asset.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                      />
                    )}

                    {/* Fade In / Fade Out visual indicators */}
                    {clip.fadeInDuration > 0 && (
                      <div
                        style={{
                          width: Math.min(width / 2, clip.fadeInDuration * pxPerSec),
                        }}
                        className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-[#0B0E14]/85 to-transparent pointer-events-none"
                      />
                    )}
                    {clip.fadeOutDuration > 0 && (
                      <div
                        style={{
                          width: Math.min(width / 2, clip.fadeOutDuration * pxPerSec),
                        }}
                        className="absolute right-0 top-0 bottom-0 bg-gradient-to-l from-[#0B0E14]/85 to-transparent pointer-events-none"
                      />
                    )}

                    <div className="relative px-2.5 pt-1.5 flex items-center justify-between gap-1 pointer-events-none">
                      <span className="text-[11px] font-semibold text-[#F1F5F9] truncate drop-shadow">
                        {idx + 1}. {asset?.name ?? 'Slide'}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#F1F5F9]/90 shrink-0 drop-shadow">
                        {clip.duration.toFixed(1)}s
                      </span>
                    </div>

                    <div className="relative px-2.5 pb-1.5 flex items-center justify-between gap-1 text-[10px] text-[#94A3B8] pointer-events-none truncate">
                      <span className="truncate text-[#F1F5F9]/85">{animLabel}</span>
                    </div>

                    {/* Left & Right Trim Handles */}
                    <div
                      onPointerDown={(e) =>
                        startClipDrag(e, 'video', clip.id, 'trim-left', clip.startTime, clip.duration)
                      }
                      title="Drag to trim slide start"
                      className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#3B82F6]/60"
                    />
                    <div
                      onPointerDown={(e) =>
                        startClipDrag(e, 'video', clip.id, 'trim-right', clip.startTime, clip.duration)
                      }
                      title="Drag to resize slide duration"
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-[#3B82F6]/60"
                    />
                  </div>
                );
              })}
            </div>

            {/* Audio Track */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTrack('audio');
              }}
              onDragLeave={() => setDragOverTrack(null)}
              onDrop={(e) => handleTrackDrop(e, 'audio')}
              className={`flex-1 relative transition-colors ${
                dragOverTrack === 'audio' ? 'bg-emerald-500/10' : ''
              }`}
            >
              {project.audioClips.map((clip) => {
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
                        asset?.duration ?? 300
                      )
                    }
                    className={`absolute top-2 bottom-2 rounded-md overflow-hidden border cursor-grab active:cursor-grabbing flex flex-col justify-between bg-[#132221] ${
                      isSelected
                        ? 'border-emerald-400 ring-1 ring-emerald-400 z-10'
                        : 'border-emerald-800/70 hover:border-emerald-500/70'
                    }`}
                  >
                    {/* Waveform Bars */}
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
                        {clip.muted ? 'Muted' : `${Math.round(clip.volume * 100)}%`}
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
                          asset?.duration ?? 300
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
                          asset?.duration ?? 300
                        )
                      }
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-emerald-400/60"
                    />
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              style={{ left: currentTime * pxPerSec }}
              className="absolute top-0 bottom-0 w-0.5 bg-[#F59E0B] pointer-events-none z-20"
            >
              <div
                onPointerDown={startScrub}
                className="pointer-events-auto -ml-1.5 w-3.5 h-3.5 bg-[#F59E0B] rounded-b-sm cursor-ew-resize"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
