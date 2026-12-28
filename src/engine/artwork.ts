import * as THREE from 'three';
import { animateVoxelRig, playVoxelGesture } from './voxelRigAnimator';

export const animateArtwork = animateVoxelRig;

export function playArtworkAttack(anchor: THREE.Object3D): boolean {
  return playVoxelGesture(anchor, 'strike', .28);
}

export function getHeroMuzzleWorldPos(body: THREE.Object3D, out: THREE.Vector3): boolean {
  const socket = body.getObjectByName('WeaponSocket');
  if (!socket) return false;
  socket.getWorldPosition(out);
  return true;
}

export function buildHeroPhantomSnapshot(
  heroBody: THREE.Object3D,
  worldPos: THREE.Vector3,
  yaw: number,
  colorHex: number,
  pitchX = 0,
  scaleMult = 1,
): { group: THREE.Group; mat: THREE.MeshBasicMaterial } {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex, transparent: true, opacity: .46, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const group = new THREE.Group();
  group.position.copy(worldPos);
  group.rotation.y = yaw;
  const pivot = new THREE.Group();
  pivot.rotation.x = pitchX;
  pivot.scale.setScalar(scaleMult);
  group.add(pivot);
  heroBody.updateWorldMatrix(true, true);
  const inverse = heroBody.matrixWorld.clone().invert();
  heroBody.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const ghost = new THREE.Mesh(node.geometry, mat);
    ghost.applyMatrix4(inverse.clone().multiply(node.matrixWorld));
    pivot.add(ghost);
  });
  return {group, mat};
}
