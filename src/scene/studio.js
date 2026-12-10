import * as THREE from 'three';

export const STUDIO_CEILING_HEIGHT = 8.2;

/**
 * Creates a procedural micro-roughness & subtle concrete grain texture for the showroom floor.
 */
function createShowroomFloorTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#111318';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);

  // Deterministic subtle epoxy/polished concrete variation
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 8;
    const shade = 14 + Math.floor(rand() * 14);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.14)`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const rVal = 45 + Math.floor(rand() * 75);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.16)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r * 1.4, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle architectural expansion joint grid lines
  cCtx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(1, 1, size - 2, size - 2);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);
  roughnessMap.anisotropy = 16;

  return { map, roughnessMap };
}

/**
 * Generates a realistic soft ambient occlusion contact shadow plane beneath the GT3 RS chassis and tires.
 */
function createContactShadowTexture() {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // Soft wide underbody occlusion shadow
  const bodyGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.48);
  bodyGrad.addColorStop(0, 'rgba(0, 0, 0, 0.90)');
  bodyGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.72)');
  bodyGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0.22)');
  bodyGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.save();
  ctx.scale(1, 1.85);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, (h * 0.5) / 1.85, w * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Deep dark contact patches directly under each of the 4 tires
  const tireSpots = [
    [w * 0.21, h * 0.26],
    [w * 0.79, h * 0.26],
    [w * 0.20, h * 0.73],
    [w * 0.80, h * 0.73]
  ];
  tireSpots.forEach(([tx, ty]) => {
    const tGrad = ctx.createRadialGradient(tx, ty, 6, tx, ty, 58);
    tGrad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
    tGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.65)');
    tGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.ellipse(tx, ty, 44, 72, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an HDR-intensity procedural automotive studio PMREM environment map.
 * Crisp elongated softbox strips produce realistic clearcoat liquid-reflection ribbons across the 911 body.
 */
function buildStudioEnvironmentMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#07090d');

  const addPanel = (color, intensity, size, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity)
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Primary overhead longitudinal studio softbox strips (balanced HDR for silky reflections without clipping)
  addPanel('#f4f8ff', 2.8, [2.4, 13.0], [0, 7.6, 0], [Math.PI / 2, 0, 0]);
  addPanel('#dcebff', 2.1, [1.5, 11.5], [4.8, 6.2, 0.4], [Math.PI / 2, 0.45, 0]);
  addPanel('#fff1e2', 1.9, [1.5, 11.5], [-4.8, 6.2, -0.4], [Math.PI / 2, -0.45, 0]);

  // Sculpting side rim-light strips wrapping the widebody haunches & doors
  addPanel('#e6f1ff', 1.8, [12.0, 1.2], [9.5, 2.3, 0], [0, -Math.PI / 2, 0]);
  addPanel('#ffe7d1', 1.5, [12.0, 1.1], [-9.5, 2.1, 0], [0, Math.PI / 2, 0]);

  // Front nose key softbox + rear rim kicker (helps reveal the carbon swan-neck wing!)
  addPanel('#f5f9ff', 1.9, [6.5, 2.2], [0, 3.4, 9.5], [0.22, Math.PI, 0]);
  addPanel('#e6f0ff', 2.2, [7.5, 2.4], [0, 3.6, -9.2], [-0.25, 0, 0]);

  // Subtle ambient horizon ring & dark floor bounce so shadows retain metallic richness
  const bounceFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshBasicMaterial({ color: '#14171f' })
  );
  bounceFloor.rotation.x = -Math.PI / 2;
  bounceFloor.position.y = -0.2;
  envScene.add(bounceFloor);

  const envRT = pmrem.fromScene(envScene, 0.025);
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Builds the complete UE5-style automotive photography cyclorama studio, lighting rig, and floor.
 */
export function buildUE5Studio(scene, renderer) {
  scene.background = new THREE.Color('#07080c');
  scene.fog = new THREE.FogExp2('#07080c', 0.036);

  // 1. Bake crisp studio softbox environment reflections
  scene.environment = buildStudioEnvironmentMap(renderer);

  const studioGroup = new THREE.Group();
  studioGroup.name = 'UE5Studio';

  // 2. Polished Dark Showroom Floor
  const floorTex = createShowroomFloorTextures();
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    roughnessMap: floorTex.roughnessMap,
    color: new THREE.Color('#181b22'),
    metalness: 0.32,
    roughness: 0.28,
    envMapIntensity: 1.2
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(32, 72), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  studioGroup.add(floor);

  // Subtle brushed-steel showroom turntable trim ring surrounding the Porsche
  const ringMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d323c'),
    metalness: 0.85,
    roughness: 0.28,
    envMapIntensity: 1.2
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(3.05, 3.10, 96), ringMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.002;
  studioGroup.add(outerRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f0c200'),
    transparent: true,
    opacity: 0.45
  });
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.96, 2.975, 96),
    innerRingMat
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.0025;
  studioGroup.add(innerRing);

  // 3. Soft Grounding Contact Shadow directly beneath the GT3 RS
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 5.15), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.003, 0.02);
  studioGroup.add(contactShadow);

  // 4. Physical Overhead Studio Softbox Light Rig (visible in reflections & dramatic low angles)
  const rigFrameMat = new THREE.MeshStandardMaterial({
    color: '#0e1015',
    metalness: 0.65,
    roughness: 0.45
  });
  const softboxEmissiveMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#eef5ff'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    toneMapped: false
  });

  const lightBarConfigs = [
    // Elevated overhead ceiling softbox at STUDIO_CEILING_HEIGHT (8.2m)
    { pos: [0, STUDIO_CEILING_HEIGHT, 0], size: [1.35, 6.2], rotZ: 0 },
    { pos: [3.35, 5.2, 0.2], size: [0.58, 5.2], rotZ: 0.44 },
    { pos: [-3.35, 5.2, 0.2], size: [0.58, 5.2], rotZ: -0.44 }
  ];
  lightBarConfigs.forEach((cfg) => {
    const barGroup = new THREE.Group();
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.size[0] + 0.08, 0.07, cfg.size[1] + 0.08),
      rigFrameMat
    );
    barGroup.add(housing);

    const diffuser = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.size[0], cfg.size[1]),
      softboxEmissiveMat
    );
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.y = -0.038;
    barGroup.add(diffuser);

    barGroup.position.set(...cfg.pos);
    barGroup.rotation.z = cfg.rotZ;
    studioGroup.add(barGroup);
  });

  // 5. Distant Architectural Studio Backdrop Columns (subtle spatial depth cues)
  const colMat = new THREE.MeshStandardMaterial({
    color: '#0e1117',
    metalness: 0.3,
    roughness: 0.72
  });
  const stripMat = new THREE.MeshStandardMaterial({
    color: '#d8e6ff',
    emissive: new THREE.Color('#8ab4ff'),
    emissiveIntensity: 1.15,
    toneMapped: false
  });

  const numCols = 12;
  const colRadius = 15.5;
  for (let i = 0; i < numCols; i++) {
    const angle = (i / numCols) * Math.PI * 2 + 0.14;
    const cx = Math.cos(angle) * colRadius;
    const cz = Math.sin(angle) * colRadius;

    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), colMat);
    col.position.set(cx, 3.75, cz);
    col.lookAt(0, 3.75, 0);
    studioGroup.add(col);

    // Subtle vertical architectural LED accent line on every second pillar
    if (i % 2 === 0) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 4.6, 0.02), stripMat);
      strip.position.set(cx * 0.982, 2.5, cz * 0.982);
      strip.lookAt(0, 2.5, 0);
      studioGroup.add(strip);
    }
  }

  scene.add(studioGroup);

  // 6. Real-Time Direct & Rim Lighting Rig with Soft Shadows
  const hemi = new THREE.HemisphereLight('#c4d8f2', '#101218', 0.35);
  scene.add(hemi);

  // Overhead Key SpotLight casting crisp soft shadows onto the showroom floor
  const keySpot = new THREE.SpotLight('#f6f9ff', 22, 24, Math.PI * 0.36, 0.72, 1.4);
  keySpot.position.set(2.8, 6.4, 3.6);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(2048, 2048);
  keySpot.shadow.camera.near = 1.5;
  keySpot.shadow.camera.far = 16;
  keySpot.shadow.bias = -0.0003;
  keySpot.shadow.normalBias = 0.015;
  scene.add(keySpot);

  // Sculpting Front-Left Warm Fill Light
  const fillLight = new THREE.DirectionalLight('#ffead6', 0.75);
  fillLight.position.set(-5.5, 3.2, 4.2);
  scene.add(fillLight);

  // Dramatic Rear Rim SpotLight accentuating the swan-neck carbon wing & wide rear haunches
  const rimSpot = new THREE.SpotLight('#dcecff', 20, 22, Math.PI * 0.4, 0.75, 1.35);
  rimSpot.position.set(-2.6, 4.8, -5.8);
  scene.add(rimSpot);

  // Subtle low red ambient bounce behind the 992 lightbar
  const tailGlow = new THREE.PointLight('#ff1826', 0.38, 2.2, 2.0);
  tailGlow.position.set(0, 0.76, -2.55);
  scene.add(tailGlow);

  return { studioGroup, keySpot, rimSpot, innerRingMat };
}
