"use client";

import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Cpu,
  DatabaseZap,
  FileCheck2,
  KeyRound,
  Lock,
  PlugZap,
  RefreshCw,
  ScrollText,
  Settings2,
  ShieldAlert,
  Watch,
} from "lucide-react";
import { ModuleFrame } from "@/components/modules/ModuleFrame";
import { DataCompletenessChart } from "@/components/charts/DashboardCharts";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { DATA_SOURCES, MODEL_REGISTRY, WEARABLE_SIGNALS } from "@/lib/syntheticData";
import { ROLE_METADATA } from "@/lib/roles";
import type { ModuleSlug, UserRole } from "@/types/saksham";
import { cn } from "@/lib/utils";

export function DataIngestionModule({ slug }: { slug: "data-ingestion" | "data-sources" }) {
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  const triggerSync = (id: string, name: string) => {
    setSyncingId(id);
    setTimeout(() => {
      setSyncingId(null);
      setSyncNote(`Schema validated & sync completed for ${name}.`);
    }, 500);
  };

  return (
    <ModuleFrame
      slug={slug}
      title={slug === "data-ingestion" ? "Data Ingestion Pipelines" : "Data Sources & HRMS Integration"}
      explanation="Manage HRMS, duty & deployment feeds, leave & recovery records, training schedules, and schema validation."
      metrics={[
        { label: "Connected Core Feeds", value: "4 / 4", hint: "P1 Wearable optional" },
        { label: "Records (24h)", value: "10,189", hint: "Schema validated" },
        { label: "Failed Jobs (24h)", value: "2", hint: "Leave Ledger retry queued" },
        { label: "Pseudonymization", value: "Edge Gate", hint: "PII stripped pre-analytics" },
      ]}
    >
      <div className="space-y-4">
        {syncNote && (
          <div className="rounded-lg p-3 bg-[#1D251D] border border-[#B4D477]/40 text-xs text-[#F1F2E9]">
            {syncNote}
          </div>
        )}
        <div className="space-y-3">
          {DATA_SOURCES.map((src) => (
            <div key={src.id} className="panel-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <PlugZap className="w-4 h-4 text-[#B4D477]" />
                  <span className="font-display text-sm font-semibold text-[#F1F2E9]">{src.name}</span>
                  <span
                    className={cn(
                      "font-mono text-[10px] px-2 py-0.5 rounded border",
                      src.connectionStatus === "Connected"
                        ? "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
                        : src.connectionStatus === "Degraded"
                          ? "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40"
                          : "bg-[#171E17] text-[#C2B99B] border-[rgba(180,195,155,0.2)]"
                    )}
                  >
                    {src.connectionStatus}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#92998B]">
                  {src.category} · Last Sync: {src.lastSync} · Schema Valid: {src.schemaValid ? "YES" : "NO"} ·{" "}
                  {src.recordsProcessed24h} records
                </div>
              </div>
              <button
                type="button"
                onClick={() => triggerSync(src.id, src.name)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,195,155,0.24)] font-mono text-xs text-[#F1F2E9] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#B4D477] ${syncingId === src.id ? "animate-spin" : ""}`} />
                Test &amp; Sync
              </button>
            </div>
          ))}
        </div>
      </div>
    </ModuleFrame>
  );
}

export function DataQualityModule() {
  return (
    <ModuleFrame
      slug="data-quality"
      title="Data Quality Monitoring"
      explanation="Surface completeness, freshness, missing values, and failed ingestion jobs before any user interprets intelligence outputs."
      metrics={[
        { label: "Overall Completeness", value: "89.3%", hint: "Core operational feeds" },
        { label: "Schema Validation", value: "100%", hint: "All 5 schemas passing" },
        { label: "Freshness Alert", value: "1 Feed", hint: "Leave Ledger (190m)" },
        { label: "Quality Gate", value: "Enforced", hint: "Limits low-data confidence" },
      ]}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">Source-Level Completeness</h2>
          <DataCompletenessChart sources={DATA_SOURCES} />
        </div>
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">Freshness &amp; Failed Job Diagnostics</h2>
          <div className="space-y-2.5 text-xs">
            {DATA_SOURCES.map((s) => (
              <div key={s.id} className="bg-[#171E17] rounded-lg p-3 flex items-center justify-between">
                <div>
                  <div className="font-medium text-[#F1F2E9]">{s.name}</div>
                  <div className="font-mono text-[10px] text-[#92998B]">
                    Freshness: {s.freshnessMinutes}m · Failed jobs (24h): {s.failedJobs24h}
                  </div>
                </div>
                <span className="font-mono text-[#B4D477]">{s.completenessPct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}

export function WearableIntegrationModule() {
  const { wearableEnabled, setWearableEnabled } = useSakshamSession();

  return (
    <ModuleFrame
      slug="wearable-integration"
      title="Wearable & Device Integration — P1 / Optional"
      explanation="Strictly optional physiological fusion adapter. SAKSHAM operates at full capability using operational and voluntary signals alone."
      metrics={[
        { label: "Module Priority", value: "P1 Optional", hint: "Never mandatory" },
        { label: "Adapter Status", value: wearableEnabled ? "Opt-In Active" : "Standby", hint: "Zero penalty if off" },
        { label: "Normalized Signals", value: String(WEARABLE_SIGNALS.length), hint: "Consent-gated" },
        { label: "Core Platform Impact", value: "Non-Blocking", hint: "100% functional without" },
      ]}
      actionsSlot={
        <button
          type="button"
          onClick={() => setWearableEnabled(!wearableEnabled)}
          className={cn(
            "px-3.5 py-2 rounded-lg text-xs font-mono cursor-pointer border",
            wearableEnabled
              ? "bg-[#B4D477] text-[#080B08] border-[#B4D477]"
              : "bg-[#171E17] text-[#F1F2E9] border-[rgba(180,195,155,0.28)]"
          )}
        >
          {wearableEnabled ? "Opt-In Adapter: ENABLED" : "Opt-In Adapter: DISABLED (Platform Nominal)"}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="panel-elevated rounded-xl p-4 border border-[rgba(180,212,119,0.24)] flex items-center gap-3 text-xs">
          <Watch className="w-4 h-4 text-[#B4D477] shrink-0" />
          <span>
            Participation is strictly voluntary. Physiological deviations are treated only as contextual sleep/recovery
            indicators and never as proof of psychological stress.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {WEARABLE_SIGNALS.map((sig) => (
            <div key={sig.id} className="panel-surface rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#B4D477]">{sig.pseudonymId}</span>
                <span className="text-[#C2B99B]">Quality {sig.signalQualityPct}%</span>
              </div>
              <div className="font-display text-sm font-semibold text-[#F1F2E9]">{sig.signalType}</div>
              <div className="text-[#C2B99B]">{sig.normalizedValue}</div>
              <div className="font-mono text-[10px] text-[#92998B]">
                {sig.deviceSource} · {sig.timestamp}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ModuleFrame>
  );
}

export function ConsentAndPrivacyModule({ slug }: { slug: "consent-management" | "privacy-governance" }) {
  const { consents, toggleConsent } = useSakshamSession();

  return (
    <ModuleFrame
      slug={slug}
      title={slug === "consent-management" ? "Consent & Privacy Management" : "Privacy & Data Governance Charter"}
      explanation="Understandable consent controls, purpose limitation, retention schedules, and explicit institutional prohibitions."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          {consents.map((c) => (
            <div key={c.id} className="panel-surface rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#B4D477]" />
                  <span className="font-display text-sm font-semibold">{c.category}</span>
                </div>
                <p className="text-xs text-[#92998B]">{c.purpose}</p>
                <div className="font-mono text-[10px] text-[#C2B99B]">
                  Retention: {c.retentionWindow} · Visible to: {c.accessibleBy.join(", ")}
                </div>
              </div>
              {c.voluntary ? (
                <button
                  type="button"
                  onClick={() => toggleConsent(c.id)}
                  className={cn(
                    "shrink-0 px-3 py-1.5 rounded-lg font-mono text-xs border cursor-pointer",
                    c.granted
                      ? "bg-[#8B9B62]/20 border-[#B4D477] text-[#B4D477]"
                      : "bg-[#171E17] border-[rgba(180,195,155,0.2)] text-[#92998B]"
                  )}
                >
                  {c.granted ? "CONSENT GRANTED (REVOKE)" : "OPTED OUT (GRANT)"}
                </button>
              ) : (
                <span className="shrink-0 font-mono text-[10px] px-2.5 py-1 rounded bg-[#171E17] text-[#C2B99B]">
                  Operational Policy
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 panel-elevated rounded-xl p-5 space-y-3 border border-[rgba(215,107,87,0.3)]">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#D76B57]">
            <ShieldAlert className="w-4 h-4" />
            <span>Non-Negotiable Safeguards</span>
          </div>
          <ul className="space-y-2 text-xs text-[#F1F2E9]/90">
            {[
              "Zero clinical or psychiatric diagnosis labels.",
              "Zero facial, voice, microphone, or private message surveillance.",
              "No individual commander wellness leaderboards or appraisal linkage.",
              "Explicit urgent disclosures route deterministically to human responders.",
            ].map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-[#D76B57] shrink-0 mt-0.5" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ModuleFrame>
  );
}

export function AccessAndAuditModule({ slug }: { slug: "access-control" | "audit-logs" }) {
  const { auditLogs } = useSakshamSession();
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const filteredLogs = auditLogs.filter((l) => outcomeFilter === "ALL" || l.outcome === outcomeFilter);

  return (
    <ModuleFrame
      slug={slug}
      title={slug === "access-control" ? "Access Control & RBAC/ABAC Policies" : "Immutable Audit Logs"}
      explanation="Enforces strict role-based and attribute-based access policies with tamper-evident access trails."
      filtersSlot={
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "Authorized", "Denied (ABAC Policy)", "Aggregated Only"].map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOutcomeFilter(o)}
              className={cn(
                "px-3 py-1 rounded font-mono text-xs cursor-pointer",
                outcomeFilter === o ? "bg-[#65744A] text-[#080B08]" : "bg-[#171E17] text-[#92998B]"
              )}
            >
              {o}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-5">
        {slug === "access-control" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(Object.keys(ROLE_METADATA) as UserRole[]).map((rKey) => {
              const r = ROLE_METADATA[rKey];
              return (
                <div key={rKey} className="panel-surface rounded-xl p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-semibold text-[#F1F2E9]">{r.label}</span>
                    <KeyRound className="w-3.5 h-3.5 text-[#B4D477]" />
                  </div>
                  <div className="font-mono text-[10px] text-[#B4D477]">{r.clearanceScope}</div>
                  <p className="text-[#92998B]">{r.description}</p>
                </div>
              );
            })}
          </div>
        )}

        <div className="panel-surface rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[rgba(180,195,155,0.14)] flex items-center gap-2 font-mono text-xs text-[#B4D477]">
            <ScrollText className="w-4 h-4" />
            <span>Access &amp; Decision Audit Trail</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#171E17] border-b border-[rgba(180,195,155,0.14)] font-mono text-[10px] uppercase text-[#92998B]">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-4">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(180,195,155,0.1)]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#171E17]/60">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#92998B]">{log.timestamp}</td>
                    <td className="py-2.5 px-3">
                      <div className="text-[#F1F2E9]">{log.actorRole}</div>
                      <div className="font-mono text-[10px] text-[#8B9B62]">{log.actorId}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#C2B99B]">{log.action}</td>
                    <td className="py-2.5 px-3 font-mono text-[#92998B]">{log.targetResource}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={cn(
                          "font-mono text-[10px] px-2 py-0.5 rounded border",
                          log.outcome.includes("Denied")
                            ? "bg-[#D76B57]/15 text-[#D76B57] border-[#D76B57]/40"
                            : "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
                        )}
                      >
                        {log.outcome}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}

export function ModelMonitoringModule() {
  return (
    <ModuleFrame
      slug="model-monitoring"
      title="Model Registry, Calibration & Drift Monitoring"
      explanation="Distinguishes prototype demonstrations from shadow and validated production models with calibration, parity, and rollback controls."
      metrics={[
        { label: "Registered Models", value: String(MODEL_REGISTRY.length) },
        { label: "Production Validated", value: "1", hint: "Data Quality Gatekeeper" },
        { label: "Prototype Demo", value: "1", hint: "Explicitly labeled" },
        { label: "Drift Alerts", value: "1 Monitor", hint: "Subgroup delta ≤ 0.031" },
      ]}
    >
      <div className="space-y-3">
        {MODEL_REGISTRY.map((m) => (
          <div key={m.modelId} className="panel-surface rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#B4D477]" />
                <span className="font-display text-base font-semibold text-[#F1F2E9]">{m.name}</span>
                <span
                  className={cn(
                    "font-mono text-[10px] px-2 py-0.5 rounded border",
                    m.maturity === "Validated Production"
                      ? "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
                      : m.maturity === "Shadow Validation"
                        ? "bg-[#C2B99B]/15 text-[#C2B99B] border-[#C2B99B]/40"
                        : "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40"
                  )}
                >
                  {m.maturity}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#92998B]">
                {m.modelId} · {m.version} · Last Validated: {m.lastValidated} · Rollback Target: {m.rollbackVersion}
              </div>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs">
              <div>
                <div className="text-[10px] text-[#92998B]">CALIBRATION</div>
                <div className="text-[#B4D477]">{m.calibrationScore}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#92998B]">PARITY DELTA</div>
                <div className="text-[#C2B99B]">{m.subgroupParityDelta}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#92998B]">DRIFT</div>
                <div className={m.driftStatus === "Nominal" ? "text-[#B4D477]" : "text-[#D69B48]"}>{m.driftStatus}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </ModuleFrame>
  );
}

export function ReportsAndSystemModule({ slug }: { slug: ModuleSlug }) {
  const { role, notifications, markNotificationRead } = useSakshamSession();
  const [exportedMsg, setExportedMsg] = useState<string | null>(null);

  if (slug === "notifications") {
    const roleNotifs = notifications.filter((n) => n.visibleTo.includes(role));
    return (
      <ModuleFrame
        slug="notifications"
        title="Authorized Welfare Notifications"
        explanation="Role-scoped review reminders, data latency alerts, and follow-up notices."
      >
        <div className="space-y-3">
          {roleNotifs.length === 0 ? (
            <div className="panel-surface rounded-xl p-6 text-sm text-[#92998B]">No notifications for this role.</div>
          ) : (
            roleNotifs.map((n) => (
              <div key={n.id} className="panel-surface rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#B4D477]" />
                    <span className="font-medium text-sm text-[#F1F2E9]">{n.title}</span>
                  </div>
                  <p className="text-xs text-[#92998B]">{n.detail}</p>
                  <div className="font-mono text-[10px] text-[#8B9B62]">{n.timestamp}</div>
                </div>
                {n.unread ? (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#1D251D] border border-[#B4D477]/40 font-mono text-[10px] text-[#B4D477] cursor-pointer"
                  >
                    Mark Read
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-[#92998B]">Acknowledged</span>
                )}
              </div>
            ))
          )}
        </div>
      </ModuleFrame>
    );
  }

  if (slug === "system-settings") {
    return (
      <ModuleFrame
        slug="system-settings"
        title="System Settings & Environment Health"
        explanation="Gateway configuration, aggregation thresholds, retention defaults, and service health status."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {[
            { title: "Cohort Aggregation Threshold", value: "n ≥ 15 personnel minimum", icon: Lock },
            { title: "Gateway Architecture", value: "FastAPI Modular Microservices (12 domains)", icon: DatabaseZap },
            { title: "Deterministic Safety Escalation", value: "Immediate human bypass enabled", icon: ShieldAlert },
            { title: "Wearable P1 Module Mode", value: "Optional / Non-blocking", icon: Settings2 },
          ].map((cfg) => {
            const Icon = cfg.icon;
            return (
              <div key={cfg.title} className="panel-surface rounded-xl p-4 flex items-start gap-3">
                <Icon className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-[#F1F2E9]">{cfg.title}</div>
                  <div className="font-mono text-[11px] text-[#92998B] mt-1">{cfg.value}</div>
                </div>
              </div>
            );
          })}
        </div>
      </ModuleFrame>
    );
  }

  return (
    <ModuleFrame
      slug="reports-analytics"
      title="Reports & Controlled Analytics"
      explanation="Generate privacy-compliant aggregate organizational briefs and governance validation reports."
    >
      <div className="space-y-4">
        {exportedMsg && (
          <div className="rounded-lg p-3 bg-[#1D251D] border border-[#B4D477]/40 text-xs text-[#F1F2E9] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#B4D477]" />
            <span>{exportedMsg}</span>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            "Monthly Cohort Recovery & Night-Duty Summary (Aggregate n ≥ 15)",
            "Welfare Intervention Adoption & Outcome Effectiveness Brief",
            "ABAC Governance & Model Calibration Audit Package",
          ].map((rep) => (
            <div key={rep} className="panel-surface rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="text-sm font-medium text-[#F1F2E9]">{rep}</div>
              <button
                type="button"
                onClick={() => setExportedMsg(`Controlled synthetic report prepared & audit-logged: "${rep}"`)}
                className="px-3 py-2 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,195,155,0.24)] font-mono text-xs text-[#B4D477] cursor-pointer"
              >
                Generate Controlled Brief
              </button>
            </div>
          ))}
        </div>
      </div>
    </ModuleFrame>
  );
}

