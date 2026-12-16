
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';

import { useAuth } from '@/providers/auth-provider';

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
    if (!name.trim() || !email.trim() || !password) {
      setError('Please complete all fields.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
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
        <ActivityIndicator size="large" color="#315C45" />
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
    signin: 'Your family’s baby care journey continues here.',
    signup: 'Start keeping every little detail of your baby’s care organized.',
    verify: `Enter the 6-digit code sent to ${email}.`,
    forgot: 'Enter your email address to receive a password reset code.',
    reset: 'Enter the reset code and choose a new password.',
  };

  function field(
    placeholder: string,
    value: string,
    onChangeText: (value: string) => void,
    options?: {
      secure?: boolean;
      keyboard?: 'default' | 'email-address' | 'number-pad';
      autoCapitalize?: 'none' | 'words';
    },
  ) {
    return (
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#9AA69C"
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={options?.secure}
        keyboardType={options?.keyboard ?? 'default'}
        autoCapitalize={options?.autoCapitalize ?? 'none'}
        autoCorrect={false}
        editable={!busy}
      />
    );
  }

  function actionButton(
    label: string,
    onPress: () => void,
    secondary = false,
  ) {
    return (
      <Pressable
        onPress={onPress}
        disabled={busy}
        style={({ pressed }) => [
          secondary ? styles.secondaryButton : styles.primaryButton,
          pressed && styles.pressed,
          busy && styles.disabled,
        ]}
      >
        {busy && !secondary ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text
            style={
              secondary
                ? styles.secondaryButtonText
                : styles.primaryButtonText
            }
          >
            {label}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topSection}>
            <View style={styles.logoMark}>
              <Text style={styles.logoLetter}>b.</Text>
            </View>
            <Text style={styles.brand}>bubilo</Text>
            <Text style={styles.tagline}>
              Every little moment matters.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.eyebrow}>YOUR FAMILY, ONE PLACE</Text>
            <Text style={styles.heading}>{heading[screen]}</Text>
            <Text style={styles.description}>
              {description[screen]}
            </Text>

            {screen === 'signin' || screen === 'signup' ? (
              <View style={styles.tabs}>
                <Pressable
                  onPress={() => changeScreen('signin')}
                  style={[
                    styles.tab,
                    screen === 'signin' && styles.activeTab,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      screen === 'signin' && styles.activeTabText,
                    ]}
                  >
                    Sign In
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => changeScreen('signup')}
                  style={[
                    styles.tab,
                    isSignUp && styles.activeTab,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      isSignUp && styles.activeTabText,
                    ]}
                  >
                    Sign Up
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.form}>
              {screen === 'signup' ? (
                field('Full name', name, setName, {
                  autoCapitalize: 'words',
                })
              ) : null}

              {screen !== 'reset' ? (
                field('Email address', email, setEmail, {
                  keyboard: 'email-address',
                })
              ) : null}

              {screen === 'signin' || screen === 'signup' ? (
                field('Password', password, setPassword, {
                  secure: true,
                })
              ) : null}

              {screen === 'verify' || screen === 'reset' ? (
                field('6-digit verification code', otp, (value) =>
                  setOtp(value.replace(/\D/g, '').slice(0, 6)),
                  { keyboard: 'number-pad' },
                )
              ) : null}

              {screen === 'reset' ? (
                <>
                  {field('New password', newPassword, setNewPassword, {
                    secure: true,
                  })}
                  {field(
                    'Confirm new password',
                    confirmPassword,
                    setConfirmPassword,
                    { secure: true },
                  )}
                </>
              ) : null}

              {screen === 'signin'
                ? actionButton('Sign In', () => void handleSignIn())
                : null}

              {screen === 'signup'
                ? actionButton('Create Account', () => void handleSignUp())
                : null}

              {screen === 'verify'
                ? actionButton('Verify Email', () => void handleVerify())
                : null}

              {screen === 'forgot'
                ? actionButton(
                    'Send Reset Code',
                    () => void handleForgotPassword(),
                  )
                : null}

              {screen === 'reset'
                ? actionButton(
                    'Reset Password',
                    () => void handleResetPassword(),
                  )
                : null}
            </View>

            {screen === 'signin' ? (
              <Pressable
                onPress={() => changeScreen('forgot')}
                style={styles.textAction}
              >
                <Text style={styles.linkText}>Forgot password?</Text>
              </Pressable>
            ) : null}

            {screen === 'verify' ? (
              <Pressable
                onPress={() => void handleResend()}
                disabled={busy}
                style={styles.textAction}
              >
                <Text style={styles.linkText}>Resend verification code</Text>
              </Pressable>
            ) : null}

            {screen === 'verify' || screen === 'reset' ? (
              <Pressable
                onPress={() => changeScreen('signin')}
                style={styles.textAction}
              >
                <Text style={styles.mutedLink}>Back to Sign In</Text>
              </Pressable>
            ) : null}

            {screen === 'forgot' ? (
              <Pressable
                onPress={() => changeScreen('signin')}
                style={styles.textAction}
              >
                <Text style={styles.mutedLink}>Back to Sign In</Text>
              </Pressable>
            ) : null}

            {screen === 'reset' ? (
              <Pressable
                onPress={() => void handleForgotPassword()}
                disabled={busy}
                style={styles.textAction}
              >
                <Text style={styles.linkText}>Request another code</Text>
              </Pressable>
            ) : null}

            {notice ? (
              <Text style={styles.notice}>{notice}</Text>
            ) : null}

            {error ? (
              <Text style={styles.error}>{error}</Text>
            ) : null}

            {(screen === 'signin' || screen === 'signup') ? (
              <>
                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  onPress={() => void handleGoogleSignIn()}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.googleButton,
                    pressed && styles.pressed,
                    busy && styles.disabled,
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color="#315C45" />
                  ) : (
                    <>
                      <Text style={styles.googleLetter}>G</Text>
                      <Text style={styles.googleButtonText}>
                        {isSignUp
                          ? 'Sign up with Google'
                          : 'Continue with Google'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : null}
          </View>

          <View style={styles.bottomSection}>
            <Text style={styles.bottomText}>
              Made for the little things that matter.
            </Text>
            <Text style={styles.versionText}>
              BUBILO FAMILY CARE
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: '#F2F5F0',
    paddingHorizontal: 22,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F2F5F0',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 12,
  },
  topSection: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 24,
  },
  logoMark: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#315C45',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  logoLetter: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
  },
  brand: {
    fontSize: 27,
    fontWeight: '800',
    color: '#203D2D',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 13,
    color: '#7A8A7D',
    marginTop: 5,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#203D2D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 3,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#66846D',
    marginBottom: 11,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: '#203D2D',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: '#849087',
    marginTop: 9,
    marginBottom: 22,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#F2F5F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 22,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 9,
  },
  activeTab: {
    backgroundColor: '#FFFFFF',
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#879187',
  },
  activeTabText: {
    color: '#315C45',
    fontWeight: '700',
  },
  form: {
    gap: 12,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#E4EAE2',
    borderRadius: 12,
    paddingHorizontal: 15,
    color: '#293C30',
    fontSize: 14,
    backgroundColor: '#FFFFFF',
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: '#315C45',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE5DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#315C45',
    fontWeight: '700',
  },
  textAction: {
    alignItems: 'center',
    paddingTop: 16,
  },
  linkText: {
    color: '#315C45',
    fontSize: 13,
    fontWeight: '700',
  },
  mutedLink: {
    color: '#7D8D80',
    fontSize: 13,
    fontWeight: '600',
  },
  notice: {
    color: '#315C45',
    backgroundColor: '#EFF6EF',
    borderRadius: 10,
    padding: 11,
    marginTop: 14,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  error: {
    color: '#DC2626',
    marginTop: 14,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 25,
    marginBottom: 17,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EDF0EB',
  },
  dividerText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#A0AAA0',
  },
  googleButton: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#D7E0D6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleLetter: {
    fontSize: 19,
    fontWeight: '800',
    color: '#4285F4',
  },
  googleButtonText: {
    color: '#315C45',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.55 },
  bottomSection: {
    alignItems: 'center',
    paddingVertical: 22,
    gap: 7,
  },
  bottomText: {
    fontSize: 12,
    color: '#7D8D80',
  },
  versionText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#A2ADA3',
  },
});
