
import {
  Text,
  StyleSheet,
  type TextProps,
} from 'react-native';

import { colors, typography } from '@/theme';
import type { ThemeColors } from '@/theme';

type TextVariant =
  | 'heading'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'caption'
  | 'label';

type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: keyof ThemeColors;
  tabularNums?: boolean;
  children: React.ReactNode;
};

const variantStyles = {
  heading: {
    fontSize: typography.sizes['3xl'],
    fontWeight: typography.weights.bold,
  },
  title: {
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.bold,
  },
  subtitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
  },
  body: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.regular,
  },
  caption: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.regular,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
  },
} as const;

export function AppText({
  variant = 'body',
  color = 'text',
  tabularNums = false,
  style,
  children,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        styles.base,
        variantStyles[variant],
        { color: colors[color] },
        tabularNums && styles.tabularNums,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
