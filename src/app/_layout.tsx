import "../global.css";
import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { ShareIntentProvider } from "expo-share-intent";
import { AuthProvider, useAuth } from "@/features/auth";
import { ShareIntentHandler } from "@/features/import";
import { Colors, useAppFonts } from "@/theme";
import {
  QUERY_CACHE_MAX_AGE,
  queryClient,
  queryPersister,
} from "@/lib/queryClient";
import { isSupabaseConfigured, supabaseConfigError } from "@/lib/supabase";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { session, isLoading, isInitialized } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments as string[])[0] === "(auth)";

    if (!session && !inAuthGroup) {
      router.replace("/sign-in" as any);
    } else if (session && inAuthGroup) {
      router.replace("/" as any);
    }
  }, [session, isLoading, segments, router]);

  if (!isInitialized) {
    return (
      <View style={styles.bootLoader}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  return (
    <>
      <ShareIntentHandler />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.paper },
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="books/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="recipes/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="cook/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="import" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.bootLoader} testID="setup-notice">
        <Text variant="h2" style={styles.setupTitle}>
          Almost ready
        </Text>
        <Text variant="bodyMedium" style={styles.setupText}>
          {supabaseConfigError}
        </Text>
      </View>
    );
  }

  return (
    <ShareIntentProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister: queryPersister,
          maxAge: QUERY_CACHE_MAX_AGE,
        }}
      >
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </ShareIntentProvider>
  );
}

const styles = StyleSheet.create({
  bootLoader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.paper,
    padding: 24,
  },
  setupTitle: {
    color: Colors.ink,
    marginBottom: 8,
    textAlign: "center",
  },
  setupText: {
    color: Colors.muted,
    textAlign: "center",
    maxWidth: 480,
  },
});
