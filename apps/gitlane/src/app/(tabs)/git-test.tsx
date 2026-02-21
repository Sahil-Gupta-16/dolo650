import '../../polyfills';
import React, { useRef, useState, useCallback } from 'react';
import { ScrollView, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { createRepo, getRepo, listRepos, deleteRepo } from '@repo/repo-fs';
import {
  init,
  clone,
  fetch,
  pull,
  add,
  commit,
  push,
  branchCreate,
  branchDelete,
  branchList,
  branchCurrent,
  checkout,
  tagCreate,
  tagList,
  tagDelete,
  merge,
  status,
  log as gitLog,
  diff,
} from '@repo/gitlib';

const REPO_NAME = 'new';
const REPO_URL = 'https://github.com/vinayakyadav2709/basic-nextjs-app.git';
const AUTH = () => ({
  username: 'vinayakyadav2709',
  password: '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',
});
const AUTHOR = { name: 'gitlane', email: 'test@gitlane.dev' };

type LogEntry = { id: number; text: string; error?: boolean };

export default function GitTestScreen() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const idRef = useRef(0);
  const repoRef = useRef<{ fs: any; dir: string } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  const log = useCallback((text: string, error = false) => {
    const id = ++idRef.current;
    setLogs((prev) => [...prev, { id, text, error }]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  }, []);

  const run = useCallback(
    async (label: string, fn: () => Promise<void>) => {
      setBusy(true);
      log(`--- ${label} ---`);
      try {
        await fn();
      } catch (e: any) {
        log(`ERROR: ${e?.message ?? String(e)}`, true);
      } finally {
        setBusy(false);
      }
    },
    [log],
  );

  const getFs = () => {
    const repo = repoRef.current ?? getRepo(REPO_NAME);
    repoRef.current = repo;
    return repo;
  };

  // ─── Core ─────────────────────────────────────────────────

  const onCreateRepo = () =>
    run('Create Repo', async () => {
      const repo = createRepo(REPO_NAME);
      repoRef.current = repo;
      log(`Created repo "${REPO_NAME}" at ${repo.dir}`);
    });

  const onInit = () =>
    run('Init', async () => {
      const { fs, dir } = getFs();
      await init({ fs, dir });
      log('Initialized empty git repo');
    });

  const onClone = () =>
    run('Clone', async () => {
      const { fs, dir } = getFs();
      log(`Cloning ${REPO_URL} ...`);
      await clone({ fs, dir, url: REPO_URL });
      log('Clone complete');
    });

  const onFetch = () =>
    run('Fetch', async () => {
      const { fs, dir } = getFs();
      const result = await fetch({ fs, dir, onAuth: AUTH });
      log(`Fetch complete: ${JSON.stringify(result)}`);
    });

  const onPull = () =>
    run('Pull', async () => {
      const { fs, dir } = getFs();
      await pull({ fs, dir, author: AUTHOR, onAuth: AUTH });
      log('Pull complete');
    });

  const onListFiles = () =>
    run('List Files', async () => {
      const { fs, dir } = getFs();
      const files = await fs.readdir(dir);
      log(`Files in ${dir}:`);
      files.forEach((f: string) => log(`  ${f}`));
    });

  const onModifyFile = () =>
    run('Modify File', async () => {
      const { fs, dir } = getFs();
      const path = `${dir}/test.txt`;
      const content = `hello from gitlane - ${new Date().toISOString()}`;
      await fs.writeFile(path, content, { encoding: 'utf8' });
      log(`Wrote ${path}`);
    });

  const onAdd = () =>
    run('Add All', async () => {
      const { fs, dir } = getFs();
      await add({ fs, dir });
      log('Staged all changes');
    });

  const onCommit = () =>
    run('Commit', async () => {
      const { fs, dir } = getFs();
      const sha = await commit({ fs, dir, message: 'test commit from gitlane', author: AUTHOR });
      log(`Committed: ${sha}`);
    });

  const onPush = () =>
    run('Push', async () => {
      const { fs, dir } = getFs();
      const result = await push({ fs, dir, onAuth: AUTH });
      log(`Push result: ${JSON.stringify(result)}`);
    });

  // ─── Branch ───────────────────────────────────────────────

  const onBranchList = () =>
    run('Branch List', async () => {
      const { fs, dir } = getFs();
      const branches = await branchList({ fs, dir });
      log(`Branches (${branches.length}):`);
      branches.forEach((b) => log(`  ${b}`));
    });

  const onBranchCurrent = () =>
    run('Current Branch', async () => {
      const { fs, dir } = getFs();
      const current = await branchCurrent({ fs, dir });
      log(`Current branch: ${current ?? '(detached)'}`);
    });

  const onBranchCreate = () =>
    run('Create Branch "test-branch"', async () => {
      const { fs, dir } = getFs();
      await branchCreate({ fs, dir, name: 'test-branch' });
      log('Created branch "test-branch"');
    });

  const onBranchDelete = () =>
    run('Delete Branch "test-branch"', async () => {
      const { fs, dir } = getFs();
      await branchDelete({ fs, dir, name: 'test-branch' });
      log('Deleted branch "test-branch"');
    });

  const onCheckout = () =>
    run('Checkout "test-branch"', async () => {
      const { fs, dir } = getFs();
      await checkout({ fs, dir, ref: 'test-branch' });
      log('Checked out "test-branch"');
    });

  const onCheckoutMain = () =>
    run('Checkout "main"', async () => {
      const { fs, dir } = getFs();
      await checkout({ fs, dir, ref: 'main' });
      log('Checked out "main"');
    });

  // ─── Tag ──────────────────────────────────────────────────

  const onTagCreate = () =>
    run('Create Tag "v0.1"', async () => {
      const { fs, dir } = getFs();
      await tagCreate({ fs, dir, ref: 'v0.1' });
      log('Created tag "v0.1"');
    });

  const onTagList = () =>
    run('List Tags', async () => {
      const { fs, dir } = getFs();
      const tags = await tagList({ fs, dir });
      log(`Tags (${tags.length}):`);
      tags.forEach((t) => log(`  ${t}`));
    });

  const onTagDelete = () =>
    run('Delete Tag "v0.1"', async () => {
      const { fs, dir } = getFs();
      await tagDelete({ fs, dir, ref: 'v0.1' });
      log('Deleted tag "v0.1"');
    });

  // ─── Merge ────────────────────────────────────────────────

  const onMerge = () =>
    run('Merge "test-branch" into current', async () => {
      const { fs, dir } = getFs();
      const result = await merge({ fs, dir, theirs: 'test-branch', author: AUTHOR });
      log(`Merge result: ${JSON.stringify(result)}`);
    });

  // ─── Status, Log, Diff ────────────────────────────────────

  const onStatus = () =>
    run('Status', async () => {
      const { fs, dir } = getFs();
      const entries = await status({ fs, dir });
      const changed = entries.filter((e) => e.status !== 'unmodified');
      if (changed.length === 0) {
        log('Working tree clean');
      } else {
        log(`Changed files (${changed.length}):`);
        changed.forEach((e) => log(`  ${e.status} ${e.filepath}`));
      }
    });

  const onLog = () =>
    run('Log', async () => {
      const { fs, dir } = getFs();
      const commits = await gitLog({ fs, dir, depth: 5 });
      log(`Last ${commits.length} commits:`);
      commits.forEach((c) => {
        const msg = c.commit.message.split('\n')[0];
        const sha = c.oid.substring(0, 7);
        log(`  ${sha} ${msg}`);
      });
    });

  const onDiff = () =>
    run('Diff (HEAD~1 vs HEAD)', async () => {
      const { fs, dir } = getFs();
      const commits = await gitLog({ fs, dir, depth: 2 });
      if (commits.length < 2) {
        log('Need at least 2 commits to diff');
        return;
      }
      const changes = await diff({
        fs,
        dir,
        commitHash1: commits[1].oid,
        commitHash2: commits[0].oid,
      });
      if (changes.length === 0) {
        log('No differences');
      } else {
        log(`Changes (${changes.length}):`);
        changes.forEach((c) => log(`  ${c.type} ${c.filepath}`));
      }
    });

  // ─── Repo Management ──────────────────────────────────────

  const onListRepos = () =>
    run('List Repos', async () => {
      const repos = listRepos();
      log(`Managed repos (${repos.length}):`);
      repos.forEach((r) => log(`  ${r}`));
    });

  const onDeleteRepo = () =>
    run('Delete Repo', async () => {
      deleteRepo(REPO_NAME);
      repoRef.current = null;
      log(`Deleted repo "${REPO_NAME}"`);
    });

  const onClearLogs = () => {
    setLogs([]);
    idRef.current = 0;
  };

  // ─── Button Groups ────────────────────────────────────────

  const sections = [
    {
      title: 'Core',
      buttons: [
        { label: 'Create Repo', onPress: onCreateRepo },
        { label: 'Init', onPress: onInit },
        { label: 'Clone', onPress: onClone },
        { label: 'Fetch', onPress: onFetch },
        { label: 'Pull', onPress: onPull },
        { label: 'List Files', onPress: onListFiles },
        { label: 'Modify File', onPress: onModifyFile },
        { label: 'Add All', onPress: onAdd },
        { label: 'Commit', onPress: onCommit },
        { label: 'Push', onPress: onPush },
      ],
    },
    {
      title: 'Branch & Checkout',
      buttons: [
        { label: 'Branch List', onPress: onBranchList },
        { label: 'Current Branch', onPress: onBranchCurrent },
        { label: 'Create Branch', onPress: onBranchCreate },
        { label: 'Checkout Branch', onPress: onCheckout },
        { label: 'Checkout Main', onPress: onCheckoutMain },
        { label: 'Delete Branch', onPress: onBranchDelete },
      ],
    },
    {
      title: 'Tag',
      buttons: [
        { label: 'Create Tag', onPress: onTagCreate },
        { label: 'List Tags', onPress: onTagList },
        { label: 'Delete Tag', onPress: onTagDelete },
      ],
    },
    {
      title: 'Merge / Status / Log / Diff',
      buttons: [
        { label: 'Merge Branch', onPress: onMerge },
        { label: 'Status', onPress: onStatus },
        { label: 'Log', onPress: onLog },
        { label: 'Diff', onPress: onDiff },
      ],
    },
    {
      title: 'Repo Mgmt',
      buttons: [
        { label: 'List Repos', onPress: onListRepos },
        { label: 'Delete Repo', onPress: onDeleteRepo },
      ],
    },
  ];

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.inner,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom: insets.bottom + BottomTabInset + Spacing.three,
          },
        ]}>
        <ThemedText type="subtitle" style={styles.title}>
          Git Test
        </ThemedText>

        <ScrollView style={styles.buttonsScroll} contentContainerStyle={styles.buttonsContent}>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.sectionTitle}>
                {section.title}
              </ThemedText>
              <View style={styles.buttonsRow}>
                {section.buttons.map((b) => (
                  <Pressable
                    key={b.label}
                    onPress={b.onPress}
                    disabled={busy}
                    style={({ pressed }) => [
                      styles.button,
                      { backgroundColor: theme.backgroundElement },
                      pressed && { opacity: 0.6 },
                      busy && { opacity: 0.4 },
                    ]}>
                    <ThemedText type="small">{b.label}</ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
          <Pressable
            onPress={onClearLogs}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: '#442222' },
              pressed && { opacity: 0.6 },
            ]}>
            <ThemedText type="small">Clear Logs</ThemedText>
          </Pressable>
        </ScrollView>

        <ThemedView type="backgroundElement" style={styles.logContainer}>
          <ScrollView ref={scrollRef} style={styles.logScroll}>
            {logs.length === 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                Press buttons above to test git operations...
              </ThemedText>
            )}
            {logs.map((entry) => (
              <ThemedText
                key={entry.id}
                type="small"
                style={[styles.logLine, entry.error && styles.errorLine]}>
                {entry.text}
              </ThemedText>
            ))}
          </ScrollView>
        </ThemedView>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  title: {
    textAlign: 'center',
  },
  buttonsScroll: {
    maxHeight: '45%',
  },
  buttonsContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  section: {
    gap: Spacing.one,
  },
  sectionTitle: {
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  buttonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  button: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.one,
  },
  logContainer: {
    flex: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  logScroll: {
    flex: 1,
  },
  logLine: {
    fontFamily: 'monospace',
    lineHeight: 20,
  },
  errorLine: {
    color: '#ff4444',
  },
});
