import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildEnemyPetMesh,
  buildPetMesh,
  buildTorchPillar,
  EnemyPetId,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { PetId, PETS } from './types';

export interface EnemyPetDef {
  id: EnemyPetId;
  name: string;
  title: string;
  maxHp: number;
  atk: number;
  speed: number;
  reward: number;
  accentHex: string;
}

export const ENEMY_PETS: EnemyPetDef[] = [
  {
    id: 'golem',
    name: 'Ice Golem',
    title: 'Glacier Guardian · Tier 1',
    maxHp: 130,
    atk: 16,
    speed: 4.8,
    reward: 65,
    accentHex: '#38bdf8',
  },
  {
    id: 'lynx',
    name: 'Shadow Lynx',
    title: 'Temple Stalker · Tier 2',
    maxHp: 165,
    atk: 20,
    speed: 6.8,
    reward: 100,
    accentHex: '#e879f9',
  },
  {
    id: 'yeti',
    name: 'Mecha Yeti',
    title: 'Alpine Titan · Tier 3',
    maxHp: 215,
    atk: 25,
    speed: 5.8,
    reward: 150,
    accentHex: '#facc15',
  },
];

export interface ArenaSnapshot {
  petHp: number;
  petMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  energy: number;
  guardCooldown: number;
  skillReady: boolean;
  guardActive: boolean;
  enemyTelegraph: 'none' | 'melee' | 'ranged';
  outcome: 'fighting' | 'win' | 'lose';
  statusText: string;
}

export interface PetArenaCallbacks {
  onHudUpdate: (snapshot: ArenaSnapshot) => void;
  onBattleEnd: (outcome: 'win' | 'lose', rewardCoins: number) => void;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  color: number;
  mesh: THREE.Mesh;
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

type AIState = 'stalk' | 'circle' | 'windup' | 'ranged_windup' | 'retreat';

const ARENA_RADIUS = 9.4;

// Pre-allocated math helpers
const _v1 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();

export class PetArenaEngine {
  private container: HTMLElement;
  private sound: SoundEngine | null;
  private callbacks: PetArenaCallbacks;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private playerRoot!: THREE.Group;
  private playerMesh!: THREE.Group;
  private playerRing!: THREE.Mesh;
  private playerShield!: THREE.Mesh;

  private enemyRoot!: THREE.Group;
  private enemyMesh!: THREE.Group;
  private enemyRing!: THREE.Mesh;
  private enemyRingMat!: THREE.MeshBasicMaterial;

  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private projectiles: Projectile[] = [];

  private petId: PetId;
  private enemyId: EnemyPetId;

  // Player state
  private px = -4.2;
  private pz = 1.2;
  private pvx = 0;
  private pvz = 0;
  private pFacing = -Math.PI * 0.5;
  private petHp = 115;
  private petMaxHp = 115;
  private petAtk = 22;
  private energy = 60;
  private strikeCooldown = 0;
  private strikeAnim = 0;
  private guardTimer = 0;
  private guardCooldown = 0;
  private hurtFlash = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private joyX = 0;
  private joyZ = 0;

  // Enemy AI state
  private ex = 4.2;
  private ez = -1.2;
  private evx = 0;
  private evz = 0;
  private eFacing = Math.PI * 0.5;
  private enemyHp = 130;
  private enemyMaxHp = 130;
  private enemyAtk = 16;
  private enemySpeed = 4.8;
  private enemyReward = 65;
  private aiState: AIState = 'stalk';
  private aiTimer = 0;
  private aiCircleDir = 1;
  private aiRangedCooldown = 2.4;
  private aiSlowTimer = 0;
  private enemyLungeAnim = 0;
  private enemyHurtFlash = 0;

  // Arena feel & loop
  private outcome: 'fighting' | 'win' | 'lose' = 'fighting';
  private statusText = 'Move with Joystick / WASD · Strike, Blast or Guard!';
  private hitstop = 0;
  private shake = 0;
  private elapsed = 0;
  private hudSync = 0;
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    sound: SoundEngine | null,
    callbacks: PetArenaCallbacks,
    petId: PetId,
    enemyId: EnemyPetId,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.petId = petId;
    this.enemyId = enemyId;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.initScene();
    this.buildColosseum();
    this.buildParticlesAndProjectiles();
    this.loadFighters();
    this.resetMatch(petId, enemyId);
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
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1d36);
    this.scene.fog = new THREE.FogExp2(0x102847, 0.014);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 220);
    this.camera.position.set(0, 10.6, 15.2);
    this.camera.lookAt(0, 0.9, 0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.85);
    key.position.set(12, 20, 10);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 55;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-10, 10, -14);
    this.scene.add(rim);
  }

  private buildColosseum(): void {
    // Extended Snow Ground Plane (zero empty void)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({
        map: this.textures.sidewalkSnow,
        color: 0xcfe4fa,
        roughness: 0.9,
      }),
    );
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.22;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant snow mountains around arena horizon
    const peakGeo = new THREE.ConeGeometry(16, 32, 6);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
      flatShading: true,
    });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, 16);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 68 + (i % 3) * 10;
      _v1.set(Math.cos(a) * r, 13, Math.sin(a) * r);
      _e.set(0, a, 0);
      _q.setFromEuler(_e);
      const sc = 0.85 + (i % 4) * 0.16;
      _s.set(sc * 1.2, sc, sc * 1.2);
      _m4.compose(_v1, _q, _s);
      peaks.setMatrixAt(i, _m4);
    }
    peaks.instanceMatrix.needsUpdate = true;
    peaks.computeBoundingSphere();
    this.scene.add(peaks);

    // Main Circular Temple Stone Arena Platform
    const arenaMat = new THREE.MeshStandardMaterial({
      map: this.textures.templeStone,
      roughness: 0.72,
      metalness: 0.15,
    });
    const arenaDisk = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.2, 0.44, 36), arenaMat);
    arenaDisk.position.y = -0.22;
    arenaDisk.receiveShadow = true;
    this.scene.add(arenaDisk);

    // Gilded Outer Temple Curb Ring
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(11.2, 0.24, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.28,
      }),
    );
    curb.rotation.x = Math.PI * 0.5;
    curb.position.y = 0.04;
    this.scene.add(curb);

    // Glowing Cyan Center Rune Circle
    const centerRune = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.95, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    centerRune.rotation.x = -Math.PI * 0.5;
    centerRune.position.y = 0.025;
    this.scene.add(centerRune);

    // 8 Perimeter Temple Torch Pillars
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const torch = buildTorchPillar(this.textures);
      torch.position.set(Math.cos(a) * 12.1, -0.1, Math.sin(a) * 12.1);
      torch.lookAt(0, 0, 0);
      this.scene.add(torch);
    }

    // Light Snowfall
    const count = this.isSoftwareGl ? 180 : 420;
    this.snowPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.snowPositions[i * 3 + 1] = Math.random() * 18;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        size: 0.28,
        map: this.textures.particleGlow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.snowPoints);
  }

  private buildParticlesAndProjectiles(): void {
    const pCount = 160;
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, pCount);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < pCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -40,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.1,
        r: 1,
        g: 1,
        b: 1,
      });
      _v1.set(0, -40, 0);
      _s.set(0.001, 0.001, 0.001);
      _q.identity();
      _m4.compose(_v1, _q, _s);
      this.particleMesh.setMatrixAt(i, _m4);
      this.particleMesh.setColorAt(i, _c.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Projectile Pool
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 1),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x22d3ee,
          emissiveIntensity: 2.0,
          roughness: 0.1,
        }),
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
        damage: 0,
        color: 0x38bdf8,
        mesh,
      });
    }
  }

  private loadFighters(): void {
    if (this.playerRoot) this.scene.remove(this.playerRoot);
    if (this.enemyRoot) this.scene.remove(this.enemyRoot);

    this.playerRoot = new THREE.Group();
    this.playerMesh = buildPetMesh(this.petId);
    this.playerMesh.scale.setScalar(1.65);
    this.playerRoot.add(this.playerMesh);

    const pShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    pShadow.rotation.x = -Math.PI * 0.5;
    pShadow.position.y = 0.02;
    this.playerRoot.add(pShadow);

    this.playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 28),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.playerRing.rotation.x = -Math.PI * 0.5;
    this.playerRing.position.y = 0.03;
    this.playerRoot.add(this.playerRing);

    this.playerShield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    this.playerShield.position.y = 0.72;
    this.playerShield.visible = false;
    this.playerRoot.add(this.playerShield);

    this.scene.add(this.playerRoot);

    // Enemy AI Pet
    this.enemyRoot = new THREE.Group();
    this.enemyMesh = buildEnemyPetMesh(this.enemyId);
    this.enemyMesh.scale.setScalar(1.12);
    this.enemyRoot.add(this.enemyMesh);

    const eShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      }),
    );
    eShadow.rotation.x = -Math.PI * 0.5;
    eShadow.position.y = 0.02;
    this.enemyRoot.add(eShadow);

    this.enemyRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.enemyRing = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.46, 28), this.enemyRingMat);
    this.enemyRing.rotation.x = -Math.PI * 0.5;
    this.enemyRing.position.y = 0.03;
    this.enemyRoot.add(this.enemyRing);

    this.scene.add(this.enemyRoot);
  }

  public resetMatch(petId: PetId = this.petId, enemyId: EnemyPetId = this.enemyId): void {
    const fightersChanged = petId !== this.petId || enemyId !== this.enemyId;
    this.petId = petId;
    this.enemyId = enemyId;
    if (fightersChanged) {
      this.loadFighters();
    }

    const pDef = PETS.find((p) => p.id === petId) || PETS[0];
    const eDef = ENEMY_PETS.find((e) => e.id === enemyId) || ENEMY_PETS[0];

    this.px = -4.6;
    this.pz = 0.6;
    this.pvx = 0;
    this.pvz = 0;
    this.pFacing = -Math.PI * 0.5;
    this.petHp = pDef.maxHp;
    this.petMaxHp = pDef.maxHp;
    this.petAtk = pDef.atk;
    this.energy = 60;
    this.strikeCooldown = 0;
    this.strikeAnim = 0;
    this.guardTimer = 0;
    this.guardCooldown = 0;
    this.hurtFlash = 0;

    this.ex = 4.6;
    this.ez = -0.6;
    this.evx = 0;
    this.evz = 0;
    this.eFacing = Math.PI * 0.5;
    this.enemyHp = eDef.maxHp;
    this.enemyMaxHp = eDef.maxHp;
    this.enemyAtk = eDef.atk;
    this.enemySpeed = eDef.speed;
    this.enemyReward = eDef.reward;
    this.aiState = 'stalk';
    this.aiTimer = 0.6;
    this.aiRangedCooldown = 2.6;
    this.aiSlowTimer = 0;
    this.enemyLungeAnim = 0;
    this.enemyHurtFlash = 0;

    this.outcome = 'fighting';
    this.statusText = `${pDef.name} vs ${eDef.name} — Move, Strike, Blast & Guard!`;

    for (const pr of this.projectiles) {
      pr.active = false;
      pr.mesh.visible = false;
    }

    this.emitHud();
  }

  public setMoveInput(x: number, z: number): void {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyZ = THREE.MathUtils.clamp(z, -1, 1);
  }

  public strike(): void {
    if (this.outcome !== 'fighting' || this.strikeCooldown > 0) return;
    this.sound?.unlock();
    this.strikeCooldown = 0.38;
    this.strikeAnim = 0.22;

    const dx = this.ex - this.px;
    const dz = this.ez - this.pz;
    const dist = Math.hypot(dx, dz) || 1;

    // Face and dash-lunge slightly toward AI enemy
    this.pFacing = Math.atan2(-dx, -dz);
    this.pvx += (dx / dist) * 10;
    this.pvz += (dz / dist) * 10;

    if (dist <= 3.55) {
      const dmg = this.petAtk + Math.floor(Math.random() * 5);
      this.energy = Math.min(100, this.energy + 28);
      this.damageEnemy(dmg, dx / dist, dz / dist, 7.5, false);
      this.sound?.playCoin(3);
      this.statusText = `Direct Strike! ${dmg} DMG (+28 Energy)`;
    } else {
      this.sound?.playLaneSwitch();
      this.spawnBurst(this.px, 0.5, this.pz, 6, 0x38bdf8, 4, 2, 0.8);
    }
    this.emitHud();
  }

  public useSkill(): void {
    if (this.outcome !== 'fighting' || this.energy < 50) return;
    this.sound?.unlock();
    this.energy -= 50;
    this.strikeAnim = 0.25;
    this.sound?.playTrick();

    const dx = this.ex - this.px;
    const dz = this.ez - this.pz;
    const dist = Math.hypot(dx, dz) || 1;
    this.pFacing = Math.atan2(-dx, -dz);

    const dmg = Math.round(this.petAtk * 1.85) + Math.floor(Math.random() * 6);
    this.spawnProjectile(true, this.px, 0.85, this.pz, (dx / dist) * 17.5, (dz / dist) * 17.5, dmg, 0x22d3ee);
    this.spawnBurst(this.px, 0.8, this.pz, 14, 0x22d3ee, 6, 3, 1.05);
    this.statusText = `Cryo Skill Blast launched!`;
    this.emitHud();
  }

  public guardDash(): void {
    if (this.outcome !== 'fighting' || this.guardCooldown > 0) return;
    this.sound?.unlock();
    this.guardTimer = 0.85;
    this.guardCooldown = 1.65;
    this.sound?.playPowerUp();

    let mx = this.joyX;
    let mz = this.joyZ;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) mz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) mz += 1;

    if (Math.abs(mx) < 0.1 && Math.abs(mz) < 0.1) {
      // Strafe perpendicular away from enemy if stationary
      const dx = this.px - this.ex;
      const dz = this.pz - this.ez;
      const d = Math.hypot(dx, dz) || 1;
      mx = dx / d;
      mz = dz / d;
    } else {
      const m = Math.hypot(mx, mz) || 1;
      mx /= m;
      mz /= m;
    }
    this.pvx = mx * 16;
    this.pvz = mz * 16;
    this.spawnBurst(this.px, 0.35, this.pz, 14, 0x38bdf8, 5, 3, 0.9);
    this.statusText = `Ice Guard & Evade Dash active!`;
    this.emitHud();
  }

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    color: number,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = fromPlayer;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vz = vz;
    slot.life = 1.65;
    slot.damage = damage;
    slot.color = color;
    const mat = slot.mesh.material as THREE.MeshStandardMaterial;
    mat.color.setHex(color);
    mat.emissive.setHex(color);
    slot.mesh.position.set(x, y, z);
    slot.mesh.visible = true;
  }

  private damageEnemy(dmg: number, dirX: number, dirZ: number, knock: number, isSkill: boolean): void {
    this.enemyHp = Math.max(0, this.enemyHp - dmg);
    this.evx += dirX * knock;
    this.evz += dirZ * knock;
    this.enemyHurtFlash = 0.2;
    this.hitstop = isSkill ? 0.05 : 0.03;
    this.shake = isSkill ? 0.38 : 0.22;
    if (isSkill) {
      this.aiSlowTimer = 1.35;
    }
    this.spawnBurst(this.ex, 0.95, this.ez, isSkill ? 24 : 14, isSkill ? 0x22d3ee : 0xfacc15, 7, 5, 1.15);

    if (this.enemyHp <= 0) {
      this.outcome = 'win';
      const eDef = ENEMY_PETS.find((e) => e.id === this.enemyId) || ENEMY_PETS[0];
      this.statusText = `VICTORY! Defeated ${eDef.name} (+${this.enemyReward} Coins)!`;
      this.sound?.playPowerUp();
      this.spawnBurst(this.ex, 1.1, this.ez, 38, 0xfacc15, 10, 8, 1.4);
      this.callbacks.onBattleEnd('win', this.enemyReward);
    }
  }

  private damagePlayer(rawDmg: number, dirX: number, dirZ: number, knock: number): void {
    const guarded = this.guardTimer > 0;
    const dmg = guarded ? Math.max(3, Math.round(rawDmg * 0.28)) : rawDmg;
    this.petHp = Math.max(0, this.petHp - dmg);
    if (guarded) {
      this.petHp = Math.min(this.petMaxHp, this.petHp + 8);
      this.energy = Math.min(100, this.energy + 18);
      this.statusText = `Shield Blocked! Only ${dmg} DMG (+8 HP, +18 Energy)`;
      this.sound?.playPowerUp();
      this.spawnBurst(this.px, 0.85, this.pz, 16, 0x38bdf8, 6, 4, 1.0);
    } else {
      this.pvx += dirX * knock;
      this.pvz += dirZ * knock;
      this.hurtFlash = 0.22;
      this.shake = 0.28;
      this.sound?.playShieldBreak();
      this.statusText = `Enemy hit you for ${dmg} DMG!`;
      this.spawnBurst(this.px, 0.85, this.pz, 16, 0xf43f5e, 6, 4, 1.0);
    }

    if (this.petHp <= 0) {
      this.outcome = 'lose';
      this.statusText = `Defeated in the Arena! Earned +15 consolation coins.`;
      this.sound?.playCrash();
      this.callbacks.onBattleEnd('lose', 15);
    }
    this.emitHud();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hex: number,
    spread: number,
    up: number,
    size: number,
  ): void {
    _c.setHex(hex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.4;
      p.y = y + Math.random() * 0.3;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = Math.random() * spread * 0.65 + up;
      p.vz = (Math.random() - 0.5) * spread;
      p.maxLife = 0.3 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = (0.55 + Math.random() * 0.65) * size;
      p.r = _c.r;
      p.g = _c.g;
      p.b = _c.b;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyJ' || e.code === 'Space') {
      e.preventDefault();
      this.strike();
    } else if (e.code === 'KeyK' || e.code === 'KeyE') {
      e.preventDefault();
      this.useSkill();
    } else if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.guardDash();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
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

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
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
      if (this.disposed) {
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
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.hitstop > 0) {
      this.hitstop -= dt;
    } else {
      this.updateSimulation(dt);
    }

    this.updateSnowAndParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateSimulation(dt: number): void {
    if (this.strikeCooldown > 0) this.strikeCooldown = Math.max(0, this.strikeCooldown - dt);
    if (this.strikeAnim > 0) this.strikeAnim = Math.max(0, this.strikeAnim - dt);
    if (this.guardTimer > 0) this.guardTimer = Math.max(0, this.guardTimer - dt);
    if (this.guardCooldown > 0) this.guardCooldown = Math.max(0, this.guardCooldown - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.enemyLungeAnim > 0) this.enemyLungeAnim = Math.max(0, this.enemyLungeAnim - dt);
    if (this.enemyHurtFlash > 0) this.enemyHurtFlash = Math.max(0, this.enemyHurtFlash - dt);
    if (this.aiSlowTimer > 0) this.aiSlowTimer = Math.max(0, this.aiSlowTimer - dt);
    if (this.aiRangedCooldown > 0) this.aiRangedCooldown = Math.max(0, this.aiRangedCooldown - dt);

    if (this.outcome === 'fighting') {
      // Passive energy trickle
      this.energy = Math.min(100, this.energy + dt * 5.5);

      // 1. Player Movement (Joystick + Keyboard)
      let mx = this.joyX;
      let mz = this.joyZ;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) mz -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) mz += 1;

      const mag = Math.hypot(mx, mz);
      const moveSpeed = 8.4;
      if (mag > 0.08) {
        const nx = mx / Math.max(1, mag);
        const nz = mz / Math.max(1, mag);
        this.pvx = THREE.MathUtils.damp(this.pvx, nx * moveSpeed, 14, dt);
        this.pvz = THREE.MathUtils.damp(this.pvz, nz * moveSpeed, 14, dt);
        this.pFacing = Math.atan2(-nx, -nz);
      } else {
        this.pvx = THREE.MathUtils.damp(this.pvx, 0, 12, dt);
        this.pvz = THREE.MathUtils.damp(this.pvz, 0, 12, dt);
      }

      this.px += this.pvx * dt;
      this.pz += this.pvz * dt;
      const pRad = Math.hypot(this.px, this.pz);
      if (pRad > ARENA_RADIUS) {
        this.px = (this.px / pRad) * ARENA_RADIUS;
        this.pz = (this.pz / pRad) * ARENA_RADIUS;
      }

      // 2. Enemy AI State Machine
      this.updateEnemyAI(dt);

      // Keep fighters from overlapping completely
      const sepX = this.ex - this.px;
      const sepZ = this.ez - this.pz;
      const sepDist = Math.hypot(sepX, sepZ) || 0.01;
      if (sepDist < 1.55) {
        const push = (1.55 - sepDist) * 0.5;
        this.px -= (sepX / sepDist) * push;
        this.pz -= (sepZ / sepDist) * push;
        this.ex += (sepX / sepDist) * push;
        this.ez += (sepZ / sepDist) * push;
      }

      // 3. Projectiles
      for (const pr of this.projectiles) {
        if (!pr.active) continue;
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.z += pr.vz * dt;
        pr.mesh.position.set(pr.x, pr.y, pr.z);
        pr.mesh.rotation.y += dt * 10;
        pr.mesh.rotation.x += dt * 8;

        if (Math.random() < 0.55) {
          this.spawnBurst(pr.x, pr.y, pr.z, 1, pr.color, 1.5, 0.5, 0.55);
        }

        const hitDist = pr.fromPlayer
          ? Math.hypot(pr.x - this.ex, pr.z - this.ez)
          : Math.hypot(pr.x - this.px, pr.z - this.pz);

        if (hitDist < 1.35) {
          pr.active = false;
          pr.mesh.visible = false;
          if (pr.fromPlayer) {
            const dLen = Math.hypot(pr.vx, pr.vz) || 1;
            this.damageEnemy(pr.damage, pr.vx / dLen, pr.vz / dLen, 10, true);
            this.statusText = `Cryo Blast hit for ${pr.damage} DMG!`;
          } else {
            const dLen = Math.hypot(pr.vx, pr.vz) || 1;
            this.damagePlayer(pr.damage, pr.vx / dLen, pr.vz / dLen, 8);
          }
          continue;
        }

        if (pr.life <= 0 || Math.hypot(pr.x, pr.z) > ARENA_RADIUS + 2.5) {
          pr.active = false;
          pr.mesh.visible = false;
        }
      }
    }

    // 4. Visual transforms & animations
    const pMoving = Math.hypot(this.pvx, this.pvz) > 0.6;
    const pBob = pMoving ? Math.abs(Math.sin(this.elapsed * 14)) * 0.22 : Math.sin(this.elapsed * 3.5) * 0.06;
    this.playerRoot.position.set(this.px, 0, this.pz);
    this.playerMesh.position.y = pBob + (this.petId === 'dragon' ? 0.25 : 0);
    this.playerMesh.rotation.y = this.pFacing;
    this.playerMesh.rotation.x = this.strikeAnim > 0 ? -0.35 : 0;
    this.playerShield.visible = this.guardTimer > 0;
    this.playerShield.rotation.y += dt * 2.4;
    this.playerRoot.visible = this.hurtFlash <= 0 || Math.floor(this.hurtFlash * 25) % 2 === 0;

    const eMoving = Math.hypot(this.evx, this.evz) > 0.5;
    const eBob = eMoving ? Math.abs(Math.sin(this.elapsed * 11)) * 0.18 : Math.sin(this.elapsed * 3) * 0.05;
    this.enemyRoot.position.set(this.ex, 0, this.ez);
    this.enemyMesh.position.y = eBob + (this.aiState === 'windup' ? 0.28 : 0);
    this.enemyMesh.rotation.y = this.eFacing;
    this.enemyMesh.rotation.x = this.aiState === 'windup' ? 0.28 : this.enemyLungeAnim > 0 ? -0.38 : 0;
    this.enemyRoot.visible = this.enemyHurtFlash <= 0 || Math.floor(this.enemyHurtFlash * 25) % 2 === 0;

    if (this.aiState === 'windup') {
      this.enemyRingMat.color.setHex(0xfacc15);
    } else if (this.aiState === 'ranged_windup') {
      this.enemyRingMat.color.setHex(0x38bdf8);
    } else {
      this.enemyRingMat.color.setHex(0xf43f5e);
    }

    // Dynamic midpoint camera keeping both fighters in frame
    const midX = (this.px + this.ex) * 0.35;
    const midZ = (this.pz + this.ez) * 0.35;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, midX, 6, dt) + sx;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 10.4, 6, dt) + sy;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, midZ + 14.8, 6, dt);
    this.camera.lookAt(midX * 0.65, 0.85, midZ * 0.65);

    this.hudSync += dt;
    if (this.hudSync >= 0.07) {
      this.hudSync = 0;
      this.emitHud();
    }
  }

  private updateEnemyAI(dt: number): void {
    const dx = this.px - this.ex;
    const dz = this.pz - this.ez;
    const dist = Math.hypot(dx, dz) || 0.01;
    const nx = dx / dist;
    const nz = dz / dist;
    const spd = this.enemySpeed * (this.aiSlowTimer > 0 ? 0.55 : 1);

    this.eFacing = Math.atan2(-nx, -nz);
    this.aiTimer -= dt;

    if (this.aiState === 'stalk') {
      // Approach while subtly weaving
      const weave = Math.sin(this.elapsed * 2.5) * 0.35 * this.aiCircleDir;
      const vx = (nx - nz * weave) * spd;
      const vz = (nz + nx * weave) * spd;
      this.evx = THREE.MathUtils.damp(this.evx, vx, 8, dt);
      this.evz = THREE.MathUtils.damp(this.evz, vz, 8, dt);

      if (dist < 2.8) {
        this.aiState = 'windup';
        this.aiTimer = 0.44;
      } else if (dist > 4.6 && this.aiRangedCooldown <= 0) {
        this.aiState = 'ranged_windup';
        this.aiTimer = 0.52;
      } else if (this.aiTimer <= 0) {
        this.aiState = 'circle';
        this.aiTimer = 0.75;
        this.aiCircleDir *= -1;
      }
    } else if (this.aiState === 'circle') {
      const tx = -nz * this.aiCircleDir * spd * 0.9;
      const tz = nx * this.aiCircleDir * spd * 0.9;
      this.evx = THREE.MathUtils.damp(this.evx, tx, 9, dt);
      this.evz = THREE.MathUtils.damp(this.evz, tz, 9, dt);
      if (this.aiTimer <= 0) {
        this.aiState = dist < 3.0 ? 'windup' : 'stalk';
        this.aiTimer = this.aiState === 'windup' ? 0.42 : 1.3;
      }
    } else if (this.aiState === 'windup') {
      // Telegraph melee strike
      this.evx = THREE.MathUtils.damp(this.evx, 0, 12, dt);
      this.evz = THREE.MathUtils.damp(this.evz, 0, 12, dt);
      if (this.aiTimer <= 0) {
        // Execute melee lunge!
        this.enemyLungeAnim = 0.24;
        this.evx = nx * 13.5;
        this.evz = nz * 13.5;
        if (dist < 3.35) {
          const dmg = this.enemyAtk + Math.floor(Math.random() * 4);
          this.damagePlayer(dmg, nx, nz, 8.5);
        }
        this.aiState = 'retreat';
        this.aiTimer = 0.65;
      }
    } else if (this.aiState === 'ranged_windup') {
      this.evx = THREE.MathUtils.damp(this.evx, 0, 12, dt);
      this.evz = THREE.MathUtils.damp(this.evz, 0, 12, dt);
      if (this.aiTimer <= 0) {
        const dmg = Math.round(this.enemyAtk * 0.9);
        const col = this.enemyId === 'lynx' ? 0xe879f9 : this.enemyId === 'yeti' ? 0xfacc15 : 0x38bdf8;
        this.spawnProjectile(false, this.ex, 0.9, this.ez, nx * 13.5, nz * 13.5, dmg, col);
        this.sound?.playLaneSwitch();
        this.aiRangedCooldown = 3.2;
        this.aiState = 'stalk';
        this.aiTimer = 1.1;
      }
    } else if (this.aiState === 'retreat') {
      this.evx = THREE.MathUtils.damp(this.evx, -nx * spd * 0.85, 8, dt);
      this.evz = THREE.MathUtils.damp(this.evz, -nz * spd * 0.85, 8, dt);
      if (this.aiTimer <= 0) {
        this.aiState = 'stalk';
        this.aiTimer = 1.4;
      }
    }

    this.ex += this.evx * dt;
    this.ez += this.evz * dt;
    const eRad = Math.hypot(this.ex, this.ez);
    if (eRad > ARENA_RADIUS) {
      this.ex = (this.ex / eRad) * ARENA_RADIUS;
      this.ez = (this.ez / eRad) * ARENA_RADIUS;
    }
  }

  private updateSnowAndParticles(dt: number): void {
    const pos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = this.snowPositions;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += Math.sin(this.elapsed + i) * 0.5 * dt;
      arr[i + 1] -= 2.8 * dt;
      if (arr[i + 1] < 0) arr[i + 1] = 18;
    }
    pos.needsUpdate = true;

    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _v1.set(0, -40, 0);
        _s.set(0.001, 0.001, 0.001);
        _q.identity();
        _m4.compose(_v1, _q, _s);
        this.particleMesh.setMatrixAt(i, _m4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const sc = p.size * (p.life / p.maxLife);
      _v1.set(p.x, p.y, p.z);
      _e.set(p.life * 6, p.life * 4, 0);
      _q.setFromEuler(_e);
      _s.set(sc, sc, sc);
      _m4.compose(_v1, _q, _s);
      this.particleMesh.setMatrixAt(i, _m4);
      _c.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, _c);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      petHp: this.petHp,
      petMaxHp: this.petMaxHp,
      enemyHp: this.enemyHp,
      enemyMaxHp: this.enemyMaxHp,
      energy: Math.floor(this.energy),
      guardCooldown: Math.max(0, Number(this.guardCooldown.toFixed(1))),
      skillReady: this.energy >= 50,
      guardActive: this.guardTimer > 0,
      enemyTelegraph:
        this.aiState === 'windup' ? 'melee' : this.aiState === 'ranged_windup' ? 'ranged' : 'none',
      outcome: this.outcome,
      statusText: this.statusText,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.textures.dispose();
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose();
    const el = this.renderer.domElement;
    if (el.parentElement === this.container) {
      this.container.removeChild(el);
    }
  }
}
