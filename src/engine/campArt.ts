import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ObstacleCell } from './dioramaRenderer';

type Point = [number, number, number];
interface Placement { module: string; pos: Point; rot_y: number }
interface Fixture { pos: Point; color: string; intensity: number; distance: number }
interface CampManifest {
  recommended_camp_layout: Placement[];
  modules: Record<string, { file: string; point_lights: Fixture[] }>;
}

const folder = '/art/voxel/camp/';
const loader = new GLTFLoader();
const models = new Map<string, Promise<THREE.Group>>();
const signs = new Map<string, THREE.Texture>();
let manifest: Promise<CampManifest> | undefined;

function loadModel(file: string): Promise<THREE.Group> {
  const existing = models.get(file);
  if (existing) return existing;
  const pending = loader.loadAsync(folder + file).then(({ scene }) => {
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.userData.shared = true;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        material.userData.shared = true;
        if (material instanceof THREE.MeshStandardMaterial && material.name === 'VoxelEmissive') {
          material.emissive.set(0xffd295);
          material.emissiveIntensity = 0.55;
        }
      }
      object.castShadow = object.receiveShadow = true;
    });
    return scene;
  }).catch(error => { models.delete(file); throw error; });
  models.set(file, pending);
  return pending;
}

export function addEasternCamp(world: THREE.Group, extent: number): ObstacleCell[] {
  const camp = new THREE.Group();
  camp.name = 'eastern-canal-town';
  world.add(camp);
  const obstacles: ObstacleCell[] = [];
  const water = new THREE.Mesh(new THREE.PlaneGeometry(extent + 6, 3.1), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, sun: { value: new THREE.Color('#d4cc8a') } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float time; uniform vec3 sun; varying vec2 vUv;
      void main(){
        vec2 tiles = floor(vUv * vec2(240.,34.));
        float wave = sin(tiles.x * .15 + tiles.y * .47 - time * 1.5) * cos(tiles.y*.37 + time*.33);
        float blocks = fract(sin(dot(floor(tiles/vec2(4.,3.)),vec2(12.9898,78.233))) * 43758.5453);
        vec3 color = mix(vec3(.015,.13,.135),vec3(.055,.39,.36),.45 + wave*.28 + blocks*.16);
        float glare = smoothstep(.73,.95,wave) * smoothstep(.55,.9,blocks);
        gl_FragColor = vec4(mix(color,sun,glare*.5),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(5, 0.073, 9.6);
  water.name = 'canal-water';
  camp.add(water);
  camp.userData.water = water.material.uniforms.time;
  const banks = new THREE.InstancedMesh(new THREE.BoxGeometry(.94, .36, .37), new THREE.MeshStandardMaterial({color: 0xa9957d, roughness: .93}), 44);
  const brick = new THREE.Object3D();
  for (let index = 0; index < banks.count; index++) {
    const x = -5.5 + index % 22;
    brick.position.set(x, .124, index < 22 ? 8.02 : 11.18);
    brick.updateMatrix(); banks.setMatrixAt(index, brick.matrix);
    banks.setColorAt(index, new THREE.Color().setScalar(.8 + (index * 7 % 11) * .019));
  }
  banks.receiveShadow = true;
  camp.add(banks);
  const gardenBeds = [
    [-10.6, 1.35], [-11.3, 6.14], [-5.65, -4.23], [-1.9, -9.3], [5.88, -7.23],
    [9.9, 1.55], [12.9, -.70], [6.9, 6.85], [13.8, 7.42], [9.36, 13.3],
  ];
  const gardens = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({roughness:.96}), gardenBeds.length * 15);
  let shrub = 0;
  const leafColors = [0x40533b, 0x61704a, 0x7a854f, 0x6d7247];
  for (const [x,z] of gardenBeds) {
    for (let i=0; i<15; i++) {
      const angle = i * 2.399;
      const spread = .22 + i * .047;
      const top = i > 10;
      const width = top ? .13 : .23 + (i % 3) * .056;
      brick.position.set(x + Math.cos(angle)*spread, top ? .34 : .16 + i%4*.045, z + Math.sin(angle)*spread*.68);
      brick.scale.set(width, width, width);
      brick.updateMatrix();
      gardens.setMatrixAt(shrub, brick.matrix);
      gardens.setColorAt(shrub++, new THREE.Color(top ? (i%2 ? 0xe8ad75 : 0xefdcac) : leafColors[i%leafColors.length]));
    }
  }
  gardens.castShadow = gardens.receiveShadow = true;
  camp.add(gardens);
  for (let x = -5.6; x <= extent; x += .95) {
    if (Math.abs(x - 2) < 1.42) continue;
    obstacles.push({x, z: 9, radius: .74}, {x, z: 10.2, radius: .74});
  }

  const fixed: Record<string, Placement['pos']> = {
    camp_blacksmith_forge: [-9.5, 0, -3.5], camp_tea_tavern_2f: [2.7, 0, -9.2],
    camp_market_stall: [10.6, 0, -4.7], camp_stone_stairs: [6.9, 0, -8.5],
    camp_canal_arch_bridge: [2, -.28, 9.6], camp_awning_boat: [-1.9, .06, 9.6],
    camp_lotus_pad: [5.5, .08, 10], camp_oil_umbrella: [8.7, 0, 3.7],
    camp_cliff_portal: [11.6, 0, -10.8], camp_wooden_lamp_post: [-.7, 0, 5.4],
  };
  const extras: Placement[] = [
    {module:'camp_stone_tile_carved',pos:[0,-.16,1],rot_y:0},
    {module:'camp_stone_tile_plain',pos:[1,-.17,1],rot_y:0},
    {module:'camp_stone_tile_plain',pos:[-1,-.17,1],rot_y:0},
    {module:'camp_red_maple_tree',pos:[-11.5,0,4.9],rot_y:.8},
    {module:'camp_red_maple_tree',pos:[7.4,0,12.6],rot_y:.5},
    {module:'camp_lotus_pad',pos:[11,.08,10.1],rot_y:.65},
    {module:'camp_stone_lantern',pos:[4.8,0,7.3],rot_y:0},
    {module:'camp_wooden_lamp_post',pos:[-5.2,0,-1.8],rot_y:0},
  ];
  for (const [x,z,radius] of [[-9.5,-3.5,1.6],[2.7,-9.2,2.2],[10.6,-4.7,1.1],[11.6,-10.8,1.25],[-11.5,4.9,.7],[7.4,12.6,.7]]) {
    obstacles.push({x, z, radius});
  }

  manifest ??= fetch(folder + 'camp_manifest.json').then(response => {
    if (!response.ok) throw new Error(`Camp manifest: HTTP ${response.status}`);
    return response.json() as Promise<CampManifest>;
  }).catch(error => { manifest = undefined; throw error; });
  void manifest.then(data => {
    const placements = data.recommended_camp_layout.map(placement => ({ ...placement,
      pos: fixed[placement.module] ?? placement.pos,
      rot_y: placement.module === 'camp_canal_arch_bridge' ? Math.PI / 2 : placement.rot_y,
    }));
    return Promise.all([...placements, ...extras].map(async placement => {
      const config = data.modules[placement.module];
      const model = (await loadModel(config.file)).clone(true);
      if (!camp.parent) return;
      model.name = placement.module;
      model.position.set(...placement.pos);
      model.rotation.y = placement.rot_y;
      if (['camp_blacksmith_forge','camp_canal_arch_bridge','camp_cliff_portal'].includes(placement.module)) {
        for (const fixture of config.point_lights.slice(0, 2)) {
          const lamp = new THREE.PointLight(fixture.color, fixture.intensity * 1.6, fixture.distance);
          lamp.position.set(...fixture.pos); model.add(lamp);
        }
      }
      camp.add(model);
    }));
  }).catch(error => console.warn('Camp scenery could not be loaded', error));

  const plaques: [string, Point, number][] = [
    ['blacksmith',[-9.5,2.05,-1.92],.53], ['tea',[4.05,2.85,-7.8],.67],
    ['wine',[1.25,2.1,-7.5],.62], ['market',[10.6,2.0,-3.63],.74],
    ['gate',[10.1,1.85,-9.4],.55], ['ferry',[-4.65,1.05,7.55],.65], ['alchemy',[-7.45,1.65,3.4],.57],
  ];
  const textureLoader = new THREE.TextureLoader();
  for (const [id, position, width] of plaques) {
    let map = signs.get(id);
    if (!map) {
      map = textureLoader.load(`/art/ui/signs/sign-${id}.png`);
      map.colorSpace = THREE.SRGBColorSpace;
      signs.set(id, map);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, width), new THREE.MeshBasicMaterial({map, alphaTest:.32, side: THREE.DoubleSide}));
    sign.position.set(...position);
    sign.rotation.y = .3;
    sign.name = `camp-sign-${id}`;
    camp.add(sign);
  }
  return obstacles;
}
