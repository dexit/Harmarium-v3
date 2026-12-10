import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WP_ROOM_SPECS as ROOM_SPECS } from '../art/wordpressPortfolio';
import { renderProceduralArtwork } from '../art/proceduralArtEngine';
import {
  createContactShadowTexture,
  createHerringboneFloorTextures,
  createPlaqueTexture,
  createPlasterWallTexture,
} from '../art/proceduralTextures';
import { ArtworkSpec, CameraHudState } from '../types/gallery';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _pointer = new THREE.Vector2();

interface ArtworkSceneEntry {
  spec: ArtworkSpec;
  group: THREE.Group;
  canvasMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  hitMesh: THREE.Mesh;
  texture: THREE.Texture;
  highResUpgraded: boolean;
  highResLoaded: boolean;
  viewPosition: THREE.Vector3;
  lookAtPosition: THREE.Vector3;
  revealProgress: number;
}

export interface MuseumCallbacks {
  onHudUpdate: (state: CameraHudState) => void;
  onArtworkSelect: (artwork: ArtworkSpec) => void;
  onRoomTransition?: (nextRoomIndex: number, prevRoomIndex: number) => void;
  onWebglError?: () => void;
}

export class MuseumSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;
  private maxAnisotropy = 4;

  private artworkEntries: ArtworkSceneEntry[] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  private textureQueue: Array<{
    entry: ArtworkSceneEntry;
    url: string;
    isHighRes: boolean;
  }> = [];
  private activeTextureLoads = 0;
  private readonly maxConcurrentLoads = 6;
  private decodedImageCache = new Map<string, HTMLImageElement>();
  private lastNotifiedRoomIndex = 0;
  private contactShadowTex: THREE.CanvasTexture | null = null;
  private sharedArtworkMaterials = new Set<THREE.Material>();
  private keyLight: THREE.DirectionalLight | null = null;
  private gallerySpotLights: Array<{
    light: THREE.SpotLight;
    targetPos: THREE.Vector3;
    lightPos: THREE.Vector3;
  }> = [];

  private callbacks: MuseumCallbacks;
  private artworks: ArtworkSpec[] = [];

  // Camera & navigation state
  private mode: 'walkthrough' | 'manual' | 'inspecting' = 'walkthrough';
  private walkProgress = 0.02;
  private walkDirection = 1;
  private walkCurve: THREE.CatmullRomCurve3;
  private baseFov = 50;
  private targetFov = 50;
  private currentFov = 50;
  private stepPhase = 0;
  private elapsedTime = 0;
  private currentSpeedFactor = 1;
  private currentRoll = 0;

  private targetPos = new THREE.Vector3(0, 1.85, 5.5);
  private currentPos = new THREE.Vector3(0, 1.85, 5.5);
  private targetYaw = 0;
  private currentYaw = 0;
  private targetPitch = 0.02;
  private currentPitch = 0.02;

  private focusedArtworkId: string | null = null;
  private hoveredArtworkId: string | null = null;

  // Pointer drag state
  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastRaycastAt = 0;
  private lastHudEmitAt = 0;

  // Keyboard state
  private keysPressed = new Set<string>();

  // Loop & lifecycle
  private frameId = 0;
  private destroyed = false;
  private lastTime = performance.now();
  private reducedMotion = false;

  constructor(
    container: HTMLElement,
    artworks: ArtworkSpec[],
    callbacks: MuseumCallbacks
  ) {
    this.container = container;
    this.artworks = artworks;
    this.callbacks = callbacks;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (this.reducedMotion) {
      this.mode = 'manual';
    }

    this.isSoftwareGl = MuseumSceneController.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9c0b2);
    this.scene.fog = new THREE.FogExp2(0xc9c0b2, 0.0115);

    this.camera = new THREE.PerspectiveCamera(this.baseFov, width / height, 0.1, 140);
    this.camera.rotation.order = 'YXZ';

    // Controlled Studio RoomEnvironment for subtle bronze/parquet sheen without washing out walls or canvases
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.24;
    this.disposableTextures.push(envTex);
    pmremGenerator.dispose();

    this.raycaster.layers.set(1);

    // Continuous museum enfilade walkthrough path across all 4 galleries
    this.walkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.4, 1.88, 5.2),
      new THREE.Vector3(-1.3, 1.88, 0.8),
      new THREE.Vector3(1.2, 1.88, -3.5),
      new THREE.Vector3(0.0, 1.88, -12.0),
      new THREE.Vector3(-1.3, 1.88, -19.2),
      new THREE.Vector3(1.2, 1.88, -23.4),
      new THREE.Vector3(0.0, 1.88, -32.0),
      new THREE.Vector3(-1.25, 1.88, -39.4),
      new THREE.Vector3(1.15, 1.88, -44.0),
      new THREE.Vector3(0.0, 1.88, -52.0),
      new THREE.Vector3(-0.9, 1.88, -58.5),
      new THREE.Vector3(0.0, 1.88, -63.0),
    ]);

    this.setupLighting();
    this.buildMuseumArchitecture();
    this.buildArtworks(artworks);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncInitialPose();
    this.startLoop();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private syncInitialPose() {
    this.walkCurve.getPointAt(this.walkProgress, this.currentPos);
    this.targetPos.copy(this.currentPos);
    this.currentYaw = 0.22;
    this.targetYaw = 0.22;
    this.currentPitch = 0.04;
    this.targetPitch = 0.04;
    this.camera.position.copy(this.currentPos);
    this.camera.rotation.set(this.currentPitch, this.currentYaw, 0, 'YXZ');
    this.emitHudState(true);
  }

  private setupLighting() {
    // Balanced cool-skylight / warm-oak hemisphere bounce so directional pools and shadows read cleanly
    const hemi = new THREE.HemisphereLight(0xf3eee4, 0x5f4e3d, 0.56);
    this.scene.add(hemi);

    // Warm overhead skylight directional key light (follows visitor room z-band for crisp bench/plinth/frame shadows)
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 0.88);
    keyLight.position.set(5, 14, 4);
    keyLight.target.position.set(0, 0, -2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
    }
    this.keyLight = keyLight;
    this.scene.add(keyLight);
    this.scene.add(keyLight.target);

    // Recessed Skylight Coffer Fill per Room (soft warm daylight diffusion)
    ROOM_SPECS.forEach((room) => {
      const point = new THREE.PointLight(
        room.index === 3 ? 0xffe0b8 : 0xfff4e2,
        room.index === 3 ? 20 : 24,
        24,
        1.45
      );
      point.position.set(0, 5.45, room.zCenter);
      this.scene.add(point);
    });

    // Dedicated gallery track SpotLights tracking all paintings in the active & neighboring bays
    const spotCount = this.isSoftwareGl ? 4 : 6;
    for (let i = 0; i < spotCount; i++) {
      const spot = new THREE.SpotLight(0xffe9c8, 32, 11.5, Math.PI / 5.2, 0.72, 1.5);
      spot.position.set(0, 4.92, -2 - i * 10);
      spot.target.position.set(-5.7, 2.55, -2 - i * 10);
      this.scene.add(spot);
      this.scene.add(spot.target);
      this.gallerySpotLights.push({
        light: spot,
        targetPos: new THREE.Vector3(-5.7, 2.55, -2 - i * 10),
        lightPos: new THREE.Vector3(0, 4.92, -2 - i * 10),
      });
    }
  }

  private buildMuseumArchitecture() {
    const { map: floorMap, roughnessMap: floorRough } =
      createHerringboneFloorTextures(this.maxAnisotropy);
    const plasterMap = createPlasterWallTexture(this.maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    this.contactShadowTex = shadowTex;
    this.disposableTextures.push(floorMap, floorRough, plasterMap, shadowTex);

    // Waxed Herringbone Oak Parquet Floor with measured gallery sheen
    const floorGeo = new THREE.PlaneGeometry(14, 92);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorMap,
      roughnessMap: floorRough,
      roughness: 0.44,
      metalness: 0.05,
      envMapIntensity: 0.65,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -30);
    floor.receiveShadow = !this.isSoftwareGl;
    this.scene.add(floor);
    this.disposableGeometries.push(floorGeo);
    this.disposableMaterials.push(floorMat);

    const wallHeight = 6.2;
    const roomHalfW = 6.0;
    const roomLength = 20.0;

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xd6cec0,
      roughness: 0.65,
      metalness: 0.04,
    });
    const darkWalnutMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c22,
      roughness: 0.42,
      metalness: 0.08,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x8f7349,
      roughness: 0.28,
      metalness: 0.88,
    });
    const skylightGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfbf7ee,
    });
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });

    this.disposableMaterials.push(
      trimMat,
      darkWalnutMat,
      bronzeMat,
      skylightGlowMat,
      contactShadowMat
    );

    const wallGeo = new THREE.BoxGeometry(0.4, wallHeight, roomLength);
    const dadoGeo = new THREE.BoxGeometry(0.46, 0.95, roomLength);
    const corniceGeo = new THREE.BoxGeometry(0.55, 0.28, roomLength);
    const ceilingSlabGeo = new THREE.BoxGeometry(12.6, 0.4, roomLength);
    const skylightPanelGeo = new THREE.PlaneGeometry(4.8, 9.5);

    this.disposableGeometries.push(
      wallGeo,
      dadoGeo,
      corniceGeo,
      ceilingSlabGeo,
      skylightPanelGeo
    );

    ROOM_SPECS.forEach((room, rIdx) => {
      const wallMat = new THREE.MeshStandardMaterial({
        color: room.wallColor,
        map: plasterMap,
        roughness: 0.88,
        metalness: 0.01,
        envMapIntensity: 0.22,
      });
      this.disposableMaterials.push(wallMat);

      // Left & Right Gallery Walls
      [-1, 1].forEach((side) => {
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(side * roomHalfW, wallHeight / 2, room.zCenter);
        wall.receiveShadow = !this.isSoftwareGl;
        this.scene.add(wall);

        const dado = new THREE.Mesh(dadoGeo, trimMat);
        dado.position.set(side * (roomHalfW - 0.03), 0.475, room.zCenter);
        this.scene.add(dado);

        const cornice = new THREE.Mesh(corniceGeo, trimMat);
        cornice.position.set(side * (roomHalfW - 0.06), wallHeight - 0.14, room.zCenter);
        this.scene.add(cornice);
      });

      // Ceiling & Recessed Skylight Coffer
      const ceiling = new THREE.Mesh(ceilingSlabGeo, trimMat);
      ceiling.position.set(0, wallHeight + 0.2, room.zCenter);
      this.scene.add(ceiling);

      const skylight = new THREE.Mesh(skylightPanelGeo, skylightGlowMat);
      skylight.rotation.x = Math.PI / 2;
      skylight.position.set(0, wallHeight - 0.01, room.zCenter);
      this.scene.add(skylight);

      // Skylight Bronze Coffer Frame & Soft Atmospheric Light Veil
      const cofferRimGeo = new THREE.BoxGeometry(5.1, 0.12, 9.8);
      const cofferRim = new THREE.Mesh(cofferRimGeo, bronzeMat);
      cofferRim.position.set(0, wallHeight + 0.02, room.zCenter);
      this.scene.add(cofferRim);
      this.disposableGeometries.push(cofferRimGeo);

      const shaftGeo = new THREE.PlaneGeometry(4.4, 5.2);
      const shaftMat = new THREE.MeshBasicMaterial({
        color: room.index === 3 ? 0xffe6c2 : 0xfff8eb,
        transparent: true,
        opacity: room.index === 3 ? 0.022 : 0.032,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(0, 3.6, room.zCenter);
      shaft.rotation.y = Math.PI * 0.25;
      this.scene.add(shaft);
      this.disposableGeometries.push(shaftGeo);
      this.disposableMaterials.push(shaftMat);

      // Architectural Wall Pilasters & Track Lighting Rails for wall relief depth
      const pilasterRibGeo = new THREE.BoxGeometry(0.18, wallHeight - 1.2, 0.36);
      const railGeo = new THREE.BoxGeometry(0.06, 0.06, roomLength - 2);
      this.disposableGeometries.push(pilasterRibGeo, railGeo);
      [-1, 1].forEach((side) => {
        [-6.8, 6.8].forEach((zOff) => {
          const rib = new THREE.Mesh(pilasterRibGeo, trimMat);
          rib.position.set(side * (roomHalfW - 0.12), wallHeight / 2, room.zCenter + zOff);
          this.scene.add(rib);
        });
        const trackRail = new THREE.Mesh(railGeo, bronzeMat);
        trackRail.position.set(side * 4.45, 4.92, room.zCenter);
        this.scene.add(trackRail);
      });

      // End Walls (Entrance behind camera at +8, Far Alcove at -72)
      if (rIdx === 0) {
        const backWallGeo = new THREE.BoxGeometry(12.6, wallHeight, 0.4);
        const backWall = new THREE.Mesh(backWallGeo, wallMat);
        backWall.position.set(0, wallHeight / 2, room.zStart);
        this.scene.add(backWall);
        this.disposableGeometries.push(backWallGeo);
      }
      if (rIdx === ROOM_SPECS.length - 1) {
        const endWallGeo = new THREE.BoxGeometry(12.6, wallHeight, 0.4);
        const endWall = new THREE.Mesh(endWallGeo, wallMat);
        endWall.position.set(0, wallHeight / 2, room.zEnd);
        this.scene.add(endWall);
        this.disposableGeometries.push(endWallGeo);
      } else {
        // Composite Architectural Archway Portal separating rooms
        this.buildArchwayPortal(room.zEnd, wallMat, trimMat, bronzeMat);
      }

      // Center-Aisle Museum Bench (Composite 5-part THREE.Group)
      const benchGroup = this.buildMuseumBench(
        darkWalnutMat,
        bronzeMat,
        contactShadowMat
      );
      benchGroup.position.set(0, 0, room.zCenter + 0.6);
      this.scene.add(benchGroup);

      // Alternating Sculptural Plinth with LatheGeometry Ceramic/Bronze Vessel
      if (rIdx === 1 || rIdx === 3) {
        const plinth = this.buildSculpturePlinth(
          trimMat,
          bronzeMat,
          contactShadowMat,
          rIdx === 3 ? 0 : 1.6
        );
        plinth.position.set(
          rIdx === 3 ? 2.4 : -2.6,
          0,
          room.zCenter - 3.6
        );
        this.scene.add(plinth);
      }
    });
  }

  private buildArchwayPortal(
    zPos: number,
    wallMat: THREE.Material,
    trimMat: THREE.Material,
    bronzeMat: THREE.Material
  ) {
    const portal = new THREE.Group();
    portal.position.set(0, 0, zPos);

    const wingGeo = new THREE.BoxGeometry(3.5, 6.2, 0.65);
    const lintelGeo = new THREE.BoxGeometry(5.2, 1.75, 0.65);
    const pilasterGeo = new THREE.BoxGeometry(0.45, 4.45, 0.85);
    const capGeo = new THREE.BoxGeometry(0.62, 0.22, 0.96);
    const archBandGeo = new THREE.BoxGeometry(5.2, 0.16, 0.78);
    this.disposableGeometries.push(wingGeo, lintelGeo, pilasterGeo, capGeo, archBandGeo);

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(wingGeo, wallMat);
      wing.position.set(side * 4.25, 3.1, 0);
      portal.add(wing);

      const pilaster = new THREE.Mesh(pilasterGeo, trimMat);
      pilaster.position.set(side * 2.55, 2.225, 0);
      portal.add(pilaster);

      const cap = new THREE.Mesh(capGeo, bronzeMat);
      cap.position.set(side * 2.55, 4.48, 0);
      portal.add(cap);
    });

    const lintel = new THREE.Mesh(lintelGeo, wallMat);
    lintel.position.set(0, 5.325, 0);
    portal.add(lintel);

    const archBand = new THREE.Mesh(archBandGeo, bronzeMat);
    archBand.position.set(0, 4.48, 0);
    portal.add(archBand);

    this.scene.add(portal);
  }

  private buildMuseumBench(
    woodMat: THREE.Material,
    bronzeMat: THREE.Material,
    shadowMat: THREE.Material
  ): THREE.Group {
    const bench = new THREE.Group();

    const seatGeo = new THREE.BoxGeometry(1.15, 0.08, 2.6);
    const legGeo = new THREE.BoxGeometry(0.08, 0.42, 0.08);
    const railGeo = new THREE.BoxGeometry(0.88, 0.05, 2.1);
    const shadowGeo = new THREE.PlaneGeometry(1.85, 3.2);
    this.disposableGeometries.push(seatGeo, legGeo, railGeo, shadowGeo);

    const seat = new THREE.Mesh(seatGeo, woodMat);
    seat.position.set(0, 0.46, 0);
    seat.castShadow = !this.isSoftwareGl;
    seat.receiveShadow = !this.isSoftwareGl;
    bench.add(seat);

    const rail = new THREE.Mesh(railGeo, bronzeMat);
    rail.position.set(0, 0.39, 0);
    bench.add(rail);

    [
      [-0.44, -1.02],
      [0.44, -1.02],
      [-0.44, 1.02],
      [0.44, 1.02],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, bronzeMat);
      leg.position.set(lx, 0.21, lz);
      bench.add(leg);
    });

    const contact = new THREE.Mesh(shadowGeo, shadowMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0, 0.02, 0);
    bench.add(contact);

    return bench;
  }

  private buildSculpturePlinth(
    stoneMat: THREE.Material,
    bronzeMat: THREE.Material,
    shadowMat: THREE.Material,
    rotOffset: number
  ): THREE.Group {
    const group = new THREE.Group();

    const pedGeo = new THREE.BoxGeometry(0.78, 1.15, 0.78);
    const trimGeo = new THREE.BoxGeometry(0.84, 0.06, 0.84);
    const vesselPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.11, 0.08),
      new THREE.Vector2(0.24, 0.34),
      new THREE.Vector2(0.21, 0.56),
      new THREE.Vector2(0.09, 0.72),
      new THREE.Vector2(0.13, 0.82),
      new THREE.Vector2(0.09, 0.82),
    ];
    const vesselGeo = new THREE.LatheGeometry(vesselPts, 28);
    const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
    this.disposableGeometries.push(pedGeo, trimGeo, vesselGeo, shadowGeo);

    const ped = new THREE.Mesh(pedGeo, stoneMat);
    ped.position.set(0, 0.575, 0);
    ped.castShadow = !this.isSoftwareGl;
    ped.receiveShadow = !this.isSoftwareGl;
    group.add(ped);

    const cap = new THREE.Mesh(trimGeo, bronzeMat);
    cap.position.set(0, 1.18, 0);
    group.add(cap);

    const vessel = new THREE.Mesh(vesselGeo, bronzeMat);
    vessel.position.set(0, 1.21, 0);
    vessel.rotation.y = rotOffset;
    vessel.castShadow = !this.isSoftwareGl;
    group.add(vessel);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.02, 0);
    group.add(shadow);

    return group;
  }

  private disposeEntryGroup(entry: ArtworkSceneEntry) {
    this.scene.remove(entry.group);
    entry.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry.dispose();
        const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        if (mat && typeof mat.dispose === 'function' && !this.sharedArtworkMaterials.has(mat)) {
          if ('map' in mat && mat.map && mat.map !== this.contactShadowTex) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    });
  }

  public rebuildArtworks(artworks: ArtworkSpec[]) {
    this.textureQueue = [];
    this.artworkEntries.forEach((entry) => this.disposeEntryGroup(entry));
    this.artworkEntries = [];
    this.hitMeshes = [];
    this.focusedArtworkId = null;
    this.hoveredArtworkId = null;

    this.artworks = artworks;
    this.buildArtworks(artworks);
    this.emitHudState(true);
  }

  public replaceRoomArtworks(roomIndex: number, nextSpecs: ArtworkSpec[]) {
    const removedSet = new Set<ArtworkSceneEntry>();
    this.artworkEntries = this.artworkEntries.filter((entry) => {
      if (entry.spec.roomIndex === roomIndex) {
        removedSet.add(entry);
        this.disposeEntryGroup(entry);
        return false;
      }
      return true;
    });

    if (removedSet.size > 0) {
      this.textureQueue = this.textureQueue.filter((q) => !removedSet.has(q.entry));
      this.hitMeshes = this.artworkEntries.map((e) => e.hitMesh);
      if (
        this.focusedArtworkId &&
        Array.from(removedSet).some((e) => e.spec.id === this.focusedArtworkId)
      ) {
        this.focusedArtworkId = null;
      }
    }

    this.artworks = [
      ...this.artworks.filter((a) => a.roomIndex !== roomIndex),
      ...nextSpecs,
    ];
    this.buildArtworks(nextSpecs);
    this.emitHudState(true);
  }

  private buildArtworks(artworks: ArtworkSpec[]) {
    const outerFrameMat = new THREE.MeshStandardMaterial({
      color: 0x261d17,
      roughness: 0.38,
      metalness: 0.14,
    });
    const brassFilletMat = new THREE.MeshStandardMaterial({
      color: 0xb6955b,
      roughness: 0.25,
      metalness: 0.85,
    });
    const matboardMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe4,
      roughness: 0.92,
      metalness: 0.0,
    });
    const trackFixtureMat = new THREE.MeshStandardMaterial({
      color: 0x1e1c1a,
      roughness: 0.35,
      metalness: 0.72,
    });
    this.sharedArtworkMaterials.add(outerFrameMat);
    this.sharedArtworkMaterials.add(brassFilletMat);
    this.sharedArtworkMaterials.add(matboardMat);
    this.sharedArtworkMaterials.add(trackFixtureMat);
    this.disposableMaterials.push(
      outerFrameMat,
      brassFilletMat,
      matboardMat,
      trackFixtureMat
    );

    artworks.forEach((art) => {
      const group = new THREE.Group();
      group.position.set(art.position[0], art.position[1], art.position[2]);
      group.rotation.y = art.rotationY;

      const fw = art.frameWidth;
      const fh = art.frameHeight;
      const barThick = 0.085;
      const frameDepth = 0.095;

      // 1. Mitered 4-Bar Carved Outer Frame
      const topBottomGeo = new THREE.BoxGeometry(fw + barThick * 2, barThick, frameDepth);
      const sideBarGeo = new THREE.BoxGeometry(barThick, fh, frameDepth);
      this.disposableGeometries.push(topBottomGeo, sideBarGeo);

      const topBar = new THREE.Mesh(topBottomGeo, outerFrameMat);
      topBar.position.set(0, fh / 2 + barThick / 2, frameDepth / 2);
      topBar.castShadow = !this.isSoftwareGl;
      group.add(topBar);

      const bottomBar = new THREE.Mesh(topBottomGeo, outerFrameMat);
      bottomBar.position.set(0, -fh / 2 - barThick / 2, frameDepth / 2);
      group.add(bottomBar);

      const leftBar = new THREE.Mesh(sideBarGeo, outerFrameMat);
      leftBar.position.set(-fw / 2 - barThick / 2, 0, frameDepth / 2);
      group.add(leftBar);

      const rightBar = new THREE.Mesh(sideBarGeo, outerFrameMat);
      rightBar.position.set(fw / 2 + barThick / 2, 0, frameDepth / 2);
      group.add(rightBar);

      // 2. Inner Brass Fillet Rim
      const filletTopGeo = new THREE.BoxGeometry(fw, 0.02, 0.05);
      const filletSideGeo = new THREE.BoxGeometry(0.02, fh, 0.05);
      this.disposableGeometries.push(filletTopGeo, filletSideGeo);

      const fTop = new THREE.Mesh(filletTopGeo, brassFilletMat);
      fTop.position.set(0, fh / 2 - 0.01, 0.035);
      const fBot = new THREE.Mesh(filletTopGeo, brassFilletMat);
      fBot.position.set(0, -fh / 2 + 0.01, 0.035);
      const fLeft = new THREE.Mesh(filletSideGeo, brassFilletMat);
      fLeft.position.set(-fw / 2 + 0.01, 0, 0.035);
      const fRight = new THREE.Mesh(filletSideGeo, brassFilletMat);
      fRight.position.set(fw / 2 - 0.01, 0, 0.035);
      group.add(fTop, fBot, fLeft, fRight);

      // 3. Archival Linen Matboard Backing
      const matGeo = new THREE.PlaneGeometry(fw - 0.02, fh - 0.02);
      const matMesh = new THREE.Mesh(matGeo, matboardMat);
      matMesh.position.set(0, 0, 0.022);
      group.add(matMesh);
      this.disposableGeometries.push(matGeo);

      // 4. Primed linen ground for WordPress works (or programmatic portrait in generative mode)
      const hasWpImage = Boolean(art.galleryUrl || art.thumbUrl);
      const cw = hasWpImage
        ? 128
        : art.aspect === 'landscape'
        ? 640
        : art.aspect === 'square'
        ? 512
        : 480;
      const ch = hasWpImage
        ? 128
        : art.aspect === 'landscape'
        ? 464
        : art.aspect === 'square'
        ? 512
        : 600;
      const paintCanvas = document.createElement('canvas');
      if (hasWpImage) {
        paintCanvas.width = cw;
        paintCanvas.height = ch;
        const pctx = paintCanvas.getContext('2d');
        if (pctx) {
          pctx.fillStyle = '#EAE3D6';
          pctx.fillRect(0, 0, cw, ch);
          pctx.strokeStyle = 'rgba(130, 114, 92, 0.14)';
          pctx.lineWidth = 1;
          for (let i = 0; i < cw; i += 4) {
            pctx.beginPath();
            pctx.moveTo(i, 0);
            pctx.lineTo(i, ch);
            pctx.moveTo(0, i);
            pctx.lineTo(cw, i);
            pctx.stroke();
          }
        }
      } else {
        renderProceduralArtwork(art, paintCanvas, cw, ch);
      }

      const artTex = new THREE.CanvasTexture(paintCanvas);
      artTex.colorSpace = THREE.SRGBColorSpace;
      artTex.anisotropy = this.maxAnisotropy;

      const artW = fw - 0.24;
      const artH = fh - 0.24;
      const artGeo = new THREE.PlaneGeometry(artW, artH);
      const artMat = new THREE.MeshStandardMaterial({
        map: artTex,
        roughness: art.medium === 'acrylic' ? 0.45 : 0.76,
        metalness: 0.01,
        envMapIntensity: 0.16,
      });
      const artMesh = new THREE.Mesh(artGeo, artMat);
      artMesh.position.set(0, 0, 0.036);
      group.add(artMesh);
      this.disposableGeometries.push(artGeo);
      this.disposableMaterials.push(artMat);

      // 5. Engraved Bronze Museum Plaque next to/below frame
      const plaqueTex = createPlaqueTexture(art, this.maxAnisotropy);
      this.disposableTextures.push(plaqueTex);
      const plaqueGeo = new THREE.BoxGeometry(0.46, 0.17, 0.025);
      const plaqueMat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.32,
        metalness: 0.55,
      });
      const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaqueMesh.position.set(fw / 2 + 0.36, -fh / 2 + 0.26, 0.015);
      group.add(plaqueMesh);
      this.disposableGeometries.push(plaqueGeo);
      this.disposableMaterials.push(plaqueMat);

      // 6. Overhead Gallery Track Spotlight Fixture mounted on bronze ceiling rail + warm lens
      const fixtureGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.22, 14);
      const fixture = new THREE.Mesh(fixtureGeo, trackFixtureMat);
      fixture.position.set(0, 2.37, 1.43);
      fixture.rotation.x = Math.PI * 0.29;
      group.add(fixture);

      const lensGeo = new THREE.CircleGeometry(0.062, 14);
      const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(0, 2.29, 1.34);
      lens.rotation.x = Math.PI * 0.79;
      group.add(lens);
      this.disposableGeometries.push(fixtureGeo, lensGeo);
      this.disposableMaterials.push(lensMat);

      // Subtle warm wall-wash glow halo behind framed painting
      const haloGeo = new THREE.PlaneGeometry(fw + 1.35, fh + 1.45);
      const haloMat = new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        color: 0xffecc9,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, 0.14, 0.008);
      group.add(halo);
      this.disposableGeometries.push(haloGeo);
      this.disposableMaterials.push(haloMat);

      // 7. Invisible Raycast Hit Proxy on Layer 1
      const hitGeo = new THREE.BoxGeometry(fw + 0.35, fh + 0.35, 0.25);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(0, 0, 0.06);
      hitMesh.layers.set(1);
      hitMesh.userData.artworkId = art.id;
      group.add(hitMesh);
      this.disposableGeometries.push(hitGeo);
      this.disposableMaterials.push(hitMat);
      this.hitMeshes.push(hitMesh);

      this.scene.add(group);

      // Compute ideal front-facing inspection pose in world space
      const localNormal = new THREE.Vector3(0, 0, 1).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        art.rotationY
      );
      const inspectDistance = art.aspect === 'landscape' ? 2.95 : 2.55;
      const viewPosition = new THREE.Vector3(
        art.position[0],
        art.position[1] - 0.08,
        art.position[2]
      ).addScaledVector(localNormal, inspectDistance);
      const lookAtPosition = new THREE.Vector3(
        art.position[0],
        art.position[1],
        art.position[2]
      );

      const entry: ArtworkSceneEntry = {
        spec: art,
        group,
        canvasMesh: artMesh,
        hitMesh,
        texture: artTex,
        highResUpgraded: false,
        highResLoaded: false,
        viewPosition,
        lookAtPosition,
        revealProgress: 1,
      };
      this.artworkEntries.push(entry);

      // Enqueue fluid distance-prioritized lazy load of WordPress image
      const gallerySrc = art.galleryUrl || art.thumbUrl;
      if (gallerySrc) {
        this.enqueueTextureLoad(entry, gallerySrc, false);
      }
    });
    this.pumpTextureQueue();
  }

  private applyImageToEntry(
    entry: ArtworkSceneEntry,
    img: HTMLImageElement,
    isHighRes: boolean
  ) {
    if (this.destroyed || !this.artworkEntries.includes(entry)) return;
    if (entry.highResLoaded && !isHighRes) return;
    if (isHighRes) entry.highResLoaded = true;

    const loadedTex = new THREE.Texture(img);
    loadedTex.colorSpace = THREE.SRGBColorSpace;
    loadedTex.anisotropy = this.maxAnisotropy;
    loadedTex.needsUpdate = true;

    const prev = entry.texture;
    entry.canvasMesh.material.map = loadedTex;
    entry.canvasMesh.material.color.setHex(0xe5ddd0);
    entry.canvasMesh.material.needsUpdate = true;
    entry.texture = loadedTex;
    entry.revealProgress = 0;
    prev.dispose();
  }

  private enqueueTextureLoad(
    entry: ArtworkSceneEntry,
    url: string,
    isHighRes: boolean
  ) {
    const cached = this.decodedImageCache.get(url);
    if (cached) {
      this.applyImageToEntry(entry, cached, isHighRes);
      return;
    }
    const alreadyQueued = this.textureQueue.some(
      (q) => q.entry === entry && q.url === url
    );
    if (!alreadyQueued) {
      this.textureQueue.push({ entry, url, isHighRes });
    }
  }

  private pumpTextureQueue() {
    if (this.destroyed) return;
    if (this.textureQueue.length > 1) {
      this.textureQueue.sort((a, b) => {
        const distA = Math.abs(a.entry.spec.position[2] - this.currentPos.z);
        const distB = Math.abs(b.entry.spec.position[2] - this.currentPos.z);
        return distA - distB;
      });
    }

    while (
      this.activeTextureLoads < this.maxConcurrentLoads &&
      this.textureQueue.length > 0
    ) {
      const task = this.textureQueue.shift()!;
      if (!this.artworkEntries.includes(task.entry)) continue;

      const cached = this.decodedImageCache.get(task.url);
      if (cached) {
        this.applyImageToEntry(task.entry, cached, task.isHighRes);
        continue;
      }

      this.activeTextureLoads++;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        this.activeTextureLoads = Math.max(0, this.activeTextureLoads - 1);
        if (!this.destroyed) {
          if (this.decodedImageCache.size >= 64) {
            const oldestKey = this.decodedImageCache.keys().next().value;
            if (oldestKey) this.decodedImageCache.delete(oldestKey);
          }
          this.decodedImageCache.set(task.url, img);
          this.applyImageToEntry(task.entry, img, task.isHighRes);
          this.pumpTextureQueue();
        }
      };
      img.onerror = () => {
        this.activeTextureLoads = Math.max(0, this.activeTextureLoads - 1);
        if (!this.destroyed) this.pumpTextureQueue();
      };
      img.src = task.url;
    }
  }

  private upgradeArtworkTextureToHighRes(entry: ArtworkSceneEntry) {
    if (entry.highResUpgraded) return;
    entry.highResUpgraded = true;

    const art = entry.spec;
    if (art.fullUrl) {
      this.enqueueTextureLoad(entry, art.fullUrl, true);
      this.pumpTextureQueue();
      return;
    }

    const cw = art.aspect === 'landscape' ? 1920 : art.aspect === 'square' ? 1536 : 1440;
    const ch = art.aspect === 'landscape' ? 1396 : art.aspect === 'square' ? 1536 : 1800;

    const hiCanvas = document.createElement('canvas');
    renderProceduralArtwork(art, hiCanvas, cw, ch);

    const hiTex = new THREE.CanvasTexture(hiCanvas);
    hiTex.colorSpace = THREE.SRGBColorSpace;
    hiTex.anisotropy = this.maxAnisotropy;

    const oldTex = entry.texture;
    entry.canvasMesh.material.map = hiTex;
    entry.canvasMesh.material.needsUpdate = true;
    entry.texture = hiTex;
    oldTex.dispose();
  }

  // Public Controls API
  public setWalkthroughMode(active: boolean) {
    if (active) {
      this.mode = 'walkthrough';
      this.focusedArtworkId = null;
      this.targetFov = this.baseFov;
    } else {
      this.mode = 'manual';
    }
    this.emitHudState(true);
  }

  public panBy(deltaYaw: number, deltaPitch: number) {
    if (this.mode === 'walkthrough') {
      this.mode = 'manual';
    }
    this.targetYaw += deltaYaw;
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch + deltaPitch,
      -0.62,
      0.62
    );
    this.emitHudState(true);
  }

  public dolly(forwardDelta: number) {
    if (this.mode === 'walkthrough') {
      this.mode = 'manual';
    }
    _vec3A.set(0, 0, -1).applyAxisAngle(_vec3B.set(0, 1, 0), this.targetYaw);
    this.targetPos.addScaledVector(_vec3A, forwardDelta);
    this.clampPositionInsideMuseum(this.targetPos);
    this.emitHudState(true);
  }

  public setZoomMultiplier(multiplier: number) {
    const clamped = THREE.MathUtils.clamp(multiplier, 1.0, 3.8);
    this.targetFov = this.baseFov / clamped;
    this.emitHudState(true);
  }

  public adjustZoom(delta: number) {
    const currentZoom = this.baseFov / this.targetFov;
    this.setZoomMultiplier(currentZoom + delta);
  }

  public jumpToRoom(roomIndex: number) {
    const room = ROOM_SPECS[roomIndex];
    if (!room) return;
    this.mode = 'manual';
    this.focusedArtworkId = null;
    this.targetPos.set(0, 1.88, room.zCenter + 4.8);
    this.targetYaw = 0.25;
    this.targetPitch = 0.03;
    this.targetFov = this.baseFov;
    this.emitHudState(true);
  }

  public focusArtwork(artworkId: string) {
    const entry = this.artworkEntries.find((e) => e.spec.id === artworkId);
    if (!entry) return;

    this.upgradeArtworkTextureToHighRes(entry);
    this.mode = 'inspecting';
    this.focusedArtworkId = artworkId;
    this.targetPos.copy(entry.viewPosition);

    _vec3A.subVectors(entry.lookAtPosition, entry.viewPosition).normalize();
    const desiredYaw = Math.atan2(-_vec3A.x, -_vec3A.z);
    const desiredPitch = Math.asin(THREE.MathUtils.clamp(_vec3A.y, -0.9, 0.9));

    // Unwrap yaw for shortest angular travel
    let diff = desiredYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    this.targetYaw = this.currentYaw + diff;
    this.targetPitch = desiredPitch;
    this.targetFov = 42;
    this.emitHudState(true);
    this.callbacks.onArtworkSelect(entry.spec);
  }

  private clampPositionInsideMuseum(pos: THREE.Vector3) {
    pos.x = THREE.MathUtils.clamp(pos.x, -4.6, 4.6);
    pos.y = THREE.MathUtils.clamp(pos.y, 1.35, 3.2);
    pos.z = THREE.MathUtils.clamp(pos.z, -68.5, 6.2);
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        if (Math.abs(dx) + Math.abs(dy) > 3) {
          this.dragMoved = true;
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;

        if (this.mode === 'walkthrough') {
          this.mode = 'manual';
        }
        const sensitivity = 0.0032 * (this.targetFov / this.baseFov);
        this.targetYaw += dx * sensitivity;
        this.targetPitch = THREE.MathUtils.clamp(
          this.targetPitch + dy * sensitivity,
          -0.65,
          0.65
        );
        return;
      }

      // Throttled hover raycast on Layer 1
      const now = performance.now();
      if (now - this.lastRaycastAt < 60) return;
      this.lastRaycastAt = now;

      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);

      const nextHover =
        hits.length > 0 ? (hits[0].object.userData.artworkId as string) : null;
      if (nextHover !== this.hoveredArtworkId) {
        this.hoveredArtworkId = nextHover;
        dom.style.cursor = nextHover ? 'pointer' : 'grab';
        this.emitHudState(true);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }
      if (!this.dragMoved) {
        const rect = dom.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(_pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
        if (hits.length > 0) {
          const artId = hits[0].object.userData.artworkId as string;
          this.focusArtwork(artId);
        }
      }
      this.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      // Only intercept wheel zoom when Ctrl/Meta held OR when actively inspecting/hovered over canvas
      // so normal vertical page scroll works smoothly unless zooming inside an inspected view!
      if (this.mode === 'inspecting' || e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const zoomStep = e.deltaY < 0 ? 0.28 : -0.28;
        this.adjustZoom(zoomStep);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      this.keysPressed.add(e.code);
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        this.adjustZoom(0.35);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        this.adjustZoom(-0.35);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysPressed.delete(e.code);
    };

    const onResize = () => {
      if (this.destroyed) return;
      const w = Math.max(this.container.clientWidth, 320);
      const h = Math.max(this.container.clientHeight, 320);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebglError?.();
    };

    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    // Store cleanup handle
    this.cleanupListeners = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }

  private cleanupListeners: () => void = () => {};

  private computeNearestRoomIndex(z: number): number {
    let bestIdx = 0;
    let bestDist = Infinity;
    ROOM_SPECS.forEach((r, i) => {
      const d = Math.abs(z - r.zCenter);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    return bestIdx;
  }

  private emitHudState(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudEmitAt < 180) return;
    this.lastHudEmitAt = now;

    const nextRoom = this.computeNearestRoomIndex(this.currentPos.z);
    if (nextRoom !== this.lastNotifiedRoomIndex) {
      const prevRoom = this.lastNotifiedRoomIndex;
      this.lastNotifiedRoomIndex = nextRoom;
      this.callbacks.onRoomTransition?.(nextRoom, prevRoom);
    }

    this.callbacks.onHudUpdate({
      mode: this.mode,
      currentRoomIndex: nextRoom,
      zoomFactor: Number((this.baseFov / this.currentFov).toFixed(2)),
      focusedArtworkId: this.focusedArtworkId,
      hoveredArtworkId: this.hoveredArtworkId,
      walkProgress: this.walkProgress,
    });
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.destroyed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.1);
      this.lastTime = now;

      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private updateCamera(dt: number) {
    // 1. Handle WASD / Arrow keyboard panning & walking
    const moveSpeed = 4.2 * dt;
    const panSpeed = 1.15 * dt;
    let manualInput = false;

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
      _vec3A.set(0, 0, -1).applyAxisAngle(_vec3B.set(0, 1, 0), this.targetYaw);
      this.targetPos.addScaledVector(_vec3A, moveSpeed);
      manualInput = true;
    }
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
      _vec3A.set(0, 0, 1).applyAxisAngle(_vec3B.set(0, 1, 0), this.targetYaw);
      this.targetPos.addScaledVector(_vec3A, moveSpeed);
      manualInput = true;
    }
    if (this.keysPressed.has('KeyA')) {
      _vec3A.set(-1, 0, 0).applyAxisAngle(_vec3B.set(0, 1, 0), this.targetYaw);
      this.targetPos.addScaledVector(_vec3A, moveSpeed);
      manualInput = true;
    }
    if (this.keysPressed.has('KeyD')) {
      _vec3A.set(1, 0, 0).applyAxisAngle(_vec3B.set(0, 1, 0), this.targetYaw);
      this.targetPos.addScaledVector(_vec3A, moveSpeed);
      manualInput = true;
    }
    if (this.keysPressed.has('ArrowLeft')) {
      this.targetYaw += panSpeed;
      manualInput = true;
    }
    if (this.keysPressed.has('ArrowRight')) {
      this.targetYaw -= panSpeed;
      manualInput = true;
    }

    if (manualInput) {
      this.mode = 'manual';
      this.clampPositionInsideMuseum(this.targetPos);
    }

    this.elapsedTime += dt;

    // 2. Human-Like Museum Stroll along Catmull-Rom Spline
    if (this.mode === 'walkthrough') {
      // Find closest painting ahead/beside visitor to naturally linger & turn gaze
      let nearestArt: ArtworkSceneEntry | null = null;
      let nearestDist = 7.2;
      for (const entry of this.artworkEntries) {
        const dz = entry.spec.position[2] - this.currentPos.z;
        // Favor artworks slightly ahead or directly beside the visitor in walk direction
        const directionalDist =
          this.walkDirection > 0
            ? dz < 1.2 && dz > -7.2
              ? Math.abs(dz)
              : 99
            : dz > -1.2 && dz < 7.2
            ? Math.abs(dz)
            : 99;
        if (directionalDist < nearestDist) {
          nearestDist = directionalDist;
          nearestArt = entry;
        }
      }

      const proximityWeight = nearestArt
        ? THREE.MathUtils.smoothstep(7.2 - nearestDist, 0, 5.4)
        : 0;
      const desiredSpeedFactor = 1.0 - proximityWeight * 0.62;
      this.currentSpeedFactor = THREE.MathUtils.damp(
        this.currentSpeedFactor,
        desiredSpeedFactor,
        2.4,
        dt
      );

      this.walkProgress += this.walkDirection * dt * 0.0155 * this.currentSpeedFactor;
      if (this.walkProgress >= 0.995) {
        this.walkProgress = 0.995;
        this.walkDirection = -1;
      } else if (this.walkProgress <= 0.005) {
        this.walkProgress = 0.005;
        this.walkDirection = 1;
      }

      this.walkCurve.getPointAt(this.walkProgress, this.targetPos);
      const lookAheadT = THREE.MathUtils.clamp(
        this.walkProgress + this.walkDirection * 0.065,
        0,
        1
      );
      this.walkCurve.getPointAt(lookAheadT, _lookTarget);
      _lookTarget.y = 2.02;

      if (nearestArt) {
        this.upgradeArtworkTextureToHighRes(nearestArt);
        _lookTarget.lerp(nearestArt.lookAtPosition, proximityWeight * 0.66);
      }

      _vec3A.subVectors(_lookTarget, this.targetPos).normalize();
      const desiredYaw = Math.atan2(-_vec3A.x, -_vec3A.z);
      const desiredPitch = Math.asin(THREE.MathUtils.clamp(_vec3A.y, -0.45, 0.45));

      let yawDiff = desiredYaw - this.targetYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.targetYaw += yawDiff;
      this.targetPitch = desiredPitch;

      // Advance organic human step cadence proportionally to actual walking speed
      this.stepPhase += dt * 4.9 * this.currentSpeedFactor;
    }

    // 3. Smooth frame-rate independent exponential damping
    const lambdaPos = this.mode === 'walkthrough' ? 2.4 : 5.5;
    const lambdaRot = this.mode === 'walkthrough' ? 1.85 : 7.0;

    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this.targetPos.x, lambdaPos, dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this.targetPos.y, lambdaPos, dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this.targetPos.z, lambdaPos, dt);

    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.targetYaw, lambdaRot, dt);
    this.currentPitch = THREE.MathUtils.damp(this.currentPitch, this.targetPitch, lambdaRot, dt);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, this.targetFov, 7.5, dt);

    // Organic human footstep cadence + lateral weight shift + quiet standing breath
    const gaitAmp = this.mode === 'walkthrough' ? this.currentSpeedFactor : 0;
    const stepBob = Math.sin(this.stepPhase * 2) * 0.017 * gaitAmp;
    const breathBob = Math.sin(this.elapsedTime * 1.35) * 0.004;
    const lateralSway = Math.cos(this.stepPhase) * 0.014 * gaitAmp;
    const targetRoll = Math.sin(this.stepPhase) * 0.0045 * gaitAmp;
    this.currentRoll = THREE.MathUtils.damp(this.currentRoll, targetRoll, 5.0, dt);

    _vec3A.set(1, 0, 0).applyAxisAngle(_vec3B.set(0, 1, 0), this.currentYaw);

    this.camera.position.set(
      this.currentPos.x + _vec3A.x * lateralSway,
      this.currentPos.y + stepBob + breathBob,
      this.currentPos.z + _vec3A.z * lateralSway
    );
    this.camera.rotation.set(this.currentPitch, this.currentYaw, this.currentRoll, 'YXZ');

    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Keep directional skylight shadows centered around visitor's current room zone
    if (this.keyLight) {
      const zCenter = this.currentPos.z;
      this.keyLight.position.set(5, 14, zCenter + 6);
      this.keyLight.target.position.set(0, 0, zCenter - 2);
      this.keyLight.target.updateMatrixWorld();
    }

    // Track closest artworks with overhead museum SpotLights aligned to bronze ceiling rails
    if (this.artworkEntries.length > 0 && this.gallerySpotLights.length > 0) {
      const sorted = [...this.artworkEntries].sort(
        (a, b) =>
          Math.abs(a.spec.position[2] - this.currentPos.z) -
          Math.abs(b.spec.position[2] - this.currentPos.z)
      );
      for (let i = 0; i < this.gallerySpotLights.length; i++) {
        const entry = sorted[i % sorted.length];
        const rig = this.gallerySpotLights[i];
        _vec3B
          .set(0, 2.37, 1.43)
          .applyAxisAngle(_vec3A.set(0, 1, 0), entry.spec.rotationY);
        rig.lightPos.set(
          entry.spec.position[0] + _vec3B.x,
          entry.spec.position[1] + _vec3B.y,
          entry.spec.position[2] + _vec3B.z
        );
        rig.targetPos.copy(entry.lookAtPosition);
        rig.light.position.lerp(rig.lightPos, Math.min(1, dt * 5));
        rig.light.target.position.lerp(rig.targetPos, Math.min(1, dt * 5));
      }
    }

    // Smooth canvas reveal easing after fluid lazy-load finishes
    for (const entry of this.artworkEntries) {
      if (entry.revealProgress < 1) {
        entry.revealProgress = Math.min(1, entry.revealProgress + dt * 2.8);
        const c = 0.88 + 0.12 * entry.revealProgress;
        entry.canvasMesh.material.color.setRGB(c, c * 0.99, c * 0.97);
      }
    }

    this.emitHudState(false);
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();

    this.artworkEntries.forEach((e) => e.texture.dispose());
    this.disposableTextures.forEach((t) => t.dispose());
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
