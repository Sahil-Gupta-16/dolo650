import '@/global'; // must be first — sets Buffer polyfill before any lib code runs

import React from 'react';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';

/**
 * GitLane Professional Theme Definition
 * High-performance, low-strain palette for mobile Git operations.
 */
const GitLaneTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: '#58a6ff',
    background: '#0d1117',
    card: '#161b22',
    text: '#c9d1d9',
    border: '#30363d',
    notification: '#a371f7',
  },
};

import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function TabLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={GitLaneTheme}>
        <StatusBar style="light" />
        <AnimatedSplashOverlay />
        <AppTabs />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
