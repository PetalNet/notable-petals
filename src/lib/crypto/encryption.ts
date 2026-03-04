/**
 * At-rest encryption using HKDF + AES-256-GCM via Web Crypto API.
 *
 * Derives per-user keys from a master key using HKDF with the userId as salt,
 * then encrypts/decrypts data with AES-256-GCM.
 */

const HKDF_HASH = 'SHA-256';
const AES_KEY_LENGTH = 256;
const AES_ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12;
const HKDF_INFO = new TextEncoder().encode('notable-petals-at-rest');

function hexToBytes(hex: string): Uint8Array {
	const bytes = new Uint8Array(hex.length / 2);
	for (let i = 0; i < bytes.length; i++) {
		bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
	}
	return bytes;
}

/**
 * Derive a per-user AES-256-GCM key from the master key using HKDF.
 * The userId is used as salt to produce unique keys per user.
 */
export async function deriveUserKey(masterKeyHex: string, userId: string): Promise<CryptoKey> {
	const masterKeyBytes = hexToBytes(masterKeyHex);
	const salt = new TextEncoder().encode(userId);

	const masterKey = await crypto.subtle.importKey(
		'raw',
		masterKeyBytes.buffer as ArrayBuffer,
		'HKDF',
		false,
		['deriveKey']
	);

	return crypto.subtle.deriveKey(
		{
			name: 'HKDF',
			hash: HKDF_HASH,
			salt: salt.buffer as ArrayBuffer,
			info: HKDF_INFO.buffer as ArrayBuffer
		},
		masterKey,
		{ name: AES_ALGORITHM, length: AES_KEY_LENGTH },
		false,
		['encrypt', 'decrypt']
	);
}

/**
 * Encrypt plaintext using a per-user key derived from the master key.
 * Returns the ciphertext and a random IV.
 */
export async function encrypt(
	masterKeyHex: string,
	userId: string,
	plaintext: Uint8Array
): Promise<{ ciphertext: Uint8Array; iv: Uint8Array }> {
	const key = await deriveUserKey(masterKeyHex, userId);
	const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

	const encrypted = await crypto.subtle.encrypt(
		{ name: AES_ALGORITHM, iv },
		key,
		plaintext.buffer as ArrayBuffer
	);

	return {
		ciphertext: new Uint8Array(encrypted),
		iv
	};
}

/**
 * Decrypt ciphertext using a per-user key derived from the master key.
 */
export async function decrypt(
	masterKeyHex: string,
	userId: string,
	ciphertext: Uint8Array,
	iv: Uint8Array
): Promise<Uint8Array> {
	const key = await deriveUserKey(masterKeyHex, userId);

	const decrypted = await crypto.subtle.decrypt(
		{ name: AES_ALGORITHM, iv: iv.buffer as ArrayBuffer },
		key,
		ciphertext.buffer as ArrayBuffer
	);

	return new Uint8Array(decrypted);
}
