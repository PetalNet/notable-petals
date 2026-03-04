import { db } from '$lib/server/db';
import { note, noteVersion } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';
import { encrypt, decrypt } from '$lib/crypto/encryption';
import { getMasterKey } from '$lib/server/encryption';

/**
 * Load a document from the database.
 * @param noteId - The note ID to load
 * @param userId - The requesting user's ID (used for ownership check)
 * @param ownerId - Optional owner ID for shared access — if provided, used as the decryption salt instead of userId
 */
export async function loadDocument(
	noteId: string,
	userId: string,
	ownerId?: string
): Promise<Uint8Array | null> {
	// If ownerId is provided (shared access), load without userId ownership check
	const whereClause = ownerId
		? eq(note.id, noteId)
		: and(eq(note.id, noteId), eq(note.userId, userId));

	const result = await db
		.select({
			encryptedContent: note.encryptedContent,
			contentIv: note.contentIv,
			userId: note.userId
		})
		.from(note)
		.where(whereClause)
		.limit(1);

	const row = result[0];
	if (!row?.encryptedContent || !row?.contentIv) return null;

	const ciphertext = new Uint8Array(row.encryptedContent);
	const iv = new Uint8Array(row.contentIv);

	// Decrypt using the owner's userId as salt
	const decryptUserId = ownerId ?? userId;
	return decrypt(getMasterKey(), decryptUserId, ciphertext, iv);
}

export async function saveDocument(
	noteId: string,
	userId: string,
	data: Uint8Array
): Promise<void> {
	const masterKey = getMasterKey();
	const { ciphertext, iv } = await encrypt(masterKey, userId, data);

	await db
		.update(note)
		.set({
			encryptedContent: Buffer.from(ciphertext),
			contentIv: Buffer.from(iv),
			updatedAt: new Date()
		})
		.where(and(eq(note.id, noteId), eq(note.userId, userId)));

	// Save a version entry for history
	await db.insert(noteVersion).values({
		noteId,
		encryptedUpdate: Buffer.from(ciphertext),
		updateIv: Buffer.from(iv),
		authorId: userId
	});
}
