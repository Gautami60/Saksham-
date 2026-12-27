import { TONE_HEX, type SignalRecord } from "./signalData";

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getPlateTargetWidth(): number {
  if (typeof window === "undefined") return 520;
  const w = window.innerWidth;
  if (w <= 380) return 420;
  if (w <= 640) return 520;
  if (w <= 1024) return 640;
  return 760;
}

function drawVisual(
  ctx: CanvasRenderingContext2D,
  rec: SignalRecord,
  w: number,
  h: number,
  accent: string,
  rand: () => number
) {
  const cx = w * 0.5;
  const cy = h * 0.53;
  const soft = "rgba(236, 234, 228, 0.24)";
  const faint = "rgba(236, 234, 228, 0.08)";

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  switch (rec.visual) {
    case "topography-pulse": {
      for (let r = 0; r < 8; r++) {
        ctx.beginPath();
        const baseY = h * (0.28 + r * 0.075);
        for (let x = w * 0.08; x <= w * 0.92; x += 6) {
          const nx = (x - cx) / (w * 0.28);
          const ridge = Math.exp(-nx * nx) * (28 + r * 4) + Math.sin(x * 0.03 + r) * 6;
          const y = baseY - ridge;
          if (x === w * 0.08) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = r === 3 ? accent : hexToRgba("#eceae4", 0.14 + r * 0.02);
        ctx.lineWidth = r === 3 ? 2 : 1;
        ctx.stroke();
      }
      break;
    }
    case "circadian-arc": {
      const radius = Math.min(w, h) * 0.3;
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a0 = -Math.PI * 0.7 + i * 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (0.62 + i * 0.18), a0, a0 + 1.25);
        ctx.strokeStyle = i === 1 ? accent : soft;
        ctx.lineWidth = i === 1 ? 3.5 : 1.5;
        ctx.stroke();
      }
      break;
    }
    case "waveform-gap": {
      ctx.strokeStyle = soft;
      ctx.lineWidth = 1.6;
      for (let row = 0; row < 3; row++) {
        const y0 = cy + (row - 1) * h * 0.11;
        ctx.beginPath();
        for (let x = w * 0.1; x <= w * 0.9; x += 4) {
          const gap = x > w * 0.44 && x < w * 0.57 && row === 1;
          if (gap) {
            ctx.moveTo(x, y0);
            continue;
          }
          const amp = (row === 1 ? 18 : 8) * Math.sin(x * 0.055 + row) * (0.6 + rand() * 0.5);
          ctx.lineTo(x, y0 + amp);
        }
        ctx.strokeStyle = row === 1 ? accent : faint;
        ctx.stroke();
      }
      break;
    }
    case "signal-noise": {
      const cols = 42;
      for (let i = 0; i < cols; i++) {
        const x = w * 0.1 + (i / (cols - 1)) * w * 0.8;
        const barH = (0.1 + rand() * 0.78) * h * 0.44;
        ctx.strokeStyle = rand() > 0.78 ? accent : hexToRgba("#eceae4", 0.18 + rand() * 0.22);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, cy - barH * 0.5);
        ctx.lineTo(x, cy + barH * 0.5);
        ctx.stroke();
      }
      break;
    }
    case "horizon-split": {
      const grad = ctx.createLinearGradient(0, cy - h * 0.25, 0, cy + h * 0.25);
      grad.addColorStop(0, hexToRgba(accent, 0.24));
      grad.addColorStop(0.5, "rgba(236,234,228,0.03)");
      grad.addColorStop(1, "rgba(5,8,13,0.4)");
      ctx.fillStyle = grad;
      ctx.fillRect(w * 0.08, h * 0.22, w * 0.84, h * 0.58);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, cy);
      ctx.lineTo(w * 0.92, cy);
      ctx.stroke();
      ctx.strokeStyle = soft;
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.14, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case "terrain-slope": {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.08, h * (0.34 + i * 0.075));
        ctx.bezierCurveTo(
          w * 0.35,
          h * (0.28 + i * 0.07),
          w * 0.62,
          h * (0.68 - i * 0.03),
          w * 0.92,
          h * (0.48 + i * 0.06)
        );
        ctx.strokeStyle = i === 2 ? accent : hexToRgba("#eceae4", 0.15 + i * 0.025);
        ctx.lineWidth = i === 2 ? 2.2 : 1;
        ctx.stroke();
      }
      break;
    }
    case "descent-curve": {
      ctx.beginPath();
      for (let x = 0; x <= w * 0.82; x += 5) {
        const t = x / (w * 0.82);
        const y = h * 0.3 + Math.exp(-t * 3.1) * -h * 0.05 + (1 - Math.exp(-t * 3.1)) * h * 0.38;
        if (x === 0) ctx.moveTo(w * 0.09 + x, y);
        else ctx.lineTo(w * 0.09 + x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = faint;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(w * 0.09, h * 0.68);
      ctx.lineTo(w * 0.91, h * 0.68);
      ctx.stroke();
      break;
    }
    case "corridor-light": {
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const k = i / steps;
        const rx = w * (0.4 - k * 0.32);
        const ry = h * (0.36 - k * 0.27);
        ctx.strokeStyle = i === steps - 1 ? accent : hexToRgba("#eceae4", 0.1 + k * 0.16);
        ctx.lineWidth = i === steps - 1 ? 2 : 1;
        ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
      }
      break;
    }
    case "radar-sweep": {
      const rad = Math.min(w, h) * 0.31;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (rad * i) / 3, 0, Math.PI * 2);
        ctx.strokeStyle = faint;
        ctx.stroke();
      }
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      grad.addColorStop(0, hexToRgba(accent, 0.35));
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rad, -0.9, -0.1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(-0.1) * rad, cy + Math.sin(-0.1) * rad);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    case "dawn-band": {
      const grad = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.85);
      grad.addColorStop(0, "rgba(10,18,26,0.1)");
      grad.addColorStop(0.55, hexToRgba(accent, 0.32));
      grad.addColorStop(0.7, hexToRgba("#e88b3a", 0.18));
      grad.addColorStop(1, "rgba(5,8,13,0.4)");
      ctx.fillStyle = grad;
      ctx.fillRect(w * 0.08, h * 0.22, w * 0.84, h * 0.6);
      ctx.strokeStyle = soft;
      ctx.beginPath();
      ctx.moveTo(w * 0.1, h * 0.64);
      ctx.lineTo(w * 0.9, h * 0.64);
      ctx.stroke();
      break;
    }
    case "dual-trace": {
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let x = w * 0.1; x <= w * 0.9; x += 6) {
          const y = cy + Math.sin(x * 0.032 + t * 0.7) * h * 0.12 + (t === 0 ? -12 : 12);
          if (x === w * 0.1) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = t === 0 ? accent : soft;
        ctx.lineWidth = t === 0 ? 2.2 : 1.3;
        ctx.stroke();
      }
      break;
    }
    case "whiteout-contour": {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(cx + (i - 2.5) * 14, cy + (i % 2) * 10, w * (0.14 + i * 0.045), h * (0.1 + i * 0.032), 0.18, 0, Math.PI * 2);
        ctx.strokeStyle = i === 2 ? hexToRgba(accent, 0.72) : hexToRgba("#eceae4", 0.12);
        ctx.setLineDash(i % 2 === 0 ? [5, 7] : []);
        ctx.stroke();
      }
      break;
    }
    case "masked-spike": {
      ctx.beginPath();
      for (let x = 0; x <= w * 0.82; x += 4) {
        const t = x / (w * 0.82);
        const spike = t > 0.56 && t < 0.66 ? Math.sin(((t - 0.56) / 0.1) * Math.PI) * -h * 0.34 : 0;
        const y = cy + h * 0.1 + Math.sin(t * 28) * 3 + spike;
        if (x === 0) ctx.moveTo(w * 0.09 + x, y);
        else ctx.lineTo(w * 0.09 + x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = soft;
      ctx.beginPath();
      ctx.moveTo(w * 0.09, cy + h * 0.1);
      ctx.lineTo(w * 0.91, cy + h * 0.1);
      ctx.stroke();
      break;
    }
    case "phase-lock": {
      ctx.beginPath();
      for (let x = 0; x <= w * 0.82; x += 4) {
        const t = x / (w * 0.82);
        const noise = (1 - t) * (rand() - 0.5) * 44;
        const wave = Math.sin(t * Math.PI * 8) * (10 + t * 14);
        const y = cy + noise + wave;
        if (x === 0) ctx.moveTo(w * 0.09 + x, y);
        else ctx.lineTo(w * 0.09 + x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    case "strata-bars": {
      const layers = 9;
      for (let i = 0; i < layers; i++) {
        const y = h * (0.28 + i * 0.056);
        const span = w * (0.45 + rand() * 0.38);
        ctx.fillStyle = i === 6 || i === 7 ? hexToRgba(accent, 0.72) : hexToRgba("#eceae4", 0.1 + i * 0.025);
        ctx.fillRect(cx - span / 2, y, span, Math.max(4, h * 0.022));
      }
      break;
    }
    case "missed-tick": {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const x = w * 0.12 + (i / (n - 1)) * w * 0.76;
        if (i === 9) {
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(x - 6, cy - 22, 12, 44);
          continue;
        }
        ctx.fillStyle = "rgba(236,234,228,0.22)";
        ctx.fillRect(x - 4, cy - 16, 8, 32);
      }
      break;
    }
    case "rail-tracks": {
      ctx.strokeStyle = soft;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.24, h * 0.84);
      ctx.lineTo(cx - 10, h * 0.26);
      ctx.moveTo(w * 0.76, h * 0.84);
      ctx.lineTo(cx + 10, h * 0.26);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const t = Math.pow(i / 7, 1.45);
        const y = h * (0.28 + t * 0.54);
        const span = 18 + t * w * 0.54;
        ctx.strokeStyle = i === 5 ? accent : faint;
        ctx.beginPath();
        ctx.moveTo(cx - span / 2, y);
        ctx.lineTo(cx + span / 2, y);
        ctx.stroke();
      }
      break;
    }
    case "focus-lens": {
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(w, h) * (0.08 * i), 0, Math.PI * 2);
        ctx.strokeStyle = i === 2 ? accent : hexToRgba("#eceae4", 0.16);
        ctx.lineWidth = i === 2 ? 2.2 : 1;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy);
      ctx.lineTo(cx + 34, cy);
      ctx.moveTo(cx, cy - 34);
      ctx.lineTo(cx, cy + 34);
      ctx.strokeStyle = hexToRgba(accent, 0.5);
      ctx.stroke();
      break;
    }
    case "red-line": {
      ctx.beginPath();
      for (let x = 0; x <= w * 0.84; x += 4) {
        const t = x / (w * 0.84);
        const crest = Math.exp(-Math.pow((t - 0.62) / 0.11, 2)) * h * 0.36;
        const y = h * 0.68 - crest + Math.sin(t * 20) * 3;
        if (x === 0) ctx.moveTo(w * 0.08 + x, y);
        else ctx.lineTo(w * 0.08 + x, y);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      break;
    }
    case "vault-frame": {
      for (let i = 0; i < 4; i++) {
        const inset = 0.14 + i * 0.065;
        ctx.strokeStyle = i === 2 ? accent : hexToRgba("#eceae4", 0.16);
        ctx.lineWidth = i === 2 ? 2 : 1;
        ctx.strokeRect(w * inset, h * (inset + 0.06), w * (1 - inset * 2), h * (1 - (inset + 0.06) * 2));
      }
      ctx.fillStyle = hexToRgba(accent, 0.14);
      ctx.beginPath();
      ctx.arc(cx, cy + 8, Math.min(w, h) * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy + 8, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "synapse-core": {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
        const r = Math.min(w, h) * (0.12 + rand() * 0.22);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
          if (d < Math.min(w, h) * 0.28) {
            ctx.beginPath();
            ctx.moveTo(pts[i][0], pts[i][1]);
            ctx.lineTo(pts[j][0], pts[j][1]);
            ctx.strokeStyle = hexToRgba(accent, 0.28);
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

export function renderSignalPlate(rec: SignalRecord, width: number): Promise<string> {
  const height = rec.tall ? Math.round(width * 1.25) : Math.round(width / 1.5);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve("");

  const accent = TONE_HEX[rec.tone];
  const seedNum = rec.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 1);
  const rand = seeded(seedNum);

  // Dark slate base gradient
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.42, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
  bg.addColorStop(0, "#12202b");
  bg.addColorStop(0.55, "#0b1219");
  bg.addColorStop(1, "#060a0f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Restrained accent vapor wash
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.52, 4, width * 0.5, height * 0.52, width * 0.45);
  glow.addColorStop(0, hexToRgba(accent, 0.16));
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(236, 234, 228, 0.04)";
  ctx.lineWidth = 1;
  const step = Math.round(width / 10);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
    ctx.stroke();
  }

  // Unique procedural visual
  drawVisual(ctx, rec, width, height, accent, rand);

  // Subtle film grain specks
  const specks = Math.round((width * height) / 1100);
  ctx.fillStyle = "rgba(236, 234, 228, 0.045)";
  for (let i = 0; i < specks; i++) {
    ctx.fillRect(rand() * width, rand() * height, 1.2, 1.2);
  }

  // Inner frosted hairline border
  const pad = Math.round(width * 0.045);
  ctx.strokeStyle = "rgba(236, 234, 228, 0.16)";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 0.5, pad + 0.5, width - pad * 2 - 1, height - pad * 2 - 1);

  // Micro-coordinate header
  const fontSize = Math.max(10, Math.round(width * 0.022));
  ctx.font = `500 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.fillStyle = "rgba(236, 234, 228, 0.62)";
  ctx.fillText(rec.id, pad + 10, pad + fontSize + 8);

  const sectorText = rec.sector.split("·")[0].trim().toUpperCase();
  const sectorMetrics = ctx.measureText(sectorText);
  ctx.fillStyle = "rgba(127, 139, 150, 0.8)";
  ctx.fillText(sectorText, width - pad - sectorMetrics.width - 10, pad + fontSize + 8);

  // Status dot + bar bottom
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(pad + 14, height - pad - 14, Math.max(3, Math.round(width * 0.008)), 0, Math.PI * 2);
  ctx.fill();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob));
      else resolve(canvas.toDataURL("image/png"));
    }, "image/png");
  });
}
