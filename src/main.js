import * as THREE from 'three';
import { createCarMaterials } from './car/materials.js';
import { buildPorscheBody, CAR_SPECS } from './car/bodyGeometry.js';
import { buildPorscheWheels } from './car/wheels.js';
import { buildPorscheAeroAndDetails } from './car/aero.js';
import { buildPorscheInternals } from './car/internals.js';
import { createExplodeController } from './car/explodeController.js';
import { createCarrera4GtsCabriolet } from './car/carrera4GtsCabriolet.js';
import { buildUE5Studio } from './scene/studio.js';
import { createPostProcessing } from './scene/postprocessing.js';
import { createCameraRig } from './scene/cameras.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function buildGt3RsCar() {
  const materials = createCarMaterials();
  const root = new THREE.Group();
  root.name = 'Porsche911GT3RS';

  const body = buildPorscheBody(materials);
  const wheels = buildPorscheWheels(materials);
  const aero = buildPorscheAeroAndDetails(materials);
  const internals = buildPorscheInternals(materials);

  body.group.position.y = CAR_SPECS.bodyLiftY;
  aero.group.position.y = CAR_SPECS.bodyLiftY;
  internals.parts.frameGroup.position.y = CAR_SPECS.bodyLiftY;
  internals.parts.pdkGroup.position.y = CAR_SPECS.bodyLiftY;
  internals.parts.radiatorGroup.position.y += CAR_SPECS.bodyLiftY;
  internals.parts.engineRoot.position.y += CAR_SPECS.bodyLiftY;

  // Apply exact reference L/H ratio (3.4183) while keeping wheels 100% circular!
  body.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);
  aero.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);
  internals.group.scale.set(1, CAR_SPECS.heightScale, CAR_SPECS.lengthScale);

  root.add(body.group, wheels.group, aero.group, internals.group);

  const explodeCtrl = createExplodeController({
    bodyParts: body.parts,
    wheelCorners: wheels.corners,
    aeroParts: aero.parts,
    internalParts: internals.parts
  });

  return { root, explodeCtrl };
}

const SHOWROOM_CATALOG = [
  {
    id: 'gt3rs',
    title: '911 GT3 RS',
    badge: '992 WEISSACH',
    specs: ['4.0L FLAT-6 NA', '525 PS', '9,000 RPM', '860 KG DOWNFORCE'],
    theme: {
      accent: '#eab700',
      rgb: '234, 183, 0',
      text: '#ffd84a',
      contrast: '#101216',
      glow: 'rgba(234, 183, 0, 0.36)',
      ringHex: '#f0c200'
    }
  },
  {
    id: 'carrera4gts',
    title: '911 CARRERA 4 GTS',
    badge: '992.2 CABRIOLET',
    specs: ['3.6L FLAT-6 T-HYBRID', '541 PS', 'AWD', '2025 OPEN TOP'],
    theme: {
      accent: '#1a8cff',
      rgb: '26, 140, 255',
      text: '#66b8ff',
      contrast: '#ffffff',
      glow: 'rgba(26, 140, 255, 0.38)',
      ringHex: '#1a8cff'
    }
  }
];

function init() {
  const canvas = document.getElementById('viewport');
  if (!canvas) return;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // 1. High-precision WebGL2 Renderer with ACES Filmic Tone Mapping
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // 2. Scene & Perspective Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    36,
    window.innerWidth / window.innerHeight,
    0.08,
    95
  );

  // 3. UE5 Studio Environment, Lighting Rig & Floor
  const studio = buildUE5Studio(scene, renderer);

  // 4. Build Both Showcase Cars (Racing Yellow 911 GT3 RS + Shark Blue 911 Carrera 4 GTS Cabriolet!)
  const cars = [
    { ...SHOWROOM_CATALOG[0], ...buildGt3RsCar() },
    { ...SHOWROOM_CATALOG[1], ...createCarrera4GtsCabriolet() }
  ];

  const SLIDE_OFFSET = 9.5;
  cars.forEach((car, idx) => {
    car.root.position.x = idx === 0 ? 0 : SLIDE_OFFSET;
    car.root.visible = idx === 0;
    scene.add(car.root);
  });

  let activeIndex = 0;
  let targetRingColor = new THREE.Color(cars[0].theme.ringHex);

  // Smooth horizontal showroom carousel slide transition state
  const carouselAnim = {
    active: false,
    elapsed: 0,
    duration: 0.78,
    outCar: null,
    inCar: null,
    direction: 1 // +1 = next (slide left), -1 = prev (slide right)
  };

  // 5. UE5-inspired Post-Processing (HDR + UnrealBloomPass + OutputPass)
  const { composer, onResize } = createPostProcessing(renderer, scene, camera);

  // 6. Cinematic Camera Rig & UI Bindings
  const labelEl = document.getElementById('active-camera-label');
  const descEl = document.getElementById('active-camera-desc');
  const carTitleEl = document.getElementById('car-title');
  const carBadgeEl = document.getElementById('car-badge');
  const carSpecsEl = document.getElementById('car-specs');
  const carEyebrowEl = document.getElementById('car-eyebrow');
  const prevCarBtn = document.getElementById('btn-prev-car');
  const nextCarBtn = document.getElementById('btn-next-car');
  const presetButtons = Array.from(document.querySelectorAll('.preset-btn'));
  const autoRotateBtn = document.getElementById('btn-autorotate');
  const hudToggleBtn = document.getElementById('btn-hud-toggle');
  const restoreHudBtn = document.getElementById('btn-restore-hud');
  const explodeBtns = Array.from(document.querySelectorAll('.explode-btn'));
  const explodeSliders = Array.from(document.querySelectorAll('.explode-slider-input'));
  const explodePctLabels = Array.from(document.querySelectorAll('.explode-pct-label'));
  const fpsEl = document.getElementById('fps-counter');

  let autoRotate = true;
  let lastPreset = null;

  const getActiveCar = () => cars[activeIndex];

  const updatePresetUI = (preset) => {
    lastPreset = preset;
    const isGts = getActiveCar().id === 'carrera4gts';
    let label = preset.label;
    let desc = preset.description;

    if (isGts) {
      if (preset.id === 'aero') {
        label = 'CABRIOLET DECK';
        desc = 'Flush Z-fold black soft-top boot & slatted 992.2 Carrera rear grille';
      } else if (preset.id === 'wheel') {
        label = 'WHEEL DETAIL';
        desc = '2025 Satin Black 10-spoke center-lock rim, Porsche crest & Guards Red caliper';
      } else if (preset.id === 'top') {
        label = 'TOP-DOWN';
        desc = 'Open Cabriolet cockpit, Chalk White seats & flush Z-fold soft-top boot';
      } else if (preset.id === 'rear') {
        label = 'REAR LIGHTBAR';
        desc = '992 full-width LED signature & wide twin oval GTS sport exhaust';
      } else if (preset.id === 'engine') {
        label = '3.6L T-HYBRID FLAT-6';
        desc = 'AWD T-Hybrid boxer engine, intake plenums & sport exhaust';
      } else if (preset.id === 'exploded') {
        label = 'EXPLODED ARCHITECTURE';
        desc = 'Full 992 Carrera 4 GTS Cabriolet AWD chassis, T-Hybrid Flat-6 & PDK';
      }
    }

    if (labelEl) labelEl.textContent = label;
    if (descEl) descEl.textContent = desc;
    presetButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === preset.id);
    });
  };

  const cameraRig = createCameraRig(camera, canvas, updatePresetUI);
  cameraRig.setAutoRotate(autoRotate);
  if (autoRotateBtn) autoRotateBtn.classList.add('active');

  const updateExplodeButtons = (active) => {
    explodeBtns.forEach((btn) => {
      btn.classList.toggle('active', active);
      const lbl = btn.querySelector('.explode-btn-label');
      if (lbl) {
        const isMobileBtn = btn.id === 'btn-explode-mobile';
        lbl.textContent = active
          ? isMobileBtn
            ? 'Assemble'
            : 'Assemble Car'
          : isMobileBtn
            ? 'Explode'
            : 'Explode Internals';
      }
    });
  };

  const syncExplodeUI = (val) => {
    const pct = Math.round(val * 100);
    explodeSliders.forEach((slider) => {
      slider.value = String(pct);
    });
    explodePctLabels.forEach((el) => {
      el.textContent = `${pct}%`;
    });
    updateExplodeButtons(val > 0.5);
  };

  const applyCarThemeAndHUD = (car, idx) => {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--accent', car.theme.accent);
    rootStyle.setProperty('--accent-rgb', car.theme.rgb);
    rootStyle.setProperty('--accent-text', car.theme.text);
    rootStyle.setProperty('--accent-contrast', car.theme.contrast);
    rootStyle.setProperty('--accent-glow', car.theme.glow);

    targetRingColor = new THREE.Color(car.theme.ringHex);

    if (carTitleEl) carTitleEl.textContent = car.title;
    if (carBadgeEl) carBadgeEl.textContent = car.badge;
    if (carEyebrowEl) {
      carEyebrowEl.textContent = `PBR REAL-TIME VIEWPORT · ACES FILMIC · ${idx + 1} / ${cars.length}`;
    }
    if (carSpecsEl) {
      const nodes = [];
      car.specs.forEach((s, i) => {
        if (i > 0) {
          const sep = document.createElement('span');
          sep.className = 'sep';
          sep.textContent = '/';
          nodes.push(sep);
        }
        const item = document.createElement('span');
        item.textContent = s;
        nodes.push(item);
      });
      carSpecsEl.replaceChildren(...nodes);
    }

    syncExplodeUI(car.explodeCtrl.getValue());
    if (lastPreset) updatePresetUI(lastPreset);
  };

  const switchCar = (delta) => {
    const nextIdx = (activeIndex + delta + cars.length) % cars.length;
    if (nextIdx === activeIndex) return;

    // Finalize any in-flight transition cleanly
    if (carouselAnim.active && carouselAnim.outCar) {
      carouselAnim.outCar.root.visible = false;
      carouselAnim.outCar.root.position.x = SLIDE_OFFSET;
    }

    const outCar = cars[activeIndex];
    const inCar = cars[nextIdx];
    const dir = delta >= 0 ? 1 : -1;

    // Reassemble outgoing car cleanly if it was exploded
    if (outCar.explodeCtrl.isExploded()) {
      outCar.explodeCtrl.setTarget(0);
    }

    activeIndex = nextIdx;
    inCar.root.visible = true;
    inCar.root.position.x = dir * SLIDE_OFFSET;

    carouselAnim.active = true;
    carouselAnim.elapsed = 0;
    carouselAnim.outCar = outCar;
    carouselAnim.inCar = inCar;
    carouselAnim.direction = dir;

    applyCarThemeAndHUD(inCar, activeIndex);
  };

  if (prevCarBtn) prevCarBtn.addEventListener('click', () => switchCar(-1));
  if (nextCarBtn) nextCarBtn.addEventListener('click', () => switchCar(1));

  const setExplodedState = (shouldExplode, autoFrameCamera = true) => {
    const car = getActiveCar();
    car.explodeCtrl.setTarget(shouldExplode ? 1 : 0);
    updateExplodeButtons(shouldExplode);
    if (autoFrameCamera) {
      cameraRig.goToPreset(shouldExplode ? 'exploded' : 'hero');
    }
  };

  explodeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const car = getActiveCar();
      setExplodedState(!car.explodeCtrl.isExploded(), true);
    });
  });

  explodeSliders.forEach((slider) => {
    slider.addEventListener('input', (e) => {
      const raw = Number.parseFloat(e.target.value);
      if (!Number.isFinite(raw)) return;
      const val = Math.min(1, Math.max(0, raw / 100));
      const car = getActiveCar();
      car.explodeCtrl.setImmediate(val);
      syncExplodeUI(val);
    });
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const presetKey = btn.dataset.preset;
      const car = getActiveCar();
      if (presetKey === 'engine' && !car.explodeCtrl.isExploded()) {
        setExplodedState(true, false);
      }
      cameraRig.goToPreset(presetKey);
    });
  });

  const toggleAutoRotate = () => {
    autoRotate = !autoRotate;
    cameraRig.setAutoRotate(autoRotate);
    if (autoRotateBtn) autoRotateBtn.classList.toggle('active', autoRotate);
  };

  if (autoRotateBtn) autoRotateBtn.addEventListener('click', toggleAutoRotate);

  const toggleHud = () => {
    const hidden = document.body.classList.toggle('hud-hidden');
    if (restoreHudBtn) restoreHudBtn.classList.toggle('hidden', !hidden);
  };
  if (hudToggleBtn) hudToggleBtn.addEventListener('click', toggleHud);
  if (restoreHudBtn) restoreHudBtn.addEventListener('click', toggleHud);

  // Keyboard shortcuts: Left/Right switch car, 1-7 cameras, E explode, Space auto-orbit, H clean view, R reset
  const presetOrder = ['hero', 'aero', 'wheel', 'top', 'rear', 'front', 'engine'];
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'ArrowRight') {
      switchCar(1);
      return;
    }
    if (e.key === 'ArrowLeft') {
      switchCar(-1);
      return;
    }

    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= presetOrder.length) {
      const key = presetOrder[num - 1];
      const car = getActiveCar();
      if (key === 'engine' && !car.explodeCtrl.isExploded()) {
        setExplodedState(true, false);
      }
      cameraRig.goToPreset(key);
      return;
    }

    if (e.key === 'e' || e.key === 'E') {
      const car = getActiveCar();
      setExplodedState(!car.explodeCtrl.isExploded(), true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      toggleAutoRotate();
    } else if (e.key === 'h' || e.key === 'H') {
      toggleHud();
    } else if (e.key === 'r' || e.key === 'R') {
      setExplodedState(false, false);
      cameraRig.goToPreset('hero');
    }
  });

  // Debug / inspection hooks (development builds only)
  if (import.meta.env?.DEV) {
    window.__gt3rs = {
      goToPreset: (key, immediate = false) => cameraRig.goToPreset(key, immediate),
      switchCar,
      setExploded: (state, immediate = false) => {
        const car = getActiveCar();
        if (immediate) {
          car.explodeCtrl.setImmediate(state ? 1 : 0);
          syncExplodeUI(state ? 1 : 0);
        } else {
          setExplodedState(state, true);
        }
      },
      toggleAutoRotate
    };
  }

  // Prevent mobile browser pinch-to-zoom, double-tap zoom, and window overscroll push
  const preventGesture = (e) => e.preventDefault();
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });

  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.target === canvas) return;
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (!e.target?.closest?.('.preset-row, .explode-slider-input')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300 && !e.target?.closest?.('button, input')) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );

  // Resize & mobile viewport lock handling (ignore mobile URL-bar height jitter)
  const isCoarsePointer = () => window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  let lastViewportW = window.innerWidth;
  let lastViewportH = window.innerHeight;

  const handleResize = (force = false) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!force && isCoarsePointer() && w === lastViewportW && Math.abs(h - lastViewportH) < 160) {
      return;
    }
    lastViewportW = w;
    lastViewportH = h;
    camera.aspect = w / h;
    cameraRig.onAspectChange(camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    onResize(w, h);
    if (isCoarsePointer()) window.scrollTo(0, 0);
  };
  window.addEventListener('resize', () => handleResize(false));
  window.addEventListener('orientationchange', () => setTimeout(() => handleResize(true), 120));
  window.addEventListener('scroll', () => {
    if (isCoarsePointer() && (window.scrollX !== 0 || window.scrollY !== 0)) {
      window.scrollTo(0, 0);
    }
  });

  // Initialize HUD theme for first car
  applyCarThemeAndHUD(cars[0], 0);

  // 7. Render Loop + Carousel Slide + FPS Telemetry
  const clock = new THREE.Clock();
  let frameCount = 0;
  let fpsAccum = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    // Update active & outgoing car explosion animations
    cars.forEach((car, idx) => {
      car.explodeCtrl.update(dt, idx === activeIndex ? syncExplodeUI : null);
    });

    // Update smooth showroom car carousel glide
    if (carouselAnim.active) {
      carouselAnim.elapsed += dt;
      const rawT = Math.min(1, carouselAnim.elapsed / carouselAnim.duration);
      const t = easeInOutCubic(rawT);

      if (carouselAnim.outCar) {
        carouselAnim.outCar.root.position.x = -carouselAnim.direction * SLIDE_OFFSET * t;
      }
      if (carouselAnim.inCar) {
        carouselAnim.inCar.root.position.x = carouselAnim.direction * SLIDE_OFFSET * (1 - t);
      }

      if (rawT >= 1) {
        if (carouselAnim.outCar) {
          carouselAnim.outCar.root.visible = false;
        }
        if (carouselAnim.inCar) {
          carouselAnim.inCar.root.position.x = 0;
        }
        carouselAnim.active = false;
      }
    }

    // Smoothly transition studio turntable accent ring color between Racing Yellow & Shark Blue
    if (studio.innerRingMat) {
      studio.innerRingMat.color.lerp(targetRingColor, Math.min(1, dt * 6));
    }

    cameraRig.update(dt);
    composer.render();

    frameCount++;
    fpsAccum += dt;
    if (fpsAccum >= 0.4) {
      const fps = Math.round(frameCount / fpsAccum);
      if (fpsEl) fpsEl.textContent = `${fps} FPS`;
      frameCount = 0;
      fpsAccum = 0;
    }
  }

  animate();
}

init();
