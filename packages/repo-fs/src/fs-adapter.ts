import { File, Directory, Paths } from "expo-file-system";

function toUri(filepath: string): string {
  if (filepath.startsWith("file://")) return filepath;
  return "file://" + filepath;
}

function errnoError(code: string, path: string, message?: string) {
  const err = new Error(message ?? `${code}: ${path}`) as any;
  err.code = code;
  err.path = path;
  return err;
}

export function createFsAdapter() {
  return {
    async readFile(filepath: string, opts?: any) {
      const encoding =
        typeof opts === "string" ? opts : opts?.encoding;
      const uri = toUri(filepath);
      const file = new File(uri);
      if (!file.exists) {
        throw errnoError("ENOENT", filepath);
      }
      if (encoding === "utf8") {
        return file.text();
      }
      return file.bytes();
    },

    async writeFile(filepath: string, data: any, _opts?: any) {
      const uri = toUri(filepath);
      // ensure parent dir exists
      const parentUri = Paths.dirname(uri);
      const parentDir = new Directory(parentUri);
      if (!parentDir.exists) {
        parentDir.create({ intermediates: true });
      }
      const file = new File(uri);
      if (!file.exists) {
        file.create();
      }
      file.write(data instanceof Uint8Array ? data : String(data));
    },

    async unlink(filepath: string) {
      const uri = toUri(filepath);
      const info = Paths.info(uri);
      if (!info.exists) {
        throw errnoError("ENOENT", filepath);
      }
      if (info.isDirectory) {
        new Directory(uri).delete();
      } else {
        new File(uri).delete();
      }
    },

    async readdir(filepath: string) {
      const uri = toUri(filepath);
      const dir = new Directory(uri);
      if (!dir.exists) {
        throw errnoError("ENOENT", filepath);
      }
      return dir.list().map((item) => item.name);
    },

    async mkdir(filepath: string, _opts?: any) {
      const uri = toUri(filepath);
      const dir = new Directory(uri);
      if (dir.exists) {
        throw errnoError("EEXIST", filepath);
      }
      dir.create();
    },

    async rmdir(filepath: string) {
      const uri = toUri(filepath);
      const dir = new Directory(uri);
      if (!dir.exists) {
        throw errnoError("ENOENT", filepath);
      }
      dir.delete();
    },

    async stat(filepath: string) {
      const uri = toUri(filepath);
      const info = Paths.info(uri);
      if (!info.exists) {
        throw errnoError("ENOENT", filepath);
      }
      const isDir = info.isDirectory === true;
      let size = 0;
      let mtimeMs = Date.now();

      if (isDir) {
        const dir = new Directory(uri);
        const dirInfo = dir.info();
        size = dirInfo.size ?? 0;
        mtimeMs = dirInfo.modificationTime ?? Date.now();
      } else {
        const file = new File(uri);
        size = file.size ?? 0;
        mtimeMs = file.modificationTime ?? Date.now();
      }

      return {
        type: isDir ? "dir" : "file",
        mode: isDir ? 0o40755 : 0o100644,
        size,
        ino: 0,
        mtimeMs,
        ctimeMs: mtimeMs,
        uid: 1,
        gid: 1,
        dev: 1,
        isFile: () => !isDir,
        isDirectory: () => isDir,
        isSymbolicLink: () => false,
      };
    },

    async lstat(filepath: string) {
      // no symlink distinction on device
      return this.stat(filepath);
    },

    async readlink(filepath: string): Promise<string> {
      throw errnoError("ENOSYS", filepath, "readlink not supported");
    },

    async symlink(_target: string, filepath: string): Promise<void> {
      throw errnoError("ENOSYS", filepath, "symlink not supported");
    },

    async rename(oldFilepath: string, newFilepath: string) {
      const oldUri = toUri(oldFilepath);
      const newUri = toUri(newFilepath);
      const info = Paths.info(oldUri);
      if (!info.exists) {
        throw errnoError("ENOENT", oldFilepath);
      }
      if (info.isDirectory) {
        new Directory(oldUri).move(new Directory(newUri));
      } else {
        new File(oldUri).move(new File(newUri));
      }
    },
  };
}
