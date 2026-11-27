"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Eye,
  GitMerge,
  Search,
  ShieldCheck,
} from "lucide-react";
import { ModuleFrame } from "@/components/modules/ModuleFrame";
import { WelfareStateCard } from "@/components/WelfareStateCard";
import {
  OperationalWorkloadChart,
  RecoveryTrajectoryChart,
} from "@/components/charts/DashboardCharts";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import {
  OPERATIONAL_LOAD_TREND,
  RECOVERY_DEBT_NOTICE,
  RECOVERY_TRAJECTORY_SERIES,
} from "@/lib/syntheticData";
import { cn, getWelfareStateBadgeClass } from "@/lib/utils";

export function MyWelfareModule() {
  const { personnel, wellnessHistory } = useSakshamSession();
  const selfProfile = personnel[2] || personnel[0]; // IND-8841 Baseline synthetic self view

  return (
    <ModuleFrame
      slug="my-welfare"
      title="My Welfare Overview"
      explanation="Your private, consent-governed operational recovery overview. Command cannot view your voluntary wellness self-reports."
      metrics={[
        { label: "Current State", value: selfProfile.welfareOutput.currentState, hint: selfProfile.welfareOutput.trajectory },
        { label: "Avg Rest (7d)", value: `${selfProfile.restHoursAvg7d}h`, hint: "Target band ≥ 6.5h" },
        { label: "Voluntary Check-Ins", value: String(wellnessHistory.length), hint: "Consent active" },
        { label: "Next Protected Rest", value: "10h Block", hint: "Confirmed on roster" },
      ]}
      actionsSlot={
        <Link
          href="/modules/wellness-intelligence"
          className="px-3.5 py-2 rounded-lg bg-[#B4D477] text-[#080B08] font-medium text-xs"
        >
          Submit Voluntary Check-In
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6">
          <WelfareStateCard output={selfProfile.welfareOutput} subjectLabel={`Personal Pseudonym: ${selfProfile.pseudonymId}`} />
        </div>
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">My Recovery Trajectory</h2>
          <p className="text-[11px] text-[#C2B99B]">{RECOVERY_DEBT_NOTICE}</p>
          <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
        </div>
      </div>
    </ModuleFrame>
  );
}

export function PersonnelDirectoryModule() {
  const { personnel, setSelectedPersonnelId } = useSakshamSession();
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"duty" | "debt" | "completeness">("debt");

  const filtered = useMemo(() => {
    return personnel
      .filter((p) => {
        const matchesQuery =
          p.pseudonymId.toLowerCase().includes(query.toLowerCase()) ||
          p.unitCohort.toLowerCase().includes(query.toLowerCase()) ||
          p.roleCategory.toLowerCase().includes(query.toLowerCase());
        const matchesState = stateFilter === "ALL" || p.welfareOutput.currentState === stateFilter;
        return matchesQuery && matchesState;
      })
      .sort((a, b) => {
        if (sortBy === "duty") return b.dutyDuration7dHours - a.dutyDuration7dHours;
        if (sortBy === "completeness") return b.welfareOutput.evidenceCompleteness - a.welfareOutput.evidenceCompleteness;
        return b.recoveryDebtIndex - a.recoveryDebtIndex;
      });
  }, [personnel, query, sortBy, stateFilter]);

  return (
    <ModuleFrame
      slug="personnel-directory"
      title="Pseudonymous Personnel Directory"
      explanation="Authorized Welfare Officer roster using pseudonymous identifiers to separate identity from analytical signals."
      metrics={[
        { label: "Total Records", value: String(personnel.length), hint: "Synthetic demonstration cohort" },
        {
          label: "Priority / Elevated",
          value: String(
            personnel.filter((p) => p.welfareOutput.currentState === "Elevated" || p.welfareOutput.currentState === "Priority Review").length
          ),
          hint: "Requires human review",
        },
        { label: "Consent Enrolled", value: `${personnel.filter((p) => p.consentActive).length}/${personnel.length}` },
        { label: "Optional P1 Wearables", value: String(personnel.filter((p) => p.wearableLinked).length), hint: "Non-mandatory" },
      ]}
      filtersSlot={
        <>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#92998B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pseudonym ID, unit cohort, or role..."
              className="bg-transparent text-xs text-[#F1F2E9] w-full focus:outline-none"
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filter by welfare state"
            className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] text-xs font-mono text-[#F1F2E9]"
          >
            <option value="ALL">All States</option>
            <option value="Priority Review">Priority Review</option>
            <option value="Elevated">Elevated</option>
            <option value="Watch">Watch</option>
            <option value="Baseline">Baseline</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "duty" | "debt" | "completeness")}
            aria-label="Sort personnel"
            className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] text-xs font-mono text-[#F1F2E9]"
          >
            <option value="debt">Sort: Recovery Debt Index</option>
            <option value="duty">Sort: 7d Duty Hours</option>
            <option value="completeness">Sort: Evidence Completeness</option>
          </select>
        </>
      }
    >
      {filtered.length === 0 ? (
        <div className="panel-surface rounded-xl p-8 text-center text-sm text-[#92998B]">
          No pseudonymous profiles match your current filter criteria.
        </div>
      ) : (
        <div className="panel-surface rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#171E17] border-b border-[rgba(180,195,155,0.16)] font-mono text-[10px] uppercase text-[#92998B]">
                  <th className="py-3 px-4">Pseudonym ID</th>
                  <th className="py-3 px-3">Unit Cohort</th>
                  <th className="py-3 px-3">7d Duty / Night (14d)</th>
                  <th className="py-3 px-3">Welfare State</th>
                  <th className="py-3 px-3">Trajectory &amp; Confidence</th>
                  <th className="py-3 px-3">Completeness</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(180,195,155,0.1)]">
                {filtered.map((p) => (
                  <tr key={p.pseudonymId} className="hover:bg-[#171E17]/60">
                    <td className="py-3 px-4 font-mono text-[#F1F2E9]">{p.pseudonymId}</td>
                    <td className="py-3 px-3">
                      <div className="text-[#F1F2E9]">{p.unitCohort}</div>
                      <div className="text-[11px] text-[#92998B]">{p.roleCategory}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#C2B99B]">
                      {p.dutyDuration7dHours}h · {p.nightDutyCount14d} nights
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={cn(
                          "font-mono text-[10px] px-2 py-0.5 rounded border",
                          getWelfareStateBadgeClass(p.welfareOutput.currentState)
                        )}
                      >
                        {p.welfareOutput.currentState}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#C2B99B]">
                      {p.welfareOutput.trajectory} · {p.welfareOutput.confidence}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#B4D477]">{p.welfareOutput.evidenceCompleteness}%</td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/modules/personnel-profile?id=${encodeURIComponent(p.pseudonymId)}`}
                        onClick={() => setSelectedPersonnelId(p.pseudonymId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1D251D] border border-[rgba(180,212,119,0.28)] text-[#B4D477] font-mono text-[10px] hover:bg-[#253025]"
                      >
                        <Eye className="w-3 h-3" />
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ModuleFrame>
  );
}

export function PersonnelProfileModule() {
  const searchParams = useSearchParams();
  const { personnel, selectedPersonnelId, setSelectedPersonnelId } = useSakshamSession();
  const queryId = searchParams?.get("id");
  const activeId = queryId || selectedPersonnelId;
  const profile = personnel.find((p) => p.pseudonymId === activeId) || personnel[0];

  return (
    <ModuleFrame
      slug="personnel-profile"
      title={`Personnel Context: ${profile.pseudonymId}`}
      explanation="Pseudonymous individual intelligence view combining operational exposure, personal baseline sufficiency, and human review status."
      filtersSlot={
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[#92998B]">Select Pseudonym:</span>
          <select
            value={profile.pseudonymId}
            onChange={(e) => setSelectedPersonnelId(e.target.value)}
            aria-label="Select personnel pseudonym"
            className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] text-xs font-mono text-[#F1F2E9]"
          >
            {personnel.map((p) => (
              <option key={p.pseudonymId} value={p.pseudonymId}>
                {p.pseudonymId} — {p.unitCohort}
              </option>
            ))}
          </select>
        </div>
      }
      actionsSlot={
        <Link
          href="/modules/human-review"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#65744A] text-[#080B08] text-xs font-medium"
        >
          Open Human Review Queue <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          <WelfareStateCard output={profile.welfareOutput} subjectLabel={`${profile.unitCohort} · ${profile.roleCategory}`} />

          <div className="panel-surface rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold">Operational &amp; Recovery Context</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">DEPLOYMENT</div>
                <div className="font-medium text-[#F1F2E9] mt-1">
                  {profile.deploymentCategory} ({profile.deploymentDays}d)
                </div>
              </div>
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">CONSECUTIVE DUTY</div>
                <div className="font-medium text-[#D69B48] mt-1">{profile.consecutiveDutyDays} days</div>
              </div>
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">TRAINING LOAD</div>
                <div className="font-medium text-[#F1F2E9] mt-1">{profile.trainingLoadLevel}</div>
              </div>
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">AVG REST (7D)</div>
                <div className="font-medium text-[#B4D477] mt-1">{profile.restHoursAvg7d} hrs</div>
              </div>
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">CONSENT STATUS</div>
                <div className="font-medium text-[#F1F2E9] mt-1">{profile.consentActive ? "Active" : "Opted Out"}</div>
              </div>
              <div className="bg-[#171E17] p-3 rounded-lg">
                <div className="font-mono text-[10px] text-[#92998B]">P1 WEARABLE</div>
                <div className="font-medium text-[#C2B99B] mt-1">
                  {profile.wearableLinked ? "Optional Opt-In" : "Not Enrolled (Optional)"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">Recovery Trajectory</h2>
          <p className="text-[11px] text-[#C2B99B]">{RECOVERY_DEBT_NOTICE}</p>
          <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
        </div>
      </div>
    </ModuleFrame>
  );
}

export function PersonalBaselinesModule() {
  const { personnel } = useSakshamSession();
  const [selectedId, setSelectedId] = useState(personnel[0].pseudonymId);
  const p = personnel.find((item) => item.pseudonymId === selectedId) || personnel[0];

  return (
    <ModuleFrame
      slug="personal-baselines"
      title="Personal Baseline Engine"
      explanation="Distinguishes individual 90-day personal patterns from unit cohort averages so natural variation is never misread."
      metrics={[
        { label: "Baseline Confidence", value: p.baselineConfidence, hint: `${p.dataSufficiencyPct}% data sufficiency` },
        { label: "Personal Rest Baseline", value: "6.8 hrs", hint: `Current 7d: ${p.restHoursAvg7d} hrs` },
        { label: "Personal Night-Shift Rhythm", value: "4 / 14d", hint: `Current 14d: ${p.nightDutyCount14d} shifts` },
        { label: "Cohort Reference", value: "Aggregate Only", hint: "Never used for ranking" },
      ]}
      filtersSlot={
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="Select profile for baseline"
          className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] text-xs font-mono text-[#F1F2E9]"
        >
          {personnel.map((item) => (
            <option key={item.pseudonymId} value={item.pseudonymId}>
              {item.pseudonymId} — {item.unitCohort}
            </option>
          ))}
        </select>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="panel-surface rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Personal Pattern vs. Current Window</h2>
          <div className="space-y-3 text-xs">
            {[
              { metric: "7-Day Duty Duration", baseline: "48.0 hrs", current: `${p.dutyDuration7dHours} hrs`, delta: `+${(p.dutyDuration7dHours - 48).toFixed(1)}h` },
              { metric: "Night-Duty Exposure (14d)", baseline: "4 shifts", current: `${p.nightDutyCount14d} shifts`, delta: `${p.nightDutyCount14d - 4 >= 0 ? "+" : ""}${p.nightDutyCount14d - 4}` },
              { metric: "Inter-Shift Rest Window", baseline: "6.8 hrs", current: `${p.restHoursAvg7d} hrs`, delta: `${(p.restHoursAvg7d - 6.8).toFixed(1)}h` },
            ].map((row) => (
              <div key={row.metric} className="bg-[#171E17] rounded-lg p-3.5 flex items-center justify-between border border-[rgba(180,195,155,0.12)]">
                <div>
                  <div className="font-medium text-[#F1F2E9]">{row.metric}</div>
                  <div className="font-mono text-[10px] text-[#92998B] mt-0.5">Personal 90d Baseline: {row.baseline}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm text-[#C2B99B]">{row.current}</div>
                  <div className="font-mono text-[10px] text-[#D69B48]">{row.delta} vs self</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">Personal Baseline vs. Cohort Context</h2>
          <p className="text-xs text-[#92998B] leading-relaxed">
            SAKSHAM anchors fatigue detection to each individual&apos;s historical baseline rather than comparing
            personnel against each other. Cohort medians are displayed strictly to identify shared operational
            bottlenecks (such as unit-wide watch shortages).
          </p>
          <div className="bg-[#171E17] rounded-lg p-4 border border-[rgba(180,212,119,0.2)] space-y-2">
            <div className="font-mono text-[10px] text-[#B4D477] uppercase">Data Sufficiency Gate</div>
            <div className="w-full h-2 rounded-full bg-[#101510] overflow-hidden">
              <div className="h-full bg-[#B4D477]" style={{ width: `${p.dataSufficiencyPct}%` }} />
            </div>
            <div className="font-mono text-[11px] text-[#C2B99B]">
              {p.dataSufficiencyPct}% historical continuity ({p.baselineConfidence} baseline confidence)
            </div>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}

export function OperationalLoadModule() {
  const { personnel } = useSakshamSession();
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const filtered = personnel.filter((p) => categoryFilter === "ALL" || p.deploymentCategory === categoryFilter);

  return (
    <ModuleFrame
      slug="operational-load"
      title="Operational Load Intelligence"
      explanation="Monitors duty duration, shift types, night-duty frequency, consecutive duty streaks, deployment exposure, training load, and rest opportunities."
      metrics={[
        { label: "Avg 7d Duty Hours", value: "53.3 hrs", hint: "Across active shifts" },
        { label: "Peak Night Density", value: "8 / 14d", hint: "Sector North — Coy B" },
        { label: "Max Consecutive Streak", value: "11 days", hint: "Rotation threshold: 10d" },
        { label: "Mean Rest Window", value: "6.25 hrs", hint: "Inter-shift recovery" },
      ]}
      filtersSlot={
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter deployment category"
          className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] text-xs font-mono text-[#F1F2E9]"
        >
          <option value="ALL">All Deployment Categories</option>
          <option value="Field Rotation">Field Rotation</option>
          <option value="High-Altitude">High-Altitude</option>
          <option value="Quick-Response">Quick-Response</option>
          <option value="Static">Static</option>
        </select>
      }
    >
      <div className="space-y-5">
        <div className="panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">Longitudinal Operational Exposure (8-Week Window)</h2>
          <OperationalWorkloadChart data={OPERATIONAL_LOAD_TREND} />
        </div>

        <div className="panel-surface rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#171E17] border-b border-[rgba(180,195,155,0.16)] font-mono text-[10px] uppercase text-[#92998B]">
                  <th className="py-3 px-4">Unit / Pseudonym</th>
                  <th className="py-3 px-3">Deployment Category</th>
                  <th className="py-3 px-3">7d Duty</th>
                  <th className="py-3 px-3">Night Shifts (14d)</th>
                  <th className="py-3 px-3">Consecutive Days</th>
                  <th className="py-3 px-3">Training Load</th>
                  <th className="py-3 px-4">Rest Opportunity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(180,195,155,0.1)]">
                {filtered.map((p) => (
                  <tr key={p.pseudonymId} className="hover:bg-[#171E17]/60">
                    <td className="py-3 px-4">
                      <div className="font-mono text-[#F1F2E9]">{p.pseudonymId}</div>
                      <div className="text-[11px] text-[#92998B]">{p.unitCohort}</div>
                    </td>
                    <td className="py-3 px-3 text-[#C2B99B]">
                      {p.deploymentCategory} ({p.deploymentDays}d)
                    </td>
                    <td className="py-3 px-3 font-mono">{p.dutyDuration7dHours}h</td>
                    <td className="py-3 px-3 font-mono">{p.nightDutyCount14d}</td>
                    <td className="py-3 px-3 font-mono text-[#D69B48]">{p.consecutiveDutyDays}d</td>
                    <td className="py-3 px-3 font-mono">{p.trainingLoadLevel}</td>
                    <td className="py-3 px-4 font-mono text-[#B4D477]">{p.restHoursAvg7d}h avg</td>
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

export function FatigueRiskModule() {
  const { personnel } = useSakshamSession();

  return (
    <ModuleFrame
      slug="fatigue-risk"
      title="Fatigue Risk Intelligence"
      explanation="Presents understandable fatigue states, trajectories, evidence completeness, and contributing operational indicators — never false-precision stress scores."
      metrics={[
        { label: "Priority Review", value: "1", hint: "High confidence" },
        { label: "Elevated State", value: "1", hint: "Moderate confidence" },
        { label: "Watch State", value: "2", hint: "Preventive monitoring" },
        { label: "Baseline State", value: "2", hint: "Nominal rhythm" },
      ]}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {personnel.map((p) => (
          <WelfareStateCard
            key={p.pseudonymId}
            output={p.welfareOutput}
            subjectLabel={`${p.pseudonymId} · ${p.unitCohort}`}
          />
        ))}
      </div>
    </ModuleFrame>
  );
}

export function RecoveryTrajectoryModule() {
  return (
    <ModuleFrame
      slug="recovery-trajectory"
      title="Recovery & Trajectory Intelligence"
      explanation="Tracks rest opportunities, recovery gaps, post-intervention changes, and the internal Recovery Debt Index."
      metrics={[
        { label: "Recovery Debt Index", value: "51 / 100", hint: "Improving from 68 peak" },
        { label: "Mean Rest Gain", value: "+1.2 hrs", hint: "Post 48h rotation" },
        { label: "Recovery Gap Events", value: "3", hint: "Past 21 days" },
        { label: "Validation Notice", value: "Internal KPI", hint: "Non-clinical indicator" },
      ]}
    >
      <div className="space-y-4">
        <div className="panel-elevated rounded-xl p-4 border border-[rgba(214,155,72,0.3)] flex items-center gap-3 text-xs text-[#C2B99B]">
          <AlertTriangle className="w-4 h-4 text-[#D69B48] shrink-0" />
          <span>{RECOVERY_DEBT_NOTICE}</span>
        </div>

        <div className="panel-surface rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold">21-Day Recovery Trajectory &amp; Intervention Impact</h2>
          <RecoveryTrajectoryChart data={RECOVERY_TRAJECTORY_SERIES} />
        </div>
      </div>
    </ModuleFrame>
  );
}

export function ContextualRiskFusionModule() {
  const { personnel } = useSakshamSession();
  const [selectedId, setSelectedId] = useState(personnel[0].pseudonymId);
  const profile = personnel.find((p) => p.pseudonymId === selectedId) || personnel[0];

  const pipelineSteps = [
    { name: "Operational Context", detail: `${profile.dutyDuration7dHours}h / 7d · ${profile.nightDutyCount14d} night shifts` },
    { name: "Personal Baseline", detail: `${profile.baselineConfidence} confidence (${profile.dataSufficiencyPct}% sufficiency)` },
    { name: "Data Quality", detail: `${profile.welfareOutput.evidenceCompleteness}% evidence completeness` },
    { name: "Fatigue & Recovery", detail: `Rest ${profile.restHoursAvg7d}h · Debt Index ${profile.recoveryDebtIndex}` },
    { name: "Wellness Indicators", detail: profile.consentActive ? "Voluntary consent active" : "Opted out (respected)" },
    { name: "Contextual Fusion", detail: "Multi-factor non-diagnostic fusion" },
    { name: "Welfare State", detail: `${profile.welfareOutput.currentState} (${profile.welfareOutput.trajectory})` },
  ];

  return (
    <ModuleFrame
      slug="contextual-risk-fusion"
      title="Contextual Risk Fusion Pipeline"
      explanation="Explainable intelligence pipeline ensuring physiological or duty deviations are interpreted in context — never treated as proof of psychological stress."
      filtersSlot={
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="Select profile for fusion"
          className="px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.2)] text-xs font-mono text-[#F1F2E9]"
        >
          {personnel.map((p) => (
            <option key={p.pseudonymId} value={p.pseudonymId}>
              {p.pseudonymId} — {p.welfareOutput.currentState}
            </option>
          ))}
        </select>
      }
    >
      <div className="space-y-5">
        {/* 7-Stage Pipeline */}
        <div className="panel-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#B4D477]">
            <GitMerge className="w-4 h-4" />
            <span>Explainable Fusion Lineage</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {pipelineSteps.map((st, idx) => (
              <div
                key={st.name}
                className="bg-[#171E17] rounded-lg p-3 border border-[rgba(180,195,155,0.16)] flex flex-col justify-between gap-2"
              >
                <div className="font-mono text-[9px] text-[#8B9B62]">STAGE 0{idx + 1}</div>
                <div className="font-display text-xs font-semibold text-[#F1F2E9]">{st.name}</div>
                <div className="text-[11px] text-[#92998B] leading-snug">{st.detail}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <WelfareStateCard output={profile.welfareOutput} subjectLabel={profile.pseudonymId} />
          </div>
          <div className="lg:col-span-5 panel-surface rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold">Evidence Sources &amp; Missingness</h2>
            <div className="space-y-2.5 text-xs">
              {[
                { src: "Duty & Watch Schedule", fresh: "14m ago", comp: 96 },
                { src: "Leave & Recovery Ledger", fresh: "2h ago", comp: 88 },
                { src: "Voluntary Wellness Check-In", fresh: profile.consentActive ? "15h ago" : "Opt-out", comp: profile.consentActive ? 74 : 0 },
                { src: "Optional P1 Wearable", fresh: profile.wearableLinked ? "45m ago" : "Not enrolled", comp: profile.wearableLinked ? 85 : 0 },
              ].map((ev) => (
                <div key={ev.src} className="bg-[#171E17] rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-[#F1F2E9]">{ev.src}</div>
                    <div className="font-mono text-[10px] text-[#92998B] flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> Freshness: {ev.fresh}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#B4D477]">{ev.comp}%</span>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2 pt-2 text-[11px] text-[#92998B]">
              <Activity className="w-4 h-4 text-[#8B9B62] shrink-0 mt-0.5" />
              <span>Physiological or duty deviations are never treated as proof of psychological stress.</span>
            </div>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}

export { ShieldCheck };

