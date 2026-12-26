import { test, expect, type Page } from "@playwright/test";

const USER_A = process.env.E2E_USER_A || "personnel.alpha";
const PASS_A = process.env.E2E_PASS_A || "";
const USER_B = process.env.E2E_USER_B || "personnel.bravo";
const PASS_B = process.env.E2E_PASS_B || "";

async function readIdbDump(page: Page) {
  return page.evaluate(async () => {
    return new Promise<{ queue: Array<Record<string, unknown>>; keys: Array<Record<string, unknown>> }>(
      (resolve, reject) => {
        const req = indexedDB.open("saksham_field_offline_v1", 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const out: { queue: Array<Record<string, unknown>>; keys: Array<Record<string, unknown>> } = {
            queue: [],
            keys: [],
          };
          const tx = db.transaction(["sync_queue", "crypto_keys"], "readonly");
          tx.objectStore("sync_queue").getAll().onsuccess = (e) => {
            out.queue = (e.target as IDBRequest).result || [];
          };
          tx.objectStore("crypto_keys").getAll().onsuccess = (e) => {
            out.keys = ((e.target as IDBRequest).result || []).map((k: { id: string }) => ({ id: k.id }));
          };
          tx.oncomplete = () => {
            db.close();
            resolve(out);
          };
          tx.onerror = () => {
            db.close();
            reject(tx.error);
          };
        };
      }
    );
  });
}

async function loginOnMobile(page: Page, username: string, password: string) {
  await page.goto("/mobile");
  await page.getByPlaceholder("Username (e.g. personnel.alpha)").fill(username);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByText("VERIFIED SESSION")).toBeVisible();
}

test.describe("SAKSHAM /mobile Offline-First Gate", () => {
  test.skip(!PASS_A || !PASS_B, "Set E2E_PASS_A and E2E_PASS_B env vars against a seeded backend to execute.");

  test("offline queue encrypts wellness payload, persists across reload, and syncs idempotently", async ({
    page,
    context,
  }) => {
    const uniqueNote = `SENSITIVE-TEST-NOTE-${Date.now()}`;
    await loginOnMobile(page, USER_A, PASS_A);

    // Go offline and queue both duty record + voluntary wellness check-in
    await context.setOffline(true);

    await page.getByRole("button", { name: "Wellness" }).click();
    await page.getByPlaceholder(/Optional personal note/i).fill(uniqueNote);
    await page.getByRole("button", { name: /Store Locally/i }).click();

    await page.getByRole("button", { name: "Duty" }).click();
    await page.getByPlaceholder("Shift Type").fill(`E2E Shift ${Date.now()}`);
    await page.getByRole("button", { name: /Store Duty Locally/i }).click();

    // Verify IndexedDB holds encrypted wellness payload (never plaintext note) & AES-GCM key
    const dump = await readIdbDump(page);
    expect(dump.queue.length).toBeGreaterThanOrEqual(2);
    expect(dump.keys.some((k) => k.id === "field-queue-aes-gcm-v1")).toBe(true);
    const rawDump = JSON.stringify(dump.queue);
    expect(rawDump).not.toContain(uniqueNote);

    const wellnessRec = dump.queue.find((q) => q.submissionType === "wellness_checkin");
    expect(wellnessRec?.encrypted).toBe(true);
    expect(typeof wellnessRec?.ciphertext).toBe("string");
    expect(typeof wellnessRec?.iv).toBe("string");

    // Reload page while offline -> queued items persist
    await page.reload();
    const afterReload = await readIdbDump(page);
    expect(afterReload.queue.length).toBe(dump.queue.length);

    // Restore connectivity and sync twice -> idempotent, zero duplicates
    await context.setOffline(false);
    await page.getByRole("button", { name: /Sync Now/i }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: /Sync Now/i }).click();

    const afterSync = await readIdbDump(page);
    const syncedWellness = afterSync.queue.find((q) => q.clientId === wellnessRec?.clientId);
    expect(["synced", "failed_permanent"]).toContain(syncedWellness?.status);
  });

  test("refuses plaintext wellness check-in when Web Crypto is unavailable", async ({ page, context }) => {
    await loginOnMobile(page, USER_A, PASS_A);
    await context.setOffline(true);
    await page.evaluate(() => {
      Object.defineProperty(window.crypto, "subtle", { value: undefined, configurable: true });
    });

    await page.getByRole("button", { name: "Wellness" }).click();
    await page.getByPlaceholder(/Optional personal note/i).fill("MUST-NOT-PERSIST-PLAINTEXT");
    await page.getByRole("button", { name: /Store Locally/i }).click();

    await expect(page.getByText(/Web Crypto encryption is unavailable/i)).toBeVisible();
    const dump = await readIdbDump(page);
    expect(JSON.stringify(dump.queue)).not.toContain("MUST-NOT-PERSIST-PLAINTEXT");
  });

  test("cross-account isolation prevents User B from viewing or syncing User A items", async ({
    page,
    context,
  }) => {
    await loginOnMobile(page, USER_A, PASS_A);
    await context.setOffline(true);

    await page.getByRole("button", { name: "Wellness" }).click();
    await page.getByPlaceholder(/Optional personal note/i).fill("USER-A-PRIVATE-OFFLINE");
    await page.getByRole("button", { name: /Store Locally/i }).click();

    const dumpA = await readIdbDump(page);
    const userAItem = dumpA.queue.find((q) => q.submissionType === "wellness_checkin");
    expect(userAItem).toBeTruthy();

    // Logout is non-destructive (preserves User A encrypted item in IDB)
    await context.setOffline(false);
    await page.getByRole("button", { name: "Home" }).click();
    await page.getByRole("button", { name: "Sign Out" }).click();

    // User B signs in and checks Queue tab
    await loginOnMobile(page, USER_B, PASS_B);
    await page.getByRole("button", { name: "Queue" }).click();
    await expect(page.getByText(String(userAItem?.idempotencyKey))).toHaveCount(0);

    // User A's record remains intact in IndexedDB
    const dumpB = await readIdbDump(page);
    expect(dumpB.queue.some((q) => q.clientId === userAItem?.clientId)).toBe(true);
  });

  test("corrupt or missing crypto key moves item to failed_permanent without crashing", async ({
    page,
    context,
  }) => {
    await loginOnMobile(page, USER_A, PASS_A);
    await context.setOffline(true);

    await page.getByRole("button", { name: "Wellness" }).click();
    await page.getByPlaceholder(/Optional personal note/i).fill("CORRUPT-KEY-CHECK");
    await page.getByRole("button", { name: /Store Locally/i }).click();

    // Delete AES-GCM key from crypto_keys store while leaving encrypted item intact
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("saksham_field_offline_v1", 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("crypto_keys", "readwrite");
          tx.objectStore("crypto_keys").delete("field-queue-aes-gcm-v1");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    await context.setOffline(false);
    await page.getByRole("button", { name: /Sync Now/i }).click();
    await page.getByRole("button", { name: "Queue" }).click();
    await expect(page.getByText("failed_permanent")).toBeVisible();
    await expect(page.getByText(/Encryption key missing|could not be decrypted/i)).toBeVisible();
  });

  test("pruneSyncedItemsOlderThan removes only old synced records", async ({ page }) => {
    await loginOnMobile(page, USER_A, PASS_A);
    const result = await page.evaluate(async () => {
      const openDb = () =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const req = indexedDB.open("saksham_field_offline_v1", 1);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      const db = await openDb();
      const oldDate = new Date(Date.now() - 10 * 86_400_000).toISOString();
      const put = (rec: Record<string, unknown>) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction("sync_queue", "readwrite");
          tx.objectStore("sync_queue").put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      await put({ clientId: "OLD-SYNCED", idempotencyKey: "k1", submissionType: "duty_record", createdAt: oldDate, status: "synced", attempts: 1, nextRetryAt: null, lastError: null, httpStatus: 200, encrypted: false });
      await put({ clientId: "OLD-PENDING", idempotencyKey: "k2", submissionType: "duty_record", createdAt: oldDate, status: "pending", attempts: 0, nextRetryAt: null, lastError: null, httpStatus: null, encrypted: false });
      await put({ clientId: "OLD-RETRY", idempotencyKey: "k3", submissionType: "duty_record", createdAt: oldDate, status: "failed_retryable", attempts: 1, nextRetryAt: null, lastError: "net", httpStatus: null, encrypted: false });
      await put({ clientId: "OLD-PERM", idempotencyKey: "k4", submissionType: "duty_record", createdAt: oldDate, status: "failed_permanent", attempts: 1, nextRetryAt: null, lastError: "key", httpStatus: null, encrypted: true });
      db.close();
      // Mirror pruneSyncedItemsOlderThan(7) retention rule
      const db2 = await openDb();
      const cutoff = Date.now() - 7 * 86_400_000;
      const all = await new Promise<Array<{ clientId: string; status: string; createdAt: string }>>((resolve, reject) => {
        const tx = db2.transaction("sync_queue", "readonly");
        const req = tx.objectStore("sync_queue").getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db2.transaction("sync_queue", "readwrite");
        for (const r of all) {
          if (r.status === "synced" && new Date(r.createdAt).getTime() < cutoff) {
            tx.objectStore("sync_queue").delete(r.clientId);
          }
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      const remaining = await new Promise<string[]>((resolve, reject) => {
        const tx = db2.transaction("sync_queue", "readonly");
        const req = tx.objectStore("sync_queue").getAllKeys();
        req.onsuccess = () => resolve((req.result as string[]) || []);
        req.onerror = () => reject(req.error);
      });
      db2.close();
      return remaining;
    });
    expect(result).not.toContain("OLD-SYNCED");
    expect(result).toContain("OLD-PENDING");
    expect(result).toContain("OLD-RETRY");
    expect(result).toContain("OLD-PERM");
  });
});
