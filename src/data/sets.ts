import { ClassId, EquipSlot, SetId } from '../types';

export interface SetDefinition {
  id: SetId;
  classId: ClassId | null;
  name: string;
  isGrowth?: boolean;
  pieces: Record<EquipSlot, { name: string; subType: string; icon: string }>;
  bonus2Desc: string;
  bonus4Desc: string;
  bonus6Desc?: string;
}

export const SET_DEFS: Record<SetId, SetDefinition> = {
  // ==================== 彩虹七曜终极通用套装（全职业元素共鸣 & 腐化核心） ====================
  prism_set: {
    id: 'prism_set', classId: null, name: '虹冕 · 彩虹海克斯', isGrowth: true,
    pieces: {
      weapon: { name: '虹冕 · 折光之牙', subType: '棱晶武器', icon: '⚔️' },
      armor: { name: '虹冕 · 极昼外衣', subType: '光织甲', icon: '🛡️' },
      helm: { name: '虹冕 · 魔羊角冠', subType: '双角盔', icon: '👑' },
      gloves: { name: '虹冕 · 织光手套', subType: '手套', icon: '✋' },
      boots: { name: '虹冕 · 踏霞战靴', subType: '战靴', icon: '👢' },
      amulet: { name: '虹冕 · 七曜之心', subType: '护符', icon: '💎' },
    },
    bonus2Desc:
      '最大生命 +50%；所有伤害附带【🌈 虹彩腐化】（每层降低目标双抗并额外易伤 8%，最多 5 层）；召唤仆从上限 +1。',
    bonus4Desc:
      '核心技能伤害 +100%；所有流派异常状态（燃烧/中毒/流血/感电/霜冻）叠层效率翻倍，反应爆炸伤害 +65%；召唤仆从上限额外 +2。',
    bonus6Desc:
      '最终攻击翻倍；目标携带 ≥2 种异常触发【🌈 七曜共鸣】连爆（400% 真伤并延长全 Debuff）；召唤上限总计 +4 且化身棱彩星卫，**所有召唤物继承主人全部海克斯特效**（多重/连锁闪电/陨石/引力）；每次海克斯选择出现 6 种虹冕专属海克斯！',
  },

  // ==================== 狂战士：撕裂流血 & 泰坦烈焰 ====================
  barb_wastes: {
    id: 'barb_wastes',
    classId: 'barbarian',
    name: '荒原之怒神圣套装',
    pieces: {
      weapon: { name: '荒原之怒 · 布尔凯索巨刃', subType: '远古套装巨剑', icon: '⚔️' },
      armor: { name: '荒原之怒 · 不朽战神胸铠', subType: '远古套装重甲', icon: '🛡️' },
      helm: { name: '荒原之怒 · 狂神角盔', subType: '远古套装头冠', icon: '👑' },
      gloves: { name: '荒原之怒 · 撕裂铁腕', subType: '远古套装护手', icon: '🧤' },
      boots: { name: '荒原之怒 · 踏血战靴', subType: '远古套装战靴', icon: '🥾' },
      amulet: { name: '荒原之怒 · 先祖战魂徽记', subType: '远古套装护符', icon: '📿' },
    },
    bonus2Desc:
      '攻击伤害 +65%，最大生命 +35%，怒气获取 +50%；重劈与旋风斩每次命中施加双倍【🩸 撕裂流血】（流血上限 +5 层）。',
    bonus4Desc:
      '【血怒旋风斩】期间减伤 35%，每 0.28 秒席卷 3 道翡翠撕裂龙卷风（240% 穿透伤并急速叠满流血）；流血叠满触发的【大出血】伤害提升 85% 并回复 4% 生命！',
  },

  // ==================== 秘术师：燃烧爆燃 / 冰冻碎冰 / 感电雷爆 / 星灵泥潭 ====================
  sorc_talrasha: {
    id: 'sorc_talrasha',
    classId: 'sorcerer',
    name: '塔拉夏的法理套装',
    pieces: {
      weapon: { name: '塔拉夏 · 执政官星辰圣杖', subType: '远古套装法杖', icon: '🔮' },
      armor: { name: '塔拉夏 · 无尽奥术法袍', subType: '远古套装布袍', icon: '👘' },
      helm: { name: '塔拉夏 · 真理睿智头冠', subType: '远古套装头冠', icon: '👑' },
      gloves: { name: '塔拉夏 · 元素掌控丝腕', subType: '远古套装护手', icon: '🧤' },
      boots: { name: '塔拉夏 · 星界行者法靴', subType: '远古套装战靴', icon: '🥾' },
      amulet: { name: '塔拉夏 · 万象元素之眼', subType: '远古套装护符', icon: '📿' },
    },
    bonus2Desc:
      '全元素伤害 +70%，冷却缩减 +20%；火球/陨石叠【🔥 燃烧】（满层触发爆燃+深度燃烧）、冰霜叠【❄️ 霜冻】、雷链叠【⚡ 感电】，全部叠层上限提升！',
    bonus4Desc:
      '施放火球/新星时召唤翡翠天火陨石与连锁雷暴协同轰炸（320% 范围伤）；触发【爆燃 / 碎冰 / 雷爆】伤害 +80%，并刷新敌方【深度燃烧】易伤！',
  },

  // ==================== 暗影游侠：淬毒侵蚀 & 剧毒溃散 ====================
  rogue_shadow: {
    id: 'rogue_shadow',
    classId: 'rogue',
    name: '暗影邪渎神圣套装',
    pieces: {
      weapon: { name: '暗影邪渎 · 猎魔人幽冥圣弓', subType: '远古套装长弓', icon: '🏹' },
      armor: { name: '暗影邪渎 · 永夜潜行胸甲', subType: '远古套装皮甲', icon: '🧥' },
      helm: { name: '暗影邪渎 · 死神凝视兜帽', subType: '远古套装头冠', icon: '👑' },
      gloves: { name: '暗影邪渎 · 幻影追猎护手', subType: '远古套装护手', icon: '🧤' },
      boots: { name: '暗影邪渎 · 鬼步暗影长靴', subType: '远古套装战靴', icon: '🥾' },
      amulet: { name: '暗影邪渎 · 复仇之魂圣契', subType: '远古套装护符', icon: '📿' },
    },
    bonus2Desc:
      '暴击率 +20%，暴伤 +85%，箭矢/飞刀伤害 +60%；所有攻击淬毒并叠加双倍【☠️ 淬毒侵蚀】（每层降低目标护甲并造成毒素 DOT）。',
    bonus4Desc:
      '【多重箭雨】与【穿刺速射】额外双发齐射并触发翡翠毒爆新星（245% 范围伤）；【剧毒溃散】传染范围扩大，爆发伤害提高 +90%！',
  },

  // ==================== BOSS 副本专属：三大职业【噬魂成长型套装】 ====================
  barb_growth: {
    id: 'barb_growth',
    classId: 'barbarian',
    name: '不灭魔神 · 噬魂成长套装',
    isGrowth: true,
    pieces: {
      weapon: { name: '噬魂魔神 · 吞天成长战斧', subType: '成长型套装战斧', icon: '⚒️' },
      armor: { name: '噬魂魔神 · 不灭龙骨重铠', subType: '成长型套装重甲', icon: '🛡️' },
      helm: { name: '噬魂魔神 · 霸王战魂帝冠', subType: '成长型套装头冠', icon: '👑' },
      gloves: { name: '噬魂魔神 · 碎星铁血战腕', subType: '成长型套装护手', icon: '🧤' },
      boots: { name: '噬魂魔神 · 震世踏渊战靴', subType: '成长型套装战靴', icon: '🥾' },
      amulet: { name: '噬魂魔神 · 永生魔心圣契', subType: '成长型套装护符', icon: '📿' },
    },
    bonus2Desc:
      '攻击 +85%，生命与护甲 +50%，吞魂速度翻倍；重劈与技能同时施加【🔥 炼狱燃烧】与【🩸 撕裂流血】！',
    bonus4Desc:
      '每 1 阶成长额外 +7% 攻击与 +3% 暴伤；每 0.45 秒爆发【噬魂血爪震波】（310% 范围伤并叠满燃烧/流血，爆燃与大出血伤害 +60%）！',
    bonus6Desc:
      '【魔神真身觉醒】总攻击 +140%，BOSS 减伤 35%；每 1.2 秒降下【炼狱血雷领域】（480% 伤，直接引爆目标身上所有燃烧与流血层数造成深度燃烧与破防）！',
  },

  sorc_growth: {
    id: 'sorc_growth',
    classId: 'sorcerer',
    name: '星界创世 · 噬魂成长套装',
    isGrowth: true,
    pieces: {
      weapon: { name: '星界创世 · 永恒成长法杖', subType: '成长型套装法杖', icon: '🔮' },
      armor: { name: '星界创世 · 寰宇星河祭袍', subType: '成长型套装布袍', icon: '👘' },
      helm: { name: '星界创世 · 苍穹神谕冕冠', subType: '成长型套装头冠', icon: '👑' },
      gloves: { name: '星界创世 · 织星法则丝腕', subType: '成长型套装护手', icon: '🧤' },
      boots: { name: '星界创世 · 踏虚星轨法靴', subType: '成长型套装战靴', icon: '🥾' },
      amulet: { name: '星界创世 · 混沌奇点核心', subType: '成长型套装护符', icon: '📿' },
    },
    bonus2Desc:
      '全元素伤害 +90%，冷却缩减 +24%，吞魂速度翻倍；星灵召唤物嘲讽范围翻倍，周围怪物攻击召唤物即刻陷入【🌑 深入泥潭】（减速 55%、伤害降低 35%）！',
    bonus4Desc:
      '每 1 阶成长额外 +7.5% 元素伤与 +3% 暴伤；施法齐射 3 枚追踪【创世星辰球】（叠燃烧/霜冻/感电），【深入泥潭】持续 2.0 秒即触发【深渊束缚】（禁锢 + 易伤 45%）！',
    bonus6Desc:
      '【创世星神觉醒】总攻击 +145%，对 BOSS 独立增伤 +40%；每 1.3 秒引爆【星界超新星】（520% 范围伤，冻结并引爆目标身上所有元素异常层数，泥潭束缚易伤提升至 70%）！',
  },

  rogue_growth: {
    id: 'rogue_growth',
    classId: 'rogue',
    name: '弑神夜皇 · 噬魂成长套装',
    isGrowth: true,
    pieces: {
      weapon: { name: '弑神夜皇 · 破晓成长神弓', subType: '成长型套装长弓', icon: '🏹' },
      armor: { name: '弑神夜皇 · 虚空幻影胸甲', subType: '成长型套装皮甲', icon: '🧥' },
      helm: { name: '弑神夜皇 · 永夜君王面甲', subType: '成长型套装头冠', icon: '👑' },
      gloves: { name: '弑神夜皇 · 绝影猎神护手', subType: '成长型套装护手', icon: '🧤' },
      boots: { name: '弑神夜皇 · 瞬影追星战靴', subType: '成长型套装战靴', icon: '🥾' },
      amulet: { name: '弑神夜皇 · 宿命弑神之眼', subType: '成长型套装护符', icon: '📿' },
    },
    bonus2Desc:
      '暴击率 +24%，暴伤 +100%，总伤 +75%，吞魂速度翻倍；所有箭矢与飞刀额外叠加【☠️ 淬毒侵蚀】与【🩸 暗影流血】！',
    bonus4Desc:
      '每 1 阶成长额外 +7.5% 攻击与 +3.5% 暴伤；每次射击额外齐射 2 道穿透【弑神光矢】（285% 爆裂伤），毒素与流血上限翻倍并加快引爆速度！',
    bonus6Desc:
      '【暗影夜皇觉醒】总攻击 +140%，攻速 +45%；每 1.1 秒倾泻【夜皇幻影剑雨】（500% 范围伤，对 BOSS +40%，瞬间引爆周围全部【剧毒溃散】与【大出血】连环爆发）！',
  },
};

export const CLASS_TO_SET: Record<ClassId, SetId> = {
  barbarian: 'barb_wastes',
  sorcerer: 'sorc_talrasha',
  rogue: 'rogue_shadow',
};

export const CLASS_TO_GROWTH_SET: Record<ClassId, SetId> = {
  barbarian: 'barb_growth',
  sorcerer: 'sorc_growth',
  rogue: 'rogue_growth',
};
