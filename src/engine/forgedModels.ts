import * as THREE from 'three';
import type { MonsterArchetype, MonsterRig } from './models';

function material(color:number, glow = 0){
  const m=new THREE.MeshStandardMaterial({ color, emissive:glow?color:0, emissiveIntensity:glow, flatShading:true, roughness:.72 });
  m.userData={baseEmissive:glow?color:0,baseEmissiveInt:glow};
  return m;
}

export function forgeMonster(kind:MonsterArchetype,elite:boolean,accent:number):MonsterRig{
  const root=new THREE.Group(),body=new THREE.Group(),weaponArm=new THREE.Group();
  root.add(body);body.add(weaponArm);
  const chief=kind==='boss', siege=kind==='brute', caster=kind==='cultist', ranger=kind==='archer';
  const iron=material(chief?0x362637:siege?0x564241:caster?0x352a49:0x594f46);
  const trim=material(chief?0x996a63:siege?0x997365:0x9b895f);
  const bone=material(caster?0x635675:0xb4a792);
  const eye=material(accent,.68);
  function npcPart(parent:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number){
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;
  }
  const broad=chief?1.40:siege?1.13:.77;
  const height=chief?1.53:siege?1.16:.92;
  const torso=npcPart(body,new THREE.IcosahedronGeometry(.63,0),iron,0,height,0);
  torso.scale.set(broad,chief?1.50:1.10,.70);
  const heart=npcPart(body,new THREE.OctahedronGeometry(chief?.29:.14),eye,0,height,.35);
  heart.scale.set(1,1.3,.65);
  if(caster){
    npcPart(body,new THREE.CylinderGeometry(.26,.62,.80,6),iron,0,.44,0);
  } else for(const side of [-1,1]){
    npcPart(body,new THREE.CylinderGeometry(.11*broad,.15*broad,height*.74,5),iron,side*.21*broad,height*.35,0);
    const boot=npcPart(body,new THREE.IcosahedronGeometry(.18*broad,0),trim,side*.21*broad,.11,.12);
    boot.scale.set(.76,.71,1.4);
  }
  const skullY=height+(chief?.81:.55);
  const skull=npcPart(body,new THREE.DodecahedronGeometry(chief?.40:.24,0),caster?iron:bone,0,skullY,.05);
  skull.scale.set(.88,1, .86);
  const eyes=npcPart(body,new THREE.BoxGeometry(chief?.36:.20,.045,.08),eye,0,skullY,.26*(chief?1.35:1));
  eyes.rotation.z=.07;
  for(const side of [-1,1]){
    const guard=npcPart(body,new THREE.IcosahedronGeometry(.23*broad,0),trim,side*.56*broad,height+.26,0);
    guard.scale.set(1.10,.72,1.08);
    if(chief||siege){
      const horn=npcPart(body,new THREE.ConeGeometry(chief?.16:.10,chief?.82:.43,5),trim,side*(chief?.38:.23),skullY+.33,-.04);
      horn.rotation.z=-side*.48;
    }
    if(chief){
      const vane=npcPart(body,new THREE.ConeGeometry(.25,1.43,4),iron,side*.83,height+.27,-.31);
      vane.rotation.z=-side*.72;vane.scale.z=.42;
      const guardGem=npcPart(body,new THREE.OctahedronGeometry(.19),eye,side*.61,height+.32,.18);
      guardGem.scale.y=.8;
    }
  }
  weaponArm.position.set(.46*broad,height-.20,.09);
  const fore=npcPart(weaponArm,new THREE.CylinderGeometry(.08,.11,.32,6),bone,0,-.05,0);
  fore.rotation.x=.40;
  if(ranger){
    const bow=new THREE.TorusGeometry(.30,.036,4,12,Math.PI*1.22);
    npcPart(weaponArm,bow,trim,.03,.04,.25).rotation.y=Math.PI/2;
  } else if(caster){
    npcPart(weaponArm,new THREE.IcosahedronGeometry(.17,0),eye,.05,.16,.29);
  } else {
    const blade=npcPart(weaponArm,new THREE.ConeGeometry(chief?.23:.14,chief?1.62:siege?1.0:.71,4),chief?eye:trim,.02,.21,.32);
    blade.rotation.x=.27;blade.scale.z=.46;
    npcPart(weaponArm,new THREE.BoxGeometry(.30,.10,.10),iron,.02,-.10,.20);
  }
  let eliteRing:THREE.Mesh|undefined;
  if(elite){
    const geo=new THREE.RingGeometry(chief?1.04:.58,chief?1.12:.65,24).rotateX(-Math.PI/2);
    eliteRing=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.55,side:THREE.DoubleSide}));
    eliteRing.position.y=.029;
    root.add(eliteRing);
  }
  return {root,body,weaponArm,mats:[iron,trim,bone,eye],eliteRing};
}

export function forgePet(kind:'fox'|'dragon'|'chimera',tint:number):THREE.Group {
  const root=new THREE.Group();
  const coat=material(tint,.09), under=material(0x3e374b), eyes=material(0xffd8a2,1);
  const shape=(r:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat=coat)=>{
    const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(r,0),mat);
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);root.add(mesh);return mesh;
  };
  shape(.43,0,.43,-.06,.62,.55,1.04);
  shape(.31,0,.63,.37,.72,.72,.8);
  shape(.24,0,.51,.57,.74,.46,.72,under);
  shape(.36,0,.44,-.55,.34,.53,1.25).rotation.x=-.45;
  for(const side of [-1,1]){
    for(const z of [-.32,.17])shape(.20,side*.16,.19,z,.57,1.06,.75,under);
    const ear=new THREE.Mesh(new THREE.ConeGeometry(.08,kind==='fox'?.25:.33,4),coat);
    ear.position.set(side*.14,.83,.27);ear.rotation.z=-side*.25;root.add(ear);
    shape(.056,side*.12,.65,.56,.82,.45,.62,eyes);
    if(kind==='chimera')for(let i=0;i<3;i++)shape(.16,side*.17,.57-i*.022,-.1-i*.18,1.04,.56,.86,under);
    if(kind==='dragon'){
      const wing=new THREE.Group();
      wing.name = side<0?'left-wing':'right-wing';
      wing.position.set(side*.18,.60,.005);
      wing.scale.x=side;
      const outline=new THREE.Shape();
      outline.moveTo(0,0);outline.quadraticCurveTo(.33,.44,.73,.34);
      outline.lineTo(.54,.12);outline.lineTo(.61,-.08);outline.lineTo(.38,-.07);
      outline.quadraticCurveTo(.41,-.16,.20,-.12);outline.closePath();
      const mat=coat.clone();mat.side=THREE.DoubleSide;
      wing.add(new THREE.Mesh(new THREE.ShapeGeometry(outline),mat));
      root.add(wing);
    }
  }
  return root;
}
