import { animateScenery } from '../engine/sceneArt';
import { gameNumber } from '../data/gameNumber';
import {
  animateArtwork,
  buildHeroPhantomSnapshot,
  getHeroMuzzleWorldPos,
  playArtworkAttack,
  playArtworkClip,
  syncHeroBoneSockets,
} from '../engine/artwork';
import { disposeOwned } from '../engine/disposeOwned';
import { inscription, PETS } from '../data/mastery';
import { PetId } from '../types';
import { generateRainbowItem,saleGem,saleProtected,saleStone } from '../data/items';
import { createPrismRam,createSpiritFox,createMythicPet,createArchiveWings,createSetRegalia } from '../engine/models';
import * as THREE from 'three';
import {
  AccountSaveData,
  BiomeId,
  ComputedStats,
  HeroProfile,
  Item,
  Rarity,
  RuneDef,
  RuneId,
  SkillSlotId,
} from '../types';
import { CLASS_DEFS, MAX_HERO_LEVEL, xpRequiredForLevel } from '../data/classes';
import { calcMonsterAtk, calcMonsterHp, DIFFICULTY_CONFIGS } from '../data/difficulty';
import {
  computeHeroStats,
  feedGrowthItemSouls,
  formatItemDisplayName,
  generateGrowthSetItem,
  generateItem,
  generateSetItem,
  RARITY_META,
  shouldAutoSellItem,
  syncGrowthItemToHeroLevel,
} from '../data/items';
import {
  ARCHIVE_EFFECTS,
  archiveChoice,
  ordinaryRunePool,
  isArchiveRune,
  RUNE_DEFS,
  rollRuneChoices,
} from '../data/runes';
import { calcOfflineRewards, getCardBonuses, todayDateKey } from '../data/shop';
import { persistSaveData } from '../state/saveState';
import { SoundEngine } from '../engine/audio';
import { DioramaRenderer, ObstacleCell } from '../engine/dioramaRenderer';
import {
  CampNpcRig,
  createBrazierMesh,
  createCampNpcStation,
  createHeroRig,
  createMonsterRig,
  createPortalMesh,
  HeroRig,
  MonsterArchetype,
  MonsterRig,
} from '../engine/models';
import { BIOME_PALETTES } from '../engine/pixelTextures';
import { VfxManager } from '../engine/vfx';

// ==================== SHARED GPU GEOMETRIES & MATERIALS (ZERO ALLOCATION DROPS & PROJECTILES) ====================
const SHARED_ITEM_CUBE_GEO = new THREE.BoxGeometry(0.36, 0.28, 0.36);
const SHARED_CURRENCY_GEO = new THREE.BoxGeometry(0.24, 0.24, 0.24);
const SHARED_BEAM_CYL_GEO = new THREE.CylinderGeometry(0.45, 1.0, 1.0, 8);
const SHARED_DROP_RING_GEO = new THREE.RingGeometry(0.46, 0.72, 18);
SHARED_DROP_RING_GEO.rotateX(-Math.PI / 2);
const ENEMY_TELEGRAPH_RING_GEO = new THREE.RingGeometry(0.94, 1, 48);
ENEMY_TELEGRAPH_RING_GEO.rotateX(-Math.PI / 2);
const HERO_HAZARD_EDGE = 0.35;
const SHARED_PRIMAL_OUTER_RING_GEO = new THREE.RingGeometry(0.82, 1.05, 20);
SHARED_PRIMAL_OUTER_RING_GEO.rotateX(-Math.PI / 2);
const SHARED_DROP_HALO_GEO = new THREE.CircleGeometry(1.15, 16);
SHARED_DROP_HALO_GEO.rotateX(-Math.PI / 2);

const SHARED_PROJ_SMALL_GEO = new THREE.ConeGeometry(0.11,0.58,5).rotateX(Math.PI/2);
const SHARED_PROJ_BIG_GEO = new THREE.IcosahedronGeometry(0.29,1).scale(0.85,0.85,1.18);
const SHARED_ENEMY_PROJ_GEO = new THREE.OctahedronGeometry(0.21,0).scale(0.81,0.81,1.28);
const SHARED_ORBIT_BLADE_GEO = new THREE.LatheGeometry([
  new THREE.Vector2(0,-0.08),new THREE.Vector2(0.044,-0.05),new THREE.Vector2(0.038,0.03),
  new THREE.Vector2(0.13,0.07),new THREE.Vector2(0.05,0.12),new THREE.Vector2(0.071,0.26),
  new THREE.Vector2(0,0.59)
],4).rotateX(Math.PI/2);

// Distinct class projectile geometries (shared across all casts, zero GPU leaks!)
const SHARED_ORB_CORE_GEO = new THREE.SphereGeometry(0.18, 12, 10);
const SHARED_ORB_SHELL_GEO = new THREE.IcosahedronGeometry(0.30, 1);
const SHARED_ORB_RING_GEO = new THREE.TorusGeometry(0.38, 0.032, 6, 20);
const SHARED_ARROW_SHAFT_GEO = new THREE.CylinderGeometry(0.024, 0.024, 0.88, 6).rotateX(Math.PI / 2);
const SHARED_ARROW_HEAD_GEO = new THREE.ConeGeometry(0.09, 0.24, 4).rotateX(Math.PI / 2);
const SHARED_ARROW_FLETCH_GEO = new THREE.PlaneGeometry(0.18, 0.24);
const SHARED_WAVE_ARC_GEO = new THREE.RingGeometry(0.55, 1.05, 18, 1, -Math.PI * 0.42, Math.PI * 0.84).rotateX(-Math.PI / 2);
const SHARED_BLADE_SPIN_GEO = new THREE.ConeGeometry(0.12, 0.62, 4).rotateX(Math.PI / 2);
const SHARED_ARROW_WOOD_MAT = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.78 });
SHARED_ARROW_WOOD_MAT.userData.shared = true;
const SHARED_ORB_WHITE_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
SHARED_ORB_WHITE_MAT.userData.shared = true;

for (const g of [
  SHARED_ITEM_CUBE_GEO,
  SHARED_CURRENCY_GEO,
  SHARED_BEAM_CYL_GEO,
  SHARED_DROP_RING_GEO,
  ENEMY_TELEGRAPH_RING_GEO,
  SHARED_PRIMAL_OUTER_RING_GEO,
  SHARED_DROP_HALO_GEO,
  SHARED_PROJ_SMALL_GEO,
  SHARED_PROJ_BIG_GEO,
  SHARED_ENEMY_PROJ_GEO,
  SHARED_ORBIT_BLADE_GEO,
  SHARED_ORB_CORE_GEO,
  SHARED_ORB_SHELL_GEO,
  SHARED_ORB_RING_GEO,
  SHARED_ARROW_SHAFT_GEO,
  SHARED_ARROW_HEAD_GEO,
  SHARED_ARROW_FLETCH_GEO,
  SHARED_WAVE_ARC_GEO,
  SHARED_BLADE_SPIN_GEO,
]) {
  g.userData.shared = true;
}

const dropMatCache = new Map<string, THREE.Material>();
function getDropStdMat(hex: number, emissiveInt: number): THREE.MeshStandardMaterial {
  const k = `std_${hex}_${emissiveInt}`;
  let m = dropMatCache.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: emissiveInt,
    });
    m.userData.shared = true;
    dropMatCache.set(k, m);
  }
  return m;
}
function getDropBasicMat(hex: number, opacity: number): THREE.MeshBasicMaterial {
  const k = `bas_${hex}_${opacity}`;
  let m = dropMatCache.get(k) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    m.userData.shared = true;
    dropMatCache.set(k, m);
  }
  return m;
}

const MAX_GROUND_EQUIP_DROPS = 32;

interface Projectile {
  mesh: THREE.Object3D;
  kind?: 'orb' | 'arrow' | 'blade' | 'wave' | 'default';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  radius: number;
  life: number;
  pierce: number;
  hitIds: Set<number>;
  explosiveRadius?: number;
  gravityPull?: boolean;
  homing?: boolean;
  colorHex: number;
  chill?: boolean;
  basicAttack?: number;
  familiar?: boolean;
  homingTarget?: MonsterEntity;
  retargetAt?: number;
  damageSource?: DamageSource;
}

type DamageSource = 'hero' | 'familiar' | 'pet' | 'effect';
const TRAINING_TEST_SECONDS = 10;

interface GroundHazard {
  damageSource?: DamageSource;
  breakBoss?: MonsterEntity;
  pos: THREE.Vector3;
  radius: number;
  delay: number;
  maxDelay: number;
  damage: number;
  fromPlayer: boolean;
  colorHex: number;
  ringMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  dotDuration?: number;
  tickTimer?: number;
}

export interface MonsterEntity {
  id: number;
  name: string;
  archetype: MonsterArchetype;
  isElite: boolean;
  isBoss: boolean;
  affixes: string[];
  pos: THREE.Vector3;
  rig: MonsterRig;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  radius: number;
  attackCd: number;
  raidRole?: 'fire' | 'void';
  breakUntil?: number;
  breakAttackAt?: number;
  specialCd: number;
  hitFlash: number;
  chillTimer: number;
  chillStacks?: number;
  frozenTimer?: number;
  shatterUntil?: number;
  petBurnUntil?: number;
  petShredUntil?: number;
  burnStacks?: number;
  burnTimer?: number;
  deepBurnTimer?: number;
  bleedStacks?: number;
  bleedTimer?: number;
  shockStacks?: number;
  shockTimer?: number;
  poisonStacks?: number;
  poisonTimer: number;
  poisonDps: number;
  quagmireTimer?: number;
  entangleProgress?: number;
  entangledTimer?: number;
  corruptStacks?: number;
  corruptTimer?: number;
  dotTickTimer?: number;
  shieldTimer: number;
}

interface GroundDrop {
  id: number;
  kind: 'item' | 'gold' | 'ore' | 'voucher' | 'globe';
  pos: THREE.Vector3;
  velY: number;
  mesh: THREE.Group;
  labelEl?: HTMLDivElement;
  item?: Item;
  amount?: number;
}

type StationActionId =
  | 'rift_portal'
  | 'sanctum_portal'
  | 'boss_raid_portal' | 'hex_archive_portal'
  | 'blacksmith'
  | 'reforge'
  | 'talents'
  | 'stash'
  | 'difficulty'
  | 'training' | 'altar'
  | 'next_floor'
  | 'pet_keeper' | 'rainbow_portal' | 'return_camp';

interface InteractiveStation {
  id: StationActionId;
  title: string;
  subtitle: string;
  pos: THREE.Vector3;
  radius: number;
  mesh: THREE.Object3D;
  labelEl: HTMLDivElement;
  used?: boolean;
}

export interface WorldCallbacks {
  onStateChanged: () => void;
  onToast: (msg: string, tone?: 'info' | 'warn' | 'legendary') => void;
  onOpenPets: () => void;
  onOpenInventory: () => void;
  onOpenBlacksmith: () => void;
  onOpenReforge: () => void;
  onOpenTalents: () => void;
  onOpenStash: () => void;
  onOpenDifficulty: () => void;
  onPromptRuneChoices: (choices: RuneDef[]) => void;
}

const ELITE_AFFIX_POOL = ['熔火爆裂', '极寒冻气', '嗜血狂暴', '雷霆反射', '虚空护盾'];
const BOSS_NAMES: Record<Exclude<BiomeId, 'camp'>, string> = {
  crypt: '骸骨暴君 · 李奥瑞克之影',
  sanctum: '鲜血大主教 · 玛尔扎',
  forge: '深渊炎魔 · 阿兹莫丹',
  emerald_sanctum: '堕落圣殿大君 · 马萨伊尔',
  hex_archive: '回声典狱长',
  rainbow: '彩虹魔羊 · 七曜角王',
  boss_throne: '万魔之皇 · 炼狱迪亚波罗',
};

const RARITY_RANK_ORDER: Record<Rarity, number> = {
  common: 0,
  magic: 1,
  rare: 2,
  legendary: 3,
  mythic: 4,
  set: 5, rainbow: 6,
};

export class CombatWorld {
  public save: AccountSaveData;
  public renderer: DioramaRenderer;
  public sound: SoundEngine;
  public vfx: VfxManager;
  public floatingLayer: HTMLElement;
  public callbacks: WorldCallbacks;

  public mode: 'camp' | 'rift' | 'sanctum' | 'boss_raid' = 'camp';
  public biome: BiomeId = 'camp';
  public halfExtent = 11;
  public riftFloor = 1;
  public riftProgress = 0; // 0..100
  public bossSpawned = false;
  public bossDefeated = false;
  private raidHeraldsRemaining = 0;
  private milestone35Triggered = false;
  private milestone70Triggered = false;

  // Player runtime state
  public heroPos = new THREE.Vector3(0, 0, 2);
  public heroYaw = 0;
  public heroRig!: HeroRig;
  public stats!: ComputedStats;
  public hp = 200;
  public barrier = 0;
  public resource = 50;
  public maxResource = 100;
  public potions = 3;
  public maxPotions = 3;
  public potionKillCharge = 0;

  public cooldowns = { basic: 0, core: 0, dash: 0, ultimate: 0 };
  public buffAncestralTimer = 0;
  public buffShadowCritTimer = 0;
  public buffFrenzyTimer = 0;
  public invulnTimer = 0;
  private barrierTick = 3.0;
  private frostPulseTick = 2.5;
  private phoenixChargesLeft = 0;

  private whirlBladeTick = 0;
  private setTornadoTick = 0;
  private growth4ProcTick = 0;
  private growth6DomainTick = 1.0;
  private hellfireCrownTick = 2.0;
  private fireTrailTick = 0;
  private barbAttackCounter = 0;
  private rogueShotCounter = 0;
  private isWhirlwinding = false;
  private orbitGroup = new THREE.Group();
  private orbitHitCooldown = new Map<number, number>();

  public paused = false;
  public uiPaused = false;

  // Entities
  private obstacles: ObstacleCell[] = [];
  public monsters: MonsterEntity[] = [];
  private projectiles: Projectile[] = [];
  private hazards: GroundHazard[] = [];
  private drops: GroundDrop[] = [];
  private stations: InteractiveStation[] = [];
  private braziers: THREE.Group[] = [];
  private campNpcs: CampNpcRig[] = [];

  private nextEntityId = 1;
  private spawnTimer = 0;
  private animClock = 0;

  // Input state
  private keys = new Set<string>();
  private mousePos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  private mouseButtons = { left: false, right: false };
  private aimPoint = new THREE.Vector3(0, 0, 0);

  constructor(
    save: AccountSaveData,
    renderer: DioramaRenderer,
    sound: SoundEngine,
    vfx: VfxManager,
    floatingLayer: HTMLElement,
    callbacks: WorldCallbacks
  ) {
    this.save = save;
    this.renderer = renderer;
    this.sound = sound;
    this.vfx = vfx;
    this.floatingLayer = floatingLayer;
    this.callbacks = callbacks;

    this.renderer.dynamicGroup.add(this.orbitGroup);
    this.applySettings();
    this.recomputeStats(true);
    this.rebuildHeroMesh();
    this.bindInputs();
    this.enterCamp();
  }

  public get hero(): HeroProfile {
    return this.save.heroes[this.save.activeClass];
  }

  /** Permanent Tower Blessings stored on the Hero — carried out of the tower and active everywhere! */
  private soulInfernoReady=0;
  private soulOceanReady=0;
  private soulShieldReady=0;
  private cloudUntil=0;
  private rhythmUntil=0;
  private rhythmStacks=0;
  private tapUntil=0;
  private tapStacks=0;
  private tapLastAttack=0;
  private tankStacks=0;
  private doubleReady=0;
  private awakenUntil = 0;
  private trueshotReady = 0;
  private bladeWaltzReady = 0;

  private laserReady = 0;
  private cerberus = {actor:0,hits:0,attacks:0,until:0,markedUntil:0,lastAttack:0};
  private weaponRhythm = 0;
  private attackSerial = 0;

  private trainingClock = 0;
  private trainingTest: { start: number; damage: Record<DamageSource, number>; saved: boolean } | null = null;

  public resetTrainingTest(): void {
    this.trainingClock = 0;
    this.trainingTest = null;
  }

  public isNearTrainingCourt(): boolean {
    const court = this.mode === 'camp' ? this.stations.find(station => station.id === 'training') : undefined;
    return !!court && this.heroPos.distanceToSquared(court.pos) <= 49;
  }

  public getTrainingStatus() {
    const test = this.trainingTest;
    if (!test) return null;
    const elapsed = Math.min(TRAINING_TEST_SECONDS, this.trainingClock - test.start);
    const total = Object.values(test.damage).reduce((sum, damage) => sum + damage, 0);
    return { ...test.damage, total, elapsed, duration: TRAINING_TEST_SECONDS, complete: elapsed >= TRAINING_TEST_SECONDS };
  }

  private recordTrainingHit(source: DamageSource, damage: number): void {
    const test = this.trainingTest ??= {
      start: this.trainingClock,
      damage: { hero: 0, familiar: 0, pet: 0, effect: 0 },
      saved: false,
    };
    if (this.trainingClock - test.start < TRAINING_TEST_SECONDS) test.damage[source] += damage;
  }

  public archiveRun: RuneId[] = [];
  public archiveDraft: RuneDef[] = [];
  public archiveRerolled = new Set<number>();
  private effectiveRunes: Partial<Record<RuneId,number>> = {};

  public get activeRunes(): Partial<Record<RuneId, number>> {
    if (!this.hero.permanentRunes) {
      this.hero.permanentRunes = {};
    }
    return this.effectiveRunes;
  }

  public get isDungeonMode(): boolean {
    return this.mode === 'rift' || this.mode === 'sanctum' || this.mode === 'boss_raid';
  }

  public getMaxReachedRiftFloor(): number {
    const d = this.save.selectedDifficulty;
    const fromCleared = (this.hero.highestRiftByDiff?.[d] ?? 0) + 1;
    const fromReached = this.hero.maxReachedRiftByDiff?.[d] ?? 1;
    return Math.max(1, fromCleared, fromReached);
  }

  public getSavedRiftFloor(): number {
    const d = this.save.selectedDifficulty;
    const maxFl = this.getMaxReachedRiftFloor();
    const saved = this.hero.savedRiftFloorByDiff?.[d] ?? maxFl;
    return Math.max(1, Math.min(maxFl, saved));
  }

  public setSavedRiftFloor(floor: number): void {
    const d = this.save.selectedDifficulty;
    const maxFl = this.getMaxReachedRiftFloor();
    const clamped = Math.max(1, Math.min(maxFl, floor));
    if (!this.hero.savedRiftFloorByDiff) {
      this.hero.savedRiftFloorByDiff = { 1: 1, 2: 1, 3: 1, 4: 1 };
    }
    this.hero.savedRiftFloorByDiff[d] = clamped;
    persistSaveData(this.save);
    if (this.mode === 'camp') {
      const st = this.stations.find((s) => s.id === 'rift_portal');
      if (st) {
        st.title = `🌀 裂隙守卫欧瑞克 · 第 ${clamped} 层`;
        st.subtitle = `记忆层数：第 ${clamped} 层 (最高 ${maxFl} 层) · BOSS掉扩张券`;
        const titleEl = st.labelEl.querySelector('.st-title');
        const subEl = st.labelEl.querySelector('.st-sub');
        if (titleEl) titleEl.textContent = st.title;
        if (subEl) subEl.textContent = st.subtitle;
      }
    }
    this.callbacks.onStateChanged();
  }

  public getMaxReachedSanctumFloor(): number {
    const fromCleared = (this.hero.highestSanctumFloor ?? 0) + 1;
    const fromReached = this.hero.maxReachedSanctumFloor ?? 1;
    return Math.max(1, fromCleared, fromReached);
  }

  public getSavedSanctumFloor(): number {
    const maxFl = this.getMaxReachedSanctumFloor();
    const saved = this.hero.savedSanctumFloor ?? maxFl;
    return Math.max(1, Math.min(maxFl, saved));
  }

  public setSavedSanctumFloor(floor: number): void {
    const maxFl = this.getMaxReachedSanctumFloor();
    const clamped = Math.max(1, Math.min(maxFl, floor));
    this.hero.savedSanctumFloor = clamped;
    persistSaveData(this.save);
    if (this.mode === 'camp' && this.hero.level >= MAX_HERO_LEVEL) {
      const st = this.stations.find((s) => s.id === 'sanctum_portal');
      if (st) {
        st.title = `🟢 圣殿守望者 · 第 ${clamped} 层`;
        st.subtitle = `记忆层数：第 ${clamped} 层 (最高 ${maxFl} 层) · 掉落绿色套装`;
        const titleEl = st.labelEl.querySelector('.st-title');
        const subEl = st.labelEl.querySelector('.st-sub');
        if (titleEl) titleEl.textContent = st.title;
        if (subEl) subEl.textContent = st.subtitle;
      }
    }
    this.callbacks.onStateChanged();
  }

  public getMaxReachedBossRaidTier(): number {
    const fromCleared = (this.hero.highestBossRaidTier ?? 0) + 1;
    const fromReached = this.hero.maxReachedBossRaidTier ?? 1;
    return Math.max(1, fromCleared, fromReached);
  }

  public getSavedBossRaidTier(): number {
    const maxTier = this.getMaxReachedBossRaidTier();
    const saved = this.hero.savedBossRaidTier ?? maxTier;
    return Math.max(1, Math.min(maxTier, saved));
  }

  public setSavedBossRaidTier(tier: number): void {
    const maxTier = this.getMaxReachedBossRaidTier();
    const clamped = Math.max(1, Math.min(maxTier, tier));
    this.hero.savedBossRaidTier = clamped;
    persistSaveData(this.save);
    if (this.mode === 'camp') {
      const st = this.stations.find((s) => s.id === 'boss_raid_portal');
      if (st) {
        st.title = `☠️ 铁血讨伐统帅 · 第 ${clamped} 阶`;
        st.subtitle = `高难4.5x爆率 (最高 ${maxTier} 阶) · 掉普通/远古/太古成长套装`;
        const titleEl = st.labelEl.querySelector('.st-title');
        const subEl = st.labelEl.querySelector('.st-sub');
        if (titleEl) titleEl.textContent = st.title;
        if (subEl) subEl.textContent = st.subtitle;
      }
    }
    this.callbacks.onStateChanged();
  }

  public applySettings(): void {
    const s = this.save.settings;
    this.save.muted = s.muted;
    this.renderer.applyGraphicsSettings(s);
    this.sound.applySettings(s);
    this.vfx.particleMultiplier =
      s.particleDensity === 'high' ? 1.0 : s.particleDensity === 'medium' ? 0.58 : 0.28;
    this.vfx.showDamageNumbers = s.showDamageNumbers;
  }

  public setUiPaused(flag: boolean): void {
    this.uiPaused = flag;
    if (flag) {
      this.mouseButtons.left = false;
      this.mouseButtons.right = false;
      this.keys.clear();
    }
  }

  private getLoadoutRunes(hero: HeroProfile) {
    const r = { ...hero.permanentRunes };
    // Expand ARCHIVE_EFFECTS for ALL permanent LOL Hextech augments (not just hex_archive / seals!)
    for (const [id, count] of Object.entries(hero.permanentRunes ?? {}) as [RuneId, number][]) {
      if (!count || count <= 0) continue;
      const underlying = ARCHIVE_EFFECTS[id];
      if (underlying) {
        r[underlying] = Math.min(RUNE_DEFS[underlying].maxStacks, (r[underlying] ?? 0) + count);
      }
    }
    const seals = [...Object.values(hero.equipped).map(item => item?.archiveSeal), hero.wing?.archiveSeal];
    const cards = this.biome === 'hex_archive' ? [...this.archiveRun, ...seals] : seals;
    for (const id of cards) {
      if (!id || !isArchiveRune(id)) continue;
      r[id] = (r[id] ?? 0) + 1;
      const underlying = ARCHIVE_EFFECTS[id];
      if (underlying) {
        r[underlying] = Math.min(RUNE_DEFS[underlying].maxStacks, (r[underlying] ?? 0) + 1);
      }
    }
    return r;
  }

  private computeLoadoutStats(hero: HeroProfile, r: Partial<Record<RuneId, number>>) {
    const frenzyActive = this.buffFrenzyTimer > 0 ? r.combo_frenzy ?? 0 : 0;
    const barrierAtkBonus = this.barrier > 0 ? (r.sacred_barrier ?? 0) * 0.16 : 0;

    const runeBonuses = {
      pctAtk: (r.berserk_giant ?? 0) * 0.25 + frenzyActive * 0.2 + barrierAtkBonus,
      critRate: (r.crit_execution ?? 0) * 0.08 + (this.buffShadowCritTimer > 0 ? 0.2 : 0),
      critDmg: (r.crit_execution ?? 0) * 0.32,
      atkSpeed:
        (r.chrono_flux ?? 0) * 0.12 +
        frenzyActive * 0.12 +
        (this.buffAncestralTimer > 0 ? 0.35 : 0),
      moveSpeed: (r.chrono_flux ?? 0) * 0.06,
      cdr: (r.chrono_flux ?? 0) * 0.09,
      lifeSteal: (r.vampire_fang ?? 0) * 0.04,
      pctHp: (r.iron_fortress ?? 0) * 0.3,
      pctArmor: (r.iron_fortress ?? 0) * 0.35,
      dropBonus:
        (r.treasure_greed ?? 0) * 38 +
        (hero.level >= 50 && hero.activePet === 'star' && (hero.pets?.star ?? 0) > 0
          ? 8 + (hero.pets?.star ?? 1) * 3
          : 0),
      coreDmg: (r.core_overdrive ?? 0) * 0.28,
      archiveTempo: r.archive_tempo ?? 0,
      deft: !!r.archive_lol_deft,
      hexExtraCrit: (Number(!!r.archive_lol_siphon)+Number(!!r.archive_lol_rhythm)+Number(!!r.archive_lol_defend))*.25,
      hexAttackSpeed: (r.archive_lol_rhythm ? this.rhythmStacks*.06 : 0) + (r.archive_lol_tap ? .29+this.tapStacks*.015 : 0),
      hexSpeed: (r.archive_lol_tap ? this.tapStacks*.16 : 0) + (r.archive_lol_cloud ? (this.cloudUntil>this.animClock?1.42:.45):0),
      hexHealthPct: (r.archive_lol_goliath?.35:0) + (r.archive_lol_engine?this.tankStacks*.05:0),
      hexAtkPct: r.archive_lol_goliath?.18:0,
      hexHealthFlat: r.archive_lol_mind?3*this.maxResource:0,
      slowAndSteady: !!r.archive_lol_slow,
      coreCostRed: (r.core_overdrive ?? 0) * 0.06,
      ultDmg: (r.ult_cataclysm ?? 0) * 0.4,
    };
    return computeHeroStats(hero, runeBonuses);
  }

  public previewEquipment(item: Item) {
    const hero = {
      ...this.hero,
      equipped: structuredClone({ ...this.hero.equipped, [item.slot]: item }),
      shrine: structuredClone(this.hero.shrine),
    };
    const runes = this.getLoadoutRunes(hero);
    const stats = this.computeLoadoutStats(hero, runes);
    return {stats, familiarCap: this.getMaxFamiliars(stats, runes)};
  }

  public recomputeStats(healToFull = false): void {
    const prevMax = this.stats?.maxHp ?? 1;
    this.effectiveRunes = this.getLoadoutRunes(this.hero);
    this.stats = this.computeLoadoutStats(this.hero, this.effectiveRunes);
    if (healToFull) {
      this.hp = this.stats.maxHp;
    } else {
      const ratio = Math.min(1, this.hp / Math.max(1, prevMax));
      this.hp = Math.min(this.stats.maxHp, Math.max(1, Math.round(this.stats.maxHp * ratio)));
    }
    this.syncOrbitBlades();
  }

  private petGuardUntil = 0;
  private activeDash: {
    classId: 'barbarian' | 'sorcerer' | 'rogue';
    start: THREE.Vector3;
    dest: THREE.Vector3;
    elapsed: number;
    duration: number;
    nextGhostAt: number;
    hitIds: Set<number>;
    yaw: number;
  } | null = null;

  public isSkillAutoCast(slot: SkillSlotId): boolean {
    return Boolean(this.hero.autoCastSkills?.[slot]);
  }

  public toggleSkillAutoCast(slot: SkillSlotId): boolean {
    const map = (this.hero.autoCastSkills ??= {});
    map[slot] = !map[slot];
    this.callbacks.onStateChanged();
    return Boolean(map[slot]);
  }

  public isAllSkillsAutoCast(): boolean {
    const slots: SkillSlotId[] = ['basic', 'core', 'dash', 'ultimate'];
    return slots.every((s) => Boolean(this.hero.autoCastSkills?.[s]));
  }

  public toggleAllSkillsAutoCast(): boolean {
    const target = !this.isAllSkillsAutoCast();
    this.hero.autoCastSkills = {
      basic: target,
      core: target,
      dash: target,
      ultimate: target,
    };
    this.callbacks.onStateChanged();
    return target;
  }
  private petEntity: {
    id: PetId;
    mesh: THREE.Group;
    pos: THREE.Vector3;
    yaw: number;
    skillCd: number;
    moving: boolean;
  } | null = null;

  public rebuildHeroMesh(): void {
    if (this.heroRig) {
      disposeOwned(this.heroRig.root);
    }
    const weaponRarity = this.hero.equipped.weapon?.rarity ?? 'common';
    this.heroRig = createHeroRig(this.hero.classId, weaponRarity);
    const counts = new Map<string,number>();
    for(const item of Object.values(this.hero.equipped)){
      if(item?.setId) counts.set(item.setId,(counts.get(item.setId) ?? 0)+1);
    }
    const set = [...counts.entries()].sort((a,b)=>b[1]-a[1])[0];
    if (set && set[1]>=2) this.heroRig.body.add(createSetRegalia(set[0]));
    if (this.hero.wing || (set?.[0]==='prism_set'&&set[1]>=4))
      this.heroRig.body.add(createArchiveWings(this.hero.wing?.kind ?? 0, set?.[0] === 'prism_set', Boolean(this.hero.wing)));
    syncHeroBoneSockets(this.heroRig.body);
    this.heroRig.root.position.copy(this.heroPos);
    this.renderer.dynamicGroup.add(this.heroRig.root);
    this.syncCompanionPet(true);
  }

  public syncCompanionPet(snapNearHero = false): void {
    const petId = this.hero.activePet;
    const unlocked = this.hero.level >= 50 && petId && (this.hero.pets?.[petId] ?? 0) > 0;
    if (!unlocked || !petId) {
      if (this.petEntity) {
        disposeOwned(this.petEntity.mesh);
        this.petEntity = null;
      }
      return;
    }

    if (!this.petEntity || this.petEntity.id !== petId) {
      if (this.petEntity) {
        disposeOwned(this.petEntity.mesh);
      }
      const mesh =
        petId === 'dragon' || petId === 'chimera'
          ? createMythicPet(petId === 'dragon', PETS[petId].color)
          : createSpiritFox(PETS[petId].color);
      mesh.name = 'active-companion-pet';
      const spawnPos = this.getDesiredPetAnchor();
      mesh.position.copy(spawnPos);
      this.renderer.dynamicGroup.add(mesh);
      this.petEntity = {
        id: petId,
        mesh,
        pos: spawnPos,
        yaw: this.heroYaw,
        skillCd: 1.8,
        moving: false,
      };
      return;
    }

    if (snapNearHero) {
      this.petEntity.pos.copy(this.getDesiredPetAnchor());
      this.petEntity.mesh.position.copy(this.petEntity.pos);
    }
  }

  private getDesiredPetAnchor(): THREE.Vector3 {
    // Natural companion position: 1.65 tiles behind & slightly left of hero's facing direction
    const trailAngle = this.heroYaw - Math.PI * 0.74;
    const p = new THREE.Vector3(
      this.heroPos.x + Math.sin(trailAngle) * 1.65,
      0,
      this.heroPos.z + Math.cos(trailAngle) * 1.65
    );
    return this.clampToArena(p);
  }

  private updateCompanionPet(dt: number): void {
    if (!this.petEntity) return;
    const pet = this.petEntity;
    const petLv = this.hero.pets?.[pet.id] ?? 1;
    const desired = this.getDesiredPetAnchor();
    const toDesired = new THREE.Vector3().subVectors(desired, pet.pos);
    toDesired.y = 0;
    const dist = toDesired.length();

    // Blink catch-up if separated across arena / after portal or long dash
    if (dist > 8.5) {
      pet.pos.copy(desired);
      this.vfx.spawnBurst(pet.pos, PETS[pet.id].color, 6, 2.5, 0.12);
      pet.moving = false;
    } else if (dist > 0.22) {
      toDesired.normalize();
      const followSpeed = Math.min(
        this.stats.moveSpeed * 1.55,
        Math.max(this.stats.moveSpeed * 0.92, dist * 3.8)
      );
      const step = Math.min(dist, followSpeed * dt);
      pet.pos.addScaledVector(toDesired, step);
      this.clampToArena(pet.pos);
      const targetYaw = Math.atan2(toDesired.x, toDesired.z);
      let diff = targetYaw - pet.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      pet.yaw += diff * Math.min(1, dt * 10);
      pet.moving = step / Math.max(0.001, dt) > 0.75;
    } else {
      pet.moving = false;
    }

    pet.mesh.position.set(pet.pos.x, 0, pet.pos.z);
    pet.mesh.rotation.y = pet.yaw;
    animateArtwork(pet.mesh, dt, pet.moving);

    // Wing-flap & hover bob for Dragon; subtle gait bob for procedural Chimera
    const leftWing = pet.mesh.getObjectByName('left-wing');
    const rightWing = pet.mesh.getObjectByName('right-wing');
    if (leftWing && rightWing) {
      const flap = Math.sin(this.animClock * 11) * 0.48;
      leftWing.rotation.y = flap;
      rightWing.rotation.y = -flap;
      pet.mesh.position.y = 0.26 + Math.sin(this.animClock * 5.5) * 0.09;
    } else if (pet.id === 'chimera') {
      pet.mesh.position.y = pet.moving ? Math.abs(Math.sin(this.animClock * 12)) * 0.08 : 0;
    }

    // Active Companion Combat Skills (works in dungeons AND on Camp training dummy when close!)
    if (this.monsters.length === 0) return;
    let nearest: MonsterEntity | null = null;
    let bestD = this.mode === 'camp' ? 5.2 : 9.5;
    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      const d = m.pos.distanceTo(pet.pos);
      if (d < bestD) {
        bestD = d;
        nearest = m;
      }
    }
    if (!nearest) return;

    pet.skillCd -= dt;
    if (pet.skillCd > 0) return;

    // Turn pet toward target & play attack animation
    pet.yaw = Math.atan2(nearest.pos.x - pet.pos.x, nearest.pos.z - pet.pos.z);
    pet.mesh.rotation.y = pet.yaw;
    playArtworkAttack(pet.mesh);

    if (pet.id === 'ember') {
      pet.skillCd = 4.0;
      nearest.petBurnUntil = this.animClock + 4.2;
      const dir = new THREE.Vector3().subVectors(nearest.pos, pet.pos).normalize();
      this.spawnPlayerProjectile({
        origin: pet.pos.clone(),
        damageSource: 'pet',
        dir,
        speed: 16.5,
        damage: this.stats.atk * (1.2 + petLv * 0.18),
        radius: 0.3,
        life: 1.2,
        pierce: 2,
        homing: true,
        explosiveRadius: 1.7,
        colorHex: 0xff7838,
      });
    } else if (pet.id === 'moon') {
      pet.skillCd = 5.5;
      if (this.mode !== 'camp') {
        const heal = Math.max(1, Math.round(this.stats.maxHp * 0.06));
        this.hp = Math.min(this.stats.maxHp, this.hp + heal);
        const shield = Math.round(this.stats.maxHp * Math.min(0.45, 0.09 + petLv * 0.015));
        this.barrier = Math.max(this.barrier, shield);
        this.vfx.spawnShockwave(this.heroPos, 2.4, 0xb79cff, 0.28);
        this.vfx.spawnDamageText(this.heroPos, `🌙 +${gameNumber(heal)}`, 'heal');
      }
    } else if (pet.id === 'star') {
      pet.skillCd = 4.4;
      for (let i = 0; i < 3; i++) {
        const spread = (i - 1) * 0.26;
        const baseDir = new THREE.Vector3().subVectors(nearest.pos, pet.pos).normalize();
        const cos = Math.cos(spread);
        const sin = Math.sin(spread);
        const dir = new THREE.Vector3(
          baseDir.x * cos - baseDir.z * sin,
          0,
          baseDir.x * sin + baseDir.z * cos
        );
        this.spawnPlayerProjectile({
          origin: pet.pos.clone(),
          damageSource: 'pet',
          dir,
          speed: 18,
          damage: this.stats.atk * (0.95 + petLv * 0.14),
          radius: 0.26,
          life: 1.25,
          pierce: 2,
          homing: true,
          colorHex: 0xffe066,
        });
      }
    } else if (pet.id === 'dragon') {
      pet.skillCd = 3.8;
      const r = 3.4;
      this.vfx.spawnShockwave(nearest.pos, r, 0xff4d2a, 0.3, true);
      this.vfx.spawnBurst(nearest.pos, 0xff8844, 10, 4.5, 0.16);
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(nearest.pos) <= r + m.radius) {
          m.petShredUntil = this.animClock + 5.0;
          this.damageMonster(m, this.stats.atk * (2.2 + petLv * 0.28), 0.1, false, undefined, 'pet');
        }
      }
    } else if (pet.id === 'chimera') {
      pet.skillCd = 5.0;
      const r = 4.0;
      this.petGuardUntil = this.animClock + 3.5;
      this.vfx.spawnShockwave(pet.pos, r, 0x65d6b8, 0.32, true);
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(pet.pos) <= r + m.radius) {
          if (this.mode !== 'camp' && !m.isBoss) {
            m.pos.lerp(pet.pos, 0.32);
            m.rig.root.position.copy(m.pos);
          }
          m.chillTimer = Math.max(m.chillTimer, 3.0);
          this.damageMonster(m, this.stats.atk * (1.9 + petLv * 0.25), 0.08, false, undefined, 'pet');
        }
      }
    }
  }

  private orbitVisualCount = -1;

  private syncOrbitBlades(): void {
    const bladeCount = Math.min(10, (this.activeRunes.orbit_blades ?? 0) * 2);
    if (bladeCount === this.orbitVisualCount && this.orbitGroup.children.length === bladeCount) return;
    this.orbitVisualCount = bladeCount;
    while (this.orbitGroup.children.length > 0) {
      this.orbitGroup.remove(this.orbitGroup.children[0]);
    }
    if (!bladeCount) return;
    const mat = getDropStdMat(0x59f3ff, 1.3);
    for (let i = 0; i < bladeCount; i++) {
      const blade = new THREE.Mesh(SHARED_ORBIT_BLADE_GEO, mat);
      blade.scale.set(1.0, 0.57, 0.96);
      const ang = (i / bladeCount) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * 2.25, 0.72, Math.sin(ang) * 2.25);
      blade.rotation.y = -ang;
      this.orbitGroup.add(blade);
    }
  }

  private nextFamiliarImpactFx = 0;
  private readonly recentHitFx = new WeakMap<MonsterEntity, number>();
  private familiars: {
    hp: number;
    maxHp: number;
    nextShot: number;
    hasTarget?: boolean;
    mesh?: THREE.Group;
    rig?: MonsterRig;
    pos: THREE.Vector3;
    yaw: number;
  }[] = [];

  private getFamiliarMaxHp(): number {
    const cosmosBonus = 1 + (this.stats.talents.sorc_cosmos_mind ?? 0) * 0.08;
    const bannerBonus = 1 + (this.activeRunes.archive_lol_spirit_banner ?? 0) * 0.35;
    const mountainBonus = (this.activeRunes.archive_lol_mountain ?? 0) > 0 ? 1.3 : 1;
    const aspectBonus = this.stats.aspects.has('rainbow_sorc_summon') ? 1.3 : 1;
    return Math.max(100, Math.round(this.stats.maxHp * 0.85 * cosmosBonus * bannerBonus * mountainBonus * aspectBonus));
  }

  public getMaxFamiliars(stats = this.stats, runes = this.activeRunes): number {
    if (this.hero.classId !== 'sorcerer' || !stats.talents.sorc_key_familiars) return 0;
    const prism = stats.activeSetCounts.prism_set ?? 0;
    const setBonus = prism >= 6 ? 4 : prism >= 4 ? 2 : prism >= 2 ? 1 : 0;
    return Math.min(15, 3 + setBonus + (runes.archive_lol_astral_legion ?? 0) * 2 +
      (runes.archive_lol_soul_bond ?? 0) + (runes.prism_legion ?? 0) +
      Number(stats.aspects.has('rainbow_sorc_summon')));
  }

  private buildFamiliarMesh(): { grp: THREE.Group; rig: MonsterRig } {
    const isPrismatic = (this.stats.activeSetCounts.prism_set ?? 0) >= 6;
    const hasBanner = (this.activeRunes.archive_lol_spirit_banner ?? 0) > 0;
    const accent = isPrismatic ? 0xe879f9 : 0x6366f1;
    const rig = createMonsterRig('cultist', true, accent, 'familiar');
    const baseScale = hasBanner ? 1.18 : 0.96;
    rig.root.scale.setScalar(baseScale);

    // Subtle luminous celestial tint on cloned skeleton materials
    for (const mat of rig.mats) {
      mat.emissive.setHex(accent);
      mat.emissiveIntensity = isPrismatic ? 0.65 : 0.45;
      mat.userData.baseEmissive = accent;
      mat.userData.baseEmissiveInt = isPrismatic ? 0.65 : 0.45;
    }

    // Floating Astral Halo Crown above head
    const haloMat = new THREE.MeshBasicMaterial({
      color: isPrismatic ? 0xf5d0fe : 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(SHARED_ORB_RING_GEO, haloMat);
    halo.position.set(0, 2.05, 0);
    halo.rotation.x = Math.PI / 2;
    halo.scale.setScalar(0.95);
    halo.name = 'fam-halo';
    rig.root.add(halo);

    // Glowing Taunt / Quagmire Puddle Ring at feet
    const tauntDisc = new THREE.Mesh(SHARED_DROP_RING_GEO, getDropBasicMat(accent, 0.55));
    tauntDisc.position.y = 0.06;
    tauntDisc.scale.setScalar(hasBanner ? 1.95 : 1.45);
    rig.root.add(tauntDisc);

    return { grp: rig.root, rig };
  }

  private getTeamAuraMultipliers(): { dmgMult: number; rateMult: number; auraCount: number } {
    const r = this.activeRunes;
    let dmgMult = 1;
    let rateMult = 1;
    let auraCount = 0;
    if ((r.archive_lol_omni_soul ?? 0) > 0) { dmgMult += 0.35; auraCount++; }
    if ((r.archive_lol_symphony_war ?? 0) > 0) { dmgMult += 0.25; rateMult += 0.25; auraCount++; }
    if ((r.archive_lol_cloud ?? 0) > 0) { rateMult += 0.2; auraCount++; }
    if ((r.archive_lol_ocean ?? 0) > 0) { dmgMult += 0.15; auraCount++; }
    if ((r.archive_lol_inferno ?? 0) > 0) { dmgMult += 0.25; auraCount++; }
    if ((r.archive_lol_courage_colossus ?? 0) > 0) { dmgMult += 0.2; auraCount++; }
    if ((r.archive_lol_mountain ?? 0) > 0) { auraCount++; }
    if ((r.archive_lol_golden_spatula ?? 0) > 0) { dmgMult += 0.3; rateMult += 0.15; auraCount++; }
    if ((r.archive_lol_astral_legion ?? 0) > 0) {
      const s = r.archive_lol_astral_legion ?? 0;
      dmgMult += 0.4 * s;
      rateMult += 0.25 * s;
      auraCount++;
    }
    if ((r.archive_lol_spirit_banner ?? 0) > 0) {
      dmgMult += 0.3 * (r.archive_lol_spirit_banner ?? 0);
      auraCount++;
    }
    if ((r.prism_legion ?? 0) > 0) {
      dmgMult += 0.45 * (r.prism_legion ?? 0);
      auraCount++;
    }
    if (this.stats.aspects.has('rainbow_sorc_summon')) {
      dmgMult += 0.45;
      auraCount++;
    }
    return { dmgMult, rateMult, auraCount };
  }

  private clearStageEntities(): void {
    for (const f of this.familiars) {
      if (f.mesh) {
        this.renderer.dynamicGroup.remove(f.mesh);
        disposeOwned(f.mesh);
      }
    }
    this.familiars = [];
    this.weaponRhythm = 0;
    this.activeDash = null;
    if (this.heroRig) {
      this.heroRig.body.rotation.x = 0;
      this.heroRig.body.scale.setScalar(1);
    }

    this.cerberus = {actor:0,hits:0,attacks:0,until:0,markedUntil:0,lastAttack:0};
    for (const m of this.monsters) disposeOwned(m.rig.root);
    for (const p of this.projectiles) this.renderer.dynamicGroup.remove(p.mesh);
    for (const h of this.hazards) {
      this.renderer.vfxGroup.remove(h.ringMesh);
      this.renderer.vfxGroup.remove(h.fillMesh);
    }
    for (const d of this.drops) {
      this.renderer.dynamicGroup.remove(d.mesh);
      d.labelEl?.remove();
    }
    for (const s of this.stations) {
      disposeOwned(s.mesh);
      s.labelEl.remove();
    }
    for (const b of this.braziers) {
      disposeOwned(b);
    }
    this.monsters = [];
    this.projectiles = [];
    this.hazards = [];
    this.drops = [];
    this.stations = [];
    this.braziers = [];
    this.campNpcs = [];
    this.vfx.clearAll();
  }

  public checkStartupNotices(): void {
    if (this.save.compensationNotice) {
      const msg = this.save.compensationNotice;
      delete this.save.compensationNotice;
      persistSaveData(this.save);
      this.callbacks.onToast(msg, 'legendary');
    }

    const offline = calcOfflineRewards(this.save, this.hero.level);
    if (offline) {
      this.save.gold += offline.gold;
      this.save.ore += offline.ore;
      this.save.petCrystals = (this.save.petCrystals ?? 0) + offline.petCrystals;
      this.save.bloodGems = (this.save.bloodGems ?? 0) + offline.bloodGems;
      this.save.ascensionStones = (this.save.ascensionStones ?? 0) + offline.ascensionStones;
      this.save.inscriptionDust = (this.save.inscriptionDust ?? 0) + offline.inscriptionDust;
      this.grantXp(offline.xp);
      persistSaveData(this.save);
      const parts = [
        `离线 ${offline.minutes} 分钟`,
        `经验 +${gameNumber(offline.xp)}`,
        `金币 +${gameNumber(offline.gold)}`,
        `强化石 +${offline.ore}`,
        `宠物晶石 +${offline.petCrystals}`,
      ];
      if (offline.bloodGems > 0) parts.push(`秘血宝石 +${offline.bloodGems}`);
      if (offline.ascensionStones > 0) parts.push(`升华石 +${offline.ascensionStones}`);
      if (offline.inscriptionDust > 0) parts.push(`铭尘 +${offline.inscriptionDust}`);
      this.callbacks.onToast(`🌙 月卡离线挂机收益：${parts.join(' · ')}`, 'legendary');
    }
    this.callbacks.onStateChanged();
  }

  public claimSupplyBox(premium: boolean): void {
    const bonuses = getCardBonuses(this.save);
    if (!(premium ? bonuses.canClaimPremiumBox : bonuses.canClaimMonthlyBox)) return;
    if (premium) this.save.premiumBoxClaimDate = todayDateKey();
    else this.save.monthlyBoxClaimDate = todayDateKey();
    this.save.ore += premium ? 120 : 60;
    this.save.petCrystals = (this.save.petCrystals ?? 0) + (premium ? 12 : 6);
    this.save.ascensionStones = (this.save.ascensionStones ?? 0) + (premium ? 3 : 1);
    persistSaveData(this.save);
    this.callbacks.onToast('补给已领取 · 强化石、宠物晶石与升华石');
    this.callbacks.onStateChanged();
  }

  public enterCamp(): void {
    this.resetTrainingTest();
    this.rainbowOrigin = null;
    this.clearStageEntities();
    this.archiveRun = [];
    this.archiveDraft = [];
    this.tankStacks=0;
    this.mode = 'camp';
    this.biome = 'camp';
    this.halfExtent = 16;
    // NOTE: permanentRunes are KEPT when returning to Camp ("要能带出塔的")!
    this.paused = false;
    this.buffAncestralTimer = 0;
    this.buffShadowCritTimer = 0;
    this.buffFrenzyTimer = 0;
    this.barrier = 0;

    this.obstacles = this.renderer.buildSandboxBoard('camp', this.halfExtent);
    for (const [x,z] of [[-12.3,-11.5],[-3.3,-14],[4.1,-14.4],[12.6,-12.2],[14.8,-4.8]]) {
      for (const dx of [-1.35, 0, 1.35]) this.obstacles.push({x:x+dx, z, radius:1.32});
    }

    this.heroPos.set(0, 0, 1.8);
    this.recomputeStats(true);
    this.potions = this.maxPotions;
    this.resource = this.hero.classId === 'barbarian' ? 30 : this.maxResource;
    this.rebuildHeroMesh();

    const isLv50 = this.hero.level >= MAX_HERO_LEVEL;

    const fireSpots = [
      [0, 1.0],
      [-9, -9],
      [9, -9],
      [-9, 9],
      [9, 9],
    ];
    for (const [fx, fz] of fireSpots) {
      const br = createBrazierMesh(BIOME_PALETTES.camp.torchColor);
      br.position.set(fx, 0, fz);
      this.renderer.worldGroup.add(br);
      this.braziers.push(br);
    }

    const savedRiftFl = this.getSavedRiftFloor();
    const maxRiftFl = this.getMaxReachedRiftFloor();
    const savedSancFl = this.getSavedSanctumFloor();
    const maxSancFl = this.getMaxReachedSanctumFloor();
    const savedRaidTier = this.getSavedBossRaidTier();
    const maxRaidTier = this.getMaxReachedBossRaidTier();

    // 1. Standard Abyssal Rift Portal + Rift Guardian Orek NPC
    const riftGroup = new THREE.Group();
    const riftPortal = createPortalMesh(0x9b4dff);
    const orekNpc = createCampNpcStation('rift_warden', true);
    riftGroup.add(riftPortal, orekNpc.root);
    riftGroup.position.set(-6.0, 0, -5.2);
    this.campNpcs.push(orekNpc);
    this.addStation({
      id: 'rift_portal',
      title: `🌀 裂隙守卫欧瑞克 · 第 ${savedRiftFl} 层`,
      subtitle: `记忆层数：第 ${savedRiftFl} 层 (最高 ${maxRiftFl} 层) · BOSS掉扩张券`,
      pos: new THREE.Vector3(-6.0, 0, -5.2),
      radius: 2.3,
      mesh: riftGroup,
    });

    // 1.5 NEW: Crimson BOSS Raid Portal + Demon Slayer Warlord NPC (Drops Evolving Growth Sets!)
    const raidGroup = new THREE.Group();
    const raidPortal = createPortalMesh(0xff1e6e);
    const raidNpc = createCampNpcStation('boss_hunter', true);
    raidGroup.add(raidPortal, raidNpc.root);
    raidGroup.position.set(0, 0, -6.5);
    this.campNpcs.push(raidNpc);
    this.addStation({
      id: 'boss_raid_portal',
      title: `☠️ 铁血讨伐统帅 · 第 ${savedRaidTier} 阶`,
      subtitle: `高难4.5x爆率 (最高 ${maxRaidTier} 阶) · 掉普通/远古/太古成长套装`,
      pos: new THREE.Vector3(0, 0, -6.5),
      radius: 2.35,
      mesh: raidGroup,
    });

    // 2. Lv.50 Endgame Set Sanctum Portal + Emerald Nephalem Warden NPC
    const sanctumGroup = new THREE.Group();
    const sanctumPortal = createPortalMesh(isLv50 ? 0x00ff66 : 0x2d4a3a);
    const sanctumNpc = createCampNpcStation('sanctum_warden', isLv50);
    sanctumGroup.add(sanctumPortal, sanctumNpc.root);
    sanctumGroup.position.set(6.0, 0, -5.2);
    this.campNpcs.push(sanctumNpc);
    this.addStation({
      id: 'sanctum_portal',
      title: isLv50 ? `🟢 圣殿守望者 · 第 ${savedSancFl} 层` : '🔒 远古翡翠圣殿 (Lv.50开启)',
      subtitle: isLv50
        ? `记忆层数：第 ${savedSancFl} 层 (最高 ${maxSancFl} 层) · 掉太古套装`
        : `当前 Lv.${this.hero.level}/50 · 满级解锁绿色套装副本`,
      pos: new THREE.Vector3(6.0, 0, -5.2),
      radius: 2.3,
      mesh: sanctumGroup,
    });

    // 3. Blacksmith Master Haedrig NPC
    const smithNpc = createCampNpcStation('blacksmith', true);
    smithNpc.root.position.set(-7.4, 0, -1.8);
    smithNpc.root.rotation.y = Math.PI * 0.22;
    this.campNpcs.push(smithNpc);
    this.addStation({
      id: 'blacksmith',
      title: '⚒️ 铁匠海德格 · 强化锻造',
      subtitle: '消耗强化石提升装备等级 [B]',
      pos: new THREE.Vector3(-7.4, 0, -1.8),
      radius: 2.2,
      mesh: smithNpc.root,
    });

    // 4. Lv.50 Reforge Grandmaster Kulle NPC
    const reforgeNpc = createCampNpcStation('reforge', isLv50);
    reforgeNpc.root.position.set(-7.2, 0, 4.4);
    reforgeNpc.root.rotation.y = Math.PI * 0.35;
    this.campNpcs.push(reforgeNpc);
    this.addStation({
      id: 'reforge',
      title: isLv50 ? '🔥 熔铸宗师库勒 · 神圣熔铸台' : '🔒 熔铸宗师库勒 (Lv.50开启)',
      subtitle: isLv50 ? '重铸觉醒远古/太古 · 铭刻第6词条 · +10突破' : `需达到 Lv.50 开启神圣熔铸系统`,
      pos: new THREE.Vector3(-7.2, 0, 4.4),
      radius: 2.2,
      mesh: reforgeNpc.root,
    });

    // 5. Elder Scholar Cain NPC
    const talentNpc = createCampNpcStation('talent', true);
    talentNpc.root.position.set(0, 0, -1.8);
    this.campNpcs.push(talentNpc);
    this.addStation({
      id: 'talents',
      title: '🌟 天命学者凯恩 · 天赋与海克斯',
      subtitle: '天赋树加点 & 查看携出塔外海克斯 [T]',
      pos: new THREE.Vector3(0, 0, -1.8),
      radius: 2.1,
      mesh: talentNpc.root,
    });

    const keeper = createCampNpcStation('talent',isLv50,'keeper');
    keeper.root.position.set(4.6,0,4.8);
    this.campNpcs.push(keeper);
    this.addStation({id:'pet_keeper',title:'驯灵师 · 宠物',subtitle:'50级开启 · 激活与培养',mesh:keeper.root,pos:keeper.root.position.clone(),radius:2.1});

    if (isLv50) {
      const archive = createPortalMesh(0x669de0);
      archive.position.set(-4.7,0,7);
      this.addStation({id:'hex_archive_portal',title:'海克斯秘闻',subtitle:'通关后可选择一项专属海克斯',
        mesh:archive,pos:archive.position.clone(),radius:2.1});
    }

    // 6. Stash Quartermaster Leah NPC
    const stashNpc = createCampNpcStation('stash', true);
    stashNpc.root.position.set(7.4, 0, -1.8);
    stashNpc.root.rotation.y = -Math.PI * 0.25;
    this.campNpcs.push(stashNpc);
    this.addStation({
      id: 'stash',
      title: '📦 储物管事莉娅 · 共享储物箱',
      subtitle: '跨职业存取远古/太古红装与绿装',
      pos: new THREE.Vector3(7.4, 0, -1.8),
      radius: 2.2,
      mesh: stashNpc.root,
    });

    // 7. Angelic World Tier Inquisitor NPC
    const diffNpc = createCampNpcStation('difficulty', true);
    diffNpc.root.position.set(-1.6, 0, 6.8);
    diffNpc.root.rotation.y = Math.PI * 0.85;
    this.campNpcs.push(diffNpc);
    this.addStation({
      id: 'difficulty',
      title: '🔥 审判天使 · 世界难度层级',
      subtitle: '冒险者 I ~ 折磨 IV 动态爆率',
      pos: new THREE.Vector3(-1.6, 0, 6.8),
      radius: 2.2,
      mesh: diffNpc.root,
    });

    // 8. Training Dummy (Tests full permanent blessings + gear + overflow stats!)
    const dummyRig = createMonsterRig('brute', false, 0xffaa33, 'training');
    const court=new THREE.Group();
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(2.13,2.23,.13,12),new THREE.MeshStandardMaterial({color:0x69563d,roughness:.93}));
    plinth.position.y=.04;court.add(plinth);
    const line=new THREE.Mesh(new THREE.RingGeometry(1.57,1.64,12),new THREE.MeshBasicMaterial({color:0xd4a764,side:THREE.DoubleSide}));
    line.rotation.x=-Math.PI/2;line.position.y=.12;court.add(line);
    const dummyPosition=new THREE.Vector3(-8.6,0,11.8);
    this.addStation({id:'training',title:'演武场 · 试炼木桩',subtitle:'点击前往 · 首次命中开始测伤',pos:dummyPosition.clone(),radius:1.8,mesh:court});
    dummyRig.root.position.copy(dummyPosition);
    this.renderer.dynamicGroup.add(dummyRig.root);
    this.monsters.push({
      id: this.nextEntityId++,
      name: '试炼木桩',
      archetype: 'brute',
      isElite: false,
      isBoss: false,
      affixes: ['无限生命 · 测试海克斯/套装/天赋伤害'],
      pos: dummyPosition,
      rig: dummyRig,
      hp: 999999999,
      maxHp: 999999999,
      atk: 0,
      speed: 0,
      radius: 0.7,
      attackCd: 999,
      specialCd: 999,
      hitFlash: 0,
      chillTimer: 0,
      poisonTimer: 0,
      poisonDps: 0,
      shieldTimer: 0,
    });

    this.callbacks.onStateChanged();
  }

  public enterHexArchive(): void {
    if (this.mode === 'camp' && this.hero.level >= 50 && !this.paused) {
      this.startExpedition('rift', 1, false, false, true);
    }
  }

  public startRift(floor?: number, continueFromPrevFloor = false): void {
    const targetFl = floor ?? this.getSavedRiftFloor();
    this.startExpedition('rift', targetFl, continueFromPrevFloor);
  }

  public startSanctum(floor?: number, continueFromPrevFloor = false): void {
    if (this.hero.level < MAX_HERO_LEVEL) {
      this.callbacks.onToast(
        `🔒 【远古翡翠圣殿】需角色达到 Lv.${MAX_HERO_LEVEL} 方可踏足（当前 Lv.${this.hero.level}）！`,
        'warn'
      );
      return;
    }
    const targetFl = floor ?? this.getSavedSanctumFloor();
    this.startExpedition('sanctum', targetFl, continueFromPrevFloor);
  }

  public startBossRaid(tier?: number, continueFromPrevFloor = false): void {
    const targetTier = tier ?? this.getSavedBossRaidTier();
    this.startExpedition('boss_raid', targetTier, continueFromPrevFloor);
  }

  private rainbowOrigin: { mode: 'rift' | 'sanctum' | 'boss_raid'; nextFloor: number } | null = null;

  private startExpedition(
    targetMode: 'rift' | 'sanctum' | 'boss_raid',
    floor: number,
    continueFromPrevFloor: boolean, rainbow = false, archive = false
  ): void {
    this.clearStageEntities();
    if (!rainbow) this.rainbowOrigin = null;
    if (!archive || !continueFromPrevFloor) this.archiveRun = [];
    this.archiveDraft = [];
    this.mode = targetMode;
    this.riftFloor = Math.max(1, floor);

    if (!rainbow && targetMode === 'boss_raid') {
      this.hero.maxReachedBossRaidTier = Math.max(this.getMaxReachedBossRaidTier(), this.riftFloor);
      this.hero.savedBossRaidTier = this.riftFloor;
    } else if (targetMode === 'sanctum') {
      this.hero.maxReachedSanctumFloor = Math.max(this.getMaxReachedSanctumFloor(), this.riftFloor);
      this.hero.savedSanctumFloor = this.riftFloor;
    } else if (targetMode === 'rift' && !archive) {
      const d = this.save.selectedDifficulty;
      if (!this.hero.maxReachedRiftByDiff) this.hero.maxReachedRiftByDiff = { 1: 1, 2: 1, 3: 1, 4: 1 };
      if (!this.hero.savedRiftFloorByDiff) this.hero.savedRiftFloorByDiff = { 1: 1, 2: 1, 3: 1, 4: 1 };
      this.hero.maxReachedRiftByDiff[d] = Math.max(this.getMaxReachedRiftFloor(), this.riftFloor);
      this.hero.savedRiftFloorByDiff[d] = this.riftFloor;
    }
    persistSaveData(this.save);

    this.riftProgress = 0;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.raidHeraldsRemaining = 0;
    this.milestone35Triggered = false;
    this.milestone70Triggered = false;
    this.phoenixChargesLeft = this.activeRunes.phoenix_rebirth ?? 0;

    if (targetMode === 'boss_raid') {
      this.biome = rainbow ? 'rainbow' : 'boss_throne';
    } else if (targetMode === 'sanctum') {
      this.biome = 'emerald_sanctum';
    } else {
      const biomes: ('crypt' | 'sanctum' | 'forge')[] = ['crypt', 'sanctum', 'forge'];
      this.biome = archive ? 'hex_archive' : biomes[(this.riftFloor - 1) % biomes.length];
    }

    this.halfExtent = targetMode === 'boss_raid' ? 12 : 14;
    this.obstacles = this.renderer.buildSandboxBoard(this.biome, this.halfExtent);

    if (targetMode === 'boss_raid') {
      this.heroPos.set(0, 0, 5.5);
    } else {
      this.heroPos.set(0, 0, 0);
    }
    this.heroRig.root.position.copy(this.heroPos);
    this.syncCompanionPet(true);
    this.recomputeStats(!continueFromPrevFloor);
    this.potions = this.maxPotions;

    const torchCoords =
      targetMode === 'boss_raid'
        ? [
            [-8, -8],
            [8, -8],
            [-8, 8],
            [8, 8],
            [0, -10],
            [0, 10],
            [-10, 0],
            [10, 0],
          ]
        : [
            [-9, -9],
            [9, -9],
            [-9, 9],
            [9, 9],
            [0, -12],
            [0, 12],
            [-12, 0],
            [12, 0],
          ];
    const pal = BIOME_PALETTES[this.biome];
    for (const [tx, tz] of torchCoords) {
      const br = createBrazierMesh(pal.torchColor);
      br.position.set(tx, 0, tz);
      this.renderer.worldGroup.add(br);
      this.braziers.push(br);
    }

    const angle = Math.random() * Math.PI * 2;
    const ax = targetMode === 'boss_raid' ? 0 : Math.round(Math.cos(angle) * 8);
    const az = targetMode === 'boss_raid' ? 8.5 : Math.round(Math.sin(angle) * 8);
    const altarCol =
      targetMode === 'boss_raid' ? 0xff3377 : targetMode === 'sanctum' ? 0x00ff77 : 0x38f2ff;
    const altarMesh = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.35, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x383e4c })
    );
    base.position.y = 0.18;
    const crystal = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.35, 0.55),
      new THREE.MeshStandardMaterial({
        color: altarCol,
        emissive: altarCol,
        emissiveIntensity: 1.5,
      })
    );
    crystal.position.y = 1.15;
    crystal.rotation.y = Math.PI / 4;
    altarMesh.add(base, crystal);
    altarMesh.position.set(ax, 0, az);

    if (archive) disposeOwned(altarMesh);
    else this.addStation({
      id: 'altar',
      title: '💠 古神海克斯祭坛',
      subtitle: '靠近自动触发（免按 [E]），永久带出塔外',
      pos: new THREE.Vector3(ax, 0, az),
      radius: 2.1,
      mesh: altarMesh,
    });

    if (targetMode === 'boss_raid') {
      if (rainbow) {
        this.spawnRiftBoss();
        this.callbacks.onStateChanged();
        return;
      }
      this.spawnBossRaidHeralds();
      this.callbacks.onToast(
        `☠️ 踏入【炼狱魔神王座 · 第 ${this.riftFloor} 阶】！难度上升、爆率 4.5x 暴涨，斩杀双子护法与万魔之皇必掉【普通/远古/太古 · 噬魂成长套装】！`,
        'legendary'
      );
    } else {
      this.spawnWave(targetMode === 'sanctum' ? 9 : 7);
      if (targetMode === 'sanctum') {
        this.callbacks.onToast(
          `🟢 踏入【远古翡翠圣殿 · 第 ${this.riftFloor} 层】！恶魔大幅强化，可爆出【普通/远古/太古】绿色套装与红装！`,
          'legendary'
        );
      } else {
        const diffCfg = DIFFICULTY_CONFIGS[this.save.selectedDifficulty];
        this.callbacks.onToast(
          `踏入【${pal.name} · 第 ${this.riftFloor} 层】（${diffCfg.name} ${diffCfg.roman}）`,
          'info'
        );
      }
    }
    this.callbacks.onStateChanged();
  }

  private addStation(cfg: Omit<InteractiveStation, 'labelEl'>): void {
    if (this.mode === 'camp') {
      const districts: Partial<Record<StationActionId,[number,number]>> = {
        rift_portal:[-10.3,-6.7],boss_raid_portal:[1.2,-10.9],sanctum_portal:[8.5,-8.9],
        hex_archive_portal:[-5.9,-10.1],blacksmith:[-11.7,-2.1],reforge:[-10.6,3.6],
        talents:[0,-4.6],pet_keeper:[11.1,4.7],stash:[11.1,-2.7],difficulty:[1.9,8.9],training:[-8.6,11.8]
      };
      const position=districts[cfg.id];
      if(position)cfg.pos.set(position[0],0,position[1]);
      cfg.mesh.position.x = cfg.pos.x;
      cfg.mesh.position.z = cfg.pos.z;
    }
    this.renderer.worldGroup.add(cfg.mesh);
    const el = document.createElement('div');
    el.className = 'world-station-label';
    if(this.mode==='camp')el.dataset.campArea=cfg.id==='training'?'combat':cfg.id==='pet_keeper'?'pets':cfg.id.endsWith('portal')?'travel':'services';
    el.innerHTML = `<div class="st-title">${cfg.title}</div><div class="st-sub">${cfg.subtitle}</div>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.activateStation(cfg.id);
    });
    this.floatingLayer.appendChild(el);
    this.stations.push({ ...cfg, labelEl: el });
  }

  private activateStation(id: StationActionId): void {
    if (this.paused) return;
    if (id === 'training') {
      if (this.mode !== 'camp') return;
      this.heroPos.copy(this.clampToArena(new THREE.Vector3(-7.1, 0, 10.1)));
      this.heroRig.root.position.copy(this.heroPos);
      this.resetTrainingTest();
      return;
    }
    if (id === 'rift_portal') {
      this.sound.playDash();
      this.startRift(undefined, false);
    } else if (id === 'boss_raid_portal') {
      this.sound.playDash();
      this.startBossRaid(undefined, false);
    } else if (id === 'sanctum_portal') {
      if (this.hero.level < MAX_HERO_LEVEL) {
        this.callbacks.onToast(
          `🔒 远古翡翠圣殿需达到 Lv.${MAX_HERO_LEVEL} 开启（当前 Lv.${this.hero.level}）！`,
          'warn'
        );
        return;
      }
      this.sound.playDash();
      this.startSanctum(undefined, false);
    } else if (id === 'rainbow_portal' && this.bossDefeated && this.isDungeonMode &&
               this.mode !== 'camp' && this.biome !== 'rainbow' && this.biome !== 'hex_archive' &&
               this.stations.some(st => st.id === id)) {
      this.rainbowOrigin = { mode: this.mode, nextFloor: this.riftFloor + 1 };
      this.startExpedition('boss_raid', this.riftFloor, true, true);
	} else if (id === 'hex_archive_portal' && this.mode === 'camp' && this.hero.level >= 50) {
      this.enterHexArchive();
    } else if (id === 'pet_keeper' && this.mode === 'camp') {
      this.callbacks.onOpenPets();
    } else if (id === 'blacksmith') {
      this.callbacks.onOpenBlacksmith();
    } else if (id === 'reforge') {
      this.callbacks.onOpenReforge();
    } else if (id === 'talents') {
      this.callbacks.onOpenTalents();
    } else if (id === 'stash') {
      this.callbacks.onOpenStash();
    } else if (id === 'difficulty') {
      this.callbacks.onOpenDifficulty();
    } else if (id === 'altar') {
      const st = this.stations.find((s) => s.id === 'altar' && !s.used);
      if (!st) return;
      st.used = true;
      st.labelEl.remove();
      disposeOwned(st.mesh);
      this.sound.playLevelUp();
      this.triggerRuneDraft();
    } else if (id === 'next_floor') {
      if (!this.bossDefeated) return;
      this.sound.playDash();
      if (this.biome === 'rainbow') {
        const origin = this.rainbowOrigin;
        if (origin) this.startExpedition(origin.mode, origin.nextFloor, true);
        return;
      }
      if (this.biome === 'hex_archive') {
        if (this.bossDefeated && this.riftFloor < 10) this.startExpedition('rift',this.riftFloor+1,true,false,true);
        return;
      }
      if (this.mode === 'boss_raid') {
        this.startBossRaid(this.riftFloor + 1, true);
      } else if (this.mode === 'sanctum') {
        this.startSanctum(this.riftFloor + 1, true);
      } else {
        this.startRift(this.riftFloor + 1, true);
      }
    } else if (id === 'return_camp') {
      this.sound.playDash();
      this.enterCamp();
    }
  }

  public rerollArchive(index:number):void {
    if (this.biome !== 'hex_archive' || !this.archiveDraft[index] || this.archiveRerolled.has(index)) return;
    const pick = archiveChoice([...this.archiveRun,...this.archiveDraft.map(r=>r.id)]);
    if (!pick) return;
    this.archiveRerolled.add(index);
    this.archiveDraft[index] = pick;
    this.callbacks.onPromptRuneChoices([...this.archiveDraft]);
  }

  public rerollNormalRuneDraft(cost = 10): boolean {
    if (this.biome === 'hex_archive') return false;
    const choices = rollRuneChoices(this.activeRunes, 3, (this.stats.activeSetCounts.prism_set ?? 0) >= 6);
    if (!choices.length) return false;
    if ((this.save.diamonds ?? 0) < cost) {
      this.callbacks.onToast(`💎 钻石不足！刷新海克斯需要 ${cost} 钻石。`, 'warn');
      return false;
    }
    this.save.diamonds = (this.save.diamonds ?? 0) - cost;
    persistSaveData(this.save);
    if (choices.length > 0) {
      this.callbacks.onPromptRuneChoices(choices);
      this.callbacks.onToast(`🔄 消耗 ${cost} 钻石，已刷新一组新海克斯！`, 'info');
    }
    this.callbacks.onStateChanged();
    return true;
  }

  public skipRuneDraft(): void {
    this.archiveDraft = [];
    this.paused = false;
    this.uiPaused = false;
    this.callbacks.onToast('⏭ 已跳过本次海克斯选择。', 'info');
    this.callbacks.onStateChanged();
  }

  public chooseRune(runeId: RuneId): void {
    // Only treat as a temporary single-run Hex Archive draft when actually inside hex_archive with an active draft
    if (this.biome === 'hex_archive') {
      if (!this.archiveDraft.some(card => card.id === runeId)) return;
      if (runeId === 'archive_lol_pandora') {
        const jackpot = Object.values(RUNE_DEFS).filter(r => r.id.startsWith('archive_lol_') && r.tier === 'ancient' && r.id !== runeId);
        const upgraded: RuneId[] = [];
        for (let i = 0; i <= this.archiveRun.length; i++) {
          const available = jackpot.filter(card => !upgraded.includes(card.id));
          if (available.length) upgraded.push(available[Math.floor(Math.random() * available.length)].id);
        }
        this.archiveRun = upgraded;
      } else {
        this.archiveRun.push(runeId);
      }
      this.archiveDraft = [];
      this.paused = false;
      this.recomputeStats();
      this.callbacks.onStateChanged();
      return;
    }

    if (isArchiveRune(runeId) || !RUNE_DEFS[runeId]) return;
    const legacy = this.hero.permanentRunes ??= {};
    if ((legacy[runeId] ?? 0) >= RUNE_DEFS[runeId].maxStacks) return;
    legacy[runeId] = (legacy[runeId] ?? 0) + 1;
    if (runeId === 'phoenix_rebirth' || ARCHIVE_EFFECTS[runeId] === 'phoenix_rebirth') {
      this.phoenixChargesLeft += 1;
    }
    this.archiveDraft = [];
    this.paused = false;
    this.uiPaused = false;
    this.recomputeStats(false);
    persistSaveData(this.save);
    this.sound.playLevelUp();
    this.vfx.spawnShockwave(this.heroPos, 3.5, 0x38f2ff, 0.35);
    this.callbacks.onToast('经典赐福已生效，可带出副本。', 'legendary');
    this.callbacks.onStateChanged();
  }

  private triggerRuneDraft(): void {
    const isRainbow6 = (this.stats.activeSetCounts.prism_set ?? 0) >= 6;
    const settings = this.save.settings;

    // Silent Auto-Reroll + Preferred Augment Picker (zero popup, zero combat interruption!)
    if (settings.autoHexEnabled) {
      const available = new Set(ordinaryRunePool(isRainbow6)
        .filter(rune => (this.activeRunes[rune.id] ?? 0) < rune.maxStacks).map(rune => rune.id));
      const prefs = (settings.autoHexPrefs ?? []).filter(id => available.has(id));
      const maxRerolls = Math.max(0, Math.min(200, Math.floor(settings.autoHexMaxRerolls ?? 30)));
      const tierRank = (t: string) => (t === 'ancient' ? 3 : t === 'epic' ? 2 : 1);

      let choices = rollRuneChoices(this.activeRunes, 3, isRainbow6);
      if (choices.length === 0) return;

      let rerollsUsed = 0;
      let matched: RuneDef | undefined;

      while (true) {
        if (prefs.length > 0) {
          matched = choices.find((c) => prefs.includes(c.id));
          if (matched) break;
        } else {
          break;
        }
        if (rerollsUsed >= maxRerolls || (this.save.diamonds ?? 0) < 10) break;
        this.save.diamonds = (this.save.diamonds ?? 0) - 10;
        rerollsUsed += 1;
        choices = rollRuneChoices(this.activeRunes, 3, isRainbow6);
      }

      const pick =
        matched ??
        [...choices].sort((a, b) => tierRank(b.tier) - tierRank(a.tier))[0];

      // Engrave silently WITHOUT pausing or opening the draft modal!
      this.chooseRune(pick.id);
      if (matched) {
        this.callbacks.onToast(
          `🤖 自动命中偏好【${pick.name}】${rerollsUsed > 0 ? `（刷新 ${rerollsUsed} 次 · -${rerollsUsed * 10}💎）` : '（免刷新）'}`,
          'legendary'
        );
      } else if (rerollsUsed > 0) {
        this.callbacks.onToast(
          `🤖 已自动刷新 ${rerollsUsed} 次未命中偏好，暂选【${pick.name}】`,
          'info'
        );
      } else {
        this.callbacks.onToast(`🤖 自动选取【${pick.name}】`, 'info');
      }
      return;
    }

    const choices = rollRuneChoices(this.activeRunes, 3, isRainbow6);
    if (choices.length === 0) return;
    if (settings.autoLegacyHex && !choices.some(r => r.id.startsWith('prism_'))) {
      this.chooseRune(choices[Math.floor(Math.random() * choices.length)].id);
      return;
    }
    this.paused = true;
    this.mouseButtons.left = false;
    this.mouseButtons.right = false;
    this.callbacks.onPromptRuneChoices(choices);
  }

  private readonly touchMove = new THREE.Vector2();

  public setTouchMovement(x: number, y: number): void {
    this.touchMove.set(x, y);
  }

  public clearInput(): void {
    this.touchMove.set(0, 0);
    this.keys.clear();
    this.mouseButtons.left = false;
    this.mouseButtons.right = false;
    this.isWhirlwinding = false;
  }

  private bindInputs(): void {
    window.addEventListener('blur', () => this.clearInput());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearInput();
    });
    document.getElementById('game-root')?.addEventListener('contextmenu', (event) => event.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable]'))) return;
      this.sound.unlock();
      if (e.repeat && (e.code === 'Space' || e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'KeyT')) return;
      this.keys.add(e.code);

      if (e.code === 'KeyI' || e.code === 'KeyC') {
        this.callbacks.onOpenInventory();
      } else if (e.code === 'KeyT') {
        this.callbacks.onOpenTalents();
      } else if (e.code === 'KeyB' && this.mode === 'camp') {
        this.callbacks.onOpenBlacksmith();
      } else if (e.code === 'Digit1' || e.code === 'KeyF') {
        if (!this.paused && !this.uiPaused) this.usePotion();
      } else if (e.code === 'KeyE') {
        if (!this.paused && !this.uiPaused) this.interactOrPickupNearest();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (!this.paused && !this.uiPaused) this.castDash();
      } else if (e.code === 'KeyR' && !e.repeat && !this.paused && !this.uiPaused) {
        this.castArchiveLaser();
      } else if (e.code === 'KeyQ') {
        if (!this.paused && !this.uiPaused) this.castUltimate();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('mousemove', (e) => {
      this.mousePos.x = e.clientX;
      this.mousePos.y = e.clientY;
    });

    this.renderer.canvas.addEventListener('mousedown', (e) => {
      this.sound.unlock();
      if (this.paused || this.uiPaused) return;
      this.mousePos.x = e.clientX;
      this.mousePos.y = e.clientY;
      if (e.button === 0) this.mouseButtons.left = true;
      if (e.button === 2) this.mouseButtons.right = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseButtons.left = false;
      if (e.button === 2) this.mouseButtons.right = false;
    });

    this.renderer.canvas.addEventListener(
      'wheel',
      (e) => {
        this.renderer.zoom(e.deltaY > 0 ? 1.2 : -1.2);
      },
      { passive: true }
    );
  }

  public castArchiveLaser():void {
    if (!this.activeRunes.archive_lol_laser || this.mode==='camp' || this.animClock<this.laserReady) return;
    this.laserReady=this.animClock+35;
    const point=this.aimPoint.clone();
    const target=this.monsters.find(monster=>monster.pos.distanceToSquared(point)<6.25);
    const damage=target?Math.min(target.maxHp*0.18,this.stats.atk*22):this.stats.atk*8;
    this.spawnPlayerMeteor(point,0xffad77,damage,2.5);
    this.spawnPersistentVortex(point,2.4,3.0,this.stats.atk*1.2,2.5);
  }

  public usePotion(): void {
    if (this.paused || this.potions <= 0 || this.hp >= this.stats.maxHp) return;
    this.potions -= 1;
    if(this.activeRunes.archive_lol_burn) {
      this.spawnPlayerMeteor(this.heroPos.clone(),0xf18b58,this.stats.atk*3);
      for(const monster of this.monsters)if(monster.pos.distanceToSquared(this.heroPos)<9)monster.chillTimer=Math.max(monster.chillTimer,1.8);
    }
    const heal = Math.round(this.stats.maxHp * 0.45);
    this.hp = Math.min(this.stats.maxHp, this.hp + heal);
    this.sound.playPotion();
    this.vfx.spawnBurst(this.heroPos, 0xff3355, 10, 2.8, 0.14);
    this.vfx.playPixel('heal', this.heroPos, 1.9, 0.52);
    this.vfx.spawnDamageText(this.heroPos, `+${gameNumber(heal)}`, 'heal');
    this.callbacks.onStateChanged();
  }

  public interactOrPickupNearest(): void {
    if (this.paused) return;
    let bestDrop: GroundDrop | null = null;
    let bestDist = 3.4;
    for (const d of this.drops) {
      if (d.kind !== 'item' && d.kind !== 'voucher') continue;
      const dist = d.pos.distanceTo(this.heroPos);
      if (dist < bestDist) {
        bestDist = dist;
        bestDrop = d;
      }
    }
    if (bestDrop) {
      this.pickupDrop(bestDrop);
      return;
    }

    for (const st of this.stations) {
      if (st.used) continue;
      if (st.pos.distanceTo(this.heroPos) <= st.radius + 1.1) {
        this.activateStation(st.id);
        return;
      }
    }
  }

  private sellItemDirectly(itm: Item, silent = false): void {
    this.save.bloodGems = (this.save.bloodGems ?? 0) + saleGem(itm);
    this.save.ascensionStones = (this.save.ascensionStones ?? 0) + saleStone(itm);
    this.save.gold += itm.sellValue;
    this.save.ore += itm.salvageOre;
    if (!silent) {
      this.vfx.spawnDamageText(
        this.heroPos,
        `自动出售 +💰${itm.sellValue} +💎${itm.salvageOre}`,
        'heal'
      );
    }
  }

  private pickupDrop(drop: GroundDrop): void {
    const idx = this.drops.indexOf(drop);
    if (idx < 0) return;

    if (drop.kind === 'item' && drop.item) {
      // Check Pickup Auto-Sell settings first!
      if (shouldAutoSellItem(drop.item, this.save.settings)) {
        this.sellItemDirectly(drop.item, false);
        this.sound.playCoin();
      } else {
        if (this.hero.backpack.length >= this.hero.maxBackpack) {
          this.callbacks.onToast(
            '背包已满！可用扩张券无限扩容，或在背包开启【拾取自动出售】！',
            'warn'
          );
          return;
        }
        drop.item.isNew = true;
        this.hero.backpack.push(drop.item);
        this.sound.playCoin();
        const dispName = formatItemDisplayName(drop.item);
        const isHigh =
          drop.item.rarity === 'legendary' ||
          drop.item.rarity === 'mythic' ||
          drop.item.rarity === 'set';
        if (drop.item.qualityTier === 'primal') {
          this.callbacks.onToast(`🌟 拾取太古神装：${dispName}！`, 'legendary');
        } else if (isHigh) {
          this.callbacks.onToast(`拾取 [${RARITY_META[drop.item.rarity].label}] ${dispName}`, 'legendary');
        }
      }
    } else if (drop.kind === 'voucher') {
      const amt = drop.amount ?? 1;
      this.save.expansionVouchers += amt;
      this.sound.playLevelUp();
      this.callbacks.onToast(
        `📜 获得 BOSS 掉落：【背包扩张券 ×${amt}】！可在背包界面无限扩容格子！`,
        'legendary'
      );
    } else if (drop.kind === 'gold') {
      this.save.gold += drop.amount ?? 5;
      this.sound.playCoin();
    } else if (drop.kind === 'ore') {
      this.save.ore += drop.amount ?? 1;
      this.sound.playCoin();
    } else if (drop.kind === 'globe') {
      const heal = Math.round(this.stats.maxHp * 0.18);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.vfx.spawnDamageText(this.heroPos, `+${gameNumber(heal)}`, 'heal');
    }

    this.renderer.dynamicGroup.remove(drop.mesh);
    drop.labelEl?.remove();
    this.drops.splice(idx, 1);
    this.callbacks.onStateChanged();
  }

  private updateAim(): void {
    const hit = this.renderer.screenToGround(this.mousePos.x, this.mousePos.y);
    if (hit) {
      this.aimPoint.copy(hit);
      const dx = hit.x - this.heroPos.x;
      const dz = hit.z - this.heroPos.z;
      if (dx * dx + dz * dz > 0.01) {
        this.heroYaw = Math.atan2(dx, dz);
      }
    }
  }

  private getForwardDir(angleOffset = 0): THREE.Vector3 {
    const a = this.heroYaw + angleOffset;
    return new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  }

  private checkBarbTitanQuake(): void {
    if ((this.stats.talents.barb_key_quake ?? 0) <= 0) return;
    this.barbAttackCounter += 1;
    if (this.barbAttackCounter >= 4) {
      this.barbAttackCounter = 0;
      const r = 3.2;
      this.sound.playExplosion();
      this.vfx.spawnShockwave(this.heroPos, r, 0xff7722, 0.28, true);
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= r + m.radius) {
          this.damageMonster(m, this.stats.atk * 2.1, 0.1, false);
        }
      }
    }
  }

  private checkRogueBladeDance(): void {
    if ((this.stats.talents.rogue_key_bladedance ?? 0) <= 0) return;
    this.rogueShotCounter += 1;
    if (this.rogueShotCounter >= 4) {
      this.rogueShotCounter = 0;
      this.fireKnifeNova(this.heroPos, 8, this.stats.atk * 1.55, true);
    }
  }

  private checkPhantomEchoProc(): void {
    const stacks = this.activeRunes.phantom_echo ?? 0;
    if (stacks <= 0) return;
    if (Math.random() < Math.min(0.8, 0.16 + stacks * 0.08)) {
      this.spawnPlayerProjectile({
        dir: this.getForwardDir((Math.random() - 0.5) * 0.18),
        speed: 19,
        damage: this.stats.atk * (1.35 + stacks * 0.25),
        radius: 0.34,
        life: 1.1,
        pierce: 3,
        homing: true,
        colorHex: 0xc77dff,
      });
    }
  }

  private triggerGravityVortex(center: THREE.Vector3): void {
    const stacks = this.activeRunes.gravity_vortex ?? 0;
    if (stacks <= 0) return;
    const pullR = 4.6;
    this.vfx.spawnShockwave(center, pullR * 0.7, 0x9d4edd, 0.22);
    for (const m of [...this.monsters]) {
      if (this.mode === 'camp') continue;
      const dist = m.pos.distanceTo(center);
      if (dist <= pullR && dist > 0.4) {
        const pullStrength = m.isBoss ? 0.18 : 0.48;
        m.pos.lerp(center, pullStrength);
        m.rig.root.position.copy(m.pos);
        this.damageMonster(m, this.stats.atk * 0.85 * stacks, 0, false);
      }
    }
  }

  private triggerGrowthSet4Proc(): void {
    if (this.growth4ProcTick > 0) return;
    const barb4 = (this.stats.activeSetCounts.barb_growth ?? 0) >= 4;
    const sorc4 = (this.stats.activeSetCounts.sorc_growth ?? 0) >= 4;
    const rogue4 = (this.stats.activeSetCounts.rogue_growth ?? 0) >= 4;
    if (!barb4 && !sorc4 && !rogue4) return;

    if (barb4) {
      this.growth4ProcTick = 0.45;
      const r = 3.6;
      this.vfx.spawnShockwave(this.heroPos, r, 0xff2266, 0.26, true);
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= r + m.radius) {
          this.damageMonster(m, this.stats.atk * 3.1, 0.1, false);
        }
      }
      const heal = Math.max(1, Math.round(this.stats.maxHp * 0.03));
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
    } else if (sorc4) {
      this.growth4ProcTick = 0.42;
      for (let i = 0; i < 3; i++) {
        const spread = (i - 1) * 0.22;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 17,
          damage: this.stats.atk * 2.75,
          radius: 0.34,
          life: 1.3,
          pierce: 4,
          homing: true,
          colorHex: 0xc084fc,
        });
      }
    } else if (rogue4) {
      this.growth4ProcTick = 0.38;
      for (let i = 0; i < 2; i++) {
        const spread = (i - 0.5) * 0.16;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 21,
          damage: this.stats.atk * 2.85,
          radius: 0.3,
          life: 1.05,
          pierce: 3,
          explosiveRadius: 2.1,
          colorHex: 0xff4dff,
        });
      }
    }
  }

  private cerberusSpeed():number {
    if (!this.activeRunes.archive_lol_cerberus) return 1;
    if(this.animClock>=this.cerberus.until){this.cerberus.until=this.animClock+6;this.cerberus.attacks=0;}
    return ++this.cerberus.attacks<=3 ? 1.85:1;
  }
  private castBasic(): void {
    const def = CLASS_DEFS[this.hero.classId];
    const cdBase = def.skills.basic.cooldown / this.stats.atkSpeed;
    const basicAttack=++this.attackSerial;
    this.weaponRhythm = Math.min(3,this.weaponRhythm+1);
    this.cooldowns.basic = cdBase / this.cerberusSpeed() * (this.activeRunes.archive_lol_butter?.55:1);
    const gainMult =
      this.hero.classId === 'barbarian' && (this.stats.activeSetCounts.barb_wastes ?? 0) >= 2
        ? 1.5
        : 1.0;
    this.gainResource((def.skills.basic.resourceGain ?? 10) * gainMult);

    if (!playArtworkAttack(this.heroRig.body)) this.heroRig.rightArm.rotation.x = -1.25;
    const extraProj = this.activeRunes.multi_proj ?? 0;
    const extraPierce = this.activeRunes.pierce_prism ?? 0;
    const areaScale = 1 + extraPierce * 0.08;
    const bMult = this.stats.basicDmgMult;

    this.checkPhantomEchoProc();
    this.triggerGrowthSet4Proc();

    if (this.hero.classId === 'barbarian') {
      this.sound.playSlash();
      this.checkBarbTitanQuake();
      const range = 2.95 * areaScale;
      // Heavy two-handed overhead cleave arc + molten ground impact!
      playArtworkClip(this.heroRig.body, /2H_Melee_Attack_Chop|2H_Melee_Attack_Slice|Attack_Chop|Melee_Attack/i, 1.9);
      this.heroRig.body.rotation.x = 0.22;
      setTimeout(() => { if (!this.activeDash) this.heroRig.body.rotation.x = 0; }, 140);
      this.vfx.spawnOverheadCleave(this.heroPos, this.heroYaw, range, 0xff8c2b);

      const hasWave = this.stats.aspects.has('barb_cleave_wave');
      const bonusCrit = hasWave ? 0.15 : 0;

      const fwd = this.getForwardDir();
      for (const m of [...this.monsters]) {
        const toM = new THREE.Vector3().subVectors(m.pos, this.heroPos);
        const dist = toM.length();
        if (dist <= range + m.radius) {
          toM.normalize();
          if (fwd.dot(toM) > 0.12 || dist < 1.3) {
            m.rig.body.rotation.x = -0.18;
            this.damageMonster(m, this.stats.atk * 1.18 * bMult, bonusCrit, true,basicAttack);
          }
        }
      }
      this.damageNearbyCrates(this.heroPos, range);

      if (hasWave) {
        const count = 1 + extraProj;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 0.22;
          this.spawnPlayerProjectile({
            dir: this.getForwardDir(spread),
            speed: 15,
            damage: this.stats.atk * 0.95 * bMult,
            radius: 0.52,
            life: 0.55,
            pierce: 4 + extraPierce,
            colorHex: 0xff6b2b,
            kind: 'wave',
          });
        }
      }
    } else if (this.hero.classId === 'sorcerer') {
      this.sound.playArcane();
      const hasFlood = this.stats.aspects.has('sorc_chain_missile');
      if (hasFlood) this.gainResource(5);
      const count = 1 + (hasFlood ? 2 : 0) + extraProj;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.2;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 14.5,
          damage: this.stats.atk * (i === 0 ? 1.05 : 0.68) * bMult,
          radius: 0.34,
          life: 1.35,
          pierce: 1 + extraPierce,
          homing: true,
          colorHex: i === 0 ? 0x38bdf8 : 0x818cf8,
          kind: 'orb',
          basicAttack: i === 0 ? basicAttack : undefined,
        });
      }
    } else {
      this.sound.playBow();
      this.checkRogueBladeDance();
      const hasShadow4 = (this.stats.activeSetCounts.rogue_shadow ?? 0) >= 4;
      const count = 1 + extraProj + (hasShadow4 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.14;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 22,
          damage: this.stats.atk * 1.08 * bMult,
          radius: 0.28,
          life: 1.05,
          pierce: 2 + extraPierce,
          explosiveRadius: hasShadow4 ? 1.9 * areaScale : undefined,
          colorHex: hasShadow4 ? 0x00ff77 : 0x57ff9a,
          kind: 'arrow',
          basicAttack: i === 0 ? basicAttack : undefined,
        });
      }
    }
  }

  public get coreResourceCost(): number {
    return Math.max(2, Math.round(CLASS_DEFS[this.hero.classId].skills.core.resourceCost * (1 - this.stats.coreCostReduction)));
  }

  public get comboCharge():number {return this.weaponRhythm;}

  private castSpecializedCore(cost:number):boolean {
    const spec=this.hero.specialization;
    if (!spec || (this.hero.classId==='sorcerer' && (this.stats.talents.sorc_key_familiars ?? 0)>0)) return false;
    const charge=this.weaponRhythm;
    this.weaponRhythm=0;
    const scale=this.stats.atk*this.stats.coreDmgMult;
    if(spec==='breaker'&&this.hero.classId==='barbarian'){
      const direction=this.getForwardDir();
      const impact=this.heroPos.clone().addScaledVector(direction,1.85);
      this.vfx.spawnSlashArc(this.heroPos,this.heroYaw,4.1,0xffba78);
      this.vfx.spawnShockwave(impact,2.65,0xf6a76e,.30);
      this.sound.playExplosion();
      for (const m of [...this.monsters])if(m.pos.distanceToSquared(impact)<8.3)this.damageMonster(m,scale*(2.0+charge*.60),0,true);
      return true;
    }
    if(spec==='conduit'&&this.hero.classId==='sorcerer'){
      const target=this.monsters.filter(m=>m.hp>0&&m.pos.distanceToSquared(this.heroPos)<100)
        .sort((a,b)=>a.pos.distanceToSquared(this.aimPoint)-b.pos.distanceToSquared(this.aimPoint))[0];
      if(target){
        this.vfx.spawnLightningBolt(this.heroPos,target.pos,0x88caff);
        this.triggerChainLightning(target,4,(1.7+(charge===3?1.7:0))*this.stats.coreDmgMult);
        this.damageMonster(target,scale*(charge===3?3.4:1.7),0,true);
      }
      if(charge===3)this.gainResource(cost);
      return true;
    }
    if(spec==='trapper'&&this.hero.classId==='rogue'){
      const offset=this.aimPoint.clone().sub(this.heroPos);
      if(offset.length()>8)offset.setLength(8);
      const point=this.clampToArena(this.heroPos.clone().add(offset));
      this.spawnPlayerMeteor(point,0xa4d889,scale*3.1,.75);
      if(charge===3) for(const x of [-1.8,1.8])this.spawnPlayerMeteor(
        this.clampToArena(point.clone().add(new THREE.Vector3(x,0,.35))),0xc9e99a,scale*1.65,1.07);
      return true;
    }
    return false;
  }

  private castCore(): void {
    const def = CLASS_DEFS[this.hero.classId];
    const actualCost = this.coreResourceCost;
    if (this.resource < actualCost) {
      this.isWhirlwinding = false;
      return;
    }
    this.resource -= actualCost;
    const cd = (def.skills.core.cooldown * (1 - this.stats.cdr * 0.5)) / this.stats.atkSpeed;
    this.cooldowns.core = cd * (this.activeRunes.archive_lol_cheese?.55:1);
    const extraProj = this.activeRunes.multi_proj ?? 0;
    const extraPierce = this.activeRunes.pierce_prism ?? 0;
    const areaScale = 1 + extraPierce * 0.08;
    const cMult = this.stats.coreDmgMult;

    this.checkPhantomEchoProc();
    this.triggerGrowthSet4Proc();

    const meteorStacks = this.activeRunes.meteor_shower ?? 0;
    if (meteorStacks > 0 && Math.random() < Math.min(0.85, 0.3 + meteorStacks * 0.08)) {
      this.spawnPlayerMeteor(
        this.aimPoint.clone(),
        0xff5500,
        this.stats.atk * (2.2 + meteorStacks * 0.7)
      );
    }

    if(this.castSpecializedCore(actualCost)) return;
    if (this.hero.classId === 'barbarian') {
      this.isWhirlwinding = true;
      this.sound.playWhirlwind();
      this.checkBarbTitanQuake();
      const hasStorm = this.stats.aspects.has('barb_whirl_blades');
      const hasWastes4 = (this.stats.activeSetCounts.barb_wastes ?? 0) >= 4;
      const radius = (hasStorm ? 3.4 : 2.35) * areaScale;
      this.heroRig.body.rotation.y += Math.PI * 0.85;
      this.vfx.spawnWhirlwindRings(this.heroPos, radius, hasWastes4 ? 0x1aff7a : 0xff4d1a);
      this.vfx.spawnShockwave(this.heroPos, radius, hasWastes4 ? 0x1aff7a : 0xff4d1a, 0.2);

      if ((this.activeRunes.gravity_vortex ?? 0) > 0) {
        this.triggerGravityVortex(this.heroPos);
      }

      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= radius + m.radius) {
          this.damageMonster(m, this.stats.atk * 0.96 * cMult, 0, true);
          const heal = Math.max(1, Math.round(this.stats.maxHp * 0.014));
          this.hp = Math.min(this.stats.maxHp, this.hp + heal);
        }
      }
      this.damageNearbyCrates(this.heroPos, radius);

      if (hasStorm && this.whirlBladeTick <= 0) {
        this.whirlBladeTick = 0.32;
        const blades = Math.min(7, 2 + extraProj);
        for (let b = 0; b < blades; b++) {
          const ang = this.animClock * 5 + (b / blades) * Math.PI * 2;
          this.spawnPlayerProjectile({
            dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
            speed: 14,
            damage: this.stats.atk * 0.85 * cMult,
            radius: 0.35,
            life: 0.85,
            pierce: 3 + extraPierce,
            colorHex: 0xff3311,
            kind: 'blade',
          });
        }
      }

      if (hasWastes4 && this.setTornadoTick <= 0) {
        this.setTornadoTick = 0.28;
        for (let t = 0; t < 3; t++) {
          const ang = this.animClock * 3.8 + (t / 3) * Math.PI * 2;
          this.spawnPlayerProjectile({
            dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
            speed: 12.5,
            damage: this.stats.atk * 2.4,
            radius: 0.55,
            life: 1.05,
            pierce: 8 + extraPierce,
            colorHex: 0x00ff77,
            kind: 'wave',
          });
        }
      }
    } else if (this.hero.classId === 'sorcerer') {
      this.sound.playSlash();
      if (!playArtworkAttack(this.heroRig.body)) this.heroRig.rightArm.rotation.x = -1.2;

      if ((this.stats.talents.sorc_key_overload ?? 0) > 0 && Math.random() < 0.38) {
        this.gainResource(actualCost);
        this.spawnPlayerMeteor(this.aimPoint.clone(), 0x80d8ff, this.stats.atk * 2.2);
      }

      if ((this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 4) {
        this.spawnPlayerMeteor(this.aimPoint.clone(), 0x00ff77, this.stats.atk * 3.2);
        if (this.monsters.length > 0) {
          this.triggerChainLightning(this.monsters[0], 4);
        }
      }

      if ((this.stats.talents.sorc_key_familiars ?? 0) > 0) {
        const maxCap = this.getMaxFamiliars();
        if (this.familiars.length >= maxCap) {
          // Minions persist until killed! Re-casting RMB heals the most injured minion!
          const injured = this.familiars.reduce((a, b) => (a.hp / a.maxHp <= b.hp / b.maxHp ? a : b));
          const heal = Math.round(injured.maxHp * 0.45);
          injured.hp = Math.min(injured.maxHp, injured.hp + heal);
          this.vfx.spawnShockwave(injured.pos, 1.55, 0x38bdf8, 0.24, true);
          this.vfx.spawnDamageText(injured.pos, `💚 +${gameNumber(heal)}`, 'heal');
          this.sound.playArcane();
          return;
        }
        const { grp, rig } = this.buildFamiliarMesh();
        const spreadAng = (this.familiars.length * 1.9) + Math.random() * 0.4;
        const spawnPos = this.clampToArena(
          this.heroPos.clone().add(new THREE.Vector3(Math.sin(spreadAng) * 2.1, 0, Math.cos(spreadAng) * 2.1))
        );
        const famMaxHp = this.getFamiliarMaxHp();
        grp.position.copy(spawnPos);
        this.renderer.dynamicGroup.add(grp);
        this.familiars.push({
          hp: famMaxHp,
          maxHp: famMaxHp,
          nextShot: this.animClock + 0.18,
          mesh: grp,
          rig,
          pos: spawnPos.clone(),
          yaw: this.heroYaw,
        });
        this.vfx.spawnShockwave(spawnPos, 2.2, 0x818cf8, 0.28, true);
        this.vfx.playPixel('summon', spawnPos, 2.15, 0.58);
        this.vfx.spawnDamageText(this.heroPos, `🔮 星灵仆从 (${this.familiars.length}/${maxCap})`, 'notice');
        this.sound.playArcane();
        return;
      }
      const hasSplit = this.stats.aspects.has('sorc_split_fireball');
      const count = Math.min(11, 1 + (hasSplit ? 2 : 0) + extraProj);
      const expRadius = (hasSplit ? 3.1 : 2.35) * areaScale;

      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.2;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 14.5,
          damage: this.stats.atk * (i === 0 ? 1.95 : 1.25) * cMult,
          radius: 0.36,
          life: 1.3,
          pierce: 1 + extraPierce,
          explosiveRadius: expRadius,
          gravityPull: i === 0 && (this.activeRunes.gravity_vortex ?? 0) > 0,
          colorHex: 0xff5900,
          kind: 'orb',
        });
      }
    } else {
      this.sound.playBow();
      if (!playArtworkAttack(this.heroRig.body)) this.heroRig.rightArm.rotation.x = -1.1;
      this.checkRogueBladeDance();
      const hasShadowRain = this.stats.aspects.has('rogue_shadow_rain');
      const hasShadow4 = (this.stats.activeSetCounts.rogue_shadow ?? 0) >= 4;
      const count = Math.min(16, 5 + (hasShadowRain ? 4 : 0) + (hasShadow4 ? 4 : 0) + extraProj);
      const pierce = hasShadowRain ? 99 : 1 + extraPierce;

      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.11;
        this.spawnPlayerProjectile({
          dir: this.getForwardDir(spread),
          speed: 18.5,
          damage: this.stats.atk * 0.92 * cMult,
          radius: 0.26,
          life: 0.95,
          pierce,
          explosiveRadius: hasShadow4 && i % 2 === 0 ? 2.1 * areaScale : undefined,
          gravityPull: i === Math.floor(count / 2) && (this.activeRunes.gravity_vortex ?? 0) > 0,
          colorHex: hasShadow4 ? 0x00ff77 : hasShadowRain ? 0xb559ff : 0x35f284,
          kind: 'arrow',
        });
      }
    }
    this.callbacks.onStateChanged();
  }

  public castDash(overrideTarget?: THREE.Vector3): void {
    if (this.cooldowns.dash > 0 || this.activeDash) return;
    const def = CLASS_DEFS[this.hero.classId];
    const stride = this.activeRunes.archive_stride ?? 0;
    if (stride > 0) this.spawnPlayerMeteor(this.heroPos.clone(), 0x8accff, this.stats.atk * (1.4 + 0.6 * stride));
    this.cooldowns.dash =
      def.skills.dash.cooldown *
      (1 - this.stats.cdr) *
      (this.activeRunes.archive_lol_dashing ? 0.45 : 1) *
      (this.activeRunes.archive_lol_jam ? 0.55 : 1);
    if (def.skills.dash.resourceGain) this.gainResource(def.skills.dash.resourceGain);

    this.sound.playDash();
    this.invulnTimer = 0.5;
    const startPos = this.heroPos.clone();

    const targetPt = overrideTarget ?? this.aimPoint;
    const dir = new THREE.Vector3().subVectors(targetPt, this.heroPos);
    dir.y = 0;
    const dist = Math.min(5.4, Math.max(2.7, dir.length()));
    if (dir.lengthSq() < 0.001) dir.copy(this.getForwardDir());
    else dir.normalize();

    this.heroYaw = Math.atan2(dir.x, dir.z);
    this.heroRig.body.rotation.y = this.heroYaw;
    const dest = this.clampToArena(this.heroPos.clone().addScaledVector(dir, dist));

    if (this.activeRunes.archive_lol_earth) {
      for (let i = 1; i <= 3; i++) {
        this.spawnPlayerMeteor(startPos.clone().lerp(dest, i / 4), 0xe2a36b, this.stats.atk * 1.5, 0.35 + i * 0.17);
      }
    }
    if (this.activeRunes.archive_lol_snowball) {
      this.spawnPlayerProjectile({
        origin: startPos,
        dir,
        speed: 12,
        damage: this.stats.atk * 2.7,
        radius: 0.52,
        life: 1.0,
        pierce: 1,
        explosiveRadius: 2,
        colorHex: 0xc8f2ff,
        frost: true,
      });
    }

    if (this.hero.classId === 'rogue') {
      // 🏹 暗影游侠：360° 战术前空翻滚 + 翠紫幻影残像
      if (this.stats.aspects.has('rogue_dash_knives')) {
        this.fireKnifeNova(startPos, 8, this.stats.atk * 1.15);
      }
      playArtworkClip(this.heroRig.body, /Dodge_Forward/i, 2.2);
      const snap = buildHeroPhantomSnapshot(this.heroRig.body, startPos, this.heroYaw, 0x34d399, 0.25);
      this.vfx.spawnFadingObject(snap.group, snap.mat, 0.38);
      this.activeDash = {
        classId: 'rogue',
        start: startPos,
        dest,
        elapsed: 0,
        duration: 0.22,
        nextGhostAt: 0.045,
        hitIds: new Set(),
        yaw: this.heroYaw,
      };
    } else if (this.hero.classId === 'sorcerer') {
      // 🔮 秘术师：虚空黑洞奇点坍缩瞬移 + 星界折跃残响
      this.vfx.spawnBlackHoleSingularity(startPos, 2.3, 0.5);
      // Black hole pulls nearby monsters slightly inward at origin!
      for (const m of [...this.monsters]) {
        if (this.mode !== 'camp' && !m.isBoss && m.pos.distanceTo(startPos) <= 3.6) {
          m.pos.lerp(startPos, 0.32);
          m.rig.root.position.copy(m.pos);
        }
      }
      const echo = buildHeroPhantomSnapshot(this.heroRig.body, startPos, this.heroYaw, 0xa855f7, 0);
      this.vfx.spawnFadingObject(echo.group, echo.mat, 0.45);
      this.vfx.spawnLightningBolt(startPos, dest, 0xc084fc);
      this.vfx.spawnLightningBolt(startPos, dest, 0x67e8f9);
      this.activeDash = {
        classId: 'sorcerer',
        start: startPos,
        dest,
        elapsed: 0,
        duration: 0.14,
        nextGhostAt: 0.045,
        hitIds: new Set(),
        yaw: this.heroYaw,
      };
    } else {
      // ⚔️ 狂战士：蛮神铁血角冲直撞 + 烈焰幻影拖尾
      playArtworkClip(this.heroRig.body, /Running_B/i, 2.6);
      const snap = buildHeroPhantomSnapshot(this.heroRig.body, startPos, this.heroYaw, 0xff5500, 0.34);
      this.vfx.spawnFadingObject(snap.group, snap.mat, 0.38);
      this.vfx.spawnShockwave(startPos, 1.9, 0xff6b2b, 0.22, true);
      this.activeDash = {
        classId: 'barbarian',
        start: startPos,
        dest,
        elapsed: 0,
        duration: 0.23,
        nextGhostAt: 0.048,
        hitIds: new Set(),
        yaw: this.heroYaw,
      };
    }
    this.callbacks.onStateChanged();
  }

  private updateActiveDash(dt: number): void {
    if (!this.activeDash) return;
    const d = this.activeDash;
    d.elapsed += dt;
    const t = Math.min(1, d.elapsed / d.duration);
    const eased = d.classId === 'sorcerer' ? t * t * (3 - 2 * t) : 1 - Math.pow(1 - t, 1.65);

    this.heroPos.lerpVectors(d.start, d.dest, eased);
    this.clampToArena(this.heroPos);
    this.heroRig.root.position.copy(this.heroPos);
    this.heroYaw = d.yaw;
    this.heroRig.body.rotation.y = d.yaw;

    if (d.classId === 'rogue') {
      // Smooth 360° forward acrobatic somersault roll + emerald/violet phantom trail!
      this.heroRig.body.rotation.x = t * Math.PI * 2;
      this.heroRig.body.position.y = Math.sin(t * Math.PI) * 0.65;
      if (d.elapsed >= d.nextGhostAt && t < 0.96) {
        d.nextGhostAt += 0.05;
        const col = Math.round(t * 10) % 2 === 0 ? 0xa855f7 : 0x34d399;
        const ghost = buildHeroPhantomSnapshot(this.heroRig.body, this.heroPos, d.yaw, col, t * Math.PI * 2);
        this.vfx.spawnFadingObject(ghost.group, ghost.mat, 0.34);
      }
    } else if (d.classId === 'sorcerer') {
      // Compressed into an astral singularity streak zipping between two black holes!
      const warpSquash = Math.sin(t * Math.PI);
      this.heroRig.body.scale.set(1 - warpSquash * 0.78, 1 + warpSquash * 0.42, 1 - warpSquash * 0.78);
      this.heroRig.body.position.y = warpSquash * 0.45;
      if (d.elapsed >= d.nextGhostAt && t < 0.92) {
        d.nextGhostAt += 0.045;
        const ghost = buildHeroPhantomSnapshot(this.heroRig.body, this.heroPos, d.yaw, 0x818cf8, 0, 0.65);
        this.vfx.spawnFadingObject(ghost.group, ghost.mat, 0.3);
      }
    } else {
      // Barbarian Juggernaut Bull-Charge: leans forward, plows through enemies along the path, leaves molten phantoms!
      this.heroRig.body.rotation.x = 0.38;
      this.heroRig.body.position.y = 0.06;
      if (d.elapsed >= d.nextGhostAt && t < 0.96) {
        d.nextGhostAt += 0.052;
        const ghost = buildHeroPhantomSnapshot(this.heroRig.body, this.heroPos, d.yaw, 0xff6b2b, 0.38);
        this.vfx.spawnFadingObject(ghost.group, ghost.mat, 0.36);
        this.vfx.spawnBurst(this.heroPos, 0xff8c24, 3, 2.5, 0.12);
      }
      for (const m of [...this.monsters]) {
        if (d.hitIds.has(m.id) || m.hp <= 0) continue;
        if (m.pos.distanceTo(this.heroPos) <= 1.45 + m.radius) {
          d.hitIds.add(m.id);
          this.damageMonster(m, this.stats.atk * 0.85, 0.1, true);
          if (this.mode !== 'camp' && !m.isBoss) {
            const push = new THREE.Vector3().subVectors(m.pos, d.start).setY(0).normalize();
            m.pos.addScaledVector(push, 0.95);
            this.clampToArena(m.pos);
            m.rig.root.position.copy(m.pos);
          }
        }
      }
    }

    if (t >= 1) {
      this.activeDash = null;
      this.heroRig.body.rotation.x = 0;
      this.heroRig.body.position.y = 0;
      this.heroRig.body.scale.setScalar(1);

      if (d.classId === 'barbarian') {
        const hasQuake = this.stats.aspects.has('barb_quake_leap');
        const r = hasQuake ? 3.8 : 2.6;
        const dmg = this.stats.atk * (hasQuake ? 2.25 : 1.15);
        this.sound.playExplosion();
        this.renderer.triggerShake(0.32, 0.2);
        this.vfx.spawnShockwave(this.heroPos, r, 0xff8c24, 0.32, true);
        for (const m of [...this.monsters]) {
          if (m.pos.distanceTo(this.heroPos) <= r + m.radius) {
            this.damageMonster(m, dmg, 0, true);
            if (hasQuake) m.chillTimer = Math.max(m.chillTimer, 2.0);
          }
        }
        this.damageNearbyCrates(this.heroPos, r);
      } else if (d.classId === 'sorcerer') {
        playArtworkClip(this.heroRig.body, /Spellcast_Raise/i, 2.1);
        this.vfx.spawnBlackHoleSingularity(this.heroPos, 2.6, 0.48);
        for (const m of [...this.monsters]) {
          if (m.pos.distanceTo(this.heroPos) <= 2.7 + m.radius) {
            this.damageMonster(m, this.stats.atk * 1.35, 0.1, true);
          }
        }
      } else {
        this.buffShadowCritTimer = 2.6;
        this.recomputeStats(false);
        this.vfx.spawnShockwave(this.heroPos, 2.1, 0xa855f7, 0.24);
        this.vfx.spawnBurst(this.heroPos, 0x34d399, 10, 3.4, 0.14);
      }
    }
  }

  private runAutoCastSkills(): void {
    const auto = this.hero.autoCastSkills;
    if (!auto || (!auto.basic && !auto.core && !auto.dash && !auto.ultimate)) return;
    if (this.activeDash || this.monsters.length === 0) return;

    // Find nearest valid target (in Camp, only auto-cast when standing near the training dummy <= 5.5 tiles)
    const maxEngageRange = this.mode === 'camp' ? 5.5 : 13.0;
    let target: MonsterEntity | null = null;
    let bestD = maxEngageRange;
    for (const m of this.monsters) {
      if (m.hp <= 0) continue;
      const d = m.pos.distanceTo(this.heroPos);
      if (d < bestD) {
        bestD = d;
        target = m;
      }
    }
    if (!target) return;

    // Auto-aim at target unless player is manually holding left/right mouse buttons
    if (!this.mouseButtons.left && !this.mouseButtons.right) {
      this.aimPoint.copy(target.pos);
      const dx = target.pos.x - this.heroPos.x;
      const dz = target.pos.z - this.heroPos.z;
      if (dx * dx + dz * dz > 0.01) {
        this.heroYaw = Math.atan2(dx, dz);
      }
    }

    const ultRange =
      this.hero.classId === 'barbarian' ? 4.3 : this.hero.classId === 'sorcerer' ? 5.0 : 8.5;
    if (auto.ultimate && this.cooldowns.ultimate <= 0 && bestD <= ultRange) {
      this.castUltimate();
      return;
    }

    if (auto.dash && this.cooldowns.dash <= 0) {
      if (this.hero.classId === 'barbarian') {
        // Barbarian auto-charges directly into target!
        this.castDash(target.pos.clone());
        return;
      } else {
        // Sorcerer & Rogue auto-kite / tactical flank around target (~4.2 tiles orbit)
        const away = new THREE.Vector3().subVectors(this.heroPos, target.pos).setY(0);
        if (away.lengthSq() < 0.01) away.set(1, 0, 0);
        away.normalize();
        const side = new THREE.Vector3(-away.z, 0, away.x);
        const flank = this.clampToArena(
          target.pos.clone().addScaledVector(away, 3.4).addScaledVector(side, 2.4)
        );
        this.castDash(flank);
        return;
      }
    }

    if (auto.core && this.cooldowns.core <= 0 && this.resource >= this.coreResourceCost) {
      const isSummonBuild =
        this.hero.classId === 'sorcerer' && (this.stats.talents.sorc_key_familiars ?? 0) > 0;
      const needsSummon =
        !isSummonBuild ||
        this.familiars.length < this.getMaxFamiliars() ||
        this.familiars.some((f) => f.hp < f.maxHp * 0.55);
      const coreRange = this.hero.classId === 'barbarian' && !this.hero.specialization ? 3.5 : 11.5;
      if (needsSummon && bestD <= coreRange) {
        this.castCore();
        return;
      }
    }

    if (auto.basic && this.cooldowns.basic <= 0) {
      const basicRange = this.hero.classId === 'barbarian' ? 3.2 : 12.0;
      if (bestD <= basicRange) {
        this.castBasic();
      }
    }
  }

  public castUltimate(): void {
    if (this.cooldowns.ultimate > 0) return;
    const def = CLASS_DEFS[this.hero.classId];
    this.cooldowns.ultimate = def.skills.ultimate.cooldown * (1 - this.stats.cdr) * (this.activeRunes.archive_lol_ultimate ? 0.80:1);
    if(this.activeRunes.archive_lol_cloud){this.cloudUntil=this.animClock+4;this.recomputeStats(false);}
    if(this.activeRunes.archive_lol_ultimate){
      this.cooldowns.basic=this.cooldowns.core=this.cooldowns.dash=0;
      this.awakenUntil=this.animClock+6;
    }
    if (def.skills.ultimate.resourceGain) this.gainResource(def.skills.ultimate.resourceGain);
    const catStacks = this.activeRunes.ult_cataclysm ?? 0;
    if (catStacks > 0) {
      this.gainResource(15 + catStacks * 5);
    }
    const uMult = this.stats.ultDmgMult;

    const meteorStacks = this.activeRunes.meteor_shower ?? 0;
    if (meteorStacks > 0) {
      this.spawnPlayerMeteor(
        this.aimPoint.clone(),
        0xff5500,
        this.stats.atk * (2.2 + meteorStacks * 0.7)
      );
    }

    if (this.hero.classId === 'barbarian') {
      this.sound.playBossHorn();
      this.buffAncestralTimer = 7.5;
      this.recomputeStats(false);
      this.renderer.triggerShake(0.35, 0.24);
      this.vfx.spawnShockwave(this.heroPos, 4.2, 0xff2a2a, 0.38, true);
      this.vfx.spawnNovaPillars(this.heroPos, 3.8, 0xff9f1c, 8);
      this.vfx.spawnDamageText(this.heroPos, '先祖狂怒!', 'notice');
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= 4.2 + m.radius) {
          this.damageMonster(m, this.stats.atk * 2.1 * uMult, 0.15, true);
        }
      }
    } else if (this.hero.classId === 'sorcerer') {
      this.sound.playFrost();
      const radius = 5.0 * (1 + (this.activeRunes.pierce_prism ?? 0) * 0.08);
      this.vfx.spawnShockwave(this.heroPos, radius, 0x4deeea, 0.42, true);
      this.vfx.spawnNovaPillars(this.heroPos, radius * 0.72, 0x7df9ff, 10);
      this.vfx.playPixel('nova', this.heroPos, radius * 1.8, 0.62);
      this.vfx.spawnBurst(this.heroPos, 0x80f8ff, 14, 6.0, 0.18);
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= radius + m.radius) {
          m.chillTimer = 4.5;
          m.shatterUntil = this.animClock + 4.5;
          this.damageMonster(m, this.stats.atk * 2.85 * uMult, 0.1, true);
        }
      }
      if ((this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 4) {
        this.spawnPlayerMeteor(this.heroPos.clone(), 0x00ff77, this.stats.atk * 3.2);
      }
      if (this.stats.aspects.has('sorc_nova_echo')) {
        this.spawnPersistentVortex(this.heroPos.clone(), 3.6, 4.0, this.stats.atk * 0.95);
      }
    } else {
      this.sound.playSlash();
      const knives = Math.min(24, 14 + (this.activeRunes.multi_proj ?? 0) * 2);
      this.fireKnifeNova(this.heroPos, knives, this.stats.atk * 2.35 * uMult, true);
    }
    this.callbacks.onStateChanged();
  }

  private fireKnifeNova(origin: THREE.Vector3, count: number, dmg: number, poison = false): void {
    this.vfx.playPixel('slash', origin, 3.1, 0.36);
    this.vfx.spawnShockwave(origin, 3.0, 0x3be884, 0.25);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const p = this.spawnPlayerProjectile({
        origin,
        dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
        speed: 17,
        damage: dmg,
        radius: 0.3,
        life: 0.85,
        pierce: 5,
        colorHex: 0x48ff38,
        kind: 'blade',
      });
      if (poison) p.chill = true;
    }
  }

  private spawnPlayerMeteor(target: THREE.Vector3, colorHex = 0xff5500, customDmg?: number, delay = 0.52, damageSource?: DamageSource): void {
    const ringMesh = new THREE.Mesh(SHARED_DROP_RING_GEO, getDropBasicMat(colorHex, 0.8));
    ringMesh.scale.setScalar(3.4);
    ringMesh.position.set(target.x, 0.05, target.z);

    const fillMesh = new THREE.Mesh(SHARED_DROP_HALO_GEO, getDropBasicMat(colorHex, 0.25));
    fillMesh.position.set(target.x, 0.04, target.z);
    fillMesh.scale.setScalar(0.1);

    this.renderer.vfxGroup.add(ringMesh, fillMesh);
    this.hazards.push({
      pos: target,
      radius: 2.45,
      delay,
      maxDelay: delay,
      damage: customDmg ?? this.stats.atk * 2.6,
      fromPlayer: true,
      damageSource,
      colorHex,
      ringMesh,
      fillMesh,
    });
  }

  private spawnPersistentVortex(pos: THREE.Vector3, radius: number, duration: number, dps: number, wait=0): void {
    const ringMesh = new THREE.Mesh(SHARED_DROP_RING_GEO, getDropBasicMat(0x4deeea, 0.7));
    ringMesh.scale.setScalar(radius * 1.4);
    ringMesh.position.set(pos.x, 0.06, pos.z);

    const fillMesh = new THREE.Mesh(SHARED_DROP_HALO_GEO, getDropBasicMat(0x29b6f6, 0.2));
    fillMesh.scale.setScalar(radius * 0.85);
    fillMesh.position.set(pos.x, 0.05, pos.z);

    this.renderer.vfxGroup.add(ringMesh, fillMesh);
    this.hazards.push({
      pos,
      radius,
      delay: wait,
      maxDelay: 0.01,
      damage: dps * 0.5,
      fromPlayer: true,
      colorHex: 0x4deeea,
      ringMesh,
      fillMesh,
      dotDuration: duration,
      tickTimer: 0.1,
    });
  }

  private spawnPlayerProjectile(opts: {
    origin?: THREE.Vector3;
    dir: THREE.Vector3;
    speed: number;
    damage: number;
    radius: number;
    life: number;
    pierce: number;
    explosiveRadius?: number;
    gravityPull?: boolean;
    homing?: boolean;
    colorHex: number;
    frost?: boolean;
    basicAttack?: number;
    kind?: 'orb' | 'arrow' | 'blade' | 'wave' | 'default';
    familiarTarget?: MonsterEntity;
    damageSource?: DamageSource;
  }): Projectile {
    const kind =
      opts.kind ??
      (this.hero.classId === 'sorcerer'
        ? 'orb'
        : this.hero.classId === 'rogue'
          ? 'arrow'
          : 'wave');
    const stdMat = getDropStdMat(opts.colorHex, 1.5);
    const glowMat = getDropBasicMat(opts.colorHex, 0.48);

    let mesh: THREE.Object3D;
    if (opts.familiarTarget) {
      mesh = new THREE.Mesh(SHARED_ORB_CORE_GEO, getDropBasicMat(opts.colorHex, 0.92));
      mesh.scale.setScalar(opts.explosiveRadius ? 1.60 : 1.1);
    } else if (kind === 'orb') {
      const grp = new THREE.Group();
      const s = opts.explosiveRadius ? 1.48 : 1.0;
      const core = new THREE.Mesh(SHARED_ORB_CORE_GEO, SHARED_ORB_WHITE_MAT);
      const shell = new THREE.Mesh(SHARED_ORB_SHELL_GEO, glowMat);
      const ring = new THREE.Mesh(SHARED_ORB_RING_GEO, stdMat);
      ring.rotation.x = Math.PI * 0.36;
      ring.name = 'orb-ring';
      grp.add(core, shell, ring);
      grp.scale.setScalar(s);
      mesh = grp;
    } else if (kind === 'arrow') {
      const grp = new THREE.Group();
      const shaft = new THREE.Mesh(SHARED_ARROW_SHAFT_GEO, SHARED_ARROW_WOOD_MAT);
      const head = new THREE.Mesh(SHARED_ARROW_HEAD_GEO, stdMat);
      head.position.z = 0.50;
      const f1 = new THREE.Mesh(SHARED_ARROW_FLETCH_GEO, glowMat);
      f1.position.z = -0.36;
      f1.rotation.y = Math.PI / 2;
      const f2 = new THREE.Mesh(SHARED_ARROW_FLETCH_GEO, glowMat);
      f2.position.z = -0.36;
      grp.add(shaft, head, f1, f2);
      mesh = grp;
    } else if (kind === 'wave') {
      const m = new THREE.Mesh(SHARED_WAVE_ARC_GEO, getDropBasicMat(opts.colorHex, 0.9));
      m.scale.setScalar(opts.explosiveRadius ? 1.45 : 1.15);
      m.rotation.y = -Math.PI / 2;
      mesh = m;
    } else if (kind === 'blade') {
      const m = new THREE.Mesh(SHARED_BLADE_SPIN_GEO, stdMat);
      m.scale.set(1.4, 0.35, 1.35);
      mesh = m;
    } else {
      const geo = opts.explosiveRadius ? SHARED_PROJ_BIG_GEO : SHARED_PROJ_SMALL_GEO;
      mesh = new THREE.Mesh(geo, stdMat);
    }

    const start = (opts.origin ?? this.heroPos).clone();
    if (!opts.origin) {
      if (!getHeroMuzzleWorldPos(this.heroRig.body, start)) {
        const forward = opts.dir.clone().normalize();
        start.addScaledVector(forward, 0.68);
        start.x += forward.z * 0.24;
        start.z -= forward.x * 0.24;
        start.y = 0.78;
      } else {
        start.addScaledVector(opts.dir.clone().normalize(), 0.28);
        start.y = Math.max(0.66, Math.min(1.18, start.y));
      }
    } else {
      start.y = 0.76;
    }
    mesh.position.copy(start);
    mesh.rotation.y = Math.atan2(opts.dir.x, opts.dir.z);
    this.renderer.dynamicGroup.add(mesh);

    const proj: Projectile = {
      mesh,
      kind,
      pos: start,
      vel: opts.dir.clone().normalize().multiplyScalar(opts.speed),
      fromPlayer: true,
      damage: opts.damage,
      radius: opts.radius,
      life: opts.life,
      pierce: opts.pierce,
      hitIds: new Set(),
      explosiveRadius: opts.explosiveRadius,
      gravityPull: opts.gravityPull,
      homing: opts.homing,
      familiar: !!opts.familiarTarget,
      homingTarget: opts.familiarTarget,
      damageSource: opts.damageSource ?? (opts.familiarTarget ? 'familiar' : undefined),
      colorHex: opts.colorHex,
      basicAttack:opts.basicAttack,
      chill: opts.frost || (this.activeRunes.frost_chill ?? 0) > 0 || (this.stats.talents.sorc_key_zero ?? 0) > 0,
    };
    this.projectiles.push(proj);
    return proj;
  }

  private gainResource(amount: number): void {
    this.resource = Math.min(this.maxResource, this.resource + amount);
  }

  private damageNearbyCrates(origin: THREE.Vector3, radius: number): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (!ob.destructible) continue;
      if (Math.hypot(ob.x - origin.x, ob.z - origin.z) <= radius + ob.radius) {
        if (ob.mesh) {
          ob.mesh.removeFromParent();
          ob.mesh.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
        }
        const p = new THREE.Vector3(ob.x, 0.3, ob.z);
        this.vfx.spawnBurst(p, 0x9c7248, 6, 3.8, 0.14, false);
        this.sound.playHit(false);
        if (Math.random() < 0.55) {
          this.spawnCurrencyDrop('gold', p, Math.round(8 * DIFFICULTY_CONFIGS[this.save.selectedDifficulty].xpGoldMult));
        } else if (Math.random() < 0.5) {
          this.spawnCurrencyDrop('ore', p, 1 + Math.floor(Math.random() * 2));
        } else {
          this.spawnCurrencyDrop('globe', p, 1);
        }
        this.obstacles.splice(i, 1);
      }
    }
  }

  private getReactionMultiplier(): number {
    let m = 1;
    if ((this.stats.activeSetCounts.prism_set ?? 0) >= 4) m += 0.65;
    if ((this.stats.activeSetCounts.barb_wastes ?? 0) >= 4) m += 0.85;
    if ((this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 4) m += 0.8;
    if ((this.stats.activeSetCounts.rogue_shadow ?? 0) >= 4) m += 0.9;
    if ((this.stats.activeSetCounts.barb_growth ?? 0) >= 4) m += 0.6;
    if (this.stats.aspects.has('rainbow_omni_reaction')) m += 0.35;
    if (this.stats.aspects.has('rainbow_barb_bleed') && this.hero.classId === 'barbarian') m += 0.45;
    if (this.stats.aspects.has('rainbow_sorc_inferno') && this.hero.classId === 'sorcerer') m += 0.45;
    if (this.stats.aspects.has('rainbow_sorc_storm') && this.hero.classId === 'sorcerer') m += 0.45;
    if (this.stats.aspects.has('rainbow_rogue_poison') && this.hero.classId === 'rogue') m += 0.5;
    m += (this.activeRunes.prism_cataclysm ?? 0) * 0.45;
    return m;
  }

  private countDistinctDebuffs(m: MonsterEntity): number {
    let c = 0;
    if ((m.burnTimer ?? 0) > 0 || (m.deepBurnTimer ?? 0) > 0) c++;
    if ((m.poisonTimer ?? 0) > 0) c++;
    if ((m.bleedTimer ?? 0) > 0) c++;
    if ((m.shockTimer ?? 0) > 0) c++;
    if (m.chillTimer > 0 || (m.frozenTimer ?? 0) > 0) c++;
    if ((m.quagmireTimer ?? 0) > 0 || (m.entangledTimer ?? 0) > 0) c++;
    if ((m.corruptTimer ?? 0) > 0) c++;
    return c;
  }

  private applyMonsterDebuff(
    m: MonsterEntity,
    kind: 'burn' | 'poison' | 'bleed' | 'shock' | 'chill' | 'corrupt' | 'quagmire',
    amount = 1
  ): void {
    if (m.hp <= 0 || this.mode === 'camp') return;
    const rxMult = this.getReactionMultiplier();
    const talBonus = (this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 2 ? 3 : 0;
    const wastesBonus = (this.stats.activeSetCounts.barb_wastes ?? 0) >= 2 ? 5 : 0;
    const rogueGBonus = (this.stats.activeSetCounts.rogue_growth ?? 0) >= 4 ? 10 : 0;

    if (kind === 'burn') {
      const cap = 8 + talBonus;
      m.burnTimer = 4.5;
      m.burnStacks = (m.burnStacks ?? 0) + amount;
      if (m.burnStacks >= cap) {
        // Trigger DETONATE (爆燃) + apply DEEP BURN (深度燃烧)!
        m.burnStacks = Math.floor(cap * 0.35);
        m.deepBurnTimer = 6.0;
        const boomDmg = this.stats.atk * 3.8 * rxMult;
        this.vfx.spawnShockwave(m.pos, 3.1, 0xff5500, 0.32, true);
        this.vfx.spawnBurst(m.pos, 0xff7b29, 12, 5.2, 0.16);
        this.vfx.spawnDamageText(m.pos, '🔥 爆燃·深度燃烧!', 'notice');
        for (const other of [...this.monsters]) {
          if (other.pos.distanceTo(m.pos) <= 3.1 + other.radius) {
            this.damageMonster(other, boomDmg, 0.1, false);
            other.deepBurnTimer = Math.max(other.deepBurnTimer ?? 0, 5.0);
          }
        }
      }
    } else if (kind === 'poison') {
      const cap = 12 + rogueGBonus;
      m.poisonTimer = 5.0;
      m.poisonStacks = (m.poisonStacks ?? 0) + amount;
      m.poisonDps = this.stats.atk * 0.22 * m.poisonStacks;
      if (m.poisonStacks >= cap) {
        // Trigger TOXIC BURST (剧毒溃散) and spread to nearby foes!
        m.poisonStacks = Math.floor(cap * 0.3);
        const radius = (this.stats.activeSetCounts.rogue_shadow ?? 0) >= 4 ? 4.4 : 3.2;
        const dmg = this.stats.atk * 4.2 * rxMult;
        this.vfx.spawnShockwave(m.pos, radius, 0x3dff88, 0.32, true);
        this.vfx.spawnDamageText(m.pos, '☠ 剧毒溃散!', 'notice');
        for (const other of [...this.monsters]) {
          if (other.pos.distanceTo(m.pos) <= radius + other.radius) {
            this.damageMonster(other, dmg, 0.12, false);
            other.poisonTimer = Math.max(other.poisonTimer, 4.5);
            other.poisonStacks = Math.min(cap - 1, (other.poisonStacks ?? 0) + 3);
          }
        }
      }
    } else if (kind === 'bleed') {
      const cap = 10 + wastesBonus;
      m.bleedTimer = 5.0;
      m.bleedStacks = (m.bleedStacks ?? 0) + amount;
      if (m.bleedStacks >= cap) {
        // Trigger HEMORRHAGE (大出血) execute burst!
        m.bleedStacks = 0;
        const pctDmg = m.isBoss ? m.maxHp * 0.025 : m.maxHp * 0.14;
        const dmg = (this.stats.atk * 4.5 + pctDmg) * rxMult;
        this.vfx.spawnBurst(m.pos, 0xdc2626, 14, 5.4, 0.16);
        this.vfx.spawnDamageText(m.pos, '🩸 大出血!', 'notice');
        this.damageMonster(m, dmg, 0.2, false);
        if ((this.stats.activeSetCounts.barb_wastes ?? 0) >= 4) {
          this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.04));
        }
      }
    } else if (kind === 'shock') {
      const cap = 5 + talBonus;
      m.shockTimer = 4.5;
      m.shockStacks = (m.shockStacks ?? 0) + amount;
      if (m.shockStacks >= cap) {
        // Trigger OVERLOAD CHAIN (雷爆过载)!
        m.shockStacks = 0;
        this.vfx.spawnDamageText(m.pos, '⚡ 雷爆过载!', 'notice');
        this.triggerChainLightning(m, 5, 2.2 * rxMult);
      }
    } else if (kind === 'chill') {
      m.chillTimer = Math.max(m.chillTimer, 3.0);
      m.chillStacks = (m.chillStacks ?? 0) + amount;
      if (m.chillStacks >= 5) {
        m.chillStacks = 0;
        m.frozenTimer = m.isBoss ? 1.0 : 2.2;
        this.vfx.spawnShockwave(m.pos, 2.1, 0x7df9ff, 0.28);
        this.vfx.spawnDamageText(m.pos, '❄ 冻结!', 'notice');
      }
    } else if (kind === 'corrupt') {
      m.corruptTimer = 6.0;
      m.corruptStacks = Math.min(5, (m.corruptStacks ?? 0) + amount);
    } else if (kind === 'quagmire') {
      m.quagmireTimer = 3.2;
      m.chillTimer = Math.max(m.chillTimer, 2.2);
    }
  }

  private damageMonster(
    m: MonsterEntity,
    rawDmg: number,
    bonusCritRate = 0,
    allowProcs = true,
    basicAttack?: number,
    source: DamageSource = allowProcs ? 'hero' : 'effect'
  ): void {
    if (m.hp <= 0) return;

    if (m.shieldTimer > 0) rawDmg *= 0.35;
    if ((m.breakUntil ?? 0) > this.animClock) rawDmg *= 1.60;

    let mult = 1;
    if (this.buffAncestralTimer > 0) mult += 0.4;
    if (this.stats.aspects.has('univ_barrier_ward') && this.hp >= this.stats.maxHp * 0.7) {
      mult += 0.22;
    }

    if ((this.stats.talents.barb_key_endless_fury ?? 0) > 0 && this.resource >= 50) {
      mult += 0.3;
    }

    if ((this.stats.talents.sorc_key_zero ?? 0) > 0) {
      m.chillTimer = Math.max(m.chillTimer, 1.8);
      mult *= 1.35;
    }

    const distToHero = m.pos.distanceTo(this.heroPos);
    if ((this.stats.talents.rogue_key_deadeye ?? 0) > 0 && distToHero > 4.0) {
      mult *= 1.32;
    }

    // Permanent Blessings multipliers
    const sniperStacks = this.activeRunes.sniper_focus ?? 0;
    if (sniperStacks > 0 && distToHero > 4.0) {
      mult *= 1 + sniperStacks * 0.22;
    }
    const closeStacks = this.activeRunes.close_quarters ?? 0;
    if (closeStacks > 0 && distToHero <= 4.0) {
      mult *= 1 + closeStacks * 0.22;
    }
    if ((m.isBoss || m.isElite) && m.hp < m.maxHp * 0.5) mult *= 1 + 0.12 * (this.activeRunes.archive_cull ?? 0);
    const giantSlayerStacks = this.activeRunes.giant_slayer ?? 0;
    if (giantSlayerStacks > 0 && (m.isElite || m.isBoss)) {
      mult *= 1 + giantSlayerStacks * 0.22;
    }
    const prismReapStacks = this.activeRunes.prism_reap ?? 0;
    if (prismReapStacks > 0 && (m.isElite || m.isBoss)) {
      mult *= 1 + prismReapStacks * 0.30;
    }
    if (this.stats.aspects.has('rainbow_boss_breaker') && (m.isElite || m.isBoss)) {
      mult *= 1.28;
    }

    // 6-piece Evolving Growth Set independent Boss damage bonus (+40%)!
    if (
      (m.isBoss || m.archetype === 'boss') &&
      ((this.stats.activeSetCounts.sorc_growth ?? 0) >= 6 ||
        (this.stats.activeSetCounts.rogue_growth ?? 0) >= 6)
    ) {
      mult *= 1.4;
    }

    const frostStacks = this.activeRunes.frost_chill ?? 0;
    if (frostStacks > 0) {
      m.chillTimer = Math.max(m.chillTimer, 2.2);
      mult *= 1 + frostStacks * 0.22;
    }
    if ((this.activeRunes.crit_execution ?? 0) > 0 && m.hp < m.maxHp * 0.32) {
      mult += 0.25;
    }
    if ((m.petBurnUntil ?? 0) > this.animClock) {
      mult *= 1.14;
    }
    if ((m.petShredUntil ?? 0) > this.animClock) {
      mult *= 1.22;
    }
    // New Elemental / Build Debuff vulnerability multipliers
    if ((m.deepBurnTimer ?? 0) > 0) mult *= 1.32;
    if ((m.shockTimer ?? 0) > 0) mult *= 1 + (m.shockStacks ?? 1) * 0.07;
    if ((m.poisonTimer ?? 0) > 0) mult *= 1 + Math.min(0.45, (m.poisonStacks ?? 1) * 0.03);
    if ((m.entangledTimer ?? 0) > 0) {
      const sorc6 = (this.stats.activeSetCounts.sorc_growth ?? 0) >= 6;
      mult *= sorc6 ? 1.7 : 1.45;
    }
    if ((m.corruptTimer ?? 0) > 0) {
      mult *= 1 + (m.corruptStacks ?? 1) * 0.08;
    }
    // Frozen Shatter bonus when hit!
    if ((m.frozenTimer ?? 0) > 0 && allowProcs) {
      m.frozenTimer = 0;
      const rxMult = this.getReactionMultiplier();
      mult *= 1.55 * (1 + (rxMult - 1) * 0.4);
      this.vfx.spawnBurst(m.pos, 0x80f8ff, 12, 5.2, 0.16);
      this.vfx.spawnDamageText(m.pos, '❄ 碎冰!', 'crit');
    }

    // Apply class/set elemental debuff stacks on direct attacks!
    if (allowProcs) {
      const prism2 = (this.stats.activeSetCounts.prism_set ?? 0) >= 2;
      const prism4 = (this.stats.activeSetCounts.prism_set ?? 0) >= 4;
      const prism6 = (this.stats.activeSetCounts.prism_set ?? 0) >= 6;
      const bonusStack = prism4 ? 2 : 1;
      if (prism2) {
        this.applyMonsterDebuff(m, 'corrupt', 1);
      }
      if (this.hero.classId === 'barbarian') {
        const wastes2 = (this.stats.activeSetCounts.barb_wastes ?? 0) >= 2;
        const barbG2 = (this.stats.activeSetCounts.barb_growth ?? 0) >= 2;
        const extraBleed = this.stats.aspects.has('rainbow_barb_bleed') ? 2 : 0;
        this.applyMonsterDebuff(m, 'bleed', (wastes2 ? bonusStack + 1 : bonusStack) + extraBleed);
        if (barbG2 || (this.stats.talents.barb_titan_slam ?? 0) > 0 || this.stats.aspects.has('rainbow_barb_titan')) {
          this.applyMonsterDebuff(m, 'burn', bonusStack);
        }
      } else if (this.hero.classId === 'sorcerer') {
        const tal2 = (this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 2;
        if (this.hero.specialization === 'conduit') {
          this.applyMonsterDebuff(m, 'shock', tal2 ? bonusStack + 1 : bonusStack);
        } else {
          const extraBurn = this.stats.aspects.has('rainbow_sorc_inferno') ? bonusStack : 0;
          this.applyMonsterDebuff(m, 'burn', (tal2 ? bonusStack + 1 : bonusStack) + extraBurn);
        }
        if ((this.stats.talents.sorc_key_zero ?? 0) > 0 || this.stats.aspects.has('rainbow_sorc_storm')) {
          this.applyMonsterDebuff(m, 'chill', bonusStack);
          if (this.stats.aspects.has('rainbow_sorc_storm')) this.applyMonsterDebuff(m, 'shock', bonusStack);
        }
      } else {
        const shadow2 = (this.stats.activeSetCounts.rogue_shadow ?? 0) >= 2;
        const rogueG2 = (this.stats.activeSetCounts.rogue_growth ?? 0) >= 2;
        const extraPoison = this.stats.aspects.has('rainbow_rogue_poison') ? bonusStack : 0;
        this.applyMonsterDebuff(m, 'poison', (shadow2 || rogueG2 ? bonusStack + 1 : bonusStack) + extraPoison);
        if (rogueG2) {
          this.applyMonsterDebuff(m, 'bleed', bonusStack);
        }
      }
      // Rainbow 6pc Elemental Resonance Chain when ≥2 distinct debuffs coexist!
      if (prism6 && this.countDistinctDebuffs(m) >= 2 && Math.random() < 0.24) {
        this.vfx.spawnShockwave(m.pos, 3.6, 0xe879f9, 0.3, true);
        this.vfx.spawnDamageText(m.pos, '🌈 七曜共鸣!', 'notice');
        const resDmg = this.stats.atk * 4.0 * this.getReactionMultiplier();
        for (const other of [...this.monsters]) {
          if (other !== m && other.pos.distanceTo(m.pos) <= 3.8 + other.radius) {
            this.damageMonster(other, resDmg, 0.1, false);
          }
        }
        if ((m.burnTimer ?? 0) > 0) m.burnTimer = Math.max(m.burnTimer ?? 0, 5.0);
        if ((m.poisonTimer ?? 0) > 0) m.poisonTimer = Math.max(m.poisonTimer, 5.0);
        if ((m.bleedTimer ?? 0) > 0) m.bleedTimer = Math.max(m.bleedTimer ?? 0, 5.0);
      }
    }

    if (allowProcs && this.activeRunes.archive_lol_trueshot && distToHero>7 && this.animClock>=this.trueshotReady) {
      this.trueshotReady=this.animClock+15;
      this.spawnPlayerProjectile({dir:m.pos.clone().sub(this.heroPos).normalize(),speed:24,damage:this.stats.atk*5,
        radius:.58,life:1,pierce:12,colorHex:0xffc879});
    }
    if (basicAttack && this.activeRunes.archive_lol_cerberus && this.cerberus.lastAttack!==basicAttack) {
      const tracker=this.cerberus;
      tracker.lastAttack=basicAttack;
      if(tracker.actor!==m.id){tracker.actor=m.id;tracker.hits=0;tracker.markedUntil=0;}
      if(tracker.markedUntil>this.animClock)mult*=1.15;
      if(++tracker.hits===3){tracker.hits=0;tracker.markedUntil=this.animClock+5;rawDmg+=this.stats.atk*2.4;}
    }
    const extraCrit = !allowProcs && this.activeRunes.archive_lol_vulnerability;
    const isCrit = Math.random() < this.stats.critRate + bonusCritRate + (!basicAttack&&allowProcs&&this.activeRunes.archive_lol_jewel?.25:0);
    if(basicAttack && this.mode!=='camp' && this.activeRunes.archive_lol_tap && this.tapLastAttack!==basicAttack){
      this.tapLastAttack=basicAttack;this.tapUntil=this.animClock+5;
      const next=Math.min(18,this.tapStacks+1);
      if(next!==this.tapStacks){this.tapStacks=next;this.recomputeStats(false);}
    }
    if(isCrit && this.mode!=='camp' && this.activeRunes.archive_lol_rhythm){
      this.rhythmUntil=this.animClock+6;
      if(this.rhythmStacks<10){this.rhythmStacks++;this.recomputeStats(false);}
    }
    if (isCrit) {
      mult *= this.stats.critDmg + (extraCrit ? 0.55 : 0);
      if (allowProcs && (this.stats.talents.barb_key_endless_fury ?? 0) > 0) {
        this.gainResource(6);
      }
      if (allowProcs && (this.stats.talents.rogue_key_deadeye ?? 0) > 0) {
        this.gainResource(5);
      }
    }

    if (m.isBoss || m.isElite) {
      const physicalResistance = m.isBoss ? 0.20 : 0.12;
      const magicResistance = m.isBoss ? 0.18 : 0.10;
      const corruption = ((this.hero.mastery?.corruption ?? 0) + 2*inscription(this.hero,5)) * 0.01;
      const resistance = this.hero.classId === 'sorcerer' ? magicResistance : physicalResistance;
      mult *= (1-Math.max(0,resistance-corruption-(this.activeRunes.archive_lol_thread?resistance*.18:0)))/(1-resistance);
    }
    let finalDmg = Math.max(1, Math.round(rawDmg * mult * (0.94 + Math.random() * 0.12)));

    // Giant Slayer current-HP % shred (capped by ATK multiple so Bosses feel meaty yet shreddable!)
    if (giantSlayerStacks > 0 && this.mode !== 'camp' && allowProcs) {
      const pctCut = Math.min(0.1, giantSlayerStacks * 0.006);
      const shredCap = this.stats.atk * 2.8 * giantSlayerStacks;
      finalDmg += Math.min(shredCap, Math.round(m.hp * pctCut));
    }

    if(isCrit&&basicAttack&&this.activeRunes.archive_lol_double&&this.animClock>=this.doubleReady){
      this.doubleReady=this.animClock+.20;finalDmg+=Math.round(this.stats.atk);
    }
    if(allowProcs && this.activeRunes.archive_lol_ocean && this.animClock>=this.soulOceanReady){
      this.soulOceanReady=this.animClock+6;this.hp=Math.min(this.stats.maxHp,this.hp+this.stats.maxHp*.045);this.gainResource(12);
    }
    if(allowProcs && this.activeRunes.archive_lol_inferno && this.animClock>=this.soulInfernoReady){
      this.soulInfernoReady=this.animClock+4;this.spawnPlayerMeteor(m.pos.clone(),0xff843c,this.stats.atk*1.2,.20,'effect');
    }
    if(isCrit&&this.activeRunes.archive_lol_siphon)this.hp=Math.min(this.stats.maxHp,this.hp+Math.min(m.hp,finalDmg)*.12);
    if (this.mode === 'camp') this.recordTrainingHit(source, finalDmg);
    else m.hp -= finalDmg;
    m.hitFlash = 0.11;
    this.sound.playHit(isCrit);
    if ((this.recentHitFx.get(m) ?? -Infinity) <= this.animClock) {
      this.recentHitFx.set(m, this.animClock + 0.06);
      this.vfx.spawnBurst(m.pos, 0xc92a2a, isCrit ? 6 : 3, 3.4, 0.11);
    }
    this.vfx.recordDamage(m.id, m.pos, finalDmg, isCrit);

    if (this.stats.lifeSteal > 0 && allowProcs) {
      const heal = Math.round(finalDmg * this.stats.lifeSteal);
      if (heal >= 1 && this.hp < this.stats.maxHp) {
        this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      }
    }

    if (isCrit && allowProcs && this.stats.aspects.has('rogue_venom_burst')) {
      this.vfx.spawnShockwave(m.pos, 2.2, 0x39ff5a, 0.22);
      for (const other of [...this.monsters]) {
        if (other !== m && other.pos.distanceTo(m.pos) <= 2.2 + other.radius) {
          this.damageMonster(other, this.stats.atk * 1.25, 0, false);
        }
      }
    }

    if (allowProcs) {
      const runeThunder = this.activeRunes.chain_thunder ?? 0;
      const aspectThunder = this.stats.aspects.has('univ_lightning_proc');
      const chance =
        (runeThunder > 0 ? Math.min(0.75, 0.22 + runeThunder * 0.06) : 0) + (aspectThunder ? 0.25 : 0);
      if (chance > 0 && Math.random() < chance) {
        this.triggerChainLightning(m, 2 + Math.min(6, runeThunder), 1.1 + runeThunder * 0.45);
      }
    }

    if (m.hp <= 0) {
      this.handleMonsterDeath(m);
    }
  }

  private triggerChainLightning(source: MonsterEntity, maxTargets: number, atkMult = 1.3): void {
    this.sound.playThunder();
    let prevPos = source.pos;
    let hits = 0;
    for (const cand of [...this.monsters]) {
      if (cand === source || cand.hp <= 0) continue;
      if (cand.pos.distanceTo(prevPos) <= 5.5) {
        this.vfx.spawnLightningBolt(prevPos, cand.pos, 0x7df9ff);
        if (hits === 0) this.vfx.playPixel('spark', cand.pos, 1.55, 0.3);
        this.damageMonster(cand, this.stats.atk * atkMult, 0, false);
        prevPos = cand.pos;
        hits++;
        if (hits >= maxTargets) break;
      }
    }
  }

  private handleMonsterDeath(m: MonsterEntity): void {
    const idx = this.monsters.indexOf(m);
    if (idx < 0) return;
    this.monsters.splice(idx, 1);
    if((m.isBoss||m.isElite)&&this.activeRunes.archive_lol_engine){
      this.tankStacks++;this.recomputeStats(false);
    }
    if((m.isBoss||m.isElite)&&this.activeRunes.archive_lol_purify){
      this.vfx.spawnShockwave(m.pos,3.2,0xd4cea9,.32);
      for(const other of [...this.monsters]){
        if(other===m||other.hp<=0||other.pos.distanceToSquared(m.pos)>10.3)continue;
        other.chillTimer=Math.max(other.chillTimer,1.5);
        this.spawnPlayerMeteor(other.pos.clone(),0xd4cea9,Math.min(other.hp*.15,this.stats.atk*7),.25);
      }
    }
    disposeOwned(m.rig.root);

    this.vfx.spawnBurst(m.pos, m.isBoss ? 0xff4500 : 0xd6cfc2, m.isBoss ? 22 : 8, 5.0, 0.16);

    // Combo Frenzy Blessing trigger!
    if ((this.activeRunes.combo_frenzy ?? 0) > 0) {
      const wasOff = this.buffFrenzyTimer <= 0;
      this.buffFrenzyTimer = 5.0;
      if (wasOff) this.recomputeStats(false);
    }

    const vampStacks = this.activeRunes.vampire_fang ?? 0;
    if (vampStacks > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + vampStacks * 8);
    }
    if (this.stats.aspects.has('mythic_soul_harvester')) {
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.05));
      for (let s = 0; s < 2; s++) {
        const ang = Math.random() * Math.PI * 2;
        this.spawnPlayerProjectile({
          origin: m.pos,
          dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
          speed: 13,
          damage: this.stats.atk * 1.4,
          radius: 0.3,
          life: 1.4,
          pierce: 1,
          homing: true,
          colorHex: 0xff3377,
        });
      }
    }

    const ceStacks = this.activeRunes.corpse_explode ?? 0;
    if (ceStacks > 0) {
      this.sound.playExplosion();
      const r = 2.6;
      this.vfx.spawnShockwave(m.pos, r, 0xff4411, 0.25, true);
      for (const other of [...this.monsters]) {
        if (other.pos.distanceTo(m.pos) <= r + other.radius) {
          this.damageMonster(other, this.stats.atk * 1.25 * ceStacks, 0, false);
        }
      }
    }

    this.potionKillCharge += m.isBoss ? 10 : m.isElite ? 4 : 1;
    if (this.potionKillCharge >= 10) {
      this.potionKillCharge -= 10;
      if (this.potions < this.maxPotions) {
        this.potions += 1;
      }
    }

    // Evolving Growth Set: absorb slain monster/Boss souls while equipped!
    const hasGrowth2pc =
      (this.stats.activeSetCounts.barb_growth ?? 0) >= 2 ||
      (this.stats.activeSetCounts.sorc_growth ?? 0) >= 2 ||
      (this.stats.activeSetCounts.rogue_growth ?? 0) >= 2;
    const baseSouls = m.isBoss ? 35 : m.archetype === 'boss' ? 18 : m.isElite ? 6 : 1;
    const soulGain = Math.round(baseSouls * (hasGrowth2pc ? 2 : 1) * (this.activeRunes.archive_lol_stack ? 1.75:1));
    let anyGrowthRankUp = false;
    const rankUpNames: string[] = [];
    for (const eq of Object.values(this.hero.equipped)) {
      if (eq && eq.isGrowthSet) {
        const gained = feedGrowthItemSouls(eq, soulGain);
        if (gained > 0) {
          anyGrowthRankUp = true;
          rankUpNames.push(`${eq.name}(+${eq.growthLevel}阶)`);
        }
      }
    }
    if (anyGrowthRankUp) {
      this.recomputeStats(false);
      this.sound.playLevelUp();
      this.vfx.spawnShockwave(this.heroPos, 3.6, 0x3dff88, 0.35, true);
      this.vfx.spawnDamageText(this.heroPos, '🌱 成长套吞魂进化!', 'notice');
      this.callbacks.onToast(
        `🌱 噬魂进化！【${rankUpNames.join('、')}】吞噬战魂永久升阶，全属性暴涨！`,
        'legendary'
      );
    }

    const isSanctum = this.mode === 'sanctum';
    const isBossRaid = this.mode === 'boss_raid';
    const cardBonus = getCardBonuses(this.save);
    const diffCfg = DIFFICULTY_CONFIGS[this.save.selectedDifficulty];
    const xpGain = Math.round(
      (m.isBoss ? 260 : m.archetype === 'boss' ? 150 : m.isElite ? 72 : 24) *
        (1 + this.riftFloor * 0.26) *
        (isBossRaid ? Math.max(4.5, diffCfg.xpGoldMult * 2.8) : isSanctum ? 8.0 : diffCfg.xpGoldMult) *
        cardBonus.xpMult
    );
    this.grantXp(xpGain);

    const greedBonus = 1 + (this.activeRunes.treasure_greed ?? 0) * 0.42;
    const rareMult = cardBonus.rareCurrencyMult;
    const primalOmen = (this.activeRunes.primal_omen ?? 0) + ((this.hero.mastery?.luck ?? 0)+2*inscription(this.hero,4))*0.1;
    const monsterLv = isSanctum
      ? MAX_HERO_LEVEL
      : Math.max(1, Math.min(MAX_HERO_LEVEL, this.hero.level + Math.floor((this.riftFloor - 1) * 0.9)));

    if (Math.random() < 0.58 || m.isElite || m.isBoss) {
      const goldAmt = Math.round(
        (m.isBoss ? 180 : m.archetype === 'boss' ? 105 : m.isElite ? 42 : 11) *
          (isBossRaid ? Math.max(4.0, diffCfg.xpGoldMult * 2.6) : isSanctum ? 5.5 : diffCfg.xpGoldMult) *
          greedBonus
      );
      this.spawnCurrencyDrop('gold', m.pos, goldAmt);
    }

    if (m.isBoss || m.isElite || Math.random() < 0.34) {
      const stoneAmt = Math.max(
        1,
        Math.round(
          (m.isBoss ? 16 : m.archetype === 'boss' ? 9 : m.isElite ? 4 : 1.5) *
            (isBossRaid ? 2.6 : isSanctum ? 2.2 : 1) *
            greedBonus
        )
      );
      this.spawnCurrencyDrop('ore', m.pos, stoneAmt);
    }

    if (m.isBoss) {
      this.spawnVoucherDrop(m.pos, isBossRaid || isSanctum ? 2 : 1);
    } else if (isBossRaid && m.isElite) {
      this.spawnVoucherDrop(m.pos, 1);
    }

    if (m.isElite && Math.random() < 0.55) {
      this.spawnCurrencyDrop('globe', m.pos, 1);
    }

    const dropMult =
      (isBossRaid ? 4.5 : isSanctum ? 2.8 : diffCfg.dropRateMult) * (1 + this.stats.dropBonus / 100);
    if (this.biome === 'rainbow' && m.isBoss) {
      this.vfx.playPixel('portal', m.pos, 2.4, 0.64);
      const luckBonus = (this.activeRunes.primal_omen ?? 0) * 2 + (this.hero.mastery?.luck ?? 0) * 0.2;
      this.spawnItemDrop(generateRainbowItem(this.hero.level, undefined, luckBonus), m.pos);
    } else if (isBossRaid) {
      if (m.isBoss) {
        if (this.hero.level >= 50) {
          const crystals = Math.round((2 + Math.min(10, this.riftFloor)) * rareMult);
          this.save.petCrystals = (this.save.petCrystals ?? 0) + crystals;
          let reward = `宠物晶石 +${crystals}${rareMult > 1 ? ` (月卡×${rareMult.toFixed(1)})` : ''}`;
          if (Math.random() < Math.min(0.8, 0.35 * rareMult)) {
            const r = Math.random();
            const species: PetId = r < 0.59 ? 'ember' : r < 0.87 ? 'moon' : r < 0.96 ? 'star' : r < 0.98 ? 'dragon' : 'chimera';
            const pets = (this.hero.pets ??= {});
            if (!pets[species]) {
              pets[species] = 1;
              reward += ' · 获得契约：' + PETS[species].name;
            } else {
              const bonusCryst = Math.round(3 * rareMult);
              this.save.petCrystals += bonusCryst;
              reward += ` · 重复契约转为 ${bonusCryst} 晶石`;
            }
          }
          this.callbacks.onToast(reward, 'legendary');
        }
        // Supreme Archdemon: Guaranteed 2~3 Evolving Growth Set pieces (Normal / Ancient / Primal)!
        const growthCount = Math.random() < 0.48 ? 3 : 2;
        for (let g = 0; g < growthCount; g++) {
          this.spawnItemDrop(
            generateGrowthSetItem({
              activeClass: this.hero.classId,
              heroLevel: this.hero.level,
              raidTier: this.riftFloor,
              primalOmenStacks: primalOmen,
            }),
            m.pos
          );
        }
        if (this.hero.level >= MAX_HERO_LEVEL && Math.random() < 0.4) {
          this.spawnItemDrop(
            generateSetItem({
              activeClass: this.hero.classId,
              floor: this.riftFloor + 3,
              primalOmenStacks: primalOmen,
            }),
            m.pos
          );
        }
        for (let i = 0; i < 3; i++) {
          const itm = generateItem({
            monsterLevel: Math.min(MAX_HERO_LEVEL, monsterLv + 2),
            diff: 4,
            activeClass: this.hero.classId,
            forcedRarity: i === 0 ? 'mythic' : 'legendary',
            floor: this.riftFloor + 4,
            primalOmenStacks: primalOmen,
          });
          this.spawnItemDrop(itm, m.pos);
        }
      } else {
        // Twin Demon Heralds: 72% chance to drop an Evolving Growth Set piece + 2 high-rarity items!
        if (Math.random() < 0.72) {
          this.spawnItemDrop(
            generateGrowthSetItem({
              activeClass: this.hero.classId,
              heroLevel: this.hero.level,
              raidTier: this.riftFloor,
              primalOmenStacks: primalOmen,
            }),
            m.pos
          );
        }
        for (let i = 0; i < 2; i++) {
          const itm = generateItem({
            monsterLevel: Math.min(MAX_HERO_LEVEL, monsterLv + 1),
            diff: 4,
            activeClass: this.hero.classId,
            forcedRarity: i === 0 ? (Math.random() < 0.35 ? 'mythic' : 'legendary') : undefined,
            floor: this.riftFloor + 2,
            primalOmenStacks: primalOmen,
          });
          this.spawnItemDrop(itm, m.pos);
        }
      }
    } else if (m.isBoss) {
      if (isSanctum) {
        for (let s = 0; s < 2; s++) {
          this.spawnItemDrop(
            generateSetItem({
              activeClass: this.hero.classId,
              floor: this.riftFloor,
              primalOmenStacks: primalOmen,
            }),
            m.pos
          );
        }
        for (let i = 0; i < 3; i++) {
          const itm = generateItem({
            monsterLevel: MAX_HERO_LEVEL,
            diff: 4,
            activeClass: this.hero.classId,
            forcedRarity: i === 0 ? 'mythic' : 'legendary',
            floor: this.riftFloor,
            primalOmenStacks: primalOmen,
          });
          this.spawnItemDrop(itm, m.pos);
        }
      } else {
        const count = 4 + (this.save.selectedDifficulty >= 3 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const forceLeg = i === 0 && this.save.selectedDifficulty >= 2;
          const itm = generateItem({
            monsterLevel: monsterLv + 1,
            diff: this.save.selectedDifficulty,
            activeClass: this.hero.classId,
            forcedRarity: forceLeg ? 'legendary' : undefined,
            floor: this.riftFloor,
            primalOmenStacks: primalOmen,
          });
          this.spawnItemDrop(itm, m.pos);
        }
      }
    } else if (m.isElite) {
      if (isSanctum && Math.random() < 0.42) {
        this.spawnItemDrop(
          generateSetItem({
            activeClass: this.hero.classId,
            floor: this.riftFloor,
            primalOmenStacks: primalOmen,
          }),
          m.pos
        );
      }
      const drops = Math.random() < 0.35 * dropMult ? 2 : 1;
      for (let i = 0; i < drops; i++) {
        const itm = generateItem({
          monsterLevel: monsterLv,
          diff: isSanctum ? 4 : this.save.selectedDifficulty,
          activeClass: this.hero.classId,
          floor: this.riftFloor,
          primalOmenStacks: primalOmen,
        });
        this.spawnItemDrop(itm, m.pos);
      }
    } else if (Math.random() < 0.17 * Math.min(3.5, dropMult)) {
      if (isSanctum && Math.random() < 0.18) {
        this.spawnItemDrop(
          generateSetItem({
            activeClass: this.hero.classId,
            floor: this.riftFloor,
            primalOmenStacks: primalOmen,
          }),
          m.pos
        );
      } else {
        const itm = generateItem({
          monsterLevel: monsterLv,
          diff: isSanctum ? 4 : this.save.selectedDifficulty,
          activeClass: this.hero.classId,
          floor: this.riftFloor,
          primalOmenStacks: primalOmen,
        });
        this.spawnItemDrop(itm, m.pos);
      }
    }

    if (isBossRaid) {
      if (!this.bossSpawned) {
        this.raidHeraldsRemaining = Math.max(0, this.raidHeraldsRemaining - 1);
        this.riftProgress = this.raidHeraldsRemaining > 0 ? 50 : 100;
        if (this.raidHeraldsRemaining <= 0) {
          this.triggerRuneDraft();
          this.spawnRiftBoss();
        } else {
          this.callbacks.onToast(
            '⚔️ 已斩杀一名双子魔神护法！击败另一名护法即可唤醒【万魔之皇】！',
            'legendary'
          );
        }
      } else if (m.isBoss) {
        this.onBossKilled();
      }
    } else if (this.biome === 'hex_archive' && !this.bossSpawned) {
      this.riftProgress = Math.min(100,this.riftProgress + (m.isElite ? 22 : 10));
      if (this.riftProgress >= 100) this.spawnRiftBoss();
    } else if (!this.bossSpawned) {
      this.riftProgress = Math.min(100, this.riftProgress + (m.isElite ? 12.5 : 3.6));

      if (!this.milestone35Triggered && this.riftProgress >= 35) {
        this.milestone35Triggered = true;
        this.triggerRuneDraft();
      } else if (!this.milestone70Triggered && this.riftProgress >= 70) {
        this.milestone70Triggered = true;
        this.triggerRuneDraft();
      } else if (this.riftProgress >= 100) {
        this.spawnRiftBoss();
      }
    } else if (m.isBoss) {
      this.onBossKilled();
    }

    this.callbacks.onStateChanged();
  }

  private syncAllHeroGrowthItems(): void {
    for (const eq of Object.values(this.hero.equipped)) {
      if (eq && eq.isGrowthSet) {
        syncGrowthItemToHeroLevel(eq, this.hero.level);
      }
    }
    for (const bagItm of this.hero.backpack) {
      if (bagItm.isGrowthSet) {
        syncGrowthItemToHeroLevel(bagItm, this.hero.level);
      }
    }
  }

  public grantXp(amount: number): void {
    const prevLv = this.hero.level;
    this.hero.xp += amount;
    while (this.hero.level < MAX_HERO_LEVEL && this.hero.xp >= xpRequiredForLevel(this.hero.level)) {
      this.hero.xp -= xpRequiredForLevel(this.hero.level);
      this.hero.level += 1;
    }
    if (this.hero.level >= 50) {
      let rank=this.hero.masteryLevel ?? 0;
      const before=rank;
      while(this.hero.xp>=xpRequiredForLevel(50+rank)) {
        this.hero.xp-=xpRequiredForLevel(50+rank);
        rank++;
      }
      this.hero.masteryLevel=rank;
      if(rank>before)this.callbacks.onToast('巅峰等级 '+rank+' · 获得 '+(rank-before)+' 点，按 T 分配','legendary');
    }
    if (this.hero.level > prevLv) {
      const gained = this.hero.level - prevLv;
      this.syncAllHeroGrowthItems();
      this.recomputeStats(true);
      this.sound.playLevelUp();
      this.vfx.spawnShockwave(this.heroPos, 4.2, 0xffd700, 0.45, true);
      this.vfx.spawnDamageText(this.heroPos, `升级! Lv.${this.hero.level}`, 'notice');

      if (this.hero.level >= MAX_HERO_LEVEL) {
        this.callbacks.onToast(
          `🏆 登顶 Lv.50 满级！获得 +${gained} 天赋点，【🔥 神圣装备熔铸系统】与【🟢 50级套装副本：远古翡翠圣殿】已全面开启！`,
          'legendary'
        );
        if (this.mode === 'camp') this.enterCamp();
      } else {
        this.callbacks.onToast(
          `🎉 升至 Lv.${this.hero.level}！获得 +${gained} 天赋点（按 [T] 打开天赋树加点）！`,
          'legendary'
        );
      }
    }
  }

  public boostHeroTo50(): void {
    if (this.hero.level < MAX_HERO_LEVEL) {
      this.hero.level = MAX_HERO_LEVEL;
      this.hero.xp = 0;
    }
    this.syncAllHeroGrowthItems();
    this.save.ore += 120;
    this.save.gold += 5000;
    this.save.expansionVouchers += 3;
    this.recomputeStats(true);
    if (this.mode === 'camp') {
      this.enterCamp();
    }
    this.sound.playLevelUp();
    this.callbacks.onToast(
      '⚡ 已直升 Lv.50 满级并获赠强化石与扩张券！快去体验50级天赋树、神圣熔铸台与太古套装新副本！',
      'legendary'
    );
    this.callbacks.onStateChanged();
  }

  /**
   * High-FPS Zero-PointLight Shared-Geometry Item Drop Spawner!
   */
  private spawnItemDrop(item: Item, origin: THREE.Vector3): void {
    // If auto-pickup + auto-sell is enabled for this rarity/quality, convert immediately when ground is busy!
    if (this.save.settings.autoPickupEquip && shouldAutoSellItem(item, this.save.settings)) {
      this.sellItemDirectly(item, true);
      return;
    }

    // Evict oldest lowest-rarity drop if floor exceeds MAX_GROUND_EQUIP_DROPS (prevents clutter lag!)
    const equipDrops = this.drops.filter((d) => d.kind === 'item' && d.item);
    if (equipDrops.length >= MAX_GROUND_EQUIP_DROPS) {
      equipDrops.sort(
        (a, b) =>
          RARITY_RANK_ORDER[a.item!.rarity] - RARITY_RANK_ORDER[b.item!.rarity] || a.id - b.id
      );
      const victim = equipDrops.find(d=>d.item && !saleProtected(d.item,this.save.settings) && d.item.rarity !== 'rainbow');
      if (victim && victim.item) {
        this.sellItemDirectly(victim.item, true);
        const vIdx = this.drops.indexOf(victim);
        if (vIdx >= 0) {
          this.renderer.dynamicGroup.remove(victim.mesh);
          victim.labelEl?.remove();
          this.drops.splice(vIdx, 1);
        }
      }
    }

    const meta = RARITY_META[item.rarity];
    const isPrimal = item.qualityTier === 'primal';
    const isAncient = item.qualityTier === 'ancient';
    const beamHex = isPrimal ? 0xff00aa : meta.beamColor;

    const g = new THREE.Group();
    const cube = new THREE.Mesh(
      SHARED_ITEM_CUBE_GEO,
      getDropStdMat(beamHex, item.rarity === 'common' ? 0.2 : 1.0)
    );
    cube.position.y = 0.2;
    g.add(cube);

    if (
      item.rarity === 'rare' ||
      item.rarity === 'legendary' ||
      item.rarity === 'mythic' ||
      item.rarity === 'set'
    ) {
      const h = isPrimal
        ? 10.5
        : isAncient
          ? 9.4
          : item.rarity === 'set'
            ? 8.8
            : item.rarity === 'mythic'
              ? 8.2
              : item.rarity === 'legendary'
                ? 6.8
                : 3.0;
      const w = isPrimal
        ? 0.34
        : item.rarity === 'set' || item.rarity === 'mythic'
          ? 0.26
          : item.rarity === 'legendary'
            ? 0.2
            : 0.11;

      const beam = new THREE.Mesh(
        SHARED_BEAM_CYL_GEO,
        getDropBasicMat(beamHex, item.rarity === 'rare' ? 0.32 : 0.62)
      );
      beam.scale.set(w, h, w);
      beam.position.y = h / 2;
      g.add(beam);

      if (item.rarity === 'legendary' || item.rarity === 'mythic' || item.rarity === 'set') {
        const ring = new THREE.Mesh(SHARED_DROP_RING_GEO, getDropBasicMat(beamHex, 0.85));
        ring.position.y = 0.04;
        const halo = new THREE.Mesh(SHARED_DROP_HALO_GEO, getDropBasicMat(beamHex, 0.22));
        halo.position.y = 0.03;
        g.add(ring, halo);

        if (isPrimal || isAncient) {
          const outer = new THREE.Mesh(
            SHARED_PRIMAL_OUTER_RING_GEO,
            getDropBasicMat(isPrimal ? 0xffe066 : 0xffaa33, 0.9)
          );
          outer.position.y = 0.05;
          g.add(outer);
        }
      }
    }

    const scatter = new THREE.Vector3(
      origin.x + (Math.random() - 0.5) * 2.4,
      0.1,
      origin.z + (Math.random() - 0.5) * 2.4
    );
    this.clampToArena(scatter);
    g.position.copy(scatter);
    this.renderer.dynamicGroup.add(g);

    const el = document.createElement('div');
    el.className = `loot-label rarity-${item.rarity} ${isPrimal ? 'quality-primal' : isAncient ? 'quality-ancient' : ''}`;
    el.textContent = `${item.icon} ${formatItemDisplayName(item)}`;
    this.floatingLayer.appendChild(el);

    const drop: GroundDrop = {
      id: this.nextEntityId++,
      kind: 'item',
      pos: scatter,
      velY: 4.5,
      mesh: g,
      labelEl: el,
      item,
    };
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pickupDrop(drop);
    });
    this.drops.push(drop);
    this.sound.playLootBeam(item.rarity);
  }

  private spawnVoucherDrop(origin: THREE.Vector3, amount: number): void {
    // Merge nearby voucher drop if present
    for (const ex of this.drops) {
      if (ex.kind === 'voucher' && ex.pos.distanceTo(origin) < 3.5) {
        ex.amount = (ex.amount ?? 1) + amount;
        if (ex.labelEl) ex.labelEl.textContent = `📜 背包扩张券 ×${ex.amount}`;
        return;
      }
    }

    const col = 0xd966ff;
    const g = new THREE.Group();
    const scroll = new THREE.Mesh(SHARED_ITEM_CUBE_GEO, getDropStdMat(col, 1.1));
    scroll.position.y = 0.22;
    const beam = new THREE.Mesh(SHARED_BEAM_CYL_GEO, getDropBasicMat(col, 0.52));
    beam.scale.set(0.2, 5.5, 0.2);
    beam.position.y = 2.75;
    g.add(scroll, beam);

    const pos = this.clampToArena(
      new THREE.Vector3(origin.x + (Math.random() - 0.5) * 1.8, 0.1, origin.z + (Math.random() - 0.5) * 1.8)
    );
    g.position.copy(pos);
    this.renderer.dynamicGroup.add(g);

    const el = document.createElement('div');
    el.className = 'loot-label rarity-mythic';
    el.style.borderColor = '#d966ff';
    el.style.color = '#f0b3ff';
    el.textContent = `📜 背包扩张券 ×${amount}`;
    this.floatingLayer.appendChild(el);

    const drop: GroundDrop = {
      id: this.nextEntityId++,
      kind: 'voucher',
      pos,
      velY: 4.8,
      mesh: g,
      labelEl: el,
      amount,
    };
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pickupDrop(drop);
    });
    this.drops.push(drop);
  }

  private spawnCurrencyDrop(kind: 'gold' | 'ore' | 'globe', origin: THREE.Vector3, amount: number): void {
    // Merge nearby gold / Enhancement Stone stacks to keep DOM & scene ultra-light!
    if (kind === 'gold' || kind === 'ore') {
      for (const ex of this.drops) {
        if (ex.kind === kind && ex.pos.distanceTo(origin) < 3.2) {
          ex.amount = (ex.amount ?? 1) + amount;
          if (kind === 'ore' && ex.labelEl) {
            ex.labelEl.textContent = `💎 强化石 ×${ex.amount}`;
          }
          return;
        }
      }
    }

    const g = new THREE.Group();
    const col = kind === 'gold' ? 0xffd54f : kind === 'ore' ? 0x38d8ff : 0xff2a55;
    const m = new THREE.Mesh(SHARED_CURRENCY_GEO, getDropStdMat(col, 0.9));
    m.position.y = 0.2;
    g.add(m);

    const pos = new THREE.Vector3(
      origin.x + (Math.random() - 0.5) * 1.6,
      0,
      origin.z + (Math.random() - 0.5) * 1.6
    );
    this.clampToArena(pos);
    g.position.copy(pos);
    this.renderer.dynamicGroup.add(g);

    let labelEl: HTMLDivElement | undefined;
    if (kind === 'ore') {
      labelEl = document.createElement('div');
      labelEl.className = 'loot-label rarity-magic';
      labelEl.style.fontSize = '11px';
      labelEl.textContent = `💎 强化石 ×${amount}`;
      this.floatingLayer.appendChild(labelEl);
    }

    const drop: GroundDrop = {
      id: this.nextEntityId++,
      kind,
      pos,
      velY: 3.4,
      mesh: g,
      labelEl,
      amount,
    };
    labelEl?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pickupDrop(drop);
    });
    this.drops.push(drop);
  }

  private spawnWave(count: number): void {
    if (!this.isDungeonMode || this.bossDefeated) return;
    const isSanctum = this.mode === 'sanctum';
    const diffCfg = DIFFICULTY_CONFIGS[this.save.selectedDifficulty];
    const poolByBiome: Record<Exclude<BiomeId, 'camp'>, MonsterArchetype[]> = {
      crypt: ['skeleton', 'skeleton', 'archer', 'cultist'],
      sanctum: ['cultist', 'skeleton', 'archer', 'brute'],
      forge: ['brute', 'skeleton', 'cultist', 'archer'],
      emerald_sanctum: ['brute', 'cultist', 'archer', 'brute'],
      hex_archive: ['skeleton','archer','cultist','brute'],
      rainbow: ['brute'],
      boss_throne: ['brute', 'cultist', 'archer', 'brute'],
    };
    const pool = poolByBiome[this.biome as Exclude<BiomeId, 'camp'>];
    const accent = BIOME_PALETTES[this.biome].torchColor;

    for (let i = 0; i < count; i++) {
      if (this.monsters.length >= 24) break;
      const arch = pool[Math.floor(Math.random() * pool.length)];
      const eliteChance = isSanctum ? 0.34 : diffCfg.eliteChance;
      const isElite = Math.random() < eliteChance;

      let sx = 0;
      let sz = 0;
      for (let tries = 0; tries < 10; tries++) {
        sx = (Math.random() * 2 - 1) * (this.halfExtent - 1.8);
        sz = (Math.random() * 2 - 1) * (this.halfExtent - 1.8);
        if (Math.hypot(sx - this.heroPos.x, sz - this.heroPos.z) > 6.5) break;
      }

      const baseHpMap: Record<MonsterArchetype, number> = {
        skeleton: 86,
        archer: 70,
        cultist: 78,
        brute: 155,
        boss: 950,
      };
      const baseAtkMap: Record<MonsterArchetype, number> = {
        skeleton: 14,
        archer: 16,
        cultist: 17,
        brute: 22,
        boss: 32,
      };
      const speedMap: Record<MonsterArchetype, number> = {
        skeleton: 3.15,
        archer: 2.55,
        cultist: 2.45,
        brute: 2.35,
        boss: 2.8,
      };

      const affixes: string[] = [];
      if (isElite) {
        const shuffled = [...ELITE_AFFIX_POOL].sort(() => Math.random() - 0.5);
        affixes.push(...shuffled.slice(0, isSanctum ? 3 : diffCfg.eliteAffixCount));
      }

      const hp = Math.round(
        calcMonsterHp(
          baseHpMap[arch],
          this.riftFloor,
          this.save.selectedDifficulty,
          this.hero.level,
          isSanctum
        ) * (isElite ? 3.2 : 1)
      );
      const atk = Math.round(
        calcMonsterAtk(
          baseAtkMap[arch],
          this.riftFloor,
          this.save.selectedDifficulty,
          this.hero.level,
          isSanctum
        ) * (isElite ? 1.45 : 1)
      );

      const rig = createMonsterRig(arch, isElite, accent, this.biome);
      rig.root.position.set(sx, 0, sz);
      this.renderer.dynamicGroup.add(rig.root);

      const nameMap: Record<MonsterArchetype, string> = {
        skeleton: isSanctum ? '圣殿死灵卫' : '骸骨死士',
        archer: isSanctum ? '翡翠猎魂弓' : '幽冥骨弓',
        cultist: isSanctum ? '堕落秘法师' : '鲜血巫师',
        brute: isSanctum ? '远古翡翠巨像' : '深渊巨魔',
        boss: '深渊领主',
      };

      this.monsters.push({
        id: this.nextEntityId++,
        name: isElite ? `精英 · ${nameMap[arch]}` : nameMap[arch],
        archetype: arch,
        isElite,
        isBoss: false,
        affixes,
        pos: new THREE.Vector3(sx, 0, sz),
        rig,
        hp,
        maxHp: hp,
        atk,
        speed: speedMap[arch] * (affixes.includes('嗜血狂暴') ? 1.28 : 1) * (isSanctum ? 1.12 : 1),
        radius: arch === 'brute' ? 0.68 : 0.48,
        attackCd: 0.6 + Math.random() * 0.8,
        specialCd: 3.5,
        hitFlash: 0,
        chillTimer: 0,
        poisonTimer: 0,
        poisonDps: 0,
        shieldTimer: 0,
      });
    }
  }

  private spawnBossRaidHeralds(): void {
    this.raidHeraldsRemaining = 2;
    this.sound.playBossHorn();
    this.renderer.triggerShake(0.35, 0.25);

    const heralds: { name: string; x: number; z: number; col: number }[] = [
      { name: '狱火魔神护法 · 贝利亚', x: -4.8, z: -4.2, col: 0xff3355 },
      { name: '虚空魔神护法 · 阿巴顿', x: 4.8, z: -4.2, col: 0xc026d3 },
    ];

    for (const h of heralds) {
      const pos = this.clampToArena(new THREE.Vector3(h.x, 0, h.z));
      const hp = calcMonsterHp(
        760,
        this.riftFloor,
        this.save.selectedDifficulty,
        this.hero.level,
        false,
        true
      );
      const atk = calcMonsterAtk(
        29,
        this.riftFloor,
        this.save.selectedDifficulty,
        this.hero.level,
        false,
        true
      );
      const rig = createMonsterRig('boss', true, h.col, h.x < 0 ? 'fire' : 'void');
      rig.root.scale.setScalar(0.92);
      rig.root.position.copy(pos);
      this.renderer.dynamicGroup.add(rig.root);

      this.monsters.push({
        id: this.nextEntityId++,
        name: h.name,
        archetype: 'boss',
        isElite: true,
        isBoss: false,
        affixes: ['双子魔神护法', '高爆率 · 掉噬魂成长套装', '必掉扩张券'],
        pos,
        rig,
        hp,
        maxHp: hp,
        atk,
        speed: 2.85,
        radius: 0.92,
        attackCd: 1.0,
        raidRole: h.x < 0 ? 'fire' : 'void',
        specialCd: h.x < 0 ? 2.2 : 3.8,
        hitFlash: 0,
        chillTimer: 0,
        poisonTimer: 0,
        poisonDps: 0,
        shieldTimer: 0,
      });
      this.vfx.spawnShockwave(pos, 3.5, h.col, 0.35, true);
    }
  }

  private spawnRiftBoss(): void {
    this.bossSpawned = true;
    this.sound.playBossHorn();
    this.renderer.triggerShake(0.45, 0.35);

    const isSanctum = this.mode === 'sanctum';
    const isBossRaid = this.mode === 'boss_raid';
    const angle = Math.random() * Math.PI * 2;
    const bx = isBossRaid ? 0 : Math.cos(angle) * 7.5;
    const bz = isBossRaid ? -4.8 : Math.sin(angle) * 7.5;
    const pos = this.clampToArena(new THREE.Vector3(bx, 0, bz));

    const hp = calcMonsterHp(
      isBossRaid ? 1580 : 980,
      this.riftFloor,
      this.save.selectedDifficulty,
      this.hero.level,
      isSanctum,
      isBossRaid
    );
    const atk = calcMonsterAtk(
      isBossRaid ? 42 : 34,
      this.riftFloor,
      this.save.selectedDifficulty,
      this.hero.level,
      isSanctum,
      isBossRaid
    );
    const archiveChapter = this.biome === 'hex_archive' ? Math.min(3, Math.floor((this.riftFloor - 1) / 3)) : -1;
    const archiveGuardians = [
      {name:'档案哨卫',color:0x69baff,scale:1},
      {name:'折光守卫',color:0x7be8c4,scale:1.06},
      {name:'星穹典狱长',color:0xd0abff,scale:1.13},
      {name:'秘闻终局 · 棱光裁决者',color:0xf5ce82,scale:1.27},
    ];
    const archiveGuardian = archiveGuardians[archiveChapter];
    const bossCol = archiveGuardian?.color ??
      (this.biome === 'rainbow' ? 0x89e8ce : isBossRaid ? 0xff1e6e : isSanctum ? 0x00ff77 : 0xff4400);
    const rig = this.biome === 'rainbow' ? createPrismRam() : createMonsterRig('boss', true, bossCol, this.biome);
    if (archiveGuardian) rig.root.scale.setScalar(archiveGuardian.scale);
    else if (isBossRaid) rig.root.scale.setScalar(1.22);
    rig.root.position.copy(pos);
    this.renderer.dynamicGroup.add(rig.root);

    const bossName = archiveGuardian?.name ?? BOSS_NAMES[this.biome as Exclude<BiomeId, 'camp'>];
    this.monsters.push({
      id: this.nextEntityId++,
      name: bossName,
      archetype: 'boss',
      isElite: true,
      isBoss: true,
      affixes: this.biome === 'rainbow' ? ['虹冕守护者', '必掉一件彩虹成长装备'] : isBossRaid
        ? ['万魔之皇 · 4.5x爆率', '必掉2~3件噬魂成长套装(普通/远古/太古)', '必掉扩张券×2']
        : isSanctum
          ? ['圣殿主宰', '翡翠冥火', '掉太古套装与扩张券']
          : ['深渊守卫', '毁灭重击', '掉落扩张券'],
      pos,
      rig,
      hp,
      maxHp: hp,
      atk,
      speed: isBossRaid ? 3.15 : isSanctum ? 3.05 : 2.75,
      radius: isBossRaid ? 1.2 : 1.05,
      attackCd: 0.95,
      specialCd: isBossRaid ? 2.0 : 2.3,
      hitFlash: 0,
      chillTimer: 0,
      poisonTimer: 0,
      poisonDps: 0,
      shieldTimer: 0,
    });

    this.vfx.spawnShockwave(pos, isBossRaid ? 5.6 : 4.5, bossCol, 0.45, true);
    this.callbacks.onToast(`⚠️ 终极领主降临：【${bossName}】！`, 'legendary');
    this.callbacks.onStateChanged();
  }

  private onBossKilled(): void {
    if (this.bossDefeated) return;
    this.bossDefeated = true;

    for (const m of [...this.monsters]) {
      disposeOwned(m.rig.root);
    }
    this.monsters = [];

    const archive = this.biome === 'hex_archive';
    const rainbow = this.biome === 'rainbow';
    if (rainbow) {
      this.callbacks.onToast('🌈 彩虹魔羊已击败！拾取虹冕装备后可继续下一场或返回营地！', 'legendary');
    } else if (this.mode === 'boss_raid') {
      this.hero.highestBossRaidTier = Math.max(this.hero.highestBossRaidTier ?? 0, this.riftFloor);
      const nextUnlocked = this.riftFloor + 1;
      this.hero.maxReachedBossRaidTier = Math.max(this.getMaxReachedBossRaidTier(), nextUnlocked);
      this.hero.savedBossRaidTier = nextUnlocked;
    } else if (this.mode === 'sanctum') {
      this.hero.highestSanctumFloor = Math.max(this.hero.highestSanctumFloor ?? 0, this.riftFloor);
      const nextUnlocked = this.riftFloor + 1;
      this.hero.maxReachedSanctumFloor = Math.max(this.getMaxReachedSanctumFloor(), nextUnlocked);
      this.hero.savedSanctumFloor = nextUnlocked;
    } else if (!archive) {
      const d = this.save.selectedDifficulty;
      const prevBest = this.hero.highestRiftByDiff[d] ?? 0;
      if (this.riftFloor > prevBest) {
        this.hero.highestRiftByDiff[d] = this.riftFloor;
      }
      const nextUnlocked = this.riftFloor + 1;
      if (!this.hero.maxReachedRiftByDiff) this.hero.maxReachedRiftByDiff = { 1: 1, 2: 1, 3: 1, 4: 1 };
      if (!this.hero.savedRiftFloorByDiff) this.hero.savedRiftFloorByDiff = { 1: 1, 2: 1, 3: 1, 4: 1 };
      this.hero.maxReachedRiftByDiff[d] = Math.max(this.getMaxReachedRiftFloor(), nextUnlocked);
      this.hero.savedRiftFloorByDiff[d] = nextUnlocked;
    }
    persistSaveData(this.save);

    const nextMode = this.rainbowOrigin?.mode ?? this.mode;
    const nextFloor = this.rainbowOrigin?.nextFloor ?? this.riftFloor + 1;
    const nextCol = nextMode === 'boss_raid' ? 0xff1e6e : nextMode === 'sanctum' ? 0x00ff66 : 0xff5500;
    const nextTitle = nextMode === 'boss_raid' ? `铁血讨伐 · 第 ${nextFloor} 阶` :
      nextMode === 'sanctum' ? `翡翠圣殿 · 第 ${nextFloor} 层` : `深渊裂隙 · 第 ${nextFloor} 层`;

    if ((!archive || this.riftFloor < 10) && (!rainbow || this.rainbowOrigin)) {
      const nextPortal = createPortalMesh(nextCol);
      const pos = this.clampToArena(new THREE.Vector3(-2.6, 0, -2.5));
      nextPortal.position.copy(pos);
      this.addStation({
        id: 'next_floor',
        title: archive ? '海克斯秘闻 · 下一层' : nextTitle,
        subtitle: archive ? '保留本趟选牌，继续挑战' : '提升难度与掉落，继续挑战',
        pos,
        radius: 2.1,
        mesh: nextPortal,
      });
    }

    if (!archive && !rainbow && this.isDungeonMode) {
      this.hero.rainbowPity = (this.hero.rainbowPity ?? 0) + 1;
      const spawnedRainbow = this.hero.rainbowPity >= 4 || Math.random() < 0.25;
      if (spawnedRainbow) {
        this.hero.rainbowPity = 0;
        const portal = createPortalMesh(0xeeb1ff);
        const pos = this.clampToArena(new THREE.Vector3(0, 0, 1.8));
        portal.position.copy(pos);
        this.addStation({
          id: 'rainbow_portal',
          title: '🌈 彩虹秘境',
          subtitle: '挑战彩虹魔羊 · 必掉虹冕成长套装',
          pos,
          mesh: portal,
          radius: 2,
        });
        this.vfx.playPixel('portal', pos, 2.75, 0.85);
        this.callbacks.onToast('彩虹秘境已开启 · 在中央进入，讨伐彩虹魔羊！', 'legendary');
      }
      persistSaveData(this.save);
    }
    const campPortal = createPortalMesh(0x38b6ff);
    const p2 = this.clampToArena(new THREE.Vector3(2.6, 0, -2.5));
    campPortal.position.copy(p2);
    this.addStation({
      id: 'return_camp',
      title: '🏛️ 凯旋返回庇护所',
      subtitle: archive ? '带回本次抽卡券与通关奖励' : '返回营地整理装备',
      pos: p2,
      radius: 2.1,
      mesh: campPortal,
    });

    if (archive) {
      if (this.riftFloor === 10) {
        this.hero.archiveCores = (this.hero.archiveCores ?? 0) + 1;
        this.hero.archiveTickets = (this.hero.archiveTickets ?? 0) + 1;
        this.hero.archiveDiscovered = [...new Set([...(this.hero.archiveDiscovered ?? []),...this.archiveRun])];
        persistSaveData(this.save);
        this.callbacks.onToast('秘闻通关 · 海克斯核心 +1，抽卡券 +1。回营后可绑定！','legendary');
      } else if (this.riftFloor % 3 === 0) {
        this.hero.archiveTickets = (this.hero.archiveTickets ?? 0) + 1;
        this.archiveDraft = [];
        this.archiveRerolled.clear();
        for(let i=0;i<3;i++){
          const card=archiveChoice([...this.archiveRun,...this.archiveDraft.map(r=>r.id)]);
          if(card) this.archiveDraft.push(card);
        }
        this.paused = true;
        this.clearInput();
        this.callbacks.onPromptRuneChoices([...this.archiveDraft]);
      }
      return;
    }
    // Bonus Boss Victory Blessing Draft!
    this.triggerRuneDraft();
    this.callbacks.onToast('领主陨落！获得一次通关经典赐福。', 'legendary');
  }

  private damagePlayer(rawAtk: number, attackerPos?: THREE.Vector3): void {
    if (this.invulnTimer > 0 || this.mode === 'camp') return;

    const ironRank = this.stats.talents.barb_iron ?? 0;
    if (this.hero.classId === 'barbarian' && ironRank > 0) {
      this.gainResource(ironRank * 2);
    }

    this.soulShieldReady=this.animClock+9;
    if(this.activeRunes.archive_lol_defend && Math.random()<Math.min(.50,this.stats.critRate*.5))rawAtk*=.80;
    let mitigation = this.stats.damageReduction;
    if (this.buffAncestralTimer > 0) mitigation = Math.min(0.85, mitigation + 0.22);
    if (this.isWhirlwinding && (this.stats.activeSetCounts.barb_wastes ?? 0) >= 4) {
      mitigation = Math.min(0.88, mitigation + 0.35);
    }
    if ((this.stats.activeSetCounts.barb_growth ?? 0) >= 6) {
      mitigation = Math.min(0.9, mitigation + 0.35);
    }
    if (this.petGuardUntil > this.animClock) {
      mitigation = Math.min(0.9, mitigation + 0.12);
    }
    const closeStacks = this.activeRunes.close_quarters ?? 0;
    if (closeStacks > 0 && attackerPos && attackerPos.distanceTo(this.heroPos) <= 4.2) {
      mitigation = Math.min(0.9, mitigation + Math.min(0.36, closeStacks * 0.04));
    }

    let dmg = Math.max(1, Math.round(rawAtk * (1 - mitigation)));

    // Sacred Barrier absorbs damage first!
    if (this.barrier > 0) {
      const absorbed = Math.min(this.barrier, dmg);
      this.barrier -= absorbed;
      dmg -= absorbed;
      if (this.barrier <= 0) {
        this.barrier = 0;
        this.recomputeStats(false);
      }
    }

    // Thorns Retribution Blessing!
    const thornsStacks = this.activeRunes.thorns_retribution ?? 0;
    if (thornsStacks > 0) {
      this.vfx.spawnShockwave(this.heroPos, 3.8, 0xffaa33, 0.2);
      const tDmg = this.stats.atk * 1.9 * thornsStacks;
      for (const m of [...this.monsters]) {
        if (m.pos.distanceTo(this.heroPos) <= 4.0 + m.radius) {
          this.damageMonster(m, tDmg, 0, false);
        }
      }
    }

    if (dmg <= 0) {
      this.invulnTimer = 0.22;
      this.vfx.spawnDamageText(this.heroPos, '护盾格挡', 'notice');
      return;
    }

    this.hp -= dmg;
    this.invulnTimer = 0.28;
    this.renderer.triggerShake(0.22, 0.14);
    this.vfx.spawnDamageText(this.heroPos, `-${gameNumber(dmg)}`, 'playerHit');

    if (this.hp <= 0) {
      this.tankStacks=Math.floor(this.tankStacks*.35);
      // Phoenix Rebirth Cheat-Death Blessing!
      if (this.phoenixChargesLeft > 0) {
        this.phoenixChargesLeft -= 1;
        const pStacks = this.activeRunes.phoenix_rebirth ?? 1;
        this.hp = Math.round(this.stats.maxHp * Math.min(1, 0.4 + pStacks * 0.12));
        this.invulnTimer = 2.0;
        this.sound.playExplosion();
        this.vfx.spawnShockwave(this.heroPos, 5.5, 0xff8800, 0.45, true);
        this.vfx.spawnDamageText(this.heroPos, '☀️ 涅槃重生!', 'notice');
        for (const m of [...this.monsters]) {
          if (m.pos.distanceTo(this.heroPos) <= 5.5) {
            this.damageMonster(m, this.stats.atk * 4.5, 0.2, false);
          }
        }
        this.callbacks.onStateChanged();
        return;
      }

      this.hp = 1;
      this.callbacks.onToast(
        `💀 你在第 ${this.riftFloor} 层力竭撤回庇护所（装备、永久海克斯与第 ${this.riftFloor} 层进度全部保留！）`,
        'warn'
      );
      this.enterCamp();
    }
    this.callbacks.onStateChanged();
  }

  private clampToArena(v: THREE.Vector3): THREE.Vector3 {
    const limit = this.halfExtent - 0.85;
    v.x = Math.max(-limit, Math.min(limit, v.x));
    v.z = Math.max(-limit, Math.min(limit, v.z));
    return v;
  }

  public update(dt: number): void {
    this.animClock += dt;
    animateScenery(this.renderer.worldGroup,this.animClock);

    for (const b of this.braziers) {
      const fl = b.getObjectByName('flame');
      if (fl) {
        fl.scale.y = 0.85 + Math.sin(this.animClock * 13 + b.position.x) * 0.22;
        fl.rotation.y += dt * 4;
      }
    }

    if (this.mode === 'camp') {
      for (const npc of this.campNpcs) {
        animateArtwork(npc.npcBody,dt,false);
        if (npc.role === 'blacksmith') {
          npc.actionArm.rotation.x = -0.35 + Math.sin(this.animClock * 5.2) * 0.55;
        } else if (npc.role === 'reforge') {
          npc.npcBody.position.y = 0.14 + Math.sin(this.animClock * 2.6) * 0.08;
          const cube = npc.root.getObjectByName('floating_prop');
          if (cube) {
            cube.rotation.y += dt * 2.2;
            cube.rotation.x += dt * 1.4;
          }
        } else if (npc.role === 'talent') {
          const tome = npc.root.getObjectByName('floating_prop');
          if (tome) {
            tome.position.y = 1.05 + Math.sin(this.animClock * 3) * 0.06;
            tome.rotation.y = Math.sin(this.animClock * 1.5) * 0.25;
          }
        } else if (npc.role === 'boss_hunter') {
          npc.actionArm.rotation.x = -0.22 + Math.sin(this.animClock * 3.4) * 0.16;
          npc.npcBody.position.y = Math.abs(Math.sin(this.animClock * 2.2)) * 0.04;
        } else {
          npc.npcBody.position.y = Math.abs(Math.sin(this.animClock * 1.8 + npc.root.position.x)) * 0.03;
        }
      }
    }

    for (const st of this.stations) {
      if (st.used) continue;
      const scr = this.renderer.worldToScreen(new THREE.Vector3(st.pos.x, 2.45, st.pos.z));
      st.labelEl.style.transform = `translate(-50%, -50%) translate(${scr.x.toFixed(1)}px, ${scr.y.toFixed(1)}px)`;
    }

    if (this.paused || this.uiPaused) {
      this.renderer.updateCamera(this.heroPos, dt);
      return;
    }

    if (this.mode === 'camp') this.trainingClock += dt;
    this.updateAim();

    if(this.activeRunes.archive_lol_mountain && this.mode!=='camp' && this.animClock>=this.soulShieldReady){
      this.soulShieldReady=this.animClock+9;
      this.barrier=Math.max(this.barrier,Math.ceil(this.stats.maxHp*.12));
    }
    if(this.rhythmStacks>0 && this.animClock>=this.rhythmUntil){this.rhythmStacks=0;this.recomputeStats(false);}
    if(this.tapStacks>0 && this.animClock>=this.tapUntil){this.tapStacks=0;this.recomputeStats(false);}
    if(this.cloudUntil>0 && this.animClock>=this.cloudUntil){this.cloudUntil=0;this.recomputeStats(false);}
    const basicStep = dt*(this.awakenUntil>this.animClock?2.8:1);
    this.cooldowns.basic = Math.max(0, this.cooldowns.basic - basicStep);
    this.cooldowns.core = Math.max(0, this.cooldowns.core - basicStep);
    this.cooldowns.dash = Math.max(0, this.cooldowns.dash - basicStep);
    this.cooldowns.ultimate = Math.max(0, this.cooldowns.ultimate - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.whirlBladeTick = Math.max(0, this.whirlBladeTick - dt);
    this.setTornadoTick = Math.max(0, this.setTornadoTick - dt);
    this.growth4ProcTick = Math.max(0, this.growth4ProcTick - dt);

    if (!this.mouseButtons.right) {
      this.isWhirlwinding = false;
    }

    if (this.buffAncestralTimer > 0) {
      this.buffAncestralTimer -= dt;
      this.heroRig.body.scale.setScalar(1.32);
      if (this.buffAncestralTimer <= 0) {
        this.heroRig.body.scale.setScalar(1);
        this.recomputeStats(false);
      }
    }
    if (this.buffShadowCritTimer > 0) {
      this.buffShadowCritTimer -= dt;
      if (this.buffShadowCritTimer <= 0) this.recomputeStats(false);
    }
    if (this.buffFrenzyTimer > 0) {
      this.buffFrenzyTimer -= dt;
      if (this.buffFrenzyTimer <= 0) this.recomputeStats(false);
    }

    // Sacred Barrier Periodic Blessing
    const barrierStacks = this.activeRunes.sacred_barrier ?? 0;
    if (barrierStacks > 0) {
      this.barrierTick -= dt;
      if (this.barrierTick <= 0) {
        this.barrierTick = 6.0;
        const hadNone = this.barrier <= 0;
        this.barrier = Math.round(this.stats.maxHp * Math.min(1.2, 0.15 * barrierStacks));
        if (hadNone) this.recomputeStats(false);
      }
    }

    // Frost Pulse Periodic Blessing
    const pulseStacks = this.activeRunes.frost_pulse ?? 0;
    if (pulseStacks > 0 && this.monsters.length > 0 && this.isDungeonMode) {
      this.frostPulseTick -= dt;
      if (this.frostPulseTick <= 0) {
        this.frostPulseTick = Math.max(1.8, 4.4 - pulseStacks * 0.22);
        const r = 4.2;
        this.vfx.spawnShockwave(this.heroPos, r, 0x4deeea, 0.3, true);
        for (const m of [...this.monsters]) {
          if (m.pos.distanceTo(this.heroPos) <= r + m.radius) {
            m.chillTimer = Math.max(m.chillTimer, 3.0);
            m.shatterUntil = Math.max(m.shatterUntil ?? 0, this.animClock + 3);
            this.damageMonster(m, this.stats.atk * 1.45 * pulseStacks, 0, false);
          }
        }
      }
    }

    if (this.hero.classId !== 'barbarian') {
      let regenRate = 9.5;
      if (this.hero.classId === 'sorcerer') {
        regenRate *= 1 + (this.stats.talents.sorc_intellect ?? 0) * 0.08;
        if ((this.stats.activeSetCounts.sorc_talrasha ?? 0) >= 2) regenRate *= 2.0;
      }
      this.resource = Math.min(this.maxResource, this.resource + dt * regenRate);
    } else if (!this.mouseButtons.left && !this.mouseButtons.right) {
      this.resource = Math.max(0, this.resource - dt * 2.2);
    }

    const regenStacks = this.activeRunes.iron_fortress ?? 0;
    if (regenStacks > 0 && this.hp < this.stats.maxHp) {
      const pctSec = Math.min(0.18, regenStacks * 0.015);
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * pctSec * dt);
    }

    if (this.isDungeonMode && this.stats.aspects.has('mythic_hellfire_crown') && this.monsters.length > 0) {
      this.hellfireCrownTick -= dt;
      if (this.hellfireCrownTick <= 0) {
        this.hellfireCrownTick = 2.4;
        const target = this.monsters[Math.floor(Math.random() * this.monsters.length)];
        this.spawnPlayerMeteor(target.pos.clone());
      }
    }

    // 6-Piece Evolving Growth Set Automatic Awakening Domain Strike!
    const barb6 = (this.stats.activeSetCounts.barb_growth ?? 0) >= 6;
    const sorc6 = (this.stats.activeSetCounts.sorc_growth ?? 0) >= 6;
    const rogue6 = (this.stats.activeSetCounts.rogue_growth ?? 0) >= 6;
    if ((barb6 || sorc6 || rogue6) && this.isDungeonMode && this.monsters.length > 0) {
      this.growth6DomainTick -= dt;
      if (this.growth6DomainTick <= 0) {
        this.growth6DomainTick = rogue6 ? 1.1 : barb6 ? 1.2 : 1.3;
        const domainCol = barb6 ? 0xff1e56 : sorc6 ? 0x60a5fa : 0xd946ef;
        const mult = sorc6 ? 5.2 : rogue6 ? 5.0 : 4.8;
        const r = 6.2;
        this.vfx.spawnShockwave(this.heroPos, r, domainCol, 0.32, true);
        let hitCount = 0;
        for (const m of [...this.monsters]) {
          if (m.pos.distanceTo(this.heroPos) <= r + m.radius) {
            if (hitCount < 4) {
              this.vfx.spawnLightningBolt(this.heroPos, m.pos, domainCol);
            }
            if (sorc6) m.chillTimer = Math.max(m.chillTimer, 2.6);
            this.damageMonster(m, this.stats.atk * mult, 0.12, false);
            hitCount++;
          }
        }
      }
    }

    let inX = 0;
    let inY = 0;
    if (!this.activeDash) {
      inX = this.touchMove.x;
      inY = this.touchMove.y;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    }

    const moveVec = new THREE.Vector3();
    if (inX !== 0 || inY !== 0) {
      moveVec.x = inX - inY;
      moveVec.z = -inX - inY;
      const strength = Math.min(1, Math.hypot(inX, inY));
      moveVec.normalize().multiplyScalar(this.stats.moveSpeed * dt * strength);
      if (this.touchMove.lengthSq() > 0) this.heroYaw = Math.atan2(moveVec.x, moveVec.z);
      this.heroPos.add(moveVec);
      this.clampToArena(this.heroPos);

      for (const ob of this.obstacles) {
        const dx = this.heroPos.x - ob.x;
        const dz = this.heroPos.z - ob.z;
        const dist = Math.hypot(dx, dz);
        const minD = ob.radius + 0.42;
        if (dist < minD && dist > 0.001) {
          this.heroPos.x = ob.x + (dx / dist) * minD;
          this.heroPos.z = ob.z + (dz / dist) * minD;
        }
      }

      this.heroRig.body.position.y = Math.abs(Math.sin(this.animClock * 13)) * 0.11;

      if (this.isDungeonMode && this.stats.aspects.has('mythic_tyrant_treads')) {
        this.fireTrailTick -= dt;
        if (this.fireTrailTick <= 0) {
          this.fireTrailTick = 0.35;
          this.spawnPersistentVortex(this.heroPos.clone(), 1.4, 1.8, this.stats.atk * 1.1);
        }
      }
    } else if (!this.activeDash) {
      this.heroRig.body.position.y *= 0.85;
    }

    this.updateActiveDash(dt);
    this.heroRig.root.position.copy(this.heroPos);
    const moving = inX !== 0 || inY !== 0 || Boolean(this.activeDash && this.activeDash.classId === 'barbarian');
    animateArtwork(this.heroRig.body, dt, moving);
    if (!this.activeDash && (this.activeRunes.archive_lol_goliath || this.activeRunes.archive_lol_engine)) {
      const mass = (this.activeRunes.archive_lol_goliath ? 0.25 : 0) + Math.min(0.5, this.tankStacks * 0.025);
      this.heroRig.body.scale.setScalar(Math.max(this.heroRig.body.scale.x, 1 + mass));
    }
    const mantle = this.heroRig.body.getObjectByName('archive-wings');
    if (mantle) {
      mantle.children.forEach((side, i) => {
        side.rotation.y = (i === 0 ? -0.24 : 0.24) + Math.sin(this.animClock * 4) * (i === 0 ? 0.18 : -0.18);
      });
    }
    this.updateCompanionPet(dt);
    if (!this.activeDash && !(this.hero.classId === 'barbarian' && this.isWhirlwinding)) {
      this.heroRig.body.rotation.y = this.heroYaw;
    }
    this.heroRig.rightArm.rotation.x *= Math.pow(0.05, dt);

    if (this.orbitGroup.children.length > 0) {
      this.orbitGroup.position.copy(this.heroPos);
      this.orbitGroup.rotation.y += dt * 4.2;
      const orbStacks = this.activeRunes.orbit_blades ?? 1;
      const orbDmg = this.stats.atk * (0.7 + orbStacks * 0.35);
      for (const [mid, cd] of this.orbitHitCooldown.entries()) {
        if (cd - dt <= 0) this.orbitHitCooldown.delete(mid);
        else this.orbitHitCooldown.set(mid, cd - dt);
      }
      for (const blade of this.orbitGroup.children) {
        const worldBladePos = new THREE.Vector3();
        blade.getWorldPosition(worldBladePos);
        worldBladePos.y = 0;
        for (const m of [...this.monsters]) {
          if (this.orbitHitCooldown.has(m.id)) continue;
          if (m.pos.distanceTo(worldBladePos) <= 0.8 + m.radius) {
            this.orbitHitCooldown.set(m.id, 0.38);
            this.damageMonster(m, orbDmg, 0, false);
          }
        }
      }
    }

    // Reworked Blade Waltz (利刃华尔兹): rapidly dashes back and forth across monsters leaving phantom slash trails!
    const waltzStacks = this.activeRunes.archive_lol_blade_waltz ?? 0;
    if (waltzStacks > 0 && this.mode !== 'camp' && this.monsters.length > 0 && this.animClock >= this.bladeWaltzReady) {
      const alive = this.monsters.filter((m) => m.hp > 0 && m.pos.distanceTo(this.heroPos) <= 10.5);
      if (alive.length > 0) {
        this.bladeWaltzReady = this.animClock + Math.max(1.2, 2.4 - (waltzStacks - 1) * 0.25);
        const hits = Math.min(8, 4 + waltzStacks);
        let prevPos = this.heroPos.clone();
        const waltzDmg = this.stats.atk * (1.85 + waltzStacks * 0.45);
        for (let i = 0; i < hits; i++) {
          const target = alive[i % alive.length];
          if (!target || target.hp <= 0) continue;
          this.vfx.spawnLightningBolt(prevPos, target.pos, i % 2 === 0 ? 0xf5d0fe : 0x38bdf8);
          this.vfx.spawnSlashArc(target.pos, i * 1.15, 1.9, i % 2 === 0 ? 0xe879f9 : 0x7dd3fc);
          const ghost = buildHeroPhantomSnapshot(this.heroRig.body, target.pos, this.heroYaw + i * 1.1, 0xc084fc, 0.15);
          this.vfx.spawnFadingObject(ghost.group, ghost.mat, 0.28);
          this.damageMonster(target, waltzDmg, 0.15, false);
          prevPos = target.pos.clone();
        }
        this.sound.playSlash();
        this.vfx.spawnDamageText(this.heroPos, '⚔ 利刃华尔兹!', 'notice');
      }
    }

    if (!this.activeDash) {
      if (this.mouseButtons.right && this.cooldowns.core <= 0 && this.resource >= this.coreResourceCost) {
        this.castCore();
      } else if (this.mouseButtons.left && this.cooldowns.basic <= 0) {
        this.castBasic();
      } else {
        this.runAutoCastSkills();
      }
    }

    if ((this.mode === 'rift' || this.mode === 'sanctum') && !this.bossSpawned && !this.bossDefeated) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 || this.monsters.length < 4) {
        this.spawnTimer = 3.6;
        this.spawnWave(4 + Math.min(5, Math.floor(this.riftFloor * 0.65)));
      }
    }

    // Update TRUE AUTONOMOUS 3D Star Spirit Minion Units (follow formation / chase enemies / cast / tank!)
    const teamAura = this.getTeamAuraMultipliers();
    // Keep minions alive permanently until killed by monster attacks!
    const famMaxHpNow = this.getFamiliarMaxHp();
    const keepFamiliars: typeof this.familiars = [];
    for (const f of this.familiars) {
      if (f.hp > 0) {
        f.maxHp = famMaxHpNow;
        if (f.hp > f.maxHp) f.hp = f.maxHp;
        keepFamiliars.push(f);
      } else if (f.mesh) {
        this.vfx.spawnBurst(f.pos, 0x818cf8, 12, 4.4, 0.16);
        this.vfx.spawnDamageText(f.pos, '💔 星灵阵亡', 'notice');
        this.renderer.dynamicGroup.remove(f.mesh);
        disposeOwned(f.mesh);
      }
    }
    this.familiars = keepFamiliars;

    const famCount = Math.max(1, this.familiars.length);
    const hasSoulBond = (this.activeRunes.archive_lol_soul_bond ?? 0) > 0;
    const isPrismatic = (this.stats.activeSetCounts.prism_set ?? 0) >= 6;

    const starSetBonus = Object.values(this.hero.equipped).filter(item=>item?.ascension===0).length>=2 ? 1.55 : 1;
    const talentScale = 1 + (this.stats.talents.sorc_star_link ?? 0)*.1 + (this.stats.talents.sorc_cosmos_mind ?? 0)*.06;
    const orbCount = 1 + (isPrismatic ? Math.min(3, this.activeRunes.multi_proj ?? 0) : 0);
    const inheritGravity = isPrismatic && (this.activeRunes.gravity_vortex ?? 0) > 0;
    const upAxis = new THREE.Vector3(0, 1, 0);
    for (const [index, familiar] of this.familiars.entries()) {
      // Find nearest enemy to engage independently!
      let target: MonsterEntity | null = null;
      let bestDist = 11.5;
      for (const m of this.monsters) {
        if (m.hp <= 0) continue;
        const d = m.pos.distanceTo(familiar.pos);
        if (d < bestDist) {
          bestDist = d;
          target = m;
        }
      }

      let moving = false;
      if (target) {
        const toTarget = new THREE.Vector3().subVectors(target.pos, familiar.pos).setY(0);
        const dist = toTarget.length();
        if (dist > 0.01) {
          familiar.yaw = Math.atan2(toTarget.x, toTarget.z);
        }
        // Advance to mid-range (4.4 tiles) to engage & tank monsters
        if (dist > 4.4) {
          toTarget.normalize();
          familiar.pos.addScaledVector(toTarget, 4.6 * dt);
          this.clampToArena(familiar.pos);
          moving = true;
        }
      } else {
        // Hold organic spread formation around the hero when idle
        const slotAngle = this.heroYaw + Math.PI + ((index - (famCount - 1) / 2) * 0.85);
        const desired = this.clampToArena(
          this.heroPos.clone().add(new THREE.Vector3(Math.sin(slotAngle) * 2.5, 0, Math.cos(slotAngle) * 2.5))
        );
        const diff = new THREE.Vector3().subVectors(desired, familiar.pos).setY(0);
        const d = diff.length();
        if (d > 0.25) {
          diff.normalize();
          familiar.pos.addScaledVector(diff, Math.min(d, 5.2 * dt));
          familiar.yaw = Math.atan2(diff.x, diff.z);
          moving = true;
        }
      }

      // Keep minions cleanly separated from each other so they look like a real squad
      for (const other of this.familiars) {
        if (other === familiar) continue;
        const dx = familiar.pos.x - other.pos.x;
        const dz = familiar.pos.z - other.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.15 && d > 0.001) {
          familiar.pos.x += (dx / d) * 2.0 * dt;
          familiar.pos.z += (dz / d) * 2.0 * dt;
        }
      }

      if (familiar.mesh) {
        familiar.mesh.position.set(familiar.pos.x, 0, familiar.pos.z);
        const halo = familiar.mesh.getObjectByName('fam-halo');
        if (halo) halo.rotation.z += dt * 2.8;
      }
      if (familiar.rig) {
        familiar.rig.body.rotation.y = familiar.yaw;
        animateArtwork(familiar.rig.body, dt, moving);
      }

      if (!target) {
        familiar.hasTarget = false;
      } else if (!familiar.hasTarget) {
        familiar.hasTarget = true;
        // Keep the same attack interval after acquisition, but spread simultaneous openings.
        familiar.nextShot = Math.max(familiar.nextShot, this.animClock + index * 0.013);
      }
      if (target && familiar.nextShot <= this.animClock) {
        // Inherit hero attack speed + team aura haste (scales smoothly into endgame!)
        const heroAspd = Math.max(1, this.stats.atkSpeed);
        familiar.nextShot = this.animClock + Math.max(0.22, 0.72 / (Math.min(2.6, heroAspd) * teamAura.rateMult));
        if (familiar.rig) playArtworkAttack(familiar.rig.body);
        const origin = familiar.pos.clone();
        origin.y = 1.05;
        const dmg = this.stats.atk * 2.35 * this.stats.coreDmgMult * starSetBonus * teamAura.dmgMult * talentScale;
        const baseDir = target.pos.clone().sub(origin).setY(0).normalize();
        for (let i = 0; i < orbCount; i++) {
          const spread = (i - (orbCount - 1) / 2) * 0.2;
          const dir = baseDir.clone().applyAxisAngle(upAxis, spread);
          this.spawnPlayerProjectile({
            origin,
            dir,
            homing: true,
            speed: 17,
            damage: dmg,
            radius: 0.38,
            life: 1.4,
            pierce: 2 + (isPrismatic ? (this.activeRunes.pierce_prism ?? 0) : 0),
            explosiveRadius: isPrismatic ? 2.5 : 1.85,
            gravityPull: i === 0 && inheritGravity,
            colorHex: isPrismatic ? 0xe879f9 : teamAura.auraCount > 0 ? 0xa78bfa : 0x38bdf8,
            kind: 'orb',
            familiarTarget: target,
          });
        }
        // Rainbow 6pc: Summons inherit Hero's Hextech procs (Chain Lightning, Meteor Shower, etc.)!
        if (isPrismatic) {
          if ((this.activeRunes.chain_thunder ?? 0) > 0 && Math.random() < 0.45) {
            this.triggerChainLightning(target, 3, 1.35 * (this.activeRunes.chain_thunder ?? 1));
          }
          if ((this.activeRunes.meteor_shower ?? 0) > 0 && Math.random() < 0.28) {
            this.spawnPlayerMeteor(target.pos.clone(), 0xe879f9, dmg * 1.45, 0.52, 'familiar');
          }
        }
        if (hasSoulBond) {
          this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.015));
          this.applyMonsterDebuff(target, 'burn', 1);
        }
      }
    }
    this.updateMonsters(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    if (this.mode === 'camp' && this.trainingTest && !this.trainingTest.saved) {
      const result = this.getTrainingStatus();
      if (result?.complete) {
        this.trainingTest.saved = true;
        this.hero.bestTrainingDps = Math.max(this.hero.bestTrainingDps ?? 0, result.total / result.duration);
        persistSaveData(this.save);
      }
    }
    this.updateDrops(dt);

    // Auto-trigger nearby Hextech Altar without needing to press [E]!
    if (this.mode !== 'camp' && !this.paused && !this.uiPaused) {
      const altar = this.stations.find((s) => s.id === 'altar' && !s.used);
      if (altar && altar.pos.distanceTo(this.heroPos) <= 2.75) {
        this.activateStation('altar');
      }
    }
    this.vfx.update(dt);
    this.renderer.updateCamera(this.heroPos, dt);
  }

  private updateMonsters(dt: number): void {
    for (const m of [...this.monsters]) {
      m.rig.body.rotation.x *= Math.exp(-18 * dt);
      if (m.hitFlash > 0) {
        m.hitFlash -= dt;
        const flashing = m.hitFlash > 0;
        for (const mat of m.rig.mats) {
          const baseEm = (mat.userData?.baseEmissive as number) ?? 0x000000;
          const baseInt = (mat.userData?.baseEmissiveInt as number) ?? 0;
          mat.emissive.setHex(flashing ? 0xffffff : baseEm);
          mat.emissiveIntensity = flashing ? 0.9 : baseInt;
        }
      }

      if (this.mode === 'camp') {
        animateArtwork(m.rig.body, dt, false);
        continue;
      }

      if (m.chillTimer > 0) m.chillTimer -= dt;
      if ((m.frozenTimer ?? 0) > 0) m.frozenTimer = Math.max(0, (m.frozenTimer ?? 0) - dt);
      if ((m.burnTimer ?? 0) > 0) m.burnTimer = Math.max(0, (m.burnTimer ?? 0) - dt);
      if ((m.deepBurnTimer ?? 0) > 0) m.deepBurnTimer = Math.max(0, (m.deepBurnTimer ?? 0) - dt);
      if ((m.bleedTimer ?? 0) > 0) m.bleedTimer = Math.max(0, (m.bleedTimer ?? 0) - dt);
      if ((m.shockTimer ?? 0) > 0) m.shockTimer = Math.max(0, (m.shockTimer ?? 0) - dt);
      if ((m.poisonTimer ?? 0) > 0) m.poisonTimer = Math.max(0, m.poisonTimer - dt);
      if ((m.quagmireTimer ?? 0) > 0) m.quagmireTimer = Math.max(0, (m.quagmireTimer ?? 0) - dt);
      if ((m.entangledTimer ?? 0) > 0) m.entangledTimer = Math.max(0, (m.entangledTimer ?? 0) - dt);
      if ((m.corruptTimer ?? 0) > 0) m.corruptTimer = Math.max(0, (m.corruptTimer ?? 0) - dt);
      if (m.shieldTimer > 0) m.shieldTimer -= dt;

      // Periodic Burn / Poison / Bleed DOT ticks (every 0.6s)
      m.dotTickTimer = (m.dotTickTimer ?? 0) - dt;
      if (m.dotTickTimer <= 0) {
        m.dotTickTimer = 0.6;
        let dotDmg = 0;
        if ((m.burnTimer ?? 0) > 0 && (m.burnStacks ?? 0) > 0) {
          dotDmg += this.stats.atk * 0.18 * (m.burnStacks ?? 1) * ((m.deepBurnTimer ?? 0) > 0 ? 1.45 : 1);
        }
        if ((m.poisonTimer ?? 0) > 0 && (m.poisonStacks ?? 0) > 0) {
          dotDmg += this.stats.atk * 0.16 * (m.poisonStacks ?? 1);
        }
        if ((m.bleedTimer ?? 0) > 0 && (m.bleedStacks ?? 0) > 0) {
          dotDmg += this.stats.atk * 0.17 * (m.bleedStacks ?? 1);
        }
        if (dotDmg > 0) {
          this.damageMonster(m, dotDmg, 0, false);
          if (m.hp <= 0) continue;
        }
      }

      // Escalate Quagmire (深入泥潭) -> Entangled (深渊束缚) after sustained entanglement!
      if ((m.quagmireTimer ?? 0) > 0) {
        m.entangleProgress = (m.entangleProgress ?? 0) + dt;
        const threshold = (this.stats.activeSetCounts.sorc_growth ?? 0) >= 4 ? 2.0 : 2.6;
        if (m.entangleProgress >= threshold && (m.entangledTimer ?? 0) <= 0) {
          m.entangleProgress = 0;
          m.entangledTimer = m.isBoss ? 1.6 : 2.8;
          this.vfx.spawnShockwave(m.pos, 2.2, 0x7c3aed, 0.3, true);
          this.vfx.spawnDamageText(m.pos, '🌑 深渊束缚!', 'notice');
        }
      } else {
        m.entangleProgress = Math.max(0, (m.entangleProgress ?? 0) - dt * 0.5);
      }

      // Frozen or Entangled completely immobilizes regular monsters!
      const isRooted = ((m.frozenTimer ?? 0) > 0 || (m.entangledTimer ?? 0) > 0) && !m.isBoss;
      const spdMult = isRooted
        ? 0
        : (m.quagmireTimer ?? 0) > 0
          ? 0.45
          : m.chillTimer > 0
            ? 0.52
            : 1.0;

      // Summon / Familiar Taunt Aggro: nearby monsters prioritize attacking familiars & trigger Quagmire!
      let targetPos = this.heroPos;
      let targetFam: (typeof this.familiars)[number] | null = null;
      if (this.familiars.length > 0) {
        const tauntRadius = (this.stats.activeSetCounts.sorc_growth ?? 0) >= 2 ? 10.5 : 6.5;
        let closestD = tauntRadius;
        for (const fam of this.familiars) {
          if (fam.hp <= 0) continue;
          const d = Math.hypot(m.pos.x - fam.pos.x, m.pos.z - fam.pos.z);
          if (d <= closestD) {
            closestD = d;
            targetFam = fam;
            targetPos = fam.pos;
          }
        }
        if (targetFam) {
          this.applyMonsterDebuff(m, 'quagmire', 1);
        }
      }

      const toHero = new THREE.Vector3().subVectors(targetPos, m.pos);
      const dist = toHero.length();
      if (dist > 0.01) {
        m.rig.body.rotation.y = Math.atan2(toHero.x, toHero.z);
      }

      const preferRange = m.archetype === 'archer' || m.archetype === 'cultist' ? 6.5 : m.radius + 0.78;
      let monsterMoving = false;
      if (dist > preferRange) {
        toHero.normalize();
        m.pos.addScaledVector(toHero, m.speed * spdMult * dt);
        this.clampToArena(m.pos);
        m.rig.body.position.y = Math.abs(Math.sin(this.animClock * 9 + m.id)) * 0.05;
        monsterMoving = true;
      }
      animateArtwork(m.rig.body, dt, monsterMoving);

      for (const other of this.monsters) {
        if (other === m) continue;
        const dx = m.pos.x - other.pos.x;
        const dz = m.pos.z - other.pos.z;
        const d = Math.hypot(dx, dz);
        const minSep = (m.radius + other.radius) * 0.85;
        if (d < minSep && d > 0.001) {
          m.pos.x += (dx / d) * 1.6 * dt;
          m.pos.z += (dz / d) * 1.6 * dt;
        }
      }
      m.rig.root.position.copy(m.pos);

      m.attackCd -= dt * spdMult;
      if (m.attackCd <= 0) {
        if (m.archetype === 'archer' || m.archetype === 'cultist') {
          if (dist <= 10.5) {
            m.attackCd = m.archetype === 'archer' ? 1.85 : 2.1;
            playArtworkAttack(m.rig.body);
            const dir = new THREE.Vector3().subVectors(this.heroPos, m.pos).normalize();
            this.spawnEnemyProjectile(
              m.pos,
              dir,
              m.archetype === 'archer' ? 9.5 : 8.2,
              m.atk,
              this.mode === 'sanctum' ? 0x1aff80 : m.archetype === 'archer' ? 0xd9e89c : 0xff2e63
            );
          }
        } else if (dist <= m.radius + 1.15) {
          m.attackCd = 1.15;
          if (!playArtworkAttack(m.rig.body)) {
            m.rig.weaponArm.rotation.x = -1.1;
          }
          if (targetFam) {
            // Monster hits persistent summon -> deals real damage to minion HP & deepens Quagmire!
            const famDmg = Math.max(1, Math.round(m.atk * ((m.quagmireTimer ?? 0) > 0 ? 0.65 : 1)));
            targetFam.hp = Math.max(0, targetFam.hp - famDmg);
            this.applyMonsterDebuff(m, 'quagmire', 1);
            if ((m.quagmireTimer ?? 0) > 0 && Math.random() < 0.35) {
              this.vfx.spawnDamageText(m.pos, '🌑 深入泥潭', 'normal');
            }
          } else {
            this.damagePlayer(m.atk * ((m.quagmireTimer ?? 0) > 0 ? 0.65 : 1), m.pos);
          }
        }
      }
      m.rig.weaponArm.rotation.x *= Math.pow(0.08, dt);

      if (m.isBoss || m.isElite) {
        m.specialCd -= dt;
        if (m.specialCd <= 0) {
          m.specialCd = m.isBoss ? (this.mode === 'boss_raid' ? 2.6 : 3.5) : m.archetype === 'boss' ? 3.2 : 5.2;
          if (m.isBoss && this.mode === 'boss_raid' && this.biome !== 'rainbow' &&
              (m.breakAttackAt ?? 0) <= this.animClock) {
            m.breakAttackAt = this.animClock + (m.hp < m.maxHp * 0.5 ? 8 : 12);
            this.spawnEnemyTelegraph(this.heroPos.clone(), 3.2, m.atk * 1.6, m);
          } else if (m.isBoss && this.biome === 'hex_archive') {
            this.castArchiveGuardianSkill(m);
          } else if (this.biome === 'rainbow' && m.isBoss) {
            const colors=[0xff798d,0xf7cf76,0x7ee2aa,0x8acdff,0xc19aff];
            for(let i=0;i<10;i++){
              const angle=this.animClock*0.45+i*Math.PI/5;
              this.spawnEnemyProjectile(m.pos,new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)),6.8,m.atk*0.85,colors[i%5]);
            }
            if(m.hp<m.maxHp*0.5)this.spawnEnemyTelegraph(this.heroPos.clone(),2.2,m.atk*1.4);
          } else if (m.raidRole === 'fire') {
            const aim = Math.atan2(this.heroPos.x - m.pos.x, this.heroPos.z - m.pos.z);
            for (let i = -2; i <= 2; i++) {
              const angle = aim + i * 0.23;
              this.spawnEnemyProjectile(m.pos, new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)), 7.2, m.atk * 0.85, 0xff7530);
            }
          } else if (m.raidRole === 'void') {
            this.spawnEnemyTelegraph(this.heroPos.clone(), 2, m.atk * 1.25);
            const side = new THREE.Vector3(this.heroPos.z - m.pos.z, 0, m.pos.x - this.heroPos.x).normalize();
            for (const offset of [-3.3, 3.3]) {
              this.spawnEnemyTelegraph(this.heroPos.clone().addScaledVector(side, offset), 1.4, m.atk);
            }
          } else if (m.isBoss && this.mode === 'boss_raid' && m.hp < m.maxHp * 0.5) {
            this.spawnEnemyTelegraph(this.heroPos.clone(), 2.5, m.atk * 1.45);
            for (let i = 0; i < 8; i++) {
              const angle = this.animClock + i * Math.PI / 4;
              this.spawnEnemyProjectile(m.pos, new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)), 7.5, m.atk * 0.8, 0xdf4387);
            }
          } else if ((m.isBoss || m.archetype === 'boss') && Math.random() < 0.56) {
            const bolts = this.mode === 'boss_raid' ? (m.isBoss ? 16 : 12) : this.mode === 'sanctum' ? 14 : 10;
            const projCol =
              this.mode === 'boss_raid' ? 0xff1e6e : this.mode === 'sanctum' ? 0x00ff77 : 0xff5500;
            for (let b = 0; b < bolts; b++) {
              const ang = (b / bolts) * Math.PI * 2;
              this.spawnEnemyProjectile(
                m.pos,
                new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
                this.mode === 'boss_raid' ? 9.0 : 8.2,
                m.atk * 0.92,
                projCol
              );
            }
          } else {
            this.spawnEnemyTelegraph(
              this.heroPos.clone(),
              m.isBoss ? 3.0 : m.archetype === 'boss' ? 2.4 : 2.0,
              m.atk * 1.45
            );
          }
        }
      }
    }
  }

  private castArchiveGuardianSkill(boss: MonsterEntity): void {
    const phase = Math.min(3, Math.floor((this.riftFloor - 1) / 3));
    const aim = Math.atan2(this.heroPos.x - boss.pos.x, this.heroPos.z - boss.pos.z);
    if (phase === 1 || (phase === 3 && (boss.hp <= boss.maxHp * 0.5))) {
      const count = phase === 3 ? 14 : 5;
      for (let i = 0; i < count; i++) {
        const angle = phase === 3 ? aim + i * Math.PI * 2 / count : aim + (i - 2) * 0.26;
        this.spawnEnemyProjectile(boss.pos, new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)),
          7.4, boss.atk * 0.9, phase === 3 ? 0xffce7c : 0x83efd0);
      }
      if (phase === 1) return;
    }
    const center = this.heroPos.clone();
    this.spawnEnemyTelegraph(center, phase === 3 ? 3 : 2.3, boss.atk * 1.3);
    if (phase >= 2) {
      const tangent = new THREE.Vector3(Math.cos(aim), 0, -Math.sin(aim));
      for (const sign of [-1, 1]) {
        const side = this.clampToArena(center.clone().addScaledVector(tangent, sign * 3.7));
        this.spawnEnemyTelegraph(side, 1.65, boss.atk);
      }
    }
  }

  private spawnEnemyProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    colorHex: number
  ): void {
    const mesh = new THREE.Mesh(SHARED_ENEMY_PROJ_GEO, getDropStdMat(colorHex, 1.3));
    const start = origin.clone();
    mesh.rotation.y = Math.atan2(dir.x,dir.z);
    start.y = 0.72;
    mesh.position.copy(start);
    this.renderer.dynamicGroup.add(mesh);
    this.projectiles.push({
      mesh,
      pos: start,
      vel: dir.clone().normalize().multiplyScalar(speed),
      fromPlayer: false,
      damage,
      radius: 0.28,
      life: 2.4,
      pierce: 1,
      hitIds: new Set(),
      colorHex,
    });
  }

  private spawnEnemyTelegraph(target: THREE.Vector3, radius: number, damage: number, breakBoss?: MonsterEntity): void {
    const color = breakBoss ? 0xffb555 : 0xff413d;
    const delay = breakBoss ? 1.6 : 1.15;
    const ringMesh = new THREE.Mesh(ENEMY_TELEGRAPH_RING_GEO, getDropBasicMat(color, 0.95));
    ringMesh.renderOrder = 20;
    ringMesh.scale.setScalar(radius + HERO_HAZARD_EDGE);
    ringMesh.position.set(target.x, 0.05, target.z);

    const fillMesh = new THREE.Mesh(SHARED_DROP_HALO_GEO, getDropBasicMat(color, 0.24));
    fillMesh.position.set(target.x, 0.04, target.z);
    fillMesh.renderOrder = 19;
    fillMesh.scale.setScalar(0.05);

    this.renderer.vfxGroup.add(ringMesh, fillMesh);
    this.hazards.push({
      pos: target,
      radius,
      delay,
      maxDelay: delay,
      damage,
      fromPlayer: false,
      colorHex: color,
      breakBoss,
      ringMesh,
      fillMesh,
    });
  }

  private readonly familiarGuidance = new THREE.Vector3();

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0 || (this.bossDefeated && !p.fromPlayer)) {
        this.renderer.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.familiar && p.homingTarget && (p.homingTarget.hp <= 0 || p.homingTarget.pos.distanceToSquared(p.pos) > 7.5 ** 2 || !this.monsters.includes(p.homingTarget))) {
        p.homingTarget = undefined;
      }
      if (p.familiar && !p.homingTarget && this.animClock >= (p.retargetAt ?? 0)) {
        p.retargetAt = this.animClock + 0.12;
        let nearest = 7.5 ** 2;
        for (const m of this.monsters) {
          const distance = m.pos.distanceToSquared(p.pos);
          if (m.hp > 0 && distance < nearest) {
            nearest = distance;
            p.homingTarget = m;
          }
        }
      }
      if (p.familiar && p.homingTarget) {
        const desired = this.familiarGuidance.subVectors(p.homingTarget.pos, p.pos).setY(0);
        p.vel.lerp(desired.setLength(p.vel.length()), Math.min(1, dt * 8));
      } else if (!p.familiar && p.fromPlayer && p.homing && this.monsters.length > 0) {
        let nearest: MonsterEntity | null = null;
        let bestD = 7.5;
        for (const m of this.monsters) {
          if (p.hitIds.has(m.id)) continue;
          const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
          if (d < bestD) {
            bestD = d;
            nearest = m;
          }
        }
        if (nearest) {
          const spd = p.vel.length();
          const desired = new THREE.Vector3(nearest.pos.x - p.pos.x, 0, nearest.pos.z - p.pos.z)
            .normalize()
            .multiplyScalar(spd);
          p.vel.lerp(desired, Math.min(1, dt * 8));
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.kind === 'orb' && !p.familiar) {
        const ring = p.mesh.getObjectByName('orb-ring');
        if (ring) {
          ring.rotation.z += dt * 11;
          ring.rotation.x += dt * 5;
        }
        p.mesh.rotation.y += dt * 4;
      } else if (p.kind === 'blade') {
        p.mesh.rotation.y += dt * 18;
      } else {
        p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z);
      }

      if (Math.abs(p.pos.x) > this.halfExtent || Math.abs(p.pos.z) > this.halfExtent) {
        this.renderer.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        this.damageNearbyCrates(p.pos, p.radius + 0.25);
        let removed = false;
        // Explosive orbs stop at the first collision. Piercing shots can remove enemies mid-loop.
        const targets = p.explosiveRadius ? this.monsters : [...this.monsters];
        for (const m of targets) {
          if (m.hp <= 0 || p.hitIds.has(m.id)) continue;
          if ((m.pos.x - p.pos.x) ** 2 + (m.pos.z - p.pos.z) ** 2 <= (p.radius + m.radius) ** 2) {
            p.hitIds.add(m.id);
            if (p.gravityPull) {
              this.triggerGravityVortex(p.pos);
              p.gravityPull = false;
            }
            if (p.explosiveRadius) {
              if (!p.familiar || this.animClock >= this.nextFamiliarImpactFx) {
                if (p.familiar) this.nextFamiliarImpactFx = this.animClock + 0.043;
                this.sound.playExplosion();
                this.vfx.spawnShockwave(p.pos, p.explosiveRadius, p.colorHex, 0.26, true);
                if (!this.vfx.playPixel('blast', p.pos, p.explosiveRadius * 1.12, 0.32)) {
                  this.vfx.spawnBurst(p.pos, p.colorHex, p.familiar ? 4 : 8, 5.0, 0.16);
                }
              }
              for (const target of [...this.monsters]) {
                if (target.hp > 0 && (target.pos.x - p.pos.x) ** 2 + (target.pos.z - p.pos.z) ** 2 <= (p.explosiveRadius + target.radius) ** 2) {
                  if (p.chill) target.chillTimer=Math.max(target.chillTimer,2.4);
                  const shatter = this.hero.classId === 'sorcerer' && (this.stats.talents.sorc_key_zero ?? 0) > 0
                    && (target.shatterUntil ?? 0) > this.animClock;
                  if (shatter) {
                    target.shatterUntil = 0;
                    this.vfx.spawnBurst(target.pos, 0x9beaff, 9, 4, 0.18);
                    this.vfx.spawnDamageText(target.pos, '碎冰', 'notice');
                  }
                  this.damageMonster(target, p.damage * (shatter ? 1.5 : 1), 0, true,target === m ? p.basicAttack : undefined, p.damageSource);
                }
              }
              p.pierce = 0;
            } else {
              if (p.chill) m.chillTimer = Math.max(m.chillTimer, 2.5);
              this.damageMonster(m, p.damage, 0, true, p.basicAttack, p.damageSource);
              p.pierce -= 1;
            }

            if (p.pierce <= 0) {
              this.renderer.dynamicGroup.remove(p.mesh);
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
        if (removed) continue;
      } else {
        if (Math.hypot(this.heroPos.x - p.pos.x, this.heroPos.z - p.pos.z) <= p.radius + 0.42) {
          this.damagePlayer(p.damage, p.pos);
          this.vfx.spawnBurst(p.pos, p.colorHex, 4, 3.0, 0.12);
          this.renderer.dynamicGroup.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  public getBossWindow(boss: MonsterEntity) {
    const remaining = Math.max(0, (boss.breakUntil ?? 0) - this.animClock);
    const warning = this.hazards.some(hazard => hazard.breakBoss === boss);
    return { remaining, warning };
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (this.bossDefeated && !h.fromPlayer) {
        h.ringMesh.removeFromParent();
        h.fillMesh.removeFromParent();
        this.hazards.splice(i, 1);
        continue;
      }
      if (h.dotDuration !== undefined) {
        if (h.delay>0) { h.delay-=dt; continue; }
        h.dotDuration -= dt;
        h.tickTimer = (h.tickTimer ?? 0) - dt;
        if (h.tickTimer <= 0) {
          h.tickTimer = 0.5;
          for (const m of [...this.monsters]) {
            if (m.pos.distanceTo(h.pos) <= h.radius + m.radius) {
              m.chillTimer = Math.max(m.chillTimer, 1.5);
              this.damageMonster(m, h.damage, 0, false);
            }
          }
        }
        if (h.dotDuration <= 0) {
          this.renderer.vfxGroup.remove(h.ringMesh);
          this.renderer.vfxGroup.remove(h.fillMesh);
          this.hazards.splice(i, 1);
        }
        continue;
      }

      h.delay -= dt;
      const progress = Math.min(1, 1 - h.delay / h.maxDelay);
      const dangerRadius = h.radius + (h.fromPlayer ? 0 : HERO_HAZARD_EDGE);
      h.fillMesh.scale.setScalar(Math.max(0.05, progress * (dangerRadius / 1.15)));

      if (h.delay <= 0) {
        this.renderer.vfxGroup.remove(h.ringMesh);
        this.renderer.vfxGroup.remove(h.fillMesh);
        this.hazards.splice(i, 1);

        this.sound.playExplosion();
        this.vfx.spawnShockwave(h.pos, h.radius, h.colorHex, 0.28, true);
        if (!this.vfx.playPixel(h.fromPlayer ? 'meteor' : 'slam', h.pos, h.radius * 1.35, 0.43)) {
          this.vfx.spawnBurst(h.pos, h.colorHex, 10, 5.5, 0.18);
        }

        if (h.fromPlayer) {
          for (const m of [...this.monsters]) {
            if (m.pos.distanceTo(h.pos) <= h.radius + m.radius) {
              this.damageMonster(m, h.damage, 0.1, true, undefined, h.damageSource);
            }
          }
        } else {
          if (this.heroPos.distanceTo(h.pos) <= dangerRadius) {
            this.damagePlayer(h.damage, h.pos);
          } else if (h.breakBoss && h.breakBoss.hp > 0 && this.monsters.includes(h.breakBoss)) {
            h.breakBoss.breakUntil = this.animClock + 5;
            this.vfx.spawnDamageText(h.breakBoss.pos, '破防 · 易伤 60%', 'notice');
          }
        }
      }
    }
  }

  private updateDrops(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.pos.y > 0 || d.velY > 0) {
        d.velY -= 14 * dt;
        d.pos.y += d.velY * dt;
        if (d.pos.y <= 0) {
          d.pos.y = 0;
          d.velY = 0;
        }
      }

      d.mesh.position.copy(d.pos);
      d.mesh.children[0].rotation.y += dt * 2.2;

      if (d.labelEl) {
        const scr = this.renderer.worldToScreen(new THREE.Vector3(d.pos.x, 1.15, d.pos.z));
        d.labelEl.style.transform = `translate(-50%, -100%) translate(${scr.x.toFixed(1)}px, ${scr.y.toFixed(1)}px)`;
      }

      const dist = d.pos.distanceTo(this.heroPos);
      if (d.kind === 'gold' || d.kind === 'ore' || d.kind === 'globe' || d.kind === 'voucher') {
        if (dist < 14.0 && d.pos.y <= 0.05) {
          d.pos.lerp(this.heroPos, Math.min(1, dt * 11));
        }
        if (dist < 0.95) {
          this.pickupDrop(d);
          continue;
        }
      } else if (d.kind === 'item' && d.item) {
        const willAutoSell = shouldAutoSellItem(d.item, this.save.settings);
        const canCollect = willAutoSell || this.hero.backpack.length < this.hero.maxBackpack;
        if (this.save.settings.autoPickupEquip && d.pos.y <= 0.04 && canCollect) {
          if (dist < 18.0) {
            d.pos.lerp(this.heroPos, Math.min(1, dt * 9.5));
          }
          if (dist < 1.35) {
            this.pickupDrop(d);
            continue;
          }
        }
      }
    }
  }
}
