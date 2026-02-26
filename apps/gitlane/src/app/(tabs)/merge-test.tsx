import '../../polyfills';
import React, { useRef, useState, useCallback } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { createRepo } from '@repo/repo-fs';
import {
    init,
    add,
    commit,
    fetch as gitFetch,
    clone,
    branchCreate,
    checkout,
    mergeWithConflictDetection,
    pullWithConflictDetection,
    listConflictedFiles,
    resolveConflict,
    resolveAllAndCommit,
} from '@repo/gitlib';
import type { ConflictFile, MergeResult } from '@repo/gitlib';

// ─── Constants ───────────────────────────────────────────────────────────────

const AUTHOR = { name: 'gitlane', email: 'test@gitlane.dev' };
// A small public repo to test pull-based scenarios (read-only)
const REMOTE_URL = 'https://github.com/vinayakyadav2709/basic-nextjs-app.git';
const AUTH = () => ({ username: 'vinayakyadav2709', password: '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' });

// ─── Types ───────────────────────────────────────────────────────────────────

type LogEntry = { id: number; text: string; error?: boolean };

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Build a fresh, uniquely-named in-memory repo. */
function freshRepo(tag: string) {
    return createRepo(`merge-test-${tag}-${Date.now()}`);
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function MergeTestScreen() {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [busy, setBusy] = useState(false);
    const [conflictResult, setConflictResult] = useState<MergeResult | null>(null);
    const [currentFileIndex, setCurrentFileIndex] = useState(0);

    const idRef = useRef(0);
    const repoRef = useRef<{ fs: any; dir: string } | null>(null);
    const scrollRef = useRef<ScrollView>(null);

    const insets = useSafeAreaInsets();
    const theme = useTheme();

    // ─── Logging ───────────────────────────────────────────────────────────

    const log = useCallback((text: string, error = false) => {
        const id = ++idRef.current;
        setLogs(prev => [...prev, { id, text, error }]);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    }, []);

    const run = useCallback(async (label: string, fn: () => Promise<void>) => {
        setBusy(true);
        log(`\n━━ ${label} ━━`);
        try { await fn(); }
        catch (e: any) { log(`ERROR: ${e?.message ?? String(e)}`, true); }
        finally { setBusy(false); }
    }, [log]);

    // ─── ① mergeWithConflictDetection ──────────────────────────────────────
    // Setup: two diverged local branches with a conflict on the same line.

    const onSetupMergeConflict = () =>
        run('Setup: local branch conflict', async () => {
            const repo = freshRepo('merge');
            repoRef.current = repo;
            const { fs, dir } = repo;

            await init({ fs, dir, defaultBranch: 'main' });
            await fs.writeFile(`${dir}/f.txt`, 'line1\nshared\nline3\n', { encoding: 'utf8' });
            await add({ fs, dir });
            await commit({ fs, dir, message: 'base', author: AUTHOR });
            log('✓ base commit on main');

            await branchCreate({ fs, dir, name: 'feature', checkout: true });
            await fs.writeFile(`${dir}/f.txt`, 'line1\nFEATURE CHANGE\nline3\n', { encoding: 'utf8' });
            await add({ fs, dir });
            await commit({ fs, dir, message: 'feature edit', author: AUTHOR });
            log('✓ commit on feature');

            await checkout({ fs, dir, ref: 'main' });
            await fs.writeFile(`${dir}/f.txt`, 'line1\nMAIN CHANGE\nline3\n', { encoding: 'utf8' });
            await add({ fs, dir });
            await commit({ fs, dir, message: 'main edit', author: AUTHOR });
            log('✓ commit on main');

            log('✅ Ready — now press "mergeWithConflictDetection"');
        });

    const onMergeWithDetection = () =>
        run('mergeWithConflictDetection()', async () => {
            if (!repoRef.current) { log('Run setup first', true); return; }
            const { fs, dir } = repoRef.current;
            const result = await mergeWithConflictDetection({
                fs, dir, theirs: 'feature', author: AUTHOR, fastForward: false,
            });
            if (result.status === 'ok') {
                log(`✅ Clean merge — oid: ${result.oid}`);
            } else if (result.status === 'conflict') {
                log(`⚠️  ${result.files.length} conflicted file(s) — opening resolver…`);
                setCurrentFileIndex(0);
                setConflictResult(result);
            }
        });

    // ─── ② listConflictedFiles ─────────────────────────────────────────────
    // Run this AFTER a conflict has been triggered (markers written to disk).

    const onListConflictedFiles = () =>
        run('listConflictedFiles()', async () => {
            if (!repoRef.current) { log('Run setup + merge first', true); return; }
            const { fs, dir } = repoRef.current;
            const files = await listConflictedFiles({ fs, dir });
            if (files.length === 0) {
                log('✅ No unresolved conflicts found in working tree');
            } else {
                log(`⚠️  ${files.length} file(s) with unresolved conflict markers:`);
                for (const f of files) {
                    log(`  • ${f.filepath}  (${f.hunks.length} hunk(s))`);
                    log(`    OURS  : ${f.oursContent.trim().slice(0, 60)}`);
                    log(`    THEIRS: ${f.theirsContent.trim().slice(0, 60)}`);
                }
            }
        });

    // ─── ③ pullWithConflictDetection ───────────────────────────────────────
    // Phase A: clone a public repo and immediately pull (expect fast-forward / up-to-date).
    // Phase B: make a local commit THEN pull (diverged → may conflict if remote moved).

    const pullRepoRef = useRef<{ fs: any; dir: string } | null>(null);

    const onSetupPull = () =>
        run('Setup: clone repo for pull test', async () => {
            const repo = freshRepo('pull');
            pullRepoRef.current = repo;
            const { fs, dir } = repo;
            log(`Cloning ${REMOTE_URL} …`);
            await clone({ fs, dir, url: REMOTE_URL });
            log('✓ Clone complete');
            log('✅ Ready — press "pullWithConflictDetection" (expect OK / up-to-date)');
        });

    const onPullWithDetection = () =>
        run('pullWithConflictDetection()', async () => {
            if (!pullRepoRef.current) { log('Run "Setup pull" first', true); return; }
            const { fs, dir } = pullRepoRef.current;
            const result = await pullWithConflictDetection({
                fs, dir, author: AUTHOR, onAuth: AUTH,
            });
            if (result.status === 'ok') {
                log(`✅ Pull OK (clean merge / fast-forward) — oid: ${result.oid ?? 'ff'}`);
            } else if (result.status === 'conflict') {
                log(`⚠️  Pull resulted in ${result.files.length} conflict(s) — opening resolver…`);
                setCurrentFileIndex(0);
                setConflictResult(result);
            }
        });

    const onPullDivergedSetup = () =>
        run('Setup: diverge local from remote', async () => {
            if (!pullRepoRef.current) { log('Run "Setup pull" first', true); return; }
            const { fs, dir } = pullRepoRef.current;
            // Write a local change on the same file the remote has (README.md typically).
            const path = `${dir}/GITLANE_LOCAL.txt`;
            await fs.writeFile(path, `local change at ${Date.now()}\n`, { encoding: 'utf8' });
            await add({ fs, dir });
            await commit({ fs, dir, message: 'local diverged commit', author: AUTHOR });
            log('✓ Local commit created — now "pullWithConflictDetection" will detect divergence');
            log('  (If remote has not moved since clone this will be up-to-date, not a conflict)');
        });

    // ─── ④ resolveConflict + resolveAllAndCommit (driven by modal) ──────────
    // These are called inside the conflict viewer — see resolveFile() below.

    const resolveFile = useCallback(async (choice: 'ours' | 'theirs') => {
        if (!conflictResult || conflictResult.status !== 'conflict') return;
        const file: ConflictFile = conflictResult.files[currentFileIndex];

        // Pick the right repo (merge repo or pull repo)
        const repo = repoRef.current ?? pullRepoRef.current;
        if (!repo) return;
        const { fs, dir } = repo;

        const resolvedContent = choice === 'ours' ? file.oursContent : file.theirsContent;

        setBusy(true);
        try {
            // resolveConflict: writes content + stages the file
            await resolveConflict({ fs, dir, filepath: file.filepath, resolvedContent });
            log(`✓ resolveConflict("${file.filepath}") — kept ${choice === 'ours' ? 'OURS' : 'THEIRS'}`);

            const nextIndex = currentFileIndex + 1;
            if (nextIndex < conflictResult.files.length) {
                setCurrentFileIndex(nextIndex);
            } else {
                setConflictResult(null);
                // resolveAllAndCommit: creates the merge commit
                const oid = await resolveAllAndCommit({
                    fs, dir,
                    message: `Merge conflict resolved via gitlane (${choice})`,
                    author: AUTHOR,
                });
                log(`✅ resolveAllAndCommit() — oid: ${oid.substring(0, 7)}`);
            }
        } catch (e: any) {
            log(`ERROR resolving: ${e?.message ?? String(e)}`, true);
        } finally {
            setBusy(false);
        }
    }, [conflictResult, currentFileIndex, log]);

    // ─── Util ──────────────────────────────────────────────────────────────

    const onClearLogs = () => { setLogs([]); idRef.current = 0; };

    // ─── Derived state for conflict viewer ────────────────────────────────

    const showConflict = conflictResult?.status === 'conflict' && conflictResult.files.length > 0;
    const currentFile: ConflictFile | null = showConflict ? conflictResult!.files[currentFileIndex] : null;

    // ─── Sections ─────────────────────────────────────────────────────────

    const sections = [
        {
            title: '① mergeWithConflictDetection',
            hint: 'Two local branches diverge on the same line → conflict viewer',
            buttons: [
                { label: 'Setup Branch Conflict', onPress: onSetupMergeConflict, color: '#1a3020' },
                { label: 'mergeWithConflictDetection()', onPress: onMergeWithDetection, color: '#1a2740' },
            ],
        },
        {
            title: '② listConflictedFiles',
            hint: 'Scan working tree for unresolved <<<<<<<  markers',
            buttons: [
                { label: 'listConflictedFiles()', onPress: onListConflictedFiles, color: '#2a2010' },
            ],
        },
        {
            title: '③ pullWithConflictDetection',
            hint: 'Fetch + merge in one call — remote test (needs network)',
            buttons: [
                { label: 'Setup: Clone', onPress: onSetupPull, color: '#1a3020' },
                { label: 'Setup: Diverge Local', onPress: onPullDivergedSetup, color: '#2a2010' },
                { label: 'pullWithConflictDetection()', onPress: onPullWithDetection, color: '#1a2740' },
            ],
        },
        {
            title: '④ resolveConflict + resolveAllAndCommit',
            hint: 'Triggered automatically via the conflict viewer modal',
            buttons: [],
            infoOnly: true,
        },
    ];

    // ─── Render ───────────────────────────────────────────────────────────

    return (
        <ThemedView style={styles.container}>
            <View style={[
                styles.inner,
                { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + BottomTabInset + Spacing.two },
            ]}>
                <ThemedText type="subtitle" style={styles.title}>Merge Conflict Tests</ThemedText>

                {/* Button sections */}
                <ScrollView style={styles.btnScroll} contentContainerStyle={styles.btnContent}>
                    {sections.map(section => (
                        <View key={section.title} style={styles.section}>
                            <ThemedText type="small" themeColor="textSecondary" style={styles.sectionTitle}>
                                {section.title}
                            </ThemedText>
                            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                                {section.hint}
                            </ThemedText>
                            {section.infoOnly ? (
                                <View style={styles.infoPill}>
                                    <Text style={styles.infoPillText}>
                                        Triggered by the conflict viewer — Accept Ours / Accept Theirs
                                    </Text>
                                </View>
                            ) : (
                                <View style={styles.buttonsRow}>
                                    {section.buttons.map(b => (
                                        <Pressable
                                            key={b.label}
                                            onPress={b.onPress}
                                            disabled={busy}
                                            style={({ pressed }) => [
                                                styles.button,
                                                { backgroundColor: b.color },
                                                (pressed || busy) && { opacity: 0.5 },
                                            ]}>
                                            <Text style={styles.buttonText}>{b.label}</Text>
                                        </Pressable>
                                    ))}
                                </View>
                            )}
                        </View>
                    ))}

                    <Pressable
                        onPress={onClearLogs}
                        style={({ pressed }) => [styles.button, { backgroundColor: '#3a1515' }, pressed && { opacity: 0.6 }]}>
                        <Text style={styles.buttonText}>Clear Logs</Text>
                    </Pressable>
                </ScrollView>

                {/* Log */}
                <ThemedView type="backgroundElement" style={styles.logContainer}>
                    <ScrollView ref={scrollRef} style={styles.logScroll}>
                        {logs.length === 0 ? (
                            <ThemedText type="small" themeColor="textSecondary">
                                Work through sections ①→③ to exercise every conflict function…
                            </ThemedText>
                        ) : (
                            logs.map(entry => (
                                <ThemedText
                                    key={entry.id}
                                    type="small"
                                    style={[styles.logLine, entry.error && styles.errorLine]}>
                                    {entry.text}
                                </ThemedText>
                            ))
                        )}
                    </ScrollView>
                </ThemedView>
            </View>

            {/* ─── Conflict Viewer Modal ─────────────────────────────────────────── */}
            <Modal
                visible={showConflict}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setConflictResult(null)}>
                <View style={styles.modalBg}>
                    {currentFile && (
                        <>
                            {/* Header */}
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Merge Conflict</Text>
                                <Text style={styles.modalSubtitle}>
                                    {currentFile.filepath}
                                    {conflictResult && conflictResult.status === 'conflict' && conflictResult.files.length > 1
                                        ? `  (${currentFileIndex + 1} / ${conflictResult.files.length})`
                                        : ''}
                                </Text>
                                <Text style={styles.modalHint}>
                                    resolveConflict() will write + stage your choice, then resolveAllAndCommit()
                                </Text>
                            </View>

                            {/* Split panes */}
                            <View style={styles.panesContainer}>
                                {/* OURS */}
                                <View style={styles.pane}>
                                    <View style={styles.paneHeader}>
                                        <View style={[styles.paneLabel, { backgroundColor: '#1a3d2a' }]}>
                                            <Text style={[styles.paneLabelText, { color: '#56d364' }]}>▲  CURRENT (OURS)</Text>
                                        </View>
                                    </View>
                                    <ScrollView style={styles.paneScroll} nestedScrollEnabled>
                                        <Text style={[styles.codeText, styles.oursText]} selectable>{currentFile.oursContent}</Text>
                                    </ScrollView>
                                </View>

                                {/* Divider */}
                                <View style={styles.divider}>
                                    <View style={styles.dividerLine} />
                                    <View style={styles.dividerBadge}><Text style={styles.dividerBadgeText}>CONFLICT</Text></View>
                                    <View style={styles.dividerLine} />
                                </View>

                                {/* THEIRS */}
                                <View style={styles.pane}>
                                    <View style={styles.paneHeader}>
                                        <View style={[styles.paneLabel, { backgroundColor: '#3a1a1a' }]}>
                                            <Text style={[styles.paneLabelText, { color: '#f78166' }]}>▼  INCOMING (THEIRS)</Text>
                                        </View>
                                    </View>
                                    <ScrollView style={styles.paneScroll} nestedScrollEnabled>
                                        <Text style={[styles.codeText, styles.theirsText]} selectable>{currentFile.theirsContent}</Text>
                                    </ScrollView>
                                </View>
                            </View>

                            {/* Actions */}
                            <View style={styles.actionRow}>
                                <Pressable
                                    onPress={() => resolveFile('ours')}
                                    disabled={busy}
                                    style={({ pressed }) => [styles.actionBtn, styles.acceptOursBtn, (pressed || busy) && { opacity: 0.7 }]}>
                                    <Text style={styles.actionBtnText}>✅  Accept Ours</Text>
                                    <Text style={styles.actionBtnSub}>resolveConflict(ours)</Text>
                                </Pressable>
                                <Pressable
                                    onPress={() => resolveFile('theirs')}
                                    disabled={busy}
                                    style={({ pressed }) => [styles.actionBtn, styles.acceptTheirsBtn, (pressed || busy) && { opacity: 0.7 }]}>
                                    <Text style={styles.actionBtnText}>⬇️  Accept Theirs</Text>
                                    <Text style={styles.actionBtnSub}>resolveConflict(theirs)</Text>
                                </Pressable>
                            </View>

                            <Pressable
                                onPress={() => setConflictResult(null)}
                                style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.7 }]}>
                                <Text style={styles.cancelBtnText}>✕  Dismiss (leave unresolved — test listConflictedFiles)</Text>
                            </Pressable>
                        </>
                    )}
                </View>
            </Modal>
        </ThemedView>
    );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: { flex: 1 },
    inner: { flex: 1, paddingHorizontal: Spacing.three, gap: Spacing.two },
    title: { textAlign: 'center' },

    btnScroll: { maxHeight: '50%' },
    btnContent: { gap: Spacing.two, paddingBottom: Spacing.two },

    section: { gap: 4 },
    sectionTitle: { fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 11 },
    hint: { fontSize: 11, opacity: 0.65, marginBottom: 2 },

    buttonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
    button: { paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, borderRadius: Spacing.one },
    buttonText: { color: '#c9d1d9', fontSize: 12, fontWeight: '600' },

    infoPill: {
        backgroundColor: '#1e1e2e', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5,
        borderWidth: 1, borderColor: '#30363d', alignSelf: 'flex-start',
    },
    infoPillText: { color: '#8b949e', fontSize: 11 },

    logContainer: { flex: 1, borderRadius: Spacing.three, padding: Spacing.three },
    logScroll: { flex: 1 },
    logLine: { fontFamily: 'monospace', lineHeight: 18, fontSize: 12 },
    errorLine: { color: '#ff4444' },

    // Modal
    modalBg: { flex: 1, backgroundColor: '#0d1117' },
    modalHeader: {
        paddingTop: 52, paddingBottom: 10, paddingHorizontal: 18,
        borderBottomWidth: 1, borderBottomColor: '#21262d', backgroundColor: '#161b22',
    },
    modalTitle: { color: '#c9d1d9', fontSize: 18, fontWeight: '700' },
    modalSubtitle: { color: '#8b949e', fontSize: 12, marginTop: 2, fontFamily: 'monospace' },
    modalHint: { color: '#444d56', fontSize: 11, marginTop: 4 },

    panesContainer: { flex: 1 },
    pane: { flex: 1 },
    paneHeader: {
        paddingHorizontal: 12, paddingVertical: 5,
        backgroundColor: '#161b22', borderBottomWidth: 1, borderBottomColor: '#30363d',
    },
    paneLabel: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
    paneLabelText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
    paneScroll: { flex: 1, backgroundColor: '#0d1117', padding: 10 },
    codeText: { fontFamily: 'monospace', fontSize: 12, lineHeight: 20 },
    oursText: { color: '#aff5b4', backgroundColor: '#0d2818' },
    theirsText: { color: '#ffa198', backgroundColor: '#3d0d0d' },

    divider: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
        backgroundColor: '#161b22', borderTopWidth: 1, borderBottomWidth: 1,
        borderColor: '#30363d', paddingVertical: 3,
    },
    dividerLine: { flex: 1, height: 1, backgroundColor: '#30363d' },
    dividerBadge: {
        marginHorizontal: 8, backgroundColor: '#b45309',
        borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2,
    },
    dividerBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 1 },

    actionRow: {
        flexDirection: 'row', gap: 10, paddingHorizontal: 14,
        paddingTop: 10, paddingBottom: 6, backgroundColor: '#161b22',
        borderTopWidth: 1, borderTopColor: '#30363d',
    },
    actionBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
    acceptOursBtn: { backgroundColor: '#196c2e', borderWidth: 1, borderColor: '#2ea043' },
    acceptTheirsBtn: { backgroundColor: '#6e2a2a', borderWidth: 1, borderColor: '#da3633' },
    actionBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
    actionBtnSub: { color: 'rgba(255,255,255,0.5)', fontSize: 9, marginTop: 2 },

    cancelBtn: {
        alignItems: 'center', paddingVertical: 10,
        backgroundColor: '#161b22', borderTopWidth: 1, borderTopColor: '#21262d',
    },
    cancelBtnText: { color: '#6e7681', fontSize: 11 },
});
