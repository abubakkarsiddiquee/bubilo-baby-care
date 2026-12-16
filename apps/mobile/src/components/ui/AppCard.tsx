
import {
  View,
  StyleSheet,
  type ViewProps,
} from 'react-native';

import { colors, radius, shadows, spacing } from '@/theme';

type AppCardProps = ViewProps & {
  children: React.ReactNode;
};

export function AppCard({
  children,
  style,
  ...props
}: AppCardProps) {
  return (
    <View
      {...props}
      style={[styles.card, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.small,
  },
});
