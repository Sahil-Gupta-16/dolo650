import { Buffer } from 'buffer';
globalThis.Buffer = Buffer;

import React from 'react';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
// Import the HomeScreen which wraps your GitLaneHome [cite: 90]
import HomeScreen from './index'; 

/**
 * GitLane Professional Theme Definition [cite: 50, 282]
 * High-performance, low-strain palette for mobile Git operations.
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
      <StatusBar style="light" />
      
      {/* Keeps the professional entrance animation */}
      <AnimatedSplashOverlay />
      
      {/* Renders your main repository hub directly [cite: 90, 144] */}
      <HomeScreen />
    </ThemeProvider>
  );
}
