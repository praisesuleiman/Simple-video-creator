import { useRef } from 'react';
import {
  BookOpen,
  Download,
  FolderOpen,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  WifiOff,
} from 'lucide-react';
import { ASPECT_PRESETS } from '../types/editor';
import type { AspectRatioPreset } from '../types/editor';
import { PWAInstallButton, useOnlineStatus } from '../hooks/usePWAInstall';

interface TopBarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  aspectPreset: AspectRatioPreset;
  onChangeAspectPreset: (preset: AspectRatioPreset) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProjectFile: () => void;
  onOpenAiGuide: () => void;
  onOpenProjectFile: (file: File) => void;
  onResetWorkspace: () => void;
  onOpenExport: () => void;
  saveStatusText: string;
}

export function TopBar({
  projectName,
  onRenameProject,
  aspectPreset,
  onChangeAspectPreset,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveProjectFile,
  onOpenAiGuide,
  onOpenProjectFile,
  onResetWorkspace,
  onOpenExport,
  saveStatusText,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isOnline = useOnlineStatus();

  return (
    <header className="h-14 px-5 bg-[#121722] border-b border-[#232B3D] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Brand Wordmark */}
      <div className="flex items-center shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0">
          SlideReel Studio
        </span>
      </div>

      {/* Zone 2: Studio Controls & Local File Actions */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
        <input
          type="text"
          value={projectName}
          onChange={(e) => onRenameProject(e.target.value)}
          aria-label="Project title"
          className="w-44 px-2.5 py-1.5 text-xs font-medium bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6] transition-colors truncate"
        />

        <select
          value={aspectPreset}
          onChange={(e) => onChangeAspectPreset(e.target.value as AspectRatioPreset)}
          aria-label="Video frame aspect ratio"
          className="px-2.5 py-1.5 text-xs font-medium bg-[#1A2130] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6] cursor-pointer whitespace-nowrap shrink-0"
        >
          {Object.values(ASPECT_PRESETS).map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>

        <div className="h-4 w-px bg-[#232B3D] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="h-4 w-px bg-[#232B3D] shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={onSaveProjectFile}
          title="Save portable offline project file (.slidereel)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          Save Project
        </button>

        <button
          type="button"
          onClick={onOpenAiGuide}
          title="Download or copy Markdown instructions teaching AI chats how to edit .slidereel files"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          AI Guide
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Open saved .slidereel project file"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Open
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".slidereel,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onOpenProjectFile(file);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={onResetWorkspace}
          title="Clear current workspace"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New
        </button>

        <span className="text-xs text-[#94A3B8] whitespace-nowrap shrink-0 hidden xl:inline">
          {saveStatusText}
        </span>

        {!isOnline && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap shrink-0">
            <WifiOff className="w-3.5 h-3.5" />
            Offline
          </span>
        )}

        <PWAInstallButton />
      </div>

      {/* Zone 3: Primary CTA */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Video
        </button>
      </div>
    </header>
  );
}
