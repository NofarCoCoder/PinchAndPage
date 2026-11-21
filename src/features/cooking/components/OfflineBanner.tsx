import React from 'react';
import { useNetworkState } from 'expo-network';
import { Text, View } from '@/tw';

export interface OfflineBannerProps {
  message?: string;
}

/**
 * Small notice shown while the device has no connection. Saved (cached) recipes
 * keep working; edits and uploads wait until the connection returns.
 */
export function OfflineBanner({
  message = 'Offline — showing the saved copy of this recipe.',
}: OfflineBannerProps) {
  const { isConnected, isInternetReachable } = useNetworkState();
  const isOffline = isConnected === false || isInternetReachable === false;

  if (!isOffline) return null;

  return (
    <View
      className="mb-2 rounded-lg border border-notice-border bg-notice px-4 py-1.5"
      accessibilityRole="alert"
      testID="offline-banner"
    >
      <Text className="text-center font-body text-xs font-semibold text-notice-ink">{message}</Text>
    </View>
  );
}
