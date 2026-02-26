import { Directory, Paths } from "expo-file-system";
import { createFsAdapter } from "./fs-adapter";

function getReposRoot() {
  const docUri = Paths.document.uri.replace(/\/$/, "");
  const rawPath = docUri.replace(/^file:\/\//, "");
  return rawPath + "/repos";
}

export function createRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = reposRoot + "/" + name;
  console.log(`[repo-fs] createRepo: name=${name} path=${dir}`);
  const dirObj = new Directory("file://" + dir);
  if (!dirObj.exists) {
    dirObj.create({ intermediates: true });
    console.log(`[repo-fs] createRepo: created directory`);
  }
  return { fs: createFsAdapter(), dir };
}

export function getRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = reposRoot + "/" + name;
  console.log(`[repo-fs] getRepo: name=${name} path=${dir}`);
  return { fs: createFsAdapter(), dir };
}

export function listRepos(): string[] {
  const reposRoot = getReposRoot();
  console.log(`[repo-fs] listRepos: scanning ${reposRoot}`);
  const dir = new Directory("file://" + reposRoot);
  if (!dir.exists) {
    console.log(`[repo-fs] listRepos: no repos directory`);
    return [];
  }
  const repos = dir
    .list()
    .filter((item) => item instanceof Directory)
    .map((item) => item.name);
  console.log(`[repo-fs] listRepos: found ${repos.length} repos`);
  return repos;
}

export function deleteRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = new Directory("file://" + reposRoot + "/" + name);
  console.log(`[repo-fs] deleteRepo: name=${name} path=${dir.uri}`);
  if (dir.exists) {
    dir.delete();
    console.log(`[repo-fs] deleteRepo: deleted`);
  }
}
