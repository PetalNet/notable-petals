import { db } from '$lib/server/db';
import { federationShare, federationPeer } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';
import { generateShareKey, sealShareKey } from '$lib/crypto/federation';
import { importPublicKeyBase64 } from '$lib/crypto/keys';

export async function shareNoteWithPeer(
	noteId: string,
	peerId: string,
	permission: 'read' | 'write'
): Promise<void> {
	const [peer] = await db
		.select()
		.from(federationPeer)
		.where(eq(federationPeer.id, peerId));
	if (!peer || !peer.publicKey) throw new Error('Peer not found or no public key');

	const shareKey = generateShareKey();

	const peerPubKey = importPublicKeyBase64(peer.publicKey);
	const sealed = await sealShareKey(peerPubKey, shareKey);

	await db.insert(federationShare).values({
		noteId,
		peerId,
		permission,
		encryptedShareKey: Buffer.from(sealed.encrypted),
		shareKeyNonce: Buffer.from(sealed.enc),
		isActive: true
	});
}

export async function revokeShare(shareId: string): Promise<void> {
	await db
		.update(federationShare)
		.set({ isActive: false, updatedAt: new Date() })
		.where(eq(federationShare.id, shareId));
}

export async function getSharesForNote(noteId: string) {
	return db
		.select()
		.from(federationShare)
		.where(
			and(eq(federationShare.noteId, noteId), eq(federationShare.isActive, true))
		);
}
