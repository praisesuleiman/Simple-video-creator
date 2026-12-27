import { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Upload,
} from 'lucide-react';
import { ASPECT_PRESETS } from '../types/editor';
import type { ProjectState, VideoClip } from '../types/editor';
import {
  getTimelineDuration,
  renderFrameAtTime,
  type ActiveSlideTransform,
} from '../engine/canvasRenderer';

interface StagePreviewProps {
  project: ProjectState;
  imageCache: Map<string, HTMLImageElement>;
  currentTime: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  selectedTrackType: 'video' | 'audio' | null;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSelectVideoClip: (clipId: string) => void;
  onUpdateVideoClipFrame: (
    clipId: string,
    patch: Partial<Pick<VideoClip, 'scale' | 'offsetX' | 'offsetY'>>,
    commitHistory?: boolean
  ) => void;
  onLoadSampleDeck: () => void;
  onDropFiles: (files: FileList) => void;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function StagePreview({
  project,
  imageCache,
  currentTime,
  isPlaying,
  selectedClipId,
  selectedTrackType,
  onTogglePlay,
  onSeek,
  onSelectVideoClip,
  onUpdateVideoClipFrame,
  onLoadSampleDeck,
  onDropFiles,
}: StagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stageBox, setStageBox] = useState({ width: 640, height: 360 });
  const [activeTransform, setActiveTransform] = useState<ActiveSlideTransform | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const preset = ASPECT_PRESETS[project.aspectPreset];
  const totalDuration = getTimelineDuration(project);

  // Compute fitted display dimensions preserving selected aspect ratio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const pad = 32;
      const availW = Math.max(240, el.clientWidth - pad);
      const availH = Math.max(180, el.clientHeight - pad);
      const targetAspect = preset.width / preset.height;

      let w = availW;
      let h = w / targetAspect;
      if (h > availH) {
        h = availH;
        w = h * targetAspect;
      }
      setStageBox({ width: Math.floor(w), height: Math.floor(h) });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [preset.width, preset.height]);

  // Render frame deterministically whenever project, time, or canvas dimensions change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const transform = renderFrameAtTime(
      ctx,
      preset.width,
      preset.height,
      project,
      imageCache,
      currentTime,
      selectedTrackType === 'video' ? selectedClipId : null
    );
    setActiveTransform(transform);
  }, [project, imageCache, currentTime, preset.width, preset.height, selectedClipId, selectedTrackType]);

  const dragStateRef = useRef<{
    mode: 'move' | 'scale';
    clipId: string;
    startClientX: number;
    startClientY: number;
    initOffsetX: number;
    initOffsetY: number;
    initScale: number;
  } | null>(null);

  const handlePointerDownStage = (e: React.PointerEvent<HTMLDivElement>, mode: 'move' | 'scale') => {
    if (isPlaying || !activeTransform) return;
    e.stopPropagation();
    const clip = activeTransform.clip;
    onSelectVideoClip(clip.id);

    dragStateRef.current = {
      mode,
      clipId: clip.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initOffsetX: clip.offsetX,
      initOffsetY: clip.offsetY,
      initScale: clip.scale,
    };

    const onMove = (ev: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = ev.clientX - drag.startClientX;
      const dy = ev.clientY - drag.startClientY;

      if (drag.mode === 'move') {
        const pctX = (dx / stageBox.width) * 100;
        const pctY = (dy / stageBox.height) * 100;
        onUpdateVideoClipFrame(
          drag.clipId,
          {
            offsetX: Math.round(Math.max(-400, Math.min(400, drag.initOffsetX + pctX)) * 10) / 10,
            offsetY: Math.round(Math.max(-400, Math.min(400, drag.initOffsetY + pctY)) * 10) / 10,
          },
          false
        );
      } else {
        const delta = (dx + dy) / 220;
        const nextScale = Math.max(0.25, Math.min(10, drag.initScale + delta));
        onUpdateVideoClipFrame(
          drag.clipId,
          { scale: Math.round(nextScale * 100) / 100 },
          false
        );
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (dragStateRef.current) {
        const currentClip = project.videoClips.find((c) => c.id === dragStateRef.current?.clipId);
        if (currentClip) {
          onUpdateVideoClipFrame(currentClip.id, {}, true);
        }
      }
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const showSelectionBox =
    !isPlaying &&
    activeTransform &&
    selectedTrackType === 'video' &&
    selectedClipId === activeTransform.clip.id;

  const boxRatioX = stageBox.width / preset.width;
  const boxRatioY = stageBox.height / preset.height;

  return (
    <section className="flex-1 min-w-0 bg-[#0B0E14] flex flex-col">
      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center p-4 relative overflow-hidden"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onDropFiles(e.dataTransfer.files);
          }
        }}
      >
        <div
          style={{ width: stageBox.width, height: stageBox.height }}
          className={`relative border bg-black shadow-2xl overflow-hidden select-none ${
            isDragOver ? 'border-[#3B82F6]' : 'border-[#232B3D]'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={preset.width}
            height={preset.height}
            style={{ width: '100%', height: '100%' }}
            className="block"
          />

          {/* Direct stage image framing overlay when paused */}
          {!isPlaying && activeTransform && (
            <div
              onPointerDown={(e) => handlePointerDownStage(e, 'move')}
              title="Drag to reposition image in frame"
              className="absolute inset-0 cursor-move"
            >
              {showSelectionBox && (
                <div
                  style={{
                    left: activeTransform.drawX * boxRatioX,
                    top: activeTransform.drawY * boxRatioY,
                    width: activeTransform.drawWidth * boxRatioX,
                    height: activeTransform.drawHeight * boxRatioY,
                  }}
                  className="absolute border border-[#3B82F6] pointer-events-none"
                >
                  <div
                    onPointerDown={(e) => handlePointerDownStage(e, 'scale')}
                    title="Drag corner to resize image"
                    className="pointer-events-auto absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-[#3B82F6] border border-white rounded-xs cursor-nwse-resize"
                  />
                  <div
                    onPointerDown={(e) => handlePointerDownStage(e, 'scale')}
                    title="Drag corner to resize image"
                    className="pointer-events-auto absolute -left-1.5 -top-1.5 w-3.5 h-3.5 bg-[#3B82F6] border border-white rounded-xs cursor-nwse-resize"
                  />
                </div>
              )}
            </div>
          )}

          {project.videoClips.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E14]/90 p-6 text-center">
              <Upload className="w-7 h-7 text-[#3B82F6] mb-3" />
              <h3 className="font-display text-base font-semibold text-[#F1F5F9]">
                Drop slides, photos, or audio to start
              </h3>
              <p className="mt-1.5 max-w-md text-xs text-[#94A3B8] leading-relaxed">
                Arrange images sequentially like a presentation deck, adjust framing and pan/zoom motion, add fade transitions, and export locally.
              </p>
              <button
                type="button"
                onClick={onLoadSampleDeck}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap"
              >
                Load Sample Presentation
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Stage Transport Bar */}
      <div className="h-12 px-5 bg-[#121722] border-t border-[#232B3D] flex items-center justify-between gap-4 shrink-0">
        <div className="font-mono-tabular text-xs text-[#F1F5F9] whitespace-nowrap">
          <span>{formatTimecode(currentTime)}</span>
          <span className="text-[#94A3B8] mx-1.5">/</span>
          <span className="text-[#94A3B8]">{formatTimecode(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Jump to start"
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded transition-colors"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 0.5))}
            title="Step back 0.5s"
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded transition-colors"
          >
            <StepBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 flex items-center justify-center rounded-md bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(totalDuration, currentTime + 0.5))}
            title="Step forward 0.5s"
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded transition-colors"
          >
            <StepForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(totalDuration)}
            title="Jump to end"
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded transition-colors"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap hidden sm:block">
          {preset.width}×{preset.height} · {preset.shortLabel}
        </div>
      </div>
    </section>
  );
}
