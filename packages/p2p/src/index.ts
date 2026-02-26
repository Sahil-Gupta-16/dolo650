/**
 * packages/p2p/src/index.ts
 */

export { startHosting, startPersistentHosting, stopHosting, getActiveHosting, getHostedRepo } from './host';
export type { HostOptions, HostResult } from './host';

export { useScanSession } from './client';
export type { ScanResult, ScanSession } from './client';