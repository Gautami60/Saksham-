"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  DatabaseZap,
  EyeOff,
  Filter,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  DataCompletenessChart,
  DutyRestPatternChart,
  FatigueDistributionChart,
  InterventionOutcomeChart,
  OperationalWorkloadChart,
  RecoveryTrajectoryChart,
} from "@/components/charts/DashboardCharts";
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
  const { role, personnel } = useSakshamSession();
  const [timeRange, setTimeRange] = useState<"7D" | "30D" | "90D">("30D");
  const [selectedCohort, setSelectedCohort] = useState<string>("ALL");
  const [summary, setSummary] = useState<DashboardSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [liveCohorts, setLiveCohorts] = useState<typeof COHORT_PSYCHOSOCIAL_HEATMAP | null>(null);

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
  }, [role]);

  const isCommander = role === "commander";
  const isAdmin = role === "system_admin";
  const isRedacted = isCommander || isAdmin;

  const filteredTrend = useMemo(() => {
    const sliceCount = timeRange === "7D" ? 4 : timeRange === "30D" ? 6 : 8;
    const multiplier = selectedCohort === "Sector North — Coy B" ? 1.08 : selectedCohort === "Sector Central — Coy A" ? 0.9 : 1;
    return OPERATIONAL_LOAD_TREND.slice(-sliceCount).map((pt) => ({
      ...pt,
      nightDutyHrs: Math.round(pt.nightDutyHrs * multiplier),
      dayDutyHrs: Math.round(pt.dayDutyHrs * multiplier),
    }));
  }, [selectedCohort, timeRange]);

  const fatigueDistribution = [
    { state: "Baseline", count: 58, color: "#42c9d8" },
    { state: "Watch", count: 26, color: "#94a3b8" },
    { state: "Elevated", count: 12, color: "#e88b3a" },
    { state: "Priority Review", count: 4, color: "#d94b43" },
  ];

  const overviewCards = [
    {
      title: "Personnel Coverage",
      value: summaryLoading ? "…" : summary ? String(summary.personnelCount) : "Unavailable",
      sub: summary ? `${summary.cohortsAboveThreshold} cohorts (n ≥ ${summary.minCohortAggregationSize})` : "API unavailable",
      icon: Users,
      accent: "text-[#38b87c]",
    },
    {
      title: "Duty Records (DB)",
      value: summaryLoading ? "…" : summary ? String(summary.dutyRecordCount) : "Unavailable",
      sub: summary ? `State: ${summary.dutyFieldState}` : "Live operational table",
      icon: Activity,
      accent: "text-[#94a3b8]",
    },
    {
      title: "Latest Coverage Date",
      value: summaryLoading ? "…" : summary?.dutyCoverageEnd ?? "No Data",
      sub: summary ? "Most recent duty entry" : "Awaiting ingestion",
      icon: ShieldAlert,
      accent: "text-[#e88b3a]",
    },
    {
      title: "Data Availability",
      value: summaryLoading ? "…" : summary?.dutyFieldState ?? "Unavailable",
      sub: summary ? `Updated ${summary.calculatedAt.slice(11, 19)} UTC` : "Not connected",
      icon: TrendingUp,
      accent: summary?.dutyFieldState === "Observed" ? "text-[#38b87c]" : "text-[#e88b3a]",
    },
    {
      title: "Pending Human Reviews",
      value: isRedacted
        ? "Redacted"
        : summaryLoading
          ? "…"
          : summary?.pendingHumanReviews != null
            ? String(summary.pendingHumanReviews)
            : "Unavailable",
      sub: isRedacted ? "Welfare Officer scope only" : "Assigned queue (live)",
      icon: ClipboardCheck,
      accent: isRedacted ? "text-[#7f8b96]" : "text-[#e88b3a]",
    },
    {
      title: "Active Interventions",
      value: isRedacted
        ? "Redacted"
        : summaryLoading
          ? "…"
          : summary?.activeInterventions != null
            ? String(summary.activeInterventions)
            : "Unavailable",
      sub: isRedacted ? "Welfare Officer scope only" : "Pending / Approved / Active",
      icon: CheckCircle2,
      accent: isRedacted ? "text-[#7f8b96]" : "text-[#38b87c]",
    },
    {
      title: "Duty Completeness",
      value: summaryLoading
        ? "…"
        : summary?.dutyCompletenessPct != null
          ? `${summary.dutyCompletenessPct}%`
          : "Insufficient",
      sub: summary ? "Live calculated metric" : "API unavailable",
      icon: DatabaseZap,
      accent: "text-[#42c9d8]",
    },
    {
      title: "Aggregate Cohorts",
      value: summaryLoading ? "…" : summary ? String(summary.cohortsAboveThreshold) : "Unavailable",
      sub: summary
        ? `Threshold n ≥ ${summary.minCohortAggregationSize}`
        : "Privacy safeguard",
      icon: Filter,
      accent: "text-[#38b87c]",
    },
  ];

  const displayedCohorts = liveCohorts ?? COHORT_PSYCHOSOCIAL_HEATMAP;

  return (
    <div className="space-y-6">
      {summaryError && (
        <div className="rounded-xl p-3.5 bg-[#d94b43]/15 border border-[#d94b43]/40 text-xs text-[#d94b43]">
          Dashboard summary unavailable: {summaryError}
        </div>
      )}
      {/* Synthetic & Privacy Boundary Banner */}
      <div className="panel-elevated rounded-md p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 border border-[rgba(126,184,153,0.22)]">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-mono text-[10px] px-2 py-0.5 rounded-[4px] bg-[#080C0B] text-[#7EB899] border border-[rgba(126,184,153,0.3)]">
            {summary ? "MIXED: LIVE + SYNTHETIC" : summaryError ? "UNAVAILABLE + SYNTHETIC" : "SYNTHETIC DEMONSTRATION"}
          </span>
          <span className="text-[#ECEEE8]/90">{SYNTHETIC_DISCLAIMER}</span>
        </div>
        {isCommander && (
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#38b87c]">
            <EyeOff className="w-3.5 h-3.5" />
            <span>COMMAND PRIVACY FIREWALL: INDIVIDUAL SCORES HIDDEN</span>
          </div>
        )}
      </div>

      {/* Header + Global Dashboard Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#eceae4]">
            {isCommander ? "Leadership Organizational Command View" : "Welfare Intelligence Command Dashboard"}
          </h1>
          <p className="text-xs sm:text-sm text-[#7f8b96] mt-1">
            {isCommander
              ? "Aggregated cohort workload, recovery gaps, and psychosocial patterns (minimum n ≥ 15 safeguard)."
              : "Unified operational workload, explainable fatigue trajectories, and pending human review queues."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedCohort}
            onChange={(e) => setSelectedCohort(e.target.value)}
            aria-label="Filter cohort"
            className="px-3 py-1.5 rounded-lg bg-[#0a121a] border border-[rgba(236,234,228,0.2)] text-xs font-mono text-[#eceae4] focus:outline-none focus:border-[#38b87c]"
          >
            <option value="ALL">All Cohorts (Synthetic)</option>
            <option value="Sector North — Coy B">Sector North — Coy B</option>
            <option value="High-Altitude Det-04">High-Altitude Det-04</option>
            <option value="Sector Central — Coy A">Sector Central — Coy A</option>
          </select>

          <div className="inline-flex rounded-lg bg-[#0a121a] p-0.5 border border-[rgba(236,234,228,0.2)]">
            {(["7D", "30D", "90D"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTimeRange(r)}
                className={cn(
                  "px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors cursor-pointer",
                  timeRange === r ? "bg-[#38b87c] text-[#05080d] font-medium" : "text-[#7f8b96] hover:text-[#eceae4]"
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 8 Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="panel-surface rounded-xl p-4 hover:border-[rgba(56,184,124,0.3)] transition-colors">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7f8b96]">{card.title}</span>
                <Icon className={cn("w-4 h-4", card.accent)} />
              </div>
              <div className={cn("font-display text-2xl font-semibold mt-2", card.accent)}>{card.value}</div>
              <div className="text-[11px] text-[#7f8b96] mt-1">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Main Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 panel-surface rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">Operational Workload Trend</h2>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
              </div>
              <p className="text-xs text-[#7f8b96]">Demo visualization — day duty, night watch hours &amp; rest opportunity ({timeRange})</p>
            </div>
            <Link href="/modules/operational-load" className="font-mono text-[10px] text-[#38b87c] hover:underline">
              Open Module →
            </Link>
          </div>
          <OperationalWorkloadChart data={filteredTrend} />
        </div>

        <div className="lg:col-span-5 panel-surface rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">Fatigue-State Distribution</h2>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
              </div>
              <p className="text-xs text-[#7f8b96]">Demo categorical breakdown (no single universal stress score)</p>
            </div>
            <Link href="/modules/fatigue-risk" className="font-mono text-[10px] text-[#38b87c] hover:underline">
              Open Module →
            </Link>
          </div>
          <FatigueDistributionChart counts={fatigueDistribution} />
        </div>
      </div>

      {/* Main Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">Recovery Trajectory &amp; Debt Index</h2>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
              </div>
              <p className="text-[11px] text-[#94a3b8]">{RECOVERY_DEBT_NOTICE}</p>
            </div>
            <Link href="/modules/recovery-trajectory" className="font-mono text-[10px] text-[#38b87c] hover:underline">
              Details →
            </Link>
          </div>
          <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
        </div>

        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold">Duty &amp; Rest Pattern Comparison</h2>
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
            </div>
            <p className="text-xs text-[#7f8b96]">Demo weekly shift allocation vs uninterrupted recovery blocks</p>
          </div>
          <DutyRestPatternChart data={filteredTrend} />
        </div>
      </div>

      {/* Cohort Psychosocial-Risk Heatmap (Privacy Safe) */}
      <div className="panel-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold">Cohort-Level Psychosocial-Risk Heatmap</h2>
              <span
                className={cn(
                  "font-mono text-[9px] px-1.5 py-0.5 rounded border",
                  liveCohorts
                    ? "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40"
                    : "bg-[#141e29] text-[#94a3b8] border-[rgba(236,234,228,0.2)]"
                )}
              >
                {liveCohorts ? "LIVE" : "SYNTHETIC"}
              </span>
            </div>
            <p className="text-xs text-[#7f8b96]">
              Aggregated organizational indicators across cohorts with n ≥ 15 re-identification threshold.
            </p>
          </div>
          <Link href="/modules/organizational-risk" className="font-mono text-[10px] text-[#38b87c] hover:underline">
            Full Cohort Intelligence →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[rgba(236,234,228,0.16)] font-mono text-[10px] uppercase text-[#7f8b96]">
                <th className="py-2.5 pr-4">Unit / Cohort</th>
                <th className="py-2.5 px-3">Cohort Size</th>
                <th className="py-2.5 px-3">Night-Duty Density</th>
                <th className="py-2.5 px-3">Recovery Gap</th>
                <th className="py-2.5 px-3">Workload Pressure</th>
                <th className="py-2.5 px-3">Training Strain</th>
                <th className="py-2.5 pl-3">Intervention Adoption</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(236,234,228,0.1)]">
              {displayedCohorts.map((row) => (
                <tr key={row.cohortId} className="hover:bg-[#0e151d]/70">
                  <td className="py-3 pr-4 font-medium text-[#eceae4]">{row.cohortName}</td>
                  <td className="py-3 px-3 font-mono text-[#94a3b8]">n = {row.sampleSize}</td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        "font-mono text-[10px] px-2 py-0.5 rounded border",
                        row.nightDutyConcentration === "High"
                          ? "bg-[#d94b43]/15 text-[#d94b43] border-[#d94b43]/40"
                          : row.nightDutyConcentration === "Elevated"
                            ? "bg-[#e88b3a]/15 text-[#e88b3a] border-[#e88b3a]/40"
                            : "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40"
                      )}
                    >
                      {row.nightDutyConcentration}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#eceae4]">{row.recoveryGapScore}/100</td>
                  <td className="py-3 px-3 font-mono text-[#94a3b8]">{row.workloadPressure}</td>
                  <td className="py-3 px-3 font-mono text-[#7f8b96]">{row.trainingCycleStrain}</td>
                  <td className="py-3 pl-3 font-mono text-[#38b87c]">{row.interventionAdoptionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Charts Row 3: Intervention Outcomes & Data Completeness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">Intervention Outcome Trends</h2>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
              </div>
              <p className="text-xs text-[#7f8b96]">Demo Levels 0–4 pathway adoption vs post-action recovery gains</p>
            </div>
            <Link href="/modules/intervention-intelligence" className="font-mono text-[10px] text-[#38b87c] hover:underline">
              5-Level Matrix →
            </Link>
          </div>
          <InterventionOutcomeChart />
        </div>

        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">Data Completeness by Source</h2>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#141e29] text-[#94a3b8] border border-[rgba(236,234,228,0.2)]">SYNTHETIC</span>
              </div>
              <p className="text-xs text-[#7f8b96]">Demo signal quality &amp; optional P1 wearable separation</p>
            </div>
            <Link href="/modules/data-quality" className="font-mono text-[10px] text-[#38b87c] hover:underline">
              Quality Monitor →
            </Link>
          </div>
          <DataCompletenessChart sources={DATA_SOURCES} />
        </div>
      </div>

      {/* Role-Specific Bottom Workspace Panel */}
      {!isRedacted ? (
        <div className="panel-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">Authorized Welfare Review Queue</h2>
              <p className="text-xs text-[#7f8b96]">
                Rules engine recommends; an authorized Welfare Officer reviews evidence and records the final decision.
              </p>
            </div>
            <Link
              href="/modules/human-review"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#38b87c] text-[#05080d] text-xs font-medium"
            >
              Open Case Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {personnel.slice(0, 3).map((p) => (
              <Link
                key={p.pseudonymId}
                href={`/modules/personnel-profile?id=${encodeURIComponent(p.pseudonymId)}`}
                className="bg-[#0e151d] hover:bg-[#141e29] rounded-lg p-4 border border-[rgba(236,234,228,0.14)] space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#eceae4]">{p.pseudonymId}</span>
                  <span
                    className={cn(
                      "font-mono text-[10px] px-2 py-0.5 rounded border",
                      getWelfareStateBadgeClass(p.welfareOutput.currentState)
                    )}
                  >
                    {p.welfareOutput.currentState}
                  </span>
                </div>
                <div className="text-xs text-[#7f8b96]">{p.unitCohort}</div>
                <div className="font-mono text-[10px] text-[#94a3b8]">
                  Completeness: {p.welfareOutput.evidenceCompleteness}% · {p.welfareOutput.humanReviewStatus}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel-surface rounded-xl p-5 flex items-center justify-between gap-4 border border-[rgba(56,184,124,0.24)]">
          <div className="space-y-1">
            <div className="font-mono text-xs text-[#38b87c] uppercase">Aggregate Leadership Policy Active</div>
            <p className="text-xs sm:text-sm text-[#7f8b96]">
              Individual personnel profiles, voluntary wellness entries, and case notes are masked for the Commander role
              to preserve personnel trust and prevent punitive misuse.
            </p>
          </div>
          <Link
            href="/modules/organizational-risk"
            className="shrink-0 px-4 py-2 rounded-lg bg-[#141e29] border border-[#38b87c]/40 text-xs font-mono text-[#eceae4]"
          >
            Inspect Cohort Risk
          </Link>
        </div>
      )}
    </div>
  );
}

