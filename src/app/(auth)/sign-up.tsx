import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Button } from '@/components/ui/Button';
import { Typography, themedStyles } from '@/theme';
import { useAuth } from '@/features/auth';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/features/auth/components/AuthShell';

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp, signInWithOAuth } = useAuth();
  const { t } = useTranslation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | null>(null);

  const validate = (): boolean => {
    if (!fullName.trim()) {
      setErrorMessage(t('auth.errors.nameRequired'));
      return false;
    }
    if (!email.trim()) {
      setErrorMessage(t('auth.errors.emailRequired'));
      return false;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setErrorMessage(t('auth.errors.emailInvalid'));
      return false;
    }
    if (password.length < 8) {
      setErrorMessage(t('auth.errors.passwordShort'));
      return false;
    }
    if (password !== confirmPassword) {
      setErrorMessage(t('auth.errors.passwordMismatch'));
      return false;
    }
    return true;
  };

  const handleSignUp = async () => {
    setErrorMessage(null);
    setInfoMessage(null);

    if (!validate()) return;

    setIsSubmitting(true);
    const { error } = await signUp({
      email,
      password,
      fullName: fullName.trim(),
      username: fullName.trim(),
    });
    setIsSubmitting(false);

    if (error) {
      setErrorMessage(error.message || t('auth.errors.signUpFailed'));
    } else {
      setInfoMessage(t('auth.signUp.created'));
    }
  };

  const handleSocialSignIn = async (provider: 'google') => {
    setErrorMessage(null);
    setSocialLoading(provider);
    const { error } = await signInWithOAuth(provider);
    setSocialLoading(null);

    if (error) {
      setErrorMessage(error.message || t('auth.errors.socialFailed'));
    }
  };

  const navigateToSignIn = () => {
    router.push('/sign-in' as any);
  };

  return (
    <AuthShell photo="kitchen">
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.brand}>{t('auth.appName')}</Text>
            <Text variant="h1" style={styles.title}>{t('auth.signUp.title')}</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>
              {t('auth.signUp.subtitle')}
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

            {infoMessage ? (
              <View style={styles.infoBanner}>
                <Text variant="bodySmall" style={styles.infoBannerText}>
                  {infoMessage}
                </Text>
              </View>
            ) : null}

            <TextField
              label={t('auth.signUp.nameLabel')}
              placeholder={t('auth.signUp.namePlaceholder')}
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              style={styles.inputGroup}
            />

            <TextField
              label={t('auth.emailLabel')}
              placeholder={t("auth.emailPlaceholder")}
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
              label={t('auth.signUp.passwordLabel')}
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

            <TextField
              label={t('auth.signUp.confirmLabel')}
              placeholder="••••••••"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              style={styles.inputGroup}
            />

            <View style={styles.buttonContainer}>
              <Button
                label={t('auth.signUp.submit')}
                onPress={handleSignUp}
                isLoading={isSubmitting}
                disabled={isSubmitting || !!socialLoading}
              />
            </View>

            {/* Social Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text variant="caption" style={styles.dividerText}>{t('auth.signUp.divider')}</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Buttons */}
            <View style={styles.socialButtonsGroup}>
              <Button
                label={t('auth.google')}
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
              {t('auth.signUp.haveAccount')}
            </Text>
            <Pressable
              onPress={navigateToSignIn}
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel={t('auth.signUp.signIn')}
            >
              <Text variant="bodyMedium" style={styles.linkText}>
                {t('auth.signUp.signIn')}
              </Text>
            </Pressable>
          </View>
    </AuthShell>
  );
}

const styles = themedStyles((Colors) => ({
  // Compact, so the whole form fits on the screen without scrolling.
  header: {
    marginBottom: Typography.spacing.md,
  },
  brand: {
    fontFamily: Typography.serif,
    fontSize: 17,
    lineHeight: 22,
    color: Colors.accent,
    marginBottom: 2,
  },
  title: {
    color: Colors.ink,
    fontSize: 28,
    lineHeight: 34,
    marginBottom: 2,
  },
  subtitle: {
    color: Colors.muted,
  },
  // The form sits straight on the page; the page is the card.
  formCard: {},
  inputGroup: {
    marginBottom: 0,
  },
  buttonContainer: {
    marginTop: Typography.spacing.xs,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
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
  },
  socialButtonsGroup: {
    gap: Typography.spacing.sm,
  },
  socialButton: {
    minHeight: 48,
  },
  errorBanner: {
    backgroundColor: Colors.errorSoft,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  errorBannerText: {
    color: Colors.error,
  },
  infoBanner: {
    backgroundColor: Colors.successSoft,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  infoBannerText: {
    color: Colors.success,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Typography.spacing.sm,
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
}));
