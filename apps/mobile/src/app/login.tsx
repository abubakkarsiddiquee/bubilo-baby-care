
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';

import { useAuth } from '@/providers/auth-provider';
import { AuthInput } from '@/components/ui/AuthInput';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { colors, radius, spacing, typography } from '@/theme';

type Screen = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset';

export default function LoginScreen() {
  const {
    user,
    isLoading,
    signIn,
    signInWithEmail,
    registerWithEmail,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
  } = useAuth();

  const [screen, setScreen] = useState<Screen>('signin');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');

  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function changeScreen(next: Screen) {
    setScreen(next);
    setError('');
    setNotice('');
    setOtp('');
    setSignupConfirmPassword('');
  }

  function showError(err: unknown) {
    setError(
      err instanceof Error
        ? err.message
        : 'Something went wrong. Please try again.',
    );
  }

  async function runAction(action: () => Promise<void>) {
    try {
      setBusy(true);
      setError('');
      setNotice('');
      await action();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    await runAction(() =>
      signInWithEmail(email.trim().toLowerCase(), password),
    );
  }

  async function handleSignUp() {
    if (!name.trim() || !email.trim() || !password || !signupConfirmPassword) {
      setError('Please complete all fields.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (password !== signupConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    await runAction(async () => {
      await registerWithEmail(
        name.trim(),
        email.trim().toLowerCase(),
        password,
      );

      changeScreen('verify');
      setNotice('A verification code has been sent to your email.');
    });
  }

  async function handleVerify() {
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    await runAction(async () => {
      await verifyEmail(email.trim().toLowerCase(), otp);
      setOtp('');
    });
  }

  async function handleResend() {
    await runAction(async () => {
      await resendVerification(email.trim().toLowerCase());
      setNotice('A new verification code has been requested.');
    });
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }

    await runAction(async () => {
      await forgotPassword(email.trim().toLowerCase());
      setScreen('reset');
      setNotice(
        'If an eligible account exists, a password reset code has been sent.',
      );
    });
  }

  async function handleResetPassword() {
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit reset code.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    await runAction(async () => {
      await resetPassword(
        email.trim().toLowerCase(),
        otp,
        newPassword,
      );

      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtp('');
      setScreen('signin');
      setNotice('Password reset successfully. Please sign in.');
    });
  }

  async function handleGoogleSignIn() {
    await runAction(signIn);
  }

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  const isSignUp = screen === 'signup';

  const heading: Record<Screen, string> = {
    signin: 'Welcome back',
    signup: 'Create your account',
    verify: 'Verify your email',
    forgot: 'Forgot password?',
    reset: 'Create a new password',
  };

  const description: Record<Screen, string> = {
    signin: "Your family's baby care journey continues here.",
    signup: "Start keeping every little detail of your baby's care organized.",
    verify: `Enter the 6-digit code sent to ${email}.`,
    forgot: 'Enter your email address to receive a password reset code.',
    reset: 'Enter the reset code and choose a new password.',
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topSection}>
            <View style={styles.logoMark}>
              <AppText variant="heading" color="white" style={styles.logoLetter}>
                b.
              </AppText>
            </View>

            <AppText variant="heading" color="primary" style={styles.brand}>
              bubilo
            </AppText>

            <AppText variant="caption" color="textSecondary">
              Every little moment matters.
            </AppText>
          </View>

          <View style={styles.card}>
            <AppText variant="caption" color="accentDark" style={styles.eyebrow}>
              YOUR FAMILY, ONE PLACE
            </AppText>

            <AppText variant="heading" color="primary" style={styles.heading}>
              {heading[screen]}
            </AppText>

            <AppText variant="body" color="textSecondary" style={styles.description}>
              {description[screen]}
            </AppText>

            {(screen === 'signin' || screen === 'signup') && (
              <View style={styles.tabs}>
                <Pressable
                  onPress={() => changeScreen('signin')}
                  disabled={busy}
                  style={[
                    styles.tab,
                    screen === 'signin' && styles.activeTab,
                  ]}
                >
                  <AppText
                    variant="label"
                    color={screen === 'signin' ? 'primary' : 'textSecondary'}
                  >
                    Sign In
                  </AppText>
                </Pressable>

                <Pressable
                  onPress={() => changeScreen('signup')}
                  disabled={busy}
                  style={[
                    styles.tab,
                    isSignUp && styles.activeTab,
                  ]}
                >
                  <AppText
                    variant="label"
                    color={isSignUp ? 'primary' : 'textSecondary'}
                  >
                    Sign Up
                  </AppText>
                </Pressable>
              </View>
            )}

            <View style={styles.form}>
              {screen === 'signup' && (
                <AuthInput
                  label="Full name"
                  placeholder="Enter your full name"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  autoComplete="name"
                  editable={!busy}
                />
              )}

              {screen !== 'reset' && (
                <AuthInput
                  label="Email address"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  editable={!busy}
                />
              )}

              {(screen === 'signin' || screen === 'signup') && (
                <AuthInput
                  label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete={screen === 'signup' ? 'new-password' : 'current-password'}
                  textContentType={screen === 'signup' ? 'newPassword' : 'password'}
                  editable={!busy}
                />
              )}

              {screen === 'signup' && (
                <AuthInput
                  label="Confirm password"
                  placeholder="Enter your password again"
                  value={signupConfirmPassword}
                  onChangeText={setSignupConfirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                  editable={!busy}
                />
              )}

              {(screen === 'verify' || screen === 'reset') && (
                <AuthInput
                  label={screen === 'verify' ? 'Verification code' : 'Reset code'}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChangeText={(value) =>
                    setOtp(value.replace(/\D/g, '').slice(0, 6))
                  }
                  keyboardType="number-pad"
                  maxLength={6}
                  editable={!busy}
                />
              )}

              {screen === 'reset' && (
                <>
                  <AuthInput
                    label="New password"
                    placeholder="Enter your new password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!busy}
                  />

                  <AuthInput
                    label="Confirm new password"
                    placeholder="Enter your new password again"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!busy}
                  />
                </>
              )}

              {screen === 'signin' && (
                <AppButton
                  title="Sign In"
                  onPress={() => void handleSignIn()}
                  loading={busy}
                  style={styles.mainButton}
                />
              )}

              {screen === 'signup' && (
                <AppButton
                  title="Create Account"
                  onPress={() => void handleSignUp()}
                  loading={busy}
                  style={styles.mainButton}
                />
              )}

              {screen === 'verify' && (
                <AppButton
                  title="Verify Email"
                  onPress={() => void handleVerify()}
                  loading={busy}
                  style={styles.mainButton}
                />
              )}

              {screen === 'forgot' && (
                <AppButton
                  title="Send Reset Code"
                  onPress={() => void handleForgotPassword()}
                  loading={busy}
                  style={styles.mainButton}
                />
              )}

              {screen === 'reset' && (
                <AppButton
                  title="Reset Password"
                  onPress={() => void handleResetPassword()}
                  loading={busy}
                  style={styles.mainButton}
                />
              )}
            </View>

            {screen === 'signin' && (
              <Pressable
                onPress={() => changeScreen('forgot')}
                style={styles.textAction}
                disabled={busy}
              >
                <AppText variant="label" color="primary">
                  Forgot password?
                </AppText>
              </Pressable>
            )}

            {screen === 'verify' && (
              <Pressable
                onPress={() => void handleResend()}
                disabled={busy}
                style={styles.textAction}
              >
                <AppText variant="label" color="primary">
                  Resend verification code
                </AppText>
              </Pressable>
            )}

            {(screen === 'verify' || screen === 'reset' || screen === 'forgot') && (
              <Pressable
                onPress={() => changeScreen('signin')}
                style={styles.textAction}
                disabled={busy}
              >
                <AppText variant="label" color="textSecondary">
                  Back to Sign In
                </AppText>
              </Pressable>
            )}

            {screen === 'reset' && (
              <Pressable
                onPress={() => void handleForgotPassword()}
                disabled={busy}
                style={styles.textAction}
              >
                <AppText variant="label" color="primary">
                  Request another code
                </AppText>
              </Pressable>
            )}

            {notice ? (
              <View style={styles.noticeBox}>
                <AppText
                  variant="caption"
                  color="success"
                  style={styles.messageText}
                >
                  {notice}
                </AppText>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <AppText
                  variant="caption"
                  color="danger"
                  style={styles.messageText}
                  accessibilityRole="alert"
                >
                  {error}
                </AppText>
              </View>
            ) : null}

            {(screen === 'signin' || screen === 'signup') && (
              <>
                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <AppText variant="caption" color="textSecondary" style={styles.dividerText}>
                    OR CONTINUE WITH
                  </AppText>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  onPress={() => void handleGoogleSignIn()}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isSignUp ? 'Sign up with Google' : 'Continue with Google'
                  }
                  style={({ pressed }) => [
                    styles.googleButton,
                    pressed && !busy && styles.googleButtonPressed,
                    busy && styles.disabled,
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <>
                      <AppText variant="title" color="primary" style={styles.googleLetter}>
                        G
                      </AppText>

                      <AppText variant="label" color="primary">
                        {isSignUp
                          ? 'Sign up with Google'
                          : 'Continue with Google'}
                      </AppText>
                    </>
                  )}
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.bottomSection}>
            <AppText variant="caption" color="textSecondary">
              Made for the little things that matter.
            </AppText>

            <AppText variant="caption" color="textSecondary" style={styles.versionText}>
              BUBILO FAMILY CARE
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
  },

  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: spacing.md,
  },

  topSection: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing['2xl'],
    gap: spacing.xs,
  },

  logoMark: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },

  logoLetter: {
    fontSize: 30,
    fontWeight: '800',
  },

  brand: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -1,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius['2xl'],
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 3,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: spacing.sm,
  },

  heading: {
    fontSize: typography.sizes['3xl'],
    letterSpacing: -0.8,
  },

  description: {
    lineHeight: 21,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },

  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.xs,
    marginBottom: spacing.xl,
  },

  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
  },

  activeTab: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  form: {
    gap: spacing.lg,
  },

  mainButton: {
    marginTop: spacing.xs,
  },

  textAction: {
    alignItems: 'center',
    paddingTop: spacing.lg,
  },

  noticeBox: {
    backgroundColor: colors.accentSurface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },

  errorBox: {
    backgroundColor: '#FDF0F1',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },

  messageText: {
    lineHeight: 18,
    textAlign: 'center',
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing['2xl'],
    marginBottom: spacing.lg,
  },

  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },

  dividerText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },

  googleButton: {
    minHeight: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },

  googleButtonPressed: {
    backgroundColor: colors.surfaceSecondary,
  },

  googleLetter: {
    fontWeight: '800',
  },

  disabled: {
    opacity: 0.55,
  },

  bottomSection: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
    gap: spacing.sm,
  },

  versionText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});
