'use client';

import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useSettingsStore } from '@/store/settingsStore';
import { WEAPON_SKIN_LIST } from '@/game/weaponSkins';
import {
  canBuyWeapon,
  DEFUSE_KIT_PRICE,
  DINOSAUR_PRICE,
  HELMET_UPGRADE_PRICE,
  KEVLAR_HELMET_PRICE,
  KEVLAR_PRICE,
  WEAPON_LIST,
  WEAPONS,
} from '@/game/weapons';
import { BuyItem, WeaponCategory, WeaponId } from '@/game/types';
import { PreviewItemId, WeaponPreview } from './WeaponPreview';
import { Crosshair, Shield, Skull, Wrench, X } from 'lucide-react';

interface BuyMenuProps {
  onBuy: (item: BuyItem) => void;
  onClose: () => void;
}

const CATEGORIES: { key: WeaponCategory; label: string }[] = [
  { key: 'secondary', label: 'Pistols' },
  { key: 'primary', label: 'SMGs, Rifles & Heavy' },
  { key: 'utility', label: 'Utility' },
];

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.max(4, Math.min(100, Math.round(value)));
  return (
    <div>
      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
        <span>{label}</span>
        <span className="text-slate-200 tabular-nums">{pct}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function BuyMenu({ onBuy, onClose }: BuyMenuProps) {
  const buyMenuOpen = useGameStore((s) => s.buyMenuOpen);
  const money = useGameStore((s) => s.money);
  const team = useGameStore((s) => s.team);
  const inventory = useGameStore((s) => s.inventory);
  const armor = useGameStore((s) => s.armor);
  const hasHelmet = useGameStore((s) => s.hasHelmet);
  const hasDefuseKit = useGameStore((s) => s.hasDefuseKit);
  const weaponSkin = useSettingsStore((s) => s.weaponSkin);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [selected, setSelected] = useState<PreviewItemId>(team === 'CT' ? 'm4a4' : 'ak47');

  if (!buyMenuOpen) return null;

  const helmetCost = armor >= 100 && !hasHelmet ? HELMET_UPGRADE_PRICE : KEVLAR_HELMET_PRICE;

  const isSpecialSelected =
    selected === 'kevlar' || selected === 'helmet' || selected === 'defuse_kit' || selected === 'dinosaur';
  const selWeapon = !isSpecialSelected ? WEAPONS[selected as WeaponId] : null;
  const selOwned = isSpecialSelected
    ? selected === 'kevlar'
      ? armor >= 100
      : selected === 'defuse_kit'
      ? hasDefuseKit
      : selected === 'dinosaur'
      ? false
      : hasHelmet && armor >= 100
    : inventory.includes(selected as WeaponId);
  const selPrice = isSpecialSelected
    ? selected === 'kevlar'
      ? KEVLAR_PRICE
      : selected === 'defuse_kit'
      ? DEFUSE_KIT_PRICE
      : selected === 'dinosaur'
      ? DINOSAUR_PRICE
      : helmetCost
    : selWeapon?.price ?? 0;
  const selAffordable = money >= selPrice;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="cs-panel w-full max-w-6xl rounded-2xl border border-slate-700/80 p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg border ${team === 'CT' ? 'border-sky-400/40 bg-sky-500/15 text-sky-400' : 'border-amber-400/40 bg-amber-500/15 text-amber-400'}`}>
              <Crosshair className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-wider text-white">
                ARMORY LOADOUT <span className={team === 'CT' ? 'text-sky-400' : 'text-amber-400'}>({team})</span>
              </h2>
              <p className="text-[11px] text-slate-400 uppercase tracking-widest">
                Click to purchase · Hover to inspect · Press B or ESC to deploy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-500/15 px-4 py-1.5 border border-emerald-500/35 text-right">
              <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-300">Balance</div>
              <div className="text-xl font-black text-emerald-400 tabular-nums">${money}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Pane Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Categorized Weapon Cards */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Armor, Gear & Cyber T-Rex Support row */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${team === 'CT' ? 'xl:grid-cols-4' : 'xl:grid-cols-3'} gap-2.5`}>
              <button
                type="button"
                disabled={armor >= 100 || money < KEVLAR_PRICE}
                onMouseEnter={() => setSelected('kevlar')}
                onClick={() => {
                  setSelected('kevlar');
                  onBuy('kevlar');
                }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  selected === 'kevlar'
                    ? 'border-sky-400 bg-sky-500/10'
                    : 'border-slate-700/80 bg-slate-900/75 hover:border-sky-400/60'
                }`}
              >
                <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-950/70 p-1 border border-slate-800">
                  <WeaponPreview id="kevlar" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-sky-400" /> Kevlar Vest
                  </div>
                  <div className="text-[11px] text-slate-400">Body & limb protection</div>
                </div>
                <span className="text-sm font-black text-emerald-400 tabular-nums">
                  {armor >= 100 ? 'OWNED' : `$${KEVLAR_PRICE}`}
                </span>
              </button>

              <button
                type="button"
                disabled={(hasHelmet && armor >= 100) || money < helmetCost}
                onMouseEnter={() => setSelected('helmet')}
                onClick={() => {
                  setSelected('helmet');
                  onBuy('helmet');
                }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  selected === 'helmet'
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-700/80 bg-slate-900/75 hover:border-amber-400/60'
                }`}
              >
                <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-950/70 p-1 border border-slate-800">
                  <WeaponPreview id="helmet" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-amber-400" /> Kevlar + Helmet
                  </div>
                  <div className="text-[11px] text-slate-400">Full headshot reduction</div>
                </div>
                <span className="text-sm font-black text-emerald-400 tabular-nums">
                  {hasHelmet && armor >= 100 ? 'OWNED' : `$${helmetCost}`}
                </span>
              </button>

              {team === 'CT' && (
                <button
                  type="button"
                  disabled={hasDefuseKit || money < DEFUSE_KIT_PRICE}
                  onMouseEnter={() => setSelected('defuse_kit')}
                  onClick={() => {
                    setSelected('defuse_kit');
                    onBuy('defuse_kit');
                  }}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-45 ${
                    selected === 'defuse_kit'
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-700/80 bg-slate-900/75 hover:border-cyan-400/60'
                  }`}
                >
                  <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-950/70 p-1 border border-slate-800">
                    <WeaponPreview id="defuse_kit" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Wrench className="h-3.5 w-3.5 text-cyan-400" /> Defuse Kit
                    </div>
                    <div className="text-[11px] text-slate-400">Halves defuse (4s vs 8s)</div>
                  </div>
                  <span className="text-sm font-black text-emerald-400 tabular-nums">
                    {hasDefuseKit ? 'OWNED' : `$${DEFUSE_KIT_PRICE}`}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={money < DINOSAUR_PRICE}
                onMouseEnter={() => setSelected('dinosaur')}
                onClick={() => {
                  setSelected('dinosaur');
                  onBuy('dinosaur');
                }}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer disabled:opacity-45 ${
                  selected === 'dinosaur'
                    ? 'border-fuchsia-400 bg-fuchsia-500/15 shadow-[0_0_16px_rgba(232,121,249,0.22)]'
                    : 'border-fuchsia-500/45 bg-slate-900/75 hover:border-fuchsia-400'
                }`}
              >
                <div className="h-11 w-16 shrink-0 rounded-lg bg-slate-950/70 p-1 border border-fuchsia-500/40">
                  <WeaponPreview id="dinosaur" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Skull className="h-3.5 w-3.5 text-fuchsia-400" /> Godzilla T-Rex
                  </div>
                  <div className="text-[11px] text-slate-400">Giant Kaiju (650 HP)</div>
                </div>
                <span className="text-sm font-black text-emerald-400 tabular-nums">
                  ${DINOSAUR_PRICE}
                </span>
              </button>
            </div>

            {/* Weapons grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {CATEGORIES.map((cat) => {
                const items = WEAPON_LIST.filter((w) => w.category === cat.key && canBuyWeapon(w, team));
                return (
                  <div key={cat.key} className="flex flex-col gap-2">
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-1">
                      {cat.label}
                    </div>
                    {items.map((w) => {
                      const owned = inventory.includes(w.id);
                      const affordable = money >= w.price;
                      const isSel = selected === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          disabled={owned || !affordable}
                          onMouseEnter={() => setSelected(w.id)}
                          onClick={() => {
                            setSelected(w.id);
                            onBuy(w.id);
                          }}
                          className={`group flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition cursor-pointer disabled:opacity-45 ${
                            isSel
                              ? 'border-amber-400 bg-gradient-to-br from-amber-500/15 to-slate-900 shadow-[0_0_18px_rgba(245,158,11,0.18)]'
                              : 'border-slate-700/80 bg-slate-900/75 hover:border-amber-400/60 hover:bg-slate-800/85'
                          }`}
                        >
                          <div className="h-14 w-full rounded-lg bg-slate-950/75 border border-slate-800/80 p-1 flex items-center justify-center overflow-hidden">
                            <WeaponPreview id={w.id} className="h-full w-full transition-transform duration-200 group-hover:scale-105" />
                          </div>
                          <div className="flex items-center justify-between px-0.5">
                            <span className="text-xs font-black text-white">{w.name}</span>
                            <span className={`text-xs font-black tabular-nums ${owned ? 'text-sky-400' : 'text-emerald-400'}`}>
                              {owned ? 'OWNED' : `$${w.price}`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Blood Strike Weapon Showcase Panel */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-slate-700/80 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="rounded bg-amber-500/15 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  {selected === 'dinosaur'
                    ? 'Apex Support Unit'
                    : isSpecialSelected
                    ? 'Protective Gear'
                    : selWeapon?.category}
                </span>
                {selWeapon && selWeapon.killReward > 0 && (
                  <span className="text-[11px] font-bold text-emerald-400">
                    +${selWeapon.killReward} / Kill
                  </span>
                )}
              </div>

              <h3 className="text-2xl font-black tracking-wide text-white">
                {selected === 'kevlar'
                  ? 'Kevlar Vest'
                  : selected === 'helmet'
                  ? 'Kevlar + Helmet'
                  : selected === 'defuse_kit'
                  ? 'CS Defuse Kit'
                  : selected === 'dinosaur'
                  ? 'Godzilla T-Rex'
                  : selWeapon?.name}
              </h3>

              {/* Glowing Gun Preview Stage */}
              <div className="relative my-4 h-36 w-full rounded-xl border border-slate-700/70 bg-gradient-to-br from-slate-900 via-[#0f1c2e] to-slate-950 p-3 flex items-center justify-center overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    background:
                      team === 'CT'
                        ? 'radial-gradient(circle at center, #38bdf8 0%, transparent 68%)'
                        : 'radial-gradient(circle at center, #f59e0b 0%, transparent 68%)',
                  }}
                />
                <WeaponPreview id={selected} className="relative z-10 h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]" />
              </div>

              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                {selected === 'kevlar'
                  ? 'Ballistic torso & limb armor that significantly lowers incoming bullet damage.'
                  : selected === 'helmet'
                  ? 'Full Kevlar vest plus ballistic helmet to survive high-caliber headshots.'
                  : selected === 'defuse_kit'
                  ? 'Counter-Terrorist wire-cutter kit. Cuts C4 defusal time in half from 8.0s down to 4.0s!'
                  : selected === 'dinosaur'
                  ? 'Deploys a towering Godzilla-sized armored T-Rex (650 HP, 75 bite damage) that shakes the ground and hunts the enemy team!'
                  : selWeapon?.description}
              </p>

              {/* Stat Bars */}
              {selected === 'dinosaur' && (
                <div className="space-y-2.5 border-t border-slate-800 pt-3.5">
                  <StatBar label="Health" value={100} color="bg-fuchsia-400" />
                  <StatBar label="Bite Damage" value={92} color="bg-rose-400" />
                  <StatBar label="Kaiju Scale" value={100} color="bg-amber-400" />
                  <div className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-1.5 text-[11px] font-bold text-fuchsia-200">
                    650 HP · 75 Bite DMG · Giant Kaiju
                  </div>
                </div>
              )}
              {selWeapon && selWeapon.damage > 0 && (
                <div className="space-y-2.5 border-t border-slate-800 pt-3.5">
                  <StatBar label="Damage" value={(selWeapon.damage / 115) * 100} color="bg-amber-400" />
                  <StatBar label="Range" value={(selWeapon.range / 120) * 100} color="bg-rose-400" />
                  <StatBar label="Fire Rate" value={(selWeapon.fireRateRpm / 850) * 100} color="bg-sky-400" />
                  <StatBar label="Accuracy" value={(1 - selWeapon.baseSpread * 55) * 100} color="bg-emerald-400" />
                  <StatBar label="Armor Pen" value={selWeapon.armorPenetration * 100} color="bg-purple-400" />
                  <StatBar label="Mobility" value={(selWeapon.moveSpeedMultiplier / 1.12) * 100} color="bg-cyan-400" />
                </div>
              )}

              {/* Live 3D Weapon Finish / Skin Picker */}
              <div className="mt-4 border-t border-slate-800 pt-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Weapon Skin
                  </span>
                  <span className="text-[10px] font-bold text-amber-300">
                    {WEAPON_SKIN_LIST.find((sk) => sk.id === weaponSkin)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {WEAPON_SKIN_LIST.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      title={`${sk.name} (${sk.rarity})`}
                      onClick={() => updateSettings({ weaponSkin: sk.id })}
                      className={`h-7 rounded-md border-2 transition cursor-pointer ${
                        weaponSkin === sk.id
                          ? 'border-white scale-105 shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                          : 'border-slate-700 hover:border-slate-400'
                      }`}
                      style={{ background: sk.swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={selOwned || !selAffordable}
              onClick={() => onBuy(selected)}
              className="mt-5 w-full rounded-xl bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
            >
              {selOwned
                ? 'Already Equipped'
                : !selAffordable
                ? `Need $${selPrice - money} More`
                : `Buy for $${selPrice}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
