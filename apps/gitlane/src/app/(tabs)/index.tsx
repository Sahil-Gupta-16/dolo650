import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

// Importing your specific components and constants
import GitLaneHome from '@/components/homescreen/homesSc';
import { MaxContentWidth } from '@/constants/theme';
import { Libgit2 } from 'react-native-libgit2'

// We use your custom Palette for the background to avoid a white flash
const Palette = {
  background: '#0d1117',
};

export default function HomeScreen() {
  

// Get version
  const version = Libgit2.version()
  console.log(version)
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
});
