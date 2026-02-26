import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const Palette = {
  background: '#0d1117',
  card: '#161b22',
  text: '#c9d1d9',
  textSecondary: '#8b949e',
  border: '#30363d',
  primary: '#58a6ff',
};

function TabBarIcon({ name, focused }: { name: string; focused: boolean }) {
  const icons: Record<string, { icon: keyof typeof MaterialCommunityIcons.glyphMap; color: string }> = {
    index: { icon: 'home', color: '#58a6ff' },
    explore: { icon: 'compass', color: '#3fb950' },
  };
  const config = icons[name] || { icon: 'circle', color: Palette.textSecondary };
  return (
    <MaterialCommunityIcons
      name={config.icon}
      size={24}
      color={focused ? config.color : Palette.textSecondary}
    />
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Palette.card,
          borderTopColor: Palette.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
        },
        tabBarActiveTintColor: Palette.primary,
        tabBarInactiveTintColor: Palette.textSecondary,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <TabBarIcon name="index" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarIcon: ({ focused }) => <TabBarIcon name="explore" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="github-profile"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="git-test"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="p2p-test"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="merge-test"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="conflict"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
