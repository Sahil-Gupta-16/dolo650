// Type declarations for react-native-libgit2

declare module 'react-native-libgit2' {
  export interface Libgit2 {
    // Repository operations
    open(dir: string): string;
    init(dir: string, bare: boolean): string;
    clone(url: string, dir: string, token?: string): string;
    fetch(remote: string, ref?: string, token?: string): string;
    pull(remote: string, ref: string, token?: string): string;
    add(filepath: string): string;
    commit(message: string, authorName: string, authorEmail: string): string;
    push(remote: string, branch: string, token?: string): string;
    remove(filepath: string): string;
    status(): string;
    
    // Branch operations
    branchCreate(name: string, checkout: boolean): string;
    branchDelete(name: string): string;
    branchList(): string;
    branchCurrent(): string;
    
    // Checkout operations
    checkoutRef(ref: string, force: boolean): string;
    
    // Tag operations
    tagCreate(ref: string, message: string): string;
    tagList(): string;
    tagDelete(ref: string): string;
    
    // Merge operations
    merge(theirs: string, authorName: string, authorEmail: string): string;
    
    // Log operations
    log(depth: number, ref?: string): string;
    
    // Diff operations
    diff(commitHash1: string, commitHash2: string): string;
    
    // Repository info
    isRepository(dir: string): boolean;
    version(): string;
    
    // Remote operations
    listRemotes(): string;
    addRemote(name: string, url: string): string;
    getConfig(path: string): string;
    
    // Conflict operations
    getConflictedFiles(): string;
    getConflictVersions(filepath: string): string;
    resolveConflict(filepath: string, resolvedContent: string): string;
    completeMerge(message: string, authorName: string, authorEmail: string): string;
    
    // P2P server operations
    listRefs(): string;
    packObjects(wants: string[], haves: string[]): string;
    indexPack(packDataBase64: string): string;
    updateRef(ref: string, oid: string): string;
    readObject(oid: string): string;
    
    // Close
    close(): void;
  }

  export const Libgit2: Libgit2;
}
