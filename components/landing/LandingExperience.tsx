"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  GitMerge,
  HeartHandshake,
  Lock,
  ShieldAlert,
  WifiOff,
} from "lucide-react";
import { BrandEmblem, BrandWordmark } from "@/components/BrandEmblem";
import { ArchitectureDiagram } from "@/components/landing/ArchitectureDiagram";
import { cn } from "@/lib/utils";

const TerrainHeroCanvas = dynamic(
  () => import("@/components/landing/TerrainHeroCanvas").then((m) => m.TerrainHeroCanvas),
  {
    ssr: false,
    loading: () => <div className="w-full h-full bg-[#060908]" aria-hidden="true" />,
  }
);

const WORKFLOW_STAGES = [
  {
    key: "detect",
    name: "Detect",
    summary:
      "Evaluates duty duration, night-duty density, inter-shift rest intervals, and training load against available personal baselines.",
    note: "Missing observations are marked explicitly as Missing — never treated as zero or normal.",
  },
  {
    key: "explain",
    name: "Explain",
    summary:
      "Outputs categorical state, recovery trajectory, evidence sufficiency, and exact contributing indicators through deterministic rules.",
    note: "No black-box scoring or clinical diagnosis. Evidence sufficiency is distinct from statistical confidence.",
  },
  {
    key: "review",
    name: "Human Review",
    summary:
      "Authorized Welfare Officers or Clinical Professionals review supporting evidence, missingness, and policy rules before recording a decision.",
    note: "Accept, modify with reason, reject with reason, mark follow-up due, complete, or close.",
  },
  {
    key: "intervene",
    name: "Intervene",
    summary:
      "Proposes structured duty adjustments, rest opportunities, or voluntary referrals under policy constraints. Human approval is required to initiate.",
    note: "Separate maker-checker enforcement (distinct creator vs. approver) remains a pending hardening item.",
  },
  {
    key: "measure",
    name: "Measure",
    summary:
      "Records follow-up assessments alongside before-and-after operational and consent-gated wellness snapshots over time.",
    note: "Every record includes a non-causal caveat: observed change does not establish causal effectiveness.",
  },
];

export function LandingExperience() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [activeStage, setActiveStage] = useState(2);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".ti-terrain", { opacity: 0, duration: 1.35 })
        .from(".ti-headline", { y: 26, opacity: 0, duration: 0.9, clearProps: "transform" }, "-=0.85")
        .from(".ti-sub", { y: 18, opacity: 0, duration: 0.75, clearProps: "transform" }, "-=0.55")
        .from(".ti-cta", { y: 14, opacity: 0, duration: 0.65, clearProps: "transform" }, "-=0.45")
        .from(".ti-nav", { opacity: 0, y: -8, duration: 0.55, clearProps: "transform" }, "-=0.6");

      gsap.utils.toArray<HTMLElement>(".ti-reveal").forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.78,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const stage = WORKFLOW_STAGES[activeStage];

  return (
    <div ref={rootRef} className="min-h-screen bg-[#060908] text-[#ECEEE8]">
      {/* Clean Minimal Navigation — Zero Decorative Numbering */}
      <header
        className={cn(
          "ti-nav fixed top-0 inset-x-0 z-50 h-16 transition-colors duration-300",
          scrolled
            ? "bg-[#060908]/92 backdrop-blur-md border-b border-[rgba(162,184,174,0.14)]"
            : "bg-transparent border-b border-transparent"
        )}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between gap-6">
          <Link href="/" className="focus:outline-none focus-visible:ring-1 focus-visible:ring-[#7EB899] rounded-sm">
            <BrandWordmark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#929D97]">
            <a href="#challenge" className="hover:text-[#ECEEE8] transition-colors">Challenge</a>
            <a href="#workflow" className="hover:text-[#ECEEE8] transition-colors">Workflow</a>
            <a href="#capabilities" className="hover:text-[#ECEEE8] transition-colors">Capabilities</a>
            <a href="#architecture" className="hover:text-[#ECEEE8] transition-colors">Architecture</a>
            <a href="#governance" className="hover:text-[#ECEEE8] transition-colors">Governance</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/mobile" className="hidden sm:inline-flex text-sm text-[#929D97] hover:text-[#ECEEE8] transition-colors px-2 py-1">
              Field view
            </Link>
            <Link href="/login" className="btn-primary !py-2 !px-4 !text-[13px]">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Screen Interactive Terrain Hero */}
      <section className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-radial-vignette">
        {/* Interactive multi-tone elevation terrain */}
        <div className="ti-terrain absolute inset-0 pointer-events-none">
          <TerrainHeroCanvas />
        </div>

        {/* Soft bottom & top vignette so typography stays effortlessly legible */}
        <div
          className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#060908]/80 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#060908] via-[#060908]/65 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Centered Editorial Opening Composition */}
        <div className="relative z-10 flex-1 flex items-center max-w-7xl mx-auto px-5 sm:px-8 pt-24 pb-16 w-full">
          <div className="max-w-3xl space-y-6">
            <p className="ti-sub font-mono text-xs text-[#8EC97A] tracking-[0.06em]">
              Personnel resilience &amp; operational recovery intelligence
            </p>

            <h1 className="ti-headline font-display text-4xl sm:text-6xl lg:text-[66px] font-semibold tracking-[-0.03em] leading-[1.04] text-[#ECEEE8]">
              Operational readiness begins with the resilience of people.
            </h1>

            <p className="ti-sub text-base sm:text-lg text-[#929D97] leading-relaxed max-w-xl">
              SAKSHAM brings duty workload, recovery patterns, evidence sufficiency, and accountable human welfare
              review into a single explainable workspace.
            </p>

            <div className="ti-cta flex flex-wrap items-center gap-3.5 pt-3">
              <Link href="/dashboard" className="btn-primary">
                Open workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#architecture" className="btn-secondary">
                Inspect architecture
              </a>
            </div>
          </div>
        </div>

        {/* Quiet Bottom System Scope Bar */}
        <div className="relative z-10 border-t border-[rgba(162,184,174,0.12)]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#929D97]">
            <span>Prototype / controlled pilot preparation · Synthetic demonstration data</span>
            <span className="font-mono text-[11px] text-[#7EB899]">Non-diagnostic · Human-led decisions</span>
          </div>
        </div>
      </section>

      {/* The Challenge — Clean Editorial Rows */}
      <section id="challenge" className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 border-t border-[rgba(162,184,174,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#ECEEE8]">
              Cumulative strain outpaces visibility across fragmented rosters.
            </h2>
            <p className="text-sm sm:text-base text-[#929D97] leading-relaxed">
              Duty durations, night watches, training intensity, and recovery opportunities are rarely reviewed
              together — leaving welfare teams reactive instead of supported by clear, defensible evidence.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[rgba(162,184,174,0.12)] border-y border-[rgba(162,184,174,0.12)]">
            {[
              {
                title: "Disconnected operational inputs",
                body: "Rosters, leave records, and voluntary wellness feedback sit in separate tools with inconsistent freshness.",
              },
              {
                title: "Missing data disguised as normal",
                body: "Conventional dashboards fill gaps with zeroes, obscuring insufficient evidence behind false-precision scores.",
              },
              {
                title: "Low trust in opaque alerts",
                body: "Welfare officers cannot justify an intervention without seeing the exact rules, baseline shifts, and missing context.",
              },
              {
                title: "Unmeasured follow-up",
                body: "Without persisted review history and before-and-after observations, teams cannot verify whether recovery improved.",
              },
            ].map((row) => (
              <div key={row.title} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline">
                <h3 className="sm:col-span-5 font-display text-base font-medium text-[#ECEEE8]">{row.title}</h3>
                <p className="sm:col-span-7 text-sm text-[#929D97] leading-relaxed">{row.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow — Interactive Connected Rail */}
      <section id="workflow" className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 border-t border-[rgba(162,184,174,0.12)]">
        <div className="max-w-2xl space-y-3 mb-14">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#ECEEE8]">
            Detect, explain, review, intervene, and measure.
          </h2>
          <p className="text-sm sm:text-base text-[#929D97]">
            Automated rules stop strictly at recommendation. Human judgment governs every intervention decision.
          </p>
        </div>

        {/* Underline Tab Rail */}
        <div className="flex flex-wrap gap-x-8 gap-y-3 border-b border-[rgba(162,184,174,0.14)] mb-10">
          {WORKFLOW_STAGES.map((item, idx) => {
            const active = activeStage === idx;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveStage(idx)}
                className={cn(
                  "pb-3.5 text-sm font-medium border-b-2 transition-colors cursor-pointer -mb-[1px]",
                  active
                    ? "border-[#8EC97A] text-[#ECEEE8]"
                    : "border-transparent text-[#929D97] hover:text-[#ECEEE8]"
                )}
              >
                {item.name}
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-3">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#ECEEE8]">{stage.name}</h3>
            <p className="text-base text-[#929D97] leading-relaxed max-w-2xl">{stage.summary}</p>
            <p className="text-sm text-[#7EB899] pt-1">{stage.note}</p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end lg:pt-2">
            <Link href="/modules/human-review" className="btn-secondary">
              Open human review
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Verified Capabilities — Asymmetric Composition */}
      <section id="capabilities" className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 border-t border-[rgba(162,184,174,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#ECEEE8]">
              Engineered around accountable workflows.
            </h2>
            <p className="text-sm sm:text-base text-[#929D97] leading-relaxed">
              Every live workflow in the current prototype persists to PostgreSQL behind server-verified sessions and
              role-scoped authorization.
            </p>
            <div className="pt-2">
              <Link href="/dashboard" className="btn-secondary">
                Explore workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-8">
            {[
              {
                icon: ClipboardCheck,
                title: "Human review & intervention lifecycle",
                status: "Live API-backed",
                body: "Assigned welfare officers and clinicians review cases, inspect evidence sufficiency and missing information, record reasoned decisions with immutable history, propose interventions, confirm approval, and log follow-up outcomes.",
              },
              {
                icon: Activity,
                title: "Operational ingestion & data provenance",
                status: "Live API-backed",
                body: "Controlled CSV and JSON ingestion with schema validation, duplicate detection, server-side idempotency, freshness tracking, and explicit missing-data handling.",
              },
              {
                icon: GitMerge,
                title: "Deterministic rules-based intelligence",
                status: "Rules-based heuristics",
                body: "Computes operational load, personal baseline deltas, and recovery trajectories using documented configurable thresholds. Evidence sufficiency tiers reflect data completeness — never statistical ML confidence.",
              },
              {
                icon: WifiOff,
                title: "Offline-capable field workflows",
                status: "Browser limitations apply",
                body: "Supports duty-record entry and voluntary wellness check-ins via IndexedDB queued sync and Web Crypto AES-GCM where available. Wellness check-ins refuse unencrypted storage; duty records currently fall back to plaintext if Web Crypto is unavailable.",
              },
            ].map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="flex gap-4 pb-7 border-b border-[rgba(162,184,174,0.12)] last:border-b-0 last:pb-0">
                  <Icon className="w-5 h-5 text-[#7EB899] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-lg font-medium text-[#ECEEE8]">{cap.title}</h3>
                      <span className="font-mono text-[11px] text-[#7EB899]">{cap.status}</span>
                    </div>
                    <p className="text-sm text-[#929D97] leading-relaxed">{cap.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Real Architecture Explorer */}
      <section id="architecture" className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 border-t border-[rgba(162,184,174,0.12)]">
        <div className="max-w-3xl space-y-3 mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#ECEEE8]">
            Modular monolith with domain-oriented routers.
          </h2>
          <p className="text-sm sm:text-base text-[#929D97] leading-relaxed">
            One FastAPI application mounts 12 logical router modules over shared PostgreSQL with logically separated{" "}
            <code className="text-[#ECEEE8]">identity</code> and <code className="text-[#ECEEE8]">public</code>{" "}
            schemas. External HRMS, duty, leave, and wearable connectors are explicitly marked as planned.
          </p>
        </div>

        <ArchitectureDiagram />
      </section>

      {/* Governance & Ethical Boundaries */}
      <section id="governance" className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 border-t border-[rgba(162,184,174,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#ECEEE8]">
              Security foundations in place. Institutional hardening transparently pending.
            </h2>
            <div className="space-y-3.5">
              {[
                { icon: Lock, text: "Opaque SHA-256 hashed database sessions with HttpOnly cookies and CSRF verification" },
                { icon: FileCheck2, text: "Deny-by-default RBAC/ABAC checks; commanders restricted to aggregate cohorts (n ≥ 15)" },
                { icon: HeartHandshake, text: "Consent checks gate voluntary wellness reads and writes" },
                { icon: CheckCircle2, text: "Append-only audit events excluding passwords, tokens, and voluntary wellness notes" },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.text} className="flex items-start gap-3 text-sm text-[#ECEEE8]/90">
                    <Icon className="w-4 h-4 text-[#8EC97A] shrink-0 mt-0.5" />
                    <span>{row.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0B100F] border border-[rgba(200,95,84,0.28)] rounded-md p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#C85F54]">
              <ShieldAlert className="w-4 h-4" />
              <span>Explicit ethical boundaries</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-sm text-[#ECEEE8]/90">
              {[
                "No clinical or psychiatric diagnoses",
                "No emotion or voice surveillance",
                "No private-message monitoring",
                "No mandatory wearable tracking",
                "No individual command leaderboards",
                "No autonomous disciplinary decisions",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-[#C85F54] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#929D97] leading-relaxed pt-2 border-t border-[rgba(162,184,174,0.12)]">
              Pending institutional hardening: SSO/OIDC/SAML/MFA, distributed rate limiting, WORM audit storage,
              and independent security assessment. No compliance or defence certification is claimed.
            </p>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="ti-reveal max-w-7xl mx-auto px-5 sm:px-8 py-28 text-center space-y-6 border-t border-[rgba(162,184,174,0.12)]">
        <div className="flex justify-center">
          <BrandEmblem size={36} />
        </div>
        <h2 className="font-display text-3xl sm:text-5xl font-semibold max-w-3xl mx-auto leading-tight text-[#ECEEE8]">
          Protecting operational readiness starts with protecting the people behind it.
        </h2>
        <p className="text-sm sm:text-base text-[#929D97] max-w-xl mx-auto">
          Sign in with an assigned synthetic demonstration account to inspect human review, interventions, and
          follow-up outcome tracking.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
          <Link href="/login" className="btn-primary">
            Sign in to workspace
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/mobile" className="btn-secondary">
            Open field view
          </Link>
        </div>
      </section>

      <footer className="border-t border-[rgba(162,184,174,0.12)] bg-[#060908] py-8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#929D97]">
          <div className="font-medium text-[#ECEEE8]">SAKSHAM — Personnel Resilience &amp; Operational Recovery Intelligence</div>
          <div>Prototype / controlled pilot preparation · Synthetic data · Non-diagnostic</div>
        </div>
      </footer>
    </div>
  );
}
