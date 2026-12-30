import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download, X } from 'lucide-react';
import {
  buildAiGuideMarkdown,
  getAiGuideFilename,
  isProjectPopulated,
} from '../engine/aiGuideGenerator';
import type { MediaAsset, ProjectState } from '../types/editor';

interface AiGuideModalProps {
  project: ProjectState;
  assets: MediaAsset[];
  onClose: () => void;
  onDownloaded: (filename: string) => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to hidden textarea fallback for restricted iframe contexts
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function AiGuideModal({
  project,
  assets,
  onClose,
  onDownloaded,
}: AiGuideModalProps) {
  const hasProjectData = isProjectPopulated(project, assets);
  const [includeProject, setIncludeProject] = useState<boolean>(hasProjectData);
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(
    () => buildAiGuideMarkdown({ includeProject, project, assets }),
    [includeProject, project, assets]
  );

  const filename = useMemo(
    () => getAiGuideFilename(includeProject, project.name),
    [includeProject, project.name]
  );

  const sizeKb = useMemo(
    () => (new Blob([markdown], { type: 'text/markdown' }).size / 1024).toFixed(1),
    [markdown]
  );

  const lineCount = useMemo(() => markdown.split('\n').length, [markdown]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const handleCopy = async () => {
    const ok = await copyTextSafe(markdown);
    if (ok) {
      setCopied(true);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onDownloaded(filename);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-guide-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-lg bg-[#121722] border border-[#232B3D] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#232B3D] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="ai-guide-modal-title"
              className="font-display text-sm font-semibold text-[#F1F5F9] inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-[#3B82F6] shrink-0" />
              AI Guide (.md)
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
              Download or copy this instruction file and attach it alongside your <span className="font-mono-tabular text-[#F1F5F9]">.slidereel</span> file (or image and audio files) in any AI chat to teach it how to read, create, and edit projects.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI guide"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scope Toggle & Quiet File Metadata */}
        <div className="px-5 py-3 border-b border-[#232B3D] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#0B0E14] rounded-md border border-[#232B3D]">
            <button
              type="button"
              onClick={() => setIncludeProject(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                !includeProject
                  ? 'bg-[#1A2130] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Reusable Guide
            </button>
            <button
              type="button"
              onClick={() => setIncludeProject(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                includeProject
                  ? 'bg-[#1A2130] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              With Current Project
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8] font-mono-tabular">
            <span className="truncate max-w-[200px] text-[#F1F5F9]">{filename}</span>
            <span aria-hidden="true">·</span>
            <span>{sizeKb} KB</span>
            <span aria-hidden="true">·</span>
            <span>{lineCount} lines</span>
          </div>
        </div>

        {/* Live Monospace Preview */}
        <div className="flex-1 min-h-0 p-5 overflow-hidden flex flex-col">
          <pre className="flex-1 min-h-0 overflow-auto p-4 rounded-md bg-[#0B0E14] border border-[#232B3D] text-[11px] leading-relaxed font-mono-tabular text-[#CBD5E1] whitespace-pre-wrap break-words">
            {markdown}
          </pre>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#232B3D] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#94A3B8]">
            {includeProject
              ? `${assets.length} media asset${assets.length === 1 ? '' : 's'} summarized (base64 omitted)`
              : 'Generic blueprint for any SlideReel project'}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded-md transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Guide
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download .md
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
