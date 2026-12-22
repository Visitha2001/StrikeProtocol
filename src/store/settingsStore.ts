import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WeaponSkinId } from '@/game/weaponSkins';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQuality = 'off' | 'low' | 'high' | 'ultra';
export type CrosshairColor = 'emerald' | 'cyan' | 'amber' | 'white' | 'red';

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  pixelRatio: 0.75 | 1 | 1.5 | 2;
  shadowQuality: ShadowQuality;
  particlesEnabled: boolean;
  decalsEnabled: boolean;
  fov: number;
  sensitivity: number;
  masterVolume: number;
  muted: boolean;
  crosshairColor: CrosshairColor;
  crosshairSize: number;
  showFps: boolean;
  weaponSkin: WeaponSkinId;
}

export interface SettingsStore extends GameSettings {
  applyPreset: (preset: GraphicsPreset) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  resetSettings: () => void;
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'high',
  pixelRatio: 1.5,
  shadowQuality: 'high',
  particlesEnabled: true,
  decalsEnabled: true,
  fov: 90,
  sensitivity: 1.0,
  masterVolume: 0.8,
  muted: false,
  crosshairColor: 'cyan',
  crosshairSize: 10,
  showFps: true,
  weaponSkin: 'asiimov',
};

export const PRESET_CONFIGS: Record<
  GraphicsPreset,
  Pick<GameSettings, 'pixelRatio' | 'shadowQuality' | 'particlesEnabled' | 'decalsEnabled'>
> = {
  low: {
    pixelRatio: 0.75,
    shadowQuality: 'off',
    particlesEnabled: false,
    decalsEnabled: false,
  },
  medium: {
    pixelRatio: 1,
    shadowQuality: 'low',
    particlesEnabled: true,
    decalsEnabled: false,
  },
  high: {
    pixelRatio: 1.5,
    shadowQuality: 'high',
    particlesEnabled: true,
    decalsEnabled: true,
  },
  ultra: {
    pixelRatio: 2,
    shadowQuality: 'ultra',
    particlesEnabled: true,
    decalsEnabled: true,
  },
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      applyPreset: (preset) =>
        set({
          graphicsPreset: preset,
          ...PRESET_CONFIGS[preset],
        }),
      updateSettings: (partial) => set((state) => ({ ...state, ...partial })),
      resetSettings: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'strike_protocol_settings_v1',
    }
  )
);
