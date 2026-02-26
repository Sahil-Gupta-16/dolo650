import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '../../../Theme';
import { listConflictedFiles, ConflictFile, resolveAllAndCommit } from '@repo/gitlib';
import MergeResolver from '../codeeditor_nikhil/mergeresolver';

export default function MergeTab({ repo, onCommit }: { repo: any, onCommit?: (msg: string) => void }) {
  const [conflicts, setConflicts] = useState<ConflictFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeConflict, setActiveConflict] = useState<ConflictFile | null>(null);

  const fetchConflicts = async () => {
    setLoading(true);
    try {
      const list = await listConflictedFiles({ fs: repo.fs, dir: repo.dir });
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

  const handleCompleteMerge = async () => {
    try {
      await resolveAllAndCommit({
        fs: repo.fs,
        dir: repo.dir,
        message: 'Merge resolved via GitLane',
        author: { name: 'gitlane user', email: 'user@gitlane.dev' }
      });
      if (onCommit) onCommit('Merge resolved via GitLane');
      Alert.alert('Success', 'Merge completed successfully!');
    } catch (e: any) {
      Alert.alert('Merge Error', e.message);
    }
  };

  if (activeConflict) {
    return (
      <View style={{ flex: 1, marginTop: -20, marginHorizontal: -20, minHeight: 600 }}>
         <MergeResolver 
           repo={repo} 
           conflict={activeConflict} 
           onBack={() => { setActiveConflict(null); fetchConflicts(); }} 
         />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator color={Palette.primary} size="large" style={{ marginTop: 40 }} />
      ) : conflicts.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="check-circle-outline" size={48} color={Palette.added} />
          <Text style={styles.emptyTitle}>No Conflicts Detected</Text>
          <Text style={styles.emptySub}>All files are safely merged or there's nothing to resolve.</Text>
          
          <TouchableOpacity style={styles.completeBtn} onPress={handleCompleteMerge}>
            <Text style={styles.completeBtnText}>Finalize Merge Commit</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Conflicted Files</Text>
          {conflicts.map((file, i) => (
            <TouchableOpacity key={i} style={styles.fileCard} onPress={() => setActiveConflict(file)}>
              <MaterialCommunityIcons name="file-document-outline" size={24} color={Palette.modified} />
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={styles.fileName}>{file.filepath}</Text>
                <Text style={styles.hunkCount}>{file.hunks.length} conflict(s)</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={Palette.textSecondary} />
            </TouchableOpacity>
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
  completeBtn: { backgroundColor: Palette.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 24 },
  completeBtnText: { color: Palette.textOnAction, fontWeight: '700', fontSize: 16 },
  headerTitle: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 16 },
  fileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.surface, padding: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: Palette.border },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontFamily: Typography.mono, fontWeight: '600' },
  hunkCount: { color: Palette.modified, fontSize: 13, marginTop: 4 }
});
