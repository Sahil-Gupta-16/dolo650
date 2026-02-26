import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

const Palette = {
  background: '#0d1117',
  surface: '#161b22',
  textPrimary: '#c9d1d9',
  textSecondary: '#8b949e',
  border: '#30363d',
  primary: '#58a6ff',
};

export default function ToolsScreen() {
  const tools = [
    { title: 'Git Test', icon: 'git', route: '/(tabs)/git-test', desc: 'Test raw git commands' },
    { title: 'P2P Test', icon: 'wifi-sync', route: '/(tabs)/p2p-test', desc: 'Test P2P networking' },
    { title: 'Merge Test', icon: 'source-merge', route: '/(tabs)/merge-test', desc: 'Test repo merge operations' },
    { title: 'Conflict Test', icon: 'sword-cross', route: '/(tabs)/conflict', desc: 'Test conflict resolution UI' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <Text style={styles.headerTitle}>Developer Tools</Text>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {tools.map((t, i) => (
            <TouchableOpacity 
              key={i} 
              style={styles.card} 
              onPress={() => router.push(t.route as any)}
            >
              <View style={styles.iconContainer}>
                 <MaterialCommunityIcons name={t.icon as any} size={28} color={Palette.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{t.title}</Text>
                <Text style={styles.cardDesc}>{t.desc}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={Palette.textSecondary} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  safeArea: { flex: 1 },
  headerTitle: { color: Palette.textPrimary, fontSize: 24, fontWeight: '800', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  scrollContent: { padding: 20, gap: 16 },
  card: { backgroundColor: Palette.surface, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Palette.border },
  iconContainer: { width: 48, height: 48, borderRadius: 24, backgroundColor: Palette.background, alignItems: 'center', justifyContent: 'center', marginRight: 16, borderWidth: 1, borderColor: Palette.border },
  cardTitle: { color: Palette.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardDesc: { color: Palette.textSecondary, fontSize: 13 },
});
