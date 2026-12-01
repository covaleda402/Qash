import type { ThemeMode } from '../types/models';

export interface ThemeColors {
  mode: ThemeMode;
  background: string;
  backgroundSubtle: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderSoft: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  savings: string;
  savingsSoft: string;
  backdrop: string;
  shadowColor: string;
}

export const lightColors: ThemeColors = {
  mode: 'claro',
  background: '#F4F7FB',
  backgroundSubtle: '#EAF0F7',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EEF3F9',
  border: '#CBD5E1',
  borderSoft: '#E2E8F0',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  primary: '#059669', // Esmeralda vibrante y legible sobre blanco
  primaryDark: '#047857',
  primarySoft: 'rgba(5, 150, 105, 0.12)',

  accent: '#0284C7', // Azul cielo moderno
  accentSoft: 'rgba(2, 132, 199, 0.12)',

  income: '#16A34A',
  incomeSoft: 'rgba(22, 163, 74, 0.12)',
  expense: '#E11D48',
  expenseSoft: 'rgba(225, 29, 72, 0.10)',
  warning: '#D97706',
  warningSoft: 'rgba(217, 119, 6, 0.12)',
  savings: '#7C3AED',
  savingsSoft: 'rgba(124, 58, 237, 0.12)',

  backdrop: 'rgba(15, 23, 42, 0.55)',
  shadowColor: '#0F172A',
};

export const darkColors: ThemeColors = {
  mode: 'oscuro',
  background: '#070D19',
  backgroundSubtle: '#0B1324',
  surface: '#111A2D',
  surfaceElevated: '#16233B',
  surfaceMuted: '#1E2C46',
  border: '#2B3B59',
  borderSoft: 'rgba(148, 163, 184, 0.16)',

  textPrimary: '#F8FAFC',
  textSecondary: '#A8B7CC',
  textMuted: '#7C8EA6',
  textInverse: '#06121A',

  primary: '#10B981',
  primaryDark: '#059669',
  primarySoft: 'rgba(16, 185, 129, 0.16)',

  accent: '#38BDF8',
  accentSoft: 'rgba(56, 189, 248, 0.16)',

  income: '#22C55E',
  incomeSoft: 'rgba(34, 197, 94, 0.16)',
  expense: '#FB7185',
  expenseSoft: 'rgba(251, 113, 133, 0.15)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.15)',
  savings: '#A78BFA',
  savingsSoft: 'rgba(167, 139, 250, 0.16)',

  backdrop: 'rgba(2, 6, 23, 0.80)',
  shadowColor: '#000000',
};

export function getThemeColors(mode: ThemeMode = 'claro'): ThemeColors {
  return mode === 'oscuro' ? darkColors : lightColors;
}

/** Compatibilidad estática por defecto */
export const colors = lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const typography = {
  hero: {
    fontSize: 32,
    fontWeight: '800' as const,
    letterSpacing: -0.6,
  },
  h1: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 18,
    fontWeight: '700' as const,
  },
  h3: {
    fontSize: 15,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
  },
  micro: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
  },
} as const;
