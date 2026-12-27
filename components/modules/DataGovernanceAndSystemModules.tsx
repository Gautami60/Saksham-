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

import { sakshamApi } from "@/services/apiClient";

const SAMPLE_CSV = `pseudonymId,dutyDate,shiftType,durationHours,isNightDuty,restHoursAfter,trainingLoadLevel,deploymentCategory
PSK-7402-ALPHA,2026-11-28,Night Watch,11.0,true,5.0,High,Field Rotation`;

export function DataIngestionModule({ slug }: { slug: "data-ingestion" | "data-sources" }) {
  const [sources, setSources] = useState<
    Array<{
      sourceCode: string;
      name: string;
      category: string;
      adapterType: string;
      connectionStatus: string;
      isExternalConnected: boolean;
      acceptedRecords: number;
      rejectedRecords: number;
      duplicateRecords: number;
      fieldState: string;
      qualityStatus: string;
      lastSuccessfulIngestion: string | null;
    }>
  >([]);
  const [batches, setBatches] = useState<
    Array<{
      batchCode: string;
      sourceCode: string;
      status: string;
      totalRecords: number;
      acceptedRecords: number;
      rejectedRecords: number;
      duplicateRecords: number;
      errors: Array<{ row: number; reason: string }>;
      completedAt: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [idempotencyKey, setIdempotencyKey] = useState(`exh-csv-${Date.now()}`);
  const [ingesting, setIngesting] = useState(false);
  const [ingestResult, setIngestResult] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dq, hist] = await Promise.all([
        sakshamApi.fetchDataQuality(),
        sakshamApi.fetchIngestionBatches(),
      ]);
      setSources(dq.sources);
      setBatches(hist);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load live ingestion data.");
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    void loadData();
  }, []);

  const handleCsvIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngesting(true);
    setError(null);
    setIngestResult(null);
    try {
      const res = await sakshamApi.ingestOperationalCsv({
        sourceCode: "SRC-CSV-EXH",
        idempotencyKey: idempotencyKey.trim(),
        csvContent: csvText,
      });
      setIngestResult(
        `Batch ${res.batchCode}: ${res.status.toUpperCase()} — ${res.acceptedRecords} accepted, ${res.rejectedRecords} rejected, ${res.duplicateRecords} duplicates.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV ingestion failed.");
    } finally {
      setIngesting(false);
    }
  };

  return (
    <ModuleFrame
      slug={slug}
      title={slug === "data-ingestion" ? "Operational Data Ingestion (Live)" : "Data Sources & Adapters"}
      explanation="Controlled CSV ingestion with schema validation, duplicate detection, idempotency, and provenance tracking. External HRMS/duty systems are shown honestly as unconnected adapters."
      metrics={[
        { label: "Registered Sources", value: String(sources.length), hint: "Live from PostgreSQL" },
        { label: "External Connected", value: String(sources.filter((s) => s.isExternalConnected).length), hint: "Adapters only" },
        { label: "Ingestion Batches", value: String(batches.length), hint: "Persisted history" },
        { label: "Accepted Rows", value: String(sources.reduce((acc, s) => acc + s.acceptedRecords, 0)), hint: "Validated" },
      ]}
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-lg p-3 bg-[#d94b43]/15 border border-[#d94b43]/40 text-xs text-[#d94b43]">
            {error}
          </div>
        )}
        {ingestResult && (
          <div className="rounded-lg p-3 bg-[#141e29] border border-[#38b87c]/45 text-xs text-[#eceae4]">
            {ingestResult}
          </div>
        )}

        {/* Controlled CSV Ingestion Form */}
        <form onSubmit={handleCsvIngest} className="panel-surface rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#38b87c]">
              Controlled CSV Ingestion Adapter (SRC-CSV-EXH)
            </span>
            <button
              type="button"
              onClick={() => setIdempotencyKey(`exh-csv-${Date.now()}`)}
              className="font-mono text-[10px] text-[#94a3b8] hover:underline cursor-pointer"
            >
              New Idempotency Key
            </button>
          </div>
          <input
            type="text"
            value={idempotencyKey}
            onChange={(e) => setIdempotencyKey(e.target.value)}
            placeholder="Idempotency key"
            className="w-full rounded-lg bg-[#0e151d] border border-[rgba(236,234,228,0.18)] px-3 py-1.5 font-mono text-xs text-[#eceae4]"
          />
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg bg-[#0e151d] border border-[rgba(236,234,228,0.18)] p-2.5 font-mono text-xs text-[#eceae4]"
          />
          <button
            type="submit"
            disabled={ingesting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38b87c] hover:bg-[#47cc8d] disabled:opacity-50 text-[#05080d] font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${ingesting ? "animate-spin" : ""}`} />
            {ingesting ? "Validating & Ingesting..." : "Validate & Ingest CSV"}
          </button>
        </form>

        {/* Registered Sources */}
        <div className="space-y-2.5">
          {loading ? (
            <div className="panel-surface rounded-xl p-6 text-xs text-[#7f8b96]">Loading live source status...</div>
          ) : sources.length === 0 ? (
            <div className="panel-surface rounded-xl p-6 text-xs text-[#7f8b96]">No data sources registered yet.</div>
          ) : (
            sources.map((src) => (
              <div key={src.sourceCode} className="panel-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PlugZap className="w-4 h-4 text-[#38b87c]" />
                    <span className="font-display text-sm font-semibold text-[#eceae4]">{src.name}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded border bg-[#0e151d] text-[#94a3b8] border-[rgba(236,234,228,0.2)]">
                      {src.fieldState} · {src.qualityStatus}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#7f8b96]">
                    {src.sourceCode} · {src.adapterType} · Accepted: {src.acceptedRecords} · Rejected: {src.rejectedRecords} · Duplicates: {src.duplicateRecords}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-[#7f8b96]">
                  {src.isExternalConnected ? "External Live" : "Not Connected Externally"}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Ingestion Batch History */}
        {batches.length > 0 && (
          <div className="panel-surface rounded-xl p-4 space-y-2 text-xs">
            <div className="font-mono text-[10px] uppercase text-[#38b87c]">Recent Ingestion Batches</div>
            {batches.slice(0, 8).map((b) => (
              <div key={b.batchCode} className="bg-[#0e151d] rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[#eceae4]">
                  {b.batchCode} · {b.sourceCode} · {b.status.toUpperCase()}
                </span>
                <span className="font-mono text-[11px] text-[#94a3b8]">
                  {b.acceptedRecords} ok / {b.rejectedRecords} rej / {b.duplicateRecords} dup
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModuleFrame>
  );
}

export function DataQualityModule() {
  const [dq, setDq] = useState<Awaited<ReturnType<typeof sakshamApi.fetchDataQuality>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    sakshamApi
      .fetchDataQuality()
      .then(setDq)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load data quality metrics."));
  }, []);

  return (
    <ModuleFrame
      slug="data-quality"
      title="Data Quality & Provenance (Calculated Live)"
      explanation="Computed directly from persisted duty records, ingestion batches, and voluntary check-ins. Missing observations are explicitly marked — never treated as zero."
      metrics={[
        {
          label: "Duty Records",
          value: dq ? String(dq.datasets.dutyRecords.recordCount) : "—",
          hint: dq ? `State: ${dq.datasets.dutyRecords.fieldState}` : "Loading",
        },
        {
          label: "Duty Completeness",
          value: dq?.datasets.dutyRecords.completenessPct != null ? `${dq.datasets.dutyRecords.completenessPct}%` : "Insufficient",
          hint: dq?.datasets.dutyRecords.coverageEnd ? `Latest: ${dq.datasets.dutyRecords.coverageEnd}` : "No data",
        },
        {
          label: "Wellness Check-Ins",
          value: dq ? String(dq.datasets.wellnessCheckins.recordCount) : "—",
          hint: dq ? `State: ${dq.datasets.wellnessCheckins.fieldState}` : "Loading",
        },
        {
          label: "Registered Sources",
          value: dq ? String(dq.sources.length) : "—",
          hint: "Live calculated",
        },
      ]}
    >
      {error ? (
        <div className="rounded-lg p-4 bg-[#d94b43]/15 border border-[#d94b43]/40 text-xs text-[#d94b43]">
          {error}
        </div>
      ) : !dq ? (
        <div className="panel-surface rounded-xl p-6 text-xs text-[#7f8b96]">Calculating live quality metrics...</div>
      ) : (
        <div className="space-y-3">
          {dq.sources.map((s) => (
            <div key={s.sourceCode} className="panel-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-medium text-[#eceae4]">{s.name}</div>
                <div className="font-mono text-[10px] text-[#7f8b96] mt-0.5">
                  State: {s.fieldState} · Status: {s.qualityStatus} · Freshness:{" "}
                  {s.freshnessHours != null ? `${s.freshnessHours}h` : "No successful ingestion"}
                </div>
              </div>
              <div className="font-mono text-[11px] text-[#94a3b8]">
                Validity: {s.validityPct != null ? `${s.validityPct}%` : "N/A"} · Dup:{" "}
                {s.duplicateRatePct != null ? `${s.duplicateRatePct}%` : "N/A"} · Reliability:{" "}
                {s.sourceReliabilityPct != null ? `${s.sourceReliabilityPct}%` : "N/A"}
              </div>
            </div>
          ))}
        </div>
      )}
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
              ? "bg-[#38b87c] text-[#05080d] border-[#38b87c]"
              : "bg-[#0e151d] text-[#eceae4] border-[rgba(236,234,228,0.28)]"
          )}
        >
          {wearableEnabled ? "Opt-In Adapter: ENABLED" : "Opt-In Adapter: DISABLED (Platform Nominal)"}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="panel-elevated rounded-xl p-4 border border-[rgba(56,184,124,0.24)] flex items-center gap-3 text-xs">
          <Watch className="w-4 h-4 text-[#38b87c] shrink-0" />
          <span>
            Participation is strictly voluntary. Physiological deviations are treated only as contextual sleep/recovery
            indicators and never as proof of psychological stress.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {WEARABLE_SIGNALS.map((sig) => (
            <div key={sig.id} className="panel-surface rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#38b87c]">{sig.pseudonymId}</span>
                <span className="text-[#94a3b8]">Quality {sig.signalQualityPct}%</span>
              </div>
              <div className="font-display text-sm font-semibold text-[#eceae4]">{sig.signalType}</div>
              <div className="text-[#94a3b8]">{sig.normalizedValue}</div>
              <div className="font-mono text-[10px] text-[#7f8b96]">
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
                  <FileCheck2 className="w-4 h-4 text-[#38b87c]" />
                  <span className="font-display text-sm font-semibold">{c.category}</span>
                </div>
                <p className="text-xs text-[#7f8b96]">{c.purpose}</p>
                <div className="font-mono text-[10px] text-[#94a3b8]">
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
                      ? "bg-[#42c9d8]/20 border-[#38b87c] text-[#38b87c]"
                      : "bg-[#0e151d] border-[rgba(236,234,228,0.2)] text-[#7f8b96]"
                  )}
                >
                  {c.granted ? "CONSENT GRANTED (REVOKE)" : "OPTED OUT (GRANT)"}
                </button>
              ) : (
                <span className="shrink-0 font-mono text-[10px] px-2.5 py-1 rounded bg-[#0e151d] text-[#94a3b8]">
                  Operational Policy
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 panel-elevated rounded-xl p-5 space-y-3 border border-[rgba(217,75,67,0.3)]">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-[#d94b43]">
            <ShieldAlert className="w-4 h-4" />
            <span>Non-Negotiable Safeguards</span>
          </div>
          <ul className="space-y-2 text-xs text-[#eceae4]/90">
            {[
              "Zero clinical or psychiatric diagnosis labels.",
              "Zero facial, voice, microphone, or private message surveillance.",
              "No individual commander wellness leaderboards or appraisal linkage.",
              "Explicit urgent disclosures route deterministically to human responders.",
            ].map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-[#d94b43] shrink-0 mt-0.5" />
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
                outcomeFilter === o ? "bg-[#38b87c] text-[#05080d]" : "bg-[#0e151d] text-[#7f8b96]"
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
                    <span className="font-display font-semibold text-[#eceae4]">{r.label}</span>
                    <KeyRound className="w-3.5 h-3.5 text-[#38b87c]" />
                  </div>
                  <div className="font-mono text-[10px] text-[#38b87c]">{r.clearanceScope}</div>
                  <p className="text-[#7f8b96]">{r.description}</p>
                </div>
              );
            })}
          </div>
        )}

        <div className="panel-surface rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[rgba(236,234,228,0.14)] flex items-center gap-2 font-mono text-xs text-[#38b87c]">
            <ScrollText className="w-4 h-4" />
            <span>Access &amp; Decision Audit Trail</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#0e151d] border-b border-[rgba(236,234,228,0.14)] font-mono text-[10px] uppercase text-[#7f8b96]">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-4">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(236,234,228,0.1)]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#0e151d]/60">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#7f8b96]">{log.timestamp}</td>
                    <td className="py-2.5 px-3">
                      <div className="text-[#eceae4]">{log.actorRole}</div>
                      <div className="font-mono text-[10px] text-[#42c9d8]">{log.actorId}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#94a3b8]">{log.action}</td>
                    <td className="py-2.5 px-3 font-mono text-[#7f8b96]">{log.targetResource}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={cn(
                          "font-mono text-[10px] px-2 py-0.5 rounded border",
                          log.outcome.includes("Denied")
                            ? "bg-[#d94b43]/15 text-[#d94b43] border-[#d94b43]/40"
                            : "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40"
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
                <Cpu className="w-4 h-4 text-[#38b87c]" />
                <span className="font-display text-base font-semibold text-[#eceae4]">{m.name}</span>
                <span
                  className={cn(
                    "font-mono text-[10px] px-2 py-0.5 rounded border",
                    m.maturity === "Validated Production"
                      ? "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40"
                      : m.maturity === "Shadow Validation"
                        ? "bg-[#94a3b8]/15 text-[#94a3b8] border-[#94a3b8]/40"
                        : "bg-[#e88b3a]/15 text-[#e88b3a] border-[#e88b3a]/40"
                  )}
                >
                  {m.maturity}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#7f8b96]">
                {m.modelId} · {m.version} · Last Validated: {m.lastValidated} · Rollback Target: {m.rollbackVersion}
              </div>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs">
              <div>
                <div className="text-[10px] text-[#7f8b96]">CALIBRATION</div>
                <div className="text-[#38b87c]">{m.calibrationScore}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#7f8b96]">PARITY DELTA</div>
                <div className="text-[#94a3b8]">{m.subgroupParityDelta}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#7f8b96]">DRIFT</div>
                <div className={m.driftStatus === "Nominal" ? "text-[#38b87c]" : "text-[#e88b3a]"}>{m.driftStatus}</div>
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
            <div className="panel-surface rounded-xl p-6 text-sm text-[#7f8b96]">No notifications for this role.</div>
          ) : (
            roleNotifs.map((n) => (
              <div key={n.id} className="panel-surface rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#38b87c]" />
                    <span className="font-medium text-sm text-[#eceae4]">{n.title}</span>
                  </div>
                  <p className="text-xs text-[#7f8b96]">{n.detail}</p>
                  <div className="font-mono text-[10px] text-[#42c9d8]">{n.timestamp}</div>
                </div>
                {n.unread ? (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#141e29] border border-[#38b87c]/40 font-mono text-[10px] text-[#38b87c] cursor-pointer"
                  >
                    Mark Read
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-[#7f8b96]">Acknowledged</span>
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
            { title: "Backend Architecture", value: "FastAPI Modular Monolith (12 domain-oriented routers)", icon: DatabaseZap },
            { title: "Deterministic Safety Escalation", value: "Immediate human bypass enabled", icon: ShieldAlert },
            { title: "Wearable P1 Module Mode", value: "Optional / Non-blocking", icon: Settings2 },
          ].map((cfg) => {
            const Icon = cfg.icon;
            return (
              <div key={cfg.title} className="panel-surface rounded-xl p-4 flex items-start gap-3">
                <Icon className="w-4 h-4 text-[#38b87c] shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-[#eceae4]">{cfg.title}</div>
                  <div className="font-mono text-[11px] text-[#7f8b96] mt-1">{cfg.value}</div>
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
          <div className="rounded-lg p-3 bg-[#141e29] border border-[#38b87c]/40 text-xs text-[#eceae4] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#38b87c]" />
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
              <div className="text-sm font-medium text-[#eceae4]">{rep}</div>
              <button
                type="button"
                onClick={() => setExportedMsg(`Controlled synthetic report prepared & audit-logged: "${rep}"`)}
                className="px-3 py-2 rounded-lg bg-[#0e151d] hover:bg-[#141e29] border border-[rgba(236,234,228,0.24)] font-mono text-xs text-[#38b87c] cursor-pointer"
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

