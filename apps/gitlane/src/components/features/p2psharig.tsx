import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';
import QRCode from 'react-native-qrcode-svg';
import { Palette } from '../../../Theme';
import { listRepos, getRepo, createRepo } from '@repo/repo-fs';
import { clone } from '@repo/gitlib';
import { startHosting, useScanSession, HostResult } from '@repo/p2p';
import * as git from 'isomorphic-git';

type RepoInfo = {
  name: string;
  branch: string;
};

type Mode = 'menu' | 'selectRepo' | 'hosting' | 'scanning' | 'cloning';

export default function P2PSharing({ visible, onClose, onRepoCloned }: { 
  visible?: boolean; 
  onClose?: () => void;
  onRepoCloned?: () => void;
}) {
  const [mode, setMode] = useState<Mode>('menu');
  const [repos, setRepos] = useState<RepoInfo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);
  const [hostResult, setHostResult] = useState<HostResult | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  
  const stopRef = useRef<(() => void) | null>(null);
  const { Scanner, result } = useScanSession();

  const log = (msg: string) => {
        setLogs(prev => [...prev, msg]);
  };

  useEffect(() => {
    if (visible) {
      setMode('menu');
      setLogs([]);
      setHostResult(null);
      setSelectedRepo(null);
      setScanError(null);
    } else {
      // Cleanup when modal is hidden
      if (stopRef.current) {
                stopRef.current();
        stopRef.current = null;
      }
    }
  }, [visible]);

  // Ensure cleanup on component unmount
  useEffect(() => {
    return () => {
      if (stopRef.current) {
                stopRef.current();
        stopRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mode === 'selectRepo') {
      loadRepos();
    }
  }, [mode]);

  useEffect(() => {
    result.then(r => {
      if (r.success && r.url) {
        setMode('cloning');
        doClone(r.url);
      } else if (!r.success) {
        setScanError(r.error || 'Scan failed');
        setMode('scanning');
      }
    });
  }, [result]);

  const loadRepos = async () => {
    setBusy(true);
    try {
      const dirNames = listRepos();
      const repoInfos: RepoInfo[] = await Promise.all(
        dirNames.map(async (name) => {
          try {
            const repo = getRepo(name);
            const branch = await git.currentBranch({ fs: repo.fs, dir: repo.dir, fullname: false });
            return { name, branch: branch || 'main' };
          } catch {
            return { name, branch: 'main' };
          }
        })
      );
      setRepos(repoInfos);
    } catch (e) {
      log('Failed to load repos');
    } finally {
      setBusy(false);
    }
  };

  const startHost = async (repoName: string) => {
    setBusy(true);
    setMode('hosting');
    setSelectedRepo(repoName);
    log(`Starting host for ${repoName}...`);
    
    try {
      const repo = getRepo(repoName);
      const r = await startHosting({ git, fs: repo.fs, dir: repo.dir, name: repoName });
      stopRef.current = r.stop;
      setHostResult(r);
      log(`Hosting at ${r.url}`);
      if (r.hotspotNote) log(r.hotspotNote);
    } catch (e: any) {
      log(`Failed: ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const doClone = async (url: string) => {
    setBusy(true);
        log(`Cloning from ${url}...`);
    
    try {
      const parts = url.split('/');
      const namePart = parts[parts.length - 1].replace('.git', '');
      const repoName = `${namePart}-p2p-${Date.now()}`;
      
            
      const repo = createRepo(repoName);
            
            
      await clone({ fs: repo.fs, dir: repo.dir, url });
      
            
      // Check what remotes exist after clone
            const remotesAfterClone = await git.listRemotes({ fs: repo.fs, dir: repo.dir });
            log(`Remotes after clone: ${remotesAfterClone.length > 0 ? remotesAfterClone.map((r: any) => `${r.remote}=${r.url}`).join(', ') : 'NONE'}`);
      
      // For now, KEEP the remote so push/pull works while server is running
      // User should stop server explicitly when done
      log(`Cloned to ${repoName}`);
      
      setTimeout(() => {
        onRepoCloned?.();
        onClose?.();
      }, 2000);
    } catch (e: any) {
            log(`Clone failed: ${e?.message || e}`);
      setScanError(e?.message || 'Clone failed');
      setMode('scanning');
    } finally {
      setBusy(false);
    }
  };

  const stopHosting = () => {
    stopRef.current?.();
    stopRef.current = null;
    setHostResult(null);
    setMode('menu');
  };

  const handleClose = () => {
    stopRef.current?.();
    onClose?.();
  };

  const renderMenu = () => (
    <>
      <Text style={styles.headerTitle}>P2P Sharing</Text>
      <Text style={styles.description}>Transfer repositories between devices without internet.</Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.actionButton} 
          onPress={() => setMode('selectRepo')}
        >
          <View style={[styles.iconCircle, { backgroundColor: Palette.primary + '22' }]}>
            <MaterialCommunityIcons name="upload-network" size={28} color={Palette.primary} />
          </View>
          <Text style={styles.actionTitle}>Host / Export</Text>
          <Text style={styles.actionSub}>Share a repo via QR code</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.actionButton} 
          onPress={() => setMode('scanning')}
        >
          <View style={[styles.iconCircle, { backgroundColor: Palette.added + '22' }]}>
            <MaterialCommunityIcons name="download-network" size={28} color={Palette.added} />
          </View>
          <Text style={styles.actionTitle}>Join / Import</Text>
          <Text style={styles.actionSub}>Scan QR to clone a repo</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderSelectRepo = () => (
    <>
      <TouchableOpacity style={styles.backBtn} onPress={() => setMode('menu')}>
        <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textSecondary} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
      
      <Text style={styles.headerTitle}>Select Repository</Text>
      <Text style={styles.description}>Choose a repo to share over P2P.</Text>

      {busy ? (
        <ActivityIndicator color={Palette.primary} style={{ marginVertical: 20 }} />
      ) : repos.length === 0 ? (
        <Text style={styles.emptyText}>No repositories found</Text>
      ) : (
        <ScrollView style={styles.repoList}>
          {repos.map((repo) => (
            <TouchableOpacity 
              key={repo.name} 
              style={styles.repoItem}
              onPress={() => startHost(repo.name)}
            >
              <MaterialCommunityIcons name="source-branch" size={24} color={Palette.primary} />
              <View style={styles.repoInfo}>
                <Text style={styles.repoName}>{repo.name}</Text>
                <Text style={styles.repoBranch}>{repo.branch}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={Palette.textSecondary} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </>
  );

  const renderHosting = () => (
    <>
      <TouchableOpacity style={styles.backBtn} onPress={stopHosting}>
        <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textSecondary} />
        <Text style={styles.backText}>Stop Hosting</Text>
      </TouchableOpacity>
      
      <Text style={styles.headerTitle}>Hosting: {selectedRepo}</Text>
      <Text style={styles.description}>Scan this QR code on another device to clone.</Text>

      {busy ? (
        <ActivityIndicator color={Palette.primary} size="large" style={{ marginVertical: 30 }} />
      ) : hostResult ? (
        <View style={styles.qrContainer}>
          <QRCode value={hostResult.url} size={200} backgroundColor={Palette.surface} color={Palette.primary} />
          <Text style={styles.urlText} selectable>{hostResult.url}</Text>
          <Text style={styles.hintText}>On same network: git clone {hostResult.url}</Text>
        </View>
      ) : null}

      {logs.length > 0 && (
        <View style={styles.logContainer}>
          {logs.map((l, i) => (
            <Text key={i} style={styles.logText}>{l}</Text>
          ))}
        </View>
      )}
    </>
  );

  const renderScanning = () => (
    <>
      <TouchableOpacity style={styles.backBtn} onPress={() => { setScanError(null); setMode('menu'); }}>
        <MaterialCommunityIcons name="arrow-left" size={24} color={Palette.textSecondary} />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
      
      <Text style={styles.headerTitle}>Scan QR Code</Text>
      <Text style={styles.description}>Point camera at the host's QR code.</Text>

      <View style={styles.scannerContainer}>
        <Scanner />
      </View>

      {scanError && (
        <Text style={styles.errorText}>{scanError}</Text>
      )}
    </>
  );

  const renderCloning = () => (
    <>
      <Text style={styles.headerTitle}>Cloning...</Text>
      <ActivityIndicator color={Palette.primary} size="large" style={{ marginVertical: 30 }} />
      
      {logs.map((l, i) => (
        <Text key={i} style={styles.logText}>{l}</Text>
      ))}
    </>
  );

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeInUp.duration(400)} style={styles.card}>
          <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
            <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
          </TouchableOpacity>

          {mode === 'menu' && renderMenu()}
          {mode === 'selectRepo' && renderSelectRepo()}
          {mode === 'hosting' && renderHosting()}
          {mode === 'scanning' && renderScanning()}
          {mode === 'cloning' && renderCloning()}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: Palette.surface, borderRadius: 28, padding: 24, borderWidth: 1, borderColor: Palette.border, position: 'relative', maxHeight: '85%' },
  closeButton: { position: 'absolute', top: 16, right: 16, zIndex: 10, padding: 4 },
  headerTitle: { color: Palette.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 8 },
  description: { color: Palette.textSecondary, fontSize: 14, marginBottom: 24, lineHeight: 20 },
  buttonContainer: { gap: 16 },
  actionButton: { 
    backgroundColor: Palette.background, 
    padding: 20, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: Palette.border,
    alignItems: 'center' 
  },
  iconCircle: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  actionTitle: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  actionSub: { color: Palette.textSecondary, fontSize: 12, textAlign: 'center' },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backText: { color: Palette.textSecondary, marginLeft: 8, fontSize: 14 },
  repoList: { maxHeight: 300 },
  repoItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: Palette.background, 
    padding: 16, 
    borderRadius: 12, 
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  repoInfo: { flex: 1, marginLeft: 12 },
  repoName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600' },
  repoBranch: { color: Palette.textSecondary, fontSize: 12, marginTop: 2 },
  emptyText: { color: Palette.textSecondary, textAlign: 'center', marginVertical: 20 },
  qrContainer: { alignItems: 'center', padding: 20, backgroundColor: Palette.background, borderRadius: 16, marginBottom: 16 },
  urlText: { color: Palette.textPrimary, fontSize: 12, marginTop: 16, fontFamily: 'monospace' },
  hintText: { color: Palette.textSecondary, fontSize: 11, marginTop: 8, textAlign: 'center' },
  scannerContainer: { height: 400, borderRadius: 16, overflow: 'hidden', backgroundColor: Palette.background },
  errorText: { color: Palette.danger, textAlign: 'center', marginTop: 16 },
  logContainer: { backgroundColor: Palette.background, borderRadius: 12, padding: 12, marginTop: 16, maxHeight: 100 },
  logText: { color: Palette.textSecondary, fontSize: 11, fontFamily: 'monospace', marginBottom: 4 },
});
