'use client';

import { useEffect, useRef } from 'react';
import { BOMB_SITES, COLLIDABLE_BOXES, MAP_DEPTH, MAP_HALF_D, MAP_HALF_W, MAP_RAMPS, MAP_WIDTH } from '@/game/mapData';
import { useGameStore } from '@/store/gameStore';

const SIZE = 168;

function toRadar(x: number, z: number): [number, number] {
  const rx = ((x + MAP_HALF_W) / MAP_WIDTH) * SIZE;
  const ry = ((z + MAP_HALF_D) / MAP_DEPTH) * SIZE;
  return [rx, ry];
}

export function Radar() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const players = useGameStore((s) => s.players);
  const localId = useGameStore((s) => s.localId);
  const team = useGameStore((s) => s.team);
  const bombPos = useGameStore((s) => s.bombPos);
  const bombPlantedSite = useGameStore((s) => s.bombPlantedSite);
  const playerFloor = useGameStore((s) => s.playerFloor);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Background
    ctx.fillStyle = 'rgba(10, 15, 24, 0.88)';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Walls & cover
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    for (const box of COLLIDABLE_BOXES) {
      const [bx, by] = toRadar(box.x - box.w / 2, box.z - box.d / 2);
      const bw = Math.max(1.5, (box.w / MAP_WIDTH) * SIZE);
      const bh = Math.max(1.5, (box.d / MAP_DEPTH) * SIZE);
      ctx.fillRect(bx, by, bw, bh);
    }

    // Walkable building stair ramps
    for (const r of MAP_RAMPS) {
      const [rx1, ry1] = toRadar(r.minX, r.minZ);
      const [rx2, ry2] = toRadar(r.maxX, r.maxZ);
      ctx.fillStyle = r.color === '#22d3ee' ? 'rgba(34,211,238,0.35)' : 'rgba(244,63,94,0.35)';
      ctx.fillRect(rx1, ry1, Math.max(2, rx2 - rx1), Math.max(2, ry2 - ry1));
    }

    // Bomb site markers
    for (const site of BOMB_SITES) {
      const [sx, sy] = toRadar(site.center.x, site.center.z);
      ctx.fillStyle = site.id === 'A' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = site.id === 'A' ? '#fbbf24' : '#38bdf8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(site.id, sx, sy);
    }

    // Planted bomb pulse
    if (bombPlantedSite && bombPos) {
      const [bx, by] = toRadar(bombPos.x, bombPos.z);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239,68,68,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Players
    for (const p of players) {
      if (!p.alive) continue;
      const [px, py] = toRadar(p.pos.x, p.pos.z);

      if (p.id === localId) {
        // FOV cone
        const fwdAngle = -p.yaw - Math.PI / 2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, 24, fwdAngle - 0.52, fwdAngle + 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (p.team === team) {
        ctx.fillStyle = p.team === 'CT' ? '#38bdf8' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Show close enemies on radar (within 18m)
        const local = players.find((x) => x.id === localId);
        if (local && Math.hypot(local.pos.x - p.pos.x, local.pos.z - p.pos.z) < 18) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, [players, localId, team, bombPos, bombPlantedSite]);

  return (
    <div className="pointer-events-none fixed left-4 top-4 z-20 flex flex-col gap-1">
      <div className="overflow-hidden rounded-xl border border-slate-700/80 shadow-2xl">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block" />
      </div>
      <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-widest text-slate-300 text-shadow-hud">
        <span>
          de_neon_district{' '}
          <span className={playerFloor === 2 ? 'text-cyan-400' : 'text-slate-400'}>
            [{playerFloor}F]
          </span>
        </span>
        <span className={team === 'CT' ? 'text-cyan-400' : 'text-rose-400'}>{team}</span>
      </div>
    </div>
  );
}
