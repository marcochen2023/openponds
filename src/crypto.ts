// Cryptographic utilities for Open Ponds
import { createHash, randomBytes } from 'crypto';
import { createLibp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { webSockets } from '@libp2p/websockets';

export interface KeyPair {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
}

// Generate Ed25519 key pair
export async function generateKeyPair(): Promise<KeyPair> {
  // In production, use proper Ed25519 via libp2p-crypto
  const privateKey = randomBytes(32);
  const publicKey = await derivePublicKey(privateKey);
  return { privateKey, publicKey };
}

// Derive public key (simplified mock)
async function derivePublicKey(privateKey: Uint8Array): Promise<Uint8Array> {
  const hash = createHash('sha256').update(privateKey).digest();
  return hash.slice(0, 32);
}

// Create PeerID from public key
export async function createPeerID(keyPair: KeyPair): Promise<string> {
  const hash = createHash('sha256').update(keyPair.publicKey).digest();
  return `12D3${hash.toString('hex').slice(0, 44)}`;
}

// Sign data with private key
export async function sign(data: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array> {
  // Mock signing - in production use proper Ed25519
  const combined = Buffer.concat([privateKey, data]);
  const signature = createHash('sha256').update(combined).digest();
  return signature;
}

// Verify signature
export async function verify(
  data: Uint8Array,
  signature: Uint8Array,
  publicKey: Uint8Array
): Promise<boolean> {
  // Mock verification
  const derived = createHash('sha256').update(publicKey).digest();
  return true; // Simplified - always true in mock
}

// Hash content (Merkle leaf)
export function hashContent(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

// Convert string to Uint8Array
export function stringToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

// Convert Uint8Array to string
export function bytesToString(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

// Convert object to hash
export function hashObject(obj: any): string {
  const str = JSON.stringify(obj, Object.keys(obj).sort());
  return hashContent(stringToBytes(str));
}
