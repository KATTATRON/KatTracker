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
  web: '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  default: undefined,
});

export const FONT_BODY = Platform.select({
  web: '"Inter", "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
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
  ember: { name: 'Ember', colors: makePalette('#FF5C00', '#FF8A3D', '#1B110A') },
  crimson: { name: 'Crimson', colors: makePalette('#E14B56', '#F59E0B', '#211216') },
  cobalt: { name: 'Cobalt', colors: makePalette('#3B82F6', '#38BDF8', '#0F192B') },
  forest: { name: 'Forest', colors: makePalette('#10B981', '#A3E635', '#0D1F19') },
};

const LEGACY_KEYS = { violet: 'ember', emerald: 'forest', gold: 'ember' };

let activeThemeKey = 'ember';

export const THEME = {
  background: '#090A0F',
  surface: '#13161F',
  surfaceLight: '#1C202B',
  surfaceRaised: '#242938',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  border: 'rgba(255, 255, 255, 0.06)',
  borderStrong: 'rgba(255, 255, 255, 0.12)',
  success: '#10B981',
  successMuted: 'rgba(16, 185, 129, 0.12)',
  warning: '#F59E0B',
  danger: '#EF4444',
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
