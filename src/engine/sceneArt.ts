import * as THREE from 'three';
import { voxelDistrict } from './voxelArt';
import { BiomeId } from '../types';

const surfaces = new WeakMap<THREE.Group, THREE.ShaderMaterial[]>();

export function animateScenery(world: THREE.Group, seconds: number): void {
  for (const water of surfaces.get(world) ?? []) water.uniforms.uTime.value = seconds;
  for (const feature of world.children) {
    if(feature.name==='garden-sparks'){
      const motes=feature as THREE.Points;
      motes.position.y=Math.sin(seconds*.85)*.21;
      motes.rotation.y=Math.sin(seconds*.21)*.032;
    }
    if (feature.name === 'fountain-spray') {
      const spray = feature as THREE.Points;
      const position = spray.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++){
        const t = (seconds * 0.83 + i * 0.127) % 1;
        const theta = i * 2.399;
        position.setXYZ(i, Math.cos(theta)*t*0.80, 0.31+2.75*t*(1-t), Math.sin(theta)*t*0.80);
      }
      position.needsUpdate = true;
    }
  }
}

function makeBasin(world: THREE.Group, x: number, z: number, radius: number, fountain: boolean) {
  const pond = new THREE.Group();
  pond.position.set(x,0,z);
  world.add(pond);
  const stone = new THREE.MeshStandardMaterial({ color: 0x4e605c, metalness:0.15, roughness:0.85 });
  const upper = new THREE.MeshStandardMaterial({ color: 0x83938a, roughness:0.75 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius+0.27,radius+0.40,0.20,12),stone);
  base.position.y=0.06;
  base.receiveShadow=true;
  pond.add(base);
  for (let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    const rim=new THREE.Mesh(new THREE.BoxGeometry(radius*0.56,0.30,0.29),i%3===0?upper:stone);
    rim.rotation.y=-angle;
    rim.position.set(Math.sin(angle)*(radius+0.07),0.20,Math.cos(angle)*(radius+0.07));
    rim.castShadow=true;
    pond.add(rim);
  }
  const material=new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uRadius:{value:radius}},
    vertexShader:`varying vec2 uvWater;
    void main(){uvWater = uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 uvWater;
    uniform float uTime;
    uniform float uRadius;
    void main(){
      vec2 p=(uvWater-.5)*2.;
      float d=length(p);
      float a=sin(p.x*23.+p.y*14.+uTime*2.7);
      float b=sin(p.y*30.-p.x*11.-uTime*2.2);
      float rings=sin(d*(uRadius*17.)-uTime*6.)*.5+.5;
      float web=pow(clamp(a*.37+b*.36+rings*.4,0.,1.),3.);
      vec3 base=mix(vec3(.025,.16,.19),vec3(.08,.39,.41),smoothstep(.25,1.,d));
      base+=vec3(.17,.59,.61)*web;
      base+=vec3(.05,.17,.18)*smoothstep(.91,1.,d);
      gl_FragColor = vec4(base,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const water=new THREE.Mesh(new THREE.CircleGeometry(radius,48),material);
  water.rotation.x=-Math.PI/2;
  water.position.y=0.23;
  pond.add(water);
  surfaces.get(world)?.push(material);
  if (!fountain) return;
  const plinth=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.37,0.50,8),stone);
  plinth.position.y=0.4;
  pond.add(plinth);
  const bowl=new THREE.Mesh(new THREE.CylinderGeometry(0.38,0.19,0.16,12),upper);
  bowl.position.y=0.66;
  pond.add(bowl);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(36*3),3));
  const spray=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xb7efff,size:0.068,transparent:true,opacity:0.86,depthWrite:false}));
  spray.position.set(x,0.34,z);
  spray.name='fountain-spray';
  spray.frustumCulled=false;
  world.add(spray);
}

function gardenFurniture(world: THREE.Group) {
  const stone = new THREE.MeshStandardMaterial({color:0x655f53,roughness:0.86});
  const wood = new THREE.MeshStandardMaterial({color:0x59412e,roughness:0.95});
  const metal = new THREE.MeshStandardMaterial({color:0x665744,metalness:0.49,roughness:0.51});
  const lamp = new THREE.MeshStandardMaterial({color:0xffc483,emissive:0xef8b42,emissiveIntensity:0.77});
  for (const [x,z,yaw] of [[-4.6,3.6,0.04],[6.7,3.2,0.15],[-11,-1.5,Math.PI/2],[11.6,3.2,-Math.PI/2]]){
    const anchor = new THREE.Group();
    anchor.position.set(x,0,z);anchor.rotation.y=yaw;
    const seat=new THREE.Mesh(new THREE.BoxGeometry(1.04,0.13,0.35),wood);
    const back=new THREE.Mesh(new THREE.BoxGeometry(1.04,0.20,0.07),wood);
    seat.position.y=0.28;back.position.set(0,0.45,-0.13);
    const legs=[-0.40,0.40].map(offset=>{
      const leg=new THREE.Mesh(new THREE.BoxGeometry(0.15,0.27,0.36),stone);
      leg.position.set(offset,0.135,0);return leg;
    });
    anchor.add(seat,back,...legs);
    world.add(anchor);
  }
  for(const x of [-2.2,2.2])for(const z of [-8.7,7.1]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.048,0.09,1.35,6),metal);
    const light=new THREE.Mesh(new THREE.OctahedronGeometry(0.15),lamp);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(0.19,0.16,6),metal);
    post.position.set(x,0.66,z);light.position.set(x,1.37,z);cap.position.set(x,1.56,z);
    world.add(post,light,cap);
  }
}

function vegetation(world: THREE.Group) {
  const beds=[[-6,4.5],[5.5,5.0],[-12,8.8],[12,8.9],[-9.5,-9.8],[6.8,-11.0]];
  const geo=new THREE.IcosahedronGeometry(1,0);
  const shrubs=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),beds.length*17);
  const dummy=new THREE.Object3D();
  const colors=[0x294e36,0x456847,0x668355,0x8c9963,0xb2a17c,0xa66e72].map(color=>new THREE.Color(color));
  let index=0;
  for(const [x,z] of beds){
    const mound=new THREE.Mesh(new THREE.CylinderGeometry(1.06,1.18,0.15,10),new THREE.MeshStandardMaterial({color:0x3e392d,roughness:1}));
    mound.position.set(x,0.025,z);
    world.add(mound);
    for(let i=0;i<17;i++){
      const angle=i*2.399;
      const radius=0.11+Math.sqrt(i/17)*0.88;
      const height=i%3===0?0.48:0.24;
      dummy.position.set(x+Math.cos(angle)*radius,height*0.5,z+Math.sin(angle)*radius);
      dummy.scale.set(0.16+(i%4)*0.055,height,0.23);
      dummy.rotation.y=angle;dummy.updateMatrix();
      shrubs.setMatrixAt(index,dummy.matrix);
      shrubs.setColorAt(index,colors[i%colors.length]);
      index++;
    }
  }
  shrubs.castShadow=true;
  shrubs.receiveShadow=true;
  world.add(shrubs);
}

export function addSceneArt(world:THREE.Group,biome:BiomeId,extent:number):{x:number;z:number;radius:number}[] {
  surfaces.set(world,[]);
  voxelDistrict(world, biome, extent);
  if(biome==='camp'){
    makeBasin(world,-4.9,1.2,1.69,true);
    makeBasin(world,6.3,1.2,1.46,false);
    vegetation(world);
    gardenFurniture(world);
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
    const willowStone=new THREE.MeshStandardMaterial({color:0x675b46,roughness:.9});
    const willowLeaves=new THREE.MeshStandardMaterial({color:0x80b686,roughness:.83,flatShading:true});
    for(const [x,z] of [[8.7,7.4],[-14.0,5.6],[-4.8,-6.9],[7.7,-4.2]]){
      const tree=new THREE.Group();
      tree.position.set(x,0,z);
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.11,.2,1.55,6),willowStone);
      trunk.position.y=.78;tree.add(trunk);
      for(let i=0;i<7;i++){
        const a=i*2.399;
        const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.50+(i%3)*.09,1),willowLeaves);
        crown.position.set(Math.cos(a)*.48,1.55+(i%4)*.22,Math.sin(a)*.44);
        crown.scale.set(1.17,.75,1);crown.castShadow=true;tree.add(crown);
      }
      world.add(tree);
    }
    return [{x:-4.9,z:1.2,radius:1.86},{x:6.3,z:1.2,radius:1.6}];
  }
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
