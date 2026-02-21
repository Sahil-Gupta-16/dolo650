import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInRight, FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

import NewRepo from '../features/NewRepo';
import P2PSharing from '../features/p2psharig';
import ImportRepo from '../features/clonerepo';
import FolderScreen from '../folderstruct/folderscreen';

// Expanded simulated data representing your technical plan [cite: 92, 144]
const REPO_DATA = [
  { id: '1', name: "GitLane/gitlane-monorepo", branch: "main", status: "clean", lastCommit: "users/bammit 2 hours ago", path: "users/banana-ai/projects", color: '#58a6ff' },
  { id: '2', name: "Banana-AI/prompt-library", branch: "dev", status: "modified", lastCommit: "Last commit 2 hours ago", path: "dev", color: '#d29922' },
  { id: '3', name: "GitLane-docs", branch: "master", status: "modified", lastCommit: "Last commit 2 hours ago", path: "", color: '#bc8cff' },
  { id: '4', name: "GitLane-website", branch: "staging", status: "clean", lastCommit: "Last commit 2 hours ago", path: "", color: '#7ee787' },
  { id: '5', name: "Local/Compiler-Lab", branch: "lab-4", status: "modified", lastCommit: "Add syntax analyzer", path: "src/parser", color: '#ff7b72' },
  { id: '6', name: "OS/Shell-Project", branch: "main", status: "clean", lastCommit: "Implement pipes", path: "bin/", color: '#58a6ff' },
];

export default function GitLaneHome() {
  const insets = useSafeAreaInsets();
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'p2p' | 'clone' | 'new' | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<any>(null);

  // Toggle helper to prevent accidental double-taps
  const toggleFab = () => setIsFabOpen(!isFabOpen);

  const openModal = (modal: 'p2p' | 'clone' | 'new') => {
    setActiveModal(modal);
    setIsFabOpen(false);
  };

  if (selectedRepo) {
    return <FolderScreen repo={selectedRepo} onBack={() => setSelectedRepo(null)} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: Palette.background }]}>
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContent, 
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 100, paddingHorizontal: 20 }
        ]} 
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Header [cite: 144] */}
        <Animated.View entering={FadeInDown.duration(600)} style={styles.header}>
          <Text style={styles.title}>GitLane</Text>
          <TouchableOpacity style={styles.profileCircle}>
            <MaterialCommunityIcons name="account-circle-outline" size={26} color={Palette.textSecondary} />
          </TouchableOpacity>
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
        <Text style={styles.sectionLabel}>RECENT REPOSITORIES</Text>
        
        {REPO_DATA.map((repo, index) => (
          <Animated.View 
            key={repo.id} 
            entering={FadeInDown.delay(100 * index).duration(600)}
          >
            <TouchableOpacity style={styles.repoCard} activeOpacity={0.7} onPress={() => setSelectedRepo(repo)}>
              <Text style={styles.repoName}>{repo.name}</Text>
              
              <View style={styles.metaRow}>
                <View style={[styles.branchBadge, { backgroundColor: repo.color + '22' }]}>
                  <Text style={[styles.branchText, { color: repo.color }]}>{repo.branch}</Text>
                </View>
                
                <View style={styles.statusIndicator}>
                  <View style={[styles.dot, { backgroundColor: repo.status === 'clean' ? Palette.added : Palette.modified }]} />
                  <Text style={styles.pathText}>{repo.path || 'root'}</Text>
                </View>
              </View>

              <Text style={styles.commitText}>{repo.lastCommit}</Text>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </ScrollView>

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
      <P2PSharing visible={activeModal === 'p2p'} onClose={() => setActiveModal(null)} />
      <ImportRepo visible={activeModal === 'clone'} onClose={() => setActiveModal(null)} />
      <NewRepo visible={activeModal === 'new'} onClose={() => setActiveModal(null)} />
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
  title: { color: Palette.textPrimary, fontSize: 24, fontWeight: '800' },
  profileCircle: { padding: 4 },
  scrollContent: { },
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
  sectionLabel: { color: Palette.textSecondary, marginBottom: 16, fontSize: 12, letterSpacing: 1.5, fontWeight: 'bold' },
  repoCard: {
    backgroundColor: Palette.surface,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 16,
  },
  repoName: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  branchBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, marginRight: 12 },
  branchText: { fontSize: 12, fontWeight: '800', fontFamily: Typography.mono },
  statusIndicator: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  pathText: { color: Palette.textSecondary, fontSize: 12 },
  commitText: { color: Palette.textSecondary, fontSize: 13, opacity: 0.6 },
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
  }
});