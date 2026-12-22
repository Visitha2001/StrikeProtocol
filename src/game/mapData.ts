import { Vec3 } from './types';

export type MaterialType = 'sandstone' | 'concrete' | 'crate' | 'wall' | 'metal' | 'siteA' | 'siteB';

export interface MapBox {
  id: string;
  x: number; // center x
  y: number; // center y
  z: number; // center z
  w: number; // width (x)
  h: number; // height (y)
  d: number; // depth (z)
  color: string;
  materialType: MaterialType;
  collidable?: boolean;
}

export interface MapRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  axis: 'x' | 'z';
  color: string;
}

export interface NeonSign {
  text: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  color: string;
  width: number;
  height: number;
}

export interface EnvTree {
  id: string;
  x: number;
  z: number;
  scale: number;
  trunkRadius: number;
}

export interface EnvRock {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  color: string;
}

export interface BombSiteZone {
  id: 'A' | 'B';
  name: string;
  center: Vec3;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Waypoint {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
  tag?: 'ct_spawn' | 't_spawn' | 'siteA' | 'siteB' | 'mid' | 'lane';
}

export const MAP_WIDTH = 64;
export const MAP_DEPTH = 76;
export const MAP_HALF_W = MAP_WIDTH / 2;
export const MAP_HALF_D = MAP_DEPTH / 2;

export const MAP_NAME = 'de_neon_district';

/**
 * de_neon_district (Cyberpunk Dual-Floor Arena):
 *   North (z = -38 to -24): CT Spawn
 *   East  (x = +13 to +25, z = -17 to -5): Bomb Site A
 *   West  (x = -25 to -13, z = -17 to -5): Bomb Site B
 *   East Building  — CYBER MART (x = +13..+27, z = +4..+16, 2 Floors + Sniper Windows)
 *   West Building  — NEO-09     (x = -27..-13, z = +4..+16, 2 Floors + Sniper Windows)
 *   Center (x = -7 to +7): Neon Mid Corridor
 *   South (z = +24 to +38): T Spawn
 */
export const MAP_BOXES: MapBox[] = [
  // ---- Outer Perimeter Walls (flush corners, zero overlap) ----
  { id: 'wall_n', x: 0, y: 4.5, z: -38.5, w: 64, h: 9, d: 1, color: '#1b2438', materialType: 'wall' },
  { id: 'wall_s', x: 0, y: 4.5, z: 38.5, w: 64, h: 9, d: 1, color: '#1b2438', materialType: 'wall' },
  { id: 'wall_w', x: -32.5, y: 4.5, z: 0, w: 1, h: 9, d: 78, color: '#182032', materialType: 'wall' },
  { id: 'wall_e', x: 32.5, y: 4.5, z: 0, w: 1, h: 9, d: 78, color: '#182032', materialType: 'wall' },

  // ---- Site A & B Holographic Floor Pads (non-collidable) ----
  { id: 'decal_a', x: 19, y: 0.03, z: -11, w: 12, h: 0.06, d: 12, color: '#f59e0b', materialType: 'siteA', collidable: false },
  { id: 'decal_b', x: -19, y: 0.03, z: -11, w: 12, h: 0.06, d: 12, color: '#22d3ee', materialType: 'siteB', collidable: false },

  // ---- Mid Corridor Dividers ----
  { id: 'mid_wall_l_n', x: -8.5, y: 2.8, z: -14, w: 1.8, h: 5.6, d: 15, color: '#232e47', materialType: 'concrete' },
  { id: 'mid_wall_r_n', x: 8.5, y: 2.8, z: -14, w: 1.8, h: 5.6, d: 15, color: '#232e47', materialType: 'concrete' },
  { id: 'mid_door_l', x: -3.8, y: 2.2, z: -2.5, w: 4.4, h: 4.4, d: 1.1, color: '#293548', materialType: 'metal' },
  { id: 'mid_door_r', x: 3.8, y: 2.2, z: -2.5, w: 4.4, h: 4.4, d: 1.1, color: '#293548', materialType: 'metal' },
  { id: 'mid_box_s', x: 0, y: 0.95, z: 10, w: 3.0, h: 1.9, d: 3.0, color: '#334155', materialType: 'crate' },
  { id: 'mid_box_n', x: 0, y: 0.9, z: -19, w: 3.4, h: 1.8, d: 2.2, color: '#334155', materialType: 'crate' },

  // ---- CT Spawn Cover ----
  { id: 'ct_pillar_l', x: -12, y: 2.2, z: -29, w: 2.8, h: 4.4, d: 2.8, color: '#1e293b', materialType: 'concrete' },
  { id: 'ct_pillar_r', x: 12, y: 2.2, z: -29, w: 2.8, h: 4.4, d: 2.8, color: '#1e293b', materialType: 'concrete' },
  { id: 'ct_crate_c', x: 0, y: 0.8, z: -26, w: 5.4, h: 1.6, d: 1.8, color: '#334155', materialType: 'crate' },

  // ---- T Spawn Staging Walls ----
  { id: 't_wall_c', x: 0, y: 1.7, z: 24, w: 9.5, h: 3.4, d: 1.6, color: '#262138', materialType: 'concrete' },
  { id: 't_crate_e', x: 15, y: 1.0, z: 24, w: 2.8, h: 2.0, d: 2.4, color: '#334155', materialType: 'crate' },
  { id: 't_crate_w', x: -15, y: 1.0, z: 24, w: 2.8, h: 2.0, d: 2.4, color: '#334155', materialType: 'crate' },

  // ---- Bomb Site A (East) Cover ----
  { id: 'a_crate_main', x: 19, y: 1.15, z: -11, w: 3.0, h: 2.3, d: 3.0, color: '#3b4252', materialType: 'crate' },
  { id: 'a_crate_top', x: 19, y: 2.75, z: -11, w: 1.8, h: 0.9, d: 1.8, color: '#475569', materialType: 'crate' },
  { id: 'a_crate_side', x: 25.5, y: 0.9, z: -14.5, w: 2.4, h: 1.8, d: 2.4, color: '#334155', materialType: 'crate' },
  { id: 'a_car_cover', x: 26.5, y: 0.75, z: -2.5, w: 2.4, h: 1.5, d: 4.4, color: '#243044', materialType: 'metal' },
  { id: 'a_pillar_n', x: 13.5, y: 1.5, z: -18, w: 2.4, h: 3.0, d: 2.4, color: '#1e293b', materialType: 'concrete' },

  // ---- Bomb Site B (West) Cover ----
  { id: 'b_crate_main', x: -19, y: 1.15, z: -11, w: 3.0, h: 2.3, d: 3.0, color: '#3b4252', materialType: 'crate' },
  { id: 'b_crate_side', x: -25.5, y: 1.0, z: -15, w: 2.6, h: 2.0, d: 2.6, color: '#334155', materialType: 'crate' },
  { id: 'b_box_back', x: -26, y: 0.9, z: -3.5, w: 2.6, h: 1.8, d: 2.6, color: '#334155', materialType: 'crate' },
  { id: 'b_pillar_n', x: -13.5, y: 1.5, z: -18, w: 2.4, h: 3.0, d: 2.4, color: '#1e293b', materialType: 'concrete' },

  // =========================================================================
  // EAST BUILDING: "CYBER MART" (Dual-Floor Tech Store: x = 13..27, z = 4..16)
  // Zero-overlap flush wall seams & stairwell opening x=23.75..26.55, z=6.2..15.55
  // =========================================================================
  { id: 'em_e_wall', x: 26.8, y: 3.6, z: 10, w: 0.5, h: 7.2, d: 12, color: '#1f293d', materialType: 'wall' },
  // South Wall (doorway x = 18..22)
  { id: 'em_s_l', x: 15.725, y: 1.75, z: 15.8, w: 4.55, h: 3.5, d: 0.5, color: '#1f293d', materialType: 'wall' },
  { id: 'em_s_r', x: 24.275, y: 1.75, z: 15.8, w: 4.55, h: 3.5, d: 0.5, color: '#1f293d', materialType: 'wall' },
  // North Wall (doorway x = 18..22)
  { id: 'em_n_l', x: 15.725, y: 1.75, z: 4.2, w: 4.55, h: 3.5, d: 0.5, color: '#1f293d', materialType: 'wall' },
  { id: 'em_n_r', x: 24.275, y: 1.75, z: 4.2, w: 4.55, h: 3.5, d: 0.5, color: '#1f293d', materialType: 'wall' },
  // West Wall facing Mid (doorway z = 8.5..11.5)
  { id: 'em_w_n', x: 13.2, y: 1.75, z: 6.25, w: 0.5, h: 3.5, d: 4.5, color: '#1f293d', materialType: 'wall' },
  { id: 'em_w_s', x: 13.2, y: 1.75, z: 13.75, w: 0.5, h: 3.5, d: 4.5, color: '#1f293d', materialType: 'wall' },
  // Interior store counter cover
  { id: 'em_counter', x: 18.5, y: 0.6, z: 10, w: 4.5, h: 1.2, d: 1.1, color: '#334155', materialType: 'metal' },

  // 2nd Floor Walkable Slab (flush inside walls, stairwell clear)
  { id: 'em_f2_main', x: 18.6, y: 3.6, z: 10, w: 10.3, h: 0.24, d: 11.1, color: '#263248', materialType: 'concrete' },
  { id: 'em_f2_land', x: 25.15, y: 3.6, z: 5.325, w: 2.8, h: 0.24, d: 1.75, color: '#263248', materialType: 'concrete' },

  // 2nd Floor Walls & Open Sniper Windows (sill y=3.5..4.74, open gap y=4.74..6.44, header y=6.44..7.2)
  { id: 'em_2n_sill', x: 20, y: 4.12, z: 4.2, w: 13.1, h: 1.24, d: 0.45, color: '#27344f', materialType: 'concrete' },
  { id: 'em_2n_lintel', x: 20, y: 6.82, z: 4.2, w: 13.1, h: 0.76, d: 0.45, color: '#1f293d', materialType: 'wall' },
  { id: 'em_2n_pil_l', x: 14.25, y: 5.59, z: 4.2, w: 1.6, h: 1.7, d: 0.45, color: '#1f293d', materialType: 'wall' },
  { id: 'em_2n_pil_r', x: 24.75, y: 5.59, z: 4.2, w: 3.6, h: 1.7, d: 0.45, color: '#1f293d', materialType: 'wall' },
  // West Window (overlooks Mid!)
  { id: 'em_2w_sill', x: 13.2, y: 4.12, z: 10, w: 0.45, h: 1.24, d: 12.0, color: '#27344f', materialType: 'concrete' },
  { id: 'em_2w_lintel', x: 13.2, y: 6.82, z: 10, w: 0.45, h: 0.76, d: 12.0, color: '#1f293d', materialType: 'wall' },
  // South Wall solid on 2nd floor
  { id: 'em_2s_wall', x: 20, y: 5.35, z: 15.8, w: 13.1, h: 3.7, d: 0.5, color: '#1f293d', materialType: 'wall' },
  // Roof Canopy (sits flush at y=7.2..7.55)
  { id: 'em_roof', x: 20, y: 7.375, z: 10, w: 14.8, h: 0.35, d: 13, color: '#111827', materialType: 'metal' },

  // =========================================================================
  // WEST BUILDING: "NEO-09" (Dual-Floor Cyber House: x = -27..-13, z = 4..16)
  // Zero-overlap flush wall seams & stairwell opening x=-26.55..-23.75, z=6.2..15.55
  // =========================================================================
  { id: 'wm_w_wall', x: -26.8, y: 3.6, z: 10, w: 0.5, h: 7.2, d: 12, color: '#221c33', materialType: 'wall' },
  // South Wall (doorway x = -22..-18)
  { id: 'wm_s_l', x: -24.275, y: 1.75, z: 15.8, w: 4.55, h: 3.5, d: 0.5, color: '#221c33', materialType: 'wall' },
  { id: 'wm_s_r', x: -15.725, y: 1.75, z: 15.8, w: 4.55, h: 3.5, d: 0.5, color: '#221c33', materialType: 'wall' },
  // North Wall (doorway x = -22..-18)
  { id: 'wm_n_l', x: -24.275, y: 1.75, z: 4.2, w: 4.55, h: 3.5, d: 0.5, color: '#221c33', materialType: 'wall' },
  { id: 'wm_n_r', x: -15.725, y: 1.75, z: 4.2, w: 4.55, h: 3.5, d: 0.5, color: '#221c33', materialType: 'wall' },
  // East Wall facing Mid (doorway z = 8.5..11.5)
  { id: 'wm_e_n', x: -13.2, y: 1.75, z: 6.25, w: 0.5, h: 3.5, d: 4.5, color: '#221c33', materialType: 'wall' },
  { id: 'wm_e_s', x: -13.2, y: 1.75, z: 13.75, w: 0.5, h: 3.5, d: 4.5, color: '#221c33', materialType: 'wall' },
  // Interior desk/cover
  { id: 'wm_counter', x: -18.5, y: 0.6, z: 10, w: 4.5, h: 1.2, d: 1.1, color: '#334155', materialType: 'metal' },

  // 2nd Floor Walkable Slab (flush inside walls, stairwell clear)
  { id: 'wm_f2_main', x: -18.6, y: 3.6, z: 10, w: 10.3, h: 0.24, d: 11.1, color: '#2b2440', materialType: 'concrete' },
  { id: 'wm_f2_land', x: -25.15, y: 3.6, z: 5.325, w: 2.8, h: 0.24, d: 1.75, color: '#2b2440', materialType: 'concrete' },

  // 2nd Floor Sniper Windows (sill y=3.5..4.74, open gap y=4.74..6.44, header y=6.44..7.2)
  { id: 'wm_2n_sill', x: -20, y: 4.12, z: 4.2, w: 13.1, h: 1.24, d: 0.45, color: '#2e2547', materialType: 'concrete' },
  { id: 'wm_2n_lintel', x: -20, y: 6.82, z: 4.2, w: 13.1, h: 0.76, d: 0.45, color: '#221c33', materialType: 'wall' },
  { id: 'wm_2n_pil_l', x: -24.75, y: 5.59, z: 4.2, w: 3.6, h: 1.7, d: 0.45, color: '#221c33', materialType: 'wall' },
  { id: 'wm_2n_pil_r', x: -14.25, y: 5.59, z: 4.2, w: 1.6, h: 1.7, d: 0.45, color: '#221c33', materialType: 'wall' },
  // East Window (overlooks Mid!)
  { id: 'wm_2e_sill', x: -13.2, y: 4.12, z: 10, w: 0.45, h: 1.24, d: 12.0, color: '#2e2547', materialType: 'concrete' },
  { id: 'wm_2e_lintel', x: -13.2, y: 6.82, z: 10, w: 0.45, h: 0.76, d: 12.0, color: '#221c33', materialType: 'wall' },
  // South Wall solid on 2nd floor
  { id: 'wm_2s_wall', x: -20, y: 5.35, z: 15.8, w: 13.1, h: 3.7, d: 0.5, color: '#221c33', materialType: 'wall' },
  // Roof Canopy (sits flush at y=7.2..7.55)
  { id: 'wm_roof', x: -20, y: 7.375, z: 10, w: 14.8, h: 0.35, d: 13, color: '#111827', materialType: 'metal' },
];

export const MAP_RAMPS: MapRamp[] = [
  // East Building (CYBER MART) interior stairs: y=0 at z=14.8 -> y=3.72 at z=6.2
  {
    id: 'em_stairs',
    minX: 23.8,
    maxX: 26.5,
    minZ: 6.2,
    maxZ: 14.8,
    yStart: 3.72, // at minZ
    yEnd: 0,      // at maxZ
    axis: 'z',
    color: '#22d3ee',
  },
  // West Building (NEO-09) interior stairs: y=0 at z=14.8 -> y=3.72 at z=6.2
  {
    id: 'wm_stairs',
    minX: -26.5,
    maxX: -23.8,
    minZ: 6.2,
    maxZ: 14.8,
    yStart: 3.72, // at minZ
    yEnd: 0,      // at maxZ
    axis: 'z',
    color: '#f43f5e',
  },
];

export const NEON_SIGNS: NeonSign[] = [
  { text: 'CYBER MART', x: 20, y: 7.9, z: 3.5, rotY: Math.PI, color: '#22d3ee', width: 7.5, height: 1.4 },
  { text: 'TECH STORE 2F', x: 20, y: 7.9, z: 16.5, rotY: 0, color: '#38bdf8', width: 7.2, height: 1.3 },
  { text: 'NEO-09', x: -20, y: 7.9, z: 3.5, rotY: Math.PI, color: '#f43f5e', width: 6.5, height: 1.4 },
  { text: 'SAFEHOUSE 2F', x: -20, y: 7.9, z: 16.5, rotY: 0, color: '#ec4899', width: 7.2, height: 1.3 },
  { text: 'SITE A', x: 19, y: 5.5, z: -20, rotY: 0, color: '#f59e0b', width: 4.5, height: 1.1 },
  { text: 'SITE B', x: -19, y: 5.5, z: -20, rotY: 0, color: '#22d3ee', width: 4.5, height: 1.1 },
];

// Carefully placed clear of doorways, stair ramps, spawns, and bomb sites
export const ENV_TREES: EnvTree[] = [
  { id: 't_ct_w', x: -19, z: -32, scale: 1.15, trunkRadius: 0.42 },
  { id: 't_ct_e', x: 19, z: -32, scale: 1.1, trunkRadius: 0.4 },
  { id: 't_t_w', x: -23, z: 32, scale: 1.2, trunkRadius: 0.44 },
  { id: 't_t_e', x: 23, z: 32, scale: 1.12, trunkRadius: 0.4 },
  { id: 't_a_flank', x: 29.5, z: -24, scale: 1.05, trunkRadius: 0.38 },
  { id: 't_b_flank', x: -29.5, z: -24, scale: 1.08, trunkRadius: 0.38 },
  { id: 't_mid_e', x: 9.8, z: 22, scale: 0.92, trunkRadius: 0.34 },
  { id: 't_mid_w', x: -9.8, z: 22, scale: 0.95, trunkRadius: 0.35 },
  { id: 't_se_cor', x: 29.2, z: 27, scale: 1.0, trunkRadius: 0.36 },
  { id: 't_sw_cor', x: -29.2, z: 27, scale: 1.0, trunkRadius: 0.36 },
];

export const ENV_ROCKS: EnvRock[] = [
  { id: 'r_ct_1', x: -15.5, z: -35, radius: 1.25, height: 1.1, color: '#64748b' },
  { id: 'r_ct_2', x: 15.5, z: -35, radius: 1.15, height: 1.0, color: '#5c6b7a' },
  { id: 'r_t_1', x: -18, z: 35, radius: 1.35, height: 1.15, color: '#6b7280' },
  { id: 'r_t_2', x: 18, z: 35, radius: 1.25, height: 1.05, color: '#64748b' },
  { id: 'r_a_1', x: 29.8, z: -15.5, radius: 1.2, height: 1.2, color: '#586776' },
  { id: 'r_b_1', x: -29.8, z: -15.5, radius: 1.2, height: 1.2, color: '#586776' },
  { id: 'r_a_2', x: 31.8, z: 10, radius: 0.95, height: 0.95, color: '#6b7280' },
  { id: 'r_b_2', x: -31.8, z: 10, radius: 0.95, height: 0.95, color: '#6b7280' },
  { id: 'r_mid_1', x: -6.2, z: 19.5, radius: 0.85, height: 0.82, color: '#64748b' },
  { id: 'r_mid_2', x: 6.2, z: 19.5, radius: 0.85, height: 0.82, color: '#64748b' },
];

export const COLLIDABLE_BOXES: MapBox[] = MAP_BOXES.filter((b) => b.collidable !== false);

export const BOMB_SITES: BombSiteZone[] = [
  {
    id: 'A',
    name: 'Site A',
    center: { x: 19, y: 0, z: -11 },
    minX: 13,
    maxX: 25,
    minZ: -17,
    maxZ: -5,
  },
  {
    id: 'B',
    name: 'Site B',
    center: { x: -19, y: 0, z: -11 },
    minX: -25,
    maxX: -13,
    minZ: -17,
    maxZ: -5,
  },
];

export const SPAWN_POINTS: Record<'CT' | 'T', Vec3[]> = {
  CT: [
    { x: 0, y: 0, z: -32 },
    { x: -4.5, y: 0, z: -32 },
    { x: 4.5, y: 0, z: -32 },
    { x: -8.5, y: 0, z: -34 },
    { x: 8.5, y: 0, z: -34 },
  ],
  T: [
    { x: 0, y: 0, z: 32 },
    { x: -4.5, y: 0, z: 32 },
    { x: 4.5, y: 0, z: 32 },
    { x: -9, y: 0, z: 34 },
    { x: 9, y: 0, z: 34 },
  ],
};

export const BOT_WAYPOINTS: Waypoint[] = [
  { id: 'ct_base', x: 0, z: -30, neighbors: ['ct_exit_e', 'ct_exit_w'], tag: 'ct_spawn' },
  { id: 'ct_exit_e', x: 9.5, z: -28.5, neighbors: ['ct_base', 'ct_mid', 'ct_a'], tag: 'ct_spawn' },
  { id: 'ct_exit_w', x: -9.5, z: -28.5, neighbors: ['ct_base', 'ct_mid', 'ct_b'], tag: 'ct_spawn' },
  { id: 'ct_a', x: 18, z: -24, neighbors: ['ct_exit_e', 'ct_mid', 'site_a'], tag: 'lane' },
  { id: 'ct_b', x: -18, z: -24, neighbors: ['ct_exit_w', 'ct_mid', 'site_b'], tag: 'lane' },
  { id: 'ct_mid', x: 0, z: -22, neighbors: ['ct_exit_e', 'ct_exit_w', 'mid_n', 'ct_a', 'ct_b'], tag: 'mid' },

  { id: 'site_a', x: 22.8, z: -11, neighbors: ['ct_a', 'a_short', 'a_long_n'], tag: 'siteA' },
  { id: 'a_short', x: 11.2, z: -10, neighbors: ['site_a', 'mid_a_n', 'a_long_n'], tag: 'lane' },
  { id: 'a_long_n', x: 28.6, z: 0, neighbors: ['site_a', 'a_short', 'a_long_s', 'mid_a_n'], tag: 'lane' },
  { id: 'a_long_s', x: 28.6, z: 19, neighbors: ['a_long_n', 't_a', 'mid_a_s'], tag: 'lane' },

  { id: 'site_b', x: -22.8, z: -11, neighbors: ['ct_b', 'b_short', 'b_door'], tag: 'siteB' },
  { id: 'b_short', x: -11.2, z: -10, neighbors: ['site_b', 'mid_b_n', 'b_door'], tag: 'lane' },
  { id: 'b_door', x: -28.6, z: 0, neighbors: ['site_b', 'b_short', 'b_tun_s', 'mid_b_n'], tag: 'lane' },
  { id: 'b_tun_s', x: -28.6, z: 19, neighbors: ['b_door', 't_b', 'mid_b_s'], tag: 'lane' },

  { id: 'mid_n', x: 0, z: -10, neighbors: ['ct_mid', 'mid_s', 'mid_a_n', 'mid_b_n'], tag: 'mid' },
  { id: 'mid_s', x: 0, z: 4.5, neighbors: ['mid_n', 'mid_a_n', 'mid_b_n', 'mid_s_e', 'mid_s_w'], tag: 'mid' },
  { id: 'mid_s_e', x: 4.8, z: 10.5, neighbors: ['mid_s', 't_mid', 'mid_a_n', 'mid_a_s'], tag: 'mid' },
  { id: 'mid_s_w', x: -4.8, z: 10.5, neighbors: ['mid_s', 't_mid', 'mid_b_n', 'mid_b_s'], tag: 'mid' },
  { id: 't_mid', x: 0, z: 18.5, neighbors: ['mid_s_e', 'mid_s_w', 'mid_a_s', 'mid_b_s'], tag: 'mid' },

  { id: 'mid_a_n', x: 10.5, z: 1, neighbors: ['a_short', 'a_long_n', 'mid_n', 'mid_s', 'mid_s_e', 'mid_a_s'], tag: 'lane' },
  { id: 'mid_a_s', x: 10.5, z: 18.8, neighbors: ['mid_a_n', 'mid_s_e', 't_mid', 'a_long_s', 't_a', 't_exit_e'], tag: 'lane' },
  { id: 'mid_b_n', x: -10.5, z: 1, neighbors: ['b_short', 'b_door', 'mid_n', 'mid_s', 'mid_s_w', 'mid_b_s'], tag: 'lane' },
  { id: 'mid_b_s', x: -10.5, z: 18.8, neighbors: ['mid_b_n', 'mid_s_w', 't_mid', 'b_tun_s', 't_b', 't_exit_w'], tag: 'lane' },

  { id: 't_a', x: 19, z: 26.5, neighbors: ['a_long_s', 'mid_a_s', 't_exit_e'], tag: 'lane' },
  { id: 't_b', x: -19, z: 26.5, neighbors: ['b_tun_s', 'mid_b_s', 't_exit_w'], tag: 'lane' },
  { id: 't_exit_e', x: 10.5, z: 29, neighbors: ['t_base', 't_a', 'mid_a_s'], tag: 't_spawn' },
  { id: 't_exit_w', x: -10.5, z: 29, neighbors: ['t_base', 't_b', 'mid_b_s'], tag: 't_spawn' },
  { id: 't_base', x: 0, z: 31, neighbors: ['t_exit_e', 't_exit_w'], tag: 't_spawn' },
];

/**
 * Exact analytical ray-vs-AABB intersection against every collidable wall, crate, and floor slab.
 * Returns distance `t` in [0, maxDist] to the nearest hit, or `maxDist` if unobstructed.
 * If the ray origin lies INSIDE a solid box, returns `0` immediately so nothing can ever shoot from inside a wall.
 */
export function raycastMapBoxes(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number
): number {
  let closest = maxDist;

  for (let i = 0; i < COLLIDABLE_BOXES.length; i++) {
    const b = COLLIDABLE_BOXES[i];
    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minY = b.y - b.h * 0.5;
    const maxY = b.y + b.h * 0.5;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    // Origin strictly inside box -> blocked immediately
    if (ox >= minX && ox <= maxX && oy >= minY && oy <= maxY && oz >= minZ && oz <= maxZ) {
      return 0;
    }

    let tMin = 0;
    let tMax = closest;

    // X slab
    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-8) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) continue;
    }

    if (tMin >= 0 && tMin < closest) {
      closest = tMin;
    }
  }

  return closest;
}

export function getBombSiteAt(x: number, z: number): 'A' | 'B' | null {
  for (const site of BOMB_SITES) {
    if (x >= site.minX && x <= site.maxX && z >= site.minZ && z <= site.maxZ) {
      return site.id;
    }
  }
  return null;
}

export function getFloorHeightAt(x: number, z: number, currentY: number): number {
  let floorY = 0;

  // Walkable ramps/stairs
  for (const r of MAP_RAMPS) {
    if (x >= r.minX - 0.15 && x <= r.maxX + 0.15 && z >= r.minZ - 0.25 && z <= r.maxZ + 0.25) {
      const t =
        r.axis === 'z'
          ? Math.max(0, Math.min(1, (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ)))
          : Math.max(0, Math.min(1, (x - r.minX) / Math.max(0.01, r.maxX - r.minX)));
      const ry = r.yStart + (r.yEnd - r.yStart) * t;
      if (ry <= currentY + 0.85 && ry > floorY) {
        floorY = ry;
      }
    }
  }

  // Walkable box/slab tops (2nd floors, crates)
  for (const b of COLLIDABLE_BOXES) {
    const minX = b.x - b.w / 2 - 0.18;
    const maxX = b.x + b.w / 2 + 0.18;
    const minZ = b.z - b.d / 2 - 0.18;
    const maxZ = b.z + b.d / 2 + 0.18;
    const topY = b.y + b.h / 2;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      if (topY <= currentY + 0.65 && topY > floorY) {
        floorY = topY;
      }
    }
  }

  return floorY;
}

export function findWaypointById(id: string): Waypoint | undefined {
  return BOT_WAYPOINTS.find((wp) => wp.id === id);
}

export function findNearestWaypoint(x: number, z: number, excludeId?: string | null): Waypoint {
  let best = BOT_WAYPOINTS[0];
  let bestDist = Infinity;
  for (const wp of BOT_WAYPOINTS) {
    if (excludeId && wp.id === excludeId) continue;
    const dx = wp.x - x;
    const dz = wp.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      best = wp;
    }
  }
  return best;
}
