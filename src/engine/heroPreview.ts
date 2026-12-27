import * as THREE from 'three';
import { HeroProfile } from '../types';
import { createArchiveWings, createHeroRig, createSetRegalia } from './models';
import { animateArtwork, syncHeroBoneSockets } from './artwork';
import { disposeOwned } from './disposeOwned';

export interface HeroPreviewController {
  element: HTMLElement;
  dispose: () => void;
}

/**
 * Renders a refined, front-facing static-pose 3D dark-fantasy Hero Portrait Showcase
 * inside the Inventory modal (hero faces straight at the viewer — no constant spinning!).
 */
export function mountHero3DPreview(hero: HeroProfile, width = 228, height = 232): HeroPreviewController {
  const wrap = document.createElement('div');
  wrap.className = 'hero-3d-showcase';
  wrap.style.width = '100%';
  wrap.style.height = `${height}px`;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.cursor = 'default';
  wrap.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 30);
  // Closer heroic portrait framing facing straight toward the character's front
  camera.position.set(0, 1.32, 3.25);
  camera.lookAt(0, 0.92, 0);

  // Refined front-key studio portrait lighting so face & armor read crisply
  const rimHex = hero.classId === 'barbarian' ? 0xff5733 : hero.classId === 'sorcerer' ? 0x38bdf8 : 0x34d399;
  const hemi = new THREE.HemisphereLight(0xf1f5ff, 0x3a2a24, 1.35);
  const key = new THREE.DirectionalLight(0xffe7c2, 2.55);
  key.position.set(1.6, 3.6, 4.2);
  const fill = new THREE.DirectionalLight(0xb7d4ff, 0.95);
  fill.position.set(-2.4, 2.0, 2.8);
  const rim = new THREE.DirectionalLight(rimHex, 2.25);
  rim.position.set(-1.8, 2.6, -2.8);
  const under = new THREE.PointLight(rimHex, 1.2, 4.5);
  under.position.set(0, 0.35, 1.15);
  scene.add(hemi, key, fill, rim, under);

  // Subtle dark-fantasy pedestal & glowing backdrop halo (no distracting spin)
  const pedestal = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.98, 0.14, 32),
    new THREE.MeshStandardMaterial({ color: 0x161822, metalness: 0.62, roughness: 0.38 })
  );
  base.position.y = -0.07;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.022, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0xe2b46b,
      emissive: 0xa86f28,
      emissiveIntensity: 0.45,
      metalness: 0.88,
      roughness: 0.24,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.005;
  const runeGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.72, 36),
    new THREE.MeshBasicMaterial({
      color: rimHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  runeGlow.rotation.x = -Math.PI / 2;
  runeGlow.position.y = 0.01;
  const backHalo = new THREE.Mesh(
    new THREE.CircleGeometry(1.18, 40),
    new THREE.MeshBasicMaterial({
      color: rimHex,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    })
  );
  backHalo.position.set(0, 1.05, -0.85);
  pedestal.add(base, ring, runeGlow, backHalo);
  scene.add(pedestal);

  // Build real hero rig with equipped weapon rarity, set regalia, and wings!
  const weaponRarity = hero.equipped.weapon?.rarity ?? 'common';
  const rig = createHeroRig(hero.classId, weaponRarity);
  const counts = new Map<string, number>();
  for (const item of Object.values(hero.equipped)) {
    if (item?.setId) counts.set(item.setId, (counts.get(item.setId) ?? 0) + 1);
  }
  const topSet = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topSet && topSet[1] >= 2) {
    rig.body.add(createSetRegalia(topSet[0]));
  }
  if (hero.wing || (topSet?.[0] === 'prism_set' && topSet[1] >= 4)) {
    rig.body.add(createArchiveWings(hero.wing?.kind ?? 0, topSet?.[0] === 'prism_set', Boolean(hero.wing)));
  }
  syncHeroBoneSockets(rig.body);
  // Hero faces straight at the viewer (0 rad = front-facing)
  rig.root.rotation.y = 0;
  scene.add(rig.root);

  let raf = 0;
  let disposed = false;
  let prev = performance.now();
  let clock = 0;

  const loop = (now: number) => {
    if (disposed) return;
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    clock += dt;

    // Gentle front-facing idle breathing + subtle wing sway (no rotation/spinning!)
    rig.root.rotation.y = 0;
    animateArtwork(rig.body, dt * 0.65, false);

    const wings = rig.body.getObjectByName('archive-wings');
    if (wings) {
      wings.children.forEach((side, i) => {
        side.rotation.y = (i === 0 ? -0.22 : 0.22) + Math.sin(clock * 2.2) * (i === 0 ? 0.08 : -0.08);
      });
    }
    backHalo.material.opacity = 0.075 + Math.sin(clock * 1.8) * 0.025;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    element: wrap,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      disposeOwned(scene);
      renderer.dispose();
    },
  };
}
