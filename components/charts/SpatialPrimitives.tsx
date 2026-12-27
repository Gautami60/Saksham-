"use client";

import React from "react";
import type { CohortPsychosocialCell } from "@/types/saksham";
import { TacticalContourMap } from "@/components/charts/TacticalContourMap";

/**
 * Thin Circular Radial Donut Gauge (video_2.mp4 FIRE SUPPORT style).
 */
export function RadialArcGauge({
  label,
  value,
  color = "#38b87c",
  size = 64,
}: {
  label: string;
  value: number | null;
  color?: string;
  size?: number;
}) {
  const r = 24;
  const circ = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const offset = circ * (1 - pct / 100);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 60 60" width={size} height={size} className="shrink-0">
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="3"
        />
        {value !== null && (
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 30 30)"
            style={{ transition: "stroke-dashoffset 450ms cubic-bezier(0.22, 0.61, 0.36, 1)" }}
          />
        )}
        <text
          x="30"
          y="33.5"
          textAnchor="middle"
          fill={value === null ? "#6e7b87" : "#eceff2"}
          fontSize="11.5"
          fontWeight="400"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {value === null ? "—" : `${Math.round(pct)}%`}
        </text>
      </svg>
      <span className="text-[10px] text-[#8d9aa6] tracking-[0.02em]">{label}</span>
    </div>
  );
}

/**
 * Ultra-slim 3px horizontal progress track.
 */
export function SegmentedBar({
  value,
  color = "#42c9d8",
  label,
  rightText,
}: {
  value: number | null;
  color?: string;
  label?: string;
  rightText?: string;
}) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1">
      {(label || rightText) && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#c5cfd8] truncate">{label}</span>
          <span className="ws-num text-[10px] text-[#8d9aa6] shrink-0">
            {rightText ?? (value === null ? "—" : `${Math.round(pct)}%`)}
          </span>
        </div>
      )}
      <div className="h-[3px] w-full bg-[rgba(255,255,255,0.075)] rounded-[1px] overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

/**
 * Bottom Multi-Track Gantt Timeline Strip (video_2.mp4 frames 00:12 / 00:18).
 */
export function GanttTimelineStrip({ isSynthetic = true }: { isSynthetic?: boolean }) {
  const ticks = ["W-06", "W-05", "W-04", "W-03", "W-02", "W-01", "TODAY"];
  const tracks: Array<{
    name: string;
    segments: Array<{ left: string; width: string; color: string; title: string }>;
  }> = [
    {
      name: "Day Duty",
      segments: [
        { left: "2%", width: "36%", color: "rgba(66,201,216,0.72)", title: "Routine Rotation" },
        { left: "44%", width: "26%", color: "rgba(66,201,216,0.52)", title: "Maintenance" },
        { left: "75%", width: "21%", color: "rgba(66,201,216,0.72)", title: "Normal Watch" },
      ],
    },
    {
      name: "Night Watch",
      segments: [
        { left: "16%", width: "22%", color: "rgba(226,132,52,0.75)", title: "Cluster 1" },
        { left: "50%", width: "28%", color: "rgba(226,132,52,0.85)", title: "Cluster 2" },
      ],
    },
    {
      name: "Rest Window",
      segments: [
        { left: "0%", width: "16%", color: "rgba(56,184,124,0.7)", title: "Protected Block" },
        { left: "38%", width: "12%", color: "rgba(56,184,124,0.62)", title: "Decompression" },
        { left: "78%", width: "20%", color: "rgba(56,184,124,0.76)", title: "Scheduled Rest" },
      ],
    },
    {
      name: "Peak Strain",
      segments: [{ left: "58%", width: "11%", color: "rgba(214,72,68,0.82)", title: "Elevated Flag" }],
    },
    {
      name: "Check-In",
      segments: [
        { left: "24%", width: "2.2%", color: "#eceff2", title: "Voluntary Log" },
        { left: "52%", width: "2.2%", color: "#eceff2", title: "Voluntary Log" },
        { left: "86%", width: "2.2%", color: "#38b87c", title: "Latest Check-In" },
      ],
    },
  ];

  return (
    <div className="ws-card p-3.5 space-y-2.5 h-full flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="ws-panel-head">MULTI-TRACK TIMELINE</span>
          {isSynthetic && (
            <span className="text-[10px] text-[#6e7b87]">· Synthetic</span>
          )}
        </div>
        <div className="hidden sm:flex items-center gap-5 ws-num text-[9.5px] text-[#6e7b87]">
          {ticks.map((t) => (
            <span key={t} className={t === "TODAY" ? "text-[#e28434] font-medium" : ""}>
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="relative space-y-2 flex-1 flex flex-col justify-center">
        <div
          className="absolute top-0 bottom-0 right-[2.5%] w-px bg-[#e28434]/60 pointer-events-none z-10"
          aria-hidden="true"
        />
        {tracks.map((tr) => (
          <div key={tr.name} className="flex items-center gap-3">
            <span className="w-[74px] shrink-0 text-[10.5px] text-[#96a2ad] truncate">{tr.name}</span>
            <div className="relative flex-1 h-[7px] bg-[rgba(255,255,255,0.04)] rounded-[1px]">
              {tr.segments.map((seg, idx) => (
                <span
                  key={idx}
                  title={seg.title}
                  className="absolute top-0 bottom-0 rounded-[1.5px]"
                  style={{ left: seg.left, width: seg.width, backgroundColor: seg.color }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Legacy export wrapper kept for any sibling imports — routes cleanly to TacticalContourMap.
 */
export function CohortZoneMap({
  cohorts,
  isLive,
}: {
  cohorts: CohortPsychosocialCell[];
  isLive: boolean;
}) {
  return <TacticalContourMap cohorts={cohorts} isLive={isLive} trendData={[]} timeRange="30D" />;
}
