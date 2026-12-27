"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createNeuralTerrainCanvas, type NeuralTerrainController } from "./neuralTerrainCanvas";
import { getPlateTargetWidth, renderSignalPlate } from "./plateRenderer";
import { SIGNAL_RECORDS, TONE_HEX, TONE_LABEL, type SignalRecord } from "./signalData";
import "./spatialLanding.css";

interface SpatialLandingProps {
  fontClasses: string;
}

const HEADLINE_WORDS = ["Seeing", "Past", "the", "Uniform"];
const RULER_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"];
const HIST_HEIGHTS = [22, 30, 38, 44, 52, 60, 68, 76, 86, 94, 100, 92, 84, 78, 70, 62, 56, 48, 44, 38, 34, 30, 26, 22];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function computeSphereMetrics() {
  const ih = typeof window !== "undefined" ? window.innerHeight : 900;
  const iw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const hr = iw <= 380 ? 0.38 : iw <= 640 ? 0.42 : 0.46;
  const wr = iw <= 380 ? 0.48 : iw <= 640 ? 0.52 : 0.58;
  const floor = iw <= 380 ? 108 : iw <= 640 ? 120 : 155;
  const R = Math.max(floor, Math.min(480, ih * hr, iw * wr));
  const cwFactor = iw <= 380 ? 0.44 : iw <= 640 ? 0.46 : 0.47;
  const cw = Math.round(Math.max(72, R * cwFactor));
  const persp = iw <= 380 ? 620 : iw <= 640 ? 760 : iw <= 900 ? 920 : 1150;
  return { R, cw, persp, iw, ih };
}

export function SpatialLanding({ fontClasses }: SpatialLandingProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const orbRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const visorRef = useRef<HTMLDivElement | null>(null);
  const mindRefs = useRef<Array<HTMLDivElement | null>>([]);
  const telemLeftRef = useRef<HTMLDivElement | null>(null);
  const telemRightRef = useRef<HTMLDivElement | null>(null);
  const telemBottomRef = useRef<HTMLDivElement | null>(null);
  const triptychRef = useRef<HTMLDivElement | null>(null);
  const bioRef = useRef<HTMLDivElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);
  const gridBtnRef = useRef<HTMLButtonElement | null>(null);
  const depthTextRef = useRef<HTMLSpanElement | null>(null);
  const depthDotRef = useRef<HTMLSpanElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const litCardRef = useRef<HTMLDivElement | null>(null);
  const needleRef = useRef<SVGLineElement | null>(null);
  const sparkRef = useRef<SVGPathElement | null>(null);

  const [plateUrls, setPlateUrls] = useState<string[]>([]);
  const [loadPct, setLoadPct] = useState(0);
  const [splashOut, setSplashOut] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [litRecord, setLitRecord] = useState<SignalRecord | null>(null);
  const [litSrc, setLitSrc] = useState<string>("");
  const [triptychActive, setTriptychActive] = useState(false);
  const [utcClock, setUtcClock] = useState("03:14 IST");

  const psRef = useRef(0);
  const litOpenRef = useRef(false);
  const menuOpenRef = useRef(false);
  const gridOpenRef = useRef(false);
  const sourceRectRef = useRef<DOMRect | null>(null);

  useEffect(() => {
    litOpenRef.current = !!litRecord;
  }, [litRecord]);
  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);
  useEffect(() => {
    gridOpenRef.current = gridOpen;
  }, [gridOpen]);

  // Live lightweight IST label
  useEffect(() => {
    const tick = () => {
      try {
        const str = new Intl.DateTimeFormat("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Kolkata",
        }).format(new Date());
        setUtcClock(`${str} IST`);
      } catch {
        setUtcClock("LIVE IST");
      }
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Generate 21 procedural dark-room field signal plates locally
  useEffect(() => {
    let cancelled = false;
    const urlsToRevoke: string[] = [];
    const targetW = getPlateTargetWidth();
    const startTime = performance.now();

    const skipTimer = window.setTimeout(() => setShowSkip(true), 1200);
    const hardBackstop = window.setTimeout(() => {
      if (!cancelled) {
        setSplashOut(true);
        setRevealed(true);
      }
    }, 3200);

    (async () => {
      const generated: string[] = new Array(SIGNAL_RECORDS.length).fill("");
      for (let i = 0; i < SIGNAL_RECORDS.length; i++) {
        if (cancelled) break;
        const url = await renderSignalPlate(SIGNAL_RECORDS[i], targetW);
        if (url.startsWith("blob:")) urlsToRevoke.push(url);
        generated[i] = url;
        if (!cancelled) {
          setLoadPct(Math.round(((i + 1) / SIGNAL_RECORDS.length) * 100));
        }
      }
      if (!cancelled) {
        setPlateUrls(generated);
        const elapsed = performance.now() - startTime;
        const wait = Math.max(0, 850 - elapsed);
        window.setTimeout(() => {
          if (!cancelled) {
            setSplashOut(true);
            setRevealed(true);
          }
        }, wait);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(skipTimer);
      window.clearTimeout(hardBackstop);
      urlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const openLightbox = useCallback(
    async (rec: SignalRecord, sourceEl: HTMLElement | null) => {
      const idx = SIGNAL_RECORDS.findIndex((r) => r.id === rec.id);
      sourceRectRef.current = sourceEl ? sourceEl.getBoundingClientRect() : null;
      setLitSrc(plateUrls[idx] || "");
      setLitRecord(rec);

      // Animate FLIP entrance from source card
      requestAnimationFrame(() => {
        const card = litCardRef.current;
        const sr = sourceRectRef.current;
        if (card && sr) {
          const dr = card.getBoundingClientRect();
          const dx = sr.left + sr.width / 2 - (dr.left + dr.width / 2);
          const dy = sr.top + sr.height / 2 - (dr.top + dr.height / 2);
          const sc = clamp(sr.width / Math.max(dr.width, 1), 0.16, 0.92);
          card.style.transition = "none";
          card.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`;
          requestAnimationFrame(() => {
            card.style.transition = "transform 0.42s cubic-bezier(0.22, 0.61, 0.36, 1)";
            card.style.transform = "translate(0px, 0px) scale(1)";
          });
        }
      });

      // Render high-res plate for dossier view
      const hiRes = await renderSignalPlate(rec, 960);
      setLitSrc(hiRes);
    },
    [plateUrls]
  );

  const closeLightbox = useCallback(() => {
    const card = litCardRef.current;
    const sr = sourceRectRef.current;
    if (card && sr) {
      const dr = card.getBoundingClientRect();
      const dx = sr.left + sr.width / 2 - (dr.left + dr.width / 2);
      const dy = sr.top + sr.height / 2 - (dr.top + dr.height / 2);
      const sc = clamp(sr.width / Math.max(dr.width, 1), 0.16, 0.92);
      card.style.transition = "transform 0.28s cubic-bezier(0.22, 0.61, 0.36, 1)";
      card.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`;
      window.setTimeout(() => setLitRecord(null), 240);
    } else {
      setLitRecord(null);
    }
  }, []);

  // Keyboard Escape priority stack: lightbox -> menu -> grid
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (litOpenRef.current) closeLightbox();
      else if (menuOpenRef.current) setMenuOpen(false);
      else if (gridOpenRef.current) setGridOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeLightbox]);

  // Subtle tilt parallax on lightbox (fine pointers only)
  useEffect(() => {
    if (!litRecord) return;
    const isFine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!isFine) return;
    const onMove = (e: PointerEvent) => {
      const card = litCardRef.current;
      if (!card) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      card.style.transition = "transform 0.15s ease-out";
      card.style.transform = `perspective(1200px) rotateY(${nx * 2.5}deg) rotateX(${-ny * 2.5}deg)`;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [litRecord]);

  // Main 4-act Scroll + Sphere Drag + Canvas Orchestrator
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;

    const controller: NeuralTerrainController = createNeuralTerrainCanvas(canvas);
    const reduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isFine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let metrics = computeSphereMetrics();
    let lastW = metrics.iw;
    let lastH = metrics.ih;

    const applyMetrics = () => {
      root.style.setProperty("--cw", `${metrics.cw}px`);
      root.style.setProperty("--persp", `${metrics.persp}px`);
    };
    applyMetrics();

    // Fibonacci coordinates (N = 21)
    const N = SIGNAL_RECORDS.length;
    const GA = Math.PI * (3 - Math.sqrt(5));
    const coords = SIGNAL_RECORDS.map((_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * GA;
      const x = Math.cos(theta) * rad;
      const z = Math.sin(theta) * rad;
      const lat = Math.asin(y) * (180 / Math.PI);
      const lon = Math.atan2(x, z) * (180 / Math.PI);
      return { x, y, z, lat, lon };
    });

    const layoutCards = () => {
      const orb = orbRef.current;
      if (!orb) return;
      const children = orb.querySelectorAll<HTMLElement>(".card");
      children.forEach((el, i) => {
        const c = coords[i];
        if (!c) return;
        el.style.transform = `translate3d(${(c.x * metrics.R).toFixed(2)}px, ${(-c.y * metrics.R).toFixed(2)}px, ${(c.z * metrics.R).toFixed(2)}px) rotateY(${c.lon.toFixed(2)}deg) rotateX(${c.lat.toFixed(2)}deg)`;
      });
    };
    layoutCards();

    const onResize = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      if (Math.abs(nw - lastW) < 20 && Math.abs(nh - lastH) < 20) return;
      lastW = nw;
      lastH = nh;
      metrics = computeSphereMetrics();
      applyMetrics();
      layoutCards();
    };
    window.addEventListener("resize", onResize);

    // Drag-to-rotate state with momentum
    let sx = 0;
    let sy = 0;
    let vx = 0;
    let vy = 0.032; // Gentle resting orbit
    let dragging = false;
    let moved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastPX = 0;
    let lastPY = 0;
    let touchLockedHoriz = false;

    const stageEl = stageRef.current;
    const onPointerDown = (e: PointerEvent) => {
      if (psRef.current >= 0.44 || litOpenRef.current || menuOpenRef.current || gridOpenRef.current) return;
      dragging = true;
      moved = false;
      touchLockedHoriz = e.pointerType !== "touch";
      dragStartX = lastPX = e.clientX;
      dragStartY = lastPY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dxTotal = Math.abs(e.clientX - dragStartX);
      const dyTotal = Math.abs(e.clientY - dragStartY);
      if (e.pointerType === "touch" && !touchLockedHoriz) {
        if (dxTotal > 10 && dxTotal > dyTotal * 1.15) touchLockedHoriz = true;
        else if (dyTotal > 10) {
          dragging = false;
          return;
        }
      }
      const slop = isFine ? 6 : 14;
      if (dxTotal > slop || dyTotal > slop) moved = true;
      const dx = e.clientX - lastPX;
      const dy = e.clientY - lastPY;
      lastPX = e.clientX;
      lastPY = e.clientY;
      vy = dx * 0.13;
      vx = -dy * 0.13;
      sy += vy;
      sx = clamp(sx + vx, -32, 32);
    };
    const onPointerUp = () => {
      dragging = false;
    };

    stageEl?.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);

    // Custom cursor & parallax
    let targetMX = 0;
    let targetMY = 0;
    let curMX = 0;
    let curMY = 0;
    let curX = -100;
    let curY = -100;
    let mouseX = -100;
    let mouseY = -100;

    const onCursorMove = (e: PointerEvent) => {
      if (!isFine) return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      targetMX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMY = (e.clientY / window.innerHeight - 0.5) * 2;
      const dot = dotRef.current;
      if (dot) {
        const target = e.target as HTMLElement | null;
        const interactive = target?.closest("a, button, .card, .grid-tile");
        dot.setAttribute("data-ring", interactive ? "true" : "false");
      }
    };
    window.addEventListener("pointermove", onCursorMove, { passive: true });

    let ps = 0;
    let lastTriptych = false;
    let rafId = 0;

    const tick = () => {
      rafId = requestAnimationFrame(tick);

      const maxScroll = Math.max(1, window.innerHeight * 3.8);
      const p = clamp(window.scrollY / maxScroll, 0, 1);
      ps += (p - ps) * (reduced ? 0.35 : 0.075);
      psRef.current = ps;

      // Smooth pointer parallax + custom cursor lerp
      curMX += (targetMX - curMX) * 0.06;
      curMY += (targetMY - curMY) * 0.06;
      if (isFine && dotRef.current) {
        curX += (mouseX - curX) * 0.2;
        curY += (mouseY - curY) * 0.2;
        dotRef.current.style.left = `${curX}px`;
        dotRef.current.style.top = `${curY}px`;
      }

      // Momentum orbit when not dragging
      if (!dragging && !reduced) {
        vy *= 0.94;
        vx *= 0.94;
        if (Math.abs(vy) < 0.032 && ps < 0.32) vy += (0.032 - vy) * 0.04;
        sy += vy;
        sx = clamp(sx + vx, -32, 32);
      }

      // Feed living Canvas 2D engine
      controller.setState(ps, sx, sy, curMX, curMY);

      // Act 1 -> Act 2: Fibonacci Sphere dolly & optical piercing
      const R = metrics.R;
      const dolly1 = clamp(ps / 0.24, 0, 1) * (R * 0.26);
      const pierce = easeInOutCubic(clamp((ps - 0.24) / 0.22, 0, 1)) * (R * 1.26);
      const camZ = dolly1 + pierce;
      const world = worldRef.current;
      const orb = orbRef.current;
      const headline = headlineRef.current;

      if (world) {
        world.style.transform = `translateZ(${camZ.toFixed(1)}px) rotateY(${sy.toFixed(2)}deg) rotateX(${sx.toFixed(2)}deg)`;
      }
      if (orb) {
        const orbOpacity = clamp(1 - (ps - 0.36) / 0.14, 0, 1);
        orb.style.opacity = orbOpacity.toFixed(3);
      }
      if (headline) {
        const hlScale = 1 + clamp((ps - 0.2) / 0.18, 0, 1) * 0.18;
        const hlOp = clamp(1 - (ps - 0.22) / 0.14, 0, 1);
        headline.style.opacity = hlOp.toFixed(3);
        headline.style.transform = `rotateX(${(-sx).toFixed(2)}deg) rotateY(${(-sy).toFixed(2)}deg) translateZ(${(R * 0.62).toFixed(1)}px) scale(${hlScale.toFixed(3)})`;
      }

      // Update per-card depth wash
      if (orb && ps < 0.5) {
        const radY = (sy * Math.PI) / 180;
        const cards = orb.querySelectorAll<HTMLElement>(".card");
        cards.forEach((el, i) => {
          const c = coords[i];
          if (!c) return;
          const depthZ = c.z * Math.cos(radY) + c.x * Math.sin(radY);
          const wash = clamp((0.35 - depthZ) * 0.42, 0, 0.58);
          el.style.setProperty("--d", wash.toFixed(2));
        });
      }

      // Act 2: Optical Visor HUD (ps: 0.26 -> 0.56)
      if (visorRef.current) {
        const vIn = clamp((ps - 0.24) / 0.1, 0, 1);
        const vOut = clamp(1 - (ps - 0.46) / 0.1, 0, 1);
        const vOp = vIn * vOut;
        visorRef.current.style.opacity = vOp.toFixed(3);
        visorRef.current.style.transform = `scale(${(0.94 + vIn * 0.08).toFixed(3)})`;
      }

      // Act 3: Deep-Mind Narrative Statements
      const bands: Array<[number, number, number]> = [
        [0.4, 0.48, 0.56],
        [0.55, 0.63, 0.71],
        [0.7, 0.77, 0.85],
      ];
      bands.forEach(([start, peak, end], idx) => {
        const el = mindRefs.current[idx];
        if (!el) return;
        let op = 0;
        let sc = 0.86;
        let bl = 6;
        if (ps >= start && ps <= end) {
          if (ps <= peak) {
            const k = (ps - start) / (peak - start);
            op = easeInOutCubic(k);
            sc = 0.86 + k * 0.14;
            bl = (1 - k) * 6;
          } else {
            const k = (ps - peak) / (end - peak);
            op = 1 - easeInOutCubic(k);
            sc = 1 + k * 0.16;
            bl = k * 5;
          }
        }
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)})`;
        el.style.filter = reduced ? "none" : `blur(${bl.toFixed(1)}px)`;
      });

      // Act 3: Flanking Tactical Telemetry Cards
      const tIn = clamp((ps - 0.44) / 0.1, 0, 1);
      const tOut = clamp(1 - (ps - 0.78) / 0.08, 0, 1);
      const tOp = tIn * tOut;
      if (telemLeftRef.current) {
        telemLeftRef.current.style.opacity = tOp.toFixed(3);
        telemLeftRef.current.style.transform = `translateX(${((1 - tIn) * -24).toFixed(1)}px) rotateY(9deg)`;
      }
      if (telemRightRef.current) {
        telemRightRef.current.style.opacity = tOp.toFixed(3);
        telemRightRef.current.style.transform = `translateX(${((1 - tIn) * 24).toFixed(1)}px) rotateY(-9deg)`;
      }
      if (telemBottomRef.current) {
        telemBottomRef.current.style.opacity = tOp.toFixed(3);
      }
      if (needleRef.current && !reduced) {
        const angle = (ps * 420 + (Date.now() % 18000) * 0.02) % 360;
        needleRef.current.setAttribute("transform", `rotate(${angle.toFixed(1)} 28 28)`);
      }
      if (sparkRef.current) {
        const len = 180;
        sparkRef.current.style.strokeDashoffset = String(Math.round(len * (1 - clamp(tIn * 1.15, 0, 1))));
      }

      // Act 4: Triptych Sanctuary
      if (triptychRef.current) {
        const tri = easeInOutCubic(clamp((ps - 0.82) / 0.14, 0, 1));
        triptychRef.current.style.opacity = tri.toFixed(3);
        triptychRef.current.style.transform = `scale(${(0.93 + tri * 0.07).toFixed(3)})`;
      }
      const isTriNow = ps >= 0.85;
      if (isTriNow !== lastTriptych) {
        lastTriptych = isTriNow;
        setTriptychActive(isTriNow);
      }

      // Bio & Cue fade out cleanly past Act 1
      const bioOp = clamp(1 - (ps - 0.14) / 0.1, 0, 1);
      if (bioRef.current) {
        bioRef.current.style.opacity = bioOp.toFixed(3);
        bioRef.current.style.pointerEvents = bioOp > 0.2 ? "auto" : "none";
      }
      if (cueRef.current) {
        cueRef.current.style.opacity = clamp(1 - ps / 0.16, 0, 1).toFixed(3);
      }
      if (gridBtnRef.current) {
        gridBtnRef.current.style.bottom = bioOp < 0.25 ? "calc(var(--pad) + var(--safe-bottom))" : "calc(var(--pad) + 92px + var(--safe-bottom))";
      }

      // Depth & State Meter
      if (depthTextRef.current && depthDotRef.current) {
        const pct = String(Math.round(ps * 100)).padStart(3, "0");
        let label = "PERIMETER";
        let color = "#38b87c";
        if (ps >= 0.82) {
          label = "COHERENT";
          color = "#38b87c";
        } else if (ps >= 0.44) {
          label = "STRAIN ZONE";
          color = "#d94b43";
        } else if (ps >= 0.24) {
          label = "VISOR LOCK";
          color = "#42c9d8";
        }
        depthTextRef.current.textContent = `${pct}% · ${label}`;
        depthDotRef.current.style.background = color;
      }

      // Expose click-suppression flag on stage dataset
      if (stageEl) stageEl.dataset.dragged = moved ? "true" : "false";
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      controller.destroy();
      window.removeEventListener("resize", onResize);
      stageEl?.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointermove", onCursorMove);
    };
  }, []);

  const scrollToProgress = (p: number) => {
    setMenuOpen(false);
    setGridOpen(false);
    const maxScroll = Math.max(0, window.innerHeight * 3.8);
    window.scrollTo({ top: maxScroll * p, behavior: "smooth" });
  };

  return (
    <div
      ref={rootRef}
      className={`saksham-landing ${fontClasses}`}
      data-locked={(!revealed || menuOpen || gridOpen || !!litRecord) ? "true" : "false"}
      data-revealed={revealed ? "true" : "false"}
      data-grid={gridOpen ? "true" : "false"}
    >
      {/* Continuous 480vh Scroll Track */}
      <div id="scrolltrack" aria-hidden="true" />

      {/* Living Multi-Layer Canvas 2D Backdrop */}
      <canvas ref={canvasRef} id="neural-terrain" aria-hidden="true" />

      {/* Radial Vignette */}
      <div className="vig" aria-hidden="true" />

      {/* Act 1: 3D Fibonacci Sphere Stage */}
      <div ref={stageRef} id="stage">
        <div ref={worldRef} id="world">
          <div ref={orbRef} id="orb">
            {SIGNAL_RECORDS.map((rec, i) => (
              <button
                key={rec.id}
                type="button"
                className={`card ${rec.tall ? "tall" : ""}`}
                style={{ ["--tone-color" as string]: TONE_HEX[rec.tone] }}
                aria-label={`${rec.id} ${rec.title} — ${rec.sector}`}
                onClick={(e) => {
                  if (stageRef.current?.dataset.dragged === "true") return;
                  void openLightbox(rec, e.currentTarget);
                }}
              >
                {plateUrls[i] && <img src={plateUrls[i]} alt={rec.title} draggable={false} />}
              </button>
            ))}
          </div>
          <h1 ref={headlineRef} id="headline">
            <span className="inner">
              {HEADLINE_WORDS.map((word, idx) => (
                <React.Fragment key={word}>
                  <span className="word" style={{ ["--i" as string]: idx }}>
                    {word}
                  </span>
                  {idx < HEADLINE_WORDS.length - 1 ? " " : null}
                </React.Fragment>
              ))}
            </span>
          </h1>
        </div>
      </div>

      {/* Act 2: Optical Visor HUD (Ref C) */}
      <div ref={visorRef} id="visor-hud" aria-hidden="true">
        <div className="visor-ruler top">
          {RULER_LETTERS.map((ch) => (
            <span key={ch}>{ch}</span>
          ))}
        </div>
        <div className="visor-ruler left">
          {RULER_LETTERS.slice(0, 7).map((ch) => (
            <span key={ch}>{ch}</span>
          ))}
        </div>
        <svg viewBox="0 0 400 400" className="visor-reticle">
          <circle cx="200" cy="200" r="168" fill="none" stroke="rgba(66,201,216,0.28)" strokeWidth="1" strokeDasharray="6 10" className="orbit-slow" />
          <circle cx="200" cy="200" r="132" fill="none" stroke="rgba(56,184,124,0.34)" strokeWidth="1" strokeDasharray="24 14" className="orbit-rev" />
          <circle cx="200" cy="200" r="92" fill="none" stroke="rgba(217,75,67,0.36)" strokeWidth="1.2" strokeDasharray="3 6" />
          <line x1="200" y1="20" x2="200" y2="52" stroke="rgba(236,234,228,0.28)" strokeWidth="1" />
          <line x1="200" y1="348" x2="200" y2="380" stroke="rgba(236,234,228,0.28)" strokeWidth="1" />
          <line x1="20" y1="200" x2="52" y2="200" stroke="rgba(236,234,228,0.28)" strokeWidth="1" />
          <line x1="348" y1="200" x2="380" y2="200" stroke="rgba(236,234,228,0.28)" strokeWidth="1" />
        </svg>
        <div className="visor-bottom-strip">
          <span>REC 47%</span>
          <span>DRIFT 18%</span>
          <span>LOAD 60%</span>
          <span>LINK 81%</span>
          <span>COH 87%</span>
          <span style={{ color: "var(--dim)" }}>ILLUSTRATIVE</span>
        </div>
      </div>

      {/* Act 3: Deep-Mind Narrative Statements & Ref B Edge Telemetry */}
      <div id="mind-layers" aria-hidden="true">
        <div
          ref={(el) => {
            mindRefs.current[0] = el;
          }}
          className="mind-statement"
        >
          <span className="tag" style={{ color: "var(--sig-watch)" }}>01 · Observation</span>
          <h2>Fatigue leaves a quiet trace long before a word is spoken.</h2>
        </div>
        <div
          ref={(el) => {
            mindRefs.current[1] = el;
          }}
          className="mind-statement"
        >
          <span className="tag" style={{ color: "var(--sig-alert)" }}>02 · Strain Pattern</span>
          <h2>Early signal always beats late intervention.</h2>
        </div>
        <div
          ref={(el) => {
            mindRefs.current[2] = el;
          }}
          className="mind-statement"
        >
          <span className="tag" style={{ color: "var(--sig-calm)" }}>03 · Human Protocol</span>
          <h2>Metrics illuminate risk. People carry the care.</h2>
        </div>

        {/* Left Ref B Telemetry Card */}
        <div ref={telemLeftRef} className="telem-card telem-left">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--ink)" }}>
            <span>READINESS · ILLUS.</span>
            <span style={{ color: "var(--sig-calm)" }}>NOMINAL</span>
          </div>
          <div className="seg-meter">
            {Array.from({ length: 14 }).map((_, i) => (
              <span
                key={i}
                className="seg-cell"
                style={{
                  background:
                    i < 9
                      ? "rgba(56,184,124,0.72)"
                      : i < 12
                        ? "rgba(232,139,58,0.68)"
                        : undefined,
                }}
              />
            ))}
          </div>
          <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", color: "var(--dim)" }}>
            <span>NIGHT WATCH</span>
            <span style={{ color: "var(--sig-watch)" }}>WARN</span>
          </div>
          <div style={{ marginTop: 4, display: "flex", justifyContent: "space-between", color: "var(--dim)" }}>
            <span>CONSENT GATE</span>
            <span style={{ color: "var(--sig-calm)" }}>ACTIVE</span>
          </div>
        </div>

        {/* Right Ref B Telemetry Card */}
        <div ref={telemRightRef} className="telem-card telem-right">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ color: "var(--ink)" }}>BASELINE · ILLUS.</div>
              <svg viewBox="0 0 130 38" width="130" height="38" style={{ marginTop: 6 }}>
                <path
                  ref={sparkRef}
                  d="M0 28 L18 24 L36 26 L54 14 L72 19 L90 10 L108 16 L130 8"
                  fill="none"
                  stroke="#38b87c"
                  strokeWidth="1.6"
                  strokeDasharray="180"
                  strokeDashoffset="180"
                />
              </svg>
            </div>
            <svg viewBox="0 0 56 56" width="56" height="56">
              <circle cx="28" cy="28" r="24" fill="none" stroke="rgba(236,234,228,0.18)" strokeWidth="1" />
              <text x="28" y="9" textAnchor="middle" fill="#7f8b96" fontSize="6">N</text>
              <text x="49" y="30" textAnchor="middle" fill="#7f8b96" fontSize="6">E</text>
              <text x="28" y="51" textAnchor="middle" fill="#7f8b96" fontSize="6">S</text>
              <text x="7" y="30" textAnchor="middle" fill="#7f8b96" fontSize="6">W</text>
              <line ref={needleRef} x1="28" y1="28" x2="28" y2="10" stroke="#e88b3a" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="28" cy="28" r="2" fill="#eceae4" />
            </svg>
          </div>
          <div style={{ marginTop: 8, color: "var(--dim)", fontSize: 9 }}>CIRCADIAN DRIFT · {utcClock}</div>
        </div>

        {/* Bottom Ref B Thermal Strain Histogram + Reserve Cell Meter */}
        <div ref={telemBottomRef} className="telem-card telem-bottom">
          <div className="hist-bars">
            {HIST_HEIGHTS.map((pct, i) => (
              <span key={i} className="hist-col" style={{ height: `${pct}%` }} />
            ))}
          </div>
          <div className="reserve-cells" aria-label="Illustrative neural reserve meter">
            {Array.from({ length: 7 }).map((_, i) => (
              <span key={i} className={`reserve-cell ${i < 5 ? "lit" : ""}`} />
            ))}
          </div>
        </div>
      </div>

      {/* Act 4: Spatial Triptych Command Sanctuary (Ref C) */}
      <div
        ref={triptychRef}
        id="triptych-threshold"
        data-active={triptychActive ? "true" : "false"}
      >
        <div className="triptych-shell">
          {/* Left Wing */}
          <div className="triptych-wing left">
            <div style={{ color: "var(--sig-optic)", marginBottom: 14, letterSpacing: "0.12em" }}>
              READINESS OVERVIEW · ILLUSTRATIVE
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center" }}>
              {[
                { label: "Recovery", pct: 78, color: "#38b87c" },
                { label: "Drift", pct: 24, color: "#e88b3a" },
                { label: "Coherence", pct: 86, color: "#42c9d8" },
              ].map((g) => {
                const dash = 113;
                return (
                  <div key={g.label}>
                    <svg viewBox="0 0 44 44" width="44" height="44" style={{ margin: "0 auto" }}>
                      <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(236,234,228,0.1)" strokeWidth="3" />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke={g.color}
                        strokeWidth="3"
                        strokeDasharray={dash}
                        strokeDashoffset={dash * (1 - g.pct / 100)}
                        transform="rotate(-90 22 22)"
                      />
                    </svg>
                    <div style={{ marginTop: 4, color: "var(--ink)" }}>{g.pct}%</div>
                    <div style={{ fontSize: 8, color: "var(--dim)" }}>{g.label}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 8px", background: "rgba(255,255,255,0.03)", border: "1px solid var(--glass-border)" }}>
                <span>Coy B</span>
                <span style={{ color: "var(--sig-calm)" }}>Active</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 8px", background: "rgba(255,255,255,0.03)", border: "1px solid var(--glass-border)" }}>
                <span>Night Watch</span>
                <span style={{ color: "var(--sig-watch)" }}>Monitor</span>
              </div>
            </div>
          </div>

          {/* Center Sanctuary Panel */}
          <div className="triptych-center">
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "4px 12px",
                border: "1px solid var(--glass-border)",
                fontFamily: 'var(--font-mono), "IBM Plex Mono", monospace',
                fontSize: 10,
                letterSpacing: "0.12em",
                color: "var(--ink-soft)",
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: 999, background: "var(--sig-calm)" }} />
              SYSTEM READY · SYNTHETIC EXHIBITION PREVIEW
            </div>
            <h2>Enter the Welfare Workspace</h2>
            <p style={{ maxWidth: "44ch", fontSize: 14, lineHeight: 1.6, color: "var(--ink-soft)", margin: 0 }}>
              Authorized personnel review early signals, confidential check-ins, and structured support cases via
              revocable HttpOnly sessions.
            </p>
            <Link href="/login" className="triptych-cta">
              Authorized Sign-In
            </Link>
            <div style={{ display: "flex", gap: 18, fontSize: 12, color: "var(--dim)", marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setGridOpen(true)}
                style={{ background: "none", border: "none", color: "var(--ink-soft)", cursor: "pointer", textDecoration: "underline" }}
              >
                Browse 21 Signal Notes
              </button>
              <button
                type="button"
                onClick={() => scrollToProgress(0)}
                style={{ background: "none", border: "none", color: "var(--dim)", cursor: "pointer", textDecoration: "underline" }}
              >
                Return to Surface
              </button>
            </div>
          </div>

          {/* Right Wing */}
          <div className="triptych-wing right">
            <div style={{ color: "var(--sig-optic)", marginBottom: 12, letterSpacing: "0.12em" }}>
              CARE PROTOCOL · ILLUSTRATIVE
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 14, textAlign: "center" }}>
              <div style={{ padding: "8px 4px", border: "1px solid var(--glass-border)" }}>
                <div style={{ fontSize: 16, color: "var(--ink)" }}>21</div>
                <div style={{ fontSize: 8, color: "var(--dim)" }}>Signals</div>
              </div>
              <div style={{ padding: "8px 4px", border: "1px solid var(--glass-border)" }}>
                <div style={{ fontSize: 16, color: "var(--sig-watch)" }}>03</div>
                <div style={{ fontSize: 8, color: "var(--dim)" }}>Tiers</div>
              </div>
              <div style={{ padding: "8px 4px", border: "1px solid var(--glass-border)" }}>
                <div style={{ fontSize: 16, color: "var(--sig-calm)" }}>01</div>
                <div style={{ fontSize: 8, color: "var(--dim)" }}>Human Lead</div>
              </div>
            </div>
            {[
              { label: "Session Security", pct: 92 },
              { label: "Role Scope", pct: 88 },
              { label: "Privacy Lock", pct: 96 },
            ].map((row) => (
              <div key={row.label} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, marginBottom: 3 }}>
                  <span>{row.label}</span>
                  <span>{row.pct}%</span>
                </div>
                <div style={{ height: 4, background: "rgba(236,234,228,0.1)" }}>
                  <div style={{ height: "100%", width: `${row.pct}%`, background: "var(--sig-calm)" }} />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              style={{
                width: "100%",
                marginTop: 6,
                padding: "7px 10px",
                background: "transparent",
                border: "1px solid var(--line)",
                color: "var(--ink)",
                fontSize: 9,
                letterSpacing: "0.1em",
                cursor: "pointer",
              }}
            >
              VIEW DOSSIER ARCHIVE
            </button>
          </div>

          {/* Bottom 24h Circadian Timeline Strip (Desktop) */}
          <div className="triptych-timeline">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span>SAMPLE 24H CIRCADIAN &amp; LOAD BAND · ILLUSTRATIVE</span>
              <span>00:00 — 24:00 IST</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 3fr 1.5fr 2fr 3.5fr", gap: 3, height: 10 }}>
              <span style={{ background: "rgba(232,139,58,0.6)" }} title="Watch" />
              <span style={{ background: "rgba(66,201,216,0.45)" }} title="Rest" />
              <span style={{ background: "rgba(217,75,67,0.68)" }} title="Peak Strain" />
              <span style={{ background: "rgba(236,234,228,0.35)" }} title="Check-In" />
              <span style={{ background: "rgba(56,184,124,0.68)" }} title="Recovery" />
            </div>
          </div>
        </div>
      </div>

      {/* Persistent Chrome */}
      <header className="chrome">
        <button
          type="button"
          className="wordmark"
          onClick={() => scrollToProgress(0)}
          aria-label="Return to top"
        >
          SAK<em>SHAM</em>
        </button>
        <div className="header-actions">
          <Link href="/login" className="signin-pill">
            <span className="sdot" aria-hidden="true" />
            Sign In
          </Link>
          <button
            id="menuBtn"
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div ref={bioRef} className="bio chrome">
        <svg viewBox="0 0 48 48" width="48" height="48" style={{ flexShrink: 0 }} aria-hidden="true">
          <rect x="1" y="1" width="46" height="46" fill="rgba(12,17,23,0.72)" stroke="rgba(236,234,228,0.18)" />
          <path d="M9 32 C16 20, 23 16, 31 21 C35 23, 37 19, 40 15" fill="none" stroke="#38b87c" strokeWidth="1.5" />
          <path d="M9 24 C16 14, 24 10, 32 15" fill="none" stroke="#42c9d8" strokeWidth="1.1" strokeOpacity="0.65" />
          <circle cx="31" cy="21" r="2.2" fill="#e88b3a" />
        </svg>
        <div>
          <h3>Welfare Intelligence</h3>
          <p>
            Synthetic exhibition archive mapping fatigue, vigilance, and recovery signals. Credentials verified
            server-side.
          </p>
        </div>
      </div>

      <button
        ref={gridBtnRef}
        type="button"
        className="gridbtn chrome"
        aria-label={gridOpen ? "Close signal archive grid" : "Open signal archive grid"}
        onClick={() => setGridOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
        <span />
      </button>

      <div ref={cueRef} className="cue chrome">
        Scroll to enter · Drag to rotate
      </div>

      <div className="colophon chrome">SYNTHETIC EXHIBITION · {utcClock}</div>

      <div className="depth-meter chrome">
        <span
          ref={depthDotRef}
          style={{ width: 6, height: 6, borderRadius: 999, background: "#38b87c", display: "inline-block" }}
        />
        <span ref={depthTextRef}>000% · PERIMETER</span>
      </div>

      {/* Flat Grid Archive (#grid) */}
      <div id="grid" aria-hidden={!gridOpen}>
        <div className="grid-inner">
          {SIGNAL_RECORDS.map((rec, i) => (
            <button
              key={rec.id}
              type="button"
              className="grid-tile"
              style={{ ["--tone-color" as string]: TONE_HEX[rec.tone] }}
              onClick={(e) => void openLightbox(rec, e.currentTarget)}
            >
              {plateUrls[i] && <img src={plateUrls[i]} alt={rec.title} />}
              <figcaption>
                <div className="gt-title">{rec.title}</div>
                <div className="gt-meta">
                  {rec.id} · {TONE_LABEL[rec.tone]} · {rec.sector}
                </div>
              </figcaption>
            </button>
          ))}
        </div>
      </div>

      {/* Full-Screen Curtain Menu (#menu) */}
      <nav id="menu" data-open={menuOpen ? "true" : "false"} aria-hidden={!menuOpen}>
        <div className="menu-links">
          <button type="button" className="menu-link" onClick={() => { setMenuOpen(false); setGridOpen(true); }}>
            Signal Archive
          </button>
          <button type="button" className="menu-link" onClick={() => scrollToProgress(0.58)}>
            Visor &amp; Cortex
          </button>
          <button type="button" className="menu-link" onClick={() => scrollToProgress(1)}>
            Command Sanctuary
          </button>
          <Link href="/login" className="menu-link" onClick={() => setMenuOpen(false)}>
            Authorized Sign-In
          </Link>
          <button type="button" className="menu-link" onClick={() => scrollToProgress(0)}>
            Surface View
          </button>
        </div>
        <div
          style={{
            fontFamily: 'var(--font-mono), "IBM Plex Mono", monospace',
            fontSize: 10,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "var(--dim)",
          }}
        >
          Exhibition Environment · Revocable HttpOnly Sessions · Privacy-First Welfare
        </div>
      </nav>

      {/* FLIP Dossier Lightbox (#lit) */}
      <div
        id="lit"
        data-open={litRecord ? "true" : "false"}
        aria-hidden={!litRecord}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeLightbox();
        }}
      >
        {litRecord && (
          <div ref={litCardRef} className="lit-card">
            <button
              type="button"
              className="lit-close"
              aria-label="Close dossier"
              onClick={closeLightbox}
            >
              ×
            </button>
            {litSrc && <img src={litSrc} alt={litRecord.title} className="lit-img" />}
            <div className="lit-meta">
              <div>
                <h3>{litRecord.title}</h3>
                <div
                  style={{
                    fontFamily: 'var(--font-mono), "IBM Plex Mono", monospace',
                    fontSize: 10,
                    color: "var(--dim)",
                    marginBottom: 10,
                  }}
                >
                  {litRecord.sector} · {litRecord.id}
                </div>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "3px 9px",
                    border: `1px solid ${TONE_HEX[litRecord.tone]}`,
                    color: TONE_HEX[litRecord.tone],
                    fontFamily: 'var(--font-mono), "IBM Plex Mono", monospace',
                    fontSize: 9.5,
                    letterSpacing: "0.1em",
                  }}
                >
                  {TONE_LABEL[litRecord.tone]} · ILLUSTRATIVE
                </span>
              </div>
              <p>{litRecord.note}</p>
            </div>
          </div>
        )}
      </div>

      {/* Fast Splash Preloader */}
      <div id="splash" className={splashOut ? "out" : ""} aria-hidden={splashOut}>
        <div className="splash-word">
          SAK<em>SHAM</em>
        </div>
        <div className="splash-bar">
          <div className="splash-fill" style={{ width: `${loadPct}%` }} />
        </div>
        <div
          style={{
            fontFamily: 'var(--font-mono), "IBM Plex Mono", monospace',
            fontSize: 10,
            letterSpacing: "0.18em",
            color: "var(--dim)",
          }}
        >
          INITIALISING SIGNAL FIELD · 2026
        </div>
        {showSkip && !splashOut && (
          <button
            type="button"
            className="splash-skip"
            onClick={() => {
              setSplashOut(true);
              setRevealed(true);
            }}
          >
            Skip
          </button>
        )}
      </div>

      {/* Difference-blended custom cursor (fine pointers only) */}
      <div ref={dotRef} id="dot" aria-hidden="true" />
    </div>
  );
}
