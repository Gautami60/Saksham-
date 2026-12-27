export interface NeuralTerrainController {
  setState: (ps: number, sx: number, sy: number, px: number, py: number) => void;
  destroy: () => void;
}

interface Node3D {
  x: number;
  y: number;
  z: number;
  phase: number;
  blink: number;
}

interface Edge {
  a: number;
  b: number;
}

interface Pulse {
  edge: number;
  t: number;
  speed: number;
  kind: "calm" | "watch" | "alert";
  forward: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r}, ${g}, ${bl})`;
}

const COLORS = {
  calm: "#38b87c",
  optic: "#42c9d8",
  watch: "#e88b3a",
  alert: "#d94b43",
};

export function createNeuralTerrainCanvas(canvas: HTMLCanvasElement): NeuralTerrainController {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { setState: () => {}, destroy: () => {} };
  }

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isMobile = typeof window !== "undefined" && window.innerWidth <= 768;
  const nodeCount = isMobile ? 140 : 300;
  const pulseCount = isMobile ? 34 : 58;

  let ps = 0;
  let sx = 0;
  let sy = 0;
  let px = 0;
  let py = 0;
  let w = 1280;
  let h = 720;
  let dpr = 1;
  let rafId = 0;
  let disposed = false;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // Build nodes: halo around sphere + forward branching synaptic tunnel
  const nodes: Node3D[] = [];
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < nodeCount; i++) {
    const inTunnel = i >= Math.floor(nodeCount * 0.34);
    if (!inTunnel) {
      // Halo framing outer sphere
      const side = i % 2 === 0 ? -1 : 1;
      const angle = rand() * Math.PI * 2;
      const radius = 260 + rand() * 480;
      nodes.push({
        x: Math.cos(angle) * radius * 1.15 + side * 60,
        y: Math.sin(angle) * radius * 0.72,
        z: -240 + rand() * 1300,
        phase: rand() * Math.PI * 2,
        blink: 0,
      });
    } else {
      // Organic curving cortical tunnel
      const u = (i - nodeCount * 0.34) / (nodeCount * 0.66);
      const z = 780 + u * 3400;
      const angle = rand() * Math.PI * 2;
      const rad = 160 + Math.pow(rand(), 0.72) * 620;
      const curveX = Math.sin(u * Math.PI * 1.8) * 140;
      const curveY = Math.cos(u * Math.PI * 1.4) * 90;
      nodes.push({
        x: curveX + Math.cos(angle) * rad,
        y: curveY + Math.sin(angle) * rad * 0.78,
        z,
        phase: rand() * Math.PI * 2,
        blink: 0,
      });
    }
  }

  // Connect nearby nodes into sparse axon edges
  const edges: Edge[] = [];
  for (let i = 0; i < nodes.length; i++) {
    let added = 0;
    for (let j = i + 1; j < nodes.length && added < 3; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dz = nodes[i].z - nodes[j].z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 60 && dist < 340) {
        edges.push({ a: i, b: j });
        added++;
      }
    }
  }

  const pickKind = (progress: number): "calm" | "watch" | "alert" => {
    const r = rand();
    if (progress < 0.32) {
      return r < 0.55 ? "calm" : r < 0.85 ? "watch" : "alert";
    }
    if (progress < 0.66) {
      return r < 0.22 ? "calm" : r < 0.60 ? "watch" : "alert";
    }
    return r < 0.85 ? "calm" : r < 0.97 ? "watch" : "alert";
  };

  const pulses: Pulse[] = [];
  if (edges.length > 0) {
    for (let i = 0; i < pulseCount; i++) {
      pulses.push({
        edge: Math.floor(rand() * edges.length),
        t: rand(),
        speed: 0.004 + rand() * 0.007,
        kind: pickKind(0),
        forward: rand() > 0.5,
      });
    }
  }

  let time = 0;

  // Misty alpine ridge layers (Ref B)
  const drawRidges = (alpha: number, sinkPx: number) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const layers = [
      { yBase: 0.72, amp: 0.08, freq: 0.0032, color: "rgba(18, 34, 48, 0.72)", shift: -12 },
      { yBase: 0.78, amp: 0.065, freq: 0.0044, color: "rgba(12, 23, 33, 0.84)", shift: 18 },
      { yBase: 0.85, amp: 0.048, freq: 0.0056, color: "rgba(7, 13, 19, 0.94)", shift: -6 },
    ];
    for (let l = 0; l < layers.length; l++) {
      const ly = layers[l];
      const spreadX = ps * (l === 0 ? -90 : l === 1 ? 110 : -50);
      ctx.beginPath();
      ctx.moveTo(-40, h + 20);
      for (let x = -40; x <= w + 40; x += 24) {
        const ridge =
          Math.sin((x + spreadX) * ly.freq + l * 1.9 + time * 0.06) * h * ly.amp +
          Math.cos((x + ly.shift) * ly.freq * 2.1 + l) * h * ly.amp * 0.42;
        ctx.lineTo(x, h * ly.yBase + sinkPx * (1 + l * 0.25) - ridge);
      }
      ctx.lineTo(w + 40, h + 20);
      ctx.closePath();
      ctx.fillStyle = ly.color;
      ctx.fill();

      // Faint crest highlight line
      ctx.strokeStyle = "rgba(148, 192, 210, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  };

  // Perspective contour sector grid (Ref C)
  const drawSectorGrid = (alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const horizonY = h * 0.48 + py * 12;
    const vanishX = w * 0.5 + px * 28;
    ctx.strokeStyle = "rgba(160, 200, 220, 0.09)";
    ctx.lineWidth = 1;

    // Radial perspective lines
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 26, horizonY + 12);
      ctx.lineTo(vanishX + i * 190, h + 40);
      ctx.stroke();
    }
    // Horizontal depth lines
    for (let r = 0; r < 11; r++) {
      const k = Math.pow(r / 10, 1.85);
      const y = horizonY + 16 + k * (h * 0.58);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Muted outlined sector polygons (emerald / amber)
    const drawPoly = (pts: Array<[number, number]>, color: string) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    };
    drawPoly(
      [
        [w * 0.22, h * 0.66],
        [w * 0.34, h * 0.61],
        [w * 0.39, h * 0.72],
        [w * 0.26, h * 0.78],
      ],
      "rgba(56, 184, 124, 0.28)"
    );
    drawPoly(
      [
        [w * 0.64, h * 0.63],
        [w * 0.77, h * 0.66],
        [w * 0.74, h * 0.78],
        [w * 0.61, h * 0.74],
      ],
      "rgba(232, 139, 58, 0.26)"
    );
    ctx.restore();
  };

  // Central X-Ray Cortical Wireframe Hero (Ref B emerald vapor core)
  const drawXRayCortex = (alpha: number, scaleFactor: number) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(w * 0.5 + px * 16, h * 0.5 + py * 12);
    ctx.scale(scaleFactor, scaleFactor);
    ctx.globalAlpha = alpha;

    const baseR = Math.min(w, h) * 0.24;

    // Soft emerald vapor cloud
    const vapor = ctx.createRadialGradient(0, 0, baseR * 0.12, 0, 0, baseR * 1.45);
    vapor.addColorStop(0, "rgba(56, 184, 124, 0.26)");
    vapor.addColorStop(0.5, "rgba(66, 201, 216, 0.09)");
    vapor.addColorStop(1, "transparent");
    ctx.fillStyle = vapor;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Dual-lobe rotating wireframe ellipses
    const rot = time * 0.25 + sy * 0.008;
    for (const side of [-1, 1]) {
      const lobeX = side * baseR * 0.34;
      for (let m = 0; m < 6; m++) {
        const tilt = rot + m * 0.52;
        const rx = Math.abs(Math.cos(tilt)) * baseR * 0.42 + baseR * 0.12;
        ctx.beginPath();
        ctx.ellipse(lobeX, 0, rx, baseR * 0.62, side * 0.12, 0, Math.PI * 2);
        ctx.strokeStyle = m % 2 === 0 ? "rgba(56, 184, 124, 0.34)" : "rgba(66, 201, 216, 0.2)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Subtle latitude sulci arcs
      for (let l = -2; l <= 2; l++) {
        ctx.beginPath();
        ctx.ellipse(lobeX, l * baseR * 0.2, baseR * (0.42 - Math.abs(l) * 0.06), baseR * 0.08, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 184, 124, 0.2)";
        ctx.stroke();
      }
    }

    // Precision hairline leader callout lines
    ctx.strokeStyle = "rgba(236, 234, 228, 0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-baseR * 0.85, -baseR * 0.28);
    ctx.lineTo(-baseR * 1.25, -baseR * 0.44);
    ctx.lineTo(-baseR * 1.55, -baseR * 0.44);
    ctx.moveTo(baseR * 0.85, baseR * 0.24);
    ctx.lineTo(baseR * 1.22, baseR * 0.42);
    ctx.lineTo(baseR * 1.52, baseR * 0.42);
    ctx.stroke();

    ctx.restore();
  };

  const render = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(render);
    if (document.hidden) return;

    if (!prefersReduced) {
      time += 0.016;
    }

    // Layer 1: Continuous morphing atmospheric sky base (never raw #000)
    const centerColor =
      ps < 0.5
        ? lerpColor([19, 34, 50], [24, 28, 38], ps / 0.5)
        : lerpColor([24, 28, 38], [12, 36, 33], (ps - 0.5) / 0.5);
    const midColor =
      ps < 0.5
        ? lerpColor([9, 18, 27], [15, 16, 22], ps / 0.5)
        : lerpColor([15, 16, 22], [7, 21, 27], (ps - 0.5) / 0.5);

    const sky = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    sky.addColorStop(0, centerColor);
    sky.addColorStop(0.56, midColor);
    sky.addColorStop(1, "#05080d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle localized strain halo around ps = 0.5
    const strainHaloAlpha = clamp(1 - Math.abs(ps - 0.52) / 0.24, 0, 1) * 0.42;
    if (strainHaloAlpha > 0.01) {
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.min(w, h) * 0.48);
      halo.addColorStop(0, `rgba(217, 75, 67, ${strainHaloAlpha * 0.22})`);
      halo.addColorStop(1, "transparent");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
    }

    // Misty ridges fade and sink below viewport after ps = 0.36
    const ridgeAlpha = clamp(1 - (ps - 0.22) / 0.28, 0, 1) * 0.92;
    const ridgeSink = Math.max(0, (ps - 0.18) * 340);
    drawRidges(ridgeAlpha, ridgeSink);

    // Perspective sector contour grid across ps = 0.12 -> 0.58
    const gridFadeIn = clamp((ps - 0.12) / 0.14, 0, 1);
    const gridFadeOut = clamp(1 - (ps - 0.48) / 0.18, 0, 1);
    drawSectorGrid(gridFadeIn * gridFadeOut * 0.9);

    // Layer 3: Project 3D cortical tunnel nodes
    const camZ = ps * 3150;
    const fov = 720;
    const proj: Array<{ x: number; y: number; s: number; a: number; z: number } | null> = new Array(nodes.length);

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const dz = n.z - camZ + 480;
      if (dz < 60 || dz > 2600) {
        proj[i] = null;
        continue;
      }
      const scale = fov / dz;
      const rx = n.x + px * 22 + Math.sin(sy * 0.015) * 40;
      const ry = n.y + py * 18 + Math.sin(sx * 0.015) * 28;
      proj[i] = {
        x: w * 0.5 + rx * scale,
        y: h * 0.5 + ry * scale,
        s: scale,
        a: clamp(1 - dz / 2600, 0, 1) * clamp((dz - 60) / 180, 0, 1),
        z: dz,
      };
      if (n.blink > 0) n.blink = Math.max(0, n.blink - 0.03);
    }

    // Axon edges
    ctx.lineWidth = 0.8;
    for (let i = 0; i < edges.length; i++) {
      const pa = proj[edges[i].a];
      const pb = proj[edges[i].b];
      if (!pa || !pb) continue;
      const alpha = Math.min(pa.a, pb.a) * 0.16;
      if (alpha < 0.015) continue;
      ctx.strokeStyle = `rgba(170, 210, 200, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    // Active synaptic pulses
    if (!prefersReduced) {
      for (let i = 0; i < pulses.length; i++) {
        const pulse = pulses[i];
        const cadence = ps > 0.32 && ps < 0.66 ? 1.55 : ps >= 0.66 ? 0.65 : 0.9;
        pulse.t += pulse.speed * cadence;
        if (pulse.t >= 1) {
          const destIdx = pulse.forward ? edges[pulse.edge].b : edges[pulse.edge].a;
          nodes[destIdx].blink = 1;
          pulse.t = 0;
          pulse.edge = Math.floor(rand() * edges.length);
          pulse.kind = pickKind(ps);
          pulse.forward = rand() > 0.5;
        }
        const edge = edges[pulse.edge];
        const pa = proj[pulse.forward ? edge.a : edge.b];
        const pb = proj[pulse.forward ? edge.b : edge.a];
        if (!pa || !pb) continue;

        const x = lerp(pa.x, pb.x, pulse.t);
        const y = lerp(pa.y, pb.y, pulse.t);
        const tailT = Math.max(0, pulse.t - 0.18);
        const tx = lerp(pa.x, pb.x, tailT);
        const ty = lerp(pa.y, pb.y, tailT);

        const col = pulse.kind === "calm" ? COLORS.calm : pulse.kind === "watch" ? COLORS.watch : COLORS.alert;
        const alpha = Math.min(pa.a, pb.a) * 0.85;
        ctx.strokeStyle = col;
        ctx.globalAlpha = alpha * 0.65;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.4, 2.2 * lerp(pa.s, pb.s, pulse.t)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Nodes / somas
    for (let i = 0; i < nodes.length; i++) {
      const pNode = proj[i];
      if (!pNode) continue;
      const breathe = 0.72 + Math.sin(time * 1.4 + nodes[i].phase) * 0.28;
      const r = Math.max(1, 1.7 * pNode.s) + nodes[i].blink * 2.4;
      ctx.fillStyle =
        nodes[i].blink > 0.2
          ? ps > 0.68
            ? "rgba(56, 184, 124, 0.9)"
            : ps > 0.34
              ? "rgba(232, 139, 58, 0.9)"
              : "rgba(66, 201, 216, 0.85)"
          : `rgba(180, 210, 205, ${pNode.a * 0.42 * breathe})`;
      ctx.beginPath();
      ctx.arc(pNode.x, pNode.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 4: Central X-Ray Cortical Wireframe Hero peaking ps: 0.44 -> 0.78
    const cortexIn = clamp((ps - 0.38) / 0.14, 0, 1);
    const cortexOut = clamp(1 - (ps - 0.78) / 0.14, 0, 1);
    const cortexScale = 0.82 + clamp((ps - 0.38) / 0.46, 0, 1) * 0.44;
    drawXRayCortex(cortexIn * cortexOut * 0.92, cortexScale);
  };

  rafId = requestAnimationFrame(render);

  return {
    setState(nextPs, nextSx, nextSy, nextPx, nextPy) {
      ps = nextPs;
      sx = nextSx;
      sy = nextSy;
      px = nextPx;
      py = nextPy;
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    },
  };
}
