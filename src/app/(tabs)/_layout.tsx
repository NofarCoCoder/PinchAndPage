import React from 'react';
import { Platform, Text, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { Colors, Typography } from '@/theme';

function TabGlyph({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ fontSize: 20, lineHeight: 24, color, fontFamily: Typography.body }}>{glyph}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.muted,
        tabBarStyle: {
          backgroundColor: Colors.paper,
          borderTopColor: Colors.border,
          // Native adds the safe-area inset itself; web needs room for icon + label.
          ...Platform.select({ web: { height: 72, paddingBottom: 10, paddingTop: 6 } }),
        },
        tabBarLabelStyle: {
          fontFamily: Typography.body,
          fontSize: 12,
          lineHeight: 16,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Library',
          tabBarIcon: ({ color }) => <TabGlyph glyph="≡" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => <TabGlyph glyph="⌕" color={color} />,
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Favorites',
          tabBarIcon: ({ color }) => <TabGlyph glyph="★" color={color} />,
        }}
      />
    </Tabs>
  );
}
