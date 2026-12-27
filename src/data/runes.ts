import { RuneDef, RuneId } from '../types';

/**
 * Unified Pure LOL Hextech Augment Pool (v18)
 * - Removes all 26 legacy non-LOL original runes from every draft pool.
 * - Combines current Chinese LOL ARAM: Mayhem augments + iconic removed/legacy OP Arena augments!
 * - Uses internal legacy stat-hook keys silently ONLY for TypeScript compatibility with existing save/engine slots.
 */
export const RUNE_DEFS: Record<RuneId, RuneDef> = {
  // ===== Special Rainbow 6pc / Archive Core Keys =====
  archive_cull: {
    id: 'archive_cull', name: '处决者 · Executioner', category: '破境杀戮', icon: '🎯', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `对半血以下精英和首领伤害 +${12 * s}%。`,
  },
  archive_stride: {
    id: 'archive_stride', name: '折返裂纹 · Rift Wake', category: '技能异变', icon: '⚡', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `位移起点留下裂纹，蓄力后爆发造成 ${140 + 60 * s}% 攻击力伤害。`,
  },
  archive_tempo: {
    id: 'archive_tempo', name: '不息节拍 · Mystic Tempo', category: '进攻法则', icon: '⏳', tier: 'epic', maxStacks: 5,
    descPerStack: (s) => `攻速 +${8 * s}%，核心技能消耗降低 ${3 * s}%。`,
  },
  prism_fury: {
    id: 'prism_fury', name: '七曜过载 · Prismatic Surge', category: '技能异变', icon: '🌈', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `核心技能伤害永久 +${35 * s}%。`,
  },
  prism_ward: {
    id: 'prism_ward', name: '虹心庇护 · Prismatic Aegis', category: '不朽守护', icon: '💎', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `最大生命永久 +${40 * s}%。`,
  },
  prism_legion: {
    id: 'prism_legion', name: '虹冕统御 · Prismatic Legion', category: '技能异变', icon: '👑', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `召唤仆从上限永久 +${s}，所有召唤物伤害永久 +${45 * s}%（虹冕 6 件套可继承主人海克斯特效）！`,
  },
  prism_cataclysm: {
    id: 'prism_cataclysm', name: '七曜天劫 · Prismatic Cataclysm', category: '破境杀戮', icon: '🌈', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `所有异常反应（爆燃/剧毒溃散/大出血/雷爆/碎冰）伤害永久 +${45 * s}%！`,
  },
  prism_haste: {
    id: 'prism_haste', name: '极昼星轨 · Prismatic Haste', category: '进攻法则', icon: '✨', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `攻击速度永久 +${22 * s}%，冷却缩减额外 +${10 * s}%！`,
  },
  prism_reap: {
    id: 'prism_reap', name: '棱晶死兆 · Prismatic Reaper', category: '太古寻宝', icon: '☠️', tier: 'ancient', maxStacks: 5,
    descPerStack: (s) => `对精英与首领独立增伤永久 +${30 * s}%，寻宝爆率 +${45 * s}%！`,
  },

  // ===== Internal Compat Aliases (never drafted directly; all drafts use archive_lol_*) =====
  multi_proj: { id: 'multi_proj', name: '双生齐射', category: '技能异变', icon: '🔱', tier: 'ancient', maxStacks: 8, descPerStack: (s) => `投射物数量 +${s}` },
  corpse_explode: { id: 'corpse_explode', name: '灵魂爆裂', category: '技能异变', icon: '💥', tier: 'ancient', maxStacks: 20, descPerStack: (s) => `击杀尸爆 ${125 * s}%` },
  orbit_blades: { id: 'orbit_blades', name: '利刃护环', category: '技能异变', icon: '⚔️', tier: 'epic', maxStacks: 12, descPerStack: (s) => `环绕符刃 ${Math.min(10, s * 2)} 把` },
  chain_thunder: { id: 'chain_thunder', name: '连锁闪电', category: '技能异变', icon: '⚡', tier: 'epic', maxStacks: 15, descPerStack: (s) => `连锁天雷 ${110 + s * 45}%` },
  meteor_shower: { id: 'meteor_shower', name: '咒语陨星', category: '技能异变', icon: '☄️', tier: 'ancient', maxStacks: 15, descPerStack: (s) => `陨石轰炸 ${220 + s * 70}%` },
  gravity_vortex: { id: 'gravity_vortex', name: '虚空引力', category: '技能异变', icon: '🌀', tier: 'ancient', maxStacks: 8, descPerStack: (s) => `聚拢撕裂 ${85 * s}%` },
  frost_pulse: { id: 'frost_pulse', name: '极寒新星', category: '技能异变', icon: '❄️', tier: 'epic', maxStacks: 12, descPerStack: (s) => `定期冰环 ${145 * s}%` },
  phantom_echo: { id: 'phantom_echo', name: '镜像残响', category: '技能异变', icon: '👥', tier: 'ancient', maxStacks: 10, descPerStack: (s) => `幻影追击 ${135 + s * 25}%` },
  pierce_prism: { id: 'pierce_prism', name: '穿透棱镜', category: '技能异变', icon: '💎', tier: 'rare', maxStacks: 10, descPerStack: (s) => `穿透 +${s}` },
  berserk_giant: { id: 'berserk_giant', name: '泰坦之力', category: '进攻法则', icon: '🔥', tier: 'rare', maxStacks: 99, descPerStack: (s) => `攻击 +${s * 25}%` },
  crit_execution: { id: 'crit_execution', name: '致命锐眼', category: '进攻法则', icon: '🎯', tier: 'epic', maxStacks: 99, descPerStack: (s) => `暴击 +${s * 8}%，暴伤 +${s * 32}%` },
  chrono_flux: { id: 'chrono_flux', name: '加速巫术', category: '进攻法则', icon: '⏳', tier: 'rare', maxStacks: 99, descPerStack: (s) => `冷却 +${s * 9}%，攻速 +${s * 12}%` },
  giant_slayer: { id: 'giant_slayer', name: '巨人杀手', category: '破境杀戮', icon: '🐉', tier: 'ancient', maxStacks: 20, descPerStack: (s) => `对首领增伤 +${s * 22}%` },
  combo_frenzy: { id: 'combo_frenzy', name: '战争狂热', category: '破境杀戮', icon: '💢', tier: 'epic', maxStacks: 15, descPerStack: (s) => `击杀狂热 +${s * 20}% 伤` },
  frost_chill: { id: 'frost_chill', name: '凛冬碎冰', category: '破境杀戮', icon: '🌊', tier: 'rare', maxStacks: 15, descPerStack: (s) => `冰缓易伤 +${s * 22}%` },
  core_overdrive: { id: 'core_overdrive', name: '核心超载', category: '破境杀戮', icon: '🌟', tier: 'epic', maxStacks: 20, descPerStack: (s) => `核心伤 +${s * 28}%` },
  ult_cataclysm: { id: 'ult_cataclysm', name: '终极增幅', category: '破境杀戮', icon: '🌋', tier: 'epic', maxStacks: 15, descPerStack: (s) => `大招伤 +${s * 40}%` },
  sniper_focus: { id: 'sniper_focus', name: '远距狙击', category: '破境杀戮', icon: '🏹', tier: 'rare', maxStacks: 15, descPerStack: (s) => `远距增伤 +${s * 22}%` },
  close_quarters: { id: 'close_quarters', name: '近身搏杀', category: '破境杀戮', icon: '⚒️', tier: 'rare', maxStacks: 15, descPerStack: (s) => `近战增伤 +${s * 22}%` },
  vampire_fang: { id: 'vampire_fang', name: '吸血习性', category: '不朽守护', icon: '❤️', tier: 'rare', maxStacks: 99, descPerStack: (s) => `吸血 +${s * 4}%` },
  iron_fortress: { id: 'iron_fortress', name: '不灭堡垒', category: '不朽守护', icon: '🛡️', tier: 'rare', maxStacks: 99, descPerStack: (s) => `生命 +${s * 30}%，护甲 +${s * 35}%` },
  sacred_barrier: { id: 'sacred_barrier', name: '巨像护盾', category: '不朽守护', icon: '✨', tier: 'epic', maxStacks: 12, descPerStack: (s) => `周期护盾 ${15 * s}%` },
  thorns_retribution: { id: 'thorns_retribution', name: '棘刺反击', category: '不朽守护', icon: '🌵', tier: 'rare', maxStacks: 15, descPerStack: (s) => `反伤 ${190 * s}%` },
  phoenix_rebirth: { id: 'phoenix_rebirth', name: '涅槃重生', category: '不朽守护', icon: '☀️', tier: 'ancient', maxStacks: 5, descPerStack: (s) => `免死 ${s} 次` },
  treasure_greed: { id: 'treasure_greed', name: '贪婪契约', category: '太古寻宝', icon: '🏆', tier: 'epic', maxStacks: 99, descPerStack: (s) => `寻宝 +${s * 38}%` },
  primal_omen: { id: 'primal_omen', name: '太古眷顾', category: '太古寻宝', icon: '👑', tier: 'ancient', maxStacks: 25, descPerStack: (s) => `远古/太古概率提升` },
};

/**
 * Full LOL Hextech Augments Catalog (Current + Classic / Removed OP Arena & Mayhem Augments)
 * Format: [key, zhName + EN, tier, icon, category, desc, mappedEffect?]
 */
type LolCardTuple = [
  string,
  string,
  RuneDef['tier'],
  string,
  RuneDef['category'],
  string,
  RuneId?
];

const LOL_CARDS: LolCardTuple[] = [
  // ==================== 原有 31 张经典 LOL 海克斯（全部保留并补齐中文名） ====================
  ['inferno', '炼狱龙魂 · Infernal Soul', 'rare', '🔥', '技能异变', '命中引发小范围爆炸，冷却 4 秒。'],
  ['ocean', '海洋龙魂 · Ocean Soul', 'rare', '💧', '不朽守护', '伤害敌人后立即回复最大生命与职业资源，冷却 6 秒。'],
  ['mountain', '山脉龙魂 · Mountain Soul', 'rare', '⛰️', '不朽守护', '脱离伤害 9 秒后获得护盾。'],
  ['cloud', '云端龙魂 · Cloud Soul', 'rare', '🌬️', '进攻法则', '提高移动速度，释放大招后额外加速 4 秒。'],
  ['defend', '要么扛着 · Tank It Or Leave It', 'rare', '🛡️', '不朽守护', '获得 25% 暴击率。承伤暴击率等于暴击率的一半（最高 50%），触发时减伤 20%。'],
  ['mind', '心灵化形 · Mind to Matter', 'rare', '🔮', '不朽守护', '每点最大职业资源额外提供 3 点最大生命。'],
  ['deft', '灵巧 · Deft', 'rare', '⚔️', '进攻法则', '提高 35% 攻击速度。'],
  ['vulnerability', '脆弱 · Vulnerability', 'rare', '🎯', '破境杀戮', '延时伤害和次级伤害暴击时，额外增加 55% 暴击伤害。'],
  ['burn', '感受灼烧 · Feel the Burn', 'rare', '🔥', '技能异变', '喝药时灼伤附近敌人并大幅降低其移速。'],

  ['dashing', '急急小子 · Dashing', 'epic', '⚡', '进攻法则', '位移技能冷却缩短 55%。'],
  ['thread', '穿针引线 · Thread the Needle', 'epic', '💎', '破境杀戮', '无视目标 18% 的物理和魔法抗性。'],
  ['siphon', '灵魂虹吸 · Soul Siphon', 'epic', '❤️', '不朽守护', '暴击率 +25%；暴击时额外回复实际伤害的 12%。'],
  ['rhythm', '暴击律动 · Critical Rhythm', 'epic', '🎯', '进攻法则', '暴击率 +25%；每次暴击叠加 6% 攻速，最多 10 层。'],
  ['engine', '坦克引擎 · Tank Engine', 'epic', '🛡️', '不朽守护', '本趟每击杀一名精英或首领，增加 5% 最大生命和体型（返营清空）。'],
  ['purify', '灵魂净化 · Spiritual Purification', 'epic', '✨', '破境杀戮', '击杀精英或首领会引爆周围敌人的当前生命并减速。'],
  ['cheese', '面包与奶酪 · Bread and Cheese', 'epic', '🧀', '进攻法则', '核心技能（右键）冷却缩短 45%。'],
  ['butter', '面包与黄油 · Bread and Butter', 'epic', '🍞', '进攻法则', '普攻技能（左键）冷却缩短 45%。'],
  ['jam', '面包与果酱 · Bread and Jam', 'epic', '🍯', '进攻法则', '位移技能（空格）冷却缩短 45%。'],
  ['slow', '慢而稳 · Slow and Steady', 'epic', '⏳', '进攻法则', '将额外攻速转化为攻击力，保留基础攻速。'],
  ['snowball', '雪球升级 · Snowball Upgrade', 'epic', '❄️', '技能异变', '位移前发射一颗大雪球，撞到敌人造成范围伤害和减速。'],
  ['ultimate', '终极觉醒 · Ultimate Awakening', 'epic', '🌟', '破境杀戮', '大招冷却缩短；释放后刷新左/右/位移并在 6 秒内大幅加速。'],

  ['tap', '踢踏舞 · Tap Dancer', 'ancient', '💨', '进攻法则', '普攻命中叠加移速（持续 5 秒），总移速额外提供攻速。'],
  ['jewel', '珠光护手 · Jeweled Gauntlet', 'ancient', '💎', '破境杀戮', '直接技能额外获得 25% 暴击率与暴击爆发。'],
  ['goliath', '歌利亚巨人 · Goliath', 'ancient', '🗿', '进攻法则', '体型变大，最大生命 +35%，攻击力 +18%。'],
  ['double', '连拨击锤 · Double Tap', 'ancient', '⚔️', '技能异变', '普攻暴击追加一次攻击伤害，冷却 0.20 秒。'],
  ['earth', '大地苏醒 · Earthwake', 'ancient', '🌋', '技能异变', '位移经过的地面依次爆开高额裂地伤害。'],
  ['laser', '轨道镭射 · Orbital Laser', 'ancient', '☄️', '技能异变', '按 R 指定落点，蓄力后发射天基激光轰炸并留下余波。'],
  ['trueshot', '精准奇才 · Trueshot Prodigy', 'ancient', '🏹', '技能异变', '击中远距敌人时发射穿透能量波，每 15 秒最多一次。'],
  ['cerberus', '炼狱三击 · Cerberus', 'ancient', '🐉', '破境杀戮', '每轮前 3 次普攻加速；连续命中同一敌人 3 次引爆伤害并使其易伤。'],
  ['pandora', '潘多拉的魔盒 · Pandora’s Box', 'ancient', '🎁', '技能异变', '选择时，把本趟已选海克斯全部重随为随机棱彩海克斯！'],
  ['stack', '叠角龙 · Stackosaurus Rex', 'ancient', '💎', '太古寻宝', '成长套吸收的进化战魂额外增加 75%。'],

  // ==================== 新增 41 张历史版本已移除 / 经典强力 LOL 斗魂与大乱斗海克斯 ====================
  // --- 棱彩阶（Prismatic · 昔日神级/绝版超模回归） ---
  ['blade_waltz', '利刃华尔兹 · Blade Waltz', 'ancient', '⚔️', '技能异变', '每 2.4 秒化身剑影在周围怪物之间高速来回穿梭 5 次，留下残影与高额乱斩！'],
  ['omni_soul', '全能龙魂 · Omni Soul', 'ancient', '🐉', '进攻法则', '集齐四龙之力：攻击 +25%、生命 +30%、护甲 +35%（叠加生效）。', 'iron_fortress'],
  ['master_duality', '二元法则 · Master of Duality', 'ancient', '☯️', '进攻法则', '攻法双修：大幅提升总攻击伤害 +25% 并可无限叠加！', 'berserk_giant'],
  ['symphony_war', '战争交响 · Symphony of War', 'ancient', '🎵', '进攻法则', '叠加致命节奏与征服者：击杀狂热触发攻速与总伤暴涨！', 'combo_frenzy'],
  ['infernal_conduit', '炼狱导管 · Infernal Conduit', 'ancient', '🔥', '技能异变', '核心/大招引发持续烈焰天谴陨石轰炸，造成 290%+ 范围伤害！', 'meteor_shower'],
  ['mystic_punch', '秘术冲拳 · Mystic Punch', 'ancient', '✊', '进攻法则', '加速技能轮转：冷却缩减 +9%、攻速 +12%、移速 +6%。', 'chrono_flux'],
  ['dual_wield', '双刀流 · Dual Wield', 'ancient', '🔱', '技能异变', '投射物、火球、箭矢与剑气发射数量 +1（多重攻击特效）！', 'multi_proj'],
  ['glass_cannon', '玻璃大炮 · Glass Cannon', 'ancient', '💥', '破境杀戮', '极致爆发：右键核心技能伤害 +28%，资源消耗降低 6%。', 'core_overdrive'],
  ['reapers_toll', '收割者之镰 · Reaper’s Toll', 'ancient', '☠️', '破境杀戮', '砍伤真伤：对精英与首领独立增伤 +22%，并按当前生命比例额外削血！', 'giant_slayer'],
  ['courage_colossus', '巨像的勇气 · Courage of the Colossus', 'ancient', '✨', '不朽守护', '每 6 秒获得相当于最大生命 15% 的巨像护盾，护盾期间总伤 +16%！', 'sacred_barrier'],
  ['ultimate_rev', '终极刷新 · Ultimate Revolution', 'ancient', '🌋', '破境杀戮', 'Q 终极大招总伤害 +40%，释放大招立即回复大量职业能量。', 'ult_cataclysm'],
  ['back_to_basics', '返璞归真 · Back to Basics', 'ancient', '👑', '进攻法则', '【旧版绝版回归】大幅提高基础与核心伤害、治疗及冷却缩减！', 'core_overdrive'],
  ['draw_sword', '拔剑 · Draw Your Sword', 'ancient', '⚒️', '破境杀戮', '【旧版绝版回归】近身作战独立增伤 +22%，并获得近战伤害减免！', 'close_quarters'],
  ['chain_lightning', '连锁闪电 · Chain Lightning', 'ancient', '⚡', '技能异变', '命中时高概率弹射连锁天雷，轰击附近多名敌人造成巨额伤害！', 'chain_thunder'],
  ['spellwake', '咒语觉醒 · Spellwake', 'ancient', '🌀', '技能异变', '施法在目标区域引发虚空引力震爆，聚拢并撕裂周围恶魔！', 'gravity_vortex'],
  ['phantom_hit', '幻影打击 · Phantom Hit', 'ancient', '👥', '技能异变', '攻击有概率召唤镜像残影追击发射一道高伤暗影弹！', 'phantom_echo'],
  ['cant_touch', '你摸不到 · Can’t Touch This', 'ancient', '☀️', '不朽守护', '致命伤触发浴火免疫重生：瞬间回血并爆发烈焰震场无敌 2 秒！', 'phoenix_rebirth'],
  ['mad_scientist', '疯狂科学家 · Mad Scientist', 'ancient', '🧪', '进攻法则', '体型与力量异变：攻击 +25%，并周期释放天雷冲击！', 'berserk_giant'],
  ['raid_boss', '副本首领 · Raid Boss', 'ancient', '🗿', '不朽守护', '化身BOSS：最大生命 +30%、护甲 +35% 并持续高速回复生命！', 'iron_fortress'],
  ['golden_spatula', '金铲铲 · Golden Spatula', 'ancient', '🏆', '太古寻宝', '【终极彩蛋回归】装备寻宝爆率 +38%，金币与强化石获取 +42%！', 'treasure_greed'],

  // --- 黄金阶（Gold · 经典机制核心） ---
  ['archmage', '大法师 · Archmage', 'epic', '📖', '进攻法则', '冷却缩减 +9%，攻速 +12%，技能循环如行云流水。', 'chrono_flux'],
  ['scoped_weapons', '最万用的瞄准镜 · Scoped Weapons', 'epic', '🏹', '破境杀戮', '对距离 4 格以上的远程敌人独立增伤 +22%！', 'sniper_focus'],
  ['magic_missile', '魔法飞弹 · Magic Missile', 'epic', '🌟', '技能异变', '施放技能时概率额外发射追踪幻影飞弹！', 'phantom_echo'],
  ['phenomenal_evil', '超凡邪力 · Phenomenal Evil', 'epic', '🔥', '进攻法则', '每次强化永久叠加总攻击力 +25%！', 'berserk_giant'],
  ['eureka', '尤里卡 · Eureka', 'epic', '💡', '进攻法则', '把暴击与属性转化为极速：暴击率 +8%，暴伤 +32%！', 'crit_execution'],
  ['marksmage', '魔射 · Marksmage', 'epic', '🎯', '破境杀戮', '暴击几率 +8%，暴击伤害 +32%，直伤技能爆发飙升！', 'crit_execution'],
  ['rabble_rousing', '煽动群众 · Rabble Rousing', 'epic', '❤️', '不朽守护', '施法与命中持续窃取生命，生命偷取 +4%！', 'vampire_fang'],
  ['vampirism', '吸血习性 · Vampirism', 'epic', '❤️', '不朽守护', '全能吸血：生命偷取 +4%（溢出自动转最大生命）！', 'vampire_fang'],
  ['transmute_prismatic', '质变：混沌 · Transmute: Chaos', 'epic', '🎲', '太古寻宝', '【旧版彩蛋】远古/太古装备觉醒概率大幅提高！', 'primal_omen'],
  ['apex_predator', '顶级掠食者 · Apex Predator', 'epic', '🐉', '破境杀戮', '对精英与首领造成 +22% 独立伤害并削减目标生命！', 'giant_slayer'],
  ['clown_college', '小丑学院 · Clown College', 'epic', '🃏', '技能异变', '死亡引爆残骸：击败任何怪物引发 125%+ 范围烈焰尸爆！', 'corpse_explode'],
  ['laser_eyes', '激光眼 · Laser Eyes', 'epic', '❄️', '技能异变', '定期向周围释放极寒冲击环，冻结敌人并造成高额范围伤！', 'frost_pulse'],
  ['thorn_mail', '钢棘之环 · Steel Your Heart', 'epic', '🌵', '不朽守护', '受到攻击时向周围爆发荆棘反击伤害！', 'thorns_retribution'],

  // --- 白银阶（Silver · 实用强化与老版经典） ---
  ['adapt', '自适应之力 · ADAPt', 'rare', '⚔️', '进攻法则', '自适应转化：总攻击力 +25%！', 'berserk_giant'],
  ['escapade', '逃逸大师 · Escapade', 'rare', '💨', '进攻法则', '移速 +6%，攻速 +12%，冷却缩减 +9%！', 'chrono_flux'],
  ['erosion', '侵蚀 · Erosion', 'rare', '💎', '破境杀戮', '所有投射物穿透 +1，爆炸与挥砍范围扩大 +8%！', 'pierce_prism'],
  ['ice_cold', '透心凉 · Ice Cold', 'rare', '❄️', '破境杀戮', '所有攻击附带寒冷减速，对减速/冻结目标增伤 +22%！', 'frost_chill'],
  ['snow_day', '下雪天 · Snow Day', 'rare', '⛄', '技能异变', '【大乱斗专属】附带极寒脉动冻结范围敌人！', 'frost_pulse'],
  ['masterwork', '大师锻造 · Masterwork', 'rare', '⚒️', '太古寻宝', '装备寻宝率与货币获取量大幅提升！', 'treasure_greed'],
  ['first_aid', '急救包 · First-Aid Kit', 'rare', '💧', '不朽守护', '生命偷取 +4%，击杀额外回复生命！', 'vampire_fang'],
  ['blunt_force', '钝器打击 · Blunt Force', 'rare', '🛡️', '破境杀戮', '近身肉搏增伤 +22%，并提高近战减伤！', 'close_quarters'],

  // ==================== 新增 15 张高爆爽感经典 LOL 海克斯（扩充至 87 张！） ====================
  ['apex_inventor', '极客发明家 · Apex Inventor', 'ancient', '⚙️', '进攻法则', '装备与海克斯冷却全面加速，攻速与技能循环暴涨！', 'chrono_flux'],
  ['dark_blessing', '黑暗契约 · Dark Blessing', 'ancient', '🩸', '不朽守护', '汲取敌人灵魂转化为巨额全能吸血与护甲！', 'vampire_fang'],
  ['fey_magic', '仙灵魔法 · Fey Magic', 'epic', '🧚', '技能异变', '定期释放极寒魔法环冻结并减速周围怪物！', 'frost_pulse'],
  ['holy_fire', '圣火 · Holy Fire', 'epic', '🔥', '技能异变', '攻击与核心技能引发天火陨石轰击！', 'meteor_shower'],
  ['frost_wraith', '冰霜怨灵 · Frost Wraith', 'epic', '❄️', '破境杀戮', '所有攻击施加寒冷减速，对减速目标伤害 +22%！', 'frost_chill'],
  ['goredrinker', '渴血战斧 · Goredrinker', 'epic', '🪓', '不朽守护', '每次叠加提高吸血与最大生命续航！', 'vampire_fang'],
  ['executioner_edge', '斩杀之锋 · Executioner', 'epic', '🗡️', '破境杀戮', '对精英与首领伤害暴涨，残血斩杀能力极大提升！', 'giant_slayer'],
  ['lightning_rod', '避雷针 · Lightning Rod', 'ancient', '⚡', '技能异变', '命中高概率弹射连锁天雷轰击周围敌群！', 'chain_thunder'],
  ['omni_vamp', '贪欲猎手 · Ravenous Hunter', 'rare', '🧛', '不朽守护', '全能吸血 +4%，战斗持续回血（溢出自动转生命）！', 'vampire_fang'],
  ['celestial_body', '星界躯体 · Celestial Body', 'rare', '🛡️', '不朽守护', '最大生命 +30%、护甲 +35%，坦度直线飞跃！', 'iron_fortress'],
  ['crit_surge', '狂暴之刃 · Crit Surge', 'epic', '🎯', '进攻法则', '暴击几率 +8%、暴击伤害 +32%，直伤爆发飙升！', 'crit_execution'],
  ['echo_storm', '风暴回响 · Storm Echo', 'ancient', '🌀', '技能异变', '攻击概率引发虚空引力震爆聚拢敌群！', 'gravity_vortex'],
  ['shadow_volley', '幽影连射 · Shadow Volley', 'ancient', '🏹', '技能异变', '所有投射物、火球、箭矢数量额外 +1！', 'multi_proj'],
  ['soul_detonate', '灵魂爆破 · Soul Detonate', 'epic', '💥', '技能异变', '击杀怪物引发高额范围灵魂尸爆清场！', 'corpse_explode'],
  ['prismatic_luck', '棱彩祝福 · Prismatic Luck', 'ancient', '🌈', '太古寻宝', '寻宝爆率与远古/太古装备掉落概率大幅提高！', 'primal_omen'],

  // --- 召唤流派专属海克斯（扩充仆从数量、体型与光环强度 · 总计 90 张！） ---
  ['astral_legion', '星灵军团 · Astral Legion', 'ancient', '👑', '技能异变', '召唤仆从上限 +2，所有召唤物伤害 +40%、攻击频率 +25%！'],
  ['soul_bond', '灵魂链接 · Soul Bond', 'epic', '🔮', '不朽守护', '召唤仆从上限 +1，仆从命中额外回复主人生命并协同施加元素异常！'],
  ['spirit_banner', '统御战旗 · Spirit Banner', 'rare', '🚩', '进攻法则', '召唤仆从体型变大、嘲讽仇恨范围 +40%、伤害 +30%！'],
];

export const ARCHIVE_EFFECTS: Partial<Record<RuneId, RuneId>> = {};

for (const [key, name, tier, icon, category, text, mappedEffect] of LOL_CARDS) {
  const id = `archive_lol_${key}` as RuneId;
  if (mappedEffect) {
    ARCHIVE_EFFECTS[id] = mappedEffect;
  }
  RUNE_DEFS[id] = {
    id,
    name,
    tier,
    icon,
    category,
    maxStacks: 5,
    descPerStack: (s) => (s > 1 ? `[Lv.${s}] ${text}` : text),
  };
}

export function isArchiveRune(id: string): id is RuneId {
  return id.startsWith('archive_lol_') && id in RUNE_DEFS;
}

export function getAllLolAugments(): RuneDef[] {
  return Object.values(RUNE_DEFS).filter((r) => r.id.startsWith('archive_lol_'));
}

/** Single source of truth for Team-Wide Aura Hextech Augments (buff hero + all summons + pets!) */
export const AURA_RUNE_IDS = new Set<string>([
  'archive_lol_omni_soul',
  'archive_lol_symphony_war',
  'archive_lol_cloud',
  'archive_lol_ocean',
  'archive_lol_inferno',
  'archive_lol_courage_colossus',
  'archive_lol_mountain',
  'archive_lol_golden_spatula',
  'archive_lol_astral_legion',
  'archive_lol_spirit_banner',
  'prism_legion',
]);

export function isAuraRune(id: string): boolean {
  return AURA_RUNE_IDS.has(id);
}

export function archiveChoice(excluded: RuneId[]): RuneDef | undefined {
  const pool = getAllLolAugments().filter((r) => !excluded.includes(r.id));
  if (pool.length === 0) return undefined;
  const roll = Math.random();
  const tier = roll < 0.56 ? 'rare' : roll < 0.86 ? 'epic' : 'ancient';
  const matches = pool.filter((r) => r.tier === tier);
  const eligible = matches.length ? matches : pool;
  return eligible[Math.floor(Math.random() * eligible.length)];
}

/** Daily Monthly Card / Premium Monthly Card / Shop Blind Box roll! */
export function rollBlindBoxAugment(isPremium: boolean, excluded: RuneId[] = []): RuneDef {
  const all = getAllLolAugments();
  const unowned = all.filter((r) => !excluded.includes(r.id));
  const pool = unowned.length > 0 ? unowned : all;

  const roll = Math.random();
  const tier: RuneDef['tier'] = isPremium
    ? roll < 0.5 ? 'ancient' : 'epic'
    : roll < 0.14 ? 'ancient' : roll < 0.48 ? 'epic' : 'rare';

  const matches = pool.filter((r) => r.tier === tier);
  const eligible = matches.length > 0 ? matches : pool;
  return eligible[Math.floor(Math.random() * eligible.length)];
}

export function rollGuaranteedPrismaticAugment(excluded: RuneId[] = []): RuneDef {
  const all = getAllLolAugments().filter((r) => r.tier === 'ancient');
  const unowned = all.filter((r) => !excluded.includes(r.id));
  const pool = unowned.length > 0 ? unowned : all;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * ALL dungeon modes (Rift / Sanctum / Boss Raid / Rainbow) now draft strictly from the LOL Hextech pool!
 */
export function rollRuneChoices(
  currentStacks: Partial<Record<RuneId, number>>,
  count = 3,
  rainbow = false
): RuneDef[] {
  let available = getAllLolAugments().filter(
    (r) => (currentStacks[r.id] ?? 0) < r.maxStacks
  );
  // Never run dry even if a player maxes all 87 augments — fall back to full pool so upgrades always stay fun!
  if (available.length === 0) {
    available = getAllLolAugments();
  }
  const picked: RuneDef[] = [];
  const usedCats = new Set<string>();

  // Weight toward variety while keeping authentic Silver / Gold / Prismatic excitement
  for (let attempt = 0; attempt < 25 && picked.length < count; attempt++) {
    const roll = Math.random();
    const tier: RuneDef['tier'] = roll < 0.5 ? 'rare' : roll < 0.84 ? 'epic' : 'ancient';
    const tierPool = available.filter(
      (r) => r.tier === tier && !picked.includes(r) && (attempt > 10 || !usedCats.has(r.category))
    );
    if (tierPool.length > 0) {
      const pick = tierPool[Math.floor(Math.random() * tierPool.length)];
      picked.push(pick);
      usedCats.add(pick.category);
    }
  }
  const rest = available.filter((r) => !picked.includes(r)).sort(() => Math.random() - 0.5);
  for (const r of rest) {
    if (picked.length >= count) break;
    picked.push(r);
  }

  if (rainbow && count > 0) {
    const special = [
      RUNE_DEFS.prism_fury,
      RUNE_DEFS.prism_ward,
      RUNE_DEFS.prism_legion,
      RUNE_DEFS.prism_cataclysm,
      RUNE_DEFS.prism_haste,
      RUNE_DEFS.prism_reap,
    ].filter((r) => (currentStacks[r.id] ?? 0) < r.maxStacks);
    if (special.length) {
      picked.splice(0, picked.length >= count ? 1 : 0, special[Math.floor(Math.random() * special.length)]);
    }
  }
  return picked;
}
