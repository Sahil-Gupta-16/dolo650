import React from 'react';
import { StyleSheet, View, TouchableOpacity, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';

// Importing your specific components and constants
import GitLaneHome from '@/components/homescreen/homesSc';
import { MaxContentWidth } from '@/constants/theme';

// We use your custom Palette for the background to avoid a white flash
const Palette = {
  background: '#0d1117',
  accent: '#58a6ff',
};

export default function HomeScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      {/* Ensures the status bar icons (time, battery) are light-colored */}
      <StatusBar style="light" />
      
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.contentWrapper}>
          <GitLaneHome />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background, // Match your theme [cite: 90]
  },
  safeArea: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth, // Keep desktop/tablet readability [cite: 92]
    alignSelf: 'center',
  },
  navMenu: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    flexDirection: 'row',
  },
  navButton: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  navButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  }
});
