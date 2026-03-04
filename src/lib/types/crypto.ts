export interface KeyPair {
	publicKey: Uint8Array;
	privateKey: Uint8Array;
}

export interface EncryptedPayload {
	ciphertext: Uint8Array;
	iv: Uint8Array;
}

export interface HpkeEncryptedPayload {
	ciphertext: Uint8Array;
	enc: Uint8Array;
}

export interface EncryptedShareKey {
	encrypted: Uint8Array;
	enc: Uint8Array;
}

export interface StoredKey {
	id: string;
	userId: string | null;
	purpose: 'federation_identity' | 'note_share' | 'at_rest';
	algorithm: string;
	isActive: boolean;
	createdAt: Date;
}
