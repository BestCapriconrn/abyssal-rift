import { DifficultyId, Rarity } from '../types';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  roman: string;
  recLevel: string;
  color: string;
  desc: string;
  baseMonsterLevelOffset: number;
  hpMult: number;
  atkMult: number;
  eliteAffixCount: number;
  eliteChance: number;
  xpGoldMult: number;
  dropRateMult: number;
  rarityWeights: Record<Exclude<Rarity, 'set' | 'rainbow'>, number>;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  1: {
    id: 1,
    name: '冒险者',
    roman: 'I',
    recLevel: '推荐 Lv.1 ~ Lv.14',
    color: '#c8d0dc',
    desc: '适合初期开荒，怪物随人物等级与层数同步成长，小概率爆出传奇橙装。',
    baseMonsterLevelOffset: 0,
    hpMult: 1.0,
    atkMult: 1.0,
    eliteAffixCount: 1,
    eliteChance: 0.13,
    xpGoldMult: 1.25,
    dropRateMult: 1.0,
    rarityWeights: {
      common: 46,
      magic: 35,
      rare: 16.5,
      legendary: 2.5,
      mythic: 0,
    },
  },
  2: {
    id: 2,
    name: '老兵',
    roman: 'II',
    recLevel: '推荐 Lv.13 ~ Lv.26',
    color: '#4da6ff',
    desc: '恶魔血量与凶残度显著提升，精英携带双词缀，开始掉落红色暗金装备！',
    baseMonsterLevelOffset: 8,
    hpMult: 2.3,
    atkMult: 1.55,
    eliteAffixCount: 2,
    eliteChance: 0.17,
    xpGoldMult: 2.2,
    dropRateMult: 1.38,
    rarityWeights: {
      common: 24,
      magic: 40,
      rare: 28,
      legendary: 7.2,
      mythic: 0.8,
    },
  },
  3: {
    id: 3,
    name: '噩梦',
    roman: 'III',
    recLevel: '推荐 Lv.25 ~ Lv.38',
    color: '#f5b942',
    desc: '深渊全面狂暴化，高护甲血牛恶魔成群压境，传奇与红装(暗金)高频产出！',
    baseMonsterLevelOffset: 18,
    hpMult: 4.6,
    atkMult: 2.35,
    eliteAffixCount: 2,
    eliteChance: 0.22,
    xpGoldMult: 3.8,
    dropRateMult: 1.85,
    rarityWeights: {
      common: 6,
      magic: 33,
      rare: 41,
      legendary: 16.8,
      mythic: 3.2,
    },
  },
  4: {
    id: 4,
    name: '折磨',
    roman: 'IV',
    recLevel: '推荐 Lv.38 ~ Lv.50',
    color: '#ff4242',
    desc: '炼狱级高强度对抗！大幅提升红装爆率及【远古 / 太古】神装觉醒权重！',
    baseMonsterLevelOffset: 30,
    hpMult: 9.2,
    atkMult: 3.5,
    eliteAffixCount: 3,
    eliteChance: 0.28,
    xpGoldMult: 6.5,
    dropRateMult: 2.5,
    rarityWeights: {
      common: 0,
      magic: 16,
      rare: 45,
      legendary: 31,
      mythic: 8.0,
    },
  },
};

/**
 * Dynamic Monster HP Scaling:
 * Scales smoothly with BOTH Hero Level (1..50) AND exponential Tower Floor depth,
 * preventing geared/high-level heroes from trivially 1-shotting everything!
 */
export function calcMonsterHp(
  baseHp: number,
  riftFloor: number,
  diff: DifficultyId,
  heroLevel = 1,
  isEndgameSanctum = false,
  isBossRaid = false
): number {
  if (isBossRaid) {
    // Dedicated BOSS Raid Dungeon: Fiercely elevated toughness scaling with Hero Level + Raid Tier!
    const effLv = Math.max(heroLevel, 12 + (riftFloor - 1) * 4);
    const lvScale =
      1 + 0.42 * (effLv - 1) + 0.064 * Math.pow(effLv - 1, 2) + 0.003 * Math.pow(effLv - 1, 3);
    const depth = Math.max(0, riftFloor - 1);
    const tierExp = Math.pow(1.28, Math.min(5, depth)) *
      Math.pow(1.20, Math.max(0, Math.min(69, depth) - 5)) *
      Math.pow(1.19, Math.max(0, depth - 69));
    const diffBoost = 1 + (diff - 1) * 0.65;
    return Math.round(baseHp * 3.1 * lvScale * tierExp * diffBoost * 2.2);
  }

  if (isEndgameSanctum) {
    // Lv.50 Endgame Emerald Set Sanctum: calibrated against Lv.50 Set + Reforge + Talent + Permanent Blessings!
    const lv50Base = 1 + 0.4 * 50 + 0.06 * 2500 + 0.0028 * 125000; // ~521x
    const floorExp = Math.pow(1.24, Math.max(0, riftFloor - 1));
    return Math.round(baseHp * 1.75 * lv50Base * 14.5 * floorExp);
  }

  const cfg = DIFFICULTY_CONFIGS[diff];
  const effLv = Math.max(heroLevel, 1 + cfg.baseMonsterLevelOffset + Math.floor((riftFloor - 1) * 1.1));
  const lvScale = 1 + 0.36 * (effLv - 1) + 0.052 * Math.pow(effLv - 1, 2) + 0.0022 * Math.pow(effLv - 1, 3);
  const floorExp = Math.pow(1.17, Math.max(0, riftFloor - 1));
  return Math.round(baseHp * 1.65 * lvScale * floorExp * cfg.hpMult);
}

export function calcMonsterAtk(
  baseAtk: number,
  riftFloor: number,
  diff: DifficultyId,
  heroLevel = 1,
  isEndgameSanctum = false,
  isBossRaid = false
): number {
  if (isBossRaid) {
    const effLv = Math.max(heroLevel, 12 + (riftFloor - 1) * 3);
    const lvScale = 1 + 0.3 * (effLv - 1) + 0.018 * Math.pow(effLv - 1, 2);
    const tierExp = Math.pow(1.14, Math.max(0, riftFloor - 1));
    const diffBoost = 1 + (diff - 1) * 0.35;
    return Math.round(baseAtk * 1.75 * lvScale * tierExp * diffBoost * 1.25);
  }

  if (isEndgameSanctum) {
    const floorExp = Math.pow(1.12, Math.max(0, riftFloor - 1));
    return Math.round(baseAtk * 72 * floorExp);
  }

  const cfg = DIFFICULTY_CONFIGS[diff];
  const effLv = Math.max(heroLevel, 1 + cfg.baseMonsterLevelOffset + Math.floor((riftFloor - 1) * 0.9));
  const lvScale = 1 + 0.24 * (effLv - 1) + 0.012 * Math.pow(effLv - 1, 2);
  const floorExp = Math.pow(1.09, Math.max(0, riftFloor - 1));
  return Math.round(baseAtk * 1.2 * lvScale * floorExp * cfg.atkMult);
}
