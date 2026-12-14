import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { PressableScale } from '@/components/ui/PressableScale';
import { Colors, Typography, themedStyles, wash } from '@/theme';
import { useLayoutDirection } from '@/i18n';
import { AccountPanel, ProfileHeader, useDisplayName } from './AccountPanel';
import { pendingReopen, takeReopen } from './menuReopen';
import { SettingsPanel } from './SettingsPanel';

interface SideMenuContextValue {
  open: () => void;
  close: () => void;
}

const SideMenuContext = createContext<SideMenuContextValue | null>(null);

export function useSideMenu(): SideMenuContextValue {
  const value = useContext(SideMenuContext);
  if (!value) throw new Error('useSideMenu must be used inside <SideMenuProvider>');
  return value;
}

/** Holds the side menu's open state and renders the menu over the screens it wraps. */
// Switching light/dark redraws every screen, which would close the menu the
// switch was made from. The picker sets this first, so the redrawn menu opens
// again on Settings.
export function SideMenuProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [openOn, setOpenOn] = useState<'account' | 'settings'>('account');
  // After the redraw is on screen (not during rendering, which React may redo).
  useEffect(() => {
    if (!pendingReopen()) return;
    const id = setTimeout(() => {
      const view = takeReopen();
      if (!view) return;
      setOpenOn(view);
      setVisible(true);
    }, 0);
    return () => clearTimeout(id);
  }, []);
  const open = useCallback(() => {
    setOpenOn('account');
    setVisible(true);
  }, []);
  const close = useCallback(() => setVisible(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);
  return (
    <SideMenuContext.Provider value={value}>
      {children}
      <SideMenu visible={visible} openOn={openOn} onClose={close} />
    </SideMenuContext.Provider>
  );
}

/** Round button with the person's initial; opens the side menu. */
export function MenuButton() {
  const { t } = useTranslation();
  const { open } = useSideMenu();
  const initial = useDisplayName().charAt(0).toUpperCase();
  return (
    <PressableScale
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t('menu.open')}
      hitSlop={8}
      scale={0.92}
      style={styles.menuButton}
      testID="menu-open"
    >
      <Text variant="bodyLarge" style={styles.menuButtonText}>
        {initial}
      </Text>
    </PressableScale>
  );
}

/** A thin bar above each tab screen holding the menu button at the start edge. */
export function MenuBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + Typography.spacing.sm }]}>
      <MenuButton />
    </View>
  );
}

const SPRING = { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.System } as const;

function SideMenu({
  visible,
  openOn,
  onClose,
}: {
  visible: boolean;
  openOn: 'account' | 'settings';
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.86, 380);
  // The panel sits at the start edge: left in English, right in Hebrew. A modal is
  // its own root on iOS/Android, so it gets the direction explicitly.
  const direction = useLayoutDirection();
  const rtl = direction === 'rtl';
  const sign = rtl ? 1 : -1; // which way is "off screen"

  const [mounted, setMounted] = useState(visible);
  // Mount as soon as it opens; unmount only after the closing slide finishes.
  const [view, setView] = useState<'account' | 'settings'>(openOn);
  if (visible && !mounted) {
    setMounted(true);
    setView(openOn);
  }

  // 0 = open, 1 = fully off screen.
  const hidden = useSharedValue(1);

  const finishClosing = useCallback(() => {
    setMounted(false);
    setView('account'); // reopen on the profile next time
  }, []);

  useEffect(() => {
    if (!mounted) return;
    hidden.set(
      withSpring(visible ? 0 : 1, SPRING, (done) => {
        if (done && !visible) scheduleOnRN(finishClosing);
      }),
    );
  }, [visible, mounted, hidden, finishClosing]);

  // Drag the panel back towards its edge to close it.
  const drag = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      const towardsEdge = sign * event.translationX;
      hidden.set(Math.min(1, Math.max(0, towardsEdge / panelWidth)));
    })
    .onEnd((event) => {
      const fling = sign * event.velocityX > 600;
      if (hidden.get() > 0.35 || fling) {
        scheduleOnRN(onClose);
      } else {
        hidden.set(withSpring(0, SPRING));
      }
    });

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sign * hidden.get() * panelWidth }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: 1 - hidden.get(),
  }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={[styles.overlay, { direction }]}>
        <GestureDetector gesture={drag}>
          <Animated.View
            style={[styles.panel, { width: panelWidth, paddingBottom: insets.bottom }, panelStyle]}
            accessibilityViewIsModal
            testID="side-menu"
          >
            {view === 'account' ? (
              <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
                <View style={[styles.accountTop, { paddingTop: insets.top + Typography.spacing.xs }]}>
                  <View style={styles.topRow}>
                    <View style={styles.grip} />
                    <Pressable
                      onPress={onClose}
                      accessibilityRole="button"
                      accessibilityLabel={t('menu.close')}
                      hitSlop={8}
                      style={({ pressed }) => [styles.closeOnBlue, pressed && styles.pressed]}
                      testID="menu-close"
                    >
                      <Ionicons name="close" size={22} color={Colors.onDeep} />
                    </Pressable>
                  </View>
                  <ProfileHeader />
                </View>
                <View style={styles.panelContent}>
                  <AccountPanel onOpenSettings={() => setView('settings')} />
                </View>
              </ScrollView>
            ) : (
              <>
                <View style={[styles.settingsHeader, { paddingTop: insets.top + Typography.spacing.sm }]}>
                  <Pressable
                    onPress={() => setView('account')}
                    accessibilityRole="button"
                    accessibilityLabel={t('settings.back')}
                    hitSlop={8}
                    style={({ pressed }) => [styles.backButton, pressed && styles.pressedFill]}
                    testID="settings-back"
                  >
                    <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={24} color={Colors.accent} />
                    <Text variant="h3" style={styles.headerTitle} accessibilityRole="header">
                      {t('settings.title')}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={t('menu.close')}
                    hitSlop={8}
                    style={({ pressed }) => [styles.iconButton, pressed && styles.pressedFill]}
                    testID="menu-close"
                  >
                    <Ionicons name="close" size={24} color={Colors.ink} />
                  </Pressable>
                </View>
                <ScrollView contentContainerStyle={styles.panelContent}>
                  <SettingsPanel />
                </ScrollView>
              </>
            )}
          </Animated.View>
        </GestureDetector>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('menu.close')}
            testID="menu-backdrop"
          />
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = themedStyles((Colors) => ({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: Typography.spacing.md,
    paddingBottom: Typography.spacing.xs,
    backgroundColor: 'transparent',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonText: {
    color: Colors.onAccent,
    fontFamily: Typography.heading,
    fontWeight: '500',
  },
  overlay: {
    flex: 1,
    flexDirection: 'row',
  },
  panel: {
    height: '100%',
    backgroundColor: Colors.paper,
    ...wash(Colors),
    zIndex: 2,
    overflow: 'hidden',
    boxShadow: '0px 0px 32px rgba(23, 26, 38, 0.22)',
  },
  scroll: {
    flexGrow: 1,
  },
  accountTop: {
    backgroundColor: Colors.accentDeep,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: Typography.spacing.sm,
  },
  grip: {
    flex: 1,
  },
  closeOnBlue: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)', // white at 12%
  },
  pressed: {
    opacity: 0.7,
  },
  pressedFill: {
    backgroundColor: Colors.accentSoft,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.sm,
    paddingBottom: Typography.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    marginBottom: Typography.spacing.md,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: Typography.minTap / 2,
  },
  headerTitle: {
    color: Colors.ink,
  },
  iconButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelContent: {
    paddingHorizontal: Typography.spacing.md,
    paddingTop: Typography.spacing.lg,
    paddingBottom: Typography.spacing.xl,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.45)', // Colors.ink at 45%: dims the screen behind the menu
  },
}));
