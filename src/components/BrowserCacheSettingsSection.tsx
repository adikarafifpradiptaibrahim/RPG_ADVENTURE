import React, { useState, useEffect, useCallback } from 'react';
import { HardDrive, Zap, Trash2, Download, RefreshCw, PackageCheck } from 'lucide-react';
import { soundManager } from '../game/audio';
import {
  isWorldCacheEnabled,
  setWorldCacheEnabled,
  clearWorldCache,
  getWorldCacheInfo,
  hasActiveWorldSnapshot,
  captureAndSaveActiveWorldCache,
  WorldCacheInfo,
} from '../game/storage/worldCacheManager';
import {
  getLocalAssetCacheStatus,
  preloadAllGameAssets,
  clearLocalAssetCache,
  LocalAssetCacheStatus,
  AssetPreloadProgress,
} from '../game/storage/assetPreloader';

interface BrowserCacheSettingsSectionProps {
  isOpen?: boolean;
}

export const BrowserCacheSettingsSection: React.FC<BrowserCacheSettingsSectionProps> = ({
  isOpen = true,
}) => {
  const [cacheEnabled, setCacheEnabled] = useState<boolean>(() => isWorldCacheEnabled());
  const [cacheInfo, setCacheInfo] = useState<WorldCacheInfo>({
    exists: false,
    sizeMB: '0',
    savedAt: null,
    moduleCount: 0,
  });
  const [assetStatus, setAssetStatus] = useState<LocalAssetCacheStatus>({
    supported: true,
    cachedCount: 0,
    totalCount: 0,
    cachedBytes: 0,
    totalBytes: 0,
    cachedMB: '0.0',
    totalMB: '0.0',
    allCached: false,
  });
  const [assetProgress, setAssetProgress] = useState<AssetPreloadProgress | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    setCacheEnabled(isWorldCacheEnabled());
    const [info, assets] = await Promise.all([
      getWorldCacheInfo(),
      getLocalAssetCacheStatus(),
    ]);
    setCacheInfo(info);
    setAssetStatus(assets);
  }, []);

  useEffect(() => {
    if (isOpen) {
      void refreshStatus();
    }
  }, [isOpen, refreshStatus]);

  useEffect(() => {
    const onCacheChange = () => {
      void refreshStatus();
    };
    window.addEventListener('eldoria_world_cache_changed', onCacheChange);
    window.addEventListener('eldoria_world_cache_saved', onCacheChange);
    window.addEventListener('eldoria_asset_cache_changed', onCacheChange);
    return () => {
      window.removeEventListener('eldoria_world_cache_changed', onCacheChange);
      window.removeEventListener('eldoria_world_cache_saved', onCacheChange);
      window.removeEventListener('eldoria_asset_cache_changed', onCacheChange);
    };
  }, [refreshStatus]);

  const handleToggleCache = async () => {
    if (isBusy) return;
    setIsBusy(true);
    soundManager.playMenuClick();
    const next = !cacheEnabled;
    setCacheEnabled(next);
    await setWorldCacheEnabled(next);

    if (!next) {
      await refreshStatus();
      setIsBusy(false);
      setStatusFeedback('Cache biner dunia dinonaktifkan & penyimpanan IndexedDB dibersihkan.');
      setTimeout(() => setStatusFeedback(null), 2600);
      return;
    }

    if (hasActiveWorldSnapshot()) {
      setStatusFeedback('Memanggang data biner dunia & tekstur PBR ke IndexedDB...');
      const res = await captureAndSaveActiveWorldCache();
      await refreshStatus();
      setIsBusy(false);
      if (res.saved) {
        setStatusFeedback(
          `Tersimpan (~${res.sizeMB} MB biner) — Loading berikutnya melewati loop kalkulasi!`
        );
      } else {
        setStatusFeedback(
          'Cache diaktifkan — penyimpanan browser dibatasi (mode privat/kuota).'
        );
      }
      setTimeout(() => setStatusFeedback(null), 4200);
    } else {
      await refreshStatus();
      setIsBusy(false);
      setStatusFeedback(
        'Cache diaktifkan — buffer biner dunia & tekstur PBR otomatis disimpan saat memasuki game.'
      );
      setTimeout(() => setStatusFeedback(null), 3200);
    }
  };

  const handleClearCache = async () => {
    if (isBusy) return;
    setIsBusy(true);
    soundManager.playMenuClick();
    await clearWorldCache();
    await refreshStatus();
    setIsBusy(false);
    setStatusFeedback('Cache biner dunia & tekstur PBR di IndexedDB dihapus (0 MB).');
    setTimeout(() => setStatusFeedback(null), 2600);
  };

  const handleVerifyAndDownloadAssets = async (forceRedownload = false) => {
    if (isBusy) return;
    setIsBusy(true);
    soundManager.playMenuClick();
    setStatusFeedback(
      forceRedownload
        ? 'Membersihkan Cache API & mengunduh ulang seluruh data game...'
        : 'Memeriksa & melengkapi data game di Cache API lokal...'
    );
    if (forceRedownload) {
      await clearLocalAssetCache();
    }
    const res = await preloadAllGameAssets({
      forceRedownload,
      onProgress: (p) => {
        setAssetProgress(p);
      },
    });
    await refreshStatus();
    setIsBusy(false);
    setAssetProgress(null);
    if (!res.supported) {
      setStatusFeedback('Cache API tidak didukung pada mode browser privat/konteks ini.');
    } else if (res.downloadedCount === 0 && res.allCached) {
      setStatusFeedback(
        `Semua aset lokal (${res.totalFiles} file) sudah lengkap di cache (${assetStatus.cachedMB || (res.totalBytes / (1024 * 1024)).toFixed(1)} MB)!`
      );
    } else {
      setStatusFeedback(
        `Selesai mengunduh ${res.downloadedCount} aset baru. Semua data tersimpan offline di perangkat ini!`
      );
    }
    setTimeout(() => setStatusFeedback(null), 3800);
  };

  return (
    <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3.5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
          Performa &amp; Cache Data Lokal
        </span>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-900 border border-stone-700 text-stone-400">
          Khusus Perangkat Ini
        </span>
      </div>

      {/* Section 1: Cache API Data Game (BGM, SFX, Gambar) */}
      <div className="rounded-lg border border-stone-800/80 bg-stone-900/45 p-2.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-stone-200">
              <PackageCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Data Aset Game Lokal (Cache API)</span>
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              Menyimpan seluruh audio BGM, SFX, dan aset statis di browser agar kunjungan berikutnya langsung dimuat instan (&lt; 0.3 dtk, 0% kuota internet).
            </p>
          </div>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
              assetStatus.allCached
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-amber-950/60 border-amber-700/60 text-amber-300'
            }`}
          >
            {assetStatus.cachedMB} / {assetStatus.totalMB} MB
          </span>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
          <span>
            Berkas tersimpan:{' '}
            <strong className="text-stone-200">
              {assetStatus.cachedCount}/{assetStatus.totalCount}
            </strong>{' '}
            file
          </span>
          {!assetStatus.supported && (
            <span className="text-amber-400">Mode Privat / Non-Cache</span>
          )}
        </div>

        {assetProgress && (
          <div className="space-y-1">
            <div className="w-full h-2 rounded-full bg-stone-950 overflow-hidden border border-cyan-700/40">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, assetProgress.percent))}%` }}
              />
            </div>
            <p className="text-[10px] font-mono text-cyan-300 truncate">
              {assetProgress.statusText}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={isBusy || !assetStatus.supported}
            onClick={() => handleVerifyAndDownloadAssets(false)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-700/60 text-cyan-200 text-[11px] font-bold transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh &amp; Verifikasi Data Lokal</span>
          </button>
          <button
            type="button"
            disabled={isBusy || !assetStatus.supported}
            onClick={() => handleVerifyAndDownloadAssets(true)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-[11px] font-bold transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Bersihkan &amp; Unduh Ulang Data</span>
          </button>
        </div>
      </div>

      {/* Section 2: Binary World Baking in IndexedDB */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-200">
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Simpan Cache Biner Dunia (IndexedDB)</span>
          </div>
          <p className="text-[11px] text-stone-400 leading-relaxed">
            Memanggang buffer biner terrain, matriks pohon/rumput/batu, dan tekstur PBR kanvas ke IndexedDB agar loading berikutnya instan.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={cacheEnabled}
          disabled={isBusy}
          onClick={handleToggleCache}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
            cacheEnabled
              ? 'bg-cyan-600 border-cyan-400'
              : 'bg-stone-800 border-stone-700'
          }`}
          title={cacheEnabled ? 'Nonaktifkan Cache Biner Dunia' : 'Aktifkan Cache Biner Dunia'}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              cacheEnabled ? 'translate-x-5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Info Status & Tombol Hapus Cache Dunia */}
      <div className="pt-2 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-[11px] font-mono">
          {cacheInfo.exists ? (
            <span className="text-emerald-300 font-semibold">
              Status Dunia: Tersimpan (~{cacheInfo.sizeMB} MB biner di browser ini)
            </span>
          ) : (
            <span className="text-stone-400">
              Status Dunia: Belum ada snapshot biner (0 MB)
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleClearCache}
          disabled={!cacheInfo.exists || isBusy}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-800/60 text-red-200 text-[11px] font-bold transition disabled:opacity-40 disabled:pointer-events-none cursor-pointer active:scale-95 shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Hapus Cache Dunia</span>
        </button>
      </div>

      {statusFeedback && (
        <p className="text-[11px] text-cyan-300 font-semibold animate-fade-in">
          {statusFeedback}
        </p>
      )}
    </div>
  );
};
