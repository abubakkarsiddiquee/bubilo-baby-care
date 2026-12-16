
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
} from 'react-native';

import { AppText } from './AppText';

import {
  colors,
  radius,
  spacing,
} from '@/theme';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';

type AppButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
};

export function AppButton({
  title,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...props}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        typeof style === 'function'
        ? style({ pressed, hovered: false })
        : style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'outline' || variant === 'ghost'
            ? colors.primary
            : colors.white}
        />
      ) : (
        <AppText
          variant="label"
          color={
            variant === 'outline' || variant === 'ghost'
              ? 'primary'
              : 'white'
          }
        >
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  primary: {
    backgroundColor: colors.button,
  },

  secondary: {
    backgroundColor: colors.accent,
  },

  outline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },

  ghost: {
    backgroundColor: 'transparent',
  },

  pressed: {
    opacity: 1,
    backgroundColor: colors.buttonPressed,
  },

  disabled: {
    opacity: 0.5,
  },
});