import { inscription, PETS } from './mastery';
import {
  AffixType,
  AccountSaveData,
  ClassId,
  ComputedStats,
  DifficultyId,
  EquipmentQuality,
  EquipSlot,
  GameSettings,
  HeroProfile,
  Item,
  ItemAffix,
  ItemAspect,
  LegendaryAspectId,
  OverflowConversionInfo,
  Rarity,
  SetId,
} from '../types';
import { CLASS_DEFS, MAX_HERO_LEVEL } from './classes';
import { DIFFICULTY_CONFIGS } from './difficulty';
import { CLASS_TO_GROWTH_SET, CLASS_TO_SET, SET_DEFS } from './sets';

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    shortLabel: string;
    color: string;
    beamColor: number;
    affixRange: [number, number];
    powerMult: number;
    salvageOre: number;
  }
> = {
  rainbow: { label:'彩虹海克斯',shortLabel:'虹装',color:'#f6c6ff',beamColor:0xffaaff,affixRange:[6,6],powerMult:3.1,salvageOre:70 },
  common: {
    label: '普通',
    shortLabel: '白装',
    color: '#b0b7c3',
    beamColor: 0xb0b7c3,
    affixRange: [0, 1],
    powerMult: 1.0,
    salvageOre: 1,
  },
  magic: {
    label: '魔法',
    shortLabel: '蓝装',
    color: '#529dff',
    beamColor: 0x3b8cff,
    affixRange: [1, 2],
    powerMult: 1.15,
    salvageOre: 2,
  },
  rare: {
    label: '稀有',
    shortLabel: '黄装',
    color: '#ffd147',
    beamColor: 0xffc82e,
    affixRange: [3, 4],
    powerMult: 1.35,
    salvageOre: 5,
  },
  legendary: {
    label: '传奇',
    shortLabel: '橙装',
    color: '#ff7b24',
    beamColor: 0xff6a00,
    affixRange: [4, 4],
    powerMult: 1.65,
    salvageOre: 14,
  },
  mythic: {
    label: '暗金红装',
    shortLabel: '红装',
    color: '#ff335c',
    beamColor: 0xff1744,
    affixRange: [5, 5],
    powerMult: 2.08,
    salvageOre: 32,
  },
  set: {
    label: '神圣套装',
    shortLabel: '绿装',
    color: '#2eff7a',
    beamColor: 0x00ff66,
    affixRange: [5, 5],
    powerMult: 2.28,
    salvageOre: 45,
  },
};

export const QUALITY_TIER_META: Record<
  EquipmentQuality,
  {
    label: string;
    badge: string;
    color: string;
    powerMult: number;
    salvageMult: number;
  }
> = {
  normal: {
    label: '普通级',
    badge: '',
    color: '#cbd5e1',
    powerMult: 1.0,
    salvageMult: 1.0,
  },
  ancient: {
    label: '远古级',
    badge: '★远古',
    color: '#ffd166',
    powerMult: 1.38,
    salvageMult: 1.8,
  },
  primal: {
    label: '太古级',
    badge: '✦太古',
    color: '#ff2e93',
    powerMult: 1.85,
    salvageMult: 3.5,
  },
};

export function rollEquipmentQuality(
  floor = 1,
  diff: DifficultyId = 1,
  primalOmenStacks = 0
): EquipmentQuality {
  const primalMult = 1 + primalOmenStacks * 0.2;
  const ancientMult = 1 + primalOmenStacks * 0.14;

  const primalChance = Math.min(
    0.35,
    (0.042 + Math.min(25, floor) * 0.003 + (diff - 1) * 0.008) * primalMult
  );
  const ancientChance = Math.min(
    0.58,
    (0.23 + Math.min(25, floor) * 0.008 + (diff - 1) * 0.022) * ancientMult
  );

  const roll = Math.random();
  if (roll < primalChance) return 'primal';
  if (roll < primalChance + ancientChance) return 'ancient';
  return 'normal';
}

export function shouldAutoSellItem(item: Item, settings: GameSettings): boolean {
  if (item.locked) return false;
  if (!settings.autoSellRarities?.[item.rarity]) return false;

  return !saleProtected(item, settings);
}

export function saleProtected(item: Item, settings: GameSettings): boolean {
  if (item.locked) return true;
  if (item.rarity === 'rainbow' && (settings.keepRainbow ?? true)) return true;
  if (item.rarity !== 'mythic' && item.rarity !== 'set' && item.rarity !== 'rainbow') return false;
  const keep = settings.autoSellKeepQuality ?? 'ancient_plus';
  return (item.qualityTier === 'ancient' && (keep === 'ancient_plus' || keep === 'ancient_only'))
    || (item.qualityTier === 'primal' && (keep === 'ancient_plus' || keep === 'primal_only'));
}

export function saleStone(item: Item): number {
  return item.rarity === 'rainbow' ? 3 : item.rarity === 'mythic' ? 1 : 0;
}

export function ascend(save: AccountSaveData, item: Item): boolean {
  if (item.upgradeLevel < 10 || (save.ascensionStones ?? 0) < 1) return false;
  item.ascension = item.ascension === undefined ? (Math.random() < 0.5 ? 0 : 1) : item.ascension === 0 ? 1 : 0;
  save.ascensionStones = (save.ascensionStones ?? 0) - 1;
  return true;
}

export function saleGem(item: Item): number {
  return item.qualityTier === 'ancient' || item.qualityTier === 'primal' ? 1 : 0;
}

export function bloodReroll(save: AccountSaveData, item: Item, index: number): boolean {
  if (item.qualityTier !== 'ancient' || !item.affixes[index] || (save.bloodGems ?? 0) < 1 ||
    (item.bloodSlot !== undefined && item.bloodSlot !== index)) return false;
  const pool = POOL_BY_SLOT[item.slot].filter(type => !item.affixes.some((aff,i) => i !== index && aff.type === type));
  if (!pool.length) return false;
  item.affixes[index] = rollSingleAffix(pick(pool),item.itemPower,item.rarity,true);
  item.bloodSlot = index;
  save.bloodGems = (save.bloodGems ?? 0) - 1;
  return true;
}

const RAINBOW_UNIQUE_ASPECTS: ItemAspect[] = [
  // Universal (all classes)
  { id: 'rainbow_omni_reaction', name: '虹彩 · 元素灾变', desc: '所有异常反应（爆燃/剧毒溃散/大出血/雷爆/碎冰）爆炸伤害 +35%！' },
  { id: 'rainbow_boss_breaker', name: '虹彩 · 弑神裁决', desc: '对精英与首领独立伤害 +28%，并持续削减目标双抗！' },
  { id: 'rainbow_echo_hex', name: '虹彩 · 海克斯回响', desc: '冷却缩减额外 +12%，攻击速度 +20%，技能循环全面加速！' },
  // Barbarian builds
  { id: 'rainbow_barb_bleed', name: '虹彩 · 嗜血大出血', desc: '【狂战】攻击额外叠 +2 层撕裂流血，【大出血】伤害 +45%！' },
  { id: 'rainbow_barb_titan', name: '虹彩 · 泰坦爆燃', desc: '【狂战】重劈与旋风附带炼狱燃烧，总攻击力额外 +35%！' },
  // Sorcerer builds
  { id: 'rainbow_sorc_summon', name: '虹彩 · 星灵统御', desc: '【召唤】仆从上限 +1，全召唤物伤害 +45%、最大生命 +30%！' },
  { id: 'rainbow_sorc_inferno', name: '虹彩 · 焚天爆燃', desc: '【烈焰】双倍叠加燃烧，【爆燃·深度燃烧】伤害 +45%！' },
  { id: 'rainbow_sorc_storm', name: '虹彩 · 雷霜双绝', desc: '【雷冰】额外叠感电与霜冻，【雷爆·碎冰】伤害 +45%！' },
  // Rogue builds
  { id: 'rainbow_rogue_poison', name: '虹彩 · 万毒侵蚀', desc: '【剧毒】双倍叠加淬毒侵蚀，【剧毒溃散】爆发伤害 +50%！' },
  { id: 'rainbow_rogue_volley', name: '虹彩 · 暗影连射', desc: '【箭幕】暴击伤害 +65%，总攻击力额外 +25%！' },
];

export function rollRainbowUniqueAspect(): ItemAspect {
  return pick(RAINBOW_UNIQUE_ASPECTS);
}

export function generateRainbowItem(heroLevel: number, forcedSlot?: EquipSlot, luckBonus = 0): Item {
  const slot = forcedSlot ?? pick(Object.keys(SLOT_LABELS) as EquipSlot[]);
  const piece = SET_DEFS.prism_set.pieces[slot];
  const roll = Math.random();
  const primalChance = Math.min(0.45, 0.12 + luckBonus * 0.015);
  const ancientChance = Math.min(0.85, primalChance + 0.33 + luckBonus * 0.025);
  const qualityTier: EquipmentQuality =
    roll < primalChance ? 'primal' : roll < ancientChance ? 'ancient' : 'normal';
  const qMult = QUALITY_TIER_META[qualityTier].powerMult;
  const aspect = pick(RAINBOW_UNIQUE_ASPECTS);
  const item = buildItemStats({
    name: piece.name,
    slot,
    subTypeLabel: piece.subType,
    icon: piece.icon,
    rarity: 'rainbow',
    qualityTier,
    itemPower: Math.round((35 + 12 * heroLevel) * RARITY_META.rainbow.powerMult * 2 * qMult),
    reqLevel: 1,
    classRestriction: null,
    aspect,
    setId: 'prism_set',
  });
  return { ...item, isGrowthSet: true, growthLevel: 0, growthSouls: 0, growthSyncedHeroLv: heroLevel };
}

export const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '主手武器',
  armor: '胸甲',
  helm: '头盔',
  gloves: '护手',
  boots: '战靴',
  amulet: '护符',
};

const CLASS_WEAPONS: Record<ClassId, { subType: string; icon: string; names: string[] }[]> = {
  barbarian: [
    { subType: '双手重战斧', icon: '⚒️', names: ['碎颅战斧', '黑铁斩首斧', '蛮荒开山斧', '嗜血巨斧'] },
    { subType: '双手巨剑', icon: '⚔️', names: ['先祖重剑', '断魂大剑', '玄铁阔剑', '泰坦巨刃'] },
  ],
  sorcerer: [
    { subType: '元素法杖', icon: '🔮', names: ['余烬长杖', '虚空水晶杖', '星辰秘杖', '极寒魔杖'] },
    { subType: '秘法魔典', icon: '📖', names: ['深渊禁典', '奥术之书', '炎魔圣契', '冰语秘卷'] },
  ],
  rogue: [
    { subType: '猎魔长弓', icon: '🏹', names: ['暗影猎弓', '穿骨长弓', '夜鸦反曲弓', '幽冥重弓'] },
    { subType: '暗影双匕', icon: '🗡️', names: ['淬毒双刃', '割喉短剑', '夜行毒牙', '猩红刺刃'] },
  ],
};

const CLASS_ARMORS: Record<ClassId, { subType: string; icon: string; names: string[] }> = {
  barbarian: {
    subType: '重型板甲',
    icon: '🛡️',
    names: ['狂战棘刺重甲', '不朽黑铁胸铠', '先祖战神重铠', '碎骨巨兽板甲'],
  },
  sorcerer: {
    subType: '秘法布袍',
    icon: '👘',
    names: ['星界织法长袍', '奥术流光祭袍', '烈焰导师法衣', '虚空学者丝袍'],
  },
  rogue: {
    subType: '轻型皮甲',
    icon: '🧥',
    names: ['夜行者暗影皮甲', '猎魔人软甲', '诡诈鸦羽胸衣', '幽灵刺客紧身甲'],
  },
};

const UNIVERSAL_SLOTS: Record<
  Exclude<EquipSlot, 'weapon' | 'armor'>,
  { subType: string; icon: string; names: string[] }
> = {
  helm: { subType: '暗黑头冠', icon: '👑', names: ['骸骨面甲', '深渊铁盔', '堕落王冠', '誓约头环'] },
  gloves: { subType: '战斗护手', icon: '🧤', names: ['撕裂护手', '符文腕甲', '猎杀者手套', '黑曜石拳套'] },
  boots: { subType: '远征战靴', icon: '🥾', names: ['踏影长靴', '灰烬铁靴', '疾风胫甲', '骸骨行者靴'] },
  amulet: { subType: '古神护符', icon: '📿', names: ['鲜血圣物', '深渊之眼', '骸骨符印', '奈非天吊坠'] },
};

const PREFIXES: Record<Exclude<Rarity, 'set' | 'rainbow'>, string[]> = {
  common: ['破旧的', '制式的', '粗铁的', '磨损的'],
  magic: ['锋锐的', '嗜血的', '疾风的', '坚固的', '奥术的'],
  rare: ['毁灭之', '深渊领主的', '复仇者之', '暗影君王的', '狂怒之'],
  legendary: ['烬灭', '血怒', '虚空裁决', '诸神黄昏', '永夜星陨'],
  mythic: ['【古神遗物】', '【奈非天圣器】', '【魔王本源】'],
};

const CLASS_ASPECTS: Record<ClassId, ItemAspect[]> = {
  barbarian: [
    {
      id: 'barb_whirl_blades',
      name: '血怒风暴之威能',
      desc: '【血怒旋风斩】斩击范围扩大 45%，且旋转时每 0.35 秒向外飞射一道穿透撕裂血刃（85% 攻击伤害）。',
    },
    {
      id: 'barb_quake_leap',
      name: '裂地先祖之威能',
      desc: '【野蛮跃击】落地引发熔岩震波，对大范围敌人造成 220% 伤害并附加 1.5 秒眩晕减速。',
    },
    {
      id: 'barb_cleave_wave',
      name: '碎骨剑气之威能',
      desc: '【顺劈重斩】额外向前劈出一道远距裂地剑气波，且顺劈暴击率提高 15%。',
    },
  ],
  sorcerer: [
    {
      id: 'sorc_split_fireball',
      name: '烬灭之喉威能',
      desc: '【爆裂火球】每次施放额外分裂出 2 颗扇形烈焰火球，且爆炸半径扩大 30%！',
    },
    {
      id: 'sorc_nova_echo',
      name: '极寒回响威能',
      desc: '【极寒冰霜新星】在原地留下持续 4 秒的暴风雪漩涡，每秒对范围内敌人造成 95% 冰霜伤害。',
    },
    {
      id: 'sorc_chain_missile',
      name: '奥术洪流威能',
      desc: '【奥术飞弹】每次额外齐射 2 枚追踪奥术弹，回蓝效率提升 40%。',
    },
  ],
  rogue: [
    {
      id: 'rogue_shadow_rain',
      name: '暗影箭幕威能',
      desc: '【多重箭雨】齐射箭矢数量 +4，且所有箭矢可无限穿透路径上的全部敌人！',
    },
    {
      id: 'rogue_dash_knives',
      name: '诡诈残影威能',
      desc: '施放【暗影翻滚】时，在起点自动免费触发一次小范围【剧毒刀扇】（8 把毒刃）。',
    },
    {
      id: 'rogue_venom_burst',
      name: '猩红毒牙威能',
      desc: '你的暴击会引爆目标体内剧毒，对周围敌人造成 125% 敏捷范围毒爆伤害。',
    },
  ],
};

const UNIVERSAL_ASPECTS: ItemAspect[] = [
  {
    id: 'univ_lightning_proc',
    name: '雷霆怒意威能',
    desc: '攻击命中时有 28% 概率降下天雷，对目标及附近最多 3 名敌人造成 135% 连锁闪电伤害。',
  },
  {
    id: 'univ_barrier_ward',
    name: '不朽圣盾威能',
    desc: '生命偷取提高 4%，且满血或高血量（>70%）时总攻击伤害额外提升 22%。',
  },
];

const MYTHIC_UNIQUES: {
  name: string;
  slot: EquipSlot;
  subTypeLabel: string;
  icon: string;
  aspect: ItemAspect;
}[] = [
  {
    name: '谐角之冠 · 毁灭君王',
    slot: 'helm',
    subTypeLabel: '神话暗金头冠',
    icon: '👑',
    aspect: {
      id: 'mythic_hellfire_crown',
      name: '魔王冠冕【暗金唯一】',
      desc: '所有技能总伤害提升 35%，战斗中每 2.4 秒自动召唤一颗地狱陨石轰击附近恶魔（260% 范围伤害）！',
    },
  },
  {
    name: '玛拉的夺魂万花筒',
    slot: 'amulet',
    subTypeLabel: '神话暗金护符',
    icon: '📿',
    aspect: {
      id: 'mythic_soul_harvester',
      name: '夺魂圣契【暗金唯一】',
      desc: '击败任意敌人立即恢复 5% 最大生命，并释放 2 道追踪幽冥魂火轰击其他敌人！',
    },
  },
  {
    name: '暴君之熔火铁靴',
    slot: 'boots',
    subTypeLabel: '神话暗金战靴',
    icon: '🥾',
    aspect: {
      id: 'mythic_tyrant_treads',
      name: '熔火行者【暗金唯一】',
      desc: '移动速度额外 +22%，移动时在脚下留下烈焰火径灼烧追击怪物（每秒 110% 伤害）！',
    },
  },
];

export function formatItemDisplayName(item: Item): string {
  const growthSuffix = item.isGrowthSet && (item.growthLevel ?? 0) > 0 ? ` [成长+${item.growthLevel}阶]` : '';
  if ((item.rarity === 'mythic' || item.rarity === 'set') && item.qualityTier && item.qualityTier !== 'normal') {
    const qPrefix = item.qualityTier === 'primal' ? '【✦太古】' : '【★远古】';
    const base =
      item.name.startsWith('【✦太古】') || item.name.startsWith('【★远古】')
        ? item.name
        : `${qPrefix}${item.name}`;
    return `${base}${growthSuffix}`;
  }
  return `${item.name}${growthSuffix}`;
}

export function formatAffix(affix: ItemAffix): string {
  const prefix = affix.primalMax ? '【太古满值】' : affix.sacred ? '【神圣】' : '';
  switch (affix.type) {
    case 'flatAtk':
      return `${prefix}+${Math.round(affix.value)} 攻击力`;
    case 'pctAtk':
      return `${prefix}+${affix.value.toFixed(1)}% 伤害加成`;
    case 'flatHp':
      return `${prefix}+${Math.round(affix.value)} 最大生命`;
    case 'flatArmor':
      return `${prefix}+${Math.round(affix.value)} 护甲值`;
    case 'critRate':
      return `${prefix}+${affix.value.toFixed(1)}% 暴击率`;
    case 'critDmg':
      return `${prefix}+${affix.value.toFixed(0)}% 暴击伤害`;
    case 'atkSpeed':
      return `${prefix}+${affix.value.toFixed(1)}% 攻击速度`;
    case 'moveSpeed':
      return `${prefix}+${affix.value.toFixed(1)}% 移动速度`;
    case 'cdr':
      return `${prefix}+${affix.value.toFixed(1)}% 冷却缩减`;
    case 'lifeSteal':
      return `${prefix}+${affix.value.toFixed(1)}% 生命偷取`;
    case 'dropBonus':
      return `${prefix}+${affix.value.toFixed(0)}% 装备寻宝率`;
  }
}

let uidCounter = Date.now();
function nextUid(): string {
  uidCounter += 1;
  return `itm_${uidCounter.toString(36)}_${Math.floor(Math.random() * 9999).toString(36)}`;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRarity(
  diff: DifficultyId,
  dropBonusPct = 0,
  minRarity: Exclude<Rarity, 'set' | 'rainbow'> = 'common'
): Exclude<Rarity, 'set' | 'rainbow'> {
  const weights = { ...DIFFICULTY_CONFIGS[diff].rarityWeights };
  const luckFactor = 1 + dropBonusPct / 100;
  weights.rare *= Math.sqrt(luckFactor);
  weights.legendary *= luckFactor;
  weights.mythic *= luckFactor;

  const order: Exclude<Rarity, 'set' | 'rainbow'>[] = ['common', 'magic', 'rare', 'legendary', 'mythic'];
  const minIdx = order.indexOf(minRarity);
  for (let i = 0; i < minIdx; i++) {
    weights[order[i]] = 0;
  }

  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  if (total <= 0) return minRarity;
  let roll = Math.random() * total;
  for (const r of order) {
    roll -= weights[r];
    if (roll <= 0) return r;
  }
  return 'rare';
}

/** Souls required for a Growth Set item to advance from rank -> rank + 1 */
export function growthSoulsRequired(rank: number): number {
  return 20 + rank * 16;
}

/** Per-rank stat growth multiplier based on 普通 / ★远古 / ✦太古 quality tier! */
export function growthPctPerRank(quality?: EquipmentQuality, rarity?: Rarity): number {
  if (rarity === 'rainbow') return 0.12;
  if (quality === 'primal') return 0.105; // +10.5% all stats per rank!
  if (quality === 'ancient') return 0.07; // +7.0% all stats per rank!
  return 0.045; // +4.5% all stats per rank!
}

/** Syncs a Growth Set item's base stats up when the Hero levels up (1..50), so it NEVER becomes obsolete! */
export function syncGrowthItemToHeroLevel(item: Item, heroLevel: number): void {
  if (!item.isGrowthSet) return;
  const prevLv = item.growthSyncedHeroLv ?? 1;
  const targetLv = Math.max(prevLv, Math.min(MAX_HERO_LEVEL, heroLevel));
  if (targetLv <= prevLv) return;

  const oldBase = prevLv * 12 + 35;
  const newBase = targetLv * 12 + 35;
  const ratio = newBase / oldBase;
  item.growthSyncedHeroLv = targetLv;
  item.itemPower = Math.round(item.itemPower * ratio);
  if (item.baseAtk > 0) item.baseAtk = Math.round(item.baseAtk * ratio);
  if (item.baseArmor > 0) item.baseArmor = Math.round(item.baseArmor * ratio);
  if (item.baseHp > 0) item.baseHp = Math.round(item.baseHp * ratio);
  for (const aff of item.affixes) {
    if (
      aff.type === 'flatAtk' ||
      aff.type === 'flatHp' ||
      aff.type === 'flatArmor' ||
      aff.type === 'critDmg' ||
      aff.type === 'dropBonus'
    ) {
      aff.value = Math.max(aff.value + 1, Math.round(aff.value * ratio));
    }
  }
}

/** Feeds killed monster/Boss souls into an equipped Growth Set piece; returns number of ranks gained! */
export function feedGrowthItemSouls(item: Item, addSouls: number): number {
  if (!item.isGrowthSet || addSouls <= 0) return 0;
  item.growthLevel = item.growthLevel ?? 0;
  item.growthSouls = (item.growthSouls ?? 0) + addSouls;

  let gainedRanks = 0;
  const pct = growthPctPerRank(item.qualityTier,item.rarity);
  while (item.growthSouls >= growthSoulsRequired(item.growthLevel)) {
    item.growthSouls -= growthSoulsRequired(item.growthLevel);
    item.growthLevel += 1;
    gainedRanks += 1;

    item.itemPower = Math.max(item.itemPower + 8, Math.round(item.itemPower * (1 + pct)));
    if (item.baseAtk > 0) item.baseAtk = Math.max(item.baseAtk + 3, Math.round(item.baseAtk * (1 + pct)));
    if (item.baseArmor > 0) item.baseArmor = Math.max(item.baseArmor + 3, Math.round(item.baseArmor * (1 + pct)));
    if (item.baseHp > 0) item.baseHp = Math.max(item.baseHp + 10, Math.round(item.baseHp * (1 + pct)));
    for (const aff of item.affixes) {
      if (
        aff.type === 'flatAtk' ||
        aff.type === 'flatHp' ||
        aff.type === 'flatArmor' ||
        aff.type === 'critDmg' ||
        aff.type === 'dropBonus'
      ) {
        aff.value = Math.max(aff.value + 1, Math.round(aff.value * (1 + pct * 0.85)));
      } else {
        aff.value = Number((aff.value * (1 + pct * 0.55)).toFixed(1));
      }
    }
  }
  return gainedRanks;
}

/** Generate a BOSS Raid Exclusive Evolving Growth Set Item (with 普通 / ★远古 / ✦太古 quality tiers!) */
export function generateGrowthSetItem(opts: {
  activeClass: ClassId;
  heroLevel: number;
  raidTier?: number;
  primalOmenStacks?: number;
  forcedSlot?: EquipSlot;
  forcedQuality?: EquipmentQuality;
  smartLootSameClassChance?: number;
}): Item {
  const {
    activeClass,
    heroLevel,
    raidTier = 1,
    primalOmenStacks = 0,
    forcedSlot,
    forcedQuality,
    smartLootSameClassChance = 0.86,
  } = opts;

  let targetClass: ClassId = activeClass;
  if (Math.random() > smartLootSameClassChance) {
    const others = (['barbarian', 'sorcerer', 'rogue'] as ClassId[]).filter((c) => c !== activeClass);
    targetClass = pick(others);
  }

  const setId = CLASS_TO_GROWTH_SET[targetClass];
  const setDef = SET_DEFS[setId];
  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'amulet'];
  const slot = forcedSlot ?? pick(slots);
  const piece = setDef.pieces[slot];

  // BOSS Raid has elevated Ancient & Primal awakening odds!
  const qualityTier =
    forcedQuality ?? rollEquipmentQuality(raidTier + 6, 4, primalOmenStacks + 2);
  const qMeta = QUALITY_TIER_META[qualityTier];

  const syncLv = Math.max(10, Math.min(MAX_HERO_LEVEL, heroLevel));
  const rollVariance = qualityTier === 'primal' ? 1.1 : 0.98 + Math.random() * 0.1;
  const itemPower = Math.round(
    (syncLv * 12 + 35) * (RARITY_META.set.powerMult * 1.08) * qMeta.powerMult * rollVariance
  );

  const built = buildItemStats({
    name: piece.name,
    slot,
    subTypeLabel: piece.subType,
    icon: piece.icon,
    rarity: 'set',
    qualityTier,
    itemPower,
    reqLevel: 1, // Wearable at ANY level and grows automatically with the hero!
    classRestriction: targetClass,
    setId,
  });
  built.isGrowthSet = true;
  built.growthLevel = 0;
  built.growthSouls = 0;
  built.growthSyncedHeroLv = syncLv;
  return built;
}

/** Generate a Lv.50 Emerald Green Set Item (with 普通 / 远古 / 太古 quality tiers!) */
export function generateSetItem(opts: {
  activeClass: ClassId;
  forcedSlot?: EquipSlot;
  smartLootSameClassChance?: number;
  floor?: number;
  primalOmenStacks?: number;
  forcedQuality?: EquipmentQuality;
}): Item {
  const {
    activeClass,
    forcedSlot,
    smartLootSameClassChance = 0.84,
    floor = 1,
    primalOmenStacks = 0,
    forcedQuality,
  } = opts;
  let targetClass: ClassId = activeClass;
  if (Math.random() > smartLootSameClassChance) {
    const others = (['barbarian', 'sorcerer', 'rogue'] as ClassId[]).filter((c) => c !== activeClass);
    targetClass = pick(others);
  }

  const setId = CLASS_TO_SET[targetClass];
  const setDef = SET_DEFS[setId];
  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'amulet'];
  const slot = forcedSlot ?? pick(slots);
  const piece = setDef.pieces[slot];

  const qualityTier = forcedQuality ?? rollEquipmentQuality(floor, 4, primalOmenStacks);
  const qMeta = QUALITY_TIER_META[qualityTier];

  const reqLevel = MAX_HERO_LEVEL;
  const rollVariance = qualityTier === 'primal' ? 1.08 : 0.96 + Math.random() * 0.1;
  const itemPower = Math.round(
    (reqLevel * 12 + 30) * RARITY_META.set.powerMult * qMeta.powerMult * rollVariance
  );

  return buildItemStats({
    name: piece.name,
    slot,
    subTypeLabel: piece.subType,
    icon: piece.icon,
    rarity: 'set',
    qualityTier,
    itemPower,
    reqLevel,
    classRestriction: targetClass,
    setId,
  });
}

export function generateItem(opts: {
  monsterLevel: number;
  diff: DifficultyId;
  activeClass: ClassId;
  forcedRarity?: Rarity;
  forcedSlot?: EquipSlot;
  smartLootSameClassChance?: number;
  floor?: number;
  primalOmenStacks?: number;
  forcedQuality?: EquipmentQuality;
}): Item {
  const {
    monsterLevel,
    diff,
    activeClass,
    forcedRarity,
    forcedSlot,
    smartLootSameClassChance = 0.78,
    floor = 1,
    primalOmenStacks = 0,
    forcedQuality,
  } = opts;

  if (forcedRarity === 'rainbow') return generateRainbowItem(monsterLevel, forcedSlot);
  if (forcedRarity === 'set') {
    return generateSetItem({
      activeClass,
      forcedSlot,
      smartLootSameClassChance,
      floor,
      primalOmenStacks,
      forcedQuality,
    });
  }

  const rarity = forcedRarity ?? rollRarity(diff);
  const meta = RARITY_META[rarity];

  const qualityTier: EquipmentQuality | undefined =
    rarity === 'mythic'
      ? forcedQuality ?? rollEquipmentQuality(floor, diff, primalOmenStacks)
      : undefined;
  const qMult = qualityTier ? QUALITY_TIER_META[qualityTier].powerMult : 1.0;

  const reqLevel = Math.max(1, Math.min(MAX_HERO_LEVEL, Math.round(monsterLevel + (Math.random() * 2 - 1))));
  const variance = qualityTier === 'primal' ? 1.08 : 0.94 + Math.random() * 0.14;
  const itemPower = Math.round((reqLevel * 12 + 20) * meta.powerMult * qMult * variance);

  if (rarity === 'mythic' && !forcedSlot && Math.random() < 0.72) {
    const uniq = pick(MYTHIC_UNIQUES);
    return buildItemStats({
      name: uniq.name,
      slot: uniq.slot,
      subTypeLabel: uniq.subTypeLabel,
      icon: uniq.icon,
      rarity: 'mythic',
      qualityTier,
      itemPower,
      reqLevel,
      classRestriction: null,
      aspect: uniq.aspect,
    });
  }

  const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'amulet'];
  const slot = forcedSlot ?? pick(slots);

  let classRestriction: ClassId | null = null;
  if (slot === 'weapon' || slot === 'armor') {
    if (Math.random() < smartLootSameClassChance) {
      classRestriction = activeClass;
    } else {
      const others = (['barbarian', 'sorcerer', 'rogue'] as ClassId[]).filter((c) => c !== activeClass);
      classRestriction = pick(others);
    }
  }

  let subTypeLabel = '';
  let icon = '';
  let baseName = '';

  if (slot === 'weapon') {
    const wGroup = pick(CLASS_WEAPONS[classRestriction!]);
    subTypeLabel = wGroup.subType;
    icon = wGroup.icon;
    baseName = pick(wGroup.names);
  } else if (slot === 'armor') {
    const aGroup = CLASS_ARMORS[classRestriction!];
    subTypeLabel = aGroup.subType;
    icon = aGroup.icon;
    baseName = pick(aGroup.names);
  } else {
    const uGroup = UNIVERSAL_SLOTS[slot];
    subTypeLabel = uGroup.subType;
    icon = uGroup.icon;
    baseName = pick(uGroup.names);
  }

  let aspect: ItemAspect | undefined;
  if (rarity === 'legendary' || rarity === 'mythic') {
    const targetClass = classRestriction ?? activeClass;
    if (slot === 'weapon' || slot === 'armor' || Math.random() < 0.65) {
      aspect = pick(CLASS_ASPECTS[targetClass]);
      if (!classRestriction && (slot === 'helm' || slot === 'gloves') && Math.random() < 0.5) {
        aspect = pick(UNIVERSAL_ASPECTS);
      }
    } else {
      aspect = pick(UNIVERSAL_ASPECTS);
    }
  }

  const prefix = pick(PREFIXES[rarity]);
  const fullName =
    rarity === 'legendary' || rarity === 'mythic' ? `${prefix} · ${baseName}` : `${prefix}${baseName}`;

  return buildItemStats({
    name: fullName,
    slot,
    subTypeLabel,
    icon,
    rarity,
    qualityTier,
    itemPower,
    reqLevel,
    classRestriction,
    aspect,
  });
}

const POOL_BY_SLOT: Record<EquipSlot, AffixType[]> = {
  weapon: ['flatAtk', 'pctAtk', 'critRate', 'critDmg', 'atkSpeed', 'lifeSteal'],
  armor: ['flatHp', 'flatArmor', 'pctAtk', 'cdr', 'dropBonus', 'flatAtk'],
  helm: ['flatHp', 'flatArmor', 'cdr', 'critRate', 'dropBonus', 'pctAtk'],
  gloves: ['critRate', 'critDmg', 'atkSpeed', 'flatAtk', 'lifeSteal', 'pctAtk'],
  boots: ['moveSpeed', 'flatHp', 'flatArmor', 'cdr', 'dropBonus', 'atkSpeed'],
  amulet: ['pctAtk', 'critRate', 'critDmg', 'cdr', 'lifeSteal', 'dropBonus', 'moveSpeed'],
};

function buildItemStats(params: {
  name: string;
  slot: EquipSlot;
  subTypeLabel: string;
  icon: string;
  rarity: Rarity;
  qualityTier?: EquipmentQuality;
  itemPower: number;
  reqLevel: number;
  classRestriction: ClassId | null;
  aspect?: ItemAspect;
  setId?: SetId;
}): Item {
  const {
    name,
    slot,
    subTypeLabel,
    icon,
    rarity,
    qualityTier,
    itemPower,
    reqLevel,
    classRestriction,
    aspect,
    setId,
  } = params;
  const meta = RARITY_META[rarity];

  let baseAtk = 0;
  let baseArmor = 0;
  let baseHp = 0;

  if (slot === 'weapon') {
    baseAtk = Math.max(6, Math.round(itemPower * 0.44));
  } else if (slot === 'armor') {
    baseArmor = Math.max(8, Math.round(itemPower * 0.35));
    baseHp = Math.max(18, Math.round(itemPower * 0.88));
  } else if (slot === 'helm') {
    baseArmor = Math.max(5, Math.round(itemPower * 0.23));
    baseHp = Math.max(12, Math.round(itemPower * 0.56));
  } else if (slot === 'gloves') {
    baseAtk = Math.max(3, Math.round(itemPower * 0.15));
    baseArmor = Math.max(4, Math.round(itemPower * 0.16));
  } else if (slot === 'boots') {
    baseArmor = Math.max(4, Math.round(itemPower * 0.19));
  } else if (slot === 'amulet') {
    baseAtk = Math.max(3, Math.round(itemPower * 0.17));
    baseHp = Math.max(14, Math.round(itemPower * 0.52));
  }

  const [minAff, maxAff] = meta.affixRange;
  const isPrimal = qualityTier === 'primal';
  const isAncient = qualityTier === 'ancient';
  const affixCount = isPrimal ? 6 : minAff + Math.floor(Math.random() * (maxAff - minAff + 1));

  const candidates = [...POOL_BY_SLOT[slot]];
  const affixes: ItemAffix[] = [];

  if (slot === 'boots' && affixCount >= 2) {
    const idx = candidates.indexOf('moveSpeed');
    if (idx >= 0) {
      candidates.splice(idx, 1);
      affixes.push(rollSingleAffix('moveSpeed', itemPower, rarity, isAncient, isPrimal));
    }
  }

  while (affixes.length < affixCount && candidates.length > 0) {
    const idx = Math.floor(Math.random() * candidates.length);
    const type = candidates.splice(idx, 1)[0];
    affixes.push(rollSingleAffix(type, itemPower, rarity, isAncient, isPrimal));
  }

  const qSalvageMult = qualityTier ? QUALITY_TIER_META[qualityTier].salvageMult : 1.0;
  const sellValue = Math.round(itemPower * 0.95 * meta.powerMult * qSalvageMult);
  const salvageOre = Math.max(1, Math.round(meta.salvageOre * (1 + reqLevel * 0.08) * qSalvageMult));

  return {
    uid: nextUid(),
    name,
    slot,
    subTypeLabel,
    icon,
    rarity,
    qualityTier,
    itemPower,
    reqLevel,
    classRestriction,
    upgradeLevel: 0,
    setId,
    baseAtk,
    baseArmor,
    baseHp,
    affixes,
    aspect,
    sellValue,
    salvageOre,
  };
}

function rollSingleAffix(
  type: AffixType,
  power: number,
  rarity: Rarity,
  sacred = false,
  primalMax = false
): ItemAffix {
  const rBoost =
    (rarity === 'rainbow' ? 1.65 : rarity === 'set' ? 1.42 : rarity === 'mythic' ? 1.35 : rarity === 'legendary' ? 1.18 : 1.0) *
    (primalMax ? 1.55 : sacred ? 1.35 : 1.0);
  // Primal items ALWAYS roll 100% deterministic max perfection!
  const rand = () => (primalMax ? 1.26 : sacred ? 0.96 + Math.random() * 0.28 : 0.8 + Math.random() * 0.4);
  switch (type) {
    case 'flatAtk':
      return { type, sacred, primalMax, value: Math.max(2, Math.round(power * 0.14 * rBoost * rand())) };
    case 'pctAtk':
      return { type, sacred, primalMax, value: Number(((4 + power * 0.04) * rBoost * rand()).toFixed(1)) };
    case 'flatHp':
      return { type, sacred, primalMax, value: Math.max(10, Math.round(power * 0.65 * rBoost * rand())) };
    case 'flatArmor':
      return { type, sacred, primalMax, value: Math.max(3, Math.round(power * 0.18 * rBoost * rand())) };
    case 'critRate':
      return {
        type,
        sacred,
        primalMax,
        value: Number(Math.min(32, (2.5 + power * 0.02) * rBoost * rand()).toFixed(1)),
      };
    case 'critDmg':
      return { type, sacred, primalMax, value: Math.round((14 + power * 0.09) * rBoost * rand()) };
    case 'atkSpeed':
      return {
        type,
        sacred,
        primalMax,
        value: Number(Math.min(36, (4 + power * 0.025) * rBoost * rand()).toFixed(1)),
      };
    case 'moveSpeed':
      return {
        type,
        sacred,
        primalMax,
        value: Number(Math.min(32, (5 + power * 0.02) * rBoost * rand()).toFixed(1)),
      };
    case 'cdr':
      return {
        type,
        sacred,
        primalMax,
        value: Number(Math.min(28, (3.5 + power * 0.02) * rBoost * rand()).toFixed(1)),
      };
    case 'lifeSteal':
      return {
        type,
        sacred,
        primalMax,
        value: Number(Math.min(16, (1.4 + power * 0.009) * rBoost * rand()).toFixed(1)),
      };
    case 'dropBonus':
      return { type, sacred, primalMax, value: Math.round((8 + power * 0.055) * rBoost * rand()) };
  }
}

export function canHeroEquip(hero: HeroProfile, item: Item): { ok: boolean; reason?: string } {
  if (item.classRestriction && item.classRestriction !== hero.classId) {
    return {
      ok: false,
      reason: `职业不符（仅限 ${CLASS_DEFS[item.classRestriction].name} 穿戴）`,
    };
  }
  if (hero.level < item.reqLevel) {
    return {
      ok: false,
      reason: `人物等级不足（需要 Lv.${item.reqLevel}，当前 Lv.${hero.level}）`,
    };
  }
  return { ok: true };
}

export function upgradeCost(item: Item): { gold: number; ore: number } {
  const next = item.upgradeLevel + 1;
  const highMult = next > 5 ? 1.65 : 1.0;
  return {
    gold: Math.round((45 + item.reqLevel * 20) * next * highMult),
    ore: Math.round((3 + Math.floor(item.reqLevel * 0.35)) * next * highMult),
  };
}

export function applyUpgrade(item: Item, maxCap = 5): void {
  if (item.upgradeLevel >= maxCap) return;
  item.upgradeLevel += 1;
  item.itemPower = Math.round(item.itemPower * 1.09);
  if (item.baseAtk > 0) item.baseAtk = Math.max(item.baseAtk + 2, Math.round(item.baseAtk * 1.11));
  if (item.baseArmor > 0) item.baseArmor = Math.max(item.baseArmor + 2, Math.round(item.baseArmor * 1.11));
  if (item.baseHp > 0) item.baseHp = Math.max(item.baseHp + 6, Math.round(item.baseHp * 1.11));
  for (const aff of item.affixes) {
    if (
      aff.type === 'flatAtk' ||
      aff.type === 'flatHp' ||
      aff.type === 'flatArmor' ||
      aff.type === 'critDmg' ||
      aff.type === 'dropBonus'
    ) {
      aff.value = Math.max(aff.value + 1, Math.round(aff.value * 1.09));
    } else {
      aff.value = Number((aff.value * 1.07).toFixed(1));
    }
  }
}

export function reforgeCost(item: Item): { gold: number; ore: number } {
  const times = (item.reforgeCount ?? 0) + 1;
  return {
    gold: Math.round(650 + Math.min(5, times) * 260),
    ore: Math.round(18 + Math.min(5, times) * 7),
  };
}

export function applySacredReforge(item: Item): { upgradedQuality?: EquipmentQuality } {
  item.reforgeCount = (item.reforgeCount ?? 0) + 1;
  let upgradedQuality: EquipmentQuality | undefined;

  // Red (mythic) & Green (set) items can awaken Normal -> Ancient (20%) or Ancient -> Primal (4.5%)!
  if (item.rarity === 'mythic' || item.rarity === 'set') {
    const curQ = item.qualityTier ?? 'normal';
    if (curQ === 'normal' && Math.random() < 0.2) {
      item.qualityTier = 'ancient';
      upgradedQuality = 'ancient';
    } else if (curQ === 'ancient' && Math.random() < 0.045) {
      item.qualityTier = 'primal';
      upgradedQuality = 'primal';
    }
  }

  const meta = RARITY_META[item.rarity];
  const qMult = item.qualityTier ? QUALITY_TIER_META[item.qualityTier].powerMult : 1.0;
  const targetPower = Math.max(
    item.itemPower,
    Math.round((MAX_HERO_LEVEL * 12 + 30) * meta.powerMult * qMult * (1 + item.upgradeLevel * 0.08))
  );
  const scaleRatio = targetPower / Math.max(1, item.itemPower);
  item.itemPower = targetPower;
  if (scaleRatio > 1.02) {
    item.baseAtk = Math.round(item.baseAtk * scaleRatio);
    item.baseArmor = Math.round(item.baseArmor * scaleRatio);
    item.baseHp = Math.round(item.baseHp * scaleRatio);
  }

  const isPrimal = item.qualityTier === 'primal';
  const count = isPrimal ? 6 : Math.max(item.affixes.length, meta.affixRange[1]);
  const candidates = [...POOL_BY_SLOT[item.slot]];
  const newAffixes: ItemAffix[] = [];
  while (newAffixes.length < count && candidates.length > 0) {
    const idx = Math.floor(Math.random() * candidates.length);
    const type = candidates.splice(idx, 1)[0];
    const isSacred = isPrimal || item.qualityTier === 'ancient' || Math.random() < 0.55;
    newAffixes.push(rollSingleAffix(type, item.itemPower, item.rarity, isSacred, isPrimal));
  }
  item.affixes = newAffixes;
  return { upgradedQuality };
}

export const TEMPER_OPTIONS: { type: AffixType; label: string }[] = [
  { type: 'pctAtk', label: '毁灭铭刻 (+神圣伤害%)' },
  { type: 'critDmg', label: '裁决铭刻 (+神圣暴伤%)' },
  { type: 'critRate', label: '精准铭刻 (+神圣暴击率%)' },
  { type: 'cdr', label: '永恒铭刻 (+神圣冷却缩减%)' },
  { type: 'lifeSteal', label: '嗜血铭刻 (+神圣生命偷取%)' },
  { type: 'flatHp', label: '不朽铭刻 (+巨额最大生命)' },
];

export function applyTemperImprint(item: Item, type: AffixType): void {
  const isPrimal = item.qualityTier === 'primal';
  item.temperedAffix = rollSingleAffix(type, item.itemPower, item.rarity, true, isPrimal);
}

export function computeHeroStats(
  hero: HeroProfile,
  runeBonuses?: {
    pctAtk?: number;
    critRate?: number;
    critDmg?: number;
    atkSpeed?: number;
    moveSpeed?: number;
    cdr?: number;
    lifeSteal?: number;
    pctHp?: number;
    pctArmor?: number;
    dropBonus?: number;
    coreDmg?: number;
    coreCostRed?: number;
    archiveTempo?: number;
    deft?: boolean;
    hexExtraCrit?: number;
    hexAttackSpeed?: number;
    hexSpeed?: number;
    hexHealthPct?: number;
    hexAtkPct?: number;
    hexHealthFlat?: number;
    slowAndSteady?: boolean;
    ultDmg?: number;
  }
): ComputedStats {
  const def = CLASS_DEFS[hero.classId];
  const lv = hero.level - 1;
  const tal = hero.talents ?? {};

  let flatHp = def.baseHp + def.hpPerLevel * lv;
  let flatAtk = def.baseAtk + def.atkPerLevel * lv;
  let flatArmor = def.baseArmor + def.armorPerLevel * lv;
  let pctAtk = 0;
  let pctHp = 0;
  let pctArmor = 0;
  let critRate = def.baseCritRate + (hero.mastery?.crit ?? 0)*0.012;
  let critDmg = 1.65 + (hero.mastery?.power ?? 0)*0.03;
  let atkSpeed = 1.0;
  let moveSpeed = def.baseMoveSpeed;
  let cdr = 0;
  let lifeSteal = 0;
  let dropBonus = 0;
  let coreCostReduction = 0;
  let coreDmgMult = 1.0;
  let basicDmgMult = 1.0;
  let ultDmgMult = 1.0;

  const aspects = new Set<LegendaryAspectId>();
  const activeSetCounts: Partial<Record<SetId, number>> = {};

  const applyAff = (aff: ItemAffix) => {
    switch (aff.type) {
      case 'flatAtk':
        flatAtk += aff.value;
        break;
      case 'pctAtk':
        pctAtk += aff.value / 100;
        break;
      case 'flatHp':
        flatHp += aff.value;
        break;
      case 'flatArmor':
        flatArmor += aff.value;
        break;
      case 'critRate':
        critRate += aff.value / 100;
        break;
      case 'critDmg':
        critDmg += aff.value / 100;
        break;
      case 'atkSpeed':
        atkSpeed += aff.value / 100;
        break;
      case 'moveSpeed':
        moveSpeed *= 1 + aff.value / 100;
        break;
      case 'cdr':
        cdr += aff.value / 100;
        break;
      case 'lifeSteal':
        lifeSteal += aff.value / 100;
        break;
      case 'dropBonus':
        dropBonus += aff.value;
        break;
    }
  };

  let totalGrowthRanks = 0;
  for (const item of [...Object.values(hero.equipped),...(hero.shrine ?? []).flat()]) {
    if (!item) continue;
    if (item.isGrowthSet) {
      syncGrowthItemToHeroLevel(item, hero.level);
      totalGrowthRanks += item.growthLevel ?? 0;
    }
    flatAtk += item.baseAtk;
    flatArmor += item.baseArmor;
    flatHp += item.baseHp;
    if (item.aspect) aspects.add(item.aspect.id);
    if (item.setId) {
      activeSetCounts[item.setId] = Math.min(6,(activeSetCounts[item.setId] ?? 0) + 1);
    }
    for (const aff of item.affixes) applyAff(aff);
    if (item.temperedAffix) applyAff(item.temperedAffix);
  }

  // Class 3-Branch Talent Tree Passive Bonuses (v19)
  if (hero.classId === 'barbarian') {
    pctAtk += (tal.barb_might ?? 0) * 0.05 + (tal.barb_wastes_bleed ?? 0) * 0.06;
    pctHp += (tal.barb_might ?? 0) * 0.035 + (tal.barb_colossus_hp ?? 0) * 0.07;
    pctArmor += (tal.barb_iron ?? 0) * 0.08 + (tal.barb_colossus_hp ?? 0) * 0.06;
    lifeSteal += (tal.barb_bloodthirst ?? 0) * 0.011;
    atkSpeed += (tal.barb_bloodthirst ?? 0) * 0.035;
    coreDmgMult += (tal.barb_whirl_mastery ?? 0) * 0.1 + (tal.barb_titan_slam ?? 0) * 0.09;
    coreCostReduction += (tal.barb_whirl_mastery ?? 0) * 0.05;
    critRate += (tal.barb_crush_crit ?? 0) * 0.025;
    critDmg += (tal.barb_crush_crit ?? 0) * 0.15 + (tal.barb_wastes_bleed ?? 0) * 0.12;
    basicDmgMult += (tal.barb_crush_crit ?? 0) * 0.08 + (tal.barb_wastes_bleed ?? 0) * 0.06;
    cdr += (tal.barb_warlord ?? 0) * 0.03;
    moveSpeed *= 1 + (tal.barb_warlord ?? 0) * 0.02;
    ultDmgMult += (tal.barb_warlord ?? 0) * 0.14;
    if ((tal.barb_key_juggernaut ?? 0) > 0) {
      pctHp += 0.45;
      pctArmor += 0.6;
      lifeSteal += 0.08;
    }
  } else if (hero.classId === 'sorcerer') {
    pctAtk += (tal.sorc_intellect ?? 0) * 0.055 + (tal.sorc_star_link ?? 0) * 0.055;
    cdr += (tal.sorc_focus ?? 0) * 0.026 + (tal.sorc_star_link ?? 0) * 0.02;
    critRate += (tal.sorc_focus ?? 0) * 0.022;
    pctHp += (tal.sorc_ward ?? 0) * 0.05 + (tal.sorc_cosmos_mind ?? 0) * 0.06;
    pctArmor += (tal.sorc_ward ?? 0) * 0.07;
    lifeSteal += (tal.sorc_ward ?? 0) * 0.01;
    coreDmgMult += (tal.sorc_pyro ?? 0) * 0.11 + (tal.sorc_meteor_fuel ?? 0) * 0.08;
    coreCostReduction += (tal.sorc_pyro ?? 0) * 0.05;
    critDmg += (tal.sorc_cryo ?? 0) * 0.16 + (tal.sorc_meteor_fuel ?? 0) * 0.14;
    ultDmgMult += (tal.sorc_cryo ?? 0) * 0.14;
    atkSpeed += (tal.sorc_aether ?? 0) * 0.04 + (tal.sorc_cosmos_mind ?? 0) * 0.03;
    moveSpeed *= 1 + (tal.sorc_aether ?? 0) * 0.022;
    basicDmgMult += (tal.sorc_aether ?? 0) * 0.09;
  } else {
    pctAtk += (tal.rogue_agility ?? 0) * 0.05 + (tal.rogue_trap_powder ?? 0) * 0.055;
    atkSpeed += (tal.rogue_agility ?? 0) * 0.035 + (tal.rogue_blade_tempo ?? 0) * 0.04;
    critRate += (tal.rogue_lethal ?? 0) * 0.026 + (tal.rogue_eagle_eye ?? 0) * 0.022;
    critDmg += (tal.rogue_lethal ?? 0) * 0.14 + (tal.rogue_eagle_eye ?? 0) * 0.14;
    moveSpeed *= 1 + (tal.rogue_shadowstep ?? 0) * 0.024;
    lifeSteal += (tal.rogue_shadowstep ?? 0) * 0.012 + (tal.rogue_blade_tempo ?? 0) * 0.011;
    pctHp += (tal.rogue_shadowstep ?? 0) * 0.04 + (tal.rogue_trap_powder ?? 0) * 0.045;
    coreDmgMult += (tal.rogue_volley_mastery ?? 0) * 0.1 + (tal.rogue_ambush ?? 0) * 0.09;
    coreCostReduction += (tal.rogue_volley_mastery ?? 0) * 0.05;
    basicDmgMult += (tal.rogue_venom_edge ?? 0) * 0.11;
    ultDmgMult += (tal.rogue_venom_edge ?? 0) * 0.11 + (tal.rogue_ambush ?? 0) * 0.09;
    pctArmor += (tal.rogue_venom_edge ?? 0) * 0.05;
    cdr += (tal.rogue_ambush ?? 0) * 0.03;
    if ((tal.rogue_key_nightlord ?? 0) > 0) {
      cdr += 0.18;
      moveSpeed *= 1.18;
      critDmg += 0.65;
    }
  }

  // Green Set 2-Piece Stat Bonuses
  if ((activeSetCounts.barb_wastes ?? 0) >= 2) {
    pctAtk += 0.65;
    pctHp += 0.35;
  }
  if ((activeSetCounts.sorc_talrasha ?? 0) >= 2) {
    pctAtk += 0.7;
    cdr += 0.2;
  }
  if ((activeSetCounts.rogue_shadow ?? 0) >= 2) {
    critRate += 0.2;
    critDmg += 0.85;
    pctAtk += 0.6;
  }

  // BOSS Raid Exclusive Growth Sets (2-Piece / 4-Piece Scaling / 6-Piece Awakening)!
  if ((activeSetCounts.barb_growth ?? 0) >= 2) {
    pctAtk += 0.85;
    pctHp += 0.5;
    pctArmor += 0.5;
  }
  if ((activeSetCounts.barb_growth ?? 0) >= 4) {
    pctAtk += totalGrowthRanks * 0.07;
    critDmg += totalGrowthRanks * 0.03;
  }
  if ((activeSetCounts.barb_growth ?? 0) >= 6) {
    pctAtk += 1.4;
  }

  if ((activeSetCounts.sorc_growth ?? 0) >= 2) {
    pctAtk += 0.9;
    cdr += 0.24;
  }
  if ((activeSetCounts.sorc_growth ?? 0) >= 4) {
    pctAtk += totalGrowthRanks * 0.075;
    critDmg += totalGrowthRanks * 0.03;
  }
  if ((activeSetCounts.sorc_growth ?? 0) >= 6) {
    pctAtk += 1.45;
  }

  if ((activeSetCounts.rogue_growth ?? 0) >= 2) {
    critRate += 0.24;
    critDmg += 1.0;
    pctAtk += 0.75;
  }
  if ((activeSetCounts.rogue_growth ?? 0) >= 4) {
    pctAtk += totalGrowthRanks * 0.075;
    critDmg += totalGrowthRanks * 0.035;
  }
  if ((activeSetCounts.rogue_growth ?? 0) >= 6) {
    pctAtk += 1.4;
    atkSpeed += 0.45;
  }

  pctAtk += inscription(hero,0) * 0.05;
  pctHp += inscription(hero,1) * 0.06;
  critDmg += inscription(hero,2) * 0.08;
  atkSpeed += inscription(hero,3) * 0.04;
  const ascension = [0,0];
  for (const item of Object.values(hero.equipped)) if (item?.ascension !== undefined) ascension[item.ascension]++;
  if (hero.classId === 'barbarian' && ascension[0]>=2) pctAtk += 0.35;
  if (hero.classId !== 'rogue' && ascension[1]>=2) coreDmgMult += 0.40;
  if (hero.classId === 'rogue' && ascension[0]>=2) critDmg += 0.90;
  if (hero.classId === 'rogue' && ascension[1]>=2) atkSpeed += 0.24;
  const tempo = runeBonuses?.archiveTempo ?? 0;
  atkSpeed += tempo * 0.08;
  coreCostReduction += tempo * 0.03;
  const prism = activeSetCounts.prism_set ?? 0;
  if (hero.wing) { pctAtk += hero.wing.kind === 1 ? 0.42 : 0.24; pctHp += 0.2; }
  if (prism >= 2) pctHp += 0.5;
  if (prism >= 4) coreDmgMult += 1;
  // Rainbow Unique Aspect stat bonuses (Option B: per-item build diversity!)
  if (aspects.has('rainbow_echo_hex')) {
    cdr += 0.12;
    atkSpeed += 0.2;
  }
  if (aspects.has('rainbow_barb_titan') && hero.classId === 'barbarian') {
    pctAtk += 0.35;
  }
  if (aspects.has('rainbow_rogue_volley') && hero.classId === 'rogue') {
    critDmg += 0.65;
    pctAtk += 0.25;
  }
  coreDmgMult += (hero.permanentRunes?.prism_fury ?? 0)*0.35;
  pctHp += (hero.permanentRunes?.prism_ward ?? 0)*0.40;
  atkSpeed += (hero.permanentRunes?.prism_haste ?? 0)*0.22;
  cdr += (hero.permanentRunes?.prism_haste ?? 0)*0.10;
  dropBonus += (hero.permanentRunes?.prism_reap ?? 0)*45;
  const pet = hero.activePet;
  if (hero.level >= 50 && pet && hero.pets?.[pet]) pctAtk += PETS[pet].bonus * hero.pets[pet]!;
  if (aspects.has('mythic_hellfire_crown')) pctAtk += 0.35;
  if (aspects.has('univ_barrier_ward')) lifeSteal += 0.04;
  if (aspects.has('mythic_tyrant_treads')) moveSpeed *= 1.22;

  if (runeBonuses) {
    pctAtk += runeBonuses.pctAtk ?? 0;
    critRate += runeBonuses.critRate ?? 0;
    critDmg += runeBonuses.critDmg ?? 0;
    atkSpeed += runeBonuses.atkSpeed ?? 0;
    moveSpeed *= 1 + (runeBonuses.moveSpeed ?? 0);
    cdr += runeBonuses.cdr ?? 0;
    lifeSteal += runeBonuses.lifeSteal ?? 0;
    pctHp += runeBonuses.pctHp ?? 0;
    pctArmor += runeBonuses.pctArmor ?? 0;
    dropBonus += runeBonuses.dropBonus ?? 0;
    coreDmgMult += runeBonuses.coreDmg ?? 0;
    coreCostReduction += runeBonuses.coreCostRed ?? 0;
    ultDmgMult += runeBonuses.ultDmg ?? 0;
  }

  // ===== Stat Cap & Automatic Overflow Conversion System =====
  const cappedStats = new Set<string>();
  const overflowConversions: OverflowConversionInfo[] = [];

  critRate += runeBonuses?.hexExtraCrit ?? 0;
  atkSpeed += runeBonuses?.hexAttackSpeed ?? 0;
  moveSpeed += runeBonuses?.hexSpeed ?? 0;
  pctHp += runeBonuses?.hexHealthPct ?? 0;
  pctAtk += runeBonuses?.hexAtkPct ?? 0;
  flatHp += runeBonuses?.hexHealthFlat ?? 0;
  const CRIT_CAP = 1.0;
  if (critRate >= CRIT_CAP) {
    cappedStats.add('critRate');
    const excess = critRate - CRIT_CAP;
    critRate = CRIT_CAP;
    if (excess >= 0.002) {
      const gainedCritDmg = excess * 2.5;
      critDmg += gainedCritDmg;
      overflowConversions.push({
        statKey: 'critRate',
        label: '暴击几率',
        overflowText: `+${(excess * 100).toFixed(1)}%`,
        bonusText: `+${Math.round(gainedCritDmg * 100)}% 暴击伤害`,
      });
    }
  }

  const CDR_CAP = 0.65;
  if (cdr >= CDR_CAP) {
    cappedStats.add('cdr');
    const excess = cdr - CDR_CAP;
    cdr = CDR_CAP;
    if (excess >= 0.002) {
      const gainedAtkPct = excess * 1.8;
      pctAtk += gainedAtkPct;
      overflowConversions.push({
        statKey: 'cdr',
        label: '冷却缩减',
        overflowText: `+${(excess * 100).toFixed(1)}%`,
        bonusText: `+${(gainedAtkPct * 100).toFixed(1)}% 攻击伤害`,
      });
    }
  }

  if (runeBonuses?.deft) atkSpeed += 0.35;
  if (runeBonuses?.slowAndSteady) {
    pctAtk += Math.max(0,atkSpeed-1)*1.25;
    atkSpeed = 1;
  }
  const ASPD_CAP = 3.0;
  if (atkSpeed >= ASPD_CAP) {
    cappedStats.add('atkSpeed');
    const excess = atkSpeed - ASPD_CAP;
    atkSpeed = ASPD_CAP;
    if (excess >= 0.005) {
      const gainedAtkPct = excess * 1.5;
      pctAtk += gainedAtkPct;
      overflowConversions.push({
        statKey: 'atkSpeed',
        label: '攻击速度',
        overflowText: `+${Math.round(excess * 100)}%`,
        bonusText: `+${(gainedAtkPct * 100).toFixed(1)}% 攻击伤害`,
      });
    }
  }

  const MSPD_CAP = 12.0;
  if (moveSpeed >= MSPD_CAP) {
    cappedStats.add('moveSpeed');
    const excess = moveSpeed - MSPD_CAP;
    moveSpeed = MSPD_CAP;
    if (excess >= 0.05) {
      const gainedCritDmg = excess * 0.4;
      critDmg += gainedCritDmg;
      overflowConversions.push({
        statKey: 'moveSpeed',
        label: '移动速度',
        overflowText: `+${excess.toFixed(1)}`,
        bonusText: `+${Math.round(gainedCritDmg * 100)}% 暴击伤害`,
      });
    }
  }

  const LIFESTEAL_CAP = 0.4;
  if (lifeSteal >= LIFESTEAL_CAP) {
    cappedStats.add('lifeSteal');
    const excess = lifeSteal - LIFESTEAL_CAP;
    lifeSteal = LIFESTEAL_CAP;
    if (excess >= 0.002) {
      const gainedHpPct = excess * 2.5;
      pctHp += gainedHpPct;
      overflowConversions.push({
        statKey: 'lifeSteal',
        label: '生命偷取',
        overflowText: `+${(excess * 100).toFixed(1)}%`,
        bonusText: `+${(gainedHpPct * 100).toFixed(1)}% 最大生命`,
      });
    }
  }

  const COST_RED_CAP = 0.5;
  if (coreCostReduction >= COST_RED_CAP) {
    cappedStats.add('coreCostReduction');
    const excess = coreCostReduction - COST_RED_CAP;
    coreCostReduction = COST_RED_CAP;
    if (excess >= 0.002) {
      const gainedCore = excess * 1.5;
      coreDmgMult += gainedCore;
      overflowConversions.push({
        statKey: 'coreCostReduction',
        label: '技能减耗',
        overflowText: `+${(excess * 100).toFixed(1)}%`,
        bonusText: `+${(gainedCore * 100).toFixed(1)}% 核心技能伤害`,
      });
    }
  }

  const finalArmor = Math.round(flatArmor * (1 + pctArmor));
  const DR_CAP = 0.8;
  const armorDenom = 85 + hero.level * 13;
  const armorAtCap = Math.ceil((DR_CAP / (1 - DR_CAP)) * armorDenom);
  let damageReduction = finalArmor / (finalArmor + armorDenom) + (hero.mastery?.guard ?? 0)*0.0025;
  if (damageReduction >= DR_CAP) {
    cappedStats.add('damageReduction');
    damageReduction = DR_CAP;
    const excessArmor = Math.max(0, finalArmor - armorAtCap);
    if (excessArmor >= 5) {
      const gainedAtkPct = (excessArmor / 25) * 0.01;
      pctAtk += gainedAtkPct;
      overflowConversions.push({
        statKey: 'damageReduction',
        label: '全伤害减免',
        overflowText: `溢出 ${excessArmor} 护甲`,
        bonusText: `+${(gainedAtkPct * 100).toFixed(1)}% 攻击伤害`,
      });
    }
  }

  return {
    maxHp: Math.round(flatHp * (1 + pctHp)),
    atk: Math.round(flatAtk * (1 + pctAtk) * (prism >= 6 ? 2 : 1)),
    armor: finalArmor,
    damageReduction,
    critRate,
    critDmg,
    atkSpeed,
    moveSpeed,
    cdr,
    lifeSteal,
    dropBonus,
    coreCostReduction,
    coreDmgMult,
    basicDmgMult,
    ultDmgMult,
    aspects,
    activeSetCounts,
    talents: tal,
    cappedStats,
    overflowConversions,
  };
}
