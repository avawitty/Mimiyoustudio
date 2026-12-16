import React, { useState } from 'react';
import {
  Database,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  HardDrive,
  HardDriveDownload,
  RotateCcw,
} from 'lucide-react';
import { openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import {
  scanStorageInventory,
  createVaultSnapshot,
  listVaultSnapshots,
  exportArchiveBundle,
  restoreArchiveBundle,
  StorageInventoryReport,
  VaultSnapshotRecord,
} from '../services/idbVault';
import {
  runResumableOverflowMigration,
  rollbackOverflowPointersToInline,
} from '../services/controlledOverflow';

interface ArchiveVaultPanelProps {
  uid: string;
  onAfterRestore?: () => void;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ArchiveVaultPanel: React.FC<ArchiveVaultPanelProps> = ({
  uid,
  onAfterRestore,
}) => {
  const [inventory, setInventory] = useState<StorageInventoryReport | null>(null);
  const [snapshots, setSnapshots] = useState<VaultSnapshotRecord[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [exportedJsonPreview, setExportedJsonPreview] = useState<string>('');
  const [restoreJsonInput, setRestoreJsonInput] = useState<string>('');

  const handleScanInventory = async () => {
    setBusyAction('inventory');
    setStatusBanner(null);
    try {
      const report = await scanStorageInventory();
      setInventory(report);
      if (report.indexedDbStatus === 'available') {
        const snapRes = await listVaultSnapshots(uid);
        if (snapRes.ok && snapRes.data) {
          setSnapshots(snapRes.data);
        }
      }
      setStatusBanner({
        tone: 'success',
        message: `Scanned ${report.mimiLocalStorageKeys} Mimi localStorage keys (${formatByteSize(
          report.mimiLocalStorageBytes
        )}) across ${report.families.filter((f) => f.family !== 'non_mimi_key').length} families · IndexedDB ${report.indexedDbStatus}.`,
      });
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Inventory scan failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateSnapshot = async () => {
    setBusyAction('snapshot');
    setStatusBanner(null);
    try {
      const res = await createVaultSnapshot(
        uid,
        `Manual Vault Checkpoint (${new Date().toISOString()})`
      );
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Snapshot failed (${res.error?.reason || 'error'}): ${
            res.error?.message || 'Backup could not be verified.'
          }`,
        });
        return;
      }
      const listRes = await listVaultSnapshots(uid);
      if (listRes.ok && listRes.data) {
        setSnapshots(listRes.data);
      }
      setStatusBanner({
        tone: 'success',
        message: `Verified IndexedDB snapshot created (SHA-256 ${res.data.checksumSha256.slice(
          0,
          12
        )}… · coverage: ${res.data.coverage.coverageStatus}).`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunControlledOverflow = async () => {
    setBusyAction('overflow');
    setStatusBanner(null);
    try {
      const res = await runResumableOverflowMigration();
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Controlled overflow halted (${res.error?.reason || 'error'}): ${
            res.error?.message || 'Existing localStorage records retained untouched.'
          }`,
        });
        return;
      }
      const report = await scanStorageInventory();
      setInventory(report);
      setStatusBanner({
        tone: 'success',
        message: `Controlled overflow complete: ${res.data.migratedZines} large zine(s) & ${res.data.migratedRevisions} large revision(s) verified in IndexedDB (${res.data.belowThresholdUnchanged} compact inline unchanged, ${res.data.alreadyOverflowedSkipped} already verified).`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRollbackOverflowToInline = async () => {
    setBusyAction('rollback');
    setStatusBanner(null);
    try {
      const res = await rollbackOverflowPointersToInline();
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Inline rollback halted (${res.error?.reason || 'error'}): ${
            res.error?.message || 'Verified IndexedDB pointers retained.'
          }`,
        });
        return;
      }
      const report = await scanStorageInventory();
      setInventory(report);
      setStatusBanner({
        tone: 'success',
        message: `Inline rollback complete: ${res.data.rehydratedZines} zine(s) & ${res.data.rehydratedRevisions} revision(s) rehydrated inline into localStorage (${res.data.alreadyInlineSkipped} already inline).`,
      });
      onAfterRestore?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportArchive = async () => {
    setBusyAction('export');
    setStatusBanner(null);
    try {
      const res = await exportArchiveBundle(
        uid,
        `Sovereign Archive (${new Date().toISOString()})`
      );
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Archive export failed (${res.error?.reason || 'error'}): ${
            res.error?.message || 'Could not export archive.'
          }`,
        });
        return;
      }
      const serialized = JSON.stringify(res.data, null, 2);
      setExportedJsonPreview(serialized);

      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([serialized], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mimi-sovereign-archive-${uid}-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      setStatusBanner({
        tone: 'success',
        message: `Exported checksummed Sovereign Archive (SHA-256 ${res.data.checksumSha256.slice(
          0,
          12
        )}… · ${Object.keys(res.data.payload.localStorageEntries).length} keys · coverage: ${
          res.data.coverage.coverageStatus
        }).`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveArchiveToDrive = async () => {
    setBusyAction('export');
    setStatusBanner(null);
    try {
      const res = await exportArchiveBundle(
        uid,
        `Sovereign Archive (${new Date().toISOString()})`
      );
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Archive export failed (${res.error?.reason || 'error'}): ${
            res.error?.message || 'Could not export archive.'
          }`,
        });
        return;
      }
      const serialized = JSON.stringify(res.data, null, 2);
      setExportedJsonPreview(serialized);
      const filename = `mimi-sovereign-archive-${uid}-${Date.now()}.json`;

      openGoogleDriveSaveModal({
        title: 'Save Sovereign Archive to Google Drive',
        description: `Upload your checksummed Sovereign Archive (SHA-256 ${res.data.checksumSha256.slice(
          0,
          12
        )}…) to Google Drive.`,
        defaultSubfolderPath: ['Mimi Archive', 'Vault Snapshots'],
        files: [
          {
            name: filename,
            mimeType: 'application/json',
            content: serialized,
            description: 'Mimi SHA-256 verified Sovereign Archive snapshot',
          },
        ],
        onSaved: (saved) => {
          setStatusBanner({
            tone: 'success',
            message: `Saved ${filename} to Google Drive folder "${saved.folderName}".`,
          });
        },
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRestoreJsonInput(text);
  };

  const handleRestoreArchive = async () => {
    if (!restoreJsonInput.trim()) {
      setStatusBanner({
        tone: 'error',
        message: 'Paste or upload a .mimi-archive.json file before restoring.',
      });
      return;
    }
    setBusyAction('restore');
    setStatusBanner(null);
    try {
      const res = await restoreArchiveBundle(restoreJsonInput);
      if (!res.ok || !res.data) {
        setStatusBanner({
          tone: 'error',
          message: `Restore rejected (${res.error?.reason || 'invalid_archive'}): ${
            res.error?.message || 'Archive failed integrity validation.'
          }${res.rolledBack ? ' Previous data retained via rollback.' : ''}`,
        });
        return;
      }
      setStatusBanner({
        tone: 'success',
        message: `Validated & restored ${res.data.restoredLocalStorageKeys} localStorage keys and ${res.data.restoredIdbRecords} IndexedDB vault records.`,
      });
      onAfterRestore?.();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      data-testid="archive-vault-panel"
      className="p-5 rounded-2xl border border-nous-border bg-nous-base/60 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Database size={14} className="text-[#109E6C]" />
            <h3 className="font-serif italic text-lg text-nous-text">
              Local Storage Inventory & Checksummed Vault Backup
            </h3>
          </div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
            Read-Only Inventory · SHA-256 Verified Snapshots · Controlled Overflow · Fresh-Profile Restore
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleScanInventory}
            disabled={busyAction !== null}
            className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={busyAction === 'inventory' ? 'animate-spin' : ''} />
            <span>Scan Storage Inventory</span>
          </button>

          <button
            type="button"
            onClick={handleCreateSnapshot}
            disabled={busyAction !== null}
            className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck size={12} className="text-[#109E6C]" />
            <span>Create Vault Snapshot</span>
          </button>

          <button
            type="button"
            onClick={handleRunControlledOverflow}
            disabled={busyAction !== null}
            className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text cursor-pointer disabled:opacity-50"
          >
            <HardDriveDownload size={12} className="text-[#109E6C]" />
            <span>Overflow Large Payloads</span>
          </button>

          <button
            type="button"
            onClick={handleRollbackOverflowToInline}
            disabled={busyAction !== null}
            className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={12} className="text-[#109E6C]" />
            <span>Rehydrate Inline (Rollback)</span>
          </button>

          <button
            type="button"
            onClick={handleExportArchive}
            disabled={busyAction !== null}
            className="px-3.5 py-1.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Download size={12} />
            <span>Export Sovereign Archive</span>
          </button>

          <button
            type="button"
            data-testid="vault-save-sovereign-drive-btn"
            onClick={handleSaveArchiveToDrive}
            disabled={busyAction !== null}
            className="px-3.5 py-1.5 rounded-xl border border-[#109E6C]/50 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/20 font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <HardDrive size={12} />
            <span>Save Vault to Drive</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          role={statusBanner.tone === 'error' ? 'alert' : 'status'}
          data-testid="vault-status-banner"
          className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-start gap-2 ${
            statusBanner.tone === 'error'
              ? 'border-amber-500/50 bg-amber-50/90 dark:bg-amber-950/30 text-nous-text'
              : 'border-[#109E6C]/40 bg-[#E6F7F0]/70 dark:bg-emerald-950/30 text-nous-text'
          }`}
        >
          {statusBanner.tone === 'error' ? (
            <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={14} className="text-[#109E6C] shrink-0 mt-0.5" />
          )}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {inventory && (
        <div
          data-testid="vault-inventory-summary"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono"
        >
          <div className="p-3 rounded-xl border border-nous-border bg-nous-surface space-y-1">
            <span className="text-[9px] uppercase tracking-wider text-nous-subtle block">
              localStorage Coverage
            </span>
            <span className="text-sm font-semibold text-nous-text block">
              {inventory.mimiLocalStorageKeys} keys · {formatByteSize(inventory.mimiLocalStorageBytes)}
            </span>
            <span className="text-[10px] text-nous-subtle block">
              {inventory.largePayloads.length} payload(s) &ge; 100 KB
            </span>
          </div>

          <div className="p-3 rounded-xl border border-nous-border bg-nous-surface space-y-1">
            <span className="text-[9px] uppercase tracking-wider text-nous-subtle block">
              IndexedDB Status
            </span>
            <span className="text-sm font-semibold text-nous-text block uppercase">
              {inventory.indexedDbStatus}
            </span>
            <span className="text-[10px] text-nous-subtle block">
              {snapshots.length} verified snapshot(s)
            </span>
          </div>

          <div className="p-3 rounded-xl border border-nous-border bg-nous-surface space-y-1">
            <span className="text-[9px] uppercase tracking-wider text-nous-subtle block">
              Media &amp; Blob Coverage
            </span>
            <span className="text-sm font-semibold text-nous-text block">
              {inventory.mediaSummary.inlineDataUriCount} inline ·{' '}
              {inventory.mediaSummary.idbMediaBlobCount} IDB blob(s)
            </span>
            <span className="text-[10px] text-nous-subtle block">
              {inventory.mediaSummary.volatileBlobUrls.length} volatile session blob: URL(s)
            </span>
          </div>
        </div>
      )}

      {exportedJsonPreview && (
        <div className="space-y-1">
          <label
            htmlFor="vault-exported-archive-preview"
            className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block"
          >
            Latest Exported Sovereign Archive JSON (SHA-256 Verified)
          </label>
          <textarea
            id="vault-exported-archive-preview"
            readOnly
            value={exportedJsonPreview}
            rows={4}
            className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[11px] text-nous-text"
          />
        </div>
      )}

      <div className="pt-3 border-t border-nous-border/70 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="vault-restore-json-input"
            className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle font-semibold"
          >
            Validated Archive Restore (SHA-256 Checked Before Write)
          </label>

          <label className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 cursor-pointer hover:border-nous-text">
            <Upload size={11} />
            <span>Load .json File</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              aria-label="Load Sovereign Archive JSON File"
              className="hidden"
            />
          </label>
        </div>

        <textarea
          id="vault-restore-json-input"
          value={restoreJsonInput}
          onChange={(e) => setRestoreJsonInput(e.target.value)}
          placeholder='Paste a "mimi.sovereign_archive.v1" JSON bundle to validate checksum and restore...'
          rows={3}
          className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[11px] text-nous-text"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleRestoreArchive}
            disabled={busyAction !== null}
            className="px-3.5 py-1.5 rounded-xl border border-nous-text bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-nous-text hover:text-nous-base transition-colors cursor-pointer disabled:opacity-50"
          >
            Validate &amp; Restore Archive
          </button>
        </div>
      </div>
    </div>
  );
};
