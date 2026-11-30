import * as THREE from 'three';
import { CAR_SPECS } from './bodyGeometry.js';
import { createDecalTexture, createTireSidewallTextures } from './materials.js';

/**
 * Generates an authentic mini full-color Porsche crest center-lock cap texture for the 2025 GTS wheels.
 */
function createCenterCrestTexture() {
  const size = 128;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#12141a';
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  // Metallic outer collar
  ctx.strokeStyle = '#9aa3b0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(half, half, half - 8, 0, Math.PI * 2);
  ctx.stroke();

  // Iconic gold Porsche shield silhouette
  ctx.fillStyle = '#d4a62a';
  ctx.beginPath();
  ctx.moveTo(half - 24, half - 26);
  ctx.lineTo(half + 24, half - 26);
  ctx.lineTo(half + 22, half + 6);
  ctx.quadraticCurveTo(half, half + 32, half, half + 32);
  ctx.quadraticCurveTo(half, half + 32, half - 22, half + 6);
  ctx.closePath();
  ctx.fill();

  // Red & black heraldic quarters inside shield
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(half - 18, half - 18, 16, 16);
  ctx.fillRect(half + 2, half + 2, 16, 14);
  ctx.fillStyle = '#111317';
  ctx.fillRect(half + 2, half - 18, 16, 16);
  ctx.fillRect(half - 18, half + 2, 16, 14);

  // Center gold Stuttgart prancing crest dot
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.arc(half, half, 7, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a single high-detail Porsche forged center-lock wheel + tire + brake assembly.
 * Supports style: 'gt3rs' (5 Y-spoke magnesium) and 'gts2025' (slender open 10-spoke 992.2 GTS spider wheel!).
 */
function createSingleWheel({
  radius,
  width,
  isFront,
  side,
  materials,
  sidewallMat,
  style = 'gt3rs',
  caliperTextColor = '#101216',
  crestMat = null
}) {
  const isGts2025 = style === 'gts2025';
  const wheelRoot = new THREE.Group();

  // Outer wheel + tire assembly (explodes furthest laterally!)
  const rimTireGroup = new THREE.Group();
  wheelRoot.add(rimTireGroup);

  // Inner brake rotor + caliper assembly (explodes half-way laterally to expose wishbones & coilovers!)
  const brakeGroup = new THREE.Group();
  wheelRoot.add(brakeGroup);

  const rimRadius = radius * (isGts2025 ? 0.768 : 0.735); // Crisp ultra-low-profile 20"/21" GTS alloy fitment!
  const halfW = width * 0.5;

  // 1. Michelin Pilot Sport Cup 2 R semi-slick tire profile via LatheGeometry
  const tirePts = [
    new THREE.Vector2(rimRadius - 0.008, -halfW * 0.88),
    new THREE.Vector2(rimRadius + 0.015, -halfW * 0.96),
    new THREE.Vector2(radius - 0.025, -halfW * 1.0),
    new THREE.Vector2(radius - 0.004, -halfW * 0.90),
    new THREE.Vector2(radius + 0.002, -halfW * 0.45),
    new THREE.Vector2(radius + 0.004, 0),
    new THREE.Vector2(radius + 0.002, halfW * 0.45),
    new THREE.Vector2(radius - 0.004, halfW * 0.90),
    new THREE.Vector2(radius - 0.025, halfW * 1.0),
    new THREE.Vector2(rimRadius + 0.015, halfW * 0.96),
    new THREE.Vector2(rimRadius - 0.008, halfW * 0.88)
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 56);
  tireGeo.rotateZ(-Math.PI / 2); // Align rotational axis to X
  const tireMesh = new THREE.Mesh(tireGeo, materials.tireRubber);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  rimTireGroup.add(tireMesh);

  // High-res embossed Michelin Pilot Sport Cup 2 R sidewall branding ring flush on outer tire face!
  const sidewallGeo = new THREE.RingGeometry(rimRadius + 0.008, radius - 0.022, 56);
  // Map planar UVs 0..1 centered on ring so radial sidewall texture aligns concentrically!
  const swPos = sidewallGeo.attributes.position;
  const swUv = sidewallGeo.attributes.uv;
  const outerR = radius - 0.022;
  for (let i = 0; i < swPos.count; i++) {
    const px = swPos.getX(i);
    const py = swPos.getY(i);
    swUv.setXY(i, 0.5 + (px / (outerR * 2)), 0.5 + (py / (outerR * 2)));
  }
  const sidewallMesh = new THREE.Mesh(sidewallGeo, sidewallMat);
  sidewallMesh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  sidewallMesh.position.x = side * (halfW * 0.992);
  rimTireGroup.add(sidewallMesh);

  // 2. Forged wheel outer barrel & lip (Pyro Red outer face, anodized dark inner barrel)
  const barrelPts = [
    new THREE.Vector2(rimRadius - 0.022, -halfW * 0.85),
    new THREE.Vector2(rimRadius - 0.002, -halfW * 0.88),
    new THREE.Vector2(rimRadius + 0.003, -halfW * 0.82),
    new THREE.Vector2(rimRadius - 0.012, -halfW * 0.72),
    new THREE.Vector2(rimRadius - 0.016, halfW * 0.72),
    new THREE.Vector2(rimRadius + 0.004, halfW * 0.84),
    new THREE.Vector2(rimRadius - 0.002, halfW * 0.90),
    new THREE.Vector2(rimRadius - 0.020, halfW * 0.86)
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 48);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, materials.pyroRedWheel);
  barrelMesh.castShadow = true;
  rimTireGroup.add(barrelMesh);

  // Inner dark barrel backing to prevent see-through gaps
  const innerBarrelGeo = new THREE.CylinderGeometry(
    rimRadius - 0.019,
    rimRadius - 0.019,
    width * 0.82,
    40,
    1,
    true
  );
  innerBarrelGeo.rotateZ(Math.PI / 2);
  const innerBarrelMat = materials.anodizedBlack.clone();
  innerBarrelMat.side = THREE.DoubleSide;
  const innerBarrel = new THREE.Mesh(innerBarrelGeo, innerBarrelMat);
  rimTireGroup.add(innerBarrel);

  // 3. Seamless Forged Motorsport Spoke Face (GT3 RS 5x Y-split vs 2025 992.2 GTS Slender Open 10-Spoke Spider!)
  const faceX = side * (halfW * 0.68);
  const hubX = side * (halfW * 0.46);
  const hubRadius = rimRadius * (isGts2025 ? 0.235 : 0.255);

  const rInner = hubRadius * 0.76;
  const rSplit = rimRadius * (isGts2025 ? 0.34 : 0.48);
  const rOuter = rimRadius - 0.005;

  const ySpokeShape = new THREE.Shape();
  const stemHalfW = isGts2025 ? 0.0085 : 0.0115;
  const armHalfW = isGts2025 ? 0.0058 : 0.0085;
  const splitAngle = isGts2025 ? 0.285 : 0.235;

  const sinS = Math.sin(splitAngle);
  const cosS = Math.cos(splitAngle);
  const rOutCenterX = sinS * rOuter;
  const rOutCenterY = cosS * rOuter;
  const rOutRightX = rOutCenterX + cosS * armHalfW;
  const rOutRightY = rOutCenterY - sinS * armHalfW;
  const rOutLeftX = rOutCenterX - cosS * armHalfW;
  const rOutLeftY = rOutCenterY + sinS * armHalfW;
  const crotchY = rSplit + (isGts2025 ? 0.018 : 0.024);

  ySpokeShape.moveTo(-stemHalfW, rInner);
  ySpokeShape.lineTo(stemHalfW, rInner);
  ySpokeShape.lineTo(stemHalfW * 0.90, rSplit);
  ySpokeShape.lineTo(rOutRightX, rOutRightY);
  ySpokeShape.lineTo(rOutLeftX, rOutLeftY);
  ySpokeShape.lineTo(0, crotchY);
  ySpokeShape.lineTo(-rOutLeftX, rOutLeftY);
  ySpokeShape.lineTo(-rOutRightX, rOutRightY);
  ySpokeShape.lineTo(-stemHalfW * 0.90, rSplit);
  ySpokeShape.closePath();

  const spokeGeo = new THREE.ExtrudeGeometry(ySpokeShape, {
    depth: isGts2025 ? 0.015 : 0.018,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0025,
    bevelSegments: 2
  });
  spokeGeo.center();
  const midY = (rInner + rOuter) * 0.5;
  spokeGeo.translate(0, midY, 0);
  spokeGeo.rotateY(Math.PI / 2);

  const posAttr = spokeGeo.attributes.position;
  for (let k = 0; k < posAttr.count; k++) {
    const py = posAttr.getY(k);
    const pz = posAttr.getZ(k);
    const r = Math.sqrt(py * py + pz * pz);
    const dishT = Math.min(1, r / rimRadius);
    const dishOffset = side * ((isGts2025 ? 0.048 : 0.044) * (dishT * dishT - 1));
    posAttr.setX(k, posAttr.getX(k) + dishOffset);
  }
  spokeGeo.computeVertexNormals();

  const spokeCount = isGts2025 ? 5 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const spokeMesh = new THREE.Mesh(spokeGeo, materials.pyroRedWheel);
    spokeMesh.position.x = faceX;
    spokeMesh.rotation.x = (i / spokeCount) * Math.PI * 2 + Math.PI / 5;
    spokeMesh.castShadow = true;
    rimTireGroup.add(spokeMesh);

    // Subtle 2025 992.2 GTS secondary slender spider spoke bridging between main Y-pairs!
    if (isGts2025) {
      const subSpoke = new THREE.Mesh(spokeGeo, materials.pyroRedWheel);
      subSpoke.position.x = faceX - side * 0.004;
      subSpoke.rotation.x = (i / spokeCount) * Math.PI * 2;
      subSpoke.scale.set(0.85, 0.98, 0.72);
      subSpoke.castShadow = true;
      rimTireGroup.add(subSpoke);
    }
  }

  // 4. Forged Center-Lock Hub Assembly (anodized black hex lock nut + machined collar + red ring)
  const hubCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius * 1.05, hubRadius * 1.15, 0.055, 24),
    materials.pyroRedWheel
  );
  hubCyl.rotation.z = Math.PI / 2;
  hubCyl.position.x = hubX - side * 0.01;
  rimTireGroup.add(hubCyl);

  const lockCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius * 0.72, hubRadius * 0.78, 0.036, 24),
    materials.machinedAluminum
  );
  lockCollar.rotation.z = Math.PI / 2;
  lockCollar.position.x = hubX + side * 0.02;
  rimTireGroup.add(lockCollar);

  const lockNut = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius * 0.56, hubRadius * 0.60, 0.044, 6),
    materials.anodizedBlack
  );
  lockNut.rotation.z = Math.PI / 2;
  lockNut.position.x = hubX + side * 0.028;
  rimTireGroup.add(lockNut);

  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius * 0.34, hubRadius * 0.34, 0.048, 20),
    materials.anodizedBlack
  );
  centerCap.rotation.z = Math.PI / 2;
  centerCap.position.x = hubX + side * 0.03;
  rimTireGroup.add(centerCap);

  // Full-color Porsche Crest medallion flush on 2025 GTS center-lock cap!
  if (isGts2025 && crestMat) {
    const crestDisc = new THREE.Mesh(new THREE.CircleGeometry(hubRadius * 0.33, 20), crestMat);
    crestDisc.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    crestDisc.position.x = hubX + side * 0.055;
    rimTireGroup.add(crestDisc);
  }

  // 5. Cross-Drilled Brake Rotor scaled cleanly inside the forged rim barrel
  const rotorRadius = radius * (isGts2025 ? 0.625 : 0.59);
  const rotorX = side * (halfW * 0.12);
  const rotorGeo = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.028, 48);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMesh = new THREE.Mesh(rotorGeo, materials.brakeRotor);
  rotorMesh.position.x = rotorX;
  brakeGroup.add(rotorMesh);

  // 6. Porsche 6-Piston Front / 4-Piston Rear Monobloc Brake Caliper
  const caliperRadius = rotorRadius + 0.012;
  const caliperAngle = isFront ? Math.PI : 0;
  const arcSpan = isFront ? 1.18 : 0.96;

  const calShape = new THREE.Shape();
  const rIn = rotorRadius - 0.052;
  const rOut = caliperRadius + 0.022;
  const a0 = caliperAngle - arcSpan * 0.5;
  const a1 = caliperAngle + arcSpan * 0.5;
  calShape.absarc(0, 0, rOut, a0, a1, false);
  calShape.absarc(0, 0, rIn, a1, a0, true);
  calShape.closePath();

  const calGeo = new THREE.ExtrudeGeometry(calShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3
  });
  calGeo.center();
  calGeo.rotateY(Math.PI / 2);

  const caliperMesh = new THREE.Mesh(calGeo, materials.brakeCaliper);
  const calCenterR = (rIn + rOut) * 0.5;
  caliperMesh.position.set(
    rotorX + side * 0.012,
    0,
    Math.cos(caliperAngle) * calCenterR * 0.88
  );
  caliperMesh.castShadow = true;
  brakeGroup.add(caliperMesh);

  // Crisp "PORSCHE" lettering plate on outer caliper face (black on yellow PCCB, white on Guards Red GTS!)
  const porscheTex = createDecalTexture('PORSCHE', caliperTextColor, 'transparent', 68);
  const calLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.115, 0.028),
    new THREE.MeshStandardMaterial({
      map: porscheTex,
      transparent: true,
      roughness: 0.35,
      depthWrite: false
    })
  );
  calLabel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  calLabel.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  calLabel.position.set(
    rotorX + side * 0.058,
    0,
    Math.cos(caliperAngle) * calCenterR * 0.90
  );
  brakeGroup.add(calLabel);

  return { root: wheelRoot, rimTireGroup, brakeGroup };
}

/**
 * Builds all four 992 Porsche wheels and exposes separable rim+tire & brake groups for Exploded View.
 */
export function buildPorscheWheels(materials, options = {}) {
  const {
    style = 'gt3rs',
    radiusScale = 1.0,
    caliperTextColor = '#101216',
    frontTireSpec = '275/35 ZR 20',
    rearTireSpec = '335/30 ZR 21'
  } = options;

  const wheelsGroup = new THREE.Group();
  wheelsGroup.name = 'PorscheWheels';
  const corners = [];

  const frontSidewallTex = createTireSidewallTextures(frontTireSpec);
  const rearSidewallTex = createTireSidewallTextures(rearTireSpec);
  const crestMat =
    style === 'gts2025'
      ? new THREE.MeshStandardMaterial({
          map: createCenterCrestTexture(),
          roughness: 0.32,
          metalness: 0.35
        })
      : null;

  const frontSidewallMat = new THREE.MeshStandardMaterial({
    map: frontSidewallTex.map,
    normalMap: frontSidewallTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.82,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const rearSidewallMat = new THREE.MeshStandardMaterial({
    map: rearSidewallTex.map,
    normalMap: rearSidewallTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.82,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });

  const fRadius = CAR_SPECS.frontWheelRadius * radiusScale;
  const rRadius = CAR_SPECS.rearWheelRadius * radiusScale;
  const frontZ = CAR_SPECS.frontAxleZ * CAR_SPECS.lengthScale;
  const rearZ = CAR_SPECS.rearAxleZ * CAR_SPECS.lengthScale;

  const specs = [
    {
      name: 'FL',
      x: -CAR_SPECS.frontTrackHalf,
      y: fRadius,
      z: frontZ,
      radius: fRadius,
      width: CAR_SPECS.frontWheelWidth,
      isFront: true,
      side: -1
    },
    {
      name: 'FR',
      x: CAR_SPECS.frontTrackHalf,
      y: fRadius,
      z: frontZ,
      radius: fRadius,
      width: CAR_SPECS.frontWheelWidth,
      isFront: true,
      side: 1
    },
    {
      name: 'RL',
      x: -CAR_SPECS.rearTrackHalf,
      y: rRadius,
      z: rearZ,
      radius: rRadius,
      width: CAR_SPECS.rearWheelWidth,
      isFront: false,
      side: -1
    },
    {
      name: 'RR',
      x: CAR_SPECS.rearTrackHalf,
      y: rRadius,
      z: rearZ,
      radius: rRadius,
      width: CAR_SPECS.rearWheelWidth,
      isFront: false,
      side: 1
    }
  ];

  specs.forEach((s) => {
    const { root, rimTireGroup, brakeGroup } = createSingleWheel({
      radius: s.radius,
      width: s.width,
      isFront: s.isFront,
      side: s.side,
      materials,
      sidewallMat: s.isFront ? frontSidewallMat : rearSidewallMat,
      style,
      caliperTextColor,
      crestMat
    });
    root.position.set(s.x, s.y, s.z);
    root.rotation.z = s.side * (s.isFront ? 0.024 : 0.03);
    wheelsGroup.add(root);
    corners.push({ side: s.side, isFront: s.isFront, rimTireGroup, brakeGroup });
  });

  return { group: wheelsGroup, corners };
}
