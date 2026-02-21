import git from "isomorphic-git";
import http from "isomorphic-git/http/web";

// Using `any` for fs to accept both Node fs and lightning-fs promises API
type FS = any;

type CloneParams = {
  fs: FS;
  dir: string;
  url: string;
  corsProxy?: string;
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

export async function add({ fs, dir }: AddParams) {
  return git.statusMatrix({ fs, dir }).then(async (matrix) => {
    await Promise.all(
      matrix.map(([filepath, , workdirStatus]) => {
        if (workdirStatus) {
          return git.add({ fs, dir, filepath });
        }
        return git.remove({ fs, dir, filepath });
      })
    );
  });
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

export async function log(args: LogParams) {
  return git.log(args);
}

export async function statusMatrix(args: StatusMatrixParams) {
  return git.statusMatrix(args);
}

export async function remove({ fs, dir, filepath }: { fs: FS; dir: string; filepath: string }) {
  return git.remove({ fs, dir, filepath });
}
