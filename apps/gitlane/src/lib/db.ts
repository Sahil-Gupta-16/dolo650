/**
 * AsyncStorage wrapper for persisting GitHub repos locally.
 * Replaces the expo-sqlite implementation — no native modules needed.
 *
 * Storage key: GITHUB_REPOS
 * Format: JSON array of GitHubRepo objects
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GitHubRepo } from '@repo/auth';

const REPOS_KEY = 'GITHUB_REPOS';

/** Persist all fetched repos (replaces the entire local cache). */
export async function saveRepos(repos: GitHubRepo[]): Promise<void> {
    await AsyncStorage.setItem(REPOS_KEY, JSON.stringify(repos));
}

/** Load all cached repos. Returns [] if nothing stored yet. */
export async function loadRepos(): Promise<GitHubRepo[]> {
    try {
        const raw = await AsyncStorage.getItem(REPOS_KEY);
        if (!raw) return [];
        return JSON.parse(raw) as GitHubRepo[];
    } catch {
        return [];
    }
}

/** Clear the repo cache (call on disconnect). */
export async function clearRepos(): Promise<void> {
    await AsyncStorage.removeItem(REPOS_KEY);
}
