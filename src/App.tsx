import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { MediaBin } from './components/MediaBin';
import { StagePreview } from './components/StagePreview';
import { InspectorPanel } from './components/InspectorPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { ExportModal } from './components/ExportModal';
import { AiGuideModal } from './components/AiGuideModal';
import { AudioPlaybackController } from './engine/audioEngine';
import {
  findPreviousSameImageClip,
  getClipTrackId,
  getContentEndTime,
  getTimelineDuration,
  getVideoTracks,
} from './engine/canvasRenderer';
import { createOfflineSampleDeck, generateId, importMediaFile } from './engine/mediaLoader';
import {
  buildPortableProjectBundle,
  clearIndexedDBWorkspace,
  deleteMediaBlob,
  loadWorkspaceFromIndexedDB,
  restorePortableProjectBundle,
  saveWorkspaceToIndexedDB,
  type PortableProjectBundle,
} from './engine/storage';
import {
  bubbleHasPointer,
  createDefaultBlurClip,
  createDefaultBubbleClip,
  createDefaultParticleClip,
  createDefaultTitleOverlay,
  createInitialProject,
  isEffectClip,
  type AspectRatioPreset,
  type AudioClip,
  type AudioTrack,
  type BubbleClip,
  type BubbleStyle,
  type MediaAsset,
  type ParticleType,
  type ProjectState,
  type VideoClip,
  type VideoTrack,
} from './types/editor';

const MAX_HISTORY = 40;

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => createInitialProject());
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackType, setSelectedTrackType] = useState<'video' | 'audio' | 'bubble' | null>(
    null
  );

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAiGuideModal, setShowAiGuideModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [saveStatusText, setSaveStatusText] = useState('Saved locally');
  const [notice, setNotice] = useState<string | null>(null);

  const [undoStack, setUndoStack] = useState<ProjectState[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectState[]>([]);
  const [, setImageCacheTick] = useState(0);

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioControllerRef = useRef<AudioPlaybackController>(new AudioPlaybackController());
  const projectRef = useRef(project);
  const assetsRef = useRef(assets);
  const undoStackRef = useRef(undoStack);
  const redoStackRef = useRef(redoStack);
  const isHydratedRef = useRef(false);

  projectRef.current = project;
  assetsRef.current = assets;
  undoStackRef.current = undoStack;
  redoStackRef.current = redoStack;

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const ensureImagesCached = useCallback((assetList: MediaAsset[]) => {
    for (const asset of assetList) {
      if (asset.type !== 'image') continue;
      const existing = imageCacheRef.current.get(asset.id);
      if (existing && existing.src === asset.objectUrl) continue;

      const img = new Image();
      img.onload = () => setImageCacheTick((n) => n + 1);
      img.src = asset.objectUrl;
      imageCacheRef.current.set(asset.id, img);
    }
  }, []);

  // Load saved workspace from local IndexedDB on boot
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const loaded = await loadWorkspaceFromIndexedDB();
        if (!active) return;
        if (loaded) {
          ensureImagesCached(loaded.assets);
          setAssets(loaded.assets);
          setProject(loaded.project);
          setSaveStatusText('Restored from local storage');
        }
      } catch {
        // Fresh workspace fallback
      } finally {
        isHydratedRef.current = true;
      }
    })();

    return () => {
      active = false;
      audioControllerRef.current.stopAll();
    };
  }, [ensureImagesCached]);

  // Debounced IndexedDB autosave whenever project or assets change
  useEffect(() => {
    if (!isHydratedRef.current) return;
    setSaveStatusText('Saving locally...');
    const timer = window.setTimeout(() => {
      void saveWorkspaceToIndexedDB(project, assets)
        .then(() => setSaveStatusText('Saved locally'))
        .catch(() => setSaveStatusText('Local save unavailable'));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [project, assets]);

  const commitProjectChange = useCallback(
    (updater: (prev: ProjectState) => ProjectState, pushHistory = true) => {
      const prev = projectRef.current;
      const next = { ...updater(prev), updatedAt: Date.now() };
      projectRef.current = next;
      setProject(next);
      if (pushHistory) {
        const nextUndo = [...undoStackRef.current.slice(-(MAX_HISTORY - 1)), prev];
        undoStackRef.current = nextUndo;
        redoStackRef.current = [];
        setUndoStack(nextUndo);
        setRedoStack([]);
      }
    },
    []
  );

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1];
    const nextUndo = stack.slice(0, -1);
    const nextRedo = [...redoStackRef.current, projectRef.current];
    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    projectRef.current = previous;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setProject(previous);
  }, []);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) return;
    const next = stack[stack.length - 1];
    const nextRedo = stack.slice(0, -1);
    const nextUndo = [...undoStackRef.current, projectRef.current];
    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    projectRef.current = next;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setProject(next);
  }, []);

  const getDefaultVideoTrackId = (): string => {
    const tracks = getVideoTracks(projectRef.current);
    return tracks[tracks.length - 1].id;
  };

  const buildVideoClipFromAsset = (
    asset: MediaAsset,
    startTime: number,
    trackId?: string
  ): VideoClip => ({
    id: generateId('vclip'),
    assetId: asset.id,
    trackId: trackId ?? getDefaultVideoTrackId(),
    startTime: Math.max(0, Math.round(startTime * 100) / 100),
    duration: 5,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    fitMode: 'contain',
    animationType: 'none',
    animationIntensity: 0.4,
    fadeInDuration: 0.5,
    fadeOutDuration: 0.5,
    transitionInType: 'fade',
    transitionOutType: 'fade',
    transitionInFadeBlend: false,
    transitionOutFadeBlend: false,
    titleOverlay: createDefaultTitleOverlay(),
  });

  const getDefaultAudioTrackId = (): string => {
    const tracks = projectRef.current.audioTracks;
    return tracks && tracks.length > 0 ? tracks[0].id : 'audio-1';
  };

  const buildAudioClipFromAsset = (
    asset: MediaAsset,
    startTime: number,
    trackId?: string
  ): AudioClip => ({
    id: generateId('aclip'),
    assetId: asset.id,
    trackId: trackId ?? getDefaultAudioTrackId(),
    startTime: Math.max(0, Math.round(startTime * 100) / 100),
    duration: Math.max(0.5, asset.duration),
    trimStart: 0,
    volume: 0.85,
    fadeInDuration: 0.5,
    fadeOutDuration: 0.8,
    muted: false,
  });

  const handleAddAssetToTimeline = useCallback(
    (
      asset: MediaAsset,
      targetTime?: number,
      audioTrackId?: string,
      videoTrackId?: string
    ) => {
      if (asset.type === 'image') {
        const tracks = getVideoTracks(projectRef.current);
        const targetTrackId = videoTrackId ?? tracks[tracks.length - 1].id;
        const endOfVideo = projectRef.current.videoClips
          .filter((c) => getClipTrackId(c, tracks) === targetTrackId)
          .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
        const startAt = targetTime !== undefined ? targetTime : endOfVideo;
        const newClip = buildVideoClipFromAsset(asset, startAt, targetTrackId);
        commitProjectChange((prev) => ({
          ...prev,
          videoClips: [...prev.videoClips, newClip],
        }));
        setSelectedTrackType('video');
        setSelectedClipId(newClip.id);
        setCurrentTime(newClip.startTime + 0.05);
      } else {
        const targetTrackId = audioTrackId ?? getDefaultAudioTrackId();
        const endOfAudio = projectRef.current.audioClips
          .filter((c) => (c.trackId ?? getDefaultAudioTrackId()) === targetTrackId)
          .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
        const startAt = targetTime !== undefined ? targetTime : endOfAudio;
        const newClip = buildAudioClipFromAsset(asset, startAt, targetTrackId);
        commitProjectChange((prev) => ({
          ...prev,
          audioClips: [...prev.audioClips, newClip],
        }));
        setSelectedTrackType('audio');
        setSelectedClipId(newClip.id);
      }
    },
    [commitProjectChange]
  );

  const handleImportFiles = useCallback(
    async (
      fileList: FileList | File[],
      autoPlace?: {
        track?: 'video' | 'audio' | 'auto';
        startTime?: number;
        audioTrackId?: string;
        videoTrackId?: string;
      }
    ) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setIsImporting(true);
      const addedAssets: MediaAsset[] = [];

      try {
        for (const file of files) {
          try {
            const asset = await importMediaFile(file);
            addedAssets.push(asset);
          } catch (err) {
            showToast(err instanceof Error ? err.message : `Could not import ${file.name}`);
          }
        }

        if (addedAssets.length > 0) {
          ensureImagesCached(addedAssets);
          setAssets((prev) => [...prev, ...addedAssets]);

          if (autoPlace) {
            const videoTracks = getVideoTracks(projectRef.current);
            const targetVideoTrackId =
              autoPlace.videoTrackId ?? videoTracks[videoTracks.length - 1].id;
            const targetAudioTrackId = autoPlace.audioTrackId ?? getDefaultAudioTrackId();

            let videoCursor =
              autoPlace.startTime !== undefined
                ? autoPlace.startTime
                : projectRef.current.videoClips
                    .filter((c) => getClipTrackId(c, videoTracks) === targetVideoTrackId)
                    .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
            let audioCursor =
              autoPlace.startTime !== undefined
                ? autoPlace.startTime
                : projectRef.current.audioClips
                    .filter((c) => (c.trackId ?? getDefaultAudioTrackId()) === targetAudioTrackId)
                    .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);

            const newVideoClips: VideoClip[] = [];
            const newAudioClips: AudioClip[] = [];

            for (const asset of addedAssets) {
              if (asset.type === 'image' && autoPlace.track !== 'audio') {
                const vc = buildVideoClipFromAsset(asset, videoCursor, targetVideoTrackId);
                newVideoClips.push(vc);
                videoCursor += vc.duration;
              } else if (asset.type === 'audio' && autoPlace.track !== 'video') {
                const ac = buildAudioClipFromAsset(asset, audioCursor, targetAudioTrackId);
                newAudioClips.push(ac);
                audioCursor += ac.duration;
              }
            }

            if (newVideoClips.length > 0 || newAudioClips.length > 0) {
              commitProjectChange((prev) => ({
                ...prev,
                videoClips: [...prev.videoClips, ...newVideoClips],
                audioClips: [...prev.audioClips, ...newAudioClips],
              }));
              if (newVideoClips.length > 0) {
                setSelectedTrackType('video');
                setSelectedClipId(newVideoClips[0].id);
                setCurrentTime(newVideoClips[0].startTime + 0.05);
              } else if (newAudioClips.length > 0) {
                setSelectedTrackType('audio');
                setSelectedClipId(newAudioClips[0].id);
              }
            }
          }
        }
      } finally {
        setIsImporting(false);
      }
    },
    [commitProjectChange, ensureImagesCached, showToast]
  );

  const handleDropAssetAtTime = useCallback(
    (
      assetId: string,
      track: 'video' | 'audio',
      timeSec: number,
      audioTrackId?: string,
      videoTrackId?: string
    ) => {
      const asset = assetsRef.current.find((a) => a.id === assetId);
      if (!asset) return;
      if (track === 'video' && asset.type !== 'image') {
        showToast('Audio files must be dropped onto an Audio track.');
        return;
      }
      if (track === 'audio' && asset.type !== 'audio') {
        showToast('Images must be dropped onto an Image track.');
        return;
      }
      handleAddAssetToTimeline(asset, timeSec, audioTrackId, videoTrackId);
    },
    [handleAddAssetToTimeline, showToast]
  );

  const handleDeleteAsset = useCallback(
    (assetId: string) => {
      const asset = assetsRef.current.find((a) => a.id === assetId);
      if (asset) {
        URL.revokeObjectURL(asset.objectUrl);
      }
      imageCacheRef.current.delete(assetId);
      void deleteMediaBlob(assetId);
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: prev.videoClips.filter((c) => c.assetId !== assetId),
        audioClips: prev.audioClips.filter((c) => c.assetId !== assetId),
      }));
    },
    [commitProjectChange]
  );

  const handleLoadSampleDeck = useCallback(async () => {
    setIsImporting(true);
    try {
      const sample = await createOfflineSampleDeck();
      ensureImagesCached(sample.assets);
      setAssets((prev) => [...prev, ...sample.assets]);
      commitProjectChange((prev) => ({
        ...prev,
        name: prev.videoClips.length === 0 ? 'Quarterly Presentation' : prev.name,
        videoClips: [...prev.videoClips, ...sample.videoClips],
        audioClips: [...prev.audioClips, ...sample.audioClips],
      }));
      if (sample.videoClips[0]) {
        setSelectedTrackType('video');
        setSelectedClipId(sample.videoClips[0].id);
        setCurrentTime(0.5);
      }
    } finally {
      setIsImporting(false);
    }
  }, [commitProjectChange, ensureImagesCached]);

  const handleUpdateVideoClip = useCallback(
    (clipId: string, patch: Partial<VideoClip>, commit = true) => {
      const hasPatch = Object.keys(patch).length > 0;
      if (!hasPatch && commit) {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), projectRef.current]);
        return;
      }
      commitProjectChange(
        (prev) => ({
          ...prev,
          videoClips: prev.videoClips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
        }),
        commit
      );
    },
    [commitProjectChange]
  );

  const handleUpdateAudioClip = useCallback(
    (clipId: string, patch: Partial<AudioClip>, commit = true) => {
      const hasPatch = Object.keys(patch).length > 0;
      if (!hasPatch && commit) {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), projectRef.current]);
        return;
      }
      commitProjectChange(
        (prev) => ({
          ...prev,
          audioClips: prev.audioClips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
        }),
        commit
      );
    },
    [commitProjectChange]
  );

  const handleAddBubbleClip = useCallback(
    (style: BubbleStyle) => {
      setIsPlaying(false);
      const startAt = Math.max(0, Math.round(currentTime * 100) / 100);
      const newClip = createDefaultBubbleClip(generateId('bubble'), style, startAt);
      commitProjectChange((prev) => ({
        ...prev,
        bubbleTrackHidden: false,
        bubbleClips: [...(prev.bubbleClips ?? []), newClip],
      }));
      setSelectedTrackType('bubble');
      setSelectedClipId(newClip.id);
      if (style === 'sfx') {
        showToast('Added Comic SFX. Edit the exclamation text or drag to position.');
      } else if (bubbleHasPointer(style)) {
        showToast('Drag the bubble body to move it, or drag the amber tip to aim the pointer.');
      } else {
        showToast('Added narration box. Edit text and style in the inspector.');
      }
    },
    [commitProjectChange, currentTime, showToast]
  );

  const handleUpdateBubbleClip = useCallback(
    (clipId: string, patch: Partial<BubbleClip>, commit = true) => {
      const hasPatch = Object.keys(patch).length > 0;
      if (!hasPatch && commit) {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), projectRef.current]);
        return;
      }
      commitProjectChange(
        (prev) => ({
          ...prev,
          bubbleClips: (prev.bubbleClips ?? []).map((c) =>
            c.id === clipId ? { ...c, ...patch } : c
          ),
        }),
        commit
      );
    },
    [commitProjectChange]
  );

  const handleToggleBubbleTrackHidden = useCallback(() => {
    commitProjectChange((prev) => ({
      ...prev,
      bubbleTrackHidden: !prev.bubbleTrackHidden,
    }));
  }, [commitProjectChange]);

  const handleAddEffectClip = useCallback(
    (kind: ParticleType | 'blur') => {
      setIsPlaying(false);
      const tracks = getVideoTracks(projectRef.current);
      const topTrackId = tracks[0].id;
      const startAt = Math.max(0, Math.round(currentTime * 100) / 100);
      const newClip =
        kind === 'blur'
          ? createDefaultBlurClip(generateId('fx'), startAt, topTrackId)
          : createDefaultParticleClip(generateId('fx'), kind, startAt, topTrackId);

      commitProjectChange((prev) => ({
        ...prev,
        videoTracks: getVideoTracks(prev).map((t) =>
          t.id === topTrackId ? { ...t, hidden: false } : t
        ),
        videoClips: [...prev.videoClips, newClip],
      }));
      setSelectedTrackType('video');
      setSelectedClipId(newClip.id);
      if (kind === 'blur') {
        showToast('Added Blur clip on top Slides track. Drag between tracks to choose which layers blur.');
      } else {
        showToast('Added particle effect clip. Customize density, slant, breeze, and fades in the inspector.');
      }
    },
    [commitProjectChange, currentTime, showToast]
  );

  const handleSplitSelected = useCallback(() => {
    if (!selectedClipId || !selectedTrackType) return;

    if (selectedTrackType === 'video') {
      const clip = projectRef.current.videoClips.find((c) => c.id === selectedClipId);
      if (!clip) return;
      if (currentTime <= clip.startTime + 0.3 || currentTime >= clip.startTime + clip.duration - 0.3) {
        showToast('Move the playhead inside the selected slide to split it.');
        return;
      }
      const leftDur = Math.round((currentTime - clip.startTime) * 100) / 100;
      const rightDur = Math.round((clip.duration - leftDur) * 100) / 100;
      const rightClip: VideoClip = {
        ...clip,
        id: generateId(isEffectClip(clip) ? 'fx' : 'vclip'),
        startTime: currentTime,
        duration: rightDur,
        fadeInDuration: isEffectClip(clip) ? 0 : clip.fadeInDuration,
        reframeDuration: clip.chainGroupId ? 0 : clip.reframeDuration,
        particleConfig: clip.particleConfig ? { ...clip.particleConfig } : undefined,
        blurConfig: clip.blurConfig ? { ...clip.blurConfig } : undefined,
        titleOverlay: { ...clip.titleOverlay },
      };
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: prev.videoClips.flatMap((c) =>
          c.id === clip.id
            ? [
                {
                  ...c,
                  duration: leftDur,
                  fadeOutDuration: isEffectClip(clip) ? 0 : c.fadeOutDuration,
                },
                rightClip,
              ]
            : [c]
        ),
      }));
      setSelectedClipId(rightClip.id);
    } else if (selectedTrackType === 'bubble') {
      const clip = (projectRef.current.bubbleClips ?? []).find((c) => c.id === selectedClipId);
      if (!clip) return;
      if (currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) {
        showToast('Move the playhead inside the selected bubble to split it.');
        return;
      }
      const leftDur = Math.round((currentTime - clip.startTime) * 100) / 100;
      const rightDur = Math.round((clip.duration - leftDur) * 100) / 100;
      const rightClip: BubbleClip = {
        ...clip,
        id: generateId('bubble'),
        startTime: currentTime,
        duration: rightDur,
        animInType: 'none',
      };
      commitProjectChange((prev) => ({
        ...prev,
        bubbleClips: (prev.bubbleClips ?? []).flatMap((c) =>
          c.id === clip.id ? [{ ...c, duration: leftDur, animOutType: 'none' }, rightClip] : [c]
        ),
      }));
      setSelectedClipId(rightClip.id);
    } else {
      const clip = projectRef.current.audioClips.find((c) => c.id === selectedClipId);
      if (!clip) return;
      if (currentTime <= clip.startTime + 0.3 || currentTime >= clip.startTime + clip.duration - 0.3) {
        showToast('Move the playhead inside the selected audio clip to split it.');
        return;
      }
      const leftDur = Math.round((currentTime - clip.startTime) * 100) / 100;
      const rightDur = Math.round((clip.duration - leftDur) * 100) / 100;
      const rightClip: AudioClip = {
        ...clip,
        id: generateId('aclip'),
        startTime: currentTime,
        duration: rightDur,
        trimStart: clip.trimStart + leftDur,
      };
      commitProjectChange((prev) => ({
        ...prev,
        audioClips: prev.audioClips.flatMap((c) =>
          c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]
        ),
      }));
      setSelectedClipId(rightClip.id);
    }
  }, [commitProjectChange, currentTime, selectedClipId, selectedTrackType, showToast]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedClipId || !selectedTrackType) return;
    if (selectedTrackType === 'video') {
      const clip = projectRef.current.videoClips.find((c) => c.id === selectedClipId);
      if (!clip) return;
      const copy: VideoClip = {
        ...clip,
        id: generateId(isEffectClip(clip) ? 'fx' : 'vclip'),
        startTime: clip.startTime + clip.duration,
        chainGroupId: undefined,
        reframeDuration: undefined,
        particleConfig: clip.particleConfig ? { ...clip.particleConfig } : undefined,
        blurConfig: clip.blurConfig ? { ...clip.blurConfig } : undefined,
        titleOverlay: { ...clip.titleOverlay },
      };
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: [...prev.videoClips, copy],
      }));
      setSelectedClipId(copy.id);
    } else if (selectedTrackType === 'bubble') {
      const clip = (projectRef.current.bubbleClips ?? []).find((c) => c.id === selectedClipId);
      if (!clip) return;
      const copy: BubbleClip = {
        ...clip,
        id: generateId('bubble'),
        startTime: Math.round((clip.startTime + clip.duration) * 100) / 100,
        x: Math.min(92, clip.x + 3),
        y: Math.min(92, clip.y + 3),
      };
      commitProjectChange((prev) => ({
        ...prev,
        bubbleClips: [...(prev.bubbleClips ?? []), copy],
      }));
      setSelectedClipId(copy.id);
    } else {
      const clip = projectRef.current.audioClips.find((c) => c.id === selectedClipId);
      if (!clip) return;
      const copy: AudioClip = {
        ...clip,
        id: generateId('aclip'),
        startTime: clip.startTime + clip.duration,
      };
      commitProjectChange((prev) => ({
        ...prev,
        audioClips: [...prev.audioClips, copy],
      }));
      setSelectedClipId(copy.id);
    }
  }, [commitProjectChange, selectedClipId, selectedTrackType]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedClipId || !selectedTrackType) return;
    commitProjectChange((prev) => ({
      ...prev,
      videoClips:
        selectedTrackType === 'video'
          ? prev.videoClips.filter((c) => c.id !== selectedClipId)
          : prev.videoClips,
      bubbleClips:
        selectedTrackType === 'bubble'
          ? (prev.bubbleClips ?? []).filter((c) => c.id !== selectedClipId)
          : prev.bubbleClips,
      audioClips:
        selectedTrackType === 'audio'
          ? prev.audioClips.filter((c) => c.id !== selectedClipId)
          : prev.audioClips,
    }));
    setSelectedClipId(null);
    setSelectedTrackType(null);
  }, [commitProjectChange, selectedClipId, selectedTrackType]);

  const handlePackSlidesSequentially = useCallback(
    (overlapSec: number) => {
      commitProjectChange((prev) => {
        const tracks = getVideoTracks(prev);
        const packedMap = new Map<string, VideoClip>();

        for (const track of tracks) {
          const trackClips = prev.videoClips
            .filter((c) => !isEffectClip(c) && getClipTrackId(c, tracks) === track.id)
            .sort((a, b) => a.startTime - b.startTime);

          let cursor = 0;
          for (let index = 0; index < trackClips.length; index++) {
            const clip = trackClips[index];
            const prevClip = index > 0 ? trackClips[index - 1] : null;
            const nextClipRef = index < trackClips.length - 1 ? trackClips[index + 1] : null;

            const isChainedFromPrev = Boolean(
              prevClip &&
                prevClip.chainGroupId &&
                prevClip.chainGroupId === clip.chainGroupId &&
                prevClip.assetId === clip.assetId
            );
            const isChainedToNext = Boolean(
              nextClipRef &&
                clip.chainGroupId &&
                nextClipRef.chainGroupId === clip.chainGroupId &&
                nextClipRef.assetId === clip.assetId
            );

            // Chained camera sheets stay flush with zero overlap so glides flow seamlessly
            const startTime =
              isChainedFromPrev && prevClip
                ? Math.round((packedMap.get(prevClip.id)!.startTime + prevClip.duration) * 100) /
                  100
                : Math.max(
                    0,
                    Math.round((cursor - (index > 0 ? overlapSec : 0)) * 100) / 100
                  );

            const nextClip: VideoClip = {
              ...clip,
              startTime,
              fadeInDuration:
                overlapSec > 0 && index > 0 && !isChainedFromPrev
                  ? Math.max(clip.fadeInDuration, overlapSec)
                  : clip.fadeInDuration,
              fadeOutDuration:
                overlapSec > 0 && index < trackClips.length - 1 && !isChainedToNext
                  ? Math.max(clip.fadeOutDuration, overlapSec)
                  : clip.fadeOutDuration,
            };
            packedMap.set(clip.id, nextClip);
            cursor = nextClip.startTime + nextClip.duration;
          }
        }

        return {
          ...prev,
          videoClips: prev.videoClips.map((c) => packedMap.get(c.id) ?? c),
        };
      });
      showToast(
        overlapSec > 0
          ? 'Applied 0.5s crossfade transitions across each image track.'
          : 'Aligned slides sequentially on each image track.'
      );
    },
    [commitProjectChange, showToast]
  );

  // Playback loop synchronized with Web Audio
  useEffect(() => {
    if (!isPlaying) {
      audioControllerRef.current.stopAll();
      return;
    }

    const totalEnd = getContentEndTime(projectRef.current);
    const maxPlay = totalEnd > 0.1 ? totalEnd : getTimelineDuration(projectRef.current);
    const startOffset = currentTime >= maxPlay - 0.05 ? 0 : currentTime;
    if (startOffset !== currentTime) {
      setCurrentTime(startOffset);
    }

    const startWall = performance.now();
    const mutedTrackIds = new Set(
      (projectRef.current.audioTracks ?? []).filter((t) => t.muted).map((t) => t.id)
    );
    void audioControllerRef.current.startFrom(
      startOffset,
      projectRef.current.audioClips,
      assetsRef.current,
      mutedTrackIds
    );

    let rafId = 0;
    const step = (now: number) => {
      const nextTime = startOffset + (now - startWall) / 1000;
      if (nextTime >= maxPlay) {
        setCurrentTime(maxPlay);
        setIsPlaying(false);
        return;
      }
      setCurrentTime(nextTime);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      audioControllerRef.current.stopAll();
    };
  }, [isPlaying]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => !p);
  }, []);

  const handleSeek = useCallback((timeSec: number) => {
    const clamped = Math.max(0, timeSec);
    setIsPlaying(false);
    setCurrentTime(clamped);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditingText) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleDeleteSelected,
    handleRedo,
    handleSplitSelected,
    handleTogglePlay,
    handleUndo,
    selectedClipId,
  ]);

  const handleSaveProjectFile = async () => {
    try {
      setSaveStatusText('Packing project file...');
      const bundle = await buildPortableProjectBundle(project, assets);
      const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (project.name || 'presentation')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-');
      a.href = url;
      a.download = `${safeName || 'presentation'}.slidereel`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSaveStatusText('Saved locally');
      showToast('Saved portable offline project file.');
    } catch {
      setSaveStatusText('Saved locally');
      showToast('Failed to save project bundle.');
    }
  };

  const handleOpenProjectFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortableProjectBundle;
      if (!parsed || parsed.version !== 1 || !parsed.project) {
        throw new Error('Invalid .slidereel project file.');
      }
      for (const old of assetsRef.current) {
        URL.revokeObjectURL(old.objectUrl);
      }
      imageCacheRef.current.clear();
      const restored = await restorePortableProjectBundle(parsed);
      ensureImagesCached(restored.assets);
      setAssets(restored.assets);
      setProject(restored.project);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedClipId(null);
      setSelectedTrackType(null);
      setCurrentTime(0);
      showToast(`Opened "${restored.project.name}" offline.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open project file.');
    }
  };

  const handleAddVideoTrack = useCallback(() => {
    commitProjectChange((prev) => {
      const existing = getVideoTracks(prev);
      const maxNum = existing.reduce((m, t) => {
        const match = t.name.match(/(\d+)$/);
        return match ? Math.max(m, Number(match[1])) : m;
      }, existing.length);
      const newTrack: VideoTrack = {
        id: generateId('vtrack'),
        name: `Slides ${maxNum + 1}`,
        hidden: false,
      };
      // Stamp explicit trackId onto legacy unassigned clips so prepending a front layer never shifts them
      const stampedClips = prev.videoClips.map((c) =>
        c.trackId ? c : { ...c, trackId: getClipTrackId(c, existing) }
      );
      return {
        ...prev,
        videoTracks: [newTrack, ...existing],
        videoClips: stampedClips,
      };
    });
  }, [commitProjectChange]);

  const handleToggleVideoTrackHidden = useCallback(
    (trackId: string) => {
      commitProjectChange((prev) => {
        const existing = getVideoTracks(prev);
        return {
          ...prev,
          videoTracks: existing.map((t) =>
            t.id === trackId ? { ...t, hidden: !t.hidden } : t
          ),
        };
      });
    },
    [commitProjectChange]
  );

  const handleDeleteVideoTrack = useCallback(
    (trackId: string) => {
      const existingTracks = getVideoTracks(projectRef.current);
      if (existingTracks.length <= 1) return;
      const deletedClipIds = new Set(
        projectRef.current.videoClips
          .filter((c) => getClipTrackId(c, existingTracks) === trackId)
          .map((c) => c.id)
      );
      commitProjectChange((prev) => {
        const existing = getVideoTracks(prev);
        if (existing.length <= 1) return prev;
        return {
          ...prev,
          videoTracks: existing.filter((t) => t.id !== trackId),
          videoClips: prev.videoClips.filter(
            (c) => getClipTrackId(c, existing) !== trackId
          ),
        };
      });
      if (selectedTrackType === 'video' && selectedClipId && deletedClipIds.has(selectedClipId)) {
        setSelectedClipId(null);
        setSelectedTrackType(null);
      }
    },
    [commitProjectChange, selectedClipId, selectedTrackType]
  );

  const handleChainNextView = useCallback(
    (clipId: string) => {
      const currentProject = projectRef.current;
      const sourceClip = currentProject.videoClips.find((c) => c.id === clipId);
      if (!sourceClip) return;

      const tracks = getVideoTracks(currentProject);
      const sourceTrackId = getClipTrackId(sourceClip, tracks);
      const groupId = sourceClip.chainGroupId || generateId('chain');
      const insertAt = Math.round((sourceClip.startTime + sourceClip.duration) * 100) / 100;
      const reframeDuration = Math.min(
        0.8,
        Math.max(0.2, Math.round(sourceClip.duration * 0.4 * 10) / 10)
      );

      const newClip: VideoClip = {
        ...sourceClip,
        id: generateId('vclip'),
        trackId: sourceTrackId,
        startTime: insertAt,
        duration: sourceClip.duration,
        animationType: 'none',
        chainGroupId: groupId,
        reframeDuration,
        titleOverlay: { ...sourceClip.titleOverlay },
      };

      commitProjectChange((prev) => {
        const prevTracks = getVideoTracks(prev);
        const updatedClips = prev.videoClips.map((c) => {
          if (c.id === sourceClip.id) {
            return { ...c, trackId: sourceTrackId, chainGroupId: groupId };
          }
          if (
            getClipTrackId(c, prevTracks) === sourceTrackId &&
            c.startTime >= insertAt - 0.02
          ) {
            return {
              ...c,
              startTime: Math.round((c.startTime + newClip.duration) * 100) / 100,
            };
          }
          return c;
        });
        return {
          ...prev,
          videoClips: [...updatedClips, newClip],
        };
      });

      setSelectedTrackType('video');
      setSelectedClipId(newClip.id);
      setCurrentTime(Math.min(insertAt + reframeDuration + 0.05, insertAt + newClip.duration - 0.05));
      showToast('Added chained camera view. Zoom or pan to set its target framing.');
    },
    [commitProjectChange, showToast]
  );

  const handleLinkToPrevious = useCallback(
    (clipId: string) => {
      const currentProject = projectRef.current;
      const clip = currentProject.videoClips.find((c) => c.id === clipId);
      if (!clip) return;
      const prevClip = findPreviousSameImageClip(currentProject, clip);
      if (!prevClip) {
        showToast('Place another clip of the same image immediately before this one first.');
        return;
      }

      const oldClipGroup = clip.chainGroupId;
      const groupId = prevClip.chainGroupId || oldClipGroup || generateId('chain');
      const snappedStart =
        Math.abs(clip.startTime - (prevClip.startTime + prevClip.duration)) > 0.05
          ? Math.round((prevClip.startTime + prevClip.duration) * 100) / 100
          : clip.startTime;
      const defaultReframe =
        clip.reframeDuration ??
        Math.min(0.8, Math.max(0.2, Math.round(clip.duration * 0.4 * 10) / 10));

      commitProjectChange((prev) => ({
        ...prev,
        videoClips: prev.videoClips.map((c) => {
          if (c.id === prevClip.id) {
            return { ...c, chainGroupId: groupId };
          }
          if (c.id === clip.id) {
            return {
              ...c,
              startTime: snappedStart,
              chainGroupId: groupId,
              reframeDuration: defaultReframe,
            };
          }
          if (oldClipGroup && c.chainGroupId === oldClipGroup) {
            return { ...c, chainGroupId: groupId };
          }
          return c;
        }),
      }));
      showToast('Linked camera views into one seamless sequence.');
    },
    [commitProjectChange, showToast]
  );

  const handleUnlinkFromChain = useCallback(
    (clipId: string) => {
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: prev.videoClips.map((c) =>
          c.id === clipId ? { ...c, chainGroupId: undefined } : c
        ),
      }));
      showToast('Unlinked slide from camera chain.');
    },
    [commitProjectChange, showToast]
  );

  const handleAddAudioTrack = useCallback(() => {
    commitProjectChange((prev) => {
      const existing =
        prev.audioTracks && prev.audioTracks.length > 0
          ? prev.audioTracks
          : [{ id: 'audio-1', name: 'Audio 1', muted: false }];
      const nextNum = existing.length + 1;
      const newTrack: AudioTrack = {
        id: generateId('atrack'),
        name: `Audio ${nextNum}`,
        muted: false,
      };
      return { ...prev, audioTracks: [...existing, newTrack] };
    });
  }, [commitProjectChange]);

  const handleToggleAudioTrackMute = useCallback(
    (trackId: string) => {
      commitProjectChange((prev) => {
        const existing =
          prev.audioTracks && prev.audioTracks.length > 0
            ? prev.audioTracks
            : [{ id: 'audio-1', name: 'Audio 1', muted: false }];
        return {
          ...prev,
          audioTracks: existing.map((t) =>
            t.id === trackId ? { ...t, muted: !t.muted } : t
          ),
        };
      });
    },
    [commitProjectChange]
  );

  const handleDeleteAudioTrack = useCallback(
    (trackId: string) => {
      const existingAudio =
        projectRef.current.audioTracks && projectRef.current.audioTracks.length > 0
          ? projectRef.current.audioTracks
          : [{ id: 'audio-1', name: 'Audio 1', muted: false }];
      if (existingAudio.length <= 1) return;
      const deletedClipIds = new Set(
        projectRef.current.audioClips
          .filter((c) => (c.trackId ?? existingAudio[0].id) === trackId)
          .map((c) => c.id)
      );
      commitProjectChange((prev) => {
        const existing =
          prev.audioTracks && prev.audioTracks.length > 0
            ? prev.audioTracks
            : [{ id: 'audio-1', name: 'Audio 1', muted: false }];
        if (existing.length <= 1) return prev;
        return {
          ...prev,
          audioTracks: existing.filter((t) => t.id !== trackId),
          audioClips: prev.audioClips.filter(
            (c) => (c.trackId ?? existing[0].id) !== trackId
          ),
        };
      });
      if (selectedTrackType === 'audio' && selectedClipId && deletedClipIds.has(selectedClipId)) {
        setSelectedClipId(null);
        setSelectedTrackType(null);
      }
    },
    [commitProjectChange, selectedClipId, selectedTrackType]
  );

  const handleConfirmReset = async () => {
    setIsPlaying(false);
    for (const asset of assets) {
      URL.revokeObjectURL(asset.objectUrl);
    }
    imageCacheRef.current.clear();
    await clearIndexedDBWorkspace();
    setAssets([]);
    setProject(createInitialProject());
    setUndoStack([]);
    setRedoStack([]);
    setSelectedClipId(null);
    setSelectedTrackType(null);
    setCurrentTime(0);
    setShowResetConfirm(false);
    showToast('Started a clean presentation workspace.');
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0E14] text-[#F1F5F9] flex flex-col">
      <TopBar
        projectName={project.name}
        onRenameProject={(name) => commitProjectChange((prev) => ({ ...prev, name }), false)}
        aspectPreset={project.aspectPreset}
        onChangeAspectPreset={(aspectPreset: AspectRatioPreset) =>
          commitProjectChange((prev) => ({ ...prev, aspectPreset }))
        }
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveProjectFile={() => void handleSaveProjectFile()}
        onOpenAiGuide={() => setShowAiGuideModal(true)}
        onOpenProjectFile={(file) => void handleOpenProjectFile(file)}
        onResetWorkspace={() => setShowResetConfirm(true)}
        onOpenExport={() => {
          setIsPlaying(false);
          setShowExportModal(true);
        }}
        saveStatusText={saveStatusText}
      />

      <main className="flex-1 min-h-0 flex">
        <MediaBin
          assets={assets}
          onImportFiles={(files) => void handleImportFiles(files)}
          onAddAssetToTimeline={(asset) => handleAddAssetToTimeline(asset)}
          onDeleteAsset={handleDeleteAsset}
          onLoadSampleDeck={() => void handleLoadSampleDeck()}
          isImporting={isImporting}
        />

        <StagePreview
          project={project}
          imageCache={imageCacheRef.current}
          currentTime={currentTime}
          isPlaying={isPlaying}
          selectedClipId={selectedClipId}
          selectedTrackType={selectedTrackType}
          onTogglePlay={handleTogglePlay}
          onSeek={handleSeek}
          onSelectVideoClip={(clipId) => {
            setSelectedTrackType('video');
            setSelectedClipId(clipId);
          }}
          onSelectBubbleClip={(clipId) => {
            setSelectedTrackType('bubble');
            setSelectedClipId(clipId);
          }}
          onUpdateVideoClipFrame={(clipId, patch, commit) =>
            handleUpdateVideoClip(clipId, patch, commit)
          }
          onUpdateBubbleClip={handleUpdateBubbleClip}
          onLoadSampleDeck={() => void handleLoadSampleDeck()}
          onDropFiles={(files) => void handleImportFiles(files, { track: 'auto' })}
        />

        <InspectorPanel
          project={project}
          assets={assets}
          selectedClipId={selectedClipId}
          selectedTrackType={selectedTrackType}
          onUpdateProjectBg={(backgroundColor) =>
            commitProjectChange((prev) => ({ ...prev, backgroundColor }))
          }
          onUpdateVideoClip={handleUpdateVideoClip}
          onUpdateAudioClip={handleUpdateAudioClip}
          onUpdateBubbleClip={handleUpdateBubbleClip}
          onChainNextView={handleChainNextView}
          onLinkToPrevious={handleLinkToPrevious}
          onUnlinkFromChain={handleUnlinkFromChain}
        />
      </main>

      <TimelinePanel
        project={project}
        assets={assets}
        currentTime={currentTime}
        selectedClipId={selectedClipId}
        selectedTrackType={selectedTrackType}
        onSeek={handleSeek}
        onSelectClip={(track, clipId) => {
          setSelectedTrackType(track);
          setSelectedClipId(clipId);
        }}
        onUpdateVideoClip={handleUpdateVideoClip}
        onUpdateAudioClip={handleUpdateAudioClip}
        onUpdateBubbleClip={handleUpdateBubbleClip}
        onAddBubbleClip={handleAddBubbleClip}
        onAddEffectClip={handleAddEffectClip}
        onToggleBubbleTrackHidden={handleToggleBubbleTrackHidden}
        onDropAssetAtTime={handleDropAssetAtTime}
        onDropFilesOnTrack={(files, track, timeSec, audioTrackId, videoTrackId) =>
          void handleImportFiles(files, { track, startTime: timeSec, audioTrackId, videoTrackId })
        }
        onSplitSelected={handleSplitSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onPackSlidesSequentially={handlePackSlidesSequentially}
        onAddVideoTrack={handleAddVideoTrack}
        onToggleVideoTrackHidden={handleToggleVideoTrackHidden}
        onDeleteVideoTrack={handleDeleteVideoTrack}
        onAddAudioTrack={handleAddAudioTrack}
        onToggleAudioTrackMute={handleToggleAudioTrackMute}
        onDeleteAudioTrack={handleDeleteAudioTrack}
      />

      {showExportModal && (
        <ExportModal
          project={project}
          assets={assets}
          imageCache={imageCacheRef.current}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showAiGuideModal && (
        <AiGuideModal
          project={project}
          assets={assets}
          onClose={() => setShowAiGuideModal(false)}
          onDownloaded={(filename) => showToast(`Downloaded ${filename}.`)}
        />
      )}

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-lg bg-[#121722] border border-[#232B3D] p-5">
            <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">
              Start a new presentation?
            </h3>
            <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
              This clears the current timeline and locally cached media from your browser. Save a project file first if you want to keep a backup.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReset()}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-md"
              >
                Clear &amp; Start New
              </button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-md bg-[#1A2130] border border-[#3B82F6]/60 text-xs font-medium text-[#F1F5F9] shadow-lg">
          {notice}
        </div>
      )}
    </div>
  );
}
