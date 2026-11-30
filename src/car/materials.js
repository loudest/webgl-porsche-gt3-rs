import * as THREE from 'three';

/**
 * Deterministic PRNG for reproducible procedural micro-textures.
 */
function createRand(seed = 1337) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB normal map texture.
 */
function heightCanvasToNormalTexture(heightCanvas, strength = 2.4, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d');
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates high-resolution 512x512 2x2 diagonal twill carbon fiber Albedo, Normal & Roughness maps.
 */
function createCarbonFiberTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#090b0e';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#606060';
  rCtx.fillRect(0, 0, size, size);

  const cell = 16;
  const rand = createRand(992);

  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const diag = (ix + iy) % 4;
      const isWarp = diag < 2;

      const gradC = isWarp
        ? cCtx.createLinearGradient(x, y, x + cell, y)
        : cCtx.createLinearGradient(x, y, x, y + cell);

      if (isWarp) {
        gradC.addColorStop(0, '#141820');
        gradC.addColorStop(0.28, '#38404d');
        gradC.addColorStop(0.5, '#566070');
        gradC.addColorStop(0.72, '#343b47');
        gradC.addColorStop(1, '#12161d');
      } else {
        gradC.addColorStop(0, '#0c0f14');
        gradC.addColorStop(0.3, '#222730');
        gradC.addColorStop(0.5, '#343b46');
        gradC.addColorStop(0.7, '#1f242c');
        gradC.addColorStop(1, '#0b0e12');
      }
      cCtx.fillStyle = gradC;
      cCtx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

      // Fine individual carbon filament striations inside each tow
      cCtx.strokeStyle = 'rgba(255,255,255,0.06)';
      cCtx.lineWidth = 0.7;
      for (let f = 2; f < cell - 1; f += 3) {
        cCtx.beginPath();
        if (isWarp) {
          cCtx.moveTo(x + 1, y + f);
          cCtx.lineTo(x + cell - 1, y + f);
        } else {
          cCtx.moveTo(x + f, y + 1);
          cCtx.lineTo(x + f, y + cell - 1);
        }
        cCtx.stroke();
      }

      // Height profile for rich tangent normal curvature
      const gradH = isWarp
        ? hCtx.createLinearGradient(x, y, x + cell, y)
        : hCtx.createLinearGradient(x, y, x, y + cell);
      gradH.addColorStop(0, '#2a2a2a');
      gradH.addColorStop(0.5, isWarp ? '#f0f0f0' : '#c6c6c6');
      gradH.addColorStop(1, '#2a2a2a');
      hCtx.fillStyle = gradH;
      hCtx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

      const rShade = isWarp ? 44 + Math.floor(rand() * 14) : 82 + Math.floor(rand() * 16);
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rCtx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }

  const repeat = 12;
  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  const weaveRepeat = 2.5;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(weaveRepeat, weaveRepeat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.anisotropy = 16;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.2, repeat, repeat);

  return { map, normalMap, roughnessMap };
}

/**
 * Generates realistic Porsche metallic-flake normal + roughness maps for deep automotive clearcoat.
 */
function createMetallicPaintMaps() {
  const size = 256;
  const rand = createRand(2026);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');
  const hImg = hCtx.createImageData(size, size);

  for (let i = 0; i < rImg.data.length; i += 4) {
    const sparkle = rand() > 0.92 ? 18 : 0;
    const rv = 36 + Math.floor(rand() * 24) + sparkle;
    rImg.data[i] = rv;
    rImg.data[i + 1] = rv;
    rImg.data[i + 2] = rv;
    rImg.data[i + 3] = 255;

    const hv = 112 + Math.floor(rand() * 32);
    hImg.data[i] = hv;
    hImg.data[i + 1] = hv;
    hImg.data[i + 2] = hv;
    hImg.data[i + 3] = 255;
  }
  rCtx.putImageData(rImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(28, 28);
  roughnessMap.anisotropy = 8;

  const flakeNormalMap = heightCanvasToNormalTexture(heightCanvas, 0.45, 32, 32);

  return { roughnessMap, flakeNormalMap };
}

/**
 * Generates high-detail 1024x1024 marbled Carbon-Ceramic (PCCB) brake rotor Albedo + Normal maps.
 */
function createBrakeRotorTextures() {
  const size = 1024;
  const half = size / 2;
  const rand = createRand(777);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  // Base carbon-ceramic radial gradient
  const radGrad = cCtx.createRadialGradient(half, half, 70, half, half, half);
  radGrad.addColorStop(0, '#16181c');
  radGrad.addColorStop(0.45, '#1d2026');
  radGrad.addColorStop(0.47, '#585d66');
  radGrad.addColorStop(0.74, '#737882');
  radGrad.addColorStop(0.96, '#565b63');
  radGrad.addColorStop(1, '#2f333a');
  cCtx.fillStyle = radGrad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#c8c8c8';
  hCtx.fillRect(0, 0, size, size);

  // Authentic PCCB silicon-carbide marbled crystal speckle across the friction ring
  for (let i = 0; i < 9500; i++) {
    const a = rand() * Math.PI * 2;
    const r = 245 + rand() * 250;
    const px = half + Math.cos(a) * r;
    const py = half + Math.sin(a) * r;
    const w = 2 + rand() * 7;
    const h = 1.5 + rand() * 4;
    const shade = 65 + Math.floor(rand() * 80);
    cCtx.save();
    cCtx.translate(px, py);
    cCtx.rotate(rand() * Math.PI);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.24)`;
    cCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
    cCtx.restore();
  }

  // Fine concentric swept pad scoring grooves
  for (let r = 246; r < 492; r += 3) {
    const alpha = 0.035 + ((r * 17) % 9) * 0.01;
    cCtx.strokeStyle = r % 6 < 3 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
    cCtx.lineWidth = 1.2;
    cCtx.beginPath();
    cCtx.arc(half, half, r, 0, Math.PI * 2);
    cCtx.stroke();
  }

  // Swept curved cross-drilled cooling holes (30 spiral rows x 5 holes)
  const spokes = 30;
  for (let i = 0; i < spokes; i++) {
    const baseAngle = (i / spokes) * Math.PI * 2;
    for (let h = 0; h < 5; h++) {
      const r = 276 + h * 46;
      const angle = baseAngle + h * 0.055;
      const hx = half + Math.cos(angle) * r;
      const hy = half + Math.sin(angle) * r;

      // Chamfered metallic bevel ring around each drilled vent
      cCtx.fillStyle = '#3b4048';
      cCtx.beginPath();
      cCtx.arc(hx, hy, 8.2, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.fillStyle = '#090b0d';
      cCtx.beginPath();
      cCtx.arc(hx, hy, 6.4, 0, Math.PI * 2);
      cCtx.fill();

      hCtx.fillStyle = '#121212';
      hCtx.beginPath();
      hCtx.arc(hx, hy, 7.6, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  // Machined aluminum floating rotor hat bobbins (10 titanium fasteners)
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const bx = half + Math.cos(angle) * 218;
    const by = half + Math.sin(angle) * 218;
    cCtx.fillStyle = '#aeb6c0';
    cCtx.beginPath();
    cCtx.arc(bx, by, 10, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.fillStyle = '#2d3138';
    cCtx.beginPath();
    cCtx.arc(bx, by, 5.2, 0, Math.PI * 2);
    cCtx.fill();

    hCtx.fillStyle = '#ffffff';
    hCtx.beginPath();
    hCtx.arc(bx, by, 10, 0, Math.PI * 2);
    hCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 3.0, 1, 1);

  return { map, normalMap };
}

/**
 * Generates high-resolution asymmetric Michelin Pilot Sport 4S (N0 Porsche Spec) tire tread
 * Albedo, Normal & Roughness maps.
 * LatheGeometry UV convention: U (X) runs AROUND the tire circumference; V (Y) runs ACROSS the profile
 * (0.22..0.78 = tread crown from inner shoulder to outer shoulder).
 */
function createTireTreadTextures() {
  const w = 1024;
  const h = 1024;
  const rand = createRand(515);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hCtx = heightCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  // Base vulcanized dark-charcoal rubber (raised tread blocks catch crisp satin studio highlights!)
  cCtx.fillStyle = '#23252b';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#dcdddf';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#9e9e9e'; // ~0.62 roughness on raised rubber blocks
  rCtx.fillRect(0, 0, w, h);

  // Fine rubber micro-grain across tread surface
  for (let i = 0; i < 14000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 28 + Math.floor(rand() * 14);
    cCtx.fillStyle = `rgb(${v},${v},${v + 3})`;
    cCtx.fillRect(x, y, 2, 2);
  }

  // Helper to carve a groove simultaneously into Albedo (deep dark), Height (recessed), and Roughness (matte)
  const drawGroove = (drawFn, lineW, depthHex = '#0c0c0c', albedoHex = '#07080a') => {
    [
      [cCtx, albedoHex, lineW],
      [hCtx, depthHex, lineW],
      [rCtx, '#f2f2f2', lineW] // ~0.95 matte inside grooves
    ].forEach(([ctx, col, lw]) => {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawFn(ctx);
      ctx.restore();
    });
  };

  // 1. Four Deep Circumferential Longitudinal Rain Channels (running horizontally along U = 0..w!)
  const grooves = [
    { v: 0.345, width: 20 }, // Inner channel
    { v: 0.455, width: 24 }, // Inner-center wide channel
    { v: 0.565, width: 22 }, // Outer-center channel
    { v: 0.665, width: 18 }  // Outer channel
  ];
  grooves.forEach(({ v, width }) => {
    const gy = Math.round(v * h);
    // Subtle beveled shoulder edges for crisp 3D normal-map catchlights
    drawGroove((ctx) => ctx.fillRect(0, gy - width * 0.65, w, width * 1.3), 1, '#585858', '#14161a');
    drawGroove((ctx) => ctx.fillRect(0, gy - width * 0.5, w, width), 1, '#080808', '#060709');
  });

  // 2. Asymmetric Michelin Pilot Sport 4S Pitch Blocks repeating seamlessly along U (8 pitches per tile)
  const pitches = 8;
  const stepU = w / pitches;

  for (let p = -1; p <= pitches; p++) {
    const u0 = p * stepU;

    // 2a. Outer Dry-Grip Shoulder (v = 0.675..0.80): wide solid blocks with crisp transverse lateral notches
    //     cutting inward from shoulder edge and stopping just short of Groove 4!
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.14, h * 0.805);
      ctx.lineTo(u0 + stepU * 0.24, h * 0.692);
      ctx.stroke();
    }, 10, '#161616', '#090a0d');

    // Alternating short inner micro-notch on the Groove 4 side of outer shoulder rib
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.66, h * 0.668);
      ctx.lineTo(u0 + stepU * 0.72, h * 0.708);
      ctx.stroke();
    }, 6, '#282828', '#0d0e12');

    // 2b. Outer-Center Rib (v = 0.576..0.655): solid continuous rib with crisp angled sipes from Groove 3
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.36, h * 0.570);
      ctx.lineTo(u0 + stepU * 0.54, h * 0.632);
      ctx.stroke();
    }, 6, '#222222', '#0b0c10');

    // 2c. Center Rib (v = 0.467..0.553): solid continuous center rib with subtle staggered diagonal sipes
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.12, h * 0.462);
      ctx.lineTo(u0 + stepU * 0.30, h * 0.525);
      ctx.stroke();
    }, 6, '#242424', '#0b0c10');

    // 2d. Inner-Center Wet-Traction Rib (v = 0.356..0.443): deeper diagonal evacuation slots
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.22, h * 0.452);
      ctx.lineTo(u0 + stepU * 0.56, h * 0.350);
      ctx.stroke();
    }, 8, '#141414', '#08090c');

    // 2e. Inner Wet-Grip Shoulder (v = 0.195..0.335): curved water-evacuation lateral channels
    drawGroove((ctx) => {
      ctx.beginPath();
      ctx.moveTo(u0 + stepU * 0.08, h * 0.342);
      ctx.quadraticCurveTo(u0 + stepU * 0.26, h * 0.275, u0 + stepU * 0.42, h * 0.195);
      ctx.stroke();
    }, 10, '#141414', '#08090c');
  }

  // Subtle dark sidewall shoulder roll-off bands
  cCtx.fillStyle = '#181a1f';
  cCtx.fillRect(0, 0, w, Math.round(h * 0.19));
  cCtx.fillRect(0, Math.round(h * 0.81), w, Math.round(h * 0.19));

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(6, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 3.6, 6, 1);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(6, 1);
  roughnessMap.anisotropy = 16;

  return { map, normalMap, roughnessMap };
}

/**
 * Generates 1024x1024 radial tire sidewall branding texture ("MICHELIN · PILOT SPORT CUP 2 R").
 */
export function createTireSidewallTextures(specText = '335/30 ZR 21') {
  const size = 1024;
  const half = size / 2;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  cCtx.fillStyle = '#15161a';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Concentric vulcanized sidewall mold rings & checkered velvet-touch sidewall band
  [468, 452, 398, 386].forEach((r) => {
    cCtx.strokeStyle = 'rgba(255,255,255,0.04)';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.arc(half, half, r, 0, Math.PI * 2);
    cCtx.stroke();

    hCtx.strokeStyle = '#a8a8a8';
    hCtx.lineWidth = 2.5;
    hCtx.beginPath();
    hCtx.arc(half, half, r, 0, Math.PI * 2);
    hCtx.stroke();
  });

  // Helper to draw curved radial text around tire sidewall
  const drawArcText = (ctx, text, radius, startAngle, color, font, spacing = 0.052) => {
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const totalArc = (text.length - 1) * spacing;
    let angle = startAngle - totalArc * 0.5;
    for (let i = 0; i < text.length; i++) {
      ctx.save();
      ctx.translate(half + Math.cos(angle) * radius, half + Math.sin(angle) * radius);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
      angle += spacing;
    }
    ctx.restore();
  };

  drawArcText(cCtx, 'MICHELIN', 428, -Math.PI * 0.5, '#3b3e46', '700 32px Inter, sans-serif', 0.078);
  drawArcText(hCtx, 'MICHELIN', 428, -Math.PI * 0.5, '#e6e6e6', '700 32px Inter, sans-serif', 0.078);

  drawArcText(cCtx, 'PILOT SPORT 4S', 428, Math.PI * 0.5, '#363a42', '600 24px Inter, sans-serif', 0.056);
  drawArcText(hCtx, 'PILOT SPORT 4S', 428, Math.PI * 0.5, '#dddddd', '600 24px Inter, sans-serif', 0.056);

  drawArcText(cCtx, specText, 428, 0, '#32363e', '500 20px JetBrains Mono, monospace', 0.042);
  drawArcText(hCtx, specText, 428, 0, '#d0d0d0', '500 20px JetBrains Mono, monospace', 0.042);

  drawArcText(cCtx, 'N0 PORSCHE SPEC', 428, Math.PI, '#32363e', '500 18px JetBrains Mono, monospace', 0.040);
  drawArcText(hCtx, 'N0 PORSCHE SPEC', 428, Math.PI, '#c8c8c8', '500 18px JetBrains Mono, monospace', 0.040);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.2, 1, 1);

  return { map, normalMap };
}

/**
 * Generates realistic sand-cast aluminum/magnesium engine block grain textures.
 */
function createCastMetalTextures() {
  const size = 256;
  const rand = createRand(4000);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  const cImg = cCtx.createImageData(size, size);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');
  const hImg = hCtx.createImageData(size, size);

  for (let i = 0; i < cImg.data.length; i += 4) {
    const g = 148 + Math.floor(rand() * 36);
    cImg.data[i] = g;
    cImg.data[i + 1] = g;
    cImg.data[i + 2] = g + 4;
    cImg.data[i + 3] = 255;

    const h = 90 + Math.floor(rand() * 85);
    hImg.data[i] = h;
    hImg.data[i + 1] = h;
    hImg.data[i + 2] = h;
    hImg.data[i + 3] = 255;
  }
  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 1.4, 6, 6);
  return { map, normalMap };
}

/**
 * Generates heat-cycled Inconel / Titanium exhaust brushed & thermal-tint textures.
 */
function createHeatCycledExhaustTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = createRand(888);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, '#7c756c');
  grad.addColorStop(0.28, '#9b876a'); // Straw gold heat tint
  grad.addColorStop(0.55, '#8a735c');
  grad.addColorStop(0.76, '#625878'); // Violet thermal band
  grad.addColorStop(0.90, '#3a4e7c'); // Cobalt blue tip
  grad.addColorStop(1.0, '#2a3758');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine directional brushed metal streaks
  for (let i = 0; i < 420; i++) {
    const y = rand() * h;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle TIG weld seam bands
  [120, 265, 390].forEach((wx) => {
    ctx.fillStyle = 'rgba(22, 18, 28, 0.25)';
    ctx.fillRect(wx, 0, 4, h);
    ctx.fillStyle = 'rgba(220, 195, 160, 0.22)';
    ctx.fillRect(wx + 4, 0, 3, h);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates realistic finned aluminum Le Mans central radiator core texture.
 */
function createRadiatorCoreTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d');

  cCtx.fillStyle = '#1a1d22';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);

  // Horizontal aluminum coolant tubes
  for (let y = 0; y < size; y += 12) {
    cCtx.fillStyle = '#8b949e';
    cCtx.fillRect(0, y, size, 3);
    hCtx.fillStyle = '#e8e8e8';
    hCtx.fillRect(0, y, size, 3);

    // Corrugated micro-fins between tubes
    for (let x = 0; x < size; x += 6) {
      cCtx.fillStyle = x % 12 === 0 ? '#5b626c' : '#3a4048';
      cCtx.fillRect(x, y + 3, 2, 9);
      hCtx.fillStyle = '#909090';
      hCtx.fillRect(x, y + 3, 2, 9);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 2.4, 4, 3);
  return { map, normalMap };
}

/**
 * Generates tactile Race-Tex / Alcantara micro-suede bump & roughness texture.
 */
function createAlcantaraNormal() {
  const size = 256;
  const rand = createRand(313);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 90 + Math.floor(rand() * 80);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return heightCanvasToNormalTexture(canvas, 0.9, 10, 10);
}

/**
 * Generates an authentic California-style license plate texture ("PORSCHE").
 */
export function createLicensePlateTexture(plateNum = 'PORSCHE') {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Crisp metallic white plate background with subtle border
  ctx.fillStyle = '#e7eaee';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#aeb5be';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Subtle California cursive red header
  ctx.fillStyle = '#b91e27';
  ctx.font = 'italic 600 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('California', w / 2, 54);

  // Registration month/year corner stickers
  ctx.fillStyle = '#1b5da8';
  ctx.fillRect(28, 22, 54, 30);
  ctx.fillStyle = '#e0a914';
  ctx.fillRect(w - 82, 22, 54, 30);

  // Bold dark navy stamped plate characters
  ctx.fillStyle = '#162542';
  ctx.font = '700 96px JetBrains Mono, monospace';
  ctx.fillText(plateNum, w / 2, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates crisp graphic decal texture for badges, caliper script & engine intake branding.
 */
export function createDecalTexture(text, color = '#c81d25', bg = 'transparent', fontSize = 86) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  ctx.fillStyle = color;
  ctx.font = `700 italic ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Creates the upgraded photorealistic PBR material library for the 992 Porsche 911 GT3 RS & internals.
 */
export function createCarMaterials() {
  const carbonTex = createCarbonFiberTextures();
  const paintMaps = createMetallicPaintMaps();
  const rotorTex = createBrakeRotorTextures();
  const tireTreadTex = createTireTreadTextures();
  const castMetalTex = createCastMetalTextures();
  const exhaustTex = createHeatCycledExhaustTexture();
  const radiatorTex = createRadiatorCoreTextures();
  const alcantaraNormal = createAlcantaraNormal();

  const mats = {
    // Iconic Porsche Racing Yellow (992 GT3 RS solid gloss with deep automotive clearcoat)
    bodyPaint: new THREE.MeshPhysicalMaterial({
      name: 'M_RacingYellow',
      color: new THREE.Color('#f0c200'),
      metalness: 0.08,
      roughness: 0.14,
      roughnessMap: paintMaps.roughnessMap,
      normalMap: paintMaps.flakeNormalMap,
      normalScale: new THREE.Vector2(0.03, 0.03),
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      reflectivity: 0.96,
      envMapIntensity: 1.22
    }),

    // Exposed Weissach 2x2 Twill Carbon Fiber (gloss clearcoated with tangent NormalMap!)
    carbonGloss: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#bec5ce'),
      map: carbonTex.map,
      normalMap: carbonTex.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: carbonTex.roughnessMap,
      metalness: 0.18,
      roughness: 0.24,
      clearcoat: 0.95,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.2
    }),

    // Satin exposed carbon (splitter, diffuser, intake plenums, louvers)
    carbonSatin: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#969ca6'),
      map: carbonTex.map,
      normalMap: carbonTex.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: carbonTex.roughnessMap,
      metalness: 0.14,
      roughness: 0.42,
      clearcoat: 0.25,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.95
    }),

    // Gloss black exterior trim, headlight bezels
    glossBlack: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090a0d'),
      metalness: 0.15,
      roughness: 0.09,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45
    }),

    // Matte dark intake mesh / recessed cavities
    matteBlack: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0e1014'),
      metalness: 0.1,
      roughness: 0.84,
      envMapIntensity: 0.42
    }),

    // Satin Dark Silver / Gunmetal Forged Magnesium Motorsport Wheels (matches Racing Yellow track spec!)
    pyroRedWheel: new THREE.MeshPhysicalMaterial({
      name: 'M_SatinGunmetalWheel',
      color: new THREE.Color('#2d3138'),
      metalness: 0.78,
      roughness: 0.28,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.45
    }),

    // Racing Yellow motorsport accents (coilover springs, brake calipers, harness accents)
    pyroRedAccent: new THREE.MeshPhysicalMaterial({
      name: 'M_RacingYellowAccent',
      color: new THREE.Color('#eab700'),
      metalness: 0.16,
      roughness: 0.20,
      clearcoat: 0.88,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25
    }),

    // Anodized satin black center-lock nut & suspension uprights
    anodizedBlack: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#16181d'),
      metalness: 0.78,
      roughness: 0.28,
      envMapIntensity: 1.15
    }),

    // CNC Machined Billet Aluminum (ITB velocity stacks, wishbones, hardware)
    machinedAluminum: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d6dce4'),
      metalness: 0.94,
      roughness: 0.17,
      envMapIntensity: 1.55
    }),

    // Sand-Cast Aluminum / Magnesium 4.0L Flat-6 Engine Block & PDK Gearbox
    castAluminum: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#a4acb6'),
      map: castMetalTex.map,
      normalMap: castMetalTex.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.84,
      roughness: 0.42,
      envMapIntensity: 1.25
    }),

    // Dark Cast Magnesium Cam Covers & Structural Sump
    darkCastMagnesium: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c3038'),
      map: castMetalTex.map,
      normalMap: castMetalTex.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      metalness: 0.72,
      roughness: 0.48,
      envMapIntensity: 1.05
    }),

    // Heat-cycled Inconel / Titanium 6-into-2 headers & twin center exhaust
    titaniumExhaust: new THREE.MeshStandardMaterial({
      map: exhaustTex,
      metalness: 0.92,
      roughness: 0.24,
      envMapIntensity: 1.45
    }),

    // Copper-Gold anodized Öhlins/PASM damper reservoirs & wiring accents
    anodizedGold: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d49e2a'),
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.4
    }),

    // Finned Aluminum Le Mans Center Front Radiator Core
    radiatorCore: new THREE.MeshStandardMaterial({
      map: radiatorTex.map,
      normalMap: radiatorTex.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      metalness: 0.82,
      roughness: 0.34,
      envMapIntensity: 1.25
    }),

    // Tinted automotive safety glass (glossy studio reflection with clear cockpit visibility!)
    glass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c131c'),
      metalness: 0.10,
      roughness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.50,
      envMapIntensity: 1.95
    }),

    // Clear polycarbonate headlight lens cover
    headlightLens: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eef4fa'),
      metalness: 0.05,
      roughness: 0.02,
      transmission: 0.88,
      thickness: 0.02,
      ior: 1.52,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.36,
      envMapIntensity: 1.9
    }),

    // 4-point Porsche PDLS+ LED DRL emitter
    ledWhite: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#e8f4ff'),
      emissiveIntensity: 2.4,
      roughness: 0.1,
      toneMapped: false
    }),

    // Iconic 992 full-width rear LED lightbar emitter
    ledRed: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ff1824'),
      emissive: new THREE.Color('#ff1220'),
      emissiveIntensity: 2.7,
      roughness: 0.12,
      toneMapped: false
    }),

    // Michelin Pilot Sport 4S N0 asymmetric rubber with high-relief normal & roughness tread maps
    tireRubber: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: tireTreadTex.map,
      normalMap: tireTreadTex.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: tireTreadTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.68
    }),

    // Cross-drilled PCCB marbled carbon-ceramic brake rotor
    brakeRotor: new THREE.MeshStandardMaterial({
      map: rotorTex.map,
      normalMap: rotorTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      metalness: 0.74,
      roughness: 0.34,
      envMapIntensity: 1.3
    }),

    // PCCB Racing Yellow 6-piston brake caliper
    brakeCaliper: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eab700'),
      metalness: 0.22,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35
    }),

    // Race-Tex / Alcantara micro-suede interior upholstery
    alcantara: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#16171b'),
      normalMap: alcantaraNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      metalness: 0.02,
      roughness: 0.92,
      envMapIntensity: 0.28
    })
  };

  Object.entries(mats).forEach(([key, mat]) => {
    if (!mat.name) mat.name = `M_${key}`;
  });
  return mats;
}
