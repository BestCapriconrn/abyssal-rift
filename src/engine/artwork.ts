import * as THREE from 'three';
import { voxelStep } from './voxelArt';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BiomeId, ClassId } from '../types';
import type { MonsterArchetype, MonsterRig } from './models';
import type { ObstacleCell } from './dioramaRenderer';

let loader: Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader> | undefined;
const library = new Map<string, Promise<GLTF>>();
const motion = new WeakMap<
  THREE.Object3D,
  {
    mixer: THREE.AnimationMixer;
    clips: THREE.AnimationClip[];
    mesh: THREE.Object3D;
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    strike?: THREE.AnimationAction;
    custom?: THREE.AnimationAction;
    moving: boolean;
  }
>();

interface RigSocketState {
  mesh: THREE.Object3D;
  scale: number;
  chest?: THREE.Object3D;
  head?: THREE.Object3D;
  handR?: THREE.Object3D;
}

const rigSockets = new WeakMap<THREE.Object3D, RigSocketState>();
const skins: Record<ClassId, string> = {
  barbarian: 'Barbarian',
  sorcerer: 'Mage',
  rogue: 'Rogue_Hooded',
};

/** Complete list of optional weapon / shield / prop nodes across ALL KayKit character GLBs. */
const ALL_OPTIONAL_ACCESSORIES = new Set([
  // Barbarian.glb
  '1H_Axe_Offhand',
  '1H_Axe',
  '2H_Axe',
  'Barbarian_Round_Shield',
  'Mug',
  // Rogue_Hooded.glb
  'Knife_Offhand',
  'Knife',
  '1H_Crossbow',
  '2H_Crossbow',
  'Throwable',
  // Mage.glb
  'Spellbook',
  'Spellbook_open',
  '1H_Wand',
  '2H_Staff',
  // Knight.glb
  '1H_Sword_Offhand',
  '1H_Sword',
  '2H_Sword',
  'Badge_Shield',
  'Rectangle_Shield',
  'Round_Shield',
  'Spike_Shield',
]);

function load(file: string): Promise<GLTF> {
  let promise = library.get(file);
  if (!promise) {
    loader ??= import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
    promise = loader.then((instance) =>
      instance.loadAsync('/art/' + file).then((gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            obj.geometry.userData.shared = true;
          }
        });
        return gltf;
      })
    );
    library.set(file, promise);
  }
  return promise;
}

function computeBodyOnlyBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.visible) return;
    let skip = false;
    for (let cur: THREE.Object3D | null = node; cur && cur !== root; cur = cur.parent) {
      if (ALL_OPTIONAL_ACCESSORIES.has(cur.name) || cur.name === 'Mage_Hat' || cur.name === 'Skeleton_Mage_Hat') {
        skip = true;
        break;
      }
    }
    if (skip || !node.geometry) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    if (node.geometry.boundingBox) {
      temp.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
      box.union(temp);
    }
  });
  if (box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

async function dress(
  anchor: THREE.Object3D,
  file: string,
  height: number,
  tint: number,
  prepare?: (model: THREE.Object3D, scale: number, clonedMats: THREE.MeshStandardMaterial[]) => void,
  attack?: string
): Promise<void> {
  try {
    const source = await load(file);
    if (anchor.userData.disposed) return;
    const mesh = clone(source.scene);
    const materials = new Map<THREE.Material, THREE.Material>();
    const stdMats: THREE.MeshStandardMaterial[] = [];
    mesh.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const recolor = (original: THREE.Material) => {
        let material = materials.get(original);
        if (!material) {
          material = original.clone();
          if (material instanceof THREE.MeshStandardMaterial) {
            material.color.multiply(new THREE.Color(tint));
            material.roughness = 0.84;
            material.userData = {
              baseEmissive: material.emissive.getHex(),
              baseEmissiveInt: material.emissiveIntensity,
            };
            stdMats.push(material);
          }
          materials.set(original, material);
        }
        return material;
      };
      object.material = Array.isArray(object.material) ? object.material.map(recolor) : recolor(object.material);
      object.castShadow = true;
      object.receiveShadow = true;
    });

    const isCharacterRig = Boolean(mesh.getObjectByName('hips') || mesh.getObjectByName('AnimalArmature'));
    if (isCharacterRig) {
      const bodyBounds = computeBodyOnlyBounds(mesh);
      const rawH = Math.max(0.01, bodyBounds.max.y - bodyBounds.min.y);
      const scale = height / rawH;
      mesh.scale.setScalar(scale);
      mesh.position.set(0, -bodyBounds.min.y * scale, 0);
      prepare?.(mesh, scale, stdMats);
    } else {
      prepare?.(mesh, 1, stdMats);
      const bounds = new THREE.Box3().setFromObject(mesh);
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = height / Math.max(0.01, bounds.max.y - bounds.min.y);
      mesh.scale.multiplyScalar(scale);
      mesh.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z).multiplyScalar(scale));
    }

    anchor.add(mesh);

    const idleClip = source.animations.find((a) => /(^|\|)Idle$/i.test(a.name));
    const walkClip =
      source.animations.find((a) => /Running_A|\|Gallop$/i.test(a.name)) ??
      source.animations.find((a) => /Walking_A|\|Walk$/i.test(a.name));
    if (idleClip) {
      const mixer = new THREE.AnimationMixer(mesh);
      const idle = mixer.clipAction(idleClip).play();
      const attackClip = attack ? source.animations.find((a) => a.name === attack) : undefined;
      const strike = attackClip ? mixer.clipAction(attackClip).setLoop(THREE.LoopOnce, 1) : undefined;
      motion.set(anchor, {
        mixer,
        clips: source.animations,
        mesh,
        idle,
        walk: walkClip ? mixer.clipAction(walkClip) : undefined,
        strike,
        moving: false,
      });
    }
  } catch (error) {
    console.warn('3D artwork failed:', file, error);
  }
}

export function animateArtwork(anchor: THREE.Object3D, dt: number, moving: boolean): void {
  voxelStep(anchor, dt, moving);
  const state = motion.get(anchor);
  if (!state) return;
  if (state.walk && state.moving !== moving) {
    const previous = state.moving ? state.walk : state.idle;
    const next = moving ? state.walk : state.idle;
    previous?.fadeOut(0.12);
    next?.reset().fadeIn(0.12).play();
    state.moving = moving;
  }
  state.mixer.update(dt);
}

export function playArtworkAttack(anchor: THREE.Object3D): boolean {
  const state = motion.get(anchor);
  if (!state || !state.strike) return false;
  state.strike.reset().setEffectiveWeight(1).setEffectiveTimeScale(1.55).play();
  return true;
}

/** Play any specific named animation clip on a rigged character (e.g., Dodge_Forward, Running_B, Spellcast_Raise). */
export function playArtworkClip(anchor: THREE.Object3D, pattern: RegExp, timeScale = 1.75): boolean {
  const state = motion.get(anchor);
  if (!state) return false;
  const clip = state.clips.find((c) => pattern.test(c.name));
  if (!clip) return false;
  state.custom?.stop();
  const action = state.mixer.clipAction(clip);
  action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).setEffectiveTimeScale(timeScale).play();
  action.clampWhenFinished = false;
  state.custom = action;
  return true;
}

/** Creates a glowing translucent 3D silhouette phantom afterimage of the hero at a specific pose & position! */
export function buildHeroPhantomSnapshot(
  heroBody: THREE.Object3D,
  worldPos: THREE.Vector3,
  yaw: number,
  colorHex: number,
  pitchX = 0,
  scaleMult = 1.0
): { group: THREE.Group; mat: THREE.MeshBasicMaterial } {
  const phantomMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const group = new THREE.Group();
  group.position.copy(worldPos);
  group.rotation.y = yaw;

  const pivot = new THREE.Group();
  pivot.position.y = 0.82;
  pivot.rotation.x = pitchX;
  group.add(pivot);

  const sock = rigSockets.get(heroBody);
  if (sock?.mesh) {
    // Snapshot visible character meshes in static silhouette form (fast & zero skeleton overhead!)
    const s = sock.scale * scaleMult;
    sock.mesh.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.visible || !node.geometry) return;
      if (/Eyes|Jaw/i.test(node.name)) return;
      const ghost = new THREE.Mesh(node.geometry, phantomMat);
      ghost.scale.setScalar(s);
      ghost.position.set(0, -0.82, 0);
      pivot.add(ghost);
    });
  } else {
    const fallback = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 4, 8), phantomMat);
    pivot.add(fallback);
  }
  return { group, mat: phantomMat };
}

function selectAccessories(model: THREE.Object3D, keep?: string | string[]): void {
  const allowed = new Set(Array.isArray(keep) ? keep : keep ? [keep] : []);
  model.traverse((node) => {
    if (ALL_OPTIONAL_ACCESSORIES.has(node.name)) {
      node.visible = allowed.has(node.name);
    }
  });
}

export function syncHeroBoneSockets(body: THREE.Object3D): void {
  const sock = rigSockets.get(body);
  if (!sock) return;
  const invScale = 1 / Math.max(0.01, sock.scale);

  const wings = body.getObjectByName('archive-wings');
  if (wings && sock.chest && wings.parent !== sock.chest) {
    sock.chest.add(wings);
    wings.scale.setScalar(invScale);
    wings.position.set(0, 0.16 * invScale, -0.21 * invScale);
    wings.rotation.set(0, 0, 0);
  }

  const regalia = body.getObjectByName('set-regalia');
  if (regalia && sock.chest && regalia.parent !== sock.chest) {
    sock.chest.add(regalia);
    regalia.scale.setScalar(invScale);
    regalia.position.set(0, 0.18 * invScale, -0.06 * invScale);
    regalia.rotation.set(0, 0, 0);
  }

  const halo = body.getObjectByName('set-regalia-head');
  if (halo && sock.head && halo.parent !== sock.head) {
    sock.head.add(halo);
    halo.scale.setScalar(invScale);
    halo.position.set(0, 0.45 * invScale, -0.02 * invScale);
    halo.rotation.set(0, 0, 0);
  }
}

export function getHeroMuzzleWorldPos(body: THREE.Object3D, out: THREE.Vector3): boolean {
  const sock = rigSockets.get(body);
  if (!sock?.handR) return false;
  sock.handR.updateWorldMatrix(true, false);
  sock.handR.getWorldPosition(out);
  return true;
}

export function coatHero(body: THREE.Group, weapon: THREE.Group, classId: ClassId): void {
  const weaponByClass: Record<ClassId, string> = {
    barbarian: '2H_Axe',
    sorcerer: '2H_Staff',
    rogue: '2H_Crossbow',
  };
  const actionByClass: Record<ClassId, string> = {
    barbarian: '2H_Melee_Attack_Slice',
    sorcerer: 'Spellcast_Shoot',
    rogue: '2H_Ranged_Shoot',
  };
  void dress(
    body,
    skins[classId] + '.glb',
    1.62,
    0xf0e2d5,
    (mesh, scale) => {
      selectAccessories(mesh, weaponByClass[classId]);
      const tone = { barbarian: 0x773c37, sorcerer: 0x315a7b, rogue: 0x3a5c4d }[classId];
      mesh.traverse((node) => {
        if (node instanceof THREE.Mesh && /cape|body|hat|hood/i.test(node.name)) {
          for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
            if (mat instanceof THREE.MeshStandardMaterial) {
              mat.color.lerp(new THREE.Color(tone), 0.46);
              mat.userData = {
                baseEmissive: mat.emissive.getHex(),
                baseEmissiveInt: mat.emissiveIntensity,
              };
            }
          }
        }
      });

      weapon.visible = false;
      body.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        for (let parent: THREE.Object3D | null = node; parent; parent = parent.parent) {
          if (
            parent === mesh ||
            parent === weapon ||
            parent.name === 'archive-wings' ||
            parent.name === 'set-regalia' ||
            parent.name === 'set-regalia-head'
          ) {
            return;
          }
        }
        node.visible = false;
      });

      rigSockets.set(body, {
        mesh,
        scale,
        chest: mesh.getObjectByName('chest') ?? undefined,
        head: mesh.getObjectByName('head') ?? undefined,
        handR: mesh.getObjectByName('handslot.r') ?? mesh.getObjectByName('hand.r') ?? undefined,
      });
    },
    actionByClass[classId]
  ).then(() => {
    if (!body.userData.disposed) {
      syncHeroBoneSockets(body);
    }
  });
}

/** Coats procedural MonsterRig with rigged & animated KayKit Skeleton GLBs (CC0 1.0)! */
export function coatMonster(
  rig: MonsterRig,
  kind: MonsterArchetype,
  isElite: boolean,
  accent: number
): void {
  const glbByKind: Record<MonsterArchetype, string> = {
    skeleton: isElite ? 'Skeleton_Warrior.glb' : 'Skeleton_Minion.glb',
    archer: 'Skeleton_Rogue.glb',
    cultist: 'Skeleton_Mage.glb',
    brute: 'Skeleton_Warrior.glb',
    boss: 'Skeleton_Warrior.glb',
  };
  const heightByKind: Record<MonsterArchetype, number> = {
    skeleton: isElite ? 1.56 : 1.38,
    archer: isElite ? 1.54 : 1.42,
    cultist: isElite ? 1.58 : 1.45,
    brute: isElite ? 1.95 : 1.78,
    boss: 2.48,
  };
  const attackByKind: Record<MonsterArchetype, string> = {
    skeleton: '1H_Melee_Attack_Chop',
    archer: '1H_Ranged_Shoot',
    cultist: 'Spellcast_Shoot',
    brute: '2H_Melee_Attack_Chop',
    boss: '2H_Melee_Attack_Slice',
  };
  const tintByKind: Record<MonsterArchetype, number> = {
    skeleton: isElite ? 0xd8c3a5 : 0xc8c2b6,
    archer: isElite ? 0xa3d9a5 : 0x9ab39e,
    cultist: isElite ? 0xc59bf0 : 0x9c88c4,
    brute: isElite ? 0xe08b7e : 0xb57b70,
    boss: 0xe8909c,
  };

  void dress(
    rig.body,
    glbByKind[kind],
    heightByKind[kind],
    tintByKind[kind],
    (mesh, scale, clonedMats) => {
      // Hide procedural fallback body parts (keep eliteRing on rig.root!)
      rig.body.traverse((node) => {
        if (node instanceof THREE.Mesh) node.visible = false;
      });

      // Make skeleton eyes & cloak trim glow fiercely with biome/elite accent
      mesh.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        if (/Eyes/i.test(node.name)) {
          const eyeMat = new THREE.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: kind === 'boss' ? 2.2 : isElite ? 1.6 : 1.1,
            roughness: 0.3,
          });
          eyeMat.userData = { baseEmissive: accent, baseEmissiveInt: eyeMat.emissiveIntensity };
          node.material = eyeMat;
          clonedMats.push(eyeMat);
        } else if ((kind === 'boss' || isElite) && /Cloak|Cape|Helmet|Hat|Hood/i.test(node.name)) {
          for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.color.lerp(new THREE.Color(accent), kind === 'boss' ? 0.55 : 0.32);
              m.emissive.setHex(accent);
              m.emissiveIntensity = kind === 'boss' ? 0.35 : 0.16;
              m.userData = { baseEmissive: accent, baseEmissiveInt: m.emissiveIntensity };
            }
          }
        }
      });

      // Attach a stylized glowing weapon onto the Skeleton's right-hand bone!
      const handR = mesh.getObjectByName('handslot.r') ?? mesh.getObjectByName('hand.r');
      if (handR) {
        const inv = 1 / Math.max(0.01, scale);
        const wGroup = new THREE.Group();
        wGroup.scale.setScalar(inv);
        const bladeMat = new THREE.MeshStandardMaterial({
          color: kind === 'boss' || isElite ? accent : 0x9aa5b4,
          emissive: kind === 'boss' || isElite ? accent : 0x000000,
          emissiveIntensity: kind === 'boss' ? 0.9 : isElite ? 0.45 : 0,
          metalness: 0.65,
          roughness: 0.35,
        });
        bladeMat.userData = {
          baseEmissive: kind === 'boss' || isElite ? accent : 0,
          baseEmissiveInt: bladeMat.emissiveIntensity,
        };
        clonedMats.push(bladeMat);

        if (kind === 'archer') {
          const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 5, 12, Math.PI * 1.2), bladeMat);
          bow.rotation.y = Math.PI / 2;
          bow.position.set(0, 0.05, 0.12);
          wGroup.add(bow);
        } else if (kind === 'cultist') {
          const staff = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.035, 1.15, 6),
            new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 })
          );
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), bladeMat);
          orb.position.y = 0.62;
          wGroup.add(staff, orb);
        } else {
          const len = kind === 'boss' ? 1.45 : kind === 'brute' ? 1.08 : 0.78;
          const blade = new THREE.Mesh(new THREE.ConeGeometry(kind === 'boss' ? 0.18 : 0.11, len, 4), bladeMat);
          blade.position.y = len * 0.46;
          blade.scale.z = 0.38;
          wGroup.add(blade);
        }
        handR.add(wGroup);
      }

      // Boss crown horns mounted to head bone for unmistakable silhouette!
      if (kind === 'boss') {
        const head = mesh.getObjectByName('head');
        if (head) {
          const inv = 1 / Math.max(0.01, scale);
          const hornMat = new THREE.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.85,
            roughness: 0.35,
          });
          hornMat.userData = { baseEmissive: accent, baseEmissiveInt: 0.85 };
          clonedMats.push(hornMat);
          for (const side of [-1, 1]) {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11 * inv, 0.62 * inv, 5), hornMat);
            horn.position.set(side * 0.24 * inv, 0.32 * inv, 0.04 * inv);
            horn.rotation.z = -side * 0.52;
            head.add(horn);
          }
        }
      }

      rig.mats.push(...clonedMats);
    },
    attackByKind[kind]
  );
}

export function coatFox(fox: THREE.Group, tint: number): void {
  void dress(
    fox,
    'Fox.glb',
    0.76,
    tint,
    () => {
      fox.children.forEach((object) => {
        object.visible = false;
      });
    },
    'AnimalArmature|Attack'
  );
}

export function dressStation(group: THREE.Group, role: string): void {
  const model =
    role === 'blacksmith'
      ? 'Barbarian'
      : role === 'stash'
        ? 'Rogue_Hooded'
        : ['talent', 'reforge', 'pet_keeper'].includes(role)
          ? 'Mage'
          : 'Knight';
  const roleProps: Record<string, string | string[]> = {
    blacksmith: '1H_Axe',
    talent: 'Spellbook_open',
    reforge: '1H_Wand',
    pet_keeper: '1H_Wand',
    stash: [],
    rift_warden: '1H_Sword',
    sanctum_warden: ['1H_Sword', 'Badge_Shield'],
    boss_hunter: '2H_Sword',
    difficulty: ['1H_Sword', 'Round_Shield'],
  };
  const tint: Record<string, number> = {
    reforge: 0xffba92,
    stash: 0xc3dca9,
    sanctum_warden: 0x91e9b5,
    boss_hunter: 0xe4a6ba,
    difficulty: 0xc5b3eb,
    pet_keeper: 0xa8ddcf,
  };
  void dress(group, model + '.glb', 1.56, tint[role] ?? 0xf7e6d6, (mesh) => {
    selectAccessories(mesh, roleProps[role] ?? []);
    group.traverse((node) => {
      if (node instanceof THREE.Mesh) node.visible = false;
    });
  });
}

export function decorateCamp(world: THREE.Group): void {
  const decorations: [string, number, number, number, number][] = [
    ['building_blacksmith_red.gltf', -13.4, -7.5, 2.85, 0.5],
    ['building_church_blue.gltf', 0, -14.5, 3.9, 0],
    ['building_market_green.gltf', 13.4, -7.0, 2.5, -0.6],
    ['building_well_blue.gltf', -1.7, 3.45, 0.92, 0],
    ['tree_single_A.gltf', -13, 11, 2.7, 0],
    ['tree_single_A.gltf', 13, 10, 2.35, 1.8],
    ['tree_single_A.gltf', -12, -12, 2.5, 2],
    ['tree_single_A.gltf', 12, -12, 2.9, 1.2],
    ['chest_gold.glb', 11.8, -4.4, 0.85, -0.5],
    ['barrel_decorated.glb', -9.2, -2.6, 0.95, 0.3],
    ['sword_shield_gold.glb', -7.2, 9.8, 1.25, 0.7],
    ['banner_red.glb', -2.3, -8.2, 2.1, 0],
    ['banner_red.glb', 2.3, -8.2, 2.1, 0],
  ];
  for (const [model, x, z, height, turn] of decorations) {
    const anchor = new THREE.Group();
    anchor.position.set(x, 0, z);
    anchor.rotation.y = turn;
    world.add(anchor);
    void dress(anchor, model, height, 0xd8dee9);
  }
}

/** Replaces raw grey cube fences & box crates with KayKit Dungeon Remastered 3D gothic pillars, iron gates, archways & crates! */
export function decoratePerimeterAndProps(
  world: THREE.Group,
  biome: BiomeId,
  halfExtent: number,
  obstacles: ObstacleCell[]
): void {
  const tintByBiome: Record<BiomeId, number> = {
    camp: 0xc9d1d9,
    crypt: 0x9fb8c4,
    sanctum: 0xd49aa6,
    forge: 0xd99b7e,
    emerald_sanctum: 0x98d8b2,
    boss_throne: 0xd88fa3,
    rainbow: 0xd8c2f2,
    hex_archive: 0x9ec5f8,
  };
  const tint = tintByBiome[biome];

  // 1. 4 Cardinal Gothic Stone Archways + Corner & Interval Decorated Stone Pillars + Wrought-Iron Gated Railings
  const archCoords: [number, number, number][] = [
    [0, -halfExtent, 0],
    [0, halfExtent, Math.PI],
    [-halfExtent, 0, Math.PI / 2],
    [halfExtent, 0, -Math.PI / 2],
  ];
  for (const [ax, az, rotY] of archCoords) {
    const arch = new THREE.Group();
    arch.position.set(ax, 0, az);
    arch.rotation.y = rotY;
    world.add(arch);
    void dress(arch, 'wall_arched.glb', biome === 'camp' ? 2.5 : 2.8, tint);
  }

  for (let i = -halfExtent; i <= halfExtent; i += 4) {
    const spots: [number, number, number][] = [
      [i, -halfExtent, 0],
      [i, halfExtent, Math.PI],
      [-halfExtent, i, Math.PI / 2],
      [halfExtent, i, -Math.PI / 2],
    ];
    for (const [px, pz, rotY] of spots) {
      if (Math.abs(px) <= 1 && Math.abs(pz) === halfExtent) continue;
      if (Math.abs(pz) <= 1 && Math.abs(px) === halfExtent) continue;
      const pil = new THREE.Group();
      pil.position.set(px, 0, pz);
      pil.rotation.y = rotY;
      world.add(pil);
      void dress(pil, 'pillar_decorated.glb', biome === 'camp' ? 1.85 : 2.25, tint);

      // Wrought-iron gated railing segments between pillars
      if (i + 2 <= halfExtent - 1 && Math.abs(i + 2) > 1) {
        const gate = new THREE.Group();
        if (Math.abs(pz) === halfExtent) {
          gate.position.set(i + 2, 0, pz);
          gate.rotation.y = rotY;
        } else {
          gate.position.set(px, 0, i + 2);
          gate.rotation.y = rotY;
        }
        world.add(gate);
        void dress(gate, 'wall_gated.glb', biome === 'camp' ? 1.35 : 1.65, tint);
      }
    }
  }

  // 2. Interior Dungeon Props: Replace procedural pillars & destructible box crates with real 3D Dungeon GLBs!
  if (biome !== 'camp') {
    for (const ob of obstacles) {
      if (!ob.mesh) continue;
      if (ob.destructible) {
        const file = Math.abs(Math.round(ob.x + ob.z)) % 2 === 0 ? 'crates_stacked.glb' : 'barrel_decorated.glb';
        void dress(ob.mesh, file, 0.98, 0xe2d5c3, () => {
          ob.mesh?.traverse((n) => {
            if (n instanceof THREE.Mesh) n.visible = false;
          });
        });
      } else {
        const file =
          biome === 'hex_archive'
            ? 'shelves.glb'
            : Math.abs(Math.round(ob.x * 3 + ob.z)) % 3 === 0
              ? 'wall_broken.glb'
              : 'pillar_decorated.glb';
        void dress(ob.mesh, file, 2.45, tint, () => {
          ob.mesh?.traverse((n) => {
            if (n instanceof THREE.Mesh) n.visible = false;
          });
        });
      }
    }
  }
}
