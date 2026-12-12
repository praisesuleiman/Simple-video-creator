import { useRef, useState } from 'react';
import { CheckCircle2, Download, Film, X } from 'lucide-react';
import { ASPECT_PRESETS } from '../types/editor';
import type { MediaAsset, ProjectState } from '../types/editor';
import { getContentEndTime } from '../engine/canvasRenderer';
import { detectSupportedMimeType, exportTimelineVideo } from '../engine/audioEngine';
import { formatTimecode } from './StagePreview';

interface ExportModalProps {
  project: ProjectState;
  assets: MediaAsset[];
  imageCache: Map<string, HTMLImageElement>;
  onClose: () => void;
}

export function ExportModal({ project, assets, imageCache, onClose }: ExportModalProps) {
  const [fps, setFps] = useState<30 | 60>(30);
  const [preferredFormat, setPreferredFormat] = useState<'auto' | 'mp4' | 'webm'>('auto');
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [renderedSec, setRenderedSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [downloadResult, setDownloadResult] = useState<{
    url: string;
    filename: string;
    sizeMb: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const preset = ASPECT_PRESETS[project.aspectPreset];
  const totalSec = getContentEndTime(project);
  const detected = detectSupportedMimeType(preferredFormat);

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleStartExport = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('rendering');
    setProgress(0);
    setRenderedSec(0);
    setErrorMessage('');

    try {
      const result = await exportTimelineVideo(project, assets, imageCache, {
        fps,
        preferredFormat,
        signal: controller.signal,
        onProgress: (pct, curSec) => {
          setProgress(pct);
          setRenderedSec(curSec);
        },
      });

      const safeName = (project.name || 'presentation')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-|-$/g, '');
      const filename = `${safeName || 'presentation'}.${result.extension}`;
      const url = URL.createObjectURL(result.blob);
      const sizeMb = (result.blob.size / (1024 * 1024)).toFixed(2);

      setDownloadResult({ url, filename, sizeMb });
      setStatus('done');
      triggerDownload(url, filename);
    } catch (err) {
      if (controller.signal.aborted) {
        setStatus('idle');
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to render video.');
        setStatus('error');
      }
    }
  };

  const handleCancel = () => {
    if (status === 'rendering' && abortRef.current) {
      abortRef.current.abort();
      return;
    }
    if (downloadResult) {
      URL.revokeObjectURL(downloadResult.url);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-lg bg-[#121722] border border-[#232B3D] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232B3D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#3B82F6]" />
            <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">Export Presentation Video</h2>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1 text-[#94A3B8] hover:text-[#F1F5F9] rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 p-3 rounded-md bg-[#0B0E14] border border-[#232B3D] text-xs">
            <div>
              <span className="block text-[#94A3B8]">Resolution</span>
              <span className="font-mono-tabular font-medium text-[#F1F5F9]">
                {preset.width}×{preset.height}
              </span>
            </div>
            <div>
              <span className="block text-[#94A3B8]">Duration</span>
              <span className="font-mono-tabular font-medium text-[#F1F5F9]">
                {formatTimecode(totalSec)}
              </span>
            </div>
            <div>
              <span className="block text-[#94A3B8]">Slides / Audio</span>
              <span className="font-mono-tabular font-medium text-[#F1F5F9]">
                {project.videoClips.length} / {project.audioClips.length}
              </span>
            </div>
          </div>

          {status === 'idle' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">Frame Rate</label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 30 | 60)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value={30}>30 fps (Standard)</option>
                    <option value={60}>60 fps (Smooth Motion)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1.5">Format</label>
                  <select
                    value={preferredFormat}
                    onChange={(e) => setPreferredFormat(e.target.value as 'auto' | 'mp4' | 'webm')}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="auto">Auto ({detected.extension.toUpperCase()})</option>
                    <option value="mp4">MP4 (if browser supported)</option>
                    <option value="webm">WebM (VP9/Opus)</option>
                  </select>
                </div>
              </div>

              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Video renders locally in real time using your browser&apos;s graphics and audio engine ({detected.mimeType}). Keep this tab active until export completes.
              </p>
            </>
          )}

          {status === 'rendering' && (
            <div className="space-y-3 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#F1F5F9] font-medium">Rendering frames offline...</span>
                <span className="font-mono-tabular text-[#3B82F6]">{progress}%</span>
              </div>
              <div className="w-full h-2 bg-[#0B0E14] rounded-full overflow-hidden border border-[#232B3D]">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-[#3B82F6] transition-all duration-150"
                />
              </div>
              <p className="text-xs font-mono-tabular text-[#94A3B8]">
                {formatTimecode(renderedSec)} / {formatTimecode(totalSec)}
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="p-3 rounded-md bg-red-500/10 border border-red-500/40 text-xs text-red-200">
              {errorMessage}
            </div>
          )}

          {status === 'done' && downloadResult && (
            <div className="p-4 rounded-md bg-emerald-500/10 border border-emerald-500/35 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                Export Complete ({downloadResult.sizeMb} MB)
              </div>
              <p className="text-xs text-[#94A3B8] truncate">{downloadResult.filename}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#232B3D] bg-[#0B0E14]/50 flex items-center justify-end gap-2">
          {status === 'done' && downloadResult ? (
            <>
              <button
                type="button"
                onClick={() => triggerDownload(downloadResult.url, downloadResult.filename)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Again
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-3.5 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded-md"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCancel}
                className="px-3.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded-md transition-colors"
              >
                {status === 'rendering' ? 'Cancel Export' : 'Cancel'}
              </button>
              {status !== 'rendering' && (
                <button
                  type="button"
                  disabled={totalSec <= 0.1}
                  onClick={() => void handleStartExport()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Start Export
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
