import React from 'react';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Colors, Typography, themedStyles, wash } from '@/theme';
import { useTextScale } from '@/theme/scale';
import { MenuBar, SideMenuProvider } from '@/features/settings';
import { tapFeedback } from '@/lib/haptics';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: ColorValue }) {
  // Filled when selected, outlined otherwise.
  const icon = (focused ? name : `${name}-outline`) as IconName;
  return <Ionicons name={icon} size={25} color={color as string} />;
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const textScale = useTextScale();
  return (
    <SideMenuProvider>
      {/* One wash behind the shared top bar, the tab screens and the see-through tab bar. */}
      <View style={styles.backdrop}>
        <Tabs
          screenListeners={{ tabPress: () => tapFeedback() }}
          screenOptions={{
            // Every tab shares one top bar with the side-menu button.
            header: () => <MenuBar />,
            headerStyle: { backgroundColor: 'transparent' },
            sceneStyle: { backgroundColor: 'transparent' },
            tabBarActiveTintColor: Colors.accent,
            tabBarInactiveTintColor: Colors.muted,
            // The iOS tab bar: a translucent bar over the content with a hairline on top.
            tabBarStyle: {
              backgroundColor: Colors.bar,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: Colors.border,
              ...Platform.select({
                web: { backdropFilter: 'saturate(180%) blur(20px)' } as object,
              }),
              // Native adds the safe-area inset itself; web needs room for icon + label.
              ...Platform.select({
                web: { height: 72, paddingBottom: 10, paddingTop: 8 },
              }),
            },
            tabBarLabelStyle: {
              fontFamily: Typography.body,
              fontSize: Math.round(10 * textScale),
              lineHeight: Math.round(12 * textScale),
              fontWeight: '500',
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: t('tabs.library'),
              tabBarIcon: ({ color, focused }) => <TabIcon name="book" focused={focused} color={color} />,
            }}
          />
          <Tabs.Screen
            name="search"
            options={{
              title: t('tabs.search'),
              tabBarIcon: ({ color, focused }) => <TabIcon name="search" focused={focused} color={color} />,
            }}
          />
          <Tabs.Screen
            name="favorites"
            options={{
              title: t('tabs.favorites'),
              tabBarIcon: ({ color, focused }) => <TabIcon name="heart" focused={focused} color={color} />,
            }}
          />
        </Tabs>
      </View>
    </SideMenuProvider>
  );
}

const styles = themedStyles((Colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
}));
