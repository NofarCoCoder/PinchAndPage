import { BackLink } from '@/components/ui/BackLink';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { useTranslation } from 'react-i18next';

import { styles } from './ImportHeader.styles';
export interface ImportHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
  backLabel?: string;
}

/** Back link plus heading shared by the import screens. */
export function ImportHeader({ kicker, title, subtitle, backLabel }: ImportHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.wrapper}>
      <BackLink onPress={goBack} label={backLabel ?? t('import.back')} accessibilityLabel={t('import.backLabel')} testID="import-back" />
      <Text variant="h2" style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyMedium" style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}
