"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Fingerprint,
  HeartHandshake,
  Lock,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { RecoveryTrajectoryChart } from "@/components/charts/DashboardCharts";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { INTERVENTION_CATALOGUE, RECOVERY_DEBT_NOTICE, RECOVERY_TRAJECTORY_SERIES } from "@/lib/syntheticData";
import { cn } from "@/lib/utils";

type MobileTab = "overview" | "checkin" | "trends" | "privacy" | "support";

export function MobileFieldExperience() {
  const {
    offlineMode,
    setOfflineMode,
    wellnessHistory,
    addWellnessCheckIn,
    syncQueuedCheckIns,
    consents,
    toggleConsent,
  } = useSakshamSession();

  const [signedIn, setSignedIn] = useState(true);
  const [pinInput, setPinInput] = useState("8841");
  const [activeTab, setActiveTab] = useState<MobileTab>("overview");
  const [sleepQ, setSleepQ] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [fatigueQ, setFatigueQ] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [note, setNote] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const queuedCount = wellnessHistory.filter((w) => w.syncStatus === "Encrypted Local Queue").length;

  const handleSyncNow = async () => {
    setSyncing(true);
    setOfflineMode(false);
    const synced = await syncQueuedCheckIns();
    setTimeout(() => {
      setSyncing(false);
      setStatusBanner(
        synced > 0
          ? `Synced ${synced} encrypted check-in(s) over TLS 1.3.`
          : "All local vault entries are already synchronized."
      );
    }, 450);
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addWellnessCheckIn({
      date: new Date().toISOString().slice(0, 10),
      sleepQuality: sleepQ,
      physicalFatigue: fatigueQ,
      workloadManageability: 4,
      recoverySatisfaction: 4,
      voluntaryNote: note.trim() || "Field mobile voluntary check-in.",
      urgentSupportRequested: urgent,
      consentVerified: true,
    });
    setStatusBanner(
      urgent
        ? "Urgent Level 4 Safety Pathway triggered — confidential human responder alerted."
        : offlineMode
          ? "Saved to AES-256-GCM Local Vault. Will sync securely when connectivity resumes."
          : "Voluntary check-in synced securely."
    );
    setNote("");
    setUrgent(false);
  };

  return (
    <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] bg-tactical-grid flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Desktop context bar */}
      <div className="w-full max-w-[440px] flex items-center justify-between mb-4 text-xs font-mono text-[#92998B]">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 hover:text-[#B4D477]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Platform
        </Link>
        <span className="text-[#C2B99B]">FIELD MOBILE COMPANION</span>
      </div>

      {/* Mobile Device Frame */}
      <div className="w-full max-w-[440px] rounded-[28px] bg-[#101510] border border-[rgba(180,212,119,0.28)] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col min-h-[720px] max-h-[840px]">
        {/* Status & Connectivity Bar */}
        <div className="px-5 py-3 bg-[#080B08] border-b border-[rgba(180,195,155,0.14)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandEmblem size={24} animated={false} />
            <span className="font-display text-xs font-semibold tracking-[0.18em]">SAKSHAM FIELD</span>
          </div>
          <button
            type="button"
            onClick={() => setOfflineMode(!offlineMode)}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] border cursor-pointer",
              offlineMode
                ? "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40"
                : "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
            )}
          >
            {offlineMode ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
            {offlineMode ? "OFFLINE VAULT" : "SECURE SYNC"}
          </button>
        </div>

        {!signedIn ? (
          <div className="flex-1 p-6 flex flex-col justify-center space-y-6">
            <div className="text-center space-y-2">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-[#171E17] border border-[rgba(180,212,119,0.3)] flex items-center justify-center">
                <Fingerprint className="w-7 h-7 text-[#B4D477]" />
              </div>
              <h1 className="font-display text-xl font-semibold">Secure Field Sign-In</h1>
              <p className="text-xs text-[#92998B]">
                Pseudonym: IND-8841 · Encrypted Local Storage Active
              </p>
            </div>
            <div className="space-y-3">
              <label className="font-mono text-[10px] text-[#92998B] block">PERSONAL PIN (DEMO: 8841)</label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="w-full rounded-xl bg-[#171E17] border border-[rgba(180,195,155,0.2)] px-4 py-3 text-center font-mono tracking-[0.4em] text-[#F1F2E9]"
              />
              <button
                type="button"
                onClick={() => setSignedIn(true)}
                className="w-full py-3 rounded-xl bg-[#B4D477] text-[#080B08] font-medium text-sm cursor-pointer"
              >
                Unlock Encrypted Vault
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Encrypted Sync Status Strip */}
            <div className="px-4 py-2 bg-[#171E17] border-b border-[rgba(180,195,155,0.12)] flex items-center justify-between text-[10px] font-mono">
              <div className="flex items-center gap-1.5 text-[#C2B99B]">
                <Lock className="w-3 h-3 text-[#B4D477]" />
                <span>AES-256-GCM · Queue: {queuedCount}</span>
              </div>
              <button
                type="button"
                onClick={handleSyncNow}
                className="inline-flex items-center gap-1 text-[#B4D477] hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
                Sync Now
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {statusBanner && (
                <div className="rounded-xl p-3 bg-[#1D251D] border border-[#B4D477]/45 text-xs text-[#F1F2E9] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
                  <span>{statusBanner}</span>
                </div>
              )}

              {activeTab === "overview" && (
                <div className="space-y-4">
                  <div className="panel-elevated rounded-2xl p-4 space-y-2 border border-[rgba(180,212,119,0.24)]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#B4D477]">PERSONAL STATUS · SYNTHETIC</span>
                      <button
                        type="button"
                        onClick={() => setSignedIn(false)}
                        className="font-mono text-[10px] text-[#92998B] hover:text-[#F1F2E9] cursor-pointer"
                      >
                        Lock Vault
                      </button>
                    </div>
                    <h2 className="font-display text-lg font-semibold">Baseline · Stable Recovery</h2>
                    <p className="text-xs text-[#92998B]">
                      Your recent 7d rest average (6.9h) aligns with your personal baseline. Command cannot see your
                      voluntary wellness entries.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#92998B]">
                      Personal Recommendations (Level 0–1)
                    </div>
                    {INTERVENTION_CATALOGUE.slice(0, 2).map((rec) => (
                      <div key={rec.id} className="bg-[#171E17] rounded-xl p-3.5 border border-[rgba(180,195,155,0.14)] space-y-1">
                        <div className="font-mono text-[10px] text-[#B4D477]">LEVEL {rec.level} · {rec.levelName}</div>
                        <div className="text-xs font-medium text-[#F1F2E9]">{rec.title}</div>
                        <div className="text-[11px] text-[#92998B]">{rec.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "checkin" && (
                <form onSubmit={handleCheckInSubmit} className="space-y-4 text-xs">
                  <div className="font-display text-base font-semibold">20-Second Voluntary Check-In</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span>Sleep Quality</span>
                      <span className="font-mono text-[#B4D477]">{sleepQ}/5</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {([1, 2, 3, 4, 5] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setSleepQ(n)}
                          className={cn(
                            "py-2 rounded-lg font-mono border cursor-pointer",
                            sleepQ === n ? "bg-[#65744A] border-[#B4D477] text-[#080B08]" : "bg-[#171E17] border-[rgba(180,195,155,0.16)]"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span>Physical Fatigue</span>
                      <span className="font-mono text-[#B4D477]">{fatigueQ}/5</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {([1, 2, 3, 4, 5] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setFatigueQ(n)}
                          className={cn(
                            "py-2 rounded-lg font-mono border cursor-pointer",
                            fatigueQ === n ? "bg-[#65744A] border-[#B4D477] text-[#080B08]" : "bg-[#171E17] border-[rgba(180,195,155,0.16)]"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional note (encrypted locally)..."
                    className="w-full rounded-xl bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-3 text-xs text-[#F1F2E9]"
                  />

                  <label className="flex items-start gap-2 p-3 rounded-xl bg-[#171E17] border border-[rgba(215,107,87,0.3)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={urgent}
                      onChange={(e) => setUrgent(e.target.checked)}
                      className="mt-0.5 accent-[#D76B57]"
                    />
                    <span className="text-[11px] text-[#D76B57]">
                      Request Immediate Human Safety Support (Deterministic Level 4)
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#B4D477] text-[#080B08] font-medium cursor-pointer"
                  >
                    {offlineMode ? "Save to Encrypted Local Queue" : "Submit Encrypted Check-In"}
                  </button>
                </form>
              )}

              {activeTab === "trends" && (
                <div className="space-y-3">
                  <div className="font-display text-base font-semibold">My Recovery Trend</div>
                  <p className="text-[11px] text-[#C2B99B]">{RECOVERY_DEBT_NOTICE}</p>
                  <div className="bg-[#171E17] rounded-xl p-3 border border-[rgba(180,195,155,0.14)]">
                    <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
                  </div>
                </div>
              )}

              {activeTab === "privacy" && (
                <div className="space-y-3">
                  <div className="font-display text-base font-semibold">My Consent &amp; Privacy Controls</div>
                  {consents
                    .filter((c) => c.voluntary)
                    .map((c) => (
                      <div key={c.id} className="bg-[#171E17] rounded-xl p-3.5 border border-[rgba(180,195,155,0.14)] space-y-2">
                        <div className="text-xs font-medium text-[#F1F2E9]">{c.category}</div>
                        <div className="text-[11px] text-[#92998B]">{c.purpose}</div>
                        <button
                          type="button"
                          onClick={() => toggleConsent(c.id)}
                          className={cn(
                            "w-full py-2 rounded-lg font-mono text-[11px] border cursor-pointer",
                            c.granted
                              ? "bg-[#8B9B62]/20 border-[#B4D477] text-[#B4D477]"
                              : "bg-[#101510] border-[rgba(180,195,155,0.2)] text-[#92998B]"
                          )}
                        >
                          {c.granted ? "GRANTED — TAP TO REVOKE" : "OPTED OUT — TAP TO GRANT"}
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {activeTab === "support" && (
                <div className="space-y-3">
                  <div className="font-display text-base font-semibold">Confidential Human Support</div>
                  <div className="bg-[#171E17] rounded-xl p-4 border border-[rgba(180,212,119,0.25)] space-y-2">
                    <div className="flex items-center gap-2 text-[#B4D477] font-mono text-xs">
                      <PhoneCall className="w-4 h-4" />
                      <span>24/7 WELFARE HELPLINE</span>
                    </div>
                    <p className="text-xs text-[#92998B]">
                      Speak directly with an authorized Welfare Officer or Occupational Health specialist. Confidential
                      and segregated from disciplinary or appraisal records.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Tab Bar */}
            <div className="bg-[#080B08] border-t border-[rgba(180,195,155,0.16)] px-2 py-2 grid grid-cols-5 gap-1">
              {(
                [
                  { id: "overview", label: "Home", icon: ShieldCheck },
                  { id: "checkin", label: "Check-In", icon: HeartHandshake },
                  { id: "trends", label: "Trends", icon: TrendingUp },
                  { id: "privacy", label: "Privacy", icon: Lock },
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
          </>
        )}
      </div>
    </div>
  );
}

