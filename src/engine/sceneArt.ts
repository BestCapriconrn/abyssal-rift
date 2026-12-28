import * as THREE from 'three';
import { addEasternCamp } from './campArt';
import { voxelDistrict } from './voxelArt';
import { BiomeId } from '../types';

export function animateScenery(world: THREE.Group, seconds: number): void {
  const motes = world.getObjectByName('garden-sparks');
  if (motes) {
    motes.position.y = Math.sin(seconds * .85) * .21;
    motes.rotation.y = Math.sin(seconds * .21) * .032;
  }
}

export function addSceneArt(world:THREE.Group,biome:BiomeId,extent:number):{x:number;z:number;radius:number}[] {
  if (biome === 'camp') {
    const motes = new THREE.BufferGeometry();
    const points:number[]=[];
    for(let i=0;i<66;i++){
      const angle=i*2.399;
      const radius=4.7+(i%12)*.73;
      points.push(Math.cos(angle)*radius,.28+(i%9)*.18,Math.sin(angle)*radius);
    }
    motes.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    const lights = new THREE.Points(motes,new THREE.PointsMaterial({color:0xffd398,size:.088,opacity:.84,transparent:true,depthWrite:false}));
    lights.name='garden-sparks';
    world.add(lights);
    return addEasternCamp(world, extent);
  }
  voxelDistrict(world, biome, extent);
  const palette:Record<Exclude<BiomeId,'camp'>,[number,number]> = {
    crypt:[0x4c5453,0x7bb8bf],sanctum:[0x6c4149,0xcd7484],forge:[0x684338,0xff8d41],
    emerald_sanctum:[0x475f54,0x88d0a3],boss_throne:[0x6d525c,0xde8396],
    rainbow:[0x6c809a,0xb7a5ec],hex_archive:[0x45576c,0x85c6fe],
  };
  const [stone,glass]=palette[biome];
  const base=new THREE.MeshStandardMaterial({color:stone,roughness:0.74});
  const gem=new THREE.MeshStandardMaterial({color:glass,emissive:glass,emissiveIntensity:0.35,roughness:0.42});
  const e=extent-0.3;
  for(const [x,z] of [[-e,-e],[-e,e],[e,-e],[e,e],[-e,0],[e,0],[0,-e],[0,e]]){
    const feature=new THREE.Group();
    feature.position.set(x,0,z);
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.74,0.35,6),base);
    const column=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.44,1.15,5),base);
    const shard=new THREE.Mesh(new THREE.OctahedronGeometry(0.43),gem);
    plinth.position.y=.17; column.position.y=.84; shard.position.y=1.67;
    shard.scale.y=1.55;
    plinth.castShadow=column.castShadow=true;
    feature.add(plinth,column,shard);
    world.add(feature);
  }
  const themed = new THREE.Group();
  themed.name='dungeon-set-'+biome;
  world.add(themed);
  const tiles: [number,number][]=[[-extent+1,-extent+3],[extent-1,extent-3],[extent-3,-extent+1],[-extent+3,extent-1]];
  for (const [x,z] of tiles) {
    const structure=new THREE.Group();
    structure.position.set(x,0,z);themed.add(structure);
    function part(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number) {
      const mesh=new THREE.Mesh(geo,mat);mesh.position.set(px,py,pz);
      mesh.castShadow=true;structure.add(mesh);return mesh;
    }
    if(biome==='crypt'){
      for(let i=-1;i<=1;i++)part(new THREE.BoxGeometry(.51,.73+(i+1)*.14,.20),base,i*.55,.47,i*.20).rotation.x=.085*i;
    } else if(biome==='sanctum'){
      part(new THREE.BoxGeometry(1.4,.50,.65),base,0,.28,0);
      part(new THREE.BoxGeometry(1.10,.08,.49),gem,0,.57,0);
      for(const side of [-1,1])part(new THREE.ConeGeometry(.13,.61,5),base,side*.45,.78,0);
    } else if(biome==='forge'){
      const lava=part(new THREE.BoxGeometry(1.43,.08,2.1),gem,0,.073,0);
      lava.castShadow=false;
      for(const side of [-1,1])part(new THREE.BoxGeometry(.24,.32,2.22),base,side*.82,.18,0);
      part(new THREE.CylinderGeometry(.18,.40,.91,6),base,0,.48,.72);
    } else if(biome==='emerald_sanctum'){
      for(let i=0;i<5;i++){
        const branch=part(new THREE.ConeGeometry(.21,.9+i*.13,5),i%2?gem:base,(i-2)*.16,.52+i*.13,.1*(i%2));
        branch.rotation.z=(i-2)*.19;
      }
    } else if(biome==='boss_throne'){
      part(new THREE.BoxGeometry(1.14,.42,1.18),base,0,.21,0);
      part(new THREE.BoxGeometry(.89,1.65,.33),base,0,1.10,-.35);
      for(const side of [-1,1])part(new THREE.ConeGeometry(.20,1.03,5),gem,side*.52,.78,-.03);
    } else if(biome==='rainbow'){
      const colors=[0xdf8794,0xe4c785,0x96d6ac,0x8db9e5,0xb59ae4];
      for(const [i,color] of colors.entries()) {
        const mat=gem.clone();mat.color.setHex(color);mat.emissive.setHex(color);
        part(new THREE.OctahedronGeometry(.28),mat,(i-2)*.30,.42+Math.sin(i)*.27,0).scale.y=1.7;
      }
    } else {
      for(const side of [-1,1])part(new THREE.BoxGeometry(.24,1.58,.48),base,side*.56,.79,0);
      for(let i=0;i<5;i++)part(new THREE.BoxGeometry(.89,.11,.35),i%2?base:gem,0,.30+i*.23,0);
    }
  }
  return [];
}
