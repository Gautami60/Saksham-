"use client";

import React, { useMemo, useState } from "react";
import type { CohortPsychosocialCell, OperationalLoadTrendPoint } from "@/types/saksham";
import { CorticalXRayWireframe } from "@/components/charts/VideoWidgetKit";
import { OperationalWorkloadChart } from "@/components/charts/DashboardCharts";
import { cn } from "@/lib/utils";

/**
 * Deterministic organic elevation contour generator — builds dense curved
 * topographic isolines around multiple smooth peaks (no external images, no empty grid!).
 */
function buildContourPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  steps = 72
): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const wob =
      1 +
      0.16 * Math.sin(t * 2 + seed) +
      0.09 * Math.cos(t * 3 - seed * 1.4) +
      0.05 * Math.sin(t * 5 + seed * 0.7);
    const x = cx + Math.cos(t) * rx * wob;
    const y = cy + Math.sin(t) * ry * wob;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `${pts.join(" ")} Z`;
}

export function TacticalContourMap({
  cohorts,
  isLive,
  trendData,
  timeRange,
}: {
  cohorts: CohortPsychosocialCell[];
  isLive: boolean;
  trendData: OperationalLoadTrendPoint[];
  timeRange: "7D" | "30D" | "90D";
}) {
  const [view, setView] = useState<"map" | "xray" | "trend">("map");
  const [selectedIdx, setSelectedIdx] = useState(0);

  const letters = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"];
  const rowTicks = ["01", "02", "03", "04", "05", "06", "07", "08"];

  // 5 dense hill/ridge contour families (45+ smooth isolines total)
  const contourLines = useMemo(() => {
    const peaks = [
      { cx: 168, cy: 138, maxRx: 195, maxRy: 126, count: 11, seed: 0.4 },
      { cx: 432, cy: 108, maxRx: 170, maxRy: 112, count: 9, seed: 1.9 },
      { cx: 342, cy: 232, maxRx: 185, maxRy: 102, count: 9, seed: 3.1 },
      { cx: 525, cy: 215, maxRx: 135, maxRy: 95, count: 8, seed: 4.5 },
      { cx: 92, cy: 248, maxRx: 125, maxRy: 86, count: 7, seed: 2.6 },
    ];
    const lines: Array<{ d: string; opacity: number; stroke: string; key: string }> = [];
    peaks.forEach((p, pIdx) => {
      for (let i = 1; i <= p.count; i++) {
        const f = i / p.count;
        const opacity = 0.045 + (1 - f) * 0.11;
        lines.push({
          key: `p${pIdx}-l${i}`,
          d: buildContourPath(p.cx, p.cy, p.maxRx * f, p.maxRy * f, p.seed + f * 0.8),
          opacity,
          stroke: i <= 2 ? "#42c9d8" : "#9fb2c2",
        });
      }
    });
    return lines;
  }, []);

  // Subtle dark sector block footprints
  const sectorBlocks = [
    { x: 136, y: 112, w: 22, h: 11, r: -14 },
    { x: 166, y: 122, w: 14, h: 16, r: 8 },
    { x: 318, y: 196, w: 26, h: 10, r: 18 },
    { x: 348, y: 178, w: 16, h: 14, r: -6 },
    { x: 416, y: 90, w: 20, h: 10, r: 12 },
    { x: 446, y: 106, w: 12, h: 15, r: -18 },
    { x: 492, y: 192, w: 20, h: 9, r: 5 },
    { x: 244, y: 144, w: 16, h: 11, r: 22 },
    { x: 102, y: 214, w: 18, h: 10, r: -8 },
  ];

  const zoneCoords = [
    { x: 176, y: 126, r: 44 },
    { x: 374, y: 96, r: 38 },
    { x: 486, y: 192, r: 35 },
    { x: 268, y: 216, r: 42 },
    { x: 412, y: 228, r: 30 },
  ];

  const active = cohorts[selectedIdx] || cohorts[0];

  const toneFor = (level: string) => {
    if (level === "High") return { stroke: "#d64844", fill: "rgba(214,72,68,0.18)" };
    if (level === "Elevated") return { stroke: "#e28434", fill: "rgba(226,132,52,0.13)" };
    return { stroke: "#42c9d8", fill: "rgba(66,201,216,0.12)" };
  };

  return (
    <div className="ws-card ws-edge-optic p-3.5 flex flex-col gap-3 h-full">
      {/* Header + View Switch (Map | X-Ray | Trend) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="ws-panel-head truncate">SECTOR CONTOUR &amp; COHORT OVERVIEW</span>
          <span className={cn("text-[10px] shrink-0", isLive ? "text-[#38b87c]" : "text-[#6e7b87]")}>
            {isLive ? "· Live Aggregate" : "· Synthetic Sector Overlay"}
          </span>
        </div>

        <div className="flex items-center gap-3.5 border-b border-[rgba(255,255,255,0.08)]">
          {(
            [
              { id: "map", label: "MAP" },
              { id: "xray", label: "X-RAY" },
              { id: "trend", label: "TREND" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-active={view === tab.id ? "true" : "false"}
              onClick={() => setView(tab.id)}
              className="ws-tab ws-tab-amber text-[10px] tracking-[0.09em] pb-1"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Focal Canvas */}
      {view === "map" && (
        <div className="relative flex-1 min-h-[290px] bg-[#090f15] rounded-[5px] border border-[rgba(255,255,255,0.07)] overflow-hidden">
          {/* Top A–K Ruler */}
          <div className="absolute top-0 inset-x-0 pl-7 pr-3 py-1 flex justify-between border-b border-[rgba(255,255,255,0.06)] bg-[#070c11]/70 z-10 pointer-events-none">
            {letters.map((l) => (
              <span key={l} className="ws-micro-code text-[8.5px] text-[#6e7b87]/80">
                {l}
              </span>
            ))}
          </div>

          {/* Left 01–08 Ruler */}
          <div className="absolute left-0 top-6 bottom-6 w-6 flex flex-col justify-between items-center border-r border-[rgba(255,255,255,0.05)] bg-[#070c11]/55 z-10 pointer-events-none">
            {rowTicks.map((r) => (
              <span key={r} className="ws-micro-code text-[8px] text-[#6e7b87]/70">
                {r}
              </span>
            ))}
          </div>

          <svg viewBox="0 0 600 300" className="w-full h-full min-h-[290px] block" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="terrainVignette" cx="50%" cy="48%" r="65%">
                <stop offset="0%" stopColor="#16232f" stopOpacity="0.46" />
                <stop offset="65%" stopColor="#0b1218" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#060a0e" stopOpacity="0.72" />
              </radialGradient>
            </defs>

            <rect width="600" height="300" fill="url(#terrainVignette)" />

            {/* Dense organic elevation contour isolines */}
            <g>
              {contourLines.map((line) => (
                <path
                  key={line.key}
                  d={line.d}
                  fill="none"
                  stroke={line.stroke}
                  strokeOpacity={line.opacity}
                  strokeWidth="0.9"
                />
              ))}
            </g>

            {/* Dark tactical road / ridge corridor polylines */}
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path
                d="M -10,185 C 90,170 150,122 255,148 C 350,172 420,96 610,118"
                stroke="#22303c"
                strokeWidth="2.4"
                strokeOpacity="0.7"
              />
              <path
                d="M 118,-10 C 145,75 182,126 268,216 C 325,270 375,260 440,312"
                stroke="#1d2833"
                strokeWidth="1.8"
                strokeOpacity="0.65"
              />
              <path
                d="M 380,-10 C 370,65 374,96 412,228 C 430,270 460,290 480,312"
                stroke="rgba(66,201,216,0.16)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <path
                d="M 176,126 L 374,96 L 486,192 L 412,228 L 268,216 Z"
                stroke="rgba(66,201,216,0.18)"
                strokeWidth="0.9"
                strokeDasharray="2 5"
              />
            </g>

            {/* Micro sector block footprints */}
            <g>
              {sectorBlocks.map((b, i) => (
                <rect
                  key={i}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill="#1a222b"
                  stroke="#2b3744"
                  strokeWidth="0.6"
                  transform={`rotate(${b.r} ${b.x + b.w / 2} ${b.y + b.h / 2})`}
                  opacity="0.85"
                />
              ))}
            </g>

            {/* Tiny registration crosshairs */}
            {[
              [120, 74],
              [290, 112],
              [445, 146],
              [215, 250],
            ].map(([x, y], i) => (
              <g key={i} stroke="rgba(255,255,255,0.2)" strokeWidth="0.7">
                <line x1={x - 5} y1={y} x2={x + 5} y2={y} />
                <line x1={x} y1={y - 5} x2={x} y2={y + 5} />
              </g>
            ))}

            {/* Interactive Cohort Zone Rings */}
            {cohorts.slice(0, zoneCoords.length).map((c, idx) => {
              const pos = zoneCoords[idx];
              const tone = toneFor(c.nightDutyConcentration);
              const isSel = idx === selectedIdx;
              const isPriority = c.nightDutyConcentration === "High";
              const shortCode = c.cohortId.replace("COH-", "").slice(0, 10);

              return (
                <g key={c.cohortId} onClick={() => setSelectedIdx(idx)} className="cursor-pointer">
                  {/* Soft radial tint */}
                  <circle cx={pos.x} cy={pos.y} r={pos.r * 0.92} fill={tone.fill} opacity={isSel ? 1 : 0.7} />

                  {/* Outer rotating partial arc */}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={pos.r + 5}
                    fill="none"
                    stroke={tone.stroke}
                    strokeOpacity={isSel ? 0.7 : 0.32}
                    strokeWidth={isSel ? 1.3 : 0.9}
                    strokeDasharray="18 28 10 34"
                    className="ws-arc-rotate"
                  />

                  {/* Main dashed concentric ring */}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={pos.r * 0.68}
                    fill="none"
                    stroke={tone.stroke}
                    strokeOpacity={isSel ? 0.9 : 0.52}
                    strokeWidth={isSel ? 1.4 : 1}
                    strokeDasharray={isPriority ? "4 3" : "3 4"}
                    className={isPriority ? "ws-ring-pulse" : undefined}
                  />

                  {/* Inner vector crosshair pin */}
                  <circle cx={pos.x} cy={pos.y} r={isSel ? 4.2 : 3.2} fill={tone.stroke} />
                  <circle cx={pos.x} cy={pos.y} r={9} fill="none" stroke={tone.stroke} strokeOpacity="0.45" strokeWidth="0.8" />

                  {/* Hairline leader callout */}
                  <polyline
                    points={`${pos.x + 6},${pos.y - 6} ${pos.x + 26},${pos.y - 26} ${pos.x + 36},${pos.y - 26}`}
                    fill="none"
                    stroke={isSel ? "#eceff2" : "rgba(236,239,242,0.34)"}
                    strokeWidth="0.9"
                  />
                  <rect
                    x={pos.x + 36}
                    y={pos.y - 36}
                    width={78}
                    height={19}
                    rx="3"
                    fill="rgba(10,15,20,0.86)"
                    stroke={isSel ? tone.stroke : "rgba(255,255,255,0.14)"}
                    strokeWidth="0.8"
                  />
                  <text
                    x={pos.x + 42}
                    y={pos.y - 23.5}
                    fill={isSel ? "#f0f2f4" : "#b8c3ce"}
                    fontSize="8.8"
                    fontWeight="500"
                  >
                    {shortCode} · {c.sampleSize}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Bottom-left floating legend pill row */}
          <div className="absolute left-8 bottom-2.5 flex flex-wrap items-center gap-2 z-10">
            {[
              { label: "Baseline", color: "#42c9d8" },
              { label: "Elevated Watch", color: "#e28434" },
              { label: "Priority Review", color: "#d64844" },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[#070c11]/82 border border-[rgba(255,255,255,0.08)] text-[10px] text-[#b4c0cb]"
              >
                <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            ))}
          </div>

          {/* Bottom-right active coordinate readout */}
          {active && (
            <div className="hidden sm:flex absolute right-3 bottom-2.5 items-center gap-2.5 px-2.5 py-1 rounded-[3px] bg-[#070c11]/85 border border-[rgba(255,255,255,0.09)] z-10 text-[10.5px]">
              <span className="text-[#eceff2] font-medium">{active.cohortName}</span>
              <span className="text-[#6e7b87]">|</span>
              <span className="ws-num text-[#96a2ad]">n={active.sampleSize}</span>
              <span className="ws-num text-[#42c9d8]">Gap {active.recoveryGapScore}/100</span>
            </div>
          )}
        </div>
      )}

      {view === "xray" && <CorticalXRayWireframe />}

      {view === "trend" && (
        <div className="flex-1 min-h-[290px] flex flex-col justify-center bg-[#090f15]/60 rounded-[5px] border border-[rgba(255,255,255,0.06)] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] text-[#96a2ad]">Operational Duty &amp; Rest Window ({timeRange})</span>
            <span className="text-[10px] text-[#6e7b87]">Illustrative preview</span>
          </div>
          <OperationalWorkloadChart data={trendData} />
        </div>
      )}

      {/* Selected Cohort Summary Strip */}
      {active && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#96a2ad]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[#eceff2] font-medium truncate">{active.cohortName}</span>
            <span className="text-[#6e7b87]">·</span>
            <span className="ws-num">Night Duty: {active.nightDutyConcentration}</span>
            <span className="text-[#6e7b87] hidden sm:inline">·</span>
            <span className="ws-num hidden sm:inline">Adoption: {active.interventionAdoptionPct}%</span>
          </div>
          <span className={cn("ws-micro-code", isLive ? "text-[#38b87c]" : "text-[#6e7b87]")}>
            Threshold n≥15 · {isLive ? "Live DB" : "Synthetic"}
          </span>
        </div>
      )}
    </div>
  );
}
