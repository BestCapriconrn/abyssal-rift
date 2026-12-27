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
    bonus2Desc: '最大生命 +50%。', bonus4Desc: '核心技能伤害 +100%。',
    bonus6Desc: '最终攻击翻倍；每次海克斯选择出现一个尚未满层的虹冕专属选项。',
  },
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
    bonus2Desc: '攻击伤害提高 +65%，最大生命提高 +35%，普攻与技能怒气获取效率提高 50%。',
    bonus4Desc:
      '【血怒旋风斩】期间获得额外 35% 伤害减免，且每 0.28 秒自动向四周席卷 3 道翡翠撕裂龙卷风（每道造成 240% 穿透范围伤害并吸取生命）！',
  },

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
    bonus2Desc: '全元素技能伤害提高 +70%，冷却缩减额外 +20%，法力自然回复速度翻倍。',
    bonus4Desc:
      '施放【爆裂火球】或【极寒冰霜新星】时，自动召唤神圣翡翠天火陨石与连锁雷暴协同轰炸（造成 320% 毁灭范围伤害）！',
  },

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
    bonus2Desc: '暴击几率额外 +20%，暴击伤害 +85%，所有箭矢与飞刀总伤害提高 +60%。',
    bonus4Desc:
      '【多重箭雨】与【穿刺速射】每次射击额外触发翡翠暗影双重齐射，且箭矢命中自动引爆翡翠毒爆新星（造成 245% 范围伤害）！',
  },

  // ==================== BOSS 副本专属掉落：三大职业【噬魂成长型套装】 ====================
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
      '攻击伤害 +85%，最大生命与护甲 +50%，且穿戴成长套装击杀怪物/BOSS吞噬【进化战魂】的速度翻倍！',
    bonus4Desc:
      '身上每 1 阶成长套装进化等级额外提供 +7% 攻击伤害与 +3% 暴击伤害；攻击与旋风斩每 0.45 秒爆发【噬魂血爪震波】（310% 范围伤害并回复 3% 生命）！',
    bonus6Desc:
      '【魔神真身觉醒】总攻击力额外 +140%，受到 BOSS 伤害降低 35%，战斗中每 1.2 秒自动降下【炼狱血雷领域】轰击周围所有强敌（480% 毁灭范围伤害）！',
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
      '全元素伤害 +90%，冷却缩减 +24%，且穿戴成长套装击杀怪物/BOSS吞噬【进化战魂】的速度翻倍！',
    bonus4Desc:
      '身上每 1 阶成长套装进化等级额外提供 +7.5% 元素伤害与 +3% 暴击伤害；施法时自动齐射 3 枚穿透追踪【创世星辰球】（每枚 275% 元素伤害）！',
    bonus6Desc:
      '【创世星神觉醒】总攻击力额外 +145%，对 BOSS 独立增伤 +40%，每 1.3 秒自动在敌群头顶引爆【星界毁灭超新星】（520% 大范围元素轰炸并冰封减速）！',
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
      '暴击几率 +24%，暴击伤害 +100%，总伤害 +75%，且穿戴成长套装吞噬【进化战魂】的速度翻倍！',
    bonus4Desc:
      '身上每 1 阶成长套装进化等级额外提供 +7.5% 攻击伤害与 +3.5% 暴击伤害；每次射击额外发射 2 道穿透【弑神暗影光矢】（285% 范围爆裂伤害）！',
    bonus6Desc:
      '【暗影夜皇觉醒】总攻击力额外 +140%，攻击速度 +45%，战斗中每 1.1 秒自动向敌群倾泻【夜皇幻影剑雨】（500% 毁灭范围伤害，对 BOSS 独立增伤 40%）！',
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
