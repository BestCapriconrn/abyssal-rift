import * as THREE from 'three';

export interface VoxelRigNodes {
  root: THREE.Object3D;
  torso?: THREE.Object3D;
  head?: THREE.Object3D;
  armL?: THREE.Object3D;
  armR?: THREE.Object3D;
  legL?: THREE.Object3D;
  legR?: THREE.Object3D;
  backHalo?: THREE.Object3D;
  tail?: THREE.Object3D;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
}

type Gesture = 'strike' | 'dodge' | 'cast';
const rigs = new WeakMap<THREE.Object3D, {
  nodes: VoxelRigNodes;
  phase: number;
  elapsed: number;
  duration: number;
  gesture: Gesture;
}>();

function getRig(anchor: THREE.Object3D) {
  let rig = rigs.get(anchor);
  if (rig) return rig;
  const node = (name: string) => anchor.getObjectByName(name);
  const nodes: VoxelRigNodes = {
    root: node('Root') ?? anchor,
    torso: node('Torso'), head: node('Head'), armL: node('Arm_L'), armR: node('Arm_R'),
    legL: node('Leg_L'), legR: node('Leg_R'), backHalo: node('BackHalo'), tail: node('Tail'),
    wingL: node('Wing_L'), wingR: node('Wing_R'),
  };
  rig = {nodes, phase: 0, elapsed: 0, duration: 0, gesture: 'strike'};
  rigs.set(anchor, rig);
  return rig;
}

export function playVoxelGesture(anchor: THREE.Object3D, gesture: Gesture, seconds: number): boolean {
  const rig = getRig(anchor);
  if (!rig.nodes.armR && !rig.nodes.torso && !rig.nodes.tail) return false;
  rig.elapsed = 0;
  rig.duration = seconds;
  rig.gesture = gesture;
  return true;
}

export function animateVoxelRig(anchor: THREE.Object3D, dt: number, moving: boolean): void {
  const rig = getRig(anchor);
  const {root, torso, head, armL, armR, legL, legR, backHalo, tail, wingL, wingR} = rig.nodes;
  rig.phase = (rig.phase + dt * (moving ? 12 : 3)) % (Math.PI * 2);
  rig.elapsed = Math.min(rig.elapsed + dt, rig.duration);
  const progress = rig.duration > 0 ? rig.elapsed / rig.duration : 1;
  const motion = progress < 1 ? Math.sin(progress * Math.PI) : 0;
  const stride = moving ? Math.sin(rig.phase) * .46 : 0;
  const amount = Math.min(1, dt * 16);
  const pose = (node: THREE.Object3D | undefined, axis: 'x' | 'y' | 'z', value: number) => {
    if (node) node.rotation[axis] = THREE.MathUtils.lerp(node.rotation[axis], value, amount);
  };
  pose(legL, 'x', stride);
  pose(legR, 'x', -stride);
  pose(armL, 'x', rig.gesture === 'cast' && motion ? -motion * .9 : -stride * .52);
  pose(armR, 'x', motion ? -motion * (rig.gesture === 'cast' ? 1.05 : .81) : stride * .52);
  pose(armR, 'z', motion && rig.gesture === 'strike' ? -motion * .52 : 0);
  pose(torso, 'x', rig.gesture === 'dodge' ? motion * .36 : stride * .09);
  pose(head, 'x', moving ? -.038 : Math.sin(rig.phase) * .025);
  pose(tail, 'y', Math.sin(rig.phase) * (moving ? .30 : .13) + motion * .14);
  const flutter = Math.sin(rig.phase * 1.6) * (moving ? .38 : .12);
  pose(wingL, 'z', flutter);
  pose(wingR, 'z', -flutter);
  if (anchor.userData.floating) {
    root.position.y = .25 + Math.sin(rig.phase) * .09 + motion * .18;
    pose(torso, 'z', stride * .24);
  } else if (root !== anchor) root.position.y = Math.abs(stride) * .11;
  if (backHalo) backHalo.rotation.z = (backHalo.rotation.z + dt * .65) % (Math.PI * 2);
  if (!legL && anchor.userData.voxelCreature) pose(anchor, 'z', stride * .13);
}
