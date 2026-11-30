import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Sets up a UE5-inspired cinematic post-processing pipeline:
 * High-precision HDR RenderTarget -> RenderPass -> subtle UnrealBloomPass -> ACES Filmic OutputPass.
 */
export function createPostProcessing(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Subtle photographic bloom strictly on HDR emissives (LED DRLs, 992 rear lightbar, softboxes)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.20, // Crisp halation without washing out metallic clearcoat paint
    0.36, // Tight photographic radius
    1.85  // High threshold so paint specular reflections stay razor-sharp
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const onResize = (w, h) => {
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };

  return { composer, bloomPass, onResize };
}
