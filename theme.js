import { Platform } from 'react-native';

export const withAlpha = (hex, alpha) => {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const FONT_DISPLAY = Platform.select({
  web: '"Space Grotesk", "Inter", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  default: undefined,
});

export const FONT_MONO = Platform.select({
  web: '"JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
  default: 'monospace',
});

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'],
};

const makePalette = (accent, accentAlt, bannerBg) => ({
  accent,
  accentAlt,
  accentMuted: withAlpha(accent, 0.14),
  bannerBg,
});

export const THEMES = {
  ember: { name: 'Ember', colors: makePalette('#E85D2A', '#F59E0B', '#1E1410') },
  crimson: { name: 'Crimson', colors: makePalette('#E14B56', '#F59E0B', '#211216') },
  cobalt: { name: 'Cobalt', colors: makePalette('#3B82F6', '#38BDF8', '#0F192B') },
  forest: { name: 'Forest', colors: makePalette('#10B981', '#A3E635', '#0D1F19') },
};

const LEGACY_KEYS = { violet: 'ember', emerald: 'forest', gold: 'ember' };

let activeThemeKey = 'ember';

export const THEME = {
  background: '#0A0D12',
  surface: '#11161F',
  surfaceLight: '#171E2B',
  surfaceRaised: '#1E2736',
  text: '#F3F5F8',
  textMuted: '#8B95A7',
  border: '#222B3A',
  borderStrong: '#2E3A4E',
  success: '#34D399',
  successMuted: 'rgba(52, 211, 153, 0.14)',
  warning: '#F5A524',
  danger: '#F05252',
  ...THEMES.ember.colors,
};

export const applyTheme = (key) => {
  const mapped = LEGACY_KEYS[key] || key;
  const resolved = THEMES[mapped] ? mapped : 'ember';
  activeThemeKey = resolved;
  Object.assign(THEME, THEMES[resolved].colors);
  return resolved;
};

export const getActiveThemeKey = () => activeThemeKey;
