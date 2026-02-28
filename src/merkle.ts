// Merkle Tree implementation for Open Ponds
import { createHash } from 'crypto';
import type { FileEntry } from './types.js';

export class MerkleTree {
  private leaves: string[] = [];
  private layers: string[][] = [];
  public root: string = '';

  constructor(entries: FileEntry[] = []) {
    this.leaves = entries.map(e => e.hash);
    this.build();
  }

  add(hash: string): void {
    this.leaves.push(hash);
    this.build();
  }

  build(): void {
    if (this.leaves.length === 0) {
      this.root = '';
      return;
    }

    this.layers = [this.leaves];
    let current = this.leaves;

    while (current.length > 1) {
      const next: string[] = [];
      
      for (let i = 0; i < current.length; i += 2) {
        const left = current[i];
        const right = current[i + 1] || left; // Duplicate last if odd
        next.push(this.hashPair(left, right));
      }
      
      this.layers.push(next);
      current = next;
    }

    this.root = current[0];
  }

  private hashPair(a: string, b: string): string {
    const combined = a < b ? a + b : b + a;
    return createHash('sha256').update(combined).digest('hex');
  }

  // Get proof for a leaf
  getProof(index: number): string[] {
    const proof: string[] = [];
    let currentIdx = index;

    for (let i = 0; i < this.layers.length - 1; i++) {
      const layer = this.layers[i];
      const siblingIdx = currentIdx % 2 === 0 ? currentIdx + 1 : currentIdx - 1;
      
      if (siblingIdx < layer.length) {
        proof.push(layer[siblingIdx]);
      }
      
      currentIdx = Math.floor(currentIdx / 2);
    }

    return proof;
  }

  // Verify proof
  verifyProof(leaf: string, index: number, proof: string[]): boolean {
    let hash = leaf;
    let currentIdx = index;

    for (const sibling of proof) {
      if (currentIdx % 2 === 0) {
        hash = this.hashPair(hash, sibling);
      } else {
        hash = this.hashPair(sibling, hash);
      }
      currentIdx = Math.floor(currentIdx / 2);
    }

    return hash === this.root;
  }

  toJSON(): object {
    return {
      root: this.root,
      leafCount: this.leaves.length
    };
  }
}

// Calculate CIDv1 style hash
export function calculateCID(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

// Verify file integrity
export function verifyFile(entry: FileEntry, content: Uint8Array): boolean {
  const calculated = calculateCID(content);
  return calculated === entry.hash;
}
