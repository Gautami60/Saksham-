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
      <div className="panel-elevated rounded-xl p-8 max-w-2xl mx-auto mt-10 text-center space-y-5 border border-[rgba(217,75,67,0.35)]">
        <div className="w-12 h-12 rounded-xl bg-[#d94b43]/15 border border-[#d94b43]/40 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-[#d94b43]" />
        </div>
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#d94b43]">
            ABAC Policy Restricted Access
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#eceae4]">
            {title} is outside {roleMeta.label} scope
          </h1>
          <p className="text-sm text-[#7f8b96] leading-relaxed">
            SAKSHAM enforces role-based and attribute-based access boundaries.{" "}
            {role === "commander"
              ? "Commanders only access aggregate cohort patterns (n ≥ 15) and cannot inspect individual welfare records."
              : `This module is authorized for: ${navConfig?.allowedRoles.map((r) => ROLE_METADATA[r].label).join(", ")}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={defaultHref}
            className="px-4 py-2 rounded-lg bg-[#38b87c] hover:bg-[#42c9d8] text-[#05080d] text-xs font-medium"
          >
            Return to Permitted View
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Synthetic Notice */}
      <div className="panel-surface rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#7f8b96]">
          <ShieldAlert className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
          <span>{SYNTHETIC_DISCLAIMER}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setSimulatingLoad(true);
            setTimeout(() => setSimulatingLoad(false), 450);
          }}
          className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#42c9d8] hover:text-[#38b87c] cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${simulatingLoad ? "animate-spin" : ""}`} />
          Refresh View
        </button>
      </div>

      {/* Module Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#38b87c]">
            Active Scope: {roleMeta.label} · {roleMeta.clearanceScope}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#eceae4]">{title}</h1>
          <p className="text-xs sm:text-sm text-[#7f8b96]">{explanation}</p>
        </div>
        {actionsSlot && <div className="flex flex-wrap items-center gap-2">{actionsSlot}</div>}
      </div>

      {/* Summary Indicators */}
      {metrics && metrics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <div key={m.label} className="panel-surface rounded-xl p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#7f8b96]">{m.label}</div>
              <div className="font-display text-xl font-semibold text-[#eceae4] mt-1">{m.value}</div>
              {m.hint && <div className="text-[11px] text-[#42c9d8] mt-0.5">{m.hint}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      {filtersSlot && <div className="panel-surface rounded-xl p-3.5 flex flex-wrap items-center gap-3">{filtersSlot}</div>}

      {/* Main Content or Skeleton */}
      {simulatingLoad ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <div className="h-56 rounded-xl bg-[#0e151d]" />
          <div className="h-56 rounded-xl bg-[#0e151d]" />
        </div>
      ) : (
        children
      )}
    </div>
  );
}

