export type Team = 'CT' | 'T';

export type WeaponId =
  | 'knife'
  | 'usp'
  | 'glock'
  | 'deagle'
  | 'mp9'
  | 'ak47'
  | 'm4a4'
  | 'm249'
  | 'laser'
  | 'awp'
  | 'flash'
  | 'smoke'
  | 'he';

export type WeaponCategory = 'melee' | 'secondary' | 'primary' | 'utility';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  teamRestriction: Team | 'BOTH';
  price: number;
  killReward: number;
  damage: number;
  headshotMultiplier: number;
  armorPenetration: number;
  fireRateRpm: number;
  magSize: number;
  reserveAmmo: number;
  reloadTime: number; // seconds
  baseSpread: number; // radians
  moveSpread: number; // extra radians while moving
  recoilKick: number; // vertical pitch kick in radians
  automatic: boolean;
  scoped: boolean;
  moveSpeedMultiplier: number;
  range: number;
  color: string;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  description: string;
}

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'shoot'
  | 'reload'
  | 'plant'
  | 'death';

export type RoundPhase =
  | 'WAITING'
  | 'FREEZE'
  | 'LIVE'
  | 'BOMB_PLANTED'
  | 'ROUND_END'
  | 'MATCH_END';

export type BuyItem = WeaponId | 'kevlar' | 'helmet' | 'defuse_kit' | 'dinosaur';

export type GameMode = 'solo' | 'host' | 'client';

export type HitZone = 'head' | 'body' | 'limb';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: Team;
  isBot: boolean;
  isLocal: boolean;
  pos: Vec3;
  yaw: number;
  pitch: number;
  speed: number;
  animState: AnimState;
  weaponId: WeaponId;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  alive: boolean;
  hasBomb: boolean;
  money: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  damage: number;
  ping: number;
  isShooting: boolean;
  isReloading: boolean;
  lastSpottedTime?: number;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  killerTeam: Team;
  victimName: string;
  victimTeam: Team;
  weaponId: WeaponId;
  headshot: boolean;
  timestamp: number;
}

export interface MatchStats {
  playerName: string;
  team: Team;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  damage: number;
  won: boolean;
  roundsPlayed: number;
  scoreCT: number;
  scoreT: number;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  elo: number;
  tier: string;
  matches: number;
  wins: number;
  kills: number;
  deaths: number;
  headshots: number;
  damage: number;
  lastUpdated: string;
}

export interface RoomInfo {
  code: string;
  hostName: string;
  map: string;
  players: number;
  maxPlayers: number;
  rounds: number;
  createdAt: number;
}

export interface HitmarkerState {
  active: boolean;
  headshot: boolean;
  kill: boolean;
  timestamp: number;
}

export type NetPacket =
  | {
      type: 'join';
      playerId: string;
      name: string;
      team: Team;
    }
  | {
      type: 'welcome';
      yourId: string;
      assignedTeam: Team;
      ctScore: number;
      tScore: number;
      roundNumber: number;
      maxRounds: number;
      phase: RoundPhase;
      phaseTimer: number;
      bombPlantedSite: 'A' | 'B' | null;
      bombPos: Vec3 | null;
    }
  | {
      type: 'state';
      senderId: string;
      pos: Vec3;
      yaw: number;
      pitch: number;
      speed: number;
      animState: AnimState;
      weaponId: WeaponId;
      isShooting: boolean;
      isReloading: boolean;
      alive: boolean;
    }
  | {
      type: 'world_snapshot';
      players: PlayerSnapshot[];
      ctScore: number;
      tScore: number;
      roundNumber: number;
      phase: RoundPhase;
      phaseTimer: number;
      bombPlantedSite: 'A' | 'B' | null;
      bombPos: Vec3 | null;
      bombTimer: number;
      announcement: string;
      matchWinner: Team | null;
    }
  | {
      type: 'fire';
      shooterId: string;
      weaponId: WeaponId;
      origin: Vec3;
      direction: Vec3;
    }
  | {
      type: 'hit_report';
      attackerId: string;
      victimId: string;
      weaponId: WeaponId;
      hitZone: HitZone;
      distance: number;
      hitPos: Vec3;
    }
  | {
      type: 'kill_event';
      item: KillFeedItem;
      victimId: string;
      killerId: string;
      reward: number;
    }
  | {
      type: 'utility';
      kind: 'smoke' | 'flash' | 'he';
      senderId: string;
      pos: Vec3;
      vel?: Vec3;
    }
  | {
      type: 'bomb_event';
      event: 'planted' | 'defused' | 'exploded';
      site: 'A' | 'B';
      pos: Vec3;
      playerName: string;
    }
  | {
      type: 'buy';
      playerId: string;
      item: BuyItem;
    }
  | {
      type: 'team_switch';
      playerId: string;
      team: Team;
    };
