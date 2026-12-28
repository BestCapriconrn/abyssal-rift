import type { ClassId, SkillSlotId } from '../types';

export const heroPortrait: Record<ClassId, string> = {
  barbarian: '/art/ui/portraits/hero-portrait-blade.png',
  sorcerer: '/art/ui/portraits/hero-portrait-tao.png',
  rogue: '/art/ui/portraits/hero-portrait-rogue.png',
};

const skillCells: Record<ClassId, Record<SkillSlotId, number>> = {
  barbarian: {basic: 0, core: 2, dash: 3, ultimate: 4},
  sorcerer: {basic: 7, core: 9, dash: 10, ultimate: 8},
  rogue: {basic: 13, core: 15, dash: 14, ultimate: 17},
};
const specialistCells: Record<ClassId, number> = {barbarian: 1, sorcerer: 6, rogue: 12};

export function skillArtStyle(classId: ClassId, slot: SkillSlotId, summoner: boolean, specialist: boolean): string {
  const cell = summoner ? 20 : specialist ? specialistCells[classId] : skillCells[classId][slot];
  return `--sx:${cell % 6 * 20}%;--sy:${Math.floor(cell / 6) / 3 * 100}%;`;
}
