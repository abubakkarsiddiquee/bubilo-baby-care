
import { palette } from './palette';

export const colors = {
  primary: palette.navy,
  primaryLight: palette.navyLight,

  accent: palette.turquoise,
  accentDark: palette.turquoiseDark,

  background: palette.background,
  surface: palette.white,

  text: palette.text,
  textSecondary: palette.muted,

  border: palette.border,

  surfaceSecondary: palette.paleBlue,
  accentSurface: palette.paleTurquoise,

  button: palette.skyBlue,
  buttonPressed: palette.skyBlueDark,

  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,

  white: palette.white,
} as const;

export type ThemeColors = typeof colors;
