import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Button } from '@/components/ui/Button';
import { EMAIL_NOT_CONFIRMED, useAuth } from '@/features/auth';
import { ConfirmEmailNotice } from '@/features/auth/components/ConfirmEmailNotice';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/features/auth/components/AuthShell';

import { styles } from '@/styles/screens/(auth)/sign-in.styles';
export default function SignInScreen() {
  const router = useRouter();
  const { signIn, signInWithOAuth } = useAuth();
  const { t } = useTranslation();

  // Set after registering: the address the confirmation email went to.
  const { confirm } = useLocalSearchParams<{ confirm?: string }>();
  const [email, setEmail] = useState(confirm ?? '');
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(confirm ?? null);
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | null>(null);

  const validate = (): boolean => {
    if (!email.trim()) {
      setErrorMessage(t('auth.errors.emailRequired'));
      return false;
    }
    if (!email.includes('@') || !email.includes('.')) {
      setErrorMessage(t('auth.errors.emailInvalid'));
      return false;
    }
    if (!password) {
      setErrorMessage(t('auth.errors.passwordRequired'));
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

    if (error?.name === EMAIL_NOT_CONFIRMED) {
      setUnconfirmedEmail(email.trim());
    } else if (error) {
      setErrorMessage(error.message || t('auth.errors.signInFailed'));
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

  const navigateToSignUp = () => {
    router.push('/sign-up' as any);
  };

  return (
    <AuthShell>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.brand}>{t('auth.appName')}</Text>
            <Text variant="h1" style={styles.title}>{t('auth.signIn.title')}</Text>
            {/* While the "check your email" note shows, it takes this line's place so the page still fits. */}
            {unconfirmedEmail ? null : (
              <Text variant="bodyMedium" style={styles.subtitle}>
                {t('auth.signIn.subtitle')}
              </Text>
            )}
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            {unconfirmedEmail ? <ConfirmEmailNotice key={unconfirmedEmail} email={unconfirmedEmail} /> : null}
            {errorMessage ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text variant="bodySmall" style={styles.errorBannerText}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <TextField
              label={t('auth.emailLabel')}
              placeholder={t('auth.emailPlaceholder')}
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
              label={t('auth.passwordLabel')}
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
                label={t('auth.signIn.submit')}
                onPress={handleSignIn}
                isLoading={isSubmitting}
                disabled={isSubmitting || !!socialLoading}
              />
            </View>

            {/* Google sign-in, hidden while someone confirms an email account. */}
            {unconfirmedEmail ? null : (
              <>
                {/* Social Divider */}
                <View style={styles.dividerContainer}>
                  <View style={styles.dividerLine} />
                  <Text variant="caption" style={styles.dividerText}>{t('auth.signIn.divider')}</Text>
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
              </>
            )}
          </View>

          {/* Footer Navigation */}
          <View style={styles.footer}>
            <Text variant="bodySmall" style={styles.footerPrompt}>
              {t('auth.signIn.newHere')}
            </Text>
            <Pressable
              onPress={navigateToSignUp}
              style={styles.linkButton}
              accessibilityRole="button"
              accessibilityLabel={t('auth.signIn.createAccount')}
            >
              <Text variant="bodyMedium" style={styles.linkText}>
                {t('auth.signIn.createAccount')}
              </Text>
            </Pressable>
          </View>
    </AuthShell>
  );
}
