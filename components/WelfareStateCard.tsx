"use client";

import React from "react";
import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, ShieldAlert } from "lucide-react";
import type { WelfareIntelligenceOutput } from "@/types/saksham";
import { cn, getConfidenceColor, getTrajectoryColor, getWelfareStateBadgeClass } from "@/lib/utils";

interface WelfareStateCardProps {
  output: WelfareIntelligenceOutput;
  subjectLabel?: string;
  compact?: boolean;
  dataSource?: "LIVE" | "SYNTHETIC DEMO";
}

export function WelfareStateCard({
  output,
  subjectLabel,
  compact = false,
  dataSource = "SYNTHETIC DEMO",
}: WelfareStateCardProps) {
  const TrajectoryIcon =
    output.trajectory === "Improving"
      ? ArrowUpRight
      : output.trajectory === "Deteriorating"
        ? ArrowDownRight
        : ArrowRight;

  return (
    <div className="panel-surface rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[rgba(236,234,228,0.12)] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7f8b96]">
              Explainable Welfare State
            </span>
            <span
              className={cn(
                "font-mono text-[10px] px-1.5 py-0.5 rounded border",
                dataSource === "LIVE"
                  ? "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40"
                  : "bg-[#141e29] text-[#94a3b8] border-[rgba(236,234,228,0.16)]"
              )}
            >
              {dataSource}
            </span>
          </div>
          {subjectLabel && (
            <p className="font-display text-sm font-medium text-[#eceae4] mt-1">{subjectLabel}</p>
          )}
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-medium",
            getWelfareStateBadgeClass(output.currentState)
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {output.currentState}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#0e151d] rounded-lg p-2.5 border border-[rgba(236,234,228,0.1)]">
          <div className="font-mono text-[10px] text-[#7f8b96] uppercase">Trajectory</div>
          <div className={cn("flex items-center gap-1 text-sm font-medium mt-1", getTrajectoryColor(output.trajectory))}>
            <TrajectoryIcon className="w-4 h-4" />
            {output.trajectory}
          </div>
        </div>
        <div className="bg-[#0e151d] rounded-lg p-2.5 border border-[rgba(236,234,228,0.1)]">
          <div className="font-mono text-[10px] text-[#7f8b96] uppercase">Evidence Sufficiency</div>
          <div className={cn("text-sm font-medium mt-1", getConfidenceColor(output.confidence))}>
            {output.confidence}
          </div>
        </div>
        <div className="bg-[#0e151d] rounded-lg p-2.5 border border-[rgba(236,234,228,0.1)]">
          <div className="font-mono text-[10px] text-[#7f8b96] uppercase">Evidence Completeness</div>
          <div className="text-sm font-mono font-medium text-[#eceae4] mt-1">
            {output.evidenceCompleteness}%
          </div>
        </div>
        <div className="bg-[#0e151d] rounded-lg p-2.5 border border-[rgba(236,234,228,0.1)]">
          <div className="font-mono text-[10px] text-[#7f8b96] uppercase">Human Review</div>
          <div className="text-xs font-medium text-[#94a3b8] mt-1.5 truncate" title={output.humanReviewStatus}>
            {output.humanReviewStatus}
          </div>
        </div>
      </div>

      {!compact && (
        <>
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7f8b96]">
              Primary Contributing Indicators
            </div>
            <ul className="space-y-1.5">
              {output.contributingIndicators.map((ind, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-[#eceae4]/90">
                  <AlertCircle className="w-3.5 h-3.5 text-[#42c9d8] shrink-0 mt-0.5" />
                  <span>{ind}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[rgba(236,234,228,0.12)]">
            <div className="flex items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-[#38b87c]" />
              <span className="text-[#7f8b96]">Recommended next step:</span>
              <span className="text-[#eceae4] font-medium">{output.recommendedNextStep}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#7f8b96]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#94a3b8]" />
              <span>Decision-support only · Non-diagnostic</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

