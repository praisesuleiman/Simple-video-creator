export type AspectRatioPreset =
  | '16:9-1080p'
  | '16:9-720p'
  | '4:3'
  | '1:1'
  | '9:16';

export interface AspectPresetSpec {
  id: AspectRatioPreset;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
}

export const ASPECT_PRESETS: Record<AspectRatioPreset, AspectPresetSpec> = {
  '16:9-1080p': {
    id: '16:9-1080p',
    label: '16:9 Full HD (1920×1080)',
    shortLabel: '16:9 HD',
    width: 1920,
    height: 1080,
  },
  '16:9-720p': {
    id: '16:9-720p',
    label: '16:9 Widescreen (1280×720)',
    shortLabel: '16:9 720p',
    width: 1280,
    height: 720,
  },
  '4:3': {
    id: '4:3',
    label: '4:3 Presentation (1440×1080)',
    shortLabel: '4:3 Slide',
    width: 1440,
    height: 1080,
  },
  '1:1': {
    id: '1:1',
    label: '1:1 Square (1080×1080)',
    shortLabel: '1:1 Square',
    width: 1080,
    height: 1080,
  },
  '9:16': {
    id: '9:16',
    label: '9:16 Portrait (1080×1920)',
    shortLabel: '9:16 Vertical',
    width: 1080,
    height: 1920,
  },
};

export type AnimationType =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'pan-down'
  | 'ken-burns'
  | 'breathe';

export const ANIMATION_OPTIONS: { value: AnimationType; label: string }[] = [
  { value: 'none', label: 'None (Static)' },
  { value: 'zoom-in', label: 'Zoom In' },
  { value: 'zoom-out', label: 'Zoom Out' },
  { value: 'pan-left', label: 'Pan Left' },
  { value: 'pan-right', label: 'Pan Right' },
  { value: 'pan-up', label: 'Pan Up' },
  { value: 'pan-down', label: 'Pan Down' },
  { value: 'ken-burns', label: 'Ken Burns Drift' },
  { value: 'breathe', label: 'Gentle Breathe' },
];

export type FitMode = 'contain' | 'cover';

export type TitlePosition = 'top-center' | 'center' | 'bottom-left' | 'bottom-center';

export interface TitleOverlay {
  enabled: boolean;
  title: string;
  subtitle: string;
  position: TitlePosition;
  fontSize: number;
  textColor: string;
  showScrim: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  type: 'image' | 'audio';
  mimeType: string;
  size: number;
  duration: number;
  width?: number;
  height?: number;
  waveformPeaks?: number[];
  objectUrl: string;
}

export type TransitionType =
  | 'none'
  | 'fade'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'wipe-left'
  | 'wipe-right'
  | 'wipe-up'
  | 'wipe-down';

export const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide-left', label: 'Slide Left' },
  { value: 'slide-right', label: 'Slide Right' },
  { value: 'slide-up', label: 'Slide Up' },
  { value: 'slide-down', label: 'Slide Down' },
  { value: 'wipe-left', label: 'Wipe Left' },
  { value: 'wipe-right', label: 'Wipe Right' },
  { value: 'wipe-up', label: 'Wipe Up' },
  { value: 'wipe-down', label: 'Wipe Down' },
];

export interface VideoTrack {
  id: string;
  name: string;
  hidden: boolean;
}

export type VideoClipKind = 'image' | 'particle' | 'blur';

export type ParticleType =
  | 'rain'
  | 'cherry-blossom'
  | 'snow'
  | 'smoke'
  | 'ash'
  | 'smoke-and-ash';

export interface ParticleConfig {
  type: ParticleType;
  /** 10..100 */
  density: number;
  /** 0.2..3.0 */
  speed: number;
  /** -55..55 degrees along fall or rise direction */
  slantAngle: number;
  /** 0..100 horizontal drift, flutter, and turbulence */
  breeze: number;
  /** 0.4..2.5 scale multiplier */
  size: number;
  /** 0.1..1.0 */
  opacity: number;
  /** Optional hex override; empty string uses natural palette */
  colorTint?: string;
  /** Deterministic layout seed */
  seed: number;
}

export type BlurMode = 'full' | 'vignette' | 'band';

export interface BlurConfig {
  mode: BlurMode;
  /** 1..60 px relative to 1080p baseline */
  strength: number;
  /** 0.1..1.0 */
  opacity: number;
  /** 15..80 % sharp center size for vignette / band modes */
  focusSize: number;
  /** Optional flashback/dream color wash */
  tintColor?: string;
  /** 0..0.65 */
  tintOpacity?: number;
}

export interface ParticleOption {
  value: ParticleType;
  label: string;
  shortLabel: string;
  direction: 'down' | 'up';
}

export const PARTICLE_OPTIONS: ParticleOption[] = [
  { value: 'rain', label: 'Rain', shortLabel: 'Rain', direction: 'down' },
  { value: 'cherry-blossom', label: 'Cherry Blossoms', shortLabel: 'Blossoms', direction: 'down' },
  { value: 'snow', label: 'Snow', shortLabel: 'Snow', direction: 'down' },
  { value: 'smoke', label: 'Smoke', shortLabel: 'Smoke', direction: 'up' },
  { value: 'ash', label: 'Ash', shortLabel: 'Ash', direction: 'up' },
  { value: 'smoke-and-ash', label: 'Smoke & Ash', shortLabel: 'Smoke & Ash', direction: 'up' },
];

export const BLUR_MODE_OPTIONS: { value: BlurMode; label: string; shortLabel: string }[] = [
  { value: 'full', label: 'Full Frame', shortLabel: 'Full' },
  { value: 'vignette', label: 'Edge Focus', shortLabel: 'Edge' },
  { value: 'band', label: 'Band Focus', shortLabel: 'Band' },
];

export interface ParticleIntensityPreset {
  id: 'light' | 'medium' | 'heavy';
  label: string;
  density: number;
  speed: number;
  size: number;
  opacity: number;
  breeze: number;
}

export const PARTICLE_INTENSITY_PRESETS: ParticleIntensityPreset[] = [
  { id: 'light', label: 'Light', density: 30, speed: 0.75, size: 0.85, opacity: 0.55, breeze: 25 },
  { id: 'medium', label: 'Medium', density: 60, speed: 1.0, size: 1.0, opacity: 0.78, breeze: 48 },
  { id: 'heavy', label: 'Heavy', density: 95, speed: 1.45, size: 1.25, opacity: 0.95, breeze: 72 },
];

export interface BlurPreset {
  id: string;
  label: string;
  mode: BlurMode;
  strength: number;
  opacity: number;
  focusSize: number;
  tintColor?: string;
  tintOpacity?: number;
}

export const BLUR_PRESETS: BlurPreset[] = [
  { id: 'soft', label: 'Soft Focus', mode: 'full', strength: 10, opacity: 0.9, focusSize: 45, tintColor: '', tintOpacity: 0 },
  { id: 'heavy', label: 'Heavy Blur', mode: 'full', strength: 30, opacity: 1, focusSize: 40, tintColor: '', tintOpacity: 0 },
  { id: 'dreamy', label: 'Dreamy Edge', mode: 'vignette', strength: 20, opacity: 0.95, focusSize: 42, tintColor: '#E0F2FE', tintOpacity: 0.12 },
];

export interface VideoClip {
  id: string;
  assetId: string;
  trackId?: string;
  clipKind?: VideoClipKind;
  particleConfig?: ParticleConfig;
  blurConfig?: BlurConfig;
  startTime: number;
  duration: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  fitMode: FitMode;
  animationType: AnimationType;
  animationIntensity: number;
  fadeInDuration: number;
  fadeOutDuration: number;
  transitionInType?: TransitionType;
  transitionOutType?: TransitionType;
  transitionInFadeBlend?: boolean;
  transitionOutFadeBlend?: boolean;
  chainGroupId?: string;
  reframeDuration?: number;
  titleOverlay: TitleOverlay;
}

export function isEffectClip(clip: VideoClip): boolean {
  return clip.clipKind === 'particle' || clip.clipKind === 'blur';
}

export interface AudioTrack {
  id: string;
  name: string;
  muted: boolean;
}

export interface AudioClip {
  id: string;
  assetId: string;
  trackId?: string;
  startTime: number;
  duration: number;
  trimStart: number;
  volume: number;
  fadeInDuration: number;
  fadeOutDuration: number;
  muted: boolean;
}

export type BubbleStyle =
  | 'narration'
  | 'round'
  | 'rounded-rect'
  | 'thought'
  | 'shout'
  | 'sfx';

export type BubbleAnimation = 'none' | 'fade' | 'pop';

export type BubbleTextAlign = 'left' | 'center' | 'right';

export interface BubbleStyleOption {
  value: BubbleStyle;
  label: string;
  shortLabel: string;
  hasPointer: boolean;
}

export const BUBBLE_STYLE_OPTIONS: BubbleStyleOption[] = [
  { value: 'narration', label: 'Box Narration', shortLabel: 'Narration', hasPointer: false },
  { value: 'round', label: 'Round Speech', shortLabel: 'Round', hasPointer: true },
  { value: 'rounded-rect', label: 'Rounded Bubble', shortLabel: 'Rounded', hasPointer: true },
  { value: 'thought', label: 'Thought Cloud', shortLabel: 'Thought', hasPointer: true },
  { value: 'shout', label: 'Shout Burst', shortLabel: 'Shout', hasPointer: true },
  { value: 'sfx', label: 'Comic SFX', shortLabel: 'SFX', hasPointer: false },
];

export interface BubblePreset {
  id: string;
  label: string;
  fillColor: string;
  fillOpacity: number;
  borderColor: string;
  borderWidth: number;
  textColor: string;
}

export const BUBBLE_PRESETS: BubblePreset[] = [
  {
    id: 'classic',
    label: 'Classic',
    fillColor: '#FFFFFF',
    fillOpacity: 1,
    borderColor: '#0F172A',
    borderWidth: 5,
    textColor: '#0F172A',
  },
  {
    id: 'narration',
    label: 'Narration',
    fillColor: '#0F172A',
    fillOpacity: 0.92,
    borderColor: '#F8FAFC',
    borderWidth: 4,
    textColor: '#F8FAFC',
  },
  {
    id: 'caption',
    label: 'Caption',
    fillColor: '#FEF3C7',
    fillOpacity: 0.96,
    borderColor: '#1E293B',
    borderWidth: 4,
    textColor: '#0F172A',
  },
  {
    id: 'accent',
    label: 'Slate',
    fillColor: '#1E293B',
    fillOpacity: 0.94,
    borderColor: '#3B82F6',
    borderWidth: 4,
    textColor: '#F8FAFC',
  },
];

export const SFX_PRESETS: BubblePreset[] = [
  {
    id: 'comic-red',
    label: 'Comic Red',
    fillColor: '#FACC15',
    fillOpacity: 1,
    borderColor: '#111827',
    borderWidth: 10,
    textColor: '#EF4444',
  },
  {
    id: 'action-gold',
    label: 'Action Gold',
    fillColor: '#DC2626',
    fillOpacity: 1,
    borderColor: '#0F172A',
    borderWidth: 10,
    textColor: '#FDE047',
  },
  {
    id: 'electric-blue',
    label: 'Electric',
    fillColor: '#F8FAFC',
    fillOpacity: 1,
    borderColor: '#0F172A',
    borderWidth: 10,
    textColor: '#2563EB',
  },
  {
    id: 'ink-pop',
    label: 'Ink Pop',
    fillColor: '#38BDF8',
    fillOpacity: 1,
    borderColor: '#09090B',
    borderWidth: 10,
    textColor: '#FFFFFF',
  },
];

export function bubbleHasPointer(style: BubbleStyle): boolean {
  return style !== 'narration' && style !== 'sfx';
}

export interface BubbleClip {
  id: string;
  style: BubbleStyle;
  startTime: number;
  duration: number;
  /** Center X in % of frame width (0..100) */
  x: number;
  /** Center Y in % of frame height (0..100) */
  y: number;
  /** Width in % of frame width (8..92) */
  width: number;
  /** Height in % of frame height (6..80) */
  height: number;
  /** Corner radius in px relative to 1080p baseline */
  cornerRadius: number;
  /** Tilt / rotation in degrees (-45..45) */
  rotation: number;
  /** Pointer direction in degrees (0 = right, 90 = down, 180 = left, 270 = up) */
  pointerAngle: number;
  /** Pointer tip length past bubble perimeter, in % of min(frameW, frameH) */
  pointerLength: number;
  text: string;
  /** Font size in px relative to 1080p baseline */
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: BubbleTextAlign;
  textColor: string;
  fillColor: string;
  fillOpacity: number;
  borderColor: string;
  borderWidth: number;
  sfxShowBurst?: boolean;
  sfxShowShadow?: boolean;
  animInType: BubbleAnimation;
  animInDuration: number;
  animOutType: BubbleAnimation;
  animOutDuration: number;
}

export interface ProjectState {
  id: string;
  name: string;
  aspectPreset: AspectRatioPreset;
  backgroundColor: string;
  videoTracks?: VideoTrack[];
  videoClips: VideoClip[];
  bubbleClips?: BubbleClip[];
  bubbleTrackHidden?: boolean;
  audioClips: AudioClip[];
  audioTracks?: AudioTrack[];
  updatedAt: number;
}

export interface StoredAssetMeta {
  id: string;
  name: string;
  type: 'image' | 'audio';
  mimeType: string;
  size: number;
  duration: number;
  width?: number;
  height?: number;
  waveformPeaks?: number[];
}

export function createDefaultTitleOverlay(): TitleOverlay {
  return {
    enabled: false,
    title: 'Slide Title',
    subtitle: 'Supporting subtitle text',
    position: 'bottom-left',
    fontSize: 56,
    textColor: '#F8FAFC',
    showScrim: true,
  };
}

export function createDefaultBubbleClip(
  id: string,
  style: BubbleStyle,
  startTime: number
): BubbleClip {
  const safeStart = Math.max(0, Math.round(startTime * 100) / 100);

  if (style === 'narration') {
    return {
      id,
      style,
      startTime: safeStart,
      duration: 4,
      x: 50,
      y: 82,
      width: 62,
      height: 15,
      cornerRadius: 8,
      rotation: 0,
      pointerAngle: 90,
      pointerLength: 0,
      text: 'Meanwhile, across the city...',
      fontSize: 38,
      fontWeight: 'normal',
      fontStyle: 'italic',
      textAlign: 'center',
      textColor: '#F8FAFC',
      fillColor: '#0F172A',
      fillOpacity: 0.92,
      borderColor: '#F8FAFC',
      borderWidth: 4,
      animInType: 'fade',
      animInDuration: 0.35,
      animOutType: 'fade',
      animOutDuration: 0.35,
    };
  }

  if (style === 'sfx') {
    return {
      id,
      style,
      startTime: safeStart,
      duration: 1.8,
      x: 50,
      y: 42,
      width: 34,
      height: 24,
      cornerRadius: 0,
      rotation: -6,
      pointerAngle: 90,
      pointerLength: 0,
      text: 'BANG!',
      fontSize: 108,
      fontWeight: 'bold',
      fontStyle: 'italic',
      textAlign: 'center',
      textColor: '#EF4444',
      fillColor: '#FACC15',
      fillOpacity: 1,
      borderColor: '#111827',
      borderWidth: 10,
      sfxShowBurst: true,
      sfxShowShadow: true,
      animInType: 'pop',
      animInDuration: 0.25,
      animOutType: 'fade',
      animOutDuration: 0.25,
    };
  }

  if (style === 'thought') {
    return {
      id,
      style,
      startTime: safeStart,
      duration: 4,
      x: 52,
      y: 26,
      width: 34,
      height: 20,
      cornerRadius: 24,
      rotation: 0,
      pointerAngle: 120,
      pointerLength: 14,
      text: 'I wonder what happens next...',
      fontSize: 36,
      fontWeight: 'normal',
      fontStyle: 'italic',
      textAlign: 'center',
      textColor: '#0F172A',
      fillColor: '#FFFFFF',
      fillOpacity: 1,
      borderColor: '#0F172A',
      borderWidth: 5,
      animInType: 'pop',
      animInDuration: 0.3,
      animOutType: 'fade',
      animOutDuration: 0.25,
    };
  }

  if (style === 'shout') {
    return {
      id,
      style,
      startTime: safeStart,
      duration: 3,
      x: 50,
      y: 30,
      width: 38,
      height: 24,
      cornerRadius: 12,
      rotation: -2,
      pointerAngle: 105,
      pointerLength: 14,
      text: 'WATCH OUT!',
      fontSize: 44,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'center',
      textColor: '#0F172A',
      fillColor: '#FEF08A',
      fillOpacity: 1,
      borderColor: '#0F172A',
      borderWidth: 6,
      animInType: 'pop',
      animInDuration: 0.25,
      animOutType: 'fade',
      animOutDuration: 0.25,
    };
  }

  // 'round' or 'rounded-rect'
  return {
    id,
    style,
    startTime: safeStart,
    duration: 4,
    x: 50,
    y: 28,
    width: 34,
    height: 19,
    cornerRadius: style === 'rounded-rect' ? 28 : 40,
    rotation: 0,
    pointerAngle: 110,
    pointerLength: 13,
    text: 'Hello there!',
    fontSize: 40,
    fontWeight: 'bold',
    fontStyle: 'normal',
    textAlign: 'center',
    textColor: '#0F172A',
    fillColor: '#FFFFFF',
    fillOpacity: 1,
    borderColor: '#0F172A',
    borderWidth: 5,
    animInType: 'pop',
    animInDuration: 0.28,
    animOutType: 'fade',
    animOutDuration: 0.25,
  };
}

export function createDefaultParticleConfig(
  type: ParticleType,
  seed = 101
): ParticleConfig {
  switch (type) {
    case 'rain':
      return { type, density: 70, speed: 1.8, slantAngle: 18, breeze: 15, size: 1.0, opacity: 0.72, colorTint: '', seed };
    case 'cherry-blossom':
      return { type, density: 45, speed: 0.85, slantAngle: 24, breeze: 68, size: 1.15, opacity: 0.92, colorTint: '', seed };
    case 'snow':
      return { type, density: 65, speed: 0.7, slantAngle: 16, breeze: 48, size: 1.0, opacity: 0.88, colorTint: '', seed };
    case 'smoke':
      return { type, density: 42, speed: 0.75, slantAngle: 20, breeze: 58, size: 1.25, opacity: 0.56, colorTint: '', seed };
    case 'ash':
      return { type, density: 55, speed: 0.95, slantAngle: 22, breeze: 65, size: 1.0, opacity: 0.85, colorTint: '', seed };
    case 'smoke-and-ash':
      return { type, density: 60, speed: 0.85, slantAngle: 22, breeze: 62, size: 1.1, opacity: 0.78, colorTint: '', seed };
  }
}

export function createDefaultParticleClip(
  id: string,
  type: ParticleType,
  startTime: number,
  trackId: string
): VideoClip {
  return {
    id,
    assetId: `__fx_${type}`,
    trackId,
    clipKind: 'particle',
    particleConfig: createDefaultParticleConfig(type, Math.floor(Math.random() * 99999) + 1),
    startTime: Math.max(0, Math.round(startTime * 100) / 100),
    duration: 6,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    fitMode: 'cover',
    animationType: 'none',
    animationIntensity: 0.4,
    fadeInDuration: 0.6,
    fadeOutDuration: 0.6,
    transitionInType: 'fade',
    transitionOutType: 'fade',
    transitionInFadeBlend: false,
    transitionOutFadeBlend: false,
    titleOverlay: createDefaultTitleOverlay(),
  };
}

export function createDefaultBlurClip(
  id: string,
  startTime: number,
  trackId: string
): VideoClip {
  return {
    id,
    assetId: '__fx_blur',
    trackId,
    clipKind: 'blur',
    blurConfig: {
      mode: 'full',
      strength: 14,
      opacity: 1,
      focusSize: 42,
      tintColor: '',
      tintOpacity: 0,
    },
    startTime: Math.max(0, Math.round(startTime * 100) / 100),
    duration: 4,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    fitMode: 'cover',
    animationType: 'none',
    animationIntensity: 0.4,
    fadeInDuration: 0.5,
    fadeOutDuration: 0.5,
    transitionInType: 'fade',
    transitionOutType: 'fade',
    transitionInFadeBlend: false,
    transitionOutFadeBlend: false,
    titleOverlay: createDefaultTitleOverlay(),
  };
}

export function createInitialProject(): ProjectState {
  return {
    id: 'default-project',
    name: 'Untitled Presentation',
    aspectPreset: '16:9-1080p',
    backgroundColor: '#0B0E14',
    videoTracks: [{ id: 'video-1', name: 'Slides 1', hidden: false }],
    videoClips: [],
    bubbleClips: [],
    bubbleTrackHidden: false,
    audioClips: [],
    audioTracks: [{ id: 'audio-1', name: 'Audio 1', muted: false }],
    updatedAt: Date.now(),
  };
}
