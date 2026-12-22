import * as THREE from 'three';
import {
  BOMB_SITES,
  ENV_ROCKS,
  ENV_TREES,
  findNearestWaypoint,
  findWaypointById,
  getBombSiteAt,
  raycastMapBoxes,
} from './mapData';
import { Team, Vec3, WeaponId } from './types';
import { WEAPONS } from './weapons';

export interface SmokeSphere {
  center: THREE.Vector3;
  radius: number;
}

export interface BotEntityState {
  id: string;
  team: Team;
  pos: Vec3;
  velX: number;
  velZ: number;
  yaw: number;
  pitch: number;
  alive: boolean;
  hasBomb: boolean;
  weaponId: WeaponId;
  hp: number;
  money: number;
  fireCooldown: number;
  targetWaypointId: string | null;
  path: string[];
  strafeDir: number;
  strafeTimer: number;
  reactionTimer: number;
  lastEnemyId: string | null;
  magAmmo: number;
  reloadTimer: number;
  isReloading: boolean;
  burstCount: number;
  burstPauseTimer: number;
  stuckTimer: number;
  lastCheckPos: Vec3;
  preferredSite: 'A' | 'B';
  unstuckTimer: number;
  unstuckDirX: number;
  unstuckDirZ: number;
  blockedWaypointId: string | null;
  alertPos: Vec3 | null;
  alertTimer: number;
  postPlantSpotId: string | null;
  meleeCooldown: number;
  crouchTimer: number;
  crouching: boolean;
  openingGoalId: string | null;
  openingDone: boolean;
  skillRating: number;
}

export interface BotAction {
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  isWalking: boolean;
  shouldFire: boolean;
  shouldMelee: boolean;
  shouldReload: boolean;
  shouldPlant: boolean;
  shouldDefuse: boolean;
  buyChoice?: WeaponId | 'helmet';
}

const SITE_GUARD_SPOTS: Record<'A' | 'B', string[]> = {
  A: ['a_short', 'a_long_n', 'mid_a_n', 'ct_a'],
  B: ['b_short', 'b_door', 'mid_b_n', 'ct_b'],
};

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function segmentIntersectsSphere(
  a: THREE.Vector3,
  b: THREE.Vector3,
  center: THREE.Vector3,
  radius: number
): boolean {
  const ab = b.clone().sub(a);
  const lenSq = ab.lengthSq();
  if (lenSq < 0.0001) return a.distanceToSquared(center) <= radius * radius;
  const t = Math.max(0, Math.min(1, center.clone().sub(a).dot(ab) / lenSq));
  const closest = a.clone().addScaledVector(ab, t);
  return closest.distanceToSquared(center) <= radius * radius;
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, Math.max(0, t));
}

function rotate2D(x: number, z: number, angle: number): { x: number; z: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - z * s, z: x * s + z * c };
}

export class BotAI {
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpOrigin = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();

  public findPath(startId: string, goalId: string, avoidId?: string | null): string[] {
    if (startId === goalId) return [goalId];
    const queue: string[][] = [[startId]];
    const visited = new Set<string>([startId]);

    while (queue.length > 0) {
      const path = queue.shift()!;
      const currId = path[path.length - 1];
      const node = findWaypointById(currId);
      if (!node) continue;

      for (const nextId of node.neighbors) {
        if (avoidId && nextId === avoidId && node.neighbors.length > 1) continue;
        if (visited.has(nextId)) continue;
        const nextPath = [...path, nextId];
        if (nextId === goalId) return nextPath;
        visited.add(nextId);
        queue.push(nextPath);
      }
    }
    if (avoidId) return this.findPath(startId, goalId, null);
    return [goalId];
  }

  public decideBuy(bot: BotEntityState): WeaponId | 'helmet' | null {
    if (bot.money >= 3700 && bot.weaponId !== 'ak47' && bot.weaponId !== 'm4a4' && bot.weaponId !== 'awp') {
      return bot.team === 'CT' ? 'm4a4' : 'ak47';
    }
    if (bot.money >= 5200 && bot.weaponId !== 'awp' && Math.random() < 0.22) {
      return 'awp';
    }
    if (bot.money >= 1900 && (bot.weaponId === 'usp' || bot.weaponId === 'glock')) {
      return 'mp9';
    }
    if (bot.money >= 1200 && bot.money < 1900 && (bot.weaponId === 'usp' || bot.weaponId === 'glock')) {
      return 'deagle';
    }
    if (bot.money >= 1000) {
      return 'helmet';
    }
    return null;
  }

  public hasLineOfSight(
    from: Vec3,
    to: Vec3,
    colliders: THREE.Object3D[],
    smokes: SmokeSphere[] = [],
    fromCrouch = false,
    toCrouch = false
  ): boolean {
    const fromEye = fromCrouch ? 1.12 : 1.5;
    const toChest = toCrouch ? 0.85 : 1.32;
    const chestStart = new THREE.Vector3(from.x, from.y + fromEye, from.z);
    const chestEnd = new THREE.Vector3(to.x, to.y + toChest, to.z);
    if (this.checkRayClear(chestStart, chestEnd, colliders, smokes)) {
      return true;
    }

    // Secondary eye-to-head check (crouch-aware so crouching behind cover hides you completely!)
    const headStart = new THREE.Vector3(from.x, from.y + fromEye, from.z);
    const headEnd = new THREE.Vector3(to.x, to.y + (toCrouch ? 1.12 : 1.62), to.z);
    return this.checkRayClear(headStart, headEnd, colliders, smokes);
  }

  private checkRayClear(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colliders: THREE.Object3D[],
    smokes: SmokeSphere[]
  ): boolean {
    const dir = end.clone().sub(start);
    const dist = dir.length();
    if (dist < 0.1) return true;
    dir.normalize();

    // 1. Exact analytical wall/crate/slab occlusion check (strict margin blocks corner peeking through walls)
    const boxDist = raycastMapBoxes(start.x, start.y, start.z, dir.x, dir.y, dir.z, dist);
    if (boxDist < dist - 0.08) {
      return false;
    }

    // 2. Smoke cloud occlusion
    for (const s of smokes) {
      if (segmentIntersectsSphere(start, end, s.center, s.radius * 0.9)) {
        return false;
      }
    }

    // 3. Mesh collider check (structural walls/pillars)
    this.raycaster.set(start, dir);
    this.raycaster.near = 0.02;
    this.raycaster.far = Math.max(0.05, dist - 0.08);
    const hits = this.raycaster.intersectObjects(colliders, false);
    return hits.length === 0;
  }

  private probeRay(
    pos: Vec3,
    dirX: number,
    dirZ: number,
    maxDist: number,
    colliders: THREE.Object3D[]
  ): { hit: boolean; dist: number; normalX: number; normalZ: number } {
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.0001) return { hit: false, dist: maxDist, normalX: 0, normalZ: 0 };
    this.tmpOrigin.set(pos.x, pos.y + 0.92, pos.z);
    this.tmpDir.set(dirX / len, 0, dirZ / len);
    this.raycaster.set(this.tmpOrigin, this.tmpDir);
    this.raycaster.near = 0.1;
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(colliders, false);
    if (hits.length === 0) return { hit: false, dist: maxDist, normalX: 0, normalZ: 0 };

    const first = hits[0];
    let nx = 0;
    let nz = 0;
    if (first.face) {
      const wn = first.face.normal.clone().transformDirection(first.object.matrixWorld);
      nx = wn.x;
      nz = wn.z;
    }
    return { hit: true, dist: first.distance, normalX: nx, normalZ: nz };
  }

  private applyObstacleAvoidance(
    pos: Vec3,
    desiredX: number,
    desiredZ: number,
    colliders: THREE.Object3D[]
  ): { x: number; z: number } {
    const len = Math.hypot(desiredX, desiredZ);
    if (len < 0.001) return { x: 0, z: 0 };
    const fwdX = desiredX / len;
    const fwdZ = desiredZ / len;

    let steerX = fwdX;
    let steerZ = fwdZ;

    // 3-ray whisker obstacle avoidance against map colliders
    const fwdHit = this.probeRay(pos, fwdX, fwdZ, 2.1, colliders);
    const leftDir = rotate2D(fwdX, fwdZ, 0.63);
    const rightDir = rotate2D(fwdX, fwdZ, -0.63);
    const leftHit = this.probeRay(pos, leftDir.x, leftDir.z, 1.75, colliders);
    const rightHit = this.probeRay(pos, rightDir.x, rightDir.z, 1.75, colliders);

    if (fwdHit.hit) {
      const urgency = 1.0 + (1.0 - fwdHit.dist / 2.1) * 1.4;
      if (leftHit.dist > rightHit.dist + 0.15) {
        steerX += leftDir.x * 1.65 * urgency;
        steerZ += leftDir.z * 1.65 * urgency;
      } else if (rightHit.dist > leftHit.dist + 0.15) {
        steerX += rightDir.x * 1.65 * urgency;
        steerZ += rightDir.z * 1.65 * urgency;
      } else if (Math.hypot(fwdHit.normalX, fwdHit.normalZ) > 0.2) {
        const tx = -fwdHit.normalZ;
        const tz = fwdHit.normalX;
        const dot = tx * fwdX + tz * fwdZ >= 0 ? 1 : -1;
        steerX = tx * dot * 1.5 + fwdHit.normalX * 0.6;
        steerZ = tz * dot * 1.5 + fwdHit.normalZ * 0.6;
      } else {
        steerX = -fwdZ;
        steerZ = fwdX;
      }
    } else {
      if (leftHit.hit) {
        const push = (1.0 - leftHit.dist / 1.75) * 1.15;
        steerX += rightDir.x * push;
        steerZ += rightDir.z * push;
      }
      if (rightHit.hit) {
        const push = (1.0 - rightHit.dist / 1.75) * 1.15;
        steerX += leftDir.x * push;
        steerZ += leftDir.z * push;
      }
    }

    // Soft repulsion from tree trunks and boulders
    for (const t of ENV_TREES) {
      const dx = pos.x - t.x;
      const dz = pos.z - t.z;
      const d = Math.hypot(dx, dz);
      const safe = t.trunkRadius + 1.35;
      if (d < safe && d > 0.01) {
        const strength = ((safe - d) / safe) * 1.45;
        steerX += (dx / d) * strength;
        steerZ += (dz / d) * strength;
      }
    }
    for (const r of ENV_ROCKS) {
      if (pos.y >= r.height + 0.2) continue;
      const dx = pos.x - r.x;
      const dz = pos.z - r.z;
      const d = Math.hypot(dx, dz);
      const safe = r.radius + 1.35;
      if (d < safe && d > 0.01) {
        const strength = ((safe - d) / safe) * 1.45;
        steerX += (dx / d) * strength;
        steerZ += (dz / d) * strength;
      }
    }

    const outLen = Math.hypot(steerX, steerZ);
    if (outLen < 0.001) return { x: fwdX, z: fwdZ };
    return { x: steerX / outLen, z: steerZ / outLen };
  }

  private pickBestEscapeDir(pos: Vec3, colliders: THREE.Object3D[]): { x: number; z: number } {
    const angles = [Math.PI / 3, -Math.PI / 3, (2 * Math.PI) / 3, -(2 * Math.PI) / 3, Math.PI, 0];
    let bestScore = -1;
    let best = { x: 1, z: 0 };
    const baseAngle = Math.atan2(pos.x, pos.z);
    for (const offset of angles) {
      const a = baseAngle + offset;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const probe = this.probeRay(pos, dx, dz, 4.5, colliders);
      const score = probe.dist + Math.random() * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = { x: dx, z: dz };
      }
    }
    return best;
  }

  public updateBot(
    dt: number,
    bot: BotEntityState,
    allActors: BotEntityState[],
    colliders: THREE.Object3D[],
    smokes: SmokeSphere[],
    bombPlantedSite: 'A' | 'B' | null,
    bombPos: Vec3 | null,
    canMove: boolean,
    bombTimer = 40,
    isBombBeingDefused = false
  ): BotAction {
    const idle: BotAction = {
      moveX: 0,
      moveZ: 0,
      yaw: bot.yaw,
      pitch: 0,
      crouching: false,
      isWalking: false,
      shouldFire: false,
      shouldMelee: false,
      shouldReload: false,
      shouldPlant: false,
      shouldDefuse: false,
    };
    if (!bot.alive || !canMove) return idle;

    bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
    bot.meleeCooldown = Math.max(0, bot.meleeCooldown - dt);
    bot.burstPauseTimer = Math.max(0, bot.burstPauseTimer - dt);
    bot.crouchTimer = Math.max(0, bot.crouchTimer - dt);
    bot.alertTimer = Math.max(0, bot.alertTimer - dt);
    if (bot.alertTimer <= 0) bot.alertPos = null;

    if (bot.isReloading) {
      bot.reloadTimer -= dt;
      if (bot.reloadTimer <= 0) {
        bot.isReloading = false;
        bot.magAmmo = Math.max(1, WEAPONS[bot.weaponId].magSize);
      }
    }

    bot.strafeTimer -= dt;
    if (bot.strafeTimer <= 0) {
      bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.strafeTimer = 0.55 + Math.random() * 0.85;
    }

    const skill = bot.skillRating ?? 0.5;
    const isHighSkill = skill >= 0.55; // 60% ally team in NPC games
    const isLowSkill = skill <= 0.45;  // 40% enemy team in NPC games

    // 1. Check visible enemies FIRST (with airtight wall + crouch-aware LOS & smoke occlusion)
    // Smart threat scoring prioritizes low-HP targets and bomb carriers!
    // Never let unstuck maneuvers blind a bot standing in front of an enemy.
    let nearestEnemy: BotEntityState | null = null;
    let nearestDist = Infinity;
    let bestThreatScore = Infinity;
    for (const enemy of allActors) {
      if (!enemy.alive || enemy.team === bot.team) continue;
      const dx = enemy.pos.x - bot.pos.x;
      const dz = enemy.pos.z - bot.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 68) continue;
      const threatScore = dist - (enemy.hp < 40 ? (isHighSkill ? 10 : 7) : 0) - (enemy.hasBomb ? (isHighSkill ? 7 : 4) : 0);
      if (
        threatScore < bestThreatScore &&
        this.hasLineOfSight(bot.pos, enemy.pos, colliders, smokes, bot.crouching, enemy.crouching)
      ) {
        bestThreatScore = threatScore;
        nearestDist = dist;
        nearestEnemy = enemy;
      }
    }

    if (nearestEnemy) {
      bot.unstuckTimer = 0;

      // Team callout sharing scaled by skillRating (60% team shares callouts farther!)
      const calloutRange = isHighSkill ? 30 : isLowSkill ? 16 : 24;
      for (const mate of allActors) {
        if (!mate.alive || mate.team !== bot.team || mate.id === bot.id) continue;
        if (mate.lastEnemyId !== null) continue;
        const md = Math.hypot(mate.pos.x - bot.pos.x, mate.pos.z - bot.pos.z);
        if (md <= calloutRange) {
          mate.alertPos = { x: nearestEnemy.pos.x, y: nearestEnemy.pos.y, z: nearestEnemy.pos.z };
          mate.alertTimer = Math.max(mate.alertTimer, isHighSkill ? 4.2 : 3.2);
        }
      }
    }

    // Active unstuck escape maneuver (only when no enemy is visible!)
    if (!nearestEnemy && bot.unstuckTimer > 0) {
      bot.unstuckTimer -= dt;
      const avoid = this.applyObstacleAvoidance(bot.pos, bot.unstuckDirX, bot.unstuckDirZ, colliders);
      return {
        ...idle,
        moveX: avoid.x,
        moveZ: avoid.z,
        yaw: lerpAngle(bot.yaw, Math.atan2(-avoid.x, -avoid.z), dt * 8),
      };
    }

    // Clutch stick-defuse: if bomb is about to explode and CT is right on it, finish defusing!
    const clutchStickDefuse =
      bot.team === 'CT' &&
      bombPlantedSite !== null &&
      bombPos !== null &&
      bombTimer <= 5.2 &&
      Math.hypot(bombPos.x - bot.pos.x, bombPos.z - bot.pos.z) < 2.35;

    if (nearestEnemy && !clutchStickDefuse) {
      bot.alertPos = { x: nearestEnemy.pos.x, y: nearestEnemy.pos.y, z: nearestEnemy.pos.z };
      bot.alertTimer = 3.6;

      // Predictive aiming scaled by team intelligence (60% ally / 40% enemy / 50% PvP)
      const leadMul = isHighSkill ? 1.0 : isLowSkill ? 0.45 : 0.8;
      const leadTime = Math.min(0.16, nearestDist / 90) * leadMul;
      const aimX = nearestEnemy.pos.x + nearestEnemy.velX * leadTime;
      const aimZ = nearestEnemy.pos.z + nearestEnemy.velZ * leadTime;
      const dx = aimX - bot.pos.x;
      const dz = aimZ - bot.pos.z;
      const horizDist = Math.hypot(dx, dz);

      const lowHp = bot.hp < 38;
      const crouching = !lowHp && (nearestDist > 16 || bot.crouchTimer > 0) && bot.reactionTimer <= 0.05;
      const eyeY = bot.pos.y + (crouching ? 1.15 : 1.48);
      const aimY = nearestEnemy.pos.y + (nearestEnemy.crouching ? 0.96 : bot.burstCount === 0 ? 1.5 : 1.34);

      const aimSpeed = isHighSkill ? 24 : isLowSkill ? 13 : 19;
      const targetYaw = Math.atan2(-dx, -dz);
      const smoothYaw = lerpAngle(bot.yaw, targetYaw, dt * aimSpeed);
      const targetPitch = Math.atan2(aimY - eyeY, Math.max(0.1, horizDist));

      if (bot.lastEnemyId !== nearestEnemy.id) {
        bot.lastEnemyId = nearestEnemy.id;
        bot.reactionTimer = isHighSkill
          ? 0.06 + Math.random() * 0.06
          : isLowSkill
          ? 0.24 + Math.random() * 0.16
          : 0.11 + Math.random() * 0.09;
        bot.burstCount = 0;
        if (nearestDist > 14 && Math.random() < 0.48) {
          bot.crouchTimer = 0.65 + Math.random() * 0.65;
        }
      } else {
        bot.reactionTimer = Math.max(0, bot.reactionTimer - dt);
      }

      // Close-quarters or empty-mag melee rush (keeps spacing so bots don't merge inside enemies)
      const wep = WEAPONS[bot.weaponId];
      const wantsMelee =
        nearestDist < 2.2 || (nearestDist < 3.6 && (bot.isReloading || bot.magAmmo <= 0));
      if (wantsMelee) {
        const shouldAdvance = nearestDist > 1.35;
        const lunge = shouldAdvance
          ? this.applyObstacleAvoidance(
              bot.pos,
              dx / Math.max(0.1, nearestDist),
              dz / Math.max(0.1, nearestDist),
              colliders
            )
          : { x: 0, z: 0 };
        const shouldMelee = nearestDist <= 2.65 && bot.meleeCooldown <= 0;
        if (shouldMelee) bot.meleeCooldown = 0.62;
        bot.stuckTimer = 0;
        bot.lastCheckPos = { x: bot.pos.x, y: bot.pos.y, z: bot.pos.z };
        return {
          moveX: lunge.x,
          moveZ: lunge.z,
          yaw: smoothYaw,
          pitch: targetPitch,
          crouching: false,
          isWalking: false,
          shouldFire: false,
          shouldMelee,
          shouldReload: false,
          shouldPlant: false,
          shouldDefuse: false,
        };
      }

      // Wall-safe combat strafing with counter-strafe precision during mid/long bursts
      let perpX = Math.cos(targetYaw) * bot.strafeDir;
      let perpZ = -Math.sin(targetYaw) * bot.strafeDir;
      const sideCheck = this.probeRay(bot.pos, perpX, perpZ, 1.35, colliders);
      if (sideCheck.hit) {
        bot.strafeDir *= -1;
        perpX = -perpX;
        perpZ = -perpZ;
        const otherCheck = this.probeRay(bot.pos, perpX, perpZ, 1.35, colliders);
        if (otherCheck.hit) {
          perpX = 0;
          perpZ = 0;
        }
      }

      const strafeScale = lowHp
        ? 0.92
        : bot.burstPauseTimer > 0
        ? 0.72
        : nearestDist > 12
        ? 0.22
        : crouching
        ? 0.32
        : 0.56;
      let mx = perpX * strafeScale;
      let mz = perpZ * strafeScale;

      if (lowHp && nearestDist < 22) {
        const backX = -(dx / Math.max(0.1, nearestDist));
        const backZ = -(dz / Math.max(0.1, nearestDist));
        const backCheck = this.probeRay(bot.pos, backX, backZ, 1.5, colliders);
        if (!backCheck.hit) {
          mx += backX * 0.58;
          mz += backZ * 0.58;
        }
      } else if (nearestDist > wep.range * 0.92) {
        // Enemy is outside this weapon's effective range (e.g. pistol vs distant target): close the gap!
        mx += (dx / Math.max(0.1, nearestDist)) * 0.85;
        mz += (dz / Math.max(0.1, nearestDist)) * 0.85;
      }

      if (Math.hypot(mx, mz) > 0.05) {
        const safeMove = this.applyObstacleAvoidance(bot.pos, mx, mz, colliders);
        const mag = Math.min(1, Math.hypot(mx, mz));
        mx = safeMove.x * mag;
        mz = safeMove.z * mag;
      }

      const needReload = wep.magSize > 0 && bot.magAmmo <= 0 && !bot.isReloading;
      let yawDiff = targetYaw - smoothYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      // Never pull trigger directly into a solid wall/crate!
      const shotDx = aimX - bot.pos.x;
      const shotDy = aimY - eyeY;
      const shotDz = aimZ - bot.pos.z;
      const shotLen = Math.hypot(shotDx, shotDy, shotDz) || 1;
      const boxDist = raycastMapBoxes(
        bot.pos.x,
        eyeY,
        bot.pos.z,
        shotDx / shotLen,
        shotDy / shotLen,
        shotDz / shotLen,
        shotLen
      );
      const muzzleClear = boxDist >= shotLen - 0.25;

      const aimFireTol = nearestDist < 6 ? 0.24 : 0.14;
      const canFire =
        !bot.isReloading &&
        !needReload &&
        muzzleClear &&
        bot.reactionTimer <= 0 &&
        bot.fireCooldown <= 0 &&
        bot.burstPauseTimer <= 0 &&
        Math.abs(yawDiff) < aimFireTol &&
        nearestDist <= wep.range;

      if (canFire) {
        bot.burstCount += 1;
        if (wep.automatic && bot.burstCount >= 4) {
          bot.burstCount = 0;
          bot.burstPauseTimer = isHighSkill
            ? 0.16 + Math.random() * 0.1
            : isLowSkill
            ? 0.36 + Math.random() * 0.2
            : 0.22 + Math.random() * 0.14;
        }
      }

      bot.stuckTimer = 0;
      bot.lastCheckPos = { x: bot.pos.x, y: bot.pos.y, z: bot.pos.z };

      return {
        moveX: mx,
        moveZ: mz,
        yaw: smoothYaw,
        pitch: targetPitch,
        crouching,
        isWalking: false,
        shouldFire: canFire,
        shouldMelee: false,
        shouldReload: needReload,
        shouldPlant: false,
        shouldDefuse: false,
      };
    }

    bot.lastEnemyId = null;

    // Auto-reload when safe and mag is low
    const wep = WEAPONS[bot.weaponId];
    if (!bot.isReloading && wep.magSize > 0 && bot.magAmmo <= Math.max(1, Math.floor(wep.magSize * 0.25)) && !clutchStickDefuse) {
      return {
        ...idle,
        shouldReload: true,
      };
    }

    const checkStuck = () => {
      bot.stuckTimer += dt;
      if (bot.stuckTimer >= 0.35) {
        const moved = Math.hypot(bot.pos.x - bot.lastCheckPos.x, bot.pos.z - bot.lastCheckPos.z);
        if (moved < 0.28) {
          bot.blockedWaypointId = bot.path[0] ?? null;
          const esc = this.pickBestEscapeDir(bot.pos, colliders);
          bot.unstuckDirX = esc.x;
          bot.unstuckDirZ = esc.z;
          bot.unstuckTimer = 0.52;
          bot.path = [];
          bot.targetWaypointId = null;
          bot.strafeDir *= -1;
        } else {
          bot.blockedWaypointId = null;
        }
        bot.lastCheckPos = { x: bot.pos.x, y: bot.pos.y, z: bot.pos.z };
        bot.stuckTimer = 0;
      }
    };

    // 1.5. Opening Round-Start Spread: leave spawn immediately along assigned lanes!
    if (!bombPlantedSite && !bot.openingDone && bot.openingGoalId) {
      const openWp = findWaypointById(bot.openingGoalId);
      if (openWp) {
        const dOpen = Math.hypot(openWp.x - bot.pos.x, openWp.z - bot.pos.z);
        if (dOpen < 3.2) {
          bot.openingDone = true;
          bot.path = [];
        } else {
          checkStuck();
          return this.followPathTo(dt, bot, bot.openingGoalId, colliders, false);
        }
      } else {
        bot.openingDone = true;
      }
    }

    // 2. DEFENSE TEAM (CT) — Clear enemies in site FIRST, then defuse (or stick if <5.5s!)
    if (bot.team === 'CT' && bombPlantedSite && bombPos) {
      const siteEnemies = allActors.filter(
        (e) =>
          e.alive &&
          e.team !== bot.team &&
          (getBombSiteAt(e.pos.x, e.pos.z) === bombPlantedSite ||
            Math.hypot(e.pos.x - bombPos.x, e.pos.z - bombPos.z) <= 16.5)
      );

      const siteId = bombPlantedSite === 'A' ? 'site_a' : 'site_b';
      const distBomb = Math.hypot(bombPos.x - bot.pos.x, bombPos.z - bot.pos.z);

      // If enemies remain inside/near the site and we still have time: hunt & eliminate them first!
      if (siteEnemies.length > 0 && bombTimer > 5.5) {
        let closestEnemy = siteEnemies[0];
        let closestDist = Infinity;
        for (const e of siteEnemies) {
          const d = Math.hypot(e.pos.x - bot.pos.x, e.pos.z - bot.pos.z);
          if (d < closestDist) {
            closestDist = d;
            closestEnemy = e;
          }
        }
        checkStuck();
        const creep = closestDist < 12;
        if (closestDist < 13 && this.hasLineOfSight(bot.pos, closestEnemy.pos, colliders, [])) {
          return this.steerToward(dt, bot, closestEnemy.pos.x, closestEnemy.pos.z, colliders, creep);
        }
        const targetWp = findNearestWaypoint(closestEnemy.pos.x, closestEnemy.pos.z);
        return this.followPathTo(dt, bot, targetWp.id, colliders, creep);
      }

      // Site is CLEAR (or clutch <5.5s) -> closest living CT defuses, others cover!
      const livingCTs = allActors.filter((a) => a.alive && a.team === 'CT');
      let primaryDefuserId = bot.id;
      let minDefDist = Infinity;
      for (const ct of livingCTs) {
        const d = Math.hypot(ct.pos.x - bombPos.x, ct.pos.z - bombPos.z);
        if (d < minDefDist) {
          minDefDist = d;
          primaryDefuserId = ct.id;
        }
      }

      if (primaryDefuserId === bot.id || livingCTs.length <= 1 || clutchStickDefuse) {
        if (distBomb < 2.35) {
          bot.stuckTimer = 0;
          return {
            ...idle,
            yaw: lerpAngle(bot.yaw, Math.atan2(-(bombPos.x - bot.pos.x), -(bombPos.z - bot.pos.z)), dt * 10),
            pitch: -0.45,
            crouching: true,
            shouldDefuse: true,
          };
        }
        checkStuck();
        if (distBomb < 11 && this.hasLineOfSight(bot.pos, bombPos, colliders, [])) {
          return this.steerToward(dt, bot, bombPos.x, bombPos.z, colliders, false);
        }
        return this.followPathTo(dt, bot, siteId, colliders, false);
      }

      // Secondary CT: hold cover angle protecting the defuser
      const guardSpots = SITE_GUARD_SPOTS[bombPlantedSite];
      const guardId = guardSpots[hashId(bot.id) % guardSpots.length];
      const guardWp = findWaypointById(guardId);
      if (guardWp) {
        const dSpot = Math.hypot(guardWp.x - bot.pos.x, guardWp.z - bot.pos.z);
        if (dSpot < 2.4) {
          bot.stuckTimer = 0;
          // Look outward away from bomb to watch incoming T lanes
          const outYaw = Math.atan2(-(guardWp.x - bombPos.x), -(guardWp.z - bombPos.z));
          return {
            ...idle,
            yaw: lerpAngle(bot.yaw, outYaw, dt * 6),
            crouching: true,
          };
        }
        checkStuck();
        return this.followPathTo(dt, bot, guardId, colliders, dSpot < 7);
      }
    }

    // 3. ATTACK TEAM (T) — Pre-plant escort/plant & Post-plant evade/ambush defuse team!
    if (bot.team === 'T') {
      if (bombPlantedSite && bombPos) {
        const spots = SITE_GUARD_SPOTS[bombPlantedSite];
        if (!bot.postPlantSpotId || !spots.includes(bot.postPlantSpotId)) {
          bot.postPlantSpotId = spots[hashId(bot.id) % spots.length];
        }

        const livingCTs = allActors.filter((a) => a.alive && a.team === 'CT');
        const ctNearBomb = livingCTs.some(
          (ct) => Math.hypot(ct.pos.x - bombPos.x, ct.pos.z - bombPos.z) < 6.5
        );

        // If CTs are trying to defuse, immediately ambush the bomb to stop them!
        if (isBombBeingDefused || ctNearBomb) {
          checkStuck();
          const distBomb = Math.hypot(bombPos.x - bot.pos.x, bombPos.z - bot.pos.z);
          if (distBomb < 12 && this.hasLineOfSight(bot.pos, bombPos, colliders, [])) {
            return this.steerToward(dt, bot, bombPos.x, bombPos.z, colliders, false);
          }
          const siteId = bombPlantedSite === 'A' ? 'site_a' : 'site_b';
          return this.followPathTo(dt, bot, siteId, colliders, false);
        }

        // Evade CT defuse squad if low HP or pressured nearby
        const nearbyCTCount = livingCTs.filter(
          (ct) => Math.hypot(ct.pos.x - bot.pos.x, ct.pos.z - bot.pos.z) < 9.5
        ).length;
        if (nearbyCTCount > 0 && (bot.hp < 55 || nearbyCTCount >= 2)) {
          const altSpots = spots.filter((s) => s !== bot.postPlantSpotId);
          if (altSpots.length > 0) {
            bot.postPlantSpotId = altSpots[Math.floor(Math.random() * altSpots.length)];
            bot.path = [];
          }
        }

        const spotWp = findWaypointById(bot.postPlantSpotId);
        if (spotWp) {
          const dSpot = Math.hypot(spotWp.x - bot.pos.x, spotWp.z - bot.pos.z);
          if (dSpot < 2.6) {
            bot.stuckTimer = 0;
            // Crouch-hold angle watching the bomb site
            const watchYaw = Math.atan2(-(bombPos.x - bot.pos.x), -(bombPos.z - bot.pos.z));
            return {
              ...idle,
              yaw: lerpAngle(bot.yaw, watchYaw, dt * 6),
              crouching: true,
            };
          }
          checkStuck();
          return this.followPathTo(dt, bot, bot.postPlantSpotId, colliders, dSpot < 7);
        }
      } else {
        // Pre-plant: carrier plants when safe, teammates escort to same site!
        const carrier = allActors.find((a) => a.alive && a.team === 'T' && a.hasBomb);
        if (bot.hasBomb) {
          const insideSite = getBombSiteAt(bot.pos.x, bot.pos.z);
          const ctTooClose = allActors.some(
            (a) => a.alive && a.team === 'CT' && Math.hypot(a.pos.x - bot.pos.x, a.pos.z - bot.pos.z) < 7.0
          );
          if (insideSite && !ctTooClose) {
            bot.stuckTimer = 0;
            return {
              ...idle,
              pitch: -0.45,
              crouching: true,
              shouldPlant: true,
            };
          }
          checkStuck();
          const goalId = bot.preferredSite === 'A' ? 'site_a' : 'site_b';
          const site = BOMB_SITES[bot.preferredSite === 'A' ? 0 : 1];
          if (Math.hypot(site.center.x - bot.pos.x, site.center.z - bot.pos.z) < 8) {
            return this.steerToward(dt, bot, site.center.x, site.center.z, colliders, false);
          }
          return this.followPathTo(dt, bot, goalId, colliders, false);
        } else if (carrier) {
          checkStuck();
          const escortSite = carrier.preferredSite;
          const escortSpots = SITE_GUARD_SPOTS[escortSite];
          const goalId =
            hashId(bot.id) % 2 === 0
              ? escortSite === 'A'
                ? 'site_a'
                : 'site_b'
              : escortSpots[hashId(bot.id) % escortSpots.length];
          return this.followPathTo(dt, bot, goalId, colliders, false);
        }
      }
    }

    // 4. Alert response: pre-aim & advance toward last known attacker position
    if (bot.alertPos && bot.alertTimer > 0) {
      const distAlert = Math.hypot(bot.alertPos.x - bot.pos.x, bot.alertPos.z - bot.pos.z);
      if (distAlert > 2.6) {
        checkStuck();
        const creep = distAlert < 10;
        const action = this.hasLineOfSight(bot.pos, bot.alertPos, colliders, [])
          ? this.steerToward(dt, bot, bot.alertPos.x, bot.alertPos.z, colliders, creep)
          : this.followPathTo(dt, bot, findNearestWaypoint(bot.alertPos.x, bot.alertPos.z).id, colliders, creep);
        if (distAlert < 18) {
          const preYaw = Math.atan2(-(bot.alertPos.x - bot.pos.x), -(bot.alertPos.z - bot.pos.z));
          action.yaw = lerpAngle(bot.yaw, preYaw, dt * 11.5);
        }
        return action;
      }
      bot.alertPos = null;
      bot.alertTimer = 0;
    }

    // 5. Tactical patrol using cleared BFS paths + whisker obstacle avoidance
    checkStuck();
    if (bot.path.length === 0) {
      const patrolGoals =
        bot.team === 'CT'
          ? ['site_a', 'site_b', 'mid_n', 'a_short', 'b_short', 'mid_a_n', 'mid_b_n']
          : ['site_a', 'site_b', 'mid_s', 'a_long_n', 'b_door', 'mid_a_s', 'mid_b_s'];
      const goal = patrolGoals[Math.floor(Math.random() * patrolGoals.length)];
      const nearest = findNearestWaypoint(bot.pos.x, bot.pos.z, bot.blockedWaypointId);
      bot.path = this.findPath(nearest.id, goal, bot.blockedWaypointId);
    }

    const nextId = bot.path[0];
    const wp = findWaypointById(nextId);
    if (!wp) {
      bot.path = [];
      return idle;
    }

    const distWp = Math.hypot(wp.x - bot.pos.x, wp.z - bot.pos.z);
    if (distWp < 2.2) {
      bot.path.shift();
      const after = bot.path[0] ? findWaypointById(bot.path[0]) : wp;
      return this.steerToward(dt, bot, (after ?? wp).x, (after ?? wp).z, colliders, false);
    }

    return this.steerToward(dt, bot, wp.x, wp.z, colliders, false);
  }

  private followPathTo(
    dt: number,
    bot: BotEntityState,
    goalId: string,
    colliders: THREE.Object3D[],
    isWalking: boolean
  ): BotAction {
    if (bot.path.length === 0 || bot.path[bot.path.length - 1] !== goalId) {
      const nearest = findNearestWaypoint(bot.pos.x, bot.pos.z, bot.blockedWaypointId);
      bot.path = this.findPath(nearest.id, goalId, bot.blockedWaypointId);
    }
    const nextId = bot.path[0];
    const wp = findWaypointById(nextId);
    if (!wp) return this.steerToward(dt, bot, 0, 0, colliders, isWalking);
    if (Math.hypot(wp.x - bot.pos.x, wp.z - bot.pos.z) < 2.2 && bot.path.length > 1) {
      bot.path.shift();
    }
    const target = findWaypointById(bot.path[0]) ?? wp;
    return this.steerToward(dt, bot, target.x, target.z, colliders, isWalking);
  }

  private steerToward(
    dt: number,
    bot: BotEntityState,
    tx: number,
    tz: number,
    colliders: THREE.Object3D[],
    isWalking: boolean
  ): BotAction {
    const dx = tx - bot.pos.x;
    const dz = tz - bot.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const avoided = this.applyObstacleAvoidance(bot.pos, dx / dist, dz / dist, colliders);
    const targetYaw = Math.atan2(-avoided.x, -avoided.z);
    const smoothYaw = lerpAngle(bot.yaw, targetYaw, dt * 7.5);
    return {
      moveX: avoided.x,
      moveZ: avoided.z,
      yaw: smoothYaw,
      pitch: 0,
      crouching: false,
      isWalking,
      shouldFire: false,
      shouldMelee: false,
      shouldReload: false,
      shouldPlant: false,
      shouldDefuse: false,
    };
  }
}
