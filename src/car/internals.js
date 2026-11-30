import * as THREE from 'three';
import { CAR_SPECS } from './bodyGeometry.js';
import { createDecalTexture } from './materials.js';

/**
 * Helper: creates a 3D helical coilover spring via TubeGeometry along a helical Curve.
 */
function createCoilSpringGeometry(radius = 0.036, height = 0.24, turns = 7.0, wireRadius = 0.0062) {
  const pts = [];
  const segments = 84;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * turns * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * height,
        Math.sin(angle) * radius
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segments, wireRadius, 8, false);
}

/**
 * Helper: builds a billet CNC aluminum A-arm wishbone with lightening web, bushings & heim joint.
 */
function createWishbone(pInFront, pInRear, pOut, mat, accentMat, radius = 0.011) {
  const group = new THREE.Group();
  const vF = new THREE.Vector3(...pInFront);
  const vR = new THREE.Vector3(...pInRear);
  const vO = new THREE.Vector3(...pOut);

  const makeLink = (a, b, r) => {
    const curve = new THREE.LineCurve3(a, b);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 2, r, 10, false), mat);
    m.castShadow = true;
    return m;
  };
  group.add(makeLink(vF, vO, radius));
  group.add(makeLink(vR, vO, radius));

  // Mid-span CNC cross-brace strut
  const midF = vF.clone().lerp(vO, 0.52);
  const midR = vR.clone().lerp(vO, 0.52);
  group.add(makeLink(midF, midR, radius * 0.62));

  // Inboard anodized mounting bushings
  [vF, vR].forEach((pt) => {
    const bush = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.036, 12), accentMat);
    bush.rotation.x = Math.PI / 2;
    bush.position.copy(pt);
    group.add(bush);
  });

  // Outboard spherical motorsport heim joint + locking nut
  const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.65, 12, 10), accentMat);
  joint.position.copy(vO);
  group.add(joint);
  return group;
}

/**
 * Helper: adds a realistic braided stainless/silicone line with anodized AN fittings between control points.
 */
function addPlumbingLine(parent, pts, radius, lineMat, fittingMat) {
  const vecs = pts.map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, pts.length * 6), radius, 8, false), lineMat);
  parent.add(tube);

  // Hex AN fittings at both terminations
  [vecs[0], vecs[vecs.length - 1]].forEach((endPt) => {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.85, radius * 1.85, radius * 3.0, 6), fittingMat);
    nut.position.copy(endPt);
    parent.add(nut);
  });
}

/**
 * Creates extra specialty PBR materials used by the hyper-realistic engine bays (HV orange T-Hybrid cables,
 * braided stainless lines, anodized blue/red AN fittings, matte composite shrouds).
 */
function createEngineDetailMaterials(materials) {
  return {
    hvOrange: new THREE.MeshPhysicalMaterial({
      name: 'M_HV_OrangeCable',
      color: new THREE.Color('#ff5500'),
      metalness: 0.08,
      roughness: 0.36,
      clearcoat: 0.35,
      envMapIntensity: 0.9
    }),
    braidedSteel: new THREE.MeshStandardMaterial({
      name: 'M_BraidedStainless',
      color: new THREE.Color('#aeb6c2'),
      metalness: 0.88,
      roughness: 0.38,
      envMapIntensity: 1.35
    }),
    anodizedBlue: new THREE.MeshStandardMaterial({
      name: 'M_AnodizedBlueAN',
      color: new THREE.Color('#1366d6'),
      metalness: 0.86,
      roughness: 0.24,
      envMapIntensity: 1.4
    }),
    anodizedRed: new THREE.MeshStandardMaterial({
      name: 'M_AnodizedRedAN',
      color: new THREE.Color('#c81d25'),
      metalness: 0.84,
      roughness: 0.24,
      envMapIntensity: 1.4
    }),
    siliconeBlack: new THREE.MeshStandardMaterial({
      name: 'M_SiliconeHose',
      color: new THREE.Color('#14171f'),
      metalness: 0.06,
      roughness: 0.35,
      envMapIntensity: 0.65
    }),
    turboHot: new THREE.MeshStandardMaterial({
      name: 'M_InconelTurboHousing',
      color: new THREE.Color('#6b5b4e'),
      metalness: 0.82,
      roughness: 0.44,
      envMapIntensity: 1.15
    })
  };
}

/**
 * Layers fine engine-bay detail onto the Flat-6: cam-cover bolt rows, VarioCam solenoids, breather caps,
 * coolant necks & hoses, engine mounts, expansion tank, starter, dipstick, finned DME with main loom,
 * cone air filters, header heat shields & V-band clamps — plus ITB throttle sensors (GT3 RS) or
 * wastegate, turbo oil/coolant feeds, charge hoses & recirculation valve (T-Hybrid).
 */
function addEngineDetails({ engineCore, intakePlenumGroup, exhaustGroup }, materials, extraMats, isHybridGts) {
  const tankMat = new THREE.MeshPhysicalMaterial({
    name: 'M_CoolantTank',
    color: new THREE.Color('#e7ecf1'),
    transparent: true,
    opacity: 0.8,
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.4
  });
  const goldFoil = new THREE.MeshStandardMaterial({
    name: 'M_GoldHeatShield',
    color: new THREE.Color('#c9a24a'),
    metalness: 0.92,
    roughness: 0.3,
    envMapIntensity: 1.3
  });
  const coolant = new THREE.MeshStandardMaterial({ color: '#1fb5a8', roughness: 0.3, transparent: true, opacity: 0.85 });

  const add = (parent, geo, mat, pos, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    parent.add(m);
    return m;
  };

  [-1, 1].forEach((side) => {
    // Cam-cover perimeter bolt rows (upper & lower flange)
    for (let k = -3; k <= 3; k++) {
      [-0.088, 0.088].forEach((by) => {
        add(engineCore, new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 6), materials.machinedAluminum,
          [side * 0.411, by, k * 0.08], [0, 0, Math.PI / 2]);
      });
    }

    // Crankcase breather / oil-filler cap atop each cam cover
    add(engineCore, new THREE.CylinderGeometry(0.018, 0.018, 0.016, 16), materials.anodizedBlack, [side * 0.372, 0.102, 0.2]);
    add(engineCore, new THREE.TorusGeometry(0.018, 0.003, 6, 16), materials.machinedAluminum, [side * 0.372, 0.11, 0.2], [Math.PI / 2, 0, 0]);

    // VarioCam Plus cam-phaser solenoids with wiring plugs at the front of each bank
    [-0.048, 0.048].forEach((cy) => {
      add(engineCore, new THREE.CylinderGeometry(0.017, 0.017, 0.045, 14), materials.anodizedBlack,
        [side * 0.392, cy, 0.292], [Math.PI / 2, 0, 0]);
      add(engineCore, new THREE.BoxGeometry(0.016, 0.018, 0.014), materials.matteBlack, [side * 0.392, cy + 0.021, 0.318]);
    });

    // Cylinder-head coolant outlet neck + silicone hose sweeping forward to the chassis hardlines
    add(engineCore, new THREE.CylinderGeometry(0.019, 0.022, 0.03, 14), materials.castAluminum,
      [side * 0.24, 0.105, 0.305], [Math.PI / 2, 0, 0]);
    addPlumbingLine(engineCore,
      [[side * 0.24, 0.105, 0.32], [side * 0.22, 0.13, 0.37], [side * 0.17, 0.05, 0.43], [side * 0.155, -0.15, 0.46]],
      0.016, extraMats.siliconeBlack, materials.machinedAluminum);

    // Hydraulic engine mounts (rubber isolator + cast bracket)
    add(engineCore, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 14), materials.matteBlack, [side * 0.3, -0.13, -0.22]);
    add(engineCore, new THREE.BoxGeometry(0.065, 0.012, 0.075), materials.castAluminum, [side * 0.3, -0.104, -0.22]);

    // Gold reflective heat shields between header primaries and cylinder banks
    add(exhaustGroup, new THREE.BoxGeometry(0.12, 0.006, 0.44), goldFoil, [side * 0.3, -0.112, -0.02], [0, 0, side * 0.25]);
    // V-band collector clamp ahead of each catalytic converter
    add(exhaustGroup, new THREE.TorusGeometry(0.053, 0.006, 8, 24), materials.machinedAluminum, [side * 0.2, -0.185, -0.35]);

    // Cone air filters (pleated element + alloy base ring + end cap) on the intake snorkels
    const filter = add(intakePlenumGroup, new THREE.ConeGeometry(0.045, 0.09, 20, 1, true), materials.radiatorCore,
      [side * 0.15, 0.28, -0.43], [-Math.PI / 2, 0, 0]);
    filter.material = materials.radiatorCore.clone();
    filter.material.side = THREE.DoubleSide;
    add(intakePlenumGroup, new THREE.TorusGeometry(0.03, 0.006, 8, 20), materials.machinedAluminum, [side * 0.15, 0.28, -0.385]);
    add(intakePlenumGroup, new THREE.CylinderGeometry(0.014, 0.014, 0.006, 16), isHybridGts ? extraMats.anodizedBlue : extraMats.anodizedRed,
      [side * 0.15, 0.28, -0.476], [Math.PI / 2, 0, 0]);

    if (!isHybridGts) {
      // Throttle-position sensor on the end of each ITB linkage shaft
      add(engineCore, new THREE.BoxGeometry(0.024, 0.03, 0.022), materials.matteBlack, [side * 0.258, 0.148, 0.245]);
      add(engineCore, new THREE.BoxGeometry(0.012, 0.012, 0.012), extraMats.anodizedBlue, [side * 0.258, 0.168, 0.245]);
    }
  });

  // Coolant expansion tank with visible coolant level and blue pressure cap
  add(engineCore, new THREE.BoxGeometry(0.11, 0.075, 0.085), tankMat, [-0.11, 0.105, -0.26]);
  add(engineCore, new THREE.BoxGeometry(0.104, 0.04, 0.079), coolant, [-0.11, 0.088, -0.26]);
  add(engineCore, new THREE.CylinderGeometry(0.02, 0.02, 0.018, 14), extraMats.anodizedBlue, [-0.11, 0.152, -0.26]);

  // Starter motor + solenoid at the front of the crankcase
  add(engineCore, new THREE.CylinderGeometry(0.038, 0.038, 0.13, 18), materials.anodizedBlack, [-0.17, -0.085, 0.33], [Math.PI / 2, 0, 0]);
  add(engineCore, new THREE.CylinderGeometry(0.021, 0.021, 0.07, 12), materials.machinedAluminum, [-0.17, -0.036, 0.325], [Math.PI / 2, 0, 0]);

  // Dry-sump oil dipstick with ring handle
  add(engineCore, new THREE.CylinderGeometry(0.004, 0.004, 0.16, 8), materials.machinedAluminum, [0.06, 0.1, 0.24], [0.25, 0, 0]);
  add(engineCore, new THREE.TorusGeometry(0.014, 0.004, 8, 16), materials.anodizedGold, [0.06, 0.188, 0.262]);

  // Finned DME engine control unit + main wiring loom sweeping across the engine
  add(engineCore, new THREE.BoxGeometry(0.16, 0.035, 0.12), materials.castAluminum, [-0.3, 0.17, -0.3]);
  for (let f = 0; f < 6; f++) {
    add(engineCore, new THREE.BoxGeometry(0.15, 0.012, 0.006), materials.castAluminum, [-0.3, 0.193, -0.345 + f * 0.018]);
  }
  addPlumbingLine(engineCore,
    [[-0.3, 0.19, -0.24], [-0.2, 0.185, -0.1], [0.0, 0.18, 0.02], [0.2, 0.165, 0.12], [0.33, 0.1, 0.22]],
    0.009, extraMats.siliconeBlack, materials.anodizedBlack);

  if (isHybridGts) {
    // Electric wastegate actuator + linkage rod on the eTurbo hot side
    add(engineCore, new THREE.CylinderGeometry(0.022, 0.022, 0.05, 16), materials.anodizedBlack, [0.3, 0.02, -0.33], [0, 0, Math.PI / 2]);
    add(engineCore, new THREE.CylinderGeometry(0.004, 0.004, 0.07, 8), materials.machinedAluminum, [0.27, -0.01, -0.36], [0.6, 0, 0]);

    // Braided turbo oil feed (gold AN) and coolant lines (blue AN)
    addPlumbingLine(engineCore, [[0.11, 0.12, -0.25], [0.2, 0.08, -0.32], [0.24, 0.02, -0.38]], 0.006, extraMats.braidedSteel, materials.anodizedGold);
    addPlumbingLine(engineCore, [[-0.11, 0.07, -0.30], [0.08, -0.04, -0.40], [0.24, -0.08, -0.38]], 0.0065, extraMats.braidedSteel, extraMats.anodizedBlue);

    // Compressor outlet silicone charge hose to the intercooler + recirculation valve
    addPlumbingLine(engineCore, [[0.33, -0.05, -0.38], [0.42, -0.02, -0.36], [0.48, 0.02, -0.31]], 0.022, extraMats.siliconeBlack, materials.machinedAluminum);
    add(engineCore, new THREE.CylinderGeometry(0.016, 0.016, 0.036, 14), extraMats.anodizedBlue, [0.4, 0.21, -0.05]);
  }
}

/**
 * Helper: builds a high-resolution LatheGeometry CNC bell-mouth ITB velocity stack with rolled upper lip!
 */
function createVelocityStackGeometry() {
  const pts = [
    new THREE.Vector2(0.030, 0.0),
    new THREE.Vector2(0.034, 0.0),
    new THREE.Vector2(0.034, 0.018),
    new THREE.Vector2(0.036, 0.038),
    new THREE.Vector2(0.044, 0.058),
    new THREE.Vector2(0.052, 0.068),
    new THREE.Vector2(0.054, 0.072),
    new THREE.Vector2(0.050, 0.075),
    new THREE.Vector2(0.044, 0.070),
    new THREE.Vector2(0.032, 0.042),
    new THREE.Vector2(0.030, 0.0)
  ];
  return new THREE.LatheGeometry(pts, 40);
}

/**
 * Helper: builds a high-resolution finned cylinder barrel via LatheGeometry (6 distinct cooling fins!).
 */
function createFinnedBarrelGeometry() {
  const pts = [];
  const len = 0.135;
  const rBase = 0.056;
  const rFin = 0.068;
  pts.push(new THREE.Vector2(rBase, -len * 0.5));
  const fins = 6;
  for (let i = 0; i < fins; i++) {
    const y0 = -len * 0.44 + (i / fins) * (len * 0.88);
    const y1 = y0 + 0.005;
    const y2 = y0 + 0.011;
    const y3 = y0 + 0.016;
    pts.push(new THREE.Vector2(rBase, y0));
    pts.push(new THREE.Vector2(rFin, y1));
    pts.push(new THREE.Vector2(rFin, y2));
    pts.push(new THREE.Vector2(rBase, y3));
  }
  pts.push(new THREE.Vector2(rBase, len * 0.5));
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Helper: builds a high-resolution CNC grooved serpentine pulley via LatheGeometry!
 */
function createGroovedPulleyGeometry(radius = 0.048, width = 0.026) {
  const hw = width * 0.5;
  const rGroove = radius - 0.0045;
  const pts = [
    new THREE.Vector2(0.010, -hw),
    new THREE.Vector2(radius, -hw),
    new THREE.Vector2(radius, -hw + 0.004),
    new THREE.Vector2(rGroove, -hw + 0.006),
    new THREE.Vector2(rGroove, -0.003),
    new THREE.Vector2(radius - 0.001, -0.001),
    new THREE.Vector2(rGroove, 0.001),
    new THREE.Vector2(rGroove, hw - 0.006),
    new THREE.Vector2(radius, hw - 0.004),
    new THREE.Vector2(radius, hw),
    new THREE.Vector2(radius * 0.72, hw),
    new THREE.Vector2(radius * 0.68, hw * 0.35),
    new THREE.Vector2(radius * 0.32, hw * 0.35),
    new THREE.Vector2(radius * 0.28, hw),
    new THREE.Vector2(0.010, hw)
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Helper: builds a realistic expanding spiral turbocharger volute snail scroll (BufferGeometry)!
 */
function createTurboVoluteGeometry(baseMajorR = 0.056, startMinorR = 0.016, endMinorR = 0.034) {
  const segsU = 44;
  const segsV = 20;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segsU; i++) {
    const t = i / segsU;
    const ang = t * Math.PI * 2.05;
    const majorR = baseMajorR + t * 0.018;
    const minorR = startMinorR + (endMinorR - startMinorR) * Math.pow(t, 0.85);
    const cx = Math.cos(ang) * majorR;
    const cy = Math.sin(ang) * majorR;

    for (let j = 0; j <= segsV; j++) {
      const phi = (j / segsV) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const x = cx + Math.cos(ang) * cosP * minorR;
      const y = cy + Math.sin(ang) * cosP * minorR;
      const z = sinP * minorR;
      positions.push(x, y, z);
    }
  }

  const stride = segsV + 1;
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * stride + j;
      const b = i * stride + j + 1;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + j + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: builds a high-resolution sculpted beveled Boxer Crankcase block via ExtrudeGeometry!
 */
function createSculptedCrankcaseGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.145, -0.105);
  s.lineTo(0.145, -0.105);
  s.quadraticCurveTo(0.165, -0.05, 0.155, 0.04);
  s.quadraticCurveTo(0.140, 0.115, 0.085, 0.122);
  s.lineTo(-0.085, 0.122);
  s.quadraticCurveTo(-0.140, 0.115, -0.155, 0.04);
  s.quadraticCurveTo(-0.165, -0.05, -0.145, -0.105);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.60,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 20
  });
  geo.center();
  return geo;
}

/**
 * Builds the HYPER-REALISTIC HIGH-RESOLUTION 4.0L NA Flat-6 (992 GT3 RS — 525 PS, 9,000 RPM)
 * OR 3.6L Single eTurbo Flat-6 T-Hybrid (2025 992.2 Carrera 4 GTS — 541 PS, 400V HV)!
 */
function buildFlat6Engine(materials, extraMats, isHybridGts = false) {
  const engineRoot = new THREE.Group();
  engineRoot.name = isHybridGts ? 'Flat6_36_THybrid_Root' : 'Flat6_40_GT3RS_Root';

  const engineCore = new THREE.Group();
  engineCore.name = 'Flat6Core';
  engineRoot.add(engineCore);

  // 1. High-Res Sculpted Sand-Cast Aluminum Split Boxer Crankcase + Structural Webbing + Perimeter Bolts!
  const crankcase = new THREE.Mesh(createSculptedCrankcaseGeometry(), materials.castAluminum);
  crankcase.castShadow = true;
  crankcase.receiveShadow = true;
  engineCore.add(crankcase);

  // Authentic central crankcase vertical split-flange ridge + 14 machined titanium M10 perimeter bolts & bosses!
  const splitFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.258, 0.638),
    materials.machinedAluminum
  );
  engineCore.add(splitFlange);

  for (let b = -3; b <= 3; b++) {
    const bz = b * 0.095;
    [-0.020, 0.020].forEach((bx) => {
      const boltTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0068, 0.0068, 0.020, 6),
        materials.machinedAluminum
      );
      boltTop.position.set(bx, 0.132, bz);
      engineCore.add(boltTop);
    });
    // Cross-web structural casting ribs spanning the upper crankcase shoulders
    const webRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.285, 0.014, 0.012),
      materials.castAluminum
    );
    webRib.position.set(0, 0.122, bz);
    engineCore.add(webRib);
  }

  // Deep-ribbed cast magnesium dry-sump lower oil pan + scavenge pump + oil filter canister
  const sump = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.068, 0.56),
    materials.darkCastMagnesium
  );
  sump.position.y = -0.145;
  engineCore.add(sump);

  for (let i = -5; i <= 5; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.415, 0.018, 0.012),
      materials.castAluminum
    );
    rib.position.set(0, -0.184, i * 0.052);
    engineCore.add(rib);
  }

  // Cylindrical oil-water heat exchanger + spin-on dry-sump oil canister + braided stainless oil lines
  const oilTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.155, 28),
    materials.anodizedBlack
  );
  oilTank.position.set(0.11, 0.09, -0.25);
  engineCore.add(oilTank);

  const oilCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.030, 0.022, 16),
    materials.anodizedGold
  );
  oilCap.position.set(0.11, 0.178, -0.25);
  engineCore.add(oilCap);

  addPlumbingLine(
    engineCore,
    [
      [0.11, 0.04, -0.25],
      [0.18, -0.02, -0.28],
      [0.15, -0.13, -0.22]
    ],
    0.0085,
    extraMats.braidedSteel,
    extraMats.anodizedBlue
  );

  // Reusable high-res cylinder barrel, velocity stack & throttle micro-spring geometries!
  const finnedBarrelGeo = createFinnedBarrelGeometry();
  const velocityStackGeo = createVelocityStackGeometry();
  const microSpringGeo = createCoilSpringGeometry(0.011, 0.026, 5.5, 0.0018);

  // Sculpted beveled DOHC Cam Cover geometry
  const camShape = new THREE.Shape();
  camShape.moveTo(-0.26, -0.088);
  camShape.lineTo(0.26, -0.088);
  camShape.quadraticCurveTo(0.275, 0, 0.26, 0.088);
  camShape.lineTo(-0.26, 0.088);
  camShape.quadraticCurveTo(-0.275, 0, -0.26, -0.088);
  camShape.closePath();
  const camCoverGeo = new THREE.ExtrudeGeometry(camShape, {
    depth: 0.058,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 4
  });
  camCoverGeo.center();
  camCoverGeo.rotateY(Math.PI / 2);

  // 2. Opposed Left & Right 3-Cylinder Banks, Finned Barrels, Sculpted Magnesium Cam Covers & Valvetrain
  [-1, 1].forEach((side) => {
    // Sculpted cylinder head housing (narrower core so the 3 finned cylinder barrels read cleanly!)
    const bank = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.175, 0.56),
      materials.castAluminum
    );
    bank.position.set(side * 0.25, 0.0, 0.0);
    bank.castShadow = true;
    engineCore.add(bank);

    // Sculpted Beveled Dark-Cast Magnesium DOHC Cam Cover!
    const camCover = new THREE.Mesh(camCoverGeo, materials.darkCastMagnesium);
    camCover.position.set(side * 0.376, 0.0, 0.0);
    camCover.castShadow = true;
    engineCore.add(camCover);

    // Twin horizontal DOHC cam-shaft housing tunnels along each valve cover
    [-0.048, 0.048].forEach((cy) => {
      const camLobe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.027, 0.027, 0.51, 24),
        materials.darkCastMagnesium
      );
      camLobe.rotation.x = Math.PI / 2;
      camLobe.position.set(side * 0.402, cy, 0);
      engineCore.add(camLobe);
    });

    // Individual high-res finned cylinder barrels, coil packs, injectors & CNC ITBs!
    const cylZs = [-0.18, 0.0, 0.18];
    cylZs.forEach((cz) => {
      const barrel = new THREE.Mesh(finnedBarrelGeo, materials.castAluminum);
      barrel.position.set(side * 0.215, 0.0, cz);
      barrel.castShadow = true;
      engineCore.add(barrel);

      // Motorsport coil-on-plug pack protruding cleanly from outer cam cover
      const coil = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.042, 0.042),
        isHybridGts ? extraMats.anodizedRed : materials.pyroRedAccent
      );
      coil.position.set(side * 0.420, 0.0, cz);
      engineCore.add(coil);

      const coilConnector = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.022, 0.026),
        materials.anodizedBlack
      );
      coilConnector.position.set(side * 0.426, 0.034, cz);
      engineCore.add(coilConnector);

      if (!isHybridGts) {
        // GT3 RS: High-Res Billet ITB Housing + 40-Seg Rolled-Lip CNC Velocity Stack + Gold Butterfly + Return Spring!
        const itbBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.041, 0.075, 28),
          materials.anodizedBlack
        );
        itbBase.position.set(side * 0.21, 0.132, cz);
        engineCore.add(itbBase);

        const itbFlange = new THREE.Mesh(
          new THREE.BoxGeometry(0.088, 0.012, 0.088),
          materials.machinedAluminum
        );
        itbFlange.position.set(side * 0.21, 0.098, cz);
        engineCore.add(itbFlange);

        const trumpet = new THREE.Mesh(velocityStackGeo, materials.machinedAluminum);
        trumpet.position.set(side * 0.21, 0.165, cz);
        trumpet.castShadow = true;
        engineCore.add(trumpet);

        const brassButterfly = new THREE.Mesh(
          new THREE.CylinderGeometry(0.029, 0.029, 0.005, 24),
          materials.anodizedGold
        );
        brassButterfly.position.set(side * 0.21, 0.162, cz);
        brassButterfly.rotation.z = 0.28; // Slightly cracked open throttle plate!
        engineCore.add(brassButterfly);

        // Micro helical stainless throttle return spring on linkage shaft!
        const retSpring = new THREE.Mesh(microSpringGeo, materials.machinedAluminum);
        retSpring.rotation.x = Math.PI / 2;
        retSpring.position.set(side * 0.258, 0.148, cz + 0.038);
        engineCore.add(retSpring);

        // Angled high-pressure motorsport fuel injector tapping into each ITB runner
        const injector = new THREE.Mesh(
          new THREE.CylinderGeometry(0.009, 0.009, 0.056, 14),
          extraMats.anodizedBlue
        );
        injector.position.set(side * 0.155, 0.135, cz);
        injector.rotation.z = side * -0.52;
        engineCore.add(injector);
      } else {
        // 2025 Carrera 4 GTS 3.6L T-Hybrid: Direct-injection machined aluminum intake runner ports + billet flanges + injectors!
        const portFlange = new THREE.Mesh(
          new THREE.BoxGeometry(0.082, 0.014, 0.082),
          materials.machinedAluminum
        );
        portFlange.position.set(side * 0.20, 0.100, cz);
        engineCore.add(portFlange);

        const portRunner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.040, 0.092, 28),
          materials.castAluminum
        );
        portRunner.position.set(side * 0.20, 0.145, cz);
        engineCore.add(portRunner);

        const portCollar = new THREE.Mesh(
          new THREE.TorusGeometry(0.036, 0.005, 8, 24),
          extraMats.siliconeBlack
        );
        portCollar.rotation.x = Math.PI / 2;
        portCollar.position.set(side * 0.20, 0.190, cz);
        engineCore.add(portCollar);

        const injector = new THREE.Mesh(
          new THREE.CylinderGeometry(0.010, 0.010, 0.048, 14),
          materials.machinedAluminum
        );
        injector.position.set(side * 0.148, 0.125, cz);
        injector.rotation.z = side * -0.55;
        engineCore.add(injector);
      }
    });

    // Billet anodized fuel rail + ignition wiring loom along each bank
    const fuelRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0125, 0.0125, 0.49, 18),
      isHybridGts ? materials.machinedAluminum : materials.pyroRedAccent
    );
    fuelRail.rotation.x = Math.PI / 2;
    fuelRail.position.set(side * 0.135, 0.155, 0);
    engineCore.add(fuelRail);

    addPlumbingLine(
      engineCore,
      [
        [side * 0.426, 0.052, -0.22],
        [side * 0.426, 0.058, 0.0],
        [side * 0.426, 0.052, 0.22],
        [side * 0.24, 0.09, 0.30]
      ],
      0.0065,
      extraMats.siliconeBlack,
      materials.anodizedBlack
    );

    if (!isHybridGts) {
      const linkage = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.48, 12),
        materials.machinedAluminum
      );
      linkage.rotation.x = Math.PI / 2;
      linkage.position.set(side * 0.258, 0.148, 0);
      engineCore.add(linkage);
    }
  });

  // Cross-bank braided stainless fuel crossover line + billet fuel pressure regulator
  addPlumbingLine(
    engineCore,
    [
      [-0.135, 0.155, 0.24],
      [-0.08, 0.175, 0.28],
      [0.08, 0.175, 0.28],
      [0.135, 0.155, 0.24]
    ],
    0.007,
    extraMats.braidedSteel,
    extraMats.anodizedRed
  );

  const fpr = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.015, 0.038, 18),
    extraMats.anodizedRed
  );
  fpr.position.set(0, 0.18, 0.28);
  engineCore.add(fpr);

  // 3. Rear Engine Face: High-Res Grooved CNC Serpentine Drive (GT3 RS) vs High-Res Spiral eTurbo (2025 GTS T-Hybrid)!
  if (!isHybridGts) {
    const pulleyConfigs = [
      { x: 0, y: -0.02, r: 0.068, mat: materials.anodizedBlack },
      { x: 0.125, y: 0.08, r: 0.039, mat: materials.machinedAluminum },
      { x: -0.115, y: 0.072, r: 0.043, mat: materials.machinedAluminum },
      { x: 0.01, y: 0.105, r: 0.026, mat: materials.anodizedGold }
    ];
    pulleyConfigs.forEach((p) => {
      const disc = new THREE.Mesh(createGroovedPulleyGeometry(p.r, 0.026), p.mat);
      disc.position.set(p.x, p.y, -0.326);
      engineCore.add(disc);

      // Center CNC titanium pulley lock bolt
      const nut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.010, 0.010, 0.032, 6),
        materials.machinedAluminum
      );
      nut.rotation.x = Math.PI / 2;
      nut.position.set(p.x, p.y, -0.328);
      engineCore.add(nut);
    });

    // Finned Alternator Housing behind top-right pulley with copper stator ring peek!
    const altBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.095, 24),
      materials.castAluminum
    );
    altBody.rotation.x = Math.PI / 2;
    altBody.position.set(0.125, 0.08, -0.26);
    engineCore.add(altBody);

    const copperCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: '#b86b35', metalness: 0.88, roughness: 0.32 })
    );
    copperCore.rotation.x = Math.PI / 2;
    copperCore.position.set(0.125, 0.08, -0.26);
    engineCore.add(copperCore);

    const beltPts = [
      new THREE.Vector3(0, -0.088, -0.326),
      new THREE.Vector3(0.162, 0.08, -0.326),
      new THREE.Vector3(0.01, 0.132, -0.326),
      new THREE.Vector3(-0.156, 0.072, -0.326)
    ];
    engineCore.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beltPts, true), 48, 0.0085, 8, true),
        materials.matteBlack
      )
    );
  } else {
    // 2025 992.2 Carrera 4 GTS T-Hybrid: Beltless cast timing cover + HIGH-RES SPIRAL VOLUTE eTURBO WITH 12-BLADE IMPELLER!
    const timingCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.045),
      materials.castAluminum
    );
    timingCover.position.set(0, 0.0, -0.325);
    engineCore.add(timingCover);

    const eTurbo = new THREE.Group();
    eTurbo.name = 'ElectricTurbocharger';

    // True expanding 3D spiral compressor snail volute (cold side — polished aluminum!)
    const compVolute = new THREE.Mesh(
      createTurboVoluteGeometry(0.052, 0.018, 0.036),
      materials.machinedAluminum
    );
    compVolute.position.set(0, 0, 0.056);
    compVolute.castShadow = true;
    eTurbo.add(compVolute);

    // Flared compressor bell-mouth inlet horn + VISIBLE 12-BLADE BILLET CNC COMPRESSOR IMPELLER WHEEL!
    const compInlet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.048, 32, 1, true),
      materials.machinedAluminum
    );
    compInlet.material = materials.machinedAluminum.clone();
    compInlet.material.side = THREE.DoubleSide;
    compInlet.rotation.x = Math.PI / 2;
    compInlet.position.set(0, 0, 0.095);
    eTurbo.add(compInlet);

    const impellerHub = new THREE.Mesh(
      new THREE.ConeGeometry(0.014, 0.032, 18),
      materials.anodizedGold
    );
    impellerHub.rotation.x = Math.PI / 2;
    impellerHub.position.set(0, 0, 0.098);
    eTurbo.add(impellerHub);

    for (let b = 0; b < 12; b++) {
      const ang = (b / 12) * Math.PI * 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.0028, 0.034, 0.018),
        materials.machinedAluminum
      );
      blade.position.set(Math.cos(ang) * 0.022, Math.sin(ang) * 0.022, 0.088);
      blade.rotation.z = ang + 0.45;
      blade.rotation.x = 0.32;
      eTurbo.add(blade);
    }

    // Central 11 kW Electric Motor Stator Housing with radial cooling fins + Stainless V-Band Clamps!
    const eMotorBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.088, 28),
      materials.anodizedBlack
    );
    eMotorBody.rotation.x = Math.PI / 2;
    eTurbo.add(eMotorBody);

    [-0.038, 0.038].forEach((vz) => {
      const vband = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.006, 10, 28),
        materials.machinedAluminum
      );
      vband.position.z = vz;
      eTurbo.add(vband);
    });

    const hvConnector = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.034, 0.038),
      extraMats.hvOrange
    );
    hvConnector.position.set(0, 0.054, 0);
    eTurbo.add(hvConnector);

    // True expanding 3D spiral hot-side Inconel turbine snail volute!
    const turbVolute = new THREE.Mesh(
      createTurboVoluteGeometry(0.048, 0.016, 0.031),
      extraMats.turboHot
    );
    turbVolute.position.set(0, 0, -0.058);
    turbVolute.rotation.z = Math.PI;
    turbVolute.castShadow = true;
    eTurbo.add(turbVolute);

    eTurbo.position.set(0.24, -0.05, -0.38);
    eTurbo.rotation.y = Math.PI / 2;
    engineCore.add(eTurbo);

    // Twin High-Res Side-Mounted Finned Aluminum Charge-Air Intercoolers + Welded End-Tanks + Silicone Couplers!
    [-1, 1].forEach((side) => {
      const ic = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.16, 0.28),
        materials.radiatorCore
      );
      ic.position.set(side * 0.48, 0.06, -0.18);
      ic.castShadow = true;
      engineCore.add(ic);

      [-0.095, 0.095].forEach((ty) => {
        const icTank = new THREE.Mesh(
          new THREE.BoxGeometry(0.122, 0.032, 0.292),
          materials.castAluminum
        );
        icTank.position.set(side * 0.48, 0.06 + ty, -0.18);
        engineCore.add(icTank);
      });

      // Swept high-res mandrel-bent aluminum charge-pipe with dual stainless T-bolt hose clamps!
      addPlumbingLine(
        engineCore,
        [
          [side * 0.48, 0.155, -0.08],
          [side * 0.42, 0.242, -0.04],
          [side * 0.26, 0.252, -0.02]
        ],
        0.024,
        materials.machinedAluminum,
        extraMats.siliconeBlack
      );
    });

    // Bright 400V HV Orange power cable routing cleanly from eTurbo forward to the PDK Pulse Inverter!
    addPlumbingLine(
      engineCore,
      [
        [0.24, 0.01, -0.38],
        [0.14, 0.16, -0.32],
        [0.06, 0.19, 0.15],
        [0.0, 0.18, 0.48]
      ],
      0.011,
      extraMats.hvOrange,
      materials.anodizedBlack
    );
  }

  // 4. Separate Carbon-Fiber Resonance Intake Plenums & Central Airbox (explodes UPWARD cleanly!)
  const intakePlenumGroup = new THREE.Group();
  intakePlenumGroup.name = 'IntakePlenums';

  [-1, 1].forEach((side) => {
    const plenum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.058, 0.52, 22),
      isHybridGts ? materials.carbonSatin : materials.carbonGloss
    );
    plenum.rotation.x = Math.PI / 2;
    plenum.position.set(side * 0.21, 0.26, 0.0);
    plenum.castShadow = true;
    intakePlenumGroup.add(plenum);

    [-0.26, 0.26].forEach((ez) => {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.060, 14, 10),
        materials.carbonSatin
      );
      cap.scale.set(1, 1, 0.55);
      cap.position.set(side * 0.21, 0.26, ez);
      intakePlenumGroup.add(cap);
    });

    // Twin angled carbon ram-air intake snorkels feeding rear airbox
    const snorkelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.28, -0.14),
      new THREE.Vector3(side * 0.18, 0.30, -0.28),
      new THREE.Vector3(side * 0.15, 0.28, -0.38)
    ]);
    intakePlenumGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(snorkelCurve, 14, 0.028, 12, false),
        materials.carbonSatin
      )
    );
  });

  // Sculpted Cross-Over Resonance Bridge & Central Airbox
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.078, 0.26),
    isHybridGts ? materials.anodizedBlack : materials.carbonGloss
  );
  bridge.position.set(0, 0.28, -0.02);
  bridge.castShadow = true;
  intakePlenumGroup.add(bridge);

  // Twin gold resonance flap valves (GT3 RS) or HV blue-accented pressure sensors (GTS T-Hybrid)
  [-0.09, 0.09].forEach((vx) => {
    const valve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.042, 14),
      isHybridGts ? extraMats.anodizedBlue : materials.anodizedGold
    );
    valve.position.set(vx, 0.322, 0.07);
    intakePlenumGroup.add(valve);
  });

  // Crisp Engine Plaque Decal ("4.0  GT3 RS" vs "3.6  T-HYBRID")
  const plaqueText = isHybridGts ? '3.6  T-HYBRID' : '4.0  GT3 RS';
  const plaqueAccent = isHybridGts ? '#66b8ff' : '#f0f3f8';
  const plaqueTex = createDecalTexture(plaqueText, plaqueAccent, '#12151c', 58);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.082),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.32,
      metalness: 0.28
    })
  );
  plaque.rotation.x = -Math.PI / 2;
  plaque.position.set(0, 0.321, -0.02);
  intakePlenumGroup.add(plaque);

  engineRoot.add(intakePlenumGroup);

  // 5. High-Res 6-into-2 Equal-Length Heat-Cycled Inconel Exhaust Headers, Cats & Contoured Oval Titanium Muffler!
  const exhaustGroup = new THREE.Group();
  exhaustGroup.name = 'InconelHeaders';

  [-1, 1].forEach((side) => {
    const cylZs = [-0.18, 0.0, 0.18];
    cylZs.forEach((cz, idx) => {
      // Beveled CNC stainless cylinder-head exhaust flange + twin mounting studs!
      const flange = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.052, 0.072),
        materials.machinedAluminum
      );
      flange.position.set(side * 0.27, -0.088, cz);
      exhaustGroup.add(flange);

      [-0.024, 0.024].forEach((sz) => {
        const stud = new THREE.Mesh(
          new THREE.CylinderGeometry(0.005, 0.005, 0.026, 6),
          materials.anodizedGold
        );
        stud.rotation.z = Math.PI / 2;
        stud.position.set(side * 0.275, -0.088, cz + sz);
        exhaustGroup.add(stud);
      });

      // High-res 36-segment swept primary equal-length header runner
      const headerPts = [
        new THREE.Vector3(side * 0.28, -0.09, cz),
        new THREE.Vector3(side * 0.35, -0.18, cz - 0.04),
        new THREE.Vector3(side * 0.26, -0.23, -0.15 - idx * 0.022),
        new THREE.Vector3(side * 0.20, -0.20, -0.35)
      ];
      const runnerCurve = new THREE.CatmullRomCurve3(headerPts);
      const runner = new THREE.Mesh(
        new THREE.TubeGeometry(runnerCurve, 36, 0.020, 14, false),
        materials.titaniumExhaust
      );
      runner.castShadow = true;
      exhaustGroup.add(runner);

      // Subtle TIG-weld seam bead ring at mid-runner bend
      const weldPt = runnerCurve.getPoint(0.45);
      const weldRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.0205, 0.0022, 6, 16),
        materials.machinedAluminum
      );
      weldRing.position.copy(weldPt);
      exhaustGroup.add(weldRing);
    });

    // High-flow motorsport catalytic converter + oxygen sensor boss
    const cat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.050, 0.22, 32),
      materials.titaniumExhaust
    );
    cat.rotation.x = Math.PI / 2;
    cat.position.set(side * 0.20, -0.185, -0.46);
    exhaustGroup.add(cat);

    const o2Sensor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.045, 10),
      materials.machinedAluminum
    );
    o2Sensor.position.set(side * 0.25, -0.16, -0.44);
    o2Sensor.rotation.z = side * -0.75;
    exhaustGroup.add(o2Sensor);

    // Swept link pipe into central titanium muffler
    const linkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.20, -0.185, -0.56),
      new THREE.Vector3(side * 0.15, -0.15, -0.63),
      new THREE.Vector3(side * 0.09, -0.13, -0.65)
    ]);
    exhaustGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(linkCurve, 22, 0.028, 14, false), materials.titaniumExhaust)
    );

    // Vacuum / electric exhaust flap actuator pod + stainless hanger strap on muffler flank
    const flapPod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.044, 16),
      materials.anodizedGold
    );
    flapPod.position.set(side * 0.22, -0.088, -0.64);
    exhaustGroup.add(flapPod);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.005, 8, 32),
      materials.machinedAluminum
    );
    strap.rotation.y = Math.PI / 2;
    strap.position.set(side * 0.14, -0.125, -0.64);
    exhaustGroup.add(strap);
  });

  // High-Res 36-Segment Lightweight Center Titanium Rear Muffler Canister with Rolled End-Caps!
  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.090, 0.090, 0.46, 36),
    materials.titaniumExhaust
  );
  muffler.rotation.z = Math.PI / 2;
  muffler.position.set(0, -0.125, -0.64);
  muffler.castShadow = true;
  exhaustGroup.add(muffler);

  engineRoot.add(exhaustGroup);
  addEngineDetails({ engineCore, intakePlenumGroup, exhaustGroup }, materials, extraMats, isHybridGts);
  engineRoot.position.set(0, 0.40, -1.46);

  return { engineRoot, engineCore, intakePlenumGroup, exhaustGroup };
}

/**
 * Builds the Detailed 7-Speed GT3 RS PDK or 8-Speed T-Hybrid PDK (+40 kW Traction Motor, Pulse Inverter & AWD Front Driveshaft!).
 */
function buildPDKTransaxle(materials, extraMats, isHybridGts = false) {
  const pdkGroup = new THREE.Group();
  pdkGroup.name = isHybridGts ? 'PDK_8Spd_THybrid_AWD' : 'PDK_7Spd_Motorsport';

  // Bellhousing mating cleanly to Flat-6 crankcase
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.185, 0.22, 22),
    materials.castAluminum
  );
  bell.rotation.x = Math.PI / 2;
  bell.position.set(0, 0.39, -1.07);
  pdkGroup.add(bell);

  // Ribbed tapered PDK dual-clutch gearbox casing with cooling fins!
  const casing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108, 0.148, 0.52, 20),
    materials.castAluminum
  );
  casing.rotation.x = Math.PI / 2;
  casing.position.set(0, 0.38, -0.73);
  casing.castShadow = true;
  pdkGroup.add(casing);

  // Structural cast cooling ribs wrapping the PDK gearbox
  for (let r = 0; r < 5; r++) {
    const fin = new THREE.Mesh(
      new THREE.TorusGeometry(0.122 + r * 0.006, 0.008, 6, 20),
      materials.castAluminum
    );
    fin.position.set(0, 0.38, -0.54 - r * 0.095);
    pdkGroup.add(fin);
  }

  // Hydraulic PDK mechatronics valve-body pan underneath
  const valvePan = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.045, 0.36),
    materials.darkCastMagnesium
  );
  valvePan.position.set(0, 0.255, -0.74);
  pdkGroup.add(valvePan);

  if (isHybridGts) {
    // 2025 992.2 T-Hybrid: 40 kW Integrated Permanent-Magnet Traction Motor Ring + Top-Mounted 400V Pulse Inverter!
    const motorRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.168, 0.11, 24),
      materials.anodizedBlack
    );
    motorRing.rotation.x = Math.PI / 2;
    motorRing.position.set(0, 0.39, -1.02);
    pdkGroup.add(motorRing);

    const inverterBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.068, 0.24),
      materials.machinedAluminum
    );
    inverterBox.position.set(0, 0.55, -0.88);
    inverterBox.castShadow = true;
    pdkGroup.add(inverterBox);

    const hvLabel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.012, 0.06),
      extraMats.hvOrange
    );
    hvLabel.position.set(0, 0.588, -0.88);
    pdkGroup.add(hvLabel);

    // AWD Carbon-Fiber Front Driveshaft running forward through the central spine to the Front Differential!
    const frontShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.82, 14),
      materials.carbonGloss
    );
    frontShaft.rotation.x = Math.PI / 2;
    frontShaft.position.set(0, 0.31, 0.36);
    pdkGroup.add(frontShaft);

    // Front AWD Hang-On Clutch & Cast Aluminum Front Differential + Front CV Half-Shafts!
    const awdDiff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.32, 18),
      materials.castAluminum
    );
    awdDiff.rotation.z = Math.PI / 2;
    awdDiff.position.set(0, CAR_SPECS.frontWheelRadius, CAR_SPECS.frontAxleZ);
    pdkGroup.add(awdDiff);

    [-1, 1].forEach((side) => {
      const fAxle = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.LineCurve3(
            new THREE.Vector3(side * 0.15, CAR_SPECS.frontWheelRadius, CAR_SPECS.frontAxleZ),
            new THREE.Vector3(side * 0.65, CAR_SPECS.frontWheelRadius, CAR_SPECS.frontAxleZ)
          ),
          4,
          0.015,
          10,
          false
        ),
        materials.anodizedBlack
      );
      pdkGroup.add(fAxle);

      [0.24, 0.56].forEach((bx) => {
        const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.065, 14), materials.matteBlack);
        boot.rotation.z = Math.PI / 2;
        boot.position.set(side * bx, CAR_SPECS.frontWheelRadius, CAR_SPECS.frontAxleZ);
        pdkGroup.add(boot);
      });
    });

    // Twin 400V HV Orange Power Busbars routing from front T-Hybrid Battery along tunnel to rear Inverter!
    [-0.055, 0.055].forEach((ox) => {
      addPlumbingLine(
        pdkGroup,
        [
          [ox, 0.30, 1.24],
          [ox, 0.25, 0.45],
          [ox, 0.27, -0.45],
          [ox, 0.54, -0.82]
        ],
        0.010,
        extraMats.hvOrange,
        materials.anodizedBlack
      );
    });
  }

  // Rear Differential Output Flanges + Left & Right Rear CV Half-Shaft Axles + Ribbed Boots
  [-1, 1].forEach((side) => {
    const axleCurve = new THREE.LineCurve3(
      new THREE.Vector3(side * 0.14, 0.38, CAR_SPECS.rearAxleZ),
      new THREE.Vector3(side * 0.68, 0.365, CAR_SPECS.rearAxleZ)
    );
    pdkGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(axleCurve, 4, 0.019, 12, false), materials.anodizedBlack)
    );

    [0.22, 0.58].forEach((bx) => {
      const boot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.026, 0.075, 16),
        materials.matteBlack
      );
      boot.rotation.z = Math.PI / 2;
      boot.position.set(side * bx, 0.372, CAR_SPECS.rearAxleZ);
      pdkGroup.add(boot);
    });
  });

  return pdkGroup;
}

/**
 * Builds Hyper-Realistic Motorsport Double-Wishbone Front & Multi-Link Rear Suspension:
 * - CNC billet A-arms with lightening webs & anodized bushings
 * - Rack-and-pinion steering gear + ribbed boots + billet tie-rods
 * - Coilover dampers with threaded collars, braided reservoir lines, gold PASM/Öhlins canisters & sway-bar drop links!
 */
function buildMotorsportSuspension(materials, extraMats) {
  const suspGroup = new THREE.Group();
  suspGroup.name = 'MotorsportSuspension';

  const springGeo = createCoilSpringGeometry(0.035, 0.24, 7.0, 0.0065);

  const corners = [
    { z: CAR_SPECS.frontAxleZ, y: CAR_SPECS.frontWheelRadius, side: 1, isFront: true },
    { z: CAR_SPECS.frontAxleZ, y: CAR_SPECS.frontWheelRadius, side: -1, isFront: true },
    { z: CAR_SPECS.rearAxleZ, y: CAR_SPECS.rearWheelRadius, side: 1, isFront: false },
    { z: CAR_SPECS.rearAxleZ, y: CAR_SPECS.rearWheelRadius, side: -1, isFront: false }
  ];

  corners.forEach(({ z, y, side, isFront }) => {
    const inX = side * 0.34;
    const outX = side * 0.66;

    // Lower forged CNC aluminum A-arm wishbone
    suspGroup.add(
      createWishbone(
        [inX, y - 0.10, z + 0.165],
        [inX, y - 0.10, z - 0.165],
        [outX, y - 0.09, z],
        materials.machinedAluminum,
        materials.anodizedGold,
        0.012
      )
    );

    // Upper airfoil-profile forged aluminum A-arm wishbone
    suspGroup.add(
      createWishbone(
        [inX + side * 0.03, y + 0.11, z + 0.135],
        [inX + side * 0.03, y + 0.11, z - 0.135],
        [outX - side * 0.02, y + 0.10, z],
        materials.machinedAluminum,
        materials.anodizedBlack,
        0.010
      )
    );

    // CNC upright knuckle hub carrier + wheel bearing flange
    const upright = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.21, 14),
      materials.anodizedBlack
    );
    upright.position.set(outX, y, z);
    suspGroup.add(upright);

    // Coilover Damper Assembly + Threaded Collars + Remote Gold Reservoir + Braided Hose!
    const coilover = new THREE.Group();
    const damperBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.023, 0.35, 16),
      materials.anodizedBlack
    );
    coilover.add(damperBody);

    // Chrome hardened piston rod
    const pistonRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.18, 12),
      materials.machinedAluminum
    );
    pistonRod.position.y = 0.14;
    coilover.add(pistonRod);

    const spring = new THREE.Mesh(springGeo, materials.pyroRedAccent);
    spring.position.y = 0.015;
    coilover.add(spring);

    // Dual locking threaded spring perch collars
    [-0.102, -0.120].forEach((py) => {
      const perch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.012, 18),
        materials.anodizedGold
      );
      perch.position.y = py;
      coilover.add(perch);
    });

    // External Öhlins/PASM piggyback damper reservoir + braided hydraulic feed line
    const reservoir = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.020, 0.145, 16),
      materials.anodizedGold
    );
    reservoir.position.set(-side * 0.052, 0.04, isFront ? -0.032 : 0.032);
    coilover.add(reservoir);

    const resCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.016, 12),
      materials.anodizedBlack
    );
    resCap.position.set(-side * 0.052, 0.115, isFront ? -0.032 : 0.032);
    coilover.add(resCap);

    coilover.position.set(side * 0.54, y + 0.14, z);
    coilover.rotation.z = side * 0.24;
    suspGroup.add(coilover);

    // Sway-bar adjustable end drop-link connecting anti-roll bar to upright!
    const swayZ = isFront ? CAR_SPECS.frontAxleZ - 0.18 : CAR_SPECS.rearAxleZ + 0.22;
    const dropLink = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(side * 0.46, 0.26, swayZ),
          new THREE.Vector3(side * 0.56, y - 0.05, z + (isFront ? -0.08 : 0.08))
        ),
        2,
        0.006,
        8,
        false
      ),
      materials.machinedAluminum
    );
    suspGroup.add(dropLink);
  });

  // Front Electric Power Steering Rack & Pinion + Ribbed Rack Boots + Billet Tie-Rods!
  const steerZ = CAR_SPECS.frontAxleZ - 0.11;
  const steerRack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.72, 16),
    materials.castAluminum
  );
  steerRack.rotation.z = Math.PI / 2;
  steerRack.position.set(0, 0.295, steerZ);
  suspGroup.add(steerRack);

  const steerMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.16, 16),
    materials.anodizedBlack
  );
  steerMotor.rotation.z = Math.PI / 2;
  steerMotor.position.set(0.18, 0.295, steerZ - 0.04);
  suspGroup.add(steerMotor);

  [-1, 1].forEach((side) => {
    const rackBoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.018, 0.11, 12),
      materials.matteBlack
    );
    rackBoot.rotation.z = Math.PI / 2;
    rackBoot.position.set(side * 0.40, 0.295, steerZ);
    suspGroup.add(rackBoot);

    const tieRod = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(side * 0.44, 0.295, steerZ),
          new THREE.Vector3(side * 0.65, CAR_SPECS.frontWheelRadius - 0.02, CAR_SPECS.frontAxleZ - 0.07)
        ),
        2,
        0.008,
        8,
        false
      ),
      materials.machinedAluminum
    );
    suspGroup.add(tieRod);
  });

  // Front & rear tubular anti-roll sway bars with machined clamps
  [CAR_SPECS.frontAxleZ - 0.18, CAR_SPECS.rearAxleZ + 0.22].forEach((sz) => {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.94, 14),
      materials.pyroRedAccent
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.26, sz);
    suspGroup.add(bar);
  });

  return suspGroup;
}

/**
 * Builds the Detailed Angled Center Front Radiator with TIG End-Tanks, Multi-Blade Electric Fans & Silicone Hoses!
 */
function buildCenterFrontRadiator(materials, extraMats) {
  const radGroup = new THREE.Group();
  radGroup.name = 'CenterFrontRadiator';

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.44, 0.075),
    materials.radiatorCore
  );
  core.castShadow = true;
  radGroup.add(core);

  // TIG-welded billet aluminum end-tanks + coolant pressure cap
  [-0.405, 0.405].forEach((tx) => {
    const tank = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.46, 0.090),
      materials.machinedAluminum
    );
    tank.position.x = tx;
    radGroup.add(tank);
  });

  const radCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.018, 16),
    materials.anodizedGold
  );
  radCap.position.set(0.405, 0.238, 0);
  radGroup.add(radCap);

  // Satin carbon top & bottom air-extraction shroud frame
  [-0.235, 0.235].forEach((sy) => {
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.024, 0.14),
      materials.carbonSatin
    );
    shroud.position.set(0, sy, 0.01);
    radGroup.add(shroud);
  });

  // Twin high-output 7-blade shrouded electric cooling fans mounted behind the core!
  [-0.19, 0.19].forEach((fx) => {
    const fanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.012, 8, 28),
      materials.anodizedBlack
    );
    fanRing.position.set(fx, 0, -0.052);
    radGroup.add(fanRing);

    const fanHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.026, 16),
      materials.anodizedBlack
    );
    fanHub.rotation.x = Math.PI / 2;
    fanHub.position.set(fx, 0, -0.052);
    radGroup.add(fanHub);

    for (let b = 0; b < 7; b++) {
      const ang = (b / 7) * Math.PI * 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.115, 0.005),
        materials.anodizedBlack
      );
      blade.position.set(fx + Math.cos(ang) * 0.088, Math.sin(ang) * 0.088, -0.054);
      blade.rotation.z = ang - Math.PI / 2;
      blade.rotation.y = 0.35;
      radGroup.add(blade);
    }
  });

  // Upper & lower silicone radiator return hoses with stainless clamps
  [-1, 1].forEach((side) => {
    addPlumbingLine(
      radGroup,
      [
        [side * 0.405, side > 0 ? 0.14 : -0.14, -0.03],
        [side * 0.36, side > 0 ? 0.12 : -0.16, -0.14],
        [side * 0.24, -0.16, -0.22]
      ],
      0.019,
      extraMats.siliconeBlack,
      materials.machinedAluminum
    );
  });

  radGroup.position.set(0, 0.42, 1.56);
  radGroup.rotation.x = -0.78;

  return radGroup;
}

/**
 * Builds the Detailed Carbon-Aluminum Monocoque Spine, Crash Rails, Brake/Coolant Hardlines,
 * ABS Hydraulic Pump, FT3 Fuel Cell & (on 992.2 GTS) the 400V T-Hybrid Lithium Battery Pack!
 */
function buildMonocoqueFrame(materials, extraMats, isHybridGts = false) {
  const frameGroup = new THREE.Group();
  frameGroup.name = 'MonocoqueFrame';

  // Carbon floor spine & structural central tunnel
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(1.04, 0.045, 2.54),
    materials.carbonSatin
  );
  floorPan.position.set(0, 0.18, 0.02);
  floorPan.receiveShadow = true;
  frameGroup.add(floorPan);

  const spineTunnel = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 1.98),
    materials.carbonGloss
  );
  spineTunnel.position.set(0, 0.30, 0.04);
  frameGroup.add(spineTunnel);

  // Extruded aluminum longitudinal chassis rails, shock towers, top-hat camber plates & coolant/brake hardlines
  [-0.36, 0.36].forEach((rx) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.088, 3.68),
      materials.castAluminum
    );
    rail.position.set(rx, 0.25, -0.02);
    frameGroup.add(rail);

    [CAR_SPECS.frontAxleZ, CAR_SPECS.rearAxleZ].forEach((tz) => {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.108, 0.32, 18),
        materials.castAluminum
      );
      tower.position.set(rx * 1.18, 0.46, tz);
      frameGroup.add(tower);

      // Machined gold camber-plate top hat with 3 mounting studs
      const topHat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.064, 0.022, 18),
        materials.anodizedGold
      );
      topHat.position.set(rx * 1.18, 0.625, tz);
      frameGroup.add(topHat);

      for (let s = 0; s < 3; s++) {
        const a = (s / 3) * Math.PI * 2;
        const stud = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.006, 0.018, 6),
          materials.machinedAluminum
        );
        stud.position.set(rx * 1.18 + Math.cos(a) * 0.042, 0.642, tz + Math.sin(a) * 0.042);
        frameGroup.add(stud);
      }
    });

    // Twin stainless coolant hardlines + thin brake line running along tunnel
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 2.78, 12),
      materials.machinedAluminum
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(Math.sign(rx) * 0.155, 0.23, 0.04);
    frameGroup.add(pipe);

    const brakeLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 2.55, 8),
      extraMats.braidedSteel
    );
    brakeLine.rotation.x = Math.PI / 2;
    brakeLine.position.set(Math.sign(rx) * 0.195, 0.235, 0.06);
    frameGroup.add(brakeLine);
  });

  // Motorsport ABS / PSM Hydraulic Valve Block + Brake Master Cylinder at Front Firewall!
  const absBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.095, 0.11),
    materials.machinedAluminum
  );
  absBlock.position.set(-0.26, 0.44, 0.86);
  frameGroup.add(absBlock);

  const masterCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.14, 16),
    materials.anodizedBlack
  );
  masterCyl.rotation.x = Math.PI / 2;
  masterCyl.position.set(0.28, 0.46, 0.88);
  frameGroup.add(masterCyl);

  // Motorsport FT3 Fuel Cell tucked neatly ahead of the firewall
  const fuelCell = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.26, 0.42),
    materials.anodizedBlack
  );
  fuelCell.position.set(0, 0.34, 0.94);
  frameGroup.add(fuelCell);

  // Aluminum fuel cell retention straps + anodized billet filler neck + braided fuel feed
  [-0.22, 0.22].forEach((sx) => {
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.275, 0.435),
      materials.machinedAluminum
    );
    strap.position.set(sx, 0.34, 0.94);
    frameGroup.add(strap);
  });

  const filler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.036, 16),
    materials.pyroRedAccent
  );
  filler.position.set(0.20, 0.485, 0.94);
  frameGroup.add(filler);

  if (isHybridGts) {
    // Authentic 2025 992.2 T-Hybrid 400V 1.9 kWh Lithium-Ion Battery Pack mounted cleanly inside front frame rails!
    const hvBattery = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.16, 0.30),
      materials.castAluminum
    );
    hvBattery.position.set(0, 0.31, 1.38);
    hvBattery.castShadow = true;
    frameGroup.add(hvBattery);

    // Finned cooling lid + bright HV orange high-voltage safety disconnect & caution strip
    const hvLid = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.024, 0.31),
      materials.anodizedBlack
    );
    hvLid.position.set(0, 0.398, 1.38);
    frameGroup.add(hvLid);

    const hvDisconnect = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.032, 0.075),
      extraMats.hvOrange
    );
    hvDisconnect.position.set(0.16, 0.422, 1.38);
    frameGroup.add(hvDisconnect);

    const hvStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.016, 0.032),
      extraMats.hvOrange
    );
    hvStripe.position.set(0, 0.414, 1.48);
    frameGroup.add(hvStripe);
  }

  // Front & Rear Forged Aluminum Crash Beam Crossmembers + Crush Cans
  const frontBeam = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.085, 0.075),
    materials.machinedAluminum
  );
  frontBeam.position.set(0, 0.28, 1.98);
  frameGroup.add(frontBeam);

  [-0.36, 0.36].forEach((cx) => {
    const crushCan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.16, 12),
      materials.castAluminum
    );
    crushCan.rotation.x = Math.PI / 2;
    crushCan.position.set(cx, 0.27, 1.88);
    frameGroup.add(crushCan);
  });

  return frameGroup;
}

/**
 * Builds the complete hyper-realistic internal mechanical architecture for either:
 * - GT3 RS (`isHybridGts: false`): 4.0L NA Flat-6 w/ 6 ITBs, carbon airbox, 7-spd PDK, Le Mans radiator & Öhlins coilovers
 * - 2025 Carrera 4 GTS (`isHybridGts: true`): 3.6L eTurbo T-Hybrid Flat-6, twin intercoolers, 8-spd Hybrid PDK, AWD front diff/shafts & 400V HV battery!
 */
export function buildPorscheInternals(materials, { isHybridGts = false } = {}) {
  const internalsGroup = new THREE.Group();
  internalsGroup.name = isHybridGts ? 'PorscheInternals_THybrid' : 'PorscheInternals_GT3RS';
  const extraMats = createEngineDetailMaterials(materials);

  const frameGroup = buildMonocoqueFrame(materials, extraMats, isHybridGts);
  const suspensionGroup = buildMotorsportSuspension(materials, extraMats);
  const pdkGroup = buildPDKTransaxle(materials, extraMats, isHybridGts);
  const radiatorGroup = buildCenterFrontRadiator(materials, extraMats);
  const { engineRoot, engineCore, intakePlenumGroup, exhaustGroup } = buildFlat6Engine(
    materials,
    extraMats,
    isHybridGts
  );
  // Nudge rear-mounted Flat-6 & muffler forward to sit cleanly inside the shortened 992 rear bay
  engineRoot.position.z += 0.15;

  internalsGroup.add(frameGroup);
  internalsGroup.add(suspensionGroup);
  internalsGroup.add(pdkGroup);
  internalsGroup.add(radiatorGroup);
  internalsGroup.add(engineRoot);

  return {
    group: internalsGroup,
    parts: {
      frameGroup,
      suspensionGroup,
      pdkGroup,
      radiatorGroup,
      engineRoot,
      engineCore,
      intakePlenumGroup,
      exhaustGroup
    }
  };
}
