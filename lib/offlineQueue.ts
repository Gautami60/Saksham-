"use client";

/**
 * Durable IndexedDB + Web Crypto (AES-GCM) offline queue for SAKSHAM field workflows.
 *
 * Supported types ONLY:
 * - "duty_record"      -> POST /api/v1/operational/ingest (server idempotencyKey)
 * - "wellness_checkin" -> POST /api/v1/wellness/checkins (server checkin_code idempotency)
 *
 * Never stores passwords, auth tokens, or session cookies.
 */

export type OfflineSubmissionType = "duty_record" | "wellness_checkin";

export type OfflineItemStatus =
  | "pending"
  | "syncing"
  | "synced"
  | "failed_retryable"
  | "failed_permanent";

export interface DutyRecordOfflinePayload {
  sourceCode: string;
  pseudonymId: string;
  dutyDate: string;
  shiftType: string;
  durationHours: number;
  isNightDuty: boolean;
  restHoursAfter: number;
  trainingLoadLevel: "Low" | "Moderate" | "High";
  deploymentCategory?: string;
}

export interface WellnessOfflinePayload {
  id: string;
  date: string;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  physicalFatigue: 1 | 2 | 3 | 4 | 5;
  workloadManageability: 1 | 2 | 3 | 4 | 5;
  recoverySatisfaction: 1 | 2 | 3 | 4 | 5;
  voluntaryNote: string;
  urgentSupportRequested: boolean;
  consentVerified: boolean;
}

export type OfflineQueuePayload = DutyRecordOfflinePayload | WellnessOfflinePayload;

export interface OfflineQueueItem {
  clientId: string;
  ownerUserId: string | null;
  idempotencyKey: string;
  submissionType: OfflineSubmissionType;
  createdAt: string;
  status: OfflineItemStatus;
  attempts: number;
  nextRetryAt: string | null;
  lastError: string | null;
  httpStatus: number | null;
  encrypted: boolean;
  payload?: OfflineQueuePayload; // Cleared in memory after encryption on disk
}

interface StoredQueueRecord {
  clientId: string;
  ownerUserId?: string | null;
  idempotencyKey: string;
  submissionType: OfflineSubmissionType;
  createdAt: string;
  status: OfflineItemStatus;
  attempts: number;
  nextRetryAt: string | null;
  lastError: string | null;
  httpStatus: number | null;
  encrypted: boolean;
  iv?: string;
  ciphertext?: string;
  plaintextPayload?: OfflineQueuePayload;
}

export class PermanentQueueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentQueueError";
  }
}

const DB_NAME = "saksham_field_offline_v1";
const DB_VERSION = 1;
const STORE_QUEUE = "sync_queue";
const STORE_KEYS = "crypto_keys";
const DEVICE_KEY_ID = "field-queue-aes-gcm-v1";

export const MAX_SYNC_RETRIES = 5;
const BASE_BACKOFF_MS = 2000;

let activeSyncPromise: Promise<SyncSummary> | null = null;

export interface SyncSummary {
  attempted: number;
  synced: number;
  failedRetryable: number;
  failedPermanent: number;
  skippedLocked: boolean;
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function assertBrowserStorage(): void {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is unavailable in this browser environment.");
  }
}

function openDatabase(): Promise<IDBDatabase> {
  assertBrowserStorage();
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const store = db.createObjectStore(STORE_QUEUE, { keyPath: "clientId" });
        store.createIndex("by_status", "status", { unique: false });
        store.createIndex("by_createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_KEYS)) {
        db.createObjectStore(STORE_KEYS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB."));
  });
}

async function getOrCreateAesKey(db: IDBDatabase, allowCreate = true): Promise<CryptoKey | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return null;
  }

  const existing = await new Promise<CryptoKey | null>((resolve, reject) => {
    const tx = db.transaction(STORE_KEYS, "readonly");
    const req = tx.objectStore(STORE_KEYS).get(DEVICE_KEY_ID);
    req.onsuccess = () => resolve((req.result?.key as CryptoKey | undefined) ?? null);
    req.onerror = () => reject(req.error || new Error("Failed to read encryption key."));
  });
  if (existing) return existing;
  if (!allowCreate) {
    throw new PermanentQueueError("Encryption key missing; queued submission preserved without deletion.");
  }

  const newKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false, // Non-extractable key
    ["encrypt", "decrypt"]
  );

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_KEYS, "readwrite");
    tx.objectStore(STORE_KEYS).put({ id: DEVICE_KEY_ID, key: newKey });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to store encryption key."));
  });

  return newKey;
}

async function encryptPayload(
  db: IDBDatabase,
  payload: OfflineQueuePayload,
  submissionType: OfflineSubmissionType
): Promise<{ encrypted: boolean; iv?: string; ciphertext?: string; plaintextPayload?: OfflineQueuePayload }> {
  const key = await getOrCreateAesKey(db);
  if (!key) {
    if (submissionType === "wellness_checkin") {
      throw new PermanentQueueError(
        "Web Crypto encryption is unavailable in this browser. Sensitive wellness check-ins cannot be stored offline unencrypted."
      );
    }
    return { encrypted: false, plaintextPayload: payload };
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return {
    encrypted: true,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
  };
}

async function decryptPayload(db: IDBDatabase, record: StoredQueueRecord): Promise<OfflineQueuePayload> {
  if (!record.encrypted) {
    if (!record.plaintextPayload) {
      throw new PermanentQueueError("Missing offline payload.");
    }
    return record.plaintextPayload;
  }
  const key = await getOrCreateAesKey(db, false);
  if (!key || !record.iv || !record.ciphertext) {
    throw new PermanentQueueError("Web Crypto key unavailable or queued record corrupted.");
  }
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(record.iv) },
      key,
      base64ToBytes(record.ciphertext)
    );
    return JSON.parse(new TextDecoder().decode(decrypted)) as OfflineQueuePayload;
  } catch {
    throw new PermanentQueueError("Queued record could not be decrypted; preserved for manual inspection or discard.");
  }
}

function toPublicItem(record: StoredQueueRecord): OfflineQueueItem {
  return {
    clientId: record.clientId,
    ownerUserId: record.ownerUserId ?? null,
    idempotencyKey: record.idempotencyKey,
    submissionType: record.submissionType,
    createdAt: record.createdAt,
    status: record.status,
    attempts: record.attempts,
    nextRetryAt: record.nextRetryAt,
    lastError: record.lastError,
    httpStatus: record.httpStatus,
    encrypted: record.encrypted,
  };
}

export async function enqueueOfflineSubmission(
  submissionType: OfflineSubmissionType,
  payload: OfflineQueuePayload,
  explicitIdempotencyKey?: string,
  ownerUserId?: string | null
): Promise<OfflineQueueItem> {
  const db = await openDatabase();
  try {
    const clientId = generateId("OFF");
    const idempotencyKey =
      explicitIdempotencyKey ||
      (submissionType === "wellness_checkin"
        ? (payload as WellnessOfflinePayload).id
        : generateId("IDEM"));

    const sealed = await encryptPayload(db, payload, submissionType);
    const record: StoredQueueRecord = {
      clientId,
      ownerUserId: ownerUserId ?? null,
      idempotencyKey,
      submissionType,
      createdAt: new Date().toISOString(),
      status: "pending",
      attempts: 0,
      nextRetryAt: null,
      lastError: null,
      httpStatus: null,
      ...sealed,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Failed to persist queued item."));
    });
    return toPublicItem(record);
  } finally {
    db.close();
  }
}

export async function listOfflineQueueItems(ownerUserId?: string | null): Promise<OfflineQueueItem[]> {
  const db = await openDatabase();
  try {
    const records = await new Promise<StoredQueueRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as StoredQueueRecord[]) || []);
      req.onerror = () => reject(req.error || new Error("Failed to read offline queue."));
    });
    return records
      .filter((r) => (ownerUserId ? r.ownerUserId === ownerUserId : !r.ownerUserId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicItem);
  } finally {
    db.close();
  }
}

export async function pruneSyncedItemsOlderThan(days = 7): Promise<number> {
  const db = await openDatabase();
  const cutoff = Date.now() - Math.max(1, days) * 86_400_000;
  try {
    const records = await new Promise<StoredQueueRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as StoredQueueRecord[]) || []);
      req.onerror = () => reject(req.error || new Error("Failed to scan offline queue."));
    });
    const toDelete = records.filter(
      (r) => r.status === "synced" && new Date(r.createdAt).getTime() < cutoff
    );
    if (toDelete.length === 0) return 0;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      const store = tx.objectStore(STORE_QUEUE);
      for (const r of toDelete) store.delete(r.clientId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Failed to prune synced records."));
    });
    return toDelete.length;
  } finally {
    db.close();
  }
}

export async function removeOfflineQueueItem(clientId: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).delete(clientId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Failed to delete queued item."));
    });
  } finally {
    db.close();
  }
}

export async function resetItemForManualRetry(clientId: string): Promise<void> {
  const db = await openDatabase();
  try {
    const rec = await new Promise<StoredQueueRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).get(clientId);
      req.onsuccess = () => resolve(req.result as StoredQueueRecord | undefined);
      req.onerror = () => reject(req.error || new Error("Failed to read queued item."));
    });
    if (!rec || rec.status === "synced") return;
    rec.status = "pending";
    rec.nextRetryAt = null;
    rec.lastError = null;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Failed to reset item for retry."));
    });
  } finally {
    db.close();
  }
}

function classifyFailureStatus(httpStatus: number | null): "failed_retryable" | "failed_permanent" {
  if (httpStatus == null) return "failed_retryable"; // Network offline / interrupted request
  if (httpStatus === 408 || httpStatus === 429 || httpStatus >= 500) return "failed_retryable";
  // 400, 401 (expired session), 403 (revoked permission/consent), 409 (conflict), 422 (validation)
  return "failed_permanent";
}

function computeBackoffMs(attempts: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1), 60_000);
}

export type OfflineDispatchFn = (
  item: OfflineQueueItem,
  payload: OfflineQueuePayload
) => Promise<void>;

export async function processOfflineSyncQueue(
  dispatch: OfflineDispatchFn,
  options?: { ignoreBackoff?: boolean; ownerUserId?: string | null }
): Promise<SyncSummary> {
  if (activeSyncPromise) {
    return {
      attempted: 0,
      synced: 0,
      failedRetryable: 0,
      failedPermanent: 0,
      skippedLocked: true,
    };
  }

  activeSyncPromise = (async () => {
    const summary: SyncSummary = {
      attempted: 0,
      synced: 0,
      failedRetryable: 0,
      failedPermanent: 0,
      skippedLocked: false,
    };

    const db = await openDatabase();
    try {
      const records = await new Promise<StoredQueueRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_QUEUE, "readonly");
        const req = tx.objectStore(STORE_QUEUE).getAll();
        req.onsuccess = () => resolve((req.result as StoredQueueRecord[]) || []);
        req.onerror = () => reject(req.error || new Error("Failed to read offline queue."));
      });

      const now = Date.now();
      const saveRecord = (rec: StoredQueueRecord) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_QUEUE, "readwrite");
          tx.objectStore(STORE_QUEUE).put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error("Failed to update queued item."));
        });

      for (const rec of records.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
        if (options?.ownerUserId && rec.ownerUserId && rec.ownerUserId !== options.ownerUserId) continue;
        if (rec.status === "synced" || rec.status === "failed_permanent") continue;
        // Recover interrupted "syncing" items left over from tab close / crash
        if (
          !options?.ignoreBackoff &&
          rec.status === "failed_retryable" &&
          rec.nextRetryAt &&
          new Date(rec.nextRetryAt).getTime() > now
        ) {
          continue;
        }

        summary.attempted += 1;
        rec.status = "syncing";
        rec.attempts += 1;
        await saveRecord(rec);

        try {
          const payload = await decryptPayload(db, rec);
          await dispatch(toPublicItem(rec), payload);
          rec.status = "synced";
          rec.lastError = null;
          rec.httpStatus = 200;
          rec.nextRetryAt = null;
          await saveRecord(rec);
          summary.synced += 1;
        } catch (err) {
          const status =
            err && typeof err === "object" && "status" in err && typeof err.status === "number"
              ? err.status
              : null;
          const message = err instanceof Error ? err.message : "Synchronization failed.";
          const isPermanentClientError = err instanceof PermanentQueueError;
          const classification = isPermanentClientError ? "failed_permanent" : classifyFailureStatus(status);

          if (classification === "failed_retryable" && rec.attempts < MAX_SYNC_RETRIES) {
            rec.status = "failed_retryable";
            rec.nextRetryAt = new Date(Date.now() + computeBackoffMs(rec.attempts)).toISOString();
            summary.failedRetryable += 1;
          } else {
            rec.status = "failed_permanent";
            rec.nextRetryAt = null;
            summary.failedPermanent += 1;
          }
          rec.httpStatus = status;
          rec.lastError = message;
          await saveRecord(rec);
        }
      }
    } finally {
      db.close();
    }
    return summary;
  })();

  try {
    return await activeSyncPromise;
  } finally {
    activeSyncPromise = null;
  }
}
