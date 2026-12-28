import * as THREE from 'three';
import { pixelFxAtlas } from './pixelFxAtlas';

export type PixelEffect = keyof typeof pixelFxAtlas;

interface Playback {
  sprite: THREE.Sprite;
  effect: PixelEffect;
  life: number;
  duration: number;
  frame: number;
}

export class PixelEffects {
  private readonly textures = new Map<PixelEffect, THREE.Texture>();
  private readonly active: Playback[] = [];
  private readonly pooled = new Map<PixelEffect, THREE.Sprite[]>();

  constructor(private readonly group: THREE.Group) {
    const loader = new THREE.TextureLoader();
    for (const effect of Object.keys(pixelFxAtlas) as PixelEffect[]) {
      loader.load('/art/pixelfx/' + effect + '.png', texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.magFilter = texture.minFilter = THREE.NearestFilter;
        texture.generateMipmaps = false;
        this.textures.set(effect, texture);
      });
    }
  }

  public play(effect: PixelEffect, pos: THREE.Vector3, size: number, duration: number, limit: number, rotation: number): boolean {
    const texture = this.textures.get(effect);
    if (!texture || this.active.length >= limit) return false;
    const meta = pixelFxAtlas[effect];
    const sprite = this.pooled.get(effect)?.pop() ?? this.createSprite(texture);
    sprite.material.rotation = rotation;
    sprite.position.set(pos.x, Math.max(0.38, pos.y) + size * 0.14, pos.z);
    sprite.scale.set(size * Math.min(1, meta.aspect), size * Math.min(1, 1 / meta.aspect), 1);
    const playback = { sprite, effect, life: 0, duration, frame: -1 };
    this.setFrame(playback, 0);
    this.active.push(playback);
    this.group.add(sprite);
    return true;
  }

  private createSprite(texture: THREE.Texture): THREE.Sprite {
    const map = texture.clone();
    map.needsUpdate = true;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, alphaTest: 0.025, toneMapped: false }));
    sprite.name = 'pixelfx';
    return sprite;
  }

  private setFrame(playback: Playback, frame: number): void {
    if (playback.frame === frame) return;
    playback.frame = frame;
    const map = playback.sprite.material.map!;
    const { columns, rows } = pixelFxAtlas[playback.effect];
    map.repeat.set(1 / columns, 1 / rows);
    map.offset.set((frame % columns) / columns, 1 - (Math.floor(frame / columns) + 1) / rows);
  }

  private recycle(playback: Playback): void {
    playback.sprite.removeFromParent();
    let sprites = this.pooled.get(playback.effect);
    if (!sprites) this.pooled.set(playback.effect, sprites = []);
    sprites.push(playback.sprite);
  }

  public clear(): void {
    for (const playback of this.active) this.recycle(playback);
    this.active.length = 0;
  }

  public update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const playback = this.active[i];
      playback.life += dt;
      if (playback.life >= playback.duration) {
        this.recycle(playback);
        this.active.splice(i, 1);
      } else {
        this.setFrame(playback, Math.floor(playback.life / playback.duration * pixelFxAtlas[playback.effect].frames));
      }
    }
  }
}
