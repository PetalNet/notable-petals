/**
 * Federation end-to-end encryption using HPKE (RFC 9180).
 *
 * Uses DHKEM(X25519, HKDF-SHA256) + HKDF-SHA256 + AES-128-GCM
 * for encrypting data sent between federated instances.
 */

import { CipherSuite, KemId, KdfId, AeadId } from 'hpke-js';

const suite = new CipherSuite({
	kem: KemId.DhkemX25519HkdfSha256,
	kdf: KdfId.HkdfSha256,
	aead: AeadId.Aes128Gcm
});

const SHARE_KEY_LENGTH = 32;

/**
 * Generate an X25519 key pair and export as raw bytes.
 */
export async function generateKeyPair(): Promise<{
	publicKey: Uint8Array;
	privateKey: Uint8Array;
}> {
	const keyPair = await suite.kem.generateKeyPair();

	const publicKeyRaw = await suite.kem.serializePublicKey(keyPair.publicKey);
	const privateKeyRaw = await suite.kem.serializePrivateKey(keyPair.privateKey);

	return {
		publicKey: new Uint8Array(publicKeyRaw),
		privateKey: new Uint8Array(privateKeyRaw)
	};
}

/**
 * Encrypt plaintext for a recipient using HPKE Base mode seal.
 * Returns the ciphertext and the encapsulated key (enc).
 */
export async function seal(
	recipientPublicKey: Uint8Array,
	plaintext: Uint8Array
): Promise<{ ciphertext: Uint8Array; enc: Uint8Array }> {
	const pk = await suite.kem.deserializePublicKey(recipientPublicKey.buffer as ArrayBuffer);

	const result = await suite.seal(
		{ recipientPublicKey: pk },
		plaintext.buffer as ArrayBuffer
	);

	return {
		ciphertext: new Uint8Array(result.ct),
		enc: new Uint8Array(result.enc)
	};
}

/**
 * Decrypt ciphertext using HPKE Base mode open.
 */
export async function open(
	privateKey: Uint8Array,
	enc: Uint8Array,
	ciphertext: Uint8Array
): Promise<Uint8Array> {
	const sk = await suite.kem.deserializePrivateKey(privateKey.buffer as ArrayBuffer);

	const plaintext = await suite.open(
		{ recipientKey: sk, enc: enc.buffer as ArrayBuffer },
		ciphertext.buffer as ArrayBuffer
	);

	return new Uint8Array(plaintext);
}

/**
 * Generate a random 256-bit symmetric key for per-note sharing.
 */
export function generateShareKey(): Uint8Array {
	return crypto.getRandomValues(new Uint8Array(SHARE_KEY_LENGTH));
}

/**
 * Encrypt a share key with HPKE for a specific recipient.
 */
export async function sealShareKey(
	recipientPublicKey: Uint8Array,
	shareKey: Uint8Array
): Promise<{ encrypted: Uint8Array; enc: Uint8Array }> {
	const result = await seal(recipientPublicKey, shareKey);
	return {
		encrypted: result.ciphertext,
		enc: result.enc
	};
}

/**
 * Decrypt a share key received from a sender.
 */
export async function openShareKey(
	privateKey: Uint8Array,
	enc: Uint8Array,
	encrypted: Uint8Array
): Promise<Uint8Array> {
	return open(privateKey, enc, encrypted);
}
