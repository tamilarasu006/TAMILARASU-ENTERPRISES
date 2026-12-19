/**
 * TAMILARASU ENTERPRISES — Mobile Brand Design Tokens
 * Aligned with the web application's Navy, Emerald, White, Soft Background & Gold identity.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Brand = {
  navy: '#102A43',
  navyDark: '#0B1F33',
  navyLight: '#1D3D5C',
  emerald: '#16865D',
  emeraldDark: '#116D4B',
  emeraldSoft: '#E6F4EE',
  white: '#FFFFFF',
  background: '#F2F6F3',
  gold: '#D4A64A',
  goldSoft: '#FBF4E4',
  text: '#263238',
  textMuted: '#52606D',
  border: '#D9E2DC',
} as const;

export const Colors = {
  light: {
    text: Brand.text,
    textMuted: Brand.textMuted,
    background: Brand.background,
    backgroundElement: Brand.white,
    backgroundSelected: Brand.emeraldSoft,
    textSecondary: Brand.textMuted,
    primary: Brand.navy,
    primaryLight: Brand.emeraldSoft,
    secondary: Brand.emerald,
    accent: Brand.gold,
    border: Brand.border,
    error: '#DC2626',
  },
  dark: {
    text: '#F8FAFC',
    textMuted: '#94A3B8',
    background: '#0B1F33',
    backgroundElement: '#102A43',
    backgroundSelected: '#1D3D5C',
    textSecondary: '#CBD5E1',
    primary: Brand.navyLight,
    primaryLight: '#1D3D5C',
    secondary: Brand.emerald,
    accent: Brand.gold,
    border: '#1D3D5C',
    error: '#EF4444',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
