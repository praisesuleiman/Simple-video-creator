import { useRef, useState } from 'react';
import {
  FileAudio,
  Image as ImageIcon,
  Layers,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MediaAsset } from '../types/editor';

interface MediaBinProps {
  assets: MediaAsset[];
  onImportFiles: (files: FileList | File[]) => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onDeleteAsset: (assetId: string) => void;
  onLoadSampleDeck: () => void;
  isImporting: boolean;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MediaBin({
  assets,
  onImportFiles,
  onAddAssetToTimeline,
  onDeleteAsset,
  onLoadSampleDeck,
  isImporting,
}: MediaBinProps) {
  const [filter, setFilter] = useState<'all' | 'image' | 'audio'>('all');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = assets.filter((a) => (filter === 'all' ? true : a.type === filter));

  return (
    <aside
      className="w-[268px] shrink-0 bg-[#121722] border-r border-[#232B3D] flex flex-col min-h-0"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onImportFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="p-4 border-b border-[#232B3D]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">Media Library</h2>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            {assets.length} {assets.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className={`w-full py-2.5 px-3 rounded-md border border-dashed text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            isDragOver
              ? 'border-[#3B82F6] bg-[#3B82F6]/10 text-[#F1F5F9]'
              : 'border-[#232B3D] bg-[#0B0E14] text-[#F1F5F9] hover:border-[#3B82F6]'
          }`}
        >
          <Upload className="w-3.5 h-3.5 text-[#3B82F6]" />
          {isImporting ? 'Importing media...' : 'Import or Drop Media'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,audio/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <div className="mt-3 grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-md border border-[#232B3D]">
          {(['all', 'image', 'audio'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`py-1 px-2 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                filter === tab
                  ? 'bg-[#1A2130] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="py-10 px-4 text-center border border-dashed border-[#232B3D] rounded-md bg-[#0B0E14]/50">
            <Layers className="w-6 h-6 text-[#94A3B8] mx-auto mb-2.5" />
            <p className="text-xs font-medium text-[#F1F5F9]">No media files yet</p>
            <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
              Drop PNG, JPG, WebP images or MP3, WAV audio files here. Everything stays offline on your device.
            </p>
            {assets.length === 0 && (
              <button
                type="button"
                onClick={onLoadSampleDeck}
                className="mt-4 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded-md transition-colors whitespace-nowrap"
              >
                Load Sample Deck
              </button>
            )}
          </div>
        ) : (
          filtered.map((asset) => (
            <div
              key={asset.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-slidereel-asset', asset.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className="group p-2 rounded-md bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6]/60 transition-colors cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2.5">
                {asset.type === 'image' ? (
                  <div className="w-12 h-9 rounded bg-[#0B0E14] border border-[#232B3D] overflow-hidden shrink-0 flex items-center justify-center">
                    <img
                      src={asset.objectUrl}
                      alt={asset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-9 rounded bg-[#0B0E14] border border-[#232B3D] shrink-0 flex items-center justify-center">
                    <FileAudio className="w-4 h-4 text-[#3B82F6]" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#F1F5F9] truncate">{asset.name}</p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#94A3B8] font-mono-tabular">
                    {asset.type === 'image' ? (
                      <>
                        <ImageIcon className="w-3 h-3 shrink-0" />
                        <span>
                          {asset.width ?? 0}×{asset.height ?? 0}
                        </span>
                      </>
                    ) : (
                      <span>Audio · {formatSec(asset.duration)}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-[#232B3D] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onAddAssetToTimeline(asset)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#F1F5F9] bg-[#121722] border border-[#232B3D] hover:border-[#3B82F6] rounded transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3 h-3 text-[#3B82F6]" />
                  Add to Timeline
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAsset(asset.id)}
                  title="Remove from library"
                  className="p-1 text-[#94A3B8] hover:text-red-400 rounded transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
