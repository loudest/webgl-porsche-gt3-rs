import * as THREE from 'three';
import { createDecalTexture } from './materials.js';

/**
 * Deterministic PRNG for crisp procedural leather grain, stitching & gauge textures.
 */
function createRand(seed = 911992) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates high-resolution perforated Nappa leather or Race-Tex suede Albedo & Bump maps.
 * Supports Chalk White (Carrera 4 GTS Cabriolet) and Charcoal Race-Tex (GT3 RS).
 */
export function createUpholsteryTextures({
  baseHex = '#ebe9e3',
  grainRange = [224, 246],
  perfColor = 'rgba(128, 124, 118, 0.44)',
  perforated = true,
  stitchColor = null,
  seed = 9114
} = {}) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);

  const rand = createRand(seed);
  const [gMin, gMax] = grainRange;
  const gSpan = gMax - gMin;

  // Fine organic pebble grain for photorealistic Nappa leather / Race-Tex sheen
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.7 + rand() * 2.1;
    const shade = gMin + Math.floor(rand() * gSpan);
    cCtx.fillStyle = `rgba(${shade}, ${Math.max(0, shade - 2)}, ${Math.max(0, shade - 5)}, 0.28)`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bShade = 116 + Math.floor(rand() * 62);
    bCtx.fillStyle = `rgba(${bShade}, ${bShade}, ${bShade}, 0.36)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Optional perforated center-panel micro-ventilation dots
  if (perforated) {
    const step = 10;
    for (let y = 5; y < size; y += step) {
      for (let x = 5; x < size; x += step) {
        const ox = (Math.floor(y / step) % 2) * (step * 0.5);
        cCtx.fillStyle = perfColor;
        cCtx.beginPath();
        cCtx.arc((x + ox) % size, y, 1.35, 0, Math.PI * 2);
        cCtx.fill();

        bCtx.fillStyle = '#262626';
        bCtx.beginPath();
        bCtx.arc((x + ox) % size, y, 1.45, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // Optional subtle double-needle contrast seam accent near edges
  if (stitchColor) {
    cCtx.strokeStyle = stitchColor;
    cCtx.lineWidth = 2;
    cCtx.setLineDash([6, 5]);
    cCtx.beginPath();
    cCtx.moveTo(10, 0);
    cCtx.lineTo(10, size);
    cCtx.moveTo(size - 10, 0);
    cCtx.lineTo(size - 10, size);
    cCtx.stroke();
    cCtx.setLineDash([]);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.5, 3.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.5, 3.5);
  bumpMap.anisotropy = 16;

  return { map, bumpMap };
}

/**
 * Generates a realistic 5-dial Porsche 992 Digital/Analog Instrument Cluster CanvasTexture!
 */
function createGaugeClusterTexture({ accentHex = '#eab700', mode = 'gt3rs' } = {}) {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep obsidian OLED display backing
  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, w, h);

  // Subtle curved bezel glow
  const topGrad = ctx.createLinearGradient(0, 0, 0, h);
  topGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
  topGrad.addColorStop(0.25, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h);

  const drawDial = (cx, cy, r, title, value, unit, needleAngle, redlineStart = null, dialAccent = accentHex) => {
    // Outer brushed metallic bezel ring
    ctx.strokeStyle = 'rgba(185, 198, 215, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dial face
    const faceGrad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    faceGrad.addColorStop(0, '#141821');
    faceGrad.addColorStop(1, '#080a0f');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.fill();

    // Tick marks around 240-degree sweep
    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    const ticks = 28;
    for (let i = 0; i <= ticks; i++) {
      const t = i / ticks;
      const a = startA + t * (endA - startA);
      const major = i % 4 === 0;
      const inRed = redlineStart !== null && t >= redlineStart;
      ctx.strokeStyle = inRed ? '#ef4444' : major ? '#e2e8f0' : 'rgba(148,163,184,0.45)';
      ctx.lineWidth = major ? 3 : 1.5;
      const rIn = r - (major ? 18 : 11);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.stroke();
    }

    // Accent arc
    ctx.strokeStyle = dialAccent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 22, startA, needleAngle);
    ctx.stroke();

    // Glowing needle
    ctx.strokeStyle = dialAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAngle) * (r - 16), cy + Math.sin(needleAngle) * (r - 16));
    ctx.stroke();

    // Center hub cap
    ctx.fillStyle = '#1f242d';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // Readout text
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(value, cx, cy + r * 0.44);

    ctx.fillStyle = 'rgba(180, 195, 215, 0.78)';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(title, cx, cy - r * 0.32);

    if (unit) {
      ctx.fillStyle = dialAccent;
      ctx.font = '600 13px JetBrains Mono, monospace';
      ctx.fillText(unit, cx, cy + r * 0.64);
    }
  };

  // 5 iconic Porsche 911 overlapping dials!
  drawDial(118, 134, 72, 'OIL', '94°C', '4.2 BAR', Math.PI * 1.45, null, '#38bdf8');
  drawDial(295, 134, 84, 'SPEED', '0', 'KM/H', Math.PI * 0.85, null, accentHex);
  // Central hero tachometer (9,000 RPM for GT3 RS, 7,500 RPM for GTS T-Hybrid)
  drawDial(
    512,
    128,
    108,
    mode === 'gt3rs' ? 'GT3 RS · 9000' : 'GTS T-HYBRID',
    mode === 'gt3rs' ? 'N' : 'D1',
    mode === 'gt3rs' ? 'TRACK MODE' : 'SPORT+',
    Math.PI * 1.12,
    0.82,
    accentHex
  );
  drawDial(729, 134, 84, mode === 'gt3rs' ? 'AERO DRS' : 'E-TURBO', mode === 'gt3rs' ? 'AUTO' : '1.8', mode === 'gt3rs' ? 'ACTIVE' : 'BAR', Math.PI * 1.55, null, accentHex);
  drawDial(906, 134, 72, 'FUEL', '88%', '420 KM', Math.PI * 1.85, null, '#22c55e');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a realistic high-contrast 10.9" Porsche PCM Infotainment Display texture.
 */
function createPCMTexture({ mode = 'gt3rs', accentHex = '#eab700' } = {}) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, w, h);

  // Top accent telemetry ribbon
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, accentHex);
  grad.addColorStop(1, mode === 'gt3rs' ? '#ff9900' : '#38bdf8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 7);

  // Left sidebar icons
  ctx.fillStyle = '#0f141e';
  ctx.fillRect(0, 7, 56, h - 7);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 0 ? accentHex : 'rgba(148,163,184,0.35)';
    ctx.beginPath();
    ctx.roundRect(14, 30 + i * 52, 28, 28, 6);
    ctx.fill();
  }

  // Circular G-force / performance dial widget
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(165, 136, 66, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(165, 136, 66, Math.PI * 0.78, Math.PI * 2.05);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(mode === 'gt3rs' ? 'RS' : 'GTS', 165, 146);

  // Right telemetry cards
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(mode === 'gt3rs' ? 'WEISSACH TRACK TELEMETRY' : 'SPORT PLUS · AWD T-HYBRID', 256, 72);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px JetBrains Mono, monospace';
  ctx.fillText(mode === 'gt3rs' ? '4.0L NA  ·  525 PS' : '3.6L E-TURBO · 541 PS', 256, 114);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 16px JetBrains Mono, monospace';
  ctx.fillText(mode === 'gt3rs' ? 'PASM  +2 / +2 · PTV +3' : 'BOOST 1.8 BAR · 400V HV', 256, 152);
  ctx.fillText(mode === 'gt3rs' ? 'TIRE FL 2.0  FR 2.0 BAR' : 'PORSCHE PCM 6.0 · NAV', 256, 186);

  // Bottom bar
  ctx.fillStyle = '#111622';
  ctx.fillRect(56, h - 34, w - 56, 34);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 14px JetBrains Mono, monospace';
  ctx.fillText('21.0°C   ·   AUTO   ·   21.0°C', 140, h - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an authentic Porsche Sport Chrono dashboard stopwatch dial texture.
 */
function createSportChronoTexture(accentHex = '#eab700') {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  // Outer accent ring
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(half, half, half - 8, 0, Math.PI * 2);
  ctx.stroke();

  // 60 seconds ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    ctx.strokeStyle = i === 0 ? '#ef4444' : major ? '#f1f5f9' : 'rgba(203,213,225,0.45)';
    ctx.lineWidth = major ? 4 : 1.5;
    const r0 = half - (major ? 28 : 18);
    ctx.beginPath();
    ctx.moveTo(half + Math.cos(a) * r0, half + Math.sin(a) * r0);
    ctx.lineTo(half + Math.cos(a) * (half - 12), half + Math.sin(a) * (half - 12));
    ctx.stroke();
  }

  // Digital sub-window
  ctx.fillStyle = '#141923';
  ctx.fillRect(half - 34, half + 28, 68, 24);
  ctx.fillStyle = accentHex;
  ctx.font = '700 16px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('00:00', half, half + 46);

  // Stopwatch hand
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(half, half + 14);
  ctx.lineTo(half, 36);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(half, half, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a crisp holographic Porsche Driver Head-Up Display (HUD) projection CanvasTexture
 * projected cleanly onto the inside of the windshield directly in the driver's line of sight!
 */
function createDriverHUDTexture({ isGt3Rs = true, accentHex = '#eab700' } = {}) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // Subtle translucent glass HUD framing brackets
  ctx.strokeStyle = isGt3Rs ? 'rgba(240, 194, 0, 0.55)' : 'rgba(56, 189, 248, 0.60)';
  ctx.lineWidth = 3;
  // Left bracket
  ctx.beginPath();
  ctx.moveTo(42, 46);
  ctx.lineTo(24, 46);
  ctx.lineTo(24, 210);
  ctx.lineTo(42, 210);
  ctx.stroke();
  // Right bracket
  ctx.beginPath();
  ctx.moveTo(w - 42, 46);
  ctx.lineTo(w - 24, 46);
  ctx.lineTo(w - 24, 210);
  ctx.lineTo(w - 42, 210);
  ctx.stroke();

  if (isGt3Rs) {
    // Motorsport sequential shift-light LED bar across top of GT3 RS Driver HUD
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const col = i < 5 ? '#22c55e' : i < 9 ? '#facc15' : '#ef4444';
      ctx.fillStyle = col;
      ctx.fillRect(68 + i * 32, 34, 24, 12);
    }

    // Large glowing digital speed & gear indicator
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('284', 54, 152);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.fillText('KM/H', 58, 188);

    // Gear badge box
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(272, 74, 82, 92);
    ctx.fillStyle = accentHex;
    ctx.font = '700 66px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('6', 313, 144);

    // Right track telemetry readout
    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.font = '700 22px JetBrains Mono, monospace';
    ctx.fillText('DRS ON', 376, 102);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px JetBrains Mono, monospace';
    ctx.fillText('8,650', 376, 136);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText('TRACK', 376, 166);
  } else {
    // 2025 911 Carrera 4 GTS T-Hybrid Holographic HUD (Speed + Gear + eTurbo Boost Bar + Nav Chevron!)
    // Curved cyan T-Hybrid power/boost bar along top
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(64, 42);
    ctx.lineTo(w - 64, 42);
    ctx.stroke();

    const grad = ctx.createLinearGradient(64, 0, w - 64, 0);
    grad.addColorStop(0, '#0ea5e9');
    grad.addColorStop(0.75, '#38bdf8');
    grad.addColorStop(1, '#a5f3fc');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(64, 42);
    ctx.lineTo(w - 130, 42);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('138', 54, 152);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.fillText('KM/H · SPORT+', 56, 190);

    // Gear indicator badge
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(272, 74, 86, 86);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 48px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('D5', 315, 134);

    // Crisp holographic nav chevron & eTurbo readout
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(418, 146);
    ctx.lineTo(418, 92);
    ctx.lineTo(448, 92);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(436, 80);
    ctx.lineTo(450, 92);
    ctx.lineTo(436, 104);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 18px JetBrains Mono, monospace';
    ctx.fillText('1.8 BAR', 424, 184);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an authentic brushed aluminum Burmester / Bose door speaker grille texture.
 */
function createSpeakerGrilleTexture() {
  const size = 128;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b939f';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#15181e';
  for (let y = 8; y < size; y += 8) {
    for (let x = 8; x < size; x += 8) {
      const dx = x - half;
      const dy = y - half;
      if (dx * dx + dy * dy < (half - 8) * (half - 8)) {
        ctx.beginPath();
        ctx.arc(x + ((y / 8) % 2) * 3, y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = '#cfd6e0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(half, half, half - 4, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: builds a curved ergonomic S-spine lofted seat backrest mesh (far more organic than flat boxes!).
 * Returns a BufferGeometry whose local origin sits at the seat lumbar center.
 */
function createErgonomicBackrestGeometry({
  height = 0.73,
  waistHalfW = 0.195,
  shoulderHalfW = 0.235,
  headHalfW = 0.108,
  depth = 0.068,
  cupping = 0.036,
  isShell = false
} = {}) {
  const rows = 26;
  const cols = 20;
  const positions = [];
  const uvs = [];
  const indices = [];

  const profileHalfW = (t) => {
    if (t < 0.16) return waistHalfW * (0.94 + 0.06 * (t / 0.16));
    if (t < 0.56) {
      const u = (t - 0.16) / 0.40;
      const s = u * u * (3 - 2 * u);
      return waistHalfW + (shoulderHalfW - waistHalfW) * s;
    }
    if (t < 0.78) {
      const u = (t - 0.56) / 0.22;
      const s = u * u * (3 - 2 * u);
      return shoulderHalfW + (headHalfW - shoulderHalfW) * s;
    }
    // Rounded Porsche headrest dome tapering gracefully at very top
    const u = (t - 0.78) / 0.22;
    return headHalfW * Math.sqrt(Math.max(0.06, 1 - Math.pow(u, 2.2) * 0.88));
  };

  // Organic lumbar-to-headrest S-curve offset in Z (+Z = forward toward occupant)
  const spineZ = (t) => {
    const lumbar = Math.sin(Math.min(1, t * 2.2) * Math.PI) * 0.024;
    const upperLean = t > 0.72 ? Math.pow((t - 0.72) / 0.28, 1.5) * 0.028 : 0;
    return lumbar + upperLean;
  };

  // Build front and rear faces stitched seamlessly around the perimeter
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const y = (t - 0.46) * height;
    const hw = profileHalfW(t) * (isShell ? 1.03 : 1.0);
    const sz = spineZ(t);
    const cup = cupping * Math.sin(Math.min(1, t * 1.32) * Math.PI) * (t < 0.78 ? 1.0 : 0.35);

    for (let j = 0; j <= cols; j++) {
      const u = j / cols; // 0 -> 1 wraps full oval cross-section around backrest
      const ang = u * Math.PI * 2;
      const cosA = Math.cos(ang); // -1..+1 across X
      const sinA = Math.sin(ang); // +1 front face, -1 back face

      const x = cosA * hw;
      const sideCurve = Math.pow(Math.abs(cosA), 2.0) * cup;
      const halfD = depth * 0.5 * (t > 0.84 ? 1 - (t - 0.84) * 1.4 : 1.0);

      let z;
      if (sinA >= 0) {
        // Front upholstered concave/bolstered contour
        z = sz + sinA * halfD + sideCurve * (isShell ? 0.65 : 1.0);
      } else {
        // Rear curved hard shell with central subtle spine ridge
        const ridge = isShell ? Math.exp(-Math.pow(cosA / 0.32, 2)) * 0.014 * (1 - t * 0.4) : 0;
        z = sz + sinA * halfD * (isShell ? 1.15 : 0.92) + sideCurve * 0.45 - ridge;
      }

      positions.push(x, y, z);
      uvs.push(u * 2.0, t * 2.0);
    }
  }

  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + (j + 1);
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  // Cap top dome & bottom edge cleanly
  const topCenterIdx = positions.length / 3;
  positions.push(0, (1 - 0.46) * height + 0.012, spineZ(1));
  uvs.push(0.5, 1);
  for (let j = 0; j < cols; j++) {
    indices.push(rows * stride + j, topCenterIdx, rows * stride + j + 1);
  }

  const botCenterIdx = positions.length / 3;
  positions.push(0, -0.46 * height - 0.008, spineZ(0));
  uvs.push(0.5, 0);
  for (let j = 0; j < cols; j++) {
    indices.push(j + 1, botCenterIdx, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: builds an authentic sculpted Porsche 992 GT3 RS Carbon Full-Bucket Seat
 * with exposed 2x2 twill CFRP outer monocoque tub, sculpted Race-Tex ribs, yellow contrast piping,
 * recessed dual harness eyelets, 6-point Schroth yellow shoulder belts & seat rails!
 */
function buildCarbonBucketSeat(materials, { sideSign = 1, yellowStitchMat, raceTexPerfMat, leatherBlackMat, headrestMat }) {
  const seat = new THREE.Group();
  seat.name = sideSign > 0 ? 'DriverCarbonBucket' : 'PassengerCarbonBucket';

  // 1. Floor Mounting Slider Rails & Anodized Aluminum Side-Mount Brackets
  [-0.175, 0.175].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.44), materials.anodizedBlack);
    rail.position.set(rx, 0.355, -0.02);
    seat.add(rail);

    const sideBracket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.085, 0.30), materials.anodizedBlack);
    sideBracket.position.set(rx, 0.398, -0.04);
    seat.add(sideBracket);
  });

  // 2. Sculpted Carbon-Fiber Monocoque Seat Pan Tub (cradling the thigh cushion)
  const panShape = new THREE.Shape();
  panShape.moveTo(-0.215, -0.22);
  panShape.lineTo(0.215, -0.22);
  panShape.quadraticCurveTo(0.235, 0.04, 0.195, 0.23);
  panShape.quadraticCurveTo(0.0, 0.265, -0.195, 0.23);
  panShape.quadraticCurveTo(-0.235, 0.04, -0.215, -0.22);
  panShape.closePath();

  const panGeo = new THREE.ExtrudeGeometry(panShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 18
  });
  panGeo.rotateX(Math.PI / 2);
  panGeo.center();

  const carbonPan = new THREE.Mesh(panGeo, materials.carbonGloss);
  carbonPan.position.set(0, 0.415, 0.04);
  carbonPan.rotation.x = -0.10; // Authentic race bucket rearward knee tilt!
  carbonPan.castShadow = true;
  seat.add(carbonPan);

  // 3. Sculpted Race-Tex Cushion Center Panels (3 deep-pleated horizontal pads + separate front knee bolster)
  for (let r = 0; r < 3; r++) {
    const padGeo = new THREE.CapsuleGeometry(0.028, 0.215, 8, 16);
    padGeo.rotateZ(Math.PI / 2);
    padGeo.scale(1.0, 0.56, 1.38);
    const pad = new THREE.Mesh(padGeo, raceTexPerfMat);
    pad.position.set(0, 0.448 + (2 - r) * 0.010, -0.08 + r * 0.115);
    pad.rotation.x = -0.08;
    seat.add(pad);
  }

  // Deep high-grip Carbon-backed Lateral Thigh Bolsters wrapped in Black Leather + Yellow Stitch Accent
  [-1, 1].forEach((bSide) => {
    const outerShellGeo = new THREE.CapsuleGeometry(0.056, 0.35, 10, 16);
    outerShellGeo.rotateX(Math.PI / 2);
    outerShellGeo.scale(0.68, 1.38, 1.0);
    const outerShell = new THREE.Mesh(outerShellGeo, materials.carbonGloss);
    outerShell.position.set(bSide * 0.208, 0.478, 0.03);
    outerShell.rotation.z = bSide * -0.16;
    outerShell.rotation.x = -0.09;
    outerShell.castShadow = true;
    seat.add(outerShell);

    const innerPadGeo = new THREE.CapsuleGeometry(0.044, 0.34, 10, 14);
    innerPadGeo.rotateX(Math.PI / 2);
    innerPadGeo.scale(0.65, 1.25, 0.98);
    const innerPad = new THREE.Mesh(innerPadGeo, leatherBlackMat);
    innerPad.position.set(bSide * 0.184, 0.484, 0.035);
    innerPad.rotation.z = bSide * -0.18;
    innerPad.rotation.x = -0.09;
    seat.add(innerPad);

    // Crisp Racing Yellow contrast stitch bead running along thigh bolster crest
    const stitchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bSide * 0.165, 0.525, -0.11),
      new THREE.Vector3(bSide * 0.165, 0.542, 0.04),
      new THREE.Vector3(bSide * 0.160, 0.555, 0.19)
    ]);
    seat.add(new THREE.Mesh(new THREE.TubeGeometry(stitchCurve, 12, 0.0032, 6, false), yellowStitchMat));
  });

  // 4. Sculpted Organic S-Curve Carbon Full-Bucket Backrest Assembly
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.76, -0.20);
  backrestGroup.rotation.x = -0.21;

  // Exposed Gloss 2x2 Carbon Monocoque Rear Shell
  const shellGeo = createErgonomicBackrestGeometry({
    height: 0.70,
    waistHalfW: 0.188,
    shoulderHalfW: 0.218,
    headHalfW: 0.094,
    depth: 0.058,
    cupping: 0.048,
    isShell: true
  });
  const shellMesh = new THREE.Mesh(shellGeo, materials.carbonGloss);
  shellMesh.position.z = -0.012;
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  backrestGroup.add(shellMesh);

  // Upholstered Black Leather Inner Liner cradling the torso
  const linerGeo = createErgonomicBackrestGeometry({
    height: 0.68,
    waistHalfW: 0.174,
    shoulderHalfW: 0.204,
    headHalfW: 0.086,
    depth: 0.042,
    cupping: 0.042,
    isShell: false
  });
  const linerMesh = new THREE.Mesh(linerGeo, leatherBlackMat);
  linerMesh.position.z = 0.012;
  backrestGroup.add(linerMesh);

  // 4 Sculpted Charcoal Perforated Race-Tex Center Backrest Pillow Inserts
  for (let r = 0; r < 4; r++) {
    const w = 0.19 - Math.abs(r - 1.5) * 0.010;
    const ribGeo = new THREE.CapsuleGeometry(0.025, w, 8, 16);
    ribGeo.rotateZ(Math.PI / 2);
    ribGeo.scale(1.0, 1.22, 0.46);
    const rib = new THREE.Mesh(ribGeo, raceTexPerfMat);
    const ry = -0.21 + r * 0.092;
    const lumbarOut = Math.sin(Math.min(1, ((r + 0.5) / 4) * Math.PI)) * 0.012;
    rib.position.set(0, ry, 0.036 + lumbarOut);
    backrestGroup.add(rib);
  }

  // Sleek Integrated Racing Torso Lateral Bolsters (blended smoothly into the shoulder profile — no detached blobs!)
  [-1, 1].forEach((bSide) => {
    const bolsterGeo = new THREE.CapsuleGeometry(0.034, 0.34, 10, 16);
    bolsterGeo.scale(0.78, 1.0, 1.25);
    const bolster = new THREE.Mesh(bolsterGeo, leatherBlackMat);
    bolster.position.set(bSide * 0.168, -0.04, 0.048);
    bolster.rotation.z = bSide * -0.08;
    bolster.rotation.y = bSide * -0.32;
    bolster.castShadow = true;
    backrestGroup.add(bolster);

    // Yellow contrast stitch piping framing the torso bolster cleanly
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bSide * 0.144, -0.24, 0.052),
      new THREE.Vector3(bSide * 0.152, -0.03, 0.072),
      new THREE.Vector3(bSide * 0.156, 0.13, 0.058),
      new THREE.Vector3(bSide * 0.088, 0.22, 0.038)
    ]);
    backrestGroup.add(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 18, 0.0028, 6, false), yellowStitchMat));

    // Twin Oval Motorsport Harness Pass-Through Eyelets (signature 918/GT3 RS bucket feature!)
    const eyeletBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.025, 0.0055, 8, 20),
      materials.anodizedBlack
    );
    eyeletBezel.scale.set(1.20, 0.70, 1.0);
    eyeletBezel.position.set(bSide * 0.060, 0.182, 0.036);
    backrestGroup.add(eyeletBezel);

    const eyeletHole = new THREE.Mesh(
      new THREE.CircleGeometry(0.021, 16),
      materials.matteBlack
    );
    eyeletHole.scale.set(1.16, 0.66, 1.0);
    eyeletHole.position.set(bSide * 0.060, 0.182, 0.034);
    backrestGroup.add(eyeletHole);

    // Authentic Racing Yellow 6-Point Schroth Shoulder Harness Straps draping down front of seat!
    const harnessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bSide * 0.060, 0.180, -0.042), // Passing out back toward roll-cage bar
      new THREE.Vector3(bSide * 0.060, 0.186, 0.042),  // Exiting eyelet
      new THREE.Vector3(bSide * 0.070, 0.05, 0.064),   // Over chest ribs
      new THREE.Vector3(bSide * 0.050, -0.14, 0.068),  // Converging toward cam-lock
      new THREE.Vector3(bSide * 0.020, -0.25, 0.080)
    ]);
    const harnessGeo = new THREE.TubeGeometry(harnessCurve, 20, 0.014, 8, false);
    harnessGeo.scale(1.32, 1.0, 0.25);
    const harnessBelt = new THREE.Mesh(harnessGeo, yellowStitchMat);
    backrestGroup.add(harnessBelt);

    // Metallic harness adjuster buckle on chest strap
    const adjuster = new THREE.Mesh(
      new THREE.BoxGeometry(0.040, 0.020, 0.009),
      materials.machinedAluminum
    );
    adjuster.position.set(bSide * 0.068, 0.045, 0.069);
    backrestGroup.add(adjuster);
  });

  // Central Rotary Motorsport Harness Cam-Lock Buckle resting on the cushion
  const camLock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.013, 20),
    materials.anodizedBlack
  );
  camLock.position.set(0, 0.484, -0.05);
  seat.add(camLock);
  const camCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.015, 16),
    yellowStitchMat
  );
  camCap.position.set(0, 0.485, -0.05);
  seat.add(camCap);

  // Sleek Flush Integrated Headrest Pad + Racing Yellow "GT3 RS" Embroidered Crest
  const hrPadGeo = new THREE.SphereGeometry(0.076, 18, 14);
  hrPadGeo.scale(0.98, 1.05, 0.34);
  const hrPad = new THREE.Mesh(hrPadGeo, leatherBlackMat);
  hrPad.position.set(0, 0.278, 0.024);
  backrestGroup.add(hrPad);

  const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.028), headrestMat);
  emblem.position.set(0, 0.278, 0.054);
  backrestGroup.add(emblem);

  seat.add(backrestGroup);
  return seat;
}

/**
 * Helper: builds an ultra-realistic sculpted Porsche 18-Way Adaptive Sport Seat Plus
 * in Chalk White Perforated Nappa Leather with extendable thigh support, electric control plinth,
 * S-curve ergonomic backrest, satin-silver rear shell, Shark Blue piping & retractable seatbelt!
 */
function buildAdaptiveSportSeatPlus(materials, { sideSign = 1, bluePipingMat, headrestMat, beltMat }) {
  const seat = new THREE.Group();
  seat.name = sideSign > 0 ? 'DriverAdaptiveSportSeat' : 'PassengerAdaptiveSportSeat';

  // 1. Floor Mounting Rails + Satin-Black 18-Way Electric Seat Control Plinth on Outer Flank
  [-0.175, 0.175].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.44), materials.anodizedBlack);
    rail.position.set(rx, 0.355, 0.0);
    seat.add(rail);
  });

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.072, 0.34),
    materials.anodizedBlack
  );
  plinth.position.set(sideSign * 0.222, 0.402, 0.03);
  seat.add(plinth);

  // Tiny metallic 18-way power seat adjustment toggles on outer plinth
  [0.10, 0.02, -0.06].forEach((tz, idx) => {
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, idx === 1 ? 0.028 : 0.014, idx === 0 ? 0.052 : 0.024),
      materials.machinedAluminum
    );
    sw.position.set(sideSign * 0.236, 0.405, tz);
    seat.add(sw);
  });

  // 2. Sculpted Multi-Section Chalk White Seat Base Cushion
  const cushionShape = new THREE.Shape();
  cushionShape.moveTo(-0.21, -0.21);
  cushionShape.lineTo(0.21, -0.21);
  cushionShape.quadraticCurveTo(0.23, 0.02, 0.20, 0.17);
  cushionShape.lineTo(-0.20, 0.17);
  cushionShape.quadraticCurveTo(-0.23, 0.02, -0.21, -0.21);
  cushionShape.closePath();

  const cushionGeo = new THREE.ExtrudeGeometry(cushionShape, {
    depth: 0.064,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.020,
    bevelSegments: 5,
    curveSegments: 20
  });
  cushionGeo.rotateX(Math.PI / 2);
  cushionGeo.center();

  const mainCushion = new THREE.Mesh(cushionGeo, materials.whiteLeatherSmooth);
  mainCushion.position.set(0, 0.422, 0.02);
  mainCushion.rotation.x = -0.07;
  mainCushion.castShadow = true;
  mainCushion.receiveShadow = true;
  seat.add(mainCushion);

  // Signature Porsche Extendable Front Thigh Support Bolster Cushion (with crisp separation seam!)
  const thighExtGeo = new THREE.CapsuleGeometry(0.044, 0.29, 10, 16);
  thighExtGeo.rotateZ(Math.PI / 2);
  thighExtGeo.scale(1.0, 0.78, 1.15);
  const thighExt = new THREE.Mesh(thighExtGeo, materials.whiteLeatherSmooth);
  thighExt.position.set(0, 0.442, 0.235);
  thighExt.castShadow = true;
  seat.add(thighExt);

  // 3 Plush Perforated Chalk White Center Cushion Pleats with Subtle Dark Stitch Creases
  for (let r = 0; r < 3; r++) {
    const ribGeo = new THREE.CapsuleGeometry(0.026, 0.22, 8, 16);
    ribGeo.rotateZ(Math.PI / 2);
    ribGeo.scale(1.0, 0.50, 1.32);
    const rib = new THREE.Mesh(ribGeo, materials.whiteLeatherPerf);
    rib.position.set(0, 0.464 + (2 - r) * 0.005, -0.075 + r * 0.105);
    seat.add(rib);

    if (r < 2) {
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.004, 0.005),
        materials.leatherBlack
      );
      seam.position.set(0, 0.472 + (2 - r) * 0.004, -0.022 + r * 0.105);
      seat.add(seam);
    }
  }

  // Swept Sculpted Lateral Thigh Bolsters + Shark Blue Contrast Inner Piping
  [-1, 1].forEach((bSide) => {
    const thighGeo = new THREE.CapsuleGeometry(0.052, 0.34, 12, 18);
    thighGeo.rotateX(Math.PI / 2);
    thighGeo.scale(0.80, 1.18, 1.0);
    const thighBolster = new THREE.Mesh(thighGeo, materials.whiteLeatherSmooth);
    thighBolster.position.set(bSide * 0.194, 0.472, 0.045);
    thighBolster.rotation.z = bSide * -0.22;
    thighBolster.rotation.x = -0.05;
    thighBolster.castShadow = true;
    seat.add(thighBolster);

    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bSide * 0.150, 0.492, -0.11),
      new THREE.Vector3(bSide * 0.152, 0.502, 0.05),
      new THREE.Vector3(bSide * 0.148, 0.500, 0.20)
    ]);
    seat.add(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 12, 0.0028, 6, false), bluePipingMat));
  });

  // Inboard Seatbelt Latch Stalk next to center console (subtle red release button!)
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.036), materials.anodizedBlack);
  stalk.position.set(-sideSign * 0.215, 0.46, -0.08);
  stalk.rotation.z = sideSign * 0.12;
  seat.add(stalk);

  const releaseBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.014, 0.022),
    materials.brakeCaliper // Guards Red latch button!
  );
  releaseBtn.position.set(-sideSign * 0.222, 0.518, -0.08);
  seat.add(releaseBtn);

  // 3. Sculpted Organic S-Curve Backrest Assembly (sleek Porsche 992 Adaptive Sport Seats Plus silhouette!)
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.765, -0.19);
  backrestGroup.rotation.x = -0.22;

  // Hard Satin-Silver Porsche Sport Seats Plus Rear Backrest Shell with Sculpted Spine Ridge!
  const shellGeo = createErgonomicBackrestGeometry({
    height: 0.715,
    waistHalfW: 0.188,
    shoulderHalfW: 0.218,
    headHalfW: 0.095,
    depth: 0.058,
    cupping: 0.038,
    isShell: true
  });
  const shellMesh = new THREE.Mesh(shellGeo, materials.seatShellSilver);
  shellMesh.position.z = -0.013;
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  backrestGroup.add(shellMesh);

  // Main Sculpted Chalk White Nappa Leather Upholstered Backrest Body
  const backBodyGeo = createErgonomicBackrestGeometry({
    height: 0.705,
    waistHalfW: 0.182,
    shoulderHalfW: 0.212,
    headHalfW: 0.092,
    depth: 0.052,
    cupping: 0.042,
    isShell: false
  });
  const backMesh = new THREE.Mesh(backBodyGeo, materials.whiteLeatherSmooth);
  backMesh.position.z = 0.008;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  backrestGroup.add(backMesh);

  // 5 Plush Horizontal Perforated Chalk White Center Backrest Ribs with Recessed Stitch Channels
  for (let r = 0; r < 5; r++) {
    const ribW = 0.205 - Math.abs(r - 2) * 0.012;
    const ribGeo = new THREE.CapsuleGeometry(0.022, ribW, 8, 16);
    ribGeo.rotateZ(Math.PI / 2);
    ribGeo.scale(1.0, 1.12, 0.48);
    const rib = new THREE.Mesh(ribGeo, materials.whiteLeatherPerf);
    const ry = -0.205 + r * 0.082;
    const lumbarOut = Math.sin(Math.min(1, ((r + 0.5) / 5) * Math.PI)) * 0.014;
    rib.position.set(0, ry, 0.038 + lumbarOut);
    backrestGroup.add(rib);

    if (r < 4) {
      const crease = new THREE.Mesh(
        new THREE.BoxGeometry(ribW + 0.016, 0.0032, 0.0035),
        materials.leatherBlack
      );
      crease.position.set(0, ry + 0.041, 0.047 + lumbarOut * 0.9);
      backrestGroup.add(crease);
    }
  }

  // Sleek Swept Torso Lateral Bolsters blended seamlessly into the sculpted shoulders + Shark Blue Piping!
  [-1, 1].forEach((bSide) => {
    const sideBolsterGeo = new THREE.CapsuleGeometry(0.034, 0.34, 12, 18);
    sideBolsterGeo.scale(0.78, 1.0, 1.18);
    const sideBolster = new THREE.Mesh(sideBolsterGeo, materials.whiteLeatherSmooth);
    sideBolster.position.set(bSide * 0.168, -0.025, 0.044);
    sideBolster.rotation.z = bSide * -0.08;
    sideBolster.rotation.y = bSide * -0.30;
    sideBolster.castShadow = true;
    backrestGroup.add(sideBolster);

    // Shark Blue contrast leather piping tracing inner backrest seam
    const backPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bSide * 0.138, -0.23, 0.048),
      new THREE.Vector3(bSide * 0.146, -0.02, 0.064),
      new THREE.Vector3(bSide * 0.144, 0.14, 0.054),
      new THREE.Vector3(bSide * 0.082, 0.22, 0.036)
    ]);
    backrestGroup.add(new THREE.Mesh(new THREE.TubeGeometry(backPipeCurve, 18, 0.0026, 6, false), bluePipingMat));
  });

  // Flush Sculpted Integrated Headrest Cushion + Shark Blue "GTS" Embroidery
  const hrPadGeo = new THREE.SphereGeometry(0.078, 20, 16);
  hrPadGeo.scale(0.98, 1.06, 0.34);
  const hrPad = new THREE.Mesh(hrPadGeo, materials.whiteLeatherSmooth);
  hrPad.position.set(0, 0.282, 0.024);
  backrestGroup.add(hrPad);

  const gtsEmblem = new THREE.Mesh(new THREE.PlaneGeometry(0.102, 0.028), headrestMat);
  gtsEmblem.position.set(0, 0.284, 0.054);
  backrestGroup.add(gtsEmblem);

  // Outer Shoulder Metallic Seatbelt Guide Loop + Draped Black Nylon Seatbelt Webbing!
  const beltGuide = new THREE.Mesh(
    new THREE.TorusGeometry(0.019, 0.0048, 8, 18),
    materials.machinedAluminum
  );
  beltGuide.position.set(sideSign * 0.122, 0.215, 0.032);
  beltGuide.rotation.y = Math.PI / 2;
  backrestGroup.add(beltGuide);

  const beltStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sideSign * 0.122, 0.215, 0.026),
    new THREE.Vector3(sideSign * 0.132, 0.09, 0.058),
    new THREE.Vector3(sideSign * 0.138, -0.08, 0.060),
    new THREE.Vector3(sideSign * 0.152, -0.25, 0.032)
  ]);
  const beltGeo = new THREE.TubeGeometry(beltStrapCurve, 16, 0.012, 6, false);
  beltGeo.scale(1.0, 1.0, 0.24);
  backrestGroup.add(new THREE.Mesh(beltGeo, beltMat));

  seat.add(backrestGroup);
  return seat;
}

/**
 * Helper: builds the authentic 911 Cabriolet 2+2 Sculpted Chalk White Rear Jump Seats
 * tucked cleanly behind the front seats beneath the twin rollover hoops!
 */
function buildRearJumpSeats(materials, bluePipingMat, seatSmoothMat, seatPerfMat) {
  const rearGroup = new THREE.Group();
  rearGroup.name = 'Rear2Plus2Seats';
  const smoothMat = seatSmoothMat || materials.whiteLeatherSmooth;
  const perfMat = seatPerfMat || materials.whiteLeatherPerf;

  // Rear center carpet/leather tunnel divider
  const rearTunnel = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.26, 0.36),
    materials.leatherBlack
  );
  rearTunnel.position.set(0, 0.46, -0.49);
  rearGroup.add(rearTunnel);

  [-0.31, 0.31].forEach((rx) => {
    const rSeat = new THREE.Group();

    // Sculpted rear bucket cushion proportional to front seats
    const rCushGeo = new THREE.CapsuleGeometry(0.048, 0.28, 8, 14);
    rCushGeo.rotateZ(Math.PI / 2);
    rCushGeo.scale(1.0, 0.72, 2.1);
    const rCush = new THREE.Mesh(rCushGeo, perfMat);
    rCush.position.set(0, 0.43, -0.43);
    rSeat.add(rCush);

    // Sculpted folding rear backrest proportional to front seats
    const rBackGeo = new THREE.BoxGeometry(0.36, 0.34, 0.056);
    const rBack = new THREE.Mesh(rBackGeo, smoothMat);
    rBack.position.set(0, 0.61, -0.555);
    rBack.rotation.x = -0.14;
    rSeat.add(rBack);

    // Rounded upper rear backrest bolster lip
    const rTopGeo = new THREE.CapsuleGeometry(0.034, 0.28, 8, 14);
    rTopGeo.rotateZ(Math.PI / 2);
    const rTop = new THREE.Mesh(rTopGeo, smoothMat);
    rTop.position.set(0, 0.78, -0.580);
    rSeat.add(rTop);

    // 3 subtle perforated ribs on rear jump seat backrest
    for (let k = 0; k < 3; k++) {
      const ribGeo = new THREE.CapsuleGeometry(0.020, 0.22, 6, 12);
      ribGeo.rotateZ(Math.PI / 2);
      ribGeo.scale(1.0, 1.1, 0.45);
      const rib = new THREE.Mesh(ribGeo, perfMat);
      rib.position.set(0, 0.525 + k * 0.075, -0.522 - k * 0.011);
      rSeat.add(rib);
    }

    // Subtle blue piping across rear top crest
    const rPipe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.005, 0.005), bluePipingMat);
    rPipe.position.set(0, 0.808, -0.566);
    rSeat.add(rPipe);

    rSeat.position.x = rx;
    rearGroup.add(rSeat);
  });

  return rearGroup;
}

/**
 * Builds a realistic PDK gear selector.
 * - GT3 RS: gated lever with brushed-alloy surround, pleated Race-Tex gaiter, alloy shaft & collar,
 *   lathe-turned knob with release trigger and an illuminated P R N D M indicator strip.
 * - 992.2 GTS: compact toggle selector on a gloss-black pod with leather inlay, Park button
 *   and illuminated P R N D indicator.
 * Local origin sits on the console deck surface; +Z is forward, +X is the driver's left.
 */
function buildPdkShifter(materials, { isGt3Rs = true, accentHex = '#eab700' } = {}) {
  const g = new THREE.Group();
  g.name = isGt3Rs ? 'PdkLeverGT3RS' : 'PdkToggleGTS';

  const indicatorMat = (text, w, h) => {
    const tex = createDecalTexture(text, '#f1f5f9', '#07090d', 46);
    return new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: tex,
        emissiveIntensity: 0.7,
        roughness: 0.2
      })
    );
  };
  // Lays a decal flat on the deck, readable from the driver's seat
  const layFlat = (mesh) => {
    mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
    return mesh;
  };

  if (isGt3Rs) {
    // Recessed gate plate + four-sided brushed-alloy surround
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.004, 0.13), materials.glossBlack);
    plate.position.y = 0.002;
    g.add(plate);
    [-1, 1].forEach((s) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.142), materials.machinedAluminum);
      side.position.set(s * 0.0455, 0.004, 0);
      g.add(side);
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.097, 0.008, 0.006), materials.machinedAluminum);
      end.position.set(0, 0.004, s * 0.071);
      g.add(end);
    });

    const lever = new THREE.Group();
    lever.rotation.x = -0.12; // leans back toward the driver

    // Pleated Race-Tex gaiter (lathe profile with alternating folds)
    const gaiterPts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const fold = (i % 2 === 0 ? 0.0034 : -0.0006) * (1 - t * 0.7);
      gaiterPts.push(new THREE.Vector2(0.038 * (1 - t) + 0.0105 * t + fold, t * 0.072));
    }
    const gaiter = new THREE.Mesh(new THREE.LatheGeometry(gaiterPts, 28), materials.alcantara);
    gaiter.position.y = 0.004;
    lever.add(gaiter);

    // Contrast-stitched gaiter base ring
    const stitch = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0022, 6, 32), materials.pyroRedAccent);
    stitch.rotation.x = Math.PI / 2;
    stitch.position.y = 0.006;
    lever.add(stitch);

    // Alloy shaft + machined collar
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.03, 14), materials.machinedAluminum);
    shaft.position.y = 0.088;
    lever.add(shaft);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0105, 0.008, 20), materials.machinedAluminum);
    collar.position.y = 0.101;
    lever.add(collar);

    // Lathe-turned ergonomic knob
    const knobPts = [
      [0.0, 0.0], [0.0115, 0.0], [0.0145, 0.005], [0.0175, 0.018], [0.0205, 0.034],
      [0.0212, 0.044], [0.0185, 0.054], [0.012, 0.0605], [0.005, 0.0632], [0.0, 0.0636]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const knob = new THREE.Mesh(new THREE.LatheGeometry(knobPts, 32), materials.alcantara);
    knob.position.y = 0.105;
    knob.castShadow = true;
    lever.add(knob);

    // Knob crown insert with PDK shift pattern
    const crown = new THREE.Mesh(
      new THREE.CircleGeometry(0.0118, 24),
      new THREE.MeshStandardMaterial({
        map: createDecalTexture('+  M  −', '#e5e7eb', '#0b0d12', 64),
        roughness: 0.25,
        metalness: 0.2
      })
    );
    crown.rotation.set(-Math.PI / 2, 0, Math.PI);
    crown.position.y = 0.105 + 0.0637;
    lever.add(crown);

    // Accent-coloured release trigger on the knob's front face
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.006), materials.pyroRedAccent);
    trigger.position.set(0, 0.105 + 0.026, 0.0205);
    lever.add(trigger);

    g.add(lever);

    // Illuminated gear indicator strip ahead of the gate
    const strip = layFlat(indicatorMat('P  R  N  D  M', 0.085, 0.02));
    strip.position.set(0, 0.0045, 0.094);
    g.add(strip);
    const stripFrame = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.004, 0.026), materials.machinedAluminum);
    stripFrame.position.set(0, 0.002, 0.094);
    g.add(stripFrame);
  } else {
    // Rounded-rectangle pod outline shared by the alloy surround and gloss-black base
    const roundedRect = (w, d, r) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      const hd = d / 2;
      s.moveTo(-hw + r, -hd);
      s.lineTo(hw - r, -hd);
      s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r);
      s.quadraticCurveTo(hw, hd, hw - r, hd);
      s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r);
      s.lineTo(-hw, -hd + r);
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      return s;
    };
    const extrudeUp = (shape, depth, mat) => {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 3,
        curveSegments: 10
      });
      geo.rotateX(-Math.PI / 2);
      return new THREE.Mesh(geo, mat);
    };

    g.add(extrudeUp(roundedRect(0.084, 0.124, 0.016), 0.004, materials.machinedAluminum));
    const pod = extrudeUp(roundedRect(0.074, 0.114, 0.013), 0.011, materials.glossBlack);
    pod.position.y = 0.003;
    g.add(pod);

    // Sculpted toggle: side-profile paddle extruded across its width
    const profile = new THREE.Shape();
    profile.moveTo(-0.015, 0.0);
    profile.lineTo(0.015, 0.0);
    profile.quadraticCurveTo(0.02, 0.026, 0.011, 0.046);
    profile.quadraticCurveTo(0.0, 0.052, -0.012, 0.045);
    profile.quadraticCurveTo(-0.019, 0.024, -0.015, 0.0);
    const toggleGeo = new THREE.ExtrudeGeometry(profile, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 3,
      curveSegments: 12
    });
    toggleGeo.translate(0, 0, -0.011);
    toggleGeo.rotateY(-Math.PI / 2); // profile X -> +Z (forward)
    const toggle = new THREE.Mesh(toggleGeo, materials.machinedAluminum);
    toggle.position.set(0, 0.015, 0.006);
    toggle.rotation.x = 0.1;
    toggle.castShadow = true;
    g.add(toggle);

    // Leather grip inlay across the top of the toggle
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.006, 0.024), materials.leatherBlack || materials.alcantara);
    inlay.position.set(0, 0.064, 0.006);
    inlay.rotation.x = 0.1;
    g.add(inlay);

    // Illuminated P R N D indicator ahead of the toggle
    const strip = layFlat(indicatorMat('P  R  N  D', 0.058, 0.016));
    strip.position.set(0, 0.0148, 0.042);
    g.add(strip);

    // Park button aft of the toggle
    const parkBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.006, 20), materials.anodizedBlack);
    parkBtn.position.set(0, 0.0172, -0.036);
    g.add(parkBtn);
    const parkTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.008, 20),
      new THREE.MeshStandardMaterial({
        map: createDecalTexture('P', accentHex, '#0b0d12', 96),
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.25,
        roughness: 0.3
      })
    );
    parkTop.rotation.set(-Math.PI / 2, 0, Math.PI);
    parkTop.position.set(0, 0.0204, -0.036);
    g.add(parkTop);
  }

  return g;
}

/**
 * Helper: builds the detailed Porsche 992 Dashboard, 5-Dial Gauge Cluster, Sport Chrono Clock,
 * 10.9" PCM Screen, Toggle Switch Bank, Center Console, Steering Wheel, Door Cards & Drilled Pedals!
 */
function build992CockpitCore(materials, {
  isGt3Rs = true,
  accentHex = '#eab700',
  upperDashMat,
  lowerDashMat,
  trimWingMat,
  consoleSurfaceMat,
  armrestMat,
  doorInsertMat,
  doorHandleAccentMat,
  ambientLedMat
}) {
  const cockpit = new THREE.Group();
  cockpit.name = isGt3Rs ? 'GT3RSCockpitCore' : 'GTSCabrioletCockpitCore';

  // --- 1. Sculpted Multi-Tier 992 Horizontal Dashboard (tucked strictly inside the curved A-pillars & cowl!) ---
  const dashUpperShape = new THREE.Shape();
  dashUpperShape.moveTo(-0.58, -0.16);
  dashUpperShape.lineTo(0.58, -0.16);
  dashUpperShape.quadraticCurveTo(0.58, 0.08, 0.48, 0.18);
  dashUpperShape.quadraticCurveTo(0.0, 0.22, -0.48, 0.18);
  dashUpperShape.quadraticCurveTo(-0.58, 0.08, -0.58, -0.16);
  dashUpperShape.closePath();

  const dashUpperGeo = new THREE.ExtrudeGeometry(dashUpperShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 20
  });
  dashUpperGeo.rotateX(Math.PI / 2);
  dashUpperGeo.center();

  const dashUpper = new THREE.Mesh(dashUpperGeo, upperDashMat);
  dashUpper.position.set(0, 0.785, 0.50);
  dashUpper.castShadow = true;
  dashUpper.receiveShadow = true;
  cockpit.add(dashUpper);

  // Lower sculpted dash knee fascia & passenger glovebox (tucked strictly inside fenders — zero poke-through!)
  const dashLower = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 0.13, 0.20),
    lowerDashMat
  );
  dashLower.position.set(0, 0.635, 0.45);
  cockpit.add(dashLower);

  // Iconic Porsche 992 Horizontal Architectural Trim Wing spanning dash width (Carbon on GT3 RS / Brushed Alum on GTS)
  const trimWing = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 0.024, 0.040),
    trimWingMat
  );
  trimWing.position.set(0, 0.732, 0.355);
  cockpit.add(trimWing);

  // Subtle accent ambient light / contrast stitch line beneath horizontal dash wing
  const dashStitch = new THREE.Mesh(
    new THREE.BoxGeometry(1.10, 0.005, 0.012),
    ambientLedMat
  );
  dashStitch.position.set(0, 0.718, 0.348);
  cockpit.add(dashStitch);

  // --- 2. Sculpted Driver Instrument Binnacle, 5-Dial Glowing Gauge Cluster & Windshield Driver HUD (+X = Driver!) ---
  const binnacleGeo = new THREE.CylinderGeometry(0.165, 0.175, 0.18, 24, 1, false, 0, Math.PI);
  binnacleGeo.rotateZ(Math.PI / 2);
  binnacleGeo.rotateY(Math.PI / 2);
  binnacleGeo.scale(1.52, 0.58, 1.0);
  const binnacle = new THREE.Mesh(binnacleGeo, upperDashMat);
  binnacle.position.set(0.32, 0.822, 0.48);
  cockpit.add(binnacle);

  const gaugeTex = createGaugeClusterTexture({ accentHex, mode: isGt3Rs ? 'gt3rs' : 'gts' });
  const gaugeMat = new THREE.MeshStandardMaterial({
    map: gaugeTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: gaugeTex,
    emissiveIntensity: 1.08,
    roughness: 0.12
  });
  const gaugeScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.108), gaugeMat);
  gaugeScreen.position.set(0.32, 0.806, 0.384);
  gaugeScreen.rotation.y = Math.PI;
  gaugeScreen.rotation.x = -0.18;
  cockpit.add(gaugeScreen);

  // Recessed Optical HUD Projector Cavity on Driver Upper Dash + Glowing Holographic Windshield Driver HUD!
  const hudWell = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.016, 0.075),
    materials.glossBlack
  );
  hudWell.position.set(0.32, 0.824, 0.60);
  cockpit.add(hudWell);

  const hudLens = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.052),
    new THREE.MeshStandardMaterial({
      color: '#0a1628',
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.75,
      roughness: 0.08
    })
  );
  hudLens.rotation.x = -Math.PI / 2;
  hudLens.position.set(0.32, 0.833, 0.60);
  cockpit.add(hudLens);

  const hudTex = createDriverHUDTexture({ isGt3Rs, accentHex });
  const hudProjection = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.085),
    new THREE.MeshBasicMaterial({
      map: hudTex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  // Sits low, just above the binnacle, tilted parallel to (and ~4 cm inside) the raked windshield glass
  hudProjection.position.set(0.32, 0.93, 0.62);
  hudProjection.rotation.y = Math.PI;
  hudProjection.rotation.x = 0.6;
  hudProjection.renderOrder = 12;
  cockpit.add(hudProjection);

  // --- 3. Detailed Porsche Sport Chrono Stopwatch Pod dead-center atop dashboard ---
  const chronoGroup = new THREE.Group();
  const chronoPod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.056, 24),
    materials.glossBlack
  );
  chronoPod.rotation.x = Math.PI / 2;
  chronoGroup.add(chronoPod);

  const chronoBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.035, 0.004, 8, 24),
    materials.machinedAluminum
  );
  chronoBezel.position.z = -0.028;
  chronoGroup.add(chronoBezel);

  const chronoTex = createSportChronoTexture(accentHex);
  const chronoFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.033, 24),
    new THREE.MeshStandardMaterial({
      map: chronoTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: chronoTex,
      emissiveIntensity: 0.55,
      roughness: 0.12
    })
  );
  chronoFace.position.z = -0.0295;
  chronoFace.rotation.y = Math.PI;
  chronoGroup.add(chronoFace);

  chronoGroup.position.set(0, 0.876, 0.56);
  chronoGroup.rotation.x = 0.14;
  cockpit.add(chronoGroup);

  // --- 4. Flush 10.9" Porsche PCM Infotainment Screen + 5-Toggle Switch Bank & Slatted Vents ---
  const pcmFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.305, 0.152, 0.018),
    materials.glossBlack
  );
  pcmFrame.position.set(0, 0.742, 0.358);
  pcmFrame.rotation.x = -0.16;
  cockpit.add(pcmFrame);

  const pcmTex = createPCMTexture({ mode: isGt3Rs ? 'gt3rs' : 'gts', accentHex });
  const pcmScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.285, 0.135),
    new THREE.MeshStandardMaterial({
      map: pcmTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: pcmTex,
      emissiveIntensity: 0.82,
      roughness: 0.14
    })
  );
  pcmScreen.position.set(0, 0.742, 0.347);
  pcmScreen.rotation.y = Math.PI;
  pcmScreen.rotation.x = 0.16;
  cockpit.add(pcmScreen);

  // Iconic 5 Porsche 992 metallic toggle switches directly under the PCM display!
  for (let t = -2; t <= 2; t++) {
    const toggle = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.024, 0.018),
      materials.machinedAluminum
    );
    toggle.position.set(t * 0.034, 0.654, 0.352);
    toggle.rotation.x = 0.28;
    cockpit.add(toggle);
  }

  // Dual center + outer A/C air vents with metallic frames
  [-0.48, -0.07, 0.07, 0.48].forEach((vx, idx) => {
    const isOuter = idx === 0 || idx === 3;
    const ventFrame = new THREE.Mesh(
      new THREE.BoxGeometry(isOuter ? 0.10 : 0.10, 0.042, 0.018),
      materials.anodizedBlack
    );
    ventFrame.position.set(vx, isOuter ? 0.732 : 0.616, 0.355);
    cockpit.add(ventFrame);

    const ventBar = new THREE.Mesh(
      new THREE.BoxGeometry(isOuter ? 0.088 : 0.088, 0.005, 0.022),
      materials.machinedAluminum
    );
    ventBar.position.set(vx, isOuter ? 0.732 : 0.616, 0.352);
    cockpit.add(ventBar);
  });

  // 5 physical rocker/toggle switches directly below the 10.9" PCM screen + horizontal metallic dash trim strip
  for (let i = 0; i < 5; i++) {
    const sx = -0.08 + i * 0.04;
    const swBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.014, 0.018),
      materials.anodizedBlack
    );
    swBase.position.set(sx, 0.680, 0.346);
    cockpit.add(swBase);

    const swTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.005, 0.012),
      materials.machinedAluminum
    );
    swTip.position.set(sx, 0.684, 0.340);
    cockpit.add(swTip);
  }

  const dashTrimStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.010, 0.016),
    isGt3Rs ? materials.carbonGloss : materials.machinedAluminum
  );
  dashTrimStrip.position.set(-0.14, 0.698, 0.348);
  cockpit.add(dashTrimStrip);

  // Flanked defroster / speaker grilles next to the Sport Chrono stopwatch
  [-0.105, 0.105].forEach((gx) => {
    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.006, 0.048),
      materials.anodizedBlack
    );
    grille.position.set(gx, 0.858, 0.56);
    grille.rotation.y = gx > 0 ? -0.18 : 0.18;
    cockpit.add(grille);
  });

  // --- 5. Sloped 992 Center Console Waterfall, Shifter & Sculpted Armrest ---
  const consoleBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.245, 0.27, 1.06),
    materials.leatherBlack || materials.alcantara
  );
  consoleBase.position.set(0, 0.50, 0.06);
  cockpit.add(consoleBase);

  // Two-tone knee bolster pads flanking the forward center console tunnel
  [-0.132, 0.132].forEach((kx) => {
    const kneeGeo = new THREE.CapsuleGeometry(0.024, 0.32, 8, 12);
    kneeGeo.rotateX(Math.PI / 2);
    kneeGeo.scale(0.65, 1.8, 1.0);
    const kneePad = new THREE.Mesh(kneeGeo, lowerDashMat);
    kneePad.position.set(kx, 0.54, 0.24);
    cockpit.add(kneePad);
  });

  // Sloped upper console bridge (Carbon on GT3 RS / Gloss Black Haptic Deck on GTS)
  const consoleDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.205, 0.022, 0.64),
    consoleSurfaceMat
  );
  consoleDeck.position.set(0, 0.642, 0.15);
  consoleDeck.rotation.x = -0.05;
  cockpit.add(consoleDeck);

  // Realistic PDK selector (GT3 RS gated lever / 992.2 GTS toggle) sitting on the sloped console deck
  const shifter = buildPdkShifter(materials, { isGt3Rs, accentHex });
  shifter.position.set(0, 0.654, 0.16);
  shifter.rotation.x = -0.05;
  cockpit.add(shifter);

  if (isGt3Rs) {
    // Brushed metallic / carbon outer surround rails framing the console deck
    [-0.096, 0.096].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.016, 0.58),
        materials.machinedAluminum
      );
      rail.position.set(rx, 0.648, 0.14);
      rail.rotation.x = -0.05;
      cockpit.add(rail);
    });

    // Forward row of 4 tactile console buttons ahead of the shifter
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.008, 0.022),
        materials.anodizedBlack
      );
      btn.position.set(-0.052 + b * 0.035, 0.660, 0.275);
      btn.rotation.x = -0.05;
      cockpit.add(btn);
    }

    // Yellow "GT3 RS" console badge aft of the shifter
    const consoleBadgeTex = createDecalTexture('GT3 RS', '#f0c200', '#111318', 48);
    const consoleBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.072, 0.022),
      new THREE.MeshStandardMaterial({
        map: consoleBadgeTex,
        roughness: 0.4,
        metalness: 0.2
      })
    );
    consoleBadge.rotation.x = -Math.PI / 2 - 0.05;
    consoleBadge.position.set(0, 0.654, 0.045);
    cockpit.add(consoleBadge);

    // Rear storage cubby + electronic parking brake switch (P)
    const cubby = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.012, 0.11),
      materials.matteBlack
    );
    cubby.position.set(0, 0.644, -0.045);
    cubby.rotation.x = -0.05;
    cockpit.add(cubby);

    const epbSwitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.008, 0.016),
      materials.machinedAluminum
    );
    epbSwitch.position.set(0, 0.650, -0.105);
    epbSwitch.rotation.x = -0.05;
    cockpit.add(epbSwitch);
  } else {
    // Carrera 4 GTS: forward row of 4 tactile console buttons + electronic parking brake (P) switch aft of cupholder
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.008, 0.022),
        materials.anodizedBlack
      );
      btn.position.set(-0.052 + b * 0.035, 0.660, 0.275);
      btn.rotation.x = -0.05;
      cockpit.add(btn);
    }

    const epbSwitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.008, 0.018),
      materials.machinedAluminum
    );
    epbSwitch.position.set(0, 0.650, -0.075);
    epbSwitch.rotation.x = -0.05;
    cockpit.add(epbSwitch);
  }

  // Cup-holder ring & knurled volume dial aft of shifter
  const cupRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.004, 8, 22),
    materials.machinedAluminum
  );
  cupRing.rotation.x = Math.PI / 2;
  cupRing.position.set(0, 0.652, -0.02);
  cockpit.add(cupRing);

  const cupWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.032, 0.02, 18),
    materials.matteBlack
  );
  cupWell.position.set(0, 0.642, -0.02);
  cockpit.add(cupWell);

  // Sculpted Center Console Armrest Pad
  const armrestGeo = new THREE.CapsuleGeometry(0.072, 0.25, 10, 18);
  armrestGeo.rotateX(Math.PI / 2);
  armrestGeo.scale(1.38, 0.42, 1.0);
  const armrest = new THREE.Mesh(armrestGeo, armrestMat);
  armrest.position.set(0, 0.658, -0.22);
  armrest.castShadow = true;
  cockpit.add(armrest);

  // --- 6. Authentic Porsche 992 Steering Wheel, Column, Stalks, PDK Paddles & Mode Dials ---
  const wheelGroup = new THREE.Group();

  // Contoured thick motorsport Alcantara rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.160, 0.0175, 14, 36),
    materials.alcantara
  );
  wheelGroup.add(rim);

  // Sculpted 9-o'clock & 3-o'clock ergonomic thumb bolsters
  [-1, 1].forEach((s) => {
    const thumb = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 10),
      materials.alcantara
    );
    thumb.scale.set(0.85, 1.45, 0.95);
    thumb.position.set(s * 0.148, 0.035, 0.004);
    wheelGroup.add(thumb);
  });

  // 12-o'clock motorsport centering stripe (Yellow on GT3 RS, Red on GTS)
  const topMarkMat = isGt3Rs
    ? new THREE.MeshStandardMaterial({ color: new THREE.Color('#f0c200'), roughness: 0.45, metalness: 0.05 })
    : materials.pyroRedAccent;
  const topMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.020, 0.038, 0.038),
    topMarkMat
  );
  topMark.position.set(0, 0.160, 0);
  wheelGroup.add(topMark);

  // Leather circular airbag boss + brushed metallic trim ring + gold Porsche crest
  const airbag = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.052, 0.038, 24),
    materials.leatherBlack || materials.alcantara
  );
  airbag.rotation.x = Math.PI / 2;
  wheelGroup.add(airbag);

  const airbagRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.050, 0.0035, 8, 24),
    materials.machinedAluminum
  );
  airbagRing.position.z = -0.019;
  wheelGroup.add(airbagRing);

  const wheelCrest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 0.005, 6),
    materials.anodizedGold
  );
  wheelCrest.rotation.x = Math.PI / 2;
  wheelCrest.position.z = -0.021;
  wheelGroup.add(wheelCrest);

  // Open 3-spoke sculpted brushed-aluminum/carbon Porsche steering spokes + multifunction thumb pods
  [0, Math.PI, -Math.PI / 2].forEach((ang) => {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.024, 0.014),
      isGt3Rs ? materials.carbonGloss : materials.machinedAluminum
    );
    sp.position.set(Math.cos(ang) * 0.088, Math.sin(ang) * 0.088, 0.004);
    sp.rotation.z = ang;
    wheelGroup.add(sp);
  });

  [-1, 1].forEach((sx) => {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.026, 0.016),
      materials.anodizedBlack
    );
    pod.position.set(sx * 0.095, 0.002, -0.005);
    wheelGroup.add(pod);

    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.016, 10),
      materials.machinedAluminum
    );
    roller.position.set(sx * 0.095, 0.002, -0.014);
    wheelGroup.add(roller);
  });

  // Signature Porsche Rotary Drive Mode Dials (4 dials on GT3 RS! 1 Sport Response dial on Carrera 4 GTS!)
  const dialPositions = isGt3Rs
    ? [
        [-0.082, -0.058], // Drive Mode
        [0.082, -0.058],  // PASM Compression/Rebound
        [-0.092, 0.048],  // PTV+ Diff
        [0.092, 0.048]    // TC / ESC
      ]
    : [[-0.078, -0.058]];

  dialPositions.forEach(([dx, dy]) => {
    const dialBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.018, 16),
      materials.anodizedBlack
    );
    dialBody.rotation.x = Math.PI / 2;
    dialBody.position.set(dx, dy, -0.010);
    wheelGroup.add(dialBody);

    const dialRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0028, 6, 16),
      materials.pyroRedAccent
    );
    dialRing.position.set(dx, dy, -0.019);
    wheelGroup.add(dialRing);
  });

  // Machined Aluminum Magnetic PDK Shift Paddles tucked behind left/right spokes
  [-1, 1].forEach((pSide) => {
    const paddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.085, 0.006),
      materials.machinedAluminum
    );
    paddle.position.set(pSide * 0.105, 0.018, 0.032);
    paddle.rotation.z = pSide * -0.14;
    wheelGroup.add(paddle);
  });

  // Steering column shroud & turn/wiper stalks extending cleanly into dash
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.052, 0.18, 16),
    materials.anodizedBlack
  );
  column.rotation.x = Math.PI / 2;
  column.position.set(0, 0, 0.10);
  wheelGroup.add(column);

  [-1, 1].forEach((s) => {
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0065, 0.095, 8),
      materials.anodizedBlack
    );
    stalk.rotation.z = Math.PI / 2 + s * 0.18;
    stalk.position.set(s * 0.078, 0.015, 0.068);
    wheelGroup.add(stalk);
  });

  // Natural ergonomic driving angle: tilted 15 degrees UPWARD toward the driver (column rises out of dash)
  wheelGroup.position.set(0.32, 0.755, 0.24);
  wheelGroup.rotation.x = THREE.MathUtils.degToRad(15);
  cockpit.add(wheelGroup);

  // --- 7. Sculpted Inner Door Panels (Left & Right) with Speaker Grilles, Armrests & Pull Straps ---
  const speakerTex = createSpeakerGrilleTexture();
  const speakerMat = new THREE.MeshStandardMaterial({
    map: speakerTex,
    metalness: 0.78,
    roughness: 0.30
  });

  [-1, 1].forEach((side) => {
    const doorCard = new THREE.Group();

    // Base leather door panel card tucked strictly INSIDE & BELOW the painted exterior door beltline!
    const cardBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.30, 0.96),
      upperDashMat
    );
    cardBase.position.set(side * 0.618, 0.525, 0.01);
    doorCard.add(cardBase);

    // Sculpted Two-Tone Center Door Insert (Chalk White on Cabriolet, Race-Tex on GT3 RS)
    const centerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.16, 0.80),
      doorInsertMat
    );
    centerPanel.position.set(side * 0.596, 0.535, 0.01);
    doorCard.add(centerPanel);

    // Horizontal Metallic/Carbon Door Spear Trim Strip
    const doorSpear = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.020, 0.78),
      trimWingMat
    );
    doorSpear.position.set(side * 0.592, 0.635, 0.02);
    doorCard.add(doorSpear);

    // Sculpted Padded Door Armrest
    const dArmGeo = new THREE.CapsuleGeometry(0.024, 0.38, 8, 12);
    dArmGeo.rotateX(Math.PI / 2);
    dArmGeo.scale(1.05, 0.70, 1.0);
    const dArm = new THREE.Mesh(dArmGeo, doorInsertMat);
    dArm.position.set(side * 0.582, 0.525, -0.02);
    doorCard.add(dArm);

    // Door Handle: Iconic GT3 RS Yellow Fabric Pull-Loop vs Brushed Aluminum Carrera Lever!
    if (isGt3Rs) {
      const pullLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.0055, 6, 16, Math.PI),
        doorHandleAccentMat
      );
      pullLoop.rotation.y = Math.PI / 2;
      pullLoop.rotation.z = side * 0.4;
      pullLoop.position.set(side * 0.584, 0.585, 0.22);
      doorCard.add(pullLoop);
    } else {
      const doorLever = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.016, 0.10),
        materials.machinedAluminum
      );
      doorLever.position.set(side * 0.586, 0.585, 0.22);
      doorCard.add(doorLever);
    }

    // Circular Brushed-Aluminum Burmester / Bose Door Midrange & Tweeter Speaker Grilles
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.008, 22), speakerMat);
    woofer.rotation.z = Math.PI / 2;
    woofer.position.set(side * 0.592, 0.445, 0.30);
    doorCard.add(woofer);

    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18), speakerMat);
    mid.rotation.z = Math.PI / 2;
    mid.position.set(side * 0.590, 0.60, 0.34);
    doorCard.add(mid);

    cockpit.add(doorCard);
  });

  // --- 8. Textured Carpet Floor Mats & Drilled Brushed-Aluminum Sport Pedals ---
  [-0.33, 0.33].forEach((mx) => {
    const matBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.012, 0.56),
      materials.alcantara
    );
    matBase.position.set(mx, 0.348, 0.36);
    cockpit.add(matBase);

    // Subtle colored border piping around floor mat
    const matBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.432, 0.008, 0.572),
      isGt3Rs ? materials.pyroRedAccent : materials.whiteLeatherSmooth || materials.machinedAluminum
    );
    matBorder.position.set(mx, 0.345, 0.36);
    cockpit.add(matBorder);
  });

  // Driver-side Drilled Aluminum Pedals (Dead Pedal, Brake Pedal, Floor-Hinged Porsche Accelerator!)
  const deadPedal = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.16, 0.014),
    materials.machinedAluminum
  );
  deadPedal.position.set(0.49, 0.45, 0.61);
  deadPedal.rotation.x = -0.52;
  cockpit.add(deadPedal);

  const brakePedal = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.075, 0.014),
    materials.machinedAluminum
  );
  brakePedal.position.set(0.35, 0.47, 0.56);
  brakePedal.rotation.x = -0.35;
  cockpit.add(brakePedal);

  const gasPedal = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.165, 0.014),
    materials.machinedAluminum
  );
  gasPedal.position.set(0.22, 0.45, 0.59);
  gasPedal.rotation.x = -0.45;
  cockpit.add(gasPedal);

  // Rubber grip strips on brushed-aluminum sport pedals
  [
    { x: 0.49, y: 0.45, z: 0.602, w: 0.010, h: 0.125, rx: -0.52, count: 3, dx: 0.018 },
    { x: 0.35, y: 0.47, z: 0.552, w: 0.010, h: 0.055, rx: -0.35, count: 4, dx: 0.020 },
    { x: 0.22, y: 0.45, z: 0.582, w: 0.008, h: 0.130, rx: -0.45, count: 3, dx: 0.013 }
  ].forEach((p) => {
    const startX = p.x - ((p.count - 1) * p.dx) / 2;
    for (let i = 0; i < p.count; i++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(p.w, p.h, 0.004),
        materials.anodizedBlack
      );
      strip.position.set(startX + i * p.dx, p.y, p.z);
      strip.rotation.x = p.rx;
      cockpit.add(strip);
    }
  });

  // Seat the whole dashboard (binnacle, gauges, HUD, PCM, vents, chrono) lower so its top sits just above
  // the door beltline like a real 911, and drop the centre console & steering wheel to match.
  const DASH_DROP = 0.06;
  const CONSOLE_DROP = 0.04;
  const WHEEL_DROP = 0.03;
  cockpit.children.forEach((child) => {
    const p = child.position;
    if (child === wheelGroup) {
      p.y -= WHEEL_DROP;
    } else if (p.z >= 0.33 && p.y >= 0.6) {
      p.y -= DASH_DROP;
    } else if (Math.abs(p.x) < 0.2 && p.z < 0.33 && p.y > 0.45) {
      p.y -= CONSOLE_DROP;
    }
  });

  return cockpit;
}

/**
 * Builds the complete, photorealistic Porsche 911 GT3 RS (992 Weissach) Motorsport Cockpit:
 * - Sculpted Carbon Full-Bucket Seats with Race-Tex ribs, yellow stitching & 6-point Schroth harnesses
 * - 992 GT3 RS 4-Dial Steering Wheel, 5-Dial 9,000 RPM Gauge Cluster, Sport Chrono & Track PCM
 * - Motorsport PDK Shifter, Yellow Fabric Door Pull Straps, Drilled Pedals & Weissach Clubsport Roll Cage
 */
export function buildGt3RsInterior(materials) {
  const group = new THREE.Group();
  group.name = 'GT3RSInterior';

  // Dedicated procedural Charcoal Perforated Race-Tex & Fine Black Nappa Leather materials
  const raceTexTex = createUpholsteryTextures({
    baseHex: '#1b1d23',
    grainRange: [24, 42],
    perfColor: 'rgba(8, 9, 12, 0.65)',
    perforated: true,
    seed: 9923
  });
  const raceTexPerfMat = new THREE.MeshPhysicalMaterial({
    name: 'M_GT3RS_RaceTexPerf',
    color: new THREE.Color('#23262e'),
    map: raceTexTex.map,
    bumpMap: raceTexTex.bumpMap,
    bumpScale: 0.0032,
    metalness: 0.02,
    roughness: 0.88,
    envMapIntensity: 0.34
  });

  const leatherBlackMat = new THREE.MeshPhysicalMaterial({
    name: 'M_GT3RS_LeatherBlack',
    color: new THREE.Color('#181a20'),
    normalMap: materials.alcantara.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    metalness: 0.04,
    roughness: 0.52,
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.58
  });

  const yellowStitchMat = new THREE.MeshStandardMaterial({
    name: 'M_GT3RS_YellowStitch',
    color: new THREE.Color('#f0c200'),
    roughness: 0.45,
    metalness: 0.05
  });

  const headrestTex = createDecalTexture('GT3 RS', '#f0c200', 'transparent', 60);
  const headrestMat = new THREE.MeshStandardMaterial({
    map: headrestTex,
    transparent: true,
    roughness: 0.55,
    depthWrite: false
  });

  // Cockpit floor pan carpet inside the carved GT3 RS greenhouse tub
  const tubFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.30, 0.04, 1.48),
    materials.alcantara
  );
  tubFloor.position.set(0, 0.33, -0.02);
  group.add(tubFloor);

  // Rear carpet shelf behind seats beneath the Weissach roll cage
  const rearShelf = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.05, 0.72),
    materials.alcantara
  );
  rearShelf.position.set(0, 0.54, -0.82);
  group.add(rearShelf);

  // Core 992 GT3 RS Dashboard, Gauges, PCM, 4-Dial Wheel, Console, Door Cards & Pedals
  const cockpitCore = build992CockpitCore(materials, {
    isGt3Rs: true,
    accentHex: '#f0c200',
    upperDashMat: materials.alcantara,
    lowerDashMat: leatherBlackMat,
    trimWingMat: materials.carbonGloss,
    consoleSurfaceMat: materials.carbonSatin,
    armrestMat: materials.alcantara,
    doorInsertMat: raceTexPerfMat,
    doorHandleAccentMat: materials.pyroRedAccent,
    ambientLedMat: yellowStitchMat
  });
  group.add(cockpitCore);

  // Twin Sculpted Carbon Full-Bucket Motorsport Seats (Driver +X, Passenger -X)
  [-1, 1].forEach((sideSign) => {
    const seat = buildCarbonBucketSeat(materials, {
      sideSign,
      yellowStitchMat,
      raceTexPerfMat,
      leatherBlackMat,
      headrestMat
    });
    seat.position.set(sideSign * 0.325, -0.04, -0.05);
    seat.scale.y = 0.88;
    group.add(seat);
  });

  // Upgraded Weissach Clubsport Carbon/Titanium Rear Roll Cage with Harness Bar & Rear Diagonal X-Brace!
  const cageMat = materials.carbonSatin;
  const makeTube = (pts, r = 0.020) => {
    const curve =
      pts.length === 2
        ? new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[1]))
        : new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length > 2 ? 28 : 6, r, 10, false), cageMat);
    mesh.castShadow = true;
    return mesh;
  };

  // Continuous curved main roll hoop hugging the lowered 911 GT3 RS greenhouse contour
  group.add(
    makeTube(
      [
        [-0.54, 0.44, -0.56],
        [-0.51, 0.83, -0.56],
        [-0.43, 0.968, -0.56],
        [0.0, 0.992, -0.56],
        [0.43, 0.968, -0.56],
        [0.51, 0.83, -0.56],
        [0.54, 0.44, -0.56]
      ],
      0.021
    )
  );
  // Horizontal Shoulder Harness Bar (where the 6-point Schroth harnesses wrap cleanly!)
  group.add(makeTube([[-0.52, 0.81, -0.56], [0.52, 0.81, -0.56]], 0.017));
  // Diagonal X-brace
  group.add(makeTube([[-0.44, 0.955, -0.56], [0.50, 0.56, -0.56]], 0.016));
  group.add(makeTube([[0.44, 0.955, -0.56], [-0.50, 0.56, -0.56]], 0.016));
  // Rearward struts to rear shock towers + rear cross-bar
  group.add(makeTube([[-0.43, 0.950, -0.56], [-0.48, 0.64, -1.20]], 0.018));
  group.add(makeTube([[0.43, 0.950, -0.56], [0.48, 0.64, -1.20]], 0.018));
  group.add(makeTube([[-0.48, 0.64, -1.20], [0.48, 0.64, -1.20]], 0.015));

  // Interior rear-view mirror on stalk hanging cleanly inside lowered windshield top center
  const rvm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.046, 0.022), materials.glossBlack);
  rvm.position.set(0, 0.972, 0.34);
  group.add(rvm);

  // Red motorsport fire extinguisher mounted transversely in front of the passenger seat (-X)
  const extGroup = new THREE.Group();
  const extBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.24, 16),
    materials.pyroRedAccent
  );
  extBody.rotation.z = Math.PI / 2;
  extGroup.add(extBody);

  const extValve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.042, 12),
    materials.anodizedBlack
  );
  extValve.rotation.z = Math.PI / 2;
  extValve.position.x = 0.138;
  extGroup.add(extValve);

  [-0.06, 0.06].forEach((bx) => {
    const bracket = new THREE.Mesh(
      new THREE.TorusGeometry(0.040, 0.004, 6, 16),
      materials.machinedAluminum
    );
    bracket.rotation.y = Math.PI / 2;
    bracket.position.x = bx;
    extGroup.add(bracket);
  });

  extGroup.position.set(-0.325, 0.372, 0.16);
  group.add(extGroup);

  return group;
}

/**
 * Builds the complete, photorealistic Shark Blue 911 Carrera 4 GTS Cabriolet Open-Air Luxury Cockpit:
 * - Sculpted Chalk White Perforated Nappa Leather 18-Way Adaptive Sport Seats Plus + Satin-Silver Shells
 * - Authentic 2+2 Chalk White Rear Jump Seats behind front seats
 * - Two-Tone Black & Chalk White 992.2 Dashboard, 5-Dial T-Hybrid Cluster, Sport Chrono & PCM
 * - GT Sport Alcantara Wheel with Sport Response Dial, Two-Tone Door Cards, Burmester Grilles & Pedals
 */
export function buildCarrera4GtsCabrioletInterior(materials) {
  const group = new THREE.Group();
  group.name = 'CabrioletInterior';

  const bluePipingMat = new THREE.MeshStandardMaterial({
    name: 'M_GTS_SharkBluePiping',
    color: new THREE.Color('#1982ff'),
    roughness: 0.42,
    metalness: 0.12
  });

  const beltMat = new THREE.MeshStandardMaterial({
    name: 'M_GTS_SeatbeltWebbing',
    color: new THREE.Color('#14171e'),
    roughness: 0.78,
    metalness: 0.04
  });

  const gtsHeadrestTex = createDecalTexture('GTS', '#0c63d4', 'transparent', 68);
  const gtsHeadrestMat = new THREE.MeshStandardMaterial({
    map: gtsHeadrestTex,
    transparent: true,
    roughness: 0.55,
    depthWrite: false
  });

  const ambientBlueLedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38bdf8'),
    emissive: new THREE.Color('#1a8cff'),
    emissiveIntensity: 1.35,
    roughness: 0.2
  });

  const slateBlueLeatherMat = new THREE.MeshPhysicalMaterial({
    name: 'M_GTS_SlateBlueLeather',
    color: new THREE.Color('#26384e'),
    normalMap: materials.alcantara.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    metalness: 0.04,
    roughness: 0.46,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.62
  });

  const slateBluePerfMat = new THREE.MeshPhysicalMaterial({
    name: 'M_GTS_SlateBluePerf',
    color: new THREE.Color('#2a3e56'),
    normalMap: materials.alcantara.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    metalness: 0.03,
    roughness: 0.56,
    clearcoat: 0.10,
    envMapIntensity: 0.52
  });

  const gtsMaterials = {
    ...materials,
    whiteLeatherSmooth: slateBlueLeatherMat,
    whiteLeatherPerf: slateBluePerfMat
  };

  // Core Two-Tone 992.2 Luxury Dashboard, Gauges, PCM, GT Sport Wheel, Console, Door Cards & Pedals
  const cockpitCore = build992CockpitCore(gtsMaterials, {
    isGt3Rs: false,
    accentHex: '#1a8cff',
    upperDashMat: slateBlueLeatherMat,
    lowerDashMat: slateBlueLeatherMat,
    trimWingMat: materials.machinedAluminum,
    consoleSurfaceMat: materials.glossBlack,
    armrestMat: slateBlueLeatherMat,
    doorInsertMat: slateBluePerfMat,
    doorHandleAccentMat: materials.machinedAluminum,
    ambientLedMat: ambientBlueLedMat
  });
  group.add(cockpitCore);

  // Twin Sculpted Chalk White 18-Way Adaptive Sport Seats Plus (Driver +X, Passenger -X)
  [-1, 1].forEach((sideSign) => {
    const seat = buildAdaptiveSportSeatPlus(materials, {
      sideSign,
      bluePipingMat,
      headrestMat: gtsHeadrestMat,
      beltMat
    });
    seat.position.set(sideSign * 0.325, -0.04, -0.02);
    seat.scale.set(1.0, 0.86, 1.0);
    group.add(seat);
  });

  // Authentic 911 Cabriolet 2+2 Chalk White Rear Jump Seats proportional to the front seats!
  const rearJumpSeats = buildRearJumpSeats(materials, bluePipingMat);
  rearJumpSeats.position.y = -0.02;
  rearJumpSeats.scale.set(1.02, 0.94, 1.02);
  group.add(rearJumpSeats);

  return group;
}
