import { useRef, useState } from 'react';
import {
  FileAudio,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [isExpandedOpen, setIsExpandedOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = assets.filter((a) => (filter === 'all' ? true : a.type === filter));
  const modalFiltered = filtered.filter((a) =>
    searchQuery.trim() ? a.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) : true
  );

  return (
    <>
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
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-xs text-[#94A3B8]">
                {assets.length} {assets.length === 1 ? 'item' : 'items'}
              </span>
              <button
                type="button"
                onClick={() => setIsExpandedOpen(true)}
                title="Open larger media library window"
                className="p-1 text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1A2130] rounded border border-transparent hover:border-[#232B3D] transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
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

      {/* Expanded Media Library Pop-up */}
      {isExpandedOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6"
          onClick={() => setIsExpandedOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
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
            className="w-full max-w-5xl h-[82vh] bg-[#121722] border border-[#232B3D] rounded-lg flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#232B3D] flex flex-wrap items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                  Media Library
                </h2>
                <span className="font-mono-tabular text-xs text-[#94A3B8]">
                  {modalFiltered.length} of {assets.length} files
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by filename..."
                    className="w-52 pl-8 pr-3 py-1.5 text-xs bg-[#0B0E14] text-[#F1F5F9] border border-[#232B3D] rounded-md focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0E14] rounded-md border border-[#232B3D]">
                  {(['all', 'image', 'audio'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`py-1 px-2.5 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                        filter === tab
                          ? 'bg-[#1A2130] text-[#F1F5F9]'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isImporting ? 'Importing...' : 'Import Media'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsExpandedOpen(false)}
                  title="Close window"
                  className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] rounded-md transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 bg-[#0B0E14]/50">
              {modalFiltered.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-[#232B3D] rounded-lg p-8">
                  <Layers className="w-8 h-8 text-[#94A3B8] mb-3" />
                  <p className="text-sm font-medium text-[#F1F5F9]">
                    {assets.length === 0 ? 'No media imported yet' : 'No files match your filter'}
                  </p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Drop image or audio files anywhere in this window to add them offline.
                  </p>
                  {assets.length === 0 && (
                    <button
                      type="button"
                      onClick={onLoadSampleDeck}
                      className="mt-4 px-4 py-2 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded-md transition-colors"
                    >
                      Load Sample Deck
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {modalFiltered.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded-md bg-[#121722] border border-[#232B3D] hover:border-[#3B82F6]/60 overflow-hidden flex flex-col transition-colors"
                    >
                      {asset.type === 'image' ? (
                        <div className="aspect-video bg-[#0B0E14] border-b border-[#232B3D] overflow-hidden">
                          <img
                            src={asset.objectUrl}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="aspect-video bg-[#0B0E14] border-b border-[#232B3D] p-4 flex flex-col items-center justify-center gap-2">
                          <FileAudio className="w-6 h-6 text-emerald-400" />
                          {asset.waveformPeaks && asset.waveformPeaks.length > 0 && (
                            <div className="w-full h-10 flex items-center gap-px opacity-75">
                              {asset.waveformPeaks.slice(0, 48).map((peak, i) => (
                                <div
                                  key={i}
                                  style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                                  className="flex-1 bg-emerald-400 rounded-xs"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="p-3 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#F1F5F9] truncate" title={asset.name}>
                            {asset.name}
                          </p>
                          <p className="mt-1 text-[11px] font-mono-tabular text-[#94A3B8]">
                            {asset.type === 'image'
                              ? `${asset.width ?? 0}×${asset.height ?? 0} · ${formatBytes(asset.size)}`
                              : `${formatSec(asset.duration)} · ${formatBytes(asset.size)}`}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#232B3D]">
                          <button
                            type="button"
                            onClick={() => onAddAssetToTimeline(asset)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#1A2130] border border-[#232B3D] hover:border-[#3B82F6] rounded transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#3B82F6]" />
                            Add to Timeline
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAsset(asset.id)}
                            title="Remove from library"
                            className="p-1.5 text-[#94A3B8] hover:text-red-400 bg-[#1A2130] border border-[#232B3D] rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
