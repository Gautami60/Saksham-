"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, RefreshCw, ShieldAlert } from "lucide-react";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { getNavItemBySlug, isModuleAllowedForRole, ROLE_METADATA } from "@/lib/roles";
import { SYNTHETIC_DISCLAIMER } from "@/lib/syntheticData";
import type { ModuleSlug } from "@/types/saksham";

interface SummaryMetric {
  label: string;
  value: string;
  hint?: string;
}

interface ModuleFrameProps {
  slug: ModuleSlug;
  title: string;
  explanation: string;
  metrics?: SummaryMetric[];
  filtersSlot?: React.ReactNode;
  actionsSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function ModuleFrame({
  slug,
  title,
  explanation,
  metrics,
  filtersSlot,
  actionsSlot,
  children,
}: ModuleFrameProps) {
  const { role } = useSakshamSession();
  const [simulatingLoad, setSimulatingLoad] = useState(false);

  const allowed = isModuleAllowedForRole(slug, role);
  const navConfig = getNavItemBySlug(slug);
  const roleMeta = ROLE_METADATA[role];

  if (!allowed) {
    const defaultTarget = ROLE_METADATA[role].defaultModule;
    const defaultHref = defaultTarget === "command-dashboard" ? "/dashboard" : `/modules/${defaultTarget}`;

    return (
      <div className="ws-card-dense p-8 max-w-2xl mx-auto mt-10 text-center space-y-5 border-l-2 border-l-[#d64844]">
        <div className="w-11 h-11 rounded-[6px] bg-[#d64844]/10 border border-[#d64844]/35 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5 text-[#d64844]" />
        </div>
        <div className="space-y-2">
          <div className="ws-panel-head text-[#d64844]">
            ABAC Policy Restricted Access
          </div>
          <h1 className="text-[20px] font-medium tracking-[-0.01em] text-[#f0f2f4]">
            {title} is outside {roleMeta.label} scope
          </h1>
          <p className="text-[13px] text-[#96a2ad] leading-relaxed">
            SAKSHAM enforces role-based and attribute-based access boundaries.{" "}
            {role === "commander"
              ? "Commanders only access aggregate cohort patterns (n ≥ 15) and cannot inspect individual welfare records."
              : `This module is authorized for: ${navConfig?.allowedRoles.map((r) => ROLE_METADATA[r].label).join(", ")}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href={defaultHref} className="ws-btn-flat inline-flex items-center">
            Return to Permitted View
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Slim Frosted Synthetic Notice */}
      <div className="ws-card px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] border-l-2 border-l-[#6b7d8d]">
        <div className="flex items-center gap-2 text-[#96a2ad] min-w-0">
          <ShieldAlert className="w-3.5 h-3.5 text-[#6e7b87] shrink-0" />
          <span className="truncate">{SYNTHETIC_DISCLAIMER}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setSimulatingLoad(true);
            setTimeout(() => setSimulatingLoad(false), 450);
          }}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#42c9d8] hover:text-[#eceff2] transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${simulatingLoad ? "animate-spin" : ""}`} />
          Refresh View
        </button>
      </div>

      {/* Module Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pt-0.5">
        <div className="space-y-1 max-w-3xl">
          <div className="text-[10px] font-medium uppercase tracking-[0.09em] text-[#42c9d8]">
            {roleMeta.label} · {roleMeta.clearanceScope}
          </div>
          <h1 className="text-[19px] sm:text-[21px] font-medium tracking-[-0.01em] text-[#f0f2f4] leading-tight">
            {title}
          </h1>
          <p className="text-[12.5px] text-[#7d8a96]">{explanation}</p>
        </div>
        {actionsSlot && <div className="flex flex-wrap items-center gap-2">{actionsSlot}</div>}
      </div>

      {/* Floating Frosted Summary Metric Tiles */}
      {metrics && metrics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <div key={m.label} className="ws-card px-3.5 py-3">
              <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#6e7b87]">{m.label}</div>
              <div className="ws-num text-[20px] font-light text-[#f0f2f4] mt-1 leading-tight">{m.value}</div>
              {m.hint && <div className="text-[10.5px] text-[#42c9d8] mt-0.5">{m.hint}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      {filtersSlot && (
        <div className="ws-card px-3.5 py-2.5 flex flex-wrap items-center gap-3">{filtersSlot}</div>
      )}

      {/* Main Content or Skeleton */}
      {simulatingLoad ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-pulse">
          <div className="h-56 rounded-[7px] bg-[rgba(19,25,31,0.5)] border border-[rgba(255,255,255,0.06)]" />
          <div className="h-56 rounded-[7px] bg-[rgba(19,25,31,0.5)] border border-[rgba(255,255,255,0.06)]" />
        </div>
      ) : (
        children
      )}
    </div>
  );
}

