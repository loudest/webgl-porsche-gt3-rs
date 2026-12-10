import * as THREE from 'three';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Orchestrates smooth, choreographed engineering Exploded View separation of every
 * exterior body panel, aero element, wheel, PCCB brake, cockpit, 4.0L Flat-6 engine,
 * carbon intake plenum, Inconel headers, and Le Mans center front radiator!
 */
export function createExplodeController({ bodyParts, wheelCorners, aeroParts, internalParts }) {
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

  // --- Exterior Bodywork & Greenhouse (lifts cleanly ABOVE the sculpted cockpit so interior shines in Exploded View!) ---
  register(bodyParts.mainShellGroup, [0, 1.18, 0], 0.04);
  register(bodyParts.hoodCarbonMesh, [0, 1.54, 0.64], 0.08);
  register(aeroParts.hoodVentsGroup, [0, 1.60, 0.68], 0.08);
  register(bodyParts.cabinGroup, [0, 1.72, 0], 0.10);
  register(bodyParts.roofMesh, [0, 2.06, 0], 0.14);
  register(aeroParts.roofFinsGroup, [0, 2.24, 0], 0.16);
  register(bodyParts.deckGrilleGroup, [0, 1.52, -0.44], 0.10);

  // --- Aero & Lighting Fascias ---
  register(aeroParts.wingGroup, [0, 1.74, -0.62], 0.12);
  register(aeroParts.rearFasciaGroup, [0, 0.14, -0.92], 0.06);
  register(aeroParts.frontAeroGroup, [0, 0.10, 0.86], 0.06);
  register(aeroParts.headlightsGroup, [0, 0.56, 0.72], 0.08);
  register(aeroParts.sideAeroLeft, [-0.46, 1.18, 0], 0.06);
  register(aeroParts.sideAeroRight, [0.46, 1.18, 0], 0.06);

  // --- Interior Carbon Buckets, Schroth Harnesses & Weissach Roll Cage (clearly showcased in open air!) ---
  register(aeroParts.interiorGroup, [0, 0.32, 0], 0.05);

  // --- 3-Layer Wheel & PCCB Brake Separation (exposes billet wishbones & red coilovers!) ---
  wheelCorners.forEach(({ side, rimTireGroup, brakeGroup }) => {
    register(rimTireGroup, [side * 0.78, 0, 0], 0.02);
    register(brakeGroup, [side * 0.36, 0, 0], 0.05);
  });

  // --- 4.0L Flat-6 Boxer Engine, Carbon Intake Plenums, Inconel Headers & Le Mans Front Radiator ---
  register(internalParts.engineRoot, [0, 0.12, -0.34], 0.06);
  // Carbon intake plenums & "4.0 GT3 RS" airbox lift cleanly ABOVE the 6 CNC ITB velocity stacks!
  register(internalParts.intakePlenumGroup, [0, 0.42, 0], 0.14);
  // 6-into-2 Heat-Cycled Inconel headers & center titanium muffler drop slightly below cylinder banks
  register(internalParts.exhaustGroup, [0, -0.15, -0.20], 0.10);
  // Signature 992 GT3 RS Le Mans Angled Front Center Radiator glides forward & up
  register(internalParts.radiatorGroup, [0, 0.22, 0.34], 0.08);

  let current = 0; // 0 = assembled, 1 = fully exploded
  let target = 0;
  const speed = 1.15;

  const applyFactor = (factor) => {
    // Hide dark inner wheel-well light blockers the instant the explosion begins!
    if (bodyParts.lightBlockersGroup) {
      bodyParts.lightBlockersGroup.visible = factor < 0.03;
    }

    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      const localT = Math.max(0, Math.min(1, (factor - tr.delay) / (1 - tr.delay)));
      const eased = easeInOutCubic(localT);
      tr.obj.position.copy(tr.basePos).addScaledVector(tr.offset, eased);
    }
  };

  // Start fully assembled
  applyFactor(0);

  return {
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
}
