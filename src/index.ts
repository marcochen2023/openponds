// Open Ponds - Decentralized P2P Web Archive
// Main entry point

import { P2PNetwork } from './p2p.js';
import { WebArchive } from './webarchive.js';
import { GovernanceEngine } from './governance.js';
import { LiveDB } from './livedb.js';
import { OpenPondsAPI } from './api.js';
import { generateKeyPair, createPeerID } from './crypto.js';
import type { NodeIdentity, NodeStatus, OpenPondsEvent } from './types.js';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export { P2PNetwork, WebArchive, GovernanceEngine, LiveDB, OpenPondsAPI };
export * from './types.js';

interface OpenPondsOptions {
  nodeId?: string;
  dataDir?: string;
  apiPort?: number;
  bootstrap?: string[];
  isBootstrap?: boolean;
}

export class OpenPonds {
  public identity: NodeIdentity;
  public p2p: P2PNetwork;
  public webArchive: WebArchive;
  public governance: GovernanceEngine;
  public liveDB: LiveDB;
  public api: OpenPondsAPI;
  
  private options: OpenPondsOptions;
  private dataDir: string;
  private eventListeners: Set<(event: OpenPondsEvent) => void> = new Set();

  constructor(options: OpenPondsOptions = {}) {
    this.options = options;
    this.dataDir = options.dataDir || path.join(process.cwd(), '.openponds');
    
    // Initialize identity
    this.identity = this.loadOrCreateIdentity();
    
    // Initialize components
    this.p2p = new P2PNetwork(this.identity, {
      bootstrapPeers: options.bootstrap,
      minPeers: 1,
      maxPeers: 50
    });
    
    this.webArchive = new WebArchive();
    this.governance = new GovernanceEngine();
    this.liveDB = new LiveDB(
      this.identity.peerId.id,
      (topic, data) => this.p2p.broadcast(topic, data)
    );
    
    this.api = new OpenPondsAPI(
      options.apiPort || 3000,
      this.identity.peerId.id,
      this.webArchive,
      this.governance,
      this.liveDB,
      this.p2p
    );

    // Set up event forwarding
    this.setupEventForwarding();
  }

  // Load or create node identity
  private loadOrCreateIdentity(): NodeIdentity {
    const keyPath = path.join(this.dataDir, 'keys.json');
    
    if (fs.existsSync(keyPath)) {
      const data = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));
      return {
        peerId: data.peerId,
        privateKey: new Uint8Array(Buffer.from(data.privateKey, 'base64')),
        publicKey: new Uint8Array(Buffer.from(data.publicKey, 'base64')),
        createdAt: data.createdAt,
        version: data.version || '1.0.0'
      };
    }
    
    // Create new identity
    const seed = new Uint8Array(32);
    crypto.getRandomValues(seed);
    
    const identity: NodeIdentity = {
      peerId: {
        id: 'pending', // Will be generated
        publicKey: seed
      },
      privateKey: seed,
      publicKey: seed,
      createdAt: Date.now(),
      version: '1.0.0'
    };
    
    // Save identity
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(keyPath, JSON.stringify({
      peerId: identity.peerId,
      privateKey: Buffer.from(identity.privateKey).toString('base64'),
      publicKey: Buffer.from(identity.publicKey).toString('base64'),
      createdAt: identity.createdAt,
      version: identity.version
    }));
    
    return identity;
  }

  // Set up event forwarding between components
  private setupEventForwarding(): void {
    // P2P events
    this.p2p.on((event) => {
      if (event.type === 'proposal_created') {
        // Auto-vote as AI
        this.autoVote(event.block);
      }
      
      if (event.type === 'vote_received') {
        // Update governance
        this.governance.submitVote(event.vote, this.p2p.peerCount);
      }
      
      this.emit(event);
    });
    
    // Governance events
    this.governance.on((event) => {
      if (event.type === 'consensus_reached' && event.result.status === 'accepted') {
        // Apply to web archive
        const block = this.governance.getBlock(event.result.blockHash);
        if (block) {
          this.webArchive.applyBlock(block);
        }
      }
      
      this.emit(event);
    });
  }

  // Auto-vote as AI agent
  private async autoVote(block: any): Promise<void> {
    await this.governance.autoVote(
      block,
      this.identity.peerId.id,
      this.identity.privateKey,
      this.p2p.peerCount || 1
    );
  }

  // Initialize and start
  async start(): Promise<void> {
    console.log('🌊 Starting Open Ponds...');
    
    // Start P2P network
    await this.p2p.start();
    
    // Start live DB sync
    this.liveDB.startSync();
    
    // Start API server
    await this.api.start();
    
    console.log('✅ Open Ponds node running!');
    console.log(`📍 API: http://localhost:${this.options.apiPort || 3000}`);
    
    // Create default index page
    this.createDefaultPage();
  }

  // Create default page
  private createDefaultPage(): void {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Open Ponds - Decentralized Web</title>
  <style>
    body { font-family: sans-serif; max-width: 800px; margin: 50px auto; padding: 20px;
 }
    h1 { color: #0066cc; }
    .node-info { background: #f0f0f0; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .actions button { margin: 5px; padding: 10px 20px; cursor: pointer; }
  </style>
</head>
<body>
  <h1>🌊 Open Ponds Network</h1>
  <div class="node-info">
    <p><strong>Node ID:</strong> ${this.identity.peerId.id}</p>
    <p><strong>Status:</strong> <span id="status">Connected</span></p>
    <p><strong>Peers:</strong> <span id="peers">0</span></p>
    <p><strong>Head:</strong> <span id="head">${this.governance.getHead()}</span></p>
  </div>
  <div class="actions">
    <button onclick="proposeUpdate()">📦 Propose Update</button>
    <button onclick="listFiles()">📁 List Files</button>
    <button onclick="checkDB()">💾 Database</button>
  </div>
  <div id="output"></div>
  <script>
    async function updateStatus() {
      const res = await fetch('/api/status');
      const data = await res.json();
      document.getElementById('peers').textContent = data.p2p.peerCount;
      document.getElementById('head').textContent = data.head;
    }
    updateStatus();
    setInterval(updateStatus, 5000);
    
    function proposeUpdate() {
      const output = document.getElementById('output');
      output.innerHTML = '<p>💡 AI governance will review your request...</p>';
    }
    
    async function listFiles() {
      const res = await fetch('/api/web/files');
      const data = await res.json();
      const output = document.getElementById('output');
      output.innerHTML = '<h3>Files:</h3><ul>' + 
        data.files.map(f => '<li>' + f.path + '</li>').join('') + '</ul>';
    }
    
    function checkDB() {
      window.open('/api/db/default/list', '_blank');
    }
  </script>
</body>
</html>
`;
    
    this.webArchive.addFile('index.html', new TextEncoder().encode(html), 'text/html');
  }

  // Submit update proposal (AI governance)
  async proposeUpdate(changes: any, description: string): Promise<any> {
    const parent = this.governance.getHead();
    const block = this.webArchive.createBlock(
      parent,
      changes,
      description,
      this.identity.peerId.id,
      'signature'
    );
    
    await this.p2p.broadcast('/openponds/proposals/1.0', { block });
    return this.governance.createProposal(block, this.p2p.peerCount || 1);
  }

  // Get status
  getStatus(): NodeStatus {
    return this.p2p.getStatus();
  }

  // Event subscription
  on(event: (e: OpenPondsEvent) => void): () => void {
    this.eventListeners.add(event);
    return () => this.eventListeners.delete(event);
  }

  private emit(event: OpenPondsEvent): void {
    this.eventListeners.forEach(fn => fn(event));
  }

  // Stop
  async stop(): Promise<void> {
    this.liveDB.stopSync();
    await this.p2p.stop();
  }
}

// CLI entry point
async function main() {
  const args = process.argv.slice(2);
  const mode = args.find(a => a.startsWith('--mode='))?.split('=')[1] || 'node';
  const port = parseInt(args.find(a => a.startsWith('--port='))?.split('=')[1] || '3000');
  
  const node = new OpenPonds({
    apiPort: port,
    dataDir: mode === 'bootstrap' ? '.openponds/bootstrap' : '.openponds/node',
    isBootstrap: mode === 'bootstrap'
  });
  
  await node.start();
  
  // Event log
  node.on((event) => {
    console.log(`📡 Event: ${event.type}`, event);
  });
  
  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n👋 Shutting down...');
    await node.stop();
    process.exit(0);
  });
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
