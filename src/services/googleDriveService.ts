import {
  clearGoogleDriveAccessToken,
  connectGoogleDriveAccount,
  getGoogleDriveAccessToken,
} from './firebase';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const DRIVE_PROXY_PATH = '/api/drive/proxy';
const GAPI_SCRIPT_URL = 'https://apis.google.com/js/api.js';
const MULTIPART_MAX_BYTES = 4 * 1024 * 1024; // Google Drive multipart upload limit is 5 MB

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
  content: Blob | string | (() => Promise<Blob | string | null>);
  description?: string;
  byteSizeHint?: number;
  optional?: boolean;
}

export interface UploadedDriveFileReceipt {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  overwritten: boolean;
}

export interface SkippedDriveFileNotice {
  name: string;
  reason: string;
}

export interface DriveBatchSaveResult {
  folderId: string;
  folderName: string;
  folderUrl: string;
  uploadedFiles: UploadedDriveFileReceipt[];
  skippedFiles?: SkippedDriveFileNotice[];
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

function normalizeDriveMimeType(mimeType?: string, fallback = 'application/octet-stream'): string {
  const cleaned = String(mimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return cleaned && cleaned.includes('/') ? cleaned : fallback;
}

function isNetworkFetchError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.name === 'TypeError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('network request failed')
  );
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

async function driveProxyFetch(
  targetUrl: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const proxyHeaders = new Headers(init.headers || {});
  proxyHeaders.set('Authorization', `Bearer ${accessToken}`);
  proxyHeaders.set('X-Drive-Target-Url', targetUrl);

  return fetch(DRIVE_PROXY_PATH, {
    method: init.method || 'GET',
    headers: proxyHeaders,
    body: init.body,
    credentials: 'same-origin',
  });
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const cleanToken = String(accessToken || '').trim();
  if (!cleanToken) {
    clearGoogleDriveAccessToken();
    const err = new Error('Your Google Drive session expired. Please reconnect Google Drive and try again.');
    (err as any).code = DRIVE_AUTH_EXPIRED_CODE;
    throw err;
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${cleanToken}`);

  let response: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(url, {
        ...init,
        headers,
        mode: 'cors',
        credentials: 'omit',
      });
      break;
    } catch (err) {
      lastError = err;
      if (!isNetworkFetchError(err)) {
        throw err;
      }
      if (attempt === 0) {
        await sleepMs(350);
      }
    }
  }

  // Fallback through same-origin Drive relay if browser extensions, CORS, or HTTP/2 block googleapis.com directly.
  if (!response && typeof window !== 'undefined' && isNetworkFetchError(lastError)) {
    try {
      response = await driveProxyFetch(url, cleanToken, init);
    } catch (proxyErr) {
      lastError = proxyErr;
    }
  }

  if (!response) {
    throw new Error(
      'Could not reach Google Drive. Please check your internet connection or disable content blockers for googleapis.com, then try again.'
    );
  }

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

  let targetId = picked.id;
  let targetMimeType = picked.mimeType;

  // Resolve Google Drive shortcuts to their real target file
  if (targetMimeType === 'application/vnd.google-apps.shortcut') {
    const metaRes = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(
        picked.id
      )}?fields=shortcutDetails(targetId,targetMimeType)&supportsAllDrives=true`,
      accessToken
    );
    if (metaRes.ok) {
      const meta = await metaRes.json().catch(() => null);
      if (meta?.shortcutDetails?.targetId) {
        targetId = String(meta.shortcutDetails.targetId);
        targetMimeType = String(meta.shortcutDetails.targetMimeType || targetMimeType);
      }
    }
  }

  const workspaceExport = resolveWorkspaceExportFormat(targetMimeType);

  let response: Response;
  let effectiveMime = targetMimeType;
  let effectiveName = picked.name;

  if (workspaceExport) {
    effectiveMime = workspaceExport.exportMime;
    if (!effectiveName.toLowerCase().endsWith(workspaceExport.extension)) {
      effectiveName = `${effectiveName}${workspaceExport.extension}`;
    }
    response = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(targetId)}/export?mimeType=${encodeURIComponent(
        workspaceExport.exportMime
      )}`,
      accessToken
    );
  } else {
    response = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(targetId)}?alt=media&supportsAllDrives=true`,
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
  const normalizedMime = normalizeDriveMimeType(effectiveMime || blob.type);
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
    driveId: targetId,
    name: effectiveName,
    mimeType: normalizedMime,
    webViewLink: picked.url || `https://drive.google.com/file/d/${targetId}/view`,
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
    )}&fields=files(id,name,webViewLink)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`,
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
    `${DRIVE_API_BASE}/files?fields=id,name,webViewLink&supportsAllDrives=true`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(metadata),
    }
  );

  if (!createRes.ok) {
    const detail = await createRes.text().catch(() => '');
    throw new Error(
      `Could not create folder "${safeName}" in Google Drive (${createRes.status}): ${detail.slice(0, 140)}`
    );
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
    `${DRIVE_API_BASE}/files?q=${encodeURIComponent(
      q
    )}&fields=files(id)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    accessToken
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.files?.[0]?.id || null;
}

/**
 * Builds an RFC 2387 `multipart/related` Blob required by Google Drive v3 `uploadType=multipart`.
 */
function buildMultipartRelatedBody(
  metadata: Record<string, unknown>,
  blob: Blob,
  cleanMimeType: string
): { body: Blob; contentType: string } {
  const boundary = `mimi_drive_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const metaPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${cleanMimeType}\r\n\r\n`;
  const closing = `\r\n--${boundary}--`;
  const body = new Blob([metaPart, blob, closing], {
    type: `multipart/related; boundary=${boundary}`,
  });
  return {
    body,
    contentType: `multipart/related; boundary=${boundary}`,
  };
}

async function uploadViaResumableSession(params: {
  metadata: Record<string, unknown>;
  blob: Blob;
  cleanMimeType: string;
  existingId: string | null;
  accessToken: string;
}): Promise<Response | null> {
  const initUrl = params.existingId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
        params.existingId
      )}?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,webViewLink`;

  const initRes = await driveFetch(initUrl, params.accessToken, {
    method: params.existingId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': params.cleanMimeType,
      'X-Upload-Content-Length': String(params.blob.size),
    },
    body: JSON.stringify(params.metadata),
  });

  if (!initRes.ok) {
    return initRes;
  }

  const uploadLocation = initRes.headers.get('location') || initRes.headers.get('Location');
  if (!uploadLocation) {
    return null;
  }

  return driveFetch(uploadLocation, params.accessToken, {
    method: 'PUT',
    headers: {
      'Content-Type': params.cleanMimeType,
    },
    body: params.blob,
  });
}

async function uploadViaTwoStepMedia(params: {
  metadata: Record<string, unknown>;
  blob: Blob;
  cleanMimeType: string;
  existingId: string | null;
  accessToken: string;
}): Promise<Response> {
  let fileId = params.existingId;
  if (!fileId) {
    const createMetaRes = await driveFetch(
      `${DRIVE_API_BASE}/files?fields=id&supportsAllDrives=true`,
      params.accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(params.metadata),
      }
    );
    if (!createMetaRes.ok) {
      return createMetaRes;
    }
    const created = await createMetaRes.json();
    fileId = String(created.id || '');
  }

  return driveFetch(
    `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
      fileId
    )}?uploadType=media&supportsAllDrives=true&fields=id,name,mimeType,webViewLink`,
    params.accessToken,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': params.cleanMimeType,
      },
      body: params.blob,
    }
  );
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
  const cleanMimeType = normalizeDriveMimeType(
    params.mimeType || (params.content instanceof Blob ? params.content.type : undefined),
    typeof params.content === 'string' ? 'text/plain' : 'application/octet-stream'
  );
  const blob =
    params.content instanceof Blob
      ? params.content
      : new Blob([params.content], { type: params.mimeType || `${cleanMimeType};charset=utf-8` });

  let existingId: string | null = null;
  if (params.overwriteExisting && params.parentFolderId) {
    existingId = await findExistingFileInFolder(safeName, params.parentFolderId, accessToken);
  }

  const metadata: Record<string, unknown> = {
    name: safeName,
    mimeType: cleanMimeType,
  };
  if (params.description) {
    metadata.description = params.description;
  }
  if (!existingId && params.parentFolderId) {
    metadata.parents = [params.parentFolderId];
  }

  let response: Response | null = null;

  // Files > 4 MB must use Google Drive Resumable Uploads (multipart is capped at 5 MB).
  if (blob.size > MULTIPART_MAX_BYTES) {
    response = await uploadViaResumableSession({
      metadata,
      blob,
      cleanMimeType,
      existingId,
      accessToken,
    });
  } else {
    const { body, contentType } = buildMultipartRelatedBody(metadata, blob, cleanMimeType);
    const uploadUrl = existingId
      ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
          existingId
        )}?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink`
      : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,webViewLink`;

    try {
      response = await driveFetch(uploadUrl, accessToken, {
        method: existingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': contentType },
        body,
      });
    } catch (err) {
      if ((err as any)?.code === DRIVE_AUTH_EXPIRED_CODE) {
        throw err;
      }
      response = null;
    }
  }

  // Fallback to 2-step metadata + raw media upload if multipart or resumable Location header was unavailable
  if (!response) {
    response = await uploadViaTwoStepMedia({
      metadata,
      blob,
      cleanMimeType,
      existingId,
      accessToken,
    });
  }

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
    mimeType: saved.mimeType || cleanMimeType,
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
  const skippedFiles: SkippedDriveFileNotice[] = [];
  const total = params.files.length;

  for (let i = 0; i < total; i += 1) {
    const spec = params.files[i];
    params.onProgress?.({ current: i + 1, total, fileName: spec.name });

    let resolvedContent: Blob | string | null;
    try {
      resolvedContent = typeof spec.content === 'function' ? await spec.content() : spec.content;
    } catch (err: any) {
      if (spec.optional) {
        skippedFiles.push({
          name: spec.name,
          reason: err?.message || 'Source media could not be read for export.',
        });
        continue;
      }
      throw new Error(
        `Could not prepare "${spec.name}" for Google Drive: ${err?.message || 'Unable to read source file.'}`
      );
    }

    if (resolvedContent === null || resolvedContent === undefined) {
      if (spec.optional) {
        skippedFiles.push({
          name: spec.name,
          reason: 'Remote media was unavailable or restricted by its host.',
        });
        continue;
      }
      throw new Error(`Could not prepare "${spec.name}" for Google Drive.`);
    }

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
    ...(skippedFiles.length > 0 ? { skippedFiles } : {}),
  };
}

export interface DriveBatchDeleteResult {
  deletedIds: string[];
  failed: Array<{ id: string; reason: string }>;
}

/**
 * Permanently deletes a single file from Google Drive.
 * Callers MUST present an explicit user confirmation dialog before invoking.
 */
export async function deleteFileFromGoogleDrive(
  fileId: string,
  accessToken?: string
): Promise<void> {
  const token = accessToken || (await ensureGoogleDriveAccessToken());
  const cleanId = String(fileId || '').trim();
  if (!cleanId) {
    throw new Error('Missing Google Drive file ID.');
  }

  const response = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(cleanId)}?supportsAllDrives=true`,
    token,
    { method: 'DELETE' }
  );

  // 204 No Content / 200 OK = deleted; 404 = already deleted
  if (!response.ok && response.status !== 404) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `Failed to delete file from Google Drive (${response.status})${
        detail ? `: ${detail.slice(0, 160)}` : ''
      }`
    );
  }
}

/**
 * Permanently deletes one or more files from Google Drive.
 * Callers MUST present an explicit user confirmation dialog before invoking.
 */
export async function deleteFilesFromGoogleDrive(
  fileIds: string[],
  accessToken?: string
): Promise<DriveBatchDeleteResult> {
  const token = accessToken || (await ensureGoogleDriveAccessToken());
  const deletedIds: string[] = [];
  const failed: Array<{ id: string; reason: string }> = [];

  for (const id of fileIds) {
    try {
      await deleteFileFromGoogleDrive(id, token);
      deletedIds.push(id);
    } catch (err: any) {
      if (err?.code === DRIVE_AUTH_EXPIRED_CODE) {
        throw err;
      }
      failed.push({
        id,
        reason: err?.message || 'Could not delete file from Google Drive.',
      });
    }
  }

  return { deletedIds, failed };
}
