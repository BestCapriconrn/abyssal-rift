import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BiomeId } from '../types';
import type { MonsterRig } from './models';

type Part = [x: number, y: number, z: number, w: number, h: number, d: number, color: number];
type Palette = [coat: number, trim: number, hair: number, skin: number];

function voxel(parts: Part[], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 })) {
  const geometries = parts.map(([x,y,z,w,h,d,tint]) => {
    const g = new THREE.BoxGeometry(w,h,d).translate(x,y,z);
    const c = new THREE.Color(tint);
    const values = new Float32Array(g.attributes.position.count * 3);
    for (let i=0; i<values.length; i+=3) c.toArray(values,i);
    g.setAttribute('color', new THREE.BufferAttribute(values,3));
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geometries),mat);
  geometries.forEach(g=>g.dispose());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const people: Record<string, Palette> = {
  sorcerer:[0xeae4d0,0x649781,0xeae5dc,0xe3ae88],
  barbarian:[0x943e35,0xc79457,0x422b27,0xc28a64],
  rogue:[0x354d43,0x769167,0x241e1d,0xcf9e77],
  blacksmith:[0x654637,0xbb843f,0xb8ad9e,0xc88f6a],
  reforge:[0x673c67,0xe7aa58,0x443449,0xcb9873],
  talent:[0x324d60,0x9db2bc,0xe0d9ca,0xd9a786],
  stash:[0x526048,0xd6b467,0x463128,0xd99873],
  difficulty:[0x835447,0xd39a68,0x36313b,0xdfa781],
  rift_warden:[0x545878,0xc4a26b,0x302b3f,0xdcb393],
  sanctum_warden:[0x365f58,0x8bcea5,0x332e2c,0xd7a584],
  boss_hunter:[0x5b333c,0xd09861,0x3b2832,0xc89271],
  keeper:[0x5a5c38,0xc3a357,0x433429,0xd99c78],
};

export function voxelPerson(body: THREE.Group, role: string, arms: THREE.Group[], weapon?: THREE.Group) {
  const [coat,trim,hair,skin] = people[role] ?? people.keeper;
  const sorc = role === 'sorcerer', barb = role === 'barbarian' || role === 'blacksmith';
  const ranger = role === 'rogue';
  const parts: Part[] = [
    [0,.58,0,barb?.57:.48,.48,.34,coat],[0,.46,.17,.51,.085,.05,trim],
    [0,.72,.18,.19,.30,.055,trim],[0,.70,.21,.078,.24,.03,0x2a302e],
    [0,1.12,0,.57,.51,.49,hair],[0,1.095,.255,.43,.33,.16,skin],
    [0,1.365,.015,.51,.13,.49,hair],[0,1.01,.338,.07,.025,.02,0x743c35],
    [0,.37,-.04,.48,.17,.43,coat],[0,.30,-.10,.53,.15,.32,trim],
  ];
  for(const side of [-1,1]){
    parts.push([side*.125,1.135,.341,.062,.079,.022,0x332825],
      [side*.225,1.23,.244,.101,.22,.13,hair],
      [side*.268,1.09,.165,.076,.16,.12,skin],
      [side*.225,.725,-.02,.21,.17,.41,trim],
      [side*.18,.42,.166,.085,.22,.065,coat]);
  }
  if(sorc || role==='talent' || role==='reforge'){
    parts.push([0,1.49,-.1,.28,.17,.27,hair],[.06,1.565,-.14,.15,.11,.16,hair],
      [0,1.43,-.13,.45,.045,.09,0xc6955d],[.24,1.36,-.13,.038,.18,.052,trim],
      [.09,1.03,-.26,.29,.47,.13,hair],[.13,.75,-.28,.19,.26,.12,hair],
      [0,1.245,.339,.045,.055,.011,trim]);
  }else if(barb){
    parts.push([0,1.22,.309,.52,.055,.045,trim],[0,1.025,.339,.31,.095,.065,hair]);
  }else{
    parts.push([0,1.37,-.057,.61,.09,.49,coat],[0,.92,.277,.435,.12,.13,trim],
      [0,.81,-.24,.47,.48,.09,coat]);
  }
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.y = .66;
  const headNode = new THREE.Group();
  headNode.name = 'Head';
  headNode.position.y = 1.04;
  const headParts = parts.filter(part => part[1] >= 1.005);
  const torsoParts = parts.filter(part => part[1] < 1.005);
  headNode.add(voxel(headParts.map(([x,y,z,w,h,d,c]) => [x,y-1.04,z,w,h,d,c])));
  torso.add(voxel(torsoParts.map(([x,y,z,w,h,d,c]) => [x,y-.66,z,w,h,d,c])));
  body.add(torso, headNode);
  for (const side of [-1,1]) {
    const foot = new THREE.Group();
    foot.name = side < 0 ? 'Leg_L' : 'Leg_R';
    foot.position.set(side*.14,.33,0);
    foot.add(voxel([[0,-.09,0,.18,.23,.19,coat],[0,-.265,.044,.19,.125,.28,0x29272b]]));
    body.add(foot);
  }
  arms.forEach((arm, index) => {
    arm.name = index === 0 ? 'Arm_L' : 'Arm_R';
    arm.add(voxel([[0,-.11,0,.2,.33,.23,coat],[0,-.245,.016,.16,.083,.19,trim],[0,-.315,.02,.13,.12,.13,skin]]));
  });
  if(!weapon)return;
  const socket = new THREE.Object3D();
  socket.name = 'WeaponSocket';
  socket.position.set(sorc ? .16 : .02, sorc ? .59 : .02, ranger ? .40 : .22);
  weapon.add(socket);
  if(sorc){
    weapon.position.set(.12,-.31,.14);
    weapon.add(voxel([[0,.13,.02,.055,1.29,.06,0x644839],[.07,.73,.02,.20,.055,.07,trim],
      [.16,.60,.02,.145,.235,.14,0x987040],[.16,.59,.02,.10,.135,.151,0xf5c177]]));
  }else if(ranger){
    weapon.position.set(.05,-.26,.18);
    weapon.add(voxel([[0,0,.1,.07,.65,.066,0x846440],[0,0,.25,.075,.11,.27,0xbe8d5a],
      [0,.25,.19,.066,.095,.19,trim],[0,-.25,.19,.066,.095,.19,trim],[0,0,.21,.02,.52,.025,0xe0d6b3]]));
  }else{
    weapon.position.set(.07,-.26,.15);
    weapon.add(voxel([[0,.07,.07,.07,.82,.07,0x624235],[.13,.39,.07,.31,.24,.10,0x9aaab3],
      [.23,.44,.07,.19,.29,.13,0xc9c9b9],[.26,.29,.07,.115,.16,.12,0x929da7],[0,.28,.07,.12,.13,.11,trim]]));
  }
}

const enemyColors: Record<string, [number,number]> = {
  crypt:[0x4c5c54,0xc6b99b], sanctum:[0x672e42,0xd7aca2], forge:[0x594436,0xc6855d],
  emerald_sanctum:[0x355c4c,0x81b59d], rainbow:[0x765b88,0xe1b5ce],
  hex_archive:[0x354773,0x8fa7d0], boss_throne:[0x4e2938,0xc39164],
  fire:[0x622c28,0xde9e57], void:[0x392b64,0x9e86c7], familiar:[0x3e5373,0xc9d2eb], training:[0x755533,0xe3b47b],
};

export function voxelEnemy(kind: string, elite: boolean, accent: number, theme: string): MonsterRig {
  const root=new THREE.Group(),body=new THREE.Group(),weaponArm=new THREE.Group();
  root.add(body);body.add(weaponArm);
  const [coat,trim]=enemyColors[theme]??enemyColors.crypt;
  const boss=kind==='boss', brute=kind==='brute', caster=kind==='cultist', bow=kind==='archer';
  const dark=0x201c27;
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});
  mat.userData={baseEmissive:0,baseEmissiveInt:0};
  const p: Part[]=[];
  if(boss){
    p.push([0,1.12,0,.98,1.32,.59,coat],[0,1.78,.04,.6,.47,.52,dark],[0,1.71,.31,.40,.088,.06,accent],[0,1.24,.33,.28,.32,.11,accent]);
    for(const side of [-1,1]){
      p.push([side*.60,1.45,0,.42,.33,.53,trim],[side*.34,.40,.03,.34,.67,.39,coat],
        [side*.62,1.67,-.16,.205,.64,.34,coat],[side*.79,1.81,-.3,.17,.53,.25,trim],
        [side*.24,2,.04,.16,.34,.16,trim],[side*.37,2.17,.00,.17,.23,.15,accent]);
    }
    if(theme==='void' || theme==='hex_archive')p.push([0,2.31,-.13,.86,.075,.09,accent],[-.47,2.08,-.13,.075,.42,.09,accent],[.47,2.08,-.13,.075,.42,.09,accent]);
    if(theme==='fire' || theme==='forge')p.push([0,2.15,-.18,.27,.53,.28,accent],[.1,2.43,-.18,.14,.17,.16,trim]);
  }else if(brute){
    p.push([0,.89,0,.88,.69,.61,coat],[0,1.34,.12,.48,.48,.46,trim],
      [0,1.32,.358,.33,.06,.038,accent],[0,.74,.319,.53,.10,.05,dark]);
    for(const s of [-1,1])p.push([s*.24,.275,0,.28,.49,.34,coat],[s*.51,.86,0,.29,.63,.34,trim],[s*.23,1.22,.32,.07,.15,.06,0xe0c5a1]);
    if(theme==='training')p.push([0,.88,.33,.43,.46,.08,0xd4a449],[0,.88,.39,.2,.2,.07,0x7c3228]);
  }else if(caster){
    p.push([0,.55,0,.59,.86,.39,coat],[0,.24,0,.67,.29,.44,coat],[0,.58,.22,.18,.62,.08,trim],
      [0,1.14,0,.58,.47,.41,coat],[0,1.13,.216,.39,.23,.08,dark],[0,1.14,.265,.22,.052,.029,accent],
      [0,1.42,-.055,.42,.16,.37,trim],[0,1.55,-.08,.21,.15,.24,coat]);
  }else{
    p.push([0,.71,0,.36,.56,.22,dark],[0,1.2,.02,.42,.35,.36,trim],[0,1.155,.08,.28,.12,.28,trim]);
    for(const s of [-1,1]){
      p.push([s*.115,1.24,.211,.105,.073,.04,dark],[s*.115,1.24,.235,.050,.035,.014,accent],
        [s*.16,.22,0,.11,.43,.13,trim],[s*.27,.81,.02,.13,.30,.17,trim]);
    }
    for(let i=0;i<3;i++)p.push([0,.57+i*.08,.14,.41-i*.025,.043,.065,trim]);
    if(bow)p.push([0,1.42,-.012,.52,.12,.39,coat],[.19,.62,-.18,.16,.56,.14,coat],[.20,.94,-.16,.075,.24,.08,trim]);
  }
  body.add(voxel(p,mat));
  body.userData.voxelCreature = theme !== 'training';
  weaponArm.name = 'Arm_R';
  weaponArm.position.set(boss?.61:brute?.46:.32,boss?1.08:.73,.10);
  const weapon: Part[]= bow?[[0,0,.13,.07,.55,.079,trim],[0,.225,.24,.071,.1,.21,trim],[0,-.225,.24,.071,.1,.21,trim],[0,0,.31,.025,.47,.025,0xddcca7]]:
    caster?[[0,.13,.22,.056,.91,.06,trim],[0,.61,.22,.17,.19,.17,accent]]:
    [[0,.03,.22,.07,.58,.075,trim],[.09,.29,.22,boss?.34:.24,boss?.49:.29,.13,accent],[0,.11,.22,.23,.07,.12,trim]];
  weaponArm.add(voxel(weapon,mat));
  if (boss) {
    const halo = new THREE.Group();
    halo.name = 'BackHalo';
    halo.position.set(0, 1.58, -.47);
    const points: Part[] = [];
    const radius = ['hex_archive','void'].includes(theme) ? 1.05 : .83;
    for (let i = 0; i < 20; i++) {
      const angle = i * Math.PI / 10;
      points.push([Math.cos(angle)*radius,Math.sin(angle)*radius,0,.12,i%5?.12:.26,.12,i%5?trim:accent]);
    }
    halo.add(voxel(points, mat));
    body.add(halo);
  }
  if(elite){
    const ring=new THREE.Mesh(new THREE.RingGeometry(boss?1.02:.55,boss?1.1:.60,20).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.62,side:THREE.DoubleSide,depthWrite:false}));
    ring.position.y=.038;root.add(ring);
  }
  return {root,body,weaponArm,mats:[mat]};
}

export function voxelCompanion(kind: 'fox'|'dragon'|'chimera'|'ram', color: number): THREE.Group {
  const root=new THREE.Group();
  const ram=kind==='ram', dragon=kind==='dragon', chimera=kind==='chimera';
  const scale=ram?2.05:1;
  const trim=ram?0xf6cf9e:0xdfbc92;
  const parts: Part[]=[[0,.41,-.06,.47,.45,.68,color],[0,.68,.34,.46,.42,.43,color],[0,.55,.565,.30,.17,.16,trim]];
  const tail = new THREE.Group();
  tail.name = 'Tail';
  tail.position.set(0,.44,-.36);
  tail.add(voxel([[0,0,-.15,.25,.20,.37,color],[0,.10,-.36,.22,.20,.19,trim]]));
  root.add(tail);
  for(const side of [-1,1]){
    for(const z of [-.26,.21])parts.push([side*.16,.163,z,.14,.31,.16,0x5c453f]);
    parts.push([side*.129,.722,.562,.055,.055,.025,0xf9dc81],[side*.165,.94,.3,.10,.21,.13,trim]);
    if(ram) for(let i=0;i<6;i++){
      const a=(i*.65)-.45;
      parts.push([side*(.25+.12*Math.cos(a)),.91+Math.sin(a)*.23,.34-i*.046,.12,.11,.13,
        [0xe99f87,0xf2cc8b,0xb0d5ae,0x88cedb,0xac9dda,0xdbc3e4][i]]);
    }
    if(chimera) for(let i=0;i<4;i++)parts.push([side*.205,.57-i*.03,-.13-i*.12,.25,.15,.15,trim]);
    if(dragon){
      const wing=new THREE.Group();
      wing.name=side<0?'left-wing':'right-wing';
      wing.position.set(side*.23,.59,0);
      wing.add(voxel([[side*.14,.13,0,.28,.13,.30,trim],[side*.33,.22,-.06,.20,.12,.32,color],
        [side*.51,.28,-.14,.18,.10,.31,color],[side*.65,.31,-.23,.12,.10,.22,trim]]));
      root.add(wing);
    }
  }
  root.add(voxel(parts));
  root.userData.voxelCreature = true;
  root.scale.setScalar(scale);
  return root;
}

export function voxelGate(color: number) {
  const stone = 0x737080, bronze = 0xac8762, dark = 0x514a55;
  const parts: Part[] = [[0,.11,0,2.05,.22,1.17,dark],[0,.24,.03,1.72,.10,.92,stone]];
  for (const side of [-1,1]) {
    parts.push([side*.83,.72,0,.31,.94,.37,stone],[side*.83,1.31,0,.32,.34,.40,dark],
      [side*.74,1.63,0,.34,.30,.43,stone],[side*.47,1.90,0,.39,.25,.46,bronze],
      [side*.81,1.26,.23,.083,.25,.075,color],[side*.83,.34,0,.44,.18,.50,bronze]);
  }
  parts.push([0,2.03,0,.74,.20,.49,stone],[0,2.14,.03,.28,.12,.26,color]);
  return voxel(parts);
}

function house(parts: Part[], x: number, z: number, width: number, depth:number, height:number, roof:number) {
  const oak=0x69442f, plaster=0xbc8d68, beam=0x4c322a;
  parts.push([x,.22,z,width+.35,.45,depth+.35,0x9b8881],[x,height*.5+.19,z,width,height,depth,plaster]);
  for(const s of [-1,1]){
    for(const dx of [-width*.48,0,width*.48])parts.push([x+dx,height*.53,z+s*depth*.502,.13,height+.19,.14,oak]);
    parts.push([x,height*.66,z+s*depth*.51,width,.11,.13,beam]);
  }
  for(let step=0;step<6;step++){
    const yawDepth=depth/2+.36-step*(depth/2+.24)/6;
    const tiles=Math.ceil((width+.7)/.27);
    for(const side of [-1,1]) for(let j=0;j<tiles;j++){
      const tint=new THREE.Color(roof).multiplyScalar(.75+((j*13+step*7)%9)*.037).getHex();
      parts.push([x+(j-(tiles-1)/2)*.27,height+.22+step*.175,z+side*yawDepth,.264,.19,.36,tint]);
    }
  }
  parts.push([x,height+1.25,z,width+.85,.15,.24,beam]);
  for(const s of [-1,1]){
    parts.push([x+s*width*.30,height*.61,z+depth*.51,.49,.45,.10,beam],
      [x+s*width*.30,height*.61,z+depth*.56,.37,.33,.026,0xf3bd71]);
    for(const dx of [-.11,0,.11])parts.push([x+s*width*.30+dx,height*.61,z+depth*.58,.025,.33,.026,oak]);
    parts.push([x+s*width*.44,height*.73,z+depth*.66,.16,.22,.16,0xffba63]);
  }
  parts.push([x,height*.29,z+depth*.507,.70,height*.58,.10,beam]);
}

export function voxelDistrict(world: THREE.Group, biome: BiomeId, extent: number): void {
  const parts: Part[]=[];
  if(biome==='camp'){
    house(parts,-12.3,-11.5,4.7,3.15,2.60,0x9b4740);
    house(parts,-3.3,-14.0,5.9,3.05,3.25,0x965142);
    house(parts,4.1,-14.4,5.0,3.02,2.85,0x76453c);
    house(parts,12.6,-12.2,4.2,3.05,2.58,0x804136);
    house(parts,14.8,-4.8,2.5,3.2,2.36,0x694246);
    for(const [x,z,tint] of [[-14,10,0xc85c52],[12,11,0xb94447],[-9,-14,0x7f9c51],[8,-14,0xc16c51]]){
      parts.push([x,.90,z,.31,1.8,.33,0x664636]);
      for(let i=0;i<48;i++){
        const a=i*2.39996, r=.32+(i%8)*.18, h=1.58+(i%7)*.15;
        const shade=new THREE.Color(tint).multiplyScalar(.72+(i%9)*.068).getHex();
        parts.push([x+Math.cos(a)*r,h,z+Math.sin(a)*r,.41+(i%4)*.063,.34,.43,shade]);
      }
    }
    // Water sits below the playable edge, with a canal bridge aligned to the camp path.
    const canal=new THREE.Mesh(new THREE.PlaneGeometry(34,4.2).rotateX(-Math.PI/2),
      new THREE.MeshStandardMaterial({color:0x27636c,roughness:.24,metalness:.22}));
    canal.position.set(0,-.33,18.55);
    world.add(canal);
    for(let i=-16;i<=16;i++){
      parts.push([i,-.11,16.49,.985,.58,.27,i%3===0?0xa89480:0x998777]);
      if(i%2===0)parts.push([i,.09,16.50,.22,.18,.24,0xc0a18b]);
    }
    for(let i=0;i<8;i++){
      const z=16.56+i*.43;
      const y=.16-Math.abs(3.5-i)*.052;
      parts.push([3,y,z,2.0,.25,.45,0xb9a18d]);
      for(const s of [-1,1]){
        parts.push([3+s*.97,y+.32,z,.12,.12,.49,0x856f65]);
        if(i%2===0)parts.push([3+s*.97,y+.21,z,.14,.42,.16,0xa08775]);
      }
    }
  }else{
    const [stone,trim] = enemyColors[biome];
    for(const [x,z] of [[-extent+1.3,-extent+1.1],[extent-1.39,-extent+1.18],[-extent+1.37,extent-1.17],[extent-1.36,extent-1.15]]){
      for(let level=0;level<4;level++)parts.push([x,.19+level*.27,z,2.25-level*.24,.26,1.32-level*.14,stone]);
      if(biome==='forge'){
        for(let i=0;i<5;i++)parts.push([x-.69+i*.34,1.2+(i%3)*.19,z,.22,.48,.45,i%2?0xd36f3c:trim]);
      } else if(biome==='rainbow'||biome==='emerald_sanctum'){
        for(let i=0;i<7;i++){
          const tone=biome==='rainbow'?[0xa8d4ca,0xbba0dd,0xeaaab4,0xe9c781][i%4]:trim;
          parts.push([x-.82+i*.25,1.20+(i%3)*.24,z+(i%2)*.25,.24,.36+(i%3)*.3,.24,tone]);
        }
      }else{
        for(const s of [-1,1]){
          parts.push([x+s*.66,1.49,z,.28,1.28,.41,stone],[x+s*.47,2.12,z,.54,.22,.42,trim]);
        }
        parts.push([x,2.36,z,1.55,.24,.46,stone],[x,2.55,z,.86,.14,.35,trim],
          [x,1.22,z-.24,.54,.33,.34,biome==='hex_archive'?0x80a6e5:trim]);
      }
    }
  }
  const [stone,trim] = biome === 'camp' ? [0xa59688,0xc8ac8b] : enemyColors[biome];
  for (let offset=-extent; offset<=extent; offset++) {
    for (const side of [-1,1]) {
      const barrier=biome==='camp' && side===1 && Math.abs(offset-3)<1.45;
      const crenel=(offset+extent)%3===0;
      for (const [x,z,swapped] of [[offset,side*(extent-.24),false],[side*(extent-.24),offset,true]] as const) {
        if (barrier && !swapped) continue;
        parts.push([x,.24,z,swapped?.37:1,.48,swapped?1:.37,stone],
          [x,.47,z,swapped?.47:1,.12,swapped?1:.47,trim]);
        if(crenel)parts.push([x,.69,z,.41,.32,.41,stone],[x,.87,z,.47,.12,.47,trim]);
      }
    }
  }
  world.add(voxel(parts));
}

export function voxelObstacle(crate: boolean, biome: BiomeId, alternate: boolean) {
  const [stone,trim] = enemyColors[biome] ?? enemyColors.crypt;
  if(!crate) {
    if(biome==='hex_archive'){
      const parts: Part[]=[[0,.85,-.24,.87,1.7,.10,stone]];
      for (const side of [-1,1]) parts.push([side*.43,.85,0,.10,1.7,.54,trim]);
      for(let i=0;i<4;i++) {
        parts.push([0,.1+i*.48,0,.89,.07,.56,trim]);
        for(let j=0;j<5;j++)parts.push([-.31+j*.15,.23+i*.48,-.07,.113,.21+(j%3)*.044,.26,j%2?0x9b674f:0x7796ae]);
      }
      return voxel(parts);
    }
    const parts: Part[]=[[0,.12,0,1.15,.24,1.15,stone],[0,.30,0,.95,.15,.95,trim]];
    for(let layer=0;layer<(alternate?5:8);layer++){
      const shift=layer%2*.052;
      parts.push([shift,.47+layer*.25,0,.68,.235,.70,stone],
        [shift,.47+layer*.25,.353,.10,.135,.039,layer%3===0?trim:stone]);
    }
    if(!alternate)parts.push([.04,2.45,0,.86,.18,.86,trim]);
    return voxel(parts);
  }
  if(alternate)return voxel([[0,.37,0,.66,.67,.64,0x866047],[0,.37,.33,.55,.52,.065,0x633d2e],
    [-.24,.36,.38,.09,.61,.045,0xbe8e61],[.24,.36,.38,.09,.61,.045,0xbe8e61],[0,.69,0,.72,.09,.70,0xae7a50]]);
  return voxel([[0,.34,0,.57,.61,.56,0x7a5039],[0,.35,0,.66,.27,.63,0x8c5e46],
    [0,.21,0,.675,.071,.66,0x595051],[0,.52,0,.67,.071,.66,0x595051],[0,.66,0,.51,.08,.51,0xa97954]]);
}

