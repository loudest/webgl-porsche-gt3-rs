import * as THREE from 'three';
import {
  CAR_SPECS,
  evaluateBodySurface,
  evaluateCabinSurface,
  buildRealistic992Doors,
  buildDoorMountedMirror,
  buildCowlAndWipers,
  buildFlushPorscheHeadlights
} from './bodyGeometry.js';
import {
  createCarMaterials,
  createDecalTexture,
  createLicensePlateTexture
} from './materials.js';
import { buildPorscheWheels } from './wheels.js';
import { buildPorscheInternals } from './internals.js';
import {
  buildCarrera4GtsCabrioletInterior,
  createUpholsteryTextures
} from './interior.js';

/**
 * Evaluates the rounded, curvy 2025 992.2 Carrera 4 GTS Cabriolet body surface:
 * softens the GT3 RS ducktail lip into lush, organically rounded 911 Carrera rear haunches & cheeks!
 */
function evaluateGtsBodySurface(z, theta) {
  const p = evaluateBodySurface(z, theta);
  const sinT = Math.sin(theta);
  const absCos = Math.abs(Math.cos(theta));

  // Lush 992.2 Carrera rear rounding & bulbous-yet-taut cheek curvature (z < -1.35)
  if (z < -1.35) {
    const tRear = Math.min(1, (-1.35 - z) / 0.85); // 0 at -1.35 -> 1 at -2.20
    const t2 = tRear * tRear;

    // Smooth downward Carrera fastback tail roll (removes sharp GT3 RS upturned ducktail ridge!)
    const ducktailSoften = Math.pow(tRear, 1.8) * Math.pow(sinT, 1.35) * 0.080;
    p.y -= ducktailSoften;

    // Lush rounded haunch fullness across upper rear cheeks, smoothly 0 at centerline (ZERO vertical pinch seam!)
    const sideSmooth = Math.cos(theta); // Smoothly +1 on right, 0 at centerline, -1 on left!
    const cheekFullness = Math.sin(tRear * Math.PI) * Math.sin(sinT * Math.PI) * 0.032;
    const tailCornerTuck = Math.pow(tRear, 2.4) * (0.048 * (1 - sinT * 0.35));
    p.x += sideSmooth * (cheekFullness - tailCornerTuck);

    // Taut, organically curved elliptical 992.2 rear bumper swell (rounded without sticking out!)
    const rearBelly = t2 * Math.sin(sinT * Math.PI) * (1 - Math.pow(absCos, 1.65) * 0.55) * 0.016;
    p.z -= rearBelly;

    // Softly curl lower bumper lip smoothly under toward the tucked rear diffuser
    if (sinT < 0.36) {
      const lowT = 1 - sinT / 0.36;
      p.z += t2 * lowT * lowT * 0.080;
    }
  }

  // Authentic 2025 992.2 Porsche 911 Front Hood (G-series tribute sculpted center frunk bevel + fuller rounded nose!)
  if (z > 0.90 && sinT > 0.35) {
    const hoodFadeIn = Math.min(1, (z - 0.90) / 0.18);
    const hoodFadeOut = Math.min(1, Math.max(0, (2.06 - z) / 0.16));
    const hoodZone = hoodFadeIn * hoodFadeOut;
    const upperWeight = Math.min(1, (sinT - 0.35) / 0.45);

    // Subtle sunken center frunk plateau + twin raised longitudinal 992 character creases
    const centerWell = Math.max(0, 1 - Math.pow(absCos / 0.34, 3.2)) * -0.011;
    const creaseRidge = Math.exp(-Math.pow((absCos - 0.37) / 0.055, 2)) * 0.0065;
    p.y += hoodZone * upperWeight * (centerWell + creaseRidge);

    // Fuller, organically rounded 992.2 front nose crown (softens wedge-like tip into authentic Porsche snout!)
    if (z > 1.68) {
      const tNose = Math.min(1, (z - 1.68) / 0.58);
      const noseCrown = Math.sin(tNose * Math.PI * 0.85) * Math.pow(sinT, 1.15) * (1 - absCos * 0.35) * 0.028;
      p.y += noseCrown;
    }
  }

  return p;
}

/**
 * Generates a crisp full-color Porsche Stuttgart shield crest CanvasTexture for the 992.2 front hood.
 */
function createPorscheHoodCrestTexture() {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Outer gold shield silhouette
  ctx.beginPath();
  ctx.moveTo(42, 22);
  ctx.lineTo(214, 22);
  ctx.lineTo(206, 146);
  ctx.quadraticCurveTo(half, 238, half, 238);
  ctx.quadraticCurveTo(half, 238, 50, 146);
  ctx.closePath();

  const goldGrad = ctx.createLinearGradient(42, 22, 214, 238);
  goldGrad.addColorStop(0, '#f3d26b');
  goldGrad.addColorStop(0.5, '#c99726');
  goldGrad.addColorStop(1, '#9c7116');
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#231d10';
  ctx.stroke();

  // Clip interior shield for heraldic quarters
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(52, 58);
  ctx.lineTo(204, 58);
  ctx.lineTo(196, 142);
  ctx.quadraticCurveTo(half, 222, half, 222);
  ctx.quadraticCurveTo(half, 222, 60, 142);
  ctx.closePath();
  ctx.clip();

  // Top-right & bottom-left red/black Württemberg stripes
  const drawStripes = (x0, y0, w, h) => {
    const bands = 5;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#14161b';
      ctx.fillRect(x0, y0 + (i * h) / bands, w, h / bands + 1);
    }
  };
  drawStripes(half, 58, 90, 74);
  drawStripes(48, 132, 80, 92);

  // Top-left & bottom-right dark antler accents on gold
  ctx.strokeStyle = '#181a1f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  [76, 96, 114].forEach((yy) => {
    ctx.beginPath();
    ctx.moveTo(64, yy);
    ctx.quadraticCurveTo(92, yy - 6, 116, yy + 2);
    ctx.stroke();
  });
  [150, 170, 190].forEach((yy) => {
    ctx.beginPath();
    ctx.moveTo(138, yy);
    ctx.quadraticCurveTo(164, yy - 6, 188, yy + 2);
    ctx.stroke();
  });

  // Central gold Stuttgart escutcheon & prancing stallion silhouette
  ctx.fillStyle = '#e5be4f';
  ctx.strokeStyle = '#1d180e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(half - 26, 98);
  ctx.lineTo(half + 26, 98);
  ctx.lineTo(half + 24, 148);
  ctx.quadraticCurveTo(half, 176, half, 176);
  ctx.quadraticCurveTo(half, 176, half - 24, 148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(half, 136, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top "PORSCHE" banner lettering
  ctx.fillStyle = '#14120c';
  ctx.font = '700 22px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PORSCHE', half, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Helper: builds a smooth lofted BufferGeometry from evaluator(u, v) -> Vector3.
 * Uses a multi-ring rounded rear dome cap when smoothRearCap is true (zero sharp flat tail creases!).
 */
function buildLoftGeometry(nz, nTheta, evalFn, closeCaps = false, smoothRearCap = false) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= nz; i++) {
    const u = i / nz;
    for (let j = 0; j <= nTheta; j++) {
      const v = j / nTheta;
      const p = evalFn(u, v);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 4, v * 2);
    }
  }

  const stride = nTheta + 1;
  for (let i = 0; i < nz; i++) {
    for (let j = 0; j < nTheta; j++) {
      const a = i * stride + j;
      const b = i * stride + (j + 1);
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (closeCaps) {
    // Front cap
    const frontCenterIdx = positions.length / 3;
    let cx = 0, cy = 0, cz = 0, minY = Infinity;
    for (let j = 0; j <= nTheta; j++) {
      const idx = (nz * stride + j) * 3;
      cx += positions[idx];
      cy += positions[idx + 1];
      cz += positions[idx + 2];
      if (positions[idx + 1] < minY) minY = positions[idx + 1];
    }
    positions.push(cx / (nTheta + 1), (cy / (nTheta + 1) + minY) * 0.5, cz / (nTheta + 1) + 0.025);
    uvs.push(1, 0.5);
    for (let j = 0; j < nTheta; j++) {
      indices.push(nz * stride + j, nz * stride + j + 1, frontCenterIdx);
    }
    indices.push(nz * stride + nTheta, nz * stride + 0, frontCenterIdx);

    // Rear cap
    cx = 0; cy = 0; cz = 0; minY = Infinity;
    let minZ = Infinity;
    for (let j = 0; j <= nTheta; j++) {
      const idx = j * 3;
      cx += positions[idx];
      cy += positions[idx + 1];
      cz += positions[idx + 2];
      if (positions[idx + 1] < minY) minY = positions[idx + 1];
      if (positions[idx + 2] < minZ) minZ = positions[idx + 2];
    }
    const rcx = cx / (nTheta + 1);
    const rcy = (cy / (nTheta + 1) + minY) * 0.5;

    if (smoothRearCap) {
      // Smooth 4-ring curved elliptical dome closing the rear tail organically (zero flat edge crease!)
      const domeRings = 4;
      let prevRingStart = 0;
      for (let r = 1; r <= domeRings; r++) {
        const frac = r / (domeRings + 1);
        const scale = Math.cos(frac * Math.PI * 0.5);
        const bulge = Math.sin(frac * Math.PI * 0.5) * 0.018;
        const ringStart = positions.length / 3;
        for (let j = 0; j <= nTheta; j++) {
          const idx = j * 3;
          const px = rcx + (positions[idx] - rcx) * scale;
          const py = rcy + (positions[idx + 1] - rcy) * scale;
          const pz = positions[idx + 2] - bulge * (0.45 + 0.55 * (1 - Math.abs(positions[idx]) / 0.85));
          positions.push(px, py, pz);
          uvs.push(0, j / nTheta);
        }
        for (let j = 0; j < nTheta; j++) {
          const a = prevRingStart + j;
          const b = prevRingStart + j + 1;
          const c = ringStart + j;
          const d = ringStart + j + 1;
          indices.push(b, a, c);
          indices.push(b, c, d);
        }
        // Close bottom sill chord across each dome ring
        indices.push(prevRingStart + 0, prevRingStart + nTheta, ringStart + nTheta);
        indices.push(prevRingStart + 0, ringStart + nTheta, ringStart + 0);
        prevRingStart = ringStart;
      }
      const rearCenterIdx = positions.length / 3;
      positions.push(rcx, rcy, minZ - 0.020);
      uvs.push(0, 0.5);
      for (let j = 0; j < nTheta; j++) {
        indices.push(prevRingStart + j + 1, prevRingStart + j, rearCenterIdx);
      }
      indices.push(prevRingStart + 0, prevRingStart + nTheta, rearCenterIdx);
    } else {
      const rearCenterIdx = positions.length / 3;
      positions.push(rcx, rcy, minZ - 0.004);
      uvs.push(0, 0.5);
      for (let j = 0; j < nTheta; j++) {
        indices.push(j + 1, j, rearCenterIdx);
      }
      indices.push(0, nTheta, rearCenterIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the Shark Blue / Lugano Blue Metallic PBR material library for the 911 Carrera 4 GTS Cabriolet.
 */
function createGtsMaterials() {
  const mats = createCarMaterials();
  const whiteLeatherTex = createUpholsteryTextures({
    baseHex: '#ebe9e3',
    grainRange: [224, 246],
    perfColor: 'rgba(130, 126, 120, 0.42)',
    perforated: true,
    seed: 9114
  });

  // Iconic Porsche Shark Blue / Lugano Blue Metallic clearcoat!
  mats.bodyPaint = new THREE.MeshPhysicalMaterial({
    name: 'M_SharkBlueMetallic',
    color: new THREE.Color('#0c63d4'),
    metalness: 0.32,
    roughness: 0.15,
    roughnessMap: mats.bodyPaint.roughnessMap,
    normalMap: mats.bodyPaint.normalMap,
    normalScale: new THREE.Vector2(0.05, 0.05),
    clearcoat: 1.0,
    clearcoatRoughness: 0.032,
    reflectivity: 0.98,
    envMapIntensity: 1.35
  });

  // GTS Satin Black Forged Center-Lock Wheels
  mats.pyroRedWheel = new THREE.MeshPhysicalMaterial({
    name: 'M_GtsSatinBlackWheel',
    color: new THREE.Color('#191b20'),
    metalness: 0.72,
    roughness: 0.30,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.35
  });

  // GTS Guards Red 6-Piston Brake Calipers (classic Porsche GTS spec!)
  mats.brakeCaliper = new THREE.MeshPhysicalMaterial({
    name: 'M_GtsRedCaliper',
    color: new THREE.Color('#cf1720'),
    metalness: 0.22,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4
  });

  // Shark Blue contrast accents (interior stitch strips, coilover springs, steering marker)
  mats.pyroRedAccent = new THREE.MeshPhysicalMaterial({
    name: 'M_SharkBlueAccent',
    color: new THREE.Color('#1982ff'),
    metalness: 0.25,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3
  });

  // Fine Black Leather upholstery for dash & upper door trim
  mats.leatherBlack = new THREE.MeshPhysicalMaterial({
    name: 'M_LeatherBlack',
    color: new THREE.Color('#16181e'),
    normalMap: mats.alcantara.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    metalness: 0.04,
    roughness: 0.56,
    clearcoat: 0.15,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.55
  });

  // Porsche Chalk / Crayon White Nappa Leather (smooth bolsters & headrest)
  mats.whiteLeatherSmooth = new THREE.MeshPhysicalMaterial({
    name: 'M_ChalkWhiteLeather',
    color: new THREE.Color('#eeece7'),
    bumpMap: whiteLeatherTex.bumpMap,
    bumpScale: 0.0012,
    metalness: 0.02,
    roughness: 0.44,
    clearcoat: 0.18,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.72
  });

  // Porsche Chalk White Perforated Center-Panel Leather (textured ventilation & subtle grain!)
  mats.whiteLeatherPerf = new THREE.MeshPhysicalMaterial({
    name: 'M_ChalkWhiteLeatherPerf',
    color: new THREE.Color('#ebe9e3'),
    map: whiteLeatherTex.map,
    bumpMap: whiteLeatherTex.bumpMap,
    bumpScale: 0.0032,
    metalness: 0.02,
    roughness: 0.54,
    clearcoat: 0.10,
    clearcoatRoughness: 0.46,
    envMapIntensity: 0.62
  });

  // Satin Silver-Grey hard Porsche Adaptive Sport Seats Plus backrest shell
  mats.seatShellSilver = new THREE.MeshPhysicalMaterial({
    name: 'M_SeatShellSilver',
    color: new THREE.Color('#8c929c'),
    metalness: 0.65,
    roughness: 0.32,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.1
  });

  // Brighter machined iron-composite cross-drilled GTS brake rotors (gleams cleanly through 10-spoke rims!)
  mats.brakeRotor = mats.brakeRotor.clone();
  mats.brakeRotor.color = new THREE.Color('#d2d8e2');
  mats.brakeRotor.metalness = 0.86;
  mats.brakeRotor.roughness = 0.26;
  mats.brakeRotor.envMapIntensity = 1.45;

  // Folded black acoustic fabric convertible soft-top Z-fold boot tucked behind the cabin
  mats.softTopFabric = new THREE.MeshStandardMaterial({
    name: 'M_SoftTopFabric',
    color: new THREE.Color('#14161c'),
    normalMap: mats.alcantara.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    metalness: 0.03,
    roughness: 0.90,
    envMapIntensity: 0.28
  });

  return mats;
}

/**
 * Builds the open-top 911 Carrera 4 GTS Cabriolet bodywork (no roof — open cabin recess + sculpted rear tonneau!).
 */
function buildCabrioletBody(materials) {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'CabrioletBody';

  const mainShellGroup = new THREE.Group();
  mainShellGroup.name = 'CabrioletShell';
  bodyGroup.add(mainShellGroup);

  const windshieldGroup = new THREE.Group();
  windshieldGroup.name = 'CabrioletWindshield';
  bodyGroup.add(windshieldGroup);

  const tonneauGroup = new THREE.Group();
  tonneauGroup.name = 'CabrioletTonneau';
  bodyGroup.add(tonneauGroup);

  const lightBlockersGroup = new THREE.Group();
  lightBlockersGroup.name = 'CabrioletLightBlockers';
  bodyGroup.add(lightBlockersGroup);

  // 1. Sculpted Main Body Shell — lushly rounded 992.2 rear haunches + full-height real doors (dip strictly inboard at sinT > 0.74!)
  const zMin = -2.20;
  const zMax = 2.26;
  const bodyGeo = buildLoftGeometry(
    116,
    60,
    (u, v) => {
      const z = zMin + u * (zMax - zMin);
      const theta = v * Math.PI;
      const p = evaluateGtsBodySurface(z, theta);

      // Carve sunken open-top Cabriolet cabin strictly INBOARD of the thick high painted door beltline!
      const inCabinZ = z > -0.68 && z < 0.72;
      const sinT = Math.sin(theta);
      if (inCabinZ && sinT > 0.74) {
        const edgeZ = Math.min(1, Math.min((z - -0.68) / 0.12, (0.72 - z) / 0.12));
        const edgeSide = Math.min(1, (sinT - 0.74) / 0.08);
        const dip = edgeZ * edgeSide * 0.48;
        p.y -= dip;
      }
      return p;
    },
    true,
    true
  );
  const bodyMesh = new THREE.Mesh(bodyGeo, materials.bodyPaint);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  mainShellGroup.add(bodyMesh);

  // Dark matte cockpit tub interior floor inside the open cabriolet well
  const tubFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.30, 0.04, 1.44),
    materials.alcantara
  );
  tubFloor.position.set(0, 0.34, 0.00);
  mainShellGroup.add(tubFloor);

  // Realistic 992.2 Cabriolet Doors (panel shut-lines, window beltline weatherstrips, inner leather top sill, mirror gussets & body-colored flush handles!)
  mainShellGroup.add(
    buildRealistic992Doors(materials, {
      isCabriolet: true,
      handleMat: materials.bodyPaint
    })
  );

  // Surface-conforming cowl strip + flush wipers at the windshield base
  mainShellGroup.add(buildCowlAndWipers(materials));

  // Authentic 992.2 Frunk Hood Panel Shut-Lines (left/right fender-valley seams, curved nose seam & bumper-to-fender seams!)
  const addHoodSeam = (pts, radius = 0.0032) => {
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, radius, 6, false),
      materials.glossBlack
    );
    mainShellGroup.add(mesh);
  };

  [-1, 1].forEach((side) => {
    // Longitudinal frunk lid side shut-line running from cowl forward inside the raised fender barrel
    const sidePts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const z = 0.94 + t * (2.01 - 0.94);
      const span = 0.255 - t * 0.085;
      const theta = Math.PI * (0.5 - side * span);
      const p = evaluateGtsBodySurface(z, theta);
      p.y += 0.0020;
      sidePts.push(p);
    }
    addHoodSeam(sidePts, 0.0032);

    // Front bumper-to-fender panel shut-line sweeping outward from frunk corner to front wheel arch
    const fenderSeamPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const z = 2.01 - t * 0.40;
      const span = 0.170 + t * 0.265;
      const theta = Math.PI * (0.5 - side * span);
      const p = evaluateGtsBodySurface(z, theta);
      p.y += 0.0018;
      fenderSeamPts.push(p);
    }
    addHoodSeam(fenderSeamPts, 0.0028);

    // Subtle flush windshield washer nozzle tucked near the cowl edge of the hood
    const wnP = evaluateGtsBodySurface(0.99, Math.PI * (0.5 - side * 0.11));
    const nozzle = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.008, 0.026),
      materials.matteBlack
    );
    nozzle.position.set(wnP.x, wnP.y + 0.003, wnP.z);
    nozzle.rotation.x = 0.14;
    mainShellGroup.add(nozzle);
  });

  // Curved leading front edge shut-line of the 992.2 frunk lid across the nose
  const frontSeamPts = [];
  for (let i = 0; i <= 22; i++) {
    const u = i / 22;
    const span = -0.170 + u * 0.340;
    const z = 2.01 + Math.cos(span / 0.170 * Math.PI * 0.5) * 0.035;
    const theta = Math.PI * (0.5 + span);
    const p = evaluateGtsBodySurface(z, theta);
    p.y += 0.0022;
    frontSeamPts.push(p);
  }
  addHoodSeam(frontSeamPts, 0.0034);

  // 2. Seamless Open-Top Cabriolet Windshield & Continuous Smooth U-Shaped A-Pillar Surround
  //    Calibrated to the sleek, low-slung 2025 992.2 Carrera 4 GTS Cabriolet windshield dimensions & rake!
  const GTS_WS_TOP_Y = [
    [0.20, 1.148], // Sleek low windshield header just above seat headrests
    [0.32, 1.118],
    [0.64, 0.945], // Steeply raked sport windshield
    [0.92, 0.770]  // Anchored flush into front cowl
  ];
  const GTS_WS_HALF_W_TOP = [
    [0.20, 0.545],
    [0.32, 0.538],
    [0.64, 0.570],
    [0.92, 0.625]
  ];
  const GTS_WS_HALF_W_BASE = [
    [0.20, 0.695],
    [0.32, 0.695],
    [0.64, 0.690],
    [0.92, 0.670]
  ];
  const evalGtsWindshield = (z, theta) =>
    evaluateCabinSurface(z, theta, GTS_WS_TOP_Y, 0.022, 0.075, GTS_WS_HALF_W_BASE, GTS_WS_HALF_W_TOP);

  const wsGeo = buildLoftGeometry(
    28,
    40,
    (u, v) => {
      const z = 0.21 + u * (0.93 - 0.21);
      const theta = (0.265 + v * 0.47) * Math.PI;
      const p = evalGtsWindshield(z, theta);
      if (u > 0.88) p.y -= ((u - 0.88) / 0.12) * 0.028;
      return p;
    },
    false
  );
  const wsMesh = new THREE.Mesh(wsGeo, materials.glass);
  windshieldGroup.add(wsMesh);

  // Single continuous seamless U-shaped Shark Blue windshield frame along the exact A-pillar/header curve!
  const framePts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const z = 0.92 - t * (0.92 - 0.23);
    const p = evalGtsWindshield(z, Math.PI * 0.265);
    if (t < 0.15) p.y -= ((0.15 - t) / 0.15) * 0.036;
    framePts.push(p);
  }
  for (let i = 1; i <= 22; i++) {
    const v = i / 23;
    const theta = (0.275 + v * 0.45) * Math.PI;
    const p = evalGtsWindshield(0.21, theta);
    framePts.push(p);
  }
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const z = 0.23 + t * (0.92 - 0.23);
    const p = evalGtsWindshield(z, Math.PI * 0.735);
    if (t > 0.85) p.y -= ((t - 0.85) / 0.15) * 0.036;
    framePts.push(p);
  }

  const uFrameCurve = new THREE.CatmullRomCurve3(framePts);
  const uFrame = new THREE.Mesh(
    new THREE.TubeGeometry(uFrameCurve, 72, 0.021, 12, false),
    materials.bodyPaint
  );
  uFrame.castShadow = true;
  windshieldGroup.add(uFrame);

  // Flush inner gloss-black rubber windshield frit gasket sealing the glass cleanly inside the Shark Blue U-frame!
  const gasketPts = framePts.map((pt) => new THREE.Vector3(pt.x * 0.972, pt.y - 0.008, pt.z - 0.004));
  const gasketMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gasketPts), 64, 0.010, 8, false),
    materials.glossBlack
  );
  windshieldGroup.add(gasketMesh);

  // Interior rear-view mirror on stalk + slim folded sun visors along sleek lowered windshield header rail
  const rvmStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.010, 0.065, 10),
    materials.glossBlack
  );
  rvmStalk.position.set(0, 1.105, 0.26);
  rvmStalk.rotation.x = 0.35;
  windshieldGroup.add(rvmStalk);

  const rvm = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.044, 0.022),
    materials.glossBlack
  );
  rvm.position.set(0, 1.068, 0.295);
  windshieldGroup.add(rvm);

  [-0.26, 0.26].forEach((vx) => {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.016, 0.082),
      materials.leatherBlack
    );
    visor.position.set(vx, 1.122, 0.26);
    visor.rotation.x = 0.28;
    windshieldGroup.add(visor);
  });

  // 3. Authentic 2025 992.2 Carrera 4 GTS Cabriolet Flush Z-Fold Horseshoe Black Fabric Soft-Top Boot!
  // (Smoothly curved U-arc hugging the Shark Blue rear deck with tapered forward tips & ZERO gap!)
  const bootShape = new THREE.Shape();
  bootShape.moveTo(-0.71, -0.58);
  bootShape.quadraticCurveTo(-0.71, -0.88, -0.50, -1.06);
  bootShape.quadraticCurveTo(0.0, -1.24, 0.50, -1.06);
  bootShape.quadraticCurveTo(0.71, -0.88, 0.71, -0.58);
  // Inner lip curving cleanly behind the 2+2 rear seats
  bootShape.lineTo(0.58, -0.58);
  bootShape.quadraticCurveTo(0.55, -0.71, 0.34, -0.75);
  bootShape.quadraticCurveTo(0.0, -0.78, -0.34, -0.75);
  bootShape.quadraticCurveTo(-0.55, -0.71, -0.58, -0.58);
  bootShape.closePath();

  const bootGeo = new THREE.ExtrudeGeometry(bootShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.020,
    bevelSegments: 5,
    curveSegments: 32
  });
  bootGeo.rotateX(Math.PI / 2);

  // Drape vertices cleanly onto the exact 992.2 rear deck curve & taper forward tips flush into the beltline!
  const bPos = bootGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const by = bPos.getY(i);
    const bz = bPos.getZ(i);
    const sideRatio = Math.min(1, Math.abs(bx) / 0.80);
    // Smooth forward-to-rear height taper so forward tips hug the curved blue sill with zero floating gap
    const fwdTaper = Math.max(0, Math.min(1, (-bz - 0.56) / 0.20));
    const deckY =
      0.824 +
      fwdTaper * 0.054 +
      Math.max(0, (-bz - 0.65) / 0.60) * 0.028 -
      sideRatio * sideRatio * 0.036;
    const swell =
      fwdTaper *
      Math.exp(-Math.pow((bz + 0.92) / 0.28, 2)) *
      (1 - sideRatio * 0.50) *
      0.054;
    bPos.setY(i, deckY + by + swell);
  }
  bootGeo.computeVertexNormals();
  const foldedTopBoot = new THREE.Mesh(bootGeo, materials.softTopFabric);
  foldedTopBoot.castShadow = true;
  foldedTopBoot.receiveShadow = true;
  tonneauGroup.add(foldedTopBoot);

  // Crisp satin-black Cabriolet perimeter gasket seal framing the outer horseshoe seam flush on the deck
  const seamPts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const ang = Math.PI * t;
    const sx = Math.cos(ang) * 0.722;
    const sz = -0.58 - Math.sin(ang) * 0.58;
    const sideR = Math.min(1, Math.abs(sx) / 0.80);
    const fwdT = Math.max(0, Math.min(1, (-sz - 0.56) / 0.20));
    const sy = 0.816 + fwdT * 0.044 + Math.max(0, (-sz - 0.65) / 0.60) * 0.026 - sideR * sideR * 0.032;
    seamPts.push(new THREE.Vector3(sx, sy, sz));
  }
  const bootSeam = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 40, 0.010, 8, false),
    materials.glossBlack
  );
  tonneauGroup.add(bootSeam);

  // Subtle folded canvas header crease across the top of the Z-fold soft-top pad
  const foldCreasePts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const fx = -0.48 + t * 0.96;
    const fz = -0.86 - (1 - Math.pow((t - 0.5) * 2, 2)) * 0.13;
    const fy = 0.895 + (1 - Math.pow((t - 0.5) * 2, 2)) * 0.022;
    foldCreasePts.push(new THREE.Vector3(fx, fy, fz));
  }
  tonneauGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(foldCreasePts), 24, 0.007, 6, false),
      materials.anodizedBlack
    )
  );

  // Rounded pill-shaped flush 2025 992.2 Carrera 4 GTS rear engine decklid grille with crisp metallic-accented slats!
  const deckRecessGeo = buildLoftGeometry(
    16,
    18,
    (u, v) => {
      const z = -1.94 + u * 0.42;
      // Round the corners smoothly along Z into an authentic 992.2 pill-trapezoid grille silhouette
      const endRound = Math.sin(Math.min(1, Math.min(u, 1 - u) * 3.8) * Math.PI * 0.5);
      const halfSpan = (0.17 + 0.045 * u) * (0.78 + 0.22 * endRound) * Math.PI;
      const theta = Math.PI * 0.5 - halfSpan + v * (halfSpan * 2);
      const p = evaluateGtsBodySurface(z, theta);
      p.y += 0.004;
      return p;
    },
    false
  );
  tonneauGroup.add(new THREE.Mesh(deckRecessGeo, materials.matteBlack));

  // Signature 992.2 longitudinal slatted rear decklid grille (11 crisp vertical dark + satin-silver slats!)
  for (let i = -5; i <= 5; i++) {
    const slatPts = [];
    for (let k = 0; k <= 8; k++) {
      const z = -1.92 + (k / 8) * 0.38;
      const theta = Math.PI * 0.5 + i * 0.032 * Math.PI;
      const p = evaluateGtsBodySurface(z, theta);
      p.y += 0.011;
      slatPts.push(p);
    }
    const slat = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slatPts), 12, 0.0075, 6, false),
      Math.abs(i) <= 4 ? materials.seatShellSilver : materials.glossBlack
    );
    tonneauGroup.add(slat);
  }

  // Subtle center third brake light twin vertical LED strips on rear decklid (iconic 992 Carrera detail!)
  [-0.028, 0.028].forEach((bx) => {
    const thirdBrake = new THREE.Mesh(
      new THREE.BoxGeometry(0.011, 0.014, 0.15),
      materials.ledRed
    );
    const bp = evaluateGtsBodySurface(-1.72, Math.PI * 0.5);
    thirdBrake.position.set(bx, bp.y + 0.015, bp.z);
    thirdBrake.rotation.x = 0.12;
    tonneauGroup.add(thirdBrake);
  });

  // 4. Inner Wheel-Well Liners (auto-hidden when Exploded View activates!)
  const underbody = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.05, 3.84),
    materials.matteBlack
  );
  underbody.position.set(0, 0.138, 0.07);
  lightBlockersGroup.add(underbody);

  const rearBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.36, 0.12),
    materials.matteBlack
  );
  rearBulkhead.position.set(0, 0.41, -1.82);
  lightBlockersGroup.add(rearBulkhead);

  const archPositions = [
    { x: 0.66, y: CAR_SPECS.frontWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.frontAxleZ, r: 0.326, w: 0.29 },
    { x: -0.66, y: CAR_SPECS.frontWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.frontAxleZ, r: 0.326, w: 0.29 },
    { x: 0.68, y: CAR_SPECS.rearWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.rearAxleZ, r: 0.346, w: 0.34 },
    { x: -0.68, y: CAR_SPECS.rearWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.rearAxleZ, r: 0.346, w: 0.34 }
  ];
  const wellMat = materials.matteBlack.clone();
  wellMat.side = THREE.DoubleSide;

  archPositions.forEach((ap) => {
    const wellGeo = new THREE.CylinderGeometry(ap.r, ap.r, ap.w, 32, 1, true, 0, Math.PI);
    wellGeo.rotateZ(Math.PI / 2);
    const well = new THREE.Mesh(wellGeo, wellMat);
    well.position.set(ap.x, ap.y / CAR_SPECS.heightScale, ap.z);
    well.scale.set(1, 1 / CAR_SPECS.heightScale, 1 / CAR_SPECS.lengthScale);
    lightBlockersGroup.add(well);

    const innerWall = new THREE.Mesh(new THREE.CircleGeometry(ap.r, 28), wellMat);
    innerWall.rotation.y = Math.PI / 2;
    innerWall.position.set(Math.sign(ap.x) * (Math.abs(ap.x) - ap.w * 0.48), ap.y / CAR_SPECS.heightScale, ap.z);
    innerWall.scale.set(1 / CAR_SPECS.lengthScale, 1 / CAR_SPECS.heightScale, 1);
    lightBlockersGroup.add(innerWall);
  });

  return {
    group: bodyGroup,
    parts: {
      mainShellGroup,
      windshieldGroup,
      tonneauGroup,
      lightBlockersGroup
    }
  };
}

/**
 * Builds the Carrera 4 GTS Exterior Details:
 * - Tinted PDLS+ 4-point oval LED headlights
 * - GTS SportDesign front fascia with signature 992.2 vertical active intake slats
 * - Curvy 992 full-width red LED lightbar + "911 Carrera 4 GTS" badging + twin wide GTS oval sport exhaust
 * - Clean side mirrors, SportDesign gloss-black skirts & subtle "GTS" door emblem (no GT3 RS louvers/wing!)
 */
function buildGtsExterior(materials) {
  const group = new THREE.Group();
  group.name = 'GtsExterior';

  const headlightsGroup = new THREE.Group();
  const frontFasciaGroup = new THREE.Group();
  const rearFasciaGroup = new THREE.Group();
  const sideLeft = new THREE.Group();
  const sideRight = new THREE.Group();

  group.add(headlightsGroup, frontFasciaGroup, rearFasciaGroup, sideLeft, sideRight);

  // 1. Flush Oval PDLS+ Matrix LED Headlights embedded solidly into the curved front fenders
  headlightsGroup.add(buildFlushPorscheHeadlights(materials));

  // 2. Signature 2025 992.2 Carrera 4 GTS Front Fascia (matches 2025 992.2 GTS vertical active-aero louvers + center twin-radar tunnel!)
  // Continuous curved matte-black lower grille base tying left & right active-aero housings + center radar bay together
  const centerTunnel = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.145, 0.10),
    materials.matteBlack
  );
  centerTunnel.position.set(0, 0.212, 2.248);
  frontFasciaGroup.add(centerTunnel);

  // Recessed upper gloss-black brow & twin circular ADAS / ACC radar sensor lenses in center bay (exact 992.2 GTS detail!)
  const centerBrow = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.018, 0.085),
    materials.glossBlack
  );
  centerBrow.position.set(0, 0.285, 2.256);
  frontFasciaGroup.add(centerBrow);

  const sensorPod = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.075, 0.055),
    materials.anodizedBlack
  );
  sensorPod.position.set(0, 0.222, 2.282);
  frontFasciaGroup.add(sensorPod);

  [-0.048, 0.048].forEach((sx) => {
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.0045, 8, 22),
      materials.machinedAluminum
    );
    lensRing.position.set(sx, 0.222, 2.311);
    frontFasciaGroup.add(lensRing);

    const lensGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 16, 12),
      materials.glossBlack
    );
    lensGlass.scale.set(1, 1, 0.35);
    lensGlass.position.set(sx, 0.222, 2.309);
    frontFasciaGroup.add(lensGlass);
  });

  // Left & Right Wide 2025 992.2 GTS Vertical Active-Aero Louver Intakes (5 bold tall vertical gloss-black flaps per side!)
  [-1, 1].forEach((side) => {
    const intakeGroup = new THREE.Group();

    // Deep matte-black intake cavity backing
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.165, 0.11),
      materials.matteBlack
    );
    intakeGroup.add(cavity);

    // Crisp outer gloss-black perimeter surround framing the 5 vertical louvers cleanly
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.075), materials.glossBlack);
    topBar.position.set(0, 0.084, 0.030);
    intakeGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.085), materials.glossBlack);
    botBar.position.set(0, -0.082, 0.032);
    intakeGroup.add(botBar);

    const innerWall = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.175, 0.075), materials.glossBlack);
    innerWall.position.set(-side * 0.215, 0, 0.030);
    intakeGroup.add(innerWall);

    const outerWall = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.175, 0.075), materials.glossBlack);
    outerWall.position.set(side * 0.215, 0, 0.030);
    intakeGroup.add(outerWall);

    // 5 bold tall vertical gloss-black active cooling louvers (signature 2025 992.2 Carrera 4 GTS front!)
    for (let g = -2; g <= 2; g++) {
      const flap = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.152, 0.056),
        materials.glossBlack
      );
      flap.position.set(g * 0.076, 0, 0.044);
      flap.rotation.y = side * 0.14; // Subtle angled vane pitch catching studio light!
      flap.castShadow = true;
      intakeGroup.add(flap);
    }

    intakeGroup.position.set(side * 0.495, 0.220, 2.215);
    intakeGroup.rotation.y = side * 0.28;
    frontFasciaGroup.add(intakeGroup);

    // Flush slim LED front bumper side marker ahead of front wheel arch (exact 2025 US/Euro spec!)
    const sideMarker = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.018, 0.088),
      new THREE.MeshStandardMaterial({
        color: '#e5ecf6',
        emissive: '#ffd280',
        emissiveIntensity: 0.25,
        roughness: 0.12
      })
    );
    sideMarker.position.set(side * 0.878, 0.34, 1.72);
    sideMarker.rotation.y = side * 0.18;
    frontFasciaGroup.add(sideMarker);
  });

  // Sleek 2025 992.2 matte-black lower chin spoiler lip hugging the ground line cleanly
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.80, -0.34);
  lipShape.lineTo(-0.74, 0.02);
  lipShape.quadraticCurveTo(-0.56, 0.18, 0.0, 0.20);
  lipShape.quadraticCurveTo(0.56, 0.18, 0.74, 0.02);
  lipShape.lineTo(0.80, -0.34);
  lipShape.closePath();

  const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2
  });
  lipGeo.rotateX(Math.PI / 2);
  const frontLip = new THREE.Mesh(lipGeo, materials.matteBlack);
  frontLip.position.set(0, 0.128, 2.06);
  frontFasciaGroup.add(frontLip);

  // Sculpted Full-Color Porsche Stuttgart Shield Hood Crest seated flush tangent to the curved 992.2 nose!
  const crestGroup = new THREE.Group();
  const crestGasket = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.004, 0.072),
    materials.matteBlack
  );
  crestGroup.add(crestGasket);

  const crestFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.052, 0.068),
    new THREE.MeshPhysicalMaterial({
      map: createPorscheHoodCrestTexture(),
      transparent: true,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    })
  );
  crestFace.rotation.x = -Math.PI / 2;
  crestFace.position.y = 0.003;
  crestGroup.add(crestFace);

  const noseP = evaluateGtsBodySurface(2.07, Math.PI * 0.5);
  const noseFwd = evaluateGtsBodySurface(2.12, Math.PI * 0.5);
  const nosePitch = Math.atan2(noseP.y - noseFwd.y, noseFwd.z - noseP.z);
  crestGroup.position.set(0, noseP.y + 0.0035, noseP.z);
  crestGroup.rotation.x = nosePitch;
  frontFasciaGroup.add(crestGroup);

  // 3. Exact 2025 992.2 Carrera 4 GTS Sides (clean sculpted Shark Blue rocker sill, 2-tone mirrors & subtle "T-Hybrid" door badge!)
  [-1, 1].forEach((side) => {
    const target = side > 0 ? sideRight : sideLeft;

    // Razor-thin matte-black under-rocker aerodynamic trim tucked cleanly beneath the sculpted Shark Blue sill
    const underTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.014, 1.50),
      materials.matteBlack
    );
    underTrim.position.set(side * 0.818, 0.118, 0.04);
    target.add(underTrim);

    // Sculpted 2025 992.2 Door-Mounted Side Mirror anchored solidly into the painted Shark Blue door flank!
    target.add(buildDoorMountedMirror(side, materials, materials.bodyPaint));

    // Authentic 2025 992.2 Carrera 4 GTS subtle satin-black italic "T-Hybrid" badge just behind front wheel arch!
    const doorTex = createDecalTexture('T-Hybrid', '#11141b', 'transparent', 64);
    const doorDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.064),
      new THREE.MeshStandardMaterial({
        map: doorTex,
        transparent: true,
        roughness: 0.4,
        depthWrite: false
      })
    );
    doorDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    doorDecal.position.set(side * 0.860, 0.24, 0.54);
    target.add(doorDecal);
  });

  // 4. Rounded, Sculpted 2025 992.2 Carrera 4 GTS Rear Fascia (continuous unbroken LED lightbar, smooth rounded cheeks!)
  const barCurvePts = [];
  const lowerHousingPts = [];
  const ledCurvePts = [];
  const numSamples = 48;
  for (let i = 0; i <= numSamples; i++) {
    const u = i / numSamples;
    const theta = (0.258 + u * 0.484) * Math.PI;
    const p = evaluateGtsBodySurface(-2.20, theta);
    const tCenter = Math.abs(u - 0.5) * 2; // 0 at center -> 1 at outer corner
    const yPos = 0.718 - Math.pow(tCenter, 2.2) * 0.018;
    // Stay cleanly proud of the curved rear dome across the full width while wrapping ONLY the very outer tips inward!
    const domeClearance = 0.024 * Math.cos(tCenter * Math.PI * 0.5) + 0.012;
    const cornerWrap = Math.pow(tCenter, 3.0) * 0.012;
    const zBack = p.z - domeClearance + cornerWrap;

    barCurvePts.push(new THREE.Vector3(p.x * 0.968, yPos, zBack + 0.006));
    lowerHousingPts.push(new THREE.Vector3(p.x * 0.966, yPos - 0.014, zBack + 0.008));
    ledCurvePts.push(new THREE.Vector3(p.x * 0.966, yPos + 0.003, zBack - 0.011));
  }
  const barCurve = new THREE.CatmullRomCurve3(barCurvePts);
  const lowerCurve = new THREE.CatmullRomCurve3(lowerHousingPts);
  const ledCurve = new THREE.CatmullRomCurve3(ledCurvePts);

  // Continuous unbroken recessed dark taillight housing + razor-thin crimson LED lightbar!
  rearFasciaGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(barCurve, 56, 0.019, 10, false), materials.glossBlack)
  );
  rearFasciaGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 52, 0.011, 8, false), materials.anodizedBlack)
  );
  rearFasciaGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 56, 0.0072, 8, false), materials.ledRed)
  );

  // Crisp slim outer-corner white reverse/turn LED accent strips tucked flush beneath outer taillight tips
  [-1, 1].forEach((side) => {
    const cornerP = evaluateGtsBodySurface(-2.18, side > 0 ? 0.29 * Math.PI : 0.71 * Math.PI);
    const revStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.007, 0.012),
      materials.ledWhite
    );
    revStrip.position.set(cornerP.x * 0.94, 0.692, cornerP.z - 0.010);
    revStrip.rotation.y = -side * 0.30;
    rearFasciaGroup.add(revStrip);
  });

  // Crisp silver-chrome "P O R S C H E" & "911 Carrera 4 GTS" rear script tucked cleanly under continuous lightbar
  const centerTailP = evaluateGtsBodySurface(-2.20, Math.PI * 0.5);
  const tailZ = centerTailP.z - 0.020;

  const porscheTex = createDecalTexture('P O R S C H E', '#e4ecf7', 'transparent', 46);
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.052),
    new THREE.MeshStandardMaterial({
      map: porscheTex,
      transparent: true,
      roughness: 0.32,
      depthWrite: false
    })
  );
  badge.position.set(0, 0.674, tailZ - 0.010);
  badge.rotation.y = Math.PI;
  rearFasciaGroup.add(badge);

  const gtsTex = createDecalTexture('911 Carrera 4 GTS', '#dce5f2', 'transparent', 42);
  const gtsBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.046),
    new THREE.MeshStandardMaterial({
      map: gtsTex,
      transparent: true,
      roughness: 0.34,
      depthWrite: false
    })
  );
  gtsBadge.position.set(0, 0.620, tailZ - 0.012);
  gtsBadge.rotation.y = Math.PI;
  rearFasciaGroup.add(gtsBadge);

  // Recessed California "PORSCHE" License Plate nestled flush in the painted Shark Blue center bumper!
  const platePocket = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.180, 0.024), materials.matteBlack);
  platePocket.position.set(0, 0.455, tailZ + 0.008);
  rearFasciaGroup.add(platePocket);

  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.312, 0.156),
    new THREE.MeshStandardMaterial({
      map: createLicensePlateTexture('PORSCHE'),
      roughness: 0.30,
      metalness: 0.12
    })
  );
  plateMesh.position.set(0, 0.455, tailZ - 0.006);
  plateMesh.rotation.y = Math.PI;
  rearFasciaGroup.add(plateMesh);

  // Taut, Flush 2025 992.2 GTS Matte-Black Lower Rear Diffuser Valance (tucked cleanly UNDER the painted bumper with upward rake — ZERO sticking-out shelf!)
  const valanceShape = new THREE.Shape();
  valanceShape.moveTo(-0.62, 0.165);
  valanceShape.quadraticCurveTo(-0.59, 0.275, -0.46, 0.305);
  valanceShape.quadraticCurveTo(0.0, 0.330, 0.46, 0.305);
  valanceShape.quadraticCurveTo(0.59, 0.275, 0.62, 0.165);
  valanceShape.closePath();

  const valanceGeo = new THREE.ExtrudeGeometry(valanceShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 28
  });
  const vPos = valanceGeo.attributes.position;
  for (let i = 0; i < vPos.count; i++) {
    const vx = vPos.getX(i);
    const vy = vPos.getY(i);
    // Curve sides forward with bumper + gently rake bottom edge forward so it stays flush and visible without sticking out!
    const sideWrap = Math.pow(Math.abs(vx) / 0.68, 1.85) * 0.115;
    const bottomTuck = Math.max(0, 0.33 - vy) * 0.14;
    vPos.setZ(i, vPos.getZ(i) + sideWrap + bottomTuck);
  }
  valanceGeo.computeVertexNormals();
  const lowerValance = new THREE.Mesh(valanceGeo, materials.matteBlack);
  // Tucked cleanly forward underneath the lower blue bumper lip so it never protrudes rearward!
  lowerValance.position.set(0, 0, tailZ + 0.112);
  rearFasciaGroup.add(lowerValance);

  // Sculpted vertical diffuser divider strakes tucked strictly INSIDE the matte-black valance framing the twin exhausts!
  [-0.240, 0.0, 0.240].forEach((sx) => {
    const sz = tailZ + 0.142 + Math.pow(Math.abs(sx) / 0.68, 1.85) * 0.105;
    const strake = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.086, 0.052),
      materials.anodizedBlack
    );
    strake.position.set(sx, 0.228, sz);
    rearFasciaGroup.add(strake);
  });

  // Authentic 2025 992.2 GTS Centered-Pair Large Dark-Anodized Oval Sport Exhaust Tailpipes (flush with tucked diffuser!)
  [-0.132, 0.132].forEach((ex) => {
    const ez = tailZ + 0.162 + Math.pow(Math.abs(ex) / 0.68, 1.85) * 0.085;
    const outerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.13, 28, 1, true),
      materials.anodizedBlack
    );
    outerPipe.rotation.x = Math.PI / 2;
    outerPipe.scale.set(1.20, 1.0, 0.88);
    outerPipe.position.set(ex, 0.228, ez);
    rearFasciaGroup.add(outerPipe);

    const lipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.0052, 8, 28),
      materials.anodizedBlack
    );
    lipRing.scale.set(1.20, 0.88, 1.0);
    lipRing.position.set(ex, 0.228, ez - 0.060);
    rearFasciaGroup.add(lipRing);
  });

  // Bright-Red Horizontal Rear Reflectors sitting flush IN the painted Shark Blue outer bumper cheeks!
  [-1, 1].forEach((side) => {
    const rx = side * 0.50;
    const rz = tailZ + 0.068 + Math.pow(Math.abs(rx) / 0.68, 1.85) * 0.105;
    const reflector = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.017, 0.012),
      new THREE.MeshStandardMaterial({
        color: '#dc1e26',
        emissive: '#991016',
        emissiveIntensity: 0.72,
        roughness: 0.15
      })
    );
    reflector.position.set(rx, 0.358, rz);
    reflector.rotation.y = -side * 0.38;
    rearFasciaGroup.add(reflector);
  });

  return {
    group,
    parts: {
      headlightsGroup,
      frontFasciaGroup,
      rearFasciaGroup,
      sideLeft,
      sideRight
    }
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Assembles the complete Shark Blue 911 Carrera 4 GTS Cabriolet + Exploded View controller!
 */
export function createCarrera4GtsCabriolet() {
  const materials = createGtsMaterials();
  const root = new THREE.Group();
  root.name = 'Porsche911Carrera4GTSCabriolet';

  const body = buildCabrioletBody(materials);
  const wheels = buildPorscheWheels(materials, {
    style: 'gts2025',
    radiusScale: 1.02,
    caliperTextColor: '#f4f6fa',
    frontTireSpec: '245/35 ZR 20',
    rearTireSpec: '315/30 ZR 21'
  });
  const exterior = buildGtsExterior(materials);
  const interiorGroup = buildCarrera4GtsCabrioletInterior(materials);
  // Dedicated 2025 992.2 3.6L eTurbo T-Hybrid Flat-6, 8-spd Hybrid PDK, AWD front diff/shafts & 400V HV battery!
  const internals = buildPorscheInternals(materials, { isHybridGts: true });

  // Authentic 2025 992.2 GTS PASM Sport street stance (tight clean fender arch gap, zero tire poke-through!)
  const gtsRideY = 0.010;
  body.group.position.y = gtsRideY;
  exterior.group.position.y = gtsRideY;
  interiorGroup.position.y = gtsRideY;
  internals.parts.frameGroup.position.y = gtsRideY;
  internals.parts.pdkGroup.position.y = gtsRideY;
  internals.parts.radiatorGroup.position.y += gtsRideY;
  internals.parts.engineRoot.position.y += gtsRideY;
  // Nudge T-Hybrid rear engine/exhaust forward to match the tightened 992.2 rear overhang (zero poke-through!)
  internals.parts.engineRoot.position.z += 0.068;

  // Apply exact reference L/H ratio (3.4183) while keeping wheels 100% circular!
  body.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);
  exterior.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);
  interiorGroup.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);
  internals.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);

  root.add(body.group, wheels.group, exterior.group, interiorGroup, internals.group);

  // Build dedicated Exploded View controller for the Carrera 4 GTS Cabriolet
  const tracks = [];
  const register = (obj, offsetVec, delay = 0) => {
    if (!obj) return;
    tracks.push({
      obj,
      basePos: obj.position.clone(),
      offset: new THREE.Vector3(...offsetVec),
      delay
    });
  };

  register(body.parts.mainShellGroup, [0, 1.18, 0], 0.04);
  register(body.parts.windshieldGroup, [0, 1.72, 0.42], 0.10);
  register(body.parts.tonneauGroup, [0, 1.56, -0.45], 0.10);
  register(exterior.parts.frontFasciaGroup, [0, 0.10, 0.86], 0.06);
  register(exterior.parts.headlightsGroup, [0, 0.56, 0.72], 0.08);
  register(exterior.parts.rearFasciaGroup, [0, 0.14, -0.92], 0.06);
  register(exterior.parts.sideLeft, [-0.46, 1.18, 0], 0.06);
  register(exterior.parts.sideRight, [0.46, 1.18, 0], 0.06);
  register(interiorGroup, [0, 0.32, 0], 0.05);

  wheels.corners.forEach(({ side, rimTireGroup, brakeGroup }) => {
    register(rimTireGroup, [side * 0.78, 0, 0], 0.02);
    register(brakeGroup, [side * 0.36, 0, 0], 0.05);
  });

  register(internals.parts.engineRoot, [0, 0.12, -0.34], 0.06);
  register(internals.parts.intakePlenumGroup, [0, 0.42, 0], 0.14);
  register(internals.parts.exhaustGroup, [0, -0.15, -0.20], 0.10);
  register(internals.parts.radiatorGroup, [0, 0.22, 0.34], 0.08);

  let current = 0;
  let target = 0;
  const speed = 1.15;

  const applyFactor = (factor) => {
    if (body.parts.lightBlockersGroup) {
      body.parts.lightBlockersGroup.visible = factor < 0.03;
    }
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      const localT = Math.max(0, Math.min(1, (factor - tr.delay) / (1 - tr.delay)));
      const eased = easeInOutCubic(localT);
      tr.obj.position.copy(tr.basePos).addScaledVector(tr.offset, eased);
    }
  };
  applyFactor(0);

  const explodeCtrl = {
    setTarget(val) {
      if (!Number.isFinite(val)) return;
      target = Math.max(0, Math.min(1, val));
    },
    setImmediate(val) {
      if (!Number.isFinite(val)) return;
      current = Math.max(0, Math.min(1, val));
      target = current;
      applyFactor(current);
    },
    isExploded() {
      return target > 0.5;
    },
    getValue() {
      return current;
    },
    update(dt, onProgress) {
      if (Math.abs(target - current) < 0.0005) {
        if (current !== target) {
          current = target;
          applyFactor(current);
          if (onProgress) onProgress(current);
        }
        return;
      }
      const step = speed * dt;
      if (current < target) current = Math.min(target, current + step);
      else current = Math.max(target, current - step);
      applyFactor(current);
      if (onProgress) onProgress(current);
    }
  };

  return { root, explodeCtrl };
}
