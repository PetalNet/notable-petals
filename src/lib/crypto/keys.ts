/**
 * Key management for federation identity keys.
 *
 * Handles loading, generating, rotating, and importing/exporting
 * X25519 key pairs used for HPKE federation encryption.
 */

import { generateKeyPair } from './federation.js';

/** Represents a raw key pair as byte arrays. */
export interface IdentityKeyPair {
	publicKey: Uint8Array;
	privateKey: Uint8Array;
}

/** Minimal DB interface for key storage operations. */
export interface KeyStore {
	getActiveKeyPair(): Promise<{
		publicKey: Uint8Array;
		privateKey: Uint8Array;
	} | null>;
	saveKeyPair(keyPair: {
		publicKey: Uint8Array;
		privateKey: Uint8Array;
	}): Promise<void>;
	deactivateCurrentKeyPair(): Promise<void>;
}

/**
 * Load the active identity key pair from the database,
 * or generate a new one if none exists.
 */
export async function loadOrGenerateIdentityKeyPair(db: KeyStore): Promise<IdentityKeyPair> {
	const existing = await db.getActiveKeyPair();
	if (existing) {
		return {
			publicKey: new Uint8Array(existing.publicKey),
			privateKey: new Uint8Array(existing.privateKey)
		};
	}

	const keyPair = await generateKeyPair();
	await db.saveKeyPair(keyPair);
	return keyPair;
}

/**
 * Rotate the identity key pair: deactivate the current one
 * and generate a new active key pair.
 */
export async function rotateIdentityKeyPair(db: KeyStore): Promise<void> {
	await db.deactivateCurrentKeyPair();
	const keyPair = await generateKeyPair();
	await db.saveKeyPair(keyPair);
}

/**
 * Export a public key as a base64 string for federation handshake.
 */
export function exportPublicKeyBase64(publicKey: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < publicKey.byteLength; i++) {
		binary += String.fromCharCode(publicKey[i]);
	}
	return btoa(binary);
}

/**
 * Import a peer's public key from a base64 string.
 */
export function importPublicKeyBase64(base64: string): Uint8Array {
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}
