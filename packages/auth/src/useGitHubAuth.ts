import { useSSO, useAuth, useClerk } from '@clerk/clerk-expo';
import { useState, useCallback } from 'react';
import type { GitHubRepo, GitHubUser, UseGitHubAuthReturn } from './types';

const GITHUB_API_BASE = 'https://api.github.com';

export function useGitHubAuth(): UseGitHubAuthReturn {
  const { startSSOFlow } = useSSO();
  const { isSignedIn, isLoaded, signOut: clerkSignOut } = useAuth();
  const clerk = useClerk();
  const [user, setUser] = useState<GitHubUser | null>(null);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      const token = await clerk.session?.getToken({ template: 'github' });
      return token || null;
    } catch (error) {
      console.error('Failed to get access token:', error);
      return null;
    }
  }, [clerk.session]);

  const fetchUser = useCallback(async (): Promise<GitHubUser | null> => {
    try {
      const response = await fetch(`${GITHUB_API_BASE}/user`, {
        headers: {
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'gitlane',
        },
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status}`);
      }

      const userData: GitHubUser = await response.json();
      setUser(userData);
      return userData;
    } catch (error) {
      console.error('Failed to fetch user:', error);
      return null;
    }
  }, []);

  const fetchRepos = useCallback(async (): Promise<GitHubRepo[]> => {
    try {
      const response = await fetch(`${GITHUB_API_BASE}/user/repos?sort=updated&per_page=100`, {
        headers: {
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'gitlane',
        },
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to fetch repos:', error);
      return [];
    }
  }, []);

  const signIn = useCallback(async () => {
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_github',
        redirectUrl: 'gitlane://',
      });

      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        await fetchUser();
      }
    } catch (error) {
      console.error('GitHub sign in failed:', error);
      throw error;
    }
  }, [startSSOFlow, fetchUser]);

  const signOut = useCallback(async () => {
    try {
      await clerkSignOut();
      setUser(null);
    } catch (error) {
      console.error('Sign out failed:', error);
      throw error;
    }
  }, [clerkSignOut]);

  return {
    isSignedIn: isSignedIn ?? false,
    isLoaded: isLoaded ?? false,
    user,
    signIn,
    signOut,
    fetchRepos,
    fetchUser,
    getAccessToken,
  };
}
