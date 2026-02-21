import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as git from 'isomorphic-git';
import { startHosting, HostResult } from '@repo/p2p';

// ─── Tiny in-memory FS ──────────────────────────────────────────────────────
// isomorphic-git only needs: readFile, writeFile, mkdir, rmdir, unlink,
// readdir, stat, lstat, readlink, symlink.
// This minimal impl is enough for init + commit + serving.

type FileEntry = { type: 'file'; content: Uint8Array; mode: number };
type DirEntry = { type: 'dir'; mode: number };
type Entry = FileEntry | DirEntry;

function makeMemFS() {
  const store = new Map<string, Entry>();

  function normPath(p: string) {
    return p.endsWith('/') && p !== '/' ? p.slice(0, -1) : p;
  }

  const promises = {
    async readFile(path: string, opts?: any): Promise<any> {
      const e = store.get(normPath(path));
      if (!e || e.type !== 'file') throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
      const enc = typeof opts === 'string' ? opts : opts?.encoding;
      return enc === 'utf8' ? Buffer.from(e.content).toString('utf8') : Buffer.from(e.content);
    },
    async writeFile(path: string, data: any, opts?: any): Promise<void> {
      const p = normPath(path);
      let content: Uint8Array;
      if (typeof data === 'string') content = Buffer.from(data, 'utf8');
      else if (data instanceof Uint8Array) content = data;
      else content = Buffer.from(data);
      store.set(p, { type: 'file', content, mode: 0o100644 });
    },
    async mkdir(path: string): Promise<void> {
      const p = normPath(path);
      if (store.has(p)) {
        const e = store.get(p)!;
        if (e.type === 'dir') return; // already exists — no-op
        throw Object.assign(new Error(`EEXIST: ${p}`), { code: 'EEXIST' });
      }
      store.set(p, { type: 'dir', mode: 0o40755 });
    },
    async rmdir(path: string): Promise<void> {
      store.delete(normPath(path));
    },
    async unlink(path: string): Promise<void> {
      store.delete(normPath(path));
    },
    async readdir(path: string): Promise<string[]> {
      const dir = normPath(path);
      const prefix = dir === '/' ? '/' : `${dir}/`;
      const children = new Set<string>();
      for (const key of store.keys()) {
        if (key === dir) continue;
        if (key.startsWith(prefix)) {
          const rest = key.slice(prefix.length);
          if (!rest.includes('/')) children.add(rest);
        }
      }
      return [...children];
    },
    async stat(path: string): Promise<any> {
      return promises.lstat(path);
    },
    async lstat(path: string): Promise<any> {
      const e = store.get(normPath(path));
      if (!e) throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
      const isDir = e.type === 'dir';
      const size = isDir ? 0 : (e as FileEntry).content.length;
      return {
        type: isDir ? 'dir' : 'file',
        mode: e.mode,
        size,
        isFile: () => !isDir,
        isDirectory: () => isDir,
        isSymbolicLink: () => false,
        ctimeMs: 0,
        mtimeMs: 0,
      };
    },
    async readlink(path: string): Promise<string> {
      throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
    },
    async symlink(target: string, path: string): Promise<void> {
      store.set(normPath(path), { type: 'file', content: Buffer.from(target), mode: 0o120000 });
    },
  };

  return { promises };
}

// ─── Constants ────────────────────────────────────────────────────────────────

const REPO_NAME = 'test-repo';
const DIR = `/${REPO_NAME}`;

// ─── Component ────────────────────────────────────────────────────────────────

export default function HostTestScreen() {
  const [logs, setLogs] = useState<string[]>(['Idle — tap "Start Host" to begin.']);
  const [hostResult, setHostResult] = useState<HostResult | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const log = (msg: string) => {
    console.log('[HostTest]', msg);
    setLogs((prev) => {
      const next = [...prev, msg];
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
      return next;
    });
  };

  // ── Setup & start ──────────────────────────────────────────────────────────

  const onStart = async () => {
    if (hostResult) return;
    setLogs(['Starting…']);

    try {
      const fs = makeMemFS();

      log('Creating in-memory repo…');
      await fs.promises.mkdir('/');
      await fs.promises.mkdir(DIR);
      await git.init({ fs, dir: DIR, defaultBranch: 'main' });

      await fs.promises.writeFile(`${DIR}/README.md`, '# Test Repo\n\nCreated by GitLane P2P test.\n');
      await git.add({ fs, dir: DIR, filepath: 'README.md' });
      const sha = await git.commit({
        fs,
        dir: DIR,
        message: 'Initial commit',
        author: { name: 'GitLane Test', email: 'test@gitlane.local' },
      });
      log(`Repo ready  HEAD: ${sha.slice(0, 8)}`);

      log('Starting TCP server on :7878…');
      const result = await startHosting({ git, fs, dir: DIR, name: REPO_NAME });
      setHostResult(result);

      log(`✅ Live → ${result.url}`);
      if (result.hotspotNote) log(`⚠️  ${result.hotspotNote}`);
      log('');
      log('Test from your laptop:');
      log(`git clone ${result.url}`);
      log('or:');
      log(`curl -v "${result.url}/info/refs?service=git-upload-pack"`);
    } catch (e: any) {
      log(`❌ ${e?.message ?? String(e)}`);
    }
  };

  const onStop = () => {
    hostResult?.stop();
    setHostResult(null);
    log('Server stopped.');
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={s.container}>
      <Text style={s.title}>P2P Host Test</Text>

      <ScrollView ref={scrollRef} style={s.logBox} contentContainerStyle={s.logContent}>
        {logs.map((line, i) => (
          <Text key={i} style={s.logLine}>{line}</Text>
        ))}
      </ScrollView>

      <View style={s.row}>
        {!hostResult ? (
          <TouchableOpacity style={s.btn} onPress={onStart}>
            <Text style={s.btnText}>▶  Start Host</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[s.btn, s.stopBtn]} onPress={onStop}>
            <Text style={s.btnText}>■  Stop Host</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.clearBtn} onPress={() => setLogs([])}>
          <Text style={s.clearText}>Clear</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d0d', padding: 16 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', marginBottom: 12 },
  logBox: { flex: 1, backgroundColor: '#111', borderRadius: 8, padding: 10, marginBottom: 12 },
  logContent: { paddingBottom: 8 },
  logLine: { color: '#00ff99', fontFamily: 'monospace', fontSize: 12, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, backgroundColor: '#2563eb', padding: 14, borderRadius: 8, alignItems: 'center' },
  stopBtn: { backgroundColor: '#dc2626' },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  clearBtn: { backgroundColor: '#333', paddingHorizontal: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: '#aaa', fontSize: 14 },
});