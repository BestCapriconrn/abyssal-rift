import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

interface ActorEntry { file: string; height: number; floating: boolean }
interface ActorAsset { model: THREE.Group; height: number; floating: boolean }

const path = '/art/voxel/actors/';
const loader = new GLTFLoader();
const assets = new Map<string, ActorAsset>();
let loading: Promise<void> | undefined;

async function fetchActor(file: string): Promise<ArrayBuffer> {
  if (typeof DecompressionStream === 'function') {
    try {
      const response = await fetch(path + file + '.gz', { signal: AbortSignal.timeout?.(14000) });
      if (response.ok && response.body) {
        // Some static hosts set Content-Encoding and the browser already decodes the body.
        const bytes = await response.arrayBuffer();
        const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 4));
        if (header[0] === 0x67 && header[1] === 0x6c && header[2] === 0x54 && header[3] === 0x46) return bytes;
        if (header[0] === 0x1f && header[1] === 0x8b) {
          const source = new Blob([bytes]).stream();
          return await new Response(source.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        }
      }
    } catch (error) {
      console.warn('Compressed actor unavailable, trying its GLB', file, error);
    }
  }
  const response = await fetch(path + file, { signal: AbortSignal.timeout?.(12000) });
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.arrayBuffer();
}

export function loadReconstructedActors(report: (loaded: number, total: number) => void): Promise<void> {
  loading ??= (async () => {
    const response = await fetch(path + 'actors.json', { signal: AbortSignal.timeout?.(12000) });
    if (!response.ok) throw new Error(`Actor index: HTTP ${response.status}`);
    const entries = Object.entries(await response.json() as Record<string, ActorEntry>);
    let loaded = 0;
    report(loaded, entries.length);
    await Promise.all(entries.map(async ([key, entry]) => {
      try {
        const content = await fetchActor(entry.file);
        const {scene} = await loader.parseAsync(content, path);
        scene.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          node.geometry.userData.shared = true;
          node.material.userData.shared = true;
          node.castShadow = true;
          node.receiveShadow = true;
        });
        assets.set(key, {model: scene, height: entry.height, floating: entry.floating});
      } catch (error) {
        console.warn('Could not load reconstructed actor', key, error);
      } finally {
        report(++loaded, entries.length);
      }
    }));
  })().catch(error => console.warn('Could not load the reconstructed actor catalog', error));
  return loading;
}

export function mountReconstructedActor(host: THREE.Group, key: string, height: number, mutableMaterial = false) {
  const source = assets.get(key);
  if (!source) return undefined;
  const model = source.model.clone(true);
  model.name = `actor:${key}`;
  model.scale.setScalar(height / source.height);
  model.userData.floating = source.floating;
  const materials = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  if (mutableMaterial) {
    model.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      let mat = materials.get(node.material);
      if (mat === undefined) {
        mat = node.material.clone();
        mat.userData = {baseEmissive: mat.emissive.getHex(), baseEmissiveInt: mat.emissiveIntensity};
        materials.set(node.material, mat);
      }
      node.material = mat;
    });
  }
  host.add(model);
  host.userData.floating = source.floating;
  host.userData.actorId = key;
  return {model, mats: [...materials.values()]};
}
