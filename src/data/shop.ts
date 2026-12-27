import { AccountSaveData } from '../types';

export const MONTHLY_CARD_COST = 100;
export const PREMIUM_CARD_COST = 300;
export const CARD_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_OFFLINE_HOURS = 24;
export const MIN_OFFLINE_MINUTES = 2;

export function todayDateKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isMonthlyActive(save: AccountSaveData, now = Date.now()): boolean {
  return (save.monthlyCardExpireAt ?? 0) > now;
}

export function isPremiumActive(save: AccountSaveData, now = Date.now()): boolean {
  return (save.premiumCardExpireAt ?? 0) > now;
}

export function remainingDays(expireAt: number | undefined, now = Date.now()): number {
  if (!expireAt || expireAt <= now) return 0;
  return Math.max(1, Math.ceil((expireAt - now) / (24 * 60 * 60 * 1000)));
}

/**
 * Monthly Card + Premium Monthly Card bonuses.
 * Buying the same card again ONLY extends duration by +30 days (does NOT stack its own bonus twice).
 * Owning BOTH Monthly Card AND Premium Monthly Card DOES stack their bonuses together!
 */
export function getCardBonuses(save: AccountSaveData, now = Date.now()): {
  xpMult: number;
  rareCurrencyMult: number;
  monthlyOn: boolean;
  premiumOn: boolean;
  canClaimMonthlyBox: boolean;
  canClaimPremiumBox: boolean;
} {
  const monthlyOn = isMonthlyActive(save, now);
  const premiumOn = isPremiumActive(save, now);
  const today = todayDateKey(now);
  return {
    xpMult: 1 + (monthlyOn ? 0.5 : 0) + (premiumOn ? 1.0 : 0), // up to 2.5x (+150%)
    rareCurrencyMult: 1 + (monthlyOn ? 0.5 : 0) + (premiumOn ? 1.2 : 0), // up to 2.7x (+170%)
    monthlyOn,
    premiumOn,
    canClaimMonthlyBox: monthlyOn && save.monthlyBoxClaimDate !== today,
    canClaimPremiumBox: premiumOn && save.premiumBoxClaimDate !== today,
  };
}

export function buyMonthlyCard(save: AccountSaveData, now = Date.now()): boolean {
  if ((save.diamonds ?? 0) < MONTHLY_CARD_COST) return false;
  save.diamonds = (save.diamonds ?? 0) - MONTHLY_CARD_COST;
  const base = Math.max(now, save.monthlyCardExpireAt ?? 0);
  save.monthlyCardExpireAt = base + CARD_DURATION_MS;
  return true;
}

export function buyPremiumCard(save: AccountSaveData, now = Date.now()): boolean {
  if ((save.diamonds ?? 0) < PREMIUM_CARD_COST) return false;
  save.diamonds = (save.diamonds ?? 0) - PREMIUM_CARD_COST;
  const base = Math.max(now, save.premiumCardExpireAt ?? 0);
  save.premiumCardExpireAt = base + CARD_DURATION_MS;
  return true;
}

export interface OfflineRewardSummary {
  minutes: number;
  xp: number;
  gold: number;
  ore: number;
  petCrystals: number;
  bloodGems: number;
  ascensionStones: number;
  inscriptionDust: number;
}

export function calcOfflineRewards(
  save: AccountSaveData,
  heroLevel: number,
  now = Date.now()
): OfflineRewardSummary | null {
  const monthlyOn = isMonthlyActive(save, now);
  const premiumOn = isPremiumActive(save, now);
  if (!monthlyOn && !premiumOn) return null;

  const last = save.lastOnlineAt ?? 0;
  if (last <= 0 || now <= last) return null;

  const rawMinutes = (now - last) / 60000;
  if (rawMinutes < MIN_OFFLINE_MINUTES) return null;

  const minutes = Math.min(MAX_OFFLINE_HOURS * 60, Math.floor(rawMinutes));
  const hours = minutes / 60;
  const lvFactor = 1 + heroLevel * 0.14;

  // Stack rewards when BOTH cards are active!
  const xpRate = (monthlyOn ? 650 : 0) + (premiumOn ? 1800 : 0);
  const goldRate = (monthlyOn ? 1400 : 0) + (premiumOn ? 3800 : 0);
  const oreRate = (monthlyOn ? 18 : 0) + (premiumOn ? 48 : 0);
  const crystalRate = (monthlyOn ? 2 : 0) + (premiumOn ? 5 : 0);
  const bloodRate = (monthlyOn ? 1 : 0) + (premiumOn ? 3 : 0);
  const ascendRate = premiumOn ? 1.5 : 0;
  const dustRate = premiumOn ? 1.0 : 0;

  return {
    minutes,
    xp: Math.max(10, Math.round(xpRate * lvFactor * hours)),
    gold: Math.max(20, Math.round(goldRate * lvFactor * hours)),
    ore: Math.max(1, Math.round(oreRate * hours)),
    petCrystals: Math.max(monthlyOn || premiumOn ? 1 : 0, Math.round(crystalRate * hours)),
    bloodGems: Math.floor(bloodRate * hours + (minutes >= 15 && (monthlyOn || premiumOn) ? 1 : 0)),
    ascensionStones: Math.floor(ascendRate * hours),
    inscriptionDust: Math.floor(dustRate * hours),
  };
}
