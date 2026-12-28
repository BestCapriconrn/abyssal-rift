import * as THREE from 'three';
import { BiomeId } from '../types';

export interface BiomePalette {
  id: BiomeId;
  name: string;
  subtitle: string;
  bgHex: number;
  fogHex: number;
  ambientHex: number;
  dirLightHex: number;
  tileBase: [string, string, string];
  tileAccent: string;
  cliffTop: string;
  cliffMid: string;
  cliffDeep: string;
  torchColor: number;
  torchCss: string;
  pillarHex: number;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  camp: {
    id: 'camp',
    name: '残火庇护所',
    subtitle: '安全营地 · 整备与铁匠',
    bgHex: 0x17293a,
    fogHex: 0x466673,
    ambientHex: 0xa8c8be,
    dirLightHex: 0xffdfac,
    tileBase: ['#a2917d', '#978774', '#b09d86'],
    tileAccent: '#766856',
    cliffTop: '#242832',
    cliffMid: '#181b22',
    cliffDeep: '#0f1117',
    torchColor: 0xff8c3b,
    torchCss: '#ff8c3b',
    pillarHex: 0x454c5c,
  },
  crypt: {
    id: 'crypt',
    name: '腐朽墓穴',
    subtitle: '亡灵骸骨与幽绿魂火',
    bgHex: 0x070c0e,
    fogHex: 0x070c0e,
    ambientHex: 0x425b5e,
    dirLightHex: 0x84b6bf,
    tileBase: ['#1f2b2e', '#1a2427', '#263538'],
    tileAccent: '#2f4547',
    cliffTop: '#182224',
    cliffMid: '#10181a',
    cliffDeep: '#090e10',
    torchColor: 0x38f2a6,
    torchCss: '#38f2a6',
    pillarHex: 0x34474a,
  },
  sanctum: {
    id: 'sanctum',
    name: '血色圣堂',
    subtitle: '邪神祭坛与猩红魔仆',
    bgHex: 0x100609,
    fogHex: 0x100609,
    ambientHex: 0x633b46,
    dirLightHex: 0xc9899b,
    tileBase: ['#311b22', '#28151b', '#3b2029'],
    tileAccent: '#542936',
    cliffTop: '#261319',
    cliffMid: '#1a0c10',
    cliffDeep: '#0f0609',
    torchColor: 0xff2e55,
    torchCss: '#ff2e55',
    pillarHex: 0x4d2a35,
  },
  forge: {
    id: 'forge',
    name: '深渊熔炉',
    subtitle: '焦黑黑曜石与地狱火魔',
    bgHex: 0x110905,
    fogHex: 0x110905,
    ambientHex: 0x634839,
    dirLightHex: 0xd99b66,
    tileBase: ['#29211e', '#211a18', '#332824'],
    tileAccent: '#6b3118',
    cliffTop: '#211917',
    cliffMid: '#17100e',
    cliffDeep: '#0d0807',
    torchColor: 0xff621a,
    torchCss: '#ff621a',
    pillarHex: 0x3d302c,
  },
  emerald_sanctum: {
    id: 'emerald_sanctum',
    name: '远古翡翠圣殿',
    subtitle: '50级终局副本 · 极凶魔潮与绿色神圣套装',
    bgHex: 0x040f0b,
    fogHex: 0x040f0b,
    ambientHex: 0x3a6b56,
    dirLightHex: 0x7ef2be,
    tileBase: ['#152620', '#101e19', '#1c332b'],
    tileAccent: '#1f6e4c',
    cliffTop: '#11211b',
    cliffMid: '#0b1713',
    cliffDeep: '#050c09',
    torchColor: 0x1aff7a,
    torchCss: '#1aff7a',
    pillarHex: 0x24473a,
  },
  hex_archive: {
    id:'hex_archive', name:'海克斯秘闻', subtitle:'清扫秘闻守卫，击败回声典狱长',
    bgHex:0x101a29, fogHex:0x212f44, ambientHex:0x8faac8, dirLightHex:0xadd6fb,
    tileBase:['#243b4a','#2d374d','#343e54'],tileAccent:'#50788f',
    cliffTop:'#253547',cliffMid:'#182534',cliffDeep:'#101823',
    torchColor:0x7bcaf0, torchCss:'#7bcaf0',pillarHex:0x45556f,
  },
  rainbow: {
    id:'rainbow', name:'彩虹秘境', subtitle:'七曜草甸 · 彩虹魔羊',
    bgHex:0x39486a, fogHex:0x566c85, ambientHex:0xc7e6ed, dirLightHex:0xffdcba,
    tileBase:['#397767','#7774a8','#578d92'], tileAccent:'#e7c989',
    cliffTop:'#526d88',cliffMid:'#54486c',cliffDeep:'#302b51',torchColor:0x87ffdd,torchCss:'#87ffdd',pillarHex:0x9984b2,
  },
  boss_throne: {
    id: 'boss_throne',
    name: '炼狱魔神王座',
    subtitle: '高难BOSS连战副本 · 超高爆率产出【成长型套装】',
    bgHex: 0x100514,
    fogHex: 0x100514,
    ambientHex: 0x897784,
    dirLightHex: 0xf6c7b5,
    tileBase: ['#24122b', '#1b0d21', '#2f1738'],
    tileAccent: '#6b1d4f',
    cliffTop: '#1e0e24',
    cliffMid: '#130817',
    cliffDeep: '#09030c',
    torchColor: 0xff2a7a,
    torchCss: '#ff2a7a',
    pillarHex: 0x451f4d,
  },
};

const textureCache = new Map<string, THREE.CanvasTexture>();

export function makeTileTexture(biome: BiomeId, variant = 0): THREE.CanvasTexture {
  const key = `tile_${biome}_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const pal = BIOME_PALETTES[biome];
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.tileBase[variant % pal.tileBase.length];
  ctx.fillRect(0, 0, 16, 16);

  // Pixel stone border mortar
  ctx.fillStyle = biome === 'camp' ? 'rgba(60,44,36,0.19)' : 'rgba(0,0,0,0.34)';
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 0, 1, 16);
  if (variant % 2 === 0) {
    ctx.fillRect(0, 8, 16, 1);
    ctx.fillRect(8, 0, 1, 8);
  }

  // Pixel specular highlight edge
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(1, 1, 14, 1);
  ctx.fillRect(1, 1, 1, 6);

  // Procedural noise speckles / cracks
  let seed = (variant + 1) * 7919 + biome.charCodeAt(0) * 131;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 12; i++) {
    const px = 1 + Math.floor(rand() * 14);
    const py = 1 + Math.floor(rand() * 14);
    ctx.fillStyle = rand() > 0.45 ? pal.tileAccent : 'rgba(0,0,0,0.28)';
    ctx.fillRect(px, py, 1, 1);
  }

  // Magma crack glow on forge variant 2, or Emerald Rune vein on emerald_sanctum variant 2
  if (biome === 'forge' && variant === 2) {
    ctx.fillStyle = '#ff5500';
    ctx.fillRect(4, 5, 3, 1);
    ctx.fillRect(7, 6, 4, 1);
    ctx.fillStyle = '#ffaa22';
    ctx.fillRect(5, 5, 1, 1);
  } else if (biome === 'emerald_sanctum' && variant === 2) {
    ctx.fillStyle = '#00e66b';
    ctx.fillRect(3, 7, 4, 1);
    ctx.fillRect(7, 5, 1, 3);
    ctx.fillStyle = '#99ffcc';
    ctx.fillRect(5, 7, 1, 1);
  } else if (biome === 'boss_throne' && variant === 2) {
    ctx.fillStyle = '#ff2a7a';
    ctx.fillRect(3, 4, 5, 1);
    ctx.fillRect(6, 5, 1, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(5, 4, 1, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function makeCliffSideTexture(biome: BiomeId): THREE.CanvasTexture {
  const key = `cliff_${biome}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const pal = BIOME_PALETTES[biome];
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.cliffTop;
  ctx.fillRect(0, 0, 16, 8);
  ctx.fillStyle = pal.cliffMid;
  ctx.fillRect(0, 8, 16, 12);
  ctx.fillStyle = pal.cliffDeep;
  ctx.fillRect(0, 20, 16, 12);

  // Vertical strata pixel blocks
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 0, 1, 32);
  ctx.fillRect(8, 6, 1, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(2, 1, 5, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}
