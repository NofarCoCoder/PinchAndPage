import "../global.css";
import React, { useEffect, useState } from "react";
import { Stack, usePathname, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, Platform, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { ShareIntentProvider } from "expo-share-intent";
import { AuthProvider, useAuth } from "@/features/auth";
import { ShareIntentHandler } from "@/features/import";
import { PhotoReminderHost } from "@/features/cooking";
import { startLockScreenTimers } from "@/features/cooking/timers/lockScreen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Colors, getActiveFont, getActivePalette, getActiveScheme, setActiveFont, setActivePalette, setActiveCustomColor, getActiveCustomColor, setActiveScheme, useAppFonts } from "@/theme";
import { initLook, isLookReady, useLook } from "@/theme/look";
import { rememberAfterSignIn, takeAfterSignIn } from "@/features/auth/pendingRedirect";
import { initAppearance, isAppearanceReady, useResolvedScheme } from "@/theme/appearance";
import { StatusBar } from "expo-status-bar";
import {
  QUERY_CACHE_MAX_AGE,
  afterCacheRestored,
  queryClient,
  queryPersister,
} from "@/lib/queryClient";
import { isSupabaseConfigured, supabaseConfigError } from "@/lib/supabase";
import { initLanguage, useLayoutDirection } from "@/i18n";
import { useTranslation } from "react-i18next";
import { enableScreens } from "react-native-screens";

import { styles } from '@/styles/screens/_layout.styles';
// The website keeps every tab and screen mounted. Without this, the ones you
// left are only pushed behind and, with the see-through glass backgrounds, the
// Library, Search and Favorites tabs all show through one another. With it, the
// screens you are not looking at are hidden (display: none), as on the phone.
if (Platform.OS === "web") enableScreens(true);

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { session, isLoading, isInitialized } = useAuth();
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments as string[])[0] === "(auth)";

    if (!session && !inAuthGroup) {
      // A shared link opened while signed out: come back to it after signing in.
      rememberAfterSignIn(pathname);
      router.replace("/sign-in" as any);
    } else if (session && inAuthGroup) {
      router.replace((takeAfterSignIn() ?? "/") as any);
    }
  }, [session, isLoading, segments, pathname, router]);

  useEffect(() => {
    startLockScreenTimers();
  }, []);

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
      {session ? <PhotoReminderHost /> : null}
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
        <Stack.Screen name="read/[id]" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="import" options={{ headerShown: false }} />
        <Stack.Screen name="share/[token]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts(useLook().font);
  const [languageReady, setLanguageReady] = useState(false);
  const [appearanceReady, setAppearanceReady] = useState(isAppearanceReady);
  const { t } = useTranslation();
  const direction = useLayoutDirection();

  // Light or dark: chosen in Settings, or following the phone. Every color and
  // style reads the active scheme while rendering, and the screens are redrawn
  // (remounted) when it changes.
  const scheme = useResolvedScheme();
  if (getActiveScheme() !== scheme) setActiveScheme(scheme);
  // The color theme and font picked in Settings work the same way.
  const look = useLook();
  if (getActivePalette() !== look.palette) setActivePalette(look.palette);
  if (getActiveCustomColor() !== look.custom) setActiveCustomColor(look.custom);
  if (getActiveFont() !== look.font) setActiveFont(look.font);
  const [lookReady, setLookReady] = useState(isLookReady);
  useEffect(() => {
    if (lookReady) return;
    initLook().finally(() => setLookReady(true));
  }, [lookReady]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    document.documentElement.style.colorScheme = scheme;
    document.body.style.backgroundColor = Colors.paper;
  }, [scheme, look.palette, look.custom]);

  useEffect(() => {
    if (appearanceReady) return;
    initAppearance().finally(() => setAppearanceReady(true));
  }, [appearanceReady]);

  // Load the saved language (and its text direction) before the first screen.
  useEffect(() => {
    initLanguage()
      .catch(() => {})
      .finally(() => setLanguageReady(true));
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && languageReady && appearanceReady && lookReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, languageReady, appearanceReady, lookReady]);

  if ((!fontsLoaded && !fontError) || !languageReady || !appearanceReady || !lookReady) {
    return null;
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.bootLoader} testID="setup-notice">
        <Text variant="h2" style={styles.setupTitle}>
          {t("setup.title")}
        </Text>
        <Text variant="bodyMedium" style={styles.setupText}>
          {supabaseConfigError}
        </Text>
      </View>
    );
  }

  return (
    // Every screen inherits the language's direction from here (Hebrew → right-to-left).
    <GestureHandlerRootView style={[styles.root, { direction }]}>
      <ShareIntentProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: queryPersister,
            maxAge: QUERY_CACHE_MAX_AGE,
          }}
          onSuccess={afterCacheRestored}
        >
          <AuthProvider>
            <StatusBar style={scheme === "dark" ? "light" : "dark"} />
            <RootNavigator key={`${scheme}/${look.palette === 'custom' ? look.custom : look.palette}/${look.font}`} />
          </AuthProvider>
        </PersistQueryClientProvider>
      </ShareIntentProvider>
    </GestureHandlerRootView>
  );
}
