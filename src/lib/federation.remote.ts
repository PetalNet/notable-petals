'use server';

import { error } from '@sveltejs/kit';
import { query, command } from '$app/server';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';
import { federationPeer, federationShare, note } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';
import type { SharePermission } from '$lib/types/federation';

interface AddPeerInput {
	name: string;
	baseUrl: string;
}

interface ShareNoteInput {
	noteId: string;
	peerId: string;
	permission: SharePermission;
}

function requireUser() {
	const event = getRequestEvent();
	const user = event.locals.user;
	if (!user) error(401, 'Unauthorized');
	return user;
}

export const getPeers = query(async () => {
	requireUser();

	const peers = await db.select().from(federationPeer).orderBy(federationPeer.name);

	return peers;
});

export const addPeer = command('unchecked', async (input: AddPeerInput) => {
	requireUser();

	if (!input.name?.trim()) error(400, 'Peer name is required');
	if (!input.baseUrl?.trim()) error(400, 'Base URL is required');

	// Validate URL format
	try {
		new URL(input.baseUrl);
	} catch {
		error(400, 'Invalid URL format');
	}

	const [created] = await db
		.insert(federationPeer)
		.values({
			name: input.name.trim(),
			baseUrl: input.baseUrl.trim(),
			status: 'pending'
		})
		.returning();

	return created;
});

export const removePeer = command('unchecked', async (id: string) => {
	requireUser();

	// Deactivate all shares with this peer
	await db
		.update(federationShare)
		.set({ isActive: false, updatedAt: new Date() })
		.where(eq(federationShare.peerId, id));

	const [deleted] = await db
		.delete(federationPeer)
		.where(eq(federationPeer.id, id))
		.returning({ id: federationPeer.id });

	if (!deleted) error(404, 'Peer not found');
	return { id: deleted.id };
});

export const getShares = query('unchecked', async (noteId?: string) => {
	const user = requireUser();

	if (noteId) {
		// Verify the note belongs to the user
		const [userNote] = await db
			.select({ id: note.id })
			.from(note)
			.where(and(eq(note.id, noteId), eq(note.userId, user.id)));

		if (!userNote) error(404, 'Note not found');

		const shares = await db
			.select()
			.from(federationShare)
			.where(and(eq(federationShare.noteId, noteId), eq(federationShare.isActive, true)));

		return shares;
	}

	// Get all active shares for user's notes
	const shares = await db
		.select({
			id: federationShare.id,
			noteId: federationShare.noteId,
			peerId: federationShare.peerId,
			permission: federationShare.permission,
			isActive: federationShare.isActive,
			createdAt: federationShare.createdAt,
			updatedAt: federationShare.updatedAt
		})
		.from(federationShare)
		.innerJoin(note, eq(federationShare.noteId, note.id))
		.where(and(eq(note.userId, user.id), eq(federationShare.isActive, true)));

	return shares;
});

export const shareNote = command('unchecked', async (input: ShareNoteInput) => {
	const user = requireUser();

	// Verify note ownership
	const [userNote] = await db
		.select({ id: note.id })
		.from(note)
		.where(and(eq(note.id, input.noteId), eq(note.userId, user.id)));

	if (!userNote) error(404, 'Note not found');

	// Verify peer exists and is active
	const [peer] = await db
		.select()
		.from(federationPeer)
		.where(eq(federationPeer.id, input.peerId));

	if (!peer) error(404, 'Peer not found');
	if (peer.status !== 'active') error(400, 'Peer is not active');

	// Check for existing active share
	const [existing] = await db
		.select()
		.from(federationShare)
		.where(
			and(
				eq(federationShare.noteId, input.noteId),
				eq(federationShare.peerId, input.peerId),
				eq(federationShare.isActive, true)
			)
		);

	if (existing) {
		// Update permission if different
		if (existing.permission !== input.permission) {
			const [updated] = await db
				.update(federationShare)
				.set({ permission: input.permission, updatedAt: new Date() })
				.where(eq(federationShare.id, existing.id))
				.returning();

			return updated;
		}
		return existing;
	}

	const [created] = await db
		.insert(federationShare)
		.values({
			noteId: input.noteId,
			peerId: input.peerId,
			permission: input.permission,
			isActive: true
		})
		.returning();

	return created;
});

export const revokeShare = command('unchecked', async (shareId: string) => {
	const user = requireUser();

	// Verify the share belongs to a note owned by the user
	const [share] = await db
		.select({
			id: federationShare.id,
			noteId: federationShare.noteId
		})
		.from(federationShare)
		.innerJoin(note, eq(federationShare.noteId, note.id))
		.where(and(eq(federationShare.id, shareId), eq(note.userId, user.id)));

	if (!share) error(404, 'Share not found');

	const [revoked] = await db
		.update(federationShare)
		.set({ isActive: false, updatedAt: new Date() })
		.where(eq(federationShare.id, shareId))
		.returning({ id: federationShare.id });

	return { id: revoked.id };
});
