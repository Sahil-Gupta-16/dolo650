import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, Typography } from '../../../Theme';

import ChangesTab from './changescomp';
import FolderStructureTab from './foldercomp';
import CommitHistoryTab from './comithistorycompo';
import GitLogTab from './gitlogcompo';
import MergeTab from './mergecomp';

import { getRepo } from '@repo/repo-fs';
import { branchList, branchCurrent, checkout, branchCreate, log, add, commit } from '@repo/gitlib';

function timeAgo(date: Date) {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + "y ago";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + "mo ago";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + "d ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + "h ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + "m ago";
  return Math.floor(seconds) + "s ago";
}

// Using real data fetched in tab components

export default function FolderScreen({ 

  repo, 
  onBack,
  onCommit,
  onPush,
  onPull,
  onDelete
}: { 
  repo: any, 
  onBack: () => void,
  onCommit?: (msg: string) => void,
  onPush?: (branch: string) => void,
  onPull?: (branch: string) => void,
  onDelete?: () => void
}) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Folder Structure');

  const fullRepo = getRepo(repo.name);
  const [currentBranch, setCurrentBranch] = useState(repo.branch || 'main');
  const repoData = { ...repo, fs: fullRepo.fs, dir: fullRepo.dir, branch: currentBranch };
  const [branches, setBranches] = useState<string[]>([]);
  const [isBranchModalVisible, setBranchModalVisible] = useState(false);
  const [branchSearchQuery, setBranchSearchQuery] = useState('');
  const [isLoadingBranch, setIsLoadingBranch] = useState(false);

  // Commit info
  const [latestCommit, setLatestCommit] = useState<any>(null);

  useEffect(() => {
    loadBranches();
    loadLatestCommit();
  }, [currentBranch, activeTab]);

  const loadLatestCommit = async () => {
    try {
      const history = await log({ fs: repoData.fs, dir: repoData.dir, depth: 1 });
      if (history && history.length > 0) {
        const c = history[0];
        setLatestCommit({
          hash: c.oid.substring(0, 7),
          msg: c.commit.message.split('\n')[0],
          author: c.commit.author.name,
          timeAgo: timeAgo(new Date(c.commit.author.timestamp * 1000))
        });
      }
    } catch (e) {
      setLatestCommit(null);
    }
  };

  const loadBranches = async () => {
    try {
      const cur = await branchCurrent({ fs: repoData.fs, dir: repoData.dir });
      if (cur) setCurrentBranch(cur);
      const list = await branchList({ fs: repoData.fs, dir: repoData.dir });
      if (list.length === 0) {
        setBranches([cur || repo.branch || 'main']);
      } else {
        setBranches(list);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCheckout = async (b: string) => {
    try {
      setIsLoadingBranch(true);
      await checkout({ fs: repoData.fs, dir: repoData.dir, ref: b });
      await loadBranches();
      setBranchModalVisible(false);
    } catch (e: any) {
      Alert.alert('Checkout Failed', e.message);
    } finally {
      setIsLoadingBranch(false);
    }
  };

  const handleCreateBranch = async (name: string, isEmpty: boolean = false) => {
    if (!name.trim()) return;
    try {
      setIsLoadingBranch(true);
      
      if (isEmpty) {
        // --- Orphan Branch Trick ---
        // 1. Point HEAD to new branch
        await repoData.fs.writeFile(`${repoData.dir}/.git/HEAD`, `ref: refs/heads/${name}\n`);
        
        // 2. Erase the index
        try { await repoData.fs.unlink(`${repoData.dir}/.git/index`); } catch(e){}
        
        // 3. Clear the working directory entirely 
        const rootItems = await repoData.fs.readdir(repoData.dir);
        for(const item of rootItems) {
           if (item === '.git') continue;
           const stat = await repoData.fs.stat(`${repoData.dir}/${item}`);
           if (stat.type === 'dir' || stat.isDirectory()) {
             // We can't do recursive rmdir easily with raw FS adapter, so we'll just try to unlink it if it's empty, or use a naive clear
             try { await repoData.fs.unlink(`${repoData.dir}/${item}`); } catch(e){} 
           } else {
             try { await repoData.fs.unlink(`${repoData.dir}/${item}`); } catch(e){}
           }
        }
        
        // 4. Create an empty README
        await repoData.fs.writeFile(`${repoData.dir}/README.md`, `# ${name}\n\nThis is a brand new, empty branch.`);
        
        // 5. Stage & Commit it
        await add({ fs: repoData.fs, dir: repoData.dir, filepath: 'README.md' });
        await commit({ 
           fs: repoData.fs, 
           dir: repoData.dir, 
           message: `Initial commit on ${name}`, 
           author: { name: 'gitlane', email: 'test@gitlane.dev' }
        });

      } else {
        await branchCreate({ fs: repoData.fs, dir: repoData.dir, name: name.trim(), checkout: true });
      }

      await loadBranches();
      setCurrentBranch(name.trim());
      setBranchSearchQuery('');
      setBranchModalVisible(false);
    } catch (e: any) {
      Alert.alert('Create Branch Failed', e.message);
    } finally {
      setIsLoadingBranch(false);
    }
  };

  const filteredBranches = branches.filter(b => b.toLowerCase().includes(branchSearchQuery.toLowerCase()));
  const exactMatch = branches.find(b => b.toLowerCase() === branchSearchQuery.trim().toLowerCase());

  return (
    <View style={[styles.container, { paddingTop: 10, paddingBottom: insets.bottom }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">{repo.name}</Text>
        
        {/* Actions Menu */}
        <View style={styles.headerActions}>
          {onPull && (
            <TouchableOpacity onPress={() => onPull(currentBranch)} style={styles.actionBtn}>
              <MaterialCommunityIcons name="cloud-download" size={22} color={Palette.textPrimary} />
            </TouchableOpacity>
          )}
          {onPush && (
            <TouchableOpacity onPress={() => onPush(currentBranch)} style={styles.actionBtn}>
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

      <View style={styles.repoDetailsHeader}>
        {/* Branch Switcher */}
        <View style={styles.branchRow}>
          <TouchableOpacity style={styles.branchBadge} onPress={() => setBranchModalVisible(true)}>
            <MaterialCommunityIcons name="source-branch" size={18} color={Palette.textSecondary} />
            <Text style={styles.branchText}>{currentBranch}</Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={Palette.textSecondary} style={{marginLeft: 6}} />
          </TouchableOpacity>
        </View>

        {/* Latest Commit Info */}
        <View style={styles.commitInfoBox}>
          {latestCommit ? (
            <>
              <View style={styles.commitMsgRow}>
                <MaterialCommunityIcons name="source-commit" size={20} color={Palette.textSecondary} style={{ marginRight: 8, marginTop: 2 }} />
                <Text style={styles.commitMsg} numberOfLines={2} ellipsizeMode="tail">{latestCommit.msg}</Text>
              </View>
              <View style={styles.commitMetaBox}>
                <Text style={styles.commitAuthor} numberOfLines={1} ellipsizeMode="tail">{latestCommit.author}</Text>
                <Text style={styles.commitTime}>{latestCommit.timeAgo}</Text>
                <View style={styles.hashBadge}>
                  <Text style={styles.commitHash}>{latestCommit.hash}</Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={styles.commitSubtitle}>No commits yet</Text>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabContainerWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContainer}>
          {['Folder Structure','Changes', 'Commit History', 'Git Log', 'Merge'].map((tab) => (
            <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={[styles.tab, activeTab === tab && styles.activeTab]}>
              <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Tab Content */}
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        {activeTab === 'Folder Structure' && (
          <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
            <FolderStructureTab key={`folder-${currentBranch}`} repo={repoData} />
          </ScrollView>
        )}
        {activeTab === 'Changes' && (
          <ChangesTab key={`changes-${currentBranch}`} repo={repoData} onCommit={onCommit} />
        )}
        {activeTab === 'Commit History' && (
          <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
            <CommitHistoryTab key={`commits-${currentBranch}`} repo={repoData} />
          </ScrollView>
        )}
        {activeTab === 'Git Log' && (
          <View style={{ flex: 1, paddingBottom: 100 }}>
            <GitLogTab key={`log-${currentBranch}`} repo={repoData} />
          </View>
        )}
        {activeTab === 'Merge' && (
          <MergeTab key={`merge-${currentBranch}`} repo={repoData} onCommit={onCommit} />
        )}
      </View>

      {/* Branch Selection Modal */}
      <Modal visible={isBranchModalVisible} transparent={true} animationType="fade" onRequestClose={() => setBranchModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Switch Branch</Text>
              <TouchableOpacity onPress={() => setBranchModalVisible(false)} style={{ padding: 4 }}>
                <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
              </TouchableOpacity>
            </View>

            {isLoadingBranch && <ActivityIndicator size="small" color={Palette.primary} style={{ marginBottom: 10 }} />}

            <TextInput
              style={styles.branchSearchInput}
              placeholder="Find or create a branch..."
              placeholderTextColor={Palette.textSecondary}
              value={branchSearchQuery}
              onChangeText={setBranchSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />

            {isLoadingBranch && <ActivityIndicator size="small" color={Palette.primary} style={{ marginBottom: 10 }} />}

            <ScrollView style={{ maxHeight: 250, marginBottom: 16 }}>
              {filteredBranches.map(b => (
                <TouchableOpacity key={b} style={[styles.branchItem, currentBranch === b && styles.activeBranchItem]} onPress={() => handleCheckout(b)}>
                  <MaterialCommunityIcons name={currentBranch === b ? "check" : "source-branch"} size={18} color={currentBranch === b ? Palette.textPrimary : Palette.textSecondary} style={{ width: 20 }} />
                  <Text style={[styles.branchItemText, currentBranch === b && { fontWeight: '700' }]}>{b}</Text>
                </TouchableOpacity>
              ))}

              {branchSearchQuery.trim() !== '' && !exactMatch && (
                <>
                  <TouchableOpacity 
                    style={[styles.branchItem, { borderTopWidth: 1, borderTopColor: Palette.border, marginTop: 4, paddingTop: 12 }]} 
                    onPress={() => handleCreateBranch(branchSearchQuery)}
                  >
                    <MaterialCommunityIcons name="plus-circle-outline" size={20} color={Palette.added} style={{ width: 24 }} />
                    <View>
                      <Text style={{ color: Palette.textPrimary, fontSize: 16, fontFamily: Typography.mono }}>
                        Create branch: <Text style={{ fontWeight: 'bold' }}>{branchSearchQuery.trim()}</Text>
                      </Text>
                      <Text style={{ color: Palette.textSecondary, fontSize: 13, marginTop: 2 }}>
                        from '{currentBranch}'
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.branchItem, { marginTop: 4 }]} 
                    onPress={() => handleCreateBranch(branchSearchQuery, true)}
                  >
                    <MaterialCommunityIcons name="folder-plus-outline" size={20} color={Palette.modified} style={{ width: 24 }} />
                    <View>
                      <Text style={{ color: Palette.textPrimary, fontSize: 16, fontFamily: Typography.mono }}>
                        Create <Text style={{ fontWeight: 'bold', color: Palette.modified }}>EMPTY</Text> branch: <Text style={{ fontWeight: 'bold' }}>{branchSearchQuery.trim()}</Text>
                      </Text>
                      <Text style={{ color: Palette.textSecondary, fontSize: 13, marginTop: 2 }}>
                        Start blank with a new README.md
                      </Text>
                    </View>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16 },
  backBtn: { marginRight: 12, padding: 4 },
  headerTitle: { color: Palette.textPrimary, fontSize: 24, fontWeight: '800', flex: 1, marginRight: 12 },
  headerActions: { flexDirection: 'row', gap: 12 },
  actionBtn: { padding: 8, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border },

  repoDetailsHeader: { paddingHorizontal: 20, marginBottom: 24 },
  branchRow: { flexDirection: 'row', marginBottom: 16 },
  branchBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.surface, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: Palette.border },
  branchText: { color: Palette.textPrimary, fontSize: 14, marginLeft: 8, fontWeight: '700', fontFamily: Typography.mono },
  
  commitInfoBox: { backgroundColor: Palette.surface, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: Palette.border },
  commitMsgRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  commitSubtitle: { color: Palette.textSecondary, fontSize: 14, fontFamily: Typography.mono, textAlign: 'center', padding: 12 },
  commitMsg: { color: Palette.textPrimary, fontSize: 15, fontWeight: '600', flex: 1, lineHeight: 22 },
  commitMetaBox: { flexDirection: 'row', alignItems: 'center' },
  commitAuthor: { color: Palette.textSecondary, fontSize: 13, marginRight: 12, flexShrink: 1 },
  commitTime: { color: Palette.textSecondary, fontSize: 13, marginRight: 'auto' },
  hashBadge: { backgroundColor: Palette.background, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: Palette.border },
  commitHash: { color: Palette.textSecondary, fontSize: 12, fontFamily: Typography.mono, fontWeight: '700' },
  
  tabContainerWrapper: { borderBottomWidth: 1, borderBottomColor: Palette.border, marginBottom: 24 },
  tabContainer: { flexDirection: 'row', paddingHorizontal: 20 },
  tab: { paddingVertical: 14, marginRight: 24, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: Palette.added },
  tabText: { color: Palette.textSecondary, fontSize: 15, fontWeight: '600' },
  activeTabText: { color: Palette.textPrimary },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: Palette.surface, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: Palette.border, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { color: Palette.textPrimary, fontSize: 20, fontWeight: '800' },
  branchSearchInput: { backgroundColor: Palette.background, color: Palette.textPrimary, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, fontFamily: Typography.mono, fontSize: 16, marginBottom: 16 },
  branchItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4 },
  activeBranchItem: { backgroundColor: Palette.background },
  branchItemText: { color: Palette.textPrimary, fontSize: 16, marginLeft: 8, fontFamily: Typography.mono },
});
