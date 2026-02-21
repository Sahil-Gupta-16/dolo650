import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, Typography } from '../../../Theme';

import ChangesTab from './changescomp';
import FolderStructureTab from './foldercomp';
import CommitHistoryTab from './comithistorycompo';

import { getRepo } from '@repo/repo-fs';

// Using real data fetched in tab components

export default function FolderScreen({ 

  repo, 
  onBack,
  onCommit,
  onPush,
  onDelete
}: { 
  repo: any, 
  onBack: () => void,
  onCommit?: (msg: string) => void,
  onPush?: () => void,
  onDelete?: () => void
}) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Changes');

  const fullRepo = getRepo(repo.name);
  const repoData = { ...repo, fs: fullRepo.fs, dir: fullRepo.dir };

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
        
        {/* Actions Menu */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {onPush && (
            <TouchableOpacity onPress={onPush} style={styles.actionBtn}>
              <MaterialCommunityIcons name="cloud-upload" size={22} color={Palette.textPrimary} />
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity onPress={onDelete} style={styles.actionBtn}>
              <MaterialCommunityIcons name="delete" size={22} color="#ff7b72" />
            </TouchableOpacity>
          )}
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
        {activeTab === 'Folder Structure' && <FolderStructureTab repo={repoData} />}
        {activeTab === 'Changes' && <ChangesTab repo={repoData} onCommit={onCommit} />}
        {activeTab === 'Commit History' && <CommitHistoryTab repo={repoData} />}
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
  actionBtn: { padding: 6, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border },
  commitSubtitle: { color: Palette.textSecondary, fontSize: 14, paddingHorizontal: 20, marginBottom: 20 },
  
  tabContainer: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Palette.border, marginBottom: 20 },
  tab: { paddingVertical: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: Palette.added },
  tabText: { color: Palette.textSecondary, fontSize: 15, fontWeight: '600' },
  activeTabText: { color: Palette.textPrimary },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
});
