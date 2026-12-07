// Central theme. The active palette is applied before any StyleSheet is created;
// switching themes mutates THEME and callers rebuild their styles.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEME_STORAGE_KEY = '@kat_tracker_theme_v1';

export const withAlpha = (hex, alpha) => {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const makePalette = (accent, accentAlt, bannerBg) => ({
  accent,
  accentAlt,
  accentMuted: withAlpha(accent, 0.14),
  bannerBg,
});

// All accents keep white text readable on top of them.
export const THEMES = {
  ember: { name: 'Ember', colors: makePalette('#F2552C', '#F5A524', '#2A140D') },
  crimson: { name: 'Crimson', colors: makePalette('#E5484D', '#F5A524', '#2A1213') },
  cobalt: { name: 'Cobalt', colors: makePalette('#3E7BFA', '#5EC8F2', '#101A2E') },
  forest: { name: 'Forest', colors: makePalette('#2F9E6B', '#B5D334', '#0F2219') },
};

// Old stored theme keys -> new ones
const LEGACY_KEYS = { violet: 'ember', emerald: 'forest', gold: 'ember' };
const resolveKey = (key) => (THEMES[key] ? key : (LEGACY_KEYS[key] || null));

export const THEME = {
  background: '#0C0C0D',
  surface: '#151517',
  surfaceLight: '#1C1C1F',
  surfaceRaised: '#26262A',
  text: '#F2F2F0',
  textMuted: '#8A8A90',
  border: '#232327',
  success: '#3DD68C',
  successMuted: 'rgba(61, 214, 140, 0.14)',
  warning: '#F5A524',
  danger: '#E5484D',
  ...THEMES.ember.colors,
};

let activeKey = 'ember';
try {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    const stored = resolveKey(localStorage.getItem(THEME_STORAGE_KEY));
    if (stored) activeKey = stored;
  }
} catch (e) { /* ignore */ }
Object.assign(THEME, THEMES[activeKey].colors);

export const getActiveThemeKey = () => activeKey;

// Switch palette instantly (no reload). Callers must rebuild their styles afterwards.
export const applyTheme = (key) => {
  const resolved = resolveKey(key);
  if (!resolved) return false;
  activeKey = resolved;
  Object.assign(THEME, THEMES[resolved].colors);
  try { AsyncStorage.setItem(THEME_STORAGE_KEY, resolved); } catch (e) { /* ignore */ }
  return true;
};
