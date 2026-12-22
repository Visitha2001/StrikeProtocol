import { create } from 'zustand';
import {
  HitmarkerState,
  KillFeedItem,
  PlayerSnapshot,
  RoundPhase,
  Team,
  Vec3,
  WeaponId,
} from '@/game/types';

export interface GameHUDState {
  localId: string;
  playerName: string;
  team: Team;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  defuseSecondsLeft: number;
  playerFloor: 1 | 2;
  botsPerTeam: number;
  timeOfDay: number;
  timePhase: 'DAY' | 'DUSK' | 'NIGHT';
  flashlightOn: boolean;
  money: number;
  weaponId: WeaponId;
  ammo: number;
  reserveAmmo: number;
  inventory: WeaponId[];
  hasBomb: boolean;
  isDead: boolean;
  isReloading: boolean;
  isScoped: boolean;
  isAds: boolean;
  fps: number;
  damageFlash: number;
  damageAngle: number;
  lastDamageTaken: number;
  damageBarAlpha: number;
  hasDeployed: boolean;
  pauseMenuOpen: boolean;
  settingsOpen: boolean;
  spectatingName: string | null;
  flashAlpha: number;
  spread: number;
  phase: RoundPhase;
  phaseTimer: number;
  ctScore: number;
  tScore: number;
  roundNumber: number;
  maxRounds: number;
  bombPlantedSite: 'A' | 'B' | null;
  bombPos: Vec3 | null;
  plantProgress: number;
  defuseProgress: number;
  killfeed: KillFeedItem[];
  players: PlayerSnapshot[];
  buyMenuOpen: boolean;
  scoreboardOpen: boolean;
  isLocked: boolean;
  matchWinner: Team | null;
  roomCode: string;
  networkStatus: string;
  announcement: string;
  hitmarker: HitmarkerState;
  setHUD: (partial: Partial<GameHUDState>) => void;
  resetStore: () => void;
}

const INITIAL_HUD: Omit<GameHUDState, 'setHUD' | 'resetStore'> = {
  localId: '',
  playerName: 'Agent',
  team: 'CT',
  hp: 100,
  armor: 0,
  hasHelmet: false,
  hasDefuseKit: false,
  defuseSecondsLeft: 0,
  playerFloor: 1,
  botsPerTeam: 4,
  timeOfDay: 0,
  timePhase: 'DAY',
  flashlightOn: false,
  money: 800,
  weaponId: 'usp',
  ammo: 12,
  reserveAmmo: 24,
  inventory: ['knife', 'usp'],
  hasBomb: false,
  isDead: false,
  isReloading: false,
  isScoped: false,
  isAds: false,
  fps: 60,
  damageFlash: 0,
  damageAngle: 0,
  lastDamageTaken: 0,
  damageBarAlpha: 0,
  hasDeployed: false,
  pauseMenuOpen: false,
  settingsOpen: false,
  spectatingName: null,
  flashAlpha: 0,
  spread: 0.005,
  phase: 'FREEZE',
  phaseTimer: 5,
  ctScore: 0,
  tScore: 0,
  roundNumber: 1,
  maxRounds: 12,
  bombPlantedSite: null,
  bombPos: null,
  plantProgress: 0,
  defuseProgress: 0,
  killfeed: [],
  players: [],
  buyMenuOpen: false,
  scoreboardOpen: false,
  isLocked: false,
  matchWinner: null,
  roomCode: '',
  networkStatus: 'INITIALIZING',
  announcement: 'ROUND 1 — PISTOL ROUND',
  hitmarker: { active: false, headshot: false, kill: false, timestamp: 0 },
};

export const useGameStore = create<GameHUDState>((set) => ({
  ...INITIAL_HUD,
  setHUD: (partial) => set((state) => ({ ...state, ...partial })),
  resetStore: () => set({ ...INITIAL_HUD }),
}));
