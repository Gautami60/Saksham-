"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DataSourceStatus, OperationalLoadTrendPoint, RecoveryTrajectoryPoint } from "@/types/saksham";

const AXIS_STYLE = { fill: "#6e7b87", fontSize: 10, fontFamily: "var(--ws-font-sans), Inter, sans-serif" };
const GRID_STROKE = "rgba(255, 255, 255, 0.06)";

function TacticalTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number | string; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-[5px] bg-[#0e141a]/95 border border-[rgba(255,255,255,0.14)] px-3 py-2 shadow-2xl text-xs backdrop-blur-xl">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8d9aa6] mb-1.5 pb-1 border-b border-[rgba(255,255,255,0.08)]">
        {label}
      </div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#96a2ad]">
              {entry.color && (
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
              )}
              {entry.name}
            </span>
            <span className="ws-num text-[#eceff2] font-medium">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OperationalWorkloadChart({ data }: { data: OperationalLoadTrendPoint[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="gradNight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d89242" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#d89242" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradRest" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38b87c" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#38b87c" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="period" tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis tick={AXIS_STYLE} stroke="transparent" tickLine={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ stroke: "rgba(218,228,236,0.16)", strokeDasharray: "2 3" }} />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: "var(--ws-font-sans), Inter, sans-serif", color: "#8b97a2" }} />
          <Area
            type="monotone"
            dataKey="restOpportunityHrs"
            name="Rest Window (hrs)"
            stroke="#38b87c"
            fill="url(#gradRest)"
            strokeWidth={1.5}
          />
          <Area
            type="monotone"
            dataKey="nightDutyHrs"
            name="Night Duty (hrs)"
            stroke="#d89242"
            fill="url(#gradNight)"
            strokeWidth={1.5}
          />
          <Line
            type="monotone"
            dataKey="dayDutyHrs"
            name="Day Duty (hrs)"
            stroke="#42c9d8"
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0, fill: "#42c9d8" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FatigueDistributionChart({
  counts,
}: {
  counts: { state: string; count: number; color: string }[];
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={counts} margin={{ top: 10, right: 12, left: -18, bottom: 0 }} barSize={22}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="state" tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis tick={AXIS_STYLE} stroke="transparent" tickLine={false} allowDecimals={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ fill: "rgba(218,228,236,0.03)" }} />
          <Bar dataKey="count" name="Cohort Share (%)" radius={[2, 2, 0, 0]}>
            {counts.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} fillOpacity={0.86} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RecoveryTrajectoryChart({ data }: { data: RecoveryTrajectoryPoint[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="day" tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis tick={AXIS_STYLE} stroke="transparent" tickLine={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ stroke: "rgba(218,228,236,0.16)", strokeDasharray: "2 3" }} />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: "var(--ws-font-sans), Inter, sans-serif", color: "#8b97a2" }} />
          <Line
            type="monotone"
            dataKey="recoveryDebtIndex"
            name="Recovery Debt Index (Internal)"
            stroke="#cf4e4c"
            strokeWidth={1.6}
            dot={{ r: 2.2, fill: "#cf4e4c", strokeWidth: 0 }}
            activeDot={{ r: 3.5, fill: "#cf4e4c" }}
          />
          <Line
            type="monotone"
            dataKey="baselineBand"
            name="Personal Baseline Band"
            stroke="#42c9d8"
            strokeDasharray="2 4"
            strokeWidth={1.4}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="restHours"
            name="Avg Rest (hrs)"
            stroke="#38b87c"
            strokeWidth={1.5}
            dot={{ r: 2.2, fill: "#38b87c", strokeWidth: 0 }}
            activeDot={{ r: 3.5, fill: "#38b87c" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DutyRestPatternChart({ data }: { data: OperationalLoadTrendPoint[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }} barSize={12}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="period" tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis tick={AXIS_STYLE} stroke="transparent" tickLine={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ fill: "rgba(218,228,236,0.03)" }} />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: "var(--ws-font-sans), Inter, sans-serif", color: "#8b97a2" }} />
          <Bar dataKey="dayDutyHrs" name="Day Duty" fill="#42c9d8" fillOpacity={0.82} radius={[2, 2, 0, 0]} />
          <Bar dataKey="nightDutyHrs" name="Night Duty" fill="#d89242" fillOpacity={0.82} radius={[2, 2, 0, 0]} />
          <Bar dataKey="restOpportunityHrs" name="Rest Opportunity" fill="#38b87c" fillOpacity={0.82} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const INTERVENTION_OUTCOME_DATA = [
  { level: "L0 Self", adopted: 86, improved: 79 },
  { level: "L1 Prev.", adopted: 64, improved: 74 },
  { level: "L2 Roster", adopted: 42, improved: 83 },
  { level: "L3 Clinical", adopted: 18, improved: 88 },
  { level: "L4 Safety", adopted: 3, improved: 100 },
];

export function InterventionOutcomeChart() {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={INTERVENTION_OUTCOME_DATA} margin={{ top: 10, right: 12, left: -18, bottom: 0 }} barSize={14}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="level" tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis tick={AXIS_STYLE} stroke="transparent" tickLine={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ fill: "rgba(218,228,236,0.03)" }} />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: "var(--ws-font-sans), Inter, sans-serif", color: "#8b97a2" }} />
          <Bar dataKey="adopted" name="Active Pathways" fill="#42c9d8" fillOpacity={0.82} radius={[2, 2, 0, 0]} />
          <Bar dataKey="improved" name="Recovery Improved (%)" fill="#38b87c" fillOpacity={0.82} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DataCompletenessChart({ sources }: { sources: DataSourceStatus[] }) {
  const chartData = sources.map((s) => ({
    name: s.category.replace("Optional P1 Device", "P1 Wearable (Opt)"),
    completeness: s.completenessPct,
  }));
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 6, right: 18, left: 26, bottom: 0 }} barSize={10}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="2 4" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tick={AXIS_STYLE} stroke={GRID_STROKE} tickLine={false} />
          <YAxis type="category" dataKey="name" width={115} tick={AXIS_STYLE} stroke="transparent" tickLine={false} />
          <Tooltip content={<TacticalTooltip />} cursor={{ fill: "rgba(218,228,236,0.03)" }} />
          <Bar dataKey="completeness" name="Completeness (%)" fill="#38b87c" fillOpacity={0.84} radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

