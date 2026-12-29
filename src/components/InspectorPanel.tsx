import { Link2, Plus, RotateCcw, Shuffle, Type, Unlink2, Volume2, VolumeX } from 'lucide-react';
import { ANIMATION_OPTIONS, TRANSITION_OPTIONS } from '../types/editor';
import {
  findPreviousSameImageClip,
  getClipTrackId,
  getVideoTracks,
  resolveClipChains,
  resolveTransitionType,
} from '../engine/canvasRenderer';
import { BubbleInspector } from './BubbleInspector';
import { BlurInspector, ParticleInspector } from './EffectInspector';
import type {
  AudioClip,
  BubbleClip,
  MediaAsset,
  ProjectState,
  TitlePosition,
  TransitionType,
  VideoClip,
} from '../types/editor';

interface InspectorPanelProps {
  project: ProjectState;
  assets: MediaAsset[];
  selectedClipId: string | null;
  selectedTrackType: 'video' | 'audio' | 'bubble' | null;
  onUpdateProjectBg: (color: string) => void;
  onUpdateVideoClip: (clipId: string, patch: Partial<VideoClip>, commit?: boolean) => void;
  onUpdateAudioClip: (clipId: string, patch: Partial<AudioClip>, commit?: boolean) => void;
  onUpdateBubbleClip: (clipId: string, patch: Partial<BubbleClip>, commit?: boolean) => void;
  onChainNextView: (clipId: string) => void;
  onLinkToPrevious: (clipId: string) => void;
  onUnlinkFromChain: (clipId: string) => void;
}

const BG_SWATCHES = ['#0B0E14', '#000000', '#0F172A', '#1E293B', '#F8FAFC'];
const TITLE_COLORS = ['#F8FAFC', '#F59E0B', '#38BDF8', '#10B981', '#0F172A'];

export function InspectorPanel({
  project,
  assets,
  selectedClipId,
  selectedTrackType,
  onUpdateProjectBg,
  onUpdateVideoClip,
  onUpdateAudioClip,
  onUpdateBubbleClip,
  onChainNextView,
  onLinkToPrevious,
  onUnlinkFromChain,
}: InspectorPanelProps) {
  const selectedVideo =
    selectedTrackType === 'video'
      ? project.videoClips.find((c) => c.id === selectedClipId) ?? null
      : null;

  const selectedAudio =
    selectedTrackType === 'audio'
      ? project.audioClips.find((c) => c.id === selectedClipId) ?? null
      : null;

  const selectedBubble =
    selectedTrackType === 'bubble'
      ? (project.bubbleClips ?? []).find((c) => c.id === selectedClipId) ?? null
      : null;

  if (selectedBubble) {
    return (
      <BubbleInspector clip={selectedBubble} onUpdateBubbleClip={onUpdateBubbleClip} />
    );
  }

  if (selectedVideo && selectedVideo.clipKind === 'particle') {
    const videoTracks = getVideoTracks(project);
    const activeVideoTrackId = getClipTrackId(selectedVideo, videoTracks);
    return (
      <ParticleInspector
        clip={selectedVideo}
        videoTracks={videoTracks}
        activeTrackId={activeVideoTrackId}
        onUpdateVideoClip={onUpdateVideoClip}
      />
    );
  }

  if (selectedVideo && selectedVideo.clipKind === 'blur') {
    const videoTracks = getVideoTracks(project);
    const activeVideoTrackId = getClipTrackId(selectedVideo, videoTracks);
    return (
      <BlurInspector
        clip={selectedVideo}
        videoTracks={videoTracks}
        activeTrackId={activeVideoTrackId}
        onUpdateVideoClip={onUpdateVideoClip}
      />
    );
  }

  const assetForClip = selectedVideo
    ? assets.find((a) => a.id === selectedVideo.assetId)
    : selectedAudio
    ? assets.find((a) => a.id === selectedAudio.assetId)
    : null;

  if (!selectedVideo && !selectedAudio) {
    return (
      <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto">
        <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">Frame Settings</h2>
        <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
          Select a slide, particle or blur effect, speech bubble, Comic SFX, or audio clip on the timeline to adjust its look, motion, or timing.
        </p>

        <div className="mt-6 pt-5 border-t border-[#232B3D]">
          <label className="block text-xs font-medium text-[#F1F5F9] mb-2.5">
            Canvas Background
          </label>
          <div className="flex items-center gap-2">
            {BG_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => onUpdateProjectBg(swatch)}
                title={swatch}
                style={{ backgroundColor: swatch }}
                className={`w-7 h-7 rounded-md border transition-transform ${
                  project.backgroundColor.toLowerCase() === swatch.toLowerCase()
                    ? 'border-[#3B82F6] scale-105'
                    : 'border-[#232B3D]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[#232B3D] space-y-3 text-xs text-[#94A3B8]">
          <p className="font-medium text-[#F1F5F9]">Presentation Shortcuts</p>
          <div className="flex justify-between">
            <span>Play / Pause</span>
            <span className="font-mono-tabular text-[#F1F5F9]">Space</span>
          </div>
          <div className="flex justify-between">
            <span>Split Selected Clip</span>
            <span className="font-mono-tabular text-[#F1F5F9]">S</span>
          </div>
          <div className="flex justify-between">
            <span>Delete Selected</span>
            <span className="font-mono-tabular text-[#F1F5F9]">Del / Backspace</span>
          </div>
          <div className="flex justify-between">
            <span>Undo / Redo</span>
            <span className="font-mono-tabular text-[#F1F5F9]">Ctrl+Z / Ctrl+Y</span>
          </div>
        </div>
      </aside>
    );
  }

  if (selectedAudio) {
    const maxAudioDur = assetForClip?.duration ?? 300;
    const tracks =
      project.audioTracks && project.audioTracks.length > 0
        ? project.audioTracks
        : [{ id: 'audio-1', name: 'Audio 1', muted: false }];
    const activeTrackId = selectedAudio.trackId ?? tracks[0].id;

    return (
      <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto space-y-5">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">Audio Inspector</h2>
          <p className="mt-0.5 text-xs text-[#94A3B8] truncate">{assetForClip?.name ?? 'Audio Clip'}</p>
        </div>

        <div className="pt-4 border-t border-[#232B3D] space-y-3">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Audio Track</label>
            <select
              value={activeTrackId}
              onChange={(e) =>
                onUpdateAudioClip(selectedAudio.id, { trackId: e.target.value })
              }
              className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Start (sec)</label>
              <input
                type="number"
                step={0.1}
                min={0}
                value={Number(selectedAudio.startTime.toFixed(2))}
                onChange={(e) =>
                  onUpdateAudioClip(selectedAudio.id, {
                    startTime: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Duration (sec)</label>
              <input
                type="number"
                step={0.1}
                min={0.5}
                max={Math.max(0.5, maxAudioDur - selectedAudio.trimStart)}
                value={Number(selectedAudio.duration.toFixed(2))}
                onChange={(e) =>
                  onUpdateAudioClip(selectedAudio.id, {
                    duration: Math.max(
                      0.5,
                      Math.min(maxAudioDur - selectedAudio.trimStart, Number(e.target.value) || 0.5)
                    ),
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Trim Start Offset</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{selectedAudio.trimStart.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, maxAudioDur - 0.5)}
              step={0.1}
              value={selectedAudio.trimStart}
              onChange={(e) => {
                const trimStart = Number(e.target.value);
                const maxLen = Math.max(0.5, maxAudioDur - trimStart);
                onUpdateAudioClip(
                  selectedAudio.id,
                  { trimStart, duration: Math.min(selectedAudio.duration, maxLen) },
                  false
                );
              }}
              onMouseUp={() => onUpdateAudioClip(selectedAudio.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#232B3D] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#F1F5F9]">Volume & Muting</span>
            <button
              type="button"
              onClick={() => onUpdateAudioClip(selectedAudio.id, { muted: !selectedAudio.muted })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border transition-colors ${
                selectedAudio.muted
                  ? 'border-red-500/50 bg-red-500/10 text-red-300'
                  : 'border-[#232B3D] bg-[#1A2130] text-[#F1F5F9]'
              }`}
            >
              {selectedAudio.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {selectedAudio.muted ? 'Muted' : 'Active'}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Gain Level</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(selectedAudio.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={selectedAudio.volume}
              onChange={(e) =>
                onUpdateAudioClip(selectedAudio.id, { volume: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateAudioClip(selectedAudio.id, {}, true)}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Fade In</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{selectedAudio.fadeInDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(5, selectedAudio.duration)}
              step={0.1}
              value={selectedAudio.fadeInDuration}
              onChange={(e) =>
                onUpdateAudioClip(selectedAudio.id, { fadeInDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateAudioClip(selectedAudio.id, {}, true)}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Fade Out</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{selectedAudio.fadeOutDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(5, selectedAudio.duration)}
              step={0.1}
              value={selectedAudio.fadeOutDuration}
              onChange={(e) =>
                onUpdateAudioClip(selectedAudio.id, { fadeOutDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateAudioClip(selectedAudio.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>
      </aside>
    );
  }

  // Video (Slide) Inspector
  const clip = selectedVideo!;
  const videoTracks = getVideoTracks(project);
  const activeVideoTrackId = getClipTrackId(clip, videoTracks);
  const chainMap = resolveClipChains(project);
  const chainInfo = chainMap.get(clip.id) ?? null;
  const prevSameImage = findPreviousSameImageClip(project, clip);
  const canLinkPrev =
    Boolean(prevSameImage) &&
    (!chainInfo || chainInfo.isChainStart) &&
    prevSameImage?.id !== chainInfo?.prevClip?.id;

  return (
    <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto space-y-5">
      <div>
        <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">Slide Inspector</h2>
        <p className="mt-0.5 text-xs text-[#94A3B8] truncate">{assetForClip?.name ?? 'Image Slide'}</p>
      </div>

      {/* Track & Timing */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div>
          <label className="block text-[11px] text-[#94A3B8] mb-1">Image Layer Track</label>
          <select
            value={activeVideoTrackId}
            onChange={(e) => onUpdateVideoClip(clip.id, { trackId: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
          >
            {videoTracks.map((t, idx) => (
              <option key={t.id} value={t.id}>
                {t.name} {idx === 0 && videoTracks.length > 1 ? '(Front)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Start (sec)</label>
            <input
              type="number"
              step={0.1}
              min={0}
              value={Number(clip.startTime.toFixed(2))}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Duration (sec)</label>
            <input
              type="number"
              step={0.1}
              min={0.5}
              max={120}
              value={Number(clip.duration.toFixed(2))}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, {
                  duration: Math.max(0.5, Math.min(120, Number(e.target.value) || 0.5)),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>
      </div>

      {/* Image Size & Position */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F1F5F9]">Size & Frame Position</span>
          <button
            type="button"
            onClick={() =>
              onUpdateVideoClip(clip.id, { scale: 1, offsetX: 0, offsetY: 0 })
            }
            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0E14] rounded-md border border-[#232B3D]">
          <button
            type="button"
            onClick={() => onUpdateVideoClip(clip.id, { fitMode: 'cover' })}
            className={`py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              clip.fitMode === 'cover' ? 'bg-[#1A2130] text-[#F1F5F9]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Fill Frame
          </button>
          <button
            type="button"
            onClick={() => onUpdateVideoClip(clip.id, { fitMode: 'contain' })}
            className={`py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              clip.fitMode === 'contain' ? 'bg-[#1A2130] text-[#F1F5F9]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            Fit Inside
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Image Size</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(clip.scale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={10}
            step={0.01}
            value={clip.scale}
            onChange={(e) => onUpdateVideoClip(clip.id, { scale: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
          <div className="mt-1 flex items-center justify-between text-[10px] font-mono-tabular text-[#94A3B8]/80">
            <span>25%</span>
            <span>1000%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">X Offset</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.offsetX.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={-400}
              max={400}
              step={1}
              value={clip.offsetX}
              onChange={(e) => onUpdateVideoClip(clip.id, { offsetX: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Y Offset</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.offsetY.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={-400}
              max={400}
              step={1}
              value={clip.offsetY}
              onChange={(e) => onUpdateVideoClip(clip.id, { offsetY: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Linked Camera Chain (Same Image) */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#F1F5F9]">Camera Chain</span>
          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {chainInfo ? `Sheet ${chainInfo.index + 1} / ${chainInfo.length}` : 'Standalone'}
          </span>
        </div>

        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
          Chain consecutive views of this same image so the camera smoothly glides between angles with only one fade in at the start and one fade out at the end.
        </p>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChainNextView(clip.id)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Chained View
          </button>

          {canLinkPrev && (
            <button
              type="button"
              onClick={() => onLinkToPrevious(clip.id)}
              title="Link with the previous clip using the same image"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded-md transition-colors whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5 text-[#3B82F6]" />
              Link Prev
            </button>
          )}

          {chainInfo && (
            <button
              type="button"
              onClick={() => onUnlinkFromChain(clip.id)}
              title="Break this clip out of the camera chain"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded-md transition-colors whitespace-nowrap"
            >
              <Unlink2 className="w-3.5 h-3.5" />
              Unlink
            </button>
          )}
        </div>

        {chainInfo && !chainInfo.isChainStart && (
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Glide From Previous</span>
              <span className="font-mono-tabular text-[#F1F5F9]">
                {(clip.reframeDuration ?? 0.8).toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={Math.max(0.2, Math.min(3, clip.duration - 0.1))}
              step={0.1}
              value={Math.min(clip.duration - 0.1, clip.reframeDuration ?? 0.8)}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { reframeDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Motion Animation */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F1F5F9]">Motion Animation</span>
          <button
            type="button"
            onClick={() => {
              const choices = ANIMATION_OPTIONS.filter(
                (o) => o.value !== 'none' && o.value !== clip.animationType
              );
              const pick = choices[Math.floor(Math.random() * choices.length)];
              if (pick) {
                onUpdateVideoClip(clip.id, { animationType: pick.value });
              }
            }}
            title="Pick a random motion preset"
            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
          >
            <Shuffle className="w-3 h-3" />
            Random
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {ANIMATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdateVideoClip(clip.id, { animationType: opt.value })}
              className={`px-2.5 py-1.5 text-xs font-medium rounded border text-left transition-colors whitespace-nowrap truncate ${
                clip.animationType === opt.value
                  ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#F1F5F9]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {clip.animationType !== 'none' && (
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Motion Strength</span>
              <span className="font-mono-tabular text-[#F1F5F9]">
                {Math.round(clip.animationIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={clip.animationIntensity}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { animationIntensity: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* In & Out Transitions */}
      <div className="pt-4 border-t border-[#232B3D] space-y-4">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Transitions (In &amp; Out)</span>

        {(() => {
          const inSuppressed = Boolean(chainInfo && !chainInfo.isChainStart);
          const outSuppressed = Boolean(chainInfo && !chainInfo.isChainEnd);
          const inType = resolveTransitionType(clip.transitionInType, clip.fadeInDuration);
          const outType = resolveTransitionType(clip.transitionOutType, clip.fadeOutDuration);
          const inIsDirectional = inType !== 'none' && inType !== 'fade';
          const outIsDirectional = outType !== 'none' && outType !== 'fade';

          return (
            <>
              {/* Transition In */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-[#94A3B8] whitespace-nowrap">Transition In</label>
                  {inSuppressed ? (
                    <span className="text-[11px] text-[#3B82F6] font-medium">Camera Glide</span>
                  ) : (
                    <select
                      value={inType}
                      onChange={(e) => {
                        const nextType = e.target.value as TransitionType;
                        onUpdateVideoClip(clip.id, {
                          transitionInType: nextType,
                          fadeInDuration:
                            nextType === 'none'
                              ? 0
                              : clip.fadeInDuration > 0
                              ? clip.fadeInDuration
                              : 0.6,
                        });
                      }}
                      className="w-36 px-2 py-1 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
                    >
                      {TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {inSuppressed ? (
                  <p className="text-[11px] text-[#94A3B8]">
                    Fade in is handled once at Sheet 1 of this chain.
                  </p>
                ) : (
                  inType !== 'none' && (
                    <>
                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-[#94A3B8]">In Duration</span>
                          <span className="font-mono-tabular text-[#F1F5F9]">
                            {clip.fadeInDuration.toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={Math.min(3, clip.duration / 2)}
                          step={0.1}
                          value={Math.max(0.1, clip.fadeInDuration)}
                          onChange={(e) =>
                            onUpdateVideoClip(
                              clip.id,
                              { fadeInDuration: Number(e.target.value) },
                              false
                            )
                          }
                          onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
                          className="w-full"
                        />
                      </div>
                      {inIsDirectional && (
                        <label className="flex items-center justify-between text-[11px] text-[#94A3B8] cursor-pointer">
                          <span>Blend In with Fade</span>
                          <input
                            type="checkbox"
                            checked={Boolean(clip.transitionInFadeBlend)}
                            onChange={(e) =>
                              onUpdateVideoClip(clip.id, {
                                transitionInFadeBlend: e.target.checked,
                              })
                            }
                            className="w-3.5 h-3.5 accent-[#3B82F6]"
                          />
                        </label>
                      )}
                    </>
                  )
                )}
              </div>

              {/* Transition Out */}
              <div className="pt-3 border-t border-[#232B3D]/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-[#94A3B8] whitespace-nowrap">Transition Out</label>
                  {outSuppressed ? (
                    <span className="text-[11px] text-[#3B82F6] font-medium">Held for Chain</span>
                  ) : (
                    <select
                      value={outType}
                      onChange={(e) => {
                        const nextType = e.target.value as TransitionType;
                        onUpdateVideoClip(clip.id, {
                          transitionOutType: nextType,
                          fadeOutDuration:
                            nextType === 'none'
                              ? 0
                              : clip.fadeOutDuration > 0
                              ? clip.fadeOutDuration
                              : 0.6,
                        });
                      }}
                      className="w-36 px-2 py-1 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
                    >
                      {TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {outSuppressed ? (
                  <p className="text-[11px] text-[#94A3B8]">
                    Fade out is handled once at the final sheet ({chainInfo?.length}).
                  </p>
                ) : (
                  outType !== 'none' && (
                    <>
                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-[#94A3B8]">Out Duration</span>
                          <span className="font-mono-tabular text-[#F1F5F9]">
                            {clip.fadeOutDuration.toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={Math.min(3, clip.duration / 2)}
                          step={0.1}
                          value={Math.max(0.1, clip.fadeOutDuration)}
                          onChange={(e) =>
                            onUpdateVideoClip(
                              clip.id,
                              { fadeOutDuration: Number(e.target.value) },
                              false
                            )
                          }
                          onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
                          className="w-full"
                        />
                      </div>
                      {outIsDirectional && (
                        <label className="flex items-center justify-between text-[11px] text-[#94A3B8] cursor-pointer">
                          <span>Blend Out with Fade</span>
                          <input
                            type="checkbox"
                            checked={Boolean(clip.transitionOutFadeBlend)}
                            onChange={(e) =>
                              onUpdateVideoClip(clip.id, {
                                transitionOutFadeBlend: e.target.checked,
                              })
                            }
                            className="w-3.5 h-3.5 accent-[#3B82F6]"
                          />
                        </label>
                      )}
                    </>
                  )
                )}
              </div>
            </>
          );
        })()}
      </div>

      {/* Optional Slide Title Overlay */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F9]">
            <Type className="w-3.5 h-3.5 text-[#3B82F6]" />
            Slide Title Overlay
          </span>
          <input
            type="checkbox"
            checked={clip.titleOverlay.enabled}
            onChange={(e) =>
              onUpdateVideoClip(clip.id, {
                titleOverlay: { ...clip.titleOverlay, enabled: e.target.checked },
              })
            }
            className="w-4 h-4 accent-[#3B82F6] cursor-pointer"
          />
        </div>

        {clip.titleOverlay.enabled && (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Slide title"
              value={clip.titleOverlay.title}
              onChange={(e) =>
                onUpdateVideoClip(
                  clip.id,
                  { titleOverlay: { ...clip.titleOverlay, title: e.target.value } },
                  false
                )
              }
              onBlur={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
            />
            <input
              type="text"
              placeholder="Optional subtitle"
              value={clip.titleOverlay.subtitle}
              onChange={(e) =>
                onUpdateVideoClip(
                  clip.id,
                  { titleOverlay: { ...clip.titleOverlay, subtitle: e.target.value } },
                  false
                )
              }
              onBlur={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={clip.titleOverlay.position}
                onChange={(e) =>
                  onUpdateVideoClip(clip.id, {
                    titleOverlay: {
                      ...clip.titleOverlay,
                      position: e.target.value as TitlePosition,
                    },
                  })
                }
                className="px-2 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-center">Bottom Center</option>
                <option value="center">Center Slide</option>
                <option value="top-center">Top Center</option>
              </select>

              <div className="flex items-center justify-end gap-1.5">
                {TITLE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      onUpdateVideoClip(clip.id, {
                        titleOverlay: { ...clip.titleOverlay, textColor: c },
                      })
                    }
                    style={{ backgroundColor: c }}
                    className={`w-5 h-5 rounded border ${
                      clip.titleOverlay.textColor === c ? 'border-[#3B82F6]' : 'border-[#232B3D]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#94A3B8]">Title Font Size</span>
                <span className="font-mono-tabular text-[#F1F5F9]">{clip.titleOverlay.fontSize}px</span>
              </div>
              <input
                type="range"
                min={32}
                max={96}
                step={2}
                value={clip.titleOverlay.fontSize}
                onChange={(e) =>
                  onUpdateVideoClip(
                    clip.id,
                    { titleOverlay: { ...clip.titleOverlay, fontSize: Number(e.target.value) } },
                    false
                  )
                }
                onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
                className="w-full"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-[#94A3B8] cursor-pointer">
              <span>Contrast Backdrop Scrim</span>
              <input
                type="checkbox"
                checked={clip.titleOverlay.showScrim}
                onChange={(e) =>
                  onUpdateVideoClip(clip.id, {
                    titleOverlay: { ...clip.titleOverlay, showScrim: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#3B82F6]"
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
