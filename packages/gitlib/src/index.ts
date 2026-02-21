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
  return git.clone({
    fs,
    http,
    dir,
    url,
    corsProxy,
    onAuth,
    singleBranch: true,
    depth: 1,
  });
}

export async function fetch({ fs, dir, remote, ref, onAuth }: FetchParams) {
  return git.fetch({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref,
    onAuth,
  });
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
  return git.pull({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref,
    singleBranch: singleBranch ?? true,
    author,
    onAuth,
  });
}

export async function add({ fs, dir }: AddParams) {
  const matrix = await git.statusMatrix({ fs, dir });
  await Promise.all(
    matrix.map(([filepath, , workdirStatus]) => {
      if (workdirStatus) {
        return git.add({ fs, dir, filepath });
      }
      return git.remove({ fs, dir, filepath });
    })
  );
}

export async function commit({ fs, dir, message, author }: CommitParams) {
  return git.commit({
    fs,
    dir,
    message,
    author,
  });
}

export async function push({ fs, dir, remote, branch, onAuth }: PushParams) {
  return git.push({
    fs,
    http,
    dir,
    remote: remote ?? "origin",
    ref: branch,
    onAuth,
  });
}

<<<<<<< HEAD
export async function log(args: LogParams) {
  return git.log(args);
}

export async function statusMatrix(args: StatusMatrixParams) {
  return git.statusMatrix(args);
}

export async function remove({ fs, dir, filepath }: { fs: FS; dir: string; filepath: string }) {
  return git.remove({ fs, dir, filepath });
=======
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

export async function log({ fs, dir, depth, ref }: LogParams) {
  return git.log({
    fs,
    dir,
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
>>>>>>> a45f284751488aa3ef804cfc45bf79f07659c924
}
