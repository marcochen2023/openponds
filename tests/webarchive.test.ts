import { describe, it, expect, beforeEach } from 'vitest';
import { WebArchive } from '../src/webarchive.js';
import type { FileEntry, FileChanges } from '../src/types.js';

describe('WebArchive', () => {
  let archive: WebArchive;

  beforeEach(() => {
    archive = new WebArchive();
  });

  describe('File Operations', () => {
    it('should add a single file', () => {
      const content = new TextEncoder().encode('<h1>Hello Open Ponds</h1>');
      const entry = archive.addFile('index.html', content, 'text/html');

      expect(entry.path).toBe('index.html');
      expect(entry.mimeType).toBe('text/html');
      expect(entry.size).toBe(content.length);
      expect(entry.hash).toBeDefined();
      expect(entry.timestamp).toBeGreaterThan(0);
    });

    it('should retrieve a file by path', () => {
      const content = new TextEncoder().encode('body { color: blue; }');
      archive.addFile('styles.css', content, 'text/css');

      const retrieved = archive.getFile('styles.css');
      expect(retrieved).toBeDefined();
      expect(retrieved?.mimeType).toBe('text/css');
    });

    it('should list all files', () => {
      archive.addFile('a.html', new TextEncoder().encode('A'), 'text/html');
      archive.addFile('b.css', new TextEncoder().encode('B'), 'text/css');
      archive.addFile('c.js', new TextEncoder().encode('C'), 'application/javascript');

      const files = archive.listFiles();
      expect(files).toHaveLength(3);
    });

    it('should remove a file', () => {
      archive.addFile('temp.txt', new TextEncoder().encode('temp'), 'text/plain');
      const deleted = archive.removeFile('temp.txt');

      expect(deleted).toBe(true);
      expect(archive.getFile('temp.txt')).toBeUndefined();
    });

    it('should return false when removing non-existent file', () => {
      const deleted = archive.removeFile('ghost.txt');
      expect(deleted).toBe(false);
    });
  });

  describe('Merkle Tree', () => {
    it('should build merkle tree with single file', () => {
      archive.addFile('index.html', new TextEncoder().encode('test'), 'text/html');
      const manifest = archive.createManifest('1.0.0', 'test');

      expect(manifest.merkleRoot).toBeDefined();
      expect(manifest.merkleRoot).not.toBe('');
    });

    it('should update merkle root when adding files', () => {
      archive.addFile('1.txt', new TextEncoder().encode('1'), 'text/plain');
      const manifest1 = archive.createManifest('1.0.0', 'test');
      
      archive.addFile('2.txt', new TextEncoder().encode('2'), 'text/plain');
      const manifest2 = archive.createManifest('1.0.1', 'test');

      expect(manifest1.merkleRoot).not.toBe(manifest2.merkleRoot);
    });
  });

  describe('Manifest Creation', () => {
    it('should create complete manifest', () => {
      archive.addFile('index.html', new TextEncoder().encode('<html></html>'), 'text/html');
      archive.addFile('app.js', new TextEncoder().encode('console.log("hi")'), 'application/javascript');

      const manifest = archive.createManifest('1.0.0', 'node-001');

      expect(manifest.version).toBe('1.0.0');
      expect(manifest.author).toBe('node-001');
      expect(manifest.files).toHaveLength(2);
      expect(manifest.createdAt).toBeGreaterThan(0);
      expect(manifest.merkleRoot).toBeDefined();
    });
  });

  describe('Block Creation', () => {
    it('should create web block from changes', () => {
      const parentHash = 'genesis';
      const changes: FileChanges = {
        add: [{
          path: 'new.html',
          content: new TextEncoder().encode('<p>new</p>'),
          mimeType: 'text/html',
          size: 10,
          hash: 'abc123',
          timestamp: Date.now()
        }],
        mod: [],
        del: []
      };

      const block = archive.createBlock(parentHash, changes, 'Add new page', 'node-001', 'sig');

      expect(block.type).toBe('web_patch');
      expect(block.parent).toBe(parentHash);
      expect(block.merkleRoot).toBeDefined();
      expect(block.author).toBe('node-001');
      expect(block.description).toBe('Add new page');
      expect(block.changes.add).toHaveLength(1);
    });
  });

  describe('Apply Block Changes', () => {
    it('should apply addition changes', () => {
      archive.addFile('existing.txt', new TextEncoder().encode('old'), 'text/plain');
      const parent = 'genesis';
      
      const block = archive.createBlock(
        parent,
        {
          add: [{
            path: 'new.txt',
            content: new TextEncoder().encode('new content'),
            mimeType: 'text/plain',
            size: 11,
            hash: 'def456',
            timestamp: Date.now()
          }],
          mod: [],
          del: []
        },
        'Add file',
        'node-001',
        'sig'
      );

      const success = archive.applyBlock(block);
      expect(success).toBe(true);
      expect(archive.getFile('new.txt')).toBeDefined();
    });

    it('should apply deletion changes', () => {
      archive.addFile('delete-me.txt', new TextEncoder().encode('delete'), 'text/plain');
      const parent = 'genesis';

      const block = archive.createBlock(
        parent,
        { add: [], mod: [], del: ['delete-me.txt'] },
        'Remove file',
        'node-001',
        'sig'
      );

      const success = archive.applyBlock(block);
      expect(success).toBe(true);
      expect(archive.getFile('delete-me.txt')).toBeUndefined();
    });
  });

  describe('Archive Integrity', () => {
    it('should verify archive integrity', () => {
      archive.addFile('test.html', new TextEncoder().encode('<html>test</html>'), 'text/html');
      expect(archive.verify()).toBe(true);
    });

    it('should export to JSON', () => {
      archive.addFile('a.txt', new TextEncoder().encode('A'), 'text/plain');
      const json = archive.toJSON() as any;

      expect(json).toHaveProperty('manifest');
      expect(json).toHaveProperty('files');
      expect(json.files).toBeInstanceOf(Array);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty archive', () => {
      expect(archive.listFiles()).toHaveLength(0);
      const manifest = archive.createManifest('0.0.0', 'test');
      expect(manifest.files).toHaveLength(0);
    });

    it('should handle binary files', () => {
      const binary = new Uint8Array([0x89, 0x50, 0x4E, 0x47]); // PNG header
      const entry = archive.addFile('image.png', binary, 'image/png');
      
      expect(entry.mimeType).toBe('image/png');
      expect(entry.size).toBe(4);
    });

    it('should handle large files (> 1MB)', () => {
      const largeContent = new Uint8Array(1024 * 1024 * 5); // 5MB
      const entry = archive.addFile('large.bin', largeContent, 'application/octet-stream');
      
      expect(entry.size).toBe(5 * 1024 * 1024);
    });

    it('should handle deeply nested paths', () => {
      const path = 'assets/images/icons/favicon.ico';
      const entry = archive.addFile(path, new Uint8Array([1, 2, 3]), 'image/x-icon');
      
      expect(entry.path).toBe(path);
    });
  });
});
