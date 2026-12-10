import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STUDIO_CEILING_HEIGHT } from './studio.js';

export const CAMERA_PRESETS = {
  hero: {
    id: 'hero',
    label: 'HERO 3/4',
    description: 'Low-angle studio showcase',
    position: new THREE.Vector3(3.65, 1.32, 3.85),
    target: new THREE.Vector3(0.0, 0.62, 0.05),
    fov: 36
  },
  aero: {
    id: 'aero',
    label: 'AERO CLOSE-UP',
    description: 'Swan-neck dual-element DRS wing & carbon deck',
    position: new THREE.Vector3(2.25, 1.62, -2.95),
    target: new THREE.Vector3(-0.08, 1.06, -1.78),
    fov: 34
  },
  wheel: {
    id: 'wheel',
    label: 'WHEEL DETAIL',
    description: 'Forged Satin Gunmetal center-lock rim & yellow PCCB rotor',
    position: new THREE.Vector3(2.12, 0.56, 1.62),
    target: new THREE.Vector3(0.80, 0.36, 1.24),
    fov: 30
  },
  top: {
    id: 'top',
    label: 'TOP-DOWN',
    description: 'Weissach carbon hood, roof aero fins & widebody planform',
    position: new THREE.Vector3(0.02, 7.35, 0.05),
    target: new THREE.Vector3(0.0, 0.45, -0.05),
    fov: 38
  },
  rear: {
    id: 'rear',
    label: 'REAR LIGHTBAR',
    description: '992 full-width LED signature, carbon diffuser & titanium exhaust',
    position: new THREE.Vector3(-1.45, 0.88, -4.35),
    target: new THREE.Vector3(0.0, 0.68, -1.85),
    fov: 35
  },
  front: {
    id: 'front',
    label: 'FRONT LOW',
    description: '4-point PDLS+ optics, hood S-duct & carbon splitter',
    position: new THREE.Vector3(-1.75, 0.72, 4.35),
    target: new THREE.Vector3(0.0, 0.52, 1.45),
    fov: 34
  },
  engine: {
    id: 'engine',
    label: '4.0L FLAT-6 ENGINE',
    description: 'Naturally aspirated boxer, 6 ITBs, carbon plenums & Inconel headers',
    position: new THREE.Vector3(1.95, 1.48, -3.55),
    target: new THREE.Vector3(0.0, 0.58, -1.72),
    fov: 34
  },
  exploded: {
    id: 'exploded',
    label: 'EXPLODED ARCHITECTURE',
    description: 'Full 992 GT3 RS chassis, 4.0L Flat-6, PDK & aero separation',
    position: new THREE.Vector3(6.05, 2.85, -5.25),
    target: new THREE.Vector3(0.0, 1.15, -0.15),
    fov: 39
  }
};

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Computes responsive portrait-mode camera framing so narrow iPhone Pro screens
 * show the entire Porsche cleanly with zero horizontal cropping or ceiling occlusion!
 */
export function getResponsiveFov(baseFov, aspect, presetId = '') {
  if (aspect >= 1.0) return baseFov;
  if (presetId === 'top') {
    // At 2/3 of ceiling height (~5.47m), ~58 deg vertical FOV frames the full 4.7m length & 2.0m width cleanly in portrait
    return 58;
  }
  const scale = Math.pow(1.0 / Math.max(0.4, aspect), 0.34);
  return Math.min(54, baseFov * scale);
}

function getResponsivePosition(preset, aspect) {
  if (aspect >= 1.0) return preset.position.clone();
  if (preset.id === 'top') {
    // Keep mobile Top-Down camera at exactly 2/3 of the studio ceiling height (well below overhead softbox!)
    const mobileTopY = STUDIO_CEILING_HEIGHT * (2 / 3);
    return new THREE.Vector3(preset.position.x, mobileTopY, preset.position.z);
  }
  const distScale = Math.min(1.75, Math.pow(1.0 / Math.max(0.4, aspect), 0.62));
  const offset = new THREE.Vector3().subVectors(preset.position, preset.target);
  offset.multiplyScalar(distScale);
  return preset.target.clone().add(offset);
}

/**
 * Creates damped OrbitControls (mouse + iOS multi-touch) + smooth cinematic camera preset transitions.
 */
export function createCameraRig(camera, domElement, onPresetChange) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = true;
  controls.panSpeed = 0.65;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 1.35;
  controls.maxDistance = 14.0;
  controls.maxPolarAngle = Math.PI * 0.488; // Never clip beneath the polished showroom floor
  controls.minPolarAngle = 0.05;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.55;
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_PAN
  };

  let currentPresetId = CAMERA_PRESETS.hero.id;
  let currentBaseFov = CAMERA_PRESETS.hero.fov;

  // Transition animation state
  const anim = {
    active: false,
    elapsed: 0,
    duration: 1.15,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    startFov: 36,
    endFov: 36
  };

  // Cancel preset transition immediately when the user grabs the camera manually
  const cancelTransition = () => {
    anim.active = false;
  };
  domElement.addEventListener('pointerdown', cancelTransition);
  domElement.addEventListener('wheel', cancelTransition, { passive: true });

  // Initialize to Hero preset with responsive portrait/landscape framing
  const initial = CAMERA_PRESETS.hero;
  camera.position.copy(getResponsivePosition(initial, camera.aspect));
  currentPresetId = initial.id;
  currentBaseFov = initial.fov;
  camera.fov = getResponsiveFov(initial.fov, camera.aspect, initial.id);
  camera.updateProjectionMatrix();
  controls.target.copy(initial.target);
  controls.update();

  const goToPreset = (presetKey, immediate = false) => {
    if (typeof presetKey !== 'string' || !Object.hasOwn(CAMERA_PRESETS, presetKey)) return;
    const preset = CAMERA_PRESETS[presetKey];

    currentPresetId = preset.id;
    currentBaseFov = preset.fov;
    const targetFov = getResponsiveFov(preset.fov, camera.aspect, preset.id);
    const targetPos = getResponsivePosition(preset, camera.aspect);

    if (onPresetChange) onPresetChange(preset);

    if (immediate) {
      anim.active = false;
      camera.position.copy(targetPos);
      controls.target.copy(preset.target);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    anim.active = true;
    anim.elapsed = 0;
    anim.startPos.copy(camera.position);
    anim.endPos.copy(targetPos);
    anim.startTarget.copy(controls.target);
    anim.endTarget.copy(preset.target);
    anim.startFov = camera.fov;
    anim.endFov = targetFov;
  };

  const onAspectChange = (aspect) => {
    const targetFov = getResponsiveFov(currentBaseFov, aspect, currentPresetId);
    if (anim.active) {
      anim.endFov = targetFov;
    } else {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  };

  const setAutoRotate = (enabled) => {
    controls.autoRotate = enabled;
  };

  const update = (dt) => {
    if (anim.active) {
      anim.elapsed += dt;
      const rawT = Math.min(1, anim.elapsed / anim.duration);
      const t = easeInOutCubic(rawT);

      camera.position.lerpVectors(anim.startPos, anim.endPos, t);
      controls.target.lerpVectors(anim.startTarget, anim.endTarget, t);
      camera.fov = THREE.MathUtils.lerp(anim.startFov, anim.endFov, t);
      camera.updateProjectionMatrix();

      if (rawT >= 1) {
        anim.active = false;
      }
    }
    controls.update();
  };

  return {
    controls,
    goToPreset,
    onAspectChange,
    setAutoRotate,
    update
  };
}
