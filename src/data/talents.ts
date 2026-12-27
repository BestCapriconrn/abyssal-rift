import { ClassId, HeroProfile } from '../types';

export type TalentBranchId = 'a' | 'b' | 'c';

export interface TalentNodeDef {
  id: string;
  classId: ClassId;
  branch: TalentBranchId;
  branchName: string;
  tier: 1 | 2 | 3; // Tier 1: req 0 pts in branch, Tier 2: req 8 pts in branch, Tier 3: req 18 pts in branch (exclusive capstone!)
  reqPointsSpent: number;
  name: string;
  icon: string;
  maxRank: number;
  desc: (rank: number) => string;
}

export const BRANCH_META: Record<ClassId, Record<TalentBranchId, { name: string; color: string; setHint: string }>> = {
  barbarian: {
    a: { name: '旋风荒原系', color: '#f97316', setHint: '契合【荒原之怒套装】· 高频旋风斩拉扯吸血' },
    b: { name: '泰坦重锤系', color: '#ef4444', setHint: '契合【噬魂成长套装】· 暴力暴击与地震爆发' },
    c: { name: '不朽战神系', color: '#facc15', setHint: '契合【高层讨伐坦度】· 铁甲减伤与战吼循环' },
  },
  sorcerer: {
    a: { name: '烈焰陨星系', color: '#f97316', setHint: '契合【塔拉夏法理套】· 火球连发与陨石轰炸' },
    b: { name: '极寒雷链系', color: '#38bdf8', setHint: '契合【雷链导体专精】· 冻结碎冰与高频感电' },
    c: { name: '星灵召唤系', color: '#c084fc', setHint: '契合【星界创世成长套】· 星灵军团与秘法护盾' },
  },
  rogue: {
    a: { name: '暗影箭幕系', color: '#34d399', setHint: '契合【暗影邪渎套装】· 远距狙杀与多重齐射' },
    b: { name: '剧毒刀舞系', color: '#a3e635', setHint: '契合【近战刀扇爆发】· 闪现毒刃与高频暴击' },
    c: { name: '伏击诡雷系', color: '#c084fc', setHint: '契合【弑神夜皇成长套】· 裂刃陷阱与极限急速' },
  },
};

/**
 * Redesigned 3-Branch Build-Defining Talent Trees (Lv.1..50 = 50 total points vs ~100+ investable ranks!)
 * Players can NO longer max out everything — you must genuinely commit to a main branch + hybrid splash!
 */
export const TALENT_TREES: Record<ClassId, TalentNodeDef[]> = {
  barbarian: [
    // Branch A: 旋风荒原系 (31 pts total)
    {
      id: 'barb_bloodthirst', classId: 'barbarian', branch: 'a', branchName: '旋风荒原系', tier: 1, reqPointsSpent: 0,
      name: '嗜血狂战', icon: '💢', maxRank: 10,
      desc: (r) => `生命偷取 +${(r * 1.1).toFixed(1)}%，攻击挥砍速度 +${r * 3.5}%。`,
    },
    {
      id: 'barb_whirl_mastery', classId: 'barbarian', branch: 'a', branchName: '旋风荒原系', tier: 2, reqPointsSpent: 8,
      name: '飓风撕裂专精', icon: '🌪️', maxRank: 10,
      desc: (r) => `【血怒旋风斩】伤害 +${r * 10}%，怒气消耗降低 ${Math.min(50, r * 5)}%。`,
    },
    {
      id: 'barb_wastes_bleed', classId: 'barbarian', branch: 'a', branchName: '旋风荒原系', tier: 2, reqPointsSpent: 8,
      name: '荒原血刃', icon: '🩸', maxRank: 10,
      desc: (r) => `旋风与普攻总伤害 +${r * 6}%，暴击伤害 +${r * 12}%。`,
    },
    {
      id: 'barb_key_endless_fury', classId: 'barbarian', branch: 'a', branchName: '旋风荒原系', tier: 3, reqPointsSpent: 18,
      name: '【核心】血怒永动', icon: '👑', maxRank: 1,
      desc: () => `任何暴击立即回复 6 点怒气；怒气高于 50 时总攻击伤害额外 +30%！`,
    },

    // Branch B: 泰坦重锤系 (31 pts total)
    {
      id: 'barb_might', classId: 'barbarian', branch: 'b', branchName: '泰坦重锤系', tier: 1, reqPointsSpent: 0,
      name: '蛮荒巨力', icon: '💪', maxRank: 10,
      desc: (r) => `力量强化：总攻击伤害 +${r * 5}%，最大生命值 +${r * 3.5}%。`,
    },
    {
      id: 'barb_crush_crit', classId: 'barbarian', branch: 'b', branchName: '泰坦重锤系', tier: 2, reqPointsSpent: 8,
      name: '碎颅重击', icon: '⚔️', maxRank: 10,
      desc: (r) => `暴击几率 +${(r * 2.5).toFixed(1)}%，暴击伤害 +${r * 15}%，顺劈伤害 +${r * 8}%。`,
    },
    {
      id: 'barb_titan_slam', classId: 'barbarian', branch: 'b', branchName: '泰坦重锤系', tier: 2, reqPointsSpent: 8,
      name: '裂地冲击', icon: '⚒️', maxRank: 10,
      desc: (r) => `核心技能伤害 +${r * 9}%，对精英与 BOSS 压制力大幅增强。`,
    },
    {
      id: 'barb_key_quake', classId: 'barbarian', branch: 'b', branchName: '泰坦重锤系', tier: 3, reqPointsSpent: 18,
      name: '【核心】泰坦震地', icon: '🌋', maxRank: 1,
      desc: () => `每施放 4 次【旋风斩】或【顺劈重斩】，脚下引爆熔岩震波造成 210% 范围伤害！`,
    },

    // Branch C: 不朽战神系 (31 pts total)
    {
      id: 'barb_iron', classId: 'barbarian', branch: 'c', branchName: '不朽战神系', tier: 1, reqPointsSpent: 0,
      name: '钢铁之躯', icon: '🛡️', maxRank: 10,
      desc: (r) => `重甲精通：护甲值 +${r * 8}%，受击时回复 ${r * 2} 点怒气。`,
    },
    {
      id: 'barb_warlord', classId: 'barbarian', branch: 'c', branchName: '不朽战神系', tier: 2, reqPointsSpent: 8,
      name: '不屈战吼', icon: '🔥', maxRank: 10,
      desc: (r) => `全技能冷却缩减 +${(r * 3).toFixed(1)}%，移速 +${(r * 2).toFixed(1)}%，大招伤害 +${r * 14}%。`,
    },
    {
      id: 'barb_colossus_hp', classId: 'barbarian', branch: 'c', branchName: '不朽战神系', tier: 2, reqPointsSpent: 8,
      name: '不朽血脉', icon: '❤️', maxRank: 10,
      desc: (r) => `最大生命值 +${r * 7}%，护甲值 +${r * 6}%。`,
    },
    {
      id: 'barb_key_juggernaut', classId: 'barbarian', branch: 'c', branchName: '不朽战神系', tier: 3, reqPointsSpent: 18,
      name: '【核心】无畏壁垒', icon: '🏰', maxRank: 1,
      desc: () => `最大生命额外 +45%、护甲 +60%、生命偷取 +8%，稳站百阶讨伐前线！`,
    },
  ],

  sorcerer: [
    // Branch A: 烈焰陨星系 (31 pts total)
    {
      id: 'sorc_intellect', classId: 'sorcerer', branch: 'a', branchName: '烈焰陨星系', tier: 1, reqPointsSpent: 0,
      name: '奥术博学', icon: '🔮', maxRank: 10,
      desc: (r) => `全元素技能伤害 +${r * 5.5}%，法力每秒自然回复 +${r * 9}%。`,
    },
    {
      id: 'sorc_pyro', classId: 'sorcerer', branch: 'a', branchName: '烈焰陨星系', tier: 2, reqPointsSpent: 8,
      name: '炎爆增幅', icon: '🔥', maxRank: 10,
      desc: (r) => `【爆裂火球】伤害 +${r * 11}%，法力消耗降低 ${Math.min(50, r * 5)}%。`,
    },
    {
      id: 'sorc_meteor_fuel', classId: 'sorcerer', branch: 'a', branchName: '烈焰陨星系', tier: 2, reqPointsSpent: 8,
      name: '天火焚城', icon: '💥', maxRank: 10,
      desc: (r) => `核心技能伤害 +${r * 8}%，暴击伤害 +${r * 14}%。`,
    },
    {
      id: 'sorc_key_overload', classId: 'sorcerer', branch: 'a', branchName: '烈焰陨星系', tier: 3, reqPointsSpent: 18,
      name: '【核心】元素过载', icon: '☄️', maxRank: 1,
      desc: () => `施放【爆裂火球】时 38% 概率返还全部法力，并召唤追踪奥术流星（220% 范围伤害）！`,
    },

    // Branch B: 极寒雷链系 (31 pts total)
    {
      id: 'sorc_focus', classId: 'sorcerer', branch: 'b', branchName: '极寒雷链系', tier: 1, reqPointsSpent: 0,
      name: '元素专注', icon: '⚡', maxRank: 10,
      desc: (r) => `全技能冷却缩减 +${(r * 2.6).toFixed(1)}%，法术暴击率 +${(r * 2.2).toFixed(1)}%。`,
    },
    {
      id: 'sorc_cryo', classId: 'sorcerer', branch: 'b', branchName: '极寒雷链系', tier: 2, reqPointsSpent: 8,
      name: '极寒刺骨', icon: '❄️', maxRank: 10,
      desc: (r) => `暴击伤害 +${r * 16}%，【极寒冰霜新星】大招伤害 +${r * 14}%。`,
    },
    {
      id: 'sorc_aether', classId: 'sorcerer', branch: 'b', branchName: '极寒雷链系', tier: 2, reqPointsSpent: 8,
      name: '虚空谐振', icon: '✨', maxRank: 10,
      desc: (r) => `施法攻速 +${r * 4}%，移速 +${(r * 2.2).toFixed(1)}%，【奥术飞弹】伤害 +${r * 9}%。`,
    },
    {
      id: 'sorc_key_zero', classId: 'sorcerer', branch: 'b', branchName: '极寒雷链系', tier: 3, reqPointsSpent: 18,
      name: '【核心】绝对零度', icon: '🧊', maxRank: 1,
      desc: () => `命中附带寒冷并增伤 35%。冰霜新星标记敌人后，下一次火球引爆额外造成 50% 伤害！`,
    },

    // Branch C: 星灵召唤系 (31 pts total)
    {
      id: 'sorc_ward', classId: 'sorcerer', branch: 'c', branchName: '星灵召唤系', tier: 1, reqPointsSpent: 0,
      name: '秘法屏障', icon: '💠', maxRank: 10,
      desc: (r) => `最大生命值 +${r * 5}%，护甲值 +${r * 7}%，生命偷取 +${(r * 1.0).toFixed(1)}%。`,
    },
    {
      id: 'sorc_star_link', classId: 'sorcerer', branch: 'c', branchName: '星灵召唤系', tier: 2, reqPointsSpent: 8,
      name: '星灵共振', icon: '🌟', maxRank: 10,
      desc: (r) => `总攻击伤害 +${r * 5.5}%，冷却缩减 +${(r * 2.0).toFixed(1)}%，强化星灵输出。`,
    },
    {
      id: 'sorc_cosmos_mind', classId: 'sorcerer', branch: 'c', branchName: '星灵召唤系', tier: 2, reqPointsSpent: 8,
      name: '星界永生', icon: '🛡️', maxRank: 10,
      desc: (r) => `最大生命 +${r * 6}%，攻速 +${(r * 3).toFixed(1)}%，提升召唤与续航节奏。`,
    },
    {
      id: 'sorc_key_familiars', classId: 'sorcerer', branch: 'c', branchName: '星灵召唤系', tier: 3, reqPointsSpent: 18,
      name: '【核心】星灵契约', icon: '🔮', maxRank: 1,
      desc: () => `核心技能改为召唤常驻星灵仆从（基础 3 只，彩虹套与召唤海克斯最高扩至 12 只；除非被怪物击杀否则永久存在，满编再放右键可治疗最残血星灵）！`,
    },
  ],

  rogue: [
    // Branch A: 暗影箭幕系 (31 pts total)
    {
      id: 'rogue_agility', classId: 'rogue', branch: 'a', branchName: '暗影箭幕系', tier: 1, reqPointsSpent: 0,
      name: '猎魔敏锐', icon: '🏹', maxRank: 10,
      desc: (r) => `总攻击伤害 +${r * 5}%，射击攻速 +${r * 3.5}%。`,
    },
    {
      id: 'rogue_volley_mastery', classId: 'rogue', branch: 'a', branchName: '暗影箭幕系', tier: 2, reqPointsSpent: 8,
      name: '箭幕专精', icon: '🌧️', maxRank: 10,
      desc: (r) => `【多重箭雨】伤害 +${r * 10}%，能量消耗降低 ${Math.min(50, r * 5)}%。`,
    },
    {
      id: 'rogue_eagle_eye', classId: 'rogue', branch: 'a', branchName: '暗影箭幕系', tier: 2, reqPointsSpent: 8,
      name: '鹰眼贯穿', icon: '🎯', maxRank: 10,
      desc: (r) => `暴击率 +${(r * 2.2).toFixed(1)}%，暴击伤害 +${r * 14}%。`,
    },
    {
      id: 'rogue_key_deadeye', classId: 'rogue', branch: 'a', branchName: '暗影箭幕系', tier: 3, reqPointsSpent: 18,
      name: '【核心】暗影鹰眼', icon: '🦅', maxRank: 1,
      desc: () => `暴击额外回能 5 点，且攻击距离超过 4 格的敌人时造成 132% 独立伤害！`,
    },

    // Branch B: 剧毒刀舞系 (31 pts total)
    {
      id: 'rogue_lethal', classId: 'rogue', branch: 'b', branchName: '剧毒刀舞系', tier: 1, reqPointsSpent: 0,
      name: '致命弱点', icon: '🎯', maxRank: 10,
      desc: (r) => `暴击率 +${(r * 2.6).toFixed(1)}%，暴击伤害 +${r * 14}%。`,
    },
    {
      id: 'rogue_venom_edge', classId: 'rogue', branch: 'b', branchName: '剧毒刀舞系', tier: 2, reqPointsSpent: 8,
      name: '淬毒利刃', icon: '🗡️', maxRank: 10,
      desc: (r) => `【穿刺速射】与【剧毒刀扇】伤害 +${r * 11}%，护甲 +${r * 5}%。`,
    },
    {
      id: 'rogue_blade_tempo', classId: 'rogue', branch: 'b', branchName: '剧毒刀舞系', tier: 2, reqPointsSpent: 8,
      name: '疾影连刃', icon: '💨', maxRank: 10,
      desc: (r) => `攻速 +${r * 4}%，生命偷取 +${(r * 1.1).toFixed(1)}%。`,
    },
    {
      id: 'rogue_key_bladedance', classId: 'rogue', branch: 'b', branchName: '剧毒刀舞系', tier: 3, reqPointsSpent: 18,
      name: '【核心】无尽刀舞', icon: '🌀', maxRank: 1,
      desc: () => `每施放 4 次攻击技能，自动释放一圈 8 枚免费追踪剧毒飞刀（155% 范围伤害）！`,
    },

    // Branch C: 伏击诡雷系 (31 pts total)
    {
      id: 'rogue_shadowstep', classId: 'rogue', branch: 'c', branchName: '伏击诡雷系', tier: 1, reqPointsSpent: 0,
      name: '暗影生存', icon: '🌙', maxRank: 10,
      desc: (r) => `移速 +${(r * 2.4).toFixed(1)}%，吸血 +${(r * 1.2).toFixed(1)}%，生命 +${r * 4}%。`,
    },
    {
      id: 'rogue_ambush', classId: 'rogue', branch: 'c', branchName: '伏击诡雷系', tier: 2, reqPointsSpent: 8,
      name: '诡影突袭', icon: '💀', maxRank: 10,
      desc: (r) => `冷却缩减 +${(r * 3.0).toFixed(1)}%，核心与大招伤害 +${r * 9}%。`,
    },
    {
      id: 'rogue_trap_powder', classId: 'rogue', branch: 'c', branchName: '伏击诡雷系', tier: 2, reqPointsSpent: 8,
      name: '高爆火药', icon: '💣', maxRank: 10,
      desc: (r) => `总攻击伤害 +${r * 5.5}%，最大生命 +${r * 4.5}%。`,
    },
    {
      id: 'rogue_key_nightlord', classId: 'rogue', branch: 'c', branchName: '伏击诡雷系', tier: 3, reqPointsSpent: 18,
      name: '【核心】夜皇诡域', icon: '🌑', maxRank: 1,
      desc: () => `全技能冷却额外缩减 18%、移速 +18%、暴击伤害 +65%，极致机动流派核心！`,
    },
  ],
};

export function spentTalentPoints(hero: HeroProfile): number {
  const valid = new Set(TALENT_TREES[hero.classId].map((n) => n.id));
  return Object.entries(hero.talents ?? {}).reduce(
    (sum, [id, rank]) => (valid.has(id) ? sum + rank : sum),
    0
  );
}

export function spentInBranch(hero: HeroProfile, branch: TalentBranchId): number {
  const ids = new Set(
    TALENT_TREES[hero.classId].filter((n) => n.branch === branch).map((n) => n.id)
  );
  return Object.entries(hero.talents ?? {}).reduce(
    (sum, [id, rank]) => (ids.has(id) ? sum + rank : sum),
    0
  );
}

export function totalTalentPoints(hero: HeroProfile): number {
  return Math.max(1, hero.level);
}

export function availableTalentPoints(hero: HeroProfile): number {
  return Math.max(0, totalTalentPoints(hero) - spentTalentPoints(hero));
}
