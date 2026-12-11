
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';

import { useAuth } from '@/providers/auth-provider';

type AuthMode = 'signin' | 'signup';

export default function LoginScreen() {
  const { user, isLoading, signIn } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleSignIn() {
    try {
      setError('');
      setIsSigningIn(true);
      await signIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#315C45" />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/" />;
  }

  const isSignUp = mode === 'signup';

  return (
    <SafeAreaView style={styles.container}>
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
        <View style={styles.headingSection}>
          <Text style={styles.eyebrow}>
            YOUR FAMILY, ONE PLACE
          </Text>

          <Text style={styles.heading}>
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </Text>

          <Text style={styles.description}>
            {isSignUp
              ? 'Start keeping every little detail of your baby’s care organized.'
              : 'Your family’s baby care journey continues here.'}
          </Text>
        </View>

        <View style={styles.tabs}>
          <Pressable
            onPress={() => {
              setMode('signin');
              setError('');
            }}
            style={[
              styles.tab,
              !isSignUp && styles.activeTab,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                !isSignUp && styles.activeTabText,
              ]}
            >
              Sign In
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setMode('signup');
              setError('');
            }}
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

        <View style={styles.formSection}>
          <Text style={styles.formTitle}>
            {isSignUp
              ? 'Get started with Google'
              : 'Sign in to your account'}
          </Text>

          <Text style={styles.formDescription}>
            {isSignUp
              ? 'Create your Bubilo account securely using Google.'
              : 'Continue securely with your Google account.'}
          </Text>

          <Pressable
            onPress={() => void handleGoogleSignIn()}
            disabled={isSigningIn}
            style={({ pressed }) => [
              styles.googleButton,
              pressed && styles.pressedButton,
              isSigningIn && styles.disabledButton,
            ]}
          >
            {isSigningIn ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <View style={styles.googleIcon}>
                  <Text style={styles.googleLetter}>G</Text>
                </View>

                <Text style={styles.googleButtonText}>
                  {isSignUp
                    ? 'Sign up with Google'
                    : 'Continue with Google'}
                </Text>
              </>
            )}
          </Pressable>

          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : null}

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>SECURE ACCESS</Text>
            <View style={styles.dividerLine} />
          </View>

          <Text style={styles.securityText}>
            Your Google account is used to securely identify
            you. Your existing account and baby profiles
            remain linked to the same account.
          </Text>
        </View>
      </View>

      <View style={styles.bottomSection}>
        <Text style={styles.bottomText}>
          Made for the little things that matter.
        </Text>
        <Text style={styles.versionText}>
          BUBILO FAMILY CARE
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  topSection: {
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 26,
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
  headingSection: {
    marginBottom: 25,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#66846D',
    marginBottom: 11,
  },
  heading: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: '#203D2D',
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: '#849087',
    marginTop: 9,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#F2F5F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 27,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 9,
  },
  activeTab: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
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
  formSection: {
    width: '100%',
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#293C30',
  },
  formDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: '#8A958C',
    marginTop: 7,
    marginBottom: 22,
  },
  googleButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: '#315C45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 12,
  },
  pressedButton: {
    opacity: 0.85,
  },
  disabledButton: {
    opacity: 0.6,
  },
  googleIcon: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLetter: {
    fontSize: 17,
    fontWeight: '800',
    color: '#4285F4',
  },
  googleButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  error: {
    fontSize: 12,
    color: '#DC2626',
    marginTop: 12,
    textAlign: 'center',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 28,
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EDF0EB',
  },
  dividerText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: '#A0AAA0',
  },
  securityText: {
    fontSize: 11,
    lineHeight: 18,
    color: '#929D93',
    textAlign: 'center',
  },
  bottomSection: {
    alignItems: 'center',
    paddingVertical: 23,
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
