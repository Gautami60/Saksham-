"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, EyeOff, RefreshCw } from "lucide-react";
import {
  DataCompletenessChart,
  DutyRestPatternChart,
  InterventionOutcomeChart,
  RecoveryTrajectoryChart,
} from "@/components/charts/DashboardCharts";
import {
  GanttTimelineStrip,
  RadialArcGauge,
} from "@/components/charts/SpatialPrimitives";
import { TacticalContourMap } from "@/components/charts/TacticalContourMap";
import {
  CircadianCompassRose,
  EmeraldReserveSchematic,
  HairlineSparkline,
  MiniTelemetryTiles,
  ProtocolProgressRow,
  SegmentedReadinessMeter,
  ThermalSegmentedHistogram,
  TranslucentSegmentedBars,
} from "@/components/charts/VideoWidgetKit";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { sakshamApi } from "@/services/apiClient";
import {
  COHORT_PSYCHOSOCIAL_HEATMAP,
  DATA_SOURCES,
  OPERATIONAL_LOAD_TREND,
  RECOVERY_DEBT_NOTICE,
  RECOVERY_TRAJECTORY_SERIES,
  SYNTHETIC_DISCLAIMER,
} from "@/lib/syntheticData";
import { cn, getWelfareStateBadgeClass } from "@/lib/utils";

type DashboardSummaryData = Awaited<ReturnType<typeof sakshamApi.fetchDashboardSummary>>;

export function CommandDashboardView() {
  const { role, personnel, authenticated, gatewayLive, lastError } = useSakshamSession();
  const [timeRange, setTimeRange] = useState<"7D" | "30D" | "90D">("30D");
  const [selectedCohort, setSelectedCohort] = useState<string>("ALL");
  const [summary, setSummary] = useState<DashboardSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [liveCohorts, setLiveCohorts] = useState<typeof COHORT_PSYCHOSOCIAL_HEATMAP | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    setSummaryError(null);
    sakshamApi
      .fetchDashboardSummary()
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (active) {
          setSummary(null);
          setSummaryError(err instanceof Error ? err.message : "Failed to load dashboard summary.");
        }
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    if (role === "commander" || role === "welfare_officer") {
      sakshamApi
        .fetchCohortHeatmap()
        .then((rows) => {
          if (active) setLiveCohorts(rows);
        })
        .catch(() => {
          if (active) setLiveCohorts(null);
        });
    }
    return () => {
      active = false;
    };
  }, [role, reloadTick]);

  const isCommander = role === "commander";
  const isAdmin = role === "system_admin";
  const isRedacted = isCommander || isAdmin;
  const sessionOk = authenticated && gatewayLive && !lastError && !summaryError;
  const hasAuthFailure = Boolean(
    (summaryError && /auth|401|unauth|session/i.test(summaryError)) ||
      (lastError && /auth|401|unauth|session/i.test(lastError))
  );

  const filteredTrend = useMemo(() => {
    const sliceCount = timeRange === "7D" ? 4 : timeRange === "30D" ? 6 : 8;
    const multiplier =
      selectedCohort === "Sector North — Coy B"
        ? 1.08
        : selectedCohort === "Sector Central — Coy A"
          ? 0.9
          : 1;
    return OPERATIONAL_LOAD_TREND.slice(-sliceCount).map((pt) => ({
      ...pt,
      nightDutyHrs: Math.round(pt.nightDutyHrs * multiplier),
      dayDutyHrs: Math.round(pt.dayDutyHrs * multiplier),
    }));
  }, [selectedCohort, timeRange]);

  const fatigueColumns = [
    { label: "Baseline", value: 58, color: "#38b87c" },
    { label: "Watch", value: 26, color: "#42c9d8" },
    { label: "Elevated", value: 12, color: "#e28434" },
    { label: "Priority", value: 4, color: "#d64844" },
  ];

  // Deterministic 28-slot thermal histogram values (emerald → yellow → orange → crimson)
  const thermalLoadValues = useMemo(() => {
    const base = [
      34, 42, 38, 46, 52, 48, 56, 62, 70, 66, 74, 82, 88, 92,
      78, 72, 68, 76, 84, 79, 64, 58, 52, 48, 44, 40, 36, 32,
    ];
    const bump = selectedCohort === "Sector North — Coy B" ? 6 : selectedCohort === "Sector Central — Coy A" ? -6 : 0;
    return base.map((v) => Math.max(12, Math.min(98, v + bump)));
  }, [selectedCohort]);

  const sparklineValues = useMemo(() => filteredTrend.map((pt) => pt.restOpportunityHrs), [filteredTrend]);
  const displayedCohorts = liveCohorts ?? COHORT_PSYCHOSOCIAL_HEATMAP;

  const readinessPct = summary?.dutyCompletenessPct ?? (sessionOk ? 85 : null);

  return (
    <div className="space-y-3.5">
      {/* Slim 36px floating error / auth banner */}
      {summaryError && (
        <div
          className="min-h-[36px] px-3.5 py-2 rounded-[6px] border-l-2 border-l-[#d64844] flex flex-wrap items-center justify-between gap-2 text-[12px]"
          style={{ background: "rgba(214, 72, 68, 0.09)" }}
        >
          <span className="text-[#f0b4b2]">
            {hasAuthFailure ? "Authentication required for live metrics." : `Live summary unavailable: ${summaryError}`}
            <span className="text-[#96a2ad] ml-2">Showing illustrative preview below.</span>
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={triggerReload}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#eceff2] hover:text-[#42c9d8] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
            <Link
              href="/login"
              className="text-[11.5px] font-medium text-[#e28434] hover:text-[#f0b47c] transition-colors"
            >
              Sign In →
            </Link>
          </div>
        </div>
      )}

      {/* Compact Page Header + Filter Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3 pt-0.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.01em] text-[#f0f2f4] leading-tight">
              {isCommander ? "Leadership Command View" : "Command Dashboard"}
            </h1>
            <span
              className={cn(
                "text-[10px] font-medium tracking-[0.04em] px-2 py-0.5 rounded-[3px] border",
                summary
                  ? "bg-[rgba(56,184,124,0.1)] border-[rgba(56,184,124,0.28)] text-[#38b87c]"
                  : "bg-[rgba(255,255,255,0.04)] border-[rgba(255,255,255,0.1)] text-[#96a2ad]"
              )}
            >
              {summary ? "Live + Synthetic" : "Illustrative Preview"}
            </span>
            {isCommander && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#38b87c]">
                <EyeOff className="w-3 h-3" />
                Individual scores hidden
              </span>
            )}
          </div>
          <p className="text-[12px] text-[#7d8a96]">
            {isCommander
              ? "Aggregated cohort workload, recovery gaps, and psychosocial patterns (n ≥ 15 safeguard)."
              : "Unified operational workload, explainable fatigue trajectories, and human review queue."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5">
          <select
            value={selectedCohort}
            onChange={(e) => setSelectedCohort(e.target.value)}
            aria-label="Filter cohort"
            className="px-2.5 py-1.5 rounded-[4px] bg-[#10161d]/80 border border-[rgba(255,255,255,0.12)] text-[11.5px] text-[#eceff2] focus:outline-none focus:border-[#42c9d8]/60"
          >
            <option value="ALL">All Cohorts</option>
            <option value="Sector North — Coy B">Sector North — Coy B</option>
            <option value="High-Altitude Det-04">High-Altitude Det-04</option>
            <option value="Sector Central — Coy A">Sector Central — Coy A</option>
          </select>

          <div className="flex items-center gap-3 border-b border-[rgba(255,255,255,0.08)]">
            {(["7D", "30D", "90D"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTimeRange(r)}
                data-active={timeRange === r ? "true" : "false"}
                className="ws-tab ws-num text-[11px]"
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 1. BALANCED 3-COLUMN SPATIAL TRIPTYCH (video_1 + video_2 craft)  */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        {/* LEFT WING */}
        <div className="xl:col-span-3 flex flex-col gap-3.5">
          <div className="ws-card p-4">
            <SegmentedReadinessMeter
              label="SYSTEM READINESS"
              value={readinessPct}
              statusRows={[
                {
                  label: "PostgreSQL API",
                  status: sessionOk ? "NOMINAL" : hasAuthFailure ? "WARN" : "OFFLINE",
                },
                {
                  label: "Duty Coverage",
                  status: summary?.dutyFieldState === "Observed" ? "NOMINAL" : "WARN",
                },
                {
                  label: "Consent Gate",
                  status: "ACTIVE",
                },
                {
                  label: "P1 Wearables",
                  status: "OFFLINE",
                },
              ]}
            />
          </div>

          <div className="ws-card p-4 flex-1 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="ws-panel-head">FATIGUE DISTRIBUTION</span>
              <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
            </div>
            <TranslucentSegmentedBars items={fatigueColumns} height={138} />
          </div>
        </div>

        {/* CENTER CONTOUR MAP STAGE */}
        <div className="xl:col-span-6">
          <TacticalContourMap
            cohorts={displayedCohorts}
            isLive={Boolean(liveCohorts)}
            trendData={filteredTrend}
            timeRange={timeRange}
          />
        </div>

        {/* RIGHT WING */}
        <div className="xl:col-span-3 flex flex-col gap-3.5">
          <div className="ws-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="ws-panel-head">OPERATIONAL METRICS</span>
              <span className="text-[10px] text-[#6e7b87]">
                {summaryLoading ? "Syncing…" : summary ? "Live" : "Auth req"}
              </span>
            </div>

            <MiniTelemetryTiles
              tiles={[
                {
                  label: "Coverage",
                  value: summary ? String(summary.personnelCount) : "—",
                  icon: "activity",
                  tone: "#eceff2",
                },
                {
                  label: "Cohorts",
                  value: summary ? String(summary.cohortsAboveThreshold) : "—",
                  icon: "lock",
                  tone: "#42c9d8",
                },
                {
                  label: "Records",
                  value: summary ? String(summary.dutyRecordCount) : "—",
                  icon: "db",
                  tone: "#38b87c",
                },
              ]}
            />

            <HairlineSparkline data={sparklineValues} color="#38b87c" height={46} />

            <CircadianCompassRose
              bearingDeg={timeRange === "7D" ? 24 : timeRange === "30D" ? 42 : 68}
              size={78}
              metrics={[
                { label: "Day Shift", value: "08:00–20:00" },
                { label: "Night Watch", value: "20:00–06:00", tone: "#e28434" },
                { label: "Rest Ratio", value: "1 : 1.4", tone: "#38b87c" },
              ]}
            />
          </div>

          <div className="ws-card p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="ws-panel-head">BRIEFING &amp; REVIEW</span>
              <span className="text-[10px] text-[#6e7b87]">
                {isRedacted ? "Redacted" : summary ? "Live" : "Preview"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              <RadialArcGauge label="Recovery" value={78} color="#38b87c" size={58} />
              <RadialArcGauge label="Drift" value={24} color="#e28434" size={58} />
              <RadialArcGauge
                label="Complete"
                value={summary?.dutyCompletenessPct ?? null}
                color="#42c9d8"
                size={58}
              />
            </div>

            <div className="space-y-2">
              <ProtocolProgressRow
                title="Pending Human Reviews"
                value={isRedacted ? 0 : summary?.pendingHumanReviews ? Math.min(100, summary.pendingHumanReviews * 12) : 0}
                color="#e28434"
                statusLabel={
                  isRedacted ? "Masked" : summary?.pendingHumanReviews != null ? String(summary.pendingHumanReviews) : "—"
                }
              />
              <ProtocolProgressRow
                title="Active Interventions"
                value={isRedacted ? 0 : summary?.activeInterventions ? Math.min(100, summary.activeInterventions * 15) : 0}
                color="#38b87c"
                statusLabel={
                  isRedacted ? "Masked" : summary?.activeInterventions != null ? String(summary.activeInterventions) : "—"
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. BOTTOM DECK: Reserve Cells + Thermal Histogram + Gantt Strip  */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-3 ws-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="ws-panel-head">RECOVERY RESERVE</span>
            <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
          </div>
          <EmeraldReserveSchematic reservePct={78} activeCells={6} totalCells={8} />
        </div>

        <div className="lg:col-span-4 ws-card p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="ws-panel-head">LOAD &amp; STRAIN HISTOGRAM</span>
            <span className="ws-num text-[11px] font-medium text-[#38b87c]">NOMINAL · 93%</span>
          </div>
          <ThermalSegmentedHistogram values={thermalLoadValues} height={112} />
          <div className="flex items-center justify-between text-[10px] text-[#6e7b87] border-t border-[rgba(255,255,255,0.06)] pt-2">
            <span>Calm</span>
            <span>Watch</span>
            <span>Elevated</span>
            <span className="text-[#d64844]">Peak</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <GanttTimelineStrip isSynthetic={!liveCohorts} />
        </div>
      </div>

      {/* ================================================================ */}
      {/* 3. COHORT MATRIX & SECONDARY ANALYTICS (Floating frosted cards)  */}
      {/* ================================================================ */}
      <div className="ws-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="ws-panel-head">COHORT PSYCHOSOCIAL-RISK MATRIX</span>
            <span className={cn("text-[10px]", liveCohorts ? "text-[#38b87c]" : "text-[#6e7b87]")}>
              {liveCohorts ? "· Live" : "· Synthetic"}
            </span>
          </div>
          <Link href="/modules/organizational-risk" className="text-[11px] text-[#42c9d8] hover:underline">
            Full Cohort View →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-[rgba(255,255,255,0.08)] text-[10px] font-medium uppercase tracking-[0.08em] text-[#6e7b87]">
                <th className="py-2 pr-4 font-medium">Unit / Cohort</th>
                <th className="py-2 px-3 font-medium">Size</th>
                <th className="py-2 px-3 font-medium">Night Density</th>
                <th className="py-2 px-3 font-medium">Recovery Gap</th>
                <th className="py-2 px-3 font-medium">Workload</th>
                <th className="py-2 px-3 font-medium">Training Strain</th>
                <th className="py-2 pl-3 font-medium">Adoption</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.05)]">
              {displayedCohorts.map((row) => (
                <tr key={row.cohortId} className="hover:bg-[rgba(255,255,255,0.03)] transition-colors">
                  <td className="py-2.5 pr-4 text-[#eceff2]">{row.cohortName}</td>
                  <td className="py-2.5 px-3 ws-num text-[#96a2ad]">n={row.sampleSize}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[11px]",
                        row.nightDutyConcentration === "High"
                          ? "text-[#d64844]"
                          : row.nightDutyConcentration === "Elevated"
                            ? "text-[#e28434]"
                            : "text-[#42c9d8]"
                      )}
                    >
                      <span
                        className={cn(
                          "w-[5px] h-[5px] rounded-full",
                          row.nightDutyConcentration === "High"
                            ? "bg-[#d64844]"
                            : row.nightDutyConcentration === "Elevated"
                              ? "bg-[#e28434]"
                              : "bg-[#42c9d8]"
                        )}
                      />
                      {row.nightDutyConcentration}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 ws-num text-[#eceff2]">{row.recoveryGapScore}/100</td>
                  <td className="py-2.5 px-3 text-[#96a2ad]">{row.workloadPressure}</td>
                  <td className="py-2.5 px-3 text-[#6e7b87]">{row.trainingCycleStrain}</td>
                  <td className="py-2.5 pl-3 ws-num text-[#38b87c]">{row.interventionAdoptionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Secondary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-6 ws-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="ws-panel-head">RECOVERY TRAJECTORY &amp; DEBT</span>
                <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
              </div>
              <p className="text-[11px] text-[#7d8a96] mt-0.5">{RECOVERY_DEBT_NOTICE}</p>
            </div>
            <Link href="/modules/recovery-trajectory" className="text-[11px] text-[#42c9d8] hover:underline shrink-0">
              Details →
            </Link>
          </div>
          <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
        </div>

        <div className="lg:col-span-6 ws-card p-4 space-y-2">
          <div className="flex items-center gap-2">
            <span className="ws-panel-head">DUTY &amp; REST ALLOCATION</span>
            <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
          </div>
          <p className="text-[11px] text-[#7d8a96]">Weekly shift allocation vs uninterrupted recovery blocks</p>
          <DutyRestPatternChart data={filteredTrend} />
        </div>

        <div className="lg:col-span-6 ws-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="ws-panel-head">INTERVENTION OUTCOMES</span>
                <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
              </div>
              <p className="text-[11px] text-[#7d8a96] mt-0.5">Levels 0–4 pathway adoption vs recovery gains</p>
            </div>
            <Link href="/modules/intervention-intelligence" className="text-[11px] text-[#42c9d8] hover:underline shrink-0">
              5-Level Matrix →
            </Link>
          </div>
          <InterventionOutcomeChart />
        </div>

        <div className="lg:col-span-6 ws-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="ws-panel-head">DATA COMPLETENESS BY SOURCE</span>
                <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
              </div>
              <p className="text-[11px] text-[#7d8a96] mt-0.5">Signal quality &amp; optional P1 wearable separation</p>
            </div>
            <Link href="/modules/data-quality" className="text-[11px] text-[#42c9d8] hover:underline shrink-0">
              Monitor →
            </Link>
          </div>
          <DataCompletenessChart sources={DATA_SOURCES} />
        </div>
      </div>

      {/* Role-Specific Bottom Panel */}
      {!isRedacted ? (
        <div className="ws-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="ws-panel-head">AUTHORIZED WELFARE REVIEW QUEUE</span>
              <p className="text-[11.5px] text-[#7d8a96] mt-0.5">
                Rules engine recommends; an authorized Welfare Officer reviews evidence and records the final decision.
              </p>
            </div>
            <Link href="/modules/human-review" className="ws-btn-flat inline-flex items-center gap-1.5">
              Open Case Workspace
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {personnel.length === 0 ? (
            <div className="ws-tile px-3.5 py-3 text-[12px] text-[#7d8a96]">
              No individual records loaded for the current session. Sign in as an authorized Welfare Officer to review cases.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {personnel.slice(0, 3).map((p) => (
                <Link
                  key={p.pseudonymId}
                  href={`/modules/personnel-profile?id=${encodeURIComponent(p.pseudonymId)}`}
                  className="ws-tile hover:border-[rgba(66,201,216,0.4)] p-3 space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="ws-micro-code text-[#eceff2]">{p.pseudonymId}</span>
                    <span
                      className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded-[3px] border",
                        getWelfareStateBadgeClass(p.welfareOutput.currentState)
                      )}
                    >
                      {p.welfareOutput.currentState}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-[#7d8a96]">{p.unitCohort}</div>
                  <div className="ws-num text-[10.5px] text-[#96a2ad]">
                    Completeness: {p.welfareOutput.evidenceCompleteness}% · {p.welfareOutput.humanReviewStatus}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="ws-card border-l-2 border-l-[#38b87c] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="ws-panel-head text-[#38b87c]">AGGREGATE LEADERSHIP POLICY ACTIVE</div>
            <p className="text-[12px] text-[#96a2ad]">
              Individual personnel profiles, voluntary wellness entries, and case notes are masked for the Commander role
              to preserve personnel trust and prevent punitive misuse.
            </p>
          </div>
          <Link href="/modules/organizational-risk" className="ws-btn-flat shrink-0">
            Inspect Cohort Risk
          </Link>
        </div>
      )}

      {/* Quiet bottom disclosure */}
      <div className="text-[11px] text-[#6e7b87] px-1 pb-2">{SYNTHETIC_DISCLAIMER}</div>
    </div>
  );
}
