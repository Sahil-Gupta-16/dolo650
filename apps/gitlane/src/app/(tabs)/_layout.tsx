import React from 'react';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Palette = {
  background: '#0d1117',
  card: '#161b22',
  text: '#c9d1d9',
  textSecondary: '#8b949e',
  border: '#30363d',
  primary: '#58a6ff',
};

function TabBarIcon({ name, focused }: { name: string; focused: boolean }) {
  const icons: Record<string, string> = {
    index: '⌂',
    'git-test': '⑂',
    'p2p-test': '📡',
    'merge-test': '🔀',
    'conflict': '⚠️',
  };
  return (
    <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.6 }}>
      {icons[name] || '•'}
    </Text>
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
        name="github-profile"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="git-test"
        options={{
          title: 'Git Test',
          tabBarIcon: ({ focused }) => <TabBarIcon name="git-test" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="p2p-test"
        options={{
          title: 'P2P Test',
          tabBarIcon: ({ focused }) => <TabBarIcon name="p2p-test" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="merge-test"
        options={{
          title: 'Merge Test',
          tabBarIcon: ({ focused }) => <TabBarIcon name="merge-test" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="conflict"
        options={{
          title: 'Conflict',
          tabBarIcon: ({ focused }) => <TabBarIcon name="conflict" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
