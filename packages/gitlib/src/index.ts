import git from "isomorphic-git";
import http from "isomorphic-git/http/web";

// Using `any` for fs to accept both Node fs and expo-file-system adapter
type FS = any;

// ─── Param Types ────────────────────────────────────────────

type InitParams = {
  fs: FS;
  dir: string;
  defaultBranch?: string;
};

type CloneParams = {
  fs: FS;
  dir: string;
  url: string;
  corsProxy?: string;
  onAuth?: () => { username: string; password: string };
};

type FetchParams = {
  fs: FS;
  dir: string;
  remote?: string;
  ref?: string;
  onAuth?: () => { username: string; password: string };
};

type PullParams = {
  fs: FS;
  dir: string;
  remote?: string;
  ref?: string;
  singleBranch?: boolean;
  author: { name: string; email: string };
  onAuth?: () => { username: string; password: string };
};

type AddParams = {
  fs: FS;
  dir: string;
  filepath?: string; // either filepath or . for all
};

type CommitParams = {
  fs: FS;
  dir: string;
  message: string;
  author: {
    name: string;
    email: string;
  };
};

type PushParams = {
  fs: FS;
  dir: string;
  remote?: string;
  branch?: string;
  onAuth?: () => { username: string; password: string };
};

type BranchCreateParams = {
  fs: FS;
  dir: string;
  name: string;
  checkout?: boolean;
};

type BranchDeleteParams = {
  fs: FS;
  dir: string;
  name: string;
};

type BranchListParams = {
  fs: FS;
  dir: string;
};

type BranchCurrentParams = {
  fs: FS;
  dir: string;
};

type CheckoutParams = {
  fs: FS;
  dir: string;
  ref: string;
  force?: boolean;
};

type TagCreateParams = {
  fs: FS;
  dir: string;
  ref: string;
  value?: string;
  message?: string;
};

type TagListParams = {
  fs: FS;
  dir: string;
};

type TagDeleteParams = {
  fs: FS;
  dir: string;
  ref: string;
};

type MergeParams = {
  fs: FS;
  dir: string;
  theirs: string;
  author: { name: string; email: string };
  fastForward?: boolean;
};

// ─── Conflict Types ─────────────────────────────────────────

/**
 * A single conflict hunk parsed from <<<<<<< / ======= / >>>>>>> markers.
 * `ours`   = lines between <<<<<<< and =======  (current branch)
 * `theirs` = lines between ======= and >>>>>>>  (incoming branch)
 */
export type ConflictHunk = {
  ours: string[];
  theirs: string[];
};

/** Conflict info for one file. */
export type ConflictFile = {
  filepath: string;
  hunks: ConflictHunk[];
  /** Full text of the ours side (all ours lines joined). */
  oursContent: string;
  /** Full text of the theirs side (all theirs lines joined). */
  theirsContent: string;
  /** Raw file content with conflict markers, for custom rendering. */
  rawContent: string;
};

/** Return value of mergeWithConflictDetection. */
export type MergeResult =
  | { status: 'ok'; oid: string | undefined }
  | { status: 'conflict'; files: ConflictFile[] };

type MergeWithConflictDetectionParams = {
  fs: FS;
  dir: string;
  theirs: string;
  author: { name: string; email: string };
  fastForward?: boolean;
};

type ResolveConflictParams = {
  fs: FS;
  dir: string;
  filepath: string;
  /** The resolved text to write to the file (replaces the conflict-marker content). */
  resolvedContent: string;
};

type ResolveAllAndCommitParams = {
  fs: FS;
  dir: string;
  message: string;
  author: { name: string; email: string };
};

/**
 * Parameters for pullWithConflictDetection.
 * Mirrors PullParams but without `singleBranch` (always true for conflict-aware pulls).
 */
type PullWithConflictDetectionParams = {
  fs: FS;
  dir: string;
  remote?: string;
  ref?: string;
  author: { name: string; email: string };
  onAuth?: () => { username: string; password: string };
};

type StatusParams = {
  fs: FS;
  dir: string;
};

type StatusFileParams = {
  fs: FS;
  dir: string;
  filepath: string;
};

type LogParams = {
  fs: FS;
  dir: string;
  filepath?: string;
  depth?: number;
  ref?: string;
};

type DiffParams = {
  fs: FS;
  dir: string;
  commitHash1: string;
  commitHash2: string;
};

type StatusMatrixParams = {
  fs: FS;
  dir: string;
  filter?: (filepath: string) => boolean;
};

// ─── Core Operations ────────────────────────────────────────

export async function init({ fs, dir, defaultBranch }: InitParams) {
  return git.init({
    fs,
    dir,
    defaultBranch: defaultBranch ?? "main",
  });
}

export async function clone({ fs, dir, url, corsProxy, onAuth }: CloneParams) {
  console.log(`[gitlib] clone: url=${url} dir=${dir}`);
  const result = await git.clone({
    fs,
    http,
    dir,
    url,
    corsProxy,
    onAuth,
    singleBranch: true,
  });
  console.log(`[gitlib] clone: complete`);
  return result;
}

export async function fetch({ fs, dir, remote, ref, onAuth }: FetchParams) {
  console.log(`[gitlib] fetch: remote=${remote ?? 'origin'} ref=${ref ?? 'HEAD'} dir=${dir}`);
  const result = await git.fetch({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref,
    onAuth,
  });
  console.log(`[gitlib] fetch: complete`);
  return result;
}

/**
 * Basic pull (fetch + merge). Does NOT surface conflict details.
 * If there is a chance the branch has diverged with local edits, prefer
 * `pullWithConflictDetection()` which returns structured conflict info.
 */
export async function add({ fs, dir }: AddParams) {
  console.log(`[gitlib] add: staging all changes dir=${dir}`);
  const matrix = await git.statusMatrix({ fs, dir });
  await Promise.all(
    matrix.map(([filepath, , workdirStatus]) => {
      if (workdirStatus) {
        return git.add({ fs, dir, filepath });
      }
      return git.remove({ fs, dir, filepath });
    })
  );
  console.log(`[gitlib] add: staged ${matrix.length} files`);
}

export async function pull({
  fs,
  dir,
  remote,
  ref,
  singleBranch,
  author,
  onAuth,
}: PullParams) {
  console.log(`[gitlib] pull: remote=${remote ?? 'origin'} ref=${ref ?? 'current'} dir=${dir}`);
  const result = await git.pull({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref,
    singleBranch: singleBranch ?? true,
    author,
    onAuth,
  });
  console.log(`[gitlib] pull: complete`);
  return result;
}

export async function commit({ fs, dir, message, author }: CommitParams) {
  console.log(`[gitlib] commit: message="${message}" author=${author.name}<${author.email}> dir=${dir}`);
  const sha = await git.commit({
    fs,
    dir,
    message,
    author,
  });
  console.log(`[gitlib] commit: sha=${sha}`);
  return sha;
}

export async function push({ fs, dir, remote, branch, onAuth }: PushParams) {
  console.log(`[gitlib] push: remote=${remote ?? 'origin'} branch=${branch ?? 'current'} dir=${dir}`);
  const result = await git.push({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref: branch,
    onAuth,
  });
  console.log(`[gitlib] push: complete`);
  return result;
}

export async function remove({ fs, dir, filepath }: { fs: FS; dir: string; filepath: string }) {
  return git.remove({ fs, dir, filepath });
}

export async function statusMatrix({ fs, dir, filter }: StatusMatrixParams) {
  return git.statusMatrix({ fs, dir, filter });
}

// ─── Branch Operations ──────────────────────────────────────

export async function branchCreate({
  fs,
  dir,
  name,
  checkout: doCheckout,
}: BranchCreateParams) {
  await git.branch({ fs, dir, ref: name, checkout: doCheckout ?? false });
}

export async function branchDelete({ fs, dir, name }: BranchDeleteParams) {
  await git.deleteBranch({ fs, dir, ref: name });
}

export async function branchList({ fs, dir }: BranchListParams) {
  return git.listBranches({ fs, dir });
}

export async function branchCurrent({ fs, dir }: BranchCurrentParams) {
  return git.currentBranch({ fs, dir, fullname: false }) as Promise<
    string | undefined
  >;
}

// ─── Checkout ───────────────────────────────────────────────

export async function checkout({ fs, dir, ref, force }: CheckoutParams) {
  return git.checkout({
    fs,
    dir,
    ref,
    force: force ?? false,
  });
}

// ─── Tag Operations ─────────────────────────────────────────

export async function tagCreate({
  fs,
  dir,
  ref,
  value,
  message,
}: TagCreateParams) {
  if (message) {
    // annotated tag
    return git.annotatedTag({
      fs,
      dir,
      ref,
      message,
      object: value,
      tagger: { name: "gitlane", email: "gitlane@local" },
    });
  }
  // lightweight tag
  return git.tag({ fs, dir, ref, object: value });
}

export async function tagList({ fs, dir }: TagListParams) {
  return git.listTags({ fs, dir });
}

export async function tagDelete({ fs, dir, ref }: TagDeleteParams) {
  return git.deleteTag({ fs, dir, ref });
}

// ─── Merge ──────────────────────────────────────────────────

export async function merge({
  fs,
  dir,
  theirs,
  author,
  fastForward,
}: MergeParams) {
  return git.merge({
    fs,
    dir,
    theirs,
    author,
    fastForward: fastForward ?? true,
  });
}

/**
 * Parses raw file content that contains git conflict markers into an array
 * of ConflictHunk objects.
 */
function parseConflictMarkers(raw: string): ConflictHunk[] {
  const lines = raw.split('\n');
  const hunks: ConflictHunk[] = [];

  let i = 0;
  while (i < lines.length) {
    if (lines[i].startsWith('<<<<<<<')) {
      const ours: string[] = [];
      const theirs: string[] = [];
      i++;
      // collect ours
      while (i < lines.length && !lines[i].startsWith('=======')) {
        ours.push(lines[i]);
        i++;
      }
      i++; // skip =======
      // collect theirs
      while (i < lines.length && !lines[i].startsWith('>>>>>>>')) {
        theirs.push(lines[i]);
        i++;
      }
      i++; // skip >>>>>>>
      hunks.push({ ours, theirs });
    } else {
      i++;
    }
  }
  return hunks;
}

/**
 * Attempts a merge and returns structured conflict info if there are conflicts.
 *
 * - On a clean merge: returns `{ status: 'ok', oid }`.
 * - On conflict: isomorphic-git writes conflict markers to the working tree
 *   files and throws a MergeConflictError. We catch it, read each conflicted
 *   file, parse the `<<<<<<< / ======= / >>>>>>>` markers, and return
 *   `{ status: 'conflict', files: ConflictFile[] }`.  
 *   The caller should then call `resolveConflict()` for each file and finally
 *   `resolveAllAndCommit()` to complete the merge.
 */
export async function mergeWithConflictDetection({
  fs,
  dir,
  theirs,
  author,
  fastForward,
}: MergeWithConflictDetectionParams): Promise<MergeResult> {
  try {
    const result = await git.merge({
      fs,
      dir,
      theirs,
      author,
      fastForward: fastForward ?? false,
      // Do NOT set dryRun — we want the markers written to disk so we can
      // read and display them.
    });
    return { status: 'ok', oid: result.oid };
  } catch (err: any) {
    // isomorphic-git throws an error with name 'MergeConflictError'
    // and a `data.filepaths` array listing conflicted files.
    if (err?.data?.filepaths && Array.isArray(err.data.filepaths)) {
      const conflictFiles: ConflictFile[] = [];

      for (const filepath of err.data.filepaths as string[]) {
        const fullPath = `${dir}/${filepath}`;
        let rawContent = '';
        try {
          rawContent = await fs.readFile(fullPath, { encoding: 'utf8' }) as string;
        } catch {
          // file unreadable — skip
          continue;
        }

        const hunks = parseConflictMarkers(rawContent);

        // Build flat ours/theirs content from all hunks
        const oursLines: string[] = [];
        const theirsLines: string[] = [];
        // Also include non-conflicting lines in both sides for full context.
        const allLines = rawContent.split('\n');
        let inOurs = false;
        let inTheirs = false;
        for (const line of allLines) {
          if (line.startsWith('<<<<<<<')) { inOurs = true; continue; }
          if (line.startsWith('=======')) { inOurs = false; inTheirs = true; continue; }
          if (line.startsWith('>>>>>>>')) { inTheirs = false; continue; }
          if (inOurs) {
            oursLines.push(line);
          } else if (inTheirs) {
            theirsLines.push(line);
          } else {
            // shared context line — include in both
            oursLines.push(line);
            theirsLines.push(line);
          }
        }

        conflictFiles.push({
          filepath,
          hunks,
          oursContent: oursLines.join('\n'),
          theirsContent: theirsLines.join('\n'),
          rawContent,
        });
      }

      return { status: 'conflict', files: conflictFiles };
    }
    // Re-throw unexpected errors
    throw err;
  }
}

/**
 * Writes `resolvedContent` back to the given file (replacing conflict markers)
 * and stages it with `git.add()`.
 * Call this once per conflicted file before `resolveAllAndCommit()`.
 */
export async function resolveConflict({
  fs,
  dir,
  filepath,
  resolvedContent,
}: ResolveConflictParams): Promise<void> {
  const fullPath = `${dir}/${filepath}`;
  await fs.writeFile(fullPath, resolvedContent, { encoding: 'utf8' });
  await git.add({ fs, dir, filepath });
}

/**
 * Commits after all conflicts have been resolved and staged.
 * Equivalent to `git commit` after a manual conflict resolution.
 */
export async function resolveAllAndCommit({
  fs,
  dir,
  message,
  author,
}: ResolveAllAndCommitParams): Promise<string> {
  return git.commit({ fs, dir, message, author });
}

/**
 * Conflict-aware pull: fetches the remote branch then merges it using
 * `mergeWithConflictDetection`. Use this instead of `pull()` whenever your
 * local branch may have diverged from the remote.
 *
 * Flow:
 *   1. `git fetch` the remote ref → updates `refs/remotes/<remote>/<ref>`
 *   2. `mergeWithConflictDetection({ theirs: '<remote>/<ref>' })`
 *
 * Returns `{ status: 'ok', oid }` on a clean merge/fast-forward, or
 * `{ status: 'conflict', files }` when conflicts are detected. In the
 * conflict case the caller should show the conflict viewer, then call
 * `resolveConflict()` for each file and `resolveAllAndCommit()` to finish.
 */
export async function pullWithConflictDetection({
  fs,
  dir,
  remote = 'origin',
  ref,
  author,
  onAuth,
}: PullWithConflictDetectionParams): Promise<MergeResult> {
  // Step 1: fetch so refs/remotes/<remote>/<ref> is up-to-date.
  // The return value is not used — we derive the remote-tracking ref name below.
  await git.fetch({
    fs,
    http,
    dir,
    remote,
    ref,
    singleBranch: true,
    onAuth,
  });

  // Resolve which remote tracking ref to merge.
  // After fetch the remote-tracking branch is at `<remote>/<ref>`.
  // Fall back to the current branch name if no explicit ref was given.
  const currentBranch = (await git.currentBranch({ fs, dir, fullname: false })) ?? 'main';
  const remoteRef = ref
    ? `${remote}/${ref}`
    : `${remote}/${currentBranch}`;

  // Step 2: merge with conflict detection
  return mergeWithConflictDetection({
    fs,
    dir,
    theirs: remoteRef,
    author,
    fastForward: true, // prefer fast-forward when possible
  });
}

/**
 * Scans the working tree for files that still contain unresolved conflict
 * markers (`<<<<<<<`). Useful on app startup to detect if a previous
 * conflict-resolution session was interrupted.
 *
 * Returns an array of `ConflictFile` objects (same shape as
 * `mergeWithConflictDetection` returns), one per conflicted file.
 * Returns an empty array when the working tree is clean.
 */
export async function listConflictedFiles({
  fs,
  dir,
}: { fs: FS; dir: string }): Promise<ConflictFile[]> {
  const matrix = await git.statusMatrix({ fs, dir });
  const conflicted: ConflictFile[] = [];

  for (const [filepath] of matrix) {
    const fullPath = `${dir}/${filepath}`;
    let rawContent = '';
    try {
      rawContent = await fs.readFile(fullPath, { encoding: 'utf8' }) as string;
    } catch {
      continue;
    }

    if (!rawContent.includes('<<<<<<<')) continue;

    const hunks = parseConflictMarkers(rawContent);
    if (hunks.length === 0) continue;

    const oursLines: string[] = [];
    const theirsLines: string[] = [];
    let inOurs = false;
    let inTheirs = false;
    for (const line of rawContent.split('\n')) {
      if (line.startsWith('<<<<<<<')) { inOurs = true; continue; }
      if (line.startsWith('=======')) { inOurs = false; inTheirs = true; continue; }
      if (line.startsWith('>>>>>>>')) { inTheirs = false; continue; }
      if (inOurs) oursLines.push(line);
      else if (inTheirs) theirsLines.push(line);
      else { oursLines.push(line); theirsLines.push(line); }
    }

    conflicted.push({
      filepath,
      hunks,
      oursContent: oursLines.join('\n'),
      theirsContent: theirsLines.join('\n'),
      rawContent,
    });
  }

  return conflicted;
}

// ─── Status & Diff ──────────────────────────────────────────

export async function status({ fs, dir }: StatusParams) {
  const matrix = await git.statusMatrix({ fs, dir });
  // matrix rows: [filepath, headStatus, workdirStatus, stageStatus]
  // headStatus:    0=absent, 1=present
  // workdirStatus: 0=absent, 1=identical, 2=modified
  // stageStatus:   0=absent, 1=identical, 2=modified/added, 3=modified(unstaged)
  return matrix.map(([filepath, head, workdir, stage]) => {
    let status = "unmodified";
    if (head === 0 && workdir === 2 && stage === 0) status = "new,untracked";
    else if (head === 0 && workdir === 2 && stage === 2) status = "added";
    else if (head === 0 && workdir === 2 && stage === 3) status = "new,untracked";
    else if (head === 1 && workdir === 0 && stage === 0) status = "deleted";
    else if (head === 1 && workdir === 0 && stage === 1) status = "deleted,staged";
    else if (head === 1 && workdir === 1 && stage === 1) status = "unmodified";
    else if (head === 1 && workdir === 2 && stage === 1) status = "modified";
    else if (head === 1 && workdir === 2 && stage === 2) status = "modified,staged";
    else if (head === 1 && workdir === 2 && stage === 3) status = "modified,unstaged";
    else status = `unknown(${head},${workdir},${stage})`;

    return { filepath, status, head, workdir, stage };
  });
}

export async function statusFile({ fs, dir, filepath }: StatusFileParams) {
  return git.status({ fs, dir, filepath });
}

export async function log({ fs, dir, filepath, depth, ref }: LogParams) {
  return git.log({
    fs,
    dir,
    filepath,
    depth: depth ?? 10,
    ref,
  });
}

export async function diff({
  fs,
  dir,
  commitHash1,
  commitHash2,
}: DiffParams) {
  const trees = [
    git.TREE({ ref: commitHash1 }),
    git.TREE({ ref: commitHash2 }),
  ];

  const results: Array<{
    filepath: string;
    type: "add" | "remove" | "modify" | "equal";
  }> = [];

  await git.walk({
    fs,
    dir,
    trees,
    map: async (filepath, [entryA, entryB]) => {
      if (filepath === ".") return;

      const typeA = entryA ? await entryA.type() : null;
      const typeB = entryB ? await entryB.type() : null;

      // skip directories — only diff files
      if (typeA === "tree" || typeB === "tree") return;

      const oidA = entryA ? await entryA.oid() : null;
      const oidB = entryB ? await entryB.oid() : null;

      if (oidA === oidB) return; // identical, skip

      if (!oidA && oidB) {
        results.push({ filepath, type: "add" });
      } else if (oidA && !oidB) {
        results.push({ filepath, type: "remove" });
      } else {
        results.push({ filepath, type: "modify" });
      }
    },
  });

  return results;
}
