import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  connectGoogleDriveAccount,
  hasGoogleDriveAccessToken,
  subscribeToGoogleDriveToken,
} from '../services/firebase';
import {
  DRIVE_AUTH_EXPIRED_CODE,
  DriveBatchSaveResult,
  DriveUploadFileSpec,
  UploadedDriveFileReceipt,
  deleteFilesFromGoogleDrive,
  openGoogleDrivePicker,
  saveBatchToGoogleDrive,
} from '../services/googleDriveService';

export interface GoogleDrivePostSaveLocalCleanup {
  label: string;
  description: string;
  confirmButtonLabel?: string;
  itemCount: number;
  onDeleteLocal: () => Promise<void> | void;
}

export interface GoogleDriveSaveModalRequest {
  id: string;
  title: string;
  description: string;
  defaultSubfolderPath?: string[];
  overwriteExisting?: boolean;
  files: DriveUploadFileSpec[];
  onSaved?: (result: DriveBatchSaveResult) => void;
  postSaveLocalCleanup?: GoogleDrivePostSaveLocalCleanup;
}

type Listener = (req: GoogleDriveSaveModalRequest | null) => void;
const listeners = new Set<Listener>();
let activeRequest: GoogleDriveSaveModalRequest | null = null;

export function openGoogleDriveSaveModal(
  request: Omit<GoogleDriveSaveModalRequest, 'id'>
): void {
  activeRequest = {
    ...request,
    id: `drive_save_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  };
  listeners.forEach((fn) => fn(activeRequest));
}

export function closeGoogleDriveSaveModal(): void {
  activeRequest = null;
  listeners.forEach((fn) => fn(null));
}

export function subscribeGoogleDriveSaveModal(listener: Listener): () => void {
  listeners.add(listener);
  listener(activeRequest);
  return () => {
    listeners.delete(listener);
  };
}

export const GoogleLogoMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className={className}
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const GoogleDriveSaveModal: React.FC = () => {
  const [request, setRequest] = useState<GoogleDriveSaveModalRequest | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(() => hasGoogleDriveAccessToken());
  const [pickedFolder, setPickedFolder] = useState<{ id: string; name: string } | null>(null);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPickingFolder, setIsPickingFolder] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; fileName: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DriveBatchSaveResult | null>(null);
  const [pendingDriveDelete, setPendingDriveDelete] = useState<UploadedDriveFileReceipt[] | null>(null);
  const [isDeletingDriveFiles, setIsDeletingDriveFiles] = useState(false);
  const [deletedDriveCount, setDeletedDriveCount] = useState(0);
  const [confirmingLocalCleanup, setConfirmingLocalCleanup] = useState(false);
  const [isDeletingLocal, setIsDeletingLocal] = useState(false);
  const [localCleanupDone, setLocalCleanupDone] = useState(false);

  useEffect(() => {
    return subscribeGoogleDriveSaveModal((next) => {
      setRequest(next);
      setPickedFolder(null);
      setOverwriteExisting(Boolean(next?.overwriteExisting));
      setProgress(null);
      setErrorMsg(null);
      setResult(null);
      setIsUploading(false);
      setPendingDriveDelete(null);
      setIsDeletingDriveFiles(false);
      setDeletedDriveCount(0);
      setConfirmingLocalCleanup(false);
      setIsDeletingLocal(false);
      setLocalCleanupDone(false);
      setHasDriveToken(hasGoogleDriveAccessToken());
    });
  }, []);

  useEffect(() => {
    return subscribeToGoogleDriveToken((token) => {
      setHasDriveToken(Boolean(token));
    });
  }, []);

  const isBusy = isUploading || isDeletingDriveFiles || isDeletingLocal;

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        if (pendingDriveDelete) {
          setPendingDriveDelete(null);
        } else if (confirmingLocalCleanup) {
          setConfirmingLocalCleanup(false);
        } else {
          closeGoogleDriveSaveModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isBusy, pendingDriveDelete, confirmingLocalCleanup]);

  const defaultPathLabel = useMemo(() => {
    const segments = request?.defaultSubfolderPath?.length
      ? request.defaultSubfolderPath
      : ['Mimi Archive'];
    return segments.join(' / ');
  }, [request]);

  if (!request) return null;

  const handleConnectDrive = async () => {
    setIsConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleDriveAccount();
      setHasDriveToken(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not connect Google Drive. Please allow popups and try again.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleChooseDriveFolder = async () => {
    setIsPickingFolder(true);
    setErrorMsg(null);
    try {
      const picked = await openGoogleDrivePicker({
        mode: 'folder',
        title: 'Choose destination folder in Google Drive',
      });
      if (picked[0]) {
        setPickedFolder({ id: picked[0].id, name: picked[0].name });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not open Google Drive folder picker.');
    } finally {
      setIsPickingFolder(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (isUploading) return;
    setIsUploading(true);
    setErrorMsg(null);
    setProgress({ current: 0, total: request.files.length, fileName: 'Preparing upload…' });

    try {
      const saveResult = await saveBatchToGoogleDrive({
        files: request.files,
        targetFolderId: pickedFolder?.id,
        targetFolderName: pickedFolder?.name,
        subfolderPath: pickedFolder
          ? []
          : request.defaultSubfolderPath?.length
            ? request.defaultSubfolderPath
            : ['Mimi Archive'],
        overwriteExisting,
        onProgress: (info) => setProgress(info),
      });
      setResult(saveResult);
      request.onSaved?.(saveResult);
    } catch (err: any) {
      if (err?.code === DRIVE_AUTH_EXPIRED_CODE) {
        setHasDriveToken(false);
      }
      setErrorMsg(err?.message || 'Unable to save to Google Drive. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmDeleteFromDrive = async () => {
    if (!pendingDriveDelete || pendingDriveDelete.length === 0 || isDeletingDriveFiles) return;
    setIsDeletingDriveFiles(true);
    setErrorMsg(null);
    try {
      const targetIds = pendingDriveDelete.map((f) => f.id);
      const outcome = await deleteFilesFromGoogleDrive(targetIds);
      if (outcome.deletedIds.length > 0) {
        const deletedSet = new Set(outcome.deletedIds);
        setResult((prev) =>
          prev
            ? {
                ...prev,
                uploadedFiles: prev.uploadedFiles.filter((f) => !deletedSet.has(f.id)),
              }
            : prev
        );
        setDeletedDriveCount((prev) => prev + outcome.deletedIds.length);
      }
      if (outcome.failed.length > 0) {
        setErrorMsg(
          `Could not delete ${outcome.failed.length} ${
            outcome.failed.length === 1 ? 'file' : 'files'
          } from Google Drive: ${outcome.failed[0].reason}`
        );
      }
      setPendingDriveDelete(null);
    } catch (err: any) {
      if (err?.code === DRIVE_AUTH_EXPIRED_CODE) {
        setHasDriveToken(false);
      }
      setErrorMsg(err?.message || 'Could not delete files from Google Drive. Please reconnect and retry.');
    } finally {
      setIsDeletingDriveFiles(false);
    }
  };

  const handleConfirmLocalCleanup = async () => {
    if (!request.postSaveLocalCleanup || isDeletingLocal) return;
    setIsDeletingLocal(true);
    setErrorMsg(null);
    try {
      await request.postSaveLocalCleanup.onDeleteLocal();
      setLocalCleanupDone(true);
      setConfirmingLocalCleanup(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not delete the local Mimi files.');
    } finally {
      setIsDeletingLocal(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-drive-save-modal-title"
      data-testid="google-drive-save-modal"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          closeGoogleDriveSaveModal();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-md border border-nous-border bg-nous-surface text-nous-text shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-nous-border/70">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C] flex items-center gap-1.5">
              <HardDrive size={12} />
              <span>Google Drive Archival Save</span>
            </p>
            <h2
              id="google-drive-save-modal-title"
              className="font-serif italic text-2xl text-nous-text leading-tight"
            >
              {request.title}
            </h2>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              {request.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !isBusy && closeGoogleDriveSaveModal()}
            disabled={isBusy}
            aria-label="Close Google Drive save dialog"
            className="p-1.5 rounded-md text-nous-subtle hover:text-nous-text hover:bg-nous-base transition-colors cursor-pointer disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 max-h-[65vh] overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-md border border-rose-500/35 bg-rose-500/8 text-xs font-sans text-rose-800 dark:text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {result ? (
            <div className="space-y-4">
              <div className="p-4 rounded-md border border-[#109E6C]/35 bg-[#109E6C]/10 flex items-start gap-3">
                <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-[#0D7A53] dark:text-[#109E6C]" />
                <div className="space-y-1">
                  <p className="font-sans text-sm font-semibold text-nous-text">
                    {result.uploadedFiles.length > 0
                      ? `Saved ${result.uploadedFiles.length} ${
                          result.uploadedFiles.length === 1 ? 'file' : 'files'
                        } to Google Drive`
                      : 'All uploaded files were deleted from Google Drive'}
                  </p>
                  <p className="font-mono text-[11px] text-nous-subtle">
                    Folder: {result.folderName}
                    {deletedDriveCount > 0
                      ? ` · Removed ${deletedDriveCount} from Drive`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Explicit Confirmation Dialog for Deleting Uploaded Drive Files */}
              {pendingDriveDelete && pendingDriveDelete.length > 0 && (
                <div
                  role="alertdialog"
                  aria-label="Confirm deleting files from Google Drive"
                  data-testid="confirm-delete-drive-files-dialog"
                  className="p-4 rounded-md border border-rose-500/40 bg-rose-500/8 space-y-3"
                >
                  <div className="space-y-1">
                    <p className="font-sans text-xs font-semibold text-rose-900 dark:text-rose-200">
                      Delete{' '}
                      {pendingDriveDelete.length === 1
                        ? `"${pendingDriveDelete[0].name}"`
                        : `${pendingDriveDelete.length} saved files`}{' '}
                      from Google Drive?
                    </p>
                    <p className="font-sans text-[11px] text-rose-800/90 dark:text-rose-200/85 leading-relaxed">
                      This permanently removes{' '}
                      {pendingDriveDelete.length === 1 ? 'this file' : 'these files'} from Google Drive and cannot be undone.
                    </p>
                    {pendingDriveDelete.length > 1 && (
                      <p className="font-mono text-[10px] text-rose-800/80 dark:text-rose-200/75 truncate">
                        {pendingDriveDelete.map((f) => f.name).join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isDeletingDriveFiles}
                      onClick={() => setPendingDriveDelete(null)}
                      className="px-3 py-1.5 rounded-md border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer disabled:opacity-40"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      data-testid="confirm-delete-drive-files-btn"
                      disabled={isDeletingDriveFiles}
                      onClick={() => void handleConfirmDeleteFromDrive()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isDeletingDriveFiles ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      <span>
                        {isDeletingDriveFiles
                          ? 'Deleting…'
                          : pendingDriveDelete.length === 1
                          ? 'Confirm Delete'
                          : `Delete ${pendingDriveDelete.length} Files`}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {result.uploadedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                      Saved in Google Drive ({result.uploadedFiles.length})
                    </p>
                    <button
                      type="button"
                      data-testid="delete-all-saved-drive-files-btn"
                      disabled={isBusy}
                      onClick={() => {
                        setConfirmingLocalCleanup(false);
                        setPendingDriveDelete(result.uploadedFiles);
                      }}
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-300 hover:underline cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 size={11} />
                      <span>
                        {result.uploadedFiles.length === 1
                          ? 'Delete File from Drive'
                          : 'Delete All from Drive'}
                      </span>
                    </button>
                  </div>

                  <ul className="divide-y divide-nous-border/60 rounded-md border border-nous-border/70 bg-nous-base/40 max-h-48 overflow-y-auto">
                    {result.uploadedFiles.map((file) => (
                      <li
                        key={file.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-mono text-[11px] text-nous-text truncate">
                          {file.name}
                          {file.overwritten ? ' (updated)' : ''}
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-[#109E6C] hover:underline"
                            >
                              <span>Open</span>
                              <ExternalLink size={11} />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Delete ${file.name} from Google Drive`}
                            title="Delete file from Google Drive"
                            onClick={() => {
                              setConfirmingLocalCleanup(false);
                              setPendingDriveDelete([file]);
                            }}
                            className="p-1 rounded text-nous-subtle hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Local Mimi Cleanup after Drive Backup */}
              {request.postSaveLocalCleanup && request.postSaveLocalCleanup.itemCount > 0 && (
                <div className="p-3.5 rounded-md border border-nous-border/80 bg-nous-base/50 space-y-2.5">
                  {localCleanupDone ? (
                    <p className="font-sans text-xs text-[#0D7A53] dark:text-[#109E6C] font-medium flex items-center gap-2">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>
                        Removed {request.postSaveLocalCleanup.itemCount}{' '}
                        {request.postSaveLocalCleanup.itemCount === 1 ? 'item' : 'items'} from Mimi. Your Google Drive backup remains intact.
                      </span>
                    </p>
                  ) : confirmingLocalCleanup ? (
                    <div
                      role="alertdialog"
                      aria-label="Confirm deleting local Mimi files"
                      data-testid="confirm-delete-local-files-dialog"
                      className="space-y-2.5"
                    >
                      <p className="font-sans text-xs font-semibold text-nous-text">
                        Remove {request.postSaveLocalCleanup.itemCount}{' '}
                        {request.postSaveLocalCleanup.itemCount === 1 ? 'item' : 'items'} from Mimi?
                      </p>
                      <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                        Your files saved in Google Drive will not be affected. This removes the local copies from Mimi.
                      </p>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isDeletingLocal}
                          onClick={() => setConfirmingLocalCleanup(false)}
                          className="px-3 py-1.5 rounded-md border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-nous-text cursor-pointer disabled:opacity-40"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          data-testid="confirm-delete-local-files-btn"
                          disabled={isDeletingLocal}
                          onClick={() => void handleConfirmLocalCleanup()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-sans font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isDeletingLocal ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Trash2 size={12} />
                          )}
                          <span>
                            {isDeletingLocal
                              ? 'Removing…'
                              : request.postSaveLocalCleanup.confirmButtonLabel || 'Confirm Delete from Mimi'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="space-y-0.5">
                        <p className="font-sans text-xs font-medium text-nous-text">
                          {request.postSaveLocalCleanup.label}
                        </p>
                        <p className="font-sans text-[11px] text-nous-subtle">
                          {request.postSaveLocalCleanup.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="post-save-delete-local-btn"
                        disabled={isBusy}
                        onClick={() => {
                          setPendingDriveDelete(null);
                          setConfirmingLocalCleanup(true);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-500/35 text-xs font-sans font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                      >
                        <Trash2 size={12} />
                        <span>Delete Local Copies</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {result.skippedFiles && result.skippedFiles.length > 0 && (
                <div className="p-3 rounded-md border border-amber-500/35 bg-amber-500/8 text-[11px] font-sans text-amber-900 dark:text-amber-200 space-y-1">
                  <p className="font-semibold">
                    Skipped {result.skippedFiles.length} remote{' '}
                    {result.skippedFiles.length === 1 ? 'attachment' : 'attachments'} blocked by external host:
                  </p>
                  <p className="font-mono text-[10px] opacity-85 truncate">
                    {result.skippedFiles.map((s) => s.name).join(', ')}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Connection Prompt if no live session token */}
              {!hasDriveToken && (
                <div className="p-4 rounded-md border border-nous-border bg-nous-base/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-sans text-xs font-semibold text-nous-text">
                      Connect Google Drive to continue
                    </p>
                    <p className="font-sans text-[11px] text-nous-subtle">
                      Sign in or link your Google account to grant Drive access for this session.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectDrive}
                    disabled={isConnecting}
                    className="inline-flex items-center justify-center gap-2.5 px-4 py-2 rounded-md border border-[#747775]/40 bg-white text-[#1F1F1F] hover:bg-[#F8F9FA] text-xs font-sans font-medium shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {isConnecting ? (
                      <Loader2 size={14} className="animate-spin text-[#4285F4]" />
                    ) : (
                      <GoogleLogoMark className="w-4 h-4" />
                    )}
                    <span>{isConnecting ? 'Connecting…' : 'Sign in with Google'}</span>
                  </button>
                </div>
              )}

              {/* Destination Folder */}
              <div className="p-3.5 rounded-md border border-nous-border/80 bg-nous-base/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Destination in Google Drive
                  </p>
                  <p className="font-sans text-xs font-medium text-nous-text truncate">
                    {pickedFolder ? pickedFolder.name : defaultPathLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleChooseDriveFolder}
                  disabled={isPickingFolder || isUploading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isPickingFolder ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <FolderOpen size={13} />
                  )}
                  <span>{pickedFolder ? 'Change Folder' : 'Choose Folder'}</span>
                </button>
              </div>

              {/* Files to be written (mandatory confirmation summary) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Files to Create in Google Drive ({request.files.length})
                  </p>
                </div>
                <ul className="divide-y divide-nous-border/60 rounded-md border border-nous-border/70 bg-nous-base/40 max-h-44 overflow-y-auto">
                  {request.files.map((file, idx) => {
                    const size =
                      file.byteSizeHint ??
                      (file.content instanceof Blob
                        ? file.content.size
                        : typeof file.content === 'string'
                          ? new Blob([file.content]).size
                          : 0);
                    return (
                      <li
                        key={`${file.name}-${idx}`}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <FileText size={13} className="shrink-0 text-nous-subtle" />
                          <span className="font-mono text-[11px] text-nous-text truncate">
                            {file.name}
                          </span>
                        </span>
                        {size > 0 && (
                          <span className="font-mono text-[10px] text-nous-subtle shrink-0">
                            {formatBytes(size)}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Overwrite toggle */}
              <label className="flex items-start gap-2.5 text-xs font-sans text-nous-subtle cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  disabled={isUploading}
                  className="mt-0.5 rounded border-nous-border accent-[#109E6C]"
                />
                <span>
                  Update matching filenames in this folder if they already exist (otherwise save as new copies).
                </span>
              </label>

              {isUploading && progress && (
                <div className="p-3 rounded-md border border-[#109E6C]/30 bg-[#109E6C]/8 flex items-center gap-2.5 text-xs">
                  <Loader2 size={14} className="animate-spin text-[#0D7A53] dark:text-[#109E6C]" />
                  <span className="font-mono text-[11px] text-nous-text truncate">
                    Uploading {progress.current}/{progress.total}: {progress.fileName}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-nous-border/70 bg-nous-base/40">
          {result ? (
            <>
              <a
                href={result.folderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors"
              >
                <span>Open Folder in Google Drive</span>
                <ExternalLink size={13} />
              </a>
              <button
                type="button"
                disabled={isBusy}
                onClick={closeGoogleDriveSaveModal}
                className="px-4 py-2 rounded-md border border-nous-border text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer disabled:opacity-40"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={closeGoogleDriveSaveModal}
                disabled={isUploading}
                className="px-4 py-2 rounded-md border border-nous-border text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-save-to-google-drive-btn"
                onClick={handleConfirmUpload}
                disabled={isUploading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                <span>
                  {isUploading
                    ? 'Saving to Drive…'
                    : hasDriveToken
                      ? `Confirm & Save ${request.files.length === 1 ? 'File' : `${request.files.length} Files`} to Drive`
                      : 'Connect & Save to Drive'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
