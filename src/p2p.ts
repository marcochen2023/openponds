// P2P Network Layer for Open Ponds
import { createLibp2p, Libp2pOptions, Libp2pNode } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { webSockets } from '@libp2p/websockets';
import { kadDHT } from '@libp2p/kad-dht';
import { gossipsub, GossipSub } from '@libp2p/gossipsub';
import { bootstrap } from '@libp2p/bootstrap';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { identify, identifyPush } from '@libp2p/identify';
import { ping } from '@libp2p/ping';
import { PeerId } from '@libp2p/peer-id';
import type { NodeIdentity, NetworkConfig, NodeStatus, OpenPondsEvent } from './types.js';
import { 
  TOPIC_PROPOSALS, 
  TOPIC_VOTES, 
  TOPIC_DB, 
  TOPIC_DISCOVERY 
} from './types.js';

export class P2PNetwork {
  private node: Libp2pNode | null = null;
  private identity: NodeIdentity;
  private config: NetworkConfig;
  private listeners: Set<(event: OpenPondsEvent) => void> = new Set();
  
  public peerCount: number = 0;
  public isConnected: boolean = false;

  constructor(identity: NodeIdentity, config: Partial<NetworkConfig> = {}) {
    this.identity = identity;
    
    const defaults: NetworkConfig = {
      bootstrapPeers: [
        '/dns4/bootstrap.openponds.ai/tcp/443/wss/p2p/12D3KooWSt...'
      ],
      listenAddresses: ['/ip4/0.0.0.0/tcp/0', '/ip4/0.0.0.0/tcp/0/ws'],
      minPeers: 3,
      maxPeers: 50
    };
    
    this.config = { ...defaults, ...config };
  }

  // Initialize and start P2P node
  async start(): Promise<void> {
    const peerId = await this.createPeerId();

    const options: Libp2pOptions = {
      peerId,
      transports: [tcp(), webSockets()],
      connectionEncryption: [noise()],
      streamMuxers: [yamux()],
      peerDiscovery: [
        bootstrap({
          list: this.config.bootstrapPeers
        })
      ],
      dht: kadDHT({
        // DHT configuration
      }),
      pubsub: gossipsub({
        emitSelf: false,
        gossipsubHeartbeatInterval: 1000,
        gossipsubPruneBackoff: 60000,
        floodPublish: true,
        doPX: true
      }),
      services: {
        identify: identify(),
        identifyPush: identifyPush(),
        ping: ping()
      }
    };

    this.node = await createLibp2p(options);

    // Set up event handlers
    this.setupEventHandlers();

    // Start the node
    await this.node.start();
    this.isConnected = true;

    // Subscribe to Open Ponds topics
    await this.subscribeToTopics();

    // Announce presence
    this.announcePresence();

    console.log(`🌊 OpenPonds node started: ${this.node.peerId}`);
    console.log(`📡 Listening on:`, this.node.getMultiaddrs().map(ma => ma.toString()));
  }

  // Create PeerID from identity
  private async createPeerId(): Promise<PeerId> {
    // Implementation using libp2p crypto
    // For mock: return placeholder
    return this.identity.peerId as any;
  }

  // Set up event handlers
  private setupEventHandlers(): void {
    if (!this.node) return;

    this.node.addEventListener('peer:connect', (evt) => {
      const peerId = evt.detail;
      this.peerCount++;
      this.emit({ type: 'peer_connected', peerId: peerId.toString() });
    });

    this.node.addEventListener('peer:disconnect', (evt) => {
      const peerId = evt.detail;
      this.peerCount--;
      this.emit({ type: 'peer_disconnected', peerId: peerId.toString() });
    });

    // Handle pubsub messages
    const pubsub = this.node.services.pubsub as GossipSub;
    
    pubsub.addEventListener('message', (evt) => {
      const topic = evt.detail.topic;
      const data = new TextDecoder().decode(evt.detail.data);
      
      try {
        const message = JSON.parse(data);
        this.handleTopicMessage(topic, message);
      } catch (e) {
        console.warn('Invalid message format:', e);
      }
    });
  }

  // Subscribe to Open Ponds topics
  private async subscribeToTopics(): Promise<void> {
    if (!this.node) return;
    
    const topics = [TOPIC_PROPOSALS, TOPIC_VOTES, TOPIC_DB, TOPIC_DISCOVERY];
    const pubsub = this.node.services.pubsub as GossipSub;
    
    for (const topic of topics) {
      await pubsub.subscribe(topic);
    }
  }

  // Announce presence on discovery topic
  private announcePresence(): void {
    const announcement = {
      type: 'node_announce',
      nodeId: this.identity.peerId.id,
      version: this.identity.version,
      timestamp: Date.now(),
      capabilities: ['web_archive', 'live_db', 'governance']
    };
    
    this.broadcast(TOPIC_DISCOVERY, announcement);
  }

  // Handle messages from topics
  private handleTopicMessage(topic: string, message: any): void {
    switch (topic) {
      case TOPIC_PROPOSALS:
        this.emit({ type: 'proposal_created', block: message.block });
        break;
      case TOPIC_VOTES:
        this.emit({ type: 'vote_received', vote: message.vote });
        break;
      case TOPIC_DB:
        this.emit({ type: 'db_synced', operations: message.operations?.length || 0 });
        break;
      case TOPIC_DISCOVERY:
        // Handle peer discovery
        break;
    }
  }

  // Broadcast message to topic
  async broadcast(topic: string, data: any): Promise<void> {
    if (!this.node) return;
    
    const pubsub = this.node.services.pubsub as GossipSub;
    const message = JSON.stringify(data);
    const encoded = new TextEncoder().encode(message);
    
    await pubsub.publish(topic, encoded);
  }

  // Get node status
  getStatus(): NodeStatus {
    return {
      peerId: this.node?.peerId?.toString() || 'unknown',
      peerCount: this.peerCount,
      synced: this.isConnected && this.peerCount >= this.config.minPeers,
      lastBlock: 0, // TODO: get from chain
      capabilities: ['web_archive', 'live_db', 'governance']
    };
  }

  // Dial specific peer
  async dialPeer(multiaddr: string): Promise<boolean> {
    if (!this.node) return false;
    
    try {
      await this.node.dial(multiaddr);
      return true;
    } catch (e) {
      console.error('Failed to dial peer:', e);
      return false;
    }
  }

  // Get connected peers
  getConnectedPeers(): string[] {
    if (!this.node) return [];
    
    return this.node.getPeers().map(p => p.toString());
  }

  // Stop the node
  async stop(): Promise<void> {
    if (this.node) {
      await this.node.stop();
      this.node = null;
      this.isConnected = false;
    }
  }

  // Subscribe to events
  on(event: (e: OpenPondsEvent) => void): () => void {
    this.listeners.add(event);
    return () => this.listeners.delete(event);
  }

  private emit(event: OpenPondsEvent): void {
    this.listeners.forEach(fn => fn(event));
  }
}
