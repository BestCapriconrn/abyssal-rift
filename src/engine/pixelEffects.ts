import * as THREE from 'three';
import { pixelFxAtlas } from './pixelFxAtlas';
import { easternEffects, type EasternEffect } from './easternEffects';

type Atlas = keyof typeof pixelFxAtlas;
export type PixelEffect = Atlas | EasternEffect;
type Carrier = 'Billboard' | 'GroundPlane' | 'Projectile';
type Surface = THREE.Sprite | THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
interface Playback {
  surface: Surface;
  effect: PixelEffect;
  life: number;
  duration: number;
  frame: number;
  size: number;
  velocity?: THREE.Vector3;
}

const ground = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

interface EffectMeta { columns:number; rows:number; frames:number; aspect:number; fps?:number; carrier:Carrier; blend?:string }

function options(effect: PixelEffect): EffectMeta {
  return effect in easternEffects
    ? easternEffects[effect as EasternEffect]
    : {...pixelFxAtlas[effect as Atlas], carrier:'Billboard'};
}

export class PixelEffects {
  private readonly textures = new Map<Atlas, THREE.Texture>();
  private readonly easternTextures = new Map<EasternEffect, THREE.Texture>();
  private readonly active: Playback[] = [];
  private readonly pooled = new Map<PixelEffect, Surface[]>();
  private readonly projectiles = new Map<EasternEffect, THREE.MeshBasicMaterial>();
  private projectileClock = 0;
  private readonly streak = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2);

  constructor(private readonly group: THREE.Group) {
    const loader = new THREE.TextureLoader();
    const loadTexture = (url: string) => {
      const texture = loader.load(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      return texture;
    };
    for (const atlas of Object.keys(pixelFxAtlas) as Atlas[]) {
      this.textures.set(atlas, loadTexture('/art/pixelfx/' + atlas + '.png'));
    }
    for (const effect of Object.keys(easternEffects) as EasternEffect[]) {
      this.easternTextures.set(effect, loadTexture('/art/pixelfx/eastern/' + effect + '.png'));
    }
  }

  public createProjectile(effect: EasternEffect, color: number, length: number): THREE.Mesh {
    let material = this.projectiles.get(effect);
    if (!material) {
      const map = this.easternTextures.get(effect)!.clone();
      const {columns, rows} = easternEffects[effect];
      const frame = 0;
      map.repeat.set(1 / columns, 1 / rows);
      map.offset.set((frame % columns) / columns, 1 - (Math.floor(frame / columns) + 1) / rows);
      map.needsUpdate = true;
      material = new THREE.MeshBasicMaterial({map, transparent: true, opacity: .93, alphaTest: .03, side: THREE.DoubleSide, depthWrite: false, toneMapped: false});
      this.projectiles.set(effect, material);
    }
    const materialKey = `${effect}:${color}`;
    let tinted = this.tintedProjectiles.get(materialKey);
    if (!tinted) {
      tinted = material.clone();
      tinted.color.setHex(color).lerp(new THREE.Color(0xffffff), .45);
      this.tintedProjectiles.set(materialKey, tinted);
    }
    const mesh = new THREE.Mesh(this.streak, tinted);
    mesh.name = 'pixelfx-projectile';
    mesh.scale.set(1, length * .51, length);
    return mesh;
  }

  private readonly tintedProjectiles = new Map<string, THREE.MeshBasicMaterial>();

  public play(effect: PixelEffect, pos: THREE.Vector3, size: number, duration: number, limit: number, rotation: number, color?: number, velocity?: THREE.Vector3): boolean {
    const config = options(effect);
    const texture = this.easternTextures.get(effect as EasternEffect) ?? this.textures.get(effect as Atlas);
    if (!texture?.image?.width || this.active.length >= limit) return false;
    const surface = this.pooled.get(effect)?.pop() ?? this.createSurface(texture, config.carrier);
    surface.material.color.set(color ?? 0xffffff).lerp(new THREE.Color(0xffffff), .60);
    surface.material.blending = config.blend === 'Add' ? THREE.AdditiveBlending : THREE.NormalBlending;
    surface.material.opacity = 1;
    if (surface instanceof THREE.Sprite) {
      surface.material.rotation = rotation;
      surface.position.set(pos.x, Math.max(.38, pos.y) + size * .14, pos.z);
      surface.scale.set(size * Math.min(1, config.aspect), size * Math.min(1, 1 / config.aspect), 1);
    } else {
      surface.rotation.y = rotation;
      surface.position.set(pos.x, Math.max(0, pos.y) + .041, pos.z);
      surface.scale.set(size, 1, size);
    }
    const playback = {surface, effect, life: 0, duration, frame: -1, size, velocity};
    this.setFrame(playback, 0);
    this.active.push(playback);
    this.group.add(surface);
    return true;
  }

  private createSurface(texture: THREE.Texture, carrier: Carrier): Surface {
    const map = texture.clone();
    map.needsUpdate = true;
    const common = { map, transparent: true, depthWrite: false, alphaTest: .025, toneMapped: false };
    const surface = carrier === 'GroundPlane'
      ? new THREE.Mesh(ground, new THREE.MeshBasicMaterial({...common, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}))
      : new THREE.Sprite(new THREE.SpriteMaterial(common));
    surface.name = `pixelfx-${carrier}`;
    return surface;
  }

  private setFrame(playback: Playback, frame: number): void {
    if (playback.frame === frame) return;
    playback.frame = frame;
    const map = playback.surface.material.map!;
    const { columns, rows } = options(playback.effect);
    map.repeat.set(1 / columns, 1 / rows);
    map.offset.set((frame % columns) / columns, 1 - (Math.floor(frame / columns) + 1) / rows);
  }

  private recycle(playback: Playback): void {
    playback.surface.removeFromParent();
    let entries = this.pooled.get(playback.effect);
    if (!entries) this.pooled.set(playback.effect, entries = []);
    if (entries.length < 4) entries.push(playback.surface);
    else {
      playback.surface.material.map?.dispose();
      playback.surface.material.dispose();
    }
  }

  public clear(): void {
    for (const playback of this.active) this.recycle(playback);
    this.active.length = 0;
  }

  public update(dt: number): void {
    this.projectileClock = (this.projectileClock + dt) % 60;
    for (const [effect, material] of this.projectiles) {
      const {columns,rows,frames,fps} = easternEffects[effect];
      const frame = Math.floor(this.projectileClock * fps) % frames;
      material.map!.offset.set((frame % columns)/columns, 1-(Math.floor(frame/columns)+1)/rows);
    }
    for (let i = this.active.length - 1; i >= 0; i--) {
      const playback = this.active[i];
      playback.life += dt;
      const phase = playback.life / playback.duration;
      if (phase >= 1) {
        this.recycle(playback);
        this.active.splice(i, 1);
        continue;
      }
      this.setFrame(playback, Math.min(options(playback.effect).frames - 1, Math.floor(phase * options(playback.effect).frames)));
      if (!(playback.surface instanceof THREE.Sprite)) {
        playback.surface.scale.x = playback.surface.scale.z = playback.size * (.36 + .64 * phase);
      }
      if (playback.velocity) playback.surface.position.addScaledVector(playback.velocity, dt);
      playback.surface.material.opacity = Math.min(1, (1 - phase) * 3.7);
    }
  }
}
