'use client';

import { useState } from 'react';
import {
  CrosshairColor,
  GraphicsPreset,
  ShadowQuality,
  useSettingsStore,
} from '@/store/settingsStore';
import { WEAPON_SKIN_LIST } from '@/game/weaponSkins';
import {
  Crosshair,
  Monitor,
  MousePointer2,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

type TabKey = 'graphics' | 'controls' | 'audio' | 'crosshair';

const COLOR_SWATCHES: { key: CrosshairColor; label: string; hex: string }[] = [
  { key: 'cyan', label: 'Cyan', hex: '#22d3ee' },
  { key: 'emerald', label: 'Emerald', hex: '#34d399' },
  { key: 'amber', label: 'Amber', hex: '#fbbf24' },
  { key: 'white', label: 'White', hex: '#f8fafc' },
  { key: 'red', label: 'Red', hex: '#f87171' },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const [tab, setTab] = useState<TabKey>('graphics');
  const s = useSettingsStore();

  if (!open) return null;

  const currentHex =
    COLOR_SWATCHES.find((c) => c.key === s.crosshairColor)?.hex || '#22d3ee';

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'graphics', label: 'Graphics', icon: <Monitor className="h-4 w-4" /> },
    { key: 'controls', label: 'FOV & Controls', icon: <MousePointer2 className="h-4 w-4" /> },
    { key: 'audio', label: 'Audio', icon: <Volume2 className="h-4 w-4" /> },
    { key: 'crosshair', label: 'Crosshair', icon: <Crosshair className="h-4 w-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="cs-panel w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-xl font-black tracking-wider text-white">SETTINGS</h2>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">
              Saved automatically to browser storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-800 bg-slate-950/60 px-4 py-2 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition whitespace-nowrap cursor-pointer ${
                tab === t.key
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white border border-transparent'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 min-h-[280px]">
          {tab === 'graphics' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Quality Preset
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => s.applyPreset(p)}
                      className={`rounded-lg border py-2.5 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                        s.graphicsPreset === p
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Resolution Scale
                  </label>
                  <select
                    value={s.pixelRatio}
                    onChange={(e) =>
                      s.updateSettings({ pixelRatio: Number(e.target.value) as 0.75 | 1 | 1.5 | 2 })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value={0.75}>0.75x (Max FPS)</option>
                    <option value={1}>1.0x (Native)</option>
                    <option value={1.5}>1.5x (Crisp)</option>
                    <option value={2}>2.0x (Ultra Sharp)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    Shadow Quality
                  </label>
                  <select
                    value={s.shadowQuality}
                    onChange={(e) =>
                      s.updateSettings({ shadowQuality: e.target.value as ShadowQuality })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="off">Off</option>
                    <option value="low">Low (1024px)</option>
                    <option value="high">High (2048px)</option>
                    <option value="ultra">Ultra (4096px)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs font-bold text-slate-200 cursor-pointer">
                  <span>Sparks & Casings</span>
                  <input
                    type="checkbox"
                    checked={s.particlesEnabled}
                    onChange={(e) => s.updateSettings({ particlesEnabled: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs font-bold text-slate-200 cursor-pointer">
                  <span>Bullet Decals</span>
                  <input
                    type="checkbox"
                    checked={s.decalsEnabled}
                    onChange={(e) => s.updateSettings({ decalsEnabled: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs font-bold text-slate-200 cursor-pointer">
                  <span>Show FPS</span>
                  <input
                    type="checkbox"
                    checked={s.showFps}
                    onChange={(e) => s.updateSettings({ showFps: e.target.checked })}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'controls' && (
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="text-slate-300">Field of View (FOV)</span>
                  <span className="text-amber-400 tabular-nums">{s.fov}°</span>
                </div>
                <input
                  type="range"
                  min={75}
                  max={110}
                  step={1}
                  value={s.fov}
                  onChange={(e) => s.updateSettings({ fov: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                  <span>75° (CS Classic)</span>
                  <span>90° (Balanced)</span>
                  <span>110° (Blood Strike Wide)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="text-slate-300">Mouse Sensitivity</span>
                  <span className="text-sky-400 tabular-nums">{s.sensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={s.sensitivity}
                  onChange={(e) => s.updateSettings({ sensitivity: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-[11px] text-slate-300 grid grid-cols-2 gap-y-1.5">
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">RMB</kbd> ADS / AWP Scope</span>
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">T</kbd> Tactical Flashlight</span>
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">V</kbd> Left-Hand Knife Slash</span>
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">F</kbd> Dual Inspect</span>
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">1-6</kbd> Weapons &amp; Grenades</span>
                <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">B</kbd> Buy Menu</span>
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="text-slate-300">Master Volume</span>
                  <span className="text-emerald-400 tabular-nums">{Math.round(s.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={s.masterVolume}
                  onChange={(e) => s.updateSettings({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />
              </div>

              <button
                type="button"
                onClick={() => s.updateSettings({ muted: !s.muted })}
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                  s.muted
                    ? 'border-red-500/60 bg-red-500/15 text-red-300'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                }`}
              >
                {s.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {s.muted ? 'Audio Muted' : 'Audio Active'}
              </button>
            </div>
          )}

          {tab === 'crosshair' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Crosshair Color
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.key}
                      type="button"
                      onClick={() => s.updateSettings({ crosshairColor: sw.key })}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                        s.crosshairColor === sw.key
                          ? 'border-white bg-slate-800 text-white'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.hex }} />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="text-slate-300">Reticle Size</span>
                  <span className="text-amber-400 tabular-nums">{s.crosshairSize}px</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={16}
                  step={1}
                  value={s.crosshairSize}
                  onChange={(e) => s.updateSettings({ crosshairSize: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              {/* Live Crosshair Preview */}
              <div className="flex h-24 w-full items-center justify-center rounded-xl border border-slate-800 bg-gradient-to-b from-slate-800/70 to-amber-900/30">
                <div className="relative h-0 w-0">
                  <div className="absolute h-[2px]" style={{ width: `${s.crosshairSize}px`, right: '5px', top: '-1px', backgroundColor: currentHex, boxShadow: '0 0 2px #000' }} />
                  <div className="absolute h-[2px]" style={{ width: `${s.crosshairSize}px`, left: '5px', top: '-1px', backgroundColor: currentHex, boxShadow: '0 0 2px #000' }} />
                  <div className="absolute w-[2px]" style={{ height: `${s.crosshairSize}px`, bottom: '5px', left: '-1px', backgroundColor: currentHex, boxShadow: '0 0 2px #000' }} />
                  <div className="absolute w-[2px]" style={{ height: `${s.crosshairSize}px`, top: '5px', left: '-1px', backgroundColor: currentHex, boxShadow: '0 0 2px #000' }} />
                  <div className="absolute -left-[1px] -top-[1px] h-[2px] w-[2px]" style={{ backgroundColor: currentHex }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-2">
                  <span className="text-slate-300">Weapon Skin Finish</span>
                  <span className="text-amber-300">
                    {WEAPON_SKIN_LIST.find((sk) => sk.id === s.weaponSkin)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {WEAPON_SKIN_LIST.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => s.updateSettings({ weaponSkin: sk.id })}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition cursor-pointer ${
                        s.weaponSkin === sk.id
                          ? 'border-white bg-slate-800'
                          : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-5 w-full rounded"
                        style={{ background: sk.swatch }}
                      />
                      <span className="text-[9px] font-bold text-slate-200 truncate w-full text-center">
                        {sk.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/70 px-6 py-3.5">
          <button
            type="button"
            onClick={() => s.resetSettings()}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-5 py-2 text-xs font-black uppercase tracking-wider text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
