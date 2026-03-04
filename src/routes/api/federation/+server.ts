import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	acceptHandshake,
	getPeers,
} from '$lib/server/federation/discovery';
import { loadOrGenerateIdentityKeyPair } from '$lib/crypto/keys';
import type { KeyStore } from '$lib/crypto/keys';
import { db } from '$lib/server/db';
import { encryptionKey } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

const keyStore: KeyStore = {
	async getActiveKeyPair() {
		const [row] = await db
			.select()
			.from(encryptionKey)
			.where(
				and(
					eq(encryptionKey.purpose, 'federation_identity'),
					eq(encryptionKey.isActive, true)
				)
			);
		if (!row) return null;
		return {
			publicKey: new Uint8Array(row.encryptedKey),
			privateKey: row.keyNonce ? new Uint8Array(row.keyNonce) : new Uint8Array(0)
		};
	},
	async saveKeyPair(keyPair) {
		await db.insert(encryptionKey).values({
			purpose: 'federation_identity',
			encryptedKey: Buffer.from(keyPair.publicKey),
			keyNonce: Buffer.from(keyPair.privateKey),
			algorithm: 'X25519',
			isActive: true
		});
	},
	async deactivateCurrentKeyPair() {
		await db
			.update(encryptionKey)
			.set({ isActive: false })
			.where(
				and(
					eq(encryptionKey.purpose, 'federation_identity'),
					eq(encryptionKey.isActive, true)
				)
			);
	}
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) return error(401, 'Unauthorized');

	const body = await request.json();

	switch (body.type) {
		case 'handshake': {
			const keyPair = await loadOrGenerateIdentityKeyPair(keyStore);
			const response = await acceptHandshake(body.payload, keyPair.publicKey);
			return json(response);
		}
		case 'share_offer': {
			return json({ status: 'accepted' });
		}
		case 'share_revoke': {
			return json({ status: 'revoked' });
		}
		default:
			return error(400, 'Unknown message type');
	}
};

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return error(401, 'Unauthorized');
	const peers = await getPeers();
	return json(peers);
};
