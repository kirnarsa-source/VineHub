import type {VineVideo} from '../types/video';

const DB_NAME = 'vinehub_local_media_v1';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

interface StoredLocalVideo {
  video: VineVideo;
  blob: Blob;
  thumbnailDataUrl: string;
}

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {keyPath: 'video.id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalUploadedVideo(
  video: VineVideo,
  blob: Blob,
  thumbnailDataUrl: string,
): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({video, blob, thumbnailDataUrl} satisfies StoredLocalVideo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllLocalUploadedVideos(): Promise<VineVideo[]> {
  try {
    const db = await openMediaDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as StoredLocalVideo[];
        const videos = rows
          .map((row) => ({
            ...row.video,
            thumbnailUrl: row.thumbnailDataUrl || row.video.thumbnailUrl,
          }))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        resolve(videos);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getLocalVideoBlobUrl(videoId: string): Promise<string | null> {
  try {
    const db = await openMediaDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(videoId);
      req.onsuccess = () => {
        const row = req.result as StoredLocalVideo | undefined;
        if (!row?.blob) {
          resolve(null);
          return;
        }
        resolve(URL.createObjectURL(row.blob));
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getLocalVideoBlob(videoId: string): Promise<Blob | null> {
  try {
    const db = await openMediaDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(videoId);
      req.onsuccess = () => {
        const row = req.result as StoredLocalVideo | undefined;
        resolve(row?.blob || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteLocalUploadedVideo(videoId: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(videoId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function extractVideoMetadata(
  file: File,
): Promise<{duration: string; isVertical: boolean; thumbnailDataUrl: string}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    const fallback = () => {
      cleanup();
      resolve({duration: '0:30', isVertical: true, thumbnailDataUrl: ''});
    };

    video.onloadedmetadata = () => {
      const totalSec = Math.max(1, Math.round(video.duration || 0));
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      const duration = `${mins}:${String(secs).padStart(2, '0')}`;
      const isVertical = video.videoHeight > video.videoWidth || totalSec <= 75;
      video.currentTime = Math.min(1, video.duration / 2 || 0.2);

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          const maxSide = 480;
          const ratio = Math.min(
            maxSide / Math.max(video.videoWidth, 1),
            maxSide / Math.max(video.videoHeight, 1),
            1,
          );
          canvas.width = Math.max(160, Math.round(video.videoWidth * ratio));
          canvas.height = Math.max(160, Math.round(video.videoHeight * ratio));
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
          const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          cleanup();
          resolve({duration, isVertical, thumbnailDataUrl});
        } catch {
          cleanup();
          resolve({duration, isVertical, thumbnailDataUrl: ''});
        }
      };

      setTimeout(() => {
        cleanup();
        resolve({duration, isVertical, thumbnailDataUrl: ''});
      }, 2500);
    };

    video.onerror = fallback;
  });
}
