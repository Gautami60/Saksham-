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

const AXIS_STYLE = { fill: "#7f8b96", fontSize: 10.5, fontFamily: "IBM Plex Mono, monospace" };
const GRID_STROKE = "rgba(236, 234, 228, 0.07)";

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
    <div className="rounded-lg bg-[#0a121a]/95 border border-[rgba(56,184,124,0.34)] px-3 py-2 shadow-xl text-xs">
      <div className="font-mono text-[10px] text-[#94a3b8] mb-1">{label}</div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 font-mono text-[11px]">
            <span className="text-[#7f8b96]">{entry.name}</span>
            <span className="text-[#eceae4] font-medium">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OperationalWorkloadChart({ data }: { data: OperationalLoadTrendPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="gradNight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#e88b3a" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#e88b3a" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradRest" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38b87c" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#38b87c" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="period" tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <Tooltip content={<TacticalTooltip />} />
          <Legend wrapperStyle={{ fontSize: 10.5, fontFamily: "IBM Plex Mono, monospace" }} />
          <Area
            type="monotone"
            dataKey="restOpportunityHrs"
            name="Rest Window (hrs)"
            stroke="#38b87c"
            fill="url(#gradRest)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="nightDutyHrs"
            name="Night Duty (hrs)"
            stroke="#e88b3a"
            fill="url(#gradNight)"
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="dayDutyHrs"
            name="Day Duty (hrs)"
            stroke="#42c9d8"
            strokeWidth={1.8}
            dot={false}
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
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={counts} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="state" tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis tick={AXIS_STYLE} stroke={GRID_STROKE} allowDecimals={false} />
          <Tooltip content={<TacticalTooltip />} />
          <Bar dataKey="count" name="Cohort Share (%)" radius={[3, 3, 0, 0]}>
            {counts.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RecoveryTrajectoryChart({ data }: { data: RecoveryTrajectoryPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="day" tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <Tooltip content={<TacticalTooltip />} />
          <Legend wrapperStyle={{ fontSize: 10.5, fontFamily: "IBM Plex Mono, monospace" }} />
          <Line
            type="monotone"
            dataKey="recoveryDebtIndex"
            name="Recovery Debt Index (Internal)"
            stroke="#d94b43"
            strokeWidth={2.2}
            dot={{ r: 3, fill: "#d94b43" }}
          />
          <Line
            type="monotone"
            dataKey="baselineBand"
            name="Personal Baseline Band"
            stroke="#42c9d8"
            strokeDasharray="4 4"
            strokeWidth={1.6}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="restHours"
            name="Avg Rest (hrs)"
            stroke="#38b87c"
            strokeWidth={2}
            dot={{ r: 3, fill: "#38b87c" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DutyRestPatternChart({ data }: { data: OperationalLoadTrendPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" />
          <XAxis dataKey="period" tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <Tooltip content={<TacticalTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11, fontFamily: "IBM Plex Mono, monospace" }} />
          <Bar dataKey="dayDutyHrs" name="Day Duty" fill="#42c9d8" radius={[2, 2, 0, 0]} />
          <Bar dataKey="nightDutyHrs" name="Night Duty" fill="#e88b3a" radius={[2, 2, 0, 0]} />
          <Bar dataKey="restOpportunityHrs" name="Rest Opportunity" fill="#38b87c" radius={[2, 2, 0, 0]} />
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
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={INTERVENTION_OUTCOME_DATA} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" />
          <XAxis dataKey="level" tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <Tooltip content={<TacticalTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11, fontFamily: "IBM Plex Mono, monospace" }} />
          <Bar dataKey="adopted" name="Active Pathways" fill="#42c9d8" radius={[2, 2, 0, 0]} />
          <Bar dataKey="improved" name="Recovery Improved (%)" fill="#38b87c" radius={[2, 2, 0, 0]} />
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
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 6, right: 18, left: 26, bottom: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" />
          <XAxis type="number" domain={[0, 100]} tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <YAxis type="category" dataKey="name" width={115} tick={AXIS_STYLE} stroke={GRID_STROKE} />
          <Tooltip content={<TacticalTooltip />} />
          <Bar dataKey="completeness" name="Completeness (%)" fill="#38b87c" radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

