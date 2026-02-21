import '@/global'; // must be first — sets Buffer polyfill before any lib code runs
import React from 'react';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProviderCompat } from '@react-navigation/elements';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import HomeScreen from './test'; // Ensure default export exists

/**
 * GitLane Professional Theme Definition
 */
const GitLaneTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: '#58a6ff',       // Palette.primary 
    background: '#0d1117',    // Palette.background 
    card: '#161b22',          // Palette.surface 
    text: '#c9d1d9',          // Palette.textPrimary 
    border: '#30363d',        // Palette.border 
    notification: '#a371f7',  // Palette.conflict 
  },
};

export default function TabLayout() {
  return (
    <ThemeProvider value={GitLaneTheme}>
      <SafeAreaProviderCompat>
        <StatusBar style="light" />

        {/* Keeps the professional entrance animation */}
        <AnimatedSplashOverlay />

        {/* Main app content */}
        <SafeAreaView style={{ flex: 1 }}>
          <HomeScreen />
        </SafeAreaView>
      </SafeAreaProviderCompat>
    </ThemeProvider>
  );
}