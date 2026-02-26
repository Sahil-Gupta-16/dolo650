import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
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

const features = [
  { name: 'Git Test', route: '/git-test', icon: 'source-branch' as const, color: '#58a6ff' },
  { name: 'P2P Test', route: '/p2p-test', icon: 'access-point' as const, color: '#3fb950' },
  { name: 'Merge Test', route: '/merge-test', icon: 'source-merge' as const, color: '#a371f7' },
  { name: 'Conflict', route: '/conflict', icon: 'alert-circle' as const, color: '#f85149' },
];

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top }]}>
      <Text style={styles.title}>Explore</Text>
      <View style={styles.grid}>
        {features.map((feature) => (
          <TouchableOpacity
            key={feature.route}
            style={styles.card}
            onPress={() => router.push(feature.route as any)}
          >
            <View style={[styles.iconContainer, { backgroundColor: feature.color + '20' }]}>
              <MaterialCommunityIcons name={feature.icon} size={28} color={feature.color} />
            </View>
            <Text style={styles.cardTitle}>{feature.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: Palette.text,
    marginTop: 16,
    marginBottom: 24,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    backgroundColor: Palette.card,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.text,
  },
});
