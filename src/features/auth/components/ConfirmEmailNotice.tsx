import React from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Colors } from '@/theme';
import { useResendConfirmation } from '../hooks/useResendConfirmation';
import { styles } from './ConfirmEmailNotice.styles';

/**
 * "Check your email": shown on the sign-in page after registering, or when
 * someone tries to sign in before confirming. Offers to send the email again.
 */
export function ConfirmEmailNotice({ email }: { email: string }) {
  const { t } = useTranslation();
  const { state, error, secondsLeft, canResend, resend } = useResendConfirmation(email);

  const buttonLabel =
    state === 'sending'
      ? t('auth.confirm.sending')
      : secondsLeft > 0
        ? t('auth.confirm.resendIn', { count: secondsLeft })
        : t('auth.confirm.resend');

  return (
    <View style={styles.notice} accessibilityRole="alert" testID="confirm-email-notice">
      <View style={styles.row}>
        <Ionicons name="mail-unread-outline" size={20} color={Colors.noticeInk} style={styles.icon} />
        <View style={styles.texts}>
          <Text variant="bodyMedium" style={styles.title}>
            {t('auth.confirm.title')}
          </Text>
          <Text variant="bodySmall" style={styles.body}>
            {t('auth.confirm.body', { email })}
          </Text>
          {state === 'sent' ? (
            <Text variant="bodySmall" style={styles.body} testID="confirm-email-sent">
              {t('auth.confirm.sent')}
            </Text>
          ) : null}
          {error ? (
            <Text variant="bodySmall" style={styles.error}>
              {error}
            </Text>
          ) : null}
        </View>
      </View>
      <Pressable
        onPress={() => void resend()}
        disabled={!canResend}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canResend }}
        aria-disabled={!canResend}
        style={[styles.resend, !canResend && styles.resendDisabled]}
        testID="confirm-email-resend"
      >
        <Text variant="bodySmall" style={styles.resendText}>
          {buttonLabel}
        </Text>
      </Pressable>
    </View>
  );
}
