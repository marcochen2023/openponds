// Live Database - CRDT-based synchronization
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import type { DBDocument, DBOperation, DBSyncMessage } from './types.js';
import { DB_SYNC_INTERVAL, TOPIC_DB } from './types.js';

export interface Database {
  name: string;
  ydoc: Y.Doc;
  store: Y.Map<Y.Map<any>>;
  lastSync: number;
}

export class LiveDB {
  private databases: Map<string, Database> = new Map();
  private syncInterval: NodeJS.Timer | null = null;
  private nodeId: string;
  private broadcast: (topic: string, data: any) => void;
  private changeListeners: Set<(dbName: string, change: any) => void> = new Set();

  constructor(nodeId: string, broadcastFn: (topic: string, data: any) => void) {
    this.nodeId = nodeId;
    this.broadcast = broadcastFn;
  }

  // Create or open database
  open(name: string, collections: string[] = ['default']): Database {
    if (this.databases.has(name)) {
      return this.databases.get(name)!;
    }

    const ydoc = new Y.Doc();
    const store = ydoc.getMap('store') as Y.Map<Y.Map<any>>;

    // Initialize collections
    for (const coll of collections) {
      if (!store.has(coll)) {
        store.set(coll, new Y.Map());
      }
    }

    const db: Database = {
      name,
      ydoc,
      store,
      lastSync: Date.now()
    };

    this.databases.set(name, db);

    // Set up observation
    ydoc.on('update', (update: Uint8Array, origin: any) => {
      if (origin !== this.nodeId) {
        this.handleUpdate(name, update);
      }
    });

    return db;
  }

  // Put document
  put(dbName: string, collection: string, doc: DBDocument): void {
    const db = this.databases.get(dbName);
    if (!db) throw new Error(`Database ${dbName} not found`);

    const coll = db.store.get(collection) as Y.Map<Y.Map<any>>;
    if (!coll) throw new Error(`Collection ${collection} not found`);

    const docMap = new Y.Map();
    for (const [key, value] of Object.entries(doc)) {
      docMap.set(key, value);
    }

    coll.set(doc._id, docMap);
    db.lastSync = Date.now();
  }

  // Get document
  get(dbName: string, collection: string, id: string): DBDocument | null {
    const db = this.databases.get(dbName);
    if (!db) return null;

    const coll = db.store.get(collection) as Y.Map<Y.Map<any>>;
    if (!coll) return null;

    const docMap = coll.get(id);
    if (!docMap) return null;

    const doc: any = {};
    for (const [key, value] of docMap.entries()) {
      doc[key] = value;
    }
    return doc as DBDocument;
  }

  // Delete document
  del(dbName: string, collection: string, id: string): boolean {
    const db = this.databases.get(dbName);
    if (!db) return false;

    const coll = db.store.get(collection) as Y.Map<Y.Map<any>>;
    if (!coll) return false;

    const exists = coll.has(id);
    if (exists) {
      coll.delete(id);
      db.lastSync = Date.now();
      return true;
    }
    return false;
  }

  // Query documents
  query(dbName: string, collection: string, filter?: (doc: DBDocument) => boolean): DBDocument[] {
    const db = this.databases.get(dbName);
    if (!db) return [];

    const coll = db.store.get(collection) as Y.Map<Y.Map<any>>;
    if (!coll) return [];

    const results: DBDocument[] = [];
    for (const [id, docMap] of coll.entries()) {
      const doc: any = {};
      for (const [key, value] of docMap.entries()) {
        doc[key] = value;
      }
      if (!filter || filter(doc)) {
        results.push(doc as DBDocument);
      }
    }
    return results;
  }

  // Start automatic synchronization
  startSync(): void {
    if (this.syncInterval) return;

    this.syncInterval = setInterval(() => {
      this.broadcastUpdates();
    }, DB_SYNC_INTERVAL);
  }

  // Stop synchronization
  stopSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  // Receive update from network
  receiveUpdate(update: Uint8Array, dbName: string, nodeId: string): void {
    const db = this.databases.get(dbName);
    if (!db) return;

    // Apply update
    Y.applyUpdate(db.ydoc, update, nodeId);
  }

  // Handle local update
  private handleUpdate(dbName: string, update: Uint8Array): void {
    // Broadcast to network
    const message: DBSyncMessage = {
      type: 'db_sync',
      operations: [],
      clock: Date.now(),
      nodeId: this.nodeId
    };

    this.broadcast(TOPIC_DB, {
      ...message,
      update: Buffer.from(update).toString('base64'),
      dbName
    });

    // Notify listeners
    this.changeListeners.forEach(fn => fn(dbName, { type: 'update', operations: message.operations }));
  }

  // Broadcast all pending updates
  private broadcastUpdates(): void {
    for (const [name, db] of this.databases) {
      const update = Y.encodeStateAsUpdate(db.ydoc);
      if (update.length > 0) {
        this.handleUpdate(name, update);
      }
    }
  }

  // Subscribe to changes
  onChange(callback: (dbName: string, change: any) => void): () => void {
    this.changeListeners.add(callback);
    return () => this.changeListeners.delete(callback);
  }

  // Export database
  async export(dbName: string): Promise<Uint8Array> {
    const db = this.databases.get(dbName);
    if (!db) throw new Error(`Database ${dbName} not found`);

    return Y.encodeStateAsUpdate(db.ydoc);
  }

  // Import database
  async import(dbName: string, data: Uint8Array): Promise<void> {
    const db = this.databases.get(dbName);
    if (!db) throw new Error(`Database ${dbName} not found`);

    Y.applyUpdate(db.ydoc, data, 'import');
  }

  // Get stats
  stats(dbName: string): { collections: number; documents: number; size: number } {
    const db = this.databases.get(dbName);
    if (!db) return { collections: 0, documents: 0, size: 0 };

    let collections = 0;
    let documents = 0;

    for (const [collName, coll] of db.store.entries()) {
      collections++;
      documents += coll.size;
    }

    const update = Y.encodeStateAsUpdate(db.ydoc);

    return {
      collections,
      documents,
      size: update.length
    };
  }
}
