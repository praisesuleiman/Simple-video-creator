import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { MediaBin } from './components/MediaBin';
import { StagePreview } from './components/StagePreview';
import { InspectorPanel } from './components/InspectorPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { ExportModal } from './components/ExportModal';
import { AudioPlaybackController } from './engine/audioEngine';
import { getContentEndTime, getTimelineDuration } from './engine/canvasRenderer';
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
  createDefaultTitleOverlay,
  createInitialProject,
  type AspectRatioPreset,
  type AudioClip,
  type MediaAsset,
  type ProjectState,
  type VideoClip,
} from './types/editor';

const MAX_HISTORY = 40;

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => createInitialProject());
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackType, setSelectedTrackType] = useState<'video' | 'audio' | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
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
  const isHydratedRef = useRef(false);

  projectRef.current = project;
  assetsRef.current = assets;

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
      setProject((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        if (pushHistory) {
          setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), prev]);
          setRedoStack([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r, projectRef.current]);
      setProject(previous);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u, projectRef.current]);
      setProject(next);
      return r.slice(0, -1);
    });
  }, []);

  const buildVideoClipFromAsset = (asset: MediaAsset, startTime: number): VideoClip => ({
    id: generateId('vclip'),
    assetId: asset.id,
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
    titleOverlay: createDefaultTitleOverlay(),
  });

  const buildAudioClipFromAsset = (asset: MediaAsset, startTime: number): AudioClip => ({
    id: generateId('aclip'),
    assetId: asset.id,
    startTime: Math.max(0, Math.round(startTime * 100) / 100),
    duration: Math.max(0.5, asset.duration),
    trimStart: 0,
    volume: 0.85,
    fadeInDuration: 0.5,
    fadeOutDuration: 0.8,
    muted: false,
  });

  const handleAddAssetToTimeline = useCallback(
    (asset: MediaAsset, targetTime?: number) => {
      if (asset.type === 'image') {
        const endOfVideo = projectRef.current.videoClips.reduce(
          (acc, c) => Math.max(acc, c.startTime + c.duration),
          0
        );
        const startAt = targetTime !== undefined ? targetTime : endOfVideo;
        const newClip = buildVideoClipFromAsset(asset, startAt);
        commitProjectChange((prev) => ({
          ...prev,
          videoClips: [...prev.videoClips, newClip],
        }));
        setSelectedTrackType('video');
        setSelectedClipId(newClip.id);
        setCurrentTime(newClip.startTime + 0.05);
      } else {
        const endOfAudio = projectRef.current.audioClips.reduce(
          (acc, c) => Math.max(acc, c.startTime + c.duration),
          0
        );
        const startAt = targetTime !== undefined ? targetTime : endOfAudio;
        const newClip = buildAudioClipFromAsset(asset, startAt);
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
      autoPlace?: { track?: 'video' | 'audio' | 'auto'; startTime?: number }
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
            let videoCursor =
              autoPlace.startTime !== undefined
                ? autoPlace.startTime
                : projectRef.current.videoClips.reduce(
                    (acc, c) => Math.max(acc, c.startTime + c.duration),
                    0
                  );
            let audioCursor =
              autoPlace.startTime !== undefined
                ? autoPlace.startTime
                : projectRef.current.audioClips.reduce(
                    (acc, c) => Math.max(acc, c.startTime + c.duration),
                    0
                  );

            const newVideoClips: VideoClip[] = [];
            const newAudioClips: AudioClip[] = [];

            for (const asset of addedAssets) {
              if (asset.type === 'image' && autoPlace.track !== 'audio') {
                const vc = buildVideoClipFromAsset(asset, videoCursor);
                newVideoClips.push(vc);
                videoCursor += vc.duration;
              } else if (asset.type === 'audio' && autoPlace.track !== 'video') {
                const ac = buildAudioClipFromAsset(asset, audioCursor);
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
    (assetId: string, track: 'video' | 'audio', timeSec: number) => {
      const asset = assetsRef.current.find((a) => a.id === assetId);
      if (!asset) return;
      if (track === 'video' && asset.type !== 'image') {
        showToast('Audio files must be dropped onto the Audio track.');
        return;
      }
      if (track === 'audio' && asset.type !== 'audio') {
        showToast('Images must be dropped onto the Slides track.');
        return;
      }
      handleAddAssetToTimeline(asset, timeSec);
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
        id: generateId('vclip'),
        startTime: currentTime,
        duration: rightDur,
        titleOverlay: { ...clip.titleOverlay },
      };
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: prev.videoClips.flatMap((c) =>
          c.id === clip.id ? [{ ...c, duration: leftDur }, rightClip] : [c]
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
        id: generateId('vclip'),
        startTime: clip.startTime + clip.duration,
        titleOverlay: { ...clip.titleOverlay },
      };
      commitProjectChange((prev) => ({
        ...prev,
        videoClips: [...prev.videoClips, copy],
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
        const sorted = [...prev.videoClips].sort((a, b) => a.startTime - b.startTime);
        let cursor = 0;
        const packed = sorted.map((clip, index) => {
          const nextClip: VideoClip = {
            ...clip,
            startTime: Math.max(0, Math.round(cursor * 100) / 100),
            fadeInDuration:
              overlapSec > 0 && index > 0
                ? Math.max(clip.fadeInDuration, overlapSec)
                : clip.fadeInDuration,
            fadeOutDuration:
              overlapSec > 0 && index < sorted.length - 1
                ? Math.max(clip.fadeOutDuration, overlapSec)
                : clip.fadeOutDuration,
          };
          cursor += Math.max(0.5, clip.duration - overlapSec);
          return nextClip;
        });
        return { ...prev, videoClips: packed };
      });
      showToast(
        overlapSec > 0
          ? 'Applied 0.5s crossfade transitions across all slides.'
          : 'Aligned slides sequentially with no gaps.'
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
    void audioControllerRef.current.startFrom(
      startOffset,
      projectRef.current.audioClips,
      assetsRef.current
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
          onUpdateVideoClipFrame={(clipId, patch, commit) =>
            handleUpdateVideoClip(clipId, patch, commit)
          }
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
        onDropAssetAtTime={handleDropAssetAtTime}
        onDropFilesOnTrack={(files, track, timeSec) =>
          void handleImportFiles(files, { track, startTime: timeSec })
        }
        onSplitSelected={handleSplitSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onPackSlidesSequentially={handlePackSlidesSequentially}
      />

      {showExportModal && (
        <ExportModal
          project={project}
          assets={assets}
          imageCache={imageCacheRef.current}
          onClose={() => setShowExportModal(false)}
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
