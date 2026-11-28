import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildCityBuilding,
  buildCoinMesh,
  buildHospitalLandmark,
  buildObstacleMesh,
  buildPineTree,
  buildPlayerRig,
  buildPowerUpMesh,
  buildStreetLamp,
  buildTempleArch,
  buildTorchPillar,
  buildVehicleMesh,
  ObstacleKind,
  PlayerVisualRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CharacterId,
  GamePhase,
  HudSnapshot,
  OutfitId,
  PetId,
  PowerUpType,
  RouteMode,
  RunStats,
  SkateboardId,
  VEHICLES,
  VehicleId,
  WeatherType,
} from './types';

const LANE_X = [-3.2, 0, 3.2] as const;
const CHUNK_LEN = 24;
const CHUNK_COUNT = 12;
const SKYBRIDGE_Y = 6.4;
const ICETUNNEL_Y = -3.2;
const GRAVITY = -38;
const JUMP_VELOCITY = 14.6;
const RAMP_VELOCITY = 19.2;

// Pre-allocated math helpers (Zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _targetFogCol = new THREE.Color();
const _targetTopCol = new THREE.Color();
const _targetMidCol = new THREE.Color();
const _targetHorCol = new THREE.Color();

interface WeatherPreset {
  label: string;
  fogColor: number;
  fogDensity: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  dirIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  snowRatio: number;
  snowSize: number;
  snowOpacity: number;
  windX: number;
  fallSpeed: number;
  windZFactor: number;
}

const WEATHER_ORDER: WeatherType[] = ['light_snow', 'blizzard', 'clear'];

const WEATHER_PRESETS: Record<WeatherType, WeatherPreset> = {
  light_snow: {
    label: 'WEATHER: LIGHT SNOWFALL',
    fogColor: 0x163254,
    fogDensity: 0.0072,
    skyTop: 0x061326,
    skyMid: 0x163861,
    skyHorizon: 0x38bdf8,
    dirIntensity: 1.75,
    hemiIntensity: 0.9,
    rimIntensity: 0.8,
    snowRatio: 0.55,
    snowSize: 0.36,
    snowOpacity: 0.8,
    windX: 0.6,
    fallSpeed: 3.6,
    windZFactor: 0.65,
  },
  blizzard: {
    label: 'WEATHER: BLIZZARD STORM',
    fogColor: 0x3c5f82,
    fogDensity: 0.0138,
    skyTop: 0x16283e,
    skyMid: 0x2d4b6b,
    skyHorizon: 0x89aecf,
    dirIntensity: 1.05,
    hemiIntensity: 1.15,
    rimIntensity: 1.15,
    snowRatio: 1.0,
    snowSize: 0.54,
    snowOpacity: 0.95,
    windX: -14.5,
    fallSpeed: 7.4,
    windZFactor: 1.05,
  },
  clear: {
    label: 'WEATHER: CLEAR ALPINE NIGHT',
    fogColor: 0x0e2240,
    fogDensity: 0.0038,
    skyTop: 0x030a18,
    skyMid: 0x0e2547,
    skyHorizon: 0x22d3ee,
    dirIntensity: 1.98,
    hemiIntensity: 0.95,
    rimIntensity: 0.9,
    snowRatio: 0.06,
    snowSize: 0.22,
    snowOpacity: 0.28,
    windX: 0.15,
    fallSpeed: 1.6,
    windZFactor: 0.3,
  },
};

interface ObstacleEntity {
  kind: ObstacleKind;
  lane: number;
  localZ: number;
  baseY: number;
  width: number;
  height: number;
  depth: number;
  mesh: THREE.Group;
  hit: boolean;
  smashed: boolean;
  smashVy: number;
  smashVx: number;
  smashRot: number;
}

interface CoinEntity {
  lane: number;
  localZ: number;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
  magnetized: boolean;
  worldX: number;
  worldY: number;
  worldZ: number;
}

interface PowerUpEntity {
  type: PowerUpType;
  lane: number;
  localZ: number;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface Chunk {
  z: number; // world Z center of chunk
  group: THREE.Group;
  dynamicGroup: THREE.Group;
  skyDeck: THREE.Group;
  tunnelShell: THREE.Group;
  rightBuilding: THREE.Group;
  hospitalLandmark: THREE.Group;
  hasHospital: boolean;
  hospitalAwarded: boolean;
  obstacles: ObstacleEntity[];
  coins: CoinEntity[];
  powerUps: PowerUpEntity[];
  routeMode: RouteMode;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (finalStats: RunStats) => void;
  onPhaseChange?: (phase: GamePhase) => void;
}

export class SnowCityEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound: SoundEngine;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private sceneFog!: THREE.FogExp2;

  private playerRig!: PlayerVisualRig;
  private titlePreviewVehicle: THREE.Group | null = null;

  private chunks: Chunk[] = [];
  private snowPoints!: THREE.Points;
  private snowMat!: THREE.PointsMaterial;
  private snowPositions!: Float32Array;
  private maxSnowCount = 0;

  private weatherIndex = 0;
  private currentWeather: WeatherType = 'light_snow';

  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  // Game state
  private phase: GamePhase = 'title';
  private charId: CharacterId = 'kai';
  private boardId: SkateboardId = 'frostbite';
  private vehicleId: VehicleId = 'snowmobile';
  private outfitId: OutfitId = 'parka';
  private petId: PetId = 'wolf';
  private highScore = 0;

  // Player physics
  private targetLane = 1;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private grounded = true;
  private sliding = false;
  private slideTimer = 0;
  private grinding = false;
  private trickSpin = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private invulnTimer = 0;

  // Route & Progression
  private routeMode: RouteMode = 'main';
  private shortcutChunksLeft = 0;
  private chunksUntilShortcut = 5;
  private chunksUntilHospital = 10;
  private nextShortcutType: 'skybridge' | 'icetunnel' = 'skybridge';
  private baseSpeed = 24;
  private currentSpeed = 24;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private coinCombo = 0;
  private coinComboTimer = 0;
  private multiplier = 1;
  private shortcutsTaken = 0;
  private vehiclesUsed = 0;
  private obstaclesSmashed = 0;
  private tricksLanded = 0;
  private powerUpsPicked = 0;
  private medkitsDelivered = 0;
  private vehicleDriveSeconds = 0;
  private isNewBest = false;

  // Powerups & Vehicle
  private turboCharge = 100;
  private inVehicle = false;
  private vehicleTimer = 0;
  private shieldActive = false;
  private magnetTimer = 0;
  private jetpackTimer = 0;

  // Banner & Feel
  private bannerText: string | null = null;
  private bannerColor: 'cyan' | 'gold' | 'violet' = 'cyan';
  private bannerTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private elapsedTime = 0;
  private hudSyncTimer = 0;
  private sprayTimer = 0;

  // Loop & Input
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchSwiped = false;
  private lastTapTime = 0;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
    initialLoadout: {
      charId: CharacterId;
      boardId: SkateboardId;
      vehicleId: VehicleId;
      outfitId: OutfitId;
      petId: PetId;
      highScore: number;
    },
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.charId = initialLoadout.charId;
    this.boardId = initialLoadout.boardId;
    this.vehicleId = initialLoadout.vehicleId;
    this.outfitId = initialLoadout.outfitId;
    this.petId = initialLoadout.petId;
    this.highScore = initialLoadout.highScore;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.initScene();
    this.buildSkyAndHorizon();
    this.buildChunks();
    this.buildSnowfall();
    this.buildParticlePool();
    this.rebuildPlayer();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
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

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f2542);
    this.sceneFog = new THREE.FogExp2(0x163254, 0.0072);
    this.scene.fog = this.sceneFog;

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 340);
    this.camera.position.set(0, 5.2, 9.2);

    // Studio Environment Reflection (mandatory per Three.js skill)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Balanced 3-Point Warm/Cool Winter Lighting
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    this.hemiLight.position.set(0, 50, 0);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
    this.dirLight.position.set(18, 28, 16);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -24;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    this.rimLight.position.set(-14, 12, -22);
    this.scene.add(this.rimLight);
  }

  private buildSkyAndHorizon(): void {
    // Atmospheric twilight-alpine sky dome
    const skyGeo = new THREE.SphereGeometry(240, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x061326) },
        midColor: { value: new THREE.Color(0x163861) },
        horizonColor: { value: new THREE.Color(0x38bdf8) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.28, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(sky);

    // Continuous Snowy Horizon Ground Skirt (prevents any void around the city)
    const groundGeo = new THREE.PlaneGeometry(360, 420);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.set(0, -0.18, -90);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant Snow-Capped Alpine Mountain Ring (Open-World Horizon)
    const mountainCount = 34;
    const peakGeo = new THREE.ConeGeometry(22, 46, 6);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.88,
      flatShading: true,
    });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, mountainCount);
    const snowCapGeo = new THREE.ConeGeometry(12.2, 22, 6);
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.85,
      flatShading: true,
    });
    const snowCaps = new THREE.InstancedMesh(snowCapGeo, snowCapMat, mountainCount);

    for (let i = 0; i < mountainCount; i++) {
      const angle = (i / mountainCount) * Math.PI * 2;
      const radius = 145 + (i % 3) * 24;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius - 40;
      const s = 0.85 + (i % 4) * 0.25;
      _vec3.set(x, 19 * s, z);
      _euler.set(0, angle, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s * 1.3, s, s * 1.3);
      _mat4.compose(_vec3, _quat, _scale);
      peaks.setMatrixAt(i, _mat4);

      _vec3.set(x, 31 * s, z);
      _scale.set(s * 1.25, s * 1.05, s * 1.25);
      _mat4.compose(_vec3, _quat, _scale);
      snowCaps.setMatrixAt(i, _mat4);
    }
    peaks.instanceMatrix.needsUpdate = true;
    snowCaps.instanceMatrix.needsUpdate = true;
    peaks.computeBoundingSphere();
    snowCaps.computeBoundingSphere();
    this.scene.add(peaks);
    this.scene.add(snowCaps);
  }

  private buildChunks(): void {
    const roadGeo = new THREE.PlaneGeometry(11.4, CHUNK_LEN);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowRoad,
      roughness: 0.34,
      metalness: 0.18,
    });

    const sidewalkGeo = new THREE.BoxGeometry(8.5, 0.36, CHUNK_LEN);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkSnow,
      roughness: 0.82,
      metalness: 0.04,
    });

    const skyFloorGeo = new THREE.BoxGeometry(10.8, 0.4, CHUNK_LEN);
    const skyFloorMat = new THREE.MeshStandardMaterial({
      map: this.textures.skybridgeDeck,
      roughness: 0.25,
      metalness: 0.55,
    });
    const skyRailMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
    });

    const tunFloorGeo = new THREE.BoxGeometry(10.8, 0.4, CHUNK_LEN);
    const tunFloorMat = new THREE.MeshStandardMaterial({
      map: this.textures.iceTunnelFloor,
      roughness: 0.2,
      metalness: 0.35,
    });
    const tunArchMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const z = 24 - i * CHUNK_LEN;
      const group = new THREE.Group();
      group.position.z = z;

      // Main 3-lane Snow Road
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI * 0.5;
      road.position.y = 0;
      road.receiveShadow = true;
      group.add(road);

      // Left & Right Frosted Sidewalks
      [-9.95, 9.95].forEach((sx) => {
        const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
        sw.position.set(sx, 0.06, 0);
        sw.receiveShadow = true;
        group.add(sw);
      });

      // Snow City Skyline Buildings + Temple Run Torch Pillars / Archways + Hospital Slot
      let rightBuilding!: THREE.Group;
      ([-1, 1] as const).forEach((side) => {
        const bx = side * (16 + ((i * 7) % 5) * 1.4);
        const bw = 7.5 + ((i * 3) % 4) * 1.5;
        const bh = 16 + ((i * 11 + (side > 0 ? 5 : 2)) % 22);
        const bd = 11 + (i % 3) * 2.5;
        const facade = this.textures.facades[(i + (side > 0 ? 1 : 0)) % this.textures.facades.length];
        const accent = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0x38bdf8 : 0xfacc15;
        const bldg = buildCityBuilding(bw, bh, bd, facade, accent);
        bldg.position.set(bx, 0, ((i % 2) - 0.5) * 4);
        group.add(bldg);
        if (side === 1) {
          rightBuilding = bldg;
        }

        // Farther outer alpine pine trees (open-world snowy park fringe)
        const tree = buildPineTree(0.85 + (i % 3) * 0.25);
        tree.position.set(side * 7.8, 0.22, -6 + (i % 2) * 8);
        group.add(tree);

        const lamp = buildStreetLamp();
        lamp.position.set(side * 6.35, 0.22, 0);
        if (side > 0) lamp.rotation.y = Math.PI;
        group.add(lamp);

        // Temple Run Torch Pillars flanking the causeway
        if (i % 2 === 0) {
          const torch = buildTorchPillar(this.textures);
          torch.position.set(side * 6.25, 0.18, -7);
          group.add(torch);
        }
      });

      // Monumental Temple Run Stone Archway spanning the boulevard every 4 chunks
      if (i % 4 === 0) {
        const templeArch = buildTempleArch(this.textures);
        templeArch.position.set(0, 0, 2);
        group.add(templeArch);
      }

      // Snow City Hospital Landmark (toggled periodically on main boulevard)
      const hospitalLandmark = buildHospitalLandmark(this.textures);
      hospitalLandmark.position.set(14.5, 0, 0);
      hospitalLandmark.visible = false;
      group.add(hospitalLandmark);

      // Elevated Skybridge Deck (shown during Skybridge shortcut chunks)
      const skyDeck = new THREE.Group();
      skyDeck.position.y = SKYBRIDGE_Y;
      skyDeck.visible = false;
      const sFloor = new THREE.Mesh(skyFloorGeo, skyFloorMat);
      sFloor.position.y = -0.2;
      sFloor.receiveShadow = true;
      skyDeck.add(sFloor);
      [-5.25, 5.25].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, CHUNK_LEN), skyRailMat);
        rail.position.set(rx, 0.35, 0);
        skyDeck.add(rail);
      });
      group.add(skyDeck);

      // Ice Tunnel Express Deck (shown during Ice Tunnel shortcut chunks)
      const tunnelShell = new THREE.Group();
      tunnelShell.position.y = ICETUNNEL_Y;
      tunnelShell.visible = false;
      const tFloor = new THREE.Mesh(tunFloorGeo, tunFloorMat);
      tFloor.position.y = -0.2;
      tunnelShell.add(tFloor);
      [-8, 0, 8].forEach((az) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.22, 8, 20, Math.PI), tunArchMat);
        arch.position.set(0, 0, az);
        tunnelShell.add(arch);
      });
      group.add(tunnelShell);

      const dynamicGroup = new THREE.Group();
      group.add(dynamicGroup);

      this.scene.add(group);
      this.chunks.push({
        z,
        group,
        dynamicGroup,
        skyDeck,
        tunnelShell,
        rightBuilding,
        hospitalLandmark,
        hasHospital: false,
        hospitalAwarded: false,
        obstacles: [],
        coins: [],
        powerUps: [],
        routeMode: 'main',
      });
    }
  }

  private buildSnowfall(): void {
    this.maxSnowCount = this.isSoftwareGl ? 480 : 1200;
    this.snowPositions = new Float32Array(this.maxSnowCount * 3);
    for (let i = 0; i < this.maxSnowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 52;
      this.snowPositions[i * 3 + 1] = Math.random() * 24;
      this.snowPositions[i * 3 + 2] = -Math.random() * 115 + 16;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    geo.setDrawRange(0, Math.floor(this.maxSnowCount * WEATHER_PRESETS.light_snow.snowRatio));
    this.snowMat = new THREE.PointsMaterial({
      size: WEATHER_PRESETS.light_snow.snowSize,
      map: this.textures.particleGlow,
      transparent: true,
      opacity: WEATHER_PRESETS.light_snow.snowOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.snowPoints = new THREE.Points(geo, this.snowMat);
    this.scene.add(this.snowPoints);
  }

  private buildParticlePool(): void {
    const poolSize = 260;
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, poolSize);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < poolSize; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      _vec3.set(0, -50, 0);
      _scale.set(0.001, 0.001, 0.001);
      _quat.identity();
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    spread = 6,
    upBias = 4,
    size = 1,
  ): void {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.4;
      p.y = y + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = Math.random() * spread * 0.7 + upBias;
      p.vz = (Math.random() - 0.5) * spread + 4;
      p.maxLife = 0.32 + Math.random() * 0.38;
      p.life = p.maxLife;
      p.size = (0.55 + Math.random() * 0.7) * size;
      p.r = _color.r;
      p.g = _color.g;
      p.b = _color.b;
    }
  }

  public setLoadout(
    charId: CharacterId,
    boardId: SkateboardId,
    vehicleId: VehicleId,
    outfitId: OutfitId,
    petId: PetId,
  ): void {
    this.charId = charId;
    this.boardId = boardId;
    this.vehicleId = vehicleId;
    this.outfitId = outfitId;
    this.petId = petId;
    this.rebuildPlayer();
  }

  public setHighScore(hs: number): void {
    this.highScore = hs;
  }

  private rebuildPlayer(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    if (this.titlePreviewVehicle) {
      this.scene.remove(this.titlePreviewVehicle);
      this.titlePreviewVehicle = null;
    }

    this.playerRig = buildPlayerRig(
      this.charId,
      this.boardId,
      this.vehicleId,
      this.outfitId,
      this.petId,
      this.textures,
    );
    this.playerRig.root.position.set(this.playerX, this.playerY, 0);
    this.scene.add(this.playerRig.root);

    // Also showcase equipped vehicle next to player on Title Screen!
    this.titlePreviewVehicle = buildVehicleMesh(this.vehicleId);
    this.titlePreviewVehicle.position.set(3.0, 0, -1.2);
    this.titlePreviewVehicle.rotation.y = -0.35;
    this.titlePreviewVehicle.visible = this.phase === 'title';
    this.scene.add(this.titlePreviewVehicle);

    this.syncVehicleVisuals();
  }

  private syncVehicleVisuals(): void {
    if (!this.playerRig) return;
    this.playerRig.boardGroup.visible = !this.inVehicle;
    this.playerRig.vehicleGroup.visible = this.inVehicle;
    this.playerRig.jetpackGroup.visible = this.jetpackTimer > 0;
    this.playerRig.shieldMesh.visible = this.shieldActive;

    // Position surfer seated/standing cleanly when riding a vehicle vs skateboard
    if (this.inVehicle) {
      this.playerRig.torso.position.y = 0.72;
      this.playerRig.leftLeg.position.y = 0.65;
      this.playerRig.rightLeg.position.y = 0.65;
      this.playerRig.leftArm.rotation.x = -0.75;
      this.playerRig.rightArm.rotation.x = -0.75;
    } else {
      this.playerRig.torso.position.y = 0.78;
      this.playerRig.leftLeg.position.y = 0.78;
      this.playerRig.rightLeg.position.y = 0.78;
    }
  }

  public startRun(): void {
    this.sound.unlock();
    this.sound.startGroove();
    this.phase = 'playing';
    this.callbacks.onPhaseChange?.('playing');

    this.targetLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.grinding = false;
    this.trickSpin = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;

    this.routeMode = 'main';
    this.shortcutChunksLeft = 0;
    this.chunksUntilShortcut = 4;
    this.chunksUntilHospital = 10;
    this.nextShortcutType = 'skybridge';

    this.baseSpeed = 24;
    this.currentSpeed = 24;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.multiplier = 1;
    this.shortcutsTaken = 0;
    this.vehiclesUsed = 0;
    this.obstaclesSmashed = 0;
    this.tricksLanded = 0;
    this.powerUpsPicked = 0;
    this.medkitsDelivered = 0;
    this.vehicleDriveSeconds = 0;
    this.isNewBest = false;

    this.turboCharge = 100;
    this.inVehicle = false;
    this.vehicleTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;

    // Toggle weather state on every new run (light_snow -> blizzard -> clear)
    this.weatherIndex = (this.weatherIndex + 1) % WEATHER_ORDER.length;
    this.currentWeather = WEATHER_ORDER[this.weatherIndex];
    const wPreset = WEATHER_PRESETS[this.currentWeather];
    this.snowPoints.geometry.setDrawRange(
      0,
      Math.floor(this.maxSnowCount * wPreset.snowRatio),
    );

    this.bannerText = wPreset.label;
    this.bannerColor =
      this.currentWeather === 'blizzard'
        ? 'cyan'
        : this.currentWeather === 'clear'
        ? 'gold'
        : 'violet';
    this.bannerTimer = 2.4;

    if (this.titlePreviewVehicle) {
      this.titlePreviewVehicle.visible = false;
    }
    this.syncVehicleVisuals();

    // Reset all chunks cleanly and populate ahead
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      ch.z = 24 - i * CHUNK_LEN;
      ch.group.position.z = ch.z;
      this.clearChunkDynamic(ch);
      if (i >= 3) {
        this.populateChunk(ch);
      } else {
        ch.routeMode = 'main';
        ch.skyDeck.visible = false;
        ch.tunnelShell.visible = false;
        ch.hasHospital = false;
        ch.hospitalAwarded = false;
        ch.hospitalLandmark.visible = false;
        ch.rightBuilding.visible = true;
      }
    }
    this.emitHud();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.sound.stopGroove();
    this.callbacks.onPhaseChange?.('paused');
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.sound.startGroove();
    this.phase = 'playing';
    this.lastTime = performance.now();
    this.callbacks.onPhaseChange?.('playing');
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.sound.stopGroove();
    this.inVehicle = false;
    this.jetpackTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.routeMode = 'main';
    this.currentWeather = 'light_snow';
    this.snowPoints.geometry.setDrawRange(
      0,
      Math.floor(this.maxSnowCount * WEATHER_PRESETS.light_snow.snowRatio),
    );
    this.syncVehicleVisuals();
    if (this.titlePreviewVehicle) {
      this.titlePreviewVehicle.visible = true;
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      ch.z = 24 - i * CHUNK_LEN;
      ch.group.position.z = ch.z;
      this.clearChunkDynamic(ch);
      ch.skyDeck.visible = false;
      ch.tunnelShell.visible = false;
    }
    this.callbacks.onPhaseChange?.('title');
  }

  private clearChunkDynamic(chunk: Chunk): void {
    while (chunk.dynamicGroup.children.length > 0) {
      chunk.dynamicGroup.remove(chunk.dynamicGroup.children[0]);
    }
    chunk.obstacles.length = 0;
    chunk.coins.length = 0;
    chunk.powerUps.length = 0;
  }

  private getFloorYForRoute(mode: RouteMode): number {
    if (mode === 'skybridge') return SKYBRIDGE_Y;
    if (mode === 'icetunnel') return ICETUNNEL_Y;
    return 0;
  }

  private populateChunk(chunk: Chunk): void {
    this.clearChunkDynamic(chunk);

    // Determine chunk route mode
    if (this.shortcutChunksLeft > 0) {
      chunk.routeMode = this.routeMode;
      this.shortcutChunksLeft--;
      if (this.shortcutChunksLeft === 0) {
        // After this chunk, transition cleanly back to main boulevard
        this.routeMode = 'main';
        this.chunksUntilShortcut = 5 + Math.floor(Math.random() * 3);
      }
    } else {
      chunk.routeMode = 'main';
    }

    chunk.skyDeck.visible = chunk.routeMode === 'skybridge';
    chunk.tunnelShell.visible = chunk.routeMode === 'icetunnel';

    chunk.hasHospital = false;
    chunk.hospitalAwarded = false;
    chunk.hospitalLandmark.visible = false;
    chunk.rightBuilding.visible = true;

    const baseY = this.getFloorYForRoute(chunk.routeMode);

    if (chunk.routeMode !== 'main') {
      // SHORTCUT ROUTE: Zero heavy trucks! Dense coin lines + occasional jumpable low barrier + bonus powerup!
      const coinLane = Math.floor(Math.random() * 3);
      for (let c = 0; c < 5; c++) {
        this.addCoin(chunk, coinLane, baseY + 0.75, -8 + c * 4);
      }
      if (Math.random() < 0.45) {
        const otherLane = (coinLane + 1) % 3;
        this.addCoin(chunk, otherLane, baseY + 0.75, -4);
        this.addCoin(chunk, otherLane, baseY + 0.75, 0);
        this.addCoin(chunk, otherLane, baseY + 0.75, 4);
      }
      if (Math.random() < 0.35) {
        this.addObstacle(chunk, 'ramp', (coinLane + 2) % 3, baseY, 0);
        this.addCoin(chunk, (coinLane + 2) % 3, baseY + 2.5, -5);
      }
      if (this.shortcutChunksLeft === 2) {
        const pTypes: PowerUpType[] = ['magnet', 'shield', 'vehicle', 'medkit'];
        this.addPowerUp(chunk, pTypes[Math.floor(Math.random() * pTypes.length)], 1, baseY + 1.0, 0);
      }
      return;
    }

    // Periodic Snow City Hospital Landmark on main boulevard
    this.chunksUntilHospital--;
    if (this.chunksUntilHospital <= 0) {
      this.chunksUntilHospital = 14;
      chunk.hasHospital = true;
      chunk.hospitalLandmark.visible = true;
      chunk.rightBuilding.visible = false;
    }

    // MAIN SNOW CITY BOULEVARD
    this.chunksUntilShortcut--;
    const spawnShortcutGate = this.chunksUntilShortcut <= 0;

    if (spawnShortcutGate) {
      this.chunksUntilShortcut = 6;
      const gateLane = Math.random() < 0.5 ? 0 : 2;
      const kind: ObstacleKind =
        this.nextShortcutType === 'skybridge' ? 'shortcut_skybridge' : 'shortcut_tunnel';
      this.nextShortcutType = this.nextShortcutType === 'skybridge' ? 'icetunnel' : 'skybridge';

      this.addObstacle(chunk, kind, gateLane, 0, 0);
      // Guiding golden coins leading right into the Shortcut Gate!
      for (let c = 0; c < 4; c++) {
        this.addCoin(chunk, gateLane, 0.85, 8 - c * 2.5);
      }
      // Put a mild obstacle on one of the other lanes
      const otherLane = gateLane === 0 ? 2 : 0;
      this.addObstacle(chunk, 'barrier', otherLane, 0, -2);
      return;
    }

    // Standard rich endless runner patterns (guaranteed at least 1 passable lane!)
    const blockedLanes = new Set<number>();
    const pattern = Math.random();

    if (pattern < 0.32) {
      // Heavy traffic + ramp or rail
      const truckLane = Math.floor(Math.random() * 3);
      this.addObstacle(chunk, 'truck', truckLane, 0, 0);
      blockedLanes.add(truckLane);

      const secondLane = (truckLane + 1 + Math.floor(Math.random() * 2)) % 3;
      const secKind: ObstacleKind = Math.random() < 0.5 ? 'ramp' : 'rail';
      this.addObstacle(chunk, secKind, secondLane, 0, 0);
      if (secKind === 'ramp') {
        for (let c = 0; c < 3; c++) {
          this.addCoin(chunk, secondLane, 2.3 + c * 0.4, -3 - c * 2.4);
        }
      } else {
        for (let c = 0; c < 4; c++) {
          this.addCoin(chunk, secondLane, 1.85, -4 + c * 2.5);
        }
      }
    } else if (pattern < 0.65) {
      // Mixed taxi + overhead slide arch + barrier
      const l1 = Math.floor(Math.random() * 3);
      const l2 = (l1 + 1) % 3;
      this.addObstacle(chunk, 'taxi', l1, 0, -2);
      blockedLanes.add(l1);
      this.addObstacle(chunk, Math.random() < 0.5 ? 'overhead' : 'barrier', l2, 0, 2);
    } else {
      // 2 obstacles across lanes, 1 clean coin highway
      const freeLane = Math.floor(Math.random() * 3);
      for (let l = 0; l < 3; l++) {
        if (l === freeLane) continue;
        const kinds: ObstacleKind[] = ['barrier', 'overhead', 'taxi', 'truck'];
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        this.addObstacle(chunk, k, l, 0, (l - 1) * 2.5);
      }
      for (let c = 0; c < 5; c++) {
        this.addCoin(chunk, freeLane, 0.75, -8 + c * 4);
      }
    }

    // Extra coin line or powerup on a free lane
    if (Math.random() < 0.55) {
      const openLanes = [0, 1, 2].filter((l) => !blockedLanes.has(l));
      const cl = openLanes[Math.floor(Math.random() * openLanes.length)] ?? 1;
      for (let c = 0; c < 3; c++) {
        this.addCoin(chunk, cl, 0.75, 4 - c * 3);
      }
    }

    if (Math.random() < 0.34) {
      const openLanes = [0, 1, 2].filter((l) => !blockedLanes.has(l));
      const pl = openLanes[Math.floor(Math.random() * openLanes.length)] ?? 1;
      const types: PowerUpType[] = ['magnet', 'shield', 'jetpack', 'vehicle', 'medkit'];
      const chosen = chunk.hasHospital && Math.random() < 0.65
        ? 'medkit'
        : types[Math.floor(Math.random() * types.length)];
      this.addPowerUp(chunk, chosen, pl, 1.05, -7);
    }
  }

  private addObstacle(
    chunk: Chunk,
    kind: ObstacleKind,
    lane: number,
    baseY: number,
    localZ: number,
  ): void {
    const mesh = buildObstacleMesh(kind, this.textures);
    mesh.position.set(LANE_X[lane], baseY, localZ);
    chunk.dynamicGroup.add(mesh);

    let width = 2.1;
    let height = 1.0;
    let depth = 1.0;
    if (kind === 'truck') {
      width = 2.2;
      height = 2.6;
      depth = 6.2;
    } else if (kind === 'taxi') {
      width = 1.9;
      height = 1.6;
      depth = 3.8;
    } else if (kind === 'barrier') {
      width = 2.2;
      height = 1.05;
      depth = 0.6;
    } else if (kind === 'overhead') {
      width = 2.4;
      height = 2.8;
      depth = 0.7;
    } else if (kind === 'ramp') {
      width = 2.1;
      height = 1.55;
      depth = 4.2;
    } else if (kind === 'rail') {
      width = 1.1;
      height = 1.25;
      depth = 8.2;
    } else {
      width = 2.4;
      height = 3.8;
      depth = 4.2;
    }

    chunk.obstacles.push({
      kind,
      lane,
      localZ,
      baseY,
      width,
      height,
      depth,
      mesh,
      hit: false,
      smashed: false,
      smashVy: 0,
      smashVx: 0,
      smashRot: 0,
    });
  }

  private addCoin(chunk: Chunk, lane: number, baseY: number, localZ: number): void {
    const mesh = buildCoinMesh();
    mesh.position.set(LANE_X[lane], baseY, localZ);
    chunk.dynamicGroup.add(mesh);
    chunk.coins.push({
      lane,
      localZ,
      baseY,
      mesh,
      collected: false,
      magnetized: false,
      worldX: LANE_X[lane],
      worldY: baseY,
      worldZ: chunk.z + localZ,
    });
  }

  private addPowerUp(
    chunk: Chunk,
    type: PowerUpType,
    lane: number,
    baseY: number,
    localZ: number,
  ): void {
    const mesh = buildPowerUpMesh(type);
    mesh.position.set(LANE_X[lane], baseY, localZ);
    chunk.dynamicGroup.add(mesh);
    chunk.powerUps.push({
      type,
      lane,
      localZ,
      baseY,
      mesh,
      collected: false,
    });
  }

  // --- Controls & Intuitive Touch Gestures ---

  public moveLeft(): void {
    if (this.phase !== 'playing') return;
    if (this.targetLane > 0) {
      this.targetLane--;
      this.sound.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.phase !== 'playing') return;
    if (this.targetLane < 2) {
      this.targetLane++;
      this.sound.playLaneSwitch();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = 0.14;
    this.tryExecuteJump();
  }

  private tryExecuteJump(): void {
    if (this.jumpBufferTimer <= 0) return;
    if (this.grounded || this.coyoteTimer > 0 || this.grinding) {
      this.playerVy = JUMP_VELOCITY;
      this.grounded = false;
      this.grinding = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.sliding = false;
      this.slideTimer = 0;
      this.sound.playJump();
      this.spawnBurst(this.playerX, this.playerY + 0.15, 0, 12, 0xe0f2fe, 4.5, 3.2, 0.85);
    }
  }

  public slide(): void {
    if (this.phase !== 'playing') return;
    if (!this.grounded && this.jetpackTimer <= 0) {
      // Fast-fall slam!
      this.playerVy = Math.min(this.playerVy, -36);
      this.sliding = true;
      this.slideTimer = 0.55;
      this.sound.playSlide();
      return;
    }
    this.sliding = true;
    this.slideTimer = 0.68;
    this.sound.playSlide();
    this.spawnBurst(this.playerX, this.playerY + 0.1, 0.4, 10, 0xbae6fd, 3.5, 1.8, 0.8);
  }

  public activateVehicle(): void {
    if (this.phase !== 'playing') return;
    if (this.inVehicle) {
      // Allow switching back to Skateboard anytime while banking remaining turbo charge
      this.inVehicle = false;
      this.turboCharge = Math.min(100, Math.max(35, Math.round((this.vehicleTimer / 22.0) * 100)));
      this.vehicleTimer = 0;
      this.invulnTimer = 0.8;
      this.syncVehicleVisuals();
      this.sound.playVehicleTransform();
      this.bannerText = 'SKATEBOARD MODE!';
      this.bannerColor = 'cyan';
      this.bannerTimer = 1.4;
      this.spawnBurst(this.playerX, this.playerY + 0.6, 0, 16, 0x38bdf8, 6, 4, 1.0);
      this.emitHud();
      return;
    }
    if (this.turboCharge < 100) return;
    this.triggerVehicleMode(22.0);
  }

  private triggerVehicleMode(duration: number): void {
    this.inVehicle = true;
    this.vehiclesUsed++;
    this.vehicleTimer = duration;
    this.turboCharge = 0;
    this.sliding = false;
    this.sound.playVehicleTransform();
    this.shakeIntensity = 0.42;
    this.bannerText = `${VEHICLES.find((v) => v.id === this.vehicleId)?.name.toUpperCase() || 'VEHICLE'} ENGAGED!`;
    this.bannerColor = 'gold';
    this.bannerTimer = 2.0;
    this.syncVehicleVisuals();
    this.spawnBurst(this.playerX, this.playerY + 0.7, 0, 28, 0xfacc15, 9, 6, 1.35);
    this.emitHud();
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (this.phase === 'playing') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.moveLeft();
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.moveRight();
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        this.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.slide();
      } else if (e.code === 'KeyE' || e.code === 'KeyV' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.activateVehicle();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        this.pause();
      }
    } else if (this.phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
      this.resume();
    }
  };

  private handleTouchStart = (e: TouchEvent) => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const t = e.touches[0];
    if (!t) return;
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
    this.touchSwiped = false;

    const now = performance.now();
    if (now - this.lastTapTime < 280) {
      this.activateVehicle();
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
    }
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (this.phase !== 'playing' || this.touchSwiped) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - this.touchStartX;
    const dy = t.clientY - this.touchStartY;
    const threshold = 24;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      this.touchSwiped = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.moveLeft();
        else this.moveRight();
      } else {
        if (dy < 0) this.jump();
        else this.slide();
      }
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || this.phase !== 'playing') return;
    this.sound.unlock();
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.touchSwiped = false;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || this.phase !== 'playing' || this.touchSwiped || e.buttons === 0) return;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    const threshold = 26;
    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      this.touchSwiped = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.moveLeft();
        else this.moveRight();
      } else {
        if (dy < 0) this.jump();
        else this.slide();
      }
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleBlur = () => {
    if (this.phase === 'playing') {
      this.pause();
    }
  };

  private bindEvents(): void {
    const el = this.renderer.domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleBlur);
    el.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    el.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
  }

  private suspended = false;

  public setSuspended(suspended: boolean): void {
    if (this.disposed || this.suspended === suspended) return;
    this.suspended = suspended;
    if (suspended) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else {
      this.lastTime = performance.now();
      this.scheduleNextTick();
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed || this.suspended) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        this.frameId = requestAnimationFrame(this.tick);
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.suspended) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (now: number) => {
    if (this.disposed || this.suspended) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsedTime += dt;

    if (this.phase === 'title') {
      this.updateTitleScene(dt);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateGameplay(dt);
      }
    }

    this.updateWeatherAtmosphere(dt);
    this.updateSnowfall(dt);
    this.updateParticles(dt);

    // Keep shadow camera centered around player
    this.dirLight.position.set(this.playerX + 18, this.playerY + 28, 16);
    this.dirLight.target.position.set(this.playerX, this.playerY, -6);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateWeatherAtmosphere(dt: number): void {
    const preset = WEATHER_PRESETS[this.currentWeather];
    const blend = Math.min(1, dt * 2.4);

    _targetFogCol.setHex(preset.fogColor);
    this.sceneFog.color.lerp(_targetFogCol, blend);
    this.sceneFog.density = THREE.MathUtils.damp(this.sceneFog.density, preset.fogDensity, 2.8, dt);

    _targetTopCol.setHex(preset.skyTop);
    _targetMidCol.setHex(preset.skyMid);
    _targetHorCol.setHex(preset.skyHorizon);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(_targetTopCol, blend);
    (this.skyMat.uniforms.midColor.value as THREE.Color).lerp(_targetMidCol, blend);
    (this.skyMat.uniforms.horizonColor.value as THREE.Color).lerp(_targetHorCol, blend);

    this.dirLight.intensity = THREE.MathUtils.damp(this.dirLight.intensity, preset.dirIntensity, 2.8, dt);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, preset.hemiIntensity, 2.8, dt);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, preset.rimIntensity, 2.8, dt);

    this.snowMat.size = THREE.MathUtils.damp(this.snowMat.size, preset.snowSize, 3.2, dt);
    this.snowMat.opacity = THREE.MathUtils.damp(this.snowMat.opacity, preset.snowOpacity, 3.2, dt);
  }

  private updateTitleScene(dt: number): void {
    const t = this.elapsedTime;
    // Gentle camera sweep showcasing surfer, board & vehicle in Snow City
    this.camera.position.set(
      Math.sin(t * 0.35) * 3.8 + 1.1,
      3.1 + Math.sin(t * 0.5) * 0.25,
      6.4 + Math.cos(t * 0.35) * 1.1,
    );
    this.camera.lookAt(0.8, 1.35, -1.5);

    // Subtle idle breathing & hover motion
    this.playerRig.root.position.set(-0.8, 0, 0);
    this.playerRig.bodyGroup.position.y = Math.sin(t * 2.6) * 0.04;
    this.playerRig.bodyGroup.rotation.set(0, 0.3, Math.sin(t * 1.4) * 0.04);
    this.animateScarfAndLimbs(dt, true);

    if (this.titlePreviewVehicle) {
      this.titlePreviewVehicle.position.y = Math.sin(t * 2.2 + 1) * 0.03;
    }

    // Slow atmospheric city scroll on title
    const idleSpeed = 8;
    for (const chunk of this.chunks) {
      chunk.z += idleSpeed * dt;
      if (chunk.z > 32) {
        chunk.z -= CHUNK_COUNT * CHUNK_LEN;
      }
      chunk.group.position.z = chunk.z;
    }
  }

  private getActiveFloorY(): number {
    // Check the chunk currently under player (z = 0)
    for (const ch of this.chunks) {
      if (Math.abs(ch.z) <= CHUNK_LEN * 0.52) {
        return this.getFloorYForRoute(ch.routeMode);
      }
    }
    return this.getFloorYForRoute(this.routeMode);
  }

  private updateGameplay(dt: number): void {
    // Timers
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }
    if (this.magnetTimer > 0) this.magnetTimer -= dt;
    if (this.jetpackTimer > 0) {
      this.jetpackTimer -= dt;
      if (this.jetpackTimer <= 0) {
        this.syncVehicleVisuals();
      }
    }
    if (this.inVehicle) {
      this.vehicleDriveSeconds += dt;
      this.vehicleTimer -= dt;
      if (this.vehicleTimer <= 0) {
        this.inVehicle = false;
        this.invulnTimer = 1.0;
        this.syncVehicleVisuals();
        this.spawnBurst(this.playerX, this.playerY + 0.6, 0, 18, 0x38bdf8, 7, 4, 1.1);
      }
    }

    // Speed progression
    this.baseSpeed = Math.min(44, 24 + this.distance * 0.0065);
    const vDef = VEHICLES.find((v) => v.id === this.vehicleId) || VEHICLES[0];
    let targetSpeed = this.baseSpeed;
    if (this.inVehicle) targetSpeed *= vDef.speedBonus;
    if (this.routeMode !== 'main') targetSpeed *= 1.18;
    if (this.jetpackTimer > 0) targetSpeed *= 1.35;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 6, dt);

    const dz = this.currentSpeed * dt;
    this.distance += dz;
    this.score += dz * this.multiplier * (this.routeMode !== 'main' ? 1.5 : 1);
    if (!this.isNewBest && this.highScore > 0 && Math.floor(this.score) > this.highScore) {
      this.isNewBest = true;
      this.bannerText = 'NEW HIGH SCORE!';
      this.bannerColor = 'gold';
      this.bannerTimer = 2.2;
      this.sound.playTrick();
    }

    // Lane lateral damping & banking tilt
    const targetX = LANE_X[this.targetLane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 16, dt);
    const lateralVel = (this.playerX - prevX) / dt;

    // Vertical physics & coyote/buffer
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      this.tryExecuteJump();
    }

    const activeFloorY = this.getActiveFloorY();

    if (this.jetpackTimer > 0) {
      const targetFlyY = Math.max(activeFloorY + 6.5, 6.8);
      this.playerY = THREE.MathUtils.damp(this.playerY, targetFlyY, 5, dt);
      this.playerVy = 0;
      this.grounded = false;
      this.spawnBurst(this.playerX, this.playerY + 0.4, 0.35, 2, 0xf97316, 2.2, -3, 0.9);
    } else if (!this.grinding) {
      this.playerVy += GRAVITY * dt;
      this.playerY += this.playerVy * dt;

      if (this.playerY <= activeFloorY) {
        const wasAir = !this.grounded && this.playerVy < -10;
        this.playerY = activeFloorY;
        this.playerVy = 0;
        this.grounded = true;
        this.coyoteTimer = 0.11;
        this.trickSpin = 0;
        if (wasAir) {
          this.sound.playLanding(true);
          this.spawnBurst(this.playerX, this.playerY + 0.1, 0, 14, 0xe0f2fe, 5.5, 2.8, 0.9);
          // Squash on impact
          this.playerRig.bodyGroup.scale.set(1.16, 0.82, 1.16);
        }
      } else {
        this.grounded = false;
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
    }

    // Slide timer
    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.sliding = false;
      }
    }

    // Recover squash & stretch smoothly
    this.playerRig.bodyGroup.scale.x = THREE.MathUtils.damp(this.playerRig.bodyGroup.scale.x, 1, 14, dt);
    this.playerRig.bodyGroup.scale.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.scale.y, 1, 14, dt);
    this.playerRig.bodyGroup.scale.z = THREE.MathUtils.damp(this.playerRig.bodyGroup.scale.z, 1, 14, dt);

    // Apply player visual transforms
    this.playerRig.root.position.set(this.playerX, this.playerY, 0);
    const leanZ = THREE.MathUtils.clamp(-lateralVel * 0.032, -0.42, 0.42);
    this.playerRig.bodyGroup.rotation.z = THREE.MathUtils.damp(this.playerRig.bodyGroup.rotation.z, leanZ, 12, dt);

    if (this.trickSpin > 0) {
      this.trickSpin = Math.max(0, this.trickSpin - dt * 11.5);
      this.playerRig.bodyGroup.rotation.x = this.trickSpin;
    } else if (this.sliding) {
      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.bodyGroup.rotation.x, 0.65, 16, dt);
      this.playerRig.torso.position.y = THREE.MathUtils.damp(this.playerRig.torso.position.y, 0.36, 16, dt);
    } else {
      this.playerRig.bodyGroup.rotation.x = THREE.MathUtils.damp(this.playerRig.bodyGroup.rotation.x, 0, 14, dt);
      this.playerRig.torso.position.y = THREE.MathUtils.damp(
        this.playerRig.torso.position.y,
        this.inVehicle ? 0.72 : 0.78,
        14,
        dt,
      );
    }

    // Contact shadow sticks to active floor below player
    const heightAboveFloor = Math.max(0, this.playerY - activeFloorY);
    this.playerRig.contactShadow.position.y = -heightAboveFloor + 0.03;
    const shadowScale = Math.max(0.35, 1 - heightAboveFloor * 0.09);
    this.playerRig.contactShadow.scale.setScalar(shadowScale);

    // Blink during brief invulnerability
    this.playerRig.bodyGroup.visible =
      this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;

    // Continuous Character & Ride Snow Spray / Trail Effects
    this.sprayTimer += dt;
    if ((this.grounded || this.grinding) && this.sprayTimer > 0.045) {
      this.sprayTimer = 0;
      const trailColor =
        this.charId === 'nova'
          ? 0xe879f9
          : this.charId === 'blaze'
          ? 0xfacc15
          : this.inVehicle
          ? 0x22d3ee
          : 0xe0f2fe;
      this.spawnBurst(
        this.playerX + (Math.random() - 0.5) * 0.3,
        this.playerY + 0.12,
        0.95,
        this.inVehicle ? 3 : 2,
        trailColor,
        2.8,
        1.6,
        this.inVehicle ? 1.1 : 0.75,
      );
    }

    this.animateScarfAndLimbs(dt, false);

    // Scroll & recycle chunks + evaluate collisions & hospital checkpoints
    this.grinding = false;
    for (const chunk of this.chunks) {
      chunk.z += dz;
      chunk.group.position.z = chunk.z;

      if (chunk.hasHospital && !chunk.hospitalAwarded && chunk.z > -1.5 && chunk.z < 5.0) {
        chunk.hospitalAwarded = true;
        this.score += 300;
        this.shieldActive = true;
        this.turboCharge = Math.min(100, this.turboCharge + 30);
        this.syncVehicleVisuals();
        this.sound.playPowerUp();
        this.bannerText = 'SNOW CITY HOSPITAL! +300 · SHIELD';
        this.bannerColor = 'cyan';
        this.bannerTimer = 2.4;
        this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 20, 0xef4444, 7, 5, 1.1);
      }

      this.updateChunkEntities(chunk, dt);

      if (chunk.z > 30) {
        // Find minimum Z among chunks and snap behind it
        let minZ = Infinity;
        for (const other of this.chunks) {
          if (other.z < minZ) minZ = other.z;
        }
        chunk.z = minZ - CHUNK_LEN;
        chunk.group.position.z = chunk.z;
        this.populateChunk(chunk);
      }
    }

    // Dynamic Chase Camera + FOV Boost + Trauma Shake
    const targetFov =
      62 +
      (this.currentSpeed - 24) * 0.48 +
      (this.inVehicle ? 6 : 0) +
      (this.routeMode !== 'main' ? 4 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, Math.min(82, targetFov), 6, dt);
    this.camera.updateProjectionMatrix();

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.9);
    }
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;

    const camTargetX = this.playerX * 0.65;
    const camTargetY = this.playerY + (this.inVehicle ? 4.3 : 4.0);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camTargetX, 10, dt) + sx;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camTargetY, 8, dt) + sy;
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      this.inVehicle ? 7.8 : 6.9,
      6,
      dt,
    );
    this.camera.lookAt(this.playerX * 0.45, this.playerY + 1.35, -7);

    // Sync HUD at ~15Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private animateScarfAndLimbs(dt: number, isIdle: boolean): void {
    const t = this.elapsedTime * (isIdle ? 3 : 11);
    for (let i = 0; i < this.playerRig.scarfSegments.length; i++) {
      const seg = this.playerRig.scarfSegments[i];
      seg.position.x = Math.sin(t - i * 0.9) * (0.04 + i * 0.025);
      seg.position.y = 0.46 - i * 0.03 + Math.cos(t * 1.3 - i * 0.8) * 0.03;
    }

    if (!this.inVehicle && !isIdle) {
      const skateWave = Math.sin(this.elapsedTime * 10);
      this.playerRig.leftArm.rotation.z = 0.35 + skateWave * 0.16;
      this.playerRig.rightArm.rotation.z = -0.35 - skateWave * 0.16;
      this.playerRig.leftArm.rotation.x = -0.25;
      this.playerRig.rightArm.rotation.x = 0.25;
    } else if (isIdle) {
      this.playerRig.leftArm.rotation.z = 0.25;
      this.playerRig.rightArm.rotation.z = -0.25;
      this.playerRig.leftArm.rotation.x = 0;
      this.playerRig.rightArm.rotation.x = 0;
    }

    this.playerRig.shieldMesh.rotation.y += dt * 1.4;
    this.playerRig.auraRing.rotation.z += dt * 2.2;

    // Companion Pet bounding & hover animation
    const pet = this.playerRig.petGroup;
    const petBob = this.petId === 'dragon'
      ? Math.sin(this.elapsedTime * 5.2) * 0.14 + 0.22
      : Math.abs(Math.sin(this.elapsedTime * (isIdle ? 3.5 : 10))) * (isIdle ? 0.04 : 0.18);
    pet.position.x = this.inVehicle ? -1.42 : -1.18;
    pet.position.y = 0.14 + petBob;
    pet.rotation.z = Math.sin(this.elapsedTime * 5) * 0.06;
  }

  private updateChunkEntities(chunk: Chunk, dt: number): void {
    // 1. Coins
    const magnetRange = this.magnetTimer > 0 ? 11.5 : this.inVehicle ? 3.2 : 1.75;
    for (const coin of chunk.coins) {
      if (coin.collected) continue;
      coin.mesh.rotation.y += dt * 4.2;

      const wx = coin.mesh.position.x;
      const wy = coin.mesh.position.y;
      const wz = chunk.z + coin.mesh.position.z;

      const dx = this.playerX - wx;
      const dy = this.playerY + 0.9 - wy;
      const dz = 0 - wz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < magnetRange * magnetRange) {
        coin.magnetized = true;
      }

      if (coin.magnetized) {
        const pull = 22 * dt;
        coin.mesh.position.x += dx * Math.min(1, pull * 0.45);
        coin.mesh.position.y += dy * Math.min(1, pull * 0.45);
        coin.mesh.position.z += dz * Math.min(1, pull * 0.45);
      }

      if (distSq < 1.85) {
        coin.collected = true;
        coin.mesh.visible = false;
        this.runCoins++;
        this.score += 25 * this.multiplier;
        this.coinCombo++;
        this.coinComboTimer = 1.2;
        if (this.inVehicle) {
          this.vehicleTimer = Math.min(28.0, this.vehicleTimer + 0.35);
        } else {
          this.turboCharge = Math.min(100, this.turboCharge + 6.5);
        }
        this.sound.playCoin(this.coinCombo);
        this.spawnBurst(wx, wy, wz, 8, 0xfacc15, 4, 3.5, 0.8);
      }
    }

    // 2. Power-Ups
    for (const pu of chunk.powerUps) {
      if (pu.collected) continue;
      pu.mesh.rotation.y += dt * 2.6;
      pu.mesh.position.y = pu.baseY + Math.sin(this.elapsedTime * 4) * 0.18;

      const wx = pu.mesh.position.x;
      const wy = pu.mesh.position.y;
      const wz = chunk.z + pu.localZ;
      const dx = this.playerX - wx;
      const dy = this.playerY + 0.9 - wy;
      const dz = -wz;
      if (dx * dx + dy * dy + dz * dz < 2.5) {
        pu.collected = true;
        pu.mesh.visible = false;
        this.applyPowerUp(pu.type);
      }
    }

    // 3. Obstacles & Interactive Ramps / Rails / Shortcut Portals
    const playerHalfW = this.inVehicle ? 0.65 : 0.46;
    const playerHeight = this.sliding ? 0.85 : 1.75;

    for (const obs of chunk.obstacles) {
      if (obs.smashed) {
        obs.smashVy += GRAVITY * dt;
        obs.mesh.position.y += obs.smashVy * dt;
        obs.mesh.position.x += obs.smashVx * dt;
        obs.mesh.rotation.x += obs.smashRot * dt;
        obs.mesh.rotation.z += obs.smashRot * 0.7 * dt;
        continue;
      }

      const wz = chunk.z + obs.localZ;
      if (Math.abs(wz) > obs.depth * 0.5 + 1.2) continue;

      const wx = LANE_X[obs.lane];
      const overlapX = Math.abs(this.playerX - wx) < obs.width * 0.5 + playerHalfW * 0.65;
      const overlapZ = Math.abs(wz) < obs.depth * 0.5 + 0.55;
      if (!overlapX || !overlapZ) continue;

      if (obs.kind === 'ramp') {
        if (this.playerY <= obs.baseY + 1.65 && this.playerVy <= 6) {
          this.playerVy = RAMP_VELOCITY;
          this.grounded = false;
          this.trickSpin = Math.PI * 2;
          this.tricksLanded++;
          this.score += 120 * this.multiplier;
          this.turboCharge = Math.min(100, this.turboCharge + 10);
          this.sound.playTrick();
          this.spawnBurst(this.playerX, this.playerY + 0.4, 0, 16, 0x38bdf8, 6, 4.5, 1.0);
        }
        continue;
      }

      if (obs.kind === 'rail') {
        if (this.playerY >= obs.baseY + 0.65 && this.playerY <= obs.baseY + 1.8 && this.playerVy <= 3) {
          this.playerY = obs.baseY + 1.2;
          this.playerVy = 0;
          this.grinding = true;
          this.score += 65 * dt * this.multiplier;
          if (Math.random() < 0.45) {
            this.spawnBurst(this.playerX, this.playerY, 0.2, 2, 0xfacc15, 3, 2, 0.75);
          }
        }
        continue;
      }

      if (obs.kind === 'shortcut_skybridge' || obs.kind === 'shortcut_tunnel') {
        if (!obs.hit) {
          obs.hit = true;
          const isSky = obs.kind === 'shortcut_skybridge';
          this.enterShortcutRoute(isSky ? 'skybridge' : 'icetunnel');
        }
        continue;
      }

      // Hazard collision checks
      if (obs.hit) continue;

      const pBottom = this.playerY;
      const pTop = this.playerY + playerHeight;
      let oBottom = obs.baseY;
      const oTop = obs.baseY + obs.height;

      if (obs.kind === 'overhead') {
        // Overhead sign beam starts at y = 1.25! Sliding keeps pTop at 0.85 so player passes safely underneath!
        oBottom = obs.baseY + 1.22;
      }

      const overlapY = pBottom < oTop - 0.15 && pTop > oBottom + 0.12;
      if (!overlapY) continue;

      // Also allow landing cleanly on top of taxi/truck if falling from a ramp!
      if ((obs.kind === 'taxi' || obs.kind === 'truck') && pBottom >= oTop - 0.48 && this.playerVy <= 0) {
        this.playerY = oTop;
        this.playerVy = 0;
        this.grounded = true;
        continue;
      }

      obs.hit = true;

      if (this.inVehicle) {
        // Vehicle Mode smashes obstacles!
        obs.smashed = true;
        obs.smashVy = 15 + Math.random() * 5;
        obs.smashVx = (obs.lane <= 1 ? -1 : 1) * (8 + Math.random() * 6);
        obs.smashRot = (Math.random() - 0.5) * 14;
        this.obstaclesSmashed++;
        this.score += 150 * this.multiplier;
        this.hitstopTimer = 0.045;
        this.shakeIntensity = 0.45;
        this.sound.playShieldBreak();
        this.spawnBurst(wx, oBottom + 0.8, wz, 22, 0xfacc15, 10, 7, 1.3);
        this.bannerText = 'SMASH +150!';
        this.bannerColor = 'gold';
        this.bannerTimer = 1.0;
        continue;
      }

      if (this.invulnTimer > 0) continue;

      if (this.shieldActive) {
        this.shieldActive = false;
        this.invulnTimer = 1.4;
        this.hitstopTimer = 0.055;
        this.shakeIntensity = 0.52;
        this.syncVehicleVisuals();
        this.sound.playShieldBreak();
        this.spawnBurst(this.playerX, this.playerY + 1, 0, 26, 0x38bdf8, 10, 6, 1.25);
        this.bannerText = 'FROST SHIELD SAVED YOU!';
        this.bannerColor = 'cyan';
        this.bannerTimer = 1.4;
        continue;
      }

      // Game Over Crash
      this.triggerCrash();
      return;
    }
  }

  private enterShortcutRoute(mode: 'skybridge' | 'icetunnel'): void {
    this.routeMode = mode;
    this.shortcutChunksLeft = 6;
    this.shortcutsTaken++;
    this.multiplier = Math.min(5, this.multiplier + 1);
    this.score += 500;
    this.turboCharge = Math.min(100, this.turboCharge + 25);
    this.invulnTimer = 1.2;

    if (mode === 'skybridge') {
      this.playerY = SKYBRIDGE_Y + 0.8;
      this.playerVy = 8;
      this.bannerText = 'SKYBRIDGE SHORTCUT! +500';
      this.bannerColor = 'cyan';
    } else {
      this.playerY = ICETUNNEL_Y + 0.5;
      this.playerVy = 0;
      this.bannerText = 'ICE TUNNEL EXPRESS! +500';
      this.bannerColor = 'gold';
    }
    this.bannerTimer = 2.4;
    this.sound.playShortcutEnter();
    this.shakeIntensity = 0.25;
    this.spawnBurst(this.playerX, this.playerY + 0.5, 0, 28, mode === 'skybridge' ? 0x22d3ee : 0xfacc15, 9, 6, 1.3);

    // Immediately convert upcoming chunks already spawned ahead into shortcut chunks
    for (const ch of this.chunks) {
      if (ch.z < -CHUNK_LEN * 0.4 && this.shortcutChunksLeft > 0) {
        ch.routeMode = mode;
        ch.skyDeck.visible = mode === 'skybridge';
        ch.tunnelShell.visible = mode === 'icetunnel';
        this.clearChunkDynamic(ch);
        const by = this.getFloorYForRoute(mode);
        for (let c = 0; c < 5; c++) {
          this.addCoin(ch, this.targetLane, by + 0.8, -8 + c * 4);
        }
        this.shortcutChunksLeft--;
      }
    }
    this.emitHud();
  }

  private applyPowerUp(type: PowerUpType): void {
    this.powerUpsPicked++;
    this.sound.playPowerUp();
    if (type === 'magnet') {
      this.magnetTimer = 9.0;
      this.bannerText = 'COIN MAGNET ACTIVE!';
      this.bannerColor = 'violet';
      this.bannerTimer = 1.8;
      this.spawnBurst(this.playerX, this.playerY + 1, 0, 18, 0xf43f5e, 7, 5, 1.1);
    } else if (type === 'shield') {
      this.shieldActive = true;
      this.syncVehicleVisuals();
      this.bannerText = 'FROST SHIELD READY!';
      this.bannerColor = 'cyan';
      this.bannerTimer = 1.8;
      this.spawnBurst(this.playerX, this.playerY + 1, 0, 18, 0x38bdf8, 7, 5, 1.1);
    } else if (type === 'jetpack') {
      this.jetpackTimer = 6.5;
      this.syncVehicleVisuals();
      this.bannerText = 'JETPACK SKY BOOST!';
      this.bannerColor = 'gold';
      this.bannerTimer = 1.8;
      this.spawnBurst(this.playerX, this.playerY + 1, 0, 22, 0xf97316, 8, 6, 1.2);
    } else if (type === 'vehicle') {
      if (this.inVehicle) {
        this.vehicleTimer = Math.min(28.0, this.vehicleTimer + 10.0);
        this.bannerText = 'VEHICLE FUEL +10s!';
        this.bannerColor = 'gold';
        this.bannerTimer = 1.8;
        this.spawnBurst(this.playerX, this.playerY + 1, 0, 22, 0xfacc15, 8, 6, 1.2);
      } else {
        this.triggerVehicleMode(22.0);
      }
    } else if (type === 'medkit') {
      this.medkitsDelivered++;
      this.score += 100 * this.multiplier;
      this.turboCharge = Math.min(100, this.turboCharge + 25);
      if (this.inVehicle) {
        this.vehicleTimer = Math.min(28.0, this.vehicleTimer + 3.0);
      }
      this.bannerText = 'MED-KIT SECURED! +100';
      this.bannerColor = 'cyan';
      this.bannerTimer = 1.8;
      this.spawnBurst(this.playerX, this.playerY + 1, 0, 20, 0xef4444, 7, 5, 1.15);
    }
    this.emitHud();
  }

  private triggerCrash(): void {
    this.phase = 'gameover';
    this.sound.stopGroove();
    this.sound.playCrash();
    this.hitstopTimer = 0;
    this.shakeIntensity = 0.7;
    this.spawnBurst(this.playerX, this.playerY + 1, 0, 40, 0xf43f5e, 11, 8, 1.4);

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    const isBest = finalScore > this.highScore;
    if (isBest) this.highScore = finalScore;

    this.callbacks.onPhaseChange?.('gameover');
    this.callbacks.onGameOver({
      score: finalScore,
      distance: finalDist,
      coinsEarned: this.runCoins,
      shortcutsTaken: this.shortcutsTaken,
      vehiclesUsed: this.vehiclesUsed,
      obstaclesSmashed: this.obstaclesSmashed,
      tricksLanded: this.tricksLanded,
      powerUpsPicked: this.powerUpsPicked,
      medkitsDelivered: this.medkitsDelivered,
      vehicleDriveSeconds: Math.floor(this.vehicleDriveSeconds),
      isNewBest: isBest,
    });
  }

  private updateSnowfall(dt: number): void {
    const preset = WEATHER_PRESETS[this.currentWeather];
    const pos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = this.snowPositions;
    const activeCount = Math.floor(this.maxSnowCount * preset.snowRatio);
    const windZ = (this.phase === 'playing' ? this.currentSpeed : 8) * preset.windZFactor;
    const gust = this.currentWeather === 'blizzard' ? Math.sin(this.elapsedTime * 2.2) * 3.5 : 0;

    for (let i = 0; i < activeCount * 3; i += 3) {
      arr[i] += (preset.windX + gust + Math.sin(this.elapsedTime + i) * 0.65) * dt;
      arr[i + 1] -= preset.fallSpeed * dt;
      arr[i + 2] += windZ * dt;

      if (arr[i] < -26) arr[i] += 52;
      if (arr[i] > 26) arr[i] -= 52;
      if (arr[i + 1] < 0) arr[i + 1] = 24;
      if (arr[i + 2] > 16) arr[i + 2] = -99;
    }
    pos.needsUpdate = true;
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _vec3.set(0, -50, 0);
        _scale.set(0.001, 0.001, 0.001);
        _quat.identity();
        _mat4.compose(_vec3, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }

      p.vy -= 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const s = p.size * (p.life / p.maxLife);
      _vec3.set(p.x, p.y, p.z);
      _euler.set(p.life * 6, p.life * 4, 0);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      _color.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, _color);
    }

    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      runCoins: this.runCoins,
      multiplier: this.multiplier,
      turboCharge: Math.floor(this.turboCharge),
      inVehicle: this.inVehicle,
      vehicleTimer: Math.max(0, Number(this.vehicleTimer.toFixed(1))),
      shieldActive: this.shieldActive,
      magnetTimer: Math.max(0, Number(this.magnetTimer.toFixed(1))),
      jetpackTimer: Math.max(0, Number(this.jetpackTimer.toFixed(1))),
      routeMode: this.routeMode,
      shortcutsTaken: this.shortcutsTaken,
      medkitsDelivered: this.medkitsDelivered,
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      speedKmh: Math.round(this.currentSpeed * 3.2),
      isNewBest: this.isNewBest,
      weather: this.currentWeather,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const el = this.renderer.domElement;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleBlur);
    el.removeEventListener('touchstart', this.handleTouchStart);
    el.removeEventListener('touchmove', this.handleTouchMove);
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointermove', this.handlePointerMove);

    this.textures.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
    if (el.parentElement === this.container) {
      this.container.removeChild(el);
    }
  }
}
