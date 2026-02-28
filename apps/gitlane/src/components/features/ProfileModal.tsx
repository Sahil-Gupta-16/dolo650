import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
    Image,
    Alert,
    Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
    useGitHubAuth,
    GitHubRepo,
    WorkflowRun,
    fetchWorkflowRuns,
    rerunWorkflow,
    getStoredToken,
} from '@repo/auth';
import { saveRepos, loadRepos, clearRepos } from '@/lib/db';
import { Palette, Typography } from '@/constants/theme';

// ─── helpers ──────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
    const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const mins = Math.floor(seconds / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

function conclusionColor(conclusion: WorkflowRun['conclusion'], status: WorkflowRun['status']): string {
    if (status === 'in_progress' || status === 'queued' || status === 'waiting') return Palette.modified;
    if (conclusion === 'success') return Palette.added;
    if (conclusion === 'failure') return Palette.danger;
    if (conclusion === 'cancelled') return Palette.textSecondary;
    return Palette.textSecondary;
}

function conclusionIcon(conclusion: WorkflowRun['conclusion'], status: WorkflowRun['status']): string {
    if (status === 'in_progress' || status === 'queued' || status === 'waiting') return 'progress-clock';
    if (conclusion === 'success') return 'check-circle';
    if (conclusion === 'failure') return 'close-circle';
    if (conclusion === 'cancelled') return 'cancel';
    return 'help-circle-outline';
}

function conclusionLabel(conclusion: WorkflowRun['conclusion'], status: WorkflowRun['status']): string {
    if (status === 'in_progress') return 'Running';
    if (status === 'queued' || status === 'waiting') return 'Queued';
    if (conclusion === 'success') return 'Passed';
    if (conclusion === 'failure') return 'Failed';
    if (conclusion === 'cancelled') return 'Cancelled';
    if (conclusion === 'skipped') return 'Skipped';
    return status;
}

// ─── Actions detail section ────────────────────────────────────────────────

function ActionsSection({ repoFullName }: { repoFullName: string }) {
    const [runs, setRuns] = useState<WorkflowRun[]>([]);
    const [loading, setLoading] = useState(true);
    const [rerunningId, setRerunningId] = useState<number | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const token = await getStoredToken();
            if (!token || cancelled) return;
            try {
                const data = await fetchWorkflowRuns(token, repoFullName);
                if (!cancelled) setRuns(data);
            } catch {
                // silently fail
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [repoFullName]);

    const handleRerun = async (run: WorkflowRun) => {
        setRerunningId(run.id);
        try {
            const token = await getStoredToken();
            if (!token) return;
            await rerunWorkflow(token, repoFullName, run.id);
            Alert.alert('Re-run triggered', `Workflow "${run.name}" #${run.run_number} is being re-run.`);
            // Refresh runs
            const data = await fetchWorkflowRuns(token, repoFullName);
            setRuns(data);
        } catch (e: any) {
            Alert.alert('Re-run failed', e.message);
        } finally {
            setRerunningId(null);
        }
    };

    if (loading) {
        return (
            <View style={styles.actionsLoading}>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={styles.actionsLoadingText}>Loading Actions...</Text>
            </View>
        );
    }

    if (runs.length === 0) {
        return (
            <View style={styles.actionsEmpty}>
                <MaterialCommunityIcons name="robot-off-outline" size={16} color={Palette.textSecondary} />
                <Text style={styles.actionsEmptyText}>No workflow runs</Text>
            </View>
        );
    }

    return (
        <View style={styles.actionsContainer}>
            <Text style={styles.actionsTitle}>RECENT ACTIONS</Text>
            {runs.map((run) => {
                const color = conclusionColor(run.conclusion, run.status);
                const icon = conclusionIcon(run.conclusion, run.status);
                const canRerun = run.status === 'completed' && (run.conclusion === 'failure' || run.conclusion === 'cancelled');

                return (
                    <View key={run.id} style={styles.runRow}>
                        <MaterialCommunityIcons name={icon as any} size={16} color={color} />
                        <View style={styles.runInfo}>
                            <Text style={styles.runName} numberOfLines={1}>{run.name}</Text>
                            <Text style={styles.runMeta}>
                                #{run.run_number} · {run.head_branch} · {timeAgo(run.created_at)}
                            </Text>
                        </View>
                        <View style={[styles.runStatusBadge, { backgroundColor: color + '22' }]}>
                            <Text style={[styles.runStatusText, { color }]}>
                                {conclusionLabel(run.conclusion, run.status)}
                            </Text>
                        </View>
                        {canRerun && (
                            <TouchableOpacity
                                style={styles.rerunBtn}
                                onPress={() => handleRerun(run)}
                                disabled={rerunningId === run.id}
                            >
                                {rerunningId === run.id ? (
                                    <ActivityIndicator size="small" color={Palette.primary} />
                                ) : (
                                    <MaterialCommunityIcons name="refresh" size={16} color={Palette.primary} />
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                );
            })}
        </View>
    );
}

// ─── Repo card ─────────────────────────────────────────────────────────────

function RepoCard({
    repo,
    index,
    onCloneLocally,
    cloningId,
}: {
    repo: GitHubRepo;
    index: number;
    onCloneLocally: (repo: GitHubRepo) => void;
    cloningId: number | null;
}) {
    const langColor = repo.language ? Palette.accentPurple : Palette.textSecondary;
    const isCloning = cloningId === repo.id;
    const [expanded, setExpanded] = useState(false);

    return (
        <Animated.View entering={FadeInDown.delay(50 * index).duration(400)}>
            <TouchableOpacity
                style={styles.repoCard}
                activeOpacity={0.85}
                onPress={() => setExpanded(!expanded)}
            >
                {/* top row: name + visibility */}
                <View style={styles.repoCardHeader}>
                    <MaterialCommunityIcons
                        name="source-repository"
                        size={16}
                        color={Palette.primary}
                        style={{ marginRight: 8 }}
                    />
                    <Text style={styles.repoName} numberOfLines={1}>
                        {repo.name}
                    </Text>
                    <View
                        style={[
                            styles.visibilityBadge,
                            { backgroundColor: repo.private ? Palette.modified + '22' : Palette.added + '22' },
                        ]}
                    >
                        <Text
                            style={[
                                styles.visibilityText,
                                { color: repo.private ? Palette.modified : Palette.added },
                            ]}
                        >
                            {repo.private ? 'private' : 'public'}
                        </Text>
                    </View>
                    <MaterialCommunityIcons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={Palette.textSecondary}
                        style={{ marginLeft: 6 }}
                    />
                </View>

                {/* description */}
                {repo.description ? (
                    <Text style={styles.repoDesc} numberOfLines={2}>
                        {repo.description}
                    </Text>
                ) : null}

                {/* meta row */}
                <View style={styles.metaRow}>
                    {repo.language ? (
                        <View style={styles.metaItem}>
                            <View style={[styles.langDot, { backgroundColor: langColor }]} />
                            <Text style={styles.metaText}>{repo.language}</Text>
                        </View>
                    ) : null}
                    <View style={styles.metaItem}>
                        <MaterialCommunityIcons name="star-outline" size={13} color={Palette.textSecondary} />
                        <Text style={styles.metaText}>{repo.stargazers_count}</Text>
                    </View>
                    <View style={styles.metaItem}>
                        <MaterialCommunityIcons name="clock-outline" size={13} color={Palette.textSecondary} />
                        <Text style={styles.metaText}>{timeAgo(repo.updated_at)}</Text>
                    </View>
                </View>

                {/* Expanded: Actions + Clone */}
                {expanded && (
                    <View style={styles.expandedSection}>
                        {/* Actions detail */}
                        <ActionsSection repoFullName={repo.full_name} />

                        {/* Clone Locally button */}
                        <TouchableOpacity
                            style={[styles.cloneBtn, isCloning && styles.cloneBtnDisabled]}
                            activeOpacity={0.75}
                            onPress={(e) => {
                                e.stopPropagation?.();
                                onCloneLocally(repo);
                            }}
                            disabled={isCloning}
                        >
                            {isCloning ? (
                                <ActivityIndicator size="small" color={Palette.textOnAction} />
                            ) : (
                                <>
                                    <MaterialCommunityIcons name="download" size={16} color={Palette.textOnAction} style={{ marginRight: 6 }} />
                                    <Text style={styles.cloneBtnText}>Clone Locally</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </TouchableOpacity>
        </Animated.View>
    );
}

// ─── Not-connected state ───────────────────────────────────────────────────

function ConnectCard({ onConnect, loading }: { onConnect: () => void; loading: boolean }) {
    return (
        <Animated.View entering={FadeInUp.duration(500)} style={styles.connectCard}>
            <View style={styles.githubIconWrap}>
                <MaterialCommunityIcons name="github" size={64} color={Palette.textPrimary} />
            </View>
            <Text style={styles.connectTitle}>Connect GitHub</Text>
            <Text style={styles.connectSub}>
                Link your GitHub account to browse your repositories directly from GitLane.
            </Text>
            <TouchableOpacity
                style={[styles.connectBtn, loading && styles.connectBtnDisabled]}
                onPress={onConnect}
                disabled={loading}
                activeOpacity={0.8}
            >
                {loading ? (
                    <ActivityIndicator color={Palette.textOnAction} />
                ) : (
                    <>
                        <MaterialCommunityIcons name="github" size={20} color={Palette.textOnAction} style={{ marginRight: 8 }} />
                        <Text style={styles.connectBtnText}>Continue with GitHub</Text>
                    </>
                )}
            </TouchableOpacity>
        </Animated.View>
    );
}

// ─── Main modal ────────────────────────────────────────────────────────────

interface ProfileModalProps {
    visible: boolean;
    onClose: () => void;
    onCloneRepo: (url: string) => Promise<void>;
}

export default function ProfileModal({ visible, onClose, onCloneRepo }: ProfileModalProps) {
    const insets = useSafeAreaInsets();
    const [cachedRepos, setCachedRepos] = useState<GitHubRepo[]>([]);
    const [dbLoading, setDbLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [cloningId, setCloningId] = useState<number | null>(null);

    // When repos are fetched from API, persist them
    const onReposFetched = async (repos: GitHubRepo[]) => {
        await saveRepos(repos);
        setCachedRepos(repos);
    };

    const { user, repos: liveRepos, loading, error, isConnected, connect, disconnect, refreshRepos } =
        useGitHubAuth(onReposFetched);

    // Load from AsyncStorage on mount
    useEffect(() => {
        (async () => {
            const stored = await loadRepos();
            setCachedRepos(stored);
            setDbLoading(false);
        })();
    }, []);

    // When live repos arrive, update cache display
    useEffect(() => {
        if (liveRepos.length > 0) setCachedRepos(liveRepos);
    }, [liveRepos]);

    const displayRepos = liveRepos.length > 0 ? liveRepos : cachedRepos;

    const handleDisconnect = () => {
        Alert.alert('Disconnect GitHub', 'This will remove your GitHub connection and cached repos.', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Disconnect',
                style: 'destructive',
                onPress: async () => {
                    await disconnect();
                    await clearRepos();
                    setCachedRepos([]);
                },
            },
        ]);
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        const fresh = await refreshRepos();
        if (fresh.length > 0) {
            await saveRepos(fresh);
            setCachedRepos(fresh);
        }
        setRefreshing(false);
    };

    const handleCloneLocally = async (repo: GitHubRepo) => {
        setCloningId(repo.id);
        try {
            await onCloneRepo(repo.clone_url);
            Alert.alert('Cloned!', `"${repo.name}" has been cloned locally and added to your home screen.`);
        } catch (e: any) {
            Alert.alert('Clone Failed', e.message ?? 'Something went wrong while cloning.');
        } finally {
            setCloningId(null);
        }
    };

    const isLoading = loading || dbLoading;

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
            <View style={[styles.container, { paddingTop: insets.top }]}>
                {/* Header */}
                <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
                    <Text style={styles.headerTitle}>Profile</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {isConnected && (
                            <TouchableOpacity onPress={handleDisconnect} style={styles.disconnectBtn}>
                                <MaterialCommunityIcons name="link-off" size={18} color={Palette.danger} />
                                <Text style={styles.disconnectText}>Disconnect</Text>
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <MaterialCommunityIcons name="close" size={22} color={Palette.textSecondary} />
                        </TouchableOpacity>
                    </View>
                </Animated.View>

                {/* Error banner */}
                {error ? (
                    <View style={styles.errorBanner}>
                        <MaterialCommunityIcons name="alert-circle-outline" size={16} color={Palette.danger} />
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                ) : null}

                {/* Body */}
                {isLoading && !isConnected ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={Palette.primary} />
                    </View>
                ) : !isConnected ? (
                    <ScrollView contentContainerStyle={styles.center}>
                        <ConnectCard onConnect={connect} loading={loading} />
                    </ScrollView>
                ) : (
                    <ScrollView
                        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={handleRefresh}
                                tintColor={Palette.textSecondary}
                                colors={[Palette.primary]}
                            />
                        }
                    >
                        {/* User card */}
                        {user && (
                            <Animated.View entering={FadeInDown.duration(500)} style={styles.userCard}>
                                <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
                                <View style={{ flex: 1, marginLeft: 16 }}>
                                    <Text style={styles.userName}>{user.name ?? user.login}</Text>
                                    <Text style={styles.userLogin}>@{user.login}</Text>
                                    <View style={styles.userStats}>
                                        <View style={styles.statItem}>
                                            <MaterialCommunityIcons name="source-repository" size={13} color={Palette.textSecondary} />
                                            <Text style={styles.statText}>{user.public_repos} repos</Text>
                                        </View>
                                        <View style={styles.statItem}>
                                            <MaterialCommunityIcons name="account-group-outline" size={13} color={Palette.textSecondary} />
                                            <Text style={styles.statText}>{user.followers} followers</Text>
                                        </View>
                                    </View>
                                </View>
                            </Animated.View>
                        )}

                        {/* Repos section */}
                        <Text style={styles.sectionLabel}>
                            {displayRepos.length > 0
                                ? `REPOSITORIES (${displayRepos.length})`
                                : 'REPOSITORIES'}
                        </Text>
                        <Text style={styles.sectionHint}>Tap a repo to see Actions & clone options</Text>

                        {loading && displayRepos.length === 0 ? (
                            <ActivityIndicator color={Palette.primary} style={{ marginTop: 32 }} />
                        ) : displayRepos.length === 0 ? (
                            <View style={styles.emptyState}>
                                <MaterialCommunityIcons name="source-repository" size={40} color={Palette.border} />
                                <Text style={styles.emptyText}>No repositories found</Text>
                            </View>
                        ) : (
                            displayRepos.map((repo, i) => (
                                <RepoCard
                                    key={repo.id}
                                    repo={repo}
                                    index={i}
                                    onCloneLocally={handleCloneLocally}
                                    cloningId={cloningId}
                                />
                            ))
                        )}
                    </ScrollView>
                )}
            </View>
        </Modal>
    );
}

// ─── Styles ────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Palette.background },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
    },
    headerTitle: { color: Palette.textPrimary, fontSize: 28, fontWeight: '800' },
    closeBtn: {
        padding: 8,
        backgroundColor: Palette.elevated,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    disconnectBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Palette.danger + '18',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        gap: 6,
    },
    disconnectText: { color: Palette.danger, fontSize: 13, fontWeight: '600' },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Palette.danger + '22',
        marginHorizontal: 20,
        marginBottom: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        gap: 8,
    },
    errorText: { color: Palette.danger, fontSize: 13, flex: 1 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    scrollContent: { paddingHorizontal: 20 },

    // --- Connect card ---
    connectCard: {
        backgroundColor: Palette.surface,
        borderRadius: 28,
        padding: 32,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Palette.border,
        width: '100%',
    },
    githubIconWrap: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: Palette.elevated,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    connectTitle: {
        color: Palette.textPrimary,
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 10,
    },
    connectSub: {
        color: Palette.textSecondary,
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 28,
    },
    connectBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Palette.primary,
        paddingHorizontal: 28,
        paddingVertical: 16,
        borderRadius: 16,
        width: '100%',
        justifyContent: 'center',
    },
    connectBtnDisabled: { opacity: 0.6 },
    connectBtnText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '700' },

    // --- User card ---
    userCard: {
        backgroundColor: Palette.surface,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: Palette.border,
        padding: 20,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        marginTop: 4,
    },
    avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: Palette.elevated },
    userName: { color: '#E6EDF3', fontSize: 20, fontWeight: '800', marginBottom: 2, letterSpacing: -0.3 },
    userLogin: { color: '#8B949E', fontSize: 14, marginBottom: 12, fontWeight: '500' },
    userStats: { flexDirection: 'row', gap: 16 },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statText: { color: Palette.textSecondary, fontSize: 12 },

    // --- Repo cards ---
    sectionLabel: {
        color: '#8B949E',
        fontSize: 13,
        letterSpacing: 2,
        fontWeight: '700',
        marginBottom: 4,
        paddingHorizontal: 10,
    },
    sectionHint: {
        color: '#8B949E',
        fontSize: 12,
        opacity: 0.8,
        marginBottom: 20,
        paddingHorizontal: 10,
    },
    repoCard: {
        backgroundColor: '#161B22',
        padding: 24,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: '#30363D',
        marginBottom: 20,
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
    },
    repoCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    repoName: {
        color: '#E6EDF3',
        fontSize: 18,
        fontWeight: '800',
        flex: 1,
        letterSpacing: -0.3,
        marginRight: 8,
    },
    visibilityBadge: { 
        paddingHorizontal: 10, 
        paddingVertical: 4, 
        borderRadius: 12, 
        backgroundColor: 'rgba(255,255,255,0.05)', 
        borderWidth: 1, 
        borderColor: '#30363D' 
    },
    visibilityText: { 
        fontSize: 11, 
        fontWeight: '700', 
        letterSpacing: 0.5 
    },
    repoDesc: { color: '#8B949E', fontSize: 13, lineHeight: 20, marginBottom: 16 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 4 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    langDot: { width: 10, height: 10, borderRadius: 5 },
    metaText: { color: '#8B949E', fontSize: 13, fontWeight: '600' },

    // --- Expanded section ---
    expandedSection: {
        marginTop: 14,
        borderTopWidth: 1,
        borderTopColor: Palette.border,
        paddingTop: 14,
    },

    // --- Actions ---
    actionsContainer: { marginBottom: 14 },
    actionsTitle: {
        color: Palette.textSecondary,
        fontSize: 10,
        letterSpacing: 1.2,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    actionsLoading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        marginBottom: 14,
    },
    actionsLoadingText: { color: Palette.textSecondary, fontSize: 12 },
    actionsEmpty: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        marginBottom: 14,
    },
    actionsEmptyText: { color: Palette.textSecondary, fontSize: 12 },
    runRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Palette.elevated,
        borderRadius: 12,
        padding: 10,
        marginBottom: 6,
        gap: 8,
    },
    runInfo: { flex: 1 },
    runName: { color: Palette.textPrimary, fontSize: 13, fontWeight: '600' },
    runMeta: { color: Palette.textSecondary, fontSize: 11, marginTop: 2 },
    runStatusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    runStatusText: { fontSize: 10, fontWeight: '700' },
    rerunBtn: {
        padding: 6,
        borderRadius: 8,
        backgroundColor: Palette.primary + '18',
    },

    // --- Clone button ---
    cloneBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.added,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 12,
    },
    cloneBtnDisabled: { opacity: 0.6 },
    cloneBtnText: { color: Palette.textOnAction, fontSize: 13, fontWeight: '700' },

    // --- Empty ---
    emptyState: { alignItems: 'center', paddingVertical: 48, gap: 12 },
    emptyText: { color: Palette.textSecondary, fontSize: 14 },
});
