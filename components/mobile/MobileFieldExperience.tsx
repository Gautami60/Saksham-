"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  Lock,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import {
  enqueueOfflineSubmission,
  listOfflineQueueItems,
  processOfflineSyncQueue,
  removeOfflineQueueItem,
  resetItemForManualRetry,
  type DutyRecordOfflinePayload,
  type OfflineQueueItem,
  type WellnessOfflinePayload,
} from "@/lib/offlineQueue";
import { sakshamApi } from "@/services/apiClient";
import { cn } from "@/lib/utils";

type MobileTab = "overview" | "checkin" | "duty" | "queue" | "support";

export function MobileFieldExperience() {
  const { authenticated, currentUser, login, logout, role, consents, toggleConsent } = useSakshamSession();

  const [activeTab, setActiveTab] = useState<MobileTab>("overview");
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [queueItems, setQueueItems] = useState<OfflineQueueItem[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ kind: "info" | "ok" | "err"; text: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Real auth form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Wellness check-in state
  const [sleepQ, setSleepQ] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [fatigueQ, setFatigueQ] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [workloadQ, setWorkloadQ] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [recoveryQ, setRecoveryQ] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = useState("");
  const [urgent, setUrgent] = useState(false);

  // Duty record state
  const [dutyPseudonym, setDutyPseudonym] = useState("PSK-7402-ALPHA");
  const [dutyDate, setDutyDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftType, setShiftType] = useState("Day Watch");
  const [durationHours, setDurationHours] = useState("8");
  const [restHours, setRestHours] = useState("7");
  const [isNightDuty, setIsNightDuty] = useState(false);
  const [trainingLoad, setTrainingLoad] = useState<"Low" | "Moderate" | "High">("Moderate");

  const refreshQueue = useCallback(async () => {
    try {
      const items = await listOfflineQueueItems(currentUser?.id ?? null);
      setQueueItems(items);
      setStorageError(null);
    } catch (err) {
      setStorageError(err instanceof Error ? err.message : "IndexedDB storage unavailable.");
    }
  }, [currentUser?.id]);

  const runSync = useCallback(
    async (ignoreBackoff = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatusBanner({ kind: "info", text: "Device is offline. Queued items remain stored locally." });
        return;
      }
      setSyncing(true);
      try {
        const summary = await processOfflineSyncQueue(
          async (item, payload) => {
            if (item.submissionType === "wellness_checkin") {
              const p = payload as WellnessOfflinePayload;
              await sakshamApi.submitWellnessCheckIn(p);
            } else {
              const d = payload as DutyRecordOfflinePayload;
              await sakshamApi.ingestOperationalJson({
                sourceCode: d.sourceCode,
                idempotencyKey: item.idempotencyKey,
                records: [
                  {
                    pseudonymId: d.pseudonymId,
                    dutyDate: d.dutyDate,
                    shiftType: d.shiftType,
                    durationHours: d.durationHours,
                    isNightDuty: d.isNightDuty,
                    restHoursAfter: d.restHoursAfter,
                    trainingLoadLevel: d.trainingLoadLevel,
                    deploymentCategory: d.deploymentCategory,
                  },
                ],
              });
            }
          },
          { ignoreBackoff, ownerUserId: currentUser?.id ?? null }
        );
        await refreshQueue();
        if (summary.skippedLocked) {
          setStatusBanner({ kind: "info", text: "Synchronization already in progress." });
        } else if (summary.attempted === 0) {
          setStatusBanner({ kind: "info", text: "No pending items eligible for synchronization." });
        } else if (summary.failedPermanent > 0 || summary.failedRetryable > 0) {
          setStatusBanner({
            kind: "err",
            text: `Synced ${summary.synced}, ${summary.failedRetryable} retryable, ${summary.failedPermanent} requiring attention.`,
          });
        } else {
          setStatusBanner({ kind: "ok", text: `Server confirmed ${summary.synced} submission(s).` });
        }
      } catch (err) {
        setStatusBanner({
          kind: "err",
          text: err instanceof Error ? err.message : "Synchronization failed.",
        });
      } finally {
        setSyncing(false);
      }
    },
    [currentUser?.id, refreshQueue]
  );

  useEffect(() => {
    void refreshQueue();
    const handleOnline = () => {
      setIsOnline(true);
      void runSync(false);
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshQueue, runSync]);

  const pendingCount = queueItems.filter((i) => i.status === "pending" || i.status === "failed_retryable").length;
  const syncingCount = queueItems.filter((i) => i.status === "syncing").length;
  const syncedCount = queueItems.filter((i) => i.status === "synced").length;
  const failedCount = queueItems.filter((i) => i.status === "failed_permanent").length;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setStatusBanner(null);
    try {
      await login(username.trim(), password);
      setPassword("");
      setStatusBanner({ kind: "ok", text: "Authenticated via server session cookie." });
    } catch (err) {
      setStatusBanner({ kind: "err", text: err instanceof Error ? err.message : "Sign-in failed." });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    const checkinId = `CHK-${Date.now()}-${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
    const payload: WellnessOfflinePayload = {
      id: checkinId,
      date: new Date().toISOString().slice(0, 10),
      sleepQuality: sleepQ,
      physicalFatigue: fatigueQ,
      workloadManageability: workloadQ,
      recoverySatisfaction: recoveryQ,
      voluntaryNote: note.trim(),
      urgentSupportRequested: urgent,
      consentVerified: true,
    };

    try {
      await enqueueOfflineSubmission("wellness_checkin", payload, checkinId, currentUser?.id ?? null);
      setNote("");
      setUrgent(false);
      await refreshQueue();
      if (isOnline && authenticated) {
        await runSync(true);
      } else {
        setStatusBanner({
          kind: "info",
          text: "Stored locally in IndexedDB (not yet confirmed by server). Will sync when online and signed in.",
        });
      }
    } catch (err) {
      setStatusBanner({ kind: "err", text: err instanceof Error ? err.message : "Failed to save check-in locally." });
    }
  };

  const handleDutySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    const payload: DutyRecordOfflinePayload = {
      sourceCode: "SRC-CSV-EXH",
      pseudonymId: dutyPseudonym.trim(),
      dutyDate,
      shiftType: shiftType.trim(),
      durationHours: Number(durationHours),
      isNightDuty,
      restHoursAfter: Number(restHours),
      trainingLoadLevel: trainingLoad,
    };

    try {
      await enqueueOfflineSubmission("duty_record", payload, undefined, currentUser?.id ?? null);
      await refreshQueue();
      if (isOnline && authenticated) {
        await runSync(true);
      } else {
        setStatusBanner({
          kind: "info",
          text: "Duty record stored locally in IndexedDB (awaiting server confirmation).",
        });
      }
    } catch (err) {
      setStatusBanner({ kind: "err", text: err instanceof Error ? err.message : "Failed to queue duty record." });
    }
  };

  return (
    <div className="min-h-screen bg-[#060908] text-[#ECEEE8] bg-tactical-grid flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] flex items-center justify-between mb-4 text-xs font-mono text-[#92998B]">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 hover:text-[#B4D477]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Platform
        </Link>
        <span className="text-[#C2B99B]">OFFLINE-CAPABLE FIELD VIEW</span>
      </div>

      <div className="w-full max-w-[440px] rounded-[28px] bg-[#101510] border border-[rgba(180,212,119,0.28)] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col min-h-[720px] max-h-[840px]">
        {/* Connectivity Header */}
        <div className="px-5 py-3 bg-[#080B08] border-b border-[rgba(180,195,155,0.14)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandEmblem size={24} animated={false} />
            <span className="font-display text-xs font-semibold tracking-[0.18em]">SAKSHAM FIELD</span>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] border",
              isOnline
                ? "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
                : "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40"
            )}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {isOnline ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        {/* Durable Sync Status Strip */}
        <div className="px-4 py-2 bg-[#171E17] border-b border-[rgba(180,195,155,0.12)] flex items-center justify-between text-[10px] font-mono">
          <span className="text-[#C2B99B]">
            P:{pendingCount} · S:{syncingCount} · OK:{syncedCount} · Err:{failedCount}
          </span>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void runSync(true)}
            className="inline-flex items-center gap-1 text-[#B4D477] hover:underline cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {storageError && (
            <div className="rounded-xl p-3 bg-[#D76B57]/15 border border-[#D76B57]/40 text-xs text-[#D76B57] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{storageError}</span>
            </div>
          )}

          {statusBanner && (
            <div
              className={cn(
                "rounded-xl p-3 text-xs border flex items-start gap-2",
                statusBanner.kind === "ok"
                  ? "bg-[#1D251D] border-[#B4D477]/45 text-[#F1F2E9]"
                  : statusBanner.kind === "err"
                    ? "bg-[#D76B57]/15 border-[#D76B57]/40 text-[#D76B57]"
                    : "bg-[#171E17] border-[rgba(180,195,155,0.24)] text-[#C2B99B]"
              )}
            >
              {statusBanner.kind === "ok" ? (
                <CheckCircle2 className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          {activeTab === "overview" && (
            <div className="space-y-4">
              {authenticated && currentUser ? (
                <div className="panel-elevated rounded-2xl p-4 space-y-2 border border-[rgba(180,212,119,0.24)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#B4D477]">VERIFIED SESSION</span>
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="font-mono text-[10px] text-[#D76B57] hover:underline cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                  <div className="font-display text-base font-semibold">{currentUser.displayName}</div>
                  <div className="font-mono text-[10px] text-[#92998B]">
                    {currentUser.username} · {role}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleLogin} className="panel-elevated rounded-2xl p-4 space-y-3 border border-[rgba(180,212,119,0.24)] text-xs">
                  <div className="font-mono text-[10px] text-[#B4D477] uppercase flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Sign In Required to Sync
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username (e.g. personnel.alpha)"
                    className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] px-3 py-2 text-xs text-[#F1F2E9]"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] px-3 py-2 text-xs text-[#F1F2E9]"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-2 rounded-lg bg-[#B4D477] text-[#080B08] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {authBusy ? "Verifying..." : "Sign In"}
                  </button>
                </form>
              )}

              <div className="bg-[#171E17] rounded-xl p-3.5 border border-[rgba(180,195,155,0.14)] text-[11px] text-[#92998B] space-y-1">
                <div className="font-mono text-[10px] text-[#C2B99B]">SUPPORTED OFFLINE WORKFLOWS</div>
                <div>• Authorized voluntary wellness check-ins</div>
                <div>• Operational duty-record entry (System Admin sync)</div>
                <div className="pt-1 text-[#8B9B62]">
                  Browser encryption (AES-GCM) is used where available; duty records fall back to plaintext if Web Crypto is unavailable. Wellness check-ins refuse unencrypted storage. Auth tokens, passwords, and cookies are never stored in IndexedDB.
                </div>
              </div>

              {consents.filter((c) => c.voluntary).length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase text-[#92998B]">Voluntary Consent</div>
                  {consents
                    .filter((c) => c.voluntary)
                    .map((c) => (
                      <div key={c.id} className="bg-[#171E17] rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate">{c.category}</span>
                        <button
                          type="button"
                          onClick={() => void toggleConsent(c.id)}
                          className="shrink-0 font-mono text-[10px] px-2 py-1 rounded border border-[rgba(180,195,155,0.25)] text-[#B4D477] cursor-pointer"
                        >
                          {c.granted ? "Granted" : "Revoked"}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "checkin" && (
            <form onSubmit={handleCheckInSubmit} className="space-y-3 text-xs">
              <div className="font-display text-base font-semibold">Voluntary Wellness Check-In</div>
              <p className="text-[11px] text-[#92998B]">
                Persisted locally in encrypted IndexedDB first; server verifies active session and CNS-01 consent during sync.
              </p>
              {(
                [
                  { label: "Sleep Quality", val: sleepQ, set: setSleepQ },
                  { label: "Physical Fatigue", val: fatigueQ, set: setFatigueQ },
                  { label: "Workload Manageability", val: workloadQ, set: setWorkloadQ },
                  { label: "Recovery Satisfaction", val: recoveryQ, set: setRecoveryQ },
                ] as const
              ).map((f) => (
                <div key={f.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span>{f.label}</span>
                    <span className="font-mono text-[#B4D477]">{f.val}/5</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {([1, 2, 3, 4, 5] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => f.set(n)}
                        className={cn(
                          "py-1.5 rounded font-mono border cursor-pointer",
                          f.val === n ? "bg-[#65744A] border-[#B4D477] text-[#080B08]" : "bg-[#171E17] border-[rgba(180,195,155,0.16)]"
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional personal note (encrypted in IndexedDB if supported)"
                className="w-full rounded-xl bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-2.5 text-xs text-[#F1F2E9]"
              />
              <label className="flex items-start gap-2 p-2.5 rounded-xl bg-[#171E17] border border-[rgba(215,107,87,0.3)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={urgent}
                  onChange={(e) => setUrgent(e.target.checked)}
                  className="mt-0.5 accent-[#D76B57]"
                />
                <span className="text-[11px] text-[#D76B57]">
                  Request immediate human safety support (Level 4)
                </span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#B4D477] text-[#080B08] font-medium cursor-pointer"
              >
                {isOnline && authenticated ? "Queue & Sync Check-In" : "Store Locally (Offline Queue)"}
              </button>
            </form>
          )}

          {activeTab === "duty" && (
            <form onSubmit={handleDutySubmit} className="space-y-3 text-xs">
              <div className="font-display text-base font-semibold">Field Duty-Record Entry</div>
              <input
                type="text"
                value={dutyPseudonym}
                onChange={(e) => setDutyPseudonym(e.target.value)}
                placeholder="Pseudonym ID (e.g. PSK-7402-ALPHA)"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-2 font-mono text-xs text-[#F1F2E9]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={dutyDate}
                  onChange={(e) => setDutyDate(e.target.value)}
                  className="rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-2.5 py-2 text-xs text-[#F1F2E9]"
                />
                <input
                  type="text"
                  value={shiftType}
                  onChange={(e) => setShiftType(e.target.value)}
                  placeholder="Shift Type"
                  className="rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-2.5 py-2 text-xs text-[#F1F2E9]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="24"
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  placeholder="Duration (hrs)"
                  className="rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-2.5 py-2 text-xs text-[#F1F2E9]"
                />
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="72"
                  value={restHours}
                  onChange={(e) => setRestHours(e.target.value)}
                  placeholder="Rest after (hrs)"
                  className="rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-2.5 py-2 text-xs text-[#F1F2E9]"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNightDuty}
                    onChange={(e) => setIsNightDuty(e.target.checked)}
                    className="accent-[#B4D477]"
                  />
                  <span>Night Duty</span>
                </label>
                <select
                  value={trainingLoad}
                  onChange={(e) => setTrainingLoad(e.target.value as "Low" | "Moderate" | "High")}
                  aria-label="Training load"
                  className="rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-2.5 py-1.5 text-xs text-[#F1F2E9]"
                >
                  <option value="Low">Training: Low</option>
                  <option value="Moderate">Training: Moderate</option>
                  <option value="High">Training: High</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#B4D477] text-[#080B08] font-medium cursor-pointer"
              >
                {isOnline && authenticated ? "Queue & Sync Duty Record" : "Store Duty Locally"}
              </button>
            </form>
          )}

          {activeTab === "queue" && (
            <div className="space-y-2.5 text-xs">
              <div className="font-display text-base font-semibold">Synchronization Queue</div>
              {queueItems.length === 0 ? (
                <div className="text-[#92998B]">Queue is empty.</div>
              ) : (
                queueItems.map((item) => (
                  <div key={item.clientId} className="bg-[#171E17] rounded-xl p-3 border border-[rgba(180,195,155,0.14)] space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-[#B4D477]">{item.submissionType}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#101510] text-[#C2B99B]">{item.status}</span>
                    </div>
                    <div className="font-mono text-[10px] text-[#92998B] break-all">
                      Key: {item.idempotencyKey} · Attempts: {item.attempts} · {item.encrypted ? "AES-GCM" : "Unencrypted"}
                    </div>
                    {item.lastError && (
                      <div className="text-[11px] text-[#D76B57]">
                        {item.httpStatus ? `[HTTP ${item.httpStatus}] ` : ""}
                        {item.lastError}
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      {(item.status === "failed_permanent" || item.status === "failed_retryable") && (
                        <button
                          type="button"
                          onClick={async () => {
                            await resetItemForManualRetry(item.clientId);
                            await refreshQueue();
                            await runSync(true);
                          }}
                          className="px-2.5 py-1 rounded bg-[#1D251D] border border-[#B4D477]/40 text-[#B4D477] font-mono text-[10px] cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                      {item.status !== "syncing" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeOfflineQueueItem(item.clientId);
                            await refreshQueue();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101510] text-[#92998B] hover:text-[#D76B57] font-mono text-[10px] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Discard
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "support" && (
            <div className="space-y-3 text-xs">
              <div className="font-display text-base font-semibold">Confidential Human Support</div>
              <div className="bg-[#171E17] rounded-xl p-4 border border-[rgba(180,212,119,0.25)] space-y-2">
                <div className="flex items-center gap-2 text-[#B4D477] font-mono">
                  <PhoneCall className="w-4 h-4" />
                  <span>24/7 WELFARE HELPLINE</span>
                </div>
                <p className="text-[#92998B]">
                  Speak directly with an authorized Welfare Officer or Occupational Health specialist. Confidential and
                  segregated from disciplinary or appraisal records.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Tabs */}
        <div className="bg-[#080B08] border-t border-[rgba(180,195,155,0.16)] px-2 py-2 grid grid-cols-5 gap-1">
          {(
            [
              { id: "overview", label: "Home", icon: ShieldCheck },
              { id: "checkin", label: "Wellness", icon: HeartHandshake },
              { id: "duty", label: "Duty", icon: ClipboardList },
              { id: "queue", label: `Queue`, icon: RefreshCw },
              { id: "support", label: "Support", icon: PhoneCall },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-mono cursor-pointer",
                  active ? "bg-[#1D251D] text-[#B4D477]" : "text-[#92998B]"
                )}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
