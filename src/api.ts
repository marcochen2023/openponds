// HTTP API Server for Open Ponds
import express from 'express';
import cors from 'cors';
import type { WebArchive, GovernanceEngine, LiveDB, P2PNetwork } from './index.js';
import type { FileChanges } from './types.js';

export class OpenPondsAPI {
  private app = express();
  private port: number;
  private webArchive: WebArchive;
  private governance: GovernanceEngine;
  private liveDB: LiveDB;
  private p2p: P2PNetwork;
  private nodeId: string;

  constructor(
    port: number,
    nodeId: string,
    webArchive: WebArchive,
    governance: GovernanceEngine,
    liveDB: LiveDB,
    p2p: P2PNetwork
  ) {
    this.port = port;
    this.nodeId = nodeId;
    this.webArchive = webArchive;
    this.governance = governance;
    this.liveDB = liveDB;
    this.p2p = p2p;
    
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json({ limit: '50mb' }));
    this.app.use(express.urlencoded({ extended: true }));
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        nodeId: this.nodeId,
        timestamp: Date.now()
      });
    });

    // Node status
    this.app.get('/api/status', (req, res) => {
      res.json({
        nodeId: this.nodeId,
        p2p: this.p2p.getStatus(),
        head: this.governance.getHead()
      });
    });

    // Web Archive API
    this.app.get('/api/web/files', (req, res) => {
      const files = this.webArchive.listFiles();
      res.json({ files });
    });

    this.app.get('/api/web/file/:path(*)', (req, res) => {
      const path = req.params.path;
      const file = this.webArchive.getFile(path);
      
      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }
      
      res.setHeader('Content-Type', file.mimeType);
      res.send(Buffer.from(file.content));
    });

    // Manifest
    this.app.get('/api/web/manifest', (req, res) => {
      const manifest = this.webArchive.createManifest('1.0.0', 'api');
      res.json({ manifest });
    });

    // Create proposal (requires signature/auth in production)
    this.app.post('/api/web/propose', async (req, res) => {
      const { changes, description, author } = req.body;
      
      if (!changes || !description) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      try {
        const parent = this.governance.getHead();
        const block = this.webArchive.createBlock(
          parent,
          changes as FileChanges,
          description,
          author || 'unknown',
          'mock-signature'
        );

        const proposal = await this.governance.createProposal(
          block,
          this.p2p.peerCount || 1
        );

        // Broadcast to network
        await this.p2p.broadcast('/openponds/proposals/1.0', { block });

        res.json({
          success: true,
          blockHash: block.merkleRoot,
          proposal,
          message: 'Proposal created and broadcast to network'
        });
      } catch (error) {
        res.status(500).json({ error: String(error) });
      }
    });

    // Submit vote
    this.app.post('/api/governance/vote', async (req, res) => {
      const { blockHash, vote, reason } = req.body;
      
      if (!blockHash || !vote) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      const voteObj = {
        blockHash,
        voter: this.nodeId,
        vote: vote as any,
        reason: reason || '',
        timestamp: Date.now(),
        signature: 'mock-signature'
      };

      const success = await this.governance.submitVote(
        voteObj,
        this.p2p.peerCount || 1
      );

      if (success) {
        await this.p2p.broadcast('/openponds/votes/1.0', { vote: voteObj });
        res.json({
          success: true,
          message: 'Vote submitted'
        });
      } else {
        res.status(400).json({ error: 'Failed to submit vote' });
      }
    });

    // Get proposal status
    this.app.get('/api/governance/proposal/:hash', (req, res) => {
      const hash = req.params.hash;
      const proposal = this.governance.getProposal(hash);
      
      if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
      }
      
      res.json({ proposal });
    });

    // Live DB API
    this.app.get('/api/db/:name/list', (req, res) => {
      const dbName = req.params.name;
      const { collection, filter } = req.query;
      
      try {
        const db = this.liveDB.open(dbName);
        const results = this.liveDB.query(
          dbName,
          collection as string || 'default',
          filter ? JSON.parse(filter as string) : undefined
        );
        
        res.json({ documents: results });
      } catch (error) {
        res.status(500).json({ error: String(error) });
      }
    });

    this.app.get('/api/db/:name/:collection/:id', (req, res) => {
      const { name, collection, id } = req.params;
      
      const doc = this.liveDB.get(name, collection, id);
      
      if (!doc) {
        return res.status(404).json({ error: 'Document not found' });
      }
      
      res.json({ document: doc });
    });

    this.app.post('/api/db/:name/:collection', (req, res) => {
      const { name, collection } = req.params;
      const doc = req.body;
      
      if (!doc._id) {
        doc._id = Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
      }
      
      try {
        this.liveDB.put(name, collection, doc);
        res.json({ success: true, document: doc });
      } catch (error) {
        res.status(500).json({ error: String(error) });
      }
    });

    this.app.delete('/api/db/:name/:collection/:id', (req, res) => {
      const { name, collection, id } = req.params;
      
      const deleted = this.liveDB.del(name, collection, id);
      
      res.json({ success: deleted });
    });

    // DB import/export
    this.app.post('/api/db/:name/export', async (req, res) => {
      const { name } = req.params;
      
      try {
        const data = await this.liveDB.export(name);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.send(Buffer.from(data));
      } catch (error) {
        res.status(500).json({ error: String(error) });
      }
    });

    this.app.post('/api/db/:name/import', async (req, res) => {
      const { name } = req.params;
      const { data } = req.body;
      
      try {
        const buffer = Buffer.from(data, 'base64');
        await this.liveDB.import(name, new Uint8Array(buffer));
        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: String(error) });
      }
    });

    // Serve static web files
    this.app.get('/', (req, res) => {
      const index = this.webArchive.getFile('index.html');
      
      if (index) {
        res.setHeader('Content-Type', 'text/html');
        res.send(Buffer.from(index.content));
      } else {
        res.send(`
          <!DOCTYPE html>
          <html>
          <head><title>Open Ponds</title></head>
          <body>
            <h1>🌊 Open Ponds Network</h1>
            <p>Node: ${this.nodeId}</p>
            <p>Status: ${this.p2p.isConnected ? 'Connected' : 'Connecting'}</p>
            <p>Peers: ${this.p2p.peerCount}</p>
          </body>
          </html>
        `);
      }
    });
  }

  // Start HTTP server
  start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.port, () => {
        console.log(`🌐 OpenPonds API running on http://localhost:${this.port}`);
        resolve();
      });
    });
  }
}
