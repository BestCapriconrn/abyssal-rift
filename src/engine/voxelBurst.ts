import * as THREE from 'three';

const SIZE = .0625;
const BUDGET = 220;

export class VoxelBurst {
  private readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(SIZE, SIZE, SIZE), new THREE.MeshBasicMaterial(), BUDGET);
  private readonly particles: {pos: THREE.Vector3; vel: THREE.Vector3; time: number; color: THREE.Color}[] = [];
  private readonly spare: typeof this.particles = [];
  private readonly transform = new THREE.Object3D();

  constructor(group: THREE.Group) {
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'voxel-collapse';
    group.add(this.mesh);
  }

  public spawn(origin: THREE.Vector3, model: THREE.Object3D, count: number): void {
    const colors: THREE.BufferAttribute[] = [];
    model.traverseVisible(node => {
      if (node instanceof THREE.Mesh && node.geometry.attributes.color) colors.push(node.geometry.attributes.color);
    });
    const desired = Math.min(count, BUDGET - this.particles.length);
    for (let index = 0; index < desired; index++) {
      const particle = this.spare.pop() ?? {pos: new THREE.Vector3(), vel: new THREE.Vector3(), time: 0, color: new THREE.Color()};
      const palette = colors[index % colors.length];
      if (palette) particle.color.fromBufferAttribute(palette, Math.floor(Math.random() * palette.count));
      else particle.color.set('#bdaa94');
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 3.9;
      particle.pos.copy(origin).y += .25 + Math.random();
      particle.vel.set(Math.cos(angle) * speed, 1.2 + Math.random() * 3.3, Math.sin(angle) * speed);
      particle.time = .34 + Math.random() * .38;
      this.particles.push(particle);
    }
  }

  public clear(): void {
    for (const particle of this.particles) this.spare.push(particle);
    this.particles.length = 0;
    this.mesh.count = 0;
  }

  public update(dt: number): void {
    for (let index = this.particles.length - 1; index >= 0; index--) {
      const particle = this.particles[index];
      particle.time -= dt;
      if (particle.time <= 0) {
        this.spare.push(particle);
        this.particles[index] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      particle.vel.y -= dt * 15;
      particle.pos.addScaledVector(particle.vel, dt);
      if (particle.pos.y < SIZE) {
        particle.pos.y = SIZE;
        particle.vel.y = Math.abs(particle.vel.y) * .34;
      }
    }
    this.mesh.count = this.particles.length;
    if (!this.mesh.count) return;
    this.particles.forEach((particle, index) => {
      this.transform.position.copy(particle.pos);
      this.transform.rotation.set(particle.time * 11, index * 2.1, particle.time * 6);
      this.transform.scale.setScalar(Math.min(1, particle.time * 5));
      this.transform.updateMatrix();
      this.mesh.setMatrixAt(index, this.transform.matrix);
      this.mesh.setColorAt(index, particle.color);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
