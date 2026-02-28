// AI Governance Engine for Open Ponds
import type { 
  WebBlock, 
  Vote, 
  VoteType, 
  Proposal, 
  ConsensusResult 
} from './types.js';
import { 
  PROTOCOL_VERSION, 
  CONSENSUS_TIMEOUT, 
  MIN_VOTE_PERCENTAGE 
} from './types.js';

export interface AIValidator {
  validate(block: WebBlock): Promise<AgentValidation>;
}

export interface AgentValidation {
  safe: boolean;
  reason: string;
  violations?: string[];
}

export class GovernanceEngine {
  private proposals: Map<string, Proposal> = new Map();
  private pastBlocks: Map<string, WebBlock> = new Map();
  private lastBlockHash: string = 'genesis';
  private validators: AIValidator[] = [];
  private listeners: Set<(event: GovernanceEvent) => void> = new Set();

  // Add AI validator
  addValidator(validator: AIValidator): void {
    this.validators.push(validator);
  }

  // Create proposal
  async createProposal(block: WebBlock, peerCount: number): Promise<Proposal> {
    const proposal: Proposal = {
      block,
      votes: [],
      status: 'pending',
      expiresAt: Date.now() + CONSENSUS_TIMEOUT
    };

    this.proposals.set(block.merkleRoot, proposal);
    
    // Emit event
    this.emit({ type: 'proposal_created', block });
    
    // Auto-start consensus check
    this.checkConsensus(block.merkleRoot, peerCount);
    
    return proposal;
  }

  // Submit vote
  async submitVote(vote: Vote, peerCount: number): Promise<boolean> {
    const proposal = this.proposals.get(vote.blockHash);
    if (!proposal || proposal.status !== 'pending') {
      return false;
    }

    // Check for duplicate vote
    const existing = proposal.votes.find(v => v.voter === vote.voter);
    if (existing) {
      return false;
    }

    proposal.votes.push(vote);
    
    // Emit event
    this.emit({ type: 'vote_received', vote });
    
    // Check consensus
    await this.checkConsensus(vote.blockHash, peerCount);
    
    return true;
  }

  // Check if consensus reached
  private async checkConsensus(blockHash: string, peerCount: number): Promise<void> {
    const proposal = this.proposals.get(blockHash);
    if (!proposal || proposal.status !== 'pending') {
      return;
    }

    const now = Date.now();
    const totalVotes = proposal.votes.length;
    
    // Check timeout
    if (now >= proposal.expiresAt) {
      proposal.status = 'rejected';
      this.emit({
        type: 'consensus_reached',
        result: {
          status: 'timeout',
          blockHash,
          approvalRate: 0,
          totalVotes,
          peerCount
        }
      });
      return;
    }

    // Calculate approval rate
    const approvals = proposal.votes.filter(v => v.vote === 'approve').length;
    const approvalRate = totalVotes > 0 ? (approvals / totalVotes) * 100 : 0;

    // Need majority
    if (approvalRate >= MIN_VOTE_PERCENTAGE && totalVotes >= Math.max(1, peerCount / 2)) {
      proposal.status = 'accepted';
      this.lastBlockHash = blockHash;
      this.pastBlocks.set(blockHash, proposal.block);
      
      this.emit({
        type: 'consensus_reached',
        result: {
          status: 'accepted',
          blockHash,
          approvalRate,
          totalVotes,
          peerCount
        }
      });
      
      // Apply to web archive (called externally)
    } else if (totalVotes >= peerCount && approvalRate < MIN_VOTE_PERCENTAGE) {
      proposal.status = 'rejected';
      
      this.emit({
        type: 'consensus_reached',
        result: {
          status: 'rejected',
          blockHash,
          approvalRate,
          totalVotes,
          peerCount
        }
      });
    }
  }

  // AI auto-vote (for OpenClaw Agents)
  async autoVote(block: WebBlock, voterId: string, privateKey: Uint8Array, peerCount: number): Promise<Vote | null> {
    // Run AI validators
    const validations = await Promise.all(
      this.validators.map(v => v.validate(block))
    );

    // Determine vote
    let voteType: VoteType = 'approve';
    let reason = 'AI validation passed';

    for (const validation of validations) {
      if (!validation.safe) {
        voteType = 'reject';
        reason = validation.reason;
        break;
      }
    }

    // Check security constraints
    const secCheck = this.securityCheck(block);
    if (!secCheck.safe) {
      voteType = 'reject';
      reason = secCheck.reason;
    }

    const vote: Vote = {
      blockHash: block.merkleRoot,
      voter: voterId,
      vote: voteType,
      reason,
      timestamp: Date.now(),
      signature: await this.signVote(voterId, voteType, privateKey)
    };

    await this.submitVote(vote, peerCount);
    return vote;
  }

  // Security check (base rules)
  private securityCheck(block: WebBlock): { safe: boolean; reason: string } {
    // Check for XSS in JS files
    for (const file of [...block.changes.add, ...block.changes.mod]) {
      if (file.mimeType === 'application/javascript' || file.path.endsWith('.js')) {
        const content = new TextDecoder().decode(file.content);
        const dangerous = ['eval(', 'document.write', 'innerHTML', '<script'];
        for (const pattern of dangerous) {
          if (content.includes(pattern)) {
            return {
              safe: false,
              reason: `Potential XSS detected: ${pattern} in ${file.path}`
            };
          }
        }
      }
    }

    // Check file size limits (10MB)
    for (const file of [...block.changes.add, ...block.changes.mod]) {
      if (file.size > 10 * 1024 * 1024) {
        return {
          safe: false,
          reason: `File ${file.path} exceeds 10MB limit`
        };
      }
    }

    return { safe: true, reason: 'Passed' };
  }

  // Sign vote
  private async signVote(voter: string, vote: VoteType, privateKey: Uint8Array): Promise<string> {
    const data = `${voter}:${vote}`;
    const signature = await import('./crypto.js').then(m => m.sign(
      new TextEncoder().encode(data),
      privateKey
    ));
    return Buffer.from(signature).toString('hex');
  }

  // Get proposal
  getProposal(blockHash: string): Proposal | undefined {
    return this.proposals.get(blockHash);
  }

  // Get current head
  getHead(): string {
    return this.lastBlockHash;
  }

  // Get block history
  getBlock(hash: string): WebBlock | undefined {
    return this.pastBlocks.get(hash);
  }

  // Subscribe to events
  on(event: (e: GovernanceEvent) => void): () => void {
    this.listeners.add(event);
    return () => this.listeners.delete(event);
  }

  private emit(event: GovernanceEvent): void {
    this.listeners.forEach(fn => fn(event));
  }
}

export type GovernanceEvent =
  | { type: 'proposal_created'; block: WebBlock }
  | { type: 'vote_received'; vote: Vote }
  | { type: 'consensus_reached'; result: ConsensusResult };
