import * as THREE from 'three';
import { BotAI, BotEntityState, SmokeSphere } from './botAI';
import { CharacterRig } from './characterRig';
import { DinoRig } from './dinoRig';
import {
  BOMB_SITES,
  COLLIDABLE_BOXES,
  ENV_ROCKS,
  ENV_TREES,
  getBombSiteAt,
  getFloorHeightAt,
  MAP_BOXES,
  MAP_DEPTH,
  MAP_HALF_D,
  MAP_HALF_W,
  MAP_RAMPS,
  MAP_WIDTH,
  MaterialType,
  NEON_SIGNS,
  NeonSign,
  raycastMapBoxes,
  SPAWN_POINTS,
} from './mapData';
import { MultiplayerManager } from './network';
import { SoundEngine } from './sound';
import {
  AnimState,
  BuyItem,
  GameMode,
  HitZone,
  KillFeedItem,
  NetPacket,
  PlayerSnapshot,
  RoundPhase,
  Team,
  Vec3,
  WeaponId,
} from './types';
import {
  canBuyWeapon,
  DEFUSE_KIT_PRICE,
  DINOSAUR_PRICE,
  getStarterPistol,
  HELMET_UPGRADE_PRICE,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  WEAPONS,
} from './weapons';
import { FirstPersonViewModel } from './viewModel';
import { useGameStore } from '@/store/gameStore';
import { GameSettings, useSettingsStore } from '@/store/settingsStore';

export interface EngineConfig {
  container: HTMLElement;
  playerName: string;
  team: Team;
  mode: GameMode;
  roomCode: string;
  botsPerTeam: number;
  maxRounds: number;
}

interface InternalActor extends PlayerSnapshot {
  velX: number;
  velY: number;
  velZ: number;
  grounded: boolean;
  fireCooldown: number;
  reloadTimer: number;
  magAmmo: Partial<Record<WeaponId, number>>;
  reserveAmmo: Partial<Record<WeaponId, number>>;
  inventory: WeaponId[];
  rig: CharacterRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
  shootFlashTimer: number;
  botState?: BotEntityState;
  botPlantProgress: number;
  botDefuseProgress: number;
}

interface ActiveTracer {
  obj: THREE.Object3D;
  mat: THREE.LineBasicMaterial | THREE.MeshBasicMaterial;
  geo: THREE.BufferGeometry;
  life: number;
  maxLife: number;
}

interface ActiveDino {
  id: string;
  ownerId: string;
  team: Team;
  pos: Vec3;
  velX: number;
  velZ: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  biteCooldown: number;
  deathTimer: number;
  rig: DinoRig;
}

interface ActiveSmoke {
  group: THREE.Group;
  canister: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  age: number;
  maxAge: number;
  puffs: { mesh: THREE.Mesh; baseOffset: THREE.Vector3; phase: number; rotSpeed: number }[];
}

interface ActiveGrenade {
  kind: 'smoke' | 'flash' | 'he';
  senderId: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  bounces: number;
  trailTimer: number;
}

interface ActiveExplosion {
  core: THREE.Mesh;
  ring: THREE.Mesh;
  light: THREE.PointLight;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface ActiveSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ActiveCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const BOT_NAMES_CT = ['Viper', 'Frost', 'Kestrel', 'Aegis', 'Cipher'];
const BOT_NAMES_T = ['Raze', 'Dune', 'Kobra', 'Sable', 'Apex'];

const PLAYER_RADIUS = 0.46;
const STAND_EYE_HEIGHT = 1.62;
const CROUCH_EYE_HEIGHT = 1.08;
const GRAVITY = 21;
const JUMP_VELOCITY = 7.6;

const FREEZE_TIME = 5.0;
const ROUND_TIME = 180.0;
const BOMB_DURATION = 45.0;
const ROUND_END_TIME = 4.0;
const PLANT_DURATION = 3.2;
const DEFUSE_WITH_KIT = 4.0;
const DEFUSE_NO_KIT = 8.0;
const MAX_DECALS = 45;

const DAY_NIGHT_CYCLE_SECONDS = 240;

function createDynamicSkyDome(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x2e74c0) },
      uHorizonColor: { value: new THREE.Color(0xbcd8ee) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float grad = smoothstep(0.45, 0.92, h);
        vec3 col = mix(uHorizonColor, uZenithColor, grad);

        // Glowing sun / moon disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunDisc = smoothstep(0.9965, 0.9988, sunDot);
        float sunHalo = pow(sunDot, 22.0) * mix(0.65, 0.25, uNightFactor);
        vec3 discCol = mix(vec3(1.0, 0.97, 0.85), vec3(0.82, 0.92, 1.0), uNightFactor);
        col += discCol * (sunDisc * 1.4 + sunHalo);

        // Subtle stars appearing at dusk/night
        if (dir.y > 0.08 && uNightFactor > 0.15) {
          vec2 starUv = floor(dir.xz / (dir.y + 0.15) * 140.0);
          float s = hash(starUv);
          if (s > 0.9945) {
            col += vec3(0.88, 0.94, 1.0) * smoothstep(0.15, 0.9, uNightFactor) * (0.4 + 0.6 * fract(s * 97.3));
          }
        }

        // Distant cyberpunk skyline silhouette near horizon
        float angle = atan(dir.z, dir.x);
        float colIdx = floor((angle + 3.14159) * 16.0);
        float bldgH = 0.02 + 0.12 * hash(vec2(colIdx, 1.7));
        if (dir.y < bldgH && dir.y > -0.08) {
          vec3 cityCol = mix(vec3(0.42, 0.52, 0.64), vec3(0.03, 0.05, 0.1), uNightFactor);
          // Tiny neon windows glow at dusk/night
          float win = step(0.72, fract(dir.y * 120.0)) * step(0.62, hash(vec2(floor(angle * 160.0), floor(dir.y * 120.0))));
          vec3 neon = hash(vec2(colIdx, 9.1)) > 0.5 ? vec3(0.13, 0.83, 0.93) : vec3(0.95, 0.25, 0.45);
          col = cityCol + neon * win * smoothstep(0.25, 0.95, uNightFactor) * 0.85;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(235, 32, 20), material);
  return { mesh, material };
}

function createNeonSignMesh(sign: NeonSign): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(6, 12, 26, 0.92)';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = sign.color;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.shadowColor = sign.color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign.text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sign.width, sign.height), mat);
  mesh.position.set(sign.x, sign.y, sign.z);
  mesh.rotation.y = sign.rotY;
  return mesh;
}

function createCyberPBRTextureSet(type: MaterialType | 'ground', maxAniso: number): PBRTextureSet {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  diffCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  diffCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const dCtx = diffCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);

  if (type === 'ground') {
    // Mid-dark weathered street asphalt with crisp tile seams
    dCtx.fillStyle = '#4a5568';
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b0b0b0';
    rCtx.fillRect(0, 0, size, size);
    dCtx.strokeStyle = 'rgba(34,211,238,0.22)';
    bCtx.strokeStyle = '#303030';
    dCtx.lineWidth = bCtx.lineWidth = 4;
    for (let i = 0; i <= size; i += 128) {
      dCtx.beginPath();
      dCtx.moveTo(i, 0);
      dCtx.lineTo(i, size);
      dCtx.moveTo(0, i);
      dCtx.lineTo(size, i);
      dCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.moveTo(0, i);
      bCtx.lineTo(size, i);
      bCtx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const s = 4 + Math.random() * 14;
      dCtx.fillStyle = i % 2 === 0 ? 'rgba(100,116,139,0.28)' : 'rgba(51,65,85,0.25)';
      dCtx.fillRect(x, y, s, s);
      rCtx.fillStyle = i % 3 === 0 ? 'rgba(90,90,90,0.2)' : 'rgba(180,180,180,0.16)';
      rCtx.fillRect(x, y, s, s);
    }
  } else if (type === 'crate') {
    // Tactical industrial gray-blue alloy crate with cyan/amber LED strips
    dCtx.fillStyle = '#58697f';
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#909090';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        dCtx.fillStyle = ((x + y) / 32) % 2 === 0 ? 'rgba(148,163,184,0.28)' : 'rgba(30,41,59,0.22)';
        dCtx.fillRect(x, y, 32, 32);
      }
    }
    dCtx.strokeStyle = '#334155';
    bCtx.strokeStyle = '#f0f0f0';
    dCtx.lineWidth = bCtx.lineWidth = 30;
    dCtx.strokeRect(15, 15, size - 30, size - 30);
    bCtx.strokeRect(15, 15, size - 30, size - 30);
    dCtx.fillStyle = '#22d3ee';
    dCtx.fillRect(40, 240, size - 80, 14);
    dCtx.fillStyle = '#f59e0b';
    dCtx.fillRect(40, 264, 140, 8);
  } else if (type === 'siteA' || type === 'siteB') {
    const isA = type === 'siteA';
    dCtx.fillStyle = isA ? '#7c4a15' : '#164e63';
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, size, size);
    dCtx.strokeStyle = isA ? '#f59e0b' : '#22d3ee';
    dCtx.lineWidth = 24;
    dCtx.strokeRect(18, 18, size - 36, size - 36);
    dCtx.fillStyle = isA ? 'rgba(251,191,36,0.45)' : 'rgba(34,211,238,0.45)';
    for (let i = 42; i < size - 42; i += 48) {
      dCtx.fillRect(i, 36, 22, 16);
      dCtx.fillRect(i, size - 52, 22, 16);
    }
    dCtx.fillStyle = isA ? '#fde047' : '#67e8f9';
    dCtx.font = 'bold 280px sans-serif';
    dCtx.textAlign = 'center';
    dCtx.textBaseline = 'middle';
    dCtx.fillText(isA ? 'A' : 'B', 256, 270);
  } else if (type === 'metal') {
    dCtx.fillStyle = '#5b6b80';
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#707070';
    rCtx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 64) {
      dCtx.fillStyle = x % 128 === 0 ? 'rgba(226,232,240,0.14)' : 'rgba(15,23,42,0.14)';
      dCtx.fillRect(x, 0, 64, size);
      bCtx.fillStyle = x % 128 === 0 ? '#a8a8a8' : '#686868';
      bCtx.fillRect(x, 0, 64, size);
    }
    dCtx.fillStyle = 'rgba(244,63,94,0.75)';
    dCtx.fillRect(0, size - 26, size, 12);
    dCtx.fillStyle = 'rgba(34,211,238,0.7)';
    dCtx.fillRect(0, 14, size, 8);
  } else {
    // Sleek light-to-mid futuristic concrete/titanium panels (bright in daylight, moody at night)
    dCtx.fillStyle = type === 'concrete' ? '#8b9cb3' : '#7c8ea6';
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);
    dCtx.strokeStyle = 'rgba(30,41,59,0.52)';
    bCtx.strokeStyle = '#303030';
    dCtx.lineWidth = bCtx.lineWidth = 4;
    for (let y = 0; y <= size; y += 128) {
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      dCtx.lineTo(size, y);
      dCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.stroke();
    }
    for (let x = 0; x <= size; x += 128) {
      dCtx.beginPath();
      dCtx.moveTo(x, 0);
      dCtx.lineTo(x, size);
      dCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x, size);
      bCtx.stroke();
    }
    // Crisp architectural weathering & subtle cyan/rose trim strip
    const wGrad = dCtx.createLinearGradient(0, 0, 0, size);
    wGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
    wGrad.addColorStop(0.75, 'rgba(0,0,0,0)');
    wGrad.addColorStop(1, 'rgba(15,23,42,0.18)');
    dCtx.fillStyle = wGrad;
    dCtx.fillRect(0, 0, size, size);
    dCtx.fillStyle = type === 'concrete' ? 'rgba(34,211,238,0.5)' : 'rgba(244,63,94,0.38)';
    dCtx.fillRect(0, size - 18, size, 6);
  }

  const finalize = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: finalize(diffCanvas, true),
    bumpMap: finalize(bumpCanvas, false),
    roughnessMap: finalize(roughCanvas, false),
  };
}

function buildGrenadeProjectileMesh(kind: 'smoke' | 'flash' | 'he'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'he') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x334138, roughness: 0.3, metalness: 0.7 })
    );
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.014, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    g.add(body, band);
  } else {
    const isFlash = kind === 'flash';
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.19, 14),
      new THREE.MeshStandardMaterial({
        color: isFlash ? 0xe2e8f0 : 0x334155,
        roughness: 0.25,
        metalness: 0.72,
      })
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.063, 0.063, 0.032, 14),
      new THREE.MeshBasicMaterial({ color: isFlash ? 0x22d3ee : 0x22c55e })
    );
    g.add(body, band);
  }
  return g;
}

export class GameEngine {
  private readonly cfg: EngineConfig;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly flashlight: THREE.SpotLight;
  private readonly ambientNeonLights: { light: THREE.PointLight; nightIntensity: number }[] = [];
  private readonly nightNeonStrips: { mat: THREE.MeshBasicMaterial; baseOpacity: number; phase: number }[] = [];
  private neonPulseTime = 0;
  private readonly sound = new SoundEngine();
  private readonly botAI = new BotAI();
  private readonly net: MultiplayerManager;
  private readonly viewModel: FirstPersonViewModel;
  private readonly raycaster = new THREE.Raycaster();

  private readonly mapColliders: THREE.Mesh[] = [];
  private readonly actors = new Map<string, InternalActor>();
  private readonly dinos: ActiveDino[] = [];
  private readonly tracers: ActiveTracer[] = [];
  private readonly smokes: ActiveSmoke[] = [];
  private readonly grenades: ActiveGrenade[] = [];
  private readonly explosions: ActiveExplosion[] = [];
  private readonly sparks: ActiveSpark[] = [];
  private readonly casings: ActiveCasing[] = [];
  private readonly decals: THREE.Mesh[] = [];
  private readonly dustPoints: THREE.Points;
  private readonly bombMesh: THREE.Group;
  private readonly bombLed: THREE.Mesh;

  private readonly decalGeo = new THREE.CircleGeometry(0.055, 8);
  private readonly decalMat = new THREE.MeshBasicMaterial({
    color: 0x090d16,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  private readonly casingGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.036, 6);
  private readonly casingMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.88, roughness: 0.22 });

  private localId: string;
  private rafId: number | null = null;
  private lastTime = 0;
  private disposed = false;

  private settings: GameSettings;
  private unsubSettings: () => void;

  private keys = new Set<string>();
  private mouseDown = false;
  private isLocked = false;
  private hasDeployed = false;
  private yaw = 0;
  private pitch = 0;
  private recoilOffsetPitch = 0;
  private cameraShake = 0;
  private currentEyeHeight = STAND_EYE_HEIGHT;
  private localVelX = 0;
  private localVelZ = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private landingDip = 0;
  private wasGrounded = true;
  private currentSpread = 0.005;
  private currentFov = 90;
  private isScoped = false;
  private isAds = false;
  private flashAlpha = 0;
  private damageFlash = 0;
  private damageAngle = 0;
  private damageBarTimer = 0;
  private lastDamageTaken = 0;
  private footstepTimer = 0;
  private spectateIndex = 0;
  private knifeCooldown = 0;

  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Dynamic Day -> Sunset -> Night cycle & Tactical Flashlight
  private timeOfDay = 0.0; // starts in bright DAYTIME
  private timePhase: 'DAY' | 'DUSK' | 'NIGHT' = 'DAY';
  private flashlightOn = false;
  private flashlightManualOverride = false;
  private autoFlashlightAnnounced = false;

  private phase: RoundPhase = 'FREEZE';
  private phaseTimer = FREEZE_TIME;
  private bombTimer = BOMB_DURATION;
  private bombBeepTimer = 0.9;
  private bombPlantedSite: 'A' | 'B' | null = null;
  private bombPos: THREE.Vector3 | null = null;
  private plantProgress = 0;
  private defuseProgress = 0;
  private defuseSecondsLeft = 0;
  private ctScore = 0;
  private tScore = 0;
  private roundNumber = 1;
  private ctLossStreak = 0;
  private tLossStreak = 0;
  private matchWinner: Team | null = null;
  private announcement = 'ROUND 1 — PISTOL ROUND';
  private killfeed: KillFeedItem[] = [];
  private networkSyncTimer = 0;
  private hudSyncTimer = 0;
  private hitmarkerState = { active: false, headshot: false, kill: false, timestamp: 0 };

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;

  constructor(cfg: EngineConfig) {
    this.cfg = cfg;
    this.localId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.settings = { ...useSettingsStore.getState() };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbcd8ee);
    this.scene.fog = new THREE.FogExp2(0xbfd8ee, 0.0055);
    const sky = createDynamicSkyDome();
    this.skyMaterial = sky.material;
    this.scene.add(sky.mesh);

    const width = Math.max(1, cfg.container.clientWidth);
    const height = Math.max(1, cfg.container.clientHeight);
    this.currentFov = this.settings.fov;
    this.camera = new THREE.PerspectiveCamera(this.currentFov, width / height, 0.05, 340);
    this.scene.add(this.camera);

    // Weapon-mounted Tactical Flashlight (SpotLight attached to camera)
    this.flashlight = new THREE.SpotLight(0xeef8ff, 0, 52, Math.PI / 5.2, 0.48, 1.3);
    this.flashlight.position.set(0.22, -0.1, -0.35);
    this.flashlight.target.position.set(0.0, -0.05, -14);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = this.settings.shadowQuality !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    cfg.container.appendChild(this.renderer.domElement);

    // Dynamic lighting rig (starts bright daytime -> sunset -> night)
    this.ambientLight = new THREE.AmbientLight(0xdceeff, 0.95);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xe8f4ff, 0x6b7c93, 1.35);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff8eb, 2.4);
    this.sunLight.position.set(34, 58, 28);
    this.sunLight.castShadow = this.settings.shadowQuality !== 'off';
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-32, 24, -26);
    this.scene.add(this.rimLight);

    // Subtle close-range fill light on camera so POV hands, fingers & weapon always read clearly
    const cameraFillLight = new THREE.PointLight(0xffffff, 0.85, 2.8);
    cameraFillLight.position.set(0, 0.15, -0.1);
    this.camera.add(cameraFillLight);

    // Neon cyber particles floating in air
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * MAP_WIDTH;
      motePos[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * MAP_DEPTH;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.14, transparent: true, opacity: 0.55 })
    );
    this.dustPoints.visible = this.settings.particlesEnabled;
    this.scene.add(this.dustPoints);

    this.applySettings(this.settings);
    this.unsubSettings = useSettingsStore.subscribe((next) => {
      this.applySettings(next);
    });

    this.viewModel = new FirstPersonViewModel(cfg.team);
    this.viewModel.setSkin(this.settings.weaponSkin);
    this.camera.add(this.viewModel.root);

    this.buildMap();

    // Planted C4 3D mesh
    this.bombMesh = new THREE.Group();
    const c4Body = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.5 })
    );
    const keypad = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.03, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    keypad.position.set(0.05, 0.08, 0);
    this.bombLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    this.bombLed.position.set(-0.08, 0.09, 0);
    this.bombMesh.add(c4Body, keypad, this.bombLed);
    this.bombMesh.visible = false;
    this.scene.add(this.bombMesh);

    this.initRoster();

    // Reset HUD store BEFORE connecting network so 'SOLO + BOTS' / 'HOSTING LIVE' isn't overwritten
    useGameStore.getState().resetStore();
    useGameStore.getState().setHUD({
      team: cfg.team,
      maxRounds: cfg.maxRounds,
      roomCode: cfg.roomCode,
      botsPerTeam: cfg.botsPerTeam,
    });

    this.net = new MultiplayerManager(cfg.mode, cfg.roomCode, {
      onStatusChange: (status, code) => {
        useGameStore.getState().setHUD({ networkStatus: status, roomCode: code });
      },
      onPacket: (packet, fromPeerId) => this.handlePacket(packet, fromPeerId),
      onPeerDisconnected: (peerId) => this.handlePeerDisconnected(peerId),
    });
    this.net.connect().then(() => {
      if (cfg.mode === 'client') {
        this.net.sendToHost({
          type: 'join',
          playerId: this.localId,
          name: cfg.playerName,
          team: cfg.team,
        });
      }
    });

    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => this.handleMouseUp(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => e.preventDefault();
    this.onPointerLockChangeBound = () => {
      const nowLocked = document.pointerLockElement === this.renderer.domElement;
      this.isLocked = nowLocked;
      if (nowLocked) {
        this.hasDeployed = true;
        useGameStore.getState().setHUD({
          isLocked: true,
          hasDeployed: true,
          pauseMenuOpen: false,
          settingsOpen: false,
          buyMenuOpen: false,
        });
      } else {
        this.mouseDown = false;
        this.keys.clear();
        const st = useGameStore.getState();
        const shouldOpenPause = this.hasDeployed && !st.buyMenuOpen && this.phase !== 'MATCH_END';
        st.setHUD({
          isLocked: false,
          pauseMenuOpen: shouldOpenPause ? true : st.pauseMenuOpen,
        });
      }
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    document.addEventListener('mouseup', this.onMouseUpBound);
    document.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);

    // Apply frame-1 bright daytime lighting immediately
    this.updateDayNightCycle(0);
    this.startRound(1);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public applySettings(next: GameSettings): void {
    const prevShadows = this.settings.shadowQuality;
    this.settings = { ...next };

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, next.pixelRatio));
    this.sound.setVolume(next.masterVolume);
    this.sound.setMuted(next.muted);
    this.dustPoints.visible = next.particlesEnabled;
    if (this.viewModel) {
      this.viewModel.setSkin(next.weaponSkin);
    }

    if (next.shadowQuality !== prevShadows) {
      const enabled = next.shadowQuality !== 'off';
      this.renderer.shadowMap.enabled = enabled;
      this.sunLight.castShadow = enabled;
      if (enabled) {
        const res = next.shadowQuality === 'ultra' ? 4096 : next.shadowQuality === 'high' ? 2048 : 1024;
        this.sunLight.shadow.mapSize.set(res, res);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (mat && !Array.isArray(mat)) mat.needsUpdate = true;
        }
      });
    }

    if (!next.decalsEnabled && this.decals.length > 0) {
      while (this.decals.length > 0) {
        const dec = this.decals.pop()!;
        this.scene.remove(dec);
      }
    }
  }

  private buildMap(): void {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const pbrCache: Record<string, PBRTextureSet> = {
      ground: createCyberPBRTextureSet('ground', maxAniso),
      sandstone: createCyberPBRTextureSet('sandstone', maxAniso),
      concrete: createCyberPBRTextureSet('concrete', maxAniso),
      wall: createCyberPBRTextureSet('wall', maxAniso),
      crate: createCyberPBRTextureSet('crate', maxAniso),
      metal: createCyberPBRTextureSet('metal', maxAniso),
      siteA: createCyberPBRTextureSet('siteA', maxAniso),
      siteB: createCyberPBRTextureSet('siteB', maxAniso),
    };
    pbrCache.ground.map.repeat.set(16, 18);
    pbrCache.ground.bumpMap.repeat.set(16, 18);
    pbrCache.ground.roughnessMap.repeat.set(16, 18);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_WIDTH + 8, MAP_DEPTH + 8),
      new THREE.MeshStandardMaterial({
        map: pbrCache.ground.map,
        bumpMap: pbrCache.ground.bumpMap,
        bumpScale: 0.06,
        roughnessMap: pbrCache.ground.roughnessMap,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    for (const box of MAP_BOXES) {
      const set = pbrCache[box.materialType];
      const geo = new THREE.BoxGeometry(box.w, box.h, box.d);
      const mat = new THREE.MeshStandardMaterial({
        map: set.map,
        bumpMap: set.bumpMap,
        bumpScale: box.materialType === 'metal' ? 0.08 : 0.05,
        roughnessMap: set.roughnessMap,
        color: 0xffffff,
        roughness: box.materialType === 'metal' ? 0.42 : 0.72,
        metalness: box.materialType === 'metal' ? 0.35 : 0.12,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.x, box.y, box.z);
      mesh.castShadow = box.collidable !== false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      if (box.collidable !== false) {
        this.mapColliders.push(mesh);
      }
    }

    // Build glowing futuristic interior stair steps along MAP_RAMPS
    for (const r of MAP_RAMPS) {
      const steps = 14;
      const w = r.maxX - r.minX;
      const d = (r.maxZ - r.minZ) / steps;
      const stepMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.72,
      });
      const glowMat = new THREE.MeshBasicMaterial({ color: r.color });

      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const stepTop = r.yStart + (r.yEnd - r.yStart) * t;
        const z = r.minZ + (i + 0.5) * d;
        const stepH = Math.max(0.18, stepTop);
        const tread = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d + 0.08), stepMat);
        tread.position.set((r.minX + r.maxX) / 2, stepH - 0.07, z);
        tread.receiveShadow = true;
        tread.castShadow = true;
        this.scene.add(tread);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.03, 0.06), glowMat);
        strip.position.set((r.minX + r.maxX) / 2, stepH + 0.01, z + d * 0.4);
        this.scene.add(strip);
      }
    }

    // Glowing Neon Signs on Buildings & Sites
    for (const sign of NEON_SIGNS) {
      this.scene.add(createNeonSignMesh(sign));
    }

    // Nighttime Cyberpunk Wall-Bottom Neon Strip Lights + Under-Floor Glow Pools (Blue & Red)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.45, metalness: 0.72 });
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 64;
    glowCanvas.height = 128;
    const gCtx = glowCanvas.getContext('2d')!;
    const grad = gCtx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.68, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 64, 128);
    const floorGlowTex = new THREE.CanvasTexture(glowCanvas);

    let stripIdx = 0;
    const addFloorGlowStrip = (
      x: number,
      z: number,
      length: number,
      width: number,
      axis: 'x' | 'z',
      colorHex: number,
      baseOpacity = 0.85,
      y = 0.045
    ): void => {
      const geo = new THREE.PlaneGeometry(length, width);
      const mat = new THREE.MeshBasicMaterial({
        map: floorGlowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x = -Math.PI / 2;
      if (axis === 'z') mesh.rotation.y = Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.visible = false;
      this.scene.add(mesh);
      this.nightNeonStrips.push({ mat, baseOpacity, phase: stripIdx * 0.5 });
      stripIdx += 1;
    };

    const addWallNeonStrip = (
      x: number,
      z: number,
      length: number,
      axis: 'x' | 'z',
      colorHex: number,
      y = 0.14
    ): void => {
      const railGeo = axis === 'x' ? new THREE.BoxGeometry(length, 0.09, 0.055) : new THREE.BoxGeometry(0.055, 0.09, length);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, y - 0.055, z);
      this.scene.add(rail);

      const ledGeo = axis === 'x' ? new THREE.BoxGeometry(length, 0.16, 0.095) : new THREE.BoxGeometry(0.095, 0.16, length);
      const ledMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.0,
      });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(x, y, z);
      led.visible = false;
      this.scene.add(led);
      this.nightNeonStrips.push({ mat: ledMat, baseOpacity: 1.0, phase: stripIdx * 0.7 });
      stripIdx += 1;

      // Bright additive floor-spill glow directly under every wall-bottom strip
      addFloorGlowStrip(x, z, length + 0.6, 2.35, axis, colorHex, 0.82, 0.045);
    };

    const addNeonSconce = (x: number, y: number, z: number, colorHex: number): void => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), railMat);
      housing.position.set(x, y, z);
      this.scene.add(housing);

      const tubeMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.0,
      });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.0, 10), tubeMat);
      tube.position.set(x, y, z);
      tube.visible = false;
      this.scene.add(tube);
      this.nightNeonStrips.push({ mat: tubeMat, baseOpacity: 1.0, phase: stripIdx * 0.9 });
      stripIdx += 1;
    };

    const BLUE = 0x00e5ff;
    const RED = 0xff1744;

    // Outer perimeter walls (bottom LED strips)
    addWallNeonStrip(0, -37.9, 62, 'x', BLUE);
    addWallNeonStrip(0, 37.9, 62, 'x', RED);
    addWallNeonStrip(-31.9, -18.5, 36, 'z', BLUE);
    addWallNeonStrip(-31.9, 18.5, 36, 'z', RED);
    addWallNeonStrip(31.9, -18.5, 36, 'z', BLUE);
    addWallNeonStrip(31.9, 18.5, 36, 'z', RED);

    // Mid corridor dividers & door bottoms (alternating red/blue)
    addWallNeonStrip(-7.52, -14, 14.8, 'z', BLUE);
    addWallNeonStrip(-9.48, -14, 14.8, 'z', RED);
    addWallNeonStrip(7.52, -14, 14.8, 'z', RED);
    addWallNeonStrip(9.48, -14, 14.8, 'z', BLUE);
    addWallNeonStrip(-3.8, -1.9, 4.3, 'x', BLUE);
    addWallNeonStrip(3.8, -1.9, 4.3, 'x', RED);

    // Dual-floor building CYBER MART (blue strips)
    addWallNeonStrip(27.12, 10, 11.8, 'z', BLUE);
    addWallNeonStrip(12.88, 6.25, 4.3, 'z', BLUE);
    addWallNeonStrip(12.88, 13.75, 4.3, 'z', BLUE);
    addWallNeonStrip(15.5, 3.88, 4.8, 'x', BLUE);
    addWallNeonStrip(24.4, 3.88, 4.6, 'x', BLUE);
    addWallNeonStrip(15.5, 16.12, 4.8, 'x', BLUE);
    addWallNeonStrip(24.4, 16.12, 4.6, 'x', BLUE);

    // Dual-floor building NEO-09 (red strips)
    addWallNeonStrip(-27.12, 10, 11.8, 'z', RED);
    addWallNeonStrip(-12.88, 6.25, 4.3, 'z', RED);
    addWallNeonStrip(-12.88, 13.75, 4.3, 'z', RED);
    addWallNeonStrip(-15.5, 3.88, 4.8, 'x', RED);
    addWallNeonStrip(-24.4, 3.88, 4.6, 'x', RED);
    addWallNeonStrip(-15.5, 16.12, 4.8, 'x', RED);
    addWallNeonStrip(-24.4, 16.12, 4.6, 'x', RED);

    // Spawn cover walls & pillars
    addWallNeonStrip(0, 23.14, 9.2, 'x', RED);
    addWallNeonStrip(0, 24.86, 9.2, 'x', RED);
    addWallNeonStrip(-12, -27.54, 2.7, 'x', BLUE);
    addWallNeonStrip(12, -27.54, 2.7, 'x', BLUE);

    // Vertical neon wall sconces anchoring the red & blue night lighting
    const sconces: [number, number, number, number][] = [
      [-12, 2.4, -27.5, BLUE],
      [12, 2.4, -27.5, BLUE],
      [-4.6, 2.4, 24.8, RED],
      [4.6, 2.4, 24.8, RED],
      [-7.4, 2.6, -10, BLUE],
      [7.4, 2.6, -10, RED],
      [12.75, 2.6, 15.6, BLUE],
      [27.25, 2.6, 15.6, BLUE],
      [-12.75, 2.6, 15.6, RED],
      [-27.25, 2.6, 15.6, RED],
      [31.7, 2.6, 24, RED],
      [-31.7, 2.6, 24, RED],
    ];
    for (const [sx, sy, sz, scol] of sconces) {
      addNeonSconce(sx, sy, sz, scol);
    }

    // Recessed under-floor cyberpunk light channels along main lanes, spawns & buildings
    const addUnderFloorChannel = (x: number, z: number, length: number, axis: 'x' | 'z', colorHex: number): void => {
      const coreGeo = axis === 'x' ? new THREE.BoxGeometry(length, 0.03, 0.14) : new THREE.BoxGeometry(0.14, 0.03, length);
      const coreMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.0,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(x, 0.025, z);
      core.visible = false;
      this.scene.add(core);
      this.nightNeonStrips.push({ mat: coreMat, baseOpacity: 1.0, phase: stripIdx * 0.4 });
      stripIdx += 1;

      addFloorGlowStrip(x, z, length + 0.8, 2.8, axis, colorHex, 0.78, 0.04);
    };

    addUnderFloorChannel(-3.8, 1.0, 34, 'z', BLUE);   // Mid left channel
    addUnderFloorChannel(3.8, 1.0, 34, 'z', RED);     // Mid right channel
    addUnderFloorChannel(0, -31.0, 28, 'x', BLUE);    // CT spawn plaza strip
    addUnderFloorChannel(0, 31.0, 28, 'x', RED);      // T spawn plaza strip
    addUnderFloorChannel(20.0, 10.0, 11.0, 'x', BLUE); // CYBER MART entrance & interior floor trim
    addUnderFloorChannel(-20.0, 10.0, 11.0, 'x', RED); // NEO-09 entrance & interior floor trim

    // Vibrant interior & cyberpunk red/blue street lighting (brighter lower pools with softer decay)
    const lights: [number, number, number, number, number, number][] = [
      [20, 1.9, 10, 0x00e5ff, 22, 30],     // CYBER MART 1F (blue)
      [20, 5.6, 10, 0x38bdf8, 18, 28],     // CYBER MART 2F (blue)
      [-20, 1.9, 10, 0xff1744, 22, 30],    // NEO-09 1F (red)
      [-20, 5.6, 10, 0xf43f5e, 18, 28],    // NEO-09 2F (red)
      [0, 2.1, -30, 0x00e5ff, 28, 36],     // CT Spawn (blue)
      [0, 2.1, 30, 0xff1744, 28, 36],      // T Spawn (red)
      [-5.5, 1.8, -14, 0x00e5ff, 24, 32],  // Mid North (blue)
      [5.5, 1.8, 12, 0xff1744, 24, 32],    // Mid South (red)
      [11.8, 1.5, 10, 0x00e5ff, 20, 28],   // CYBER MART West Alley (blue)
      [28.5, 1.5, 10, 0x00e5ff, 20, 28],   // CYBER MART East Alley (blue)
      [-11.8, 1.5, 10, 0xff1744, 20, 28],  // NEO-09 East Alley (red)
      [-28.5, 1.5, 10, 0xff1744, 20, 28],  // NEO-09 West Alley (red)
      [28.5, 1.8, 24, 0xff1744, 22, 30],   // A-Long South (red)
      [-28.5, 1.8, 24, 0xff1744, 22, 30],  // B-Tunnel South (red)
      [27, 2.0, -14, 0xff1744, 20, 28],    // Site A Flank (red)
      [-27, 2.0, -14, 0x00e5ff, 20, 28],   // Site B Flank (blue)
    ];
    for (const [lx, ly, lz, col, intensity, dist] of lights) {
      const pl = new THREE.PointLight(col, 0.0, dist, 1.15);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
      this.ambientNeonLights.push({ light: pl, nightIntensity: intensity });
    }

    // Site A & B beacons
    for (const site of BOMB_SITES) {
      const lampColor = site.id === 'A' ? 0xf59e0b : 0x22d3ee;
      const beacon = new THREE.PointLight(lampColor, 0.0, 32, 1.15);
      beacon.position.set(site.center.x, 4.4, site.center.z);
      this.scene.add(beacon);
      this.ambientNeonLights.push({ light: beacon, nightIntensity: 22 });
    }

    // Stylized 3D Trees (bark trunk, angled branches, layered foliage clusters, concrete planter ring)
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, metalness: 0.04 });
    const leafColors = [0x2d6a4f, 0x3b7a57, 0x40916c, 0x52b788];
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.2 });

    for (const t of ENV_TREES) {
      const group = new THREE.Group();
      group.position.set(t.x, 0, t.z);

      // Planter ring curb around base
      const curb = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18 * t.scale, 1.24 * t.scale, 0.26, 12),
        planterMat
      );
      curb.position.y = 0.13;
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0 * t.scale, 1.0 * t.scale, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0x3e2c20, roughness: 0.95 })
      );
      soil.position.y = 0.14;
      group.add(soil);

      // Tapered bark trunk with slight natural bend
      const trunkH = 3.4 * t.scale;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(t.trunkRadius * 0.58, t.trunkRadius * 1.1, trunkH, 10),
        barkMat
      );
      trunk.position.y = trunkH / 2 + 0.15;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      // 3 angled secondary branches
      for (let b = 0; b < 3; b++) {
        const ang = (b / 3) * Math.PI * 2 + 0.4;
        const br = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08 * t.scale, 0.14 * t.scale, 1.45 * t.scale, 7),
          barkMat
        );
        br.position.set(
          Math.cos(ang) * 0.42 * t.scale,
          trunkH * 0.8 + 0.35,
          Math.sin(ang) * 0.42 * t.scale
        );
        br.rotation.z = -Math.cos(ang) * 0.6;
        br.rotation.x = Math.sin(ang) * 0.6;
        br.castShadow = true;
        group.add(br);
      }

      // Layered multi-cluster canopy foliage
      const canopyOffsets: [number, number, number, number][] = [
        [0, trunkH + 1.15, 0, 1.65],
        [0.95, trunkH + 0.65, 0.4, 1.15],
        [-0.88, trunkH + 0.72, 0.55, 1.18],
        [0.25, trunkH + 0.62, -0.95, 1.2],
        [-0.35, trunkH + 1.55, -0.35, 1.05],
      ];
      canopyOffsets.forEach(([ox, oy, oz, rad], idx) => {
        const mat = new THREE.MeshStandardMaterial({
          color: leafColors[idx % leafColors.length],
          roughness: 0.84,
          metalness: 0.02,
          flatShading: true,
        });
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad * t.scale, 1), mat);
        puff.position.set(ox * t.scale, oy, oz * t.scale);
        puff.rotation.set(idx * 0.7, idx * 1.1, 0);
        puff.castShadow = true;
        puff.receiveShadow = true;
        group.add(puff);
      });

      this.scene.add(group);
    }

    // Faceted 3D Rock / Boulder Clusters
    for (const r of ENV_ROCKS) {
      const group = new THREE.Group();
      group.position.set(r.x, 0, r.z);

      const rockMat = new THREE.MeshStandardMaterial({
        color: r.color,
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      });

      const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(r.radius, 0), rockMat);
      mainRock.scale.set(1.08, r.height / r.radius, 0.94);
      mainRock.position.y = r.height * 0.48;
      mainRock.rotation.set(r.x * 0.13, r.z * 0.21, 0.18);
      mainRock.castShadow = true;
      mainRock.receiveShadow = true;
      group.add(mainRock);

      // 2 satellite stones for natural cluster look
      for (let s = 0; s < 2; s++) {
        const sRad = r.radius * (s === 0 ? 0.48 : 0.34);
        const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(sRad, 0), rockMat);
        const ang = s * 2.4 + r.x * 0.3;
        stone.position.set(Math.cos(ang) * r.radius * 0.95, sRad * 0.45, Math.sin(ang) * r.radius * 0.95);
        stone.scale.set(1.15, 0.72, 0.9);
        stone.rotation.set(s * 0.9, s * 1.5, 0.25);
        stone.castShadow = true;
        stone.receiveShadow = true;
        group.add(stone);
      }

      this.scene.add(group);
    }
  }

  private createActor(id: string, name: string, team: Team, isBot: boolean, isLocal: boolean): InternalActor {
    const starter = getStarterPistol(team);
    const rig = new CharacterRig(id, name, team, isLocal);
    rig.setWeapon(starter);
    this.scene.add(rig.root);

    const actor: InternalActor = {
      id,
      name,
      team,
      isBot,
      isLocal,
      pos: { x: 0, y: 0, z: 0 },
      yaw: team === 'CT' ? Math.PI : 0,
      pitch: 0,
      speed: 0,
      animState: 'idle',
      weaponId: starter,
      hp: 100,
      armor: 0,
      hasHelmet: false,
      hasDefuseKit: false,
      alive: true,
      hasBomb: false,
      money: 800,
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      damage: 0,
      ping: isBot ? 0 : Math.floor(14 + Math.random() * 24),
      isShooting: false,
      isReloading: false,
      velX: 0,
      velY: 0,
      velZ: 0,
      grounded: true,
      fireCooldown: 0,
      reloadTimer: 0,
      magAmmo: { [starter]: WEAPONS[starter].magSize },
      reserveAmmo: { [starter]: WEAPONS[starter].reserveAmmo },
      inventory: ['knife', starter],
      rig,
      targetPos: new THREE.Vector3(),
      targetYaw: team === 'CT' ? Math.PI : 0,
      targetPitch: 0,
      shootFlashTimer: 0,
      botPlantProgress: 0,
      botDefuseProgress: 0,
    };

    if (isBot) {
      actor.botState = {
        id,
        team,
        pos: actor.pos,
        velX: 0,
        velZ: 0,
        yaw: actor.yaw,
        pitch: 0,
        alive: true,
        hasBomb: false,
        weaponId: starter,
        hp: 100,
        money: 800,
        fireCooldown: 0,
        targetWaypointId: null,
        path: [],
        strafeDir: 1,
        strafeTimer: 1,
        reactionTimer: 0.25,
        lastEnemyId: null,
        magAmmo: WEAPONS[starter].magSize,
        reloadTimer: 0,
        isReloading: false,
        burstCount: 0,
        burstPauseTimer: 0,
        stuckTimer: 0,
        lastCheckPos: { x: 0, y: 0, z: 0 },
        preferredSite: id.charCodeAt(id.length - 1) % 2 === 0 ? 'A' : 'B',
        unstuckTimer: 0,
        unstuckDirX: 0,
        unstuckDirZ: 0,
        blockedWaypointId: null,
        alertPos: null,
        alertTimer: 0,
        postPlantSpotId: null,
        meleeCooldown: 0,
        crouchTimer: 0,
        crouching: false,
        openingGoalId: null,
        openingDone: false,
        skillRating: 0.5,
      };
    }

    this.actors.set(id, actor);
    return actor;
  }

  private initRoster(): void {
    this.createActor(this.localId, this.cfg.playerName, this.cfg.team, false, true);

    if (this.cfg.mode !== 'client' && this.cfg.botsPerTeam > 0) {
      const targetPerTeam = Math.max(1, Math.min(5, this.cfg.botsPerTeam));
      const ctNeeded = this.cfg.team === 'CT' ? targetPerTeam - 1 : targetPerTeam;
      const tNeeded = this.cfg.team === 'T' ? targetPerTeam - 1 : targetPerTeam;

      for (let i = 0; i < ctNeeded; i++) {
        this.createActor(`bot_ct_${i}`, `[BOT] ${BOT_NAMES_CT[i % BOT_NAMES_CT.length]}`, 'CT', true, false);
      }
      for (let i = 0; i < tNeeded; i++) {
        this.createActor(`bot_t_${i}`, `[BOT] ${BOT_NAMES_T[i % BOT_NAMES_T.length]}`, 'T', true, false);
      }
    }
  }

  private hasBothTeams(): boolean {
    const ct = Array.from(this.actors.values()).filter((a) => a.team === 'CT').length;
    const t = Array.from(this.actors.values()).filter((a) => a.team === 'T').length;
    return ct > 0 && t > 0;
  }

  private startRound(roundNum: number): void {
    this.roundNumber = roundNum;
    const waitingForPvP = this.cfg.mode !== 'client' && this.cfg.botsPerTeam === 0 && !this.hasBothTeams();
    this.phase = waitingForPvP ? 'WAITING' : 'FREEZE';
    this.phaseTimer = waitingForPvP ? 0 : FREEZE_TIME;
    this.bombPlantedSite = null;
    this.bombPos = null;
    this.bombTimer = BOMB_DURATION;
    this.bombMesh.visible = false;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.defuseSecondsLeft = 0;
    this.isScoped = false;
    this.isAds = false;
    this.localVelX = 0;
    this.localVelZ = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landingDip = 0;
    this.wasGrounded = true;
    this.damageFlash = 0;
    this.damageBarTimer = 0;
    this.lastDamageTaken = 0;
    this.viewModel.setAds(false);
    this.viewModel.setVisible(true);

    for (const s of this.smokes) this.scene.remove(s.group);
    this.smokes.length = 0;
    for (const g of this.grenades) this.scene.remove(g.mesh);
    this.grenades.length = 0;
    for (const d of this.dinos) this.scene.remove(d.rig.root);
    this.dinos.length = 0;

    let ctIdx = 0;
    let tIdx = 0;
    let ctBotSlot = 0;
    let tBotSlot = 0;
    let bombAssigned = false;

    // Decide T team attack site once so carrier & escort spread toward coordinated lanes
    const roundAttackSite: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
    const ctOpeningLanes =
      roundNum % 2 === 0
        ? ['site_a', 'site_b', 'mid_n', 'a_short', 'b_short']
        : ['site_b', 'site_a', 'mid_n', 'b_short', 'a_short'];
    const tOpeningLanes =
      roundAttackSite === 'A'
        ? ['a_long_n', 'mid_s_e', 'site_a', 'mid_b_n', 'b_door']
        : ['b_door', 'mid_s_w', 'site_b', 'mid_a_n', 'a_long_n'];

    for (const actor of this.actors.values()) {
      const spawns = SPAWN_POINTS[actor.team];
      const sp = spawns[(actor.team === 'CT' ? ctIdx++ : tIdx++) % spawns.length];
      actor.pos = { x: sp.x, y: 0, z: sp.z };
      actor.targetPos.set(sp.x, 0, sp.z);
      actor.yaw = actor.team === 'CT' ? Math.PI : 0;
      actor.targetYaw = actor.yaw;
      actor.pitch = 0;
      actor.velX = 0;
      actor.velY = 0;
      actor.velZ = 0;
      actor.grounded = true;
      actor.hp = 100;
      actor.alive = true;
      actor.animState = 'idle';
      actor.reloadTimer = 0;
      actor.isReloading = false;
      actor.fireCooldown = 0;
      actor.hasBomb = false;
      actor.botPlantProgress = 0;
      actor.botDefuseProgress = 0;

      if (actor.team === 'T' && !bombAssigned) {
        actor.hasBomb = true;
        bombAssigned = true;
      }

      if (!actor.inventory.includes(actor.weaponId)) {
        actor.weaponId = getStarterPistol(actor.team);
      }
      for (const wid of actor.inventory) {
        actor.magAmmo[wid] = WEAPONS[wid].magSize;
        actor.reserveAmmo[wid] = WEAPONS[wid].reserveAmmo;
      }

      actor.rig.resetPose();
      actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
      actor.rig.root.rotation.y = actor.yaw;
      actor.rig.setWeapon(actor.weaponId);
      actor.rig.setHasBomb(actor.hasBomb);

      if (actor.isLocal) {
        this.yaw = actor.yaw;
        this.pitch = 0;
        this.recoilOffsetPitch = 0;
        this.viewModel.setWeapon(actor.weaponId);
      }

      if (actor.botState) {
        actor.botState.pos = actor.pos;
        actor.botState.yaw = actor.yaw;
        actor.botState.alive = true;
        actor.botState.hp = 100;
        actor.botState.money = actor.money;
        actor.botState.weaponId = actor.weaponId;
        actor.botState.hasBomb = actor.hasBomb;
        actor.botState.targetWaypointId = null;
        actor.botState.path = [];
        actor.botState.magAmmo = WEAPONS[actor.weaponId].magSize;
        actor.botState.isReloading = false;
        actor.botState.reloadTimer = 0;
        actor.botState.stuckTimer = 0;
        actor.botState.lastCheckPos = { x: actor.pos.x, y: actor.pos.y, z: actor.pos.z };
        actor.botState.unstuckTimer = 0;
        actor.botState.unstuckDirX = 0;
        actor.botState.unstuckDirZ = 0;
        actor.botState.blockedWaypointId = null;
        actor.botState.alertPos = null;
        actor.botState.alertTimer = 0;
        actor.botState.postPlantSpotId = null;
        actor.botState.meleeCooldown = 0;
        actor.botState.crouchTimer = 0;
        actor.botState.crouching = false;
        actor.botState.preferredSite = actor.team === 'T' ? roundAttackSite : Math.random() < 0.5 ? 'A' : 'B';
        actor.botState.skillRating = 0.5;

        // Assign distinct opening lane & clean spawn-exit path so bots NEVER linger or die in spawn
        const goalId =
          actor.team === 'CT'
            ? ctOpeningLanes[ctBotSlot++ % ctOpeningLanes.length]
            : actor.hasBomb
            ? roundAttackSite === 'A'
              ? 'site_a'
              : 'site_b'
            : tOpeningLanes[tBotSlot++ % tOpeningLanes.length];
        actor.botState.openingGoalId = goalId;
        actor.botState.openingDone = false;
        const exitWpId =
          actor.team === 'CT'
            ? actor.pos.x >= 0
              ? 'ct_exit_e'
              : 'ct_exit_w'
            : actor.pos.x >= 0
            ? 't_exit_e'
            : 't_exit_w';
        actor.botState.path = this.botAI.findPath(exitWpId, goalId);

        const choice = this.botAI.decideBuy(actor.botState);
        if (choice) this.applyBuy(actor, choice);
      }
    }

    this.announcement = waitingForPvP
      ? `WAITING FOR OPPONENT — ROOM ${this.cfg.roomCode || 'LIVE'}`
      : roundNum === 1
      ? 'ROUND 1 — PISTOL ROUND'
      : `ROUND ${roundNum} — BUY PHASE`;
    this.syncHudStore();
  }

  public requestPointerLock(): void {
    this.sound.unlock();
    if (this.renderer.domElement.requestPointerLock) {
      this.renderer.domElement.requestPointerLock();
    }
  }

  public resumeFromPause(): void {
    useGameStore.getState().setHUD({ pauseMenuOpen: false, settingsOpen: false, buyMenuOpen: false });
    this.requestPointerLock();
  }

  public switchTeam(newTeam: Team): void {
    const local = this.actors.get(this.localId);
    if (!local || local.team === newTeam) return;
    local.team = newTeam;
    local.hasDefuseKit = false;
    local.hasBomb = false;
    const starter = getStarterPistol(newTeam);
    local.inventory = ['knife', starter];
    local.weaponId = starter;
    local.magAmmo[starter] = WEAPONS[starter].magSize;
    local.reserveAmmo[starter] = WEAPONS[starter].reserveAmmo;
    const sp = SPAWN_POINTS[newTeam][0];
    local.pos = { x: sp.x, y: 0, z: sp.z };
    local.yaw = newTeam === 'CT' ? Math.PI : 0;
    this.yaw = local.yaw;
    this.viewModel.setWeapon(starter);

    if (this.cfg.mode === 'client') {
      this.net.sendToHost({ type: 'team_switch', playerId: this.localId, team: newTeam });
    } else if (this.cfg.mode === 'host') {
      this.net.broadcast({ type: 'team_switch', playerId: this.localId, team: newTeam });
      if (this.phase === 'WAITING' && this.hasBothTeams()) {
        this.startRound(1);
      }
    }
    useGameStore.getState().setHUD({ team: newTeam });
    this.syncHudStore();
  }

  public buyItem(item: BuyItem): boolean {
    const local = this.actors.get(this.localId);
    if (!local || !local.alive) return false;
    if (this.phase !== 'WAITING' && this.phase !== 'FREEZE' && this.phase !== 'LIVE') return false;

    if (this.cfg.mode === 'client') {
      this.net.sendToHost({ type: 'buy', playerId: this.localId, item });
    }
    const ok = this.applyBuy(local, item);
    if (ok) {
      this.sound.playBuy();
      this.syncHudStore();
    }
    return ok;
  }

  private spawnDinoForActor(actor: InternalActor): void {
    const dinoId = `dino_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const fwdX = -Math.sin(actor.yaw);
    const fwdZ = -Math.cos(actor.yaw);
    const pos: Vec3 = {
      x: actor.pos.x + fwdX * 5.2,
      y: actor.pos.y,
      z: actor.pos.z + fwdZ * 5.2,
    };
    this.resolveHorizontalCollision(pos);
    pos.y = getFloorHeightAt(pos.x, pos.z, pos.y);

    const rig = new DinoRig(dinoId, actor.team);
    rig.root.position.set(pos.x, pos.y, pos.z);
    rig.root.rotation.y = actor.yaw;
    this.scene.add(rig.root);

    this.dinos.push({
      id: dinoId,
      ownerId: actor.id,
      team: actor.team,
      pos,
      velX: 0,
      velZ: 0,
      yaw: actor.yaw,
      hp: 650,
      maxHp: 650,
      alive: true,
      biteCooldown: 0.4,
      deathTimer: 0,
      rig,
    });

    this.cameraShake = Math.max(this.cameraShake, 0.42);
    this.sound.playDinoRoar();
    this.announcement = `GODZILLA T-REX DEPLOYED BY ${actor.name.toUpperCase()}!`;
  }

  private applyBuy(actor: InternalActor, item: BuyItem): boolean {
    if (item === 'dinosaur') {
      if (actor.money < DINOSAUR_PRICE) return false;
      actor.money -= DINOSAUR_PRICE;
      this.spawnDinoForActor(actor);
      return true;
    }
    if (item === 'defuse_kit') {
      if (actor.team !== 'CT' || actor.hasDefuseKit || actor.money < DEFUSE_KIT_PRICE) return false;
      actor.money -= DEFUSE_KIT_PRICE;
      actor.hasDefuseKit = true;
      return true;
    }
    if (item === 'kevlar') {
      if (actor.armor >= 100 || actor.money < KEVLAR_PRICE) return false;
      actor.money -= KEVLAR_PRICE;
      actor.armor = 100;
      return true;
    }
    if (item === 'helmet') {
      const price = actor.armor >= 100 && !actor.hasHelmet ? HELMET_UPGRADE_PRICE : KEVLAR_HELMET_PRICE;
      if (actor.hasHelmet && actor.armor >= 100) return false;
      if (actor.money < price) return false;
      actor.money -= price;
      actor.armor = 100;
      actor.hasHelmet = true;
      return true;
    }
    const wep = WEAPONS[item];
    if (!wep || !canBuyWeapon(wep, actor.team)) return false;
    if (actor.money < wep.price) return false;
    actor.money -= wep.price;

    if (wep.category === 'primary' || wep.category === 'secondary') {
      actor.inventory = actor.inventory.filter((w) => WEAPONS[w].category !== wep.category);
    }
    if (!actor.inventory.includes(item)) {
      actor.inventory.push(item);
    }
    actor.magAmmo[item] = wep.magSize;
    actor.reserveAmmo[item] = wep.reserveAmmo;
    actor.weaponId = item;
    actor.reloadTimer = 0;
    actor.isReloading = false;
    actor.rig.setWeapon(item);
    if (actor.isLocal) {
      this.viewModel.setWeapon(item);
      this.isScoped = false;
      this.isAds = false;
      this.viewModel.setAds(false);
      this.viewModel.setVisible(true);
    }
    if (actor.botState) {
      actor.botState.weaponId = item;
      actor.botState.money = actor.money;
      actor.botState.magAmmo = wep.magSize;
    }
    return true;
  }

  public switchWeapon(weaponId: WeaponId): void {
    const local = this.actors.get(this.localId);
    if (!local || !local.alive || !local.inventory.includes(weaponId)) return;
    if (local.weaponId === weaponId) return;
    local.weaponId = weaponId;
    local.reloadTimer = 0;
    local.isReloading = false;
    local.rig.setWeapon(weaponId);
    this.viewModel.setWeapon(weaponId);
    this.isScoped = false;
    this.isAds = false;
    this.localVelX = 0;
    this.localVelZ = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landingDip = 0;
    this.wasGrounded = true;
    this.damageFlash = 0;
    this.damageBarTimer = 0;
    this.lastDamageTaken = 0;
    this.viewModel.setAds(false);
    this.viewModel.setVisible(true);
    this.syncHudStore();
  }

  public toggleBuyMenu(): void {
    const store = useGameStore.getState();
    const next = !store.buyMenuOpen;
    store.setHUD({ buyMenuOpen: next, scoreboardOpen: false, pauseMenuOpen: false, settingsOpen: false });
    if (next && document.pointerLockElement) {
      document.exitPointerLock();
    } else if (!next && this.hasDeployed) {
      this.requestPointerLock();
    }
  }

  public restartMatch(): void {
    this.ctScore = 0;
    this.tScore = 0;
    this.ctLossStreak = 0;
    this.tLossStreak = 0;
    this.matchWinner = null;
    this.killfeed = [];
    for (const actor of this.actors.values()) {
      actor.money = 800;
      actor.kills = 0;
      actor.deaths = 0;
      actor.assists = 0;
      actor.headshots = 0;
      actor.damage = 0;
      actor.armor = 0;
      actor.hasHelmet = false;
      actor.hasDefuseKit = false;
      const starter = getStarterPistol(actor.team);
      actor.inventory = ['knife', starter];
      actor.weaponId = starter;
    }
    useGameStore.getState().setHUD({ pauseMenuOpen: false, settingsOpen: false, buyMenuOpen: false });
    this.startRound(1);
  }

  private performQuickKnife(): void {
    const local = this.actors.get(this.localId);
    if (!local || !local.alive || this.knifeCooldown > 0 || this.phase === 'FREEZE' || this.phase === 'MATCH_END') return;
    this.knifeCooldown = 0.48;
    local.rig.triggerMeleeSlash();
    this.viewModel.triggerLeftKnifeSlash();
    this.sound.playKnifeSlash();

    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'))
      .normalize();

    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.1;
    this.raycaster.far = 3.0;

    const enemyMeshes: THREE.Object3D[] = [];
    for (const a of this.actors.values()) {
      if (!a.alive || a.id === local.id || a.team === local.team) continue;
      enemyMeshes.push(...a.rig.hitboxMeshes);
    }

    const hits = this.raycaster.intersectObjects(enemyMeshes, false);
    if (hits.length > 0) {
      const { playerId, hitZone } = hits[0].object.userData as { playerId: string; hitZone: HitZone };
      const victim = this.actors.get(playerId);
      this.spawnSparks(hits[0].point, 0x22d3ee);
      if (victim) {
        if (this.cfg.mode === 'client') {
          this.net.sendToHost({
            type: 'hit_report',
            attackerId: local.id,
            victimId: victim.id,
            weaponId: 'knife',
            hitZone,
            distance: hits[0].distance,
            hitPos: { x: hits[0].point.x, y: hits[0].point.y, z: hits[0].point.z },
          });
        } else {
          this.applyDamage(local, victim, 'knife', hitZone, hits[0].distance);
        }
      }
    }
  }

  private handleResize(): void {
    const w = Math.max(1, this.cfg.container.clientWidth);
    const h = Math.max(1, this.cfg.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    this.keys.add(code);

    if (code === 'Escape') {
      const st = useGameStore.getState();
      if (st.settingsOpen) {
        st.setHUD({ settingsOpen: false });
        return;
      }
      if (st.buyMenuOpen) {
        st.setHUD({ buyMenuOpen: false });
        if (this.hasDeployed) this.requestPointerLock();
        return;
      }
      if (!this.isLocked && st.pauseMenuOpen) {
        this.resumeFromPause();
        return;
      }
    }

    if (code === 'KeyB') {
      e.preventDefault();
      this.toggleBuyMenu();
      return;
    }
    if (code === 'Tab') {
      e.preventDefault();
      useGameStore.getState().setHUD({ scoreboardOpen: true });
      return;
    }
    if (code === 'KeyR') {
      this.startLocalReload();
      return;
    }
    if (code === 'KeyF') {
      this.viewModel.triggerInspect();
      return;
    }
    if (code === 'KeyV') {
      this.performQuickKnife();
      return;
    }
    if (code === 'KeyT') {
      this.toggleFlashlight();
      return;
    }
    if (code === 'Digit1') this.switchBySlot(1);
    if (code === 'Digit2') this.switchBySlot(2);
    if (code === 'Digit3') this.switchBySlot(3);
    if (code === 'Digit4') this.switchBySlot(4);
    if (code === 'Digit5') this.switchBySlot(5);
    if (code === 'Digit6') this.switchBySlot(6);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
    if (e.code === 'Tab') {
      useGameStore.getState().setHUD({ scoreboardOpen: false });
    }
  }

  private switchBySlot(slot: number): void {
    const local = this.actors.get(this.localId);
    if (!local) return;
    const match = local.inventory.find((w) => WEAPONS[w].slot === slot);
    if (match) this.switchWeapon(match);
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.isLocked) return;
    const local = this.actors.get(this.localId);
    if (!local || local.inventory.length <= 1) return;
    const idx = local.inventory.indexOf(local.weaponId);
    const next = (idx + (e.deltaY > 0 ? 1 : -1) + local.inventory.length) % local.inventory.length;
    this.switchWeapon(local.inventory[next]);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isLocked) return;
    const baseSens = 0.0021 * this.settings.sensitivity;
    const sens = this.isScoped ? baseSens * 0.36 : this.isAds ? baseSens * 0.65 : baseSens;
    this.yaw -= e.movementX * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.42, 1.42);
    this.viewModel.addLookSway(e.movementX, e.movementY);
  }

  private handleMouseDown(e: MouseEvent): void {
    this.sound.unlock();
    const st = useGameStore.getState();
    if (st.buyMenuOpen || st.pauseMenuOpen || st.settingsOpen) return;
    if (!this.isLocked) {
      this.requestPointerLock();
      return;
    }

    const local = this.actors.get(this.localId);
    if (local && !local.alive && e.button === 0) {
      this.spectateIndex += 1;
      return;
    }

    if (e.button === 0) {
      this.mouseDown = true;
      this.tryLocalFire();
    } else if (e.button === 2 && local && local.alive) {
      const wep = WEAPONS[local.weaponId];
      if (wep.scoped) {
        this.isScoped = !this.isScoped;
        this.isAds = this.isScoped;
        this.viewModel.setVisible(!this.isScoped);
        this.sound.playAdsToggle();
        this.syncHudStore();
      } else if (wep.category === 'primary' || wep.category === 'secondary') {
        this.isAds = !this.isAds;
        this.viewModel.setAds(this.isAds);
        this.sound.playAdsToggle();
        this.syncHudStore();
      }
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.mouseDown = false;
  }

  private startLocalReload(): void {
    const local = this.actors.get(this.localId);
    if (!local || !local.alive || local.reloadTimer > 0) return;
    const wep = WEAPONS[local.weaponId];
    if (wep.magSize <= 0 || wep.category === 'utility') return;
    const cur = local.magAmmo[local.weaponId] ?? 0;
    const res = local.reserveAmmo[local.weaponId] ?? 0;
    if (cur >= wep.magSize || res <= 0) return;
    local.reloadTimer = wep.reloadTime;
    local.isReloading = true;
    this.isScoped = false;
    this.isAds = false;
    this.viewModel.setAds(false);
    this.viewModel.setVisible(true);
    this.viewModel.triggerReload(wep.reloadTime);
    this.sound.playReload();
  }

  private spawnShellCasing(): void {
    if (!this.settings.particlesEnabled) return;
    const m = new THREE.Mesh(this.casingGeo, this.casingMat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    m.position.copy(this.camera.position).addScaledVector(right, 0.22).addScaledVector(up, -0.14).addScaledVector(fwd, 0.35);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.scene.add(m);
    const vel = right.multiplyScalar(2.4 + Math.random() * 1.4).addScaledVector(up, 1.8 + Math.random() * 0.9);
    this.casings.push({
      mesh: m,
      vel,
      rotVel: new THREE.Vector3(12 + Math.random() * 8, 8 + Math.random() * 8, 10),
      life: 0.9,
    });
  }

  private spawnBulletDecal(point: THREE.Vector3, normal?: THREE.Vector3): void {
    if (!this.settings.decalsEnabled || !normal) return;
    const dec = new THREE.Mesh(this.decalGeo, this.decalMat);
    dec.position.copy(point).addScaledVector(normal, 0.015);
    dec.lookAt(dec.position.clone().add(normal));
    this.scene.add(dec);
    this.decals.push(dec);
    if (this.decals.length > MAX_DECALS) {
      const old = this.decals.shift()!;
      this.scene.remove(old);
    }
  }

  private tryLocalFire(): void {
    const local = this.actors.get(this.localId);
    if (!local || !local.alive) return;
    if (this.phase === 'FREEZE' || this.phase === 'MATCH_END') return;
    if (local.fireCooldown > 0 || local.reloadTimer > 0) return;

    const wep = WEAPONS[local.weaponId];
    if (wep.id === 'knife') {
      this.performQuickKnife();
      return;
    }
    if (wep.category === 'utility') {
      this.throwUtility(local, wep.id as 'flash' | 'smoke' | 'he');
      return;
    }

    if (wep.magSize > 0) {
      const mag = local.magAmmo[local.weaponId] ?? 0;
      if (mag <= 0) {
        this.startLocalReload();
        return;
      }
      local.magAmmo[local.weaponId] = mag - 1;
    }

    local.fireCooldown = 60 / wep.fireRateRpm;
    local.isShooting = true;
    local.shootFlashTimer = 0.08;
    this.viewModel.triggerFire();
    this.sound.playGunshot(local.weaponId, 1.0);
    if (wep.category !== 'melee' && wep.id !== 'laser') this.spawnShellCasing();

    const dir = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(this.pitch + this.recoilOffsetPitch, this.yaw, 0, 'YXZ'))
      .normalize();
    const spread = this.isScoped ? wep.baseSpread * 0.2 : this.isAds ? this.currentSpread * 0.55 : this.currentSpread;
    dir.x += (Math.random() - 0.5) * spread * 2;
    dir.y += (Math.random() - 0.5) * spread * 2;
    dir.z += (Math.random() - 0.5) * spread * 2;
    dir.normalize();

    const origin = this.camera.position.clone();
    this.recoilOffsetPitch = Math.min(0.17, this.recoilOffsetPitch + wep.recoilKick * (this.isAds ? 0.65 : 1));

    if (this.cfg.mode === 'client') {
      this.net.sendToHost({
        type: 'fire',
        shooterId: this.localId,
        weaponId: local.weaponId,
        origin: { x: origin.x, y: origin.y, z: origin.z },
        direction: { x: dir.x, y: dir.y, z: dir.z },
      });
    } else if (this.cfg.mode === 'host') {
      this.net.broadcast({
        type: 'fire',
        shooterId: this.localId,
        weaponId: local.weaponId,
        origin: { x: origin.x, y: origin.y, z: origin.z },
        direction: { x: dir.x, y: dir.y, z: dir.z },
      });
    }

    this.performShotRaycast(local, origin, dir, local.weaponId);

    if (wep.id === 'awp' && this.isScoped) {
      this.isScoped = false;
      this.isAds = false;
      this.viewModel.setVisible(true);
    }

    if (wep.magSize > 0 && (local.magAmmo[local.weaponId] ?? 0) === 0) {
      this.startLocalReload();
    }
    this.syncHudStore();
  }

  private throwUtility(actor: InternalActor, kind: 'flash' | 'smoke' | 'he'): void {
    const dir = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'))
      .normalize();
    const start = new THREE.Vector3(actor.pos.x, actor.pos.y + 1.52, actor.pos.z).addScaledVector(dir, 0.5);
    const vel = dir.multiplyScalar(17.5).add(new THREE.Vector3(0, 4.2, 0));

    actor.inventory = actor.inventory.filter((w) => w !== kind);
    const fallback =
      actor.inventory.find((w) => WEAPONS[w].category === 'primary') ||
      actor.inventory.find((w) => WEAPONS[w].category === 'secondary') ||
      'knife';
    actor.weaponId = fallback;
    if (actor.isLocal) {
      this.viewModel.setWeapon(fallback);
      this.sound.playGrenadeThrow();
    }

    this.spawnGrenadeProjectile(kind, start, vel, actor.id);
    const packet: NetPacket = {
      type: 'utility',
      kind,
      senderId: actor.id,
      pos: { x: start.x, y: start.y, z: start.z },
      vel: { x: vel.x, y: vel.y, z: vel.z },
    };
    if (this.cfg.mode === 'host') this.net.broadcast(packet);
    else if (this.cfg.mode === 'client') this.net.sendToHost(packet);
  }

  private spawnGrenadeProjectile(kind: 'flash' | 'smoke' | 'he', pos: THREE.Vector3, vel: THREE.Vector3, senderId: string): void {
    const mesh = buildGrenadeProjectileMesh(kind);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    const fuse = kind === 'smoke' ? 1.25 : kind === 'flash' ? 1.3 : 1.55;
    this.grenades.push({ kind, senderId, mesh, pos: pos.clone(), vel: vel.clone(), fuse, bounces: 0, trailTimer: 0 });
  }

  private spawnExplosionEffect(pos: THREE.Vector3, colorHex: number, maxRadius: number, lightIntensity: number): void {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 12),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
    );
    core.position.set(pos.x, Math.max(0.5, pos.y), pos.z);
    this.scene.add(core);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.14, pos.z);
    this.scene.add(ring);

    const light = new THREE.PointLight(colorHex, lightIntensity, maxRadius * 3.5);
    light.position.set(pos.x, Math.max(1.2, pos.y + 0.8), pos.z);
    this.scene.add(light);

    this.explosions.push({ core, ring, light, age: 0, maxAge: 0.65, maxRadius });

    if (this.settings.particlesEnabled) {
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.08, 0.08),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? colorHex : 0xfef08a })
        );
        m.position.copy(pos);
        this.scene.add(m);
        this.sparks.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            3 + Math.random() * 8,
            (Math.random() - 0.5) * 14
          ),
          life: 0.45 + Math.random() * 0.35,
        });
      }
    }
  }

  private detonateGrenade(g: ActiveGrenade): void {
    const pos = g.pos.clone();
    if (g.kind === 'smoke') {
      this.sound.playSmokeDeploy();
      const group = new THREE.Group();
      const canister = buildGrenadeProjectileMesh('smoke');
      canister.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
      group.add(canister);

      const puffs: ActiveSmoke['puffs'] = [];
      for (let i = 0; i < 14; i++) {
        const shade = 0xcbd5e1 + Math.floor(Math.random() * 0x1e1e1e);
        const mat = new THREE.MeshStandardMaterial({
          color: Math.min(0xf1f5f9, shade),
          roughness: 1,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
        });
        const radius = 1.25 + Math.random() * 0.85;
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), mat);
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 3.1,
          pos.y + 0.95 + Math.random() * 1.9,
          (Math.random() - 0.5) * 3.1
        );
        puff.position.set(pos.x + offset.x, offset.y, pos.z + offset.z);
        puff.scale.setScalar(0.1);
        group.add(puff);
        puffs.push({ mesh: puff, baseOffset: offset, phase: Math.random() * Math.PI * 2, rotSpeed: (Math.random() - 0.5) * 0.8 });
      }
      this.scene.add(group);
      this.smokes.push({ group, canister, center: new THREE.Vector3(pos.x, pos.y + 1.5, pos.z), radius: 3.9, age: 0, maxAge: 15, puffs });
    } else if (g.kind === 'flash') {
      this.spawnExplosionEffect(pos, 0x22d3ee, 3.2, 18);
      const local = this.actors.get(this.localId);
      if (local && local.alive) {
        const toFlash = pos.clone().sub(this.camera.position);
        const dist = toFlash.length();
        if (dist < 28) {
          const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
          const dot = camDir.dot(toFlash.normalize());
          const angleFactor = g.senderId === this.localId && dot < 0.2 ? 0.15 : Math.max(0.14, (dot + 0.4) / 1.4);
          const distFactor = 1 - dist / 28;
          this.flashAlpha = Math.max(this.flashAlpha, Math.min(1, distFactor * angleFactor * 1.65));
          this.sound.playFlashbang();
        }
      }
    } else if (g.kind === 'he') {
      this.sound.playExplosion();
      this.spawnExplosionEffect(pos, 0xff451a, 6.2, 24);
      const localDist = pos.distanceTo(this.camera.position);
      if (localDist < 16) {
        this.cameraShake = Math.max(this.cameraShake, (1 - localDist / 16) * 0.45);
      }

      if (this.cfg.mode !== 'client') {
        const attacker = this.actors.get(g.senderId);
        if (attacker) {
          for (const victim of this.actors.values()) {
            if (!victim.alive) continue;
            const d = Math.hypot(victim.pos.x - pos.x, victim.pos.z - pos.z);
            if (d < 9.0) {
              const scale = 1 - d / 9.0;
              const rawDmg = Math.max(8, Math.round(95 * scale));
              if (victim.team !== attacker.team || victim.id === attacker.id) {
                victim.hp = Math.max(0, victim.hp - (victim.id === attacker.id ? Math.round(rawDmg * 0.5) : rawDmg));
                victim.rig.triggerHitFlinch();
                if (victim.isLocal) {
                  const applied = victim.id === attacker.id ? Math.round(rawDmg * 0.5) : rawDmg;
                  this.damageFlash = Math.min(1, Math.max(this.damageFlash, 0.58) + Math.min(0.42, applied / 55));
                  this.damageBarTimer = 3.2;
                  this.lastDamageTaken = applied;
                  const gdx = pos.x - victim.pos.x;
                  const gdz = pos.z - victim.pos.z;
                  const localRight = gdx * Math.cos(this.yaw) - gdz * Math.sin(this.yaw);
                  const localFwd = -gdx * Math.sin(this.yaw) - gdz * Math.cos(this.yaw);
                  this.damageAngle = Math.atan2(localRight, localFwd);
                  this.cameraShake = Math.min(0.45, this.cameraShake + Math.min(0.24, applied * 0.0055));
                  this.recoilOffsetPitch = Math.min(0.18, this.recoilOffsetPitch + 0.022);
                  this.sound.playHitTaken();
                  this.syncHudStore();
                }
                if (victim.hp <= 0) {
                  this.applyDamage(attacker, victim, 'he', 'body', d);
                }
              }
            }
          }
        }
      }
    }
  }

  private performShotRaycast(
    shooter: InternalActor,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    weaponId: WeaponId
  ): void {
    const wep = WEAPONS[weaponId];
    this.raycaster.set(origin, direction);
    this.raycaster.near = 0.0;
    this.raycaster.far = wep.range;

    const wallHits = this.raycaster.intersectObjects(this.mapColliders, false);
    const meshWallDist = wallHits.length > 0 ? wallHits[0].distance : wep.range;
    const aabbDist = raycastMapBoxes(origin.x, origin.y, origin.z, direction.x, direction.y, direction.z, wep.range);
    const maxDist = Math.min(meshWallDist, aabbDist);

    const enemyMeshes: THREE.Object3D[] = [];
    for (const actor of this.actors.values()) {
      if (!actor.alive || actor.id === shooter.id || actor.team === shooter.team) continue;
      enemyMeshes.push(...actor.rig.hitboxMeshes);
    }

    const playerHits = this.raycaster.intersectObjects(enemyMeshes, false);
    const firstMeshHit = aabbDist <= 0.05 ? undefined : playerHits.find((h) => h.distance <= maxDist - 0.04);

    // Crouch-aware analytical ray-vs-cylinder/capsule check against every living enemy
    let capsuleHit: { distance: number; point: THREE.Vector3; playerId: string; hitZone: HitZone } | null = null;
    if (aabbDist > 0.05) {
      const dx = direction.x;
      const dy = direction.y;
      const dz = direction.z;
      const a2d = dx * dx + dz * dz;

      for (const actor of this.actors.values()) {
        if (!actor.alive || actor.id === shooter.id || actor.team === shooter.team) continue;
        const isTargetCrouched = actor.animState === 'crouch' || actor.animState === 'plant';
        const capsuleHeight = isTargetCrouched ? 1.24 : 1.78;
        const headMinY = isTargetCrouched ? 0.96 : 1.44;
        const limbMaxY = isTargetCrouched ? 0.48 : 0.72;
        const bodyRadius = 0.34;
        const ox = origin.x - actor.pos.x;
        const oz = origin.z - actor.pos.z;

        let tMin = Infinity;
        if (a2d > 0.00001) {
          const b2d = 2 * (ox * dx + oz * dz);
          const c2d = ox * ox + oz * oz - bodyRadius * bodyRadius;
          const disc = b2d * b2d - 4 * a2d * c2d;
          if (disc >= 0) {
            const sqrtD = Math.sqrt(disc);
            const t0 = (-b2d - sqrtD) / (2 * a2d);
            const t1 = (-b2d + sqrtD) / (2 * a2d);
            for (const t of [t0, t1]) {
              if (t >= 0.05 && t <= maxDist - 0.04 && t < tMin) {
                const hy = origin.y + dy * t;
                if (hy >= actor.pos.y && hy <= actor.pos.y + capsuleHeight) {
                  tMin = t;
                }
              }
            }
          }
        } else if (ox * ox + oz * oz <= bodyRadius * bodyRadius && Math.abs(dy) > 0.0001) {
          const tBot = (actor.pos.y - origin.y) / dy;
          const tTop = (actor.pos.y + capsuleHeight - origin.y) / dy;
          const t = Math.min(tBot, tTop);
          if (t >= 0.05 && t <= maxDist - 0.04) tMin = t;
        }

        if (tMin <= maxDist - 0.04 && (!capsuleHit || tMin < capsuleHit.distance)) {
          const hitPt = origin.clone().addScaledVector(direction, tMin);
          const relY = hitPt.y - actor.pos.y;
          let hitZone: HitZone = 'body';
          if (relY >= headMinY) {
            const headDist = Math.hypot(hitPt.x - actor.pos.x, hitPt.z - actor.pos.z);
            if (headDist <= 0.28) hitZone = 'head';
            else continue;
          } else if (relY < limbMaxY) {
            hitZone = 'limb';
          }
          capsuleHit = { distance: tMin, point: hitPt, playerId: actor.id, hitZone };
        }
      }
    }

    const useCapsule = capsuleHit && (!firstMeshHit || capsuleHit.distance <= firstMeshHit.distance);
    const resolvedHit = useCapsule
      ? capsuleHit
      : firstMeshHit
      ? {
          distance: firstMeshHit.distance,
          point: firstMeshHit.point,
          playerId: (firstMeshHit.object.userData as { playerId: string; hitZone: HitZone }).playerId,
          hitZone: (firstMeshHit.object.userData as { playerId: string; hitZone: HitZone }).hitZone,
        }
      : null;

    const wallImpactPoint =
      maxDist < wep.range ? origin.clone().addScaledVector(direction, Math.max(0.05, maxDist)) : null;

    const endPoint = resolvedHit
      ? resolvedHit.point
      : wallImpactPoint
      ? wallImpactPoint
      : origin.clone().add(direction.clone().multiplyScalar(Math.min(wep.range, 65)));

    // Check enemy Cyber T-Rex hitboxes within unobstructed range
    let dinoHit: { distance: number; point: THREE.Vector3; dino: ActiveDino } | null = null;
    if (aabbDist > 0.05 && this.dinos.length > 0) {
      const dinoMeshes: THREE.Object3D[] = [];
      for (const d of this.dinos) {
        if (!d.alive || d.team === shooter.team) continue;
        dinoMeshes.push(...d.rig.hitboxMeshes);
      }
      if (dinoMeshes.length > 0) {
        const dHits = this.raycaster.intersectObjects(dinoMeshes, false);
        const firstD = dHits.find((h) => h.distance <= maxDist - 0.04);
        if (firstD && (!resolvedHit || firstD.distance < resolvedHit.distance)) {
          const dId = (firstD.object.userData as { dinoId: string }).dinoId;
          const dino = this.dinos.find((d) => d.id === dId && d.alive);
          if (dino) {
            dinoHit = { distance: firstD.distance, point: firstD.point, dino };
          }
        }
      }
    }

    const finalEndPoint = dinoHit ? dinoHit.point : endPoint;

    if (weaponId !== 'knife') {
      this.spawnTracer(origin.clone().add(direction.clone().multiplyScalar(0.7)), finalEndPoint, shooter.team, weaponId);
    }

    if (dinoHit) {
      const { dino } = dinoHit;
      this.spawnSparks(dinoHit.point, dino.team === 'CT' ? 0x00f0ff : 0xff2a55);
      const dmg = Math.max(10, Math.round(wep.damage * (0.9 + wep.armorPenetration * 0.2)));
      dino.hp = Math.max(0, dino.hp - dmg);
      dino.rig.triggerHitFlinch();
      if (shooter.isLocal) {
        const killed = dino.hp <= 0;
        this.hitmarkerState = { active: true, headshot: false, kill: killed, timestamp: performance.now() };
        if (killed) this.sound.playKillConfirm();
        else this.sound.playHitmarker();
      }
      if (dino.hp <= 0) {
        dino.alive = false;
        dino.deathTimer = 3.0;
        this.spawnExplosionEffect(new THREE.Vector3(dino.pos.x, dino.pos.y + 2.4, dino.pos.z), 0xd946ef, 9.0, 32);
        this.cameraShake = Math.max(this.cameraShake, 0.55);
        shooter.money = Math.min(16000, shooter.money + 800);
        this.announcement = `GODZILLA T-REX SLAIN BY ${shooter.name.toUpperCase()} (+$800)!`;
      }
    } else if (resolvedHit) {
      const { playerId, hitZone } = resolvedHit;
      const victim = this.actors.get(playerId);
      if (victim) {
        // Explicit center-of-body wall check: reject hit if BOTH chest & head center are behind a wall
        const vCrouched = victim.animState === 'crouch' || victim.animState === 'plant';
        const isLineClearToY = (targetY: number): boolean => {
          const vx = victim.pos.x - origin.x;
          const vy = targetY - origin.y;
          const vz = victim.pos.z - origin.z;
          const vDist = Math.hypot(vx, vy, vz);
          if (vDist < 0.05) return true;
          const hitD = raycastMapBoxes(origin.x, origin.y, origin.z, vx / vDist, vy / vDist, vz / vDist, vDist);
          return hitD >= vDist - 0.12;
        };
        const chestClear = isLineClearToY(victim.pos.y + (vCrouched ? 0.85 : 1.32));
        const headClear = isLineClearToY(victim.pos.y + (vCrouched ? 1.12 : 1.56));
        if (!chestClear && !headClear) {
          this.spawnSparks(resolvedHit.point, 0x38bdf8);
          return;
        }

        this.spawnSparks(resolvedHit.point, 0xef4444);
        if (this.cfg.mode === 'client') {
          this.net.sendToHost({
            type: 'hit_report',
            attackerId: shooter.id,
            victimId: victim.id,
            weaponId,
            hitZone,
            distance: resolvedHit.distance,
            hitPos: { x: resolvedHit.point.x, y: resolvedHit.point.y, z: resolvedHit.point.z },
          });
        } else {
          this.applyDamage(shooter, victim, weaponId, hitZone, resolvedHit.distance);
        }
      }
    } else if (wallHits.length > 0) {
      this.spawnSparks(wallHits[0].point, 0x38bdf8);
      if (weaponId !== 'knife' && wallHits[0].face) {
        const worldNormal = wallHits[0].face.normal.clone().transformDirection(wallHits[0].object.matrixWorld);
        this.spawnBulletDecal(wallHits[0].point, worldNormal);
      }
    }
  }

  private applyDamage(
    attacker: InternalActor,
    victim: InternalActor,
    weaponId: WeaponId,
    hitZone: HitZone,
    distance: number
  ): void {
    if (!victim.alive || this.phase === 'ROUND_END' || this.phase === 'MATCH_END') return;
    const wep = WEAPONS[weaponId];

    let dmg = wep.damage;
    if (hitZone === 'head') dmg *= wep.headshotMultiplier;
    else if (hitZone === 'limb') dmg *= 0.78;

    const falloff = Math.max(0.68, 1 - distance * 0.0045);
    dmg *= falloff;

    const armored = hitZone === 'head' ? victim.hasHelmet : victim.armor > 0;
    if (armored && victim.armor > 0) {
      const absorbed = dmg * (1 - wep.armorPenetration);
      victim.armor = Math.max(0, Math.round(victim.armor - absorbed * 0.5));
      dmg *= wep.armorPenetration;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    victim.hp = Math.max(0, victim.hp - finalDmg);
    victim.rig.triggerHitFlinch();
    attacker.damage += finalDmg;

    const isHeadshot = hitZone === 'head';
    const isKill = victim.hp <= 0;

    if (victim.botState && victim.alive && victim.id !== attacker.id) {
      victim.botState.alertPos = { x: attacker.pos.x, y: attacker.pos.y, z: attacker.pos.z };
      victim.botState.alertTimer = 4.0;
    }

    if (victim.isLocal) {
      this.damageFlash = Math.min(1, Math.max(this.damageFlash, 0.55) + Math.min(0.45, finalDmg / 55));
      this.damageBarTimer = 3.2;
      this.lastDamageTaken = finalDmg;
      const dx = attacker.pos.x - victim.pos.x;
      const dz = attacker.pos.z - victim.pos.z;
      const localRight = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
      const localFwd = -dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw);
      this.damageAngle = Math.atan2(localRight, localFwd);
      this.cameraShake = Math.min(0.42, this.cameraShake + Math.min(0.22, finalDmg * 0.0055));
      this.recoilOffsetPitch = Math.min(0.18, this.recoilOffsetPitch + 0.022);
      this.sound.playHitTaken();
      this.syncHudStore();
    }

    if (attacker.isLocal) {
      this.hitmarkerState = { active: true, headshot: isHeadshot, kill: isKill, timestamp: performance.now() };
      if (isKill) this.sound.playKillConfirm();
      else if (isHeadshot) this.sound.playHeadshotDink();
      else this.sound.playHitmarker();
    }

    if (isKill) {
      victim.alive = false;
      victim.deaths += 1;
      victim.animState = 'death';
      victim.hasDefuseKit = false;
      if (victim.botState) victim.botState.alive = false;

      if (victim.hasBomb) {
        victim.hasBomb = false;
        victim.rig.setHasBomb(false);
        const nextT = Array.from(this.actors.values()).find((a) => a.team === 'T' && a.alive);
        if (nextT) {
          nextT.hasBomb = true;
          nextT.rig.setHasBomb(true);
          if (nextT.botState) nextT.botState.hasBomb = true;
        }
      }

      attacker.kills += 1;
      if (isHeadshot) attacker.headshots += 1;
      attacker.money = Math.min(16000, attacker.money + wep.killReward);

      const item: KillFeedItem = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        killerName: attacker.name,
        killerTeam: attacker.team,
        victimName: victim.name,
        victimTeam: victim.team,
        weaponId,
        headshot: isHeadshot,
        timestamp: Date.now(),
      };
      this.pushKillfeed(item);

      if (this.cfg.mode === 'host') {
        this.net.broadcast({
          type: 'kill_event',
          item,
          victimId: victim.id,
          killerId: attacker.id,
          reward: wep.killReward,
        });
      }

      this.checkRoundWinCondition();
    }
  }

  private pushKillfeed(item: KillFeedItem): void {
    this.killfeed = [item, ...this.killfeed].slice(0, 6);
  }

  private checkRoundWinCondition(): void {
    if (this.phase === 'WAITING' || this.phase === 'ROUND_END' || this.phase === 'MATCH_END') return;
    const ctAlive = Array.from(this.actors.values()).filter((a) => a.team === 'CT' && a.alive).length;
    const tAlive = Array.from(this.actors.values()).filter((a) => a.team === 'T' && a.alive).length;

    if (tAlive === 0 && !this.bombPlantedSite) {
      this.endRound('CT', 'COUNTER-TERRORISTS WIN — ELIMINATION');
    } else if (ctAlive === 0) {
      this.endRound('T', 'TERRORISTS WIN — ELIMINATION');
    }
  }

  private endRound(winner: Team, reason: string, bombDetonated = false): void {
    if (this.phase === 'WAITING' || this.phase === 'ROUND_END' || this.phase === 'MATCH_END') return;
    this.phase = 'ROUND_END';
    this.phaseTimer = ROUND_END_TIME;
    this.announcement = reason;

    if (winner === 'CT') {
      this.ctScore += 1;
      this.ctLossStreak = 0;
      this.tLossStreak = Math.min(4, this.tLossStreak + 1);
    } else {
      this.tScore += 1;
      this.tLossStreak = 0;
      this.ctLossStreak = Math.min(4, this.ctLossStreak + 1);
    }

    const winBonus = bombDetonated ? 3500 : 3250;
    const lossBonuses = [1400, 1900, 2400, 2900, 3400];

    for (const actor of this.actors.values()) {
      if (actor.team === winner) {
        actor.money = Math.min(16000, actor.money + winBonus);
      } else {
        const streak = actor.team === 'CT' ? this.ctLossStreak : this.tLossStreak;
        const extra = actor.team === 'T' && this.bombPlantedSite ? 800 : 0;
        actor.money = Math.min(16000, actor.money + lossBonuses[Math.min(4, streak - 1)] + extra);
      }
      if (actor.botState) actor.botState.money = actor.money;
    }

    const localTeam = this.actors.get(this.localId)?.team ?? this.cfg.team;
    this.sound.playRoundEnd(winner === localTeam);

    // First team to reach 4 wins ends the match with VICTORY / DEFEAT
    const winsNeeded = 4;
    if (this.ctScore >= winsNeeded || this.tScore >= winsNeeded) {
      this.phase = 'MATCH_END';
      this.matchWinner = this.ctScore >= winsNeeded ? 'CT' : 'T';
      this.announcement = this.matchWinner === localTeam ? 'VICTORY — MATCH COMPLETE' : 'DEFEAT — MATCH COMPLETE';
      if (document.pointerLockElement) document.exitPointerLock();
    }

    this.syncHudStore();
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, team: Team, weaponId?: WeaponId): void {
    if (weaponId === 'laser') {
      const delta = to.clone().sub(from);
      const len = Math.max(0.2, delta.length());
      const geo = new THREE.CylinderGeometry(0.032, 0.032, len, 6);
      const mat = new THREE.MeshBasicMaterial({
        color: team === 'CT' ? 0x00f0ff : 0xff2a85,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(geo, mat);
      beam.position.copy(from).addScaledVector(delta, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      this.scene.add(beam);
      this.tracers.push({ obj: beam, mat, geo, life: 0.13, maxLife: 0.13 });
      return;
    }

    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({
      color: team === 'CT' ? 0x22d3ee : 0xf43f5e,
      transparent: true,
      opacity: 0.85,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ obj: line, mat, geo, life: 0.09, maxLife: 0.09 });
  }

  private spawnSparks(pos: THREE.Vector3, color: number): void {
    if (!this.settings.particlesEnabled) return;
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.055, 0.055),
        new THREE.MeshBasicMaterial({ color })
      );
      m.position.copy(pos);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 6.5, 1.2 + Math.random() * 4.2, (Math.random() - 0.5) * 6.5),
        life: 0.22 + Math.random() * 0.14,
      });
    }
  }

  private resolveHorizontalCollision(pos: Vec3): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -MAP_HALF_W + PLAYER_RADIUS + 0.5, MAP_HALF_W - PLAYER_RADIUS - 0.5);
    pos.z = THREE.MathUtils.clamp(pos.z, -MAP_HALF_D + PLAYER_RADIUS + 0.5, MAP_HALF_D - PLAYER_RADIUS - 0.5);

    for (const box of COLLIDABLE_BOXES) {
      const boxBot = box.y - box.h / 2;
      const boxTop = box.y + box.h / 2;
      // Multi-floor vertical overlap check (lets players walk under 2nd floor slabs, over sills, and upstairs cleanly)
      if (pos.y + 0.55 >= boxTop || pos.y + 1.65 <= boxBot) continue;

      const minX = box.x - box.w / 2 - PLAYER_RADIUS;
      const maxX = box.x + box.w / 2 + PLAYER_RADIUS;
      const minZ = box.z - box.d / 2 - PLAYER_RADIUS;
      const maxZ = box.z + box.d / 2 + PLAYER_RADIUS;

      if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
        const dxMin = Math.abs(pos.x - minX);
        const dxMax = Math.abs(maxX - pos.x);
        const dzMin = Math.abs(pos.z - minZ);
        const dzMax = Math.abs(maxZ - pos.z);
        const m = Math.min(dxMin, dxMax, dzMin, dzMax);
        if (m === dxMin) pos.x = minX;
        else if (m === dxMax) pos.x = maxX;
        else if (m === dzMin) pos.z = minZ;
        else pos.z = maxZ;
      }
    }
  }

  private handlePacket(packet: NetPacket, fromPeerId: string): void {
    if (this.cfg.mode === 'host') {
      if (packet.type === 'join') {
        if (!this.actors.has(packet.playerId)) {
          this.createActor(packet.playerId, packet.name, packet.team, false, false);
        }
        this.net.sendToPeer(fromPeerId, {
          type: 'welcome',
          yourId: packet.playerId,
          assignedTeam: packet.team,
          ctScore: this.ctScore,
          tScore: this.tScore,
          roundNumber: this.roundNumber,
          maxRounds: this.cfg.maxRounds,
          phase: this.phase,
          phaseTimer: this.phaseTimer,
          bombPlantedSite: this.bombPlantedSite,
          bombPos: this.bombPos ? { x: this.bombPos.x, y: this.bombPos.y, z: this.bombPos.z } : null,
        });
        if (this.phase === 'WAITING' && this.hasBothTeams()) {
          this.startRound(1);
        }
      } else if (packet.type === 'team_switch') {
        const actor = this.actors.get(packet.playerId);
        if (actor) {
          actor.team = packet.team;
          actor.hasDefuseKit = false;
          this.net.broadcast(packet, fromPeerId);
          if (this.phase === 'WAITING' && this.hasBothTeams()) {
            this.startRound(1);
          }
        }
      } else if (packet.type === 'state') {
        const actor = this.actors.get(packet.senderId);
        if (actor && !actor.isLocal) {
          actor.targetPos.set(packet.pos.x, packet.pos.y, packet.pos.z);
          actor.targetYaw = packet.yaw;
          actor.targetPitch = packet.pitch;
          actor.speed = packet.speed;
          actor.animState = packet.animState;
          actor.isShooting = packet.isShooting;
          actor.isReloading = packet.isReloading;
          if (actor.weaponId !== packet.weaponId) {
            actor.weaponId = packet.weaponId;
            actor.rig.setWeapon(packet.weaponId);
          }
        }
      } else if (packet.type === 'fire') {
        const actor = this.actors.get(packet.shooterId);
        if (actor) {
          actor.rig.triggerMuzzleFlash();
          this.spawnTracer(
            new THREE.Vector3(packet.origin.x, packet.origin.y, packet.origin.z),
            new THREE.Vector3(packet.origin.x, packet.origin.y, packet.origin.z).add(
              new THREE.Vector3(packet.direction.x, packet.direction.y, packet.direction.z).multiplyScalar(45)
            ),
            actor.team
          );
          this.net.broadcast(packet, fromPeerId);
        }
      } else if (packet.type === 'hit_report') {
        const attacker = this.actors.get(packet.attackerId);
        const victim = this.actors.get(packet.victimId);
        if (attacker && victim) {
          const aCrouch = attacker.animState === 'crouch' || attacker.animState === 'plant';
          const vCrouch = victim.animState === 'crouch' || victim.animState === 'plant';
          const ox = attacker.pos.x;
          const oy = attacker.pos.y + (aCrouch ? 1.15 : 1.5);
          const oz = attacker.pos.z;
          const isClear = (ty: number) => {
            const dx = victim.pos.x - ox;
            const dy = ty - oy;
            const dz = victim.pos.z - oz;
            const d = Math.hypot(dx, dy, dz);
            if (d < 0.05) return true;
            return raycastMapBoxes(ox, oy, oz, dx / d, dy / d, dz / d, d) >= d - 0.12;
          };
          if (isClear(victim.pos.y + (vCrouch ? 0.85 : 1.32)) || isClear(victim.pos.y + (vCrouch ? 1.12 : 1.56))) {
            this.applyDamage(attacker, victim, packet.weaponId, packet.hitZone, packet.distance);
          }
        }
      } else if (packet.type === 'utility') {
        const vel = packet.vel ? new THREE.Vector3(packet.vel.x, packet.vel.y, packet.vel.z) : new THREE.Vector3(0, 2, 0);
        this.spawnGrenadeProjectile(packet.kind, new THREE.Vector3(packet.pos.x, packet.pos.y, packet.pos.z), vel, packet.senderId);
        this.net.broadcast(packet, fromPeerId);
      } else if (packet.type === 'buy') {
        const actor = this.actors.get(packet.playerId);
        if (actor) this.applyBuy(actor, packet.item);
      }
    } else if (this.cfg.mode === 'client') {
      if (packet.type === 'world_snapshot') {
        this.ctScore = packet.ctScore;
        this.tScore = packet.tScore;
        this.roundNumber = packet.roundNumber;
        this.phase = packet.phase;
        this.phaseTimer = packet.phaseTimer;
        this.bombTimer = packet.bombTimer;
        this.bombPlantedSite = packet.bombPlantedSite;
        this.announcement = packet.announcement;
        this.matchWinner = packet.matchWinner;
        if (packet.bombPos) {
          this.bombPos = new THREE.Vector3(packet.bombPos.x, packet.bombPos.y, packet.bombPos.z);
          this.bombMesh.position.copy(this.bombPos);
          this.bombMesh.visible = true;
        } else {
          this.bombPos = null;
          this.bombMesh.visible = false;
        }

        for (const snap of packet.players) {
          if (snap.id === this.localId) {
            const local = this.actors.get(this.localId);
            if (local) {
              local.hp = snap.hp;
              local.armor = snap.armor;
              local.hasHelmet = snap.hasHelmet;
              local.hasDefuseKit = snap.hasDefuseKit;
              local.alive = snap.alive;
              local.money = snap.money;
              local.kills = snap.kills;
              local.deaths = snap.deaths;
              local.headshots = snap.headshots;
              local.damage = snap.damage;
              local.hasBomb = snap.hasBomb;
            }
            continue;
          }
          let actor = this.actors.get(snap.id);
          if (!actor) {
            actor = this.createActor(snap.id, snap.name, snap.team, snap.isBot, false);
          }
          actor.targetPos.set(snap.pos.x, snap.pos.y, snap.pos.z);
          actor.targetYaw = snap.yaw;
          actor.targetPitch = snap.pitch;
          actor.speed = snap.speed;
          actor.animState = snap.animState;
          actor.hp = snap.hp;
          actor.armor = snap.armor;
          actor.hasDefuseKit = snap.hasDefuseKit;
          actor.alive = snap.alive;
          actor.hasBomb = snap.hasBomb;
          actor.kills = snap.kills;
          actor.deaths = snap.deaths;
          actor.headshots = snap.headshots;
          actor.damage = snap.damage;
          actor.money = snap.money;
          if (actor.weaponId !== snap.weaponId) {
            actor.weaponId = snap.weaponId;
            actor.rig.setWeapon(snap.weaponId);
          }
          actor.rig.setHasBomb(snap.hasBomb);
        }
      } else if (packet.type === 'fire') {
        if (packet.shooterId !== this.localId) {
          const shooter = this.actors.get(packet.shooterId);
          if (shooter) {
            shooter.rig.triggerMuzzleFlash();
            const dist = Math.hypot(shooter.pos.x - this.camera.position.x, shooter.pos.z - this.camera.position.z);
            this.sound.playGunshot(packet.weaponId, Math.max(0.1, 1 - dist / 65));
          }
        }
      } else if (packet.type === 'kill_event') {
        this.pushKillfeed(packet.item);
      } else if (packet.type === 'utility') {
        const vel = packet.vel ? new THREE.Vector3(packet.vel.x, packet.vel.y, packet.vel.z) : new THREE.Vector3(0, 2, 0);
        this.spawnGrenadeProjectile(packet.kind, new THREE.Vector3(packet.pos.x, packet.pos.y, packet.pos.z), vel, packet.senderId);
      }
    }
  }

  private handlePeerDisconnected(peerId: string): void {
    void peerId;
  }

  private plantBomb(planter: InternalActor, site: 'A' | 'B'): void {
    if (this.bombPlantedSite) return;
    this.bombPlantedSite = site;
    this.phase = 'BOMB_PLANTED';
    this.bombTimer = BOMB_DURATION;
    this.bombBeepTimer = 0.9;
    this.bombPos = new THREE.Vector3(planter.pos.x, 0.08, planter.pos.z);
    this.bombMesh.position.copy(this.bombPos);
    this.bombMesh.visible = true;
    planter.hasBomb = false;
    planter.botPlantProgress = 0;
    planter.money = Math.min(16000, planter.money + 300);
    planter.rig.setHasBomb(false);
    if (planter.botState) planter.botState.hasBomb = false;
    this.announcement = `BOMB HAS BEEN PLANTED AT SITE ${site}!`;
    this.sound.playBombPlanted();
    if (this.cfg.mode === 'host') {
      this.net.broadcast({
        type: 'bomb_event',
        event: 'planted',
        site,
        pos: { x: this.bombPos.x, y: this.bombPos.y, z: this.bombPos.z },
        playerName: planter.name,
      });
    }
  }

  private defuseBomb(): void {
    if (!this.bombPlantedSite) return;
    const site = this.bombPlantedSite;
    if (this.bombPos) {
      const blastPos = this.bombPos.clone();
      this.spawnExplosionEffect(blastPos, 0xff5500, 10.5, 34);
      this.spawnExplosionEffect(blastPos, 0x22d3ee, 7.5, 24);
      const dist = blastPos.distanceTo(this.camera.position);
      if (dist < 45) {
        this.cameraShake = Math.max(this.cameraShake, 0.65 * (1 - dist / 45));
      }
      this.sound.playExplosion();
    }
    this.bombPlantedSite = null;
    this.bombMesh.visible = false;
    this.defuseSecondsLeft = 0;
    this.sound.playBombDefused();
    this.endRound('CT', `COUNTER-TERRORISTS WIN — BOMB DEFUSED (${site})`);
  }

  private getSpectateTarget(): InternalActor | null {
    const livingMates = Array.from(this.actors.values()).filter(
      (a) => !a.isLocal && a.team === this.cfg.team && a.alive
    );
    if (livingMates.length === 0) return null;
    return livingMates[this.spectateIndex % livingMates.length];
  }

  private updateLocalPlayer(dt: number): void {
    const local = this.actors.get(this.localId);
    if (!local) return;

    local.fireCooldown = Math.max(0, local.fireCooldown - dt);
    this.knifeCooldown = Math.max(0, this.knifeCooldown - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);

    if (local.shootFlashTimer > 0) {
      local.shootFlashTimer -= dt;
      if (local.shootFlashTimer <= 0) local.isShooting = false;
    }

    if (local.reloadTimer > 0) {
      local.reloadTimer -= dt;
      if (local.reloadTimer <= 0) {
        local.isReloading = false;
        const wep = WEAPONS[local.weaponId];
        const needed = wep.magSize - (local.magAmmo[local.weaponId] ?? 0);
        const avail = local.reserveAmmo[local.weaponId] ?? 0;
        const take = Math.min(needed, avail);
        local.magAmmo[local.weaponId] = (local.magAmmo[local.weaponId] ?? 0) + take;
        local.reserveAmmo[local.weaponId] = avail - take;
      }
    }

    this.recoilOffsetPitch = THREE.MathUtils.lerp(this.recoilOffsetPitch, 0, Math.min(1, dt * 11));
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.55);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.15);
    this.damageBarTimer = Math.max(0, this.damageBarTimer - dt);

    if (!local.alive) {
      const target = this.getSpectateTarget();
      if (target) {
        const backX = Math.sin(target.yaw) * 3.8;
        const backZ = Math.cos(target.yaw) * 3.8;
        const camX = THREE.MathUtils.clamp(target.pos.x + backX, -MAP_HALF_W + 1.5, MAP_HALF_W - 1.5);
        const camZ = THREE.MathUtils.clamp(target.pos.z + backZ, -MAP_HALF_D + 1.5, MAP_HALF_D - 1.5);
        this.camera.position.lerp(new THREE.Vector3(camX, target.pos.y + 2.6, camZ), Math.min(1, dt * 8));
        this.camera.lookAt(target.pos.x, target.pos.y + 1.35, target.pos.z);
      } else {
        const camX = THREE.MathUtils.clamp(local.pos.x, -MAP_HALF_W + 2, MAP_HALF_W - 2);
        const camZ = THREE.MathUtils.clamp(local.pos.z + 5, -MAP_HALF_D + 2, MAP_HALF_D - 2);
        this.camera.position.set(camX, local.pos.y + 4.5, camZ);
        this.camera.lookAt(local.pos.x, local.pos.y + 0.8, local.pos.z);
      }
      this.viewModel.setVisible(false);
      return;
    }

    const uiBlocked = useGameStore.getState().buyMenuOpen || useGameStore.getState().pauseMenuOpen || useGameStore.getState().settingsOpen;
    const canMove = this.phase !== 'FREEZE' && this.phase !== 'MATCH_END';
    const isCrouching = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const isWalking = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    let moveX = 0;
    let moveZ = 0;
    if (canMove && !uiBlocked) {
      if (this.keys.has('KeyW')) moveZ -= 1;
      if (this.keys.has('KeyS')) moveZ += 1;
      if (this.keys.has('KeyA')) moveX -= 1;
      if (this.keys.has('KeyD')) moveX += 1;
    }

    const wep = WEAPONS[local.weaponId];
    let wishSpeed = 6.7 * wep.moveSpeedMultiplier;
    if (isCrouching) wishSpeed *= 0.54;
    else if (isWalking) wishSpeed *= 0.58;
    if (this.isScoped) wishSpeed *= 0.56;
    else if (this.isAds) wishSpeed *= 0.78;

    const len = Math.hypot(moveX, moveZ);
    let wishX = 0;
    let wishZ = 0;
    if (len > 0.01) {
      moveX /= len;
      moveZ /= len;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      wishX = moveX * cos + moveZ * sin;
      wishZ = -moveX * sin + moveZ * cos;
    }

    // Crisp CS2/Valorant ground acceleration, counter-strafe friction & air-strafe control
    if (local.grounded) {
      const horizSpeed = Math.hypot(this.localVelX, this.localVelZ);
      const friction = len > 0.01 ? 10 : 15;
      if (horizSpeed > 0.001) {
        const drop = horizSpeed * friction * dt;
        const nextSpeed = Math.max(0, horizSpeed - drop);
        const scale = nextSpeed / horizSpeed;
        this.localVelX *= scale;
        this.localVelZ *= scale;
      }
      if (len > 0.01) {
        const targetVx = wishX * wishSpeed;
        const targetVz = wishZ * wishSpeed;
        const dvx = targetVx - this.localVelX;
        const dvz = targetVz - this.localVelZ;
        const dvLen = Math.hypot(dvx, dvz);
        const maxDelta = 54 * dt;
        if (dvLen <= maxDelta || dvLen < 0.001) {
          this.localVelX = targetVx;
          this.localVelZ = targetVz;
        } else {
          this.localVelX += (dvx / dvLen) * maxDelta;
          this.localVelZ += (dvz / dvLen) * maxDelta;
        }
        const newSpeed = Math.hypot(this.localVelX, this.localVelZ);
        if (newSpeed > wishSpeed) {
          this.localVelX = (this.localVelX / newSpeed) * wishSpeed;
          this.localVelZ = (this.localVelZ / newSpeed) * wishSpeed;
        }
      }
    } else if (len > 0.01) {
      const prevAirSpeed = Math.hypot(this.localVelX, this.localVelZ);
      const maxAirSpeed = Math.max(wishSpeed, prevAirSpeed);
      this.localVelX += wishX * 14 * dt;
      this.localVelZ += wishZ * 14 * dt;
      const newAirSpeed = Math.hypot(this.localVelX, this.localVelZ);
      if (newAirSpeed > maxAirSpeed && newAirSpeed > 0.001) {
        this.localVelX = (this.localVelX / newAirSpeed) * maxAirSpeed;
        this.localVelZ = (this.localVelZ / newAirSpeed) * maxAirSpeed;
      }
    }

    // Coyote time & jump buffering for responsive jumping
    this.coyoteTimer = local.grounded ? 0.11 : Math.max(0, this.coyoteTimer - dt);
    if (canMove && !uiBlocked && this.keys.has('Space')) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      local.velY = JUMP_VELOCITY;
      local.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    }

    const prevX = local.pos.x;
    const prevZ = local.pos.z;
    const prevVelY = local.velY;

    local.pos.x += this.localVelX * dt;
    local.pos.z += this.localVelZ * dt;

    // Multi-floor gravity & stair ramp elevation
    local.velY -= GRAVITY * dt;
    local.pos.y += local.velY * dt;
    const floorH = getFloorHeightAt(local.pos.x, local.pos.z, local.pos.y);
    if (local.pos.y <= floorH) {
      local.pos.y = floorH;
      local.velY = 0;
      local.grounded = true;
    } else if (local.grounded && local.pos.y - floorH < 0.75) {
      // Smoothly stick to ramps when walking downhill
      local.pos.y = floorH;
      local.velY = 0;
    } else {
      local.grounded = false;
    }

    // Landing dip feedback
    if (!this.wasGrounded && local.grounded && prevVelY < -3.5) {
      this.landingDip = Math.min(0.11, Math.abs(prevVelY) * 0.012);
      this.sound.playFootstep();
    }
    this.wasGrounded = local.grounded;
    this.landingDip = THREE.MathUtils.lerp(this.landingDip, 0, Math.min(1, dt * 14));

    // Smooth wall sliding: cancel only the blocked axis velocity
    this.resolveHorizontalCollision(local.pos);
    if (dt > 0.0001) {
      this.localVelX = (local.pos.x - prevX) / dt;
      this.localVelZ = (local.pos.z - prevZ) / dt;
    }

    // Keep local player's invisible 3D hitbox rig synced with live position & rotation!
    local.rig.root.position.set(local.pos.x, local.pos.y, local.pos.z);
    local.rig.root.rotation.y = this.yaw;
    local.rig.root.updateMatrixWorld(true);

    const currentSpeed = Math.hypot(this.localVelX, this.localVelZ);
    const isSprinting = currentSpeed > 4.6 && !isCrouching && !isWalking && !this.isAds && !this.mouseDown;

    if (local.grounded && currentSpeed > 2.2 && !isWalking && !isCrouching) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.sound.playFootstep();
        this.footstepTimer = 0.34;
      }
    }

    if (this.mouseDown && wep.automatic && this.isLocked && !uiBlocked) {
      this.tryLocalFire();
    }

    // Plant / Defuse with E (Counter-Strike Defuse Kit: 4.0s vs 8.0s!)
    const holdingE = this.keys.has('KeyE');
    if (holdingE && this.phase === 'LIVE' && local.team === 'T' && local.hasBomb) {
      const site = getBombSiteAt(local.pos.x, local.pos.z);
      if (site) {
        if (this.plantProgress === 0) this.sound.playPlantStart();
        this.plantProgress = Math.min(1, this.plantProgress + dt / PLANT_DURATION);
        if (this.plantProgress >= 1) {
          this.plantBomb(local, site);
          this.plantProgress = 0;
        }
      } else {
        this.plantProgress = 0;
      }
    } else {
      this.plantProgress = 0;
    }

    const defuseDur = local.hasDefuseKit ? DEFUSE_WITH_KIT : DEFUSE_NO_KIT;
    if (holdingE && this.phase === 'BOMB_PLANTED' && local.team === 'CT' && this.bombPos) {
      const dist = Math.hypot(local.pos.x - this.bombPos.x, local.pos.z - this.bombPos.z);
      if (dist < 2.7) {
        if (this.defuseProgress === 0) this.sound.playPlantStart();
        this.defuseProgress = Math.min(1, this.defuseProgress + dt / defuseDur);
        this.defuseSecondsLeft = Math.max(0, (1 - this.defuseProgress) * defuseDur);
        if (this.defuseProgress >= 1) {
          this.defuseBomb();
          this.defuseProgress = 0;
        }
      } else {
        this.defuseProgress = 0;
        this.defuseSecondsLeft = 0;
      }
    } else {
      this.defuseProgress = 0;
      this.defuseSecondsLeft = 0;
    }

    local.speed = currentSpeed;
    local.yaw = this.yaw;
    local.pitch = this.pitch;
    let anim: AnimState = 'idle';
    if (!local.grounded) anim = 'jump';
    else if (this.plantProgress > 0 || this.defuseProgress > 0) anim = 'plant';
    else if (isCrouching) anim = 'crouch';
    else if (currentSpeed > 3.8) anim = 'run';
    else if (currentSpeed > 0.4) anim = 'walk';
    local.animState = anim;

    const moveFactor = Math.min(1, currentSpeed / 5.5);
    const crouchMul = isCrouching ? 0.62 : 1.0;
    const adsMul = this.isAds ? 0.55 : 1.0;
    const airMul = local.grounded ? 1.0 : 2.1;
    this.currentSpread =
      (wep.baseSpread + wep.moveSpread * moveFactor + this.recoilOffsetPitch * 0.45) * crouchMul * adsMul * airMul;

    const targetFov = this.isScoped
      ? 22
      : this.isAds
      ? Math.max(55, this.settings.fov - 16)
      : isSprinting
      ? Math.min(120, this.settings.fov + 5)
      : this.settings.fov;

    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 14));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.25;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.25;
    const targetEye = isCrouching ? CROUCH_EYE_HEIGHT : STAND_EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.lerp(this.currentEyeHeight, targetEye, Math.min(1, dt * 14));
    this.camera.position.set(
      local.pos.x + shakeX,
      local.pos.y + this.currentEyeHeight - this.landingDip + shakeY,
      local.pos.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch + this.recoilOffsetPitch;

    this.viewModel.update(dt, currentSpeed, local.grounded, isSprinting);
  }

  private updateBotsAndRemoteActors(dt: number): void {
    const canMove = this.phase === 'LIVE' || this.phase === 'BOMB_PLANTED';
    const smokeSpheres: SmokeSphere[] = this.smokes.map((s) => ({ center: s.center, radius: s.radius }));

    const allBotStates: BotEntityState[] = [];
    for (const a of this.actors.values()) {
      if (a.alive) {
        allBotStates.push(
          a.botState ?? {
            id: a.id,
            team: a.team,
            pos: a.pos,
            velX: a.isLocal ? this.localVelX : a.velX,
            velZ: a.isLocal ? this.localVelZ : a.velZ,
            yaw: a.yaw,
            pitch: a.pitch,
            alive: a.alive,
            hasBomb: a.hasBomb,
            weaponId: a.weaponId,
            hp: a.hp,
            money: a.money,
            fireCooldown: 0,
            targetWaypointId: null,
            path: [],
            strafeDir: 1,
            strafeTimer: 1,
            reactionTimer: 0,
            lastEnemyId: null,
            magAmmo: 30,
            reloadTimer: 0,
            isReloading: false,
            burstCount: 0,
            burstPauseTimer: 0,
            stuckTimer: 0,
            lastCheckPos: a.pos,
            preferredSite: 'A',
            unstuckTimer: 0,
            unstuckDirX: 0,
            unstuckDirZ: 0,
            blockedWaypointId: null,
            alertPos: null,
            alertTimer: 0,
            postPlantSpotId: null,
            meleeCooldown: 0,
            crouchTimer: 0,
            crouching: a.animState === 'crouch' || a.animState === 'plant',
            openingGoalId: null,
            openingDone: true,
            skillRating: 0.5,
          }
        );
      }
    }

    const isBombBeingDefused =
      this.defuseProgress > 0 ||
      Array.from(this.actors.values()).some((a) => a.alive && a.team === 'CT' && a.botDefuseProgress > 0);

    for (const actor of this.actors.values()) {
      if (actor.isLocal) continue;

      if (actor.isBot && this.cfg.mode !== 'client' && actor.botState) {
        actor.botState.pos = actor.pos;
        actor.botState.velX = actor.velX;
        actor.botState.velZ = actor.velZ;
        actor.botState.yaw = actor.yaw;
        actor.botState.pitch = actor.pitch;
        actor.botState.alive = actor.alive;
        actor.botState.hp = actor.hp;
        actor.botState.weaponId = actor.weaponId;
        actor.botState.hasBomb = actor.hasBomb;
        actor.botState.crouching = actor.animState === 'crouch' || actor.animState === 'plant';
        // Equal 50/50 high-intelligence balance for both teams
        actor.botState.skillRating = 0.5;

        const action = this.botAI.updateBot(
          dt,
          actor.botState,
          allBotStates,
          this.mapColliders,
          smokeSpheres,
          this.bombPlantedSite,
          this.bombPos ? { x: this.bombPos.x, y: this.bombPos.y, z: this.bombPos.z } : null,
          canMove,
          this.bombTimer,
          isBombBeingDefused
        );

        if (actor.alive && canMove) {
          const targetSpeed = action.crouching ? 2.55 : action.isWalking ? 3.25 : 5.15;
          const accelLerp = Math.min(1, dt * 11);
          actor.velX = THREE.MathUtils.lerp(actor.velX, action.moveX * targetSpeed, accelLerp);
          actor.velZ = THREE.MathUtils.lerp(actor.velZ, action.moveZ * targetSpeed, accelLerp);

          const prevX = actor.pos.x;
          const prevZ = actor.pos.z;
          actor.pos.x += actor.velX * dt;
          actor.pos.z += actor.velZ * dt;
          this.resolveHorizontalCollision(actor.pos);

          // Actor-to-actor separation so CT & T bots never overlap in the same spot
          for (const other of this.actors.values()) {
            if (!other.alive || other.id === actor.id) continue;
            const sdx = actor.pos.x - other.pos.x;
            const sdz = actor.pos.z - other.pos.z;
            const sdist = Math.hypot(sdx, sdz);
            const minSep = 0.95;
            if (sdist < minSep && sdist > 0.001) {
              const push = other.isLocal ? minSep - sdist : (minSep - sdist) * 0.5;
              const nx = sdx / sdist;
              const nz = sdz / sdist;
              actor.pos.x += nx * push;
              actor.pos.z += nz * push;
              if (!other.isLocal) {
                other.pos.x -= nx * push;
                other.pos.z -= nz * push;
              }
            }
          }
          this.resolveHorizontalCollision(actor.pos);

          if (dt > 0.0001) {
            actor.velX = (actor.pos.x - prevX) / dt;
            actor.velZ = (actor.pos.z - prevZ) / dt;
          }

          const targetFloorY = getFloorHeightAt(actor.pos.x, actor.pos.z, actor.pos.y);
          actor.pos.y = THREE.MathUtils.lerp(actor.pos.y, targetFloorY, Math.min(1, dt * 12));

          actor.speed = Math.hypot(actor.velX, actor.velZ);
          actor.yaw = action.yaw;
          actor.pitch = action.pitch;
          actor.isReloading = actor.botState.isReloading;

          actor.animState =
            action.shouldPlant || action.shouldDefuse
              ? 'plant'
              : action.crouching
              ? 'crouch'
              : actor.speed > 3.6
              ? 'run'
              : actor.speed > 0.25
              ? 'walk'
              : 'idle';

          if (action.shouldMelee) {
            actor.rig.triggerMeleeSlash();
            const distToLocal = Math.hypot(actor.pos.x - this.camera.position.x, actor.pos.z - this.camera.position.z);
            if (distToLocal < 24) {
              this.sound.playKnifeSlash();
            }
            const fwdX = -Math.sin(actor.yaw);
            const fwdZ = -Math.cos(actor.yaw);
            let bestVictim: InternalActor | null = null;
            let bestDist = 2.85;
            for (const other of this.actors.values()) {
              if (!other.alive || other.id === actor.id || other.team === actor.team) continue;
              const odx = other.pos.x - actor.pos.x;
              const odz = other.pos.z - actor.pos.z;
              const odist = Math.hypot(odx, odz);
              if (odist <= bestDist && odist > 0.01) {
                const dot = (odx * fwdX + odz * fwdZ) / odist;
                if (dot > 0.15) {
                  bestDist = odist;
                  bestVictim = other;
                }
              }
            }
            if (bestVictim) {
              this.spawnSparks(
                new THREE.Vector3(bestVictim.pos.x, bestVictim.pos.y + 1.25, bestVictim.pos.z),
                0xef4444
              );
              this.applyDamage(actor, bestVictim, 'knife', 'body', bestDist);
            }
          }

          if (action.shouldReload && !actor.botState.isReloading) {
            actor.botState.isReloading = true;
            actor.botState.reloadTimer = WEAPONS[actor.weaponId].reloadTime;
            actor.isReloading = true;
          }

          if (action.shouldPlant) {
            const site = getBombSiteAt(actor.pos.x, actor.pos.z);
            if (site) {
              if (actor.botPlantProgress === 0) this.sound.playPlantStart();
              actor.botPlantProgress += dt / PLANT_DURATION;
              if (actor.botPlantProgress >= 1) {
                this.plantBomb(actor, site);
                actor.botPlantProgress = 0;
              }
            } else {
              actor.botPlantProgress = 0;
            }
          } else {
            actor.botPlantProgress = 0;
          }

          if (action.shouldDefuse) {
            const bDur = actor.hasDefuseKit ? DEFUSE_WITH_KIT : DEFUSE_NO_KIT;
            if (actor.botDefuseProgress === 0) this.sound.playPlantStart();
            actor.botDefuseProgress += dt / bDur;
            if (actor.botDefuseProgress >= 1) {
              actor.botDefuseProgress = 0;
              this.defuseBomb();
            }
          } else {
            actor.botDefuseProgress = 0;
          }

          if (action.shouldFire) {
            const wep = WEAPONS[actor.weaponId];
            const skill = actor.botState.skillRating;
            const cooldownMul = skill >= 0.55 ? 1.04 : skill <= 0.45 ? 1.32 : 1.14;
            const skillSpreadMul = skill >= 0.55 ? 0.78 : skill <= 0.45 ? 1.42 : 1.0;

            actor.botState.fireCooldown = Math.max(0.11, (60 / wep.fireRateRpm) * cooldownMul);
            if (wep.magSize > 0) actor.botState.magAmmo = Math.max(0, actor.botState.magAmmo - 1);
            actor.isShooting = true;
            actor.shootFlashTimer = 0.08;
            actor.rig.triggerMuzzleFlash();

            const eyeY = actor.pos.y + (action.crouching ? 1.15 : 1.48);
            const origin = new THREE.Vector3(actor.pos.x, eyeY, actor.pos.z);
            const dir = new THREE.Vector3(0, 0, -1)
              .applyEuler(new THREE.Euler(actor.pitch, actor.yaw, 0, 'YXZ'))
              .normalize();
            let baseInacc =
              wep.id === 'awp'
                ? action.crouching
                  ? 0.008
                  : 0.014
                : wep.id === 'ak47' || wep.id === 'm4a4'
                ? action.crouching
                  ? 0.016
                  : 0.025
                : action.crouching
                ? 0.019
                : 0.03;
            baseInacc *= skillSpreadMul;
            if (actor.botState.burstCount <= 1) baseInacc *= 0.75;
            dir.x += (Math.random() - 0.5) * baseInacc;
            dir.y += (Math.random() - 0.5) * (baseInacc * 0.75);
            dir.z += (Math.random() - 0.5) * baseInacc;
            dir.normalize();

            const distToLocal = Math.hypot(actor.pos.x - this.camera.position.x, actor.pos.z - this.camera.position.z);
            this.sound.playGunshot(actor.weaponId, Math.max(0.08, 1 - distToLocal / 55));
            this.performShotRaycast(actor, origin, dir, actor.weaponId);
          }
        }

        if (actor.shootFlashTimer > 0) {
          actor.shootFlashTimer -= dt;
          if (actor.shootFlashTimer <= 0) actor.isShooting = false;
        }

        actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
        actor.rig.root.rotation.y = actor.yaw;
      } else {
        actor.rig.root.position.lerp(actor.targetPos, Math.min(1, dt * 14));
        actor.pos.x = actor.rig.root.position.x;
        actor.pos.y = actor.rig.root.position.y;
        actor.pos.z = actor.rig.root.position.z;
        actor.yaw = THREE.MathUtils.lerp(actor.yaw, actor.targetYaw, Math.min(1, dt * 14));
        actor.pitch = THREE.MathUtils.lerp(actor.pitch, actor.targetPitch, Math.min(1, dt * 14));
        actor.rig.root.rotation.y = actor.yaw;
      }

      actor.rig.updateAnimation(dt, actor.alive ? actor.animState : 'death', actor.speed, actor.pitch, actor.isShooting, actor.isReloading);
      const isMate = actor.team === this.cfg.team && actor.alive;
      actor.rig.setTeammateTagVisible(isMate, actor.hp / 100, this.camera.position);
    }
  }

  private updateRoundTimer(dt: number): void {
    if (this.cfg.mode === 'client' || this.phase === 'WAITING') return;

    if (this.phase === 'FREEZE') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'LIVE';
        this.phaseTimer = ROUND_TIME;
        this.announcement = '';
      }
    } else if (this.phase === 'LIVE') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.endRound('CT', 'COUNTER-TERRORISTS WIN — TIME EXPIRED');
      }
    } else if (this.phase === 'BOMB_PLANTED') {
      this.bombTimer -= dt;
      this.bombBeepTimer -= dt;
      const urgent = this.bombTimer < 10;
      const interval = this.bombTimer < 5 ? 0.16 : this.bombTimer < 10 ? 0.34 : 0.85;
      if (this.bombBeepTimer <= 0) {
        this.bombBeepTimer = interval;
        this.sound.playBombBeep(urgent);
        (this.bombLed.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
        setTimeout(() => {
          (this.bombLed.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
        }, 70);
      }
      if (this.bombTimer <= 0) {
        this.sound.playExplosion();
        if (this.bombPos) this.spawnExplosionEffect(this.bombPos, 0xff5500, 12, 36);
        this.cameraShake = 0.85;
        this.bombMesh.visible = false;
        this.endRound('T', 'TERRORISTS WIN — TARGET DETONATED', true);
      }
    } else if (this.phase === 'ROUND_END') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.startRound(this.roundNumber + 1);
      }
    }
  }

  public toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    this.flashlightManualOverride = true;
    this.flashlight.intensity = this.flashlightOn ? 9.5 : 0;
    this.viewModel.setFlashlightActive(this.flashlightOn);
    this.sound.playFlashlightToggle();
    this.syncHudStore();
  }

  private updateDayNightCycle(dt: number): void {
    // Smooth progression from bright Daytime (0) -> Sunset (0.5) -> Dark Night (1.0)
    if (this.timeOfDay < 1.0) {
      this.timeOfDay = Math.min(1.0, this.timeOfDay + dt / DAY_NIGHT_CYCLE_SECONDS);
    }

    const t = this.timeOfDay;
    this.timePhase = t < 0.38 ? 'DAY' : t < 0.65 ? 'DUSK' : 'NIGHT';

    // Color stops
    const dayZenith = new THREE.Color(0x3b8eea);
    const duskZenith = new THREE.Color(0x3a2a68);
    const nightZenith = new THREE.Color(0x050917);

    const dayHorizon = new THREE.Color(0xdbf0ff);
    const duskHorizon = new THREE.Color(0xe88b5a);
    const nightHorizon = new THREE.Color(0x0d1b38);

    const daySun = new THREE.Color(0xfff8eb);
    const duskSun = new THREE.Color(0xff9248);
    const nightMoon = new THREE.Color(0x7aa8e8);

    const zenith = new THREE.Color();
    const horizon = new THREE.Color();
    const sunCol = new THREE.Color();

    if (t < 0.5) {
      const k = t / 0.5;
      zenith.lerpColors(dayZenith, duskZenith, k);
      horizon.lerpColors(dayHorizon, duskHorizon, k);
      sunCol.lerpColors(daySun, duskSun, k);
    } else {
      const k = (t - 0.5) / 0.5;
      zenith.lerpColors(duskZenith, nightZenith, k);
      horizon.lerpColors(duskHorizon, nightHorizon, k);
      sunCol.lerpColors(duskSun, nightMoon, k);
    }

    const nightFactor = Math.max(0, Math.min(1, (t - 0.24) / 0.55));
    this.skyMaterial.uniforms.uZenithColor.value.copy(zenith);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(horizon);
    this.skyMaterial.uniforms.uNightFactor.value = nightFactor;

    // Sun sweeps down toward horizon, then moonlight rises gently
    const arcAngle = t < 0.62 ? (1 - t / 0.62) * 1.15 + 0.08 : ((t - 0.62) / 0.38) * 0.72 + 0.16;
    const sunX = 36 * Math.cos(t * Math.PI * 0.85);
    const sunY = Math.max(12, Math.sin(arcAngle) * 62);
    const sunZ = 28 - t * 44;
    this.sunLight.position.set(sunX, sunY, sunZ);
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = THREE.MathUtils.lerp(2.4, 0.55, nightFactor);
    this.skyMaterial.uniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();

    this.ambientLight.intensity = THREE.MathUtils.lerp(0.95, 0.22, nightFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.35, 0.32, nightFactor);
    this.rimLight.color.lerpColors(new THREE.Color(0x93c5fd), new THREE.Color(0xf43f5e), nightFactor);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.55, 0.65, nightFactor);

    const fog = this.scene.fog as THREE.FogExp2;
    if (fog) {
      fog.color.copy(horizon);
      fog.density = THREE.MathUtils.lerp(0.0045, 0.0145, nightFactor);
    }
    this.scene.background = horizon.clone();

    // Ramp cyberpunk neon wall-bottom strips & red/blue lights as darkness arrives
    this.neonPulseTime += dt;
    const neonEase = Math.pow(nightFactor, 1.2);
    for (const nl of this.ambientNeonLights) {
      nl.light.intensity = THREE.MathUtils.lerp(0.0, nl.nightIntensity, neonEase);
    }
    const stripEase = Math.pow(nightFactor, 1.15);
    for (const strip of this.nightNeonStrips) {
      const pulse = 0.92 + 0.08 * Math.sin(this.neonPulseTime * 3.2 + strip.phase);
      const op = THREE.MathUtils.lerp(0.0, strip.baseOpacity * pulse, stripEase);
      strip.mat.opacity = op;
      strip.mat.visible = op > 0.02;
    }

    // Auto-enable weapon flashlight when night falls (unless user already toggled it manually)
    if (t >= 0.64 && !this.flashlightOn && !this.flashlightManualOverride) {
      this.flashlightOn = true;
      this.flashlight.intensity = 9.5;
      this.viewModel.setFlashlightActive(true);
      this.sound.playFlashlightToggle();
      if (!this.autoFlashlightAnnounced) {
        this.autoFlashlightAnnounced = true;
        this.announcement = 'NIGHTFALL — TACTICAL FLASHLIGHT ENABLED [T]';
      }
    }
  }

  private updateEffects(dt: number): void {
    if (this.dustPoints.visible) {
      this.dustPoints.rotation.y += dt * 0.01;
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      g.pos.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      const fH = getFloorHeightAt(g.pos.x, g.pos.z, g.pos.y) + 0.12;
      if (g.pos.y < fH) {
        g.pos.y = fH;
        if (Math.abs(g.vel.y) > 1.2) {
          g.vel.y *= -0.45;
          g.vel.x *= 0.68;
          g.vel.z *= 0.68;
          if (g.bounces < 3) {
            this.sound.playGrenadeBounce();
            g.bounces += 1;
          }
        } else {
          g.vel.y = 0;
          g.vel.x *= 0.82;
          g.vel.z *= 0.82;
        }
      }

      for (const box of COLLIDABLE_BOXES) {
        const minX = box.x - box.w / 2 - 0.15;
        const maxX = box.x + box.w / 2 + 0.15;
        const minZ = box.z - box.d / 2 - 0.15;
        const maxZ = box.z + box.d / 2 + 0.15;
        const botY = box.y - box.h / 2;
        const topY = box.y + box.h / 2;
        if (g.pos.y > botY && g.pos.y < topY && g.pos.x > minX && g.pos.x < maxX && g.pos.z > minZ && g.pos.z < maxZ) {
          const dxMin = Math.abs(g.pos.x - minX);
          const dxMax = Math.abs(maxX - g.pos.x);
          const dzMin = Math.abs(g.pos.z - minZ);
          const dzMax = Math.abs(maxZ - g.pos.z);
          const m = Math.min(dxMin, dxMax, dzMin, dzMax);
          if (m === dxMin) { g.pos.x = minX; g.vel.x *= -0.5; }
          else if (m === dxMax) { g.pos.x = maxX; g.vel.x *= -0.5; }
          else if (m === dzMin) { g.pos.z = minZ; g.vel.z *= -0.5; }
          else { g.pos.z = maxZ; g.vel.z *= -0.5; }
          if (g.bounces < 4) {
            this.sound.playGrenadeBounce();
            g.bounces += 1;
          }
        }
      }

      g.mesh.position.copy(g.pos);

      g.trailTimer -= dt;
      if (g.trailTimer <= 0 && this.settings.particlesEnabled) {
        g.trailTimer = 0.05;
        const trailCol = g.kind === 'he' ? 0xf43f5e : g.kind === 'flash' ? 0x22d3ee : 0x94a3b8;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: trailCol }));
        m.position.copy(g.pos);
        this.scene.add(m);
        this.sparks.push({ mesh: m, vel: new THREE.Vector3(0, 0.3, 0), life: 0.25 });
      }

      if (g.fuse <= 0) {
        this.scene.remove(g.mesh);
        this.detonateGrenade(g);
        this.grenades.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age += dt;
      const p = ex.age / ex.maxAge;
      const easeOut = 1 - Math.pow(1 - p, 3);
      ex.core.scale.setScalar(0.5 + easeOut * ex.maxRadius * 0.9);
      (ex.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.95);
      ex.ring.scale.setScalar(0.5 + easeOut * ex.maxRadius * 2.2);
      (ex.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.8);
      ex.light.intensity = Math.max(0, (1 - p) * 20);
      if (ex.age >= ex.maxAge) {
        this.scene.remove(ex.core, ex.ring, ex.light);
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.obj);
        t.geo.dispose();
        t.mat.dispose();
        this.tracers.splice(i, 1);
      } else {
        t.mat.opacity = t.life / t.maxLife;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vel.y -= 14 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vel.y -= 15 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      if (c.mesh.position.y < 0.02) {
        c.mesh.position.y = 0.02;
        c.vel.y *= -0.35;
        c.vel.x *= 0.6;
        c.vel.z *= 0.6;
      }
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.casings.splice(i, 1);
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.age += dt;
      const grow = s.age < 1.35 ? THREE.MathUtils.lerp(0.12, 1.0, s.age / 1.35) : 1.0;
      const fade = s.age > s.maxAge - 2.6 ? Math.max(0, (s.maxAge - s.age) / 2.6) : 1.0;

      for (const p of s.puffs) {
        p.mesh.scale.setScalar(grow * (0.94 + Math.sin(s.age * 1.1 + p.phase) * 0.08));
        p.mesh.position.y = p.baseOffset.y + Math.sin(s.age * 0.9 + p.phase) * 0.18;
        p.mesh.rotation.y += dt * p.rotSpeed;
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = 0.82 * fade;
      }
      if (s.age >= s.maxAge) {
        this.scene.remove(s.group);
        this.smokes.splice(i, 1);
      }
    }
  }

  private buildSnapshots(): PlayerSnapshot[] {
    return Array.from(this.actors.values()).map((a) => ({
      id: a.id,
      name: a.name,
      team: a.team,
      isBot: a.isBot,
      isLocal: a.isLocal,
      pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z },
      yaw: a.yaw,
      pitch: a.pitch,
      speed: a.speed,
      animState: a.animState,
      weaponId: a.weaponId,
      hp: a.hp,
      armor: a.armor,
      hasHelmet: a.hasHelmet,
      hasDefuseKit: a.hasDefuseKit,
      alive: a.alive,
      hasBomb: a.hasBomb,
      money: a.money,
      kills: a.kills,
      deaths: a.deaths,
      assists: a.assists,
      headshots: a.headshots,
      damage: a.damage,
      ping: a.ping,
      isShooting: a.isShooting,
      isReloading: a.isReloading,
    }));
  }

  private syncHudStore(): void {
    const local = this.actors.get(this.localId);
    if (!local) return;
    const snapshots = this.buildSnapshots();
    const hitActive = performance.now() - this.hitmarkerState.timestamp < 220;
    const specTarget = !local.alive ? this.getSpectateTarget() : null;

    useGameStore.getState().setHUD({
      localId: this.localId,
      playerName: this.cfg.playerName,
      team: local.team,
      hp: local.hp,
      armor: local.armor,
      hasHelmet: local.hasHelmet,
      hasDefuseKit: local.hasDefuseKit,
      defuseSecondsLeft: this.defuseSecondsLeft,
      playerFloor: local.pos.y >= 2.2 ? 2 : 1,
      botsPerTeam: this.cfg.botsPerTeam,
      timeOfDay: this.timeOfDay,
      timePhase: this.timePhase,
      flashlightOn: this.flashlightOn,
      money: local.money,
      weaponId: local.weaponId,
      ammo: local.magAmmo[local.weaponId] ?? 0,
      reserveAmmo: local.reserveAmmo[local.weaponId] ?? 0,
      inventory: [...local.inventory],
      hasBomb: local.hasBomb,
      isDead: !local.alive,
      isReloading: local.isReloading,
      isScoped: this.isScoped,
      isAds: this.isAds,
      fps: this.currentFps,
      damageFlash: this.damageFlash,
      damageAngle: this.damageAngle,
      lastDamageTaken: this.lastDamageTaken,
      damageBarAlpha: Math.min(1, this.damageBarTimer * 1.6),
      spectatingName: specTarget ? specTarget.name : null,
      flashAlpha: this.flashAlpha,
      spread: this.currentSpread,
      phase: this.phase,
      phaseTimer: Math.max(0, this.phase === 'BOMB_PLANTED' ? this.bombTimer : this.phaseTimer),
      ctScore: this.ctScore,
      tScore: this.tScore,
      roundNumber: this.roundNumber,
      maxRounds: this.cfg.maxRounds,
      bombPlantedSite: this.bombPlantedSite,
      bombPos: this.bombPos ? { x: this.bombPos.x, y: this.bombPos.y, z: this.bombPos.z } : null,
      plantProgress: this.plantProgress,
      defuseProgress: this.defuseProgress,
      killfeed: this.killfeed,
      players: snapshots,
      announcement: this.announcement,
      matchWinner: this.matchWinner,
      hitmarker: hitActive ? this.hitmarkerState : { active: false, headshot: false, kill: false, timestamp: 0 },
    });
  }

  private updateDinos(dt: number): void {
    const canHunt = this.phase === 'LIVE' || this.phase === 'BOMB_PLANTED';
    for (let i = this.dinos.length - 1; i >= 0; i--) {
      const d = this.dinos[i];
      if (!d.alive) {
        d.deathTimer -= dt;
        d.rig.updateAnimation(dt, 0, true);
        if (d.deathTimer <= 0) {
          this.scene.remove(d.rig.root);
          this.dinos.splice(i, 1);
        }
        continue;
      }

      d.biteCooldown = Math.max(0, d.biteCooldown - dt);
      let speed = 0;

      if (canHunt) {
        let target: InternalActor | null = null;
        let bestDist = Infinity;
        for (const a of this.actors.values()) {
          if (!a.alive || a.team === d.team) continue;
          const dist = Math.hypot(a.pos.x - d.pos.x, a.pos.z - d.pos.z);
          if (dist < bestDist) {
            bestDist = dist;
            target = a;
          }
        }

        if (target) {
          const dx = target.pos.x - d.pos.x;
          const dz = target.pos.z - d.pos.z;
          const dist = Math.hypot(dx, dz) || 1;
          let dirX = dx / dist;
          let dirZ = dz / dist;

          // Simple 3-ray whisker obstacle avoidance against map walls/crates
          const fwdHit = raycastMapBoxes(d.pos.x, d.pos.y + 0.9, d.pos.z, dirX, 0, dirZ, 2.2);
          if (fwdHit < 2.1) {
            const angL = Math.atan2(dirZ, dirX) + 0.72;
            const angR = Math.atan2(dirZ, dirX) - 0.72;
            const lDist = raycastMapBoxes(d.pos.x, d.pos.y + 0.9, d.pos.z, Math.cos(angL), 0, Math.sin(angL), 2.4);
            const rDist = raycastMapBoxes(d.pos.x, d.pos.y + 0.9, d.pos.z, Math.cos(angR), 0, Math.sin(angR), 2.4);
            const chosen = lDist >= rDist ? angL : angR;
            dirX = Math.cos(chosen);
            dirZ = Math.sin(chosen);
          }

          const desiredYaw = Math.atan2(-dirX, -dirZ);
          let diff = desiredYaw - d.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          d.yaw += diff * Math.min(1, dt * 6.5);

          const targetSpeed = dist > 3.4 ? 5.8 : 0;
          d.velX = THREE.MathUtils.lerp(d.velX, dirX * targetSpeed, Math.min(1, dt * 8));
          d.velZ = THREE.MathUtils.lerp(d.velZ, dirZ * targetSpeed, Math.min(1, dt * 8));

          const prevX = d.pos.x;
          const prevZ = d.pos.z;
          d.pos.x += d.velX * dt;
          d.pos.z += d.velZ * dt;
          this.resolveHorizontalCollision(d.pos);
          if (dt > 0.0001) {
            d.velX = (d.pos.x - prevX) / dt;
            d.velZ = (d.pos.z - prevZ) / dt;
          }
          d.pos.y = THREE.MathUtils.lerp(d.pos.y, getFloorHeightAt(d.pos.x, d.pos.z, d.pos.y), Math.min(1, dt * 10));
          speed = Math.hypot(d.velX, d.velZ);

          // Giant Godzilla bite + ground-shake attack on nearby enemy
          if (dist <= 4.8 && d.biteCooldown <= 0) {
            d.biteCooldown = 0.85;
            d.rig.triggerBite();
            this.sound.playDinoBite();
            const localDist = Math.hypot(d.pos.x - this.camera.position.x, d.pos.z - this.camera.position.z);
            if (localDist < 22) {
              this.cameraShake = Math.max(this.cameraShake, 0.22 * (1 - localDist / 22));
            }
            this.spawnSparks(new THREE.Vector3(target.pos.x, target.pos.y + 1.4, target.pos.z), 0xef4444);
            const owner = this.actors.get(d.ownerId);
            if (owner) {
              // Extra 20 kaiju stomp bonus on top of knife (55) = ~75 total bite impact!
              target.hp = Math.max(1, target.hp - 20);
              this.applyDamage(owner, target, 'knife', 'body', dist);
            }
          }
        }
      }

      d.rig.root.position.set(d.pos.x, d.pos.y, d.pos.z);
      d.rig.root.rotation.y = d.yaw;
      d.rig.root.updateMatrixWorld(true);
      d.rig.setHpRatio(d.hp / d.maxHp, this.camera.position);
      d.rig.updateAnimation(dt, speed, false);
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    this.updateLocalPlayer(dt);
    this.updateBotsAndRemoteActors(dt);
    this.updateDinos(dt);
    this.updateRoundTimer(dt);
    this.updateDayNightCycle(dt);
    this.updateEffects(dt);

    this.networkSyncTimer += dt;
    if (this.networkSyncTimer >= 0.05) {
      this.networkSyncTimer = 0;
      const local = this.actors.get(this.localId);
      if (this.cfg.mode === 'client' && local) {
        this.net.sendToHost({
          type: 'state',
          senderId: this.localId,
          pos: { x: local.pos.x, y: local.pos.y, z: local.pos.z },
          yaw: local.yaw,
          pitch: local.pitch,
          speed: local.speed,
          animState: local.animState,
          weaponId: local.weaponId,
          isShooting: local.isShooting,
          isReloading: local.isReloading,
          alive: local.alive,
        });
      } else if (this.cfg.mode === 'host' && this.net.getConnectedCount() > 0) {
        this.net.broadcast({
          type: 'world_snapshot',
          players: this.buildSnapshots(),
          ctScore: this.ctScore,
          tScore: this.tScore,
          roundNumber: this.roundNumber,
          phase: this.phase,
          phaseTimer: this.phaseTimer,
          bombPlantedSite: this.bombPlantedSite,
          bombPos: this.bombPos ? { x: this.bombPos.x, y: this.bombPos.y, z: this.bombPos.z } : null,
          bombTimer: this.bombTimer,
          announcement: this.announcement,
          matchWinner: this.matchWinner,
        });
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.066) {
      this.hudSyncTimer = 0;
      this.syncHudStore();
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    this.unsubSettings();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('mousemove', this.onMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    document.removeEventListener('mouseup', this.onMouseUpBound);
    document.removeEventListener('wheel', this.onWheelBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);

    this.net.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.cfg.container) {
      this.cfg.container.removeChild(this.renderer.domElement);
    }
  }
}
