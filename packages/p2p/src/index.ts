/**
 * packages/p2p/src/index.ts
 */

export { 
  startHosting, 
  startPersistentHosting, 
  stopHosting, 
  getActiveHosting, 
  getHostedRepo,
  getServerStats,
  getConnectedUsers,
  trackConnection,
  updateActivity,
  removeConnection,
  recordPush,
  recordPull,
  isUserConnected,
  clearConnections
} from './host';
export type { 
  HostOptions, 
  HostResult,
  ConnectedUser,
  ServerStats
} from './host';

export { useScanSession } from './client';
export type { ScanResult, ScanSession } from './client';
