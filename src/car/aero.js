import * as THREE from 'three';
import {
  evaluateBodySurface,
  buildDoorMountedMirror,
  buildFlushPorscheHeadlights
} from './bodyGeometry.js';
import { createDecalTexture, createLicensePlateTexture } from './materials.js';
import { buildGt3RsInterior } from './interior.js';

/**
 * Creates a true cambered inverted-airfoil ExtrudeGeometry along X axis.
 */
function createAirfoilGeometry(chord, thickness, span, camber = 0.09) {
  const shape = new THREE.Shape();
  const steps = 24;

  // Upper surface (leading edge at +chord/2, trailing edge at -chord/2)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = leading edge, 1 = trailing edge
    const x = chord * (0.5 - t);
    // NACA thickness distribution
    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(t) -
        0.126 * t -
        0.3516 * t * t +
        0.2843 * t * t * t -
        0.1015 * t * t * t * t);
    // Inverted camber for downforce (curved downward toward trailing edge)
    const yc = -camber * chord * Math.sin(Math.PI * t) * 0.45 + 0.06 * chord * (t - 0.5);
    if (i === 0) shape.moveTo(x, yc + yt);
    else shape.lineTo(x, yc + yt);
  }
  // Lower surface back to leading edge
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = chord * (0.5 - t);
    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(t) -
        0.126 * t -
        0.3516 * t * t +
        0.2843 * t * t * t -
        0.1015 * t * t * t * t);
    const yc = -camber * chord * Math.sin(Math.PI * t) * 0.45 + 0.06 * chord * (t - 0.5);
    shape.lineTo(x, yc - yt);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2
  });
  geo.center();
  // Rotate so span runs along X, chord runs along Z (+Z leading, -Z trailing)
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Builds the massive 992 GT3 RS Swan-Neck Dual-Element DRS Rear Wing.
 */
function buildSwanNeckWing(materials) {
  const wingGroup = new THREE.Group();
  wingGroup.name = 'SwanNeckWing';
  // Align wing to exact reference WingH / RoofH = 1.057 ratio & shortened rear overhang
  wingGroup.position.set(0, -0.105, 0.15);

  const wingSpan = 1.84;

  // 1. Main lower airfoil in body-colored Racing Yellow (exact match to track spec!)
  const mainGeo = createAirfoilGeometry(0.30, 0.044, wingSpan, 0.12);
  const mainWing = new THREE.Mesh(mainGeo, materials.bodyPaint);
  mainWing.position.set(0, 1.29, -2.01);
  mainWing.rotation.x = -0.14; // Downforce angle of attack
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  wingGroup.add(mainWing);

  // 2. Upper DRS secondary flap element in body-colored Racing Yellow
  const drsGeo = createAirfoilGeometry(0.185, 0.028, wingSpan - 0.02, 0.14);
  const drsFlap = new THREE.Mesh(drsGeo, materials.bodyPaint);
  drsFlap.position.set(0, 1.385, -2.14);
  drsFlap.rotation.x = -0.34;
  drsFlap.castShadow = true;
  wingGroup.add(drsFlap);

  // 3. Dual Swept Swan-Neck Upright Pylons (mount on decklid, loop OVER the top of main wing!)
  [-1, 1].forEach((side) => {
    const xPos = side * 0.39;

    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(0.24, 0.0);    // Front base on rear decklid
    pylonShape.lineTo(-0.08, 0.0);   // Rear base
    pylonShape.bezierCurveTo(-0.22, 0.16, -0.34, 0.34, -0.30, 0.49); // Swept back trailing edge
    pylonShape.lineTo(-0.22, 0.54);  // Top arch over main wing
    pylonShape.bezierCurveTo(-0.02, 0.56, 0.04, 0.45, -0.04, 0.39);  // Swan-neck hook down onto wing top!
    pylonShape.lineTo(-0.11, 0.39);
    pylonShape.bezierCurveTo(-0.14, 0.44, -0.10, 0.46, -0.18, 0.45);
    pylonShape.bezierCurveTo(-0.18, 0.32, 0.04, 0.18, 0.24, 0.0);
    pylonShape.closePath();

    const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2
    });
    pylonGeo.center();
    pylonGeo.rotateY(Math.PI / 2);

    const pylon = new THREE.Mesh(pylonGeo, materials.anodizedBlack);
    pylon.position.set(xPos, 1.13, -1.87);
    pylon.castShadow = true;
    wingGroup.add(pylon);

    // Machined billet aluminum top mounting clamp & DRS hydraulic actuator link
    const clamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.032, 0.11),
      materials.machinedAluminum
    );
    clamp.position.set(xPos, 1.325, -1.99);
    wingGroup.add(clamp);

    const actuator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.16, 10),
      materials.machinedAluminum
    );
    actuator.position.set(xPos, 1.355, -2.07);
    actuator.rotation.x = 1.15;
    wingGroup.add(actuator);

    // Base flange bolted to rear decklid
    const baseFlange = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.024, 0.34),
      materials.carbonSatin
    );
    baseFlange.position.set(xPos, 0.885, -1.78);
    wingGroup.add(baseFlange);
  });

  // 4. Sculpted Dark Carbon Wing Endplates with subtle Racing Yellow "GT3 RS" decals
  const gt3Tex = createDecalTexture('GT3 RS', '#f0c200', 'transparent', 72);
  const decalMat = new THREE.MeshStandardMaterial({
    map: gt3Tex,
    transparent: true,
    roughness: 0.25,
    depthWrite: false
  });

  [-1, 1].forEach((side) => {
    const epShape = new THREE.Shape();
    epShape.moveTo(0.24, -0.10);
    epShape.lineTo(0.18, 0.10);
    epShape.lineTo(-0.24, 0.18);
    epShape.lineTo(-0.30, 0.08);
    epShape.lineTo(-0.26, -0.14);
    epShape.lineTo(0.08, -0.16);
    epShape.closePath();

    const epGeo = new THREE.ExtrudeGeometry(epShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2
    });
    epGeo.center();
    epGeo.rotateY(Math.PI / 2);

    const endplate = new THREE.Mesh(epGeo, materials.carbonGloss);
    endplate.position.set(side * (wingSpan * 0.5 + 0.005), 1.32, -2.05);
    endplate.castShadow = true;
    wingGroup.add(endplate);

    // Outer face GT3 RS graphic
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), decalMat);
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    decal.position.set(side * (wingSpan * 0.5 + 0.015), 1.33, -2.04);
    wingGroup.add(decal);
  });

  return wingGroup;
}

/**
 * Builds the iconic Porsche oval PDLS+ 4-point LED headlights nestled flush into the raised front fenders.
 */
function buildHeadlights(materials) {
  return buildFlushPorscheHeadlights(materials);
}

/**
 * Builds the authentic 992 GT3 RS rear end matching the reference track car:
 * - Crisp integrated ducktail lip
 * - Wrap-around smoked taillight assembly with razor-thin full-width red LED bar & inset PORSCHE script
 * - Satin black GT3 RS emblem on the horizontal Racing Yellow upper bumper band
 * - Wide inverted-U matte-black/carbon lower center rear bumper with horizontal red reflector strips & California plate
 * - Aggressive vertical carbon corner aero blades behind the rear wheels sweeping into an 8-fin lower diffuser & twin center exhaust!
 */
function buildRearFascia(materials) {
  const group = new THREE.Group();
  group.name = 'RearFascia';

  // 1. Full-Width 992 Wrap-Around Curvy Taillight Assembly sampled DIRECTLY on evaluateBodySurface
  // so it hugs the exact curvy elliptical 911 rear tail to the sub-millimeter with ZERO overhang!
  const barCurvePts = [];
  const lowerHousingPts = [];
  const ledCurvePts = [];
  const numSamples = 40;
  for (let i = 0; i <= numSamples; i++) {
    const u = i / numSamples; // 0 (right corner) -> 1 (left corner)
    const theta = (0.25 + u * 0.50) * Math.PI;
    const p = evaluateBodySurface(-2.252, theta);
    const tCenter = Math.abs(u - 0.5) * 2; // 0 at center, 1 at outer corners
    // Slight inward tuck at the outer tips so the bar terminates cleanly flush inside the yellow quarter panel!
    const zOut = -0.006 * (1 - 0.45 * tCenter);
    const yPos = 0.772 - Math.pow(tCenter, 2.0) * 0.022;

    barCurvePts.push(new THREE.Vector3(p.x * 0.995, yPos, p.z + zOut));
    lowerHousingPts.push(new THREE.Vector3(p.x * 0.992, yPos - 0.020, p.z + zOut + 0.004));
    ledCurvePts.push(new THREE.Vector3(p.x * 0.992, yPos + 0.006, p.z + zOut - 0.017));
  }
  const barCurve = new THREE.CatmullRomCurve3(barCurvePts);
  const lowerCurve = new THREE.CatmullRomCurve3(lowerHousingPts);
  const ledCurve = new THREE.CatmullRomCurve3(ledCurvePts);

  // Gloss black recessed taillight channel
  const channelMesh = new THREE.Mesh(
    new THREE.TubeGeometry(barCurve, 56, 0.024, 10, false),
    materials.glossBlack
  );
  group.add(channelMesh);

  // Sleek outer smoked lower lens housing wrapping smoothly flush along both curved rear quarters
  const lowerLensMesh = new THREE.Mesh(
    new THREE.TubeGeometry(lowerCurve, 52, 0.014, 8, false),
    materials.anodizedBlack
  );
  group.add(lowerLensMesh);

  // Continuous razor-sharp glowing ruby-red 992 LED light bar along top edge!
  const ledStrip = new THREE.Mesh(
    new THREE.TubeGeometry(ledCurve, 56, 0.0085, 8, false),
    materials.ledRed
  );
  group.add(ledStrip);

  // Subtle smoked/silver outer light accent blades wrapping flush inside the curved corners
  [-1, 1].forEach((side) => {
    const cornerPts = [];
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const u = side > 0 ? 0.02 + f * 0.17 : 0.98 - f * 0.17;
      const theta = (0.25 + u * 0.50) * Math.PI;
      const p = evaluateBodySurface(-2.252, theta);
      const tCenter = Math.abs(u - 0.5) * 2;
      const yPos = 0.752 - Math.pow(tCenter, 2.0) * 0.022;
      cornerPts.push(new THREE.Vector3(p.x * 0.995, yPos, p.z - 0.014));
    }
    const cornerAccent = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cornerPts), 14, 0.005, 6, false),
      materials.machinedAluminum
    );
    group.add(cornerAccent);
  });

  // Crisp satin black "P O R S C H E" script tucked directly beneath the red lightbar
  const porscheTex = createDecalTexture('P O R S C H E', '#0d0f13', 'transparent', 50);
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.50, 0.060),
    new THREE.MeshStandardMaterial({
      map: porscheTex,
      transparent: true,
      roughness: 0.9,
      metalness: 0.0,
      depthWrite: false
    })
  );
  badge.position.set(0, 0.730, -2.255);
  badge.rotation.y = Math.PI;
  group.add(badge);

  // Small satin black "GT3 RS" emblem on the curved Racing Yellow upper rear bumper band
  const rsTex = createDecalTexture('GT3 RS', '#121418', 'transparent', 56);
  const rsBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.044),
    new THREE.MeshStandardMaterial({
      map: rsTex,
      transparent: true,
      roughness: 0.88,
      metalness: 0.0,
      depthWrite: false
    })
  );
  rsBadge.position.set(0, 0.662, -2.258);
  rsBadge.rotation.y = Math.PI;
  group.add(rsBadge);

  // 2. Curvy Inverted-U Matte-Black / Satin-Carbon Lower Center Rear Bumper Fascia
  // Smoothly bowed around the elliptical 911 tail with soft rounded upper shoulders!
  const bumperShape = new THREE.Shape();
  bumperShape.moveTo(-0.66, 0.16);
  bumperShape.quadraticCurveTo(-0.64, 0.44, -0.54, 0.485);
  bumperShape.quadraticCurveTo(0.0, 0.51, 0.54, 0.485);
  bumperShape.quadraticCurveTo(0.64, 0.44, 0.66, 0.16);
  bumperShape.closePath();

  const bumperGeo = new THREE.ExtrudeGeometry(bumperShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 24
  });
  // Sweeping elliptical wrap curvature matching the tightened 911 rear tail!
  const bPos = bumperGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const curveBack = Math.pow(Math.abs(bx) / 0.74, 1.85) * 0.105;
    bPos.setZ(i, bPos.getZ(i) + curveBack);
  }
  bumperGeo.computeVertexNormals();

  const centerBumper = new THREE.Mesh(bumperGeo, materials.carbonSatin);
  centerBumper.position.set(0, 0, -2.270);
  centerBumper.castShadow = true;
  centerBumper.receiveShadow = true;
  group.add(centerBumper);

  // Recessed central license plate pocket & crisp "PORSCHE" California plate
  const platePocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.18, 0.025),
    materials.matteBlack
  );
  platePocket.position.set(0, 0.378, -2.274);
  group.add(platePocket);

  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.305, 0.152),
    new THREE.MeshStandardMaterial({
      map: createLicensePlateTexture('PORSCHE'),
      roughness: 0.32,
      metalness: 0.12
    })
  );
  plateMesh.position.set(0, 0.378, -2.288);
  plateMesh.rotation.y = Math.PI;
  group.add(plateMesh);

  // Slim horizontal ruby-red rear bumper reflector strips curving along the dark bumper cheeks
  [-1, 1].forEach((side) => {
    const rx = side * 0.435;
    const rz = -2.272 + Math.pow(Math.abs(rx) / 0.74, 1.85) * 0.105;
    const reflector = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.016, 0.018),
      new THREE.MeshStandardMaterial({
        color: '#a8121a',
        emissive: '#68080c',
        emissiveIntensity: 0.55,
        roughness: 0.15
      })
    );
    reflector.position.set(rx, 0.355, rz);
    reflector.rotation.y = -side * 0.28;
    group.add(reflector);
  });

  // 3. Sculpted Vertical Carbon Rear Wheel-Arch Aero Blades & Curved Corner Spats behind rear wheels
  [-1, 1].forEach((side) => {
    const cornerBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.37, 0.20),
      materials.carbonSatin
    );
    cornerBlade.position.set(side * 0.855, 0.32, -1.80);
    cornerBlade.rotation.y = side * 0.18;
    cornerBlade.castShadow = true;
    group.add(cornerBlade);

    const cornerSpat = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.024, 0.36),
      materials.carbonSatin
    );
    cornerSpat.position.set(side * 0.77, 0.152, -1.91);
    cornerSpat.rotation.y = side * 0.28;
    cornerSpat.castShadow = true;
    group.add(cornerSpat);
  });

  // 4. Curvy 8-Fin Carbon Rear Diffuser (bows cleanly rearward along -Z matching shortened tail!)
  const diffShape = new THREE.Shape();
  diffShape.moveTo(-0.76, 0.02);
  diffShape.quadraticCurveTo(0.0, -0.20, 0.76, 0.02);
  diffShape.lineTo(0.68, 0.24);
  diffShape.lineTo(-0.68, 0.24);
  diffShape.closePath();

  const diffGeo = new THREE.ExtrudeGeometry(diffShape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3
  });
  diffGeo.rotateX(Math.PI / 2);
  const diffBase = new THREE.Mesh(diffGeo, materials.carbonSatin);
  diffBase.position.set(0, 0.22, -2.06);
  diffBase.castShadow = true;
  group.add(diffBase);

  const finXs = [-0.62, -0.47, -0.32, -0.19, 0.19, 0.32, 0.47, 0.62];
  finXs.forEach((fx) => {
    const fz = -2.13 + Math.pow(Math.abs(fx) / 0.74, 1.85) * 0.105;
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.135, 0.26),
      materials.carbonGloss
    );
    fin.position.set(fx, 0.162, fz);
    fin.rotation.x = 0.14;
    fin.rotation.y = -Math.sign(fx) * (Math.abs(fx) * 0.22);
    fin.castShadow = true;
    group.add(fin);
  });

  // 5. Twin Center-Mounted Heat-Blued Titanium Exhaust Tips nestled in the curved diffuser tunnel
  const exhaustHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.105, 0.16),
    materials.matteBlack
  );
  exhaustHousing.position.set(0, 0.195, -2.17);
  group.add(exhaustHousing);

  [-0.068, 0.068].forEach((ex) => {
    const outerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.043, 0.043, 0.16, 28, 1, true),
      materials.titaniumExhaust
    );
    outerPipe.rotation.x = Math.PI / 2;
    outerPipe.position.set(ex, 0.192, -2.19);
    group.add(outerPipe);

    const lipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.041, 0.0045, 8, 28),
      materials.titaniumExhaust
    );
    lipRing.position.set(ex, 0.192, -2.265);
    group.add(lipRing);

    const innerDark = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.14, 20),
      materials.matteBlack
    );
    innerDark.rotation.x = Math.PI / 2;
    innerDark.position.set(ex, 0.192, -2.175);
    group.add(innerDark);
  });

  return group;
}

/**
 * Generates the authentic factory 992 Porsche 911 GT3 RS Pyro Red lower door graphic panel:
 * bold slanted Pyro Red stripe bar with wide italicized "GT3 RS" knocked out so the body paint
 * shows cleanly through the lettering and Pyro Red outline framing the upper crests & "RS"!
 */
function createGt3RsPyroRedSideLiveryTexture() {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  const pyroRed = '#cf1920';

  // 1. Bold Pyro Red lower door stripe panel with subtle slanted forward-leaning ends
  ctx.fillStyle = pyroRed;
  ctx.beginPath();
  ctx.moveTo(46, 128);
  ctx.lineTo(996, 128);
  ctx.lineTo(976, 224);
  ctx.lineTo(26, 224);
  ctx.closePath();
  ctx.fill();

  // Helper to apply the wide, heavily italicized 992 GT3 RS typography transform
  const drawGt3RsText = (mode, lineWidth = 10) => {
    ctx.save();
    // Shift origin & apply iconic wide stretch + aggressive forward slant
    ctx.translate(152, 204);
    ctx.transform(1.38, 0, -0.34, 1.0, 0, 0);
    ctx.font = '900 132px "Arial Black", Impact, "Helvetica Neue", sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const gt3Str = 'GT3';
    const rsStr = 'RS';
    const gt3X = 0;
    const rsX = 318;

    if (mode === 'outerStroke') {
      ctx.strokeStyle = pyroRed;
      ctx.lineWidth = lineWidth;
      ctx.strokeText(gt3Str, gt3X, 0);
      ctx.strokeText(rsStr, rsX, 0);
    } else if (mode === 'knockout') {
      ctx.fillStyle = '#000000';
      ctx.fillText(gt3Str, gt3X, 0);
      ctx.fillText(rsStr, rsX, 0);
    } else if (mode === 'innerRsOutline') {
      ctx.strokeStyle = pyroRed;
      ctx.lineWidth = lineWidth;
      ctx.strokeText(gt3Str, gt3X, 0);
      ctx.strokeText(rsStr, rsX, 0);
    }
    ctx.restore();
  };

  // 2. Draw outer Pyro Red border behind the letters (creates the raised red rim above the stripe!)
  drawGt3RsText('outerStroke', 18);

  // 3. Knock out the letter interiors to transparent so the Racing Yellow body paint shows through!
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  drawGt3RsText('knockout');
  ctx.restore();

  // 4. Crisp Pyro Red outline defining the open-outline "RS" and upper "GT3" edges
  drawGt3RsText('innerRsOutline', 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a fine dark motorsport hexagonal radiator mesh texture for the 992 GT3 RS front intake mouth.
 */
function createHoneycombGrilleTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#07080a';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#24272f';
  ctx.lineWidth = 2.2;
  const r = 9;
  const dx = r * 1.732;
  const dy = r * 1.5;
  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx + (row % 2 ? dx * 0.5 : 0);
      const cy = row * dy;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a crisp full-color Porsche Stuttgart shield crest texture for the GT3 RS nose.
 */
function createGt3NoseCrestTexture() {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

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
  ctx.strokeStyle = '#1b1710';
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(52, 58);
  ctx.lineTo(204, 58);
  ctx.lineTo(196, 142);
  ctx.quadraticCurveTo(half, 222, half, 222);
  ctx.quadraticCurveTo(half, 222, 60, 142);
  ctx.closePath();
  ctx.clip();

  const drawStripes = (x0, y0, w, h) => {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#14161b';
      ctx.fillRect(x0, y0 + (i * h) / 5, w, h / 5 + 1);
    }
  };
  drawStripes(half, 58, 90, 74);
  drawStripes(48, 132, 80, 92);

  ctx.fillStyle = '#e5be4f';
  ctx.strokeStyle = '#1d180e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(half - 24, 100);
  ctx.lineTo(half + 24, 100);
  ctx.lineTo(half + 22, 148);
  ctx.quadraticCurveTo(half, 174, half, 174);
  ctx.quadraticCurveTo(half, 174, half - 22, 148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(half, 136, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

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
 * Builds front carbon splitter, intake grille, dive-plane canards, hood S-duct vents,
 * front fender louvers, roof aero fins, side blades, and mirrors — organized into separable groups for Exploded View!
 */
function buildAeroDetails(materials) {
  const group = new THREE.Group();
  group.name = 'AeroDetails';

  const frontAeroGroup = new THREE.Group();
  frontAeroGroup.name = 'FrontAeroGroup';
  group.add(frontAeroGroup);

  const sideAeroLeft = new THREE.Group();
  sideAeroLeft.name = 'SideAeroLeft';
  group.add(sideAeroLeft);

  const sideAeroRight = new THREE.Group();
  sideAeroRight.name = 'SideAeroRight';
  group.add(sideAeroRight);

  const hoodVentsGroup = new THREE.Group();
  hoodVentsGroup.name = 'HoodVentsGroup';
  group.add(hoodVentsGroup);

  const roofFinsGroup = new THREE.Group();
  roofFinsGroup.name = 'RoofFinsGroup';
  group.add(roofFinsGroup);

  // 1. Authentic 992 Porsche 911 GT3 RS Front Bumper Fascia:
  //    - Wide sculpted matte-carbon trapezoidal surround with outer solid carbon cheeks
  //    - Deep recessed central hexagonal mesh radiator mouth divided by 2 crisp vertical splitter struts
  //    - Razor-thin recessed horizontal LED DRL/turn-signal blades directly above the outer grille shoulders!
  const surroundShape = new THREE.Shape();
  surroundShape.moveTo(-0.78, 0.142);
  surroundShape.lineTo(-0.74, 0.348);
  surroundShape.quadraticCurveTo(-0.68, 0.378, -0.52, 0.376);
  surroundShape.lineTo(0.52, 0.376);
  surroundShape.quadraticCurveTo(0.68, 0.378, 0.74, 0.348);
  surroundShape.lineTo(0.78, 0.142);
  surroundShape.closePath();

  // Cut out the wide central trapezoidal radiator opening so the outer cheeks are sculpted matte-carbon!
  const mouthHole = new THREE.Path();
  mouthHole.moveTo(-0.48, 0.172);
  mouthHole.quadraticCurveTo(-0.46, 0.330, -0.40, 0.336);
  mouthHole.lineTo(0.40, 0.336);
  mouthHole.quadraticCurveTo(0.46, 0.330, 0.48, 0.172);
  mouthHole.closePath();
  surroundShape.holes.push(mouthHole);

  const surroundGeo = new THREE.ExtrudeGeometry(surroundShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 3,
    curveSegments: 20
  });
  // Bow smoothly around the curved 992 nose planform so outer cheeks wrap cleanly into painted yellow corners!
  const sPos = surroundGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const curveBack = Math.pow(Math.abs(sx) / 0.84, 1.95) * 0.185;
    sPos.setZ(i, sPos.getZ(i) - curveBack);
  }
  surroundGeo.computeVertexNormals();
  const frontSurround = new THREE.Mesh(surroundGeo, materials.carbonSatin);
  frontSurround.position.set(0, 0, 2.205);
  frontSurround.castShadow = true;
  frontSurround.receiveShadow = true;
  frontAeroGroup.add(frontSurround);

  // Fine dark hexagonal motorsport radiator mesh recessed cleanly inside the central mouth (proud of yellow cap!)
  const hexTex = createHoneycombGrilleTexture();
  const grilleMeshMat = new THREE.MeshStandardMaterial({
    map: hexTex,
    roughness: 0.75,
    metalness: 0.22
  });
  const grilleGeo = new THREE.PlaneGeometry(0.98, 0.175, 24, 4);
  const gPos = grilleGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    gPos.setZ(i, -Math.pow(Math.abs(gx) / 0.84, 1.95) * 0.105);
  }
  grilleGeo.computeVertexNormals();
  const grilleMesh = new THREE.Mesh(grilleGeo, grilleMeshMat);
  grilleMesh.position.set(0, 0.252, 2.308);
  frontAeroGroup.add(grilleMesh);

  // Two signature thin vertical matte-black radiator mouth splitter struts dividing the grille into 3 bays!
  [-0.165, 0.165].forEach((vx) => {
    const vz = 2.318 - Math.pow(Math.abs(vx) / 0.84, 1.95) * 0.105;
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.168, 0.036),
      materials.anodizedBlack
    );
    strut.position.set(vx, 0.252, vz);
    frontAeroGroup.add(strut);
  });

  // Razor-thin recessed horizontal LED turn-signal / DRL light blades directly above the outer grille shoulders!
  [-1, 1].forEach((side) => {
    const lx = side * 0.55;
    const lz = 2.298 - Math.pow(Math.abs(lx) / 0.84, 1.95) * 0.185;
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.024, 0.042),
      materials.glossBlack
    );
    slot.position.set(lx, 0.395, lz);
    slot.rotation.y = side * 0.26;
    frontAeroGroup.add(slot);

    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.185, 0.0085, 0.014),
      materials.ledWhite
    );
    ledBar.position.set(lx, 0.397, lz + 0.018);
    ledBar.rotation.y = side * 0.26;
    frontAeroGroup.add(ledBar);

    // Subtle flush amber side-marker ahead of front wheel arch
    const amberMarker = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.018, 0.072),
      new THREE.MeshStandardMaterial({
        color: '#f59e0b',
        emissive: '#d97706',
        emissiveIntensity: 0.45,
        roughness: 0.16
      })
    );
    amberMarker.position.set(side * 0.875, 0.365, 1.72);
    amberMarker.rotation.y = side * 0.18;
    frontAeroGroup.add(amberMarker);
  });

  // 2. Sculpted Full-Width Carbon Front Splitter Lip hugging the ground cleanly beneath the surround
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.86, -0.34);
  splitterShape.lineTo(-0.80, 0.02);
  splitterShape.quadraticCurveTo(-0.62, 0.21, 0.0, 0.24);
  splitterShape.quadraticCurveTo(0.62, 0.21, 0.80, 0.02);
  splitterShape.lineTo(0.86, -0.34);
  splitterShape.closePath();

  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.020,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2
  });
  splitterGeo.rotateX(Math.PI / 2);
  const splitter = new THREE.Mesh(splitterGeo, materials.carbonSatin);
  splitter.position.set(0, 0.132, 2.13);
  splitter.castShadow = true;
  frontAeroGroup.add(splitter);

  // 3. Contoured Front Wheel-Arch Aero Blades, Swept Door Air Outlets & Sculpted Rear Side Intake Panels!
  [-1, 1].forEach((side) => {
    const sideTarget = side > 0 ? sideAeroRight : sideAeroLeft;

    // Slim outer front bumper vertical aero flic tucked cleanly ahead of front tire
    const frontFlic = new THREE.Mesh(
      new THREE.BoxGeometry(0.020, 0.19, 0.13),
      materials.carbonSatin
    );
    frontFlic.position.set(side * 0.840, 0.215, 1.75);
    frontFlic.rotation.y = side * 0.10;
    frontFlic.castShadow = true;
    frontAeroGroup.add(frontFlic);

    // Side carbon aero skirt blade running along lower rocker
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.020, 1.72),
      materials.carbonSatin
    );
    skirt.position.set(side * 0.860, 0.128, 0.06);
    skirt.castShadow = true;
    sideTarget.add(skirt);

    // 3a. Authentic 992 GT3 RS Swept Front Door Air-Curtain Outlet & Sculpted Side Aero Blade (behind front wheel arch!)
    //     Wider at rocker sill, sweeping cleanly upward and tapering gracefully into the front door scallop!
    const outletGroup = new THREE.Group();

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.08, 0.0);
    bladeShape.lineTo(0.11, 0.0);
    bladeShape.quadraticCurveTo(0.08, 0.16, 0.03, 0.34);
    bladeShape.quadraticCurveTo(0.0, 0.39, -0.04, 0.37);
    bladeShape.quadraticCurveTo(-0.07, 0.20, -0.08, 0.0);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 3
    });
    bladeGeo.center();
    bladeGeo.rotateY(Math.PI / 2);
    const sweptBlade = new THREE.Mesh(bladeGeo, materials.carbonSatin);
    sweptBlade.position.set(side * 0.012, 0.0, -0.03);
    sweptBlade.castShadow = true;
    outletGroup.add(sweptBlade);

    // Recessed dark wheel-arch air-extraction duct tucked cleanly behind front fender trailing edge
    const ductShape = new THREE.Shape();
    ductShape.moveTo(-0.04, 0.02);
    ductShape.lineTo(0.08, 0.02);
    ductShape.quadraticCurveTo(0.06, 0.18, 0.02, 0.34);
    ductShape.lineTo(-0.03, 0.32);
    ductShape.closePath();
    const ductGeo = new THREE.ExtrudeGeometry(ductShape, { depth: 0.030, bevelEnabled: false });
    ductGeo.center();
    ductGeo.rotateY(Math.PI / 2);
    const ductMesh = new THREE.Mesh(ductGeo, materials.matteBlack);
    ductMesh.position.set(-side * 0.006, 0.01, 0.03);
    outletGroup.add(ductMesh);

    const outAnchor = evaluateBodySurface(0.79, side > 0 ? Math.PI * 0.22 : Math.PI * 0.78);
    outletGroup.position.set(outAnchor.x + side * 0.004, 0.325, 0.79);
    outletGroup.rotation.y = side * 0.08;
    sideTarget.add(outletGroup);

    // 3b. Authentic 992 GT3 RS Sculpted Teardrop/Boomerang Rear Fender Side Intake Panel (ahead of rear haunch!)
    const intakeGroup = new THREE.Group();

    const scoopOuter = new THREE.Shape();
    scoopOuter.moveTo(-0.09, -0.13);
    scoopOuter.quadraticCurveTo(0.04, -0.14, 0.09, -0.04);
    scoopOuter.quadraticCurveTo(0.11, 0.07, 0.05, 0.135);
    scoopOuter.quadraticCurveTo(-0.01, 0.155, -0.06, 0.11);
    scoopOuter.quadraticCurveTo(-0.11, 0.02, -0.09, -0.13);
    scoopOuter.closePath();

    const scoopHole = new THREE.Path();
    scoopHole.moveTo(-0.062, -0.098);
    scoopHole.quadraticCurveTo(0.02, -0.105, 0.060, -0.032);
    scoopHole.quadraticCurveTo(0.074, 0.055, 0.032, 0.102);
    scoopHole.quadraticCurveTo(-0.01, 0.115, -0.042, 0.082);
    scoopHole.quadraticCurveTo(-0.078, 0.01, -0.062, -0.098);
    scoopHole.closePath();
    scoopOuter.holes.push(scoopHole);

    const scoopBezelGeo = new THREE.ExtrudeGeometry(scoopOuter, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2
    });
    scoopBezelGeo.center();
    scoopBezelGeo.rotateY(Math.PI / 2);
    const scoopBezel = new THREE.Mesh(scoopBezelGeo, materials.carbonSatin);
    scoopBezel.castShadow = true;
    intakeGroup.add(scoopBezel);

    // Deep recessed matte-black intake throat + horizontal carbon air splitter vane inside scoop
    const throatShape = new THREE.Shape();
    throatShape.moveTo(-0.065, -0.10);
    throatShape.quadraticCurveTo(0.02, -0.108, 0.062, -0.032);
    throatShape.quadraticCurveTo(0.076, 0.055, 0.034, 0.105);
    throatShape.quadraticCurveTo(-0.01, 0.118, -0.044, 0.084);
    throatShape.quadraticCurveTo(-0.080, 0.01, -0.065, -0.10);
    throatShape.closePath();
    const throatGeo = new THREE.ExtrudeGeometry(throatShape, { depth: 0.020, bevelEnabled: false });
    throatGeo.center();
    throatGeo.rotateY(Math.PI / 2);
    const throatMesh = new THREE.Mesh(throatGeo, materials.matteBlack);
    // Seat flush inside the outer bezel (never recessed behind the yellow haunch skin!)
    throatMesh.position.x = side * 0.002;
    intakeGroup.add(throatMesh);

    const scoopVane = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.012, 0.125),
      materials.glossBlack
    );
    scoopVane.position.set(side * 0.006, 0.0, 0.0);
    intakeGroup.add(scoopVane);

    // Anchor flush on the outer curved rear-quarter flank ahead of the rear wheel arch (exact surface point + normal!)
    const inZ = -0.70;
    const inTheta = side > 0 ? Math.PI * 0.145 : Math.PI * 0.855;
    const inP = evaluateBodySurface(inZ, inTheta);
    const inFwd = evaluateBodySurface(inZ + 0.05, inTheta);
    const inUp = evaluateBodySurface(inZ, inTheta + (side > 0 ? 0.04 : -0.04));

    const vFwd = inFwd.clone().sub(inP).normalize();
    const vUp = inUp.clone().sub(inP).normalize();
    const outNormal = new THREE.Vector3().crossVectors(vUp, vFwd).normalize();
    if (outNormal.x * side < 0) outNormal.negate();

    const tangentUp = new THREE.Vector3().crossVectors(vFwd, outNormal).normalize();
    const tangentFwd = new THREE.Vector3().crossVectors(outNormal, tangentUp).normalize();
    const scoopBasis = new THREE.Matrix4().makeBasis(
      outNormal.clone().multiplyScalar(side),
      tangentUp,
      tangentFwd
    );
    intakeGroup.quaternion.setFromRotationMatrix(scoopBasis);
    intakeGroup.scale.set(0.62, 0.76, 0.72);
    intakeGroup.position.copy(inP).addScaledVector(outNormal, -0.003);
    sideTarget.add(intakeGroup);

    // Factory 992 GT3 RS Pyro Red Lower Door Graphic Panel (bold red stripe with knocked-out "GT3 RS" showing body paint!)
    const doorTex = createGt3RsPyroRedSideLiveryTexture();
    const doorDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 0.28),
      new THREE.MeshStandardMaterial({
        map: doorTex,
        transparent: true,
        roughness: 0.36,
        metalness: 0.08,
        depthWrite: false
      })
    );
    doorDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    doorDecal.position.set(side * 0.858, 0.295, -0.01);
    sideTarget.add(doorDecal);
  });

  // 4. Sculpted Weissach Twin Hood S-Duct Radiator Extractor Nostrils (beveled U-bezels + recessed ducts!)
  [-1, 1].forEach((side) => {
    const nostrilBase = evaluateBodySurface(1.48, Math.PI * 0.5 - side * 0.13 * Math.PI);
    const nostril = new THREE.Group();

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.032, 0.38),
      materials.carbonSatin
    );
    nostril.add(bezel);

    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.030, 0.30),
      materials.matteBlack
    );
    cavity.position.set(0, 0.005, 0.01);
    nostril.add(cavity);

    const vane = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.036, 0.32),
      materials.carbonGloss
    );
    vane.position.set(0, 0.008, 0.0);
    nostril.add(vane);

    nostril.position.set(side * 0.205, nostrilBase.y + 0.004, 1.48);
    nostril.rotation.set(0.21, -side * 0.06, -side * 0.04);
    hoodVentsGroup.add(nostril);
  });

  // 5. Flush Front Fender Wheel-Arch Extraction Louvers (contoured strictly along curved fender surface!)
  [-1, 1].forEach((side) => {
    const sideTarget = side > 0 ? sideAeroRight : sideAeroLeft;
    for (let s = 0; s < 5; s++) {
      const zPos = 1.41 - s * 0.068;
      const pFront = evaluateBodySurface(zPos + 0.015, Math.PI * 0.5 - side * 0.29 * Math.PI);
      const pBack = evaluateBodySurface(zPos - 0.015, Math.PI * 0.5 - side * 0.29 * Math.PI);
      const p = evaluateBodySurface(zPos, Math.PI * 0.5 - side * 0.29 * Math.PI);
      const pitch = Math.atan2(pBack.y - pFront.y, 0.03);

      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.135, 0.007, 0.034),
        materials.carbonSatin
      );
      louver.position.set(p.x * 0.992, p.y + 0.005, zPos);
      louver.rotation.set(pitch - 0.08, side * 0.05, -side * 0.22);
      sideTarget.add(louver);
    }
  });

  // 6. Weissach Twin Roof Aero Fins (channeling hot front radiator air over the rear wing)
  [-1, 1].forEach((side) => {
    const finShape = new THREE.Shape();
    finShape.moveTo(0.22, 0);
    finShape.lineTo(0.12, 0.042);
    finShape.lineTo(-0.24, 0.046);
    finShape.lineTo(-0.30, 0);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2
    });
    finGeo.center();
    finGeo.rotateY(Math.PI / 2);

    const roofFin = new THREE.Mesh(finGeo, materials.carbonGloss);
    roofFin.position.set(side * 0.345, 1.058, -0.18);
    roofFin.rotation.x = 0.035;
    roofFin.castShadow = true;
    roofFinsGroup.add(roofFin);
  });

  // 7. Door-Mounted Aerodynamic Carbon Side Mirrors anchored solidly into the painted door flank (ZERO floating gap!)
  [-1, 1].forEach((side) => {
    const sideTarget = side > 0 ? sideAeroRight : sideAeroLeft;
    sideTarget.add(buildDoorMountedMirror(side, materials, materials.carbonGloss));
  });

  // 8. Full-Color Sculpted Porsche Stuttgart Shield Hood Crest seated tangent to the GT3 RS nose!
  const crestGroup = new THREE.Group();
  const crestGasket = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.004, 0.072),
    materials.matteBlack
  );
  crestGroup.add(crestGasket);

  const crestFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.052, 0.068),
    new THREE.MeshPhysicalMaterial({
      map: createGt3NoseCrestTexture(),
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

  const noseP = evaluateBodySurface(2.05, Math.PI * 0.5);
  const noseFwd = evaluateBodySurface(2.10, Math.PI * 0.5);
  const nosePitch = Math.atan2(noseP.y - noseFwd.y, noseFwd.z - noseP.z);
  crestGroup.position.set(0, noseP.y + 0.004, noseP.z);
  crestGroup.rotation.x = nosePitch;
  frontAeroGroup.add(crestGroup);

  return {
    group,
    frontAeroGroup,
    sideAeroLeft,
    sideAeroRight,
    hoodVentsGroup,
    roofFinsGroup
  };
}

/**
 * Assembles all exterior aero, lighting, and interior modules for the 992 GT3 RS with separable Exploded View groups.
 */
export function buildPorscheAeroAndDetails(materials) {
  const group = new THREE.Group();
  group.name = 'PorscheAeroAndDetails';

  const wingGroup = buildSwanNeckWing(materials);
  const headlightsGroup = buildHeadlights(materials);
  const rearFasciaGroup = buildRearFascia(materials);
  const aeroDetails = buildAeroDetails(materials);
  const interiorGroup = buildGt3RsInterior(materials);

  group.add(wingGroup);
  group.add(headlightsGroup);
  group.add(rearFasciaGroup);
  group.add(aeroDetails.group);
  group.add(interiorGroup);

  return {
    group,
    parts: {
      wingGroup,
      headlightsGroup,
      rearFasciaGroup,
      frontAeroGroup: aeroDetails.frontAeroGroup,
      sideAeroLeft: aeroDetails.sideAeroLeft,
      sideAeroRight: aeroDetails.sideAeroRight,
      hoodVentsGroup: aeroDetails.hoodVentsGroup,
      roofFinsGroup: aeroDetails.roofFinsGroup,
      interiorGroup
    }
  };
}
