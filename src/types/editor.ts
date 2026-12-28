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

export interface VideoClip {
  id: string;
  assetId: string;
  trackId?: string;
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
