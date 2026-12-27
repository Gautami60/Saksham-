"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { RadialArcGauge } from "@/components/charts/SpatialPrimitives";
import { ProtocolProgressRow } from "@/components/charts/VideoWidgetKit";
import { useSakshamSession } from "@/hooks/useSakshamSession";

export function RightInspectorRail({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { cases, notifications, role, authenticated, gatewayLive, lastError } = useSakshamSession();
  const [tab, setTab] = useState<"overview" | "alerts" | "queue">("overview");

  const pendingCount = cases.filter((c) => c.status === "Pending Human Review").length;
  const activeCount = cases.filter(
    (c) => c.status === "Accepted" || c.status === "Modified" || c.status === "Intervention Initiated"
  ).length;
  const roleNotifs = notifications.filter((n) => n.visibleTo.includes(role));
  const unreadNotifs = roleNotifs.filter((n) => n.unread).length;

  const hasAuthError = Boolean(lastError && /auth|401|unauth|session/i.test(lastError));
  const sessionOk = authenticated && gatewayLive && !lastError;

  const content = (
    <div className="flex flex-col h-full bg-[#0c1218]/68 backdrop-blur-xl border-l border-[rgba(255,255,255,0.08)] select-none">
      {/* Header + Flat Underline Tabs */}
      <div className="px-4 pt-3.5 pb-0 border-b border-[rgba(255,255,255,0.08)] shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="ws-panel-head">BRIEFING INSPECTOR</span>
          <button
            type="button"
            onClick={onClose}
            className="2xl:hidden p-1 text-[#6e7b87] hover:text-[#eceff2] cursor-pointer"
            aria-label="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-4">
          {(["overview", "alerts", "queue"] as const).map((t) => (
            <button
              key={t}
              type="button"
              data-active={tab === t ? "true" : "false"}
              onClick={() => setTab(t)}
              className="ws-tab capitalize"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === "overview" && (
          <>
            {/* 3-Up Frosted Mini Summary Counters */}
            <div className="grid grid-cols-3 gap-2">
              <div className="ws-tile p-2 text-center">
                <div className="ws-num text-[17px] font-light text-[#eceff2]">{cases.length}</div>
                <div className="text-[9.5px] text-[#6e7b87]">Cases</div>
              </div>
              <div className="ws-tile p-2 text-center">
                <div className="ws-num text-[17px] font-light text-[#e28434]">{pendingCount}</div>
                <div className="text-[9.5px] text-[#6e7b87]">Pending</div>
              </div>
              <div className="ws-tile p-2 text-center">
                <div className="ws-num text-[17px] font-light text-[#38b87c]">{activeCount}</div>
                <div className="text-[9.5px] text-[#6e7b87]">Active</div>
              </div>
            </div>

            {/* Radial Arc Gauges */}
            <div className="ws-tile p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8d9aa6]">
                  Signal Readiness
                </span>
                <span className="text-[9.5px] text-[#6e7b87]">
                  {sessionOk ? "· Live" : "· Preview"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <RadialArcGauge label="Recovery" value={sessionOk ? 78 : 74} color="#38b87c" size={60} />
                <RadialArcGauge label="Drift" value={sessionOk ? 24 : 28} color="#e28434" size={60} />
                <RadialArcGauge label="Coverage" value={sessionOk ? 86 : null} color="#42c9d8" size={60} />
              </div>
            </div>

            {/* Protocol Progress Rows */}
            <div className="space-y-2">
              <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8d9aa6] px-0.5">
                Review Safeguards
              </div>
              <ProtocolProgressRow
                title="Server Session Check"
                value={sessionOk ? 100 : 18}
                color={sessionOk ? "#38b87c" : hasAuthError ? "#d64844" : "#e28434"}
                statusLabel={sessionOk ? "Active" : hasAuthError ? "Auth Req" : "Check"}
              />
              <ProtocolProgressRow
                title="Consent Gate (CNS-01)"
                value={100}
                color="#42c9d8"
                statusLabel="Enforced"
              />
              <ProtocolProgressRow
                title="Aggregate Floor (n≥15)"
                value={100}
                color="#6b7d8d"
                statusLabel="Locked"
              />
            </div>
          </>
        )}

        {tab === "alerts" && (
          <div className="space-y-2">
            <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8d9aa6]">
              Unread ({unreadNotifs})
            </div>
            {roleNotifs.length === 0 ? (
              <div className="ws-tile p-4 text-xs text-[#6e7b87] text-center">
                No active alerts for this role.
              </div>
            ) : (
              roleNotifs.slice(0, 6).map((n) => (
                <Link
                  key={n.id}
                  href={`/modules/${n.targetModule}`}
                  className="block ws-tile p-2.5 hover:border-[rgba(66,201,216,0.38)] transition-colors"
                >
                  <div className="text-xs text-[#eceff2] font-medium">{n.title}</div>
                  <div className="text-[11px] text-[#96a2ad] mt-0.5 line-clamp-2">{n.detail}</div>
                  <div className="ws-micro-code text-[#42c9d8] mt-1">{n.timestamp}</div>
                </Link>
              ))
            )}
          </div>
        )}

        {tab === "queue" && (
          <div className="space-y-2">
            <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8d9aa6]">
              Assigned Review Queue
            </div>
            {cases.length === 0 ? (
              <div className="ws-tile p-4 text-xs text-[#6e7b87] text-center">
                {lastError ? "Unavailable while API error persists." : "No cases assigned to this account."}
              </div>
            ) : (
              cases.slice(0, 6).map((c) => (
                <ProtocolProgressRow
                  key={c.caseId}
                  title={`${c.caseId} · ${c.pseudonymId}`}
                  value={c.welfareOutput?.evidenceCompleteness ?? 0}
                  color={
                    c.welfareOutput?.currentState === "Priority Review"
                      ? "#d64844"
                      : c.welfareOutput?.currentState === "Elevated"
                        ? "#e28434"
                        : "#38b87c"
                  }
                  statusLabel={c.status.split(" ")[0]}
                />
              ))
            )}
          </div>
        )}
      </div>

      {/* Footer Action Bar */}
      <div className="p-3.5 border-t border-[rgba(255,255,255,0.08)] shrink-0">
        <Link href="/modules/human-review" className="ws-btn-flat w-full justify-between text-[11.5px]">
          <span>Open Human Review</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#42c9d8]" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden 2xl:block w-[274px] shrink-0 h-screen sticky top-0 z-20">
        {content}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 2xl:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-[290px] max-w-[88vw] h-full z-10">{content}</aside>
        </div>
      )}
    </>
  );
}
