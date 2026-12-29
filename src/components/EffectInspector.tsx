import {
  CloudRain,
  CloudSnow,
  Droplets,
  Flame,
  Flower2,
  RotateCcw,
  Shuffle,
  Wind,
} from 'lucide-react';
import {
  BLUR_MODE_OPTIONS,
  BLUR_PRESETS,
  PARTICLE_INTENSITY_PRESETS,
  PARTICLE_OPTIONS,
  createDefaultParticleConfig,
  type BlurConfig,
  type BlurMode,
  type ParticleConfig,
  type ParticleType,
  type VideoClip,
  type VideoTrack,
} from '../types/editor';

interface EffectInspectorProps {
  clip: VideoClip;
  videoTracks: VideoTrack[];
  activeTrackId: string;
  onUpdateVideoClip: (clipId: string, patch: Partial<VideoClip>, commit?: boolean) => void;
}

export function getParticleIcon(type: ParticleType, className = 'w-3.5 h-3.5') {
  switch (type) {
    case 'rain':
      return <CloudRain className={className} />;
    case 'cherry-blossom':
      return <Flower2 className={className} />;
    case 'snow':
      return <CloudSnow className={className} />;
    case 'smoke':
      return <Wind className={className} />;
    case 'ash':
    case 'smoke-and-ash':
      return <Flame className={className} />;
  }
}

export function ParticleInspector({
  clip,
  videoTracks,
  activeTrackId,
  onUpdateVideoClip,
}: EffectInspectorProps) {
  const cfg: ParticleConfig = clip.particleConfig ?? createDefaultParticleConfig('rain', 1);
  const currentOpt = PARTICLE_OPTIONS.find((o) => o.value === cfg.type);

  const patchCfg = (patch: Partial<ParticleConfig>, commit = true) => {
    onUpdateVideoClip(
      clip.id,
      { particleConfig: { ...cfg, ...patch } },
      commit
    );
  };

  return (
    <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
            {getParticleIcon(cfg.type, 'w-4 h-4 text-[#38BDF8]')}
            Particle Effect
          </h2>
          <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
            {currentOpt?.direction === 'up' ? 'Rising' : 'Falling'}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-[#94A3B8]">
          {currentOpt?.label ?? 'Effect'} · Transparent layer overlay
        </p>
      </div>

      {/* Effect Type */}
      <div className="pt-4 border-t border-[#232B3D] space-y-2">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Effect Type</span>
        <div className="grid grid-cols-2 gap-1.5">
          {PARTICLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => patchCfg({ type: opt.value })}
              className={`px-2 py-1.5 text-xs font-medium rounded border flex items-center gap-1.5 transition-colors whitespace-nowrap truncate ${
                cfg.type === opt.value
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#F1F5F9]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {getParticleIcon(
                opt.value,
                `w-3.5 h-3.5 shrink-0 ${cfg.type === opt.value ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}`
              )}
              <span className="truncate">{opt.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Layer Track */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div>
          <label className="block text-[11px] text-[#94A3B8] mb-1">Slides Layer Track</label>
          <select
            value={activeTrackId}
            onChange={(e) => onUpdateVideoClip(clip.id, { trackId: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#38BDF8]"
          >
            {videoTracks.map((t, idx) => (
              <option key={t.id} value={t.id}>
                {t.name} {idx === 0 && videoTracks.length > 1 ? '(Front)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Intensity Presets */}
        <div>
          <span className="block text-[11px] text-[#94A3B8] mb-1.5">Quick Intensity</span>
          <div className="grid grid-cols-3 gap-1.5">
            {PARTICLE_INTENSITY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  patchCfg({
                    density: preset.density,
                    speed: preset.speed,
                    size: preset.size,
                    opacity: preset.opacity,
                    breeze: preset.breeze,
                  })
                }
                className="py-1.5 text-xs font-medium rounded border border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#38BDF8]/70 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Motion & Appearance Sliders */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F1F5F9]">Motion &amp; Look</span>
          <button
            type="button"
            onClick={() => patchCfg({ seed: Math.floor(Math.random() * 99999) + 1 })}
            title="Shuffle particle layout pattern"
            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
          >
            <Shuffle className="w-3 h-3" />
            Randomize
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Density</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.density)}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={1}
            value={cfg.density}
            onChange={(e) => patchCfg({ density: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Speed</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{cfg.speed.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={3}
            step={0.1}
            value={cfg.speed}
            onChange={(e) => patchCfg({ speed: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Slant Angle</span>
            <span className="font-mono-tabular text-[#F1F5F9]">
              {cfg.slantAngle > 0 ? `+${Math.round(cfg.slantAngle)}°` : `${Math.round(cfg.slantAngle)}°`}
            </span>
          </div>
          <input
            type="range"
            min={-55}
            max={55}
            step={1}
            value={cfg.slantAngle}
            onChange={(e) => patchCfg({ slantAngle: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
          <div className="mt-1 grid grid-cols-3 gap-1">
            {[
              { label: 'Left', val: -25 },
              { label: 'Straight', val: 0 },
              { label: 'Right', val: 25 },
            ].map((dir) => (
              <button
                key={dir.label}
                type="button"
                onClick={() => patchCfg({ slantAngle: dir.val })}
                className="py-1 text-[10px] font-medium rounded border border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
              >
                {dir.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Breeze / Drift</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.breeze)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={cfg.breeze}
            onChange={(e) => patchCfg({ breeze: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Size</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{cfg.size.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.5}
              step={0.1}
              value={cfg.size}
              onChange={(e) => patchCfg({ size: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Opacity</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={cfg.opacity}
              onChange={(e) => patchCfg({ opacity: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>

        {/* Optional Custom Tint */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-xs text-[#94A3B8]">Custom Tint</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={cfg.colorTint || '#FFFFFF'}
              onChange={(e) => patchCfg({ colorTint: e.target.value }, false)}
              onBlur={() => onUpdateVideoClip(clip.id, {}, true)}
              aria-label="Particle custom color tint"
              className="w-7 h-6 rounded border border-[#232B3D] bg-[#0B0E14] cursor-pointer"
            />
            {cfg.colorTint ? (
              <button
                type="button"
                onClick={() => patchCfg({ colorTint: '' })}
                className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            ) : (
              <span className="text-[11px] text-[#94A3B8]/80">Natural</span>
            )}
          </div>
        </div>
      </div>

      {/* Timing & Edge Fade */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Timing &amp; Edge Fade</span>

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
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#38BDF8]"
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
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#38BDF8]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Fade In</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.fadeInDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(3, clip.duration / 2)}
              step={0.1}
              value={Math.min(clip.duration / 2, clip.fadeInDuration)}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { fadeInDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Fade Out</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.fadeOutDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(3, clip.duration / 2)}
              step={0.1}
              value={Math.min(clip.duration / 2, clip.fadeOutDuration)}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { fadeOutDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>
      </div>
    </aside>
  );
}

export function BlurInspector({
  clip,
  videoTracks,
  activeTrackId,
  onUpdateVideoClip,
}: EffectInspectorProps) {
  const cfg: BlurConfig = clip.blurConfig ?? {
    mode: 'full',
    strength: 14,
    opacity: 1,
    focusSize: 42,
    tintColor: '',
    tintOpacity: 0,
  };

  const patchCfg = (patch: Partial<BlurConfig>, commit = true) => {
    onUpdateVideoClip(clip.id, { blurConfig: { ...cfg, ...patch } }, commit);
  };

  const modeLabel = BLUR_MODE_OPTIONS.find((m) => m.value === cfg.mode)?.label ?? 'Full Frame';

  return (
    <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
            <Droplets className="w-4 h-4 text-[#818CF8]" />
            Blur Effect
          </h2>
          <span className="font-mono-tabular text-[11px] text-[#818CF8]">
            {Math.round(cfg.strength)}px
          </span>
        </div>
        <p className="mt-0.5 text-xs text-[#94A3B8]">
          {modeLabel} · Blurs all layers underneath
        </p>
      </div>

      {/* Focus Mode */}
      <div className="pt-4 border-t border-[#232B3D] space-y-2">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Focus Style</span>
        <div className="grid grid-cols-3 gap-1.5">
          {BLUR_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => patchCfg({ mode: opt.value as BlurMode })}
              className={`px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                cfg.mode === opt.value
                  ? 'border-[#818CF8] bg-[#818CF8]/15 text-[#F1F5F9]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Layer Track & Quick Presets */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div>
          <label className="block text-[11px] text-[#94A3B8] mb-1">Slides Layer Track</label>
          <select
            value={activeTrackId}
            onChange={(e) => onUpdateVideoClip(clip.id, { trackId: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#818CF8]"
          >
            {videoTracks.map((t, idx) => (
              <option key={t.id} value={t.id}>
                {t.name} {idx === 0 && videoTracks.length > 1 ? '(Front)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-[11px] text-[#94A3B8] mb-1.5">Quick Presets</span>
          <div className="grid grid-cols-3 gap-1.5">
            {BLUR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  patchCfg({
                    mode: preset.mode,
                    strength: preset.strength,
                    opacity: preset.opacity,
                    focusSize: preset.focusSize,
                    tintColor: preset.tintColor ?? '',
                    tintOpacity: preset.tintOpacity ?? 0,
                  })
                }
                className="px-1.5 py-1.5 text-[11px] font-medium rounded border border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#818CF8]/70 transition-colors whitespace-nowrap truncate"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Blur Sliders */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Optical Controls</span>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Blur Strength</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.strength)}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={60}
            step={1}
            value={cfg.strength}
            onChange={(e) => patchCfg({ strength: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Opacity / Blend</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={cfg.opacity}
            onChange={(e) => patchCfg({ opacity: Number(e.target.value) }, false)}
            onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        {cfg.mode !== 'full' && (
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[#94A3B8]">Focus Zone Size</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(cfg.focusSize)}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={80}
              step={1}
              value={cfg.focusSize}
              onChange={(e) => patchCfg({ focusSize: Number(e.target.value) }, false)}
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        )}

        {/* Optional Color Wash Tint */}
        <div className="pt-2 space-y-2 border-t border-[#232B3D]/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#94A3B8]">Color Wash Tint</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={cfg.tintColor || '#E0F2FE'}
                onChange={(e) =>
                  patchCfg(
                    {
                      tintColor: e.target.value,
                      tintOpacity: (cfg.tintOpacity ?? 0) > 0 ? cfg.tintOpacity : 0.14,
                    },
                    false
                  )
                }
                onBlur={() => onUpdateVideoClip(clip.id, {}, true)}
                aria-label="Blur color wash tint"
                className="w-7 h-6 rounded border border-[#232B3D] bg-[#0B0E14] cursor-pointer"
              />
              {cfg.tintColor ? (
                <button
                  type="button"
                  onClick={() => patchCfg({ tintColor: '', tintOpacity: 0 })}
                  className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              ) : (
                <span className="text-[11px] text-[#94A3B8]/80">None</span>
              )}
            </div>
          </div>

          {cfg.tintColor && (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-[#94A3B8]">Wash Opacity</span>
                <span className="font-mono-tabular text-[#F1F5F9]">
                  {Math.round((cfg.tintOpacity ?? 0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.65}
                step={0.02}
                value={cfg.tintOpacity ?? 0}
                onChange={(e) => patchCfg({ tintOpacity: Number(e.target.value) }, false)}
                onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
                className="w-full"
              />
            </div>
          )}
        </div>
      </div>

      {/* Timing & Edge Fade */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Timing &amp; Edge Fade</span>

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
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#818CF8]"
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
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#818CF8]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Fade In</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.fadeInDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(3, clip.duration / 2)}
              step={0.1}
              value={Math.min(clip.duration / 2, clip.fadeInDuration)}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { fadeInDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Fade Out</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.fadeOutDuration.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.min(3, clip.duration / 2)}
              step={0.1}
              value={Math.min(clip.duration / 2, clip.fadeOutDuration)}
              onChange={(e) =>
                onUpdateVideoClip(clip.id, { fadeOutDuration: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateVideoClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
