import { db } from '$lib/server/db';
import { federationPeer } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { exportPublicKeyBase64 } from '$lib/crypto/keys';
import type { FederationHandshake } from '$lib/types';

export async function initiateHandshake(
	peerUrl: string,
	ourName: string,
	ourUrl: string,
	ourPublicKey: Uint8Array
): Promise<void> {
	const handshake: FederationHandshake = {
		name: ourName,
		baseUrl: ourUrl,
		publicKey: exportPublicKeyBase64(ourPublicKey)
	};

	const response = await fetch(`${peerUrl}/api/federation`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ type: 'handshake', payload: handshake })
	});

	if (!response.ok) throw new Error('Handshake failed');

	const peerInfo = await response.json();

	await db.insert(federationPeer).values({
		name: peerInfo.name,
		baseUrl: peerUrl,
		publicKey: peerInfo.publicKey,
		status: 'pending'
	});
}

export async function acceptHandshake(
	handshake: FederationHandshake,
	ourPublicKey: Uint8Array
): Promise<FederationHandshake> {
	await db
		.insert(federationPeer)
		.values({
			name: handshake.name,
			baseUrl: handshake.baseUrl,
			publicKey: handshake.publicKey,
			status: 'active'
		})
		.onConflictDoUpdate({
			target: federationPeer.baseUrl,
			set: {
				name: handshake.name,
				publicKey: handshake.publicKey,
				status: 'active',
				updatedAt: new Date()
			}
		});

	return {
		name: 'Notable Petals',
		baseUrl: '',
		publicKey: exportPublicKeyBase64(ourPublicKey)
	};
}

export async function getPeers() {
	return db.select().from(federationPeer);
}

export async function updatePeerStatus(
	peerId: string,
	status: 'active' | 'rejected' | 'inactive'
) {
	await db
		.update(federationPeer)
		.set({ status, updatedAt: new Date() })
		.where(eq(federationPeer.id, peerId));
}

export async function removePeer(peerId: string) {
	await db.delete(federationPeer).where(eq(federationPeer.id, peerId));
}
