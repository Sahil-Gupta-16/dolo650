import { Libgit2 } from 'react-native-libgit2';

type RepoHandle = string;

interface StatusEntry {
  filepath: string;
  status: string;
}

interface CommitEntry {
  oid: string;
  message: string;
  author: string;
  email: string;
  time: number;
}

interface BranchEntry {
  name: string;
  isRemote: boolean;
}

type InitParams = {
  dir: string;
  defaultBranch?: string;
};

type CloneParams = {
  dir: string;
  url: string;
  token?: string;
};

type FetchParams = {
  dir: string;
  remote?: string;
  ref?: string;
  token?: string;
};

type PullParams = {
  dir: string;
  remote?: string;
  ref?: string;
  singleBranch?: boolean;
  author: { name: string; email: string };
  token?: string;
};

type AddParams = {
  dir: string;
  filepath?: string;
};

type CommitParams = {
  dir: string;
  message: string;
  author: {
    name: string;
    email: string;
  };
};

type PushParams = {
  dir: string;
  remote?: string;
  branch?: string;
  token?: string;
};

type BranchCreateParams = {
  dir: string;
  name: string;
  checkout?: boolean;
};

type BranchDeleteParams = {
  dir: string;
  name: string;
};

type BranchListParams = {
  dir: string;
};

type BranchCurrentParams = {
  dir: string;
};

type CheckoutParams = {
  dir: string;
  ref: string;
  force?: boolean;
};

type TagCreateParams = {
  dir: string;
  ref: string;
  value?: string;
  message?: string;
};

type TagListParams = {
  dir: string;
};

type TagDeleteParams = {
  dir: string;
  ref: string;
};

type MergeParams = {
  dir: string;
  theirs: string;
  author: { name: string; email: string };
  fastForward?: boolean;
};

type PullWithConflictDetectionParams = {
  dir: string;
  remote?: string;
  ref?: string;
  author: { name: string; email: string };
  token?: string;
};

type StatusParams = {
  dir: string;
};

type LogParams = {
  dir: string;
  filepath?: string;
  depth?: number;
  ref?: string;
};

type DiffParams = {
  dir: string;
  commitHash1: string;
  commitHash2: string;
};

const repoCache = new Map<string, string>();

function ensureRepoOpen(dir: string): string {
  const cached = repoCache.get(dir);
  if (cached) {
    const result = Libgit2.open(cached);
    if (!result.startsWith('Error')) {
      return cached;
    }
  }
  
  const result = Libgit2.open(dir);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  repoCache.set(dir, dir);
  return dir;
}

export async function init({ dir, defaultBranch }: InitParams) {
  const result = Libgit2.init(dir, false);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  repoCache.set(dir, dir);
  return result;
}

export async function clone({ dir, url, token }: CloneParams) {
  const result = Libgit2.clone(url, dir, token);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  repoCache.set(dir, dir);
  return result;
}

export async function fetch({ dir, remote, ref, token }: FetchParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.fetch(remote ?? 'origin', ref, token);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function add({ dir, filepath }: AddParams) {
  ensureRepoOpen(dir);
  const targetPath = filepath ?? '.';
  const result = Libgit2.add(targetPath);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function pull({
  dir,
  remote,
  ref,
  author,
  token,
}: PullParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.pull(remote ?? 'origin', ref ?? 'main', token);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function commit({ dir, message, author }: CommitParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.commit(message, author.name, author.email);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function push({ dir, remote, branch, token }: PushParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.push(remote ?? 'origin', branch ?? 'main', token);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function remove({ dir, filepath }: { dir: string; filepath: string }) {
  ensureRepoOpen(dir);
  const result = Libgit2.remove(filepath);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function statusMatrix({ dir }: { dir: string }) {
  ensureRepoOpen(dir);
  const result = Libgit2.status();
  try {
    const statusList: StatusEntry[] = JSON.parse(result);
    return statusList.map(entry => {
      let head = 1;
      let workdir = 0;
      let stage = 0;
      
      if (entry.status.includes('untracked') || entry.status === 'new,untracked') {
        head = 0;
        workdir = 2;
        stage = 0;
      } else if (entry.status === 'modified') {
        head = 1;
        workdir = 2;
        stage = 1;
      } else if (entry.status === 'deleted') {
        head = 1;
        workdir = 0;
        stage = 1;
      } else if (entry.status === 'added') {
        head = 0;
        workdir = 1;
        stage = 2;
      } else if (entry.status === 'modified,staged') {
        head = 1;
        workdir = 2;
        stage = 2;
      } else if (entry.status === 'deleted,staged') {
        head = 1;
        workdir = 0;
        stage = 2;
      }
      
      return [entry.filepath, head, workdir, stage];
    });
  } catch {
    return [];
  }
}

export async function resetIndex({ dir, filepath }: { dir: string; filepath?: string }) {
  ensureRepoOpen(dir);
  // Reset index by reading HEAD and writing to index
  // For now, just return success - full implementation would require reading HEAD tree
  return true;
}

export async function branchCreate({
  dir,
  name,
  checkout: doCheckout,
}: BranchCreateParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.branchCreate(name, doCheckout ?? false);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function branchDelete({ dir, name }: BranchDeleteParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.branchDelete(name);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function branchList({ dir }: BranchListParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.branchList();
  try {
    const branches: BranchEntry[] = JSON.parse(result);
    return branches.map(b => b.name);
  } catch {
    return [];
  }
}

export async function branchCurrent({ dir }: BranchCurrentParams) {
  ensureRepoOpen(dir);
  return Libgit2.branchCurrent();
}

export async function checkout({ dir, ref, force }: CheckoutParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.checkoutRef(ref, force ?? false);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return result;
}

export async function tagCreate({
  dir,
  ref,
  message,
}: TagCreateParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.tagCreate(ref, message ?? '');
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function tagList({ dir }: TagListParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.tagList();
  try {
    return JSON.parse(result);
  } catch {
    return [];
  }
}

export async function tagDelete({ dir, ref }: TagDeleteParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.tagDelete(ref);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function merge({
  dir,
  theirs,
  author,
}: MergeParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.merge(theirs, author.name, author.email);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function pullWithConflictDetection({
  dir,
  remote = 'origin',
  ref,
  author,
  token,
}: PullWithConflictDetectionParams): Promise<MergeResult> {
  await fetch({ dir, remote, ref, token });

  const currentBranch = await branchCurrent({ dir });
  const remoteRef = ref
    ? `${remote}/${ref}`
    : `${remote}/${currentBranch || 'main'}`;

  const result = Libgit2.pull(remote, remoteRef, token);

  if (result === 'CONFLICTS_DETECTED') {
    const files = await listConflictedFiles({ fs: null, dir });
    return { status: 'conflict', files };
  }

  if (result.startsWith('Error')) {
    throw new Error(result);
  }

  return { status: 'ok', oid: undefined };
}

export async function status({ dir }: StatusParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.status();
  try {
    const statusList: StatusEntry[] = JSON.parse(result);
    return statusList.map(entry => {
      let status = 'unmodified';
      if (entry.status.includes('untracked')) status = 'new,untracked';
      else if (entry.status.includes('added')) status = 'added';
      else if (entry.status.includes('deleted')) status = 'deleted';
      else if (entry.status.includes('modified')) status = 'modified';
      
      return { filepath: entry.filepath, status, head: 1, workdir: 1, stage: 1 };
    });
  } catch {
    return [];
  }
}

export async function log({ dir, depth, ref }: LogParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.log(depth ?? 10, ref);
  console.log('[gitlib] raw log result length:', result?.length);
  if (result && result.length < 200) {
    console.log('[gitlib] raw log result:', result);
  }
  try {
    const parsed = JSON.parse(result);
    console.log('[gitlib] parsed log length:', parsed?.length);
    return parsed;
  } catch (e) {
    console.error('[gitlib] error parsing log json:', e);
    return [];
  }
}

export async function diff({
  dir,
  commitHash1,
  commitHash2,
}: DiffParams) {
  ensureRepoOpen(dir);
  const result = Libgit2.diff(commitHash1, commitHash2);
  return result;
}

export async function isRepository({ dir }: { dir: string }) {
  return Libgit2.isRepository(dir);
}

export async function version() {
  return Libgit2.version();
}

export async function listRemotes({ dir }: { dir: string }): Promise<string[]> {
  ensureRepoOpen(dir);
  const result = Libgit2.listRemotes();
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
  return JSON.parse(result);
}

export async function addRemote({ dir, name, url }: { dir: string; name: string; url: string }): Promise<void> {
  ensureRepoOpen(dir);
  const result = Libgit2.addRemote(name, url);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

export async function getConfig({ dir, path }: { dir: string; path: string }): Promise<string> {
  ensureRepoOpen(dir);
  return Libgit2.getConfig(path);
}

export type ConflictHunk = {
  ours: string[];
  theirs: string[];
};

export type ConflictFile = {
  filepath: string;
  hunks: ConflictHunk[];
  oursContent: string;
  theirsContent: string;
  rawContent: string;
};

export type MergeResult =
  | { status: 'ok'; oid: string | undefined }
  | { status: 'conflict'; files: ConflictFile[] };

function detectLanguage(filepath: string): string {
  const ext = filepath.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    'ts': 'typescript',
    'tsx': 'typescriptreact',
    'js': 'javascript',
    'jsx': 'javascriptreact',
    'json': 'json',
    'md': 'markdown',
    'py': 'python',
    'java': 'java',
    'cpp': 'cpp',
    'c': 'c',
    'h': 'c',
    'hpp': 'cpp',
    'swift': 'swift',
    'go': 'go',
    'rs': 'rust',
    'rb': 'ruby',
    'php': 'php',
    'sh': 'bash',
    'yml': 'yaml',
    'yaml': 'yaml',
    'xml': 'xml',
    'css': 'css',
    'scss': 'scss',
    'html': 'html',
  };
  return langMap[ext] || 'text';
}

function splitIntoHunks(ours: string, theirs: string): ConflictHunk[] {
  const oursLines = ours.split('\n');
  const theirsLines = theirs.split('\n');
  return [{ ours: oursLines, theirs: theirsLines }];
}

export async function listConflictedFiles({ dir }: { fs?: any, dir: string }): Promise<ConflictFile[]> {
  ensureRepoOpen(dir);

  const result = Libgit2.getConflictedFiles();
  if (result.startsWith('Error')) {
    throw new Error(result);
  }

  const filePaths: string[] = JSON.parse(result);
  const conflictFiles: ConflictFile[] = [];

  for (const filepath of filePaths) {
    const versionsResult = Libgit2.getConflictVersions(filepath);
    if (versionsResult.startsWith('Error')) {
      console.warn(`[gitlib] Failed to get versions for ${filepath}: ${versionsResult}`);
      continue;
    }

    try {
      const versions = JSON.parse(versionsResult);
      const oursContent = versions.ours || '';
      const theirsContent = versions.theirs || '';

      const hunks = splitIntoHunks(oursContent, theirsContent);

      conflictFiles.push({
        filepath,
        hunks,
        oursContent,
        theirsContent,
        rawContent: `<<<<<<< ours\n${oursContent}\n=======\n${theirsContent}\n>>>>>>> theirs`,
      });
    } catch (e) {
      console.warn(`[gitlib] Failed to parse versions for ${filepath}:`, e);
    }
  }

  return conflictFiles;
}

type MergeWithConflictDetectionParams = {
  dir: string;
  theirs: string;
  author: { name: string; email: string };
};

export async function mergeWithConflictDetection({
  dir,
  theirs,
  author,
}: MergeWithConflictDetectionParams): Promise<MergeResult> {
  ensureRepoOpen(dir);

  const result = Libgit2.merge(theirs, author.name, author.email);

  if (result === 'CONFLICTS_DETECTED') {
    const files = await listConflictedFiles({ fs: null, dir });
    return { status: 'conflict', files };
  }

  if (result.startsWith('Error')) {
    throw new Error(result);
  }

  return { status: 'ok', oid: undefined };
}

type ResolveConflictParams = {
  dir: string;
  filepath: string;
  resolvedContent: string;
};

export async function resolveConflict({
  dir,
  filepath,
  resolvedContent,
}: ResolveConflictParams): Promise<void> {
  ensureRepoOpen(dir);

  const result = Libgit2.resolveConflict(filepath, resolvedContent);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }
}

type ResolveAllAndCommitParams = {
  dir: string;
  message: string;
  author: { name: string; email: string };
};

export async function resolveAllAndCommit({
  dir,
  message,
  author,
}: ResolveAllAndCommitParams): Promise<string> {
  ensureRepoOpen(dir);

  const result = Libgit2.completeMerge(message, author.name, author.email);
  if (result.startsWith('Error')) {
    throw new Error(result);
  }

  return result;
}

export function closeRepo(dir: string) {
  repoCache.delete(dir);
  Libgit2.close();
}
