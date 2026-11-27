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
  ChevronRight,
  EyeOff,
  FileCheck2,
  GitMerge,
  HeartHandshake,
  Layers,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { BrandEmblem, BrandWordmark } from "@/components/BrandEmblem";
import { ArchitectureDiagram } from "@/components/landing/ArchitectureDiagram";
import { WelfareStateCard } from "@/components/WelfareStateCard";
import { PERSONNEL_RECORDS } from "@/lib/syntheticData";
import { cn } from "@/lib/utils";

const TerrainHeroCanvas = dynamic(
  () => import("@/components/landing/TerrainHeroCanvas").then((m) => m.TerrainHeroCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center">
        <BrandEmblem size={96} animated />
      </div>
    ),
  }
);

const PHILOSOPHY_STAGES = [
  {
    step: "01",
    name: "Detect",
    summary: "Ingests duty duration, night-watch clustering, deployment exposure, and recovery gaps alongside personal baselines.",
    signal: "Operational + Baseline Drift",
  },
  {
    step: "02",
    name: "Explain",
    summary: "Outputs state, trajectory, confidence, evidence completeness %, and exact contributing indicators — never an opaque score.",
    signal: "Transparent Evidence Chain",
  },
  {
    step: "03",
    name: "Recommend",
    summary: "Maps eligible options from the 5-level intervention hierarchy (Self-Management to Safety Pathway) under policy constraints.",
    signal: "Policy-Bounded Options",
  },
  {
    step: "04",
    name: "Human Review",
    summary: "Welfare Officers or Clinical Professionals accept, modify, reject, or log no intervention required with reasoned accountability.",
    signal: "AI Recommends · Human Decides",
  },
  {
    step: "05",
    name: "Intervene",
    summary: "Executes protected rest blocks, night-duty caps, peer check-ins, or confidential specialist referrals without career stigma.",
    signal: "Welfare-First Action",
  },
  {
    step: "06",
    name: "Measure",
    summary: "Tracks post-intervention recovery trajectory and organizational psychosocial-risk improvements across cohorts.",
    signal: "Longitudinal Verification",
  },
];

const CORE_MODULES_SHOWCASE = [
  {
    title: "Operational Load Intelligence",
    slug: "/modules/operational-load",
    tag: "DUTY & ROTATION",
    description: "Longitudinal exposure across shift types, night-duty density, consecutive duty streaks, and training load.",
    icon: Activity,
  },
  {
    title: "Contextual Risk Fusion",
    slug: "/modules/contextual-risk-fusion",
    tag: "EXPLAINABLE PIPELINE",
    description: "Combines operational context, personal baseline, data quality, and voluntary wellness without clinical overclaiming.",
    icon: GitMerge,
  },
  {
    title: "Human Review & Case Ops",
    slug: "/modules/human-review",
    tag: "HUMAN-IN-THE-LOOP",
    description: "Structured Welfare Officer decision workspace with Accept, Modify, Reject, and Continue Monitoring controls.",
    icon: ShieldCheck,
  },
  {
    title: "Organizational Psychosocial Risk",
    slug: "/modules/organizational-risk",
    tag: "AGGREGATE n >= 15",
    description: "Unit-level workload concentration and recovery gap heatmaps protected by strict re-identification thresholds.",
    icon: Layers,
  },
  {
    title: "Voluntary Wellness & Support",
    slug: "/modules/wellness-intelligence",
    tag: "CONSENT-GATED",
    description: "Confidential self-reporting with deterministic immediate routing to human safety support when requested.",
    icon: HeartHandshake,
  },
  {
    title: "Consent & Governance Audit",
    slug: "/modules/consent-management",
    tag: "ZERO-TRUST ABAC",
    description: "Transparent consent toggles, purpose limitation, immutable access trails, and command-privacy firewalls.",
    icon: FileCheck2,
  },
];

export function LandingExperience() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [activeStage, setActiveStage] = useState(0);
  const [previewRole, setPreviewRole] = useState<"welfare_officer" | "commander" | "personnel">("welfare_officer");

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(".hero-stagger", {
        y: 26,
        opacity: 0,
        duration: 0.9,
        stagger: 0.12,
        ease: "power3.out",
      });

      gsap.utils.toArray<HTMLElement>(".reveal-section").forEach((section) => {
        gsap.from(section, {
          y: 34,
          opacity: 0,
          duration: 0.8,
          ease: "power2.out",
          scrollTrigger: {
            trigger: section,
            start: "top 84%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#080B08] text-[#F1F2E9] bg-tactical-grid">
      {/* Minimal Cinematic Top Navigation */}
      <header className="fixed top-0 inset-x-0 z-50 border-b border-[rgba(180,195,155,0.14)] bg-[#080B08]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="focus:outline-none">
            <BrandWordmark />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-mono uppercase tracking-[0.14em] text-[#92998B]">
            <a href="#approach" className="hover:text-[#B4D477] transition-colors">
              Approach
            </a>
            <a href="#modules" className="hover:text-[#B4D477] transition-colors">
              Modules
            </a>
            <a href="#how-it-works" className="hover:text-[#B4D477] transition-colors">
              Philosophy
            </a>
            <a href="#architecture" className="hover:text-[#B4D477] transition-colors">
              Architecture
            </a>
            <a href="#privacy" className="hover:text-[#B4D477] transition-colors">
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/mobile"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[rgba(180,195,155,0.2)] text-xs font-mono text-[#C2B99B] hover:border-[#B4D477]/50 hover:text-[#F1F2E9] transition-colors"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Field App
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#65744A] hover:bg-[#8B9B62] text-[#080B08] font-medium text-xs tracking-wide transition-colors"
            >
              Open Platform
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative min-h-screen pt-20 flex items-center overflow-hidden bg-radial-vignette">
        {/* 3D Topographic Sphere & Radar Canvas */}
        <div className="absolute inset-0 lg:left-[26%] pointer-events-none opacity-85">
          <TerrainHeroCanvas />
        </div>

        {/* Radar Sweep Subtle Overlay */}
        <div className="hidden lg:block absolute right-[10%] top-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full border border-[rgba(180,195,155,0.1)] pointer-events-none">
          <div className="absolute inset-8 rounded-full border border-dashed border-[rgba(139,155,98,0.16)]" />
          <div
            className="absolute inset-0 rounded-full animate-[spin_18s_linear_infinite]"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(180,212,119,0.12) 0deg, rgba(180,212,119,0) 48deg, transparent 360deg)",
            }}
          />
        </div>

        {/* Floating Telemetry Metadata Labels */}
        <div className="hidden xl:flex absolute top-28 right-12 flex-col gap-2 font-mono text-[10px] text-[#92998B] bg-[#101510]/80 border border-[rgba(180,195,155,0.16)] rounded-lg px-3 py-2.5 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-[#B4D477]">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>TELEMETRY MODE: SYNTHETIC DEMONSTRATION</span>
          </div>
          <div>PRIVACY BOUNDARY: ABAC + PSEUDONYMIZATION</div>
          <div>PIPELINE: DETECT → EXPLAIN → HUMAN REVIEW</div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 w-full">
          <div className="max-w-3xl space-y-7">
            <div className="hero-stagger inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#101510]/90 border border-[rgba(180,195,155,0.22)]">
              <span className="h-2 w-2 rounded-full bg-[#B4D477]" />
              <span className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#C2B99B]">
                CAPFs · Armed Forces · Uniformed Welfare Intelligence
              </span>
            </div>

            <h1 className="hero-stagger font-display text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-tight leading-[1.02] text-[#F1F2E9]">
              READINESS BEGINS WITH{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#B4D477] via-[#8B9B62] to-[#C2B99B]">
                RESILIENCE.
              </span>
            </h1>

            <p className="hero-stagger text-base sm:text-lg text-[#92998B] max-w-2xl leading-relaxed">
              SAKSHAM transforms operational, recovery and voluntary wellness signals into explainable personnel
              welfare intelligence — helping organizations identify emerging risks, understand their causes and act
              through trusted human-led interventions.
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#B4D477] hover:bg-[#c5e28d] text-[#080B08] font-display font-semibold text-sm tracking-wide transition-all shadow-[0_0_30px_rgba(180,212,119,0.2)]"
              >
                Explore Platform
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#architecture"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#101510]/90 hover:bg-[#171E17] border border-[rgba(180,195,155,0.26)] text-[#F1F2E9] font-display font-medium text-sm transition-colors"
              >
                Discover the Architecture
                <ChevronRight className="w-4 h-4 text-[#8B9B62]" />
              </a>
            </div>

            <div className="hero-stagger grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-[rgba(180,195,155,0.14)]">
              {[
                { label: "Core Philosophy", value: "Human-Led Review" },
                { label: "Architecture", value: "12 Domain Services" },
                { label: "Privacy Model", value: "Consent & ABAC" },
                { label: "Clinical Scope", value: "Non-Diagnostic" },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#92998B]">{stat.label}</div>
                  <div className="font-display text-sm font-medium text-[#F1F2E9]">{stat.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: THE CHALLENGE */}
      <section id="challenge" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-24 border-t border-[rgba(180,195,155,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">01 / The Challenge</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Operational strain accumulates silently across fragmented systems.
            </h2>
            <p className="text-sm sm:text-base text-[#92998B] leading-relaxed">
              High-tempo uniformed units generate continuous duty, deployment, leave, and training data — yet welfare
              officers rarely have a unified, privacy-safe view of when cumulative workload outpaces recovery
              opportunity.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                title: "Siloed Operational Logs",
                body: "Duty rosters, night watches, leave ledgers, and deployment durations live in disconnected administrative tools.",
              },
              {
                title: "Stigma Against Self-Reporting",
                body: "Personnel avoid raising early fatigue concerns when wellness tools feel linked to career appraisal or command surveillance.",
              },
              {
                title: "False-Precision Scores",
                body: "Generic stress apps reduce complex operational context into opaque numbers without confidence or missing-data awareness.",
              },
              {
                title: "Late Reactive Escalation",
                body: "Without early recovery-gap visibility, preventive rest adjustments happen only after severe fatigue sets in.",
              },
            ].map((item) => (
              <div key={item.title} className="panel-surface rounded-xl p-5 space-y-2">
                <div className="font-display text-base font-medium text-[#F1F2E9]">{item.title}</div>
                <p className="text-xs sm:text-sm text-[#92998B] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: THE SAKSHAM APPROACH */}
      <section id="approach" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="space-y-4 max-w-3xl mb-10">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">02 / The SAKSHAM Approach</span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            From fragmented operational data to contextual, explainable intelligence.
          </h2>
          <p className="text-sm sm:text-base text-[#92998B]">
            Every welfare output pairs personal operational baselines with explicit data-quality metrics, ensuring
            authorized Welfare Officers understand both the signal and its limits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              tag: "CONTEXT OVER SCORES",
              title: "Personal Baselines, Not Surveillance",
              desc: "Compares recent duty exposure and rest windows against an individual's own rolling 90-day rhythm rather than punitive leaderboards.",
            },
            {
              tag: "QUALITY BEFORE INFERENCE",
              title: "Explicit Evidence Completeness",
              desc: "Every assessment surfaces missing feeds, freshness latency, and confidence tiers so incomplete records never trigger overconfident conclusions.",
            },
            {
              tag: "HUMAN ACCOUNTABILITY",
              title: "AI Recommends. Humans Decide.",
              desc: "Automated intelligence stops at the recommendation boundary. Authorized Welfare Officers and clinicians retain full decision authority.",
            },
          ].map((card) => (
            <div key={card.title} className="panel-elevated rounded-xl p-6 space-y-3">
              <div className="font-mono text-[10px] tracking-[0.18em] text-[#B4D477]">{card.tag}</div>
              <h3 className="font-display text-xl font-semibold text-[#F1F2E9]">{card.title}</h3>
              <p className="text-sm text-[#92998B] leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: CORE INTELLIGENCE MODULES */}
      <section id="modules" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div className="space-y-3 max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">03 / Core Modules</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Fifteen specialized intelligence &amp; governance modules.
            </h2>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B4D477] hover:underline"
          >
            Enter Full Workspace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CORE_MODULES_SHOWCASE.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.slug}
                href={mod.slug}
                className="group panel-surface rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#B4D477]/50 hover:bg-[#171E17] transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] tracking-[0.16em] text-[#8B9B62]">{mod.tag}</span>
                    <Icon className="w-4 h-4 text-[#B4D477] group-hover:scale-110 transition-transform" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F1F2E9]">{mod.title}</h3>
                  <p className="text-xs sm:text-sm text-[#92998B] leading-relaxed">{mod.description}</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-[#C2B99B] group-hover:text-[#B4D477]">
                  <span>Inspect Module</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: HOW IT WORKS */}
      <section id="how-it-works" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="space-y-3 max-w-2xl mb-10">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">04 / Core Philosophy</span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            Detect → Explain → Recommend → Human Review → Intervene → Measure
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-6">
          {PHILOSOPHY_STAGES.map((stage, idx) => (
            <button
              key={stage.step}
              type="button"
              onClick={() => setActiveStage(idx)}
              className={cn(
                "text-left rounded-xl p-3.5 border transition-all cursor-pointer",
                activeStage === idx
                  ? "bg-[#1D251D] border-[#B4D477] text-[#F1F2E9]"
                  : "bg-[#101510] border-[rgba(180,195,155,0.14)] text-[#92998B] hover:border-[#8B9B62]"
              )}
            >
              <div className="font-mono text-[10px] text-[#B4D477]">{stage.step}</div>
              <div className="font-display text-sm font-semibold mt-1">{stage.name}</div>
            </button>
          ))}
        </div>

        <div className="panel-elevated rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[rgba(180,212,119,0.24)]">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#B4D477]">
              Stage {PHILOSOPHY_STAGES[activeStage].step} · {PHILOSOPHY_STAGES[activeStage].signal}
            </div>
            <h3 className="font-display text-xl font-semibold">{PHILOSOPHY_STAGES[activeStage].name}</h3>
            <p className="text-sm text-[#92998B] max-w-3xl">{PHILOSOPHY_STAGES[activeStage].summary}</p>
          </div>
          <Link
            href="/modules/contextual-risk-fusion"
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.24)] text-xs font-mono text-[#F1F2E9] hover:border-[#B4D477]"
          >
            View Live Pipeline
            <ArrowRight className="w-3.5 h-3.5 text-[#B4D477]" />
          </Link>
        </div>
      </section>

      {/* SECTION 5: ARCHITECTURE */}
      <section id="architecture" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="space-y-3 max-w-3xl mb-10">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">
            05 / Microservices Architecture
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            Modular, domain-bounded services with zero unnecessary complexity.
          </h2>
          <p className="text-sm sm:text-base text-[#92998B]">
            Frontend Applications → API Gateway → 12 Independent Domain Services → Segregated Data &amp; Intelligence
            Stores. Click any component to inspect its exact boundary and data contracts.
          </p>
        </div>

        <ArchitectureDiagram />
      </section>

      {/* SECTION 6: PLATFORM PREVIEW */}
      <section className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div className="space-y-2 max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">06 / Platform Preview</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Role-scoped intelligence in action.
            </h2>
          </div>
          <div className="inline-flex rounded-lg bg-[#101510] p-1 border border-[rgba(180,195,155,0.18)]">
            {(
              [
                { id: "welfare_officer", label: "Welfare Officer" },
                { id: "commander", label: "Commander (Aggregate)" },
                { id: "personnel", label: "Personnel (Self)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewRole(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer",
                  previewRole === tab.id ? "bg-[#65744A] text-[#080B08] font-medium" : "text-[#92998B] hover:text-[#F1F2E9]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {previewRole === "welfare_officer" && (
          <WelfareStateCard
            output={PERSONNEL_RECORDS[0].welfareOutput}
            subjectLabel="Pseudonym: PSK-7402-ALPHA · Sector North — Coy B"
          />
        )}

        {previewRole === "commander" && (
          <div className="panel-surface rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-[#B4D477]" />
                <span className="font-mono text-xs uppercase tracking-wider text-[#B4D477]">
                  ABAC Aggregate View Enforced — Individual Wellness Scores Hidden
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#92998B]">MIN COHORT THRESHOLD: n ≥ 15</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#171E17] rounded-lg p-4 border border-[rgba(180,195,155,0.12)]">
                <div className="font-mono text-[10px] text-[#92998B]">SECTOR NORTH — COY B (n=42)</div>
                <div className="font-display text-xl font-semibold text-[#D69B48] mt-1">Elevated Night-Duty Density</div>
                <p className="text-xs text-[#92998B] mt-1">Recommend roster rebalancing across 3 watch squads.</p>
              </div>
              <div className="bg-[#171E17] rounded-lg p-4 border border-[rgba(180,195,155,0.12)]">
                <div className="font-mono text-[10px] text-[#92998B]">HIGH-ALTITUDE DET-04 (n=28)</div>
                <div className="font-display text-xl font-semibold text-[#C2B99B] mt-1">Recovery Opportunity Gap</div>
                <p className="text-xs text-[#92998B] mt-1">84% cohort intervention adoption; rotation relief active.</p>
              </div>
              <div className="bg-[#171E17] rounded-lg p-4 border border-[rgba(180,195,155,0.12)]">
                <div className="font-mono text-[10px] text-[#92998B]">SECTOR CENTRAL — COY A (n=56)</div>
                <div className="font-display text-xl font-semibold text-[#B4D477] mt-1">Nominal Recovery Rhythm</div>
                <p className="text-xs text-[#92998B] mt-1">91% rest-window compliance across routine shifts.</p>
              </div>
            </div>
          </div>
        )}

        {previewRole === "personnel" && (
          <div className="panel-surface rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="font-mono text-[11px] text-[#B4D477] uppercase tracking-wider">
                Personal Self-View · Encrypted &amp; Consent-Governed
              </div>
              <h3 className="font-display text-xl font-semibold">IND-8841 — Baseline Recovery Trajectory</h3>
              <p className="text-sm text-[#92998B]">
                Your rest windows match your personal 90-day baseline. Voluntary check-in takes 20 seconds and stays
                invisible to command appraisal systems.
              </p>
            </div>
            <Link
              href="/mobile"
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#65744A] text-[#080B08] font-medium text-xs"
            >
              Open Personnel Field App
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* SECTION 7: PRIVACY BY DESIGN */}
      <section id="privacy" className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-4">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">07 / Privacy by Design</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Built on non-negotiable ethical &amp; institutional boundaries.
            </h2>
            <p className="text-sm sm:text-base text-[#92998B] leading-relaxed">
              Trust is a prerequisite for welfare intelligence. SAKSHAM enforces strict data minimization,
              segregated identity storage, voluntary participation, and deterministic human escalation for safety
              disclosures.
            </p>
            <div className="space-y-2.5 pt-2">
              {[
                "Commanders see aggregate cohort patterns (n ≥ 15), never individual wellness scores.",
                "Wearable / physiological data is strictly optional (P1) — platform works 100% without it.",
                "Explicit urgent safety disclosures route deterministically to human responders immediately.",
              ].map((line) => (
                <div key={line} className="flex items-start gap-2.5 text-sm text-[#F1F2E9]/90">
                  <CheckCircle2 className="w-4 h-4 text-[#B4D477] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 panel-elevated rounded-xl p-6 border border-[rgba(215,107,87,0.28)] space-y-4">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#D76B57]">
              <ShieldAlert className="w-4 h-4" />
              <span>Explicit Architectural Prohibitions</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#F1F2E9]/90">
              {[
                "No clinical or psychiatric diagnoses (PTSD, depression, burnout)",
                "No facial emotion or voice emotion surveillance",
                "No continuous microphone or private-message monitoring",
                "No mandatory wearable participation",
                "No individual commander wellness leaderboards",
                "No autonomous disciplinary, promotion, or pay decisions",
              ].map((item) => (
                <div key={item} className="bg-[#101510] rounded-lg p-3 border border-[rgba(180,195,155,0.12)] flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#D76B57] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: FIELD READINESS */}
      <section className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-[rgba(180,195,155,0.12)]">
        <div className="panel-surface rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B4D477]">08 / Field Readiness</span>
            <h2 className="font-display text-3xl font-semibold">
              Offline-first mobile companion with encrypted local vault.
            </h2>
            <p className="text-sm sm:text-base text-[#92998B] leading-relaxed">
              Designed for forward deployments and low-connectivity sectors. Personnel can submit voluntary wellness
              check-ins, review personal recovery trends, and access 24/7 confidential support resources offline —
              syncing securely once an encrypted channel is restored.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] font-mono text-xs text-[#C2B99B]">
                <WifiOff className="w-3.5 h-3.5 text-[#B4D477]" />
                Offline-First Queue
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] font-mono text-xs text-[#C2B99B]">
                <Lock className="w-3.5 h-3.5 text-[#B4D477]" />
                Encrypted Local Storage
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171E17] border border-[rgba(180,195,155,0.16)] font-mono text-xs text-[#C2B99B]">
                <Sparkles className="w-3.5 h-3.5 text-[#B4D477]" />
                20-Second Check-In
              </span>
            </div>
          </div>
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <Link
              href="/mobile"
              className="inline-flex items-center gap-3 px-6 py-4 rounded-xl bg-[#1D251D] hover:bg-[#253025] border border-[#B4D477]/40 text-[#F1F2E9] transition-all"
            >
              <Smartphone className="w-6 h-6 text-[#B4D477]" />
              <div>
                <div className="font-display text-sm font-semibold">Launch Field Mobile App</div>
                <div className="font-mono text-[10px] text-[#92998B]">Interactive Personnel Companion</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#B4D477]" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 9: FINAL CTA */}
      <section className="reveal-section max-w-7xl mx-auto px-4 sm:px-6 py-24 text-center space-y-6 border-t border-[rgba(180,195,155,0.12)]">
        <div className="flex justify-center">
          <BrandEmblem size={56} animated />
        </div>
        <h2 className="font-display text-3xl sm:text-5xl font-semibold max-w-3xl mx-auto">
          Human-centric intelligence built for institutional trust.
        </h2>
        <p className="text-sm sm:text-base text-[#92998B] max-w-xl mx-auto">
          Explore the full authenticated command workspace with live role switching across all 6 uniformed &amp;
          governance personas, or test the field-ready personnel mobile experience.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#B4D477] hover:bg-[#c5e28d] text-[#080B08] font-display font-semibold text-sm transition-colors"
          >
            Enter Command Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/mobile"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#101510] hover:bg-[#171E17] border border-[rgba(180,195,155,0.24)] text-[#F1F2E9] font-display font-medium text-sm transition-colors"
          >
            Open Personnel Mobile App
          </Link>
        </div>
      </section>

      <footer className="border-t border-[rgba(180,195,155,0.12)] bg-[#080B08] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-[#92998B]">
          <div>SAKSHAM — Personnel Resilience &amp; Welfare Intelligence Platform</div>
          <div>Synthetic Demonstration Environment · Non-Diagnostic Decision Support</div>
        </div>
      </footer>
    </div>
  );
}

