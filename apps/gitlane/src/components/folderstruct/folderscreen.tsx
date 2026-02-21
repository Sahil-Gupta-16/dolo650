import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, Typography } from '../../../Theme';

import ChangesTab from './changescomp';
import FolderStructureTab from './foldercomp';
import CommitHistoryTab from './comithistorycompo';

// Simulated repo data
const MOCK_FILES = [
  { id: '1', name: 'src/logic.py', status: 'Staged', added: 12, removed: 3, path: 'src/logic.py', color: Palette.added },
  { id: '2', name: 'src/styles.css', status: 'Modified', added: 12, removed: 3, path: 'src/styles.css', color: Palette.modified },
  { id: '3', name: 'public/old/html', status: 'Deleted', added: 12, removed: 3, path: 'troubles-file.py', color: '#ff7b72' },
  { id: '4', name: 'untracked-file.py', status: 'Untracked', added: 12, removed: 3, path: 'treb/publicr-files', color: Palette.textSecondary },
];

const MOCK_FOLDER_DATA = [
  { id: '1', icon: 'account-multiple', name: 'src', subtitle: 'Last commit message • 3d ago', size: '2.5 KB' },
  { id: '2', icon: 'folder', name: 'src', subtitle: 'Last commit message • 3d ago' },
  { id: '3', icon: 'file-document-outline', name: 'docs', subtitle: 'Last commit message • 3d ago' },
  { id: '4', icon: 'folder', name: '.github', subtitle: 'Last commit message • 3d ago' },
  { id: '5', icon: 'cube-outline', name: 'READEM.md', subtitle: '.githcpy' },
  { id: '6', icon: 'github', name: 'READEM.md', subtitle: 'Last commit message • 3d ago' },
];

const MOCK_COMMITS_DATA = [
  { id: '1', msg: 'feat: Implement new authentcation flow', author: 'Sahil', timeAgo: '2h ago', hash: 'a1B2c3D', badges: ['main'], isLatest: true },
  { id: '2', msg: 'feat: Implement new authentcation flow', author: 'Sahil', timeAgo: '2h ago', hash: 'a1B2c3D', badges: [] },
  { id: '3', msg: 'feat: Implement new authentcation flow', author: 'Sahil', timeAgo: '2h ago', hash: 'a1B2c3D', badges: ['zio'] },
  { id: '4', msg: 'feat: Implement new authentcation flow', author: 'Sahil', timeAgo: '2h ago', hash: 'a1B2c3D', badges: [] },
];

export default function FolderScreen({ repo, onBack }: { repo: any, onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Changes');

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{repo.name}</Text>
          <View style={styles.branchBadge}>
            <MaterialCommunityIcons name="source-branch" size={14} color={Palette.textSecondary} />
            <Text style={styles.branchText}>{repo.branch}</Text>
          </View>
        </View>
      </View>
      <Text style={styles.commitSubtitle}>Last commit: {repo.lastCommit}</Text>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {['Changes', 'Folder Structure', 'Commit History'].map((tab) => (
          <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={[styles.tab, activeTab === tab && styles.activeTab]}>
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tab Content */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {activeTab === 'Changes' && <ChangesTab files={MOCK_FILES} />}
        {activeTab === 'Folder Structure' && <FolderStructureTab repoName={repo.name} folderData={MOCK_FOLDER_DATA} />}
        {activeTab === 'Commit History' && <CommitHistoryTab branch={repo.branch} commits={MOCK_COMMITS_DATA} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 5 },
  backBtn: { marginRight: 16, padding: 4 },
  headerTitleContainer: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  headerTitle: { color: Palette.textPrimary, fontSize: 24, fontWeight: '800', marginRight: 12 },
  branchBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.surface, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: Palette.border },
  branchText: { color: Palette.textSecondary, fontSize: 13, marginLeft: 4, fontWeight: '600', fontFamily: Typography.mono },
  commitSubtitle: { color: Palette.textSecondary, fontSize: 14, paddingHorizontal: 20, marginBottom: 20 },
  
  tabContainer: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Palette.border, marginBottom: 20 },
  tab: { paddingVertical: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: Palette.added },
  tabText: { color: Palette.textSecondary, fontSize: 15, fontWeight: '600' },
  activeTabText: { color: Palette.textPrimary },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
});
