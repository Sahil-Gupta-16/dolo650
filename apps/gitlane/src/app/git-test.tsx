import React, { useRef, useState, useCallback } from 'react';
import { ScrollView, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { createRepo, getRepo, listRepos, deleteRepo } from '@repo/repo-fs';
import { clone, add, commit, push } from '@repo/gitlib';

const REPO_NAME = 'basic-nextjs-app';
const REPO_URL = 'https://github.com/vinayakyadav2709/basic-nextjs-app.git';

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

  const onCreateRepo = () =>
    run('Create Repo', async () => {
      const repo = createRepo(REPO_NAME);
      repoRef.current = repo;
      log(`Created repo "${REPO_NAME}" at ${repo.dir}`);
    });

  const onClone = () =>
    run('Clone', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      log(`Cloning ${REPO_URL} ...`);
      await clone({ fs: repo.fs, dir: repo.dir, url: REPO_URL });
      log('Clone complete');
    });

  const onListFiles = () =>
    run('List Files', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      const files = await repo.fs.readdir(repo.dir);
      log(`Files in ${repo.dir}:`);
      files.forEach((f: string) => log(`  ${f}`));
    });

  const onModifyFile = () =>
    run('Modify File', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      const path = `${repo.dir}/test.txt`;
      const content = `hello from gitlane - ${new Date().toISOString()}`;
      await repo.fs.writeFile(path, content, { encoding: 'utf8' });
      log(`Wrote ${path}`);
    });

  const onAdd = () =>
    run('Add All', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      await add({ fs: repo.fs, dir: repo.dir });
      log('Staged all changes');
    });

  const onCommit = () =>
    run('Commit', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      const sha = await commit({
        fs: repo.fs,
        dir: repo.dir,
        message: 'test commit from gitlane',
        author: { name: 'gitlane', email: 'test@gitlane.dev' },
      });
      log(`Committed: ${sha}`);
    });

  const onPush = () =>
    run('Push', async () => {
      const repo = repoRef.current ?? getRepo(REPO_NAME);
      repoRef.current = repo;
      const result = await push({
        fs: repo.fs,
        dir: repo.dir,
        onAuth: () => ({
          username: 'vinayakyadav2709',
          password: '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',
        }),
      });
      log(`Push result: ${JSON.stringify(result)}`);
    });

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

  const buttons = [
    { label: '1. Create Repo', onPress: onCreateRepo },
    { label: '2. Clone', onPress: onClone },
    { label: '3. List Files', onPress: onListFiles },
    { label: '4. Modify File', onPress: onModifyFile },
    { label: '5. Add All', onPress: onAdd },
    { label: '6. Commit', onPress: onCommit },
    { label: '7. Push', onPress: onPush },
    { label: '8. List Repos', onPress: onListRepos },
    { label: '9. Delete Repo', onPress: onDeleteRepo },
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

        <View style={styles.buttonsRow}>
          {buttons.map((b) => (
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
          <Pressable
            onPress={onClearLogs}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.backgroundElement },
              pressed && { opacity: 0.6 },
            ]}>
            <ThemedText type="small">Clear Logs</ThemedText>
          </Pressable>
        </View>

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
    gap: Spacing.three,
  },
  title: {
    textAlign: 'center',
  },
  buttonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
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
