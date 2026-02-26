import React, { useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useGitHubAuth, GitHubRepo } from '@repo/auth';
import { saveRepos, loadRepos, clearRepos } from '@/lib/db';
import { Palette, Typography } from '../../../Theme';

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

// ─── Sub-components ────────────────────────────────────────────────────────

function RepoCard({ repo, index }: { repo: GitHubRepo; index: number }) {
    const langColor = repo.language ? Palette.accentPurple : Palette.textSecondary;

    return (
        <Animated.View entering={FadeInDown.delay(50 * index).duration(400)}>
            <TouchableOpacity style={styles.repoCard} activeOpacity={0.75}>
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

// ─── Main screen ───────────────────────────────────────────────────────────

export default function GitHubProfileScreen() {
    const [cachedRepos, setCachedRepos] = useState<GitHubRepo[]>([]);
    const [dbLoading, setDbLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // When repos are fetched from API, persist them
    const onReposFetched = async (repos: GitHubRepo[]) => {
        await saveRepos(repos);
        setCachedRepos(repos);
    };

    const { user, repos: liveRepos, loading, error, isConnected, connect, disconnect, refreshRepos } =
        useGitHubAuth(onReposFetched);

    // Load from SQLite on mount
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

    const isLoading = loading || dbLoading;

    return (
        <View style={styles.container}>
            <StatusBar style="light" />
            <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
                {/* Header */}
                <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
                    <Text style={styles.headerTitle}>Profile</Text>
                    {isConnected && (
                        <TouchableOpacity onPress={handleDisconnect} style={styles.disconnectBtn}>
                            <MaterialCommunityIcons name="link-off" size={18} color={Palette.danger} />
                            <Text style={styles.disconnectText}>Disconnect</Text>
                        </TouchableOpacity>
                    )}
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
                        contentContainerStyle={styles.scrollContent}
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

                        {loading && displayRepos.length === 0 ? (
                            <ActivityIndicator color={Palette.primary} style={{ marginTop: 32 }} />
                        ) : displayRepos.length === 0 ? (
                            <View style={styles.emptyState}>
                                <MaterialCommunityIcons name="source-repository" size={40} color={Palette.border} />
                                <Text style={styles.emptyText}>No repositories found</Text>
                            </View>
                        ) : (
                            displayRepos.map((repo, i) => <RepoCard key={repo.id} repo={repo} index={i} />)
                        )}
                    </ScrollView>
                )}
            </SafeAreaView>
        </View>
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
    scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },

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
    userName: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 2 },
    userLogin: { color: Palette.textSecondary, fontSize: 13, marginBottom: 8 },
    userStats: { flexDirection: 'row', gap: 16 },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statText: { color: Palette.textSecondary, fontSize: 12 },

    // --- Repo cards ---
    sectionLabel: {
        color: Palette.textSecondary,
        fontSize: 12,
        letterSpacing: 1.5,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    repoCard: {
        backgroundColor: Palette.surface,
        padding: 18,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Palette.border,
        marginBottom: 12,
    },
    repoCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    repoName: {
        color: Palette.primary,
        fontSize: 15,
        fontWeight: '700',
        flex: 1,
        fontFamily: Typography.mono,
    },
    visibilityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    visibilityText: { fontSize: 11, fontWeight: '700' },
    repoDesc: { color: Palette.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 10 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    langDot: { width: 10, height: 10, borderRadius: 5 },
    metaText: { color: Palette.textSecondary, fontSize: 12 },

    // --- Empty ---
    emptyState: { alignItems: 'center', paddingVertical: 48, gap: 12 },
    emptyText: { color: Palette.textSecondary, fontSize: 14 },
});
