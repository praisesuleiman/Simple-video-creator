import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  RotateCcw,
} from 'lucide-react';
import {
  BUBBLE_PRESETS,
  BUBBLE_STYLE_OPTIONS,
  SFX_PRESETS,
  bubbleHasPointer,
} from '../types/editor';
import type {
  BubbleAnimation,
  BubbleClip,
  BubbleStyle,
  BubbleTextAlign,
} from '../types/editor';

interface BubbleInspectorProps {
  clip: BubbleClip;
  onUpdateBubbleClip: (clipId: string, patch: Partial<BubbleClip>, commit?: boolean) => void;
}

const COMPASS_DIRECTIONS: { label: string; angle: number }[] = [
  { label: 'TL', angle: 225 },
  { label: 'T', angle: 270 },
  { label: 'TR', angle: 315 },
  { label: 'L', angle: 180 },
  { label: '', angle: -1 },
  { label: 'R', angle: 0 },
  { label: 'BL', angle: 135 },
  { label: 'B', angle: 90 },
  { label: 'BR', angle: 45 },
];

const TEXT_SWATCHES = ['#0F172A', '#FFFFFF', '#FDE047', '#EF4444', '#2563EB'];

function StyleMiniIcon({ style }: { style: BubbleStyle }) {
  switch (style) {
    case 'narration':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <rect
            x="2"
            y="3"
            width="24"
            height="14"
            rx="2"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 'round':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <path
            d="M14 2C7.4 2 2 5.4 2 9.6c0 2.6 2 4.8 5.2 6.1L5.8 18.8l4.9-1.9c1.1.2 2.2.3 3.3.3 6.6 0 12-3.4 12-7.6S20.6 2 14 2z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rounded-rect':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <path
            d="M5 2.5h18a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H12l-5 3.3 1.2-3.3H5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'thought':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <path
            d="M8.5 13c-2.5 0-4.2-1.5-4.2-3.4 0-1.6 1.2-2.9 2.9-3.2C7.7 4 9.9 2.5 12.6 2.5c2 0 3.7.9 4.7 2.2.5-.2 1-.3 1.6-.3 2.5 0 4.6 1.6 4.8 3.7 1.3.5 2.2 1.6 2.2 2.9 0 1.8-1.7 3.2-4 3.2H8.5z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="9.2" cy="15.8" r="1.4" fill="currentColor" />
          <circle cx="6.5" cy="18" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'shout':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <polygon
            points="14,1 17,5 22,2 21,7 26,8 22,11 25,15 19,14 17,18 14,15 9,19 10,14 4,15 7,11 2,8 7,7 6,2 11,5"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'sfx':
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4 shrink-0" aria-hidden="true">
          <polygon
            points="14,1 17.5,5.5 23.5,3 21.5,8.5 26.5,11 21,13 22.5,18 16.5,15.5 13.5,19 11,15 5,17.5 7,12.5 1.5,10 7,7.5 5.5,2.5 11.5,5"
            fill="currentColor"
            fillOpacity="0.3"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <text
            x="14"
            y="12.5"
            textAnchor="middle"
            fontSize="7"
            fontWeight="900"
            fill="currentColor"
          >
            !
          </text>
        </svg>
      );
  }
}

export function BubbleInspector({ clip, onUpdateBubbleClip }: BubbleInspectorProps) {
  const isSfx = clip.style === 'sfx';
  const hasPointer = bubbleHasPointer(clip.style);
  const presets = isSfx ? SFX_PRESETS : BUBBLE_PRESETS;
  const activeStyleOpt = BUBBLE_STYLE_OPTIONS.find((s) => s.value === clip.style);

  const handleChangeStyle = (nextStyle: BubbleStyle) => {
    if (nextStyle === clip.style) return;
    const patch: Partial<BubbleClip> = { style: nextStyle };

    if (nextStyle === 'sfx') {
      patch.pointerLength = 0;
      patch.rotation = clip.rotation === 0 ? -6 : clip.rotation;
      patch.sfxShowBurst = clip.sfxShowBurst ?? true;
      patch.sfxShowShadow = clip.sfxShowShadow ?? true;
      patch.fontSize = Math.max(clip.fontSize, 78);
      patch.fontWeight = 'bold';
      patch.fontStyle = 'italic';
      patch.borderWidth = Math.max(clip.borderWidth, 8);
      if (clip.text === 'Hello there!' || clip.text === 'Meanwhile, across the city...') {
        patch.text = 'BANG!';
      }
      patch.fillColor = '#FACC15';
      patch.textColor = '#EF4444';
      patch.borderColor = '#111827';
    } else if (clip.style === 'sfx') {
      patch.rotation = 0;
      patch.fontSize = Math.min(clip.fontSize, 46);
      patch.borderWidth = Math.min(clip.borderWidth, 6);
      patch.fillColor = nextStyle === 'narration' ? '#0F172A' : '#FFFFFF';
      patch.textColor = nextStyle === 'narration' ? '#F8FAFC' : '#0F172A';
      patch.borderColor = nextStyle === 'narration' ? '#F8FAFC' : '#0F172A';
      if (bubbleHasPointer(nextStyle)) {
        patch.pointerLength = 13;
      }
    } else {
      if (bubbleHasPointer(nextStyle) && clip.pointerLength <= 0) {
        patch.pointerLength = 13;
      }
      if (nextStyle === 'narration') {
        patch.pointerLength = 0;
      }
    }

    onUpdateBubbleClip(clip.id, patch);
  };

  return (
    <aside className="w-[320px] shrink-0 bg-[#121722] border-l border-[#232B3D] p-5 overflow-y-auto space-y-5">
      <div>
        <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
          {isSfx ? 'Comic SFX Inspector' : 'Bubble Inspector'}
        </h2>
        <p className="mt-0.5 text-xs text-[#94A3B8]">
          {activeStyleOpt?.label ?? 'Speech Bubble'} · Drag preview handles directly
        </p>
      </div>

      {/* Style Picker */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Style Type</span>
        <div className="grid grid-cols-3 gap-1.5">
          {BUBBLE_STYLE_OPTIONS.map((opt) => {
            const active = clip.style === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleChangeStyle(opt.value)}
                title={opt.label}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F1F5F9]'
                    : 'border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <StyleMiniIcon style={opt.value} />
                <span>{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Color Presets */}
        <div>
          <span className="block text-[11px] text-[#94A3B8] mb-1.5">Color Presets</span>
          <div className="grid grid-cols-2 gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateBubbleClip(clip.id, {
                    fillColor: preset.fillColor,
                    fillOpacity: preset.fillOpacity,
                    borderColor: preset.borderColor,
                    borderWidth: preset.borderWidth,
                    textColor: preset.textColor,
                  })
                }
                className="flex items-center gap-2 px-2 py-1.5 rounded border border-[#232B3D] bg-[#0B0E14] hover:border-[#F59E0B] text-[11px] text-[#F1F5F9] transition-colors whitespace-nowrap"
              >
                <span
                  style={{
                    backgroundColor: preset.fillColor,
                    borderColor: preset.borderColor,
                  }}
                  className="w-4 h-4 rounded-sm border-2 shrink-0"
                />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Text & Typography */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">
          {isSfx ? 'Exclamation Text' : 'Message Text'}
        </span>
        <textarea
          rows={isSfx ? 2 : 3}
          value={clip.text}
          placeholder={
            isSfx ? 'Type BANG!, RING!, BOOM!, or anything...' : 'Write speech or narration...'
          }
          onChange={(e) => onUpdateBubbleClip(clip.id, { text: e.target.value }, false)}
          onBlur={() => onUpdateBubbleClip(clip.id, {}, true)}
          className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#F59E0B] resize-y"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-[#0B0E14] rounded border border-[#232B3D]">
            <button
              type="button"
              onClick={() =>
                onUpdateBubbleClip(clip.id, {
                  fontWeight: clip.fontWeight === 'bold' ? 'normal' : 'bold',
                })
              }
              title="Toggle Bold"
              className={`p-1.5 rounded transition-colors ${
                clip.fontWeight === 'bold'
                  ? 'bg-[#1A2130] text-[#F59E0B]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateBubbleClip(clip.id, {
                  fontStyle: clip.fontStyle === 'italic' ? 'normal' : 'italic',
                })
              }
              title="Toggle Italic"
              className={`p-1.5 rounded transition-colors ${
                clip.fontStyle === 'italic'
                  ? 'bg-[#1A2130] text-[#F59E0B]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#0B0E14] rounded border border-[#232B3D]">
            {(['left', 'center', 'right'] as BubbleTextAlign[]).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => onUpdateBubbleClip(clip.id, { textAlign: align })}
                title={`Align ${align}`}
                className={`p-1.5 rounded transition-colors ${
                  clip.textAlign === align
                    ? 'bg-[#1A2130] text-[#F59E0B]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {align === 'left' ? (
                  <AlignLeft className="w-3.5 h-3.5" />
                ) : align === 'center' ? (
                  <AlignCenter className="w-3.5 h-3.5" />
                ) : (
                  <AlignRight className="w-3.5 h-3.5" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[#94A3B8]">Font Size</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{clip.fontSize}px</span>
          </div>
          <input
            type="range"
            min={isSfx ? 28 : 18}
            max={isSfx ? 220 : 96}
            step={2}
            value={clip.fontSize}
            onChange={(e) =>
              onUpdateBubbleClip(clip.id, { fontSize: Number(e.target.value) }, false)
            }
            onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#94A3B8]">Text Color</span>
          <div className="flex items-center gap-1.5">
            {TEXT_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateBubbleClip(clip.id, { textColor: c })}
                style={{ backgroundColor: c }}
                className={`w-5 h-5 rounded border ${
                  clip.textColor.toLowerCase() === c.toLowerCase()
                    ? 'border-[#F59E0B]'
                    : 'border-[#232B3D]'
                }`}
              />
            ))}
            <input
              type="color"
              value={clip.textColor}
              onChange={(e) => onUpdateBubbleClip(clip.id, { textColor: e.target.value }, false)}
              onBlur={() => onUpdateBubbleClip(clip.id, {}, true)}
              title="Custom text color"
              className="w-6 h-5 rounded border border-[#232B3D] bg-transparent cursor-pointer p-0"
            />
          </div>
        </div>
      </div>

      {/* Pointer Direction & Length (for pointed styles only) */}
      {hasPointer && (
        <div className="pt-4 border-t border-[#232B3D] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F1F5F9]">Pointer Tail</span>
            <span className="text-[11px] text-[#F59E0B]">Drag amber tip</span>
          </div>

          <div className="flex items-center gap-3">
            {/* 8-way compass preset pad */}
            <div className="grid grid-cols-3 gap-1 shrink-0">
              {COMPASS_DIRECTIONS.map((dir, i) =>
                dir.angle < 0 ? (
                  <div
                    key={i}
                    className="w-7 h-7 flex items-center justify-center text-[10px] font-mono-tabular text-[#94A3B8]"
                  >
                    {Math.round(clip.pointerAngle)}°
                  </div>
                ) : (
                  <button
                    key={dir.label}
                    type="button"
                    onClick={() => onUpdateBubbleClip(clip.id, { pointerAngle: dir.angle })}
                    className={`w-7 h-7 rounded border text-[10px] font-medium transition-colors ${
                      Math.abs(clip.pointerAngle - dir.angle) < 12
                        ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#F1F5F9]'
                        : 'border-[#232B3D] bg-[#0B0E14] text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {dir.label}
                  </button>
                )
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#94A3B8]">Direction</span>
                  <span className="font-mono-tabular text-[#F1F5F9]">
                    {Math.round(clip.pointerAngle)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={clip.pointerAngle}
                  onChange={(e) =>
                    onUpdateBubbleClip(clip.id, { pointerAngle: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#94A3B8]">Length</span>
                  <span className="font-mono-tabular text-[#F1F5F9]">
                    {clip.pointerLength.toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={0.5}
                  value={clip.pointerLength}
                  onChange={(e) =>
                    onUpdateBubbleClip(clip.id, { pointerLength: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Position, Size & Tilt */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F1F5F9]">Position &amp; Size</span>
          <button
            type="button"
            onClick={() => onUpdateBubbleClip(clip.id, { x: 50, y: 36, rotation: isSfx ? -6 : 0 })}
            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Center
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Pos X</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.x.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={96}
              step={0.5}
              value={clip.x}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { x: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Pos Y</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.y.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={96}
              step={0.5}
              value={clip.y}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { y: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Width</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.width.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={8}
              max={92}
              step={0.5}
              value={clip.width}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { width: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Height</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.height.toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={6}
              max={80}
              step={0.5}
              value={clip.height}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { height: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-[#94A3B8]">Tilt / Rotation</span>
            <span className="font-mono-tabular text-[#F1F5F9]">{Math.round(clip.rotation)}°</span>
          </div>
          <input
            type="range"
            min={-45}
            max={45}
            step={1}
            value={clip.rotation}
            onChange={(e) =>
              onUpdateBubbleClip(clip.id, { rotation: Number(e.target.value) }, false)
            }
            onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
            className="w-full"
          />
        </div>

        {(clip.style === 'narration' || clip.style === 'rounded-rect') && (
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Corner Radius</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.cornerRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={64}
              step={2}
              value={clip.cornerRadius}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { cornerRadius: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Colors, Outline & SFX Options */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">
          {isSfx ? 'Comic SFX Effects' : 'Fill & Outline'}
        </span>

        {isSfx && (
          <div className="space-y-2">
            <label className="flex items-center justify-between text-xs text-[#94A3B8] cursor-pointer">
              <span>Show Burst Backdrop</span>
              <input
                type="checkbox"
                checked={clip.sfxShowBurst !== false}
                onChange={(e) =>
                  onUpdateBubbleClip(clip.id, { sfxShowBurst: e.target.checked })
                }
                className="w-4 h-4 accent-[#F59E0B] cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-[#94A3B8] cursor-pointer">
              <span>Hard Drop Shadow</span>
              <input
                type="checkbox"
                checked={clip.sfxShowShadow !== false}
                onChange={(e) =>
                  onUpdateBubbleClip(clip.id, { sfxShowShadow: e.target.checked })
                }
                className="w-4 h-4 accent-[#F59E0B] cursor-pointer"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between px-2.5 py-1.5 rounded border border-[#232B3D] bg-[#0B0E14] text-[11px] text-[#94A3B8]">
            <span>{isSfx ? 'Burst' : 'Fill'}</span>
            <input
              type="color"
              value={clip.fillColor}
              onChange={(e) => onUpdateBubbleClip(clip.id, { fillColor: e.target.value }, false)}
              onBlur={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-6 h-5 rounded border border-[#232B3D] bg-transparent cursor-pointer p-0"
            />
          </label>
          <label className="flex items-center justify-between px-2.5 py-1.5 rounded border border-[#232B3D] bg-[#0B0E14] text-[11px] text-[#94A3B8]">
            <span>{isSfx ? 'Outline' : 'Border'}</span>
            <input
              type="color"
              value={clip.borderColor}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { borderColor: e.target.value }, false)
              }
              onBlur={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-6 h-5 rounded border border-[#232B3D] bg-transparent cursor-pointer p-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">Opacity</span>
              <span className="font-mono-tabular text-[#F1F5F9]">
                {Math.round(clip.fillOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={clip.fillOpacity}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { fillOpacity: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">{isSfx ? 'Stroke' : 'Border'}</span>
              <span className="font-mono-tabular text-[#F1F5F9]">{clip.borderWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={clip.borderWidth}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { borderWidth: Number(e.target.value) }, false)
              }
              onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Timing & In/Out Animations */}
      <div className="pt-4 border-t border-[#232B3D] space-y-3">
        <span className="block text-xs font-semibold text-[#F1F5F9]">Timing &amp; Animation</span>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Start (sec)</label>
            <input
              type="number"
              step={0.1}
              min={0}
              value={Number(clip.startTime.toFixed(2))}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Duration (sec)</label>
            <input
              type="number"
              step={0.1}
              min={0.3}
              max={120}
              value={Number(clip.duration.toFixed(2))}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, {
                  duration: Math.max(0.3, Math.min(120, Number(e.target.value) || 0.3)),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Animate In</label>
            <select
              value={clip.animInType}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, {
                  animInType: e.target.value as BubbleAnimation,
                  animInDuration: clip.animInDuration > 0 ? clip.animInDuration : 0.3,
                })
              }
              className="w-full px-2 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#F59E0B]"
            >
              <option value="none">None</option>
              <option value="fade">Fade In</option>
              <option value="pop">Pop In</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Animate Out</label>
            <select
              value={clip.animOutType}
              onChange={(e) =>
                onUpdateBubbleClip(clip.id, {
                  animOutType: e.target.value as BubbleAnimation,
                  animOutDuration: clip.animOutDuration > 0 ? clip.animOutDuration : 0.25,
                })
              }
              className="w-full px-2 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#F59E0B]"
            >
              <option value="none">None</option>
              <option value="fade">Fade Out</option>
              <option value="pop">Pop Out</option>
            </select>
          </div>
        </div>

        {(clip.animInType !== 'none' || clip.animOutType !== 'none') && (
          <div className="grid grid-cols-2 gap-3">
            {clip.animInType !== 'none' ? (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#94A3B8]">In Speed</span>
                  <span className="font-mono-tabular text-[#F1F5F9]">
                    {clip.animInDuration.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={Math.max(0.2, Math.min(2, clip.duration / 2))}
                  step={0.05}
                  value={Math.min(clip.duration / 2, clip.animInDuration)}
                  onChange={(e) =>
                    onUpdateBubbleClip(clip.id, { animInDuration: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
                  className="w-full"
                />
              </div>
            ) : (
              <div />
            )}
            {clip.animOutType !== 'none' && (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#94A3B8]">Out Speed</span>
                  <span className="font-mono-tabular text-[#F1F5F9]">
                    {clip.animOutDuration.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={Math.max(0.2, Math.min(2, clip.duration / 2))}
                  step={0.05}
                  value={Math.min(clip.duration / 2, clip.animOutDuration)}
                  onChange={(e) =>
                    onUpdateBubbleClip(clip.id, { animOutDuration: Number(e.target.value) }, false)
                  }
                  onMouseUp={() => onUpdateBubbleClip(clip.id, {}, true)}
                  className="w-full"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
