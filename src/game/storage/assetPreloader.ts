/**
 * Browser Cache API Asset Preloader & Offline-First Asset Fetcher
 * Storage bucket: caches.open('eldoria-assets-v1')
 *
 * Preloads all static game assets (BGM .mp3, SFX .wav, images, and active .glb models)
 * once per device with bounded concurrency (max 4 parallel streams) and accurate MB progress.
 * Subsequent visits resolve directly from local browser cache (< 0.3s, 0 network usage).
 */

import { getUseCustomKnightGLB } from '../3d/assetLoader';

export const ELDORIA_ASSET_CACHE_NAME = 'eldoria-assets-v1';
export const MAX_CONCURRENT_ASSET_DOWNLOADS = 4;

export type AssetCategory = 'bgm' | 'sfx' | 'image' | 'model';

export interface AssetManifestEntry {
  id: string;
  label: string;
  url: string;
  category: AssetCategory;
  estimatedBytes: number;
  optional?: boolean;
}

export interface AssetPreloadProgress {
  loadedBytes: number;
  totalBytes: number;
  loadedFiles: number;
  totalFiles: number;
  percent: number;
  fromCache: boolean;
  statusText: string;
  currentFile?: string;
}

export interface AssetPreloadResult {
  supported: boolean;
  allCached: boolean;
  downloadedCount: number;
  cachedCount: number;
  failedCount: number;
  totalFiles: number;
  totalBytes: number;
  durationMs: number;
}

export interface LocalAssetCacheStatus {
  supported: boolean;
  cachedCount: number;
  totalCount: number;
  cachedBytes: number;
  totalBytes: number;
  cachedMB: string;
  totalMB: string;
  allCached: boolean;
}

// Estimated static byte sizes by asset filename for instant progress denomination before headers resolve
const KNOWN_ASSET_BYTES: Record<string, number> = {
  'Basalt_and_Brimstone.mp3': 4090351,
  'The_Iron_Maw.mp3': 4328958,
  'The_Quiet_Archive.mp3': 3883055,
  'Titan_s_Heavy_Tread.mp3': 1523851,
  'Where_the_River_Bends.mp3': 1517213,
  'magic_beam.wav': 122880,
  'blink_magic.wav': 384078,
  'casting_spell.wav': 384078,
  'Magic_circle_casting.wav': 384078,
  'Meteor_Boom.wav': 576078,
  'meteor_fall.wav': 192078,
  '1c0c5afc-239a-45a4-b086-037637bd88af.png': 314398,
  'fantasy_character_lineup_1792297165456.jpg': 829475,
  'knight3D_test.glb': 84266332,
};

// Collect static audio, SFX, and image assets via Vite asset URL globbing
const STATIC_ASSET_URL_MODULES = import.meta.glob<string>(
  '../../assets/**/*.{mp3,wav,png,jpg,jpeg,webp}',
  { query: '?url', import: 'default', eager: true }
);

// Lazy glob for .glb models so multi-megabyte prototype models are only fetched when active/requested
const STATIC_GLB_LOADERS = import.meta.glob<string>('../../assets/**/*.glb', {
  query: '?url',
  import: 'default',
  eager: false,
});

const inMemoryObjectUrls = new Map<string, string>();
let activePreloadPromise: Promise<AssetPreloadResult> | null = null;

export function isCacheApiSupported(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'caches' in window &&
      typeof window.caches?.open === 'function'
    );
  } catch {
    return false;
  }
}

function dispatchAssetCacheChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('eldoria_asset_cache_changed'));
  } catch {
    // Ignore restricted window environments
  }
}

export function formatMB(bytes: number): string {
  const mb = Math.max(0, bytes) / (1024 * 1024);
  if (mb <= 0) return '0.0';
  return mb.toFixed(1);
}

function getBaseFilename(assetPath: string): string {
  const parts = assetPath.split('/');
  return parts[parts.length - 1] || assetPath;
}

function classifyAsset(path: string): { category: AssetCategory; label: string } {
  const lower = path.toLowerCase();
  const base = getBaseFilename(path);
  if (lower.endsWith('.mp3')) return { category: 'bgm', label: base };
  if (lower.endsWith('.wav')) return { category: 'sfx', label: base };
  if (lower.endsWith('.glb')) return { category: 'model', label: base };
  return { category: 'image', label: base };
}

function estimateAssetBytes(path: string, category: AssetCategory): number {
  const base = getBaseFilename(path);
  if (KNOWN_ASSET_BYTES[base]) return KNOWN_ASSET_BYTES[base];
  if (category === 'bgm') return 3000000;
  if (category === 'sfx') return 350000;
  if (category === 'model') return 5000000;
  return 500000;
}

/**
 * Builds the static asset manifest from all static media/model imports in src/assets/.
 */
export async function getAssetManifest(options?: {
  includeOptionalModels?: boolean;
}): Promise<AssetManifestEntry[]> {
  const entries: AssetManifestEntry[] = [];
  const seenUrls = new Set<string>();

  for (const [rawPath, resolvedUrl] of Object.entries(STATIC_ASSET_URL_MODULES)) {
    if (!resolvedUrl || seenUrls.has(resolvedUrl)) continue;
    seenUrls.add(resolvedUrl);
    const { category, label } = classifyAsset(rawPath);
    entries.push({
      id: rawPath,
      label,
      url: resolvedUrl,
      category,
      estimatedBytes: estimateAssetBytes(rawPath, category),
    });
  }

  const customKnightEnabled = getUseCustomKnightGLB();
  for (const [rawPath, loader] of Object.entries(STATIC_GLB_LOADERS)) {
    const isUnusedPrototypeKnight =
      rawPath.toLowerCase().includes('knight3d_test.glb') && !customKnightEnabled;
    if (isUnusedPrototypeKnight && !options?.includeOptionalModels) {
      continue;
    }
    try {
      const resolvedUrl = await loader();
      if (!resolvedUrl || seenUrls.has(resolvedUrl)) continue;
      seenUrls.add(resolvedUrl);
      entries.push({
        id: rawPath,
        label: getBaseFilename(rawPath),
        url: resolvedUrl,
        category: 'model',
        estimatedBytes: estimateAssetBytes(rawPath, 'model'),
        optional: isUnusedPrototypeKnight,
      });
    } catch {
      // Ignore unreachable lazy model descriptor
    }
  }

  return entries;
}

async function openAssetCache(): Promise<Cache | null> {
  if (!isCacheApiSupported()) return null;
  try {
    return await window.caches.open(ELDORIA_ASSET_CACHE_NAME);
  } catch {
    return null;
  }
}

async function getResponseByteSize(res: Response, fallbackBytes: number): Promise<number> {
  const lenHeader = res.headers.get('Content-Length') || res.headers.get('X-Eldoria-Byte-Length');
  if (lenHeader) {
    const parsed = Number(lenHeader);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  try {
    const clone = res.clone();
    const buf = await clone.arrayBuffer();
    if (buf.byteLength > 0) return buf.byteLength;
  } catch {
    // Fallback to static manifest size
  }
  return fallbackBytes;
}

/**
 * Resolves a fetch Request from `eldoria-assets-v1` Cache API first.
 * Falls back to network and stores a clone into Cache API when missing.
 */
export async function cachedFetchAsset(url: string, init?: RequestInit): Promise<Response> {
  const cache = await openAssetCache();
  if (cache) {
    try {
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        return cached;
      }
    } catch {
      // Fall through to network fetch
    }
  }

  const res = await fetch(url, init);
  if (cache && res.ok && res.status === 200 && !url.startsWith('data:') && !url.startsWith('blob:')) {
    try {
      await cache.put(url, res.clone());
      dispatchAssetCacheChanged();
    } catch {
      // Ignore quota / incognito Cache.put restrictions
    }
  }
  return res;
}

/**
 * Returns a fast local ObjectURL if the asset is stored in Cache API (or caches on demand),
 * eliminating repeat HTTP requests on <audio> playback.
 */
export async function getCachedAssetObjectUrl(url: string): Promise<string> {
  const existing = inMemoryObjectUrls.get(url);
  if (existing) return existing;

  const cache = await openAssetCache();
  if (!cache) return url;

  try {
    const match = await cache.match(url);
    if (!match || !match.ok) return url;
    const blob = await match.blob();
    if (blob.size <= 0) return url;
    const objUrl = URL.createObjectURL(blob);
    inMemoryObjectUrls.set(url, objUrl);
    return objUrl;
  } catch {
    return url;
  }
}

export function getImmediateCachedAssetUrl(url: string): string {
  return inMemoryObjectUrls.get(url) ?? url;
}

/**
 * Checks how many static assets are already saved locally in Cache API and total MB size.
 */
export async function getLocalAssetCacheStatus(options?: {
  includeOptionalModels?: boolean;
}): Promise<LocalAssetCacheStatus> {
  const manifest = await getAssetManifest(options);
  const totalCount = manifest.length;
  const fallbackTotalBytes = manifest.reduce((sum, item) => sum + item.estimatedBytes, 0);

  const cache = await openAssetCache();
  if (!cache) {
    return {
      supported: false,
      cachedCount: 0,
      totalCount,
      cachedBytes: 0,
      totalBytes: fallbackTotalBytes,
      cachedMB: '0.0',
      totalMB: formatMB(fallbackTotalBytes),
      allCached: false,
    };
  }

  let cachedCount = 0;
  let cachedBytes = 0;
  let totalBytes = 0;

  for (const entry of manifest) {
    try {
      const match = await cache.match(entry.url);
      if (match && match.ok) {
        const size = await getResponseByteSize(match, entry.estimatedBytes);
        cachedCount++;
        cachedBytes += size;
        totalBytes += size;
      } else {
        totalBytes += entry.estimatedBytes;
      }
    } catch {
      totalBytes += entry.estimatedBytes;
    }
  }

  return {
    supported: true,
    cachedCount,
    totalCount,
    cachedBytes,
    totalBytes,
    cachedMB: formatMB(cachedBytes),
    totalMB: formatMB(totalBytes),
    allCached: totalCount > 0 && cachedCount >= totalCount,
  };
}

/**
 * Downloads & caches missing static game assets in `caches.open('eldoria-assets-v1')`
 * with max 4 concurrent downloads and live byte/percent progress reporting.
 */
export async function preloadAllGameAssets(options?: {
  forceRedownload?: boolean;
  includeOptionalModels?: boolean;
  onProgress?: (progress: AssetPreloadProgress) => void;
}): Promise<AssetPreloadResult> {
  if (activePreloadPromise && !options?.forceRedownload) {
    return activePreloadPromise;
  }

  const run = async (): Promise<AssetPreloadResult> => {
    const startMs = performance.now();
    const manifest = await getAssetManifest({
      includeOptionalModels: options?.includeOptionalModels,
    });
    const totalFiles = manifest.length;

    if (totalFiles === 0 || !isCacheApiSupported()) {
      const result: AssetPreloadResult = {
        supported: isCacheApiSupported(),
        allCached: false,
        downloadedCount: 0,
        cachedCount: 0,
        failedCount: 0,
        totalFiles,
        totalBytes: 0,
        durationMs: performance.now() - startMs,
      };
      options?.onProgress?.({
        loadedBytes: 0,
        totalBytes: 0,
        loadedFiles: totalFiles,
        totalFiles,
        percent: 100,
        fromCache: true,
        statusText: 'Memuat aset game...',
      });
      return result;
    }

    const cache = await openAssetCache();
    if (!cache) {
      return {
        supported: false,
        allCached: false,
        downloadedCount: 0,
        cachedCount: 0,
        failedCount: 0,
        totalFiles,
        totalBytes: 0,
        durationMs: performance.now() - startMs,
      };
    }

    if (options?.forceRedownload) {
      try {
        await window.caches.delete(ELDORIA_ASSET_CACHE_NAME);
      } catch {
        // Ignore deletion error
      }
    }

    const activeCache = await openAssetCache();
    if (!activeCache) {
      return {
        supported: false,
        allCached: false,
        downloadedCount: 0,
        cachedCount: 0,
        failedCount: 0,
        totalFiles,
        totalBytes: 0,
        durationMs: performance.now() - startMs,
      };
    }

    const perFileTotal = new Map<string, number>();
    const perFileLoaded = new Map<string, number>();
    const missingEntries: AssetManifestEntry[] = [];
    let cachedCount = 0;

    // 1. Inspect existing local Cache API entries
    for (const entry of manifest) {
      perFileTotal.set(entry.url, entry.estimatedBytes);
      perFileLoaded.set(entry.url, 0);

      if (!options?.forceRedownload) {
        try {
          const hit = await activeCache.match(entry.url);
          if (hit && hit.ok) {
            const actualBytes = await getResponseByteSize(hit, entry.estimatedBytes);
            perFileTotal.set(entry.url, actualBytes);
            perFileLoaded.set(entry.url, actualBytes);
            cachedCount++;
            continue;
          }
        } catch {
          // Treat as cache miss
        }
      }
      missingEntries.push(entry);
    }

    const computeTotals = () => {
      let totalBytes = 0;
      let loadedBytes = 0;
      for (const entry of manifest) {
        const t = perFileTotal.get(entry.url) || entry.estimatedBytes;
        const l = Math.min(t, perFileLoaded.get(entry.url) || 0);
        totalBytes += t;
        loadedBytes += l;
      }
      const percent = totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 100;
      return { totalBytes, loadedBytes, percent };
    };

    // Fast path: 100% cache hit -> return immediately (< 0.3s, 0% network usage)
    if (missingEntries.length === 0) {
      const { totalBytes, loadedBytes } = computeTotals();
      options?.onProgress?.({
        loadedBytes,
        totalBytes,
        loadedFiles: totalFiles,
        totalFiles,
        percent: 100,
        fromCache: true,
        statusText: `⚡ Data Lokal Terverifikasi (${formatMB(totalBytes)} MB) — Memuat Instan dari Cache`,
      });
      return {
        supported: true,
        allCached: true,
        downloadedCount: 0,
        cachedCount,
        failedCount: 0,
        totalFiles,
        totalBytes,
        durationMs: performance.now() - startMs,
      };
    }

    // Emit initial progress snapshot
    let completedFiles = cachedCount;
    let downloadedCount = 0;
    let failedCount = 0;
    let lastEmitMs = 0;

    const emitProgress = (currentFile?: string, force = false) => {
      const now = performance.now();
      if (!force && now - lastEmitMs < 60) return;
      lastEmitMs = now;
      const { totalBytes, loadedBytes, percent } = computeTotals();
      options?.onProgress?.({
        loadedBytes,
        totalBytes,
        loadedFiles: completedFiles,
        totalFiles,
        percent,
        fromCache: false,
        currentFile,
        statusText: `📦 Mengunduh Data Game... ${formatMB(loadedBytes)} MB / ${formatMB(totalBytes)} MB (${percent}%) — Hanya 1x di perangkat ini`,
      });
    };

    emitProgress(missingEntries[0]?.label, true);

    // 2. Download missing assets with strict max concurrency = 4
    let queueIndex = 0;
    const downloadWorker = async () => {
      while (true) {
        const idx = queueIndex++;
        if (idx >= missingEntries.length) break;
        const entry = missingEntries[idx];

        try {
          const response = await fetch(entry.url);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const contentLength = Number(response.headers.get('Content-Length') || 0);
          if (contentLength > 0) {
            perFileTotal.set(entry.url, contentLength);
          }

          let cachedResponse: Response;
          if (response.body && typeof response.body.getReader === 'function') {
            const reader = response.body.getReader();
            const chunks: Uint8Array[] = [];
            let fileLoaded = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                fileLoaded += value.byteLength;
                perFileLoaded.set(entry.url, fileLoaded);
                if (fileLoaded > (perFileTotal.get(entry.url) || 0)) {
                  perFileTotal.set(entry.url, fileLoaded);
                }
                emitProgress(entry.label);
              }
            }
            const contentType =
              response.headers.get('Content-Type') || 'application/octet-stream';
            const blobParts: BlobPart[] = chunks.map(
              (chunk) => new Uint8Array(chunk)
            );
            const blob = new Blob(blobParts, { type: contentType });
            perFileTotal.set(entry.url, blob.size || fileLoaded || entry.estimatedBytes);
            perFileLoaded.set(entry.url, blob.size || fileLoaded || entry.estimatedBytes);

            const headers = new Headers(response.headers);
            if (!headers.has('Content-Length') && blob.size > 0) {
              headers.set('Content-Length', String(blob.size));
            }
            headers.set('X-Eldoria-Byte-Length', String(blob.size || fileLoaded));
            cachedResponse = new Response(blob, {
              status: 200,
              statusText: 'OK',
              headers,
            });
          } else {
            const blob = await response.blob();
            perFileTotal.set(entry.url, blob.size || entry.estimatedBytes);
            perFileLoaded.set(entry.url, blob.size || entry.estimatedBytes);
            const headers = new Headers(response.headers);
            headers.set('X-Eldoria-Byte-Length', String(blob.size));
            cachedResponse = new Response(blob, {
              status: 200,
              statusText: 'OK',
              headers,
            });
          }

          if (!entry.url.startsWith('data:') && !entry.url.startsWith('blob:')) {
            try {
              await activeCache.put(entry.url, cachedResponse);
            } catch (putErr) {
              console.warn(`[AssetPreloader] Gagal menyimpan ${entry.label} ke Cache API:`, putErr);
            }
          }
          downloadedCount++;
        } catch (err) {
          failedCount++;
          // Advance estimated progress cleanly so bar does not get stuck if offline/blocked
          perFileLoaded.set(entry.url, perFileTotal.get(entry.url) || entry.estimatedBytes);
          console.warn(`[AssetPreloader] Gagal mengunduh ${entry.label}:`, err);
        } finally {
          completedFiles++;
          emitProgress(entry.label, true);
        }
      }
    };

    const workerCount = Math.min(MAX_CONCURRENT_ASSET_DOWNLOADS, missingEntries.length);
    await Promise.all(Array.from({ length: workerCount }, () => downloadWorker()));

    const { totalBytes, loadedBytes } = computeTotals();
    dispatchAssetCacheChanged();

    options?.onProgress?.({
      loadedBytes,
      totalBytes,
      loadedFiles: totalFiles,
      totalFiles,
      percent: 100,
      fromCache: false,
      statusText: `✅ Data Game Tersimpan Lokal (${formatMB(totalBytes)} MB) — Siap Dimainkan!`,
    });

    return {
      supported: true,
      allCached: failedCount === 0,
      downloadedCount,
      cachedCount,
      failedCount,
      totalFiles,
      totalBytes,
      durationMs: performance.now() - startMs,
    };
  };

  activePreloadPromise = run().finally(() => {
    activePreloadPromise = null;
  });
  return activePreloadPromise;
}

/**
 * Deletes the `eldoria-assets-v1` browser Cache API store and frees ObjectURLs.
 */
export async function clearLocalAssetCache(): Promise<void> {
  for (const objUrl of inMemoryObjectUrls.values()) {
    try {
      URL.revokeObjectURL(objUrl);
    } catch {
      // Ignore revoke error
    }
  }
  inMemoryObjectUrls.clear();

  if (isCacheApiSupported()) {
    try {
      await window.caches.delete(ELDORIA_ASSET_CACHE_NAME);
    } catch (err) {
      console.warn('[AssetPreloader] Gagal menghapus Cache API lokal:', err);
    }
  }
  dispatchAssetCacheChanged();
}
