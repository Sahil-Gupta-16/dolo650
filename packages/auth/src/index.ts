/**
 * @repo/auth
 * GitHub OAuth hook + secure token storage.
 *
 * Redirect URI strategy:
 *   Development (Expo dev client / Go): uses the Expo auth proxy
 *   → https://auth.expo.io/@<expo-username>/gitlane  (set this once in GitHub OAuth App)
 *   Production (standalone APK): uses the app scheme gitlane://
 *   → also add  gitlane://  to the GitHub OAuth App callback URLs
 *
 * Set in GitHub OAuth App → Authorization callback URL:
 *   https://auth.expo.io/@your-expo-username/gitlane
 */

import { useEffect, useState, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import {
    makeRedirectUri,
    useAuthRequest,
    exchangeCodeAsync,
    TokenResponse,
    DiscoveryDocument,
} from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

// ─── GitHub OAuth endpoints ────────────────────────────────────────────────
const discovery: DiscoveryDocument = {
    authorizationEndpoint: 'https://github.com/login/oauth/authorize',
    tokenEndpoint: 'https://github.com/login/oauth/access_token',
    revocationEndpoint: 'https://github.com/login/oauth/revoke',
};

// ─── Secure storage keys ───────────────────────────────────────────────────
const TOKEN_KEY = 'github_access_token';
const USER_KEY = 'github_user';

// ─── Types ─────────────────────────────────────────────────────────────────
export interface GitHubUser {
    id: number;
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
    public_repos: number;
    followers: number;
}

export interface GitHubRepo {
    id: number;
    name: string;
    full_name: string;
    description: string | null;
    html_url: string;
    clone_url: string;
    ssh_url: string;
    private: boolean;
    default_branch: string;
    updated_at: string;
    stargazers_count: number;
    language: string | null;
    owner: {
        login: string;
        avatar_url: string;
    };
}

export interface GitHubAuthState {
    user: GitHubUser | null;
    repos: GitHubRepo[];
    loading: boolean;
    error: string | null;
    isConnected: boolean;
}

// ─── Actions types ─────────────────────────────────────────────────────────

export interface WorkflowRun {
    id: number;
    name: string;
    head_branch: string;
    status: 'queued' | 'in_progress' | 'completed' | 'waiting';
    conclusion: 'success' | 'failure' | 'cancelled' | 'skipped' | 'timed_out' | 'action_required' | null;
    html_url: string;
    created_at: string;
    updated_at: string;
    run_number: number;
}

// ─── Secure storage helpers ────────────────────────────────────────────────

export async function getStoredToken(): Promise<string | null> {
    try {
        return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
        return null;
    }
}

export async function saveToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveUser(user: GitHubUser): Promise<void> {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function getStoredUser(): Promise<GitHubUser | null> {
    try {
        const raw = await SecureStore.getItemAsync(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export async function clearUser(): Promise<void> {
    await SecureStore.deleteItemAsync(USER_KEY);
}

// ─── GitHub API helpers ────────────────────────────────────────────────────

export async function fetchGitHubUser(token: string): Promise<GitHubUser> {
    const res = await fetch('https://api.github.com/user', {
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
        },
    });
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

export async function fetchGitHubRepos(token: string): Promise<GitHubRepo[]> {
    const res = await fetch(
        'https://api.github.com/user/repos?sort=updated&per_page=100',
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        }
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

// ─── GitHub Actions API helpers ────────────────────────────────────────────

export async function fetchWorkflowRuns(
    token: string,
    repoFullName: string,
    perPage = 5,
): Promise<WorkflowRun[]> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/actions/runs?per_page=${perPage}`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) {
        if (res.status === 404) return []; // repo has no Actions
        throw new Error(`GitHub Actions API error: ${res.status}`);
    }
    const data = await res.json();
    return data.workflow_runs ?? [];
}

export async function rerunWorkflow(
    token: string,
    repoFullName: string,
    runId: number,
): Promise<void> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/actions/runs/${runId}/rerun`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`Re-run failed: ${res.status}`);
}

// ─── GitHub API helpers: repos, orgs, PRs, issues, releases ─────────────────

export async function fetchCollaborators(
    token: string,
    repoFullName: string,
): Promise<any[]> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/collaborators`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

export async function fetchOrgMembers(
    token: string,
    org: string,
): Promise<any[]> {
    const res = await fetch(
        `https://api.github.com/orgs/${org}/members`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

export async function fetchPullRequests(
    token: string,
    repoFullName: string,
    state: 'open' | 'closed' | 'all' = 'open',
    perPage = 30,
): Promise<any[]> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/pulls?state=${state}&per_page=${perPage}`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

export async function fetchIssues(
    token: string,
    repoFullName: string,
    state: 'open' | 'closed' | 'all' = 'open',
    perPage = 30,
): Promise<any[]> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/issues?state=${state}&per_page=${perPage}`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

export async function fetchReleases(
    token: string,
    repoFullName: string,
    perPage = 30,
): Promise<any[]> {
    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/releases?per_page=${perPage}`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github.v3+json',
            },
        },
    );
    if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
    return res.json();
}

/**
 * Manual token exchange — GitHub does not support PKCE on the token endpoint
 * so we must POST client_secret ourselves. Keys come from EXPO_PUBLIC_ env vars
 * which are baked in at build time (not exposed to users but visible in bundle;
 * acceptable for a dev/hackathon context).
 */
async function exchangeCodeForToken(
    code: string,
    redirectUri: string,
    clientId: string,
    clientSecret: string,
): Promise<string> {
    const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri,
        }),
    });

    const data = await res.json();
    if (data.error) {
        throw new Error(data.error_description ?? data.error);
    }
    if (!data.access_token) {
        throw new Error('No access_token in response');
    }
    return data.access_token as string;
}

// ─── Main hook ─────────────────────────────────────────────────────────────

export interface UseGitHubAuthReturn extends GitHubAuthState {
    /** Opens the GitHub OAuth flow in an in-app browser */
    connect: () => Promise<void>;
    /** Clears token + user from secure storage and resets state */
    disconnect: () => Promise<void>;
    /** Re-fetches repos from the API (requires being connected) */
    refreshRepos: () => Promise<GitHubRepo[]>;
}

export function useGitHubAuth(
    onReposFetched?: (repos: GitHubRepo[]) => void
): UseGitHubAuthReturn {
    const clientId: string = process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID ?? '';
    const clientSecret: string = process.env.EXPO_PUBLIC_GITHUB_CLIENT_SECRET ?? '';

    // Expo auth proxy: stable URL regardless of local IP.
    // Set https://auth.expo.io/@<your-expo-username>/gitlane in your GitHub OAuth App.
    const redirectUri = makeRedirectUri({
        scheme: 'gitlane',
        path: 'oauthredirect',
    });

    const [state, setState] = useState<GitHubAuthState>({
        user: null,
        repos: [],
        loading: true,
        error: null,
        isConnected: false,
    });

    const [request, response, promptAsync] = useAuthRequest(
        {
            clientId,
            scopes: ['repo', 'user:email', 'read:user', 'workflow'],
            redirectUri,
            // GitHub does not support PKCE, so we disable it:
            usePKCE: false,
        },
        discovery
    );

    // Re-hydrate from secure storage on mount
    useEffect(() => {
        (async () => {
            const [token, user] = await Promise.all([getStoredToken(), getStoredUser()]);
            if (token && user) {
                setState({ user, repos: [], loading: false, error: null, isConnected: true });
            } else {
                setState(prev => ({ ...prev, loading: false }));
            }
        })();
    }, []);

    // Handle OAuth redirect response
    useEffect(() => {
        if (!response) return;

        if (response.type === 'success') {
            const { code } = response.params;
            (async () => {
                setState(prev => ({ ...prev, loading: true, error: null }));
                try {
                    const token = await exchangeCodeForToken(code, redirectUri, clientId, clientSecret);
                    await saveToken(token);

                    const [user, repos] = await Promise.all([
                        fetchGitHubUser(token),
                        fetchGitHubRepos(token),
                    ]);
                    await saveUser(user);

                    setState({ user, repos, loading: false, error: null, isConnected: true });
                    onReposFetched?.(repos);
                } catch (err: any) {
                    setState(prev => ({ ...prev, loading: false, error: err.message }));
                }
            })();
        } else if (response.type === 'error') {
            setState(prev => ({
                ...prev,
                loading: false,
                error: response.error?.message ?? 'OAuth error',
            }));
        } else if (response.type === 'cancel' || response.type === 'dismiss') {
            setState(prev => ({ ...prev, loading: false }));
        }
    }, [response]);

    const connect = useCallback(async () => {
        if (!request) return;
        setState(prev => ({ ...prev, loading: true, error: null }));
        try {
            await promptAsync();
        } catch (err: any) {
            setState(prev => ({ ...prev, loading: false, error: err.message }));
        }
    }, [request, promptAsync]);

    const disconnect = useCallback(async () => {
        await Promise.all([clearToken(), clearUser()]);
        setState({ user: null, repos: [], loading: false, error: null, isConnected: false });
    }, []);

    const refreshRepos = useCallback(async (): Promise<GitHubRepo[]> => {
        const token = await getStoredToken();
        if (!token) return [];
        setState(prev => ({ ...prev, loading: true, error: null }));
        try {
            const repos = await fetchGitHubRepos(token);
            setState(prev => ({ ...prev, repos, loading: false }));
            onReposFetched?.(repos);
            return repos;
        } catch (err: any) {
            setState(prev => ({ ...prev, loading: false, error: err.message }));
            return [];
        }
    }, [onReposFetched]);

    return { ...state, connect, disconnect, refreshRepos };
}
