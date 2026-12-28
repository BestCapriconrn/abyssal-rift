import { biomeLight } from './biomeLight';
import { addSceneArt } from './sceneArt';
import { voxelObstacle } from './voxelArt';
import { disposeOwned } from './disposeOwned';
import { WorldFog } from './worldFog';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BiomeId, GameSettings } from '../types';
import { BIOME_PALETTES, makeCliffSideTexture, makeTileTexture } from './pixelTextures';

export interface ObstacleCell {
  x: number;
  z: number;
  radius: number;
  destructible?: boolean;
  hp?: number;
  mesh?: THREE.Object3D;
}

export class DioramaRenderer {
  public canvas: HTMLCanvasElement;
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.OrthographicCamera;
  private bloomComposer?: EffectComposer;
  private bloomStyle: GameSettings['outlineStrength'] = 'off';

  public worldGroup: THREE.Group;
  public dynamicGroup: THREE.Group;
  public vfxGroup: THREE.Group;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private sunElevation = 42;
  private dirLight: THREE.DirectionalLight;
  private readonly fogBank: WorldFog;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  public frustumHeight = 17.5;
  public pixelSize = 3;
  public screenShakeEnabled = true;
  private cameraTarget = new THREE.Vector3(0, 0, 0);
  private shakeTimer = 0;
  private shakeIntensity = 0;

  // Isometric camera offset vector (Diablo 45-degree yaw, ~38-degree pitch)
  private readonly camOffset = new THREE.Vector3(18, 21, 18);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090e);
    this.fogBank = new WorldFog();
    this.scene.add(this.fogBank);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumHeight * aspect) / 2,
      (this.frustumHeight * aspect) / 2,
      this.frustumHeight / 2,
      -this.frustumHeight / 2,
      0.5,
      120
    );
    this.camera.position.copy(this.camOffset);
    this.camera.lookAt(0, 0, 0);

    this.ambientLight = new THREE.AmbientLight(0x5c6478, 1.35);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight(0xd3e6ed, 0x6e5142, 0.85);
    this.scene.add(this.hemiLight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.dirLight = new THREE.DirectionalLight(0xaab8d8, 1.65);
    this.dirLight.position.set(14, 26, 10);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 70;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0015;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.worldGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.dynamicGroup, this.vfxGroup);

    window.addEventListener('resize', () => this.onResize());
  }

  public setPixelSize(px: number): void {
    this.pixelSize = px;
    this.onResize();
  }

  public applyGraphicsSettings(s: GameSettings): void {
    this.setPixelSize(s.pixelSize);
    this.screenShakeEnabled = s.screenShake;

    this.bloomStyle = s.outlineStrength;

    const wantShadow = s.shadowQuality !== 'off';
    const targetMapSize = s.shadowQuality === 'high' ? 2048 : 1024;
    if (this.renderer.shadowMap.enabled !== wantShadow) {
      this.renderer.shadowMap.enabled = wantShadow;
      this.dirLight.castShadow = wantShadow;
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => (m.needsUpdate = true));
          else if (mat) mat.needsUpdate = true;
        }
      });
    }
    if (wantShadow && this.dirLight.shadow.mapSize.width !== targetMapSize) {
      this.dirLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }
  }

  public zoom(delta: number): void {
    this.frustumHeight = Math.max(12, Math.min(25, this.frustumHeight + delta));
    this.onResize();
  }

  private campView = false;

  public onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    const portraitScale = w <= 720 && aspect < 0.75 ? Math.min(1.22, 0.75 / aspect) : 1;
    const viewHeight = this.frustumHeight * (this.campView ? 1.24 : 1) * portraitScale;
    this.camera.left = (-viewHeight * aspect) / 2;
    this.camera.right = (viewHeight * aspect) / 2;
    this.camera.top = viewHeight / 2;
    this.camera.bottom = -viewHeight / 2;
    this.camera.updateProjectionMatrix();

    const displayScale = Math.min(window.devicePixelRatio || 1, w <= 720 ? 1.25 : 2);
    const resolution = [1, .9, .8, .65][this.pixelSize - 1] ?? .8;
    this.renderer.setPixelRatio(Math.max(.65, displayScale * resolution));
    this.renderer.setSize(w, h);
    this.bloomComposer?.setSize(w, h);
  }

  public triggerShake(intensity = 0.25, duration = 0.16): void {
    if (!this.screenShakeEnabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public buildSandboxBoard(biome: BiomeId, halfExtent: number): ObstacleCell[] {
    if (this.campView !== (biome === 'camp')) {
      this.campView = biome === 'camp';
      this.onResize();
    }
    // Clear previous static world meshes
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      disposeOwned(child);
    }

    const pal = BIOME_PALETTES[biome];
    const lighting = biomeLight[biome];
    const fog = new THREE.Color(lighting.fog);
    (this.scene.background as THREE.Color).copy(fog).multiplyScalar(.34);
    this.fogBank.setBiome(halfExtent, fog);
    this.scene.fog = new THREE.FogExp2(fog, biome === 'camp' ? .0045 : .009);
    this.ambientLight.color.setHex(pal.ambientHex);
    this.ambientLight.intensity = .78;
    this.hemiLight.color.set(lighting.hemi_sky);
    this.hemiLight.groundColor.set(lighting.hemi_ground);
    this.hemiLight.intensity = lighting.hemi_intensity;
    this.dirLight.color.set(lighting.sun_color);
    this.dirLight.intensity = lighting.sun_intensity;
    this.sunElevation = lighting.sun_deg;

    const gridWidth = halfExtent * 2 + 1;
    const totalTiles = gridWidth * gridWidth;

    // 3 InstancedMesh batches for varied pixel tiles (high FPS, zero asset load!)
    const tileGeo = new THREE.BoxGeometry(1, 0.4, 1);
    const variants = [0, 1, 2].map((v) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeTileTexture(biome, v),
        roughness: 0.88,
        metalness: 0.08,
      });
      const inst = new THREE.InstancedMesh(tileGeo, mat, totalTiles);
      inst.receiveShadow = true;
      return { inst, count: 0 };
    });

    const dummy = new THREE.Object3D();
    for (let gx = -halfExtent; gx <= halfExtent; gx++) {
      for (let gz = -halfExtent; gz <= halfExtent; gz++) {
        const hash = Math.abs((gx * 73856093) ^ (gz * 19349663)) % 10;
        const vIdx = hash < 5 ? 0 : hash < 8 ? 1 : 2;
        const isBorder = Math.abs(gx) === halfExtent || Math.abs(gz) === halfExtent;
        const yJitter = isBorder ? 0.04 : ((hash % 3) - 1) * 0.025;

        dummy.position.set(gx, -0.2 + yJitter, gz);
        dummy.rotation.set(0, (hash % 4) * (Math.PI / 2), 0);
        dummy.updateMatrix();

        const bucket = variants[vIdx];
        const index = bucket.count++;
        bucket.inst.setMatrixAt(index, dummy.matrix);
        if (biome === 'camp') {
          const road = Math.abs(gx) <= 1 || (Math.abs(gx) <= 4 && Math.abs(gz) <= 5) ||
            (Math.abs(gz) <= 1 && Math.abs(gx) < 12) || (Math.abs(gz + 7) <= 1 && Math.abs(gx) < 11);
          const color = road ? 0xffedcc : isBorder ? 0xa9a684 : (hash % 2 ? 0xc7b994 : 0xbeb28d);
          bucket.inst.setColorAt(index,new THREE.Color(color));
        } else if (hash%4 === 0) {
          bucket.inst.setColorAt(index,new THREE.Color(0xb1babf));
        }
      }
    }

    for (const b of variants) {
      b.inst.count = b.count;
      b.inst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(b.inst);
    }

    if (biome === 'camp') {
      const positions: number[] = [];
      for (let i = 0; i < 96; i++) {
        const angle = i * 2.39996;
        const radius = 16 + (i % 13) * 0.9;
        positions.push(Math.cos(angle)*radius, -1.5+(i%9)*0.38, Math.sin(angle)*radius);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
      this.worldGroup.add(new THREE.Points(geometry,new THREE.PointsMaterial({
        color:0xccd9ef,size:0.12,opacity:0.75,transparent:true,depthWrite:false
      })));
    }

    // Brass masonry inlays mark the sanctuary crossroads and the raid arena.
    if (biome === 'camp' || biome === 'boss_throne') {
      const inlay = new THREE.MeshStandardMaterial({ color: biome === 'camp' ? 0xb39463 : 0x9c6558, roughness: 0.82 });
      const radii = biome === 'camp' ? [2.65, 2.85] : [4.15, 6.4];
      for (const radius of radii) {
        const band = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.09, 8), inlay);
        band.rotation.x = -Math.PI / 2;
        band.position.y = 0.04;
        this.worldGroup.add(band);
      }
    }

    // Thick 3D Diorama Pedestal Base (gives that unmistakable floating miniature sandbox board look!)
    const boardSpan = gridWidth + 0.12;
    const cliffTex = makeCliffSideTexture(biome);
    cliffTex.wrapS = THREE.RepeatWrapping;
    cliffTex.wrapT = THREE.ClampToEdgeWrapping;
    cliffTex.repeat.set(gridWidth / 2, 1);

    const pedestalMat = new THREE.MeshStandardMaterial({
      map: cliffTex,
      roughness: 0.95,
    });
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(boardSpan, 3.2, boardSpan), pedestalMat);
    pedestal.position.set(0, -1.82, 0);
    pedestal.receiveShadow = true;
    this.worldGroup.add(pedestal);

    // Low perimeter curb & 3D Gothic pillars / wrought-iron gates / archways
    const wallMat = new THREE.MeshStandardMaterial({
      color: pal.pillarHex,
      roughness: 0.82,
    });
    const obstacles: ObstacleCell[] = addSceneArt(this.worldGroup,biome,halfExtent);

    // Interior procedural pillars & destructible crates/bone-piles for Rift biomes
    if (biome !== 'camp') {
      const pillarSpots = [
        [-6, -6],
        [6, -6],
        [-6, 6],
        [6, 6],
        [-10, 0],
        [10, 0],
        [0, -10],
        [0, 10],
      ];
      for (const [px, pz] of pillarSpots) {
        if (Math.abs(px) >= halfExtent - 1 || Math.abs(pz) >= halfExtent - 1) continue;
        if (Math.random() < 0.25) continue;
        const h = 1.9 + Math.random() * 0.9;
        const pillar = new THREE.Group();
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), wallMat);
        plinth.position.y = 0.17;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.84, h, 0.84), wallMat);
        shaft.position.y = 0.35 + h / 2;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        pillar.add(plinth, shaft);
        pillar.position.set(px, 0, pz);
        this.worldGroup.add(pillar);
        obstacles.push({ x: px, z: pz, radius: 0.72, mesh: pillar });
      }

      // Destructible barrels / bone urns scattered around
      const crateMat = new THREE.MeshStandardMaterial({
        color: biome === 'crypt' ? 0xb5ae9e : 0x6b4423,
        roughness: 0.85,
      });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.6 });
      for (let c = 0; c < 11; c++) {
        const cx = Math.round((Math.random() * 2 - 1) * (halfExtent - 3));
        const cz = Math.round((Math.random() * 2 - 1) * (halfExtent - 3));
        if (Math.hypot(cx, cz) < 3.5) continue;
        if (obstacles.some((o) => Math.hypot(o.x - cx, o.z - cz) < 1.8)) continue;

        const urn = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.76, 0.64), crateMat);
        body.position.y = 0.38;
        body.castShadow = true;
        body.receiveShadow = true;
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), bandMat);
        band.position.y = 0.46;
        urn.add(body, band);
        urn.position.set(cx, 0, cz);
        this.worldGroup.add(urn);
        obstacles.push({
          x: cx,
          z: cz,
          radius: 0.48,
          destructible: true,
          hp: 1,
          mesh: urn,
        });
      }
    }

    for (const obstacle of obstacles) {
      const mesh = obstacle.mesh;
      if (!(mesh instanceof THREE.Group)) continue;
      for (const child of [...mesh.children]) disposeOwned(child);
      mesh.add(voxelObstacle(!!obstacle.destructible, biome, Math.abs(Math.round(obstacle.x + obstacle.z)) % 2 === 0));
    }
    return obstacles;
  }

  public screenToGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    const res = this.raycaster.ray.intersectPlane(this.groundPlane, hit);
    return res ? hit : null;
  }

  public worldToScreen(pos: THREE.Vector3): { x: number; y: number } {
    const projected = pos.clone().project(this.camera);
    return {
      x: (projected.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  public updateCamera(targetPos: THREE.Vector3, dt: number): void {
    this.fogBank.advance(dt);
    const water = this.worldGroup.getObjectByName('eastern-canal-town')?.userData.water;
    if (water) water.value = (water.value + dt) % 4096;
    this.cameraTarget.lerp(targetPos, Math.min(1, dt * 8.5));

    let shakeX = 0;
    let shakeZ = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
      shakeZ = (Math.random() * 2 - 1) * this.shakeIntensity;
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    }

    const tx = this.cameraTarget.x + shakeX;
    const tz = this.cameraTarget.z + shakeZ;

    this.camera.position.set(tx + this.camOffset.x, this.camOffset.y, tz + this.camOffset.z);
    this.camera.lookAt(tx, 0, tz);

    const sunY = 20 * Math.tan(THREE.MathUtils.degToRad(this.sunElevation));
    this.dirLight.position.set(tx - 16, sunY, tz - 12);
    this.dirLight.target.position.set(tx, 0, tz);
    this.dirLight.target.updateMatrixWorld();
  }

  public render(): void {
    if (this.campView && this.bloomStyle !== 'off' && window.innerWidth >= 1000) {
      if (!this.bloomComposer) {
        const target = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 4 });
        this.bloomComposer = new EffectComposer(this.renderer, target);
        this.bloomComposer.setPixelRatio(1);
        this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomComposer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), .32, .35, .85));
        this.bloomComposer.addPass(new OutputPass());
      }
      const pass = this.bloomComposer.passes[1] as UnrealBloomPass;
      pass.strength = this.bloomStyle === 'sharp' ? .32 : .18;
      this.bloomComposer.render();
      return;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
