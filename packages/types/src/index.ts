/**
 * GitLane Shared Types Package
 * 
 * This package contains shared TypeScript types used across the GitLane application.
 * Types are organized by domain: Git, GitHub, P2P, Server, and UI.
 */

// ============================================================================
// Repository Types
// ============================================================================

/**
 * Information about a local repository
 */
export interface RepoInfo {
  id: string;
  name: string;
  branch: string;
  status: RepoStatus;
  lastCommit: string;
  path: string;
  originType: OriginType;
  originName: string;
  originIcon: string;
  originColor: string;
  color: string;
}

/**
 * Repository status indicating if there are uncommitted changes
 */
export type RepoStatus = 'clean' | 'modified' | 'conflict';

/**
 * Type of remote origin for a repository
 */
export type OriginType = 'local' | 'github' | 'p2p';

// ============================================================================
// Git Types
// ============================================================================

/**
 * Git branch information
 */
export interface BranchInfo {
  name: string;
  isRemote: boolean;
  isCurrent: boolean;
  tracking?: string;
}

/**
 * Git commit information
 */
export interface CommitInfo {
  oid: string;
  message: string;
  author: string;
  email: string;
  timestamp: number;
  date?: Date;
}

/**
 * Git remote information
 */
export interface RemoteInfo {
  name: string;
  url: string;
  pushUrl?: string;
}

/**
 * A single conflict hunk within a conflicted file
 */
export interface ConflictHunk {
  ours: string[];
  theirs: string[];
}

/**
 * A conflicted file that needs resolution
 */
export interface ConflictFile {
  filepath: string;
  hunks: ConflictHunk[];
  oursContent: string;
  theirsContent: string;
  rawContent: string;
}

/**
 * Result of a merge or pull operation
 */
export type MergeResult =
  | { status: 'ok'; oid: string | undefined }
  | { status: 'conflict'; files: ConflictFile[] };

/**
 * Status entry from git status
 */
export interface StatusEntry {
  filepath: string;
  status: string;
  head: number;
  workdir: number;
  stage: number;
}

/**
 * Git operations that can be performed
 */
export type GitOperation = 'clone' | 'pull' | 'push' | 'fetch' | 'merge' | 'commit';

/**
 * Parameters for git operations
 */
export interface GitOperationParams {
  dir: string;
  remote?: string;
  ref?: string;
  branch?: string;
  message?: string;
  author?: {
    name: string;
    email: string;
  };
  token?: string;
}

// ============================================================================
// GitHub Types
// ============================================================================

/**
 * GitHub user information
 */
export interface GitHubUser {
  id: number;
  login: string;
  name?: string;
  email?: string;
  avatar_url: string;
  html_url: string;
  type?: 'User' | 'Organization';
}

/**
 * GitHub repository information
 */
export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  default_branch: string;
  owner: GitHubUser;
  size: number;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  created_at: string;
  updated_at: string;
  pushed_at: string;
}

/**
 * GitHub collaborator information
 */
export interface GitHubCollaborator {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  permissions: {
    admin: boolean;
    maintain: boolean;
    push: boolean;
    triage: boolean;
    pull: boolean;
  };
  role_name: string;
}

/**
 * GitHub organization member
 */
export interface GitHubOrgMember {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  role?: 'admin' | 'member';
}

/**
 * GitHub pull request information
 */
export interface GitHubPullRequest {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  html_url: string;
  diff_url: string;
  patch_url: string;
  user: GitHubUser;
  head: {
    ref: string;
    sha: string;
  };
  base: {
    ref: string;
    sha: string;
  };
  merged: boolean;
  merged_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * GitHub issue information
 */
export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: 'open' | 'closed';
  html_url: string;
  user: GitHubUser;
  labels: Array<{
    id: number;
    name: string;
    color: string;
  }>;
  assignees: GitHubUser[];
  comments: number;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

/**
 * GitHub release information
 */
export interface GitHubRelease {
  id: number;
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  html_url: string;
  zipball_url: string;
  tarball_url: string;
  author: GitHubUser;
  created_at: string;
  published_at: string | null;
}

/**
 * GitHub commit information (from API)
 */
export interface GitHubCommit {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      email: string;
      date: string;
    };
    committer: {
      name: string;
      email: string;
      date: string;
    };
  };
  author: GitHubUser | null;
  committer: GitHubUser | null;
  html_url: string;
}

// ============================================================================
// P2P Types
// ============================================================================

/**
 * P2P hosting information
 */
export interface P2PHostInfo {
  url: string;
  qrValue: string;
  stop: () => void;
  hotspotNote?: string | null;
}

/**
 * P2P connection information
 */
export interface P2PConnectionInfo {
  connected: boolean;
  peerAddress?: string;
  peerName?: string;
  lastSeen?: Date;
}

/**
 * P2P scan result
 */
export interface P2PScanResult {
  success: boolean;
  url?: string;
  error?: string;
}

// ============================================================================
// Server Types
// ============================================================================

/**
 * Server statistics
 */
export interface ServerStats {
  connectedUsers: number;
  activeConnections: number;
  totalPushes: number;
  totalPulls: number;
  uptime: number;
  serverVersion: string;
}

/**
 * Connected user information
 */
export interface ConnectedUser {
  id: string;
  address: string;
  connectedAt: Date;
  lastActivity: Date;
  currentRepo?: string;
  currentOperation?: GitOperation;
}

/**
 * Server configuration
 */
export interface ServerConfig {
  port: number;
  host: string;
  maxConnections: number;
  timeout: number;
  enableLogging: boolean;
}

// ============================================================================
// UI Types
// ============================================================================

/**
 * Modal state for the app
 */
export type ModalType = 'p2p' | 'clone' | 'new' | 'profile' | 'settings' | null;

/**
 * Modal state management
 */
export interface ModalState {
  activeModal: ModalType;
  isOpen: boolean;
}

/**
 * Action result for UI feedback
 */
export interface ActionResult {
  success: boolean;
  message: string;
  error?: string;
  data?: any;
}

/**
 * Loading state
 */
export interface LoadingState {
  isLoading: boolean;
  message?: string;
  progress?: number;
}

/**
 * Form field validation
 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * List item for repository selection
 */
export interface RepoListItem {
  name: string;
  branch: string;
  isSelected: boolean;
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Generic API response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Application error with code
 */
export interface AppError {
  code: string;
  message: string;
  details?: any;
  stack?: string;
}

/**
 * Git-specific errors
 */
export type GitErrorCode =
  | 'REPO_NOT_FOUND'
  | 'REMOTE_NOT_FOUND'
  | 'BRANCH_NOT_FOUND'
  | 'CONFLICT_DETECTED'
  | 'AUTH_FAILED'
  | 'NETWORK_ERROR'
  | 'INVALID_REF'
  | 'MERGE_FAILED'
  | 'PUSH_REJECTED';

/**
 * GitHub-specific errors
 */
export type GitHubErrorCode =
  | 'RATE_LIMITED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'VALIDATION_FAILED'
  | 'GITHUB_API_ERROR';

// ============================================================================
// Configuration Types
// ============================================================================

/**
 * App configuration
 */
export interface AppConfig {
  githubClientId: string;
  githubRedirectUri: string;
  p2pPort: number;
  p2pTimeout: number;
  maxConcurrentOperations: number;
  defaultBranch: string;
}

/**
 * Theme configuration
 */
export interface ThemeConfig {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    border: string;
    error: string;
    success: string;
    warning: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    full: number;
  };
}
