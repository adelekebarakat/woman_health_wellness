import { colors } from './colors';

export const theme = {
  colors,
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  text: {
    title: { fontSize: 28, fontWeight: '700' as const, color: colors.text },
    section: { fontSize: 18, fontWeight: '600' as const, color: colors.text },
    body: { fontSize: 16, color: colors.text },
    muted: { fontSize: 14, color: colors.textMuted },
    small: { fontSize: 12, color: colors.textMuted },
  },
};

export type Theme = typeof theme;
