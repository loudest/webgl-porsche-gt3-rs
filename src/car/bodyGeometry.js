import * as THREE from 'three';

// Shared 992 Porsche 911 dimensions calibrated to exact reference profile ratios:
// Measured reference ratios: Body Length / Roof Height = 3.4183, Wing Height / Roof Height = 1.0570
export const CAR_SPECS = {
  length: 4.572,
  heightScale: 1.09,
  lengthScale: (1.144 * 1.09 * 3.4183) / 4.515, // Exact 3.4183 L/H ratio (~0.9442)
  bodyLiftY: -0.018, // Slammed low GT3 RS track stance hugging the floor!
  frontAxleZ: 1.28,
  rearAxleZ: -1.18,
  frontWheelRadius: 0.302, // Smaller, proportional 20" track front wheel (clears low fender by >7cm!)
  rearWheelRadius: 0.322,  // Smaller, proportional 21" track rear wheel
  frontTrackHalf: 0.81,
  rearTrackHalf: 0.815,
  frontWheelWidth: 0.27,
  rearWheelWidth: 0.33
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a piecewise Catmull-Rom spline given control points [[z, val], ...] sorted ascending in z.
 */
function evalProfile(points, z) {
  if (z <= points[0][0]) return points[0][1];
  const last = points.length - 1;
  if (z >= points[last][0]) return points[last][1];

  let seg = 0;
  for (let i = 0; i < last; i++) {
    if (z >= points[i][0] && z <= points[i + 1][0]) {
      seg = i;
      break;
    }
  }

  const p0 = points[Math.max(0, seg - 1)];
  const p1 = points[seg];
  const p2 = points[seg + 1];
  const p3 = points[Math.min(last, seg + 2)];

  const t = (z - p1[0]) / Math.max(1e-6, p2[0] - p1[0]);
  const t2 = t * t;
  const t3 = t2 * t;

  // Catmull-Rom with clamped tangent slope to prevent overshoot on sharp transitions
  const m1 = 0.5 * ((p2[1] - p1[1]) + (p1[1] - p0[1]) * ((p2[0] - p1[0]) / Math.max(1e-4, p1[0] - p0[0])));
  const m2 = 0.5 * ((p2[1] - p1[1]) + (p3[1] - p2[1]) * ((p2[0] - p1[0]) / Math.max(1e-4, p3[0] - p2[0])));

  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return h00 * p1[1] + h10 * m1 + h01 * p2[1] + h11 * m2;
}

// Half-width profile along Z (luscious, curvy Porsche 911 widebody haunches sweeping smoothly around the tail!)
const HALF_WIDTH_PROFILE = [
  [-2.26, 0.755], // Rounded curvy 992 tail corners
  [-2.16, 0.855],
  [-1.96, 0.935],
  [-1.55, 0.975],
  [-1.18, 0.985], // Muscular rear fender peak
  [-0.78, 0.945],
  [-0.36, 0.862], // Pinched Coke-bottle waist along doors
  [0.18, 0.858],
  [0.64, 0.892],
  [1.00, 0.928],
  [1.28, 0.935], // Wide front GT3 RS fender peak
  [1.62, 0.905],
  [1.92, 0.845],
  [2.14, 0.74],
  [2.26, 0.54]
];

// Beltline / shoulder height along Z (organically sculpted upturned 992 rear ducktail shoulder)
const SHOULDER_Y_PROFILE = [
  [-2.26, 0.822],
  [-2.16, 0.848],
  [-1.95, 0.878],
  [-1.55, 0.905],
  [-1.18, 0.92], // High rear haunch crown
  [-0.65, 0.885],
  [-0.10, 0.842], // Door sill beltline
  [0.52, 0.818],
  [0.95, 0.812],
  [1.28, 0.808], // Raised 911 front fender barrel over wheel
  [1.64, 0.742], // Headlight barrel curve
  [1.94, 0.625],
  [2.14, 0.495],
  [2.26, 0.34]
];

// Centerline hood / rear deck height along Z (smooth sculpted upturned ducktail curve flowing into rear deck!)
const CENTER_TOP_Y_PROFILE = [
  [-2.26, 0.848], // Integrated curved ducktail lip smoothly sculpted into the body shell!
  [-2.16, 0.838],
  [-1.92, 0.872],
  [-1.55, 0.900],
  [-1.18, 0.91],
  [-0.65, 0.88],
  [0.75, 0.805], // Base of windshield cowl
  [1.05, 0.765],
  [1.35, 0.722], // Sunken hood valley between fenders
  [1.68, 0.655],
  [1.98, 0.545],
  [2.16, 0.435],
  [2.26, 0.30]
];

// Lower sill / underbody baseline along Z (low GT3 RS track height all the way to rear bumper legs)
const BOTTOM_Y_PROFILE = [
  [-2.26, 0.165],
  [-2.02, 0.145],
  [-1.62, 0.125],
  [-1.18, 0.118],
  [-0.65, 0.112],
  [0.65, 0.112],
  [1.28, 0.118],
  [1.82, 0.125],
  [2.16, 0.14],
  [2.26, 0.185]
];

/**
 * Evaluates the outer body cross-section height & x for a given Z and normalized parameter s in [-1, 1]
 * where s = -1 is left bottom, s = 0 is top centerline, s = +1 is right bottom.
 * Actually we parameterize around cross section with angle theta in [0, Math.PI]:
 * theta = 0 -> right bottom sill
 * theta = PI/2 -> top centerline
 * theta = PI -> left bottom sill
 */
export function evaluateBodySurface(z, theta) {
  const halfW = evalProfile(HALF_WIDTH_PROFILE, z);
  const shoulderY = evalProfile(SHOULDER_Y_PROFILE, z);
  const centerTopY = evalProfile(CENTER_TOP_Y_PROFILE, z);
  const baseBottomY = evalProfile(BOTTOM_Y_PROFILE, z);

  // Wheel arch cutout lift on the lower body flank (world-space circular around wheels after heightScale & lengthScale!)
  const frontDist = Math.abs(z - CAR_SPECS.frontAxleZ) * CAR_SPECS.lengthScale;
  const rearDist = Math.abs(z - CAR_SPECS.rearAxleZ) * CAR_SPECS.lengthScale;
  const frontArchR = 0.345;
  const rearArchR = 0.365;

  let archLift = 0;
  let archFlare = 0;
  if (frontDist < frontArchR) {
    const h = Math.sqrt(Math.max(0, frontArchR * frontArchR - frontDist * frontDist));
    const archTopLocalY = (CAR_SPECS.frontWheelRadius + h) / CAR_SPECS.heightScale - CAR_SPECS.bodyLiftY;
    archLift = Math.max(archLift, Math.max(0, archTopLocalY - baseBottomY - 0.022));
    archFlare = Math.max(archFlare, 0.020 * Math.sin(Math.acos(frontDist / frontArchR)));
  }
  if (rearDist < rearArchR) {
    const h = Math.sqrt(Math.max(0, rearArchR * rearArchR - rearDist * rearDist));
    const archTopLocalY = (CAR_SPECS.rearWheelRadius + h) / CAR_SPECS.heightScale - CAR_SPECS.bodyLiftY;
    archLift = Math.max(archLift, Math.max(0, archTopLocalY - baseBottomY - 0.022));
    archFlare = Math.max(archFlare, 0.026 * Math.sin(Math.acos(rearDist / rearArchR)));
  }

  // Side aero intake recess ahead of rear wheels & behind front wheels
  const frontExitCut =
    smoothstep(0.48, 0.68, z) * (1 - smoothstep(0.84, 0.94, z));
  const rearIntakeSculpt =
    smoothstep(-0.92, -0.72, z) * (1 - smoothstep(-0.52, -0.30, z));

  const cosT = Math.cos(theta); // +1 on right, -1 on left
  const sinT = Math.sin(theta); // 0 at bottom sill, +1 at top center
  const sideSign = cosT >= 0 ? 1 : -1;
  const absCos = Math.abs(cosT);

  // Compute sculpted cross-section curve:
  // Lower flank (sinT in 0..0.55) bulges outward with subtle tumblehome, upper shoulder (sinT in 0.55..1.0) rolls smoothly onto hood/deck
  let xNorm;
  if (sinT < 0.45) {
    // Lower rocker tucks slightly inward at the very bottom
    const t = sinT / 0.45;
    xNorm = 0.87 + 0.13 * Math.pow(t, 0.48);
  } else {
    // Upper shoulder rolls cleanly inward to centerline
    const t = (sinT - 0.45) / 0.55;
    xNorm = Math.pow(Math.cos(t * Math.PI * 0.5), 0.72);
  }

  // Apply subtle aerodynamic door undercut (between axles)
  const doorZone = smoothstep(-0.68, -0.35, z) * (1 - smoothstep(0.55, 0.88, z));
  const lowerUndercut = doorZone * Math.sin(clamp(sinT / 0.52, 0, 1) * Math.PI) * 0.042;
  const aeroCut = (frontExitCut * 0.032 + rearIntakeSculpt * 0.025) * Math.sin(clamp(sinT / 0.62, 0, 1) * Math.PI);

  let x = sideSign * (xNorm * (halfW + archFlare * smoothstep(0.05, 0.35, sinT)) - lowerUndercut - aeroCut);

  // Nose & tail planform rounding (deep, curvy elliptical Porsche 911 rear arc!)
  const noseRound = smoothstep(2.05, 2.26, z);
  const tailRound = smoothstep(-2.06, -2.26, z);
  x *= 1 - 0.06 * noseRound * (1 - sinT) - 0.055 * tailRound * (1 - sinT);

  // Compact, taut elliptical rear tail curvature + shortened rear overhang (~24 cm shorter behind rear axle!)
  const rearCurveZ = -smoothstep(-1.75, -2.26, z) * (1 - Math.pow(absCos, 1.85)) * 0.11;
  const rearShortenZ = smoothstep(-1.52, -2.26, z) * 0.14;

  // Compute Y height:
  // Bottom sill lifts cleanly around the wheel arches
  const localBottomY = baseBottomY + archLift * Math.pow(1 - sinT, 2.2);

  // Blend between shoulder crown (at mid-upper side) and center top
  // For the front hood (z > 0.85), create the classic Porsche 911 raised fender barrels!
  const fenderBarrelWeight = smoothstep(0.75, 1.15, z) * (1 - smoothstep(1.92, 2.22, z));
  const barrelBump =
    fenderBarrelWeight *
    Math.exp(-Math.pow((absCos - 0.68) / 0.21, 2)) *
    0.052;

  // Rear haunch muscle crown
  const haunchWeight = smoothstep(-1.95, -1.35, z) * (1 - smoothstep(-0.85, -0.45, z));
  const haunchCrown =
    haunchWeight *
    Math.exp(-Math.pow((absCos - 0.72) / 0.24, 2)) *
    0.036;

  // Height interpolation from bottom sill to top
  const topTargetY =
    shoulderY * (1 - Math.pow(sinT, 2.2)) +
    centerTopY * Math.pow(sinT, 2.2) +
    barrelBump +
    haunchCrown;

  // Smooth organic vertical curvature (rounded lush 911 rear cheeks — no boxy corners!)
  const yCurve = Math.pow(sinT, 0.60);
  const y = localBottomY + (topTargetY - localBottomY) * yCurve;

  // Gentle vertical rear bumper belly curve (tucks softly beneath the lightbar & toward diffuser)
  const rearBellyZ = -smoothstep(-2.12, -2.26, z) * Math.sin(sinT * Math.PI) * 0.025;

  return new THREE.Vector3(x, y, z + rearCurveZ + rearBellyZ + rearShortenZ);
}

/**
 * Builds a smooth lofted BufferGeometry from a grid evaluator fn(iu, iv) -> Vector3.
 */
function buildLoftGeometry(nz, nTheta, evalFn, closeCaps = false) {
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

      // Outward winding verified via (B-A)x(D-A)
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (closeCaps) {
    // Front cap (i = nz): close entire perimeter including bottom sill edge
    const frontCenterIdx = positions.length / 3;
    let cx = 0, cy = 0, cz = 0;
    let minY = Infinity;
    for (let j = 0; j <= nTheta; j++) {
      const idx = (nz * stride + j) * 3;
      cx += positions[idx];
      cy += positions[idx + 1];
      cz += positions[idx + 2];
      if (positions[idx + 1] < minY) minY = positions[idx + 1];
    }
    const fcy = (cy / (nTheta + 1) + minY) * 0.5;
    positions.push(cx / (nTheta + 1), fcy, cz / (nTheta + 1) + 0.025);
    uvs.push(1, 0.5);
    for (let j = 0; j < nTheta; j++) {
      const a = nz * stride + j;
      const b = nz * stride + j + 1;
      indices.push(a, b, frontCenterIdx);
    }
    // Close bottom horizontal chord (j = nTheta -> j = 0)
    indices.push(nz * stride + nTheta, nz * stride + 0, frontCenterIdx);

    // Rear cap (i = 0): flush curved horizontal rear fascia (NO pointy center cone!)
    const rearCenterIdx = positions.length / 3;
    cx = 0; cy = 0; cz = 0;
    minY = Infinity;
    let minZ = Infinity;
    for (let j = 0; j <= nTheta; j++) {
      const idx = j * 3;
      cx += positions[idx];
      cy += positions[idx + 1];
      cz += positions[idx + 2];
      if (positions[idx + 1] < minY) minY = positions[idx + 1];
      if (positions[idx + 2] < minZ) minZ = positions[idx + 2];
    }
    const rcy = (cy / (nTheta + 1) + minY) * 0.5;
    positions.push(cx / (nTheta + 1), rcy, minZ - 0.004);
    uvs.push(0, 0.5);
    for (let j = 0; j < nTheta; j++) {
      const a = j;
      const b = j + 1;
      indices.push(b, a, rearCenterIdx);
    }
    indices.push(0, nTheta, rearCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates the iconic 911 fastback greenhouse / cabin shell.
 */
const CABIN_TOP_Y = [
  [-1.92, 0.875],
  [-1.60, 0.948],
  [-1.20, 1.072],
  [-0.75, 1.202],
  [-0.32, 1.276],
  [0.08, 1.284], // Roof peak
  [0.32, 1.242], // Windshield header
  [0.64, 1.032], // Steeply raked windshield
  [0.92, 0.795]  // Windshield cowl base
];

// Sleeker, lower-slung 992 GT3 RS coupe roofline seated solidly into the car frame (anchored deep into cowl & rear haunches)
const GT3_CABIN_TOP_Y = [
  [-1.92, 0.755],
  [-1.60, 0.835],
  [-1.20, 0.915],
  [-0.75, 1.018],
  [-0.32, 1.072],
  [0.08, 1.078], // Low, planted GT3 RS roof peak
  [0.32, 1.050], // Raked windshield header
  [0.64, 0.910], // Steeply raked windshield
  [0.92, 0.765]  // Windshield cowl base embedded solidly into hood/cowl
];

const CABIN_HALF_W_TOP = [
  [-1.92, 0.58],
  [-1.55, 0.59],
  [-1.10, 0.57],
  [-0.55, 0.565],
  [0.05, 0.56],
  [0.32, 0.545],
  [0.64, 0.58],
  [0.92, 0.64]
];

const CABIN_HALF_W_BASE = [
  [-1.92, 0.74],
  [-1.55, 0.77],
  [-1.10, 0.76],
  [-0.55, 0.72],
  [0.05, 0.715],
  [0.32, 0.71],
  [0.64, 0.705],
  [0.92, 0.695]
];

// GT3 RS greenhouse base & roof-rail widths matched flush to the door & fender shoulder beltline!
const GT3_CABIN_HALF_W_TOP = [
  [-1.92, 0.54],
  [-1.55, 0.555],
  [-1.10, 0.545],
  [-0.55, 0.540],
  [0.05, 0.535],
  [0.32, 0.525],
  [0.64, 0.555],
  [0.92, 0.605]
];

const GT3_CABIN_HALF_W_BASE = [
  [-1.92, 0.70],
  [-1.55, 0.73],
  [-1.10, 0.73],
  [-0.55, 0.705],
  [0.05, 0.695],
  [0.32, 0.695],
  [0.64, 0.690],
  [0.92, 0.665]
];

export function evaluateCabinSurface(
  z,
  theta,
  topProfile = CABIN_TOP_Y,
  crownHeight = 0.035,
  baseSink = 0.035,
  baseWProfile = CABIN_HALF_W_BASE,
  topWProfile = CABIN_HALF_W_TOP
) {
  const topY = evalProfile(topProfile, z);
  const baseY = evalProfile(SHOULDER_Y_PROFILE, z) - baseSink;
  const wTop = evalProfile(topWProfile, z);
  const wBase = evalProfile(baseWProfile, z);

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const sideSign = cosT >= 0 ? 1 : -1;

  let x;
  let y;
  if (sinT < 0.74) {
    // Tumblehome glass side wall rising smoothly to roof rail
    const t = sinT / 0.74;
    const width = wBase + (wTop - wBase) * Math.pow(t, 0.92);
    // Slight outward glass barrel curvature
    const bulge = Math.sin(t * Math.PI) * 0.025;
    x = sideSign * (width + bulge);
    y = baseY + (topY - crownHeight - baseY) * t;
  } else {
    // Domed roof crown across top
    const t = (sinT - 0.74) / 0.26; // 0 at rail, 1 at center
    x = sideSign * wTop * Math.cos(t * Math.PI * 0.5);
    const crown = Math.sin(t * Math.PI * 0.5) * crownHeight;
    y = topY - crownHeight + crown;
  }

  return new THREE.Vector3(x, y, z);
}

function evaluateGt3CabinSurface(z, theta) {
  return evaluateCabinSurface(
    z,
    theta,
    GT3_CABIN_TOP_Y,
    0.024,
    0.130,
    GT3_CABIN_HALF_W_BASE,
    GT3_CABIN_HALF_W_TOP
  );
}

/**
 * Builds an authentic Porsche 992 door-mounted aerodynamic side-view mirror anchored solidly
 * directly onto the curved painted upper door flank (ZERO floating gap from any camera angle!).
 */
export function buildDoorMountedMirror(side, materials, capMat) {
  const mirrorGroup = new THREE.Group();
  mirrorGroup.name = side > 0 ? 'DoorMirrorRight' : 'DoorMirrorLeft';

  // Anchor on the upper front-fender shoulder just ahead of the door shut-line, at the base of the A-pillar
  const anchorZ = 0.76;
  const sinAnchor = 0.68;
  const thetaAt = (s) => (side > 0 ? Math.asin(s) : Math.PI - Math.asin(s));
  const anchor = evaluateBodySurface(anchorZ, thetaAt(sinAnchor));
  const anchorUp = evaluateBodySurface(anchorZ, thetaAt(0.72));
  const anchorDn = evaluateBodySurface(anchorZ, thetaAt(0.64));
  const flankTilt = Math.atan2(anchorUp.x - anchorDn.x, anchorUp.y - anchorDn.y);

  mirrorGroup.position.copy(anchor);

  // 1. Sculpted Aerodynamic Gloss-Black Mounting Plinth embedded solidly INTO the painted door skin!
  const footShape = new THREE.Shape();
  footShape.moveTo(-0.072, -0.018);
  footShape.quadraticCurveTo(0.0, -0.024, 0.068, -0.012);
  footShape.quadraticCurveTo(0.076, 0.008, 0.048, 0.022);
  footShape.lineTo(-0.056, 0.018);
  footShape.quadraticCurveTo(-0.078, 0.002, -0.072, -0.018);
  footShape.closePath();

  const footGeo = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2
  });
  footGeo.center();
  footGeo.rotateY(Math.PI / 2);

  const footMesh = new THREE.Mesh(footGeo, materials.glossBlack);
  // Half embedded inside the door skin so there is NEVER any light leak or floating gap!
  footMesh.position.set(side * 0.004, 0.0, 0.0);
  footMesh.rotation.z = -flankTilt;
  footMesh.castShadow = true;
  mirrorGroup.add(footMesh);

  // 2. Curved Swept Aerodynamic Mirror Stalk Arm bridging smoothly from door foot up to mirror head!
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.008, 0.0, 0.008),
    new THREE.Vector3(side * 0.05, 0.046, -0.006),
    new THREE.Vector3(side * 0.11, 0.086, -0.022)
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 16, 0.017, 10, false);
  armGeo.scale(1.0, 0.72, 1.45);
  const armMesh = new THREE.Mesh(armGeo, materials.glossBlack);
  armMesh.castShadow = true;
  mirrorGroup.add(armMesh);

  // 3. Sculpted Two-Tone Aerodynamic Mirror Housing (Gloss-Black Lower + Carbon/BodyPaint Upper Cap + LED Signal + Real Mirror Glass!)
  const headGroup = new THREE.Group();
  headGroup.position.set(side * 0.132, 0.098, -0.026);

  const lowerGeo = new THREE.SphereGeometry(0.068, 22, 14, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54);
  lowerGeo.scale(1.28, 0.62, 1.10);
  const lowerShell = new THREE.Mesh(lowerGeo, materials.glossBlack);
  headGroup.add(lowerShell);

  const upperGeo = new THREE.SphereGeometry(0.070, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  upperGeo.scale(1.30, 0.66, 1.12);
  const upperCap = new THREE.Mesh(upperGeo, capMat || materials.bodyPaint);
  upperCap.castShadow = true;
  headGroup.add(upperCap);

  // Integrated slim LED side turn-signal repeater strip along outer-front edge of mirror housing
  const signalStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.007, 0.010),
    materials.ledWhite
  );
  signalStrip.position.set(side * 0.028, 0.002, 0.068);
  signalStrip.rotation.y = side * -0.25;
  headGroup.add(signalStrip);

  // Realistic silver reflective mirror glass pane recessed on rear face (-Z) facing the driver!
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dce4ef'),
    metalness: 0.98,
    roughness: 0.04,
    clearcoat: 1.0,
    envMapIntensity: 2.2
  });
  const glassPane = new THREE.Mesh(new THREE.CircleGeometry(0.046, 20), mirrorGlassMat);
  glassPane.scale.set(1.52, 0.80, 1.0);
  glassPane.rotation.y = Math.PI;
  glassPane.position.set(side * 0.008, 0.002, -0.058);
  headGroup.add(glassPane);

  mirrorGroup.add(headGroup);
  return mirrorGroup;
}

/**
 * Builds a surface-conforming black cowl strip at the base of the windshield plus two low-profile
 * wiper blades that follow the hood contour, sitting flush instead of poking up out of the hood.
 * Shared by both cars (the Carrera 4 GTS front body surface matches evaluateBodySurface).
 */
export function buildCowlAndWipers(materials) {
  const g = new THREE.Group();
  g.name = 'CowlAndWipers';

  const cowlGeo = buildLoftGeometry(
    4,
    32,
    (u, v) => {
      const z = 0.905 + u * 0.045;
      const theta = (0.3 + v * 0.4) * Math.PI;
      const p = evaluateBodySurface(z, theta);
      p.y += 0.005;
      return p;
    },
    false
  );
  g.add(new THREE.Mesh(cowlGeo, materials.matteBlack));

  [
    { z: 0.932, t0: 0.36, t1: 0.52 },
    { z: 0.942, t0: 0.53, t1: 0.66 }
  ].forEach(({ z, t0, t1 }) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const p = evaluateBodySurface(z, (t0 + ((t1 - t0) * i) / 12) * Math.PI);
      p.y += 0.0075;
      pts.push(p);
    }
    const centre = pts[6].clone();
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0055, 8, false);
    geo.translate(-centre.x, -centre.y, -centre.z);
    geo.scale(1, 0.45, 1.35); // flat aero blade profile
    geo.translate(centre.x, centre.y, centre.z);
    g.add(new THREE.Mesh(geo, materials.glossBlack));

    // Flush pivot cap at the blade's outboard end
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 16), materials.glossBlack);
    pivot.position.copy(pts[0]);
    pivot.position.y -= 0.002;
    g.add(pivot);
  });

  return g;
}

/**
 * Builds realistic surface-conforming Porsche 992 door panel shut-lines, window beltline weatherstrip seals,
 * inner leather upper door sills, triangular A-pillar mirror corner gussets, and contoured flush door handles!
 * Shared cleanly by both the 911 GT3 RS and 911 Carrera 4 GTS Cabriolet.
 */
export function buildRealistic992Doors(materials, { isCabriolet = false, handleMat = null } = {}) {
  const doorGroup = new THREE.Group();
  doorGroup.name = 'Realistic992Doors';

  const seamMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#040507'),
    roughness: 0.92,
    metalness: 0.05
  });

  const rubberSealMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#101216'),
    roughness: 0.62,
    metalness: 0.08
  });

  const innerTrimMat = materials.leatherBlack || materials.alcantara;
  const resolvedHandleMat = handleMat || materials.bodyPaint;

  const sampleDoorPoint = (z, sinTarget, side, outwardOffset = 0.0025) => {
    const s = Math.max(0.02, Math.min(0.98, sinTarget));
    const asinS = Math.asin(s);
    const theta = side > 0 ? asinS : Math.PI - asinS;
    const p = evaluateBodySurface(z, theta);
    p.x += side * outwardOffset;
    if (s > 0.64) p.y += outwardOffset * 0.65;
    return p;
  };

  [-1, 1].forEach((side) => {
    // 1. Front Door Jamb Shut-Line Seam (sweeps cleanly behind front wheel arch from mirror base to lower rocker!)
    const frontSeamPts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18; // 0 = bottom sill, 1 = top window beltline
      const sinT = 0.06 + t * 0.64;
      const z = 0.65 + Math.sin(t * Math.PI) * 0.025 + t * 0.03;
      frontSeamPts.push(sampleDoorPoint(z, sinT, side, 0.0022));
    }
    doorGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frontSeamPts), 24, 0.0034, 6, false),
        seamMat
      )
    );

    // 2. Rear Door Jamb Curved S-Cut Seam (sweeps forward ahead of muscular 911 rear haunch!)
    const rearSeamPts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20; // 0 = bottom sill, 1 = top beltline behind door
      const sinT = 0.06 + t * 0.64;
      const z = -0.35 - Math.pow(t, 1.35) * 0.13 + Math.sin(t * Math.PI) * 0.022;
      rearSeamPts.push(sampleDoorPoint(z, sinT, side, 0.0022));
    }
    doorGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rearSeamPts), 24, 0.0034, 6, false),
        seamMat
      )
    );

    // 3. Lower Horizontal Door-to-Rocker Sill Seam (separating door bottom from fixed rocker panel!)
    const lowerSeamPts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const z = -0.35 + t * (0.65 - -0.35);
      lowerSeamPts.push(sampleDoorPoint(z, 0.075, side, 0.0024));
    }
    doorGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerSeamPts), 20, 0.0036, 6, false),
        seamMat
      )
    );

    // 4. Sculpted Upper Door Beltline Rubber Window Weatherstrip Seal (Cabriolet open-top only; GT3 RS uses its integrated flush DLO window sill!)
    if (isCabriolet) {
      const beltPts = [];
      const zRearBelt = -0.58;
      const zFrontBelt = 0.70;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const z = zRearBelt + t * (zFrontBelt - zRearBelt);
        beltPts.push(sampleDoorPoint(z, 0.705, side, 0.0035));
      }
      doorGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beltPts), 28, 0.010, 8, false),
          rubberSealMat
        )
      );
    }

    // 5. Realistic Thick Inner Upper Door Leather Bolster Rail (gives the open door authentic 10cm solid thickness!)
    const innerTopPts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const z = (isCabriolet ? -0.54 : -0.46) + t * (0.64 - (isCabriolet ? -0.54 : -0.46));
      const p = sampleDoorPoint(z, 0.73, side, -0.022);
      p.y -= 0.010;
      innerTopPts.push(p);
    }
    doorGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerTopPts), 22, 0.024, 8, false),
        innerTrimMat
      )
    );

    // 6. Contoured Porsche 992 Recessed Flush Pop-Out Door Handle (conforms to curved flank!)
    const hCenter = sampleDoorPoint(-0.26, 0.495, side, 0.001);
    const hUpper = sampleDoorPoint(-0.26, 0.535, side, 0.001);
    const hLower = sampleDoorPoint(-0.26, 0.455, side, 0.001);
    const flankTilt = Math.atan2(hUpper.x - hLower.x, hUpper.y - hLower.y);

    const handleGroup = new THREE.Group();
    handleGroup.position.copy(hCenter);
    handleGroup.rotation.z = -flankTilt;

    // Dark recessed shadow pocket bezel
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.030, 0.148),
      seamMat
    );
    bezel.position.x = side * 0.001;
    handleGroup.add(bezel);

    // Sculpted flush beveled handle bar sitting crisply inside the pocket
    const barShape = new THREE.Shape();
    barShape.moveTo(-0.064, -0.009);
    barShape.lineTo(0.064, -0.009);
    barShape.quadraticCurveTo(0.068, 0, 0.064, 0.009);
    barShape.lineTo(-0.064, 0.009);
    barShape.quadraticCurveTo(-0.068, 0, -0.064, -0.009);
    barShape.closePath();

    const barGeo = new THREE.ExtrudeGeometry(barShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2
    });
    barGeo.center();
    barGeo.rotateY(Math.PI / 2);

    const barMesh = new THREE.Mesh(barGeo, resolvedHandleMat);
    barMesh.position.x = side * 0.006;
    barMesh.castShadow = true;
    handleGroup.add(barMesh);

    doorGroup.add(handleGroup);
  });

  return doorGroup;
}

/**
 * Builds authentic Porsche 992 oval PDLS+ 4-point LED headlights sampled directly onto the
 * curved front fender surface (exact surface normal + recessed deep bucket — ZERO floating gap!).
 */
export function buildFlushPorscheHeadlights(materials) {
  const group = new THREE.Group();
  group.name = 'Headlights';

  [-1, 1].forEach((side) => {
    const hl = new THREE.Group();

    // Deep recessed gloss-black oval bucket extending downward INSIDE the curved front fender (zero light leak or gap!)
    const bucketGeo = new THREE.CylinderGeometry(0.145, 0.138, 0.080, 32);
    bucketGeo.scale(0.79, 1.0, 1.25);
    const bucket = new THREE.Mesh(bucketGeo, materials.glossBlack);
    bucket.position.y = -0.034;
    hl.add(bucket);

    // Gloss-black inner reflector dome
    const housingGeo = new THREE.SphereGeometry(0.146, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48);
    housingGeo.scale(0.78, 0.24, 1.24);
    const housing = new THREE.Mesh(housingGeo, materials.glossBlack);
    housing.position.y = 0.002;
    hl.add(housing);

    // Dark chrome outer trim bezel sitting flush on the fender skin
    const bezelGeo = new THREE.TorusGeometry(0.144, 0.0075, 10, 36);
    bezelGeo.rotateX(Math.PI / 2);
    bezelGeo.scale(0.80, 1.0, 1.26);
    const bezel = new THREE.Mesh(bezelGeo, materials.anodizedBlack);
    bezel.position.y = 0.005;
    hl.add(bezel);

    // Central smoked bi-LED projector barrel + machined aluminum ring
    const projBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.036, 20),
      materials.anodizedBlack
    );
    projBody.position.set(0, 0.015, 0.012);
    hl.add(projBody);

    const projRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.004, 8, 24),
      materials.machinedAluminum
    );
    projRing.rotation.x = Math.PI / 2;
    projRing.position.set(0, 0.034, 0.012);
    hl.add(projRing);

    const projLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 16, 12),
      materials.ledWhite
    );
    projLens.scale.set(1, 0.30, 1);
    projLens.position.set(0, 0.032, 0.012);
    hl.add(projLens);

    // Iconic Porsche 4-point LED Daytime Running Light signature
    [
      [-0.054, 0.026, 0.080],
      [0.054, 0.026, 0.080],
      [-0.060, 0.026, -0.052],
      [0.060, 0.026, -0.052]
    ].forEach(([dx, dy, dz]) => {
      const point = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.009, 0.028),
        materials.ledWhite
      );
      point.position.set(dx, dy, dz);
      hl.add(point);
    });

    // Clear flush polycarbonate outer lens dome
    const lensGeo = new THREE.SphereGeometry(0.148, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.42);
    lensGeo.scale(0.80, 0.25, 1.27);
    const lens = new THREE.Mesh(lensGeo, materials.headlightLens);
    lens.position.y = 0.006;
    hl.add(lens);

    // Sample exact front fender barrel surface point & outward normal so headlight sits 100% tangent & embedded!
    const zC = 1.78;
    const thetaC = side > 0 ? Math.PI * 0.275 : Math.PI * 0.725;
    const pC = evaluateBodySurface(zC, thetaC);
    const pFwd = evaluateBodySurface(zC + 0.05, thetaC);
    const pIn = evaluateBodySurface(zC, thetaC + (side > 0 ? 0.05 : -0.05));

    const vFwd = pFwd.clone().sub(pC).normalize();
    const vIn = pIn.clone().sub(pC).normalize();
    const normal = new THREE.Vector3().crossVectors(vFwd, vIn).normalize();
    if (normal.y < 0) normal.negate();

    const right = new THREE.Vector3().crossVectors(normal, vFwd).normalize();
    const fwd = new THREE.Vector3().crossVectors(right, normal).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, normal, fwd);

    hl.quaternion.setFromRotationMatrix(basis);
    // Recess origin 1.4 cm into the fender skin along -normal so the bezel hugs the hood/fender tightly!
    hl.position.copy(pC).addScaledVector(normal, -0.014);
    group.add(hl);
  });

  return group;
}

/**
 * Builds the complete main 992 Porsche 911 GT3 RS bodywork group with separable assemblies for Exploded View.
 */
export function buildPorscheBody(materials) {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'PorscheBody';

  const mainShellGroup = new THREE.Group();
  mainShellGroup.name = 'MainBodyShell';
  bodyGroup.add(mainShellGroup);

  const cabinGroup = new THREE.Group();
  cabinGroup.name = 'CabinGreenhouse';
  bodyGroup.add(cabinGroup);

  const deckGrilleGroup = new THREE.Group();
  deckGrilleGroup.name = 'RearDeckGrille';
  bodyGroup.add(deckGrilleGroup);

  const lightBlockersGroup = new THREE.Group();
  lightBlockersGroup.name = 'LightBlockers';
  bodyGroup.add(lightBlockersGroup);

  // 1. Main sculpted lower widebody shell (sunken inner cockpit tub strictly INBOARD of the high 992 door beltline!)
  const zMin = -2.26;
  const zMax = 2.26;
  const bodyGeo = buildLoftGeometry(
    112,
    56,
    (u, v) => {
      const z = zMin + u * (zMax - zMin);
      const theta = v * Math.PI;
      const p = evaluateBodySurface(z, theta);

      // Carve sunken cabin tub + rear fastback window bay strictly INBOARD of the doors & rear haunches!
      const inCabinZ = z > -1.52 && z < 0.72;
      const sinT = Math.sin(theta);
      const minSinT = z < -0.74 ? 0.78 : 0.74;
      if (inCabinZ && sinT > minSinT) {
        const edgeZ = Math.min(1, Math.min((z - -1.52) / 0.12, (0.72 - z) / 0.12));
        const edgeSide = Math.min(1, (sinT - minSinT) / 0.08);
        const depth = z < -0.74 ? 0.34 : 0.48;
        const dip = edgeZ * edgeSide * depth;
        p.y -= dip;
      }
      return p;
    },
    true
  );
  const bodyMesh = new THREE.Mesh(bodyGeo, materials.bodyPaint);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  mainShellGroup.add(bodyMesh);

  // 2. Weissach exposed carbon fiber center hood panel (conforms cleanly to hood surface!)
  const hoodGeo = buildLoftGeometry(
    36,
    24,
    (u, v) => {
      const z = 0.88 + u * 1.16; // Z from 0.88 to 2.04
      const halfSpan = (0.28 - 0.07 * u) * Math.PI;
      const theta = Math.PI * 0.5 - halfSpan + v * (halfSpan * 2);
      const p = evaluateBodySurface(z, theta);
      p.y += 0.0035;
      return p;
    },
    false
  );
  const hoodCarbonMesh = new THREE.Mesh(hoodGeo, materials.carbonGloss);
  hoodCarbonMesh.castShadow = true;
  hoodCarbonMesh.receiveShadow = true;
  bodyGroup.add(hoodCarbonMesh);

  // 3. Authentic 992 Porsche 911 GT3 RS Greenhouse:
  //    - Front windshield & rear fastback backlight
  //    - Iconic teardrop side windows (front door + tapered rear quarter window) in CRYSTAL-CLEAR glass
  //    - Solid Racing Yellow painted C-pillar & roof-arch surround + crisp gloss-black teardrop trim & B-pillar!
  const clearSideGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'M_GT3RS_ClearSideGlass',
    color: new THREE.Color('#141c24'),
    metalness: 0.03,
    roughness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    envMapIntensity: 0.65,
    side: THREE.DoubleSide
  });

  // 3a. Front Windshield (between left & right A-pillars, cowl z=0.93 to header z=0.31)
  const windshieldGeo = buildLoftGeometry(
    28,
    26,
    (u, v) => {
      const z = 0.31 + u * (0.93 - 0.31);
      const theta = (0.272 + v * 0.456) * Math.PI;
      return evaluateGt3CabinSurface(z, theta);
    },
    false
  );
  cabinGroup.add(new THREE.Mesh(windshieldGeo, clearSideGlassMat));

  // 3b. Clear Transparent Rear Fastback Backlight Window (revealing the Clubsport roll cage & rear shelf inside!)
  const rearZBack = -1.52;
  const rearZFront = -0.83;
  const evalRearGlassPt = (u, v, yOffset = 0) => {
    const z = rearZBack + u * (rearZFront - rearZBack);
    // Taper slightly narrower at the rear trailing edge (u=0) toward the decklid grille, matching real 992 GT3 RS!
    const halfSpan = (0.195 + u * 0.030) * Math.PI;
    const theta = Math.PI * 0.5 - halfSpan + v * (halfSpan * 2);
    const p = evaluateGt3CabinSurface(z, theta);
    p.y += yOffset;
    return p;
  };

  const rearGlassGeo = buildLoftGeometry(24, 22, (u, v) => evalRearGlassPt(u, v, 0.006), false);
  cabinGroup.add(new THREE.Mesh(rearGlassGeo, clearSideGlassMat));

  // Crisp 4-sided gloss-black rubber frit gasket framing the clear rear window cleanly against the yellow C-pillars & decklid
  const rearFritPts = [];
  for (let i = 0; i <= 14; i++) rearFritPts.push(evalRearGlassPt(i / 14, 0, 0.008));
  for (let i = 1; i <= 14; i++) rearFritPts.push(evalRearGlassPt(1, i / 14, 0.008));
  for (let i = 13; i >= 0; i--) rearFritPts.push(evalRearGlassPt(i / 14, 1, 0.008));
  for (let i = 13; i >= 1; i--) rearFritPts.push(evalRearGlassPt(0, i / 14, 0.008));
  cabinGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rearFritPts, true), 72, 0.014, 8, true),
      materials.glossBlack
    )
  );

  // Surface-conforming cowl strip + flush wipers at the windshield base
  mainShellGroup.add(buildCowlAndWipers(materials));

  // Helper: buttery-smooth C2 Porsche 911 teardrop Daylight Opening (DLO) seated flush on the door beltline & hugging the A-pillar/roof-rail frame!
  const dloZRear = -0.94;
  const dloZFront = 0.74;
  const evalTeardropDLO = (t) => {
    // t = 0 at rounded rear quarter tip (z=-0.94) -> t = 1 at front A-pillar mirror corner (z=0.74)
    // Lower edge sits flush right on the door beltline shoulder (zero yellow gap or double-line!)
    const rearKick = Math.pow(Math.max(0, 1 - t / 0.34), 2.2) * 0.036;
    const vBot = 0.042 + rearKick;

    // Smooth single-piece C2 upper curve: hugs right under the yellow A-pillar & roof rail (0.266) across the door,
    // rounds cleanly into the front mirror corner (smoothstep near t=1), and tapers seamlessly into the rear teardrop tip!
    const rearTaper = smoothstep(0.0, 0.48, t);
    const frontRound = 1 - smoothstep(0.88, 1.0, t);
    const archFactor = Math.pow(rearTaper, 0.65) * Math.pow(frontRound, 0.55);
    const vTop = vBot + archFactor * (0.266 - vBot);
    return { vBot, vTop };
  };

  // 4. Painted 911 A-Pillar / Roof-Rail / C-Pillar Arch + Frame-Matched Teardrop Side Windows + Gloss-Black Trim
  const solidBackFrameMat = materials.bodyPaint.clone();
  solidBackFrameMat.side = THREE.DoubleSide;

  [-1, 1].forEach((side) => {
    const mapSideTheta = (vSide) => (side > 0 ? vSide * Math.PI : (1 - vSide) * Math.PI);

    // Painted outer A-pillar / roof rail / C-pillar structural tube diving into front fenders & rear haunches
    const railPoints = [];
    for (let i = 0; i <= 42; i++) {
      const t = i / 42;
      const z = -1.64 + t * (0.91 - -1.64);
      const theta = mapSideTheta(0.275);
      const p = evaluateGt3CabinSurface(z, theta);
      const rearDip = t < 0.14 ? Math.pow((0.14 - t) / 0.14, 1.5) * 0.085 : 0;
      const frontTuck = t > 0.86 ? Math.pow((t - 0.86) / 0.14, 1.5) * 0.065 : 0;
      p.y -= rearDip + frontTuck;
      railPoints.push(p);
    }
    const railMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPoints), 56, 0.023, 12, false),
      materials.bodyPaint
    );
    railMesh.castShadow = true;
    cabinGroup.add(railMesh);

    // 4a. Crystal-Clear Teardrop Side Window Glass (front door window + tapered rear quarter window!)
    const sideGlassGeo = buildLoftGeometry(
      40,
      14,
      (u, v) => {
        const z = dloZRear + u * (dloZFront - dloZRear);
        const { vBot, vTop } = evalTeardropDLO(u);
        const vSide = vBot + v * (vTop - vBot);
        return evaluateGt3CabinSurface(z, mapSideTheta(vSide));
      },
      false
    );
    cabinGroup.add(new THREE.Mesh(sideGlassGeo, clearSideGlassMat));

    // 4b. Solid Racing Yellow Upper Roof-Arch / C-Pillar Surround ABOVE the teardrop window!
    const upperArchGeo = buildLoftGeometry(
      40,
      8,
      (u, v) => {
        const z = dloZRear + u * (dloZFront - dloZRear);
        const { vTop } = evalTeardropDLO(u);
        const vSide = vTop + v * (0.275 - vTop);
        return evaluateGt3CabinSurface(z, mapSideTheta(vSide));
      },
      false
    );
    const upperArchMesh = new THREE.Mesh(upperArchGeo, solidBackFrameMat);
    upperArchMesh.castShadow = true;
    upperArchMesh.receiveShadow = true;
    cabinGroup.add(upperArchMesh);

    // 4c. Solid Racing Yellow Lower Beltline Cheek BELOW the teardrop window (stitched directly into door/quarter skin — ZERO gap!)
    const lowerCheekGeo = buildLoftGeometry(
      32,
      6,
      (u, v) => {
        const z = dloZRear + u * (dloZFront - dloZRear);
        const { vBot } = evalTeardropDLO(u);
        const pTop = evaluateGt3CabinSurface(z, mapSideTheta(vBot));
        const bodyTheta = side > 0 ? Math.asin(0.66) : Math.PI - Math.asin(0.66);
        const pBody = evaluateBodySurface(z, bodyTheta);
        pBody.y -= 0.024;
        pBody.x -= side * 0.006;
        return pBody.lerp(pTop, v);
      },
      false
    );
    const lowerCheekMesh = new THREE.Mesh(lowerCheekGeo, solidBackFrameMat);
    lowerCheekMesh.receiveShadow = true;
    cabinGroup.add(lowerCheekMesh);

    // 4d. Solid Racing Yellow Rear C-Pillar Sail behind the teardrop tip (z=-1.66 to z=-0.96)
    const rearSailGeo = buildLoftGeometry(
      18,
      12,
      (u, v) => {
        const z = -1.66 + u * (dloZRear - -1.66);
        const vSide = v * 0.275;
        const p = evaluateGt3CabinSurface(z, mapSideTheta(vSide));
        p.y -= Math.pow(1 - u, 2.0) * 0.032;
        return p;
      },
      false
    );
    const rearSailMesh = new THREE.Mesh(rearSailGeo, solidBackFrameMat);
    rearSailMesh.castShadow = true;
    rearSailMesh.receiveShadow = true;
    cabinGroup.add(rearSailMesh);

    // 4e. Solid Racing Yellow Front A-Pillar Base Triangle ahead of teardrop front tip (z=0.77 to z=0.93)
    const frontTriangleGeo = buildLoftGeometry(
      8,
      8,
      (u, v) => {
        const z = dloZFront + u * (0.93 - dloZFront);
        const vSide = v * 0.275;
        return evaluateGt3CabinSurface(z, mapSideTheta(vSide));
      },
      false
    );
    cabinGroup.add(new THREE.Mesh(frontTriangleGeo, solidBackFrameMat));

    // 4f. Crisp Gloss-Black Teardrop Window Trim Surround Gasket (exact signature 911 black DLO border!)
    const trimPts = [];
    const steps = 34;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const z = dloZRear + u * (dloZFront - dloZRear);
      const { vTop } = evalTeardropDLO(u);
      const p = evaluateGt3CabinSurface(z, mapSideTheta(vTop));
      p.x += side * 0.004;
      trimPts.push(p);
    }
    for (let i = steps - 1; i >= 0; i--) {
      const u = i / steps;
      const z = dloZRear + u * (dloZFront - dloZRear);
      const { vBot } = evalTeardropDLO(u);
      const p = evaluateGt3CabinSurface(z, mapSideTheta(vBot));
      p.x += side * 0.004;
      trimPts.push(p);
    }
    const trimCurve = new THREE.CatmullRomCurve3(trimPts, true);
    cabinGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(trimCurve, 108, 0.011, 8, true),
        materials.glossBlack
      )
    );

    // 4g. Flat Flush Gloss-Black B-Pillar Sash Strip (authentic wide flat 992 GT3 RS sash separating door & quarter glass!)
    const bSashMat = materials.glossBlack.clone();
    bSashMat.side = THREE.DoubleSide;
    const bSashGeo = buildLoftGeometry(
      6,
      12,
      (u, v) => {
        const zFront = -0.21 - v * 0.055;
        const zBack = -0.28 - v * 0.055;
        const z = zBack + u * (zFront - zBack);
        const tLoc = Math.max(0, Math.min(1, (z - dloZRear) / (dloZFront - dloZRear)));
        const { vBot, vTop } = evalTeardropDLO(tLoc);
        const vSide = vBot + v * (vTop - vBot);
        const p = evaluateGt3CabinSurface(z, mapSideTheta(vSide));
        p.x += side * 0.003;
        return p;
      },
      false
    );
    cabinGroup.add(new THREE.Mesh(bSashGeo, bSashMat));
  });

  // Front & Rear Structural Roof Header Cross-Beams tying Left & Right Roof Rails solidly together (ZERO floating roof!)
  [
    { z: 0.31, r: 0.022, mat: materials.bodyPaint },
    { z: -0.82, r: 0.021, mat: materials.bodyPaint }
  ].forEach(({ z, r, mat }) => {
    const hPts = [];
    for (let i = 0; i <= 24; i++) {
      const v = i / 24;
      const theta = (0.272 + v * 0.456) * Math.PI;
      const p = evaluateGt3CabinSurface(z, theta);
      p.y -= 0.002;
      hPts.push(p);
    }
    const headerBeam = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 32, r, 10, false),
      mat
    );
    headerBeam.castShadow = true;
    cabinGroup.add(headerBeam);
  });

  // 5. Solid Double-Walled Weissach Exposed Carbon Roof Panel + Inner Race-Tex Headliner (NEVER see-through or floating!)
  const roofMesh = new THREE.Group();
  roofMesh.name = 'WeissachCarbonRoof';

  // Outer 2x2 Gloss Carbon Roof Skin seated flush into both painted roof rails & header beams (zero floating!)
  const roofOuterGeo = buildLoftGeometry(
    30,
    26,
    (u, v) => {
      const z = -0.83 + u * (0.32 - -0.83);
      const theta = (0.268 + v * 0.464) * Math.PI;
      const p = evaluateGt3CabinSurface(z, theta);
      p.y -= 0.002;
      return p;
    },
    false
  );
  const carbonRoofMat = materials.carbonGloss.clone();
  carbonRoofMat.side = THREE.DoubleSide;
  const roofOuter = new THREE.Mesh(roofOuterGeo, carbonRoofMat);
  roofOuter.castShadow = true;
  roofOuter.receiveShadow = true;
  roofMesh.add(roofOuter);

  // Solid Inner Race-Tex / Alcantara Headliner backing the underside of the roof so it looks 100% solid from below!
  const headlinerGeo = buildLoftGeometry(
    24,
    22,
    (u, v) => {
      const z = -0.82 + u * (0.31 - -0.82);
      const theta = (0.272 + v * 0.456) * Math.PI;
      const p = evaluateGt3CabinSurface(z, theta);
      p.y -= 0.014;
      return p;
    },
    false
  );
  const headlinerMat = materials.alcantara.clone();
  headlinerMat.side = THREE.DoubleSide;
  const headliner = new THREE.Mesh(headlinerGeo, headlinerMat);
  roofMesh.add(headliner);

  // Slim folded Alcantara sun visors tucked cleanly behind the lowered front windshield header beam
  [-0.26, 0.26].forEach((vx) => {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.016, 0.085),
      materials.alcantara
    );
    visor.position.set(vx, 1.015, 0.26);
    visor.rotation.x = 0.24;
    roofMesh.add(visor);
  });

  bodyGroup.add(roofMesh);

  // 6. Solid Dark Inner Wheel-Well Liners (auto-hidden when Exploded View activates so suspension & Flat-6 shine!)
  const underbody = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.05, 3.84),
    materials.matteBlack
  );
  underbody.position.set(0, 0.138, 0.07);
  underbody.castShadow = true;
  lightBlockersGroup.add(underbody);

  const rearBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.36, 0.12),
    materials.matteBlack
  );
  rearBulkhead.position.set(0, 0.41, -1.82);
  lightBlockersGroup.add(rearBulkhead);

  // Closed-back dark matte wheel well arch liners centered on smaller axles & tucked strictly inside outer fender skin
  const archPositions = [
    { x: 0.67, y: CAR_SPECS.frontWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.frontAxleZ, r: 0.328, w: 0.31 },
    { x: -0.67, y: CAR_SPECS.frontWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.frontAxleZ, r: 0.328, w: 0.31 },
    { x: 0.69, y: CAR_SPECS.rearWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.rearAxleZ, r: 0.348, w: 0.36 },
    { x: -0.69, y: CAR_SPECS.rearWheelRadius - CAR_SPECS.bodyLiftY, z: CAR_SPECS.rearAxleZ, r: 0.348, w: 0.36 }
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

    const innerWall = new THREE.Mesh(
      new THREE.CircleGeometry(ap.r, 28),
      wellMat
    );
    innerWall.rotation.y = Math.PI / 2;
    innerWall.position.set(Math.sign(ap.x) * (Math.abs(ap.x) - ap.w * 0.48), ap.y / CAR_SPECS.heightScale, ap.z);
    innerWall.scale.set(1 / CAR_SPECS.lengthScale, 1 / CAR_SPECS.heightScale, 1);
    lightBlockersGroup.add(innerWall);
  });

  // 7. Realistic 992 Doors (panel shut-lines, window beltline weatherstrips, A-pillar gussets & contoured flush handles!)
  mainShellGroup.add(
    buildRealistic992Doors(materials, {
      isCabriolet: false,
      handleMat: materials.glossBlack
    })
  );

  // Contoured recessed carbon rear decklid grille panel conforming cleanly to body surface
  const deckRecessGeo = buildLoftGeometry(
    14,
    12,
    (u, v) => {
      const z = -1.96 + u * 0.42;
      const halfSpan = (0.20 + 0.04 * u) * Math.PI;
      const theta = Math.PI * 0.5 - halfSpan + v * (halfSpan * 2);
      const p = evaluateBodySurface(z, theta);
      p.y += 0.004;
      return p;
    },
    false
  );
  const deckRecess = new THREE.Mesh(deckRecessGeo, materials.matteBlack);
  deckGrilleGroup.add(deckRecess);

  for (let s = 0; s < 7; s++) {
    const zPos = -1.59 - s * 0.052;
    const slatGeo = buildLoftGeometry(
      2,
      10,
      (u, v) => {
        const z = zPos - 0.01 + u * 0.02;
        const halfSpan = (0.19 - s * 0.005) * Math.PI;
        const theta = Math.PI * 0.5 - halfSpan + v * (halfSpan * 2);
        const p = evaluateBodySurface(z, theta);
        p.y += 0.009;
        return p;
      },
      false
    );
    const slatMesh = new THREE.Mesh(slatGeo, materials.carbonGloss);
    deckGrilleGroup.add(slatMesh);
  }

  return {
    group: bodyGroup,
    parts: {
      mainShellGroup,
      hoodCarbonMesh,
      cabinGroup,
      roofMesh,
      deckGrilleGroup,
      lightBlockersGroup
    }
  };
}
