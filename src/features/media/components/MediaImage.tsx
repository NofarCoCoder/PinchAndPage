import React from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image, type ImageContentFit, type ImageStyle } from 'expo-image';
import { Text } from '@/components/ui/Text';
import { Colors, themedStyles } from '@/theme';
import { useMediaUrl } from '../hooks/useMediaUrl';

export interface MediaImageProps {
  /** Stored media URL (from the database) or a local file URI. */
  url?: string | null;
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * expo-image wrapper that resolves private storage URLs to signed URLs and
 * caches the file on disk, so covers and photos still show offline.
 */
export function MediaImage({
  url,
  style,
  contentFit = 'cover',
  accessibilityLabel,
  testID,
}: MediaImageProps) {
  const { uri, isLoading, error } = useMediaUrl(url);

  if (!uri) {
    return (
      <View style={[styles.placeholder, style as StyleProp<ViewStyle>]} testID={testID}>
        {isLoading ? (
          <ActivityIndicator size="small" color={Colors.accent} />
        ) : error ? (
          <Text variant="caption" style={styles.placeholderText}>
            Image unavailable
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <Image
      source={{ uri, cacheKey: url ?? uri }}
      style={style}
      contentFit={contentFit}
      transition={150}
      cachePolicy="disk"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    />
  );
}

const styles = themedStyles((Colors) => ({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  placeholderText: {
    color: Colors.muted,
  },
}));
