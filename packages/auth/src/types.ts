export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  private: boolean;
  fork: boolean;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  pushed_at: string;
  default_branch: string;
  owner: {
    login: string;
    id: number;
    avatar_url: string;
  };
}

export interface GitHubUser {
  id: number;
  login: string;
  avatar_url: string;
  html_url: string;
  name: string | null;
  email: string | null;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
}

export interface AuthState {
  isSignedIn: boolean;
  isLoaded: boolean;
  user: GitHubUser | null;
}

export interface UseGitHubAuthReturn extends AuthState {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  fetchRepos: () => Promise<GitHubRepo[]>;
  fetchUser: () => Promise<GitHubUser | null>;
  getAccessToken: () => Promise<string | null>;
}
