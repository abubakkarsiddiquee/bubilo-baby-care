
import { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  Pressable,
  type TextInputProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { AppText } from './AppText';
import { colors, radius, spacing } from '@/theme';

type AuthInputProps = Omit<
  TextInputProps,
  'style' | 'value' | 'onChangeText'
> & {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function AuthInput({
  label,
  value,
  onChangeText,
  error,
  hint,
  secureTextEntry = false,
  editable = true,
  containerStyle,
  inputStyle,
  ...textInputProps
}: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const hasError = Boolean(error);
  const isPassword = secureTextEntry;

  return (
    <View style={[styles.container, containerStyle]}>
      <AppText variant="label" color="text">
        {label}
      </AppText>

      <View
        style={[
          styles.inputWrapper,
          focused && styles.focused,
          hasError && styles.errorBorder,
          !editable && styles.disabled,
        ]}
      >
        <TextInput
          {...textInputProps}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          secureTextEntry={isPassword && !passwordVisible}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, inputStyle]}
        />

        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              passwordVisible ? 'Hide password' : 'Show password'
            }
            onPress={() => setPasswordVisible((current) => !current)}
            hitSlop={10}
            style={styles.visibilityButton}
          >
            <AppText variant="label" color="primary">
              {passwordVisible ? 'Hide' : 'Show'}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <AppText
          variant="caption"
          color="danger"
          accessibilityRole="alert"
        >
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },

  inputWrapper: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
  },

  focused: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },

  errorBorder: {
    borderColor: colors.danger,
  },

  disabled: {
    opacity: 0.55,
  },

  input: {
    flex: 1,
    minHeight: 50,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 14,
  },

  visibilityButton: {
    paddingLeft: spacing.md,
    paddingVertical: spacing.sm,
  },
});
