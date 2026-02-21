# @repo/auth

GitHub OAuth authentication package for GitLane using Clerk.

## Installation

```bash
bun add @clerk/clerk-expo expo-secure-store
```

## Setup

### 1. Create GitHub OAuth App

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in:
   - **Application name**: GitLane
   - **Homepage URL**: `https://expo.dev` (for development)
   - **Authorization callback URL**: `https://api.clerk.com/v1/oauth_callback`
4. Copy the **Client ID** and **Client Secret**

### 2. Configure Clerk

1. Create an account at [Clerk](https://clerk.com)
2. Create a new application
3. Go to **SSO Connections** → Enable **GitHub**
4. Paste your GitHub Client ID and Client Secret
5. Copy your **Publishable Key** (starts with `pk_test_` or `pk_live_`)

### 3. Environment Variables

Copy `.env.example` to `.env` and fill in:

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_your_key_here
EXPO_PUBLIC_GITHUB_CLIENT_ID=your_github_client_id
```

## Usage

### Wrap your app with ClerkProvider

```tsx
import { ClerkProvider } from '@repo/auth';
import * as SecureStore from 'expo-secure-store';

const tokenCache = {
  getToken: (key: string) => SecureStore.getItemAsync(key),
  saveToken: (key: string, value: string) => SecureStore.setItemAsync(key, value),
};

export default function App() {
  return (
    <ClerkProvider tokenCache={tokenCache} publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY}>
      {/* Your app */}
    </ClerkProvider>
  );
}
```

### Use the GitHub Auth Hook

```tsx
import { useGitHubAuth } from '@repo/auth';

function MyComponent() {
  const { isSignedIn, signIn, signOut, fetchRepos, user } = useGitHubAuth();

  const handleSignIn = async () => {
    await signIn();
  };

  const handleFetchRepos = async () => {
    const repos = await fetchRepos();
    console.log(repos);
  };

  if (!isSignedIn) {
    return <Button onPress={handleSignIn} title="Sign in with GitHub" />;
  }

  return (
    <View>
      <Text>Welcome, {user?.login}</Text>
      <Button onPress={handleFetchRepos} title="Fetch Repos" />
      <Button onPress={signOut} title="Sign out" />
    </View>
  );
}
```

## API

### `useGitHubAuth()`

Returns:
- `isSignedIn: boolean` - Whether user is signed in
- `isLoaded: boolean` - Whether auth state is loaded
- `user: GitHubUser | null` - GitHub user profile
- `signIn(): Promise<void>` - Trigger GitHub OAuth flow
- `signOut(): Promise<void>` - Sign out user
- `fetchRepos(): Promise<GitHubRepo[]>` - Fetch user's repositories
- `fetchUser(): Promise<GitHubUser | null>` - Fetch user profile from GitHub
- `getAccessToken(): Promise<string | null>` - Get GitHub access token

## Types

```typescript
interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  private: boolean;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  default_branch: string;
  owner: { login: string; avatar_url: string };
}

interface GitHubUser {
  id: number;
  login: string;
  avatar_url: string;
  name: string | null;
  email: string | null;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
}
```
