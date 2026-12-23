"use client";

import React, { useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  Layers,
  PhoneCall,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { ModuleFrame } from "@/components/modules/ModuleFrame";
import { WelfareStateCard } from "@/components/WelfareStateCard";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { COHORT_PSYCHOSOCIAL_HEATMAP, INTERVENTION_CATALOGUE } from "@/lib/syntheticData";
import type { HumanReviewCase, ReviewStatusLabel } from "@/types/saksham";
import { cn } from "@/lib/utils";

export function WellnessIntelligenceModule() {
  const { role, wellnessHistory, addWellnessCheckIn } = useSakshamSession();
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [physicalFatigue, setPhysicalFatigue] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [workloadManageability, setWorkloadManageability] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [recoverySatisfaction, setRecoverySatisfaction] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [voluntaryNote, setVoluntaryNote] = useState("");
  const [consentChecked, setConsentChecked] = useState(true);
  const [urgentSupport, setUrgentSupport] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) return;
    await addWellnessCheckIn({
      date: new Date().toISOString().slice(0, 10),
      sleepQuality,
      physicalFatigue,
      workloadManageability,
      recoverySatisfaction,
      voluntaryNote: voluntaryNote.trim() || "Routine voluntary self-report.",
      urgentSupportRequested: urgentSupport,
      consentVerified: consentChecked,
    });
    setSubmittedNotice(
      urgentSupport
        ? "Deterministic Level 4 Safety Pathway triggered — authorized human Welfare Officer & Clinical on-call notified immediately."
        : "Voluntary check-in recorded under active consent."
    );
    setVoluntaryNote("");
    setUrgentSupport(false);
  };

  return (
    <ModuleFrame
      slug="wellness-intelligence"
      title="Wellness Intelligence (Voluntary & Consent-Gated)"
      explanation="Voluntary structured self-reporting, historical wellness trends, and deterministic human support pathways."
      metrics={[
        { label: "Participation", value: "100% Voluntary", hint: "No disciplinary link" },
        { label: "Recorded Check-Ins", value: String(wellnessHistory.length), hint: "Consent verified" },
        { label: "Safety Pathway", value: "Deterministic", hint: "Immediate human escalation" },
        { label: "Command Visibility", value: "Blocked", hint: "Protected by ABAC" },
      ]}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 panel-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#B4D477]">
            <HeartHandshake className="w-4 h-4" />
            <span>Voluntary Wellness Check-In</span>
          </div>

          {submittedNotice && (
            <div className="rounded-lg p-3 bg-[#1D251D] border border-[#B4D477]/45 text-xs text-[#F1F2E9] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
              <span>{submittedNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {(
              [
                { label: "Sleep Restfulness (1=Poor, 5=Restorative)", val: sleepQuality, set: setSleepQuality },
                { label: "Physical Fatigue (1=Low, 5=Heavy)", val: physicalFatigue, set: setPhysicalFatigue },
                { label: "Workload Manageability (1=Overloaded, 5=Balanced)", val: workloadManageability, set: setWorkloadManageability },
                { label: "Recovery Satisfaction (1=Insufficient, 5=Adequate)", val: recoverySatisfaction, set: setRecoverySatisfaction },
              ] as const
            ).map((field) => (
              <div key={field.label} className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#F1F2E9]">{field.label}</span>
                  <span className="font-mono text-[#B4D477]">{field.val}/5</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => field.set(n)}
                      className={cn(
                        "py-1.5 rounded-md font-mono border cursor-pointer transition-colors",
                        field.val === n
                          ? "bg-[#65744A] border-[#B4D477] text-[#080B08] font-semibold"
                          : "bg-[#171E17] border-[rgba(180,195,155,0.16)] text-[#92998B]"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div className="space-y-1.5">
              <label className="text-[#F1F2E9] block">Personal Observation (Optional)</label>
              <textarea
                rows={2}
                value={voluntaryNote}
                onChange={(e) => setVoluntaryNote(e.target.value)}
                placeholder="Optional note on rest, shift timing, or support preference..."
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-2.5 text-xs text-[#F1F2E9] focus:outline-none focus:border-[#B4D477]"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#171E17] border border-[rgba(215,107,87,0.28)] cursor-pointer">
              <input
                type="checkbox"
                checked={urgentSupport}
                onChange={(e) => setUrgentSupport(e.target.checked)}
                className="mt-0.5 accent-[#D76B57]"
              />
              <div>
                <div className="font-medium text-[#D76B57]">Request Immediate Human Welfare Support (Level 4 Safety Pathway)</div>
                <div className="text-[11px] text-[#92998B]">
                  Bypasses ML queues and routes deterministically to an authorized human responder immediately.
                </div>
              </div>
            </label>

            <label className="flex items-center gap-2 text-[#C2B99B] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="accent-[#B4D477]"
              />
              <span>I explicitly consent to recording this voluntary check-in for personal welfare support.</span>
            </label>

            <button
              type="submit"
              disabled={!consentChecked}
              className="w-full py-2.5 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] disabled:opacity-40 text-[#080B08] font-medium text-xs cursor-pointer"
            >
              {role === "welfare_officer" ? "Record Demonstration Check-In" : "Submit Voluntary Check-In"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="panel-surface rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold">Recent Voluntary Check-In History</h2>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {wellnessHistory.map((entry) => (
                <div key={entry.id} className="bg-[#171E17] rounded-lg p-3.5 border border-[rgba(180,195,155,0.14)] space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#B4D477]">
                      {entry.id} · {entry.date}
                    </span>
                    <span className="text-[#C2B99B]">{entry.syncStatus}</span>
                  </div>
                  <div className="text-xs text-[#F1F2E9]">{entry.voluntaryNote}</div>
                  <div className="font-mono text-[10px] text-[#92998B]">
                    Sleep {entry.sleepQuality}/5 · Fatigue {entry.physicalFatigue}/5 · Workload {entry.workloadManageability}/5 · Recovery {entry.recoverySatisfaction}/5
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel-elevated rounded-xl p-4 border border-[rgba(180,212,119,0.24)] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <PhoneCall className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-medium text-[#F1F2E9]">24/7 Confidential Human Support Channels</div>
                <div className="text-[#92998B]">Direct Welfare Helpline · Qualified Clinical Consultation (Non-Command)</div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#B4D477] px-2 py-1 rounded bg-[#101510]">READY</span>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}

export function OrganizationalRiskModule() {
  const [minCohort, setMinCohort] = useState(15);
  const visibleCohorts = COHORT_PSYCHOSOCIAL_HEATMAP.filter((c) => c.sampleSize >= minCohort);

  return (
    <ModuleFrame
      slug="organizational-risk"
      title="Organizational Psychosocial-Risk Intelligence"
      explanation="Aggregate unit and cohort workload trends, night-duty concentration, and recovery opportunity gaps protected by re-identification thresholds."
      metrics={[
        { label: "Privacy Threshold", value: `n ≥ ${minCohort}`, hint: "Small-cell suppression active" },
        { label: "Cohorts Shown", value: String(visibleCohorts.length), hint: "Out of 5 units" },
        { label: "Highest Recovery Gap", value: "71 / 100", hint: "Sector North — Coy B" },
        { label: "Avg Adoption", value: "82.6%", hint: "Level 0–2 interventions" },
      ]}
      filtersSlot={
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-[#92998B]">Aggregation Threshold:</span>
          {[15, 30, 40].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setMinCohort(n)}
              className={cn(
                "px-2.5 py-1 rounded font-mono cursor-pointer",
                minCohort === n ? "bg-[#65744A] text-[#080B08]" : "bg-[#171E17] text-[#92998B]"
              )}
            >
              n ≥ {n}
            </button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleCohorts.map((c) => (
          <div key={c.cohortId} className="panel-surface rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-[#B4D477]">{c.cohortId}</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#171E17] text-[#C2B99B]">
                n = {c.sampleSize}
              </span>
            </div>
            <h3 className="font-display text-base font-semibold">{c.cohortName}</h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#92998B]">Night-Duty Concentration</span>
                <span className="font-mono text-[#D69B48]">{c.nightDutyConcentration}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#92998B]">Recovery Gap Score</span>
                <span className="font-mono text-[#F1F2E9]">{c.recoveryGapScore}/100</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#92998B]">Deployment Intensity</span>
                <span className="font-mono text-[#C2B99B]">{c.deploymentIntensity}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#92998B]">Intervention Adoption</span>
                <span className="font-mono text-[#B4D477]">{c.interventionAdoptionPct}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </ModuleFrame>
  );
}

import { sakshamApi } from "@/services/apiClient";

export function InterventionIntelligenceModule() {
  const { role, cases, refreshAuthorizedData } = useSakshamSession();
  const [levelFilter, setLevelFilter] = useState<number | "ALL">("ALL");
  const [interventions, setInterventions] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [caseCode, setCaseCode] = useState(cases[0]?.caseId || "");
  const [category, setCategory] = useState("Duty and Workload Adjustment");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [targetDate, setTargetDate] = useState("2026-12-15");

  const [outcomeCode, setOutcomeCode] = useState<string | null>(null);
  const [outcomeClass, setOutcomeClass] = useState("Inconclusive");
  const [assessment, setAssessment] = useState("");

  const canManage = role === "welfare_officer" || role === "clinical_professional";
  const items = INTERVENTION_CATALOGUE.filter((i) => levelFilter === "ALL" || i.level === levelFilter);

  const loadInterventions = async () => {
    if (!canManage) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await sakshamApi.fetchInterventions();
      setInterventions(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load interventions.");
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    void loadInterventions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage]);

  React.useEffect(() => {
    if (!caseCode && cases[0]?.caseId) setCaseCode(cases[0].caseId);
  }, [caseCode, cases]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseCode || !title.trim() || !description.trim() || !reason.trim()) {
      setError("All required intervention fields must be provided.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await sakshamApi.createIntervention({
        caseCode,
        category,
        title: title.trim(),
        description: description.trim(),
        reasonForRecommendation: reason.trim(),
        targetFollowUpDate: targetDate,
        supportingEvidence: [caseCode],
      });
      setFeedback(`Intervention ${String(created.interventionCode)} submitted as Pending Approval.`);
      setTitle("");
      setDescription("");
      setReason("");
      await loadInterventions();
      await refreshAuthorizedData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create intervention.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (code: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await sakshamApi.approveIntervention(code);
      setFeedback(`Intervention ${code} approved and initiated.`);
      await loadInterventions();
      await refreshAuthorizedData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMeasureOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeCode || !assessment.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await sakshamApi.measureInterventionOutcome(outcomeCode, {
        outcomeClassification: outcomeClass,
        reviewerAssessment: assessment.trim(),
        actualCompletionDate: new Date().toISOString().slice(0, 10),
      });
      setFeedback(`Outcome recorded (${String(res.measurementCode)}: ${String(res.outcomeClassification)}).`);
      setOutcomeCode(null);
      setAssessment("");
      await loadInterventions();
      await refreshAuthorizedData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record outcome measurement.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModuleFrame
      slug="intervention-intelligence"
      title="Intervention Intelligence & Lifecycle Management"
      explanation="Policy-bounded 5-level intervention catalogue paired with live PostgreSQL-backed recommendations, human approval, and before/after outcome measurement."
      filtersSlot={
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setLevelFilter("ALL")}
            className={cn(
              "px-3 py-1 rounded font-mono text-xs cursor-pointer",
              levelFilter === "ALL" ? "bg-[#65744A] text-[#080B08]" : "bg-[#171E17] text-[#92998B]"
            )}
          >
            All Levels (0–4)
          </button>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={cn(
                "px-3 py-1 rounded font-mono text-xs cursor-pointer",
                levelFilter === lvl ? "bg-[#65744A] text-[#080B08]" : "bg-[#171E17] text-[#92998B]"
              )}
            >
              Level {lvl}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-lg p-3 bg-[#D76B57]/15 border border-[#D76B57]/40 text-xs text-[#D76B57]">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-lg p-3 bg-[#1D251D] border border-[#B4D477]/45 text-xs text-[#F1F2E9]">
            {feedback}
          </div>
        )}

        {canManage && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form onSubmit={handleCreate} className="lg:col-span-5 panel-surface rounded-xl p-4 space-y-3 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#B4D477]">
                Propose Intervention (Requires Human Approval)
              </div>
              <select
                value={caseCode}
                onChange={(e) => setCaseCode(e.target.value)}
                aria-label="Review case"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-2 text-xs text-[#F1F2E9]"
              >
                {cases.length === 0 ? (
                  <option value="">No assigned review cases</option>
                ) : (
                  cases.map((c) => (
                    <option key={c.caseId} value={c.caseId}>
                      {c.caseId} — {c.pseudonymId} ({c.status})
                    </option>
                  ))
                )}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Intervention category"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-2 text-xs text-[#F1F2E9]"
              >
                <option value="Duty and Workload Adjustment">Duty and Workload Adjustment</option>
                <option value="Rest and Recovery Opportunity">Rest and Recovery Opportunity</option>
                <option value="Training Workload Review">Training Workload Review</option>
                <option value="Welfare Officer Follow-up">Welfare Officer Follow-up</option>
                <option value="Voluntary Support Referral">Voluntary Support Referral</option>
                <option value="Authorized Professional Referral">Authorized Professional Referral</option>
              </select>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Intervention title"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-2 text-xs text-[#F1F2E9]"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description of proposed adjustment or referral"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-2.5 text-xs text-[#F1F2E9]"
              />
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for recommendation"
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-2.5 text-xs text-[#F1F2E9]"
              />
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-2 text-xs text-[#F1F2E9]"
              />
              <button
                type="submit"
                disabled={submitting || !caseCode}
                className="w-full py-2 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] disabled:opacity-50 text-[#080B08] font-medium cursor-pointer"
              >
                {submitting ? "Submitting..." : "Submit for Human Approval"}
              </button>
            </form>

            <div className="lg:col-span-7 panel-surface rounded-xl p-4 space-y-3 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#B4D477]">
                Assigned Live Interventions ({interventions.length})
              </div>
              {loading ? (
                <div className="text-[#92998B]">Loading interventions...</div>
              ) : interventions.length === 0 ? (
                <div className="text-[#92998B]">No interventions recorded for your account yet.</div>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {interventions.map((row) => {
                    const code = String(row.interventionCode);
                    const approvalStatus = String(row.approvalStatus);
                    return (
                      <div key={code} className="bg-[#171E17] rounded-lg p-3.5 border border-[rgba(180,195,155,0.14)] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="text-[#B4D477]">
                            {code} · Case {String(row.caseCode)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#101510] text-[#C2B99B]">
                            {approvalStatus} · Outcome: {String(row.outcomeStatus)}
                          </span>
                        </div>
                        <div className="font-medium text-[#F1F2E9]">{String(row.title)}</div>
                        <div className="text-[#92998B]">{String(row.description)}</div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {approvalStatus === "Pending Approval" && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleApprove(code)}
                              className="px-3 py-1.5 rounded bg-[#B4D477] text-[#080B08] font-medium cursor-pointer disabled:opacity-50"
                            >
                              Approve &amp; Initiate
                            </button>
                          )}
                          {(approvalStatus === "Active" || approvalStatus === "Completed") && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => setOutcomeCode(code)}
                              className="px-3 py-1.5 rounded bg-[#1D251D] border border-[#B4D477]/40 text-[#B4D477] cursor-pointer"
                            >
                              Measure Outcome
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {outcomeCode && (
                <form onSubmit={handleMeasureOutcome} className="bg-[#101510] rounded-lg p-3 border border-[rgba(180,212,119,0.28)] space-y-2">
                  <div className="font-mono text-[10px] text-[#B4D477]">
                    Record Outcome for {outcomeCode} (Non-Causal Observation)
                  </div>
                  <select
                    value={outcomeClass}
                    onChange={(e) => setOutcomeClass(e.target.value)}
                    aria-label="Outcome classification"
                    className="w-full rounded bg-[#171E17] border border-[rgba(180,195,155,0.2)] px-2.5 py-1.5 text-xs text-[#F1F2E9]"
                  >
                    <option value="Improved">Improved</option>
                    <option value="No Significant Change">No Significant Change</option>
                    <option value="Deteriorated">Deteriorated</option>
                    <option value="Inconclusive">Inconclusive</option>
                    <option value="Not Measured">Not Measured</option>
                  </select>
                  <textarea
                    rows={2}
                    value={assessment}
                    onChange={(e) => setAssessment(e.target.value)}
                    placeholder="Reviewer assessment (observed change only; do not claim causality)"
                    className="w-full rounded bg-[#171E17] border border-[rgba(180,195,155,0.2)] p-2 text-xs text-[#F1F2E9]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={submitting || !assessment.trim()}
                      className="px-3 py-1.5 rounded bg-[#B4D477] text-[#080B08] font-medium cursor-pointer disabled:opacity-50"
                    >
                      Save Outcome
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutcomeCode(null)}
                      className="px-3 py-1.5 rounded bg-[#171E17] text-[#92998B] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="panel-surface rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "font-mono text-[10px] px-2 py-0.5 rounded border",
                      item.level === 4
                        ? "bg-[#D76B57]/15 text-[#D76B57] border-[#D76B57]/40"
                        : item.level >= 2
                          ? "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40"
                          : "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40"
                    )}
                  >
                    LEVEL {item.level} · {item.levelName.toUpperCase()}
                  </span>
                  <span className="font-mono text-[10px] text-[#92998B]">{item.applicablePolicy}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F1F2E9]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#92998B]">{item.description}</p>
                <div className="text-[11px] text-[#C2B99B]">Eligibility: {item.eligibilityConstraint}</div>
              </div>

              <div className="shrink-0 bg-[#171E17] rounded-lg p-3.5 border border-[rgba(180,195,155,0.14)] min-w-[220px] space-y-1 text-xs">
                <div className="font-mono text-[10px] text-[#92998B]">DECISION OWNER</div>
                <div className="font-medium text-[#F1F2E9]">{item.authorizedOwner}</div>
                <div className="font-mono text-[10px] text-[#B4D477] pt-1">Duration: {item.typicalDuration}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ModuleFrame>
  );
}

export function HumanReviewModule() {
  const { cases, updateCaseDecision } = useSakshamSession();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.caseId || "");
  const [decisionReason, setDecisionReason] = useState("");
  const [followUpDate, setFollowUpDate] = useState("2026-12-05");
  const [observedOutcome, setObservedOutcome] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [decisionHistory, setDecisionHistory] = useState<
    Array<{
      id: string;
      status: string;
      decisionReason: string;
      followUpDate: string;
      decidedBy: string;
      createdAt: string;
    }>
  >([]);

  const filteredCases = cases.filter((c) => statusFilter === "ALL" || c.status === statusFilter);
  const activeCase: HumanReviewCase | undefined =
    cases.find((c) => c.caseId === selectedCaseId) || filteredCases[0] || cases[0];

  const loadHistory = async (caseId: string) => {
    try {
      const rows = await sakshamApi.fetchCaseDecisions(caseId);
      setDecisionHistory(rows);
    } catch {
      setDecisionHistory([]);
    }
  };

  React.useEffect(() => {
    if (activeCase?.caseId) {
      void loadHistory(activeCase.caseId);
    }
  }, [activeCase?.caseId]);

  const handleAction = async (nextStatus: ReviewStatusLabel) => {
    if (!activeCase) return;
    setError(null);
    setFeedback(null);
    if ((nextStatus === "Modified" || nextStatus === "Rejected") && !decisionReason.trim()) {
      setError("Please enter a documented reason before modifying or rejecting a recommendation.");
      return;
    }
    const reasonToSave =
      decisionReason.trim() ||
      (nextStatus === "No Intervention Required"
        ? "Verified operational context; continue routine monitoring."
        : `Authorized ${nextStatus.toLowerCase()} decision recorded by human reviewer.`);
    setSubmitting(true);
    try {
      await updateCaseDecision(activeCase.caseId, nextStatus, reasonToSave, followUpDate, observedOutcome || undefined);
      setFeedback(`Case ${activeCase.caseId} updated to "${nextStatus}". Audit event logged.`);
      setDecisionReason("");
      await loadHistory(activeCase.caseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save decision.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModuleFrame
      slug="human-review"
      title="Human Review & Case Management"
      explanation="AI may recommend. An authorized human decides. Review supporting evidence, missingness, and policy constraints before recording an action."
      metrics={[
        { label: "Total Cases", value: String(cases.length) },
        { label: "Pending Review", value: String(cases.filter((c) => c.status === "Pending Human Review").length), hint: "Requires human sign-off" },
        { label: "Accepted / Active", value: String(cases.filter((c) => c.status === "Accepted" || c.status === "Modified" || c.status === "Intervention Initiated").length) },
        { label: "Decision Rule", value: "Human-in-Loop", hint: "Zero autonomous actions" },
      ]}
      filtersSlot={
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "Pending Human Review", "Under Review", "Accepted", "Modified", "Intervention Initiated", "Completed", "Closed"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                "px-3 py-1 rounded font-mono text-xs cursor-pointer",
                statusFilter === st ? "bg-[#65744A] text-[#080B08]" : "bg-[#171E17] text-[#92998B]"
              )}
            >
              {st}
            </button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Case List */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredCases.length === 0 ? (
            <div className="panel-surface rounded-xl p-6 text-xs text-[#92998B]">No assigned cases match this filter.</div>
          ) : (
            filteredCases.map((c) => (
              <button
                key={c.caseId}
                type="button"
                onClick={() => {
                  setSelectedCaseId(c.caseId);
                  setFeedback(null);
                  setError(null);
                }}
                className={cn(
                  "w-full text-left panel-surface rounded-xl p-4 space-y-2 transition-all cursor-pointer",
                  activeCase?.caseId === c.caseId
                    ? "border-[#B4D477] bg-[#1D251D]"
                    : "hover:border-[#8B9B62]/50"
                )}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#B4D477]">{c.caseId} · {c.pseudonymId}</span>
                  <span className="px-2 py-0.5 rounded bg-[#101510] text-[#C2B99B]">{c.status}</span>
                </div>
                <div className="text-xs font-medium text-[#F1F2E9]">{c.detectedPattern}</div>
                <div className="font-mono text-[10px] text-[#92998B]">
                  {c.unitCohort} · Level {c.recommendedLevel} · Follow-up {c.followUpDate}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Selected Case Detail & Decision Controls */}
        {activeCase && (
          <div className="lg:col-span-7 space-y-4">
            <WelfareStateCard output={activeCase.welfareOutput} subjectLabel={`${activeCase.caseId} · ${activeCase.pseudonymId}`} />

            <div className="panel-surface rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(180,195,155,0.12)] pb-3">
                <div>
                  <div className="font-mono text-[10px] text-[#B4D477]">
                    RECOMMENDED LEVEL {activeCase.recommendedLevel} · {activeCase.applicablePolicy}
                  </div>
                  <h3 className="font-display text-base font-semibold mt-0.5">{activeCase.recommendedInterventionTitle}</h3>
                </div>
                <span className="font-mono text-[10px] text-[#C2B99B]">Owner: {activeCase.authorizedDecisionOwner}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {activeCase.evidenceSources.map((ev) => (
                  <div key={ev.source} className="bg-[#171E17] rounded-lg p-2.5 text-xs">
                    <div className="font-medium text-[#F1F2E9]">{ev.source}</div>
                    <div className="font-mono text-[10px] text-[#92998B] mt-0.5">
                      {ev.completeness}% · {ev.freshness}
                    </div>
                  </div>
                ))}
              </div>

              {error && (
                <div className="rounded-lg p-3 bg-[#D76B57]/15 border border-[#D76B57]/40 text-xs text-[#D76B57]">
                  {error}
                </div>
              )}

              {feedback && (
                <div className="rounded-lg p-3 bg-[#1D251D] border border-[#B4D477]/45 text-xs text-[#F1F2E9] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#B4D477] shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-mono text-[10px] text-[#92998B] block mb-1">FOLLOW-UP DATE</label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-1.5 text-xs text-[#F1F2E9]"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] text-[#92998B] block mb-1">OBSERVED OUTCOME (OPTIONAL)</label>
                    <input
                      type="text"
                      value={observedOutcome}
                      onChange={(e) => setObservedOutcome(e.target.value)}
                      placeholder="e.g., Rest window restored to 6.5h"
                      className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] px-3 py-1.5 text-xs text-[#F1F2E9]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-mono text-[10px] text-[#92998B] block mb-1">
                    DECISION REASON (REQUIRED FOR MODIFY / REJECT)
                  </label>
                  <textarea
                    rows={2}
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Document operational context or justification for the human review decision..."
                    className="w-full rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.18)] p-2.5 text-xs text-[#F1F2E9]"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("Under Review")}
                    className="px-3 py-2 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,195,155,0.24)] text-[#C2B99B] cursor-pointer disabled:opacity-50"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("Accepted")}
                    className="px-3.5 py-2 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] text-[#080B08] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Accept Recommendation
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("Modified")}
                    className="px-3.5 py-2 rounded-lg bg-[#D69B48]/20 hover:bg-[#D69B48]/30 border border-[#D69B48]/50 text-[#D69B48] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Modify Plan
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("Rejected")}
                    className="px-3.5 py-2 rounded-lg bg-[#D76B57]/15 hover:bg-[#D76B57]/25 border border-[#D76B57]/50 text-[#D76B57] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("No Intervention Required")}
                    className="px-3.5 py-2 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,195,155,0.24)] text-[#F1F2E9] cursor-pointer disabled:opacity-50"
                  >
                    No Intervention Required
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleAction("Closed")}
                    className="px-3 py-2 rounded-lg bg-[#101510] hover:bg-[#171E17] border border-[rgba(180,195,155,0.2)] text-[#92998B] cursor-pointer disabled:opacity-50"
                  >
                    Close Case
                  </button>
                </div>
              </div>

              {/* Immutable Decision History */}
              <div className="pt-3 border-t border-[rgba(180,195,155,0.12)] space-y-2">
                <div className="font-mono text-[10px] uppercase text-[#B4D477]">
                  Persisted Decision History ({decisionHistory.length})
                </div>
                {decisionHistory.length === 0 ? (
                  <div className="text-[11px] text-[#92998B]">No prior decisions recorded for this case.</div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {decisionHistory.map((d) => (
                      <div key={d.id} className="bg-[#171E17] rounded-lg p-2.5 text-[11px] flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-mono text-[#B4D477]">{d.status}</span>
                          <span className="text-[#92998B]"> — {d.decisionReason}</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#C2B99B]">
                          {d.decidedBy} · {d.createdAt.slice(0, 16).replace("T", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModuleFrame>
  );
}

export { AlertOctagon, Layers, ShieldAlert, UserCheck };

