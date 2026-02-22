import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl, Pressable, Modal, TextInput } from 'react-native';
import { BlurView } from 'expo-blur';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, FadeInDown, FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

import { createRepo, getRepo, listRepos, deleteRepo } from '@repo/repo-fs';
import { clone, pullWithConflictDetection, add, commit, push, init, branchCurrent, statusMatrix, log as gitLog } from '@repo/gitlib';
import { getStoredToken, getStoredUser, GitHubUser } from '@repo/auth';
import * as git from 'isomorphic-git';

function timeAgo(date: Date) {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";

  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " year" + (Math.floor(interval) === 1 ? "" : "s") + " ago";

  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " month" + (Math.floor(interval) === 1 ? "" : "s") + " ago";

  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " day" + (Math.floor(interval) === 1 ? "" : "s") + " ago";

  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " hour" + (Math.floor(interval) === 1 ? "" : "s") + " ago";

  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + " minute" + (Math.floor(interval) === 1 ? "" : "s") + " ago";

  return Math.floor(seconds) + " seconds ago";
}

import NewRepo from '../features/NewRepo';
import P2PSharing from '../features/p2psharig';
import ImportRepo from '../features/clonerepo';
import ProfileModal from '../features/ProfileModal';
import FolderScreen from '../folderstruct/folderscreen';

export default function GitLaneHome() {
  const insets = useSafeAreaInsets();
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [repos, setRepos] = useState<any[]>([]);
  const [activeModal, setActiveModal] = useState<'p2p' | 'clone' | 'new' | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<any>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [user, setUser] = useState<GitHubUser | null>(null);

  // New state to prompt for remote URL before push/pull if missing
  const [remotePrompt, setRemotePrompt] = useState<{ repoName: string, branchName: string, action: 'push' | 'pull' } | null>(null);
  const [remotePromptUrl, setRemotePromptUrl] = useState('');

  useEffect(() => {
    getStoredUser().then(setUser);
  }, []);

  const loadRepos = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    try {
      const dirNames = listRepos();
      const loadedRepos = await Promise.all(
        dirNames.map(async (name, index) => {
          let branch = "main";
          let lastCommit = "No commits yet";
          let isClean = true;
          let originType = 'local';
          let originName = 'Local Repo';
          let originIcon = 'folder-outline';
          let originColor = Palette.textSecondary;

          try {
            const repoData = getRepo(name);

            // Branch
            try {
              const current = await branchCurrent({ fs: repoData.fs, dir: repoData.dir });
              if (current) branch = current;
            } catch (e) {
              // Ignore if HEAD not found or empty repo
            }

            // Commits
            try {
              const history = await gitLog({ fs: repoData.fs, dir: repoData.dir, depth: 1 });
              if (history && history.length > 0) {
                lastCommit = timeAgo(new Date(history[0].commit.author.timestamp * 1000));
              }
            } catch (e) {
              // Ignore git log errors for new/empty repos
            }

            // Status (Clean/Modified)
            try {
              const matrix = await statusMatrix({ fs: repoData.fs, dir: repoData.dir });
              isClean = !matrix.some((row) => {
                const head = row[1], workdir = row[2], stage = row[3];
                return head !== workdir || head !== stage;
              });
            } catch (e) {
              // statusMatrix might throw if no commits
              isClean = true;
            }

            // Origin Type
            try {
              const remoteUrl = await git.getConfig({ fs: repoData.fs, dir: repoData.dir, path: 'remote.origin.url' });
              if (remoteUrl) {
                if (remoteUrl.includes('github.com')) {
                  originType = 'github';
                  originName = 'GitHub Cloned';
                  originIcon = 'github';
                  originColor = '#ffffff';
                } else if (remoteUrl.startsWith('http://')) {
                  originType = 'p2p';
                  originName = 'P2P Synced';
                  originIcon = 'wifi-sync';
                  originColor = Palette.primary;
                }
              }
            } catch (e) {
              // no remote set
            }

          } catch (repoErr) {
            console.error(`Error loading state for ${name}`, repoErr);
          }

          return {
            id: String(index),
            name: name,
            branch: branch,
            status: isClean ? "clean" : "modified",
            lastCommit: lastCommit,
            path: `users/gitlane/${name}`,
            originType,
            originName,
            originIcon,
            originColor,
            color: '#58a6ff'
          };
        })
      );
      setRepos(loadedRepos);
    } catch (e) {
      console.error("Failed to load repos", e);
    } finally {
      if (isRefresh) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  const handleCreateRepo = async (name: string) => {
    try {
      const repo = createRepo(name);
      await init({ fs: repo.fs, dir: repo.dir, defaultBranch: 'main' });
      await loadRepos();
    } catch (e) {
      console.error(e);
      Alert.alert("Error Initialization", "Failed to init empty repository.");
    }
  };

  const handleCloneRepo = async (url: string) => {
    try {
      const parts = url.split('/');
      let name = parts[parts.length - 1].replace('.git', '');
      const repo = createRepo(name);
      const token = await getStoredToken();
      await clone({
        fs: repo.fs,
        dir: repo.dir,
        url,
        ...(token ? { onAuth: () => ({ username: token, password: 'x-oauth-basic' }) } : {}),
      });
      loadRepos();
    } catch (e) {
      console.error(e);
      throw e; // throw to ui
    }
  };

  const handleCommitRepo = async (repoName: string, message: string) => {
    try {
      const repo = getRepo(repoName);
      await commit({
        fs: repo.fs,
        dir: repo.dir,
        message,
        author: { name: user?.name || user?.login || 'gitlane', email: `${user?.login || 'test'}@gitlane.dev` },
      });
      loadRepos();
    } catch (e) {
      console.error(e);
    }
  };

  const handlePushRepo = async (repoName: string, branchName: string) => {
    try {
      const repo = getRepo(repoName);
      const remotes = await git.listRemotes({ fs: repo.fs, dir: repo.dir });

      if (remotes.length === 0) {
        setRemotePrompt({ repoName, branchName, action: 'push' });
        return;
      }

      const token = await getStoredToken();
      if (!token) throw new Error("Not logged in to GitHub!");

      Alert.alert('Pushing...', `Pushing branch '${branchName}' to ${remotes[0].remote}`);

      await push({
        fs: repo.fs,
        dir: repo.dir,
        branch: branchName,
        onAuth: () => ({ username: token, password: 'x-oauth-basic' })
      });

      Alert.alert('Success', `Successfully pushed branch '${branchName}'!`);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Push Failed', e.message);
    }
  };

  const handlePullRepo = async (repoName: string, branchName: string) => {
    try {
      const repo = getRepo(repoName);
      const remotes = await git.listRemotes({ fs: repo.fs, dir: repo.dir });

      if (remotes.length === 0) {
        setRemotePrompt({ repoName, branchName, action: 'pull' });
        return;
      }

      const token = await getStoredToken();

      Alert.alert('Pulling...', `Pulling branch '${branchName}' from ${remotes[0].remote}`);

      const res = await pullWithConflictDetection({
        fs: repo.fs,
        dir: repo.dir,
        ref: branchName,
        author: { name: user?.name || user?.login || 'gitlane', email: `${user?.login || 'test'}@gitlane.dev` },
        ...(token ? { onAuth: () => ({ username: token, password: 'x-oauth-basic' }) } : {})
      });
      if (res.status === 'conflict') {
        Alert.alert('Merge Conflict Detected!', `Conflicts were found during pull. Please navigate to the 'Merge' tab to resolve them.`);
      } else {
        Alert.alert('Success', `Successfully pulled branch '${branchName}'!`);
      }
      loadRepos();
    } catch (e: any) {
      console.error(e);
      Alert.alert('Pull Failed', e.message);
    }
  };

  const handleSetRemoteAndProceed = async () => {
    if (!remotePrompt || !remotePromptUrl.trim()) return;
    try {
      const { repoName, branchName, action } = remotePrompt;
      const repo = getRepo(repoName);
      await git.addRemote({ fs: repo.fs, dir: repo.dir, remote: 'origin', url: remotePromptUrl.trim() });

      const currentAction = action;
      setRemotePrompt(null);
      setRemotePromptUrl('');

      if (currentAction === 'push') {
        await handlePushRepo(repoName, branchName);
      } else {
        await handlePullRepo(repoName, branchName);
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not add remote to repository.");
    }
  };

  const handleDeleteRepo = (repoName: string) => {
    try {
      deleteRepo(repoName);
      setSelectedRepo(null);
      loadRepos();
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle helper to prevent accidental double-taps
  const toggleFab = () => setIsFabOpen(!isFabOpen);

  const openModal = (modal: 'p2p' | 'clone' | 'new') => {
    setActiveModal(modal);
    setIsFabOpen(false);
  };

  if (selectedRepo) {
    return (
      <FolderScreen
        repo={selectedRepo}
        onBack={() => setSelectedRepo(null)}
        onCommit={(msg: string) => handleCommitRepo(selectedRepo.name, msg)}
        onPush={(branchName: string) => handlePushRepo(selectedRepo.name, branchName)}
        onPull={(branchName: string) => handlePullRepo(selectedRepo.name, branchName)}
        onDelete={() => handleDeleteRepo(selectedRepo.name)}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: Palette.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 12, paddingBottom: insets.bottom + 100, paddingHorizontal: 20 }
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadRepos(true)}
            tintColor={Palette.textSecondary}
            colors={[Palette.primary]}
          />
        }
      >
        {/* 1. Header */}
        <Animated.View entering={FadeInDown.duration(600)} style={styles.header}>
          <View>
            <Text style={styles.title}>GitLane</Text>
            {user ? (
              <Animated.Text entering={FadeInDown.delay(200)} style={styles.greeting}>
                Welcome back, <Text style={styles.greetingName}>{user.name || user.login}</Text>
              </Animated.Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity
              style={styles.headerIconBtn}
              onPress={() => setShowProfile(true)}
              activeOpacity={0.7}
            >
              {user?.avatar_url ? (
                <Animated.Image source={{ uri: user.avatar_url }} style={styles.avatarImg} />
              ) : (
                <MaterialCommunityIcons name="account-circle-outline" size={26} color={Palette.textSecondary} />
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* 2. P2P Sync Banner 
        <Animated.View entering={FadeInRight.delay(200).duration(800)}>
          <TouchableOpacity style={styles.p2pBanner} activeOpacity={0.9}>
            <View style={styles.p2pIconBg}>
              <MaterialCommunityIcons name="wifi-sync" size={24} color={Palette.textOnAction} />
            </View>
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.p2pTitle}>Host Offline Sync</Text>
              <Text style={styles.p2pSub}>Sync via Local Hotspot </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={Palette.textOnAction} />
          </TouchableOpacity>
        </Animated.View> */}

        {/* 3. Repo List [cite: 148] */}
        <Text style={styles.sectionLabel}>REPOSITORIES</Text>

        {repos.map((repo, index) => (
          <Animated.View
            key={repo.id}
            entering={FadeInDown.delay(100 * index).duration(600)}
          >
            <TouchableOpacity style={styles.repoCard} activeOpacity={0.7} onPress={() => setSelectedRepo(repo)}>
              <View style={styles.repoHeaderRow}>
                <Text style={styles.repoName}>{repo.name}</Text>
                <View style={[styles.originBadge, { borderColor: repo.originColor + '44' }]}>
                  <MaterialCommunityIcons name={repo.originIcon} size={14} color={repo.originColor} style={{ marginRight: 4 }} />
                  <Text style={[styles.originText, { color: repo.originColor }]}>{repo.originName}</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <View style={[styles.branchBadge, { backgroundColor: repo.color + '22' }]}>
                  <Text style={[styles.branchText, { color: repo.color }]}>{repo.branch}</Text>
                </View>

                <View style={styles.statusIndicator}>
                  <View style={[styles.dot, { backgroundColor: repo.status === 'clean' ? Palette.added : Palette.modified }]} />
                  <Text style={styles.pathText}>{repo.status === 'clean' ? 'Ready' : 'Changes'}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <MaterialCommunityIcons name="source-commit" size={14} color={Palette.textSecondary} style={{ marginRight: 6 }} />
                <Text style={styles.commitText}>{repo.lastCommit}</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </ScrollView>

      {/* Background Blur Overlay when FAB is open */}
      {isFabOpen && (
        <Animated.View
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(200)}
          style={StyleSheet.absoluteFill}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsFabOpen(false)}>
            <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
          </Pressable>
        </Animated.View>
      )}

      {/* 4. FAB Menu [Matches Image UX] */}
      <View style={[styles.fabWrapper, { bottom: insets.bottom + 20 }]}>
        {isFabOpen && (
          <View style={styles.fabMenu}>

            <Animated.View entering={FadeInUp.delay(50).duration(300)} exiting={FadeOutDown.duration(200)}>
              <TouchableOpacity style={styles.fabMenuItem} onPress={() => openModal('p2p')}>
                <Text style={styles.fabMenuText}>P2P sharing</Text>
                <View style={styles.fabMenuIcon}>
                  <MaterialCommunityIcons name="wifi" size={20} color={Palette.textOnAction} />
                </View>
              </TouchableOpacity>
            </Animated.View>
            <Animated.View entering={FadeInUp.duration(300)} exiting={FadeOutDown.duration(200)}>
              <TouchableOpacity style={styles.fabMenuItem} onPress={() => openModal('clone')}>
                <Text style={styles.fabMenuText}>Clone Repo</Text>
                <View style={styles.fabMenuIcon}>
                  <MaterialCommunityIcons name="download" size={20} color={Palette.textOnAction} />
                </View>
              </TouchableOpacity>
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(50).duration(300)} exiting={FadeOutDown.duration(200)}>
              <TouchableOpacity style={styles.fabMenuItem} onPress={() => openModal('new')}>
                <Text style={styles.fabMenuText}>New Repo</Text>
                <View style={styles.fabMenuIcon}>
                  <MaterialCommunityIcons name="plus" size={20} color={Palette.textOnAction} />
                </View>
              </TouchableOpacity>
            </Animated.View>


          </View>
        )}
        <TouchableOpacity style={styles.fab} onPress={toggleFab} activeOpacity={0.8}>
          <MaterialCommunityIcons name={isFabOpen ? "close" : "plus"} size={32} color={Palette.textOnAction} />
        </TouchableOpacity>
      </View>

      {/* Modals */}
      <P2PSharing visible={activeModal === 'p2p'} onClose={() => setActiveModal(null)} onRepoCloned={() => loadRepos()} />
      <ImportRepo visible={activeModal === 'clone'} onClose={() => setActiveModal(null)} onClone={handleCloneRepo} />
      <NewRepo visible={activeModal === 'new'} onClose={() => setActiveModal(null)} onCreate={handleCreateRepo} />
      <ProfileModal
        visible={showProfile}
        onClose={() => setShowProfile(false)}
        onCloneRepo={handleCloneRepo}
      />

      {/* Remote Prompt Modal for P2P/Local repos */}
      <Modal visible={!!remotePrompt} transparent={true} animationType="fade" onRequestClose={() => setRemotePrompt(null)}>
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeInUp.duration(300)} style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Cloud Remote URL</Text>
            <Text style={[styles.sectionLabel, { padding: 0, marginTop: 10, textTransform: 'none', color: Palette.textSecondary }]}>
              To {remotePrompt?.action} this repository, please configure a cloud remote (like a GitHub URL).
            </Text>

            <TextInput
              style={[styles.input, { marginTop: 20 }]}
              placeholder="https://github.com/user/project.git"
              placeholderTextColor={Palette.textSecondary}
              value={remotePromptUrl}
              onChangeText={setRemotePromptUrl}
              autoCapitalize="none"
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 }}>
              <TouchableOpacity onPress={() => { setRemotePrompt(null); setRemotePromptUrl(''); }} style={{ padding: 12, marginRight: 8 }}>
                <Text style={{ color: Palette.textSecondary, fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSetRemoteAndProceed}
                style={{ backgroundColor: remotePromptUrl ? Palette.primary : Palette.surface, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, borderWidth: remotePromptUrl ? 0 : 1, borderColor: Palette.border }}
                disabled={!remotePromptUrl.trim()}
              >
                <Text style={{ color: remotePromptUrl ? '#fff' : Palette.textSecondary, fontWeight: '800' }}>
                  Save & {remotePrompt?.action === 'push' ? 'Push' : 'Pull'}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { color: Palette.textPrimary, fontSize: 28, fontWeight: '800' },
  headerIconBtn: { padding: 4, marginLeft: 4 },
  avatarImg: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: Palette.border },
  greeting: { color: Palette.textSecondary, fontSize: 16, marginTop: 6, fontWeight: '500' },
  greetingName: { color: Palette.textPrimary, fontWeight: '700' },
  scrollContent: {},
  p2pBanner: {
    backgroundColor: Palette.primary,
    padding: 16,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  p2pIconBg: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 14 },
  p2pTitle: { color: Palette.textOnAction, fontWeight: '700', fontSize: 16 },
  p2pSub: { color: Palette.textOnAction, fontSize: 12, opacity: 0.8 },
  sectionLabel: { color: Palette.textSecondary, marginBottom: 16, padding: 10, fontSize: 12, letterSpacing: 1.5, fontWeight: 'bold' },
  repoCard: {
    backgroundColor: Palette.surface,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#30363d',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4
  },
  repoHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  repoName: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', flex: 1, marginRight: 8 },
  originBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.background, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
  originText: { fontSize: 11, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  branchBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, marginRight: 12 },
  branchText: { fontSize: 12, fontWeight: '800', fontFamily: Typography.mono },
  statusIndicator: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.background, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  pathText: { color: Palette.textSecondary, fontSize: 12, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: Palette.border },
  commitText: { color: Palette.textSecondary, fontSize: 13, fontWeight: '500' },
  fabWrapper: { position: 'absolute', right: 24, alignItems: 'flex-end' },
  fabMenu: { marginBottom: 16, alignItems: 'flex-end' },
  fabMenuItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  fabMenuText: { color: Palette.textPrimary, marginRight: 12, fontSize: 14, fontWeight: '700', backgroundColor: Palette.elevated, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, overflow: 'hidden' },
  fabMenuIcon: { backgroundColor: Palette.surface, width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: Palette.border },
  fab: {
    backgroundColor: Palette.primary,
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: Palette.primary,
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: Palette.surface, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: Palette.border },
  modalTitle: { color: Palette.textPrimary, fontSize: 20, fontWeight: '800' },
  input: { backgroundColor: Palette.background, borderWidth: 1, borderColor: Palette.border, borderRadius: 12, padding: 16, color: Palette.textPrimary },
});
