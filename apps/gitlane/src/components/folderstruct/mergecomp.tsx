import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '@/constants/theme';
import { listConflictedFiles, ConflictFile } from '@repo/gitlib';

export default function MergeTab({ repo }: { repo: any }) {
  const [conflicts, setConflicts] = useState<ConflictFile[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConflicts = async () => {
    setLoading(true);
    try {
      const list = await listConflictedFiles({ dir: repo.dir });
      setConflicts(list);
    } catch (e) {
      console.error('Error fetching conflicts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConflicts();
  }, [repo]);

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator color={Palette.primary} size="large" style={{ marginTop: 40 }} />
      ) : conflicts.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="check-circle-outline" size={48} color={Palette.added} />
          <Text style={styles.emptyTitle}>No Conflicts Detected</Text>
          <Text style={styles.emptySub}>All files are safely merged or there's nothing to resolve.</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Conflicted Files ({conflicts.length})</Text>
          {conflicts.map((file, i) => (
            <View key={i} style={styles.fileCard}>
              <MaterialCommunityIcons name="file-document-outline" size={24} color={Palette.modified} />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={styles.fileName}>{file.filepath}</Text>
                <Text style={styles.hunkCount}>{file.hunks.length} conflict(s)</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingVertical: 20 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 16 },
  emptySub: { color: Palette.textSecondary, fontSize: 14, marginTop: 8, textAlign: 'center' },
  headerTitle: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 16 },
  fileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.surface, padding: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: Palette.border },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontFamily: Typography.mono, fontWeight: '600' },
  hunkCount: { color: Palette.modified, fontSize: 13, marginTop: 4 }
});
