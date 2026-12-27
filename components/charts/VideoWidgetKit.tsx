"use client";

import React, { useMemo } from "react";
import { Activity, Database, Lock } from "lucide-react";

/**
 * 1. Segmented Horizontal Readiness Bar (video_1.mp4 style).
 * 32 crisp vertical pill ticks lit left-to-right + large light tabular-nums %.
 */
export function SegmentedReadinessMeter({
  label = "SYSTEM READINESS",
  value,
  segments = 32,
  statusRows,
}: {
  label?: string;
  value: number | null;
  segments?: number;
  statusRows: Array<{ label: string; status: "NOMINAL" | "WARN" | "OFFLINE" | "ACTIVE" }>;
}) {
  const filled = value === null ? 0 : Math.round((Math.max(0, Math.min(100, value)) / 100) * segments);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="ws-panel-head">{label}</span>
        <span className="ws-num text-[22px] font-light leading-none text-[#f0f2f4]">
          {value === null ? "—" : `${Math.round(value)}%`}
        </span>
      </div>

      <div className="flex items-center gap-[2.5px] h-[16px]" role="meter" aria-valuenow={value ?? 0} aria-valuemin={0} aria-valuemax={100}>
        {Array.from({ length: segments }).map((_, i) => {
          const isLit = i < filled;
          const color = !isLit
            ? "rgba(255,255,255,0.08)"
            : i >= segments * 0.85
              ? "#38b87c"
              : "#dce4ea";
          return (
            <span
              key={i}
              className="flex-1 h-full rounded-[1px] transition-colors duration-300"
              style={{
                backgroundColor: color,
                opacity: isLit ? 0.92 : 1,
                boxShadow: isLit && i >= segments * 0.85 ? "0 0 6px rgba(56,184,124,0.35)" : undefined,
              }}
            />
          );
        })}
      </div>

      <div className="space-y-1.5 pt-1 border-t border-[rgba(255,255,255,0.06)]">
        {statusRows.map((row) => {
          const color =
            row.status === "NOMINAL" || row.status === "ACTIVE"
              ? "#38b87c"
              : row.status === "WARN"
                ? "#e28434"
                : "#7d8a96";
          return (
            <div key={row.label} className="flex items-center justify-between text-[11.5px]">
              <span className="flex items-center gap-2 text-[#96a2ad]">
                <span className="w-[6px] h-[6px] rounded-full shrink-0" style={{ backgroundColor: color }} />
                {row.label}
              </span>
              <span className="ws-num text-[10px] font-medium tracking-[0.08em]" style={{ color }}>
                {row.status}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 2. Translucent Segmented Vertical Bar Columns (video_1.mp4 PAYLOAD STATUS style).
 * Gradient fill with crisp 2px/1px scanline mask, 1.5px bright top cap, centered %.
 */
export function TranslucentSegmentedBars({
  items,
  height = 148,
}: {
  items: Array<{ label: string; value: number; color: string; sub?: string }>;
  height?: number;
}) {
  const maxVal = Math.max(100, ...items.map((i) => i.value));

  return (
    <div className="relative pt-1" style={{ height: height + 30 }}>
      {/* Faint dashed horizontal guides */}
      <div className="absolute inset-x-0 top-1 flex flex-col justify-between pointer-events-none" style={{ height }}>
        {[100, 75, 50, 25, 0].map((tick) => (
          <div key={tick} className="flex items-center gap-2">
            <span className="ws-num text-[9px] text-[#6e7b87]/75 w-5 text-right shrink-0">{tick}</span>
            <div className="flex-1 border-b border-dashed border-[rgba(255,255,255,0.06)]" />
          </div>
        ))}
      </div>

      {/* Columns */}
      <div className="relative flex items-end justify-around gap-3 pl-7 pr-1 pt-1" style={{ height }}>
        {items.map((item) => {
          const pct = Math.max(4, Math.min(100, (item.value / maxVal) * 100));
          return (
            <div key={item.label} className="flex-1 h-full flex flex-col justify-end items-center group">
              <div className="relative w-full max-w-[46px] transition-all duration-300" style={{ height: `${pct}%` }}>
                {/* Bright razor-thin top cap */}
                <div
                  className="absolute top-0 inset-x-0 h-[1.5px] z-10"
                  style={{ backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}88` }}
                />
                {/* Scanline-masked gradient body */}
                <div
                  className="w-full h-full ws-scan-mask rounded-b-[2px]"
                  style={{
                    background: `linear-gradient(180deg, ${item.color}70 0%, ${item.color}1e 85%, ${item.color}0a 100%)`,
                  }}
                />
                {/* Centered tabular % */}
                <span className="absolute inset-0 flex items-center justify-center ws-num text-[11px] font-medium text-[#f0f2f4] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  {item.value}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Labels */}
      <div className="flex items-start justify-around gap-3 pl-7 pr-1 mt-2">
        {items.map((item) => (
          <div key={item.label} className="flex-1 text-center">
            <div className="text-[10.5px] text-[#96a2ad] truncate">{item.label}</div>
            {item.sub && <div className="text-[9.5px] text-[#6e7b87] truncate">{item.sub}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 3. Thermal Segmented Histogram (video_1.mp4 ENGINE STATUS style).
 * 28 slim columns of stacked 3px micro-blocks ramping emerald → lime-yellow → amber → crimson.
 */
export function ThermalSegmentedHistogram({
  values,
  height = 104,
}: {
  values: number[];
  height?: number;
}) {
  const maxBlocks = 14;
  const blockColor = (ratio: number) => {
    if (ratio >= 0.78) return "#d64844";
    if (ratio >= 0.58) return "#e28434";
    if (ratio >= 0.38) return "#c4c84b";
    return "#38b87c";
  };

  return (
    <div className="flex items-end gap-[3px] w-full" style={{ height }}>
      {values.map((v, colIdx) => {
        const clamped = Math.max(0, Math.min(100, v));
        const litCount = Math.max(1, Math.round((clamped / 100) * maxBlocks));
        return (
          <div key={colIdx} className="flex-1 h-full flex flex-col-reverse gap-[2px]" title={`Slot ${colIdx + 1}: ${clamped}%`}>
            {Array.from({ length: maxBlocks }).map((_, bIdx) => {
              const isLit = bIdx < litCount;
              const ratio = (bIdx + 1) / maxBlocks;
              return (
                <span
                  key={bIdx}
                  className="w-full h-[3px] rounded-[0.75px] transition-opacity duration-200"
                  style={{
                    backgroundColor: isLit ? blockColor(ratio) : "rgba(255,255,255,0.035)",
                    opacity: isLit ? 0.9 : 1,
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * 4. 3-Up Frosted Mini Telemetry Tiles (video_1.mp4 LINK SECURITY style).
 */
export function MiniTelemetryTiles({
  tiles,
}: {
  tiles: Array<{ label: string; value: string; icon?: "lock" | "activity" | "db"; tone?: string }>;
}) {
  const renderIcon = (icon?: "lock" | "activity" | "db") => {
    if (icon === "lock") return <Lock className="w-3 h-3 text-[#6e7b87]" />;
    if (icon === "db") return <Database className="w-3 h-3 text-[#6e7b87]" />;
    return <Activity className="w-3 h-3 text-[#6e7b87]" />;
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((t) => (
        <div key={t.label} className="ws-tile px-2.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            {renderIcon(t.icon)}
            <span className="text-[8.5px] font-medium uppercase tracking-[0.08em] text-[#6e7b87] truncate">
              {t.label}
            </span>
          </div>
          <div className="ws-num text-[15px] font-light leading-tight text-[#eceff2] truncate" style={t.tone ? { color: t.tone } : undefined}>
            {t.value}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 5. Minimal Hairline Sparkline (no heavy dots, soft fade underneath).
 */
export function HairlineSparkline({
  data,
  color = "#42c9d8",
  height = 54,
}: {
  data: number[];
  color?: string;
  height?: number;
}) {
  const safe = data.length >= 2 ? data : [40, 45, 42, 50];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(1, max - min);
  const w = 240;
  const pad = 4;

  const points = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * w;
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(" L ")}`;
  const areaPath = `${linePath} L ${w},${height} L 0,${height} Z`;
  const gradId = `spark-${color.replace("#", "")}`;

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" style={{ height }} preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((r) => (
        <line
          key={r}
          x1="0"
          y1={height * r}
          x2={w}
          y2={height * r}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="0.75"
        />
      ))}
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 6. Minimal Circadian Compass Rose (video_1.mp4 rotating orange-needle dial).
 */
export function CircadianCompassRose({
  bearingDeg = 32,
  size = 86,
  metrics,
}: {
  bearingDeg?: number;
  size?: number;
  metrics: Array<{ label: string; value: string; tone?: string }>;
}) {
  return (
    <div className="flex items-center gap-3.5">
      <svg viewBox="0 0 100 100" width={size} height={size} className="shrink-0">
        <circle cx="50" cy="50" r="44" fill="rgba(255,255,255,0.015)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <circle cx="50" cy="50" r="32" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="0.8" strokeDasharray="2 3" />
        {Array.from({ length: 36 }).map((_, i) => {
          const major = i % 9 === 0;
          const angle = (i * 10 * Math.PI) / 180;
          const r1 = major ? 37 : 40.5;
          const r2 = 44;
          return (
            <line
              key={i}
              x1={50 + Math.sin(angle) * r1}
              y1={50 - Math.cos(angle) * r1}
              x2={50 + Math.sin(angle) * r2}
              y2={50 - Math.cos(angle) * r2}
              stroke={major ? "rgba(236,239,242,0.45)" : "rgba(255,255,255,0.16)"}
              strokeWidth={major ? 1.2 : 0.7}
            />
          );
        })}
        <text x="50" y="16" textAnchor="middle" fill="#e28434" fontSize="7" fontWeight="600">N</text>
        <text x="85" y="52.5" textAnchor="middle" fill="#6e7b87" fontSize="6.5">E</text>
        <text x="50" y="89" textAnchor="middle" fill="#6e7b87" fontSize="6.5">S</text>
        <text x="15" y="52.5" textAnchor="middle" fill="#6e7b87" fontSize="6.5">W</text>
        {/* Slim rotating orange north needle */}
        <g transform={`rotate(${bearingDeg} 50 50)`} style={{ transition: "transform 800ms cubic-bezier(0.22, 0.61, 0.36, 1)" }}>
          <polygon points="50,19 47.4,50 52.6,50" fill="#e28434" />
          <polygon points="50,74 47.9,50 52.1,50" fill="rgba(255,255,255,0.22)" />
          <circle cx="50" cy="50" r="3" fill="#0d141b" stroke="#eceff2" strokeWidth="1.2" />
        </g>
      </svg>

      <div className="flex-1 space-y-1.5 min-w-0">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-center justify-between gap-2 text-[11px] border-b border-[rgba(255,255,255,0.05)] pb-1 last:border-b-0">
            <span className="text-[#96a2ad] truncate">{m.label}</span>
            <span className="ws-num text-[#eceff2] shrink-0" style={m.tone ? { color: m.tone } : undefined}>
              {m.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 7. Glowing Emerald Reserve Cells Schematic (video_1.mp4 bottom-left isometric wireframe).
 */
export function EmeraldReserveSchematic({
  reservePct = 78,
  activeCells = 6,
  totalCells = 8,
}: {
  reservePct?: number;
  activeCells?: number;
  totalCells?: number;
}) {
  const cells = useMemo(() => {
    return Array.from({ length: totalCells }).map((_, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 44 + col * 38 + row * 18;
      const y = 52 + row * 24 - col * 5;
      return { x, y, active: i < activeCells };
    });
  }, [activeCells, totalCells]);

  return (
    <div className="relative flex flex-col justify-between h-full">
      <svg viewBox="0 0 240 112" className="w-full h-[106px]">
        <defs>
          <radialGradient id="reserveGlow" cx="50%" cy="55%" r="52%">
            <stop offset="0%" stopColor="#38b87c" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#38b87c" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#38b87c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="120" cy="64" rx="96" ry="44" fill="url(#reserveGlow)" className="ws-xray-breathe" />
        {/* Faint isometric floor frame */}
        <polygon
          points="24,62 172,30 220,56 72,94"
          fill="none"
          stroke="rgba(56,184,124,0.16)"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        {cells.map((c, idx) => (
          <g key={idx}>
            {/* Top face */}
            <polygon
              points={`${c.x},${c.y} ${c.x + 24},${c.y - 7} ${c.x + 36},${c.y + 1} ${c.x + 12},${c.y + 8}`}
              fill={c.active ? "rgba(56,184,124,0.28)" : "rgba(255,255,255,0.04)"}
              stroke={c.active ? "#38b87c" : "rgba(255,255,255,0.16)"}
              strokeWidth="0.9"
            />
            {/* Front face */}
            <polygon
              points={`${c.x},${c.y} ${c.x + 12},${c.y + 8} ${c.x + 12},${c.y + 22} ${c.x},${c.y + 14}`}
              fill={c.active ? "rgba(56,184,124,0.18)" : "rgba(255,255,255,0.025)"}
              stroke={c.active ? "#38b87c" : "rgba(255,255,255,0.12)"}
              strokeWidth="0.8"
            />
            {/* Side face */}
            <polygon
              points={`${c.x + 12},${c.y + 8} ${c.x + 36},${c.y + 1} ${c.x + 36},${c.y + 15} ${c.x + 12},${c.y + 22}`}
              fill={c.active ? "rgba(56,184,124,0.12)" : "rgba(255,255,255,0.02)"}
              stroke={c.active ? "#38b87c" : "rgba(255,255,255,0.12)"}
              strokeWidth="0.8"
            />
          </g>
        ))}
      </svg>

      <div className="flex items-end justify-between gap-2 pt-1 border-t border-[rgba(255,255,255,0.06)]">
        <div>
          <div className="text-[10px] text-[#6e7b87] uppercase tracking-[0.08em]">Active Reserve Cells</div>
          <div className="text-[11px] text-[#96a2ad]">{activeCells} / {totalCells} cohorts protected</div>
        </div>
        <div className="ws-num text-[22px] font-light text-[#38b87c] leading-none">{reservePct}%</div>
      </div>
    </div>
  );
}

/**
 * 8. Architectural Cortical X-Ray Wireframe (procedural dual-lobe wireframe + emerald vapor).
 */
export function CorticalXRayWireframe() {
  const rings = [0.22, 0.38, 0.54, 0.7, 0.86, 1];
  return (
    <div className="relative w-full h-full min-h-[260px] flex items-center justify-center bg-[#070d12]/70 rounded-[5px] overflow-hidden border border-[rgba(255,255,255,0.06)]">
      <svg viewBox="0 0 560 280" className="w-full h-full max-h-[300px]">
        <defs>
          <radialGradient id="corticalMist" cx="50%" cy="50%" r="45%">
            <stop offset="0%" stopColor="#38b87c" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#42c9d8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#070d12" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="280" cy="140" rx="190" ry="110" fill="url(#corticalMist)" className="ws-xray-breathe" />

        {/* Subtle axis reticles */}
        <line x1="60" y1="140" x2="500" y2="140" stroke="rgba(255,255,255,0.06)" strokeDasharray="2 5" />
        <line x1="280" y1="24" x2="280" y2="256" stroke="rgba(255,255,255,0.06)" strokeDasharray="2 5" />

        {/* Left & Right wireframe lobes */}
        {rings.map((scale, i) => (
          <g key={i}>
            <ellipse
              cx={236}
              cy={140}
              rx={52 * scale}
              ry={82 * scale}
              fill="none"
              stroke={i >= 4 ? "#38b87c" : "rgba(66,201,216,0.45)"}
              strokeOpacity={0.22 + i * 0.08}
              strokeWidth={i === 5 ? 1.1 : 0.7}
            />
            <ellipse
              cx={324}
              cy={140}
              rx={52 * scale}
              ry={82 * scale}
              fill="none"
              stroke={i >= 4 ? "#38b87c" : "rgba(66,201,216,0.45)"}
              strokeOpacity={0.22 + i * 0.08}
              strokeWidth={i === 5 ? 1.1 : 0.7}
            />
          </g>
        ))}

        {/* Neural bridge pathways */}
        {[-44, -22, 0, 22, 44].map((dy, idx) => (
          <path
            key={idx}
            d={`M 236 ${140 + dy} Q 280 ${140 + dy * 0.5} 324 ${140 + dy}`}
            fill="none"
            stroke={idx === 2 ? "#38b87c" : "rgba(66,201,216,0.38)"}
            strokeWidth={idx === 2 ? 1.2 : 0.7}
          />
        ))}

        {/* Signal nodes + delicate leader callouts */}
        <circle cx="212" cy="108" r="3" fill="#42c9d8" />
        <polyline points="212,108 158,76 86,76" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
        <text x="84" y="70" fill="#d8dfe6" fontSize="9.5" fontWeight="500" letterSpacing="0.06em">DUTY LOAD</text>
        <text x="84" y="88" fill="#42c9d8" fontSize="9">Baseline Corridor</text>

        <circle cx="348" cy="106" r="3" fill="#e28434" />
        <polyline points="348,106 402,74 480,74" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
        <text x="480" y="68" textAnchor="end" fill="#d8dfe6" fontSize="9.5" fontWeight="500" letterSpacing="0.06em">NIGHT DENSITY</text>
        <text x="480" y="86" textAnchor="end" fill="#e28434" fontSize="9">Watch Factor</text>

        <circle cx="280" cy="176" r="3.2" fill="#38b87c" />
        <polyline points="280,176 346,214 480,214" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.8" />
        <text x="480" y="208" textAnchor="end" fill="#d8dfe6" fontSize="9.5" fontWeight="500" letterSpacing="0.06em">RECOVERY RESERVE</text>
        <text x="480" y="226" textAnchor="end" fill="#38b87c" fontSize="9">Human Review Recommended</text>
      </svg>
    </div>
  );
}

/**
 * 9. Stacked Protocol / Queue Row (video_2.mp4 checklist row with slim 3px bar).
 */
export function ProtocolProgressRow({
  title,
  value,
  color = "#42c9d8",
  statusLabel,
}: {
  title: string;
  value: number | null;
  color?: string;
  statusLabel?: string;
}) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="ws-tile px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11.5px]">
        <span className="flex items-center gap-2 text-[#eceff2] truncate">
          <span className="w-[4px] h-[4px] rounded-[1px] shrink-0" style={{ backgroundColor: color }} />
          <span className="truncate">{title}</span>
        </span>
        <span className="ws-num text-[10.5px] text-[#96a2ad] shrink-0">
          {statusLabel ?? (value === null ? "—" : `${Math.round(pct)}%`)}
        </span>
      </div>
      <div className="h-[3px] w-full bg-[rgba(255,255,255,0.07)] rounded-[1px] overflow-hidden">
        <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
