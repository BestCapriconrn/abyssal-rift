export type ClassId = 'barbarian' | 'sorcerer' | 'rogue';
export type DifficultyId = 1 | 2 | 3 | 4;
export type BiomeId = 'camp' | 'crypt' | 'sanctum' | 'forge' | 'emerald_sanctum' | 'boss_throne' | 'rainbow' | 'hex_archive';
export type Rarity = 'common' | 'magic' | 'rare' | 'legendary' | 'mythic' | 'set' | 'rainbow';
export type EquipmentQuality = 'normal' | 'ancient' | 'primal';
export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'amulet';

export type AffixType =
  | 'flatAtk'
  | 'pctAtk'
  | 'flatHp'
  | 'flatArmor'
  | 'critRate'
  | 'critDmg'
  | 'atkSpeed'
  | 'moveSpeed'
  | 'cdr'
  | 'lifeSteal'
  | 'dropBonus';

export interface ItemAffix {
  type: AffixType;
  value: number;
  sacred?: boolean;
  primalMax?: boolean;
}

export type LegendaryAspectId =
  | 'barb_whirl_blades'
  | 'barb_quake_leap'
  | 'barb_cleave_wave'
  | 'sorc_split_fireball'
  | 'sorc_nova_echo'
  | 'sorc_chain_missile'
  | 'rogue_shadow_rain'
  | 'rogue_dash_knives'
  | 'rogue_venom_burst'
  | 'univ_lightning_proc'
  | 'univ_barrier_ward'
  | 'mythic_hellfire_crown'
  | 'mythic_soul_harvester'
  | 'mythic_tyrant_treads'
  | 'rainbow_omni_reaction'
  | 'rainbow_boss_breaker'
  | 'rainbow_echo_hex'
  | 'rainbow_barb_bleed'
  | 'rainbow_barb_titan'
  | 'rainbow_sorc_summon'
  | 'rainbow_sorc_inferno'
  | 'rainbow_sorc_storm'
  | 'rainbow_rogue_poison'
  | 'rainbow_rogue_volley';

export type SetId =
  | 'barb_wastes'
  | 'sorc_talrasha'
  | 'rogue_shadow'
  | 'barb_growth'
  | 'sorc_growth'
  | 'rogue_growth' | 'prism_set';

export interface ItemAspect {
  id: LegendaryAspectId;
  name: string;
  desc: string;
}

export interface Item {
  uid: string;
  name: string;
  slot: EquipSlot;
  subTypeLabel: string;
  icon: string;
  rarity: Rarity;
  qualityTier?: EquipmentQuality; // For Red (mythic) & Green (set): 'normal' | 'ancient' | 'primal'
  itemPower: number;
  reqLevel: number; // 1..50
  classRestriction: ClassId | null;
  upgradeLevel: number; // 0..5 normally, up to +10 via Lv.50 Sacred Reforge
  ascension?: 0 | 1;
  archiveSeal?: RuneId;
  bloodSlot?: number;
  reforgeCount?: number;
  temperedAffix?: ItemAffix;
  setId?: SetId;
  isGrowthSet?: boolean;
  growthLevel?: number; // Infinite soul evolution rank (+1阶, +2阶...)
  growthSouls?: number; // Current absorbed soul progress toward next growthLevel
  growthSyncedHeroLv?: number; // Last synced hero level (1..50) for automatic level-up scaling
  baseAtk: number;
  baseArmor: number;
  baseHp: number;
  affixes: ItemAffix[];
  aspect?: ItemAspect;
  sellValue: number;
  salvageOre: number;
  isNew?: boolean;
  locked?: boolean;
}

export type SkillSlotId = 'basic' | 'core' | 'dash' | 'ultimate';

export interface SkillDef {
  keyLabel: string;
  name: string;
  desc: string;
  cooldown: number;
  resourceCost: number;
  resourceGain?: number;
  color: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  primaryStatName: string;
  resourceName: string;
  resourceColor: string;
  weaponLabel: string;
  armorLabel: string;
  themeColor: string;
  desc: string;
  baseHp: number;
  hpPerLevel: number;
  baseAtk: number;
  atkPerLevel: number;
  baseArmor: number;
  armorPerLevel: number;
  baseCritRate: number;
  baseMoveSpeed: number;
  skills: {
    basic: SkillDef;
    core: SkillDef;
    dash: SkillDef;
    ultimate: SkillDef;
  };
}

export type TalentNodeId = string;

export interface OverflowConversionInfo {
  statKey:
    | 'critRate'
    | 'cdr'
    | 'atkSpeed'
    | 'moveSpeed'
    | 'lifeSteal'
    | 'damageReduction'
    | 'coreCostReduction';
  label: string;
  overflowText: string;
  bonusText: string;
}

export interface ComputedStats {
  maxHp: number;
  atk: number;
  armor: number;
  damageReduction: number;
  critRate: number;
  critDmg: number;
  atkSpeed: number;
  moveSpeed: number;
  cdr: number;
  lifeSteal: number;
  dropBonus: number;
  coreCostReduction: number;
  coreDmgMult: number;
  basicDmgMult: number;
  ultDmgMult: number;
  aspects: Set<LegendaryAspectId>;
  activeSetCounts: Partial<Record<SetId, number>>;
  talents: Record<string, number>;
  cappedStats: Set<string>;
  overflowConversions: OverflowConversionInfo[];
}

export type RuneId =
  | 'multi_proj'
  | 'corpse_explode'
  | 'orbit_blades'
  | 'chain_thunder'
  | 'meteor_shower'
  | 'gravity_vortex'
  | 'frost_pulse'
  | 'phantom_echo'
  | 'pierce_prism'
  | 'berserk_giant'
  | 'crit_execution'
  | 'chrono_flux'
  | 'giant_slayer'
  | 'combo_frenzy'
  | 'frost_chill'
  | 'core_overdrive'
  | 'ult_cataclysm'
  | 'sniper_focus'
  | 'close_quarters'
  | 'vampire_fang'
  | 'iron_fortress'
  | 'sacred_barrier'
  | 'thorns_retribution'
  | 'phoenix_rebirth'
  | 'treasure_greed'
  | `archive_card_${number}`
  | `archive_lol_${string}`
  | 'primal_omen' | 'prism_fury' | 'prism_ward' | 'prism_legion' | 'prism_cataclysm' | 'prism_haste' | 'prism_reap' | 'archive_cull' | 'archive_stride' | 'archive_tempo';

export type RuneCategory = '技能异变' | '进攻法则' | '破境杀戮' | '不朽守护' | '太古寻宝';

export interface RuneDef {
  id: RuneId;
  name: string;
  category: RuneCategory;
  icon: string;
  tier: 'rare' | 'epic' | 'ancient';
  maxStacks: number;
  descPerStack: (stacks: number) => string;
}

export type MasteryStat = 'crit' | 'power' | 'guard' | 'luck' | 'corruption';
export type PetId = 'ember' | 'moon' | 'star' | 'dragon' | 'chimera';
export interface HeroProfile {
  specialization?: string;
  archiveDiscovered?: RuneId[];
  rainbowPity?: number;
  bestTrainingDps?: number;
  archiveCores?: number;
  archiveTickets?: number;
  wing?: { kind: number; archiveSeal?: RuneId };
  shrine?: Item[][];
  inscriptions?: number[];
  activeInscriptions?: boolean[];
  masteryLevel?: number;
  mastery?: Partial<Record<MasteryStat, number>>;
  pets?: Partial<Record<PetId, number>>;
  activePet?: PetId;
  autoCastSkills?: Partial<Record<SkillSlotId, boolean>>;
  classId: ClassId;
  level: number; // 1..50
  xp: number;
  maxBackpack: number; // Unlimited expansion via Boss Vouchers!
  talents: Record<string, number>;
  permanentRunes?: Partial<Record<RuneId, number>>; // Permanent Tower Blessings carried out of the tower!
  equipped: Partial<Record<EquipSlot, Item>>;
  backpack: Item[];
  highestRiftByDiff: Record<DifficultyId, number>;
  savedRiftFloorByDiff?: Record<DifficultyId, number>;
  maxReachedRiftByDiff?: Record<DifficultyId, number>;
  highestSanctumFloor?: number;
  savedSanctumFloor?: number;
  maxReachedSanctumFloor?: number;
  highestBossRaidTier?: number;
  savedBossRaidTier?: number;
  maxReachedBossRaidTier?: number;
}

export type AutoSellKeepQuality = 'none' | 'ancient_only' | 'ancient_plus' | 'primal_only';

export interface GameSettings {
  pixelSize: 1 | 2 | 3 | 4;
  shadowQuality: 'high' | 'medium' | 'off';
  outlineStrength: 'sharp' | 'soft' | 'off';
  particleDensity: 'high' | 'medium' | 'low';
  screenShake: boolean;
  showDamageNumbers: boolean;
  muted: boolean;
  masterVolume: number;
  sfxVolume: number;
  lootVolume: number;
  ambientEnabled: boolean;
  autoLegacyHex?: boolean;
  autoHexEnabled?: boolean;
  autoHexPrefs?: RuneId[];
  autoHexMaxRerolls?: number;
  autoPickupEquip: boolean;
  autoSellRarities: Partial<Record<Rarity, boolean>>;
  autoSellKeepQuality: AutoSellKeepQuality;
  keepRainbow?: boolean;
}

export interface AccountSaveData {
  version: number;
  activeClass: ClassId;
  selectedDifficulty: DifficultyId;
  gold: number;
  ore: number; // Stackable Enhancement Stones
  expansionVouchers: number; // Stackable Boss-dropped Bag Expansion Vouchers
  petCrystals?: number;
  ascensionStones?: number;
  inscriptionDust?: number;
  bloodGems?: number;
  diamonds?: number;
  monthlyCardExpireAt?: number;
  premiumCardExpireAt?: number;
  monthlyBoxClaimDate?: string;
  premiumBoxClaimDate?: string;
  lastOnlineAt?: number;
  compensationNotice?: string;
  sharedStash: Item[];
  heroes: Record<ClassId, HeroProfile>;
  muted: boolean;
  settings: GameSettings;
}
