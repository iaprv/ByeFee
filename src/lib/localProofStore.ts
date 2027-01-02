const DB_NAME = 'byefee-device-proofs';
const STORE_NAME = 'proofs';
const DB_VERSION = 1;
const LEGACY_PREFIX = 'byefee-proof-';

export const MAX_LOCAL_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB local-only limit

export const ALLOWED_PROOF_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.gif,.pdf,.eml,.txt,image/png,image/jpeg,image/webp,image/gif,application/pdf,message/rfc822,text/plain';

const ALLOWED_PROOF_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'message/rfc822',
  'text/plain',
]);

const PREVIEWABLE_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_PROOF_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.eml',
  '.txt',
]);

const BLOCKED_PROOF_MIME_TYPES = new Set([
  'text/html',
  'image/svg+xml',
  'application/xhtml+xml',
  'text/javascript',
  'application/javascript',
  'application/xml',
  'text/xml',
]);

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return '';
  return name.slice(dot).toLowerCase();
}

export function isAllowedProofFile(file: { name: string; type: string }): boolean {
  const ext = getFileExtension(file.name || '');
  const mime = (file.type || '').trim().toLowerCase();
  if (mime && BLOCKED_PROOF_MIME_TYPES.has(mime)) return false;
  if (mime) {
    if (!ALLOWED_PROOF_MIME_TYPES.has(mime)) return false;
    return !ext || ALLOWED_PROOF_EXTENSIONS.has(ext);
  }
  return ALLOWED_PROOF_EXTENSIONS.has(ext);
}

export function isSafeProofDataUrl(dataUrl: string): boolean {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return false;
  const match = /^data:([a-zA-Z0-9.+/-]*)(;[a-zA-Z0-9=._-]+)*,/.exec(dataUrl);
  if (!match) return false;
  const mime = (match[1] || '').toLowerCase();
  if (mime && BLOCKED_PROOF_MIME_TYPES.has(mime)) return false;
  return (
    mime === '' ||
    mime === 'application/octet-stream' ||
    ALLOWED_PROOF_MIME_TYPES.has(mime)
  );
}

export function isPreviewableProofImage(record: { type: string; dataUrl: string }): boolean {
  const mime = (record.type || '').trim().toLowerCase();
  if (!PREVIEWABLE_IMAGE_MIMES.has(mime)) return false;
  return (
    record.dataUrl.startsWith('data:image/png;') ||
    record.dataUrl.startsWith('data:image/jpeg;') ||
    record.dataUrl.startsWith('data:image/webp;') ||
    record.dataUrl.startsWith('data:image/gif;')
  );
}

export interface DeviceProofRecord {
  key: string;
  name: string;
  type: string;
  size: number;
  savedOn: string;
  dataUrl: string;
}

function makeKey(uid: string, subId: string): string {
  return `${LEGACY_PREFIX}${uid}-${subId}`;
}

function openProofDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open local proof store'));
  });
}

export async function saveDeviceProof(
  uid: string,
  subId: string,
  input: { name: string; type: string; size: number; savedOn: string; dataUrl: string }
): Promise<boolean> {
  if (!isSafeProofDataUrl(input.dataUrl)) {
    return false;
  }
  const key = makeKey(uid, subId);
  const record: DeviceProofRecord = {
    key,
    name: input.name,
    type: input.type || 'application/octet-stream',
    size: input.size,
    savedOn: input.savedOn,
    dataUrl: input.dataUrl,
  };

  try {
    const db = await openProofDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    // Clean up any older localStorage copy so we don't store it twice
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore cleanup errors
    }
    return true;
  } catch {
    // Fallback to localStorage for small files (< 1 MB)
    try {
      if (input.size <= 950_000) {
        localStorage.setItem(key, JSON.stringify(record));
        return true;
      }
    } catch {
      // Storage full
    }
    return false;
  }
}

export async function getDeviceProof(
  uid: string,
  subId: string
): Promise<DeviceProofRecord | null> {
  const key = makeKey(uid, subId);
  try {
    const db = await openProofDb();
    const record = await new Promise<DeviceProofRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as DeviceProofRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record && record.dataUrl && record.name && isSafeProofDataUrl(record.dataUrl)) return record;
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeviceProofRecord> & { data?: string };
    const dataUrl = typeof parsed.dataUrl === 'string' ? parsed.dataUrl : parsed.data;
    if (typeof parsed.name === 'string' && typeof dataUrl === 'string' && isSafeProofDataUrl(dataUrl)) {
      return {
        key,
        name: parsed.name,
        type: typeof parsed.type === 'string' ? parsed.type : '',
        size: typeof parsed.size === 'number' ? parsed.size : 0,
        savedOn: typeof parsed.savedOn === 'string' ? parsed.savedOn : '',
        dataUrl,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export async function deleteDeviceProof(uid: string, subId: string): Promise<void> {
  const key = makeKey(uid, subId);
  try {
    const db = await openProofDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB removal errors
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore localStorage removal errors
  }
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
