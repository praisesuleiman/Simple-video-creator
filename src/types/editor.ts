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

export interface ProjectState {
  id: string;
  name: string;
  aspectPreset: AspectRatioPreset;
  backgroundColor: string;
  videoTracks?: VideoTrack[];
  videoClips: VideoClip[];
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

export function createInitialProject(): ProjectState {
  return {
    id: 'default-project',
    name: 'Untitled Presentation',
    aspectPreset: '16:9-1080p',
    backgroundColor: '#0B0E14',
    videoTracks: [{ id: 'video-1', name: 'Slides 1', hidden: false }],
    videoClips: [],
    audioClips: [],
    audioTracks: [{ id: 'audio-1', name: 'Audio 1', muted: false }],
    updatedAt: Date.now(),
  };
}
