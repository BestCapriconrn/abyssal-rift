import * as THREE from 'three';

/** Release a subtree with owned geometry and materials. Shared/cached resources are preserved. */
export function disposeOwned(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse(object => {
    object.userData.disposed = true;
    if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    if (object instanceof THREE.InstancedMesh) {
      object.geometry?.dispose();
      object.dispose();
    }
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
    if (object.geometry && !object.geometry.userData?.shared) {
      geometries.add(object.geometry);
    }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material && !material.userData?.shared) {
        materials.add(material);
      }
    }
  });
  root.removeFromParent();
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}
