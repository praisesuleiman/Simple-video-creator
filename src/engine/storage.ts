import type { MediaAsset, ProjectState, StoredAssetMeta } from '../types/editor';

const DB_NAME = 'slidereel-offline-db';
const DB_VERSION = 1;
const STORE_PROJECT = 'projects';
const STORE_MEDIA = 'mediaBlobs';
const PROJECT_KEY = 'active-project';

interface StoredWorkspaceRecord {
  key: string;
  project: ProjectState;
  assets: StoredAssetMeta[];
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROJECT)) {
        db.createObjectStore(STORE_PROJECT, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).put({ id, blob });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getMediaBlob(id: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const req = tx.objectStore(STORE_MEDIA).get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result ? (req.result.blob as Blob) : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteMediaBlob(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, 'readwrite');
    tx.objectStore(STORE_MEDIA).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function saveWorkspaceToIndexedDB(
  project: ProjectState,
  assets: MediaAsset[]
): Promise<void> {
  const db = await openDatabase();
  const assetMeta: StoredAssetMeta[] = assets.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    mimeType: a.mimeType,
    size: a.size,
    duration: a.duration,
    width: a.width,
    height: a.height,
    waveformPeaks: a.waveformPeaks,
  }));

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECT, 'readwrite');
    const record: StoredWorkspaceRecord = {
      key: PROJECT_KEY,
      project,
      assets: assetMeta,
    };
    tx.objectStore(STORE_PROJECT).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadWorkspaceFromIndexedDB(): Promise<{
  project: ProjectState;
  assets: MediaAsset[];
} | null> {
  const db = await openDatabase();
  const record = await new Promise<StoredWorkspaceRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECT, 'readonly');
    const req = tx.objectStore(STORE_PROJECT).get(PROJECT_KEY);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredWorkspaceRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });

  if (!record) return null;

  const restoredAssets: MediaAsset[] = [];
  for (const meta of record.assets) {
    const blob = await getMediaBlob(meta.id);
    if (blob) {
      restoredAssets.push({
        ...meta,
        objectUrl: URL.createObjectURL(blob),
      });
    }
  }

  return {
    project: record.project,
    assets: restoredAssets,
  };
}

export async function clearIndexedDBWorkspace(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECT, STORE_MEDIA], 'readwrite');
    tx.objectStore(STORE_PROJECT).clear();
    tx.objectStore(STORE_MEDIA).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export interface PortableProjectBundle {
  version: 1;
  project: ProjectState;
  assets: (StoredAssetMeta & { dataUrl: string })[];
}

export async function buildPortableProjectBundle(
  project: ProjectState,
  assets: MediaAsset[]
): Promise<PortableProjectBundle> {
  const packedAssets: (StoredAssetMeta & { dataUrl: string })[] = [];
  for (const asset of assets) {
    let blob = await getMediaBlob(asset.id);
    if (!blob) {
      const res = await fetch(asset.objectUrl);
      blob = await res.blob();
    }
    const dataUrl = await blobToBase64(blob);
    packedAssets.push({
      id: asset.id,
      name: asset.name,
      type: asset.type,
      mimeType: asset.mimeType,
      size: asset.size,
      duration: asset.duration,
      width: asset.width,
      height: asset.height,
      waveformPeaks: asset.waveformPeaks,
      dataUrl,
    });
  }
  return {
    version: 1,
    project,
    assets: packedAssets,
  };
}

export async function restorePortableProjectBundle(
  bundle: PortableProjectBundle
): Promise<{ project: ProjectState; assets: MediaAsset[] }> {
  const restoredAssets: MediaAsset[] = [];
  for (const item of bundle.assets) {
    const blob = await dataUrlToBlob(item.dataUrl);
    await saveMediaBlob(item.id, blob);
    const { dataUrl: _unused, ...meta } = item;
    restoredAssets.push({
      ...meta,
      objectUrl: URL.createObjectURL(blob),
    });
  }
  await saveWorkspaceToIndexedDB(bundle.project, restoredAssets);
  return {
    project: bundle.project,
    assets: restoredAssets,
  };
}
