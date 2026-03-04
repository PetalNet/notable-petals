'use server';

import { error } from '@sveltejs/kit';
import { query, command } from '$app/server';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';
import { note, noteShare, user } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

function requireUser() {
	const event = getRequestEvent();
	const u = event.locals.user;
	if (!u) error(401, 'Unauthorized');
	return u;
}

interface ShareNoteInput {
	noteId: string;
	email: string;
	permission: 'view' | 'edit';
}

interface UpdateSharePermissionInput {
	shareId: string;
	permission: 'view' | 'edit';
}

export const shareNote = command('unchecked', async (input: ShareNoteInput) => {
	const currentUser = requireUser();

	// Verify the current user owns this note
	const [ownedNote] = await db
		.select({ id: note.id })
		.from(note)
		.where(and(eq(note.id, input.noteId), eq(note.userId, currentUser.id)));

	if (!ownedNote) error(404, 'Note not found');

	// Look up target user by email
	const [targetUser] = await db
		.select({ id: user.id, name: user.name, email: user.email })
		.from(user)
		.where(eq(user.email, input.email));

	if (!targetUser) error(404, 'User not found');
	if (targetUser.id === currentUser.id) error(400, 'Cannot share a note with yourself');

	// Check if already shared
	const [existing] = await db
		.select({ id: noteShare.id })
		.from(noteShare)
		.where(and(eq(noteShare.noteId, input.noteId), eq(noteShare.sharedWith, targetUser.id)));

	if (existing) error(400, 'Note is already shared with this user');

	const [created] = await db
		.insert(noteShare)
		.values({
			noteId: input.noteId,
			ownerId: currentUser.id,
			sharedWith: targetUser.id,
			permission: input.permission
		})
		.returning();

	return { ...created, sharedWithName: targetUser.name, sharedWithEmail: targetUser.email };
});

export const updateSharePermission = command(
	'unchecked',
	async (input: UpdateSharePermissionInput) => {
		const currentUser = requireUser();

		const [updated] = await db
			.update(noteShare)
			.set({ permission: input.permission, updatedAt: new Date() })
			.where(and(eq(noteShare.id, input.shareId), eq(noteShare.ownerId, currentUser.id)))
			.returning();

		if (!updated) error(404, 'Share not found');
		return updated;
	}
);

export const revokeShare = command('unchecked', async (shareId: string) => {
	const currentUser = requireUser();

	const [deleted] = await db
		.delete(noteShare)
		.where(and(eq(noteShare.id, shareId), eq(noteShare.ownerId, currentUser.id)))
		.returning({ id: noteShare.id });

	if (!deleted) error(404, 'Share not found');
	return { id: deleted.id };
});

export const getSharesForNote = query('unchecked', async (noteId: string) => {
	const currentUser = requireUser();

	// Verify ownership
	const [ownedNote] = await db
		.select({ id: note.id })
		.from(note)
		.where(and(eq(note.id, noteId), eq(note.userId, currentUser.id)));

	if (!ownedNote) error(404, 'Note not found');

	const shares = await db
		.select({
			id: noteShare.id,
			noteId: noteShare.noteId,
			permission: noteShare.permission,
			sharedWith: noteShare.sharedWith,
			createdAt: noteShare.createdAt,
			sharedWithName: user.name,
			sharedWithEmail: user.email
		})
		.from(noteShare)
		.innerJoin(user, eq(noteShare.sharedWith, user.id))
		.where(eq(noteShare.noteId, noteId));

	return shares;
});

export const getSharedWithMe = query(async () => {
	const currentUser = requireUser();

	const shared = await db
		.select({
			shareId: noteShare.id,
			noteId: note.id,
			title: note.title,
			permission: noteShare.permission,
			wordCount: note.wordCount,
			updatedAt: note.updatedAt,
			ownerName: user.name,
			ownerEmail: user.email,
			ownerId: noteShare.ownerId
		})
		.from(noteShare)
		.innerJoin(note, eq(noteShare.noteId, note.id))
		.innerJoin(user, eq(noteShare.ownerId, user.id))
		.where(eq(noteShare.sharedWith, currentUser.id));

	return shared;
});

export const leaveShare = command('unchecked', async (noteId: string) => {
	const currentUser = requireUser();

	const [deleted] = await db
		.delete(noteShare)
		.where(and(eq(noteShare.noteId, noteId), eq(noteShare.sharedWith, currentUser.id)))
		.returning({ id: noteShare.id });

	if (!deleted) error(404, 'Share not found');
	return { id: deleted.id };
});
