// Web Archive Manager
import { createHash } from 'crypto';
import { MerkleTree, calculateCID } from './merkle.js';
import type { 
  FileEntry, 
  Manifest, 
  WebBlock, 
  FileChanges 
} from './types.js';

export class WebArchive {
  private files: Map<string, FileEntry> = new Map();
  private manifest: Manifest | null = null;
  private merkleTree: MerkleTree = new MerkleTree();

  // Add single file
  addFile(path: string, content: Uint8Array, mimeType: string): FileEntry {
    const hash = calculateCID(content);
    
    const entry: FileEntry = {
      path,
      content,
      mimeType,
      size: content.length,
      hash,
      timestamp: Date.now()
    };

    this.files.set(path, entry);
    this.merkleTree.add(hash);
    
    return entry;
  }

  // Add multiple files
  addFiles(entries: FileEntry[]): void {
    for (const entry of entries) {
      this.files.set(entry.path, entry);
    }
    this.rebuildMerkle();
  }

  // Rebuild merkle tree
  private rebuildMerkle(): void {
    const entries = Array.from(this.files.values());
    this.merkleTree = new MerkleTree(entries);
  }

  // Get file
  getFile(path: string): FileEntry | undefined {
    return this.files.get(path);
  }

  // Remove file
  removeFile(path: string): boolean {
    const deleted = this.files.delete(path);
    if (deleted) {
      this.rebuildMerkle();
    }
    this.rebuildMerkle();
    }
    return deleted;
  }

  // List all files
  listFiles(): FileEntry[] {
    return Array.from(this.files.values());
  }

  // Create manifest
  createManifest(version: string, author: string): Manifest {
    const files = this.listFiles();
    
    this.manifest = {
      version,
      rootHash: this.merkleTree.root,
      merkleRoot: this.merkleTree.root,
      files,
      createdAt: Date.now(),
      author
    };

    return this.manifest;
  }

  // Create block from changes
  createBlock(
    parentHash: string,
    changes: FileChanges,
    description: string,
    author: string,
    signature: string
  ): WebBlock {
    const timestamp = Date.now();
    
    // Calculate merkle root of changes
    const changeHashes = [
      ...changes.add.map(f => f.hash),
      ...changes.mod.map(f => f.hash),
      ...changes.del.map(p => calculateCID(new TextEncoder().encode(p)))
    ];
    
    const tempTree = new MerkleTree();
    changeHashes.forEach(h => tempTree.add(h));
    
    const block: WebBlock = {
      type: 'web_patch',
      parent: parentHash,
      merkleRoot: tempTree.root,
      author,
      timestamp,
      description,
      changes,
      signature
    };

    return block;
  }

  // Apply block changes
  applyBlock(block: WebBlock): boolean {
    try {
      // Apply additions
      for (const entry of block.changes.add) {
        this.files.set(entry.path, entry);
      }

      // Apply modifications
      for (const entry of block.changes.mod) {
        this.files.set(entry.path, entry);
      }

      // Apply deletions
      for (const path of block.changes.del) {
        this.files.delete(path);
      }

      this.rebuildMerkle();
      return true;
    } catch (error) {
      console.error('Failed to apply block:', error);
      return false;
    }
  }

  // Calculate diff between manifests
  calculateDiff(oldManifest: Manifest, newFiles: Map<string, FileEntry>): FileChanges {
    const oldFilesMap = new Map(oldManifest.files.map(f => [f.path, f]));
    
    const add: FileEntry[] = [];
    const mod: FileEntry[] = [];
    const del: string[] = [];

    // Find added and modified
    for (const [path, entry] of newFiles) {
      const old = oldFilesMap.get(path);
      if (!old) {
        add.push(entry);
      } else if (old.hash !== entry.hash) {
        mod.push(entry);
      }
    }

    // Find deleted
    for (const path of oldFilesMap.keys()) {
      if (!newFiles.has(path)) {
        del.push(path);
      }
    }

    return { add, mod, del };
  }

  // Verify archive integrity
  verify(): boolean {
    for (const entry of this.files.values()) {
      const calculated = calculateCID(entry.content);
      if (calculated !== entry.hash) {
        console.warn(`Hash mismatch for ${entry.path}`);
        return false;
      }
    }
    return true;
  }

  // Export to JSON
  toJSON(): object {
    return {
      manifest: this.manifest,
      files: this.listFiles().map(f => ({
        path: f.path,
        mimeType: f.mimeType,
        size: f.size,
        hash: f.hash,
        timestamp: f.timestamp
        // Note: content omitted for size
      }))
    };
  }
}
