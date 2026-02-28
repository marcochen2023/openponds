// Open Ponds Protocol Types
// Core type definitions for P2P decentralized web

export interface PeerID {
  id: string;
  publicKey: Uint8Array;
}

export interface NodeIdentity {
  peerId: PeerID;
  privateKey: Uint8Array;
  createdAt: number;
  version: string;
}

// Static Web Archive Types
export interface FileEntry {
  path: string;
  content: Uint8Array;
  mimeType: string;
  size: number;
  hash: string; // CIDv1
  timestamp: number;
}

export interface Manifest {
  version: string;
  rootHash: string;
  merkleRoot: string;
  files: FileEntry[];
  createdAt: number;
  author: string;
}

export interface WebBlock {
  type: 'web_patch';
  parent: string;
  merkleRoot: string;
  author: string;
  timestamp: number;
  description: string;
  changes: FileChanges;
  signature: string;
}

export interface FileChanges {
  add: FileEntry[];
  mod: FileEntry[];
  del: string[]; // paths
}

// Governance Types
export type VoteType = 'approve' | 'reject';

export interface Vote {
  blockHash: string;
  voter: string;
  vote: VoteType;
  reason: string;
  timestamp: number;
  signature: string;
}

export interface Proposal {
  block: WebBlock;
  votes: Vote[];
  status: 'pending' | 'accepted' | 'rejected';
  expiresAt: number;
}

export interface ConsensusResult {
  status: 'accepted' | 'rejected' | 'timeout';
  blockHash: string;
  approvalRate: number;
  totalVotes: number;
  peerCount: number;
}

// Live Database Types
export interface DBDocument {
  _id: string;
  _rev: string;
  [key: string]: any;
}

export interface DBOperation {
  type: 'put' | 'del';
  key: string;
  value?: any;
  timestamp: number;
  nodeId: string;
}

export interface DBSyncMessage {
  type: 'db_sync';
  operations: DBOperation[];
  clock: number;
  nodeId: string;
}

// Network Types
export interface NodeStatus {
  peerId: string;
  peerCount: number;
  synced: boolean;
  lastBlock: number;
  capabilities: string[];
}

export interface NetworkConfig {
  bootstrapPeers: string[];
  listenAddresses: string[];
  minPeers: number;
  maxPeers: number;
}

// AI Agent Types
export interface AgentCapability {
  name: string;
  version: string;
  features: string[];
}

export interface AgentValidation {
  safe: boolean;
  reason?: string;
  violations?: string[];
}

// Event Types
export type OpenPondsEvent = 
  | { type: 'proposal_created'; block: WebBlock }
  | { type: 'vote_received'; vote: Vote }
  | { type: 'consensus_reached'; result: ConsensusResult }
  | { type: 'db_synced'; operations: number }
  | { type: 'peer_connected'; peerId: string }
  | { type: 'peer_disconnected'; peerId: string };

// Constants
export const PROTOCOL_VERSION = '1.0.0';
export const CONSENSUS_TIMEOUT = 30000; // 30 seconds
export const MIN_VOTE_PERCENTAGE = 50;
export const DB_SYNC_INTERVAL = 3000; // 3 seconds
export const TOPIC_PROPOSALS = '/openponds/proposals/1.0';
export const TOPIC_VOTES = '/openponds/votes/1.0';
export const TOPIC_DB = '/openponds/db/1.0';
export const TOPIC_DISCOVERY = '/openponds/discovery/1.0';
