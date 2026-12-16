import {
  clearGoogleDriveAccessToken,
  connectGoogleDriveAccount,
  getGoogleDriveAccessToken,
} from './firebase';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const GAPI_SCRIPT_URL = 'https://apis.google.com/js/api.js';

export const DRIVE_AUTH_EXPIRED_CODE = 'DRIVE_AUTH_EXPIRED';

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  iconUrl?: string;
  sizeBytes?: number;
  isFolder?: boolean;
}

export interface ImportedDriveAsset {
  driveId: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  file?: File;
  dataUrl?: string;
  textContent?: string;
  byteSize: number;
}

export interface DriveUploadFileSpec {
  name: string;
  mimeType: string;
  content: Blob | string | (() => Promise<Blob | string>);
  description?: string;
  byteSizeHint?: number;
}

export interface UploadedDriveFileReceipt {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  overwritten: boolean;
}

export interface DriveBatchSaveResult {
  folderId: string;
  folderName: string;
  folderUrl: string;
  uploadedFiles: UploadedDriveFileReceipt[];
}

export interface OpenDrivePickerOptions {
  mode?: 'files' | 'images' | 'folder';
  multiselect?: boolean;
  title?: string;
  accessToken?: string;
}

let pickerLoadPromise: Promise<void> | null = null;

function getWindowAny(): any {
  return typeof window !== 'undefined' ? (window as any) : null;
}

export function loadGooglePickerApi(): Promise<void> {
  const win = getWindowAny();
  if (!win) {
    return Promise.reject(new Error('Google Picker is only available in the browser.'));
  }
  if (win.google?.picker?.PickerBuilder) {
    return Promise.resolve();
  }
  if (pickerLoadPromise) return pickerLoadPromise;

  pickerLoadPromise = new Promise<void>((resolve, reject) => {
    const loadPickerModule = () => {
      if (!win.gapi?.load) {
        pickerLoadPromise = null;
        reject(new Error('Google API script loaded without gapi.load support.'));
        return;
      }
      win.gapi.load('picker', {
        callback: () => {
          if (win.google?.picker?.PickerBuilder) {
            resolve();
          } else {
            pickerLoadPromise = null;
            reject(new Error('Google Picker library failed to initialize.'));
          }
        },
        onerror: () => {
          pickerLoadPromise = null;
          reject(new Error('Could not load Google Picker widget.'));
        },
        timeout: 15000,
        ontimeout: () => {
          pickerLoadPromise = null;
          reject(new Error('Timed out loading Google Picker. Please check your connection and retry.'));
        },
      });
    };

    if (win.gapi?.load) {
      loadPickerModule();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GAPI_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', loadPickerModule, { once: true });
      existing.addEventListener(
        'error',
        () => {
          pickerLoadPromise = null;
          reject(new Error('Failed to load Google APIs script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GAPI_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = loadPickerModule;
    script.onerror = () => {
      pickerLoadPromise = null;
      reject(new Error('Failed to load Google APIs script.'));
    };
    document.head.appendChild(script);
  });

  return pickerLoadPromise;
}

/**
 * Ensures we have a live in-memory Google Drive OAuth access token.
 * Must be called from a user click/interaction when no token is cached.
 */
export async function ensureGoogleDriveAccessToken(): Promise<string> {
  const existing = getGoogleDriveAccessToken();
  if (existing) return existing;
  const { accessToken } = await connectGoogleDriveAccount();
  return accessToken;
}

function resolvePickerOrigin(): string {
  if (typeof window === 'undefined') return '';
  return window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
    ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
    : window.location.origin;
}

/**
 * Opens the native Google Picker widget (client-side, no developer key).
 * Returns selected files/folders, or an empty array if the user cancels.
 */
export async function openGoogleDrivePicker(
  options: OpenDrivePickerOptions = {}
): Promise<PickedDriveFile[]> {
  const accessToken = options.accessToken || (await ensureGoogleDriveAccessToken());
  await loadGooglePickerApi();

  const win = getWindowAny();
  const pickerNs = win?.google?.picker;
  if (!pickerNs?.PickerBuilder) {
    throw new Error('Google Picker is not ready.');
  }

  const mode = options.mode || 'files';
  const pickerOrigin = resolvePickerOrigin();

  return new Promise<PickedDriveFile[]>((resolve) => {
    const builder = new pickerNs.PickerBuilder()
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin);

    if (options.title) {
      builder.setTitle(options.title);
    }

    if (mode === 'folder') {
      const folderView = new pickerNs.DocsView(pickerNs.ViewId.FOLDERS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true)
        .setMimeTypes('application/vnd.google-apps.folder');
      builder.addView(folderView);
    } else if (mode === 'images') {
      const imageView = new pickerNs.DocsView(pickerNs.ViewId.DOCS_IMAGES)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);
      builder.addView(imageView);
      builder.addView(new pickerNs.DocsUploadView());
    } else {
      const docsView = new pickerNs.DocsView(pickerNs.ViewId.DOCS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);
      builder.addView(docsView);
      const imageView = new pickerNs.DocsView(pickerNs.ViewId.DOCS_IMAGES).setIncludeFolders(true);
      builder.addView(imageView);
      builder.addView(new pickerNs.DocsUploadView());
    }

    if (options.multiselect && mode !== 'folder') {
      builder.enableFeature(pickerNs.Feature.MULTISELECT_ENABLED);
    }

    builder.setCallback((data: any) => {
      if (!data) return;
      if (data.action === pickerNs.Action.PICKED) {
        const docs = Array.isArray(data.docs) ? data.docs : [];
        const mapped: PickedDriveFile[] = docs.map((docItem: any) => ({
          id: String(docItem.id || ''),
          name: String(docItem.name || 'Untitled Drive File'),
          mimeType: String(docItem.mimeType || 'application/octet-stream'),
          url: docItem.url ? String(docItem.url) : undefined,
          iconUrl: docItem.iconUrl ? String(docItem.iconUrl) : undefined,
          sizeBytes: typeof docItem.sizeBytes === 'number' ? docItem.sizeBytes : undefined,
          isFolder: docItem.mimeType === 'application/vnd.google-apps.folder',
        }));
        resolve(mapped.filter((item) => Boolean(item.id)));
      } else if (data.action === pickerNs.Action.CANCEL) {
        resolve([]);
      }
    });

    const picker = builder.build();
    picker.setVisible(true);
  });
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(url, { ...init, headers });
  if (response.status === 401) {
    clearGoogleDriveAccessToken();
    const err = new Error('Your Google Drive session expired. Please reconnect Google Drive and try again.');
    (err as any).code = DRIVE_AUTH_EXPIRED_CODE;
    throw err;
  }
  return response;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read downloaded Drive file.'));
    reader.readAsDataURL(blob);
  });
}

function resolveWorkspaceExportFormat(mimeType: string): {
  exportMime: string;
  extension: string;
} | null {
  switch (mimeType) {
    case 'application/vnd.google-apps.document':
      return { exportMime: 'text/plain', extension: '.txt' };
    case 'application/vnd.google-apps.spreadsheet':
      return { exportMime: 'text/csv', extension: '.csv' };
    case 'application/vnd.google-apps.presentation':
      return { exportMime: 'text/plain', extension: '.txt' };
    case 'application/vnd.google-apps.drawing':
      return { exportMime: 'image/png', extension: '.png' };
    default:
      return null;
  }
}

/**
 * Downloads a file picked via Google Picker into browser-usable File / dataUrl / textContent.
 */
export async function fetchDriveFileAsImportedAsset(
  picked: PickedDriveFile,
  providedToken?: string
): Promise<ImportedDriveAsset> {
  const accessToken = providedToken || (await ensureGoogleDriveAccessToken());
  const workspaceExport = resolveWorkspaceExportFormat(picked.mimeType);

  let response: Response;
  let effectiveMime = picked.mimeType;
  let effectiveName = picked.name;

  if (workspaceExport) {
    effectiveMime = workspaceExport.exportMime;
    if (!effectiveName.toLowerCase().endsWith(workspaceExport.extension)) {
      effectiveName = `${effectiveName}${workspaceExport.extension}`;
    }
    response = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(picked.id)}/export?mimeType=${encodeURIComponent(
        workspaceExport.exportMime
      )}`,
      accessToken
    );
  } else {
    response = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(picked.id)}?alt=media`,
      accessToken
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Could not download "${picked.name}" from Google Drive (${response.status})${
        detail ? `: ${detail.slice(0, 140)}` : ''
      }`
    );
  }

  const blob = await response.blob();
  const normalizedMime = effectiveMime || blob.type || 'application/octet-stream';
  const file = new File([blob], effectiveName, { type: normalizedMime });

  const isTextLike =
    normalizedMime.startsWith('text/') ||
    normalizedMime === 'application/json' ||
    normalizedMime === 'application/markdown' ||
    /\.(txt|md|markdown|json|csv)$/i.test(effectiveName);

  const isMediaLike =
    normalizedMime.startsWith('image/') ||
    normalizedMime.startsWith('audio/') ||
    normalizedMime.startsWith('video/') ||
    normalizedMime === 'application/pdf';

  let textContent: string | undefined;
  let dataUrl: string | undefined;

  if (isTextLike) {
    textContent = await blob.text();
  }
  if (isMediaLike || blob.size <= 12 * 1024 * 1024) {
    dataUrl = await blobToDataUrl(blob);
  }

  return {
    driveId: picked.id,
    name: effectiveName,
    mimeType: normalizedMime,
    webViewLink: picked.url || `https://drive.google.com/file/d/${picked.id}/view`,
    file,
    dataUrl,
    textContent,
    byteSize: blob.size,
  };
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function sanitizeDriveFilename(name: string, fallback = 'mimi-export'): string {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 140) || fallback;
}

export async function findOrCreateDriveFolder(
  folderName: string,
  parentFolderId?: string,
  providedToken?: string
): Promise<{ id: string; name: string; webViewLink: string }> {
  const accessToken = providedToken || (await ensureGoogleDriveAccessToken());
  const safeName = sanitizeDriveFilename(folderName, 'Mimi Archive');

  const queryParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeDriveQueryValue(safeName)}'`,
    `trashed = false`,
  ];
  if (parentFolderId) {
    queryParts.push(`'${escapeDriveQueryValue(parentFolderId)}' in parents`);
  } else {
    queryParts.push(`'root' in parents`);
  }

  const searchRes = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
      queryParts.join(' and ')
    )}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const existing = Array.isArray(searchData.files) ? searchData.files[0] : null;
    if (existing?.id) {
      return {
        id: existing.id,
        name: existing.name || safeName,
        webViewLink:
          existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
      };
    }
  }

  const metadata: Record<string, unknown> = {
    name: safeName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentFolderId) {
    metadata.parents = [parentFolderId];
  }

  const createRes = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );

  if (!createRes.ok) {
    const detail = await createRes.text().catch(() => '');
    throw new Error(`Could not create folder "${safeName}" in Google Drive (${createRes.status}): ${detail.slice(0, 140)}`);
  }

  const created = await createRes.json();
  return {
    id: created.id,
    name: created.name || safeName,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

async function findExistingFileInFolder(
  fileName: string,
  parentFolderId: string,
  accessToken: string
): Promise<string | null> {
  const q = [
    `name = '${escapeDriveQueryValue(fileName)}'`,
    `'${escapeDriveQueryValue(parentFolderId)}' in parents`,
    `trashed = false`,
    `mimeType != 'application/vnd.google-apps.folder'`,
  ].join(' and ');

  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`,
    accessToken
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.files?.[0]?.id || null;
}

export async function uploadFileToGoogleDrive(params: {
  name: string;
  mimeType: string;
  content: Blob | string;
  parentFolderId?: string;
  description?: string;
  overwriteExisting?: boolean;
  accessToken?: string;
}): Promise<UploadedDriveFileReceipt> {
  const accessToken = params.accessToken || (await ensureGoogleDriveAccessToken());
  const safeName = sanitizeDriveFilename(params.name, 'mimi-file');
  const blob =
    params.content instanceof Blob
      ? params.content
      : new Blob([params.content], { type: params.mimeType || 'text/plain;charset=utf-8' });

  let existingId: string | null = null;
  if (params.overwriteExisting && params.parentFolderId) {
    existingId = await findExistingFileInFolder(safeName, params.parentFolderId, accessToken);
  }

  const metadata: Record<string, unknown> = {
    name: safeName,
    mimeType: params.mimeType || blob.type || 'application/octet-stream',
  };
  if (params.description) {
    metadata.description = params.description;
  }
  if (!existingId && params.parentFolderId) {
    metadata.parents = [params.parentFolderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', blob, safeName);

  const uploadUrl = existingId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
        existingId
      )}?uploadType=multipart&fields=id,name,mimeType,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,webViewLink`;

  const response = await driveFetch(uploadUrl, accessToken, {
    method: existingId ? 'PATCH' : 'POST',
    body: form,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Failed to save "${safeName}" to Google Drive (${response.status})${
        detail ? `: ${detail.slice(0, 160)}` : ''
      }`
    );
  }

  const saved = await response.json();
  return {
    id: saved.id,
    name: saved.name || safeName,
    mimeType: saved.mimeType || params.mimeType,
    webViewLink: saved.webViewLink || `https://drive.google.com/file/d/${saved.id}/view`,
    overwritten: Boolean(existingId),
  };
}

export async function saveBatchToGoogleDrive(params: {
  files: DriveUploadFileSpec[];
  targetFolderId?: string;
  targetFolderName?: string;
  subfolderPath?: string[];
  overwriteExisting?: boolean;
  onProgress?: (info: { current: number; total: number; fileName: string }) => void;
}): Promise<DriveBatchSaveResult> {
  const accessToken = await ensureGoogleDriveAccessToken();

  let currentFolderId = params.targetFolderId;
  let currentFolderName = params.targetFolderName || 'Mimi Archive';
  let currentFolderUrl = currentFolderId
    ? `https://drive.google.com/drive/folders/${currentFolderId}`
    : 'https://drive.google.com/drive/my-drive';

  const pathSegments =
    params.subfolderPath && params.subfolderPath.length > 0
      ? params.subfolderPath
      : currentFolderId
        ? []
        : ['Mimi Archive'];

  for (const segment of pathSegments) {
    const folder = await findOrCreateDriveFolder(segment, currentFolderId, accessToken);
    currentFolderId = folder.id;
    currentFolderName = folder.name;
    currentFolderUrl = folder.webViewLink;
  }

  const uploadedFiles: UploadedDriveFileReceipt[] = [];
  const total = params.files.length;

  for (let i = 0; i < total; i += 1) {
    const spec = params.files[i];
    params.onProgress?.({ current: i + 1, total, fileName: spec.name });
    const resolvedContent =
      typeof spec.content === 'function' ? await spec.content() : spec.content;
    const receipt = await uploadFileToGoogleDrive({
      name: spec.name,
      mimeType: spec.mimeType,
      content: resolvedContent,
      parentFolderId: currentFolderId,
      description: spec.description,
      overwriteExisting: params.overwriteExisting,
      accessToken,
    });
    uploadedFiles.push(receipt);
  }

  return {
    folderId: currentFolderId || 'root',
    folderName: currentFolderName,
    folderUrl: currentFolderUrl,
    uploadedFiles,
  };
}
