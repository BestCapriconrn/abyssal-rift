import { VoxelBurst } from './voxelBurst';
import type { EasternEffect } from './easternEffects';
import * as THREE from 'three';
import { PixelEffects, type PixelEffect } from './pixelEffects';
import { gameNumber } from '../data/gameNumber';
import { DioramaRenderer } from './dioramaRenderer';

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface TimedObject {
  obj: THREE.Object3D;
  life: number;
  maxLife?: number;
  initialOpacity?: number;
  spinSpeed?: number;
  material: THREE.Material;
  disposeGeo?: THREE.BufferGeometry;
}

interface FloatingTextItem {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  vy: number;
  life: number;
  maxLife: number;
}

const MAX_ACTIVE_PARTICLES = 85;
const MAX_FLOATING_TEXTS = 38;

const unitBoxGeo = new THREE.BoxGeometry(.7, .7, .7);
unitBoxGeo.userData.shared = true;

const particleMatCache = new Map<string, THREE.MeshStandardMaterial>();
function getCachedParticleMat(colorHex: number, emissive: boolean): THREE.MeshStandardMaterial {
  const key = `${colorHex}_${emissive ? 1 : 0}`;
  let mat = particleMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.6,
      emissive: emissive ? colorHex : 0x000000,
      emissiveIntensity: emissive ? 0.9 : 0,
    });
    mat.userData.shared = true;
    particleMatCache.set(key, mat);
  }
  return mat;
}

export class VfxManager {
  private renderer: DioramaRenderer;
  private readonly pixel: PixelEffects;
  private readonly collapse: VoxelBurst;
  private floatingLayer: HTMLElement;
  private particles: Particle3D[] = [];
  private readonly particleMeshes: THREE.Mesh[] = [];
  private burstBudget = 33;
  private boltBudget = 6;
  private readonly hits = new Map<number, { pos: THREE.Vector3; total: number; count: number; crit: boolean }>();
  private hitTextClock = 0;
  private timedObjects: TimedObject[] = [];
  private floatingTexts: FloatingTextItem[] = [];
  public particleMultiplier = 1.0;
  public showDamageNumbers = true;

  constructor(renderer: DioramaRenderer, floatingLayer: HTMLElement) {
    this.renderer = renderer;
    this.floatingLayer = floatingLayer;
    this.pixel = new PixelEffects(renderer.vfxGroup);
    this.collapse = new VoxelBurst(renderer.vfxGroup);
  }

  public playPixel(effect: PixelEffect, pos: THREE.Vector3, size: number, duration: number, rotation = 0): boolean {
    return this.pixel.play(effect, pos, size, duration, Math.ceil(12 * this.particleMultiplier), rotation);
  }

  public spawnVoxelCollapse(pos: THREE.Vector3, model: THREE.Object3D, boss: boolean): void {
    this.collapse.spawn(pos, model, Math.ceil((boss ? 50 : 30) * this.particleMultiplier));
  }

  public createProjectile(effect: EasternEffect, color: number, length: number): THREE.Mesh {
    return this.pixel.createProjectile(effect, color, length);
  }

  public clearAll(): void {
    this.collapse.clear();
    this.pixel.clear();
    for (const p of this.particles) {
      p.mesh.removeFromParent();
      this.particleMeshes.push(p.mesh);
    }
    this.burstBudget = 33;
    this.boltBudget = 6;
    this.hits.clear();
    this.hitTextClock = 0;
    for (const t of this.timedObjects) {
      this.renderer.vfxGroup.remove(t.obj);
      t.disposeGeo?.dispose();
      t.material.dispose();
    }
    for (const ft of this.floatingTexts) ft.el.remove();
    this.particles = [];
    this.timedObjects = [];
    this.floatingTexts = [];
  }

  public spawnBurst(
    pos: THREE.Vector3,
    colorHex: number,
    count = 10,
    speed = 4.2,
    size = 0.14,
    emissive = true
  ): void {
    const actualCount = Math.min(this.burstBudget, Math.max(1, Math.min(14, Math.round(count * this.particleMultiplier))));
    if (!actualCount) return;
    this.burstBudget -= actualCount;
    while (this.particles.length + actualCount > MAX_ACTIVE_PARTICLES && this.particles.length > 0) {
      const oldest = this.particles.shift()!;
      oldest.mesh.removeFromParent();
      this.particleMeshes.push(oldest.mesh);
    }

    const mat = getCachedParticleMat(colorHex, emissive);
    for (let i = 0; i < actualCount; i++) {
      const m = this.particleMeshes.pop() ?? new THREE.Mesh(unitBoxGeo, mat);
      m.material = mat;
      m.rotation.set(0, 0, 0);
      const s = size * (0.65 + Math.random() * 0.7);
      m.scale.set(s, s, s);
      m.position.set(
        pos.x + (Math.random() - 0.5) * 0.3,
        Math.max(0.15, pos.y + Math.random() * 0.4),
        pos.z + (Math.random() - 0.5) * 0.3
      );
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.renderer.vfxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 2.2 + Math.random() * 3.6,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.28,
        gravity: 13.5,
      });
    }
  }

  public spawnShockwave(pos: THREE.Vector3, radius: number, color: number, duration = .28, filled = false): void {
    this.pixel.play(filled ? 'fx_slam_crack' : 'fx_war_cry', pos, radius * 2, duration,
      Math.ceil(18 * this.particleMultiplier), 0, color);
  }

  public spawnSlashArc(pos: THREE.Vector3, yaw: number, radius: number, color: number): void {
    this.pixel.play('fx_slash_red', pos, radius * 1.8, .24, Math.ceil(14 * this.particleMultiplier), yaw, color);
  }

  public spawnOverheadCleave(pos: THREE.Vector3, yaw: number, radius: number, color = 0xff7b29): void {
    const impact = pos.clone().addScaledVector(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), radius * .34);
    this.pixel.play('fx_slash_gold', impact, radius * 1.7, .30, Math.ceil(14 * this.particleMultiplier), yaw, color);
    this.spawnBurst(impact, color, 8, 4.8, .16);
  }

  public spawnWhirlwindRings(pos: THREE.Vector3, radius: number, color: number): void {
    this.pixel.play('fx_whirlwind_fire', pos, radius * 2, .30, Math.ceil(14 * this.particleMultiplier), 0, color);
  }

  public spawnNovaPillars(pos: THREE.Vector3, radius: number, color: number, _count = 8): void {
    this.pixel.play('fx_frost_nova', pos, radius * 2, .42, Math.ceil(14 * this.particleMultiplier), 0, color);
  }

  public spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex = 0x7df9ff): void {
    if (this.boltBudget <= 0) return;
    this.boltBudget--;
    this.playPixel('fx_proj_lightning', to, 1.25, .20);
    const points: THREE.Vector3[] = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      p.y += 0.7;
      if (i > 0 && i < steps) {
        p.x += (Math.random() - 0.5) * 0.55;
        p.y += (Math.random() - 0.5) * 0.45;
        p.z += (Math.random() - 0.5) * 0.55;
      }
      points.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: colorHex });
    const line = new THREE.Line(geo, mat);
    this.renderer.vfxGroup.add(line);
    this.timedObjects.push({ obj: line, material: mat, life: 0.14, disposeGeo: geo });
  }

  public spawnFadingObject(
    obj: THREE.Object3D,
    material: THREE.Material & { opacity?: number },
    duration = 0.36,
    spinSpeed = 0,
    disposeGeo?: THREE.BufferGeometry
  ): void {
    this.renderer.vfxGroup.add(obj);
    this.timedObjects.push({
      obj,
      material,
      life: duration,
      maxLife: duration,
      initialOpacity: material.opacity ?? 0.5,
      spinSpeed,
      disposeGeo,
    });
  }

  public spawnBlackHoleSingularity(pos: THREE.Vector3, radius = 2.2, duration = .48): void {
    this.playPixel('fx_blackhole_core', pos, radius * 2, duration);
    this.playPixel('fx_smoke_bomb', pos, radius * 1.15, duration);
  }

  public recordDamage(targetId: number, pos: THREE.Vector3, damage: number, crit: boolean): void {
    if (!this.showDamageNumbers) return;
    const entry = this.hits.get(targetId);
    if (entry) {
      entry.total += damage;
      entry.count++;
      entry.crit ||= crit;
    } else {
      this.hits.set(targetId, { pos: pos.clone(), total: damage, count: 1, crit });
    }
  }

  public spawnDamageText(
    pos: THREE.Vector3,
    text: string,
    kind: 'normal' | 'crit' | 'heal' | 'playerHit' | 'notice' = 'normal'
  ): void {
    if (!this.showDamageNumbers && kind !== 'notice') return;
    while (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      const old = this.floatingTexts.shift()!;
      old.el.remove();
    }

    const el = document.createElement('div');
    el.className = `dmg-float dmg-${kind}`;
    el.textContent = text;
    this.floatingLayer.appendChild(el);

    const worldPos = pos.clone();
    worldPos.x += (Math.random() - 0.5) * 0.5;
    worldPos.y += 1.25;

    this.floatingTexts.push({
      el,
      worldPos,
      vy: kind === 'crit' ? 2.1 : 1.5,
      life: 0,
      maxLife: kind === 'notice' ? 1.2 : 0.68,
    });
  }

  public update(dt: number): void {
    this.pixel.update(dt);
    this.collapse.update(dt);
    this.burstBudget = 33;
    this.boltBudget = 6;
    this.hitTextClock += dt;
    if (this.hitTextClock >= 0.09) {
      this.hitTextClock = 0;
      for (const hit of this.hits.values()) {
        const amount = gameNumber(hit.total);
        const text = hit.count > 1 ? amount + ' · ' + hit.count + '击' : (hit.crit ? '暴击 ' + amount + '!' : amount);
        this.spawnDamageText(hit.pos, text, hit.crit ? 'crit' : 'normal');
      }
      this.hits.clear();
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.removeFromParent();
        this.particleMeshes.push(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.multiplyScalar(ratio > 0.3 ? 1 : 0.92);
    }


    for (let i = this.timedObjects.length - 1; i >= 0; i--) {
      const t = this.timedObjects[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.renderer.vfxGroup.remove(t.obj);
        t.disposeGeo?.dispose();
        t.material.dispose();
        this.timedObjects.splice(i, 1);
        continue;
      }
      if (t.spinSpeed) {
        t.obj.rotation.y += t.spinSpeed * dt;
      }
      if (t.maxLife && t.initialOpacity !== undefined && 'opacity' in t.material) {
        (t.material as THREE.Material & { opacity: number }).opacity =
          t.initialOpacity * Math.max(0, t.life / t.maxLife);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.worldPos.y += ft.vy * dt;
      ft.vy *= 0.95;
      const scr = this.renderer.worldToScreen(ft.worldPos);
      const alpha = Math.min(1, (1 - ft.life / ft.maxLife) * 1.6);
      ft.el.style.transform = `translate(-50%, -50%) translate(${scr.x.toFixed(1)}px, ${scr.y.toFixed(1)}px)`;
      ft.el.style.opacity = alpha.toFixed(2);
    }
  }
}
