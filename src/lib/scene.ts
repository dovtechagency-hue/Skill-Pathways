// The living background: a slowly turning globe, orbit rings, ripples and drifting dots.
// Pure drawing code (no React, no page elements), so it can also be tested outside a browser.
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";

export type SceneVariant = "hero" | "dim" | "calm";
export interface Scene {
  resize(w: number, h: number, dpr: number): void;
  draw(timeMs: number): void;
}

const LABELS = [
  { name: "Africa", lon: 20, lat: 5 },
  { name: "Europe", lon: 15, lat: 50 },
  { name: "Asia", lon: 90, lat: 45 },
  { name: "Oceania", lon: 135, lat: -25 },
  { name: "North America", lon: -100, lat: 45 },
  { name: "South America", lon: -60, lat: -15 },
];
const START_LON = 15;
const TILT = -18;
const DEG_PER_SECOND = 8;
const SHOW_WITHIN = 0.62;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const topo = land110 as any;
const land = feature(topo, topo.objects.land);
const grid = geoGraticule10();
const SPHERE = { type: "Sphere" } as const;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Dot { x: number; y: number; r: number; s: number; ph: number; gold: boolean }
interface Ring { x: number; y: number; r: number; sp: number; ph: number }

export function createScene(ctx: CanvasRenderingContext2D, variant: SceneVariant): Scene {
  let W = 0;
  let H = 0;
  const rand = rng(variant === "calm" ? 7 : 21);
  let dots: Dot[] = [];
  const rings: Ring[] = Array.from({ length: 7 }, () => ({ x: rand(), y: rand(), r: 40 + rand() * 150, sp: 0.1 + rand() * 0.25, ph: rand() * 6.28 }));
  const projection = geoOrthographic().clipAngle(90).precision(0.6);
  const path = geoPath(projection, ctx);

  function seedDots() {
    const base = Math.min(90, Math.max(24, (W * H) / 14000));
    const n = Math.round(variant === "calm" ? base * 0.5 : base);
    dots = Array.from({ length: n }, () => ({ x: rand(), y: rand(), r: 0.6 + rand() * 1.6, s: 0.008 + rand() * 0.022, ph: rand() * 6.28, gold: rand() < 0.18 }));
  }

  function drawDots(sec: number, strength: number) {
    for (const d of dots) {
      const y = ((((d.y - sec * d.s) % 1) + 1) % 1) * H;
      const x = (d.x + Math.sin(sec * 0.4 + d.ph) * 0.012) * W;
      const a = (0.22 + 0.4 * (0.5 + 0.5 * Math.sin(sec * 1.3 + d.ph))) * strength;
      ctx.globalAlpha = a;
      ctx.fillStyle = d.gold ? "#ffc400" : "#cfdcff";
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGlobe(cx: number, cy: number, R: number, sec: number, alpha: number) {
    const lon = START_LON + sec * DEG_PER_SECOND;
    projection.translate([cx, cy]).scale(R - 2).rotate([-lon, TILT]);
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.05, cx, cy, R);
    g.addColorStop(0, "#1b3da3");
    g.addColorStop(1, "#071544");
    ctx.beginPath();
    path(SPHERE);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    path(grid);
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    path(land);
    ctx.fillStyle = "#3a63d6";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    path(SPHERE);
    ctx.strokeStyle = "rgba(255,196,0,0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // name the continent nearest the centre
    let best: { name: string; lon: number; lat: number; d: number } | null = null;
    for (const l of LABELS) {
      const d = geoDistance([l.lon, l.lat], [lon, -TILT]);
      if (d < SHOW_WITHIN && (!best || d < best.d)) best = { ...l, d };
    }
    if (best) {
      const p = projection([best.lon, best.lat]);
      if (p) {
        ctx.globalAlpha = Math.min(1, Math.max(0, 1 - best.d / SHOW_WITHIN) * 2.2) * Math.min(1, alpha * 1.4);
        ctx.beginPath();
        ctx.arc(p[0], p[1], Math.max(3, R * 0.02), 0, Math.PI * 2);
        ctx.fillStyle = "#ffc400";
        ctx.fill();
        ctx.font = `600 ${Math.max(11, Math.round(R * 0.085))}px Oswald, "Arial Narrow", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineJoin = "round";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(7,21,68,0.85)";
        const label = best.name.toUpperCase();
        ctx.strokeText(label, p[0], p[1] - 12);
        ctx.fillStyle = "#ffc400";
        ctx.fillText(label, p[0], p[1] - 12);
      }
    }
    ctx.restore();
  }

  function drawOrbits(cx: number, cy: number, R: number, sec: number) {
    const specs = [
      { k: 1.3, tilt: -0.45, dir: 1, dash: false, dot: 0.22 },
      { k: 1.55, tilt: 0.35, dir: -1, dash: true, dot: 0.15 },
      { k: 1.85, tilt: -0.12, dir: 1, dash: true, dot: 0.1 },
    ];
    specs.forEach((s, i) => {
      const rx = R * s.k;
      const ry = rx * 0.34;
      const rot = s.tilt + sec * 0.025 * s.dir;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      ctx.strokeStyle = s.dash ? "rgba(165,190,255,0.4)" : "rgba(255,196,0,0.5)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash(s.dash ? [3, 9] : []);
      ctx.stroke();
      ctx.setLineDash([]);
      const u = sec * s.dot * s.dir + i * 2.1;
      const x = cx + rx * Math.cos(u) * Math.cos(rot) - ry * Math.sin(u) * Math.sin(rot);
      const y = cy + rx * Math.cos(u) * Math.sin(rot) + ry * Math.sin(u) * Math.cos(rot);
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffc400";
      ctx.shadowColor = "rgba(255,196,0,0.9)";
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  function drawRipples(cx: number, cy: number, R: number, sec: number, strength: number) {
    for (let i = 0; i < 3; i++) {
      const ph = (sec / 4.5 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * (1.02 + 1.1 * ph), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(190,210,255,${0.26 * (1 - ph) * strength})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawFull(sec: number, globeAlpha: number, strength: number) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0d2470");
    bg.addColorStop(1, "#060f33");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const portrait = H > W;
    const cx = W / 2;
    const cy = variant === "dim" ? H * 0.5 : portrait ? H * 0.4 : H * 0.5;
    const R = variant === "dim" ? Math.min(W * 0.5, H * 0.42) : Math.min(W * 0.52, portrait ? H * 0.3 : H * 0.46);
    const glow = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 1.9);
    glow.addColorStop(0, `rgba(61,104,220,${0.38 * strength})`);
    glow.addColorStop(1, "rgba(61,104,220,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    drawDots(sec, strength);
    ctx.globalAlpha = strength;
    drawOrbits(cx, cy, R, sec);
    ctx.globalAlpha = 1;
    drawRipples(cx, cy, R, sec, strength);
    drawGlobe(cx, cy, R, sec, globeAlpha);
  }

  function drawCalm(sec: number) {
    ctx.clearRect(0, 0, W, H);
    for (const r of rings) {
      const x = (r.x + Math.sin(sec * 0.05 * r.sp * 10 + r.ph) * 0.04) * W;
      const y = ((((r.y - sec * 0.0035 * r.sp) % 1) + 1) % 1) * H;
      ctx.beginPath();
      ctx.arc(x, y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(90,122,220,0.11)";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r.r * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(90,122,220,0.035)";
      ctx.fill();
    }
    drawDots(sec, 0.55);
  }

  return {
    resize(w, h) {
      W = w;
      H = h;
      seedDots();
    },
    draw(t) {
      if (!W || !H) return;
      const sec = t / 1000;
      if (variant === "calm") drawCalm(sec);
      else if (variant === "dim") drawFull(sec, 0.42, 0.6);
      else drawFull(sec, 0.95, 1);
    },
  };
}
