import { type HybridObject } from 'react-native-nitro-modules'

export interface Libgit2 extends HybridObject<{ android: 'c++' }> {
  // Repository operations
  init(path: string, bare: boolean): string
  open(path: string): string
  close(): void
  
  // Repository info
  isRepository(path: string): boolean
  
  // Version
  version(): string

  // Commit operations
  commit(message: string, authorName: string, authorEmail: string): string

  // Status operations
  status(): string

  // Stage operations
  add(filepath: string): string
  remove(filepath: string): string

  // Branch operations
  branchCreate(name: string, checkout: boolean): string
  branchDelete(name: string): string
  branchList(): string
  branchCurrent(): string

  // Checkout operations
  checkoutRef(ref: string, force: boolean): string

  // Log operations
  log(depth: number, ref?: string): string

  // Remote operations
  clone(url: string, localPath: string, token?: string): string
  fetch(remote: string, ref?: string, token?: string): string
  push(remote: string, ref: string, token?: string): string
  pull(remote: string, ref: string, token?: string): string
  merge(theirs: string, authorName: string, authorEmail: string): string
  listRemotes(): string
  addRemote(name: string, url: string): string
  getConfig(path: string): string

  // Tag operations
  tagCreate(name: string, message: string): string
  tagList(): string
  tagDelete(name: string): string

  // Diff operations
  diff(commit1: string, commit2: string): string

  // Conflict operations
  getConflictedFiles(): string
  getConflictVersions(filepath: string): string
  resolveConflict(filepath: string, content: string): string
  completeMerge(message: string, authorName: string, authorEmail: string): string

  // P2P server operations
  listRefs(): string
  packObjects(wants: string[], haves: string[]): string
  indexPack(packDataBase64: string): string
  updateRef(ref: string, oid: string): string
  readObject(oid: string): string
}