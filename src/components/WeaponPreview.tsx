'use client';

import { BuyItem } from '@/game/types';

export type PreviewItemId = BuyItem;

interface WeaponPreviewProps {
  id: PreviewItemId;
  className?: string;
}

export function WeaponPreview({ id, className = 'w-full h-full' }: WeaponPreviewProps) {
  return (
    <svg
      viewBox="0 0 240 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metalDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="metalLight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="55%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="woodGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c27a34" />
          <stop offset="100%" stopColor="#6b3a12" />
        </linearGradient>
        <linearGradient id="oliveGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65a30d" />
          <stop offset="100%" stopColor="#2d470e" />
        </linearGradient>
      </defs>

      {id === 'ak47' && (
        <g>
          {/* Stock */}
          <path d="M18 46 L56 42 L56 58 L20 68 L16 62 Z" fill="url(#woodGrad)" stroke="#1e1b18" strokeWidth="1.5" />
          {/* Receiver & dust cover */}
          <rect x="54" y="38" width="66" height="20" rx="2" fill="url(#metalDark)" stroke="#64748b" strokeWidth="1.2" />
          {/* Picatinny rail + optic */}
          <rect x="66" y="33" width="38" height="5" fill="#334155" />
          <path d="M74 22 H92 L95 33 H72 Z" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.2" />
          <circle cx="83" cy="27" r="2.2" fill="#f59e0b" />
          {/* Handguard */}
          <rect x="118" y="39" width="42" height="16" rx="2" fill="url(#woodGrad)" stroke="#451a03" strokeWidth="1.2" />
          {/* Gas tube + Barrel + Muzzle brake */}
          <rect x="120" y="34" width="34" height="5" rx="1" fill="url(#metalDark)" />
          <rect x="158" y="42" width="54" height="6" rx="1" fill="url(#metalLight)" />
          <rect x="208" y="40" width="14" height="10" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
          {/* Front sight */}
          <path d="M196 42 L199 30 L204 30 L204 42 Z" fill="#1e293b" />
          {/* Curved Mag */}
          <path d="M98 58 L114 58 C118 72 126 84 128 89 L114 91 C109 82 103 70 98 58 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
          {/* Grip & Foregrip */}
          <path d="M64 58 L75 58 L69 80 L57 78 Z" fill="url(#woodGrad)" stroke="#451a03" strokeWidth="1.2" />
          <path d="M138 55 L147 55 L143 71 L135 70 Z" fill="#0f172a" />
          {/* Amber Blood Strike accent */}
          <rect x="64" y="46" width="42" height="2" fill="#f59e0b" opacity="0.85" />
        </g>
      )}

      {id === 'm4a4' && (
        <g>
          {/* Tactical adjustable stock */}
          <path d="M16 42 H44 L44 58 L24 62 L16 56 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
          <rect x="44" y="43" width="16" height="8" fill="url(#metalDark)" />
          {/* Upper & lower receiver */}
          <rect x="58" y="38" width="60" height="20" rx="2" fill="url(#metalDark)" stroke="#64748b" strokeWidth="1.2" />
          {/* Top Rail + Holo Sight */}
          <rect x="62" y="34" width="96" height="4" fill="#334155" />
          <rect x="76" y="21" width="22" height="13" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.3" />
          <circle cx="87" cy="27.5" r="2.2" fill="#38bdf8" />
          {/* Keymod tactical handguard */}
          <rect x="118" y="38" width="52" height="16" rx="2" fill="url(#metalDark)" stroke="#475569" strokeWidth="1.2" />
          <rect x="124" y="43" width="8" height="4" rx="1" fill="#0ea5e9" opacity="0.7" />
          <rect x="136" y="43" width="8" height="4" rx="1" fill="#0ea5e9" opacity="0.7" />
          <rect x="148" y="43" width="8" height="4" rx="1" fill="#0ea5e9" opacity="0.7" />
          {/* Barrel & Suppressor */}
          <rect x="170" y="42" width="26" height="6" fill="url(#metalLight)" />
          <rect x="194" y="39" width="28" height="12" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          {/* Straight Mag */}
          <path d="M98 58 L112 58 L116 86 L102 88 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          {/* Grip & Angled Foregrip */}
          <path d="M68 58 L78 58 L72 80 L61 78 Z" fill="#0f172a" />
          <path d="M138 54 L156 54 L149 65 L134 65 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="0.9" />
        </g>
      )}

      {id === 'awp' && (
        <g>
          {/* Thumbhole olive sniper chassis */}
          <path d="M12 48 L48 44 L78 44 L142 44 L142 56 L78 59 L64 74 L48 72 L46 58 L14 66 Z" fill="url(#oliveGrad)" stroke="#1a2e05" strokeWidth="1.4" />
          <rect x="24" y="41" width="24" height="5" rx="1" fill="#0f172a" />
          {/* Long fluted barrel + heavy muzzle brake */}
          <rect x="140" y="43" width="68" height="7" fill="url(#metalDark)" stroke="#64748b" strokeWidth="0.9" />
          <rect x="206" y="40" width="20" height="13" rx="1.5" fill="url(#metalLight)" stroke="#1e293b" strokeWidth="1.2" />
          {/* High-power Scope */}
          <rect x="74" y="33" width="12" height="11" fill="#1e293b" />
          <rect x="108" y="33" width="12" height="11" fill="#1e293b" />
          <path d="M60 22 H78 L84 26 H120 L128 20 H148 V35 H128 L120 31 H84 L78 35 H60 Z" fill="url(#metalDark)" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="147" y1="22" x2="147" y2="33" stroke="#22d3ee" strokeWidth="2.5" />
          {/* Magazine & Folded Bipod */}
          <rect x="88" y="57" width="18" height="16" rx="1.5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="150" y="53" width="26" height="5" rx="1" fill="#1e293b" />
        </g>
      )}

      {id === 'mp9' && (
        <g>
          {/* Compact PDW receiver */}
          <rect x="64" y="36" width="84" height="24" rx="3" fill="url(#metalDark)" stroke="#22d3ee" strokeWidth="1.1" />
          {/* Folding skeleton stock */}
          <path d="M64 42 H32 V56 H64" stroke="#64748b" strokeWidth="3.5" fill="none" />
          {/* Micro red-dot */}
          <rect x="92" y="26" width="22" height="10" rx="1.5" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.2" />
          <circle cx="103" cy="31" r="2" fill="#ef4444" />
          {/* Shroud & barrel */}
          <rect x="148" y="40" width="28" height="12" rx="1.5" fill="url(#metalLight)" />
          {/* Pistol grip & extended mag */}
          <path d="M90 60 H104 L98 86 H85 Z" fill="#0f172a" />
          <rect x="94" y="60" width="12" height="30" rx="1" fill="#1e293b" stroke="#22d3ee" strokeWidth="0.9" />
          {/* Vertical foregrip */}
          <rect x="132" y="60" width="12" height="20" rx="2" fill="#0f172a" />
        </g>
      )}

      {id === 'deagle' && (
        <g>
          {/* Heavy titanium vented slide */}
          <path d="M62 28 H172 L180 36 V48 H62 Z" fill="url(#metalLight)" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="128" y="31" width="38" height="4" fill="#334155" />
          {/* Frame & heavy rail */}
          <rect x="70" y="48" width="96" height="10" fill="#1e293b" />
          <circle cx="72" cy="31" r="2" fill="#38bdf8" />
          {/* Ergonomic grip */}
          <path d="M74 58 H104 L94 89 H62 Z" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
          <rect x="98" y="58" width="18" height="12" rx="3" stroke="#334155" strokeWidth="3" fill="none" />
          <rect x="150" y="53" width="24" height="3" fill="#f59e0b" opacity="0.85" />
        </g>
      )}

      {id === 'usp' && (
        <g>
          {/* Slide */}
          <rect x="58" y="30" width="84" height="17" rx="2" fill="url(#metalDark)" stroke="#38bdf8" strokeWidth="1.1" />
          <circle cx="64" cy="33" r="1.8" fill="#38bdf8" />
          {/* Long suppressor */}
          <rect x="142" y="33" width="66" height="12" rx="2" fill="#0f172a" stroke="#64748b" strokeWidth="1.1" />
          <line x1="154" y1="33" x2="154" y2="45" stroke="#38bdf8" strokeWidth="1.5" />
          {/* Frame & grip */}
          <rect x="64" y="47" width="76" height="8" fill="#334155" />
          <path d="M66 55 H90 L82 86 H57 Z" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="86" y="55" width="16" height="11" rx="3" stroke="#334155" strokeWidth="2.5" fill="none" />
        </g>
      )}

      {id === 'glock' && (
        <g>
          <rect x="66" y="31" width="98" height="16" rx="2" fill="url(#metalDark)" stroke="#f59e0b" strokeWidth="1.1" />
          <rect x="74" y="34" width="6" height="9" rx="1" fill="#334155" />
          <rect x="84" y="34" width="6" height="9" rx="1" fill="#334155" />
          <rect x="70" y="47" width="92" height="9" rx="1" fill="#1e293b" />
          <path d="M72 56 H97 L89 87 H63 Z" fill="#0f172a" stroke="#475569" strokeWidth="1" />
          <rect x="94" y="56" width="16" height="11" rx="3" stroke="#334155" strokeWidth="2.5" fill="none" />
          <rect x="134" y="50" width="22" height="2.5" fill="#f59e0b" />
        </g>
      )}

      {id === 'knife' && (
        <g>
          <circle cx="52" cy="58" r="10" stroke="url(#metalLight)" strokeWidth="4" fill="none" />
          <rect x="60" y="48" width="44" height="16" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
          <rect x="104" y="40" width="9" height="32" rx="2" fill="#334155" />
          <path d="M113 42 L192 42 L206 54 L113 62 Z" fill="url(#metalLight)" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M113 60 L204 54 L196 58 L113 63 Z" fill="#22d3ee" />
        </g>
      )}

      {id === 'flash' && (
        <g>
          <rect x="96" y="24" width="48" height="62" rx="8" fill="url(#metalLight)" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="96" y="48" width="48" height="10" fill="#38bdf8" />
          <rect x="106" y="14" width="28" height="12" rx="2" fill="#1e293b" />
          <circle cx="144" cy="20" r="8" stroke="#e2e8f0" strokeWidth="2.5" fill="none" />
          <rect x="88" y="20" width="8" height="44" rx="2" fill="#475569" />
        </g>
      )}

      {id === 'smoke' && (
        <g>
          <rect x="96" y="24" width="48" height="62" rx="8" fill="url(#metalDark)" stroke="#64748b" strokeWidth="1.5" />
          <rect x="96" y="48" width="48" height="10" fill="#22c55e" />
          <rect x="106" y="14" width="28" height="12" rx="2" fill="#334155" />
          <circle cx="144" cy="20" r="8" stroke="#94a3b8" strokeWidth="2.5" fill="none" />
          <rect x="88" y="20" width="8" height="44" rx="2" fill="#64748b" />
        </g>
      )}

      {id === 'he' && (
        <g>
          {/* Segmented tactical HE frag body */}
          <ellipse cx="120" cy="58" rx="28" ry="30" fill="#3f4a3c" stroke="#1a2419" strokeWidth="2" />
          <line x1="94" y1="48" x2="146" y2="48" stroke="#263024" strokeWidth="2" />
          <line x1="94" y1="68" x2="146" y2="68" stroke="#263024" strokeWidth="2" />
          <line x1="110" y1="30" x2="110" y2="86" stroke="#263024" strokeWidth="1.8" />
          <line x1="130" y1="30" x2="130" y2="86" stroke="#263024" strokeWidth="1.8" />
          {/* Red hazard blast band */}
          <rect x="93" y="54" width="54" height="8" rx="2" fill="#ef4444" />
          {/* Fuse cap, safety spoon & pull ring */}
          <rect x="108" y="16" width="24" height="14" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          <path d="M108 20 L92 34 L94 64 L100 64 L99 37 L110 26 Z" fill="url(#metalLight)" />
          <circle cx="144" cy="22" r="8" stroke="#f59e0b" strokeWidth="2.6" fill="none" />
        </g>
      )}

      {(id === 'kevlar' || id === 'helmet') && (
        <g>
          <path
            d="M84 22 L106 16 H134 L156 22 L166 42 L154 48 V84 H86 V48 L74 42 Z"
            fill="url(#metalDark)"
            stroke={id === 'helmet' ? '#f59e0b' : '#38bdf8'}
            strokeWidth="2"
          />
          <rect x="98" y="34" width="44" height="32" rx="4" fill="#334155" stroke="#64748b" strokeWidth="1" />
          {id === 'helmet' && (
            <path d="M100 16 C100 2 140 2 140 16 Z" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
          )}
        </g>
      )}

      {id === 'm249' && (
        <g>
          {/* Heavy stock & receiver */}
          <path d="M12 42 H48 L48 60 L14 66 Z" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          <rect x="48" y="34" width="76" height="26" rx="2" fill="url(#metalDark)" stroke="#f97316" strokeWidth="1.2" />
          {/* Carry handle */}
          <path d="M62 34 L70 22 H102 L106 34" stroke="#94a3b8" strokeWidth="3.5" fill="none" />
          {/* Perforated shroud + heavy barrel */}
          <rect x="124" y="37" width="60" height="18" rx="2" fill="url(#metalDark)" stroke="#475569" strokeWidth="1.1" />
          <rect x="132" y="42" width="8" height="6" rx="1" fill="#f97316" />
          <rect x="148" y="42" width="8" height="6" rx="1" fill="#f97316" />
          <rect x="164" y="42" width="8" height="6" rx="1" fill="#f97316" />
          <rect x="184" y="41" width="38" height="8" fill="url(#metalLight)" />
          <rect x="216" y="39" width="12" height="12" rx="1" fill="#0f172a" />
          {/* 100-round ammo box drum */}
          <rect x="86" y="60" width="30" height="26" rx="2" fill="url(#oliveGrad)" stroke="#1e293b" strokeWidth="1.4" />
          {/* Grip & folded bipod */}
          <path d="M56 60 H68 L62 84 H50 Z" fill="#0f172a" />
          <rect x="168" y="55" width="38" height="4" rx="1" fill="#94a3b8" />
        </g>
      )}

      {id === 'laser' && (
        <g>
          {/* Futuristic Pulse Laser X-9 */}
          <path d="M18 44 L54 38 H134 L152 46 L134 58 H54 L18 62 Z" fill="url(#metalDark)" stroke="#00f0ff" strokeWidth="1.4" />
          {/* Glowing plasma energy core */}
          <rect x="70" y="43" width="66" height="9" rx="4" fill="#00f0ff" opacity="0.9" />
          {/* Twin magnetic accelerator rails */}
          <rect x="134" y="37" width="84" height="6" rx="2" fill="#334155" stroke="#00f0ff" strokeWidth="0.9" />
          <rect x="134" y="53" width="84" height="6" rx="2" fill="#334155" stroke="#00f0ff" strokeWidth="0.9" />
          {/* Emitter rings */}
          <line x1="164" y1="36" x2="164" y2="60" stroke="#00f0ff" strokeWidth="3" />
          <line x1="186" y1="36" x2="186" y2="60" stroke="#00f0ff" strokeWidth="3" />
          <line x1="208" y1="36" x2="208" y2="60" stroke="#38bdf8" strokeWidth="3" />
          {/* Holographic micro-optic */}
          <rect x="76" y="25" width="28" height="12" rx="2" fill="#0f172a" stroke="#00f0ff" strokeWidth="1.2" />
          <circle cx="90" cy="31" r="2.6" fill="#00f0ff" />
          {/* Energy cell & grip */}
          <rect x="92" y="58" width="18" height="22" rx="2" fill="#0f172a" stroke="#00f0ff" strokeWidth="1.2" />
          <rect x="98" y="61" width="6" height="16" fill="#00f0ff" />
          <path d="M58 58 H70 L64 84 H52 Z" fill="#0f172a" />
        </g>
      )}

      {id === 'dinosaur' && (
        <g>
          {/* Cyber T-Rex silhouette */}
          <path d="M24 58 L78 44 L126 36 L146 20 H188 L194 34 H168 L184 44 L148 48 L128 60 L114 60 L110 86 H94 L98 62 L76 62 L70 86 H56 L62 60 Z" fill="#1e293b" stroke="#00f0ff" strokeWidth="2" />
          {/* Glowing dorsal cyber fins */}
          <path d="M88 42 L94 30 L100 40 M106 38 L112 26 L118 36 M124 35 L130 22 L136 33" stroke="#00f0ff" strokeWidth="2.5" fill="none" />
          {/* Glowing visor eye & teeth */}
          <rect x="166" y="24" width="14" height="5" rx="1" fill="#ff2a55" />
          <path d="M168 34 L172 40 L176 34 L180 40 L184 34" stroke="#f8fafc" strokeWidth="1.8" fill="none" />
          {/* Tail tip glow */}
          <circle cx="28" cy="57" r="4.5" fill="#00f0ff" />
        </g>
      )}

      {id === 'defuse_kit' && (
        <g>
          {/* Futuristic CS Defuse Kit wire-cutters & holo-module */}
          <rect x="64" y="28" width="66" height="44" rx="6" fill="url(#metalDark)" stroke="#22d3ee" strokeWidth="2" />
          <rect x="74" y="38" width="46" height="16" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="80" y1="46" x2="114" y2="46" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="6 3" />
          {/* Wire-cutter pliers */}
          <path d="M138 42 L176 28 L184 34 L144 48 Z" fill="url(#metalLight)" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M138 58 L176 72 L184 66 L144 52 Z" fill="url(#metalLight)" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="142" cy="50" r="6" fill="#22d3ee" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="108" cy="64" r="3" fill="#34d399" />
        </g>
      )}
    </svg>
  );
}
