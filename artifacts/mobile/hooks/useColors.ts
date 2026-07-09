import { useThemeContext } from '@/context/ThemeContext';
import colors from '@/constants/colors';

/**
 * Returns design tokens for the current effective color scheme.
 * Reads from ThemeContext so the user's manual preference is respected.
 */
export function useColors() {
  const { effective } = useThemeContext();
  const palette = effective === 'light' ? colors.light : colors.dark;
  return { ...palette, radius: colors.radius };
}
