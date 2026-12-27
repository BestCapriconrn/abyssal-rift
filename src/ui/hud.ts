import { SPECIALIZATIONS } from '../data/specializations';
import { isArchiveRune } from '../data/runes';
import { gameNumber } from '../data/gameNumber';
import { ASCENSION_SETS, INSCRIPTIONS, MASTERY, PETS, availableMastery, petCost } from '../data/mastery';
import { MasteryStat,PetId } from '../types';
import { ascend,saleGem,saleProtected,saleStone,bloodReroll } from '../data/items';
import {
  AffixType,
  AutoSellKeepQuality,
  ClassId,
  DifficultyId,
  EquipSlot,
  Item,
  Rarity,
  RuneDef,
  RuneId,
  SkillSlotId,
} from '../types';
import { CLASS_DEFS, MAX_HERO_LEVEL, xpRequiredForLevel } from '../data/classes';
import { DIFFICULTY_CONFIGS } from '../data/difficulty';
import {
  applySacredReforge,
  applyTemperImprint,
  applyUpgrade,
  canHeroEquip,
  formatAffix,
  formatItemDisplayName,
  growthPctPerRank,
  growthSoulsRequired,
  QUALITY_TIER_META,
  RARITY_META,
  reforgeCost,
  SLOT_LABELS,
  TEMPER_OPTIONS,
  upgradeCost,
} from '../data/items';
import {
  buyMonthlyCard,
  buyPremiumCard,
  getCardBonuses,
  MONTHLY_CARD_COST,
  PREMIUM_CARD_COST,
  remainingDays,
} from '../data/shop';
import { isAuraRune, ordinaryRunePool, RUNE_DEFS } from '../data/runes';
import { SET_DEFS } from '../data/sets';
import {
  availableTalentPoints,
  BRANCH_META,
  spentInBranch,
  spentTalentPoints,
  TALENT_TREES,
  TalentBranchId,
} from '../data/talents';
import {
  BAG_SLOTS_PER_VOUCHER,
  estimateSaveSizeKb,
  exportSaveAsJsonFile,
  importSaveFromJsonString,
  MAX_STASH,
  persistSaveData,
  resetSaveData,
  scheduleSaveData,
} from '../state/saveState';
import { BIOME_PALETTES } from '../engine/pixelTextures';
import { CombatWorld } from '../game/combatWorld';

type ModalType =
  | 'none'
  | 'inventory'
  | 'blacksmith'
  | 'reforge'
  | 'archive_camp'
  | 'pets'
  | 'talents'
  | 'stash'
  | 'difficulty'
  | 'runes'
  | 'shop'
  | 'settings';

const SHORT_SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: '武器',
  armor: '胸甲',
  helm: '头盔',
  gloves: '护手',
  boots: '战靴',
  amulet: '护符',
};

const DEFAULT_SLOT_ICONS: Record<EquipSlot, string> = {
  weapon: '⚔️',
  armor: '🛡️',
  helm: '👑',
  gloves: '🧤',
  boots: '🥾',
  amulet: '📿',
};

export class GameUI {
  private root: HTMLElement;
  private world!: CombatWorld;

  private activeModal: ModalType = 'none';
  private pendingRuneChoices: RuneDef[] = [];
  private campTravelOpen = false;
  private nextTrainingPaint = 0;
  private mobileHp!: HTMLElement;
  private mobileResource!: HTMLElement;
  private mobilePotions!: HTMLElement;
  private mobileAuto!: HTMLButtonElement;
  private readonly touchLayout = window.matchMedia('(max-width: 720px), (max-width: 1024px) and (pointer: coarse)');
  private resetTouchStick!: () => void;
  private selectedSmithItemUid: string | null = null;
  private selectedReforgeItemUid: string | null = null;
  private selectedTemperType: AffixType = 'pctAtk';
  private selectedInvItemUid: string | null = null;
  private invSlotFilter: EquipSlot | 'all' = 'all';
  private confirmReset = false;

  // Persistent HUD DOM elements for 60fps updates
  private topContainer!: HTMLDivElement;
  private toastStack!: HTMLDivElement;
  private hpFillEl!: HTMLDivElement;
  private hpValEl!: HTMLSpanElement;
  private hpMaxEl!: HTMLSpanElement;
  private resFillEl!: HTMLDivElement;
  private resValEl!: HTMLSpanElement;
  private resTagEl!: HTMLSpanElement;
  private potionCountEl!: HTMLSpanElement;
  private xpFillEl!: HTMLDivElement;
  private xpMetaLeft!: HTMLSpanElement;
  private xpMetaRight!: HTMLSpanElement;
  private runeStripEl!: HTMLDivElement;
  private skillBarEl!: HTMLDivElement;
  private bottomEquipBarEl!: HTMLDivElement;
  private skillMasks: Record<string, { slot: HTMLDivElement; mask: HTMLDivElement; num: HTMLDivElement }> = {};

  private modalMount!: HTMLDivElement;
  private tooltipEl!: HTMLDivElement;

  private lastHudSignature = '';
  private lastSkillSignature = '';
  private lastEquipBarSignature = '';

  constructor(root: HTMLElement) {
    this.root = root;
    this.buildBaseShell();
  }

  public attachWorld(world: CombatWorld): void {
    this.world = world;
    this.renderTopHud();
    this.renderSkillSlots();
    this.renderBottomEquipBar();
    this.renderModal();
  }

  private buildBaseShell(): void {
    this.root.innerHTML = '';

    this.topContainer = document.createElement('div');
    this.topContainer.className = 'citadel-top';

    this.toastStack = document.createElement('div');
    this.toastStack.className = 'toast-stack';

    const hint = document.createElement('div');
    hint.className = 'citadel-keybar';
    hint.innerHTML =
      `<b>WASD</b> 移动 · <b>左右键/空格/Q</b> 施法（点击技能右上 <b>⚙自动</b> 或右键技能格可开启自动释放） · <b>1/F</b> 圣血瓶 · <b>C</b> 装备对比 · <b>T</b> 天赋 · <b>ESC</b> 设置`;

    const consoleWrap = document.createElement('div');
    consoleWrap.className = 'gothic-altar-console';
    consoleWrap.innerHTML = `
      <div class="gothic-altar-wing-bg" aria-hidden="true"></div>

      <!-- Left Wing: 3D Crimson Blood Globe -->
      <section class="gothic-orb-unit blood-orb" aria-label="生命血球">
        <div class="gothic-orb-bezel">
          <div class="gothic-orb-cavity">
            <div class="gothic-orb-liquid gothic-blood-fill" id="hud-hp-fill"></div>
            <div class="gothic-orb-gloss"></div>
            <div class="gothic-orb-readout">
              <span class="gothic-orb-val" id="hud-hp-val">200</span>
              <span class="gothic-orb-max" id="hud-hp-max">/ 200</span>
              <span class="gothic-orb-tag">鲜血生命</span>
            </div>
          </div>
        </div>
        <button class="gothic-potion-dock" id="hud-potion-btn" title="饮用圣血药剂 [1 / F]：立即恢复 45% 最大生命">
          🧪 血瓶 <span id="hud-pot-cnt">3/3</span>
        </button>
      </section>

      <!-- Center Nephalem Altar Deck -->
      <section class="gothic-altar-deck">
        <div class="gothic-xp-ribbon">
          <div class="gothic-xp-bar-wrap">
            <div class="xp-meta"><span id="hud-xp-left">Lv.1</span><span id="hud-xp-right"></span></div>
            <div class="xp-track"><div class="xp-fill" id="hud-xp-fill"></div></div>
          </div>
          <details class="citadel-runes">
            <summary>💠 生效海克斯</summary>
            <div class="rune-strip" id="hud-rune-strip"></div>
          </details>
        </div>

        <div class="gothic-combat-row">
          <div class="gothic-skills-cluster" aria-label="战斗技能与自动释放">
            <div class="gothic-spells-bar" id="hud-skill-bar"></div>
          </div>
          <div class="gothic-deck-divider" aria-hidden="true"></div>
          <div class="gothic-reliquary-wrap">
            <div class="d4-equip-bar" id="hud-bottom-equip-bar"></div>
          </div>
        </div>
      </section>

      <!-- Right Wing: 3D Class Essence Globe -->
      <section class="gothic-orb-unit essence-orb" aria-label="职业能量球">
        <div class="gothic-orb-bezel">
          <div class="gothic-orb-cavity">
            <div class="gothic-orb-liquid gothic-essence-fill" id="hud-res-fill"></div>
            <div class="gothic-orb-gloss"></div>
            <div class="gothic-orb-readout">
              <span class="gothic-orb-val" id="hud-res-val">50</span>
              <span class="gothic-orb-max">/ 100</span>
              <span class="gothic-orb-tag" id="hud-res-tag">怒气</span>
            </div>
          </div>
        </div>
      </section>
    `;

    this.modalMount = document.createElement('div');
    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'item-tooltip';
    this.tooltipEl.style.display = 'none';

    const mobile = document.createElement('div');
    mobile.className = 'touch-gamepad';
    mobile.innerHTML = `
      <div class="touch-stick" aria-label="拖动摇杆移动"><div class="touch-thumb"></div></div>
      <div class="touch-quick">
        <button type="button" data-touch="potion">血瓶 <span></span></button>
        <button type="button" data-touch="interact">互动</button>
        <button type="button" data-touch="auto" aria-pressed="false">自动</button>
      </div>
      <section class="touch-dock" aria-label="状态和快捷菜单">
        <div class="touch-vitals">
          <div class="touch-meter touch-health"><span>生命</span> <b></b></div>
          <div class="touch-meter touch-resource"><span>能量</span> <b></b></div>
        </div>
        <div class="touch-menu">
          <button type="button" data-touch="bag">背包</button>
          <button type="button" data-touch="talents">天赋</button>
          <button type="button" data-touch="settings">设置</button>
        </div>
      </section>`;
    const stick = mobile.querySelector<HTMLElement>('.touch-stick')!;
    const thumb = mobile.querySelector<HTMLElement>('.touch-thumb')!;
    let pointer: number | null = null;
    this.resetTouchStick = () => {
      const id = pointer;
      pointer = null;
      if (id !== null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
      thumb.style.transform = '';
      stick.classList.remove('tracking');
      this.world?.setTouchMovement(0, 0);
    };
    const moveStick = (event: PointerEvent) => {
      if (event.pointerId !== pointer || !this.world) return;
      const rect = stick.getBoundingClientRect();
      const radius = rect.width * 0.34;
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const distance = Math.hypot(x, y);
      const travel = Math.min(radius, distance);
      const deadZone = radius * 0.18;
      const factor = distance > 0 ? travel / distance : 0;
      const strength = distance > deadZone ? (travel - deadZone) / (radius - deadZone) / distance : 0;
      thumb.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
      this.world.setTouchMovement(x * strength, -y * strength);
    };
    stick.addEventListener('pointerdown', event => {
      if (pointer !== null || !this.world || this.world.uiPaused || this.world.paused) return;
      event.preventDefault();
      pointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      stick.classList.add('tracking');
      this.world.sound.unlock();
      moveStick(event);
    });
    stick.addEventListener('pointermove', moveStick);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, event => {
        if ((event as PointerEvent).pointerId === pointer) this.resetTouchStick();
      });
    }
    window.addEventListener('blur', this.resetTouchStick);
    window.addEventListener('resize', this.resetTouchStick);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetTouchStick();
    });
    this.mobileHp = mobile.querySelector('.touch-health b')!;
    this.mobileResource = mobile.querySelector('.touch-resource b')!;
    this.mobilePotions = mobile.querySelector('[data-touch="potion"] span')!;
    this.mobileAuto = mobile.querySelector('[data-touch="auto"]')!;
    mobile.querySelector('[data-touch="bag"]')?.addEventListener('click', () => this.toggleModal('inventory'));
    mobile.querySelector('[data-touch="talents"]')?.addEventListener('click', () => this.toggleModal('talents'));
    mobile.querySelector('[data-touch="settings"]')?.addEventListener('click', () => this.toggleModal('settings'));
    mobile.querySelector('[data-touch="potion"]')?.addEventListener('click', () => this.potionCountEl?.closest('button')?.click());
    mobile.querySelector('[data-touch="interact"]')?.addEventListener('click', () => {
      if (this.world && !this.world.uiPaused && !this.world.paused) this.world.interactOrPickupNearest();
    });
    this.mobileAuto.addEventListener('click', () => this.skillBarEl.querySelector<HTMLButtonElement>('.master-auto-btn')?.click());
    this.root.append(this.topContainer, this.toastStack, hint, consoleWrap, mobile, this.modalMount, this.tooltipEl);

    this.hpFillEl = consoleWrap.querySelector('#hud-hp-fill')!;
    this.hpValEl = consoleWrap.querySelector('#hud-hp-val')!;
    this.hpMaxEl = consoleWrap.querySelector('#hud-hp-max')!;
    this.resFillEl = consoleWrap.querySelector('#hud-res-fill')!;
    this.resValEl = consoleWrap.querySelector('#hud-res-val')!;
    this.resTagEl = consoleWrap.querySelector('#hud-res-tag')!;
    this.potionCountEl = consoleWrap.querySelector('#hud-pot-cnt')!;
    this.xpFillEl = consoleWrap.querySelector('#hud-xp-fill')!;
    this.xpMetaLeft = consoleWrap.querySelector('#hud-xp-left')!;
    this.xpMetaRight = consoleWrap.querySelector('#hud-xp-right')!;
    this.runeStripEl = consoleWrap.querySelector('#hud-rune-strip')!;
    this.skillBarEl = consoleWrap.querySelector('#hud-skill-bar')!;
    this.bottomEquipBarEl = consoleWrap.querySelector('#hud-bottom-equip-bar')!;

    consoleWrap.querySelector('#hud-potion-btn')?.addEventListener('click', () => {
      this.world?.usePotion();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.activeModal === 'runes') return;
        if (this.activeModal === 'none') {
          this.openModal('settings');
        } else {
          this.closeModal();
        }
      }
    });
  }

  public showToast(msg: string, tone: 'info' | 'warn' | 'legendary' = 'info'): void {
    const item = document.createElement('div');
    item.className = `toast-item tone-${tone}`;
    item.textContent = msg;
    this.toastStack.appendChild(item);
    setTimeout(() => {
      item.remove();
    }, 3600);
  }

  public openModal(type: ModalType, slotFilter: EquipSlot | 'all' = 'all'): void {
    if (this.activeModal === 'runes') return;
    this.activeModal = type;
    this.confirmReset = false;
    if (type === 'inventory') {
      this.invSlotFilter = slotFilter;
    }
    this.world?.setUiPaused(type !== 'none');
    this.hideTooltip();
    this.renderModal();
  }

  public toggleModal(type: ModalType): void {
    if (this.activeModal === 'runes') return;
    if (this.activeModal === type) {
      this.closeModal();
    } else {
      this.openModal(type, 'all');
    }
  }

  public closeModal(): void {
    if (this.activeModal === 'runes') return;
    this.activeModal = 'none';
    this.confirmReset = false;
    this.world?.setUiPaused(false);
    this.hideTooltip();
    this.renderModal();
  }

  public promptRunes(choices: RuneDef[]): void {
    this.pendingRuneChoices = choices;
    this.activeModal = 'runes';
    this.world?.setUiPaused(true);
    this.hideTooltip();
    this.renderModal();
  }

  public onStateChanged(): void {
    if (!this.world) return;
    scheduleSaveData(this.world.save);
    const hasBoss = this.world.monsters.filter(m => m.isBoss || m.raidRole).map(m => m.id).join(",");
    const talAvail = availableTalentPoints(this.world.hero);
    const riftFl = this.world.getSavedRiftFloor();
    const maxRiftFl = this.world.getMaxReachedRiftFloor();
    const sancFl = this.world.getSavedSanctumFloor();
    const maxSancFl = this.world.getMaxReachedSanctumFloor();
    const raidTier = this.world.getSavedBossRaidTier();
    const maxRaidTier = this.world.getMaxReachedBossRaidTier();
    const hudSig = `${this.world.mode}_${this.world.biome}_${this.world.riftFloor}_${this.world.save.activeClass}_${this.world.save.selectedDifficulty}_${this.world.save.settings.muted}_${this.world.renderer.pixelSize}_${hasBoss}_${this.world.hero.level}_${talAvail}_${riftFl}_${maxRiftFl}_${sancFl}_${maxSancFl}_${raidTier}_${maxRaidTier}`;
    if (hudSig !== this.lastHudSignature) {
      this.lastHudSignature = hudSig;
      this.renderTopHud();
    } else {
      this.syncTopNumbers();
    }

    const skillSig =
      this.world.hero.specialization +
      JSON.stringify(this.world.hero.talents) +
      JSON.stringify(this.world.hero.autoCastSkills ?? {}) +
      `${this.world.hero.classId}_${JSON.stringify(this.world.activeRunes)}`;
    if (skillSig !== this.lastSkillSignature) {
      this.lastSkillSignature = skillSig;
      this.renderSkillSlots();
    }

    const heraldry = ':' + (this.world.hero.wing?.kind ?? -1) + ':' + this.world.mode + ':' + this.world.hero.level;
    const eqSig = `${this.world.hero.classId}_${this.world.hero.maxBackpack}_${this.world.hero.backpack.length}_${this.world.hero.backpack.filter((i) => i.isNew).length}_${talAvail}_${Object.values(this.world.hero.equipped).map((i) => i?.uid + '_' + i?.upgradeLevel + '_' + (i?.growthLevel ?? 0)).join('|')}`;
    if (eqSig + heraldry !== this.lastEquipBarSignature) {
      this.lastEquipBarSignature = eqSig + heraldry;
      this.renderBottomEquipBar();
    }

    if (this.activeModal !== 'none') {
      this.renderModal();
    }
  }

  private syncTopNumbers(): void {
    const goldEl = this.topContainer.querySelector('.gold-txt');
    if (goldEl) goldEl.textContent = `金币 ${gameNumber(this.world.save.gold)}`;
    const oreEl = this.topContainer.querySelector('.ore-txt');
    if (oreEl) oreEl.textContent = `强化石 ${gameNumber(this.world.save.ore)}`;
    const vouEl = this.topContainer.querySelector('.voucher-txt');
    if (vouEl) vouEl.textContent = `扩张券 ${gameNumber(this.world.save.expansionVouchers)}`;
    const riftPct = this.topContainer.querySelector('#hud-rift-pct');
    if (riftPct) riftPct.textContent = `${Math.floor(this.world.riftProgress)}%`;
    const riftFill = this.topContainer.querySelector('#hud-rift-fill') as HTMLElement | null;
    if (riftFill) riftFill.style.width = `${this.world.riftProgress}%`;
  }

  public renderTopHud(): void {
    const save = this.world.save;
    const hero = this.world.hero;
    const isLv50 = hero.level >= MAX_HERO_LEVEL;
    const pal = BIOME_PALETTES[this.world.biome];
    const diffCfg = DIFFICULTY_CONFIGS[save.selectedDifficulty];
    const talPts = availableTalentPoints(hero);

    const clsButtons = (['barbarian', 'sorcerer', 'rogue'] as ClassId[])
      .map((cid) => {
        const h = save.heroes[cid];
        const cDef = CLASS_DEFS[cid];
        const active = save.activeClass === cid ? 'active' : '';
        return `<button class="cls-btn ${active}" data-role="${cid}" data-switch-cls="${cid}">
          <img class="class-icon" src="/art/${cid}.webp" alt="">
          <span>${cDef.name} Lv.${h.level}</span>
        </button>`;
      })
      .join('');

    const leftHtml = `
      <div class="citadel-location gothic-frame-box">
        <div class="plaque-head-row">
          <div>
            <div class="zone-title">${pal.name}${this.world.isDungeonMode ? ` · 第 ${this.world.riftFloor} ${this.world.mode === 'boss_raid' ? '阶' : '层'}` : ''}</div>
            <div class="zone-sub">${pal.subtitle}</div>
          </div>
          <div class="diff-badge" id="btn-top-diff" style="color:${this.world.mode === 'boss_raid' ? '#ff6b9d' : this.world.mode === 'sanctum' ? '#4ade80' : diffCfg.color}" title="点击查看或切换世界难度">
            ${this.world.biome === 'rainbow' ? '🌈 彩虹秘境' : this.world.mode === 'boss_raid' ? '☠️ BOSS讨伐 4.5x' : this.world.mode === 'sanctum' ? '🟢 50级圣殿' : `🔥 ${diffCfg.name} ${diffCfg.roman} (${diffCfg.dropRateMult}x)`}
          </div>
        </div>
        <div class="citadel-currency">
          <span class="gold-txt" title="金币">💰 ${gameNumber(save.gold)}</span>
          <span class="ore-txt" title="可堆叠强化石">💎 ${gameNumber(save.ore)}</span>
          <span style="color:#67e8f9;font-weight:900;cursor:pointer;" id="btn-currency-diamond" title="点击打开钻石商店">🔹 钻石 ${gameNumber(save.diamonds ?? 0)}</span>
          <span class="voucher-txt" style="color:#e899ff" title="背包扩张券">📜 ${gameNumber(save.expansionVouchers)}</span>
          ${(save.petCrystals ?? 0) > 0 ? `<span style="color:#7dd3fc" title="宠物晶石">🐾 ${gameNumber(save.petCrystals ?? 0)}</span>` : ''}
          ${(save.bloodGems ?? 0) > 0 ? `<span style="color:#fda4af" title="秘血宝石">❤️ ${gameNumber(save.bloodGems ?? 0)}</span>` : ''}
        </div>
        ${this.world.mode === 'camp' ? `<div class="class-switcher">${clsButtons}</div>` : ''}
      </div>
    `;

    let centerHtml = '';
    if (this.world.mode === 'camp') {
      const riftFl = this.world.getSavedRiftFloor();
      const maxRiftFl = this.world.getMaxReachedRiftFloor();
      const raidTier = this.world.getSavedBossRaidTier();
      const maxRaidTier = this.world.getMaxReachedBossRaidTier();
      const sancFl = this.world.getSavedSanctumFloor();
      const maxSancFl = this.world.getMaxReachedSanctumFloor();

      centerHtml = `
        <div class="hud-center-top">
          <details id="camp-travel" class="gothic-expedition-altar gothic-frame-box" ${this.campTravelOpen ? 'open' : ''}>
            <summary class="expedition-altar-title">选择远征</summary>
            <div class="expedition-cards-row">
              <!-- 1. Abyssal Rift -->
              <div class="exp-realm-card theme-rift">
                <div>
                  <div class="exp-card-head"><span>🌀 深渊秘境</span><span style="color:#c4b5fd;">第 ${riftFl} 层</span></div>
                  <div class="exp-card-sub">记忆层数 (最高 ${maxRiftFl} 层) · 升级刷装与扩张券</div>
                </div>
                <div class="exp-card-controls">
                  ${maxRiftFl > 1 ? `<button class="hud-btn exp-step-btn" id="btn-rift-prev" title="降低层数">◀</button>` : ''}
                  <button class="exp-launch-btn" id="btn-enter-rift">进入秘境</button>
                  ${maxRiftFl > 1 ? `<button class="hud-btn exp-step-btn" id="btn-rift-next" title="提高层数">▶</button>` : ''}
                </div>
              </div>

              <!-- 2. Crimson BOSS Raid -->
              <div class="exp-realm-card theme-raid">
                <div>
                  <div class="exp-card-head"><span>☠️ 铁血讨伐</span><span style="color:#fda4af;">第 ${raidTier} 阶</span></div>
                  <div class="exp-card-sub">成长套和灵宠契约 · 彩虹保底 ${Math.min(4, hero.rainbowPity ?? 0)}/4</div>
                </div>
                <div class="exp-card-controls">
                  ${maxRaidTier > 1 ? `<button class="hud-btn exp-step-btn" id="btn-raid-prev" title="降低阶数">◀</button>` : ''}
                  <button class="exp-launch-btn" id="btn-enter-raid">讨伐首领</button>
                  ${maxRaidTier > 1 ? `<button class="hud-btn exp-step-btn" id="btn-raid-next" title="提高阶数">▶</button>` : ''}
                </div>
              </div>

              <!-- 3. Lv.50 Emerald Sanctum -->
              <div class="exp-realm-card theme-sanctum ${isLv50 ? '' : 'is-locked'}">
                <div>
                  <div class="exp-card-head"><span>🟢 翡翠圣殿</span><span style="color:#86efac;">${isLv50 ? `第 ${sancFl} 层` : 'Lv.50'}</span></div>
                  <div class="exp-card-sub">${isLv50 ? `终局圣殿 (最高 ${maxSancFl} 层) · 掉落神圣套装` : `当前 Lv.${hero.level}/50 · 满级解锁套装圣殿`}</div>
                </div>
                <div class="exp-card-controls">
                  ${isLv50 && maxSancFl > 1 ? `<button class="hud-btn exp-step-btn" id="btn-sanc-prev">◀</button>` : ''}
                  <button class="exp-launch-btn" id="btn-enter-sanctum">${isLv50 ? '踏入圣殿' : '50级解锁'}</button>
                  ${isLv50 && maxSancFl > 1 ? `<button class="hud-btn exp-step-btn" id="btn-sanc-next">▶</button>` : ''}
                </div>
              </div>

              <!-- 4. Lv.50 10-Floor Hextech Archive -->
              <div class="exp-realm-card theme-archive ${isLv50 ? '' : 'is-locked'}">
                <div>
                  <div class="exp-card-head"><span>🔮 海克斯秘闻</span><span style="color:#93c5fd;">${isLv50 ? '10 层' : 'Lv.50'}</span></div>
                  <div class="exp-card-sub">${isLv50 ? '三轮选牌 · 通关带回核心与抽卡券' : '满级开启10层LOL海克斯秘闻与魂龛'}</div>
                </div>
                <div class="exp-card-controls">
                  <button class="exp-launch-btn" id="btn-enter-archive-top">${isLv50 ? '进入秘闻' : '50级解锁'}</button>
                </div>
              </div>
            </div>
          </details>
        </div>
      `;
    } else {
      const bosses = this.world.monsters.filter(m => m.isBoss || m.raidRole);
      const bossHtml = bosses.map(boss => `
          <div class="hud-panel boss-bar-box gothic-frame-box" data-role="${boss.raidRole ?? 'lord'}">
            <div class="boss-name" id="boss-name-${boss.id}">${boss.name}</div>
            <div class="bar-track"><div class="bar-fill-boss" id="boss-fill-${boss.id}" style="width:${Math.max(0, (boss.hp / boss.maxHp) * 100)}%"></div></div>
            <div class="boss-phase" id="boss-phase-${boss.id}" hidden></div>
          </div>
        `).join('');

      centerHtml = `
        <div class="hud-center-top">
          <div class="hud-panel rift-progress-box gothic-frame-box">
            <div class="rift-prog-head">
              <span>${
                this.world.biome === 'hex_archive' ? '海克斯秘闻 · 第 ' + this.world.riftFloor + ' / 10 层' :
                this.world.biome === 'rainbow' ? '🌈 彩虹秘境讨伐进度' : this.world.mode === 'boss_raid'
                  ? '☠️ 魔神王座BOSS讨伐进度'
                  : this.world.mode === 'sanctum'
                    ? '🟢 远古翡翠圣殿讨伐进度'
                    : '🌀 深渊裂隙灵魂收集进度'
              }</span>
              <span id="hud-rift-pct">${Math.floor(this.world.riftProgress)}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill-rift" id="hud-rift-fill" style="width:${this.world.riftProgress}%"></div></div>
          </div>
          <div class="encounter-bars">${bossHtml}</div>
            ${this.world.biome === 'hex_archive' ? `<div class="archive-floor-track" aria-label="秘闻奖励进度">
              ${[3, 6, 9, 10].map(floor => `<span data-reached="${this.world.riftFloor > floor ||
                (this.world.riftFloor === floor && this.world.bossDefeated)}">${floor} 层 · ${floor === 10 ? '核心与券' : '选牌与券'}</span>`).join('')}
            </div>` : ''}
        </div>
      `;
    }

    const cardInfo = getCardBonuses(save);
    const hasDailyBox = cardInfo.canClaimMonthlyBox || cardInfo.canClaimPremiumBox;
    const rightHtml = `
      <button class="touch-services hud-btn" type="button" aria-controls="game-services" aria-expanded="false">菜单</button>
      <nav class="citadel-actions gothic-frame-box" id="game-services" aria-label="功能入口">
        <button class="hud-btn" id="btn-open-shop" style="border-color:#67e8f9;color:#cffafe;">
          营地补给 ${hasDailyBox ? '<span class="new-loot-badge" style="background:#0891b2;">可领</span>' : ''}
        </button>
        ${this.world.mode === 'camp' && isLv50 ? '<button class="hud-btn" id="open-archive-camp">🔮 魂龛与秘闻</button>' : ''}
        <button class="hud-btn" id="btn-open-talents" style="${talPts > 0 ? 'border-color:#ffd166;color:#ffe599;' : ''}">
          🌟 天赋树 [T] ${talPts > 0 ? `<span class="new-loot-badge" style="background:#d97706;">+${talPts}</span>` : ''}
        </button>
        ${
          this.world.mode === 'camp'
            ? `<button class="hud-btn" id="btn-open-smith">⚒️ 铁匠强化 [B]</button>
               <button class="hud-btn" id="btn-open-reforge" style="${isLv50 ? 'border-color:#ff9238;color:#ffd0a6;' : 'opacity:0.75;'}">
                 ${isLv50 ? '🔥 神圣熔铸' : '🔒 熔铸(50级)'}
               </button>
               <button class="hud-btn" id="btn-open-pets" style="${isLv50 ? 'border-color:#6ee7b7;color:#d1fae5;' : 'opacity:0.75;'}">
                 🐾 灵宠契约
               </button>
               <button class="hud-btn" id="btn-open-stash">📦 共享储物箱</button>`
            : `<button class="hud-btn" id="btn-retreat-camp">🏛️ 撤离回营地</button>`
        }
        <button class="hud-btn" id="btn-open-settings">⚙️ 设置 [ESC]</button>
      </nav>
    `;

    this.topContainer.dataset.mode = this.world.mode;
    this.topContainer.innerHTML = leftHtml + centerHtml + rightHtml;
    const services = this.topContainer.querySelector<HTMLElement>('#game-services')!;
    const serviceButton = this.topContainer.querySelector<HTMLButtonElement>('.touch-services')!;
    const closeServices = () => {
      services.classList.remove('touch-open');
      serviceButton.setAttribute('aria-expanded', 'false');
    };
    serviceButton.onclick = () => {
      const open = services.classList.toggle('touch-open');
      serviceButton.setAttribute('aria-expanded', String(open));
    };
    services.addEventListener('click', event => {
      if ((event.target as HTMLElement).closest('button')) closeServices();
    });
    const travel = this.topContainer.querySelector<HTMLDetailsElement>('#camp-travel');
    travel?.addEventListener('toggle', () => {
      if (travel.isConnected) this.campTravelOpen = travel.open;
    });
    if (this.world.mode === 'camp') {
      this.topContainer.insertAdjacentHTML('beforeend', `
        <section class="training-report" hidden>
          <header><b>演武场 · 10 秒测伤</b><button type="button" id="training-reset">重测</button></header>
          <p id="training-total"></p><dl id="training-sources"></dl><small id="training-best"></small>
        </section>
      `);
      this.topContainer.querySelector('#training-reset')?.addEventListener('click', () => this.world.resetTrainingTest());
    }

    this.topContainer.querySelector('#btn-top-diff')?.addEventListener('click', () => {
      if (this.world.mode !== 'camp') {
        this.showToast('仅可在残火庇护所营地切换世界难度！', 'warn');
        return;
      }
      this.toggleModal('difficulty');
    });

    this.topContainer.querySelectorAll('[data-switch-cls]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = (btn as HTMLElement).dataset.switchCls as ClassId;
        if (cid && cid !== this.world.save.activeClass) {
          this.world.save.activeClass = cid;
          this.selectedInvItemUid = null;
          this.world.enterCamp(); // Rebuild Camp NPCs & portals for the switched hero's level!
          this.showToast(`已切换英雄为：【${CLASS_DEFS[cid].name}】(Lv.${this.world.hero.level})`);
          this.onStateChanged();
        }
      });
    });

    this.topContainer.querySelector('#btn-rift-prev')?.addEventListener('click', () => {
      this.world.setSavedRiftFloor(this.world.getSavedRiftFloor() - 1);
    });
    this.topContainer.querySelector('#btn-rift-next')?.addEventListener('click', () => {
      this.world.setSavedRiftFloor(this.world.getSavedRiftFloor() + 1);
    });
    this.topContainer.querySelector('#btn-raid-prev')?.addEventListener('click', () => {
      this.world.setSavedBossRaidTier(this.world.getSavedBossRaidTier() - 1);
    });
    this.topContainer.querySelector('#btn-raid-next')?.addEventListener('click', () => {
      this.world.setSavedBossRaidTier(this.world.getSavedBossRaidTier() + 1);
    });
    this.topContainer.querySelector('#btn-sanc-prev')?.addEventListener('click', () => {
      this.world.setSavedSanctumFloor(this.world.getSavedSanctumFloor() - 1);
    });
    this.topContainer.querySelector('#btn-sanc-next')?.addEventListener('click', () => {
      this.world.setSavedSanctumFloor(this.world.getSavedSanctumFloor() + 1);
    });

    this.topContainer.querySelector('#btn-enter-rift')?.addEventListener('click', () => {
      this.closeModal();
      this.world.startRift(undefined, false);
    });
    this.topContainer.querySelector('#btn-enter-raid')?.addEventListener('click', () => {
      this.closeModal();
      this.world.startBossRaid(undefined, false);
    });
    this.topContainer.querySelector('#btn-enter-sanctum')?.addEventListener('click', () => {
      if (this.world.hero.level < MAX_HERO_LEVEL) {
        this.showToast(
          `🔒 远古翡翠圣殿需达到 Lv.${MAX_HERO_LEVEL} 满级开启（当前 Lv.${this.world.hero.level}）！`,
          'warn'
        );
        return;
      }
      this.closeModal();
      this.world.startSanctum(undefined, false);
    });
    this.topContainer.querySelector('#btn-currency-diamond')?.addEventListener('click', () => {
      this.toggleModal('shop');
    });
    this.topContainer.querySelector('#btn-open-shop')?.addEventListener('click', () => {
      this.toggleModal('shop');
    });
    this.topContainer.querySelector('#open-archive-camp')?.addEventListener('click', () => this.toggleModal('archive_camp'));
    this.topContainer.querySelector('#btn-enter-archive-top')?.addEventListener('click', () => {
      if (this.world.hero.level < MAX_HERO_LEVEL) {
        this.showToast(`🔒 海克斯秘闻与魂龛需达到 Lv.${MAX_HERO_LEVEL} 满级开启！`, 'warn');
        return;
      }
      this.world.enterHexArchive();
    });
    this.topContainer.querySelector('#btn-open-pets')?.addEventListener('click', () => {
      this.toggleModal('pets');
    });
    this.topContainer.querySelector('#btn-open-talents')?.addEventListener('click', () => {
      this.toggleModal('talents');
    });
    this.topContainer.querySelector('#btn-open-smith')?.addEventListener('click', () => {
      this.toggleModal('blacksmith');
    });
    this.topContainer.querySelector('#btn-open-reforge')?.addEventListener('click', () => {
      this.toggleModal('reforge');
    });
    this.topContainer.querySelector('#btn-open-stash')?.addEventListener('click', () => {
      this.toggleModal('stash');
    });
    this.topContainer.querySelector('#btn-retreat-camp')?.addEventListener('click', () => {
      this.world.enterCamp();
      this.showToast('已安全撤离返回残火庇护所，战利品全部保留！');
    });
    this.topContainer.querySelector('#btn-open-settings')?.addEventListener('click', () => {
      this.toggleModal('settings');
    });
  }

  public renderBottomEquipBar(): void {
    const hero = this.world.hero;
    const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'amulet'];
    const newCount = hero.backpack.filter((i) => i.isNew).length;
    const talPts = availableTalentPoints(hero);

    this.bottomEquipBarEl.innerHTML = `<span class="d4-eq-bar-label">⚔️ 装备栏</span>`;

    for (const sl of slots) {
      const equipped = hero.equipped[sl];
      const cell = document.createElement('div');
      const qCls =
        equipped?.qualityTier === 'primal'
          ? 'quality-primal'
          : equipped?.qualityTier === 'ancient'
            ? 'quality-ancient'
            : '';
      cell.className = `d4-quick-eq-slot ${equipped ? `illustrated-item rarity-${equipped.rarity} ${qCls}` : ''}`;
      cell.dataset.eqSlot = sl;
      if (equipped) {
        cell.dataset.art = sl;
        if (equipped.classRestriction) cell.dataset.tone = equipped.classRestriction;
      }

      const matchingDrops = hero.backpack.filter((b) => b.slot === sl && b.isNew).length;
      const dotHtml =
        matchingDrops > 0
          ? `<span class="cell-new-dot" style="top:-4px;right:-4px;left:auto;bottom:auto;">+${matchingDrops}</span>`
          : '';

      cell.innerHTML = `
        ${dotHtml}
        <span class="qe-icon cell-icon" style="${equipped ? '' : 'opacity:0.32'}">${equipped ? equipped.icon : DEFAULT_SLOT_ICONS[sl]}</span>
        <span class="qe-slot-name">${SHORT_SLOT_NAMES[sl]}</span>
      `;

      if (equipped) {
        this.bindTooltip(cell, equipped, true);
      } else {
        cell.title = `${SLOT_LABELS[sl]}（点击打开装备对比与属性面板）`;
      }

      cell.addEventListener('click', () => {
        if (this.activeModal === 'inventory' && this.invSlotFilter === sl) {
          this.closeModal();
        } else {
          const hasSlotItems = hero.backpack.some((b) => b.slot === sl);
          this.openModal('inventory', hasSlotItems ? sl : 'all');
        }
      });

      this.bottomEquipBarEl.appendChild(cell);
    }

    const wingChip=document.createElement('button');
    wingChip.className='d4-quick-eq-slot wing-quick';
    wingChip.textContent=hero.wing?(hero.wing.kind===1?'烬羽':'暮星'):'翅膀';
    wingChip.title=hero.wing?'已穿戴 · 秘闻之翼':'通过秘闻抽卡获得翅膀';
    wingChip.disabled=this.world.mode!=='camp'||hero.level<50;
    wingChip.onclick=()=>this.toggleModal('archive_camp');
    this.bottomEquipBarEl.append(wingChip);

    const bagBtn = document.createElement('button');
    bagBtn.className = 'd4-open-bag-cta';
    bagBtn.id = 'btn-bottom-equip-open';
    bagBtn.innerHTML = `
      背包 [C] ${hero.backpack.length}/${hero.maxBackpack}
      ${newCount > 0 ? `<span class="new-loot-badge">新 ${newCount}</span>` : ''}
    `;
    bagBtn.addEventListener('click', () => {
      if (this.activeModal === 'inventory' && this.invSlotFilter === 'all') {
        this.closeModal();
      } else {
        this.openModal('inventory', 'all');
      }
    });
    this.bottomEquipBarEl.appendChild(bagBtn);

    const talBtn = document.createElement('button');
    talBtn.className = 'd4-open-bag-cta';
    talBtn.id = 'btn-bottom-talent-open';
    talBtn.style.background = 'linear-gradient(180deg, #1d3557, #0f1c2e)';
    talBtn.style.borderColor = talPts > 0 ? '#ffd166' : '#4a7c9b';
    talBtn.innerHTML = `
      天赋 [T]
      ${talPts > 0 ? `<span class="new-loot-badge" style="background:#e67e22;">+${talPts}</span>` : ''}
    `;
    talBtn.addEventListener('click', () => this.toggleModal('talents'));
    this.bottomEquipBarEl.appendChild(talBtn);
  }

  public renderSkillSlots(): void {
    const hero=this.world.hero;
    const specialization=SPECIALIZATIONS[hero.classId];
    const cDef = CLASS_DEFS[hero.classId];
    this.resFillEl.style.background = `linear-gradient(180deg, ${cDef.themeColor} 0%, ${cDef.resourceColor} 65%, #09131f 100%)`;
    this.resFillEl.style.boxShadow = `0 -3px 12px ${cDef.themeColor}`;
    this.resTagEl.textContent = cDef.resourceName;

    const runeEntries = (Object.entries(this.world.activeRunes) as [RuneId, number][]).filter(
      ([rid, s]) => s > 0 && RUNE_DEFS[rid]
    );
    const shownRunes = runeEntries.slice(0, 6);
    const extraCount = runeEntries.length - shownRunes.length;
    this.runeStripEl.innerHTML =
      shownRunes
        .map(([rid, stacks]) => {
          const rd = RUNE_DEFS[rid];
          return `<div class="rune-pill" title="【永久携出】${rd.name}: ${rd.descPerStack(stacks)}">${rd.icon} ${rd.name.replace('海克斯', '')} ×${stacks}</div>`;
        })
        .join('') +
      (extraCount > 0
        ? `<div class="rune-pill" id="btn-more-runes" style="cursor:pointer;color:#ffd166;" title="点击打开面板查看全部已永久携出塔外的海克斯">+${extraCount} 项永久海克斯</div>`
        : '');
    this.runeStripEl.querySelector('#btn-more-runes')?.addEventListener('click', () => {
      this.openModal('talents');
    });

    const entries: { id: SkillSlotId; def: typeof cDef.skills.basic; colPct: string }[] = [
      { id: 'basic', def: cDef.skills.basic, colPct: '0%' },
      { id: 'core', def: cDef.skills.core, colPct: '33.333%' },
      { id: 'dash', def: cDef.skills.dash, colPct: '66.667%' },
      { id: 'ultimate', def: cDef.skills.ultimate, colPct: '100%' },
    ];
    const rowPct = hero.classId === 'barbarian' ? '0%' : hero.classId === 'sorcerer' ? '50%' : '100%';

    this.skillBarEl.innerHTML = '';
    const runeHeading = this.root.querySelector('.citadel-runes summary');
    if (runeHeading) runeHeading.textContent = `💠 生效海克斯 · ${runeEntries.length}`;
    this.skillMasks = {};

    for (const ent of entries) {
      const slot = document.createElement('div');
      const isAuto = this.world.isSkillAutoCast(ent.id);
      slot.className = `skill-slot ${isAuto ? 'autocast-on' : ''}`;
      slot.dataset.skill = ent.id;
      const specActive =
        ent.id === 'core' &&
        hero.specialization === specialization.id &&
        !(hero.talents.sorc_key_familiars ?? 0);
      const skillName = specActive
        ? specialization.skill
        : ent.id === 'core' && hero.talents.sorc_key_familiars
          ? '星灵召来'
          : ent.def.name;
      slot.title = `【${skillName}】(${ent.def.keyLabel})\n${specActive ? specialization.desc : ent.def.desc}\n\n💡 点击右上「自动」按钮或右键点击此技能格，可独立开关该技能自动释放！`;
      slot.innerHTML = `
        <span class="skill-art-bg" style="--sx:${ent.colPct};--sy:${rowPct};" aria-hidden="true"></span>
        <span class="skill-key">${ent.def.keyLabel}</span>
        <button type="button" class="skill-auto-toggle ${isAuto ? 'active' : ''}" data-auto-skill="${ent.id}" title="独立开启/关闭【${skillName}】自动释放">
          ${isAuto ? '✦自动' : '⚙自动'}
        </button>
        <span class="skill-name-short" style="color:${ent.def.color}">${skillName}</span>
        ${specActive ? '<span class="skill-charge" aria-label="专精充能"></span>' : ''}
        <div class="skill-cd-mask"></div>
        <div class="skill-cd-num"></div>
      `;

      slot.querySelector('[data-auto-skill]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const nowOn = this.world.toggleSkillAutoCast(ent.id);
        this.showToast(`⚙️ 【${skillName}】自动释放已${nowOn ? '开启 ✦' : '关闭'}`);
      });

      slot.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const nowOn = this.world.toggleSkillAutoCast(ent.id);
        this.showToast(`⚙️ 【${skillName}】自动释放已${nowOn ? '开启 ✦' : '关闭'}`);
      });

      slot.addEventListener('click', () => {
        if (ent.id === 'dash') this.world.castDash();
        if (ent.id === 'ultimate') this.world.castUltimate();
      });
      this.skillBarEl.appendChild(slot);
      this.skillMasks[ent.id] = {
        slot,
        mask: slot.querySelector('.skill-cd-mask')!,
        num: slot.querySelector('.skill-cd-num')!,
      };
    }

    // Master 1-Click All-Auto Combat Toggle Medallion
    const allAuto = this.world.isAllSkillsAutoCast();
    this.mobileAuto.textContent = allAuto ? '自动中' : '一键自动';
    this.mobileAuto.setAttribute('aria-pressed', String(allAuto));
    const masterAutoBtn = document.createElement('button');
    masterAutoBtn.type = 'button';
    masterAutoBtn.className = `master-auto-btn ${allAuto ? 'active' : ''}`;
    masterAutoBtn.title = '一键开启或关闭全部 4 个技能的自动释放';
    masterAutoBtn.innerHTML = `<span style="font-size:18px;">⚡</span><span>${allAuto ? '全自动中' : '一键自动'}</span>`;
    masterAutoBtn.addEventListener('click', () => {
      const enabled = this.world.toggleAllSkillsAutoCast();
      this.showToast(
        enabled ? '⚡ 已开启全技能自动释放！靠近敌人将自动索敌连招与战术位移！' : '⚙️ 已关闭全部技能自动释放'
      );
    });
    this.skillBarEl.appendChild(masterAutoBtn);

    if (this.world.activeRunes.archive_lol_laser) {
      const button = document.createElement('button');
      button.className = 'hud-btn laser-button';
      button.textContent = 'R · Orbital Laser';
      button.onclick = () => {
        if (!this.world.paused && !this.world.uiPaused) this.world.castArchiveLaser();
      };
      this.skillBarEl.append(button);
    }
  }

  public updateFrame(): void {
    if (!this.world) return;
    const charge=this.skillBarEl.querySelector('.skill-charge');
    if(charge)charge.textContent='●'.repeat(this.world.comboCharge)+'○'.repeat(3-this.world.comboCharge);
    const hpPct = Math.max(0, Math.min(100, (this.world.hp / this.world.stats.maxHp) * 100));
    this.hpFillEl.style.height = `${hpPct.toFixed(1)}%`;
    this.hpValEl.textContent = `${gameNumber(Math.ceil(this.world.hp))}`;
    this.hpMaxEl.textContent = `/ ${gameNumber(this.world.stats.maxHp)}`;

    const cDef = CLASS_DEFS[this.world.hero.classId];
    const resPct = Math.max(0, Math.min(100, (this.world.resource / this.world.maxResource) * 100));
    this.resFillEl.style.height = `${resPct.toFixed(1)}%`;
    this.resValEl.textContent = `${Math.floor(this.world.resource)}`;
    if (this.touchLayout.matches) {
      this.mobileHp.textContent = this.hpValEl.textContent;
      this.mobileResource.textContent = this.resValEl.textContent;
      this.mobileHp.parentElement!.style.setProperty('--fill', hpPct.toFixed(1) + '%');
      this.mobileResource.parentElement!.style.setProperty('--fill', resPct.toFixed(1) + '%');
      this.mobilePotions.textContent = String(this.world.potions);
    }

    const reqXp = xpRequiredForLevel(this.world.hero.level + (this.world.hero.masteryLevel ?? 0));
    const isMax = this.world.hero.level >= MAX_HERO_LEVEL;
    const xpPct = Math.min(100, (this.world.hero.xp / reqXp) * 100);
    this.xpFillEl.style.width = `${xpPct.toFixed(1)}%`;
    this.xpMetaLeft.textContent = `Lv.${this.world.hero.level}/${MAX_HERO_LEVEL} ${cDef.name} · ${cDef.title}`;
    this.xpMetaRight.textContent = isMax
      ? `巅峰 ${this.world.hero.masteryLevel ?? 0} · ${gameNumber(this.world.hero.xp)} / ${gameNumber(reqXp)}`
      : `经验 ${gameNumber(this.world.hero.xp)} / ${gameNumber(reqXp)}`;

    if (this.potionCountEl) {
      this.potionCountEl.textContent = `${this.world.potions}/${this.world.maxPotions}`;
    }

    const cds = this.world.cooldowns;
    (['basic', 'core', 'dash', 'ultimate'] as const).forEach((k) => {
      const ui = this.skillMasks[k];
      if (!ui) return;
      const rem = cds[k];
      const stats = this.world.stats;
      const base = cDef.skills[k].cooldown;
      const maxCd = k === 'basic' ? base / stats.atkSpeed
        : k === 'core' ? base * (1 - stats.cdr * 0.5) / stats.atkSpeed
        : base * (1 - stats.cdr);
      if (k === 'core') ui.slot.classList.toggle('resource-low', this.world.resource < this.world.coreResourceCost);
      if (rem > 0.05) {
        ui.slot.classList.add('on-cd');
        ui.mask.style.height = `${Math.min(100, (rem / maxCd) * 100)}%`;
        ui.num.textContent = rem >= 1 ? rem.toFixed(0) : rem.toFixed(1);
      } else {
        ui.slot.classList.remove('on-cd');
        ui.mask.style.height = '0%';
        ui.num.textContent = '';
      }
    });

    if (this.world.mode === 'camp' && performance.now() >= this.nextTrainingPaint) {
      this.nextTrainingPaint = performance.now() + 160;
      const report = this.topContainer.querySelector<HTMLElement>('.training-report');
      if (report) {
        report.hidden = !this.world.isNearTrainingCourt();
        if (!report.hidden) {
          const test = this.world.getTrainingStatus();
          const total = report.querySelector('#training-total')!;
          total.textContent = test
            ? `${test.complete ? '完成' : test.elapsed.toFixed(1) + ' / 10 秒'} · ${gameNumber(test.total / Math.max(0.25, test.elapsed))} /秒`
            : '对木桩造成首次伤害后开始计时';
          report.querySelector('#training-sources')!.innerHTML = test
            ? [['角色技能',test.hero],['星灵仆从',test.familiar],['出战宠物',test.pet],['附加效果',test.effect]].map(([label,damage]) =>
                `<div><dt>${label}</dt><dd>${gameNumber(Number(damage))}</dd></div>`).join('')
            : '';
          report.querySelector('#training-best')!.textContent = this.world.hero.bestTrainingDps
            ? '历史最高 · ' + gameNumber(this.world.hero.bestTrainingDps) + ' /秒' : '';
        }
      }
    }

    if (this.world.isDungeonMode) {
      let warningActive = false;
      const bosses = this.world.monsters.filter(m => m.isBoss || m.raidRole);
      for (const boss of bosses) {
        const fill = this.topContainer.querySelector(`#boss-fill-${boss.id}`) as HTMLElement | null;
        if (fill) fill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
        const bName = this.topContainer.querySelector(`#boss-name-${boss.id}`) as HTMLElement | null;
        if (bName) bName.dataset.health = gameNumber(Math.ceil(Math.max(0,boss.hp))) + ' / ' + gameNumber(boss.maxHp) + ' · ' + Math.ceil(Math.max(0,boss.hp)*100/boss.maxHp) + '%';
        const phase = this.topContainer.querySelector<HTMLElement>(`#boss-phase-${boss.id}`);
        if (phase) {
          const state = this.world.getBossWindow(boss);
          warningActive ||= state.warning;
          phase.hidden = !state.warning && !state.remaining;
          phase.classList.toggle('is-broken', state.remaining > 0);
          const label = state.warning ? '裂地重击 · 离开金色范围可破防'
            : state.remaining ? '破防 · 易伤 60% · ' + state.remaining.toFixed(1) + ' 秒' : '';
          if (phase.textContent !== label) phase.textContent = label;
        }
      }
      this.topContainer.classList.toggle('boss-warning-active', warningActive);
    }
  }

  private renderModal(): void {
    this.root.classList.toggle('has-game-modal', this.activeModal !== 'none');
    if (this.activeModal !== 'none') this.resetTouchStick();
    this.modalMount.innerHTML = '';
    if (this.activeModal === 'none') return;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && this.activeModal !== 'runes') {
        this.closeModal();
      }
    });

    if (this.activeModal === 'inventory') {
      backdrop.appendChild(this.buildInventoryModal());
    } else if (this.activeModal === 'archive_camp') {
      backdrop.appendChild(this.buildArchiveCamp());
    } else if (this.activeModal === 'pets') {
      backdrop.appendChild(this.buildPetsModal());
    } else if (this.activeModal === 'talents') {
      backdrop.appendChild(this.buildTalentsModal());
    } else if (this.activeModal === 'reforge') {
      backdrop.appendChild(this.buildReforgeModal());
    } else if (this.activeModal === 'settings') {
      backdrop.appendChild(this.buildSettingsModal());
    } else if (this.activeModal === 'blacksmith') {
      backdrop.appendChild(this.buildBlacksmithModal());
    } else if (this.activeModal === 'stash') {
      backdrop.appendChild(this.buildStashModal());
    } else if (this.activeModal === 'difficulty') {
      backdrop.appendChild(this.buildDifficultyModal());
    } else if (this.activeModal === 'runes') {
      backdrop.appendChild(this.buildRunesModal());
    } else if (this.activeModal === 'shop') {
      backdrop.appendChild(this.buildShopModal());
    }

    this.modalMount.appendChild(backdrop);
  }

  private renderSetBlockHtml(item: Item): string {
    if (!item.setId) return '';
    const sDef = SET_DEFS[item.setId];
    const count = this.world.stats.activeSetCounts[item.setId] ?? 0;
    const maxPieces = sDef.bonus6Desc ? 6 : 4;

    let growthBoxHtml = '';
    if (item.isGrowthSet) {
      const gLv = item.growthLevel ?? 0;
      const gSouls = item.growthSouls ?? 0;
      const reqSouls = growthSoulsRequired(gLv);
      const pct = Math.min(100, Math.round((gSouls / Math.max(1, reqSouls)) * 100));
      const ratePct = (growthPctPerRank(item.qualityTier,item.rarity) * 100).toFixed(1);
      const qColor =
        item.qualityTier === 'primal'
          ? '#ff7af6'
          : item.qualityTier === 'ancient'
            ? '#ffd166'
            : '#3dff88';
      growthBoxHtml = `
        <div style="background:#0c1f17;border:2px solid ${qColor};padding:6px 8px;margin-top:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;color:${qColor};">
            <span>🌱 噬魂成长进化: +${gLv} 阶</span>
            <span>每阶基础属性 +${ratePct}%</span>
          </div>
          <div class="bar-track" style="height:7px;margin:4px 0;">
            <div style="height:100%;width:${pct}%;background:${qColor};"></div>
          </div>
          <div style="font-size:10px;color:#bbf7d0;line-height:1.35;">
            进化战魂: ${gSouls} / ${reqSouls} · 穿戴杀敌吞魂无限升阶，且基础强度随角色等级(Lv.${item.growthSyncedHeroLv ?? 1}/50)自动成长！
          </div>
        </div>
      `;
    }

    return `
      ${growthBoxHtml}
      <div class="tt-set-box">
        <div style="color:${item.isGrowthSet ? '#52ffa8' : '#2eff7a'};font-weight:900;margin-bottom:3px;">
          ${item.isGrowthSet ? '🌱' : '🟢'} ${sDef.name} (已穿戴 ${count} / ${maxPieces} 件)
        </div>
        <div class="${count >= 2 ? 'set-line-active' : 'set-line-inactive'}">
          ${count >= 2 ? '✓' : '○'} (2) 套装: ${sDef.bonus2Desc}
        </div>
        <div class="${count >= 4 ? 'set-line-active' : 'set-line-inactive'}" style="margin-top:3px;">
          ${count >= 4 ? '✓' : '○'} (4) 套装: ${sDef.bonus4Desc}
        </div>
        ${
          sDef.bonus6Desc
            ? `<div class="${count >= 6 ? 'set-line-active' : 'set-line-inactive'}" style="margin-top:3px;">
                ${count >= 6 ? '✓' : '○'} (6) 套装: ${sDef.bonus6Desc}
              </div>`
            : ''
        }
      </div>
    `;
  }

  private renderSingleItemDetailHtml(item: Item, compareAgainst?: Item): string {
    const hero = this.world.hero;
    const meta = RARITY_META[item.rarity];
    const clsOk = !item.classRestriction || item.classRestriction === hero.classId;
    const lvOk = hero.level >= item.reqLevel;

    const deltaTag = (myVal: number, otherVal?: number) => {
      if (otherVal === undefined) return '';
      const diff = myVal - otherVal;
      if (diff === 0) return '';
      return diff > 0
        ? ` <span class="tt-cmp-up">(▲+${diff})</span>`
        : ` <span class="tt-cmp-down">(▼${diff})</span>`;
    };

    const pwrDelta = compareAgainst ? deltaTag(item.itemPower, compareAgainst.itemPower) : '';
    const qTier = item.qualityTier;
    const qInfo =
      (item.rarity === 'mythic' || item.rarity === 'set') && qTier
        ? QUALITY_TIER_META[qTier]
        : null;
    const dispName = formatItemDisplayName(item);

    return `
      <div>
        <div style="display:flex;align-items:center;gap:7px;margin-bottom:4px;">
          <span style="font-size:24px">${item.icon}</span>
          <div>
            <div style="font-size:13.5px;font-weight:900;color:${qTier === 'primal' ? '#ff66c4' : meta.color}">
              ${item.locked ? '🔒 ' : ''}${dispName} ${item.upgradeLevel > 0 ? `+${item.upgradeLevel}` : ''}
            </div>
            <div style="font-size:10.5px;color:#9ba3b5">
              [${meta.label}${qInfo ? ` · <b style="color:${qInfo.color}">${qInfo.label}</b>` : ''}] ${item.subTypeLabel} · 强度 ${gameNumber(item.itemPower)}${pwrDelta}
            </div>
          </div>
        </div>

        <div class="${clsOk ? 'tt-req-ok' : 'tt-req-bad'}">
          ${
            item.classRestriction
              ? `${clsOk ? '✓' : '✕'} 限 ${CLASS_DEFS[item.classRestriction].name}`
              : '✓ 全职业通用'
          } ·
          <span class="${lvOk ? 'tt-req-ok' : 'tt-req-bad'}">
            需 Lv.${item.reqLevel} (当前 Lv.${hero.level})
          </span>
        </div>

        <div class="tt-divider"></div>
        ${
          item.baseAtk > 0 || (compareAgainst?.baseAtk ?? 0) > 0
            ? `<div class="tt-base">⚔️ +${gameNumber(item.baseAtk)} 攻击力${compareAgainst ? deltaTag(item.baseAtk, compareAgainst.baseAtk) : ''}</div>`
            : ''
        }
        ${
          item.baseArmor > 0 || (compareAgainst?.baseArmor ?? 0) > 0
            ? `<div class="tt-base">🛡️ +${gameNumber(item.baseArmor)} 护甲值${compareAgainst ? deltaTag(item.baseArmor, compareAgainst.baseArmor) : ''}</div>`
            : ''
        }
        ${
          item.baseHp > 0 || (compareAgainst?.baseHp ?? 0) > 0
            ? `<div class="tt-base">❤️ +${gameNumber(item.baseHp)} 最大生命${compareAgainst ? deltaTag(item.baseHp, compareAgainst.baseHp) : ''}</div>`
            : ''
        }
        <div style="margin-top:4px;">
          ${item.affixes
            .map(
              (a) =>
                `<div class="tt-affix" style="${
                  a.primalMax
                    ? 'color:#ff7af6;font-weight:900;'
                    : a.sacred
                      ? 'color:#80ffdb;font-weight:700;'
                      : ''
                }">◆ ${formatAffix(a)}</div>`
            )
            .join('')}
          ${
            item.temperedAffix
              ? `<div class="tt-tempered">🔥 【熔铸铭刻】${formatAffix(item.temperedAffix)}</div>`
              : ''
          }
        </div>
        ${
          item.aspect
            ? `<div class="tt-aspect"><b>★ ${item.aspect.name}</b><br/>${item.aspect.desc}</div>`
            : ''
        }
        ${this.renderSetBlockHtml(item)}
      </div>
    `;
  }

  /**
   * Upgraded Equipment Modal:
   * - Col 1: Paperdoll + Complete Character Attributes
   * - Col 2: Side-by-Side Dual Comparison Cards (Selected Item vs Currently Equipped Item!)
   * - Col 3: Stackable Materials/Vouchers Shelf + Expandable Backpack Grid!
   */
  private renderEquipmentImpact(item: Item, equipped?: Item): string {
    const { stats } = this.world;
    const preview = this.world.previewEquipment(item);
    const statDelta = (label: string, before: number, after: number) => {
      if (before === after) return '';
      const change = before > 0 ? (after / before - 1) * 100 : 0;
      const text = before > 0 && Math.abs(change) >= 0.05
        ? (change > 0 ? '+' : '') + (Math.abs(change) >= 1e6 ? gameNumber(change) : Number(change.toFixed(1))) + '%'
        : gameNumber(before) + ' → ' + gameNumber(after);
      return `<span data-up="${after > before}">${label} ${text}</span>`;
    };
    const pieces = (Object.keys(SET_DEFS) as (keyof typeof SET_DEFS)[]).flatMap(id => {
      const before = stats.activeSetCounts[id] ?? 0;
      const after = preview.stats.activeSetCounts[id] ?? 0;
      return [2, 4, 6].filter(n => (n !== 6 || SET_DEFS[id].bonus6Desc) && (before >= n) !== (after >= n))
        .map(n => `<span data-up="${after >= n}">${after >= n ? '激活' : '失去'} ${SET_DEFS[id].name} · ${n} 件套</span>`);
    });
    const familiarCap = this.world.getMaxFamiliars();
    const seal = equipped?.archiveSeal;
    const changes = [
      statDelta('攻击',stats.atk,preview.stats.atk), statDelta('生命',stats.maxHp,preview.stats.maxHp),
      statDelta('核心伤害倍率',stats.coreDmgMult,preview.stats.coreDmgMult),
      statDelta('护甲',stats.armor,preview.stats.armor), statDelta('攻速',stats.atkSpeed,preview.stats.atkSpeed),
      ...(stats.critRate !== preview.stats.critRate ? [`<span data-up="${preview.stats.critRate > stats.critRate}">暴击 ${(stats.critRate * 100).toFixed(1)}% → ${(preview.stats.critRate * 100).toFixed(1)}%</span>`] : []),
      ...(familiarCap === preview.familiarCap ? [] : [`<span data-up="${preview.familiarCap > familiarCap}">星灵上限 ${familiarCap} → ${preview.familiarCap}</span>`]),
      ...(seal && seal !== item.archiveSeal && RUNE_DEFS[seal] ? [`<span data-up="false">失去铭刻 · ${RUNE_DEFS[seal].name}</span>`] : []),
      ...pieces,
    ].filter(Boolean);
    return `<section class="equipment-impact"><b>换装影响</b><div>${changes.join('') || '<span>所列核心属性与套装档位相同</span>'}</div></section>`;
  }

  private buildInventoryModal(): HTMLElement {
    const hero = this.world.hero;
    const cDef = CLASS_DEFS[hero.classId];
    const st = this.world.stats;

    const filteredBag =
      this.invSlotFilter === 'all'
        ? hero.backpack
        : hero.backpack.filter((b) => b.slot === this.invSlotFilter);

    let inspectedItem: Item | undefined;
    let inspectedIsEquipped = false;

    for (const eq of Object.values(hero.equipped)) {
      if (eq && eq.uid === this.selectedInvItemUid) {
        inspectedItem = eq;
        inspectedIsEquipped = true;
      }
    }
    if (!inspectedItem && this.selectedInvItemUid) {
      inspectedItem = hero.backpack.find((b) => b.uid === this.selectedInvItemUid);
    }
    if (!inspectedItem) {
      this.selectedInvItemUid = null;
    }
    if (inspectedItem && inspectedItem.isNew) {
      inspectedItem.isNew = false;
    }

    const combatPower = Math.round(
      st.atk * (1 + st.critRate * (st.critDmg - 1)) * st.atkSpeed * 2.2 +
        st.maxHp * 0.45 +
        st.armor * 1.8
    );

    const canExpandBag = this.world.save.expansionVouchers > 0;
    const settings = this.world.save.settings;
    const autoR = settings.autoSellRarities ?? {};
    const keepQ = settings.autoSellKeepQuality ?? 'ancient_plus';

    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">
          ⚔️ ${cDef.name} (Lv.${hero.level}/${MAX_HERO_LEVEL}) · 装备直观并排对比与角色属性
          <span style="font-size:12px;color:#c5b89e;margin-left:8px;">[专属限制: ${cDef.weaponLabel} / ${cDef.armorLabel}]</span>
        </div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="d4-inv-3col armory-layout">
          <!-- Column 1: 3D Hero Showcase + Paperdoll + Complete Character Attributes -->
          <div class="paperdoll-box">
            <div id="inv-hero-3d-mount" style="margin-bottom:8px;"></div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
              <span style="font-size:12.5px;font-weight:800;color:#f5d693;">当前穿戴装备</span>
              <span style="font-size:12px;font-weight:900;color:#ffae42;">🔥 综合战力 ${gameNumber(combatPower)}</span>
            </div>
            <div class="equip-slots-grid" id="inv-equipped-grid"></div>

            <div class="attr-group-title">⚔️ 攻击与施法属性</div>
            <div class="stats-list">
              <div class="stat-line"><span>综合攻击力</span><b>${gameNumber(st.atk)}</b></div>
              <div class="stat-line"><span>主属性(${cDef.primaryStatName})</span><b>${20 + hero.level * 7}</b></div>
              <div class="stat-line"><span>暴击几率</span><b>${(st.critRate * 100).toFixed(1)}%${st.cappedStats.has('critRate') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
              <div class="stat-line"><span>暴击伤害</span><b>${(st.critDmg * 100).toFixed(0)}%</b></div>
              <div class="stat-line"><span>攻击速度</span><b>${(st.atkSpeed * 100).toFixed(0)}%${st.cappedStats.has('atkSpeed') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
              <div class="stat-line"><span>冷却缩减</span><b>${(st.cdr * 100).toFixed(1)}%${st.cappedStats.has('cdr') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
            </div>

            <div class="attr-group-title">🛡️ 防御、续航与寻宝</div>
            <div class="stats-list">
              <div class="stat-line"><span>最大生命值</span><b>${gameNumber(st.maxHp)}</b></div>
              <div class="stat-line"><span>护甲值</span><b>${gameNumber(st.armor)}</b></div>
              <div class="stat-line"><span>全伤害减免</span><b>${(st.damageReduction * 100).toFixed(1)}%${st.cappedStats.has('damageReduction') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
              <div class="stat-line"><span>生命偷取</span><b>${(st.lifeSteal * 100).toFixed(1)}%${st.cappedStats.has('lifeSteal') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
              <div class="stat-line"><span>移动速度</span><b>${st.moveSpeed.toFixed(1)}${st.cappedStats.has('moveSpeed') ? ' <span style="color:#2eff7a">[满]</span>' : ''}</b></div>
              <div class="stat-line"><span>寻宝爆率</span><b style="color:#ffd166">+${st.dropBonus}%</b></div>
            </div>

            <div class="attr-group-title">⚡ 满属性溢出自动转化</div>
            ${
              st.overflowConversions.length > 0
                ? `<div style="display:flex;flex-direction:column;gap:3px;font-size:11px;margin-bottom:4px;">
                    ${st.overflowConversions
                      .map(
                        (ov) =>
                          `<div style="color:#3dff88;">• ${ov.label} (${ov.overflowText}) ➔ <b>${ov.bonusText}</b></div>`
                      )
                      .join('')}
                  </div>`
                : `<div style="font-size:11px;color:#94a3b8;line-height:1.4;">
                    当前无溢出项。任意有上限属性堆满后自动转化增益：<br/>
                    <span style="color:#cbd5e1;">暴击100%→暴伤 · 冷却65%→增伤 · 攻速300%→增伤 · 吸血40%→生命 · 移速12→暴伤 · 减伤80%→增伤</span>
                  </div>`
            }
          </div>

          <!-- Column 2: Side-by-Side Dual Item Comparison Cards! -->
          <div id="inv-compare-zone" class="armory-inspect"></div>

          <!-- Inventory shelf -->
          <div class="armory-bag">
            <!-- Stackable Materials & Unlimited Boss Expansion Vouchers -->
            <div class="stackable-shelf">
              <span style="font-size:11px;font-weight:800;color:#93c5fd;">📦 堆叠材料:</span>
              <div class="stack-item-box" id="stack-ore-cell" title="怪物掉落与出售获取的可堆叠强化石，点击前往铁匠强化装备">
                <span style="font-size:16px">💎</span>
                <span style="font-size:11.5px;font-weight:800;color:#bae6fd;">强化石</span>
                <span class="stack-count-badge">×${this.world.save.ore}</span>
              </div>
              <div class="stack-item-box" id="stack-voucher-cell" style="border-color:#d966ff;" title="击败BOSS掉落的可堆叠背包扩张券，点击每张无限扩容 +${BAG_SLOTS_PER_VOUCHER} 格（Shift+点击一次用完所有券）！">
                <span style="font-size:16px">📜</span>
                <span style="font-size:11.5px;font-weight:800;color:#f5d0fe;">扩张券</span>
                <span class="stack-count-badge">×${this.world.save.expansionVouchers}</span>
              </div>
              <button class="hud-btn" id="btn-expand-bag" style="padding:4px 9px;font-size:11px;${canExpandBag ? 'border-color:#d966ff;color:#f5d0fe;' : 'opacity:0.6;'}" title="点击使用1张券扩容+6格；按住Shift点击一键用完所有扩张券无限扩容！">
                使用 1 张 · +${BAG_SLOTS_PER_VOUCHER} 格
              </button>
              <button class="hud-btn" id="btn-expand-all" ${canExpandBag ? '' : 'disabled'}>全部使用 · ${this.world.save.expansionVouchers} 张</button>
            </div>

            <!-- Auto-Sell on Pickup Settings (Per Rarity Multi-Select + Ancient/Primal Protection) -->
            <details class="bag-options"><summary>出售规则与批量整理 · 秘血宝石 ${this.world.save.bloodGems ?? 0} · 升华石 ${this.world.save.ascensionStones ?? 0}</summary><div class="stackable-shelf" style="flex-direction:column;align-items:stretch;gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-size:11px;font-weight:800;color:#ffd166;">⚙️ 拾取自动出售 (勾选即自动换金币+强化石):</span>
                <label><input type="checkbox" id="keep-ancient" ${keepQ==='ancient_plus'||keepQ==='ancient_only'?'checked':''}>保留远古红/绿</label>
                <label><input type="checkbox" id="keep-primal" ${keepQ==='ancient_plus'||keepQ==='primal_only'?'checked':''}>保留太古红/绿</label>
                <label style="color:#f0abfc;font-weight:800;"><input type="checkbox" id="keep-rainbow" ${(settings.keepRainbow ?? true)?'checked':''}>保留彩虹装备</label>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${(
                  [
                    ['common', '白装', '#cbd5e1'],
                    ['magic', '蓝装', '#60a5fa'],
                    ['rare', '黄装', '#facc15'],
                    ['legendary', '橙装', '#fb923c'],
                    ['mythic', '红装', '#ff4d73'],
                    ['set', '套装', '#3dff88'],
                  ] as [Rarity, string, string][]
                )
                  .map(
                    ([rar, lbl, col]) => `
                    <button class="filter-pill ${autoR[rar] ? 'active' : ''}" data-autosell-rar="${rar}" style="color:${col};padding:3px 7px;">
                      ${autoR[rar] ? '☑' : '☐'} ${lbl}
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div class="bag-section-head">
              <div style="font-size:12px;font-weight:800;color:#f5d693;">
                装备背包 (${hero.backpack.length} / ${hero.maxBackpack} 格)
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button class="hud-btn" id="sell-all">出售全部未保护装备</button>
                <button class="hud-btn" id="btn-sell-magic" style="padding:3px 6px;" title="一键出售白装与蓝装">💰 卖白/蓝</button>
                <button class="hud-btn" id="btn-sell-rare" style="padding:3px 6px;color:#fde047;" title="一键出售稀有黄装">💰 卖黄装</button>
                <button class="hud-btn" id="btn-sell-leg" style="padding:3px 6px;color:#fb923c;" title="一键出售传奇橙装">💰 卖橙装</button>
                <button class="hud-btn" id="btn-sell-mythic" style="padding:3px 6px;color:#ff5c7a;" title="一键出售红装(受上方远古/太古保护规则保护)">💰 卖红装</button>
                <button class="hud-btn" id="btn-sell-set" style="padding:3px 6px;color:#3dff88;" title="一键出售绿色套装(受上方远古/太古保护规则保护)">💰 卖套装</button>
              </div>
            </div>
            </details><div class="slot-filter-bar" id="inv-filter-bar"></div>
            <div class="bag-grid" id="inv-bag-grid" style="max-height:330px;overflow-y:auto;padding-right:3px;"></div>
          </div>
        </div>
      </div>
    `;

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());

    // Mount high-detail looping Google Flow dark-fantasy hero portrait video
    const heroMount = card.querySelector('#inv-hero-3d-mount');
    if (heroMount) {
      const showcase = document.createElement('div');
      showcase.className = 'hero-3d-showcase hero-video-showcase';
      const video = document.createElement('video');
      video.className = 'hero-portrait-video';
      video.src = `/art/hero-${hero.classId}.mp4`;
      video.poster = `/art/${hero.classId}.webp`;
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      const caption = document.createElement('div');
      caption.className = 'hero-3d-caption';
      caption.innerHTML = `<strong>${cDef.name}</strong><small>${cDef.title}</small>`;
      showcase.append(video, caption);
      heroMount.appendChild(showcase);
      video.play().catch(() => {});
    }

    // Stackable Shelf Interactions
    card.querySelector('#stack-ore-cell')?.addEventListener('click', () => {
      if (this.world.mode !== 'camp') {
        this.showToast(`当前堆叠拥有 💎 强化石 ×${this.world.save.ore}，返回营地找铁匠海德格即可强化装备！`);
        return;
      }
      this.openModal('blacksmith');
    });

    const handleExpandBag = (all: boolean) => {
      if (this.world.save.expansionVouchers <= 0) {
        this.showToast('缺少【📜 背包扩张券】！击败秘境或圣殿关底 BOSS 即可必掉扩张券！', 'warn');
        return;
      }
      const useCount = all ? this.world.save.expansionVouchers : 1;
      this.world.save.expansionVouchers -= useCount;
      hero.maxBackpack += BAG_SLOTS_PER_VOUCHER * useCount;
      this.world.sound.playLevelUp();
      this.showToast(
        `🎉 消耗 ${useCount} 张扩张券，角色背包已永久扩大至 ${hero.maxBackpack} 格（无上限）！`,
        'legendary'
      );
      this.onStateChanged();
    };
    card.querySelector('#stack-voucher-cell')?.addEventListener('click', (event) => handleExpandBag((event as MouseEvent).shiftKey));
    card.querySelector('#btn-expand-bag')?.addEventListener('click', (event) => handleExpandBag((event as MouseEvent).shiftKey));

    card.querySelector('#btn-expand-all')?.addEventListener('click', () => handleExpandBag(true));

    // Auto-Sell Rarity Checkboxes & Quality Safeguard Cycle
    card.querySelectorAll('[data-autosell-rar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rar = (btn as HTMLElement).dataset.autosellRar as Rarity;
        if (!settings.autoSellRarities) settings.autoSellRarities = {};
        settings.autoSellRarities[rar] = !settings.autoSellRarities[rar];
        this.world.sound.playCoin();
        this.onStateChanged();
      });
    });

    const keepAncient=card.querySelector<HTMLInputElement>('#keep-ancient')!;
    const keepPrimal=card.querySelector<HTMLInputElement>('#keep-primal')!;
    const keepRainbow=card.querySelector<HTMLInputElement>('#keep-rainbow')!;
    for(const checkbox of [keepAncient,keepPrimal])checkbox.onchange=()=>{
      const choice:AutoSellKeepQuality = keepAncient.checked ? (keepPrimal.checked?'ancient_plus':'ancient_only')
        : keepPrimal.checked?'primal_only':'none';
      settings.autoSellKeepQuality=choice;
      persistSaveData(this.world.save);
    };
    keepRainbow.onchange = () => {
      settings.keepRainbow = keepRainbow.checked;
      persistSaveData(this.world.save);
    };

    // Populate 6 Equipped Paperdoll Slots
    const eqGrid = card.querySelector('#inv-equipped-grid')!;
    const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'amulet'];
    for (const sl of slots) {
      const itm = hero.equipped[sl];
      const cell = document.createElement('div');
      cell.className = `equip-slot-cell ${itm && itm.uid === inspectedItem?.uid ? 'selected' : ''}`;
      if (itm) {
        const meta = RARITY_META[itm.rarity];
        const toneAttr = itm.classRestriction ? `data-tone="${itm.classRestriction}"` : '';
        cell.style.borderColor = meta.color;
        cell.innerHTML = `
          <div class="paperdoll-art-thumb illustrated-item rarity-${itm.rarity}" data-art="${sl}" ${toneAttr}></div>
          <div style="overflow:hidden">
            <div style="font-size:11px;font-weight:800;color:${meta.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${itm.name}${itm.upgradeLevel > 0 ? ` +${itm.upgradeLevel}` : ''}
            </div>
            <div style="font-size:9.5px;color:#94a3b8">${SLOT_LABELS[sl]} · 强度 ${itm.itemPower}</div>
          </div>
        `;
        cell.addEventListener('click', () => {
          this.selectedInvItemUid = this.selectedInvItemUid === itm.uid ? null : itm.uid;
          this.renderModal();
        });
      } else {
        cell.innerHTML = `
          <div style="font-size:15px;opacity:0.3">${DEFAULT_SLOT_ICONS[sl]}</div>
          <div style="font-size:10.5px;color:#64748b">${SLOT_LABELS[sl]}<br/>空槽位</div>
        `;
        cell.addEventListener('click', () => {
          this.invSlotFilter = sl;
          this.renderModal();
        });
      }
      eqGrid.appendChild(cell);
    }

    // Populate Column 2: Side-by-Side Dual Item Comparison!
    const compareZone = card.querySelector('#inv-compare-zone') as HTMLElement;
    compareZone.classList.toggle('empty-comparison', !inspectedItem);
    if (!inspectedItem) {
      compareZone.innerHTML = `
        <div class="compare-card" style="justify-content:center;align-items:center;text-align:center;color:#94a3b8;min-height:200px;">
          <div style="font-size:28px;opacity:0.4;margin-bottom:8px;">⚖️</div>
          选择装备查看对比<br/>
          <span style="font-size:11px;color:#64748b;">（再次点击同一件物品或点「✕ 取消对比」即可取消选择）</span>
        </div>
      `;
    } else if (inspectedIsEquipped) {
      const meta = RARITY_META[inspectedItem.rarity];
      compareZone.innerHTML = `
        <div class="compare-card" style="border-color:${meta.color}">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;"><span class="compare-tag-pill tag-equipped">✓ 当前正穿戴于【${SLOT_LABELS[inspectedItem.slot]}】</span><button class="hud-btn btn-cancel-compare" style="padding:3px 8px;font-size:11px;">✕ 取消对比</button></div>
            ${this.renderSingleItemDetailHtml(inspectedItem)}
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="hud-btn" id="btn-insp-unequip" style="flex:1;padding:8px;">⬇️ 卸下至背包</button>
            ${
              this.world.mode === 'camp'
                ? `<button class="hud-btn" id="btn-insp-goto-forge" style="flex:1;padding:8px;border-color:#f5b942;color:#ffe399;">
                    ${hero.level >= MAX_HERO_LEVEL ? '🔥 前往神圣熔铸' : '⚒️ 前往铁匠强化'}
                  </button>`
                : ''
            }
          </div>
        </div>
      `;
      const target = inspectedItem;
      compareZone.querySelector('#btn-insp-unequip')?.addEventListener('click', () => {
        if (hero.backpack.length >= hero.maxBackpack) {
          this.showToast('背包已满，无法卸下装备！', 'warn');
          return;
        }
        delete hero.equipped[target.slot];
        hero.backpack.push(target);
        this.world.recomputeStats(false);
        this.world.rebuildHeroMesh();
        this.onStateChanged();
      });
      compareZone.querySelector('#btn-insp-goto-forge')?.addEventListener('click', () => {
        if (hero.level >= MAX_HERO_LEVEL) {
          this.selectedReforgeItemUid = target.uid;
          this.openModal('reforge');
        } else {
          this.selectedSmithItemUid = target.uid;
          this.openModal('blacksmith');
        }
      });
    } else {
      // Selected a Backpack Item -> Side-by-Side Dual Cards: Selected Item (Left) vs Equipped Item in Same Slot (Right)!
      const equippedSameSlot = hero.equipped[inspectedItem.slot];
      const selMeta = RARITY_META[inspectedItem.rarity];
      const eqMeta = equippedSameSlot ? RARITY_META[equippedSameSlot.rarity] : null;
      const check = canHeroEquip(hero, inspectedItem);
      const impact = check.ok ? this.renderEquipmentImpact(inspectedItem, equippedSameSlot) : '';

      compareZone.innerHTML = `
        ${impact}
        <div style="display:flex;justify-content:flex-end;margin-bottom:6px;"><button class="hud-btn btn-cancel-compare" style="padding:3px 10px;font-size:11px;">✕ 取消对比，返回选择背包装备</button></div>
        <div class="dual-compare-grid">
          <!-- Left Sub-Card: Selected Backpack Item -->
          <div class="compare-card" style="border-color:${selMeta.color}">
            <div>
              <span class="compare-tag-pill tag-selected">👉 选中待换装备 (${SLOT_LABELS[inspectedItem.slot]})</span>
              ${this.renderSingleItemDetailHtml(inspectedItem, equippedSameSlot)}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px;">
              <button class="equip-action-btn" id="btn-insp-equip" ${!check.ok ? 'disabled' : ''}>
                ${check.ok ? `⚔️ 立即替换穿戴` : `🔒 ${check.reason}`}
              </button>
              <div style="display:flex;gap:5px;">
                <button class="hud-btn" id="btn-insp-lock" style="flex:1;padding:6px;">
                  ${inspectedItem.locked ? '🔒 已锁定保护' : '🔓 锁定防卖'}
                </button>
                <button class="hud-btn" id="btn-insp-salvage" style="flex:1.4;text-align:center;padding:6px;">
                  💰 出售 (+💰${inspectedItem.sellValue} +💎${inspectedItem.salvageOre}${saleGem(inspectedItem) ? " · 秘血宝石 +1" : ""})
                </button>
              </div>
            </div>
          </div>

          <!-- Right Sub-Card: Currently Equipped Item in that exact slot! -->
          <div class="compare-card" style="border-color:${eqMeta ? eqMeta.color : '#334155'}">
            ${
              equippedSameSlot
                ? `
                  <div>
                    <span class="compare-tag-pill tag-equipped">🛡️ 当前已穿戴 (${SLOT_LABELS[inspectedItem.slot]})</span>
                    ${this.renderSingleItemDetailHtml(equippedSameSlot)}
                  </div>
                  <div style="font-size:10.5px;color:#94a3b8;margin-top:10px;text-align:center;">
                    穿戴左侧装备后，此装备将自动退回背包
                  </div>
                `
                : `
                  <div style="margin:auto 0;text-align:center;color:#64748b;">
                    <div style="font-size:28px;opacity:0.35;margin-bottom:6px;">${DEFAULT_SLOT_ICONS[inspectedItem.slot]}</div>
                    <div style="font-weight:800;color:#94a3b8;">当前【${SLOT_LABELS[inspectedItem.slot]}】未穿戴装备</div>
                    <div style="font-size:11px;margin-top:4px;">穿戴左侧战利品将直接净增全部属性！</div>
                  </div>
                `
            }
          </div>
        </div>
      `;

      const targetItem = inspectedItem;
      compareZone.querySelector('#btn-insp-equip')?.addEventListener('click', () => {
        this.equipFromBackpack(targetItem.uid);
      });
      compareZone.querySelector('#btn-insp-lock')?.addEventListener('click', () => {
        targetItem.locked = !targetItem.locked;
        this.world.sound.playCoin();
        this.onStateChanged();
      });
      compareZone.querySelector('#btn-insp-salvage')?.addEventListener('click', () => {
        if (targetItem.locked) {
          this.showToast('该装备已锁定保护，请先解锁再出售！', 'warn');
          return;
        }
        const idx = hero.backpack.findIndex((b) => b.uid === targetItem.uid);
        if (idx >= 0) {
          this.selectedInvItemUid = null;
          this.salvageBackpackItem(idx);
        }
      });
    }

    compareZone.querySelectorAll('.btn-cancel-compare').forEach((b) =>
      b.addEventListener('click', () => {
        this.selectedInvItemUid = null;
        this.renderModal();
      })
    );

    // Slot Filter Bar
    const filterBar = card.querySelector('#inv-filter-bar')!;
    const filterTabs: { key: EquipSlot | 'all'; label: string }[] = [
      { key: 'all', label: `全部 (${hero.backpack.length})` },
      { key: 'weapon', label: '武器' },
      { key: 'armor', label: '胸甲' },
      { key: 'helm', label: '头盔' },
      { key: 'gloves', label: '护手' },
      { key: 'boots', label: '战靴' },
      { key: 'amulet', label: '护符' },
    ];
    for (const tab of filterTabs) {
      const btn = document.createElement('button');
      btn.className = `filter-pill ${this.invSlotFilter === tab.key ? 'active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.invSlotFilter = tab.key;
        this.selectedInvItemUid = null;
        this.renderModal();
      });
      filterBar.appendChild(btn);
    }

    // Virtualize empty cells when maxBackpack is expanded huge (e.g. 200+ slots) so DOM stays instant!
    const bagGrid = card.querySelector('#inv-bag-grid')!;
    const slotCount =
      this.invSlotFilter === 'all'
        ? Math.min(hero.maxBackpack, Math.max(24, filteredBag.length + 12))
        : Math.max(12, filteredBag.length);
    for (let i = 0; i < slotCount; i++) {
      const itm = filteredBag[i];
      const cell = this.createBagItemCell(itm);
      if (itm) {
        if (itm.uid === inspectedItem?.uid) {
          cell.classList.add('selected');
        }
        cell.addEventListener('click', () => {
          itm.isNew = false;
          // Click again on the selected item to cancel comparison
          this.selectedInvItemUid = this.selectedInvItemUid === itm.uid ? null : itm.uid;
          this.onStateChanged();
        });
        cell.addEventListener('dblclick', () => {
          this.equipFromBackpack(itm.uid);
        });
        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          const realIdx = hero.backpack.findIndex((b) => b.uid === itm.uid);
          if (realIdx >= 0) {
            if (this.selectedInvItemUid === itm.uid) this.selectedInvItemUid = null;
            this.salvageBackpackItem(realIdx);
          }
        });
      }
      bagGrid.appendChild(cell);
    }

    card.querySelector('#sell-all')?.addEventListener('click',()=>this.batchSalvage(['common','magic','rare','legendary','mythic','set','rainbow']));
    card.querySelector('#btn-sell-magic')?.addEventListener('click', () => {
      this.batchSalvage(['common', 'magic']);
    });
    card.querySelector('#btn-sell-rare')?.addEventListener('click', () => {
      this.batchSalvage(['rare']);
    });
    card.querySelector('#btn-sell-leg')?.addEventListener('click', () => {
      this.batchSalvage(['legendary']);
    });
    card.querySelector('#btn-sell-mythic')?.addEventListener('click', () => {
      this.batchSalvage(['mythic']);
    });
    card.querySelector('#btn-sell-set')?.addEventListener('click', () => {
      this.batchSalvage(['set']);
    });

    return card;
  }

  /**
   * Class-Specific 3-Tier Talent Tree Modal (1 Talent Point per Hero Level up to Lv.50!)
   */
  private buildArchiveCamp():HTMLElement {
    const world=this.world,hero=world.hero;
    const card=document.createElement('div');
    card.className='modal-card archive-workshop';
    card.innerHTML='<div class="modal-header"><div class="modal-title">魂龛与秘闻</div><button class="close-btn">关闭</button></div><div class="modal-body workshop-grid"></div>';
    card.querySelector('button')!.onclick=()=>this.closeModal();
    const body=card.querySelector('.modal-body')!;
    const update=()=>{world.recomputeStats();world.rebuildHeroMesh();this.onStateChanged();};
    function section(title:string, copy:string) {
      const panel=document.createElement('section');panel.className='talent-tier-block';
      const h=document.createElement('h3'), p=document.createElement('p');
      h.textContent=title;p.textContent=copy;panel.append(h,p);body.append(panel);return panel;
    }
    function button(container:HTMLElement,label:string,fn:()=>void,disabled=false) {
      const b=document.createElement('button');b.className='hud-btn';b.textContent=label;b.disabled=disabled;b.onclick=fn;container.append(b);
    }
    const wing=hero.wing;
    const draw=section('秘闻抽卡 · '+(hero.archiveTickets ?? 0)+' 券','秘闻第 3、6、9、10 层各掉 1 张。80% 铭文、20% 翅膀。重复翅膀强化当前武器。');
    if(wing){const image=document.createElement('span');image.className='wing-slot';image.textContent=wing.kind===1?'烬羽':'暮星';draw.append(image);}
    button(draw,'抽取一次',()=>{
      if((hero.archiveTickets ?? 0)<1)return;
      hero.archiveTickets=(hero.archiveTickets ?? 0)-1;
      if(Math.random()<0.2){
        if(!hero.wing){hero.wing={kind:Math.random()<0.5?0:1};this.showToast('获得并穿戴：秘闻之翼','legendary');}
        else {
          const weapon=hero.equipped.weapon;
          if(weapon){weapon.baseAtk=Math.max(1,Math.round(weapon.baseAtk*1.025));weapon.itemPower=Math.round(weapon.itemPower*1.025);this.showToast('重复翅膀转化 · 武器攻击 +2.5%');}
          else {world.save.ascensionStones=(world.save.ascensionStones ?? 0)+1;this.showToast('重复翅膀转化为升华石');}
        }
      } else {
        const index=Math.floor(Math.random()*INSCRIPTIONS.length);
        const levels=hero.inscriptions ??= [0,0,0,0,0,0];levels[index]=(levels[index] ?? 0)+1;
        this.showToast('获得铭文 · '+INSCRIPTIONS[index].name+' Lv.'+levels[index]);
      }
      update();
    },!(hero.archiveTickets ?? 0));
    const seal=section('海克斯铭刻 · '+(hero.archiveCores ?? 0)+' 核心','通关第 10 层获得核心和本趟所选的绑定资格。每件穿戴装备保留一个效果，重新绑定会替换旧效果，翅膀占第七槽。');
    const choices=(hero.archiveDiscovered ?? []).filter(isArchiveRune);
    const runeSelect=document.createElement('select'), itemSelect=document.createElement('select');
    for(const id of choices)runeSelect.add(new Option(RUNE_DEFS[id].name,id));
    const worn=Object.values(hero.equipped).filter((item):item is Item=>Boolean(item));
    for(const [index,item] of worn.entries())itemSelect.add(new Option(item.name+(item.archiveSeal?' · '+RUNE_DEFS[item.archiveSeal].name:''),String(index)));
    if(wing)itemSelect.add(new Option('翅膀'+(wing.archiveSeal?' · '+RUNE_DEFS[wing.archiveSeal].name:''),'wing'));
    seal.append(runeSelect,itemSelect);
    button(seal,'消耗 1 核心绑定',()=>{
      const id=runeSelect.value as RuneId, item=itemSelect.value==='wing'?hero.wing:worn[Number(itemSelect.value)];
      if(!item||!choices.includes(id)||item.archiveSeal===id||(hero.archiveCores ?? 0)<1)return;
      hero.archiveCores=(hero.archiveCores ?? 0)-1;item.archiveSeal=id;update();
    },!choices.length||(!worn.length&&!wing)||!(hero.archiveCores ?? 0));

    const shrine=section('魂龛','可供奉远古与太古各一套。每套需同套装、同品质、六个不同部位。供奉的装备参与属性和套装判定。');
    const stored=hero.shrine ??= [];
    for(const [index,group] of stored.entries()){
      button(shrine,'取回 '+(group[0]?.qualityTier==='primal'?'太古':'远古')+' · '+(group[0]?.setId?SET_DEFS[group[0].setId].name:''),()=>{
        if(hero.backpack.length+group.length>hero.maxBackpack){this.showToast('背包空间不足','warn');return;}
        stored.splice(index,1);hero.backpack.push(...group);update();
      });
    }
    const groups=new Map<string,Item[]>();
    for(const item of hero.backpack){
      if(!item.setId||!canHeroEquip(hero,item).ok||!['ancient','primal'].includes(item.qualityTier ?? ''))continue;
      if(stored.some(group=>group[0]?.qualityTier===item.qualityTier))continue;
      const key=item.setId+'/'+item.qualityTier;
      const group=groups.get(key) ?? [];
      if(!group.some(other=>other.slot===item.slot))group.push(item);
      groups.set(key,group);
    }
    for(const group of groups.values()){
      if(group.length!==6)continue;
      const set=SET_DEFS[group[0].setId!];
      button(shrine,'供奉 '+(group[0].qualityTier==='primal'?'太古':'远古')+' · '+set.name,()=>{
        if(stored.length>=2||stored.some(set=>set[0]?.qualityTier===group[0].qualityTier))return;
        const ids=new Set(group.map(item=>item.uid));hero.backpack=hero.backpack.filter(item=>!ids.has(item.uid));
        stored.push(group);update();
      });
    }
    return card;
  }

  private buildShopModal(): HTMLElement {
    const save = this.world.save;
    const bonus = getCardBonuses(save);
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header"><div class="modal-title">营地补给 · ${gameNumber(save.diamonds ?? 0)} 钻石</div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button></div>
      <div class="modal-body workshop-grid">
        <section class="talent-tier-block"><h3>庇护所补给</h3><p>离线收益、经验 +50%、稀有货币 +50%。每日领取强化石、宠物晶石和升华石。</p>
          <p>剩余 ${remainingDays(save.monthlyCardExpireAt)} 天</p>
          <button class="hud-btn" id="btn-buy-monthly">延长 30 天 · ${MONTHLY_CARD_COST} 钻石</button>
          <button class="hud-btn" id="btn-claim-mbox" ${bonus.canClaimMonthlyBox ? '' : 'disabled'}>领取补给</button>
        </section>
        <section class="talent-tier-block"><h3>高级补给</h3><p>更高离线收益、经验 +100%、稀有货币 +120%。可与庇护所补给叠加。</p>
          <p>剩余 ${remainingDays(save.premiumCardExpireAt)} 天</p>
          <button class="hud-btn" id="btn-buy-premium">延长 30 天 · ${PREMIUM_CARD_COST} 钻石</button>
          <button class="hud-btn" id="btn-claim-pbox" ${bonus.canClaimPremiumBox ? '' : 'disabled'}>领取高级补给</button>
        </section>
        <section class="talent-tier-block"><h3>铸造材料礼袋</h3><p>强化石 200、宠物晶石 25、秘血宝石 10、升华石 10、铭尘 5、扩张券 5。</p>
          <button class="hud-btn" id="btn-shop-bundle">兑换 · 200 钻石</button>
        </section>
      </div>`;
    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    const buy = (premium: boolean) => {
      if (!(premium ? buyPremiumCard(save) : buyMonthlyCard(save))) {
        this.showToast('钻石不足', 'warn');
        return;
      }
      persistSaveData(save);
      this.onStateChanged();
    };
    card.querySelector('#btn-buy-monthly')?.addEventListener('click', () => buy(false));
    card.querySelector('#btn-buy-premium')?.addEventListener('click', () => buy(true));
    card.querySelector('#btn-claim-mbox')?.addEventListener('click', () => this.world.claimSupplyBox(false));
    card.querySelector('#btn-claim-pbox')?.addEventListener('click', () => this.world.claimSupplyBox(true));
    card.querySelector('#btn-shop-bundle')?.addEventListener('click', () => {
      if ((save.diamonds ?? 0) < 200) {
        this.showToast('钻石不足', 'warn');
        return;
      }
      save.diamonds = (save.diamonds ?? 0) - 200;
      save.ore += 200;
      save.petCrystals = (save.petCrystals ?? 0) + 25;
      save.bloodGems = (save.bloodGems ?? 0) + 10;
      save.ascensionStones = (save.ascensionStones ?? 0) + 10;
      save.inscriptionDust = (save.inscriptionDust ?? 0) + 5;
      save.expansionVouchers += 5;
      persistSaveData(save);
      this.showToast('已兑换铸造材料礼袋');
      this.onStateChanged();
    });
    return card;
  }

  private buildPetsModal(): HTMLElement {
    const { hero, save } = this.world;
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.style.maxWidth = '780px';
    card.innerHTML =
      '<div class="modal-header"><div class="modal-title">🐾 驯灵师 · 灵宠契约与协同作战</div><button class="close-btn">关闭 [ESC]</button></div>' +
      '<div class="modal-body"><p style="color:#cbd5e1;margin:0 0 6px;">50 级后，铁血讨伐最终首领必掉宠物晶石，另有 35% 概率掉落灵宠契约。出战灵宠拥有<b>独立跟随走位与专属协同技能</b>！</p>' +
      '<p style="color:#ffd166;font-weight:800;margin:0 0 10px;">💎 宠物晶石：' +
      (save.petCrystals ?? 0) +
      '</p></div>';
    card.querySelector('button')!.onclick = () => this.closeModal();
    const body = card.querySelector('.modal-body')!;
    for (const id of Object.keys(PETS) as PetId[]) {
      const pet = PETS[id];
      const level = hero.pets?.[id] ?? 0;
      const cost = petCost(level);
      const row = document.createElement('section');
      row.className = 'talent-tier-block pet-entry';
      row.innerHTML =
        '<img class="pet-portrait" src="/art/' +
        id +
        '.webp" alt="">' +
        '<div><b>[' +
        pet.rarity +
        '] ' +
        pet.name +
        (level ? ` · Lv.${level}` : ' · 未获得契约') +
        '</b>' +
        '<p style="margin:3px 0;color:#93c5fd;font-size:12px;">⚔️ 被动加成：每级总攻击 +' +
        (100 * pet.bonus).toFixed(1) +
        '%' +
        (level ? `（当前 +${(100 * pet.bonus * level).toFixed(1)}%）` : '') +
        '</p>' +
        '<p style="margin:2px 0 0;color:#cbd5e1;font-size:11.5px;">✨ <b>【' +
        pet.skillName +
        '】</b>：' +
        pet.skillDesc +
        '</p></div>';
      const btnWrap = document.createElement('div');
      btnWrap.style.display = 'flex';
      btnWrap.style.gap = '6px';
      btnWrap.style.alignItems = 'center';
      const activate = document.createElement('button');
      activate.className = 'hud-btn';
      activate.textContent = hero.activePet === id ? '✓ 跟随出战中' : '激活跟随';
      activate.disabled = !level || hero.level < 50 || hero.activePet === id;
      activate.onclick = () => {
        hero.activePet = id;
        this.world.syncCompanionPet(true);
        this.world.recomputeStats();
        this.onStateChanged();
      };
      const upgrade = document.createElement('button');
      upgrade.className = 'hud-btn';
      upgrade.textContent = '升级 · ' + cost + ' 晶石';
      upgrade.disabled = !level || hero.level < 50 || (save.petCrystals ?? 0) < cost;
      upgrade.onclick = () => {
        if (!hero.pets?.[id] || (save.petCrystals ?? 0) < cost) return;
        save.petCrystals = (save.petCrystals ?? 0) - cost;
        hero.pets[id] = level + 1;
        this.world.recomputeStats();
        this.onStateChanged();
      };
      btnWrap.append(activate, upgrade);
      row.append(btnWrap);
      body.appendChild(row);
    }
    return card;
  }

  private buildTalentsModal(): HTMLElement {
    const hero = this.world.hero;
    const cDef = CLASS_DEFS[hero.classId];
    const nodes = TALENT_TREES[hero.classId];
    const spent = spentTalentPoints(hero);
    const avail = availableTalentPoints(hero);
    const totalRanks = nodes.reduce((s, n) => s + n.maxRank, 0);
    const activeBlessings = Object.entries(this.world.activeRunes).filter(([id, stacks]) => (stacks ?? 0) > 0 && RUNE_DEFS[id as RuneId]);

    const card = document.createElement('div');
    card.className = 'modal-card';
    card.style.width = 'min(1180px, 96vw)';

    const renderBranch = (branch: TalentBranchId) => {
      const meta = BRANCH_META[hero.classId][branch];
      const bSpent = spentInBranch(hero, branch);
      const bNodes = nodes.filter((n) => n.branch === branch);
      const bMax = bNodes.reduce((s, n) => s + n.maxRank, 0);
      return `
        <section class="talent-branch-col" style="--branch-accent:${meta.color};">
          <div class="talent-branch-head">
            <div>
              <div class="talent-branch-title" style="color:${meta.color};">${meta.name}</div>
              <div class="talent-branch-hint">${meta.setHint}</div>
            </div>
            <span class="talent-branch-pts">${bSpent} / ${bMax}</span>
          </div>
          <div class="talent-branch-nodes">
            ${bNodes
              .map((n) => {
                const curRank = hero.talents[n.id] ?? 0;
                const isMax = curRank >= n.maxRank;
                const unlocked = bSpent >= n.reqPointsSpent;
                const cls = `${isMax ? 'maxed' : curRank > 0 ? 'invested' : ''} ${unlocked ? '' : 'branch-node-locked'} ${n.tier === 3 ? 'capstone-node' : ''}`;
                const previewRank = Math.max(1, curRank);
                const tierTag =
                  n.tier === 1 ? '基石' : n.tier === 2 ? `专精 · 本系需${n.reqPointsSpent}点` : `终极核心 · 本系需${n.reqPointsSpent}点`;
                return `
                  <div class="talent-node-card ${cls}" style="--rank:${(100 * curRank) / n.maxRank}%" data-talent-id="${n.id}">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">
                      <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                        <span style="font-size:19px">${n.icon}</span>
                        <div style="min-width:0;">
                          <div style="font-size:12.5px;font-weight:900;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${n.name}</div>
                          <div style="font-size:9.5px;color:${unlocked ? meta.color : '#f87171'};">${unlocked ? tierTag : `🔒 需本系投入 ${n.reqPointsSpent} 点 (${bSpent}/${n.reqPointsSpent})`}</div>
                        </div>
                      </div>
                      <span style="font-size:11px;font-weight:900;padding:1px 6px;border-radius:10px;background:rgba(0,0,0,0.55);color:${isMax ? '#2eff7a' : '#ffd166'};flex-shrink:0;">
                        ${curRank}/${n.maxRank}
                      </span>
                    </div>
                    <div style="font-size:11px;color:#cbd5e1;line-height:1.4;">
                      ${n.desc(previewRank)}
                    </div>
                    ${
                      curRank > 0 && !isMax
                        ? `<div style="font-size:10px;color:#86efac;margin-top:3px;">下一级: ${n.desc(curRank + 1)}</div>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>
      `;
    };

    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">
          🌟 ${cDef.name}三系流派天赋树 (Lv.${hero.level}/${MAX_HERO_LEVEL}) · 总节点上限 ${totalRanks} 点，需取舍专精
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:#ffd166;">
            可用: ${avail} 点 <span style="color:#94a3b8;font-weight:400;">(已投 ${spent})</span>
          </span>
          <button class="hud-btn" id="btn-reset-talents" style="padding:5px 10px;">🔄 免费重置</button>
          <button class="close-btn" id="modal-close">关闭 [ESC]</button>
        </div>
      </div>
      <div class="modal-body">
        ${hero.level >= 50 ? `<section class="talent-tier-block"><b>巅峰 ${hero.masteryLevel ?? 0} · 可分配 ${availableMastery(hero)} 点</b><p>每升一级巅峰获得 1 点。幸运提高远古与太古的出现概率。</p><label>本次投入 <input id="mastery-amount" type="number" min="1" max="${Math.max(1, availableMastery(hero))}" value="1" step="1"></label> ${(Object.keys(MASTERY) as MasteryStat[]).map((key) => `<button class="hud-btn" data-mastery="${key}" ${availableMastery(hero) <= 0 ? 'disabled' : ''}>${MASTERY[key]}（${hero.mastery?.[key] ?? 0}）</button>`).join('')}</section>` : ''}
        <section class="talent-tier-block">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <b>铭文 · 铭尘 ${this.world.save.inscriptionDust ?? 0}</b>
              <span style="font-size:11px;color:#94a3b8;margin-left:8px;">秘闻抽卡券可在营地「魂龛与秘闻」使用</span>
            </div>
            <button id="draw-inscription" class="hud-btn" ${!(this.world.save.inscriptionDust ?? 0) ? 'disabled' : ''}>抽取铭文</button>
          </div>
          <div class="talent-nodes-row" style="margin-top:6px;">${INSCRIPTIONS.map((item, i) => `<button class="hud-btn" data-inscription="${i}" ${hero.inscriptions?.[i] ? '' : 'disabled'}>${item.name} · ${item.desc} · Lv.${hero.inscriptions?.[i] ?? 0} ${hero.inscriptions?.[i] ? (hero.activeInscriptions?.[i] === false ? '停用' : '生效') : ''}</button>`).join('')}</div>
        </section>
        <section class="specialization">
          <div><h3>职业派系 · ${SPECIALIZATIONS[hero.classId].name}</h3><p>${SPECIALIZATIONS[hero.classId].desc}</p></div>
          <button id="switch-specialization" class="hud-btn" ${this.world.mode === 'camp' && hero.level >= 12 ? '' : 'disabled'}>${hero.specialization ? '切回经典技能' : '切换派系'} · 营地 Lv.12</button>
        </section>

        <div style="font-size:11.5px;color:#c9b998;margin:4px 0 8px;">
          💡 满级共 <b>50 点</b> 天赋，三系合计 <b>${totalRanks} 级</b> 无法全部点满！每系投入 <b>8 点</b> 解锁专精，<b>18 点</b> 解锁终极核心（全职业唯一核心互斥，按住 <b>Shift</b> 点击可一次 +5 点）。
        </div>
        <div class="talent-branches-grid">
          ${renderBranch('a')}
          ${renderBranch('b')}
          ${renderBranch('c')}
        </div>

        <!-- Dedicated Auto-Hextech Preference & Silent Auto-Reroll Panel (works in Camp & Dungeon!) -->
        <section class="talent-tier-block" id="auto-hex-panel" style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div>
              <b style="color:#7dd3fc;">经典赐福 · 自动选择偏好</b>
              <div style="font-size:11px;color:#94a3b8;">未刷到偏好时自动花 10 钻石刷新；已满层的海克斯自动禁用不可勾选。</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <label style="font-size:11.5px;color:#e2e8f0;display:flex;align-items:center;gap:4px;">
                单次最多刷新
                <input id="auto-hex-max" type="number" min="0" max="200" step="1" value="${this.world.save.settings.autoHexMaxRerolls ?? 30}" style="width:58px;background:#0d1018;color:#ffd166;border:1px solid #8a6d42;padding:2px 5px;border-radius:3px;">
                次
              </label>
              <button class="hud-btn" id="btn-auto-hex-toggle" style="border-color:${this.world.save.settings.autoHexEnabled ? '#2eff7a' : '#7c6544'};color:${this.world.save.settings.autoHexEnabled ? '#4ade80' : '#e2e8f0'};">
                ${this.world.save.settings.autoHexEnabled ? '✦ 静默自动: 开启' : '⚙ 静默自动: 关闭'}
              </button>
              <button class="hud-btn" id="btn-auto-hex-prism" style="padding:4px 8px;font-size:11px;">全选棱彩</button>
              <button class="hud-btn" id="btn-auto-hex-clear" style="padding:4px 8px;font-size:11px;">清空偏好</button>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:190px;overflow-y:auto;padding-right:4px;">
            ${ordinaryRunePool(true)
              .map((rd) => {
                const cur = this.world.activeRunes[rd.id] ?? 0;
                const maxed = cur >= rd.maxStacks;
                const selected = !maxed && (this.world.save.settings.autoHexPrefs ?? []).includes(rd.id);
                const tCol = rd.tier === 'ancient' ? '#f0abfc' : rd.tier === 'epic' ? '#fde047' : '#93c5fd';
                const auraTag = isAuraRune(rd.id) ? ' [光环]' : '';
                return `<button type="button" class="hud-btn" data-pref-hex="${rd.id}" ${maxed ? 'disabled' : ''} style="padding:4px 8px;font-size:11px;opacity:${maxed ? 0.4 : 1};border-color:${selected ? '#2eff7a' : isAuraRune(rd.id) ? '#fbbf24' : maxed ? '#334155' : 'rgba(182,142,84,0.38)'};background:${selected ? 'rgba(22,78,52,0.75)' : 'rgba(18,20,28,0.88)'};color:${maxed ? '#64748b' : tCol};" title="${isAuraRune(rd.id) ? '【全队光环】同时增益主人、星灵仆从与宠物！\n' : ''}${rd.descPerStack(Math.min(rd.maxStacks, cur + 1))}">
                  ${selected ? '✓ ' : ''}${rd.icon} ${rd.name.split(' · ')[0]}${auraTag} (${cur}/${rd.maxStacks})${maxed ? ' [满]' : ''}
                </button>`;
              })
              .join('')}
          </div>
        </section>

        <!-- Permanent Out-of-Tower Blessings Showcase -->
        <div class="talent-tier-block" style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:13.5px;font-weight:900;color:#3dff88;">
              当前生效的赐福与海克斯 · ${activeBlessings.length} 种
            </span>
            <span style="font-size:11.5px;color:#94a3b8;">经典赐福常驻 · 秘闻选牌在本趟生效 · 铭刻随装备生效</span>
          </div>
          <div class="talent-nodes-row" style="margin-top:8px;">
            ${
              activeBlessings.length
                ? (activeBlessings as [RuneId, number][])
                    .map(([rid, stacks]) => {
                      const rd = RUNE_DEFS[rid];
                      return `
                        <div class="talent-node-card invested" style="cursor:default;">
                          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                            <span><b>${rd.icon} ${rd.name}</b> <span style="color:#94a3b8">[${rd.category}]</span>${isAuraRune(rd.id) ? ' <span style="color:#fbbf24;font-weight:900;">[光环·全队]</span>' : ''}</span>
                            <span style="color:#3dff88;font-weight:900;">×${stacks}</span>
                          </div>
                          <div style="font-size:11.5px;color:#cbd5e1;">${rd.descPerStack(stacks)}</div>
                        </div>
                      `;
                    })
                    .join('')
                : `<div style="color:#94a3b8;padding:8px 0;">当前没有生效的赐福与海克斯。</div>`
            }
          </div>
        </div>
      </div>
    `;

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    card.querySelector('#btn-auto-hex-toggle')?.addEventListener('click', () => {
      this.world.save.settings.autoHexEnabled = !this.world.save.settings.autoHexEnabled;
      persistSaveData(this.world.save);
      this.showToast(
        this.world.save.settings.autoHexEnabled
          ? '🤖 静默自动海克斯已开启（后续不再弹窗打断战斗）！'
          : '⚙ 静默自动海克斯已关闭（恢复手动三选一）。'
      );
      this.onStateChanged();
    });

    card.querySelector('#auto-hex-max')?.addEventListener('change', (e) => {
      const val = Math.floor((e.target as HTMLInputElement).valueAsNumber);
      if (Number.isFinite(val) && val >= 0) {
        this.world.save.settings.autoHexMaxRerolls = Math.min(200, val);
        persistSaveData(this.world.save);
      }
    });

    card.querySelector('#btn-auto-hex-prism')?.addEventListener('click', () => {
      const allPrism = ordinaryRunePool(true).filter(rune => rune.tier === 'ancient')
        .filter((r) => (this.world.activeRunes[r.id] ?? 0) < r.maxStacks)
        .map((r) => r.id);
      this.world.save.settings.autoHexPrefs = allPrism;
      persistSaveData(this.world.save);
      this.showToast(`已勾选全部未满棱彩/虹冕海克斯（共 ${allPrism.length} 项）！`);
      this.onStateChanged();
    });

    card.querySelector('#btn-auto-hex-clear')?.addEventListener('click', () => {
      this.world.save.settings.autoHexPrefs = [];
      persistSaveData(this.world.save);
      this.showToast('已清空自动海克斯偏好列表。');
      this.onStateChanged();
    });

    card.querySelectorAll<HTMLButtonElement>('[data-pref-hex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.prefHex as RuneId;
        const rd = RUNE_DEFS[rid];
        const cur = this.world.activeRunes[rid] ?? 0;
        if (!rd || cur >= rd.maxStacks) return;
        const prefs = (this.world.save.settings.autoHexPrefs ??= []);
        const idx = prefs.indexOf(rid);
        const nowSelected = idx < 0;
        if (nowSelected) prefs.push(rid);
        else prefs.splice(idx, 1);
        persistSaveData(this.world.save);
        // Update button in-place so the modal & list NEVER jump back to the top!
        const aura = isAuraRune(rid);
        btn.style.borderColor = nowSelected ? '#2eff7a' : aura ? '#fbbf24' : 'rgba(182,142,84,0.38)';
        btn.style.background = nowSelected ? 'rgba(22,78,52,0.75)' : 'rgba(18,20,28,0.88)';
        btn.textContent = `${nowSelected ? '✓ ' : ''}${rd.icon} ${rd.name.split(' · ')[0]}${aura ? ' [光环]' : ''} (${cur}/${rd.maxStacks})`;
      });
    });

    card.querySelector<HTMLButtonElement>('#switch-specialization')!.onclick=()=>{
      if(this.world.mode!=='camp'||hero.level<12)return;
      hero.specialization=hero.specialization?undefined:SPECIALIZATIONS[hero.classId].id;
      this.onStateChanged();
    };
    card.querySelectorAll<HTMLButtonElement>('[data-mastery]').forEach(btn=>btn.onclick=()=>{
      if(hero.level<50||availableMastery(hero)<=0)return;
      const key=btn.dataset.mastery as MasteryStat, ranks=hero.mastery ??= {};
      const input=card.querySelector<HTMLInputElement>('#mastery-amount')!;
      const amount=Math.floor(input.valueAsNumber);
      if (!Number.isFinite(amount) || amount < 1) {this.showToast('请输入正整数','warn');return;}
      ranks[key]=(ranks[key] ?? 0)+Math.min(amount,availableMastery(hero));this.world.recomputeStats();this.onStateChanged();
    });
    card.querySelector<HTMLButtonElement>('#draw-inscription')!.onclick=()=>{
      const save=this.world.save;
      if (!(save.inscriptionDust ?? 0)) return;
      save.inscriptionDust=(save.inscriptionDust ?? 0)-1;
      const index=Math.floor(Math.random()*INSCRIPTIONS.length);
      const levels=hero.inscriptions ??= [0,0,0,0,0,0];
      levels[index]=(levels[index] ?? 0)+1;
      this.world.recomputeStats();this.showToast('抽取铭文 · '+INSCRIPTIONS[index].name+' Lv.'+levels[index]);this.onStateChanged();
    };
    card.querySelectorAll<HTMLButtonElement>('[data-inscription]').forEach(btn=>btn.onclick=()=>{
      const i=Number(btn.dataset.inscription);
      if (!hero.inscriptions?.[i]) return;
      const active=hero.activeInscriptions ??= [true,true,true,true,true,true];
      active[i]=active[i]===false;this.world.recomputeStats();this.onStateChanged();
    });
    card.querySelector('#btn-reset-talents')?.addEventListener('click', () => {
      if (spent === 0) return;
      hero.talents = {};
      this.world.recomputeStats(false);
      this.world.sound.playCoin();
      this.showToast('已重置全部天赋点，可重新自由构筑流派！');
      this.onStateChanged();
    });

    card.querySelectorAll('[data-talent-id]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        const tid = (el as HTMLElement).dataset.talentId!;
        const node = nodes.find((n) => n.id === tid);
        if (!node) return;

        if (node.tier === 3 && nodes.some(other => other.tier === 3 && other.id !== tid && (hero.talents[other.id] ?? 0) > 0)) {
          this.showToast('只能专精一项核心天赋。可免费重置后重新选择。', 'warn');
          return;
        }
        const curBranchSpent = spentInBranch(hero, node.branch);
        if (curBranchSpent < node.reqPointsSpent) {
          this.showToast(`需先在【${node.branchName}】投入 ${node.reqPointsSpent} 点（当前 ${curBranchSpent}/${node.reqPointsSpent}）方可解锁！`, 'warn');
          return;
        }
        const curAvail = availableTalentPoints(hero);
        if (curAvail <= 0) {
          this.showToast('可用天赋点不足！升级角色即可每级获得 +1 天赋点。', 'warn');
          return;
        }
        const curRank = hero.talents[tid] ?? 0;
        if (curRank >= node.maxRank) {
          this.showToast('该天赋节点已点满！');
          return;
        }

        const want = (ev as MouseEvent).shiftKey ? 5 : 1;
        const add = Math.min(want, curAvail, node.maxRank - curRank);
        hero.talents[tid] = curRank + add;
        this.world.sound.playCoin();
        this.world.recomputeStats(false);
        this.onStateChanged();
      });
    });

    return card;
  }

  /**
   * Lv.50 Exclusive Sacred Equipment Reforging & Tempering Furnace!
   */
  private buildReforgeModal(): HTMLElement {
    const hero = this.world.hero;
    const isLv50 = hero.level >= MAX_HERO_LEVEL;
    const card = document.createElement('div');
    card.className = 'modal-card';

    if (!isLv50) {
      card.style.width = 'min(660px, 94vw)';
      card.innerHTML = `
        <div class="modal-header">
          <div class="modal-title">🔒 远古神圣熔铸台 · 需达到 Lv.50 满级开启</div>
          <button class="close-btn" id="modal-close">关闭 [ESC]</button>
        </div>
        <div class="modal-body" style="text-align:center;padding:28px 24px;">
          <div style="font-size:46px;margin-bottom:10px;">🔥</div>
          <div style="font-size:18px;font-weight:900;color:#f5d693;margin-bottom:8px;">
            熔铸宗师库勒的封印尚未解开（当前等级 Lv.${hero.level} / 50）
          </div>
          <div style="font-size:13px;color:#cbd5e1;line-height:1.7;max-width:520px;margin:0 auto 18px;">
            当你的英雄升至 <b>Lv.50 满级</b> 时，将同时解锁三大终局核心内容：<br/>
            1. <b>【神圣词缀重铸】</b>：消耗强化石将任意传奇/套装洗练出 1.35 倍上限的<b>【神圣】</b>满值词条；<br/>
            2. <b>【第六专属熔铸铭刻】</b>：为装备额外锻造一条定向神圣铭刻词缀，并突破强化至 <b>+10</b>；<br/>
            3. <b>【全新副本：远古翡翠圣殿】</b>：迎战极凶恶魔潮，收集专属 <b>🟢 绿色神圣套装 (2件/4件套质变)</b>！
          </div>
          <button class="enter-rift-cta" id="btn-reforge-close">继续刷秘境冲刺 Lv.50</button>
        </div>
      `;
      card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
      card.querySelector('#btn-reforge-close')?.addEventListener('click', () => this.closeModal());
      return card;
    }

    // Hero is Lv.50 -> Full Sacred Reforge Furnace!
    const allItems: { item: Item; source: string }[] = [];
    for (const [sl, itm] of Object.entries(hero.equipped)) {
      if (itm) allItems.push({ item: itm, source: `已装备 · ${SLOT_LABELS[sl as EquipSlot]}` });
    }
    for (const itm of hero.backpack) {
      allItems.push({ item: itm, source: '背包中' });
    }

    if (!this.selectedReforgeItemUid && allItems.length > 0) {
      this.selectedReforgeItemUid = allItems[0].item.uid;
    }
    const current =
      allItems.find((x) => x.item.uid === this.selectedReforgeItemUid)?.item ?? allItems[0]?.item;

    let forgeDetailHtml = `<div style="color:#94a3b8;padding:24px;">暂无可熔铸装备</div>`;
    if (current) {
      const meta = RARITY_META[current.rarity];
      const rfCost = reforgeCost(current);
      const upCost = upgradeCost(current);
      const temperStoneCost = 22;
      const temperGoldCost = 800;

      forgeDetailHtml = `
        <div style="background:#131520;border:1px solid ${meta.color};border-radius:9px;padding:16px;">
          ${this.renderSingleItemDetailHtml(current)}
          ${current.upgradeLevel>=10?`<section class="talent-tier-block"><b>装备升华 · 升华石 ${this.world.save.ascensionStones ?? 0}</b><p>${current.ascension===undefined?'随机赋予一种职业升华套装倾向':ASCENSION_SETS[hero.classId][current.ascension]}。凑齐 2 件同倾向激活效果。</p><button class="hud-btn" id="ascend-item" ${this.world.save.ascensionStones?'':'disabled'}>${current.ascension===undefined?'升华':'重掷'} · 消耗 1 升华石</button></section>`:''}
          ${current.qualityTier==='ancient'?`<section class="talent-tier-block"><b>秘血洗练 · 持有 ${this.world.save.bloodGems ?? 0} 宝石</b><p>首选词条永久绑定该位置；每次刷新消耗 1 颗。</p>${current.affixes.map((a,i)=>`<button class="hud-btn" data-blood="${i}" ${(current.bloodSlot!==undefined && current.bloodSlot!==i)||!(this.world.save.bloodGems ?? 0)?'disabled':''}>${formatAffix(a)}</button>`).join('')}</section>`:''}

          <div class="tt-divider" style="margin:12px 0;"></div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <!-- Action 1: Sacred Affix Reforge -->
            <div style="background:#191c2b;border:1px solid #4c5678;border-radius:7px;padding:11px;">
              <div style="font-size:13px;font-weight:900;color:#80ffdb;margin-bottom:4px;">
                🔄 神圣词缀重铸 (已重铸 ${current.reforgeCount ?? 0} 次)
              </div>
              <div style="font-size:11px;color:#9ba3b5;margin-bottom:8px;">
                将物品强度提至50级巅峰，并重随全部随机词缀（55%概率觉醒【神圣】1.35倍超限属性）！
              </div>
              <div style="font-size:11.5px;margin-bottom:7px;">
                消耗: <span class="gold-txt">💰 ${rfCost.gold}</span> · <span class="ore-txt">💎 强化石 ${rfCost.ore}</span>
              </div>
              <button class="equip-action-btn" id="btn-do-reforge" style="padding:7px;">
                🔥 执行神圣重铸
              </button>
            </div>

            <!-- Action 2: +10 Sacred Limit Break Upgrade -->
            <div style="background:#191c2b;border:1px solid #4c5678;border-radius:7px;padding:11px;">
              <div style="font-size:13px;font-weight:900;color:#ffd166;margin-bottom:4px;">
                ⚒️ 神圣突破强化 (${current.upgradeLevel} / 10)
              </div>
              <div style="font-size:11px;color:#9ba3b5;margin-bottom:8px;">
                突破常规铁匠 +5 上限，最高锻造至 +10，全方位放大基础白字与所有词缀！
              </div>
              ${
                current.upgradeLevel >= 10
                  ? `<div style="color:#2eff7a;font-weight:900;margin-top:14px;">★ 已达 +10 神圣极限</div>`
                  : `
                    <div style="font-size:11.5px;margin-bottom:7px;">
                      消耗: <span class="gold-txt">💰 ${upCost.gold}</span> · <span class="ore-txt">💎 强化石 ${upCost.ore}</span>
                    </div>
                    <button class="equip-action-btn" id="btn-do-sacred-upg" style="padding:7px;">
                      ⚒️ 突破强化至 +${current.upgradeLevel + 1}
                    </button>
                  `
              }
            </div>
          </div>

          <!-- Action 3: Directional Sacred Temper Imprint -->
          <div style="background:#191c2b;border:1px solid #855c28;border-radius:7px;padding:11px;margin-top:10px;">
            <div style="font-size:13px;font-weight:900;color:#ffcf56;margin-bottom:5px;">
              ✨ 专属第六词缀 · 神圣熔铸铭刻 (消耗 💰${temperGoldCost} + 💎${temperStoneCost} 强化石)
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              ${TEMPER_OPTIONS.map(
                (opt) => `
                  <button class="filter-pill ${this.selectedTemperType === opt.type ? 'active' : ''}" data-temper-opt="${opt.type}">
                    ${opt.label}
                  </button>
                `
              ).join('')}
            </div>
            <button class="enter-rift-cta" id="btn-do-temper" style="width:100%;padding:8px;">
              ✨ 铭刻此项神圣属性（覆盖/刷新【熔铸铭刻】槽位）
            </button>
          </div>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">
          🔥 熔铸宗师库勒 · 50级神圣装备熔铸炉 (金币 💰${this.world.save.gold} / 堆叠强化石 💎${this.world.save.ore})
        </div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="inv-grid-layout" style="grid-template-columns: 300px 1fr;">
          <div style="max-height:480px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;" id="reforge-list"></div>
          <div>${forgeDetailHtml}</div>
        </div>
      </div>
    `;

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());

    card.querySelectorAll<HTMLButtonElement>('[data-blood]').forEach(btn=>btn.onclick=()=>{
      if(current && bloodReroll(this.world.save,current,Number(btn.dataset.blood))){
        this.world.recomputeStats();this.onStateChanged();
      }
    });
    card.querySelector('#ascend-item')?.addEventListener('click',()=>{
      if(current && ascend(this.world.save,current)){this.world.recomputeStats();this.onStateChanged();}
    });
    const listEl = card.querySelector('#reforge-list')!;
    for (const entry of allItems) {
      const meta = RARITY_META[entry.item.rarity];
      const row = document.createElement('div');
      row.className = 'equip-slot-cell';
      if (current && entry.item.uid === current.uid) {
        row.classList.add('selected');
      }
      row.innerHTML = `
        <div style="font-size:20px">${entry.item.icon}</div>
        <div>
          <div style="font-size:12px;font-weight:800;color:${meta.color}">
            ${entry.item.name} ${entry.item.upgradeLevel > 0 ? `+${entry.item.upgradeLevel}` : ''}
          </div>
          <div style="font-size:10px;color:#94a3b8">${entry.source} · 强度 ${entry.item.itemPower}</div>
        </div>
      `;
      row.addEventListener('click', () => {
        this.selectedReforgeItemUid = entry.item.uid;
        this.renderModal();
      });
      listEl.appendChild(row);
    }

    card.querySelectorAll('[data-temper-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedTemperType = (btn as HTMLElement).dataset.temperOpt as AffixType;
        this.renderModal();
      });
    });

    card.querySelector('#btn-do-reforge')?.addEventListener('click', () => {
      if (!current) return;
      const cost = reforgeCost(current);
      if (this.world.save.gold < cost.gold || this.world.save.ore < cost.ore) {
        this.showToast('金币或强化石不足！刷远古翡翠圣殿可掉落大量堆叠强化石。', 'warn');
        return;
      }
      this.world.save.gold -= cost.gold;
      this.world.save.ore -= cost.ore;
      const res = applySacredReforge(current);
      this.world.sound.playLootBeam(res.upgradedQuality === 'primal' ? 'set' : 'legendary');
      this.world.recomputeStats(false);
      const sacredCnt = current.affixes.filter((a) => a.sacred || a.primalMax).length;
      if (res.upgradedQuality === 'primal') {
        this.showToast(`🌟 奇迹觉醒！【${formatItemDisplayName(current)}】在熔铸炉中晋升为【✦太古满值】神装！`, 'legendary');
      } else if (res.upgradedQuality === 'ancient') {
        this.showToast(`🔥 品质飞跃！【${formatItemDisplayName(current)}】晋升为【★远古级】装备！`, 'legendary');
      } else {
        this.showToast(
          `🔥 神圣重铸完成！【${formatItemDisplayName(current)}】觉醒了 ${sacredCnt} 条高阶神圣词缀！`,
          'legendary'
        );
      }
      this.onStateChanged();
    });

    card.querySelector('#btn-do-sacred-upg')?.addEventListener('click', () => {
      if (!current || current.upgradeLevel >= 10) return;
      const cost = upgradeCost(current);
      if (this.world.save.gold < cost.gold || this.world.save.ore < cost.ore) {
        this.showToast('金币或强化石不足！', 'warn');
        return;
      }
      this.world.save.gold -= cost.gold;
      this.world.save.ore -= cost.ore;
      applyUpgrade(current, 10);
      this.world.sound.playLevelUp();
      this.world.recomputeStats(false);
      this.showToast(`⚒️ 神圣突破成功！【${current.name}】已升至 +${current.upgradeLevel}！`, 'legendary');
      this.onStateChanged();
    });

    card.querySelector('#btn-do-temper')?.addEventListener('click', () => {
      if (!current) return;
      if (this.world.save.gold < 800 || this.world.save.ore < 22) {
        this.showToast('铭刻需要 💰800 金币与 💎22 强化石！', 'warn');
        return;
      }
      this.world.save.gold -= 800;
      this.world.save.ore -= 22;
      applyTemperImprint(current, this.selectedTemperType);
      this.world.sound.playLootBeam('set');
      this.world.recomputeStats(false);
      this.showToast(`✨ 成功为【${current.name}】铭刻神圣词条：${formatAffix(current.temperedAffix!)}！`, 'legendary');
      this.onStateChanged();
    });

    return card;
  }

  private equipFromBackpack(uid: string): void {
    const hero = this.world.hero;
    const idx = hero.backpack.findIndex((b) => b.uid === uid);
    if (idx < 0) return;
    const itm = hero.backpack[idx];
    const check = canHeroEquip(hero, itm);
    if (!check.ok) {
      this.showToast(`无法穿戴：${check.reason}`, 'warn');
      return;
    }
    itm.isNew = false;
    const prev = hero.equipped[itm.slot];
    hero.equipped[itm.slot] = itm;
    hero.backpack.splice(idx, 1);
    if (prev) hero.backpack.push(prev);
    this.selectedInvItemUid = null;
    this.world.sound.playCoin();
    this.world.recomputeStats(false);
    this.world.rebuildHeroMesh();
    this.hideTooltip();
    this.showToast(`⚔️ 已装备【${itm.name}】，角色属性与套装效果已实时更新！`);
    this.onStateChanged();
  }

  private buildSettingsModal(): HTMLElement {
    const s = this.world.save.settings;
    const card = document.createElement('div');
    card.className = 'modal-card settings-card';

    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">⚙️ 游戏系统设置 [ESC] · 画质渲染与音效控制</div>
        <button class="close-btn" id="modal-close">返回游戏 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="settings-grid">
          <div class="settings-section">
            <div class="settings-sec-title">🖥️ 2.5D 画质与像素渲染设置</div>

            <div class="setting-row">
              <div class="setting-label"><span>沙盘像素精度</span><span>当前: ${s.pixelSize}x</span></div>
              <div class="seg-group">
                ${([1, 2, 3, 4] as const)
                  .map(
                    (px) =>
                      `<button class="seg-btn ${s.pixelSize === px ? 'active' : ''}" data-set-px="${px}">
                        ${px === 1 ? '1x 超清' : px === 2 ? '2x 细腻' : px === 3 ? '3x 经典' : '4x 复古'}
                      </button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-label"><span>动态光源与阴影质量</span></div>
              <div class="seg-group">
                <button class="seg-btn ${s.shadowQuality === 'high' ? 'active' : ''}" data-set-shadow="high">高精度阴影</button>
                <button class="seg-btn ${s.shadowQuality === 'medium' ? 'active' : ''}" data-set-shadow="medium">标准硬阴影</button>
                <button class="seg-btn ${s.shadowQuality === 'off' ? 'active' : ''}" data-set-shadow="off">关闭阴影</button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-label"><span>像素立体边缘描边</span></div>
              <div class="seg-group">
                <button class="seg-btn ${s.outlineStrength === 'sharp' ? 'active' : ''}" data-set-edge="sharp">锐利暗黑</button>
                <button class="seg-btn ${s.outlineStrength === 'soft' ? 'active' : ''}" data-set-edge="soft">柔和描边</button>
                <button class="seg-btn ${s.outlineStrength === 'off' ? 'active' : ''}" data-set-edge="off">无描边</button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-label"><span>战斗粒子与碎骨密度</span></div>
              <div class="seg-group">
                <button class="seg-btn ${s.particleDensity === 'high' ? 'active' : ''}" data-set-part="high">华丽 (100%)</button>
                <button class="seg-btn ${s.particleDensity === 'medium' ? 'active' : ''}" data-set-part="medium">标准 (60%)</button>
                <button class="seg-btn ${s.particleDensity === 'low' ? 'active' : ''}" data-set-part="low">流畅 (30%)</button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-label"><span>画面反馈开关</span></div>
              <div class="seg-group">
                <button class="seg-btn ${s.screenShake ? 'active' : ''}" id="btn-tog-shake">
                  震屏反馈: ${s.screenShake ? '开启' : '关闭'}
                </button>
                <button class="seg-btn ${s.showDamageNumbers ? 'active' : ''}" id="btn-tog-dmgnum">
                  伤害跳字: ${s.showDamageNumbers ? '开启' : '关闭'}
                </button>
              </div>
            </div>
          </div>

          <div class="settings-section">
            <div class="settings-sec-title">🔊 音效与暗黑氛围音量</div>

            <div class="setting-row">
              <div class="setting-label"><span>全局声音开关</span></div>
              <div class="seg-group">
                <button class="seg-btn ${!s.muted ? 'active' : ''}" data-set-mute="false">🔊 开启音效</button>
                <button class="seg-btn ${s.muted ? 'active' : ''}" data-set-mute="true">🔇 全局静音</button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-label">
                <span>主音量 (Master)</span>
                <b id="lbl-vol-master">${s.masterVolume}%</b>
              </div>
              <input type="range" min="0" max="100" value="${s.masterVolume}" class="d4-slider" id="rng-vol-master" />
            </div>

            <div class="setting-row">
              <div class="setting-label">
                <span>战斗技能与打击音量</span>
                <b id="lbl-vol-sfx">${s.sfxVolume}%</b>
              </div>
              <input type="range" min="0" max="100" value="${s.sfxVolume}" class="d4-slider" id="rng-vol-sfx" />
            </div>

            <div class="setting-row">
              <div class="setting-label">
                <span>光柱与拾取提示音量</span>
                <b id="lbl-vol-loot">${s.lootVolume}%</b>
              </div>
              <input type="range" min="0" max="100" value="${s.lootVolume}" class="d4-slider" id="rng-vol-loot" />
            </div>

            <div class="setting-row">
              <div class="setting-label"><span>地牢环境音与拾取辅助</span></div>
              <div class="seg-group">
                <button class="seg-btn ${s.ambientEnabled ? 'active' : ''}" id="btn-tog-ambient">
                  地牢氛围音: ${s.ambientEnabled ? '开启' : '关闭'}
                </button>
                <button class="seg-btn ${s.autoPickupEquip ? 'active' : ''}" id="btn-tog-autoloot">
                  走近自动捡装备: ${s.autoPickupEquip ? '开启' : '关闭'}
                </button>
                <label><input id="btn-auto-hex" type="checkbox" ${s.autoLegacyHex ? 'checked' : ''}>自动选择普通海克斯</label>
              </div>
            </div>

            <div style="display:flex;gap:8px;margin-top:2px;">
              <button class="hud-btn" id="btn-test-sfx" style="flex:1;">⚔️ 试听打击音</button>
              <button class="hud-btn" id="btn-test-beam" style="flex:1;color:#3dff88;">🟢 试听套装光柱音</button>
            </div>
          </div>
        </div>

        <div class="settings-footer">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              this.world.isDungeonMode
                ? `<button class="hud-btn" id="btn-set-retreat">🏛️ 撤离当前副本回营地</button>`
                : ''
            }
            ${
              this.world.hero.level < MAX_HERO_LEVEL
                ? `<button class="hud-btn" id="btn-set-boost50" style="border-color:#2eff7a;color:#86efac;">
                    ⚡ 单机体验：直升 Lv.50 (立即解锁熔铸与套装新副本)
                  </button>`
                : ''
            }
            <button class="hud-btn" id="btn-set-save" style="border-color:#38bdf8;color:#bae6fd;">💾 立即存档 (${estimateSaveSizeKb()}KB)</button>
            <button class="hud-btn" id="btn-set-export" style="border-color:#a78bfa;color:#ddd6fe;">📤 导出备份(.json)</button>
            <button class="hud-btn" id="btn-set-import" style="border-color:#34d399;color:#a7f3d0;">📥 导入存档</button>
            <input type="file" id="inp-set-import" accept="application/json,.json" style="display:none;" />
            <button class="hud-btn" id="btn-set-reset" style="border-color:#7f1d1d;color:#fca5a5;">
              ${this.confirmReset ? '⚠️ 再次点击确认清空重开' : '🗑️ 重置初始存档'}
            </button>
          </div>
          <button class="enter-rift-cta" id="btn-set-resume">▶ 继续游戏 [ESC]</button>
        </div>
      </div>
    `;

    const applyAndRefresh = (reRenderModal = true) => {
      this.world.applySettings();
      persistSaveData(this.world.save);
      this.lastHudSignature = '';
      this.renderTopHud();
      if (reRenderModal) this.renderModal();
    };

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    card.querySelector('#btn-set-resume')?.addEventListener('click', () => this.closeModal());

    card.querySelectorAll('[data-set-px]').forEach((el) => {
      el.addEventListener('click', () => {
        s.pixelSize = Number((el as HTMLElement).dataset.setPx) as 1 | 2 | 3 | 4;
        applyAndRefresh();
      });
    });
    card.querySelectorAll('[data-set-shadow]').forEach((el) => {
      el.addEventListener('click', () => {
        s.shadowQuality = (el as HTMLElement).dataset.setShadow as 'high' | 'medium' | 'off';
        applyAndRefresh();
      });
    });
    card.querySelectorAll('[data-set-edge]').forEach((el) => {
      el.addEventListener('click', () => {
        s.outlineStrength = (el as HTMLElement).dataset.setEdge as 'sharp' | 'soft' | 'off';
        applyAndRefresh();
      });
    });
    card.querySelectorAll('[data-set-part]').forEach((el) => {
      el.addEventListener('click', () => {
        s.particleDensity = (el as HTMLElement).dataset.setPart as 'high' | 'medium' | 'low';
        applyAndRefresh();
      });
    });

    card.querySelector('#btn-tog-shake')?.addEventListener('click', () => {
      s.screenShake = !s.screenShake;
      applyAndRefresh();
    });
    card.querySelector('#btn-tog-dmgnum')?.addEventListener('click', () => {
      s.showDamageNumbers = !s.showDamageNumbers;
      applyAndRefresh();
    });

    card.querySelectorAll('[data-set-mute]').forEach((el) => {
      el.addEventListener('click', () => {
        s.muted = (el as HTMLElement).dataset.setMute === 'true';
        applyAndRefresh();
      });
    });

    const bindSlider = (id: string, lblId: string, key: 'masterVolume' | 'sfxVolume' | 'lootVolume') => {
      const inp = card.querySelector(id) as HTMLInputElement | null;
      const lbl = card.querySelector(lblId) as HTMLElement | null;
      inp?.addEventListener('input', () => {
        const v = Number(inp.value);
        s[key] = v;
        if (lbl) lbl.textContent = `${v}%`;
        applyAndRefresh(false);
      });
    };
    bindSlider('#rng-vol-master', '#lbl-vol-master', 'masterVolume');
    bindSlider('#rng-vol-sfx', '#lbl-vol-sfx', 'sfxVolume');
    bindSlider('#rng-vol-loot', '#lbl-vol-loot', 'lootVolume');

    card.querySelector('#btn-tog-ambient')?.addEventListener('click', () => {
      s.ambientEnabled = !s.ambientEnabled;
      applyAndRefresh();
    });
    card.querySelector('#btn-auto-hex')?.addEventListener('change', (e) => {
      s.autoLegacyHex = (e.currentTarget as HTMLInputElement).checked;
      persistSaveData(this.world.save);
    });
    card.querySelector('#btn-tog-autoloot')?.addEventListener('click', () => {
      s.autoPickupEquip = !s.autoPickupEquip;
      applyAndRefresh();
    });

    card.querySelector('#btn-test-sfx')?.addEventListener('click', () => {
      this.world.sound.unlock();
      this.world.sound.playExplosion();
    });
    card.querySelector('#btn-test-beam')?.addEventListener('click', () => {
      this.world.sound.unlock();
      this.world.sound.playLootBeam('set');
    });

    card.querySelector('#btn-set-retreat')?.addEventListener('click', () => {
      this.closeModal();
      this.world.enterCamp();
      this.showToast('已安全撤离返回残火庇护所！');
    });

    card.querySelector('#btn-set-boost50')?.addEventListener('click', () => {
      this.closeModal();
      this.world.boostHeroTo50();
    });

    card.querySelector('#btn-set-save')?.addEventListener('click', () => {
      persistSaveData(this.world.save);
      this.showToast(`💾 存档成功！（当前占用约 ${estimateSaveSizeKb()} KB）`, 'legendary');
      this.renderModal();
    });

    card.querySelector('#btn-set-export')?.addEventListener('click', () => {
      exportSaveAsJsonFile(this.world.save);
      this.showToast('📤 已导出 JSON 存档备份文件，可跨设备或跨局域网电脑恢复进度！', 'legendary');
    });

    const importInput = card.querySelector('#inp-set-import') as HTMLInputElement | null;
    card.querySelector('#btn-set-import')?.addEventListener('click', () => {
      importInput?.click();
    });
    importInput?.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      importInput.value = '';
      if (!file) return;
      const text = await file.text();
      const loaded = importSaveFromJsonString(text);
      if (!loaded) {
        this.showToast('导入失败：存档文件格式无效！', 'warn');
        return;
      }
      this.world.save = loaded;
      this.world.applySettings();
      this.world.recomputeStats(true);
      this.world.rebuildHeroMesh();
      this.world.enterCamp();
      this.closeModal();
      this.showToast(
        loaded.compensationNotice ?? '📥 存档恢复成功！角色、装备、钻石与进度已全部同步。',
        'legendary'
      );
      loaded.compensationNotice = undefined;
      this.onStateChanged();
    });

    card.querySelector('#btn-set-reset')?.addEventListener('click', () => {
      if (!this.confirmReset) {
        this.confirmReset = true;
        this.renderModal();
        return;
      }
      this.world.save = resetSaveData();
      this.world.applySettings();
      this.world.recomputeStats(true);
      this.world.rebuildHeroMesh();
      this.world.enterCamp();
      this.closeModal();
      this.showToast('已重置为初始存档！');
      this.onStateChanged();
    });

    return card;
  }

  private createBagItemCell(itm?: Item): HTMLDivElement {
    const cell = document.createElement('div');
    if (!itm) {
      cell.className = 'item-cell empty';
      return cell;
    }
    const hero = this.world.hero;
    const qCls =
      itm.qualityTier === 'primal'
        ? 'quality-primal'
        : itm.qualityTier === 'ancient'
          ? 'quality-ancient'
          : '';
    cell.className = `item-cell rarity-${itm.rarity} ${qCls}`;
    let lockTag = '';
    if (itm.locked) {
      lockTag = `<span class="cell-lock-tag" style="background:#1e3a8a;">🔒锁</span>`;
    } else if (itm.classRestriction && itm.classRestriction !== hero.classId) {
      lockTag = `<span class="cell-lock-tag">限:${CLASS_DEFS[itm.classRestriction].name.slice(0, 2)}</span>`;
    } else if (hero.level < itm.reqLevel) {
      lockTag = `<span class="cell-lock-tag">需Lv.${itm.reqLevel}</span>`;
    }

    const qBadge =
      itm.qualityTier === 'primal'
        ? `<span class="cell-upg-tag" style="color:#ff7af6;">✦太古</span>`
        : itm.qualityTier === 'ancient'
          ? `<span class="cell-upg-tag" style="color:#ffd166;">★远古</span>`
          : itm.upgradeLevel > 0
            ? `<span class="cell-upg-tag">+${itm.upgradeLevel}</span>`
            : '';
    const newDot = itm.isNew ? `<span class="cell-new-dot">NEW</span>` : '';
    cell.dataset.art = itm.slot;
    if (itm.classRestriction) cell.dataset.tone = itm.classRestriction;
    cell.classList.add('illustrated-item');
    const bottomTag = itm.isGrowthSet
      ? `🌱${(itm.growthLevel ?? 0) > 0 ? `+${itm.growthLevel}阶` : '成长'}`
      : itm.upgradeLevel > 0 && itm.qualityTier && itm.qualityTier !== 'normal'
        ? `+${itm.upgradeLevel}`
        : `Lv.${itm.reqLevel}`;
    cell.innerHTML = `
      ${qBadge}
      ${lockTag}
      ${newDot}
      <span class="cell-icon" aria-hidden="true">${itm.icon}</span>
      <span class="cell-lv-tag" style="${itm.isGrowthSet ? 'color:#52ffa8;font-weight:900;' : ''}">${bottomTag}</span>
    `;
    return cell;
  }

  private salvageBackpackItem(idx: number): void {
    const hero = this.world.hero;
    const itm = hero.backpack[idx];
    if (!itm) return;
    if (itm.locked) {
      this.showToast('该装备已锁定保护，无法出售！', 'warn');
      return;
    }
    hero.backpack.splice(idx, 1);
    this.world.save.bloodGems=(this.world.save.bloodGems ?? 0)+saleGem(itm);
    this.world.save.ascensionStones=(this.world.save.ascensionStones ?? 0)+saleStone(itm);
    this.world.save.ore += itm.salvageOre;
    this.world.save.gold += itm.sellValue;
    this.world.sound.playCoin();
    this.hideTooltip();
    this.showToast(`出售【${formatItemDisplayName(itm)}】获得 💰+${itm.sellValue} 金币、💎+${itm.salvageOre} 强化石`);
    this.onStateChanged();
  }

  private batchSalvage(rarities: Rarity[]): void {
    const hero = this.world.hero;
    let gems=0, stones=0;
    let count = 0;
    let protectedCount = 0;
    let ore = 0;
    let gold = 0;
    hero.backpack = hero.backpack.filter((itm) => {
      if (!rarities.includes(itm.rarity)) return true;
      if(saleProtected(itm,this.world.save.settings)){protectedCount++;return true;}
      gems+=saleGem(itm);
      stones+=saleStone(itm);
      count++;
      ore += itm.salvageOre;
      gold += itm.sellValue;
      return false;
    });
    if (count === 0) {
      if (protectedCount > 0) {
        this.showToast(
          `已自动跳过 ${protectedCount} 件受保护的【远古/太古/已锁定】神装（如需出售可切换上方红/绿保护开关）！`
        );
      } else {
        this.showToast('背包中没有符合条件的待出售装备。');
      }
      return;
    }
    this.selectedInvItemUid = null;
    this.world.save.bloodGems=(this.world.save.bloodGems ?? 0)+gems;
    this.world.save.ascensionStones=(this.world.save.ascensionStones ?? 0)+stones;
    this.world.save.ore += ore;
    this.world.save.gold += gold;
    this.world.sound.playCoin();
    this.showToast(
      `秘血宝石 +${gems} · 升华石 +${stones} · 批量出售 ${count} 件装备，获得 💰+${gold} 金币、💎+${ore} 强化石${protectedCount > 0 ? `（已保留 ${protectedCount} 件远古/太古/锁定装）` : ''}！`
    );
    this.onStateChanged();
  }

  private buildBlacksmithModal(): HTMLElement {
    const hero = this.world.hero;
    const allItems: { item: Item; source: string }[] = [];
    for (const [sl, itm] of Object.entries(hero.equipped)) {
      if (itm) allItems.push({ item: itm, source: `已装备 · ${SLOT_LABELS[sl as EquipSlot]}` });
    }
    for (const itm of hero.backpack) {
      allItems.push({ item: itm, source: '背包中' });
    }

    if (!this.selectedSmithItemUid && allItems.length > 0) {
      this.selectedSmithItemUid = allItems[0].item.uid;
    }
    const current = allItems.find((x) => x.item.uid === this.selectedSmithItemUid)?.item ?? allItems[0]?.item;

    const card = document.createElement('div');
    card.className = 'modal-card';

    let detailHtml = `<div style="color:#94a3b8;padding:24px;">暂无可强化装备</div>`;
    if (current) {
      const meta = RARITY_META[current.rarity];
      const maxed = current.upgradeLevel >= 5;
      const cost = upgradeCost(current);
      const canAfford = this.world.save.gold >= cost.gold && this.world.save.ore >= cost.ore;

      detailHtml = `
        <div style="background:#13151f;border:1px solid ${meta.color};border-radius:8px;padding:16px;">
          ${this.renderSingleItemDetailHtml(current)}
          <div class="tt-divider" style="margin:10px 0;"></div>
          ${
            maxed
              ? `<div style="color:#ffd166;font-weight:800;">
                  ★ 已达常规铁匠强化上限 (+5)
                  ${
                    hero.level >= MAX_HERO_LEVEL
                      ? ' · 可前往【🔥 神圣熔铸台】继续突破至 +10！'
                      : ' · 角色升至 Lv.50 解锁熔铸台后可继续突破至 +10！'
                  }
                </div>`
              : `
                <div style="margin-bottom:10px;font-size:13px;">
                  强化消耗: <span class="gold-txt">💰 ${cost.gold}</span> (拥有 ${this.world.save.gold}) ·
                  <span class="ore-txt">💎 强化石 ${cost.ore}</span> (堆叠拥有 ${this.world.save.ore})
                </div>
                <button class="enter-rift-cta" id="btn-do-upgrade" ${!canAfford ? 'style="opacity:0.45"' : ''}>
                  ⚒️ 消耗强化石锻造至 +${current.upgradeLevel + 1} (全属性提升 ~10%)
                </button>
              `
          }
        </div>
      `;
    }

    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">⚒️ 铁匠大师海德格 · 装备强化锻造 (金币 💰${this.world.save.gold} / 堆叠强化石 💎${this.world.save.ore})</div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="inv-grid-layout">
          <div style="max-height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;" id="smith-list"></div>
          <div>${detailHtml}</div>
        </div>
      </div>
    `;

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());

    const listEl = card.querySelector('#smith-list')!;
    for (const entry of allItems) {
      const meta = RARITY_META[entry.item.rarity];
      const row = document.createElement('div');
      row.className = 'equip-slot-cell';
      if (current && entry.item.uid === current.uid) {
        row.classList.add('selected');
      }
      row.innerHTML = `
        <div style="font-size:20px">${entry.item.icon}</div>
        <div>
          <div style="font-size:12px;font-weight:800;color:${meta.color}">
            ${entry.item.name} ${entry.item.upgradeLevel > 0 ? `+${entry.item.upgradeLevel}` : ''}
          </div>
          <div style="font-size:10px;color:#94a3b8">${entry.source} · Lv.${entry.item.reqLevel}</div>
        </div>
      `;
      row.addEventListener('click', () => {
        this.selectedSmithItemUid = entry.item.uid;
        this.renderModal();
      });
      listEl.appendChild(row);
    }

    card.querySelector('#btn-do-upgrade')?.addEventListener('click', () => {
      if (!current || current.upgradeLevel >= 5) return;
      const cost = upgradeCost(current);
      if (this.world.save.gold < cost.gold || this.world.save.ore < cost.ore) {
        this.showToast('金币或强化石不足！刷怪或分解多余装备可获得堆叠强化石。', 'warn');
        return;
      }
      this.world.save.gold -= cost.gold;
      this.world.save.ore -= cost.ore;
      applyUpgrade(current, 5);
      this.world.sound.playLevelUp();
      this.world.recomputeStats(false);
      this.showToast(`⚒️ 强化成功！【${current.name}】升至 +${current.upgradeLevel}！`, 'legendary');
      this.onStateChanged();
    });

    return card;
  }

  private buildStashModal(): HTMLElement {
    const hero = this.world.hero;
    const stash = this.world.save.sharedStash;

    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">📦 储物管事莉娅 · 账号共享储物箱 (跨职业流转传奇与绿色神圣套装)</div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="inv-grid-layout" style="grid-template-columns: 1fr 1fr;">
          <div>
            <div style="font-size:13px;font-weight:800;color:#e5c888;margin-bottom:8px;">
              账号共享储物箱 (${stash.length}/${MAX_STASH})
            </div>
            <div class="bag-grid" style="grid-template-columns:repeat(6,1fr);" id="stash-grid"></div>
          </div>
          <div>
            <div style="font-size:13px;font-weight:800;color:#e5c888;margin-bottom:8px;">
              当前角色背包 (${hero.backpack.length}/${hero.maxBackpack})
            </div>
            <div class="bag-grid" style="grid-template-columns:repeat(6,1fr);max-height:360px;overflow-y:auto;" id="stash-bag-grid"></div>
          </div>
        </div>
      </div>
    `;

    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());

    const sGrid = card.querySelector('#stash-grid')!;
    for (let i = 0; i < MAX_STASH; i++) {
      const itm = stash[i];
      const cell = this.createBagItemCell(itm);
      if (itm) {
        this.bindTooltip(cell, itm, false);
        cell.addEventListener('click', () => {
          if (hero.backpack.length >= hero.maxBackpack) {
            this.showToast('角色背包已满！', 'warn');
            return;
          }
          stash.splice(i, 1);
          hero.backpack.push(itm);
          this.world.sound.playCoin();
          this.hideTooltip();
          this.onStateChanged();
        });
      }
      sGrid.appendChild(cell);
    }

    const bGrid = card.querySelector('#stash-bag-grid')!;
    const bagSlotCount = Math.min(hero.maxBackpack, Math.max(24, hero.backpack.length + 12));
    for (let i = 0; i < bagSlotCount; i++) {
      const itm = hero.backpack[i];
      const cell = this.createBagItemCell(itm);
      if (itm) {
        this.bindTooltip(cell, itm, false);
        cell.addEventListener('click', () => {
          if (stash.length >= MAX_STASH) {
            this.showToast('共享储物箱已满！', 'warn');
            return;
          }
          hero.backpack.splice(i, 1);
          stash.push(itm);
          this.world.sound.playCoin();
          this.hideTooltip();
          this.onStateChanged();
        });
      }
      bGrid.appendChild(cell);
    }

    return card;
  }

  private buildDifficultyModal(): HTMLElement {
    const cur = this.world.save.selectedDifficulty;
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">🔥 审判天使 · 世界难度层级 (最高 50 级成长曲线与爆率加成)</div>
        <button class="close-btn" id="modal-close">关闭 [ESC]</button>
      </div>
      <div class="modal-body">
        <div class="diff-cards" id="diff-cards-wrap"></div>
      </div>
    `;
    card.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());

    const wrap = card.querySelector('#diff-cards-wrap')!;
    ([1, 2, 3, 4] as DifficultyId[]).forEach((did) => {
      const cfg = DIFFICULTY_CONFIGS[did];
      const best = this.world.hero.highestRiftByDiff[did] ?? 0;
      const el = document.createElement('div');
      el.className = `diff-card ${cur === did ? 'selected' : ''}`;
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span style="font-size:17px;font-weight:900;color:${cfg.color}">难度 ${cfg.roman}：${cfg.name}</span>
          <span style="font-size:12px;color:#cbd5e1">${cfg.recLevel}</span>
        </div>
        <div style="font-size:12px;color:#9ba3b5;margin-bottom:10px;">${cfg.desc}</div>
        <div style="font-size:12px;display:grid;grid-template-columns:1fr 1fr;gap:4px;color:#e2e8f0;">
          <div>👹 怪物生命: <b>${cfg.hpMult}x</b> / 伤害: <b>${cfg.atkMult}x</b></div>
          <div>✨ 经验与金币: <b>${Math.round(cfg.xpGoldMult * 100)}%</b></div>
          <div>🎁 总装备掉率: <b style="color:#ffd166">${cfg.dropRateMult}x</b></div>
          <div>🟠 传奇权重: <b style="color:#ff8833">${cfg.rarityWeights.legendary}%</b> / 暗金: <b style="color:#ff476c">${cfg.rarityWeights.mythic}%</b></div>
        </div>
        <div style="margin-top:8px;font-size:11px;color:#94a3b8;">当前职业最高通关层数: 第 ${best} 层</div>
      `;
      el.addEventListener('click', () => {
        this.world.save.selectedDifficulty = did;
        this.world.sound.playBossHorn();
        if (this.world.mode === 'camp') {
          this.world.enterCamp();
        }
        this.showToast(
          `世界难度已切换至：【${cfg.name} ${cfg.roman}】(记忆进度：第 ${this.world.getSavedRiftFloor()} 层)`,
          'legendary'
        );
        this.closeModal();
        this.onStateChanged();
      });
      wrap.appendChild(el);
    });

    return card;
  }

  private buildRunesModal(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'modal-card';
    card.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">经典赐福 · 选择一项永久强化</div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="hud-btn" id="btn-rune-reroll" style="padding:5px 10px;border-color:#38bdf8;color:#7dd3fc;">
            🔄 刷新全部 (💎 10)
          </button>
          <button class="hud-btn" id="btn-rune-skip" style="padding:5px 10px;color:#cbd5e1;">
            ⏭ 不选 / 跳过
          </button>
        </div>
      </div>
      <div class="modal-body">
        <div class="draft-instructions">选中一张牌确认选择 · 持有 💎 ${gameNumber(this.world.save.diamonds ?? 0)}</div>
        <div class="rune-choices-grid draft-layout" id="rune-grid"></div>
      </div>
    `;

    const archive = this.world.archiveDraft.length > 0;
    const refresh = card.querySelector<HTMLButtonElement>('#btn-rune-reroll')!;
    refresh.hidden = archive;
    refresh.onclick = () => this.world.rerollNormalRuneDraft(10);

    card.querySelector('#btn-rune-skip')?.addEventListener('click', () => {
      this.activeModal = 'none';
      this.world.setUiPaused(false);
      this.renderModal();
      this.world.skipRuneDraft();
    });

    const grid = card.querySelector('#rune-grid')!;
    if (archive) card.querySelector('.draft-instructions')!.textContent =
      '白色 60% · 黄色 30% · 彩色 10% · 各可免费刷新一次。本趟已选 ' + this.world.archiveRun.length + ' 张。';
    if (archive) card.querySelector('.modal-title')!.textContent = '海克斯秘闻 · 第 '+this.world.riftFloor+' 层';
    for (const [index,r] of this.pendingRuneChoices.entries()) {
      const curStack = archive ? this.world.archiveRun.filter(id => id === r.id).length : (this.world.activeRunes[r.id] ?? 0);
      const nextStack = curStack + 1;
      const tierLabel = archive ? (r.tier==='ancient'?'彩色':r.tier==='epic'?'黄色':'白色') : r.tier === 'ancient' ? '远古符文' : r.tier === 'epic' ? '史诗符文' : '稀有符文';
      const tierCol = archive ? (r.tier==='ancient'?'#d8a4f4':r.tier==='epic'?'#f0cf78':'#ece9e0') : r.tier === 'ancient' ? '#ff9238' : r.tier === 'epic' ? '#c084fc' : '#60a5fa';

      const c = document.createElement('div');
      c.className = `rune-card tier-${r.tier}${archive?' archive-card':''}`;
      c.innerHTML = `
        <div class="draft-emblem" aria-hidden="true">${r.icon}</div>
        <div style="font-size:11px;font-weight:800;color:${tierCol};margin-bottom:3px;">
          [${r.category} · ${tierLabel}]${isAuraRune(r.id) ? ' <span style="color:#fbbf24;font-weight:900;">[光环·全队]</span>' : ''} 等级 ${curStack} → ${nextStack}
        </div>
        <div style="font-size:15px;font-weight:900;color:#f8fafc;margin-bottom:6px;">${r.name}</div>
        <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">${r.descPerStack(nextStack)}</div>
        <div style="font-size:11px;color:#3dff88;margin-top:8px;">${archive ? '本趟生效 · 通关解锁绑定资格' : '★ 永久保留 · 带出塔外持续生效'}</div>
      `;
      c.addEventListener('click', () => {
        this.activeModal = 'none';
        this.world.setUiPaused(false);
        this.renderModal();
        this.world.chooseRune(r.id);
      });
      if (archive) {
        const reroll=document.createElement('button');
        reroll.className='hud-btn archive-reroll';
        reroll.disabled=this.world.archiveRerolled.has(index);
        reroll.textContent=reroll.disabled?'已刷新':'刷新这个选项';
        reroll.onclick=(event)=>{event.stopPropagation();this.world.rerollArchive(index);};
        c.appendChild(reroll);
      }
      grid.appendChild(c);
    }

    return card;
  }

  private bindTooltip(el: HTMLElement, item: Item, isEquipped: boolean): void {
    el.addEventListener('mouseenter', (e) => {
      this.showTooltip(item, isEquipped, e.clientX, e.clientY);
    });
    el.addEventListener('mousemove', (e) => {
      this.positionTooltip(e.clientX, e.clientY);
    });
    el.addEventListener('mouseleave', () => {
      this.hideTooltip();
    });
  }

  private showTooltip(item: Item, isEquipped: boolean, x: number, y: number): void {
    const hero = this.world.hero;
    const meta = RARITY_META[item.rarity];
    const compare = isEquipped ? undefined : hero.equipped[item.slot];

    this.tooltipEl.style.borderColor = meta.color;
    this.tooltipEl.innerHTML = `
      ${this.renderSingleItemDetailHtml(item, compare)}
      <div class="tt-divider"></div>
      <div style="font-size:11px;color:#94a3b8;">
        出售可得: 💎${item.salvageOre} 强化石 + 💰${item.sellValue}${saleGem(item) ? " · 秘血宝石 +1" : ""}
      </div>
    `;
    this.tooltipEl.style.display = 'block';
    this.positionTooltip(x, y);
  }

  private positionTooltip(x: number, y: number): void {
    const pad = 16;
    const rect = this.tooltipEl.getBoundingClientRect();
    let left = x + pad;
    let top = y + pad;
    if (left + rect.width > window.innerWidth - 10) {
      left = x - rect.width - pad;
    }
    if (top + rect.height > window.innerHeight - 10) {
      top = window.innerHeight - rect.height - 10;
    }
    this.tooltipEl.style.left = `${Math.max(8, left)}px`;
    this.tooltipEl.style.top = `${Math.max(8, top)}px`;
  }

  private hideTooltip(): void {
    this.tooltipEl.style.display = 'none';
  }
}
