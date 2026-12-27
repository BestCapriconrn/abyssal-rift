import * as THREE from 'three';
import { BiomeId } from '../types';

const mistTints: Record<BiomeId, number> = {
  camp: 0x809eb5,
  crypt: 0x587d79,
  sanctum: 0x8f566a,
  forge: 0x9e6c51,
  emerald_sanctum: 0x538d72,
  hex_archive: 0x6e89b5,
  rainbow: 0x9a97c4,
  boss_throne: 0x8f607f,
};

function createNoise(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size);
  const periods = [4, 8, 16, 32];
  let seed = 7919;
  const grids = periods.map(period => Float32Array.from({ length: period * period }, () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let value = 0;
      for (const [level, period] of periods.entries()) {
        const nx = x * period / size;
        const ny = y * period / size;
        const a = Math.floor(nx);
        const b = Math.floor(ny);
        const sx = THREE.MathUtils.smoothstep(nx - a, 0, 1);
        const sy = THREE.MathUtils.smoothstep(ny - b, 0, 1);
        const right = (a + 1) % period;
        const row = b * period;
        const next = ((b + 1) % period) * period;
        const grid = grids[level];
        const top = THREE.MathUtils.lerp(grid[row + a], grid[row + right], sx);
        const bottom = THREE.MathUtils.lerp(grid[next + a], grid[next + right], sx);
        value += THREE.MathUtils.lerp(top, bottom, sy) * (8 >> level) / 15;
      }
      data[y * size + x] = Math.round(value * 255);
    }
  }

  const noise = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  return noise;
}

export class WorldFog extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    const plane = new THREE.PlaneGeometry(176, 176);
    plane.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        noiseMap: { value: createNoise() },
        voidColor: { value: new THREE.Color(0x07090e) },
        tint: { value: new THREE.Color(mistTints.camp) },
        time: { value: 0 },
        edge: { value: 16.5 },
      },
      vertexShader: /* glsl */`
        varying vec2 worldXZ;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          worldXZ = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D noiseMap;
        uniform vec3 voidColor;
        uniform vec3 tint;
        uniform float time;
        uniform float edge;
        varying vec2 worldXZ;
        void main() {
          // Flow travels in map coordinates and the currents pass in opposite directions.
          vec2 drift = vec2(time * 0.004, time * 0.002);
          float broad = texture2D(noiseMap, worldXZ * 0.021 + drift).r;
          float fold = texture2D(noiseMap, worldXZ * 0.044 - drift * 1.25 + vec2(broad * 0.19, 0.45)).r;
          float wisps = texture2D(noiseMap, worldXZ * 0.077 + drift.yx * 1.5 + vec2(fold * 0.14, 0.10)).r;
          float distanceFromCenter = max(abs(worldXZ.x), abs(worldXZ.y));
          float horizon = 1.0 - smoothstep(edge + 15.0, edge + 53.0, distanceFromCenter);
          float bank = smoothstep(edge - 5.0, edge + 4.0, distanceFromCenter);
          float cloud = smoothstep(0.26, 0.81, broad * 0.52 + fold * 0.34 + wisps * 0.14);
          float rim = smoothstep(0.44, 0.82, fold * 0.75 + wisps * 0.25);
          float light = 0.045 + cloud * 0.38 + rim * bank * 0.13;
          gl_FragColor = vec4(voidColor + tint * light * horizon, 1.0);
        }
      `,
    });
    super(plane, material);
    this.name = 'perimeter-fog';
    // Draw after opaque ground so its depth can mask the fog.
    this.renderOrder = 1;
    this.position.y = -4.2;
  }

  public setBiome(biome: BiomeId, halfExtent: number, background: number): void {
    this.material.uniforms.tint.value.setHex(mistTints[biome]);
    this.material.uniforms.voidColor.value.setHex(background).multiplyScalar(0.45);
    this.material.uniforms.edge.value = halfExtent + 0.5;
  }

  public advance(dt: number): void {
    if (!this.reduceMotion.matches) {
      const time = this.material.uniforms.time;
      time.value = (time.value + dt) % 10000;
    }
  }
}
