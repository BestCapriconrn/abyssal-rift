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

interface RingWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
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

// Shared reusable geometries & cached materials to prevent GC / GPU stutter!
const unitBoxGeo = new THREE.OctahedronGeometry(0.68,0);
const sharedHollowRingGeo = new THREE.RingGeometry(0.86, 1.0, 40);
sharedHollowRingGeo.rotateX(-Math.PI / 2);
const sharedFilledCircleGeo = new THREE.CircleGeometry(1, 20);
sharedFilledCircleGeo.rotateX(-Math.PI / 2);
const sharedSlashArcGeo = new THREE.RingGeometry(0.69, 1.0, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
sharedSlashArcGeo.rotateX(-Math.PI / 2);
for (const g of [unitBoxGeo, sharedHollowRingGeo, sharedFilledCircleGeo, sharedSlashArcGeo]) {
  g.userData.shared = true;
}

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
  private floatingLayer: HTMLElement;
  private particles: Particle3D[] = [];
  private readonly particleMeshes: THREE.Mesh[] = [];
  private burstBudget = 33;
  private boltBudget = 6;
  private readonly hits = new Map<number, { pos: THREE.Vector3; total: number; count: number; crit: boolean }>();
  private hitTextClock = 0;
  private rings: RingWave[] = [];
  private timedObjects: TimedObject[] = [];
  private floatingTexts: FloatingTextItem[] = [];
  public particleMultiplier = 1.0;
  public showDamageNumbers = true;

  constructor(renderer: DioramaRenderer, floatingLayer: HTMLElement) {
    this.renderer = renderer;
    this.floatingLayer = floatingLayer;
    this.pixel = new PixelEffects(renderer.vfxGroup);
  }

  public playPixel(effect: PixelEffect, pos: THREE.Vector3, size: number, duration: number, rotation = 0): boolean {
    return this.pixel.play(effect, pos, size, duration, Math.ceil(12 * this.particleMultiplier), rotation);
  }

  public clearAll(): void {
    this.pixel.clear();
    for (const p of this.particles) {
      p.mesh.removeFromParent();
      this.particleMeshes.push(p.mesh);
    }
    this.burstBudget = 33;
    this.boltBudget = 6;
    this.hits.clear();
    this.hitTextClock = 0;
    for (const r of this.rings) {
      this.renderer.vfxGroup.remove(r.mesh);
      r.mat.dispose();
    }
    for (const t of this.timedObjects) {
      this.renderer.vfxGroup.remove(t.obj);
      t.disposeGeo?.dispose();
      t.material.dispose();
    }
    for (const ft of this.floatingTexts) ft.el.remove();
    this.particles = [];
    this.rings = [];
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

  public spawnShockwave(
    pos: THREE.Vector3,
    radius: number,
    colorHex: number,
    duration = 0.28,
    filled = false
  ): void {
    if (this.rings.length >= 24) {
      const old = this.rings.shift()!;
      this.renderer.vfxGroup.remove(old.mesh);
      old.mat.dispose();
    }
    const geo = filled ? sharedFilledCircleGeo : sharedHollowRingGeo;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: filled ? 0.19 : 0.80,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 0.06, pos.z);
    mesh.scale.setScalar(0.2);
    this.renderer.vfxGroup.add(mesh);
    this.rings.push({
      mesh,
      mat,
      life: 0,
      maxLife: duration,
      startScale: 0.25,
      endScale: radius,
    });
  }

  public spawnSlashArc(pos: THREE.Vector3, yaw: number, radius: number, colorHex: number): void {
    this.playPixel('slash', pos, radius * 1.5, 0.22, Math.sin(yaw) < 0 ? Math.PI : 0);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(sharedSlashArcGeo, mat);
    mesh.scale.setScalar(radius);
    mesh.position.set(pos.x, 0.65, pos.z);
    mesh.rotation.y = yaw - Math.PI / 2;
    this.renderer.vfxGroup.add(mesh);
    this.timedObjects.push({ obj: mesh, material: mat, life: 0.14 });
  }

  /** Heavy vertical two-handed overhead cleave crescent + molten ground seam! */
  public spawnOverheadCleave(pos: THREE.Vector3, yaw: number, radius: number, colorHex = 0xff7b29): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const group = new THREE.Group();
    group.position.set(pos.x, 0.95, pos.z);
    group.rotation.y = yaw;

    // Vertical chopping crescent blade arc
    const arc = new THREE.Mesh(sharedSlashArcGeo, mat);
    arc.scale.setScalar(radius * 0.92);
    arc.rotation.z = Math.PI / 2;
    arc.position.z = radius * 0.35;
    group.add(arc);

    // Wide ground slam crescent
    const flatArc = new THREE.Mesh(sharedSlashArcGeo, mat);
    flatArc.scale.setScalar(radius * 1.05);
    flatArc.position.y = -0.82;
    flatArc.rotation.y = -Math.PI / 2;
    group.add(flatArc);

    this.renderer.vfxGroup.add(group);
    this.timedObjects.push({ obj: group, material: mat, life: 0.22, maxLife: 0.22, initialOpacity: 0.95 });
    this.spawnBurst(
      new THREE.Vector3(pos.x + Math.sin(yaw) * radius * 0.65, 0.25, pos.z + Math.cos(yaw) * radius * 0.65),
      colorHex,
      10,
      4.8,
      0.16
    );
  }

  /** Spinning dual tilted whirlwind blade rings for Barbarian RMB */
  public spawnWhirlwindRings(pos: THREE.Vector3, radius: number, colorHex: number): void {
    this.playPixel('slash', pos, radius * 1.35, 0.25);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const group = new THREE.Group();
    group.position.set(pos.x, 0.72, pos.z);
    const r1 = new THREE.Mesh(sharedSlashArcGeo, mat);
    r1.scale.setScalar(radius);
    r1.rotation.x = 0.22;
    const r2 = new THREE.Mesh(sharedSlashArcGeo, mat);
    r2.scale.setScalar(radius * 0.86);
    r2.rotation.y = Math.PI;
    r2.rotation.x = -0.22;
    group.add(r1, r2);
    this.spawnFadingObject(group, mat, 0.24, 18.0);
  }

  /** Rising frost / rage energy crystal ring for Q ultimate */
  public spawnNovaPillars(pos: THREE.Vector3, radius: number, colorHex: number, count = 8): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const group = new THREE.Group();
    group.position.set(pos.x, 0.0, pos.z);
    const geo = new THREE.ConeGeometry(0.28, 2.2, 5);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const spike = new THREE.Mesh(geo, mat);
      spike.position.set(Math.sin(ang) * radius * 0.72, 1.0, Math.cos(ang) * radius * 0.72);
      spike.rotation.z = Math.sin(ang) * -0.18;
      spike.rotation.x = Math.cos(ang) * 0.18;
      group.add(spike);
    }
    this.spawnFadingObject(group, mat, 0.42, 1.4, geo);
  }

  public spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex = 0x7df9ff): void {
    if (this.boltBudget <= 0) return;
    this.boltBudget--;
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

  public spawnBlackHoleSingularity(pos: THREE.Vector3, radius = 2.2, duration = 0.48): void {
    this.playPixel('shadow', pos, radius * 1.6, duration);
    const g = new THREE.Group();
    g.position.set(pos.x, 0.42, pos.z);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x090312,
      transparent: true,
      opacity: 0.92,
    });
    const core = new THREE.Mesh(unitBoxGeo, coreMat);
    core.scale.setScalar(radius * 0.42);

    const accMat = new THREE.MeshBasicMaterial({
      color: 0xb55cff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const disc1 = new THREE.Mesh(sharedHollowRingGeo, accMat);
    disc1.scale.setScalar(radius * 0.95);
    disc1.rotation.x = 0.35;

    const disc2 = new THREE.Mesh(sharedHollowRingGeo, accMat);
    disc2.scale.setScalar(radius * 0.65);
    disc2.rotation.z = 0.45;

    g.add(core, disc1, disc2);
    this.spawnFadingObject(g, accMat, duration, 11.5);
    this.timedObjects.push({ obj: core, material: coreMat, life: duration, maxLife: duration, initialOpacity: 0.92 });
    this.spawnShockwave(pos, radius * 1.15, 0x8b5cf6, duration * 0.8, true);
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

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.renderer.vfxGroup.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const sc = r.startScale + (r.endScale - r.startScale) * (1 - Math.pow(1 - t, 2));
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - t) * 0.75;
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
