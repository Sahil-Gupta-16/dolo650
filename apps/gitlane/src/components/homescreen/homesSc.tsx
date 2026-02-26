/**
 * ═══════════════════════════════════════════════════════════════════════════
 * GITLANE HOME - GIT WORKFLOW TRACE
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    GIT ARCHITECTURE OVERVIEW                            ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   ┌─────────────────────────────────────────────────────────────────┐   ║
 * ║   │                    LOCAL FILESYSTEM                             │   ║
 * ║   │                                                                 │   ║
 * ║   │   /repos/BudgetApp/                                             │   ║
 * ║   │   ├── .git/                                                     │   ║
 * ║   │   │   ├── objects/     ← Git stores ALL data here (commits,    │   ║
 * ║   │   │   │                   trees, blobs, packfiles)             │   ║
 * ║   │   │   ├── refs/         ← Branch pointers (heads/main, etc)    │   ║
 * ║   │   │   ├── index         ← Staging area (what's staged)         │   ║
 * ║   │   │   ├── HEAD          ← Current branch pointer               │   ║
 * ║   │   │   └── config        ← Remote URLs (origin = github/p2p)    │   ║
 * ║   │   │                                                             │   ║
 * ║   │   └── src/               ← Working directory (actual files)    │   ║
 * ║   │       ├── App.js                                               │   ║
 * ║   │       └── ...                                                  │   ║
 * ║   └─────────────────────────────────────────────────────────────────┘   ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    STAGING (git add) - LOCAL ONLY                        ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   USER: Selects file → taps "Stage"                                     ║
 * ║          ↓                                                              ║
 * ║   CODE: add({ fs, dir, filepath })                                      ║
 * ║          ↓                                                              ║
 * ║   GIT:  1. Reads file from working directory (src/App.js)               ║
 * ║         2. Computes SHA-1 hash of content                               ║
 * ║         3. Stores blob object in .git/objects/                          ║
 * ║         4. Updates .git/index with: filepath + SHA                      ║
 * ║          ↓                                                              ║
 * ║   RESULT: File is now "staged" - ready to commit                        ║
 * ║                                                                         ║
 * ║   NOTE: NO network call! All happens on device's local storage.         ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    COMMIT (git commit) - LOCAL ONLY                      ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   USER: Types message → taps "Commit"                                   ║
 * ║          ↓                                                              ║
 * ║   CODE: commit({ fs, dir, message, author })                            ║
 * ║          ↓                                                              ║
 * ║   GIT:  1. Reads .git/index (staged files)                              ║
 * ║         2. Creates tree object (directory structure)                    ║
 * ║         3. Creates commit object with:                                  ║
 * ║            - tree SHA                                                   ║
 * ║            - parent commit SHA                                          ║
 * ║            - author info                                                ║
 * ║            - message                                                    ║
 * ║         4. Stores commit in .git/objects/                               ║
 * ║         5. Updates .git/refs/heads/main to new commit SHA               ║
 * ║          ↓                                                              ║
 * ║   RESULT: New commit created LOCALLY                                    ║
 * ║                                                                         ║
 * ║   NOTE: NO network call! Commit exists only on your device.             ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    PUSH (git push) - NETWORK CALL                        ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   USER: Taps "Push"                                                     ║
 * ║          ↓                                                              ║
 * ║   CODE: push({ fs, dir, branch })                                       ║
 * ║          ↓                                                              ║
 * ║   GIT:  1. Reads .git/config for remote.origin.url                      ║
 * ║         2. Determines what commits to send (local vs remote diff)       ║
 * ║         3. Creates packfile with missing objects                        ║
 * ║         4. HTTP POST to remote.origin.url                               ║
 * ║          ↓                                                              ║
 * ║   ╔═════════════════════════════════════════════════════════════════╗   ║
 * ║   ║  IF origin = GitHub (https://github.com/user/repo.git)         ║   ║
 * ║   ║  → Sends to GitHub servers                                     ║   ║
 * ║   ║  → Requires auth token                                         ║   ║
 * ║   ╚═════════════════════════════════════════════════════════════════╝   ║
 * ║   ╔═════════════════════════════════════════════════════════════════╗   ║
 * ║   ║  IF origin = P2P (http://10.10.x.x:7878/repo.git)              ║   ║
 * ║   ║  → Sends to another device on local network                    ║   ║
 * ║   ║  → NO auth required (trusted local network)                    ║   ║
 * ║   ║  → Server runs in packages/p2p/src/host.ts                     ║   ║
 * ║   ╚═════════════════════════════════════════════════════════════════╝   ║
 * ║          ↓                                                              ║
 * ║   RESULT: Commits now on remote server                                  ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    PULL (git pull) - NETWORK CALL                        ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   USER: Taps "Pull"                                                     ║
 * ║          ↓                                                              ║
 * ║   CODE: pull({ fs, dir, ref, author })                                  ║
 * ║          ↓                                                              ║
 * ║   GIT:  1. Reads .git/config for remote.origin.url                      ║
 * ║         2. HTTP GET to fetch remote commits                             ║
 * ║         3. Receives packfile with new objects                           ║
 * ║         4. Stores objects in .git/objects/                              ║
 * ║         5. Updates .git/refs/remotes/origin/main                        ║
 * ║         6. Merges remote changes into local branch                      ║
 * ║          ↓                                                              ║
 * ║   RESULT: Local repo now has remote commits                             ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    WHY SET ORIGIN FOR P2P?                               ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   When you clone from GitHub:                                           ║
 * ║   → git clone https://github.com/user/repo.git                          ║
 * ║   → Git AUTOMATICALLY sets:                                             ║
 * ║      remote.origin.url = https://github.com/user/repo.git               ║
 * ║   → So "git push" knows where to send commits                           ║
 * ║                                                                         ║
 * ║   When you clone from P2P:                                              ║
 * ║   → git clone http://10.10.x.x:7878/repo.git                            ║
 * ║   → Git AUTOMATICALLY sets:                                             ║
 * ║      remote.origin.url = http://10.10.x.x:7878/repo.git                 ║
 * ║   → So "git push" sends to the P2P device                               ║
 * ║                                                                         ║
 * ║   When you HOST a repo via P2P:                                         ║
 * ║   → Your repo may not have origin set (local-only repo)                 ║
 * ║   → We ADD origin so you can receive pushes from others                 ║
 * ║   → git addRemote({ remote: 'origin', url: 'http://...' })              ║
 * ║                                                                         ║
 * ║   This allows:                                                          ║
 * ║   - Other devices to clone from you                                     ║
 * ║   - Other devices to push to you (you receive their commits)            ║
 * ║   - You can push to yourself (if needed)                                ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 * 
 * ╔═════════════════════════════════════════════════════════════════════════╗
 * ║                    STATUS MATRIX - LOCAL ONLY                            ║
 * ╠═════════════════════════════════════════════════════════════════════════╣
 * ║                                                                         ║
 * ║   statusMatrix({ fs, dir }) returns array of [filepath, head, workdir, stage]
 * ║                                                                         ║
 * ║   head:    0=file not in last commit, 1=file in last commit             ║
 * ║   workdir: 0=deleted, 1=unchanged, 2=modified/new                       ║
 * ║   stage:   0=unstaged, 1=staged same as head, 2=staged with changes     ║
 * ║                                                                         ║
 * ║   Example:                                                              ║
 * ║   ['src/App.js', 1, 2, 1] → Modified but not staged (workdir=2, stage=1)║
 * ║   ['src/App.js', 1, 2, 2] → Modified and staged (stage=2)               ║
 * ║   ['src/new.js',  0, 2, 0] → New untracked file (head=0)                ║
 * ║                                                                         ║
 * ║   This is what makes the home screen SLOW - it scans every file!        ║
 * ║                                                                         ║
 * ╚═════════════════════════════════════════════════════════════════════════╝
 */

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp, FadeOutDown } from 'react-native-reanimated';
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
            const current = await branchCurrent({ fs: repoData.fs, dir: repoData.dir });
            if (current) branch = current;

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

  // ═══════════════════════════════════════════════════════════════════════
  // COMMIT - Creates commit LOCALLY in .git/objects/
  // ═══════════════════════════════════════════════════════════════════════
  const handleCommitRepo = async (repoName: string, message: string) => {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('[COMMIT] Starting commit for repo:', repoName);
    console.log('[COMMIT] Message:', message);
    
    try {
      const repo = getRepo(repoName);
      console.log('[COMMIT] Local repo path:', repo.dir);
      console.log('[COMMIT] Creating commit object in .git/objects/...');
      
      await commit({
        fs: repo.fs,
        dir: repo.dir,
        message,
        author: { name: user?.name || user?.login || 'gitlane', email: `${user?.login || 'test'}@gitlane.dev` },
      });
      
      console.log('[COMMIT] ✓ Commit created LOCALLY');
      console.log('[COMMIT] ✓ .git/refs/heads/main updated');
      console.log('[COMMIT] NO network call - commit only on this device');
      console.log('═══════════════════════════════════════════════════════════');
      
      loadRepos();
    } catch (e) {
      console.error('[COMMIT] ✗ Failed:', e);
    }
  };

// ═══════════════════════════════════════════════════════════════════════
// PUSH - Sends commits to remote (GitHub or P2P)
// ═══════════════════════════════════════════════════════════════════════
const handlePushRepo = async (repoName: string, branchName: string) => {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('[PUSH] Starting push for repo:', repoName);
  console.log('[PUSH] Branch:', branchName);
  
  try {
    const repo = getRepo(repoName);
    console.log('[PUSH] Local repo path:', repo.dir);
    
    const remotes = await git.listRemotes({ fs: repo.fs, dir: repo.dir });
    console.log('[PUSH] Remotes found:', remotes);
    
    if (remotes.length === 0) {
      console.log('[PUSH] ✗ No remote configured');
      Alert.alert('No Remote Configured', 'This repository has no remote URL...');
      return;
    }
    
    const remoteUrl = remotes[0].url;
    const isGitHub = remoteUrl.includes('github.com');
    
    console.log('[PUSH] Remote URL:', remoteUrl);
    console.log('[PUSH] Is GitHub?', isGitHub);
    
    if (isGitHub) {
      console.log('[PUSH] → Pushing to GitHub (requires auth)');
      const token = await getStoredToken();
      if (!token) {
        console.log('[PUSH] ✗ No GitHub token');
        throw new Error("Not logged in to GitHub!");
      }
      
      console.log('[PUSH] HTTP POST to:', remoteUrl);
      await push({
        fs: repo.fs,
        dir: repo.dir,
        branch: branchName,
        onAuth: () => ({ username: token, password: 'x-oauth-basic' })
      });
      console.log('[PUSH] ✓ Pushed to GitHub');
    } else {
      console.log('[PUSH] → Pushing to P2P server (no auth needed)');
      console.log('[PUSH] HTTP POST to:', remoteUrl);
      console.log('[PUSH] Local fs/dir:', repo.dir, branchName);
      
      await push({
        fs: repo.fs,
        dir: repo.dir,
        branch: branchName
      });
      console.log('[PUSH] ✓ Pushed to P2P server');
    }
    
    console.log('[PUSH] ✓ Complete - commits sent to remote');
    console.log('═══════════════════════════════════════════════════════════');
    Alert.alert('Success', `Successfully pushed branch '${branchName}'!`);
  } catch (e: any) {
    console.log(e)
  }
};



  // ═══════════════════════════════════════════════════════════════════════
  // PULL - Fetches commits from remote (GitHub or P2P)
  // ═══════════════════════════════════════════════════════════════════════
  const handlePullRepo = async (repoName: string, branchName: string) => {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('[PULL] Starting pull for repo:', repoName);
    console.log('[PULL] Branch:', branchName);
    
    try {
      const repo = getRepo(repoName);
      console.log('[PULL] Local repo path:', repo.dir);
      
      const remotes = await git.listRemotes({ fs: repo.fs, dir: repo.dir });
      console.log('[PULL] Remotes found:', remotes);
      
      if (remotes.length === 0) {
        console.log('[PULL] ✗ No remote configured');
        Alert.alert(
          'No Remote Configured', 
          'This repository has no remote URL. It was likely cloned locally via P2P.\n\nP2P-cloned repos are local-only and cannot pull from a remote server.'
        );
        return;
      }
      
      const remoteUrl = remotes[0].url;
      const isGitHub = remoteUrl.includes('github.com');
      
      console.log('[PULL] Remote URL:', remoteUrl);
      console.log('[PULL] Is GitHub?', isGitHub);
      
      let res;
      if (isGitHub) {
        console.log('[PULL] → Pulling from GitHub (requires auth)');
        const token = await getStoredToken();
        if (!token) {
          console.log('[PULL] ✗ No GitHub token');
          throw new Error("Not logged in to GitHub!");
        }
        
        console.log('[PULL] HTTP GET to:', remoteUrl);
        res = await pullWithConflictDetection({
          fs: repo.fs,
          dir: repo.dir,
          ref: branchName,
          author: { name: user?.name || user?.login || 'gitlane', email: `${user?.login || 'test'}@gitlane.dev` },
          onAuth: () => ({ username: token, password: 'x-oauth-basic' })
        });
        console.log('[PULL] ✓ Pulled from GitHub');
      } else {
        console.log('[PULL] → Pulling from P2P server (no auth needed)');
        console.log('[PULL] HTTP GET to:', remoteUrl);
        
        res = await pullWithConflictDetection({
          fs: repo.fs,
          dir: repo.dir,
          ref: branchName,
          author: { name: user?.name || user?.login || 'gitlane', email: `${user?.login || 'test'}@gitlane.dev` }
        });
        console.log('[PULL] ✓ Pulled from P2P server');
      }
      
      if (res.status === 'conflict') {
        console.log('[PULL] ⚠ Merge conflicts detected');
        Alert.alert('Merge Conflict Detected!', `Conflicts were found during pull. Please navigate to the 'Merge' tab to resolve them.`);
      } else {
        console.log('[PULL] ✓ Complete - commits fetched and merged');
        console.log('═══════════════════════════════════════════════════════════');
        Alert.alert('Success', `Successfully pulled branch '${branchName}'!`);
      }
      loadRepos();
    } catch (e: any) {
      console.error('[PULL] ✗ Failed:', e?.message || e);
      Alert.alert('Pull Failed', e?.message || 'Pull failed');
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
  sectionLabel: { color: Palette.textSecondary, marginBottom: 16,padding:10, fontSize: 12, letterSpacing: 1.5, fontWeight: 'bold' },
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
});
