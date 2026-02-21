import { Directory, Paths } from "expo-file-system";
import { createFsAdapter } from "./fs-adapter";

function getReposRoot() {
  const docUri = Paths.document.uri.replace(/\/$/, "");
  // raw filesystem path without file:// prefix
  const rawPath = docUri.replace(/^file:\/\//, "");
  return rawPath + "/repos";
}

export function createRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = reposRoot + "/" + name;
  // ensure the repo directory exists on device
  const dirObj = new Directory("file://" + dir);
  if (!dirObj.exists) {
    dirObj.create({ intermediates: true });
  }
  return { fs: createFsAdapter(), dir };
}

export function getRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = reposRoot + "/" + name;
  return { fs: createFsAdapter(), dir };
}

export function listRepos(): string[] {
  const reposRoot = getReposRoot();
  const dir = new Directory("file://" + reposRoot);
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((item) => item instanceof Directory)
    .map((item) => item.name);
}

export function deleteRepo(name: string) {
  const reposRoot = getReposRoot();
  const dir = new Directory("file://" + reposRoot + "/" + name);
  if (dir.exists) {
    dir.delete();
  }
}
