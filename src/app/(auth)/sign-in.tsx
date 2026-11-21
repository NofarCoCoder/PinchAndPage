import React, { useState } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { useAuth } from '@/features/auth';

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, signInWithOAuth } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | null>(null);

  const validate = (): boolean => {
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return false;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setErrorMessage('Please enter a valid email address.');
      return false;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return false;
    }
    return true;
  };

  const handleSignIn = async () => {
    setErrorMessage(null);
    if (!validate()) return;

    setIsSubmitting(true);
    const { error } = await signIn({ email, password });
    setIsSubmitting(false);

    if (error) {
      setErrorMessage(error.message || 'Unable to sign in. Please verify your credentials.');
    }
  };

  const handleSocialSignIn = async (provider: 'google') => {
    setErrorMessage(null);
    setSocialLoading(provider);
    const { error } = await signInWithOAuth(provider);
    setSocialLoading(null);

    if (error) {
      setErrorMessage(error.message || `Unable to authenticate with ${provider}.`);
    }
  };

  const navigateToSignUp = () => {
    router.push('/sign-up' as any);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text variant="caption" style={styles.kicker}>THE KITCHEN ARCHIVE</Text>
            <Text variant="h1" style={styles.title}>Pinch & Page</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              Welcome back to your recipe collection.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            {errorMessage ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text variant="bodySmall" style={styles.errorBannerText}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Email Address"
              placeholder="librarian@archive.org"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.inputGroup}
            />

            <TextField
              label="Password"
              placeholder="••••••••"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              style={styles.inputGroup}
            />

            <View style={styles.buttonContainer}>
              <Button
                label="Sign In"
                onPress={handleSignIn}
                isLoading={isSubmitting}
                disabled={isSubmitting || !!socialLoading}
              />
            </View>

            {/* Social Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text variant="caption" style={styles.dividerText}>OR SIGN IN WITH</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Buttons */}
            <View style={styles.socialButtonsGroup}>
              <Button
                label="Continue with Google"
                variant="outline"
                onPress={() => handleSocialSignIn('google')}
                isLoading={socialLoading === 'google'}
                disabled={isSubmitting || !!socialLoading}
                style={styles.socialButton}
              />
            </View>
          </View>

          {/* Footer Navigation */}
          <View style={styles.footer}>
            <Text variant="bodySmall" style={styles.footerPrompt}>
              New to the archive?
            </Text>
            <Pressable
              onPress={navigateToSignUp}
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel="Create an account"
            >
              <Text variant="bodyMedium" style={styles.linkText}>
                Create an Account
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.xl,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 2,
    fontWeight: '700',
    marginBottom: Typography.spacing.xs,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
    marginBottom: Typography.spacing.xs,
  },
  subtitle: {
    color: Colors.muted,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: Colors.paper,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Typography.spacing.lg,
    shadowColor: Colors.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  inputGroup: {
    marginBottom: Typography.spacing.md,
  },
  buttonContainer: {
    marginTop: Typography.spacing.sm,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Typography.spacing.lg,
    gap: Typography.spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.muted,
    fontWeight: '600',
    letterSpacing: 1,
  },
  socialButtonsGroup: {
    gap: Typography.spacing.sm,
  },
  socialButton: {
    minHeight: 48,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  errorBannerText: {
    color: Colors.error,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Typography.spacing.xl,
    gap: Typography.spacing.xs,
  },
  footerPrompt: {
    color: Colors.muted,
  },
  linkButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  linkText: {
    color: Colors.accent,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
