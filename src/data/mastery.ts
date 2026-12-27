import { HeroProfile, PetId, MasteryStat } from '../types';
export const PETS = {
  ember: {
    name: '烬羽灵狐',
    rarity: '稀有',
    color: 0xf09862,
    bonus: 0.035,
    skillName: '烬羽火球',
    skillDesc: '独立跟随作战，每 4 秒扑击发射追踪烬羽火球，并附加 4 秒【灼烧易伤】（受击伤害 +14%）。',
  },
  moon: {
    name: '月影灵狐',
    rarity: '史诗',
    color: 0x9c85ed,
    bonus: 0.05,
    skillName: '月华圣佑',
    skillDesc: '独立跟随护主，每 5.5 秒涌动月华恢复角色 6% 生命，并赋予随宠物等级成长的吸收护盾。',
  },
  star: {
    name: '星冠灵狐',
    rarity: '传说',
    color: 0xf1d374,
    bonus: 0.08,
    skillName: '星芒齐射',
    skillDesc: '常驻额外提高装备寻宝幸运，每 4.4 秒向周围恶魔齐射 3 枚追踪星芒飞弹。',
  },
  dragon: {
    name: '烬星幼龙',
    rarity: '神话',
    color: 0xd55e47,
    bonus: 0.115,
    skillName: '破甲龙息',
    skillDesc: '振翅盘旋跟随，每 3.8 秒喷吐范围烈焰龙息，并灼穿目标双抗 5 秒（使其所受伤害 +22%）。',
  },
  chimera: {
    name: '岩甲奇美拉',
    rarity: '神话',
    color: 0x65b4a2,
    bonus: 0.115,
    skillName: '震地岩吼',
    skillDesc: '贴身协同镇场，每 5 秒践踏怒吼牵引减速周围敌人，并为角色提供 3.5 秒 +12% 伤害减免。',
  },
} satisfies Record<
  PetId,
  { name: string; rarity: string; color: number; bonus: number; skillName: string; skillDesc: string }
>;
export const MASTERY: Record<MasteryStat,string> = {crit:'暴击 +1.2%',power:'暴伤 +3%',guard:'免伤 +0.25%',luck:'幸运 +1',corruption:'腐化 +1% 双抗削弱'};
export function availableMastery(h:HeroProfile) {
  return (h.masteryLevel ?? 0) - Object.values(h.mastery ?? {}).reduce((a,b)=>a+b,0);
}
export function petCost(level:number) { return 3+2*level; }

export const INSCRIPTIONS = [
  {name:'锋芒',desc:'每级攻击 +5%'},{name:'守望',desc:'每级生命 +6%'},
  {name:'决断',desc:'每级暴伤 +8%'},{name:'迅捷',desc:'每级攻速 +4%'},
  {name:'虹瞳',desc:'每级幸运 +2'},{name:'侵蚀',desc:'每级腐化 +2%'},
];
export const ASCENSION_SETS: Record<string, [string,string]> = {
  barbarian:['战吼 · 攻击 +35%','怒潮 · 核心伤害 +40%'],
  sorcerer:['星灵 · 召唤伤害 +55%','融星 · 核心伤害 +40%'],
  rogue:['影矢 · 暴伤 +90%','疾羽 · 攻速 +24%'],
};
export function inscription(hero:HeroProfile,index:number):number {
  return hero.activeInscriptions?.[index] === false ? 0 : hero.inscriptions?.[index] ?? 0;
}
