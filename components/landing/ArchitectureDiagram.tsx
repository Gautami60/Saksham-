"use client";

import React, { useState } from "react";
import { ArrowDown, Database, Layers, Lock, RotateCcw, Server, Smartphone } from "lucide-react";
import { ARCHITECTURE_NODES } from "@/lib/syntheticData";
import type { ArchitectureNode } from "@/types/saksham";
import { cn } from "@/lib/utils";

const LAYER_META: { layer: 1 | 2 | 3 | 4 | 5; title: string; subtitle: string; icon: React.ReactNode }[] = [
  { layer: 1, title: "Experience", subtitle: "Role-scoped web UI and offline-capable field view", icon: <Smartphone className="w-4 h-4 text-[#7EB899]" /> },
  { layer: 2, title: "FastAPI entry & security", subtitle: "Single FastAPI app: auth, CSRF, RBAC/ABAC, and consent checks", icon: <Lock className="w-4 h-4 text-[#7EB899]" /> },
  { layer: 3, title: "Domain-oriented routers", subtitle: "12 logical router modules inside one modular monolith", icon: <Layers className="w-4 h-4 text-[#8EC97A]" /> },
  { layer: 4, title: "Shared PostgreSQL & logic", subtitle: "Logical schemas (identity and public) plus rules-based engine", icon: <Database className="w-4 h-4 text-[#929D97]" /> },
  { layer: 5, title: "External integrations (planned)", subtitle: "Controlled CSV/JSON today; external adapters planned", icon: <Server className="w-4 h-4 text-[#5D6963]" /> },
];

export function ArchitectureDiagram() {
  const [selectedNode, setSelectedNode] = useState<ArchitectureNode>(ARCHITECTURE_NODES[4]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 space-y-2.5">
        {LAYER_META.map((lm, layerIdx) => {
          const nodes = ARCHITECTURE_NODES.filter((n) => n.layer === lm.layer);
          return (
            <React.Fragment key={lm.layer}>
              <div className="bg-[#0B100F] border border-[rgba(162,184,174,0.14)] rounded-md p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    {lm.icon}
                    <span className="font-display text-sm font-semibold text-[#ECEEE8]">{lm.title}</span>
                  </div>
                  <span className="text-xs text-[#929D97]">{lm.subtitle}</span>
                </div>

                <div
                  className={cn(
                    "grid gap-2",
                    lm.layer === 3
                      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
                      : lm.layer === 4
                        ? "grid-cols-2 sm:grid-cols-3"
                        : lm.layer === 2
                          ? "grid-cols-1 sm:grid-cols-3"
                          : "grid-cols-2 sm:grid-cols-4"
                  )}
                >
                  {nodes.map((node) => {
                    const active = selectedNode.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNode(node)}
                        className={cn(
                          "text-left rounded-[4px] p-2.5 border transition-colors cursor-pointer",
                          active
                            ? "bg-[#17201D] border-[#7EB899] text-[#ECEEE8]"
                            : "bg-[#111816] border-[rgba(162,184,174,0.12)] hover:border-[rgba(126,184,153,0.45)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-[#929D97]">{node.shortTag}</span>
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full shrink-0",
                              active
                                ? "bg-[#8EC97A]"
                                : lm.layer === 5
                                  ? "bg-[#5D6963]"
                                  : "bg-[#3F7D63]"
                            )}
                          />
                        </div>
                        <div className="text-xs font-medium text-[#ECEEE8] mt-1 leading-snug">{node.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {layerIdx < LAYER_META.length - 1 && (
                <div className="flex items-center justify-center py-0.5">
                  <div className="flex items-center gap-2 px-3 py-0.5 rounded-[4px] bg-[#080C0B] border border-[rgba(162,184,174,0.12)]">
                    <ArrowDown className="w-3 h-3 text-[#7EB899]" />
                    <span className="text-[11px] text-[#929D97]">
                      {layerIdx === 0
                        ? "Authenticated REST (same-origin / HTTPS)"
                        : layerIdx === 1
                          ? "In-process router dispatch (RBAC/ABAC)"
                          : layerIdx === 2
                            ? "Shared PostgreSQL (identity / public)"
                            : "Planned external adapters (CSV today)"}
                    </span>
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Inspector Panel */}
      <aside className="xl:col-span-4 xl:sticky xl:top-24 bg-[#111816] rounded-md p-5 space-y-4 border border-[rgba(162,184,174,0.22)]">
        <div className="flex items-start justify-between gap-3 border-b border-[rgba(162,184,174,0.14)] pb-3">
          <div>
            <div className="text-xs text-[#7EB899]">{selectedNode.layerName}</div>
            <h3 className="font-display text-lg font-semibold text-[#ECEEE8] mt-1">{selectedNode.name}</h3>
            <span className="inline-block font-mono text-[11px] text-[#929D97] mt-1.5 px-2 py-0.5 rounded-[4px] bg-[#080C0B] border border-[rgba(162,184,174,0.14)]">
              {selectedNode.protocol}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedNode(ARCHITECTURE_NODES[4])}
            className="p-1.5 rounded-[4px] text-[#929D97] hover:text-[#ECEEE8] hover:bg-[#17201D] cursor-pointer"
            title="Reset to FastAPI Entry"
            aria-label="Reset inspector to FastAPI Entry"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div>
          <div className="text-xs text-[#929D97] mb-2">Responsibilities</div>
          <ul className="space-y-2">
            {selectedNode.responsibilities.map((item, idx) => (
              <li key={idx} className="text-xs text-[#ECEEE8]/90 flex items-start gap-2 leading-relaxed">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7EB899] mt-1.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="text-xs text-[#929D97] mb-2">Data exchanged</div>
          <div className="flex flex-wrap gap-1.5">
            {selectedNode.dataExchanged.map((d, idx) => (
              <span
                key={idx}
                className="font-mono text-[11px] px-2 py-1 rounded-[4px] bg-[#080C0B] text-[#929D97] border border-[rgba(162,184,174,0.14)]"
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
