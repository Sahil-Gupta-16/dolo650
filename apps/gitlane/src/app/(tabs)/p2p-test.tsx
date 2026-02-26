/**
 * apps/gitlane/src/app/test/index.tsx
 *
 * P2P test screen — two modes:
 *   HOST   → creates in-memory git repo, starts TCP server, shows URL + QR
 *   CLIENT → opens camera, scans QR, clone/pull/push from host
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as git from 'isomorphic-git';
import { startHosting, useScanSession, HostResult } from '@repo/p2p';
import { clone, pull, push, add, commit } from '@repo/gitlib';
import { createRepo, deleteRepo } from '@repo/repo-fs';

// ─── Mode types ───────────────────────────────────────────────────────────────

type Mode = 'landing' | 'host' | 'client';

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function P2PTestScreen() {
  const [mode, setMode] = useState<Mode>('landing');

  if (mode === 'host') return <HostScreen onBack={() => setMode('landing')} />;
  if (mode === 'client') return <ClientScreen onBack={() => setMode('landing')} />;

  return (
    <View style={s.landing}>
      <Text style={s.landingTitle}>GitLane P2P</Text>
      <Text style={s.landingSub}>Choose your role</Text>
      <TouchableOpacity style={s.roleBtn} onPress={() => setMode('host')}>
        <Text style={s.roleIcon}>📡</Text>
        <Text style={s.roleName}>Host</Text>
        <Text style={s.roleDesc}>Share your repo over Wi-Fi</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.roleBtn, s.clientBtn]} onPress={() => setMode('client')}>
        <Text style={s.roleIcon}>📷</Text>
        <Text style={s.roleName}>Client</Text>
        <Text style={s.roleDesc}>Scan a QR to connect</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Host Screen ──────────────────────────────────────────────────────────────

function HostScreen({ onBack }: { onBack: () => void }) {
  const [logs, setLogs] = useState<string[]>(['Starting…']);
  const [result, setResult] = useState<HostResult | null>(null);
  const [busy, setBusy] = useState(true);
  const stopRef = useRef<(() => void) | null>(null);

  const log = (msg: string) => {
    console.log('[HostTest]', msg);
    setLogs(prev => [...prev, msg]);
  };

  useEffect(() => {
    (async () => {
      try {
        const repo = createRepo('p2p-host-temp');
        const fs = repo.fs;
        const dir = repo.dir;
        log('Initialising repo…');
        await git.init({ fs, dir, defaultBranch: 'main' });
        await fs.writeFile(`${dir}/README.md`, '# GitLane Test Repo\n', { encoding: 'utf8' });
        await git.add({ fs, dir, filepath: 'README.md' });
        const sha = await git.commit({
          fs, dir,
          message: 'init',
          author: { name: 'GitLane', email: 'test@gitlane.local' },
        });
        log(`Repo ready  HEAD: ${sha.slice(0, 8)}`);

        log('Starting TCP server…');
        const r = await startHosting({ git, fs, dir, name: 'test-repo' });
        stopRef.current = r.stop;
        setResult(r);
        log(`✅  ${r.url}`);
        if (r.hotspotNote) log(`⚠️  ${r.hotspotNote}`);
      } catch (e: any) {
        log(`❌  ${e?.message ?? e}`);
      } finally {
        setBusy(false);
      }
    })();
    return () => { stopRef.current?.(); deleteRepo('p2p-host-temp'); };
  }, []);

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => { stopRef.current?.(); deleteRepo('p2p-host-temp'); onBack(); }}>
          <Text style={s.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Host</Text>
      </View>

      {/* QR + URL */}
      {result && (
        <View style={s.qrCard}>
          <QRCode value={result.url} size={200} backgroundColor="#111" color="#00ff99" />
          <Text selectable style={s.urlText}>{result.url}</Text>
          <Text style={s.urlHint}>On same Wi-Fi:  git clone {result.url}</Text>
        </View>
      )}

      {/* Log */}
      <ScrollView style={s.logBox} contentContainerStyle={{ paddingBottom: 8 }}>
        {logs.map((l, i) => <Text key={i} style={s.logLine}>{l}</Text>)}
      </ScrollView>

      {busy && <ActivityIndicator color="#00ff99" style={{ marginBottom: 12 }} />}
    </View>
  );
}

// ─── Client Screen ────────────────────────────────────────────────────────────

function ClientScreen({ onBack }: { onBack: () => void }) {
  const { Scanner, result } = useScanSession();
  const [scanResult, setScanResult] = useState<{ success: boolean; url?: string; error?: string } | null>(null);
  const [cloned, setCloned] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [editText, setEditText] = useState('');
  
  const fsRef = useRef<any>(null);
  const dirRef = useRef<string>('');

  const logMsg = (msg: string) => {
    console.log('[ClientTest]', msg);
    setLogs(prev => [...prev, msg]);
  };

  useEffect(() => {
    result.then(r => {
      if (r.success) setScanResult({ success: true, url: r.url });
      else setScanResult({ success: false, error: r.error });
    });
  }, [result]);

  const doClone = async () => {
    if (!scanResult?.url) return;
    setBusy(true);
    setLogs([]);
    try {
      const repo = createRepo('p2p-client-temp');
      const fs = repo.fs;
      const dir = repo.dir;
      fsRef.current = fs;
      dirRef.current = dir;
      
      logMsg(`Cloning from ${scanResult.url}...`);
      await clone({ fs, dir, url: scanResult.url });
      logMsg('Clone complete');
      
      // Check remotes after clone
      const remotes = await git.listRemotes({ fs, dir });
      logMsg(`Remotes after clone: ${remotes.map((r: any) => `${r.remote}=${r.url}`).join(', ') || 'none'}`);
      
      // Read the README to show in editor
      try {
        const content = await fs.readFile(`${dir}/README.md`, 'utf8');
        setEditText(content as string);
        } catch {
        setEditText('# New File\n');
        }
      
      setCloned(true);
    } catch (e: any) {
      logMsg(`Clone failed: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const doPull = async () => {
    if (!fsRef.current) return;
    setBusy(true);
    try {
      
      // Check remotes
      const remotes = await git.listRemotes({ fs: fsRef.current, dir: dirRef.current });
      
      if (remotes.length === 0) {
        logMsg('No remote configured');
        return;
      }
      
      await pull({
        fs: fsRef.current,
        dir: dirRef.current,
        author: { name: 'GitLane', email: 'test@gitlane.local' },
      });
      logMsg('Pull complete');
      
      // Refresh editor content
      try {
        const content = await fsRef.current.readFile(`${dirRef.current}/README.md`, 'utf8');
        setEditText(content as string);
      } catch {}
    } catch (e: any) {
      logMsg(`Pull failed: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  const doPush = async () => {
    if (!fsRef.current) return;
    setBusy(true);
    try {
      
      // Check remotes
      const remotes = await git.listRemotes({ fs: fsRef.current, dir: dirRef.current });
      
      if (remotes.length === 0) {
        logMsg('No remote configured');
        return;
      }
      
      // Save current edit
      await fsRef.current.writeFile(`${dirRef.current}/README.md`, editText, { encoding: 'utf8' });
      logMsg('Saved changes');
      
      // Add and commit
      await add({ fs: fsRef.current, dir: dirRef.current });
      logMsg('Staged changes');
      
      const sha = await commit({
        fs: fsRef.current,
        dir: dirRef.current,
        message: 'Update from GitLane client',
        author: { name: 'GitLane', email: 'test@gitlane.local' },
      });
      logMsg(`Committed: ${sha.slice(0, 8)}`);
      
      // Push
      await push({ fs: fsRef.current, dir: dirRef.current, branch: 'main' });
      logMsg('Push complete');
    } catch (e: any) {
      logMsg(`Push failed: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  // After scan is done, show result with actions
  if (scanResult) {
    return (
      <View style={s.screen}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => { deleteRepo('p2p-client-temp'); onBack(); }}>
            <Text style={s.back}>← Back</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Client</Text>
        </View>
        
        {scanResult.success ? (
          <View style={s.clientContent}>
            <Text style={s.resultLabel}>Connected to:</Text>
            <Text selectable style={s.resultUrl}>{scanResult.url}</Text>
            
            {!cloned ? (
              <TouchableOpacity style={[s.actionBtn, s.cloneBtn]} onPress={doClone} disabled={busy}>
                <Text style={s.actionBtnText}>⬇️ Clone</Text>
              </TouchableOpacity>
            ) : (
              <>
                <View style={s.buttonRow}>
                  <TouchableOpacity style={[s.actionBtn, s.pullBtn]} onPress={doPull} disabled={busy}>
                    <Text style={s.actionBtnText}>🔄 Pull</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.actionBtn, s.pushBtn]} onPress={doPush} disabled={busy}>
                    <Text style={s.actionBtnText}>⬆️ Push</Text>
                  </TouchableOpacity>
                </View>
                
                <Text style={s.editorLabel}>README.md</Text>
                <TextInput
                  style={s.editor}
                  value={editText}
                  onChangeText={setEditText}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </>
            )}
            
            <ScrollView style={s.logBox} contentContainerStyle={{ paddingBottom: 8 }}>
              {logs.map((l, i) => <Text key={i} style={s.logLine}>{l}</Text>)}
            </ScrollView>
            
            {busy && <ActivityIndicator color="#00ff99" style={{ marginTop: 8 }} />}
          </View>
        ) : (
          <View style={s.resultCard}>
            <Text style={s.resultIcon}>❌</Text>
            <Text style={s.resultLabel}>Scan failed</Text>
            <Text style={s.resultError}>{scanResult.error}</Text>
            <TouchableOpacity style={s.roleBtn} onPress={onBack}>
              <Text style={[s.roleName, { fontSize: 15 }]}>Go Back</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  // While scanning — Scanner fills the whole screen
  return (
    <View style={StyleSheet.absoluteFillObject}>
      <Scanner />
      <TouchableOpacity style={s.scanBack} onPress={onBack}>
        <Text style={s.back}>← Back</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  // Landing
  landing: { flex: 1, backgroundColor: '#0d0d0d', justifyContent: 'center', alignItems: 'center', padding: 24 },
  landingTitle: { color: '#fff', fontSize: 32, fontWeight: '800', marginBottom: 6 },
  landingSub: { color: '#888', fontSize: 16, marginBottom: 40 },
  roleBtn: {
    width: '100%', backgroundColor: '#1a1a2e', borderRadius: 16, padding: 24, marginBottom: 16,
    borderWidth: 1, borderColor: '#2563eb', alignItems: 'center'
  },
  clientBtn: { borderColor: '#7c3aed' },
  roleIcon: { fontSize: 36, marginBottom: 8 },
  roleName: { color: '#fff', fontSize: 20, fontWeight: '700', marginBottom: 4 },
  roleDesc: { color: '#aaa', fontSize: 13 },

  // Shared screen
  screen: { flex: 1, backgroundColor: '#0d0d0d' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 12 },
  back: { color: '#2563eb', fontSize: 16, marginRight: 16 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },

  // Host
  qrCard: {
    alignItems: 'center', backgroundColor: '#111', margin: 16, borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#222'
  },
  urlText: { color: '#00ff99', fontFamily: 'monospace', fontSize: 12, marginTop: 14, textAlign: 'center' },
  urlHint: { color: '#666', fontSize: 11, marginTop: 6, textAlign: 'center' },
  logBox: { flex: 1, backgroundColor: '#111', margin: 16, borderRadius: 8, padding: 10 },
  logLine: { color: '#00ff99', fontFamily: 'monospace', fontSize: 11, lineHeight: 18 },

  // Client result
  resultCard: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  resultIcon: { fontSize: 52, marginBottom: 12 },
  resultLabel: { color: '#fff', fontSize: 20, fontWeight: '700', marginBottom: 10 },
  resultUrl: { color: '#00ff99', fontFamily: 'monospace', fontSize: 13, textAlign: 'center', marginBottom: 10 },
  resultHint: { color: '#888', fontSize: 13, textAlign: 'center', marginBottom: 32 },
  resultError: { color: '#f87171', fontSize: 15, marginBottom: 24 },

  // Camera overlay back
  scanBack: {
    position: 'absolute', top: 52, left: 16, backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8
  },
  
  // Client actions
  clientContent: { flex: 1, padding: 16 },
  buttonRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  actionBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
    borderWidth: 1,
  },
  cloneBtn: { backgroundColor: '#1e40af', borderColor: '#3b82f6' },
  pullBtn: { backgroundColor: '#065f46', borderColor: '#10b981' },
  pushBtn: { backgroundColor: '#7c2d12', borderColor: '#f97316' },
  actionBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  editorLabel: { color: '#888', fontSize: 12, marginBottom: 6, marginTop: 8 },
  editor: {
    flex: 1, backgroundColor: '#111', borderRadius: 8, padding: 12,
    color: '#00ff99', fontFamily: 'monospace', fontSize: 13,
    borderWidth: 1, borderColor: '#333', minHeight: 150,
  },
});