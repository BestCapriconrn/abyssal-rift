import { isArchiveRune } from '../data/runes';
import { AccountSaveData, ClassId, GameSettings, HeroProfile } from '../types';
import { generateItem, rollRainbowUniqueAspect } from '../data/items';

const SAVE_KEY = 'abyssal_rift_save_v1';
const CURRENT_SAVE_VERSION = 2;
export const LEGACY_COMPENSATION_DIAMONDS = 1_000_000;
export const INITIAL_BACKPACK = 24;
export const BAG_SLOTS_PER_VOUCHER = 6;
export const MAX_STASH = 36;

export function createDefaultSettings(): GameSettings {
  return {
    pixelSize: 2,
    shadowQuality: 'high',
    outlineStrength: 'sharp',
    particleDensity: 'high',
    screenShake: true,
    showDamageNumbers: true,
    muted: false,
    masterVolume: 80,
    sfxVolume: 85,
    lootVolume: 100,
    ambientEnabled: true,
    autoPickupEquip: true,
    autoSellRarities: {
      common: false,
      magic: false,
      rare: false,
      legendary: false,
      mythic: false,
      set: false,
    },
    autoSellKeepQuality: 'ancient_plus',
  };
}

function createStarterHero(classId: ClassId): HeroProfile {
  const starterWeapon = generateItem({
    monsterLevel: 1,
    diff: 1,
    activeClass: classId,
    forcedRarity: 'common',
    forcedSlot: 'weapon',
    smartLootSameClassChance: 1,
  });
  starterWeapon.reqLevel = 1;

  const starterArmor = generateItem({
    monsterLevel: 1,
    diff: 1,
    activeClass: classId,
    forcedRarity: 'common',
    forcedSlot: 'armor',
    smartLootSameClassChance: 1,
  });
  starterArmor.reqLevel = 1;

  const heirloom = generateItem({
    monsterLevel: 3,
    diff: 1,
    activeClass: classId,
    forcedRarity: 'rare',
    forcedSlot: 'weapon',
    smartLootSameClassChance: 1,
  });
  heirloom.reqLevel = 3;

  return {
    classId,
    level: 1,
    xp: 0,
    maxBackpack: INITIAL_BACKPACK,
    talents: {},
    permanentRunes: {},
    equipped: {
      weapon: starterWeapon,
      armor: starterArmor,
    },
    backpack: [heirloom],
    highestRiftByDiff: { 1: 0, 2: 0, 3: 0, 4: 0 },
    savedRiftFloorByDiff: { 1: 1, 2: 1, 3: 1, 4: 1 },
    maxReachedRiftByDiff: { 1: 1, 2: 1, 3: 1, 4: 1 },
    highestSanctumFloor: 0,
    savedSanctumFloor: 1,
    maxReachedSanctumFloor: 1,
    highestBossRaidTier: 0,
    savedBossRaidTier: 1,
    maxReachedBossRaidTier: 1,
  };
}

export function createDefaultSave(): AccountSaveData {
  const stashGift = generateItem({
    monsterLevel: 2,
    diff: 1,
    activeClass: 'sorcerer',
    forcedRarity: 'magic',
    forcedSlot: 'weapon',
    smartLootSameClassChance: 1,
  });
  stashGift.reqLevel = 2;

  return {
    version: CURRENT_SAVE_VERSION,
    activeClass: 'barbarian',
    selectedDifficulty: 1,
    gold: 150,
    ore: 12,
    expansionVouchers: 0,
    diamonds: LEGACY_COMPENSATION_DIAMONDS,
    petCrystals: 0,
    bloodGems: 0,
    ascensionStones: 0,
    inscriptionDust: 0,
    lastOnlineAt: Date.now(),
    sharedStash: [stashGift],
    heroes: {
      barbarian: createStarterHero('barbarian'),
      sorcerer: createStarterHero('sorcerer'),
      rogue: createStarterHero('rogue'),
    },
    muted: false,
    settings: createDefaultSettings(),
  };
}

function hasLegacyConflictingRunes(parsed: AccountSaveData): boolean {
  for (const h of Object.values(parsed.heroes ?? {})) {
    if (!h?.permanentRunes) continue;
    for (const key of Object.keys(h.permanentRunes)) {
      if (!isArchiveRune(key) && !key.startsWith('prism_')) {
        return true;
      }
    }
  }
  return false;
}

export function loadSaveData(): AccountSaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as AccountSaveData;
    if (!parsed || !parsed.heroes?.barbarian) {
      return createDefaultSave();
    }

    // Old v1 / conflicting legacy non-LOL augment save -> Reset cleanly & compensate 1,000,000 Diamonds!
    if (parsed.version !== CURRENT_SAVE_VERSION || hasLegacyConflictingRunes(parsed)) {
      const fresh = createDefaultSave();
      fresh.diamonds = LEGACY_COMPENSATION_DIAMONDS;
      fresh.compensationNotice =
        '🎁 检测到旧版海克斯存档存在数据冲突，已为你安全重置并清理旧海克斯，发放补偿【💎 100万 钻石】！快去右上角「🏪 钻石商店」购买月卡/高级月卡与盲盒吧！';
      if (parsed.settings) {
        fresh.settings = {
          ...createDefaultSettings(),
          ...parsed.settings,
        };
      }
      persistSaveData(fresh);
      return fresh;
    }

    const hadSettings = Boolean(parsed.settings);
    const defaults = createDefaultSettings();
    parsed.settings = {
      ...defaults,
      ...(parsed.settings ?? {}),
      autoSellRarities: {
        ...defaults.autoSellRarities,
        ...(parsed.settings?.autoSellRarities ?? {}),
      },
      autoSellKeepQuality: parsed.settings?.autoSellKeepQuality ?? 'ancient_plus',
    };
    if (!hadSettings && parsed.muted !== undefined) {
      parsed.settings.muted = parsed.muted;
    }
    if (typeof parsed.expansionVouchers !== 'number') {
      parsed.expansionVouchers = 0;
    }
    parsed.petCrystals ??= 0;
    parsed.bloodGems ??= 0;
    parsed.ascensionStones ??= 0;
    parsed.inscriptionDust ??= 0;
    parsed.diamonds ??= 0;
    parsed.lastOnlineAt ??= Date.now();
    let migratedRainbow = false;
    const fixItem = (itm?: { icon?: string; rarity?: string; qualityTier?: string; aspect?: unknown }) => {
      if (!itm) return;
      if (itm.icon === '🪄') itm.icon = '🔮';
      if (itm.icon === '🪓') itm.icon = '⚒️';
      if ((itm.rarity === 'mythic' || itm.rarity === 'set' || itm.rarity === 'rainbow') && !itm.qualityTier) {
        itm.qualityTier = 'normal';
      }
      if (itm.rarity === 'rainbow' && !itm.aspect) {
        itm.aspect = rollRainbowUniqueAspect();
        migratedRainbow = true;
      }
    };
    parsed.sharedStash?.forEach(fixItem);
    Object.values(parsed.heroes).forEach((h) => {
      if (!h.maxBackpack || h.maxBackpack < INITIAL_BACKPACK) h.maxBackpack = INITIAL_BACKPACK;
      h.masteryLevel ??= 0;
      h.mastery ??= {};
      h.pets ??= {};
      h.autoCastSkills ??= {};
      if (!h.talents) h.talents = {};
      if (!h.permanentRunes) h.permanentRunes = {};
      if (!h.highestRiftByDiff) h.highestRiftByDiff = { 1: 0, 2: 0, 3: 0, 4: 0 };
      if (!h.maxReachedRiftByDiff) {
        h.maxReachedRiftByDiff = {
          1: Math.max(1, (h.highestRiftByDiff[1] ?? 0) + 1),
          2: Math.max(1, (h.highestRiftByDiff[2] ?? 0) + 1),
          3: Math.max(1, (h.highestRiftByDiff[3] ?? 0) + 1),
          4: Math.max(1, (h.highestRiftByDiff[4] ?? 0) + 1),
        };
      }
      if (!h.savedRiftFloorByDiff) {
        h.savedRiftFloorByDiff = { ...h.maxReachedRiftByDiff };
      }
      if (h.highestSanctumFloor === undefined) h.highestSanctumFloor = 0;
      if (!h.maxReachedSanctumFloor) {
        h.maxReachedSanctumFloor = Math.max(1, (h.highestSanctumFloor ?? 0) + 1);
      }
      if (!h.savedSanctumFloor) {
        h.savedSanctumFloor = h.maxReachedSanctumFloor;
      }
      if (h.highestBossRaidTier === undefined) h.highestBossRaidTier = 0;
      if (!h.maxReachedBossRaidTier) {
        h.maxReachedBossRaidTier = Math.max(1, (h.highestBossRaidTier ?? 0) + 1);
      }
      if (!h.savedBossRaidTier) {
        h.savedBossRaidTier = h.maxReachedBossRaidTier;
      }
      Object.values(h.equipped).forEach(fixItem);
      h.backpack?.forEach(fixItem);
    });
    if (migratedRainbow) {
      persistSaveData(parsed);
    }
    return parsed;
  } catch {
    return createDefaultSave();
  }
}

let saveDebounceTimer: number | null = null;
let pendingSaveRef: AccountSaveData | null = null;

/** Immediate synchronous save (used on unload, tab hide, manual save, and version reload). */
export function persistSaveData(data: AccountSaveData): boolean {
  if (saveDebounceTimer !== null) {
    window.clearTimeout(saveDebounceTimer);
    saveDebounceTimer = null;
    pendingSaveRef = null;
  }
  data.lastOnlineAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Debounced save for high-frequency combat/UI state updates (prevents main-thread JSON freeze). */
export function scheduleSaveData(data: AccountSaveData, delayMs = 1200): void {
  pendingSaveRef = data;
  if (saveDebounceTimer !== null) return;
  saveDebounceTimer = window.setTimeout(() => {
    saveDebounceTimer = null;
    const target = pendingSaveRef;
    pendingSaveRef = null;
    if (target) {
      target.lastOnlineAt = Date.now();
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(target));
      } catch {
        // Ignore storage quota errors during background debounce
      }
    }
  }, delayMs);
}

export function estimateSaveSizeKb(): number {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? Math.round((raw.length * 2) / 1024) : 0;
  } catch {
    return 0;
  }
}

export function exportSaveAsJsonFile(data: AccountSaveData): void {
  persistSaveData(data);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `abyssal-rift-save-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importSaveFromJsonString(raw: string): AccountSaveData | null {
  try {
    const candidate = JSON.parse(raw) as AccountSaveData;
    if (
      !candidate ||
      (candidate.version !== CURRENT_SAVE_VERSION && candidate.version !== 1) ||
      !candidate.heroes?.barbarian
    ) {
      return null;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(candidate));
    return loadSaveData();
  } catch {
    return null;
  }
}

export function resetSaveData(): AccountSaveData {
  const fresh = createDefaultSave();
  fresh.diamonds = LEGACY_COMPENSATION_DIAMONDS;
  fresh.compensationNotice =
    '🎉 档案已初始化，已赠送 100万 钻石（可前往右上角【钻石商店】购买月卡/高级月卡与盲盒）！';
  persistSaveData(fresh);
  return fresh;
}
