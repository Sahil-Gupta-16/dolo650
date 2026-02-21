import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '../../../Theme';
import { ConflictFile, resolveConflict } from '@repo/gitlib';
import CodeEditor from './editor';

export default function MergeResolver({ repo, conflict, onBack }: { repo: any, conflict: ConflictFile, onBack: () => void }) {
  const [mode, setMode] = useState<'ours' | 'theirs' | 'result'>('result');
  const [resolvedContent, setResolvedContent] = useState<string>(conflict.rawContent);
  const [saving, setSaving] = useState(false);

  const handleResolve = async () => {
    setSaving(true);
    try {
      if (resolvedContent.includes('<<<<<<<') || resolvedContent.includes('=======')) {
         Alert.alert('Unresolved Conflict', 'Please remove all conflict markers before saving.');
         setSaving(false);
         return;
      }
      await resolveConflict({
        fs: repo.fs,
        dir: repo.dir,
        filepath: conflict.filepath,
        resolvedContent
      });
      onBack();
    } catch (e: any) {
      Alert.alert('Resolve Failed', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{conflict.filepath}</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleResolve} disabled={saving}>
           <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Mark Resolved'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        {['result', 'ours', 'theirs'].map(t => (
          <TouchableOpacity key={t} style={[styles.tab, mode === t && styles.activeTab]} onPress={() => setMode(t as any)}>
            <Text style={[styles.tabText, mode === t && styles.activeTabText]}>
              {t === 'result' ? 'Resolution' : t === 'ours' ? 'Current (Ours)' : 'Incoming (Theirs)'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.editorArea}>
        {mode === 'result' && (
           <CodeEditor 
             repo={repo} 
             filePath={conflict.filepath} 
             onBack={() => {}} 
             mode="edit" 
             initialContentOverride={resolvedContent}
             onChangeContentOverride={setResolvedContent}
             hideSaveBtn={true}
           />
        )}
        {mode === 'ours' && (
           <CodeEditor 
             repo={repo} 
             filePath={conflict.filepath} 
             onBack={() => {}} 
             mode="view" 
             initialContentOverride={conflict.oursContent}
             hideSaveBtn={true}
           />
        )}
        {mode === 'theirs' && (
           <CodeEditor 
             repo={repo} 
             filePath={conflict.filepath} 
             onBack={() => {}} 
             mode="view" 
             initialContentOverride={conflict.theirsContent}
             hideSaveBtn={true}
           />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Palette.border },
  backBtn: { marginRight: 16 },
  title: { flex: 1, color: Palette.textPrimary, fontSize: 18, fontWeight: '700', fontFamily: Typography.mono },
  saveBtn: { backgroundColor: Palette.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  saveBtnText: { color: Palette.textOnAction, fontWeight: '700' },
  tabBar: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Palette.border },
  tab: { paddingVertical: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: Palette.added },
  tabText: { color: Palette.textSecondary, fontSize: 14, fontWeight: '600' },
  activeTabText: { color: Palette.textPrimary },
  editorArea: { flex: 1, padding: 20 }
});
