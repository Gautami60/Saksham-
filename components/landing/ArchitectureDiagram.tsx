"use client";

import React, { useState } from "react";
import { ArrowDown, Database, Layers, Lock, Server, Smartphone, X } from "lucide-react";
import { ARCHITECTURE_NODES } from "@/lib/syntheticData";
import type { ArchitectureNode } from "@/types/saksham";
import { cn } from "@/lib/utils";

const LAYER_META: { layer: 1 | 2 | 3 | 4 | 5; title: string; subtitle: string; icon: React.ReactNode }[] = [
  { layer: 1, title: "Layer 1 — Experience", subtitle: "Role-scoped clients & offline-first mobile", icon: <Smartphone className="w-4 h-4 text-[#B4D477]" /> },
  { layer: 2, title: "Layer 2 — API & Security", subtitle: "Unified gateway, RBAC/ABAC & consent gate", icon: <Lock className="w-4 h-4 text-[#B4D477]" /> },
  { layer: 3, title: "Layer 3 — Domain Microservices", subtitle: "12 bounded domain services with clear ownership", icon: <Layers className="w-4 h-4 text-[#B4D477]" /> },
  { layer: 4, title: "Layer 4 — Data & Intelligence", subtitle: "Domain-segregated stores & model registry", icon: <Database className="w-4 h-4 text-[#C2B99B]" /> },
  { layer: 5, title: "Layer 5 — External Integrations", subtitle: "HRMS, duty rosters, leave feeds & optional P1 devices", icon: <Server className="w-4 h-4 text-[#8B9B62]" /> },
];

export function ArchitectureDiagram() {
  const [selectedNode, setSelectedNode] = useState<ArchitectureNode>(ARCHITECTURE_NODES[4]); // API Gateway default

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Layered Diagram */}
      <div className="xl:col-span-8 space-y-3">
        {LAYER_META.map((lm, layerIdx) => {
          const nodes = ARCHITECTURE_NODES.filter((n) => n.layer === lm.layer);
          return (
            <React.Fragment key={lm.layer}>
              <div className="panel-surface rounded-xl p-4 transition-colors hover:border-[rgba(180,212,119,0.28)]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    {lm.icon}
                    <span className="font-display text-sm font-semibold text-[#F1F2E9]">{lm.title}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#92998B]">{lm.subtitle}</span>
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
                          "text-left rounded-lg p-2.5 border transition-all cursor-pointer group",
                          active
                            ? "bg-[#1D251D] border-[#B4D477] shadow-[0_0_20px_rgba(180,212,119,0.12)]"
                            : "bg-[#171E17]/75 border-[rgba(180,195,155,0.14)] hover:border-[#8B9B62]/60 hover:bg-[#1D251D]/70"
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[9px] uppercase tracking-wider text-[#8B9B62]">
                            {node.shortTag}
                          </span>
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full transition-colors",
                              active ? "bg-[#B4D477]" : "bg-[#65744A]/60 group-hover:bg-[#8B9B62]"
                            )}
                          />
                        </div>
                        <div className="text-xs font-medium text-[#F1F2E9] mt-1 leading-snug">{node.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {layerIdx < LAYER_META.length - 1 && (
                <div className="flex items-center justify-center py-0.5">
                  <div className="flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#101510] border border-[rgba(180,195,155,0.14)]">
                    <ArrowDown className="w-3 h-3 text-[#8B9B62] animate-pulse" />
                    <span className="font-mono text-[9px] text-[#92998B] uppercase tracking-widest">
                      {layerIdx === 0
                        ? "TLS 1.3 · Authenticated REST"
                        : layerIdx === 1
                          ? "ABAC Scoped Service Calls"
                          : layerIdx === 2
                            ? "Segregated Persistence"
                            : "Normalized Ingestion Adapters"}
                    </span>
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Inspector Panel */}
      <div className="xl:col-span-4 xl:sticky xl:top-24 panel-elevated rounded-xl p-5 space-y-4 border border-[rgba(180,212,119,0.28)]">
        <div className="flex items-start justify-between gap-3 border-b border-[rgba(180,195,155,0.14)] pb-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B4D477]">
              {selectedNode.layerName}
            </div>
            <h3 className="font-display text-lg font-semibold text-[#F1F2E9] mt-1">{selectedNode.name}</h3>
            <span className="inline-block font-mono text-[10px] text-[#C2B99B] mt-1 px-2 py-0.5 rounded bg-[#101510] border border-[rgba(180,195,155,0.16)]">
              {selectedNode.protocol}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedNode(ARCHITECTURE_NODES[4])}
            className="p-1.5 rounded-md text-[#92998B] hover:text-[#F1F2E9] hover:bg-[#101510]"
            title="Reset to API Gateway"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#92998B] mb-2">
            Service Responsibilities
          </div>
          <ul className="space-y-2">
            {selectedNode.responsibilities.map((item, idx) => (
              <li key={idx} className="text-xs text-[#F1F2E9]/90 flex items-start gap-2 leading-relaxed">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B4D477] mt-1.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#92998B] mb-2">
            Data Exchanged
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedNode.dataExchanged.map((d, idx) => (
              <span
                key={idx}
                className="font-mono text-[10px] px-2 py-1 rounded bg-[#101510] text-[#C2B99B] border border-[rgba(180,195,155,0.16)]"
              >
                {d}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-[rgba(180,195,155,0.12)] font-mono text-[10px] text-[#92998B]">
          Click any node across Layers 1–5 to inspect service boundaries and data contracts.
        </div>
      </div>
    </div>
  );
}

