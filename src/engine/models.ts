import { forgeMonster, forgePet } from './forgedModels';
import { coatFox, coatHero, coatMonster, dressStation } from './artwork';
import * as THREE from 'three';
import { ClassId, Rarity } from '../types';
import { RARITY_META } from '../data/items';

export interface HeroRig {
  root: THREE.Group;
  body: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  weaponGroup: THREE.Group;
  auraRing: THREE.Mesh;
  weaponGlowMat: THREE.MeshStandardMaterial;
}

export interface MonsterRig {
  root: THREE.Group;
  body: THREE.Group;
  weaponArm: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  eliteRing?: THREE.Mesh;
}

function box(
  w: number,
  h: number,
  d: number,
  color: number,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    metalness: 0.18,
    emissive,
    emissiveIntensity,
  });
  mat.userData = { baseEmissive: emissive, baseEmissiveInt: emissiveIntensity };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Faceted cloth, forged metal and cut stone share the diorama's angular silhouette.
function facet(parent: THREE.Group, top: number, base: number, height: number,
  color: number, x: number, y: number, z: number, sides = 6) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, base, height, sides),
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.74 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createHeroRig(classId: ClassId, weaponRarity: Rarity = 'common'): HeroRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Subtle foot selection / class ring
  const ringColors: Record<ClassId, number> = {
    barbarian: 0xff6b35,
    sorcerer: 0x4da6ff,
    rogue: 0x3be884,
  };
  const auraGeo = new THREE.RingGeometry(0.46, 0.58, 20);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: ringColors[classId],
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.position.y = 0.03;
  root.add(auraRing);

  // Boots / Legs
  const leftLeg = box(0.22, 0.34, 0.24, 0x2a2421);
  leftLeg.position.set(-0.15, 0.17, 0);
  const rightLeg = box(0.22, 0.34, 0.24, 0x2a2421);
  rightLeg.position.set(0.15, 0.17, 0);
  body.add(leftLeg, rightLeg);

  // Torso & Head customized per class
  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 0.76, 0);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 0.76, 0);
  body.add(rightArm, leftArm);

  const weaponGroup = new THREE.Group();
  rightArm.add(weaponGroup);

  const glowHex =
    weaponRarity === 'set'
      ? 0x00ff66
      : weaponRarity === 'mythic'
        ? 0xff1744
        : weaponRarity === 'legendary'
          ? 0xff6a00
          : weaponRarity === 'rare'
            ? 0xffcc33
            : 0x000000;
  const glowInt =
    weaponRarity === 'set'
      ? 1.25
      : weaponRarity === 'mythic'
        ? 1.1
        : weaponRarity === 'legendary'
          ? 0.85
          : weaponRarity === 'rare'
            ? 0.25
            : 0;

  const weaponGlowMat = new THREE.MeshStandardMaterial({
    color: weaponRarity === 'common' ? 0xb5bec9 : RARITY_META[weaponRarity].beamColor,
    roughness: 0.35,
    metalness: 0.7,
    emissive: glowHex,
    emissiveIntensity: glowInt,
  });

  if (classId === 'barbarian') {
    // Broad plate & fur chest
    const torso = box(0.6, 0.54, 0.38, 0x6b281e);
    torso.position.y = 0.6;
    const belt = box(0.64, 0.14, 0.42, 0xc89b3c);
    belt.position.y = 0.4;
    const cape = box(0.54, 0.62, 0.08, 0x8f1d1d);
    cape.position.set(0, 0.58, -0.22);
    cape.rotation.x = 0.16;

    // Pauldrons
    const pL = box(0.26, 0.24, 0.3, 0x575e6b);
    pL.position.set(0, 0.06, 0);
    leftArm.add(pL);
    const pR = box(0.26, 0.24, 0.3, 0x575e6b);
    pR.position.set(0, 0.06, 0);
    rightArm.add(pR);

    // Head + Horned Iron Helm
    const head = box(0.38, 0.36, 0.36, 0xd8a886);
    head.position.y = 1.05;
    const helm = box(0.42, 0.22, 0.4, 0x484f5c);
    helm.position.y = 1.16;
    const hornL = box(0.1, 0.26, 0.1, 0xe8dfd1);
    hornL.position.set(-0.24, 1.26, 0.04);
    hornL.rotation.z = 0.45;
    const hornR = box(0.1, 0.26, 0.1, 0xe8dfd1);
    hornR.position.set(0.24, 1.26, 0.04);
    hornR.rotation.z = -0.45;

    body.add(torso, belt, cape, head, helm, hornL, hornR);

    // Massive Double-Edged Battleaxe / Greatsword
    const handle = box(0.09, 0.95, 0.09, 0x4f3321);
    handle.position.set(0, -0.1, 0.36);
    handle.rotation.x = Math.PI / 2.4;
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.1), weaponGlowMat);
    axeBlade.position.set(0, 0.16, 0.68);
    axeBlade.rotation.x = Math.PI / 2.4;
    axeBlade.castShadow = true;
    weaponGroup.add(handle, axeBlade);
    facet(leftArm, 0.17, 0.28, 0.24, 0xb99a64, 0, 0.10, 0);
    facet(rightArm, 0.12, 0.21, 0.20, 0x626573, 0, 0.08, 0);
    facet(body, 0.30, 0.36, 0.26, 0x55352f, 0, 0.33, 0);
    facet(body, 0.16, 0.31, 0.19, 0xc6a583, 0, 0.89, -0.04);
    const crest = facet(body, 0.03, 0.13, 0.38, 0xa54b36, 0, 1.43, -0.06, 4);
    crest.scale.z = 1.8;
  } else if (classId === 'sorcerer') {
    // Arcane Robes
    const robeLow = box(0.54, 0.42, 0.4, 0x1e3563);
    robeLow.position.y = 0.36;
    const torso = box(0.48, 0.48, 0.34, 0x264785);
    torso.position.y = 0.66;
    const trim = box(0.2, 0.68, 0.37, 0xd4af37);
    trim.position.y = 0.54;

    const head = box(0.35, 0.34, 0.35, 0xe3bba1);
    head.position.y = 1.05;
    const eyes = box(0.26, 0.07, 0.05, 0x66dbff, 0x4dc3ff, 1.4);
    eyes.position.set(0, 1.06, 0.17);

    // Wizard Hat Brim + Cone Stack
    const brim = box(0.62, 0.08, 0.62, 0x192b52);
    brim.position.y = 1.22;
    const cone1 = box(0.38, 0.24, 0.38, 0x223c73);
    cone1.position.y = 1.36;
    const cone2 = box(0.22, 0.24, 0.22, 0x2b4d94);
    cone2.position.set(0, 1.54, -0.05);
    body.add(robeLow, torso, trim, head, eyes, brim, cone1, cone2);

    // Left hand floating orb
    const orb = box(0.18, 0.18, 0.18, 0x5ce1e6, 0x2d7ff9, 1.2);
    orb.position.set(-0.06, -0.08, 0.28);
    leftArm.add(orb);

    // Elemental Crystal Staff
    const shaft = box(0.08, 1.15, 0.08, 0x5c3c24);
    shaft.position.set(0, 0.08, 0.26);
    shaft.rotation.x = 0.25;
    const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), weaponGlowMat);
    crystal.material = weaponGlowMat.clone();
    (crystal.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(
      glowInt > 0 ? glowHex : 0x3b9eff
    );
    (crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.max(0.9, glowInt);
    crystal.position.set(0, 0.66, 0.4);
    crystal.rotation.set(0.4, 0.7, 0.2);
    weaponGroup.add(shaft, crystal);
    facet(body, 0.22, 0.42, 0.55, 0x364867, 0, 0.35, 0, 8);
    facet(body, 0.40, 0.43, 0.07, 0xd8b776, 0, 0.12, 0, 8);
    facet(body, 0.17, 0.40, 0.20, 0x718897, 0, 0.86, 0);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 4, 8), weaponGlowMat);
    halo.position.copy(crystal.position);
    weaponGroup.add(halo);
  } else {
    // Rogue: Emerald/Dark Leather + Hood & Scarf
    const torso = box(0.48, 0.5, 0.32, 0x1f2e28);
    torso.position.y = 0.6;
    const cloak = box(0.52, 0.62, 0.09, 0x15221d);
    cloak.position.set(0, 0.56, -0.2);
    cloak.rotation.x = 0.2;
    const scarf = box(0.44, 0.12, 0.4, 0x229954);
    scarf.position.y = 0.88;

    const head = box(0.35, 0.34, 0.34, 0x232927);
    head.position.y = 1.05;
    const eyes = box(0.24, 0.07, 0.05, 0x4dff91, 0x2be376, 1.4);
    eyes.position.set(0, 1.05, 0.16);
    const hood = box(0.42, 0.38, 0.42, 0x182620);
    hood.position.set(0, 1.09, -0.02);

    body.add(torso, cloak, scarf, head, eyes, hood);

    // Recurve Hunter Bow in hand
    const bowArc = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.86, 0.12), weaponGlowMat);
    bowArc.position.set(0.05, -0.04, 0.35);
    const limbTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), weaponGlowMat);
    limbTop.position.set(0.05, 0.36, 0.26);
    const limbBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), weaponGlowMat);
    limbBot.position.set(0.05, -0.44, 0.26);
    weaponGroup.add(bowArc, limbTop, limbBot);
    eyes.position.z = 0.205;
    facet(body, 0.22, 0.38, 0.30, 0x3f655b, -0.04, 0.80, -0.01);
    const quiver = facet(body, 0.13, 0.09, 0.68, 0x875d3b, -0.18, 0.75, -0.23);
    quiver.rotation.z = -0.35;
    for (let i = 0; i < 3; i++) {
      const arrow = facet(body, 0.048, 0.016, 0.29, 0xc2b691, -0.13 + i * 0.07, 1.14, -0.24);
      arrow.rotation.z = -0.35;
    }
  }

  coatHero(body, weaponGroup, classId);
  return {
    root,
    body,
    rightArm,
    leftArm,
    weaponGroup,
    auraRing,
    weaponGlowMat,
  };
}

export type MonsterArchetype = 'skeleton' | 'archer' | 'cultist' | 'brute' | 'boss';

export function createMonsterRig(archetype:MonsterArchetype,elite:boolean,accent:number):MonsterRig {
  const rig = forgeMonster(archetype,elite,accent);
  coatMonster(rig, archetype, elite, accent);
  return rig;
}

export function createPortalMesh(colorHex = 0x8b46ff): THREE.Group {
  const g = new THREE.Group();
  const base = box(1.9, 0.22, 1.3, 0x323846);
  for(const side of [-1,1]) {
    const collar=facet(g,0.17,0.27,0.19,0x91745d,side*0.78,1.88,0,6);
    collar.rotation.y=Math.PI/6;
    const rune=box(0.10,0.36,0.045,colorHex,colorHex,0.9);
    rune.position.set(side*0.78,1.18,0.205);
    g.add(rune);
  }
  base.position.y = 0.11;
  const colL = box(0.36, 2.2, 0.36, 0x3e4556);
  colL.position.set(-0.78, 1.2, 0);
  const colR = box(0.36, 2.2, 0.36, 0x3e4556);
  colR.position.set(0.78, 1.2, 0);
  const arch = box(2.05, 0.38, 0.44, 0x4a5266);
  arch.position.set(0, 2.35, 0);

  const vortexMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.82,
  });
  const vortex = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 0), vortexMat);
  vortex.position.set(0, 1.2, 0);
  vortex.scale.set(0.9, 1.45, 0.3);
  vortex.name = 'vortex';
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xb39b71, roughness: 0.52 }));
  rim.position.copy(vortex.position);
  rim.scale.y = 1.48;
  g.add(rim);

  const light = new THREE.PointLight(colorHex, 3.2, 7.5);
  light.position.set(0, 1.3, 0.5);

  g.add(base, colL, colR, arch, vortex, light);
  return g;
}

export function createBrazierMesh(fireHex: number): THREE.Group {
  const g = new THREE.Group();
  const stand = box(0.44, 0.62, 0.44, 0x2c3038);
  stand.position.y = 0.31;
  const bowl = box(0.64, 0.22, 0.64, 0x3d424d);
  bowl.position.y = 0.68;
  const flame = box(0.38, 0.46, 0.38, fireHex, fireHex, 1.8);
  flame.position.y = 0.98;
  flame.name = 'flame';

  const light = new THREE.PointLight(fireHex, 2.8, 9.5, 1.6);
  light.position.set(0, 1.35, 0);
  g.add(stand, bowl, flame, light);
  return g;
}

export type CampNpcRole =
  | 'blacksmith'
  | 'reforge'
  | 'talent'
  | 'stash'
  | 'difficulty'
  | 'rift_warden'
  | 'sanctum_warden'
  | 'boss_hunter';

export interface CampNpcRig {
  root: THREE.Group;
  npcBody: THREE.Group;
  actionArm: THREE.Group;
  role: CampNpcRole;
}

/** Creates a bespoke 3D Voxel NPC + matching functional workstation prop for Sanctuary Camp */
export function createCampNpcStation(role: CampNpcRole, unlocked = true): CampNpcRig {
  const root = new THREE.Group();
  const npcBody = new THREE.Group();
  const actionArm = new THREE.Group();

  // Base platform rug / stone tile under NPC station
  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.45, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x282d3a, roughness: 0.85 })
  );
  baseRing.position.y = 0.04;
  baseRing.receiveShadow = true;
  root.add(baseRing, npcBody);
  npcBody.add(actionArm);

  if (role === 'blacksmith') {
    // Blazing Forge + Iron Anvil in front, muscular bearded Blacksmith behind!
    const anvil = box(0.95, 0.56, 0.55, 0x4b5363);
    anvil.position.set(0.35, 0.28, 0.48);
    const anvilHorn = box(1.22, 0.2, 0.45, 0x626c80);
    anvilHorn.position.set(0.35, 0.62, 0.48);
    const furnace = box(0.95, 1.25, 0.85, 0x363233);
    furnace.position.set(-0.72, 0.62, -0.2);
    const coals = box(0.65, 0.42, 0.65, 0xff5500, 0xff4400, 1.6);
    coals.position.set(-0.72, 0.52, 0.05);
    const pt = new THREE.PointLight(0xff661a, 2.4, 6.5);
    pt.position.set(-0.4, 1.2, 0.3);
    root.add(anvil, anvilHorn, furnace, coals, pt);

    npcBody.position.set(0.35, 0, -0.25);
    const legs = box(0.46, 0.36, 0.26, 0x2b211b);
    legs.position.y = 0.18;
    const torso = box(0.58, 0.52, 0.36, 0x8c5332); // Muscular tanned/tunic
    torso.position.y = 0.62;
    const apron = box(0.52, 0.6, 0.4, 0x3d2314); // Leather blacksmith apron
    apron.position.set(0, 0.52, 0.03);
    const head = box(0.38, 0.36, 0.36, 0xdba784);
    head.position.y = 1.06;
    const beard = box(0.36, 0.28, 0.2, 0x5c4033);
    beard.position.set(0, 0.92, 0.16);
    const brow = box(0.4, 0.1, 0.38, 0x363b45); // Iron headband
    brow.position.y = 1.18;
    npcBody.add(legs, torso, apron, head, beard, brow);

    actionArm.position.set(0.36, 0.78, 0);
    const armMesh = box(0.18, 0.36, 0.18, 0xdba784);
    armMesh.position.y = -0.1;
    const hammerShaft = box(0.08, 0.55, 0.08, 0x5c3a21);
    hammerShaft.position.set(0, -0.12, 0.26);
    hammerShaft.rotation.x = Math.PI / 2;
    const hammerHead = box(0.24, 0.22, 0.36, 0x9aa5b8, 0xff6600, 0.35);
    hammerHead.position.set(0, -0.12, 0.5);
    actionArm.add(armMesh, hammerShaft, hammerHead);
  } else if (role === 'reforge') {
    // Lv.50 Sacred Reforge Grandmaster (Zoltun Kulle style floating Golden Mystic + Molten Rune Crucible!)
    const glowCol = unlocked ? 0xff9900 : 0x6e5a44;
    const crucibleBase = box(0.95, 0.65, 0.95, 0x33293a);
    crucibleBase.position.set(-0.62, 0.32, 0.32);
    const moltenCore = box(0.68, 0.35, 0.68, glowCol, glowCol, unlocked ? 1.8 : 0.4);
    moltenCore.position.set(-0.62, 0.72, 0.32);
    const runeCube = box(0.32, 0.32, 0.32, 0x2eff7a, 0x00ff66, unlocked ? 1.6 : 0.2);
    runeCube.position.set(-0.62, 1.28, 0.32);
    runeCube.rotation.set(0.6, 0.6, 0.4);
    runeCube.name = 'floating_prop';
    root.add(crucibleBase, moltenCore, runeCube);
    if (unlocked) {
      const pt = new THREE.PointLight(0xffaa22, 2.8, 7);
      pt.position.set(-0.5, 1.4, 0.4);
      root.add(pt);
    }

    npcBody.position.set(0.35, 0.12, -0.15);
    const robe = box(0.54, 0.88, 0.4, 0x3d1e54);
    robe.position.y = 0.44;
    const goldTrim = box(0.24, 0.88, 0.43, 0xd4af37);
    goldTrim.position.y = 0.44;
    const shoulder = box(0.76, 0.2, 0.42, 0xd4af37);
    shoulder.position.y = 0.86;
    const hood = box(0.42, 0.42, 0.42, 0x271138);
    hood.position.y = 1.12;
    const eyes = box(0.24, 0.07, 0.06, 0xffcc33, 0xffaa00, 1.6);
    eyes.position.set(0, 1.12, 0.2);
    const crown = box(0.46, 0.16, 0.44, 0xf5c542, 0xff9900, 0.5);
    crown.position.y = 1.35;
    npcBody.add(robe, goldTrim, shoulder, hood, eyes, crown);

    actionArm.position.set(0.36, 0.82, 0.15);
    const orb = box(0.22, 0.22, 0.22, 0xff8800, 0xff5500, 1.5);
    actionArm.add(orb);
  } else if (role === 'talent') {
    // Elder Scholar Cain: Midnight Blue & Silver Robes, White Beard, Floating Astral Tome Pedestal!
    const lectern = box(0.52, 0.92, 0.52, 0x343d52);
    lectern.position.set(-0.58, 0.46, 0.35);
    const tome = box(0.48, 0.12, 0.36, 0x52b7ff, 0x2979ff, 1.4);
    tome.position.set(-0.58, 1.04, 0.35);
    tome.rotation.x = 0.35;
    tome.name = 'floating_prop';
    const pt = new THREE.PointLight(0x4fc3f7, 2.2, 6);
    pt.position.set(-0.55, 1.4, 0.4);
    root.add(lectern, tome, pt);

    npcBody.position.set(0.32, 0, -0.15);
    const robe = box(0.5, 0.86, 0.38, 0x1d2d50);
    robe.position.y = 0.43;
    const stole = box(0.2, 0.84, 0.41, 0xc0c8d8);
    stole.position.y = 0.43;
    const head = box(0.36, 0.35, 0.35, 0xe0b899);
    head.position.y = 1.04;
    const whiteBeard = box(0.32, 0.34, 0.18, 0xe8edf2);
    whiteBeard.position.set(0, 0.86, 0.16);
    const hair = box(0.38, 0.16, 0.38, 0xd8dee6);
    hair.position.set(0, 1.18, -0.02);
    npcBody.add(robe, stole, head, whiteBeard, hair);

    actionArm.position.set(0.34, 0.72, 0);
    const staff = box(0.08, 1.25, 0.08, 0x6d4c3d);
    staff.position.set(0, 0, 0.22);
    const starGem = box(0.2, 0.2, 0.2, 0x80d8ff, 0x40c4ff, 1.5);
    starGem.position.set(0, 0.68, 0.22);
    actionArm.add(staff, starGem);
  } else if (role === 'stash') {
    // Stash Quartermaster Merchant + Reinforced Gold-Trimmed Stash Chest!
    const chest = box(1.05, 0.72, 0.72, 0x6e4523);
    chest.position.set(-0.48, 0.36, 0.36);
    const trim = box(1.1, 0.16, 0.76, 0xe6b83a);
    trim.position.set(-0.48, 0.52, 0.36);
    const lock = box(0.18, 0.22, 0.8, 0xffd54f, 0xffb300, 0.5);
    lock.position.set(-0.48, 0.48, 0.36);
    root.add(chest, trim, lock);

    npcBody.position.set(0.45, 0, -0.15);
    const legs = box(0.42, 0.36, 0.26, 0x2b2623);
    legs.position.y = 0.18;
    const vest = box(0.48, 0.5, 0.34, 0x7a1f2e);
    vest.position.y = 0.6;
    const belt = box(0.52, 0.12, 0.38, 0xd4a237);
    belt.position.y = 0.42;
    const head = box(0.34, 0.34, 0.34, 0xe6bea3);
    head.position.y = 1.02;
    const cap = box(0.42, 0.18, 0.42, 0x591520);
    cap.position.y = 1.18;
    npcBody.add(legs, vest, belt, head, cap);

    actionArm.position.set(0.32, 0.72, 0.15);
    const lantern = box(0.2, 0.28, 0.2, 0xffd166, 0xffaa00, 1.4);
    lantern.position.set(0, -0.16, 0.18);
    actionArm.add(lantern);
  } else if (role === 'difficulty') {
    // Angelic World Tier Inquisitor (Tyrael-inspired Golden Armor + Luminous Wings + Obelisk!)
    const obelisk = box(0.56, 1.75, 0.56, 0x3b4252);
    obelisk.position.set(-0.62, 0.88, 0.22);
    const rune = box(0.3, 1.1, 0.6, 0xff6b24, 0xff4500, 1.3);
    rune.position.set(-0.62, 0.92, 0.22);
    root.add(obelisk, rune);

    npcBody.position.set(0.35, 0, -0.1);
    const plate = box(0.54, 0.86, 0.38, 0xcfd6e6);
    plate.position.y = 0.46;
    const tabard = box(0.26, 0.84, 0.42, 0xd4af37);
    tabard.position.y = 0.46;
    const hood = box(0.4, 0.4, 0.4, 0x1a1c24); // Dark void face under angelic hood!
    hood.position.y = 1.08;
    const wingL = box(0.75, 0.88, 0.1, 0xfff3c4, 0xffd54f, 1.5);
    wingL.position.set(-0.56, 1.05, -0.24);
    wingL.rotation.z = 0.28;
    const wingR = box(0.75, 0.88, 0.1, 0xfff3c4, 0xffd54f, 1.5);
    wingR.position.set(0.56, 1.05, -0.24);
    wingR.rotation.z = -0.28;
    npcBody.add(plate, tabard, hood, wingL, wingR);

    actionArm.position.set(0.36, 0.76, 0.2);
    const sword = box(0.12, 1.1, 0.16, 0xffe082, 0xffca28, 1.1);
    sword.position.y = 0.1;
    actionArm.add(sword);
  } else if (role === 'rift_warden') {
    // Orek Spectral Nephalem Rift Guardian standing beside the Abyssal Rift Portal
    npcBody.position.set(1.45, 0, 0.45);
    const armor = box(0.54, 0.88, 0.38, 0x2c3e5a, 0x4b2c82, 0.5);
    armor.position.y = 0.46;
    const helm = box(0.4, 0.4, 0.4, 0x3b4d6b);
    helm.position.y = 1.08;
    const visor = box(0.28, 0.08, 0.06, 0xc77dff, 0x9d4edd, 1.6);
    visor.position.set(0, 1.08, 0.2);
    npcBody.add(armor, helm, visor);

    actionArm.position.set(0.36, 0.75, 0.1);
    const pole = box(0.08, 1.55, 0.08, 0x7a8899);
    pole.position.y = 0.2;
    const blade = box(0.22, 0.38, 0.1, 0xc77dff, 0x9d4edd, 1.4);
    blade.position.y = 1.02;
    actionArm.add(pole, blade);
  } else if (role === 'sanctum_warden') {
    // 'sanctum_warden': Lv.50 Ancient Emerald Set Sanctum Guardian!
    const emCol = unlocked ? 0x00ff66 : 0x385948;
    npcBody.position.set(1.45, 0, 0.45);
    const armor = box(0.58, 0.92, 0.4, 0x16382b, emCol, unlocked ? 0.45 : 0.05);
    armor.position.y = 0.48;
    const pauldrons = box(0.84, 0.22, 0.44, 0xd4af37);
    pauldrons.position.y = 0.88;
    const helm = box(0.42, 0.42, 0.42, 0x1e4d3b);
    helm.position.y = 1.12;
    const horns = box(0.68, 0.14, 0.14, 0xd4af37);
    horns.position.y = 1.3;
    const visor = box(0.28, 0.08, 0.06, emCol, emCol, unlocked ? 1.8 : 0.4);
    visor.position.set(0, 1.12, 0.21);
    npcBody.add(armor, pauldrons, helm, horns, visor);

    actionArm.position.set(0.38, 0.78, 0.12);
    const glaive = box(0.14, 1.5, 0.16, emCol, emCol, unlocked ? 1.5 : 0.2);
    glaive.position.y = 0.25;
    actionArm.add(glaive);
  } else {
    // 'boss_hunter': Crimson-Gold Demon Slayer Warlord standing beside the BOSS Raid Portal!
    const raidCol = 0xff2a7a;
    npcBody.position.set(1.5, 0, 0.45);
    const armor = box(0.62, 0.95, 0.42, 0x3b0d1e, raidCol, 0.45);
    armor.position.y = 0.48;
    const cape = box(0.58, 0.82, 0.1, 0x6e0b2b);
    cape.position.set(0, 0.54, -0.24);
    const pauldrons = box(0.92, 0.24, 0.46, 0xf5b942, 0xff5500, 0.4);
    pauldrons.position.y = 0.9;
    const helm = box(0.44, 0.44, 0.44, 0x260915);
    helm.position.y = 1.14;
    const hornL = box(0.14, 0.36, 0.14, 0xf5b942);
    hornL.position.set(-0.3, 1.32, 0.05);
    hornL.rotation.z = 0.45;
    const hornR = box(0.14, 0.36, 0.14, 0xf5b942);
    hornR.position.set(0.3, 1.32, 0.05);
    hornR.rotation.z = -0.45;
    const visor = box(0.3, 0.09, 0.06, 0xff2a7a, 0xff2a7a, 1.9);
    visor.position.set(0, 1.14, 0.22);
    npcBody.add(armor, cape, pauldrons, helm, hornL, hornR, visor);

    actionArm.position.set(0.42, 0.8, 0.15);
    const greatBlade = box(0.2, 1.65, 0.28, 0xff2a7a, 0xff1744, 1.6);
    greatBlade.position.y = 0.3;
    actionArm.add(greatBlade);
  }

  // Give each station a recognizable profile from the overhead camera.
  const dyes: Record<CampNpcRole, number> = {
    blacksmith: 0x865235, reforge: 0x865b96, talent: 0x536c98, stash: 0x7b8054,
    difficulty: 0x703f47, rift_warden: 0xa75e42, sanctum_warden: 0x467763, boss_hunter: 0x893c50
  };
  facet(npcBody, 0.20, role === 'boss_hunter' ? 0.48 : 0.34, 0.22, dyes[role], 0, 0.88, -0.04);
  if (role === 'blacksmith' || role === 'stash') {
    facet(npcBody, 0.20, 0.28, 0.15, role === 'stash' ? 0xc8aa72 : 0x685853, 0, 1.24, 0);
  } else if (role === 'talent' || role === 'reforge') {
    facet(npcBody, 0.22, 0.42, 0.52, dyes[role], 0, 0.31, 0, 8);
  } else {
    const standard = box(0.055, 2.1, 0.055, 0xb89867);
    standard.position.set(-0.46, 1.07, -0.20);
    const pennon = facet(npcBody, 0.30, 0.03, 0.66, dyes[role], -0.66, 1.74, -0.20, 4);
    pennon.scale.z = 0.15;
    npcBody.add(standard);
  }
  dressStation(npcBody,role);
  return {
    root,
    npcBody,
    actionArm,
    role,
  };
}

/** Low-poly quadruped companions use the animated Fox GLB with procedural fallback! */
export function createSpiritFox(color:number):THREE.Group {
  const fox = forgePet('fox',color);
  coatFox(fox, color);
  return fox;
}

export function createPrismRam():MonsterRig {
  const root=new THREE.Group(),body=new THREE.Group(),weaponArm=new THREE.Group();
  root.add(body); body.add(weaponArm);
  const wool=new THREE.Mesh(new THREE.IcosahedronGeometry(.83,1),new THREE.MeshStandardMaterial({color:0x736494,flatShading:true,roughness:.68}));
  wool.position.y=1.16;body.add(wool);
  for(const x of [-.52,.52])for(const z of [-.31,.25]){
    const plate=facet(body,.2,.33,.29,0xc89fe5,x,1.52,z,5);
    plate.rotation.z=-x;
  }
  wool.scale.z=1.5;
  for(const x of [-0.46,0.46]){
    for(const z of [-0.58,0.58])facet(body,0.19,0.13,0.80,0x57496c,x,0.40,z);
    const horn=new THREE.Mesh(new THREE.TorusGeometry(0.36,0.11,5,9,Math.PI*1.7),
      new THREE.MeshStandardMaterial({color:x<0?0x6edccc:0xf4c475}));
    horn.position.set(x,2.01,0.85);horn.rotation.y=x<0?-0.35:0.35;body.add(horn);
  }
  const head=box(0.65,0.68,0.65,0x655174);head.position.set(0,1.75,0.9);body.add(head);
  for(const x of [-0.19,0.19]){const eye=box(0.12,0.09,0.06,0xffe89b,0xffce76,1);eye.position.set(x,1.82,1.24);body.add(eye);}
  const colors=[0xef7791,0xf5be71,0xa4dca0,0x88d6f0,0xb59cf0];
  colors.forEach((c,i)=>facet(body,0,0.19,0.44,c,0,1.81,-0.74+i*0.29,4));
  const mats:THREE.MeshStandardMaterial[]=[];
  body.traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)mats.push(o.material);});
  return {root,body,weaponArm,mats};
}

export function createMythicPet(dragon:boolean,color:number):THREE.Group {
  return forgePet(dragon?'dragon':'chimera',color);
}

export function createArchiveWings(kind:number, rainbow:boolean, wings:boolean):THREE.Group {
  const mantle=new THREE.Group();
  mantle.name='archive-wings';
  // Fallback position before GLB finishes loading; syncHeroBoneSockets snaps it onto the 'chest' bone!
  mantle.position.set(0,1.14,-0.24);
  const colors=rainbow?[0xff8fa0,0xffcb82,0x84e9d8,0x98acff,0xd7a6f0]:
    kind===1?[0x7b392d,0xd08258,0xffc486]:[0x454875,0x7979bc,0xc1c3ff];
  for(const side of [-1,1]){
    const joint=new THREE.Group();
    joint.scale.x=side;
    // Slight backward sweep angle so feathers flare gracefully behind shoulders without clipping arms/weapons
    joint.rotation.y = -side * 0.24;
    mantle.add(joint);
    for(let i=0;i<8;i++){
      const feather=new THREE.Shape();
      feather.moveTo(0,0);
      feather.quadraticCurveTo(0.36,0.24,0.82-i*0.045,-0.03);
      feather.quadraticCurveTo(0.40,-0.17,0,0);
      const color=colors[i%colors.length];
      const mesh=new THREE.Mesh(new THREE.ShapeGeometry(feather),new THREE.MeshStandardMaterial({
        color,emissive:color,emissiveIntensity:0.32,side:THREE.DoubleSide,roughness:0.55}));
      mesh.position.set(0.09+i*0.068,0.26-i*0.11,-0.02-i*0.018);
      mesh.rotation.z=0.68-i*0.18;
      mesh.scale.setScalar(wings?1.35:0.68);
      joint.add(mesh);
    }
  }
  return mantle;
}

export function createSetRegalia(set:string):THREE.Group {
  const rig=new THREE.Group();
  rig.name='set-regalia';
  // Centered around shoulder-blade origin; syncHeroBoneSockets snaps it onto 'chest' (and halo onto 'head')!
  rig.position.set(0,1.12,-0.08);
  const palette:Record<string,number>={barb_wastes:0xc39c55,sorc_talrasha:0x77bbde,rogue_shadow:0x8c6bc7,
    barb_growth:0xd05f47,sorc_growth:0x73dbbd,rogue_growth:0x9dc768,prism_set:0xf597dd};
  const color=palette[set] ?? 0xc39c55;
  const gem = new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0.45,metalness:0.45,roughness:0.35});
  for (const side of [-1,1]){
    // Floating shoulder crystal shards positioned cleanly outside shoulders (no double-pauldron collision!)
    const shard=new THREE.Mesh(new THREE.OctahedronGeometry(set.endsWith('_growth')?0.15:0.11),gem);
    shard.position.set(side*0.44,0.10,-0.08);
    rig.add(shard);
  }
  if(set.startsWith('sorc') || set==='prism_set'){
    const headSocket = new THREE.Group();
    headSocket.name = 'set-regalia-head';
    headSocket.position.set(0, 0.52, -0.02);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(0.27,0.024,4,18),gem);
    halo.rotation.x = Math.PI * 0.42;
    headSocket.add(halo);
    rig.add(headSocket);
  } else {
    const crest=facet(rig,0.07,0.16,0.42,color,0,-0.06,-0.22,4);
    crest.scale.z=0.18;
  }
  return rig;
}
