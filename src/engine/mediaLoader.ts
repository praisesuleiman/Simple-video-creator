import { saveMediaBlob } from './storage';
import type { MediaAsset, VideoClip, AudioClip } from '../types/editor';
import { createDefaultTitleOverlay } from '../types/editor';

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function decodeImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = url;
  });
}

async function decodeAudioMetadata(
  blob: Blob
): Promise<{ duration: number; waveformPeaks: number[] }> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer);
    const channel = decoded.getChannelData(0);
    const barCount = 100;
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let maxVal = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let j = start; j < end; j++) {
        const abs = Math.abs(channel[j]);
        if (abs > maxVal) maxVal = abs;
      }
      peaks.push(Math.min(1, Math.max(0.06, maxVal)));
    }
    return {
      duration: Math.max(0.5, decoded.duration),
      waveformPeaks: peaks,
    };
  } finally {
    await ctx.close();
  }
}

export async function importMediaFile(file: File): Promise<MediaAsset> {
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name);
  const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name);

  if (!isImage && !isAudio) {
    throw new Error(`Unsupported file type: ${file.name}`);
  }

  const id = generateId(isImage ? 'img' : 'aud');
  await saveMediaBlob(id, file);
  const objectUrl = URL.createObjectURL(file);

  if (isImage) {
    const dims = await decodeImageDimensions(objectUrl);
    return {
      id,
      name: file.name,
      type: 'image',
      mimeType: file.type || 'image/png',
      size: file.size,
      duration: 5,
      width: dims.width,
      height: dims.height,
      objectUrl,
    };
  }

  const audioMeta = await decodeAudioMetadata(file);
  return {
    id,
    name: file.name,
    type: 'audio',
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    duration: audioMeta.duration,
    waveformPeaks: audioMeta.waveformPeaks,
    objectUrl,
  };
}

function renderSlideGraphicBlob(
  title: string,
  accent: string,
  bgTop: string,
  bgBottom: string,
  patternType: 'grid' | 'rings' | 'bars'
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1920, 1080);

  ctx.save();
  if (patternType === 'grid') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1920; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1080);
      ctx.stroke();
    }
    for (let y = 0; y <= 1080; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1920, y);
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(1460, 420, 310, 0, Math.PI * 2);
    ctx.fill();
  } else if (patternType === 'rings') {
    ctx.strokeStyle = accent;
    for (let r = 140; r <= 700; r += 110) {
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(1380, 520, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    const barHeights = [260, 380, 460, 580, 710, 820];
    barHeights.forEach((bh, idx) => {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.14 + idx * 0.06;
      ctx.fillRect(980 + idx * 125, 920 - bh, 82, bh);
    });
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(140, 140, 1640, 800);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 140, 1640, 800);

  ctx.fillStyle = accent;
  ctx.fillRect(200, 220, 96, 8);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 28px sans-serif';
  ctx.fillText(title.toUpperCase(), 200, 275);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), 'image/png');
  });
}

function generateWarmChordWavBlob(durationSec: number): Blob {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const chords = [
    [220.0, 277.18, 329.63, 415.3],
    [196.0, 246.94, 293.66, 369.99],
    [174.61, 220.0, 261.63, 329.63],
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor((t / durationSec) * chords.length));
    const freqs = chords[chordIdx];
    const localT = t % (durationSec / chords.length);
    const segDur = durationSec / chords.length;
    const env = Math.min(1, localT / 0.35) * Math.min(1, (segDur - localT) / 0.45);
    let sample = 0;
    for (let f = 0; f < freqs.length; f++) {
      sample += Math.sin(2 * Math.PI * freqs[f] * t) * 0.14;
    }
    const masterFade = Math.min(1, t / 0.5) * Math.min(1, (durationSec - t) / 0.8);
    const val = Math.max(-1, Math.min(1, sample * env * masterFade));
    view.setInt16(44 + i * 2, val * 32767, true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function createOfflineSampleDeck(): Promise<{
  assets: MediaAsset[];
  videoClips: VideoClip[];
  audioClips: AudioClip[];
}> {
  const slideSpecs: Array<{
    name: string;
    label: string;
    accent: string;
    bgTop: string;
    bgBottom: string;
    pattern: 'grid' | 'rings' | 'bars';
    title: string;
    subtitle: string;
    animation: VideoClip['animationType'];
  }> = [
    {
      name: '01_Opening_Overview.png',
      label: 'Quarter Review',
      accent: '#3B82F6',
      bgTop: '#0F172A',
      bgBottom: '#1E293B',
      pattern: 'grid',
      title: 'Quarterly Product Update',
      subtitle: 'Key milestones, growth metrics, and roadmap focus',
      animation: 'zoom-in',
    },
    {
      name: '02_System_Architecture.png',
      label: 'Architecture',
      accent: '#10B981',
      bgTop: '#0B1622',
      bgBottom: '#12263A',
      pattern: 'rings',
      title: 'Offline-First Architecture',
      subtitle: 'Zero server dependency with local browser rendering',
      animation: 'pan-right',
    },
    {
      name: '03_Growth_Results.png',
      label: 'Performance',
      accent: '#F59E0B',
      bgTop: '#161324',
      bgBottom: '#231D38',
      pattern: 'bars',
      title: 'Delivery & Adoption Metrics',
      subtitle: 'Consistent frame timing across widescreen exports',
      animation: 'zoom-out',
    },
  ];

  const assets: MediaAsset[] = [];
  const videoClips: VideoClip[] = [];
  let cursor = 0;

  for (let i = 0; i < slideSpecs.length; i++) {
    const spec = slideSpecs[i];
    const blob = await renderSlideGraphicBlob(
      spec.label,
      spec.accent,
      spec.bgTop,
      spec.bgBottom,
      spec.pattern
    );
    const file = new File([blob], spec.name, { type: 'image/png' });
    const asset = await importMediaFile(file);
    assets.push(asset);

    const clipDur = 4.5;
    videoClips.push({
      id: generateId('vclip'),
      assetId: asset.id,
      startTime: cursor,
      duration: clipDur,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      fitMode: 'cover',
      animationType: spec.animation,
      animationIntensity: 0.45,
      fadeInDuration: 0.6,
      fadeOutDuration: 0.6,
      titleOverlay: {
        ...createDefaultTitleOverlay(),
        enabled: true,
        title: spec.title,
        subtitle: spec.subtitle,
        position: i === 0 ? 'center' : 'bottom-left',
        fontSize: i === 0 ? 68 : 54,
      },
    });
    cursor += clipDur - 0.5;
  }

  const audioBlob = generateWarmChordWavBlob(12.5);
  const audioFile = new File([audioBlob], 'Ambient_Presentation_Bed.wav', { type: 'audio/wav' });
  const audioAsset = await importMediaFile(audioFile);
  assets.push(audioAsset);

  const audioClips: AudioClip[] = [
    {
      id: generateId('aclip'),
      assetId: audioAsset.id,
      startTime: 0,
      duration: audioAsset.duration,
      trimStart: 0,
      volume: 0.65,
      fadeInDuration: 0.8,
      fadeOutDuration: 1.2,
      muted: false,
    },
  ];

  return { assets, videoClips, audioClips };
}
