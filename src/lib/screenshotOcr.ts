import {
  BillingCycle,
  INDIAN_QUICK_ADD_APPS,
  inferCategory,
  SubscriptionCategory,
} from '../types';

export interface ParsedScreenshotResult {
  rawText: string;
  name: string;
  category: SubscriptionCategory | '';
  amount: string;
  date: string;
  billingCycle: BillingCycle | '';
  trial: boolean;
}

const APP_ALIASES: Array<{ match: string; name: string; category: SubscriptionCategory }> = [
  { match: 'hotstar', name: 'JioHotstar', category: 'Streaming' },
  { match: 'jiohotstar', name: 'JioHotstar', category: 'Streaming' },
  { match: 'prime video', name: 'Amazon Prime', category: 'Shopping' },
  { match: 'amazon prime', name: 'Amazon Prime', category: 'Shopping' },
  { match: 'youtube premium', name: 'YouTube Premium', category: 'Streaming' },
  { match: 'youtube', name: 'YouTube Premium', category: 'Streaming' },
  { match: 'netflix', name: 'Netflix', category: 'Streaming' },
  { match: 'spotify', name: 'Spotify', category: 'Music' },
  { match: 'apple one', name: 'Apple One', category: 'Cloud' },
  { match: 'icloud', name: 'iCloud+', category: 'Cloud' },
  { match: 'google one', name: 'Google One', category: 'Cloud' },
  { match: 'sonyliv', name: 'SonyLIV', category: 'Streaming' },
  { match: 'sony liv', name: 'SonyLIV', category: 'Streaming' },
  { match: 'zee5', name: 'ZEE5', category: 'Streaming' },
  { match: 'swiggy one', name: 'Swiggy One', category: 'Shopping' },
  { match: 'swiggy', name: 'Swiggy One', category: 'Shopping' },
  { match: 'zomato gold', name: 'Zomato Gold', category: 'Shopping' },
  { match: 'zomato', name: 'Zomato Gold', category: 'Shopping' },
  { match: 'jiocinema', name: 'JioHotstar', category: 'Streaming' },
  { match: 'chatgpt', name: 'ChatGPT Plus', category: 'Software' },
  { match: 'openai', name: 'ChatGPT Plus', category: 'Software' },
  { match: 'claude', name: 'Claude Pro', category: 'Software' },
  { match: 'anthropic', name: 'Claude Pro', category: 'Software' },
];

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function toIso(year: number, month: number, day: number): string {
  if (year < 2020 || year > 2040 || month < 1 || month > 12 || day < 1 || day > 31) {
    return '';
  }
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return '';
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractName(text: string): { name: string; category: SubscriptionCategory | '' } {
  const lower = text.toLowerCase();
  for (const app of INDIAN_QUICK_ADD_APPS) {
    if (lower.includes(app.name.toLowerCase())) {
      return { name: app.name, category: app.category };
    }
  }
  for (const alias of APP_ALIASES) {
    if (lower.includes(alias.match)) {
      return { name: alias.name, category: alias.category };
    }
  }
  return { name: '', category: '' };
}

const MONTH_AFTER_REGEX =
  /^[\s\-./,]*(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;

function formatAmountValue(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

function extractAmount(text: string): string {
  // Prefer explicit currency markers (₹, Rs, INR)
  const currencyRegex = /(?:₹|rs\.?|inr|usd|\$)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi;
  const matches: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = currencyRegex.exec(text)) !== null) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0 && val <= 100000) {
      matches.push(val);
    }
  }
  if (matches.length > 0) {
    // Pick the first sensible positive amount on the receipt
    const chosen = matches.find((v) => v >= 1) ?? matches[0];
    return formatAmountValue(chosen);
  }

  // Fallback: number next to Amount, Price, Total, Paid, or Debit,
  // allowing one misread symbol (e.g. "Amount X199" when ₹ is read as X)
  // while rejecting dates, years, phone numbers, and reference numbers.
  const keywordRegex =
    /\b(?:amount|price|total|paid|debit)\b(?:\s*[:=-]\s*|\s+)(?:(?:[^0-9A-Za-z\s+#]|[Xx])\s*|(?=[A-Za-z][0-9])[A-Za-z])?([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)(?![0-9A-Za-z])/gi;

  while ((m = keywordRegex.exec(text)) !== null) {
    const rawNum = m[1];
    const trailing = text.slice(m.index + m[0].length);

    // Reject dates (e.g. "15 Jan 2027", "15/01/2027", "15-01", "12.01.2027", "15 01 2027")
    if (MONTH_AFTER_REGEX.test(trailing)) continue;
    if (/^[-/.]\d/.test(trailing)) continue;
    if (/^\s+\d{1,2}\s+(?:19|20)\d{2}\b/.test(trailing)) continue;

    // Reject split phone / reference numbers (e.g. "98765 43210", "1234 5678")
    if (/^\s+\d{3,}\b/.test(trailing)) continue;

    const hasMoneyFormat = rawNum.includes(',') || rawNum.includes('.');
    const val = Number(rawNum.replace(/,/g, ''));
    if (!Number.isFinite(val) || val < 1 || val > 100000) continue;

    // Reject standalone 4-digit years written without comma or decimals
    if (!hasMoneyFormat && Number.isInteger(val) && val >= 1900 && val <= 2099) continue;

    return formatAmountValue(val);
  }

  return '';
}

function extractDate(text: string): string {
  // YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    const parsed = toIso(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (parsed) return parsed;
  }

  // DD MMM YYYY or DD MMM, YYYY (e.g. "15 Jan 2027")
  const dmyWord = text.match(
    /\b(0?[1-9]|[12]\d|3[01])[\s\-./]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[,\s\-./]+(20\d{2})\b/i
  );
  if (dmyWord) {
    const month = MONTHS[dmyWord[2].toLowerCase()];
    const parsed = toIso(Number(dmyWord[3]), month, Number(dmyWord[1]));
    if (parsed) return parsed;
  }

  // MMM DD, YYYY (e.g. "Jan 15, 2027")
  const mdyWord = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s\-./]+(0?[1-9]|[12]\d|3[01])[,\s\-./]+(20\d{2})\b/i
  );
  if (mdyWord) {
    const month = MONTHS[mdyWord[1].toLowerCase()];
    const parsed = toIso(Number(mdyWord[3]), month, Number(mdyWord[2]));
    if (parsed) return parsed;
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indian convention)
  const dmyNum = text.match(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](20\d{2})\b/);
  if (dmyNum) {
    const parsed = toIso(Number(dmyNum[3]), Number(dmyNum[2]), Number(dmyNum[1]));
    if (parsed) return parsed;
  }

  return '';
}

function extractCycle(text: string): BillingCycle | '' {
  const lower = text.toLowerCase();
  if (/\b(year|yearly|annual|annually|12\s*months?)\b/.test(lower)) return 'yearly';
  if (/\b(quarter|quarterly|3\s*months?)\b/.test(lower)) return 'quarterly';
  if (/\b(week|weekly|7\s*days?)\b/.test(lower)) return 'weekly';
  if (/\b(month|monthly|\/mo)\b/.test(lower)) return 'monthly';
  return '';
}

export function parseSubscriptionText(rawText: string): ParsedScreenshotResult {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  const { name, category } = extractName(clean);
  const amount = extractAmount(clean);
  const date = extractDate(clean);
  const billingCycle = extractCycle(clean);
  const trial = /\b(free\s+trial|trial\s+ends?|trial\s+period)\b/i.test(clean);

  return {
    rawText: clean,
    name,
    category: category || (name ? inferCategory(name) : ''),
    amount,
    date,
    billingCycle,
    trial,
  };
}

const MAX_OCR_FILE_BYTES = 5 * 1024 * 1024;
const MAX_OCR_WIDTH_PX = 1000;
const OCR_TIMEOUT_MS = 30000;

type TesseractWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;

let sharedWorkerPromise: Promise<TesseractWorker> | null = null;
let activeProgressCallback: ((progress: number, status: string) => void) | undefined;

async function resetSharedWorker() {
  const existing = sharedWorkerPromise;
  sharedWorkerPromise = null;
  if (!existing) return;
  try {
    const worker = await existing;
    await worker.terminate();
  } catch {
    // Ignore cleanup errors on failed worker
  }
}

async function getSharedWorker(): Promise<TesseractWorker> {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker('eng', 1, {
        logger: (m: { status?: string; progress?: number }) => {
          if (typeof m.progress === 'number' && activeProgressCallback) {
            const pct = Math.max(5, Math.min(98, Math.round(m.progress * 100)));
            const label =
              m.status === 'recognizing text'
                ? `Reading screenshot… ${pct}%`
                : 'Loading text reader in browser…';
            activeProgressCallback(pct, label);
          }
        },
      });
    })().catch((err) => {
      sharedWorkerPromise = null;
      throw err;
    });
  }
  return sharedWorkerPromise;
}

async function resizeImageForOcr(file: File): Promise<File | Blob> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';

    const finish = (result: File | Blob) => {
      URL.revokeObjectURL(url);
      resolve(result);
    };

    img.onerror = () => finish(file);
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height || width <= MAX_OCR_WIDTH_PX) {
        finish(file);
        return;
      }

      const scale = MAX_OCR_WIDTH_PX / width;
      const canvas = document.createElement('canvas');
      canvas.width = MAX_OCR_WIDTH_PX;
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finish(file);
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          finish(blob ?? file);
        },
        'image/jpeg',
        0.9
      );
    };

    img.src = url;
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(message));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function scanSubscriptionScreenshot(
  file: File,
  onProgress?: (progress: number, status: string) => void
): Promise<ParsedScreenshotResult> {
  const allowedOcrTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  if (!allowedOcrTypes.has(file.type.toLowerCase())) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > MAX_OCR_FILE_BYTES) {
    throw new Error('Image is too large (max 5 MB).');
  }

  onProgress?.(5, 'Preparing image on this device…');
  activeProgressCallback = onProgress;

  try {
    const preparedImage = await resizeImageForOcr(file);
    onProgress?.(10, 'Loading text reader in browser…');

    const worker = await withTimeout(
      getSharedWorker(),
      OCR_TIMEOUT_MS,
      'Loading the screenshot reader timed out. Check your connection and try again.'
    );

    const {
      data: { text },
    } = await withTimeout(
      worker.recognize(preparedImage),
      OCR_TIMEOUT_MS,
      'Reading this screenshot took too long. Try a smaller or clearer image.'
    );

    onProgress?.(100, 'Finished reading screenshot.');
    return parseSubscriptionText(text || '');
  } catch (err) {
    await resetSharedWorker();
    throw err instanceof Error
      ? err
      : new Error('Could not read this screenshot in your browser.');
  } finally {
    activeProgressCallback = undefined;
  }
}
