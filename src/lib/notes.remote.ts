'use server';

import { error } from '@sveltejs/kit';
import { query, command } from '$app/server';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';
import { note, noteShare } from '$lib/server/db/schema';
import { eq, and, desc, like } from 'drizzle-orm';
import { encrypt, decrypt } from '$lib/crypto/encryption';
import { getMasterKey } from '$lib/server/encryption';

type NoteFilter = 'all' | 'pinned' | 'archived' | 'trashed' | 'shared';

interface GetNotesInput {
	filter?: NoteFilter;
	notebookId?: string;
	search?: string;
	limit?: number;
	offset?: number;
}

interface CreateNoteInput {
	title?: string;
	notebookId?: string;
}

interface SaveNoteInput {
	id: string;
	title?: string;
	content?: Uint8Array;
	versionVector?: unknown;
	wordCount?: number;
}

interface DeleteNoteInput {
	id: string;
	permanent?: boolean;
}

interface MoveNoteInput {
	id: string;
	notebookId: string | null;
}

function requireUser() {
	const event = getRequestEvent();
	const user = event.locals.user;
	if (!user) error(401, 'Unauthorized');
	return user;
}

export const getNotes = query('unchecked', async (input: GetNotesInput) => {
	const user = requireUser();

	// Handle 'shared' filter separately — returns notes shared WITH the current user
	if (input.filter === 'shared') {
		const shared = await db
			.select({
				id: note.id,
				title: note.title,
				wordCount: note.wordCount,
				isPinned: note.isPinned,
				isArchived: note.isArchived,
				isTrashed: note.isTrashed,
				notebookId: note.notebookId,
				createdAt: note.createdAt,
				updatedAt: note.updatedAt
			})
			.from(noteShare)
			.innerJoin(note, eq(noteShare.noteId, note.id))
			.where(eq(noteShare.sharedWith, user.id))
			.orderBy(desc(note.updatedAt))
			.limit(input.limit ?? 50)
			.offset(input.offset ?? 0);

		return shared;
	}

	const conditions = [eq(note.userId, user.id)];

	switch (input.filter) {
		case 'pinned':
			conditions.push(eq(note.isPinned, true));
			conditions.push(eq(note.isTrashed, false));
			break;
		case 'archived':
			conditions.push(eq(note.isArchived, true));
			conditions.push(eq(note.isTrashed, false));
			break;
		case 'trashed':
			conditions.push(eq(note.isTrashed, true));
			break;
		case 'all':
		default:
			conditions.push(eq(note.isTrashed, false));
			break;
	}

	if (input.notebookId) {
		conditions.push(eq(note.notebookId, input.notebookId));
	}

	if (input.search) {
		conditions.push(like(note.title, `%${input.search}%`));
	}

	const results = await db
		.select({
			id: note.id,
			title: note.title,
			wordCount: note.wordCount,
			isPinned: note.isPinned,
			isArchived: note.isArchived,
			isTrashed: note.isTrashed,
			notebookId: note.notebookId,
			createdAt: note.createdAt,
			updatedAt: note.updatedAt
		})
		.from(note)
		.where(and(...conditions))
		.orderBy(desc(note.updatedAt))
		.limit(input.limit ?? 50)
		.offset(input.offset ?? 0);

	return results;
});

export const getNote = query('unchecked', async (id: string) => {
	const user = requireUser();

	// First try to load as owner
	const [ownedResult] = await db
		.select()
		.from(note)
		.where(and(eq(note.id, id), eq(note.userId, user.id)));

	if (ownedResult) {
		let content: Uint8Array | null = null;
		if (ownedResult.encryptedContent && ownedResult.contentIv) {
			const ciphertext = new Uint8Array(ownedResult.encryptedContent);
			const iv = new Uint8Array(ownedResult.contentIv);
			content = await decrypt(getMasterKey(), user.id, ciphertext, iv);
		}
		const { encryptedContent, contentIv, ...rest } = ownedResult;
		return { ...rest, content, permission: 'owner' as const };
	}

	// Check if shared with this user
	const [shareResult] = await db
		.select({
			permission: noteShare.permission,
			ownerId: noteShare.ownerId
		})
		.from(noteShare)
		.where(and(eq(noteShare.noteId, id), eq(noteShare.sharedWith, user.id)));

	if (!shareResult) error(404, 'Note not found');

	const [sharedNote] = await db.select().from(note).where(eq(note.id, id));

	if (!sharedNote) error(404, 'Note not found');

	// Decrypt with the owner's userId as salt
	let content: Uint8Array | null = null;
	if (sharedNote.encryptedContent && sharedNote.contentIv) {
		const ciphertext = new Uint8Array(sharedNote.encryptedContent);
		const iv = new Uint8Array(sharedNote.contentIv);
		content = await decrypt(getMasterKey(), shareResult.ownerId, ciphertext, iv);
	}

	const { encryptedContent, contentIv, ...rest } = sharedNote;
	return { ...rest, content, permission: shareResult.permission };
});

export const createNote = command('unchecked', async (input: CreateNoteInput) => {
	const user = requireUser();

	const [created] = await db
		.insert(note)
		.values({
			userId: user.id,
			title: input.title ?? 'Untitled',
			notebookId: input.notebookId ?? null
		})
		.returning();

	return created;
});

export const saveNote = command('unchecked', async (input: SaveNoteInput) => {
	const user = requireUser();

	// Check ownership first
	const [owned] = await db
		.select({ id: note.id, userId: note.userId })
		.from(note)
		.where(and(eq(note.id, input.id), eq(note.userId, user.id)));

	let encryptUserId = user.id;

	if (!owned) {
		// Check if user has edit share permission
		const [share] = await db
			.select({ permission: noteShare.permission, ownerId: noteShare.ownerId })
			.from(noteShare)
			.where(and(eq(noteShare.noteId, input.id), eq(noteShare.sharedWith, user.id)));

		if (!share || share.permission !== 'edit') {
			error(403, 'Permission denied');
		}

		// Encrypt with owner's userId as salt
		encryptUserId = share.ownerId;
	}

	const updates: Record<string, unknown> = {
		updatedAt: new Date()
	};

	if (input.title !== undefined) updates.title = input.title;
	if (input.content !== undefined) {
		const { ciphertext, iv } = await encrypt(getMasterKey(), encryptUserId, input.content);
		updates.encryptedContent = Buffer.from(ciphertext);
		updates.contentIv = Buffer.from(iv);
	}
	if (input.versionVector !== undefined) updates.versionVector = input.versionVector;
	if (input.wordCount !== undefined) updates.wordCount = input.wordCount;

	const [updated] = await db
		.update(note)
		.set(updates)
		.where(eq(note.id, input.id))
		.returning();

	if (!updated) error(404, 'Note not found');

	return updated;
});

export const deleteNote = command('unchecked', async (input: DeleteNoteInput) => {
	const user = requireUser();

	if (input.permanent) {
		const [deleted] = await db
			.delete(note)
			.where(and(eq(note.id, input.id), eq(note.userId, user.id)))
			.returning({ id: note.id });

		if (!deleted) error(404, 'Note not found');
		return { id: deleted.id, deleted: true };
	}

	const [trashed] = await db
		.update(note)
		.set({ isTrashed: true, updatedAt: new Date() })
		.where(and(eq(note.id, input.id), eq(note.userId, user.id)))
		.returning({ id: note.id });

	if (!trashed) error(404, 'Note not found');
	return { id: trashed.id, deleted: false };
});

export const moveNote = command('unchecked', async (input: MoveNoteInput) => {
	const user = requireUser();

	const [moved] = await db
		.update(note)
		.set({ notebookId: input.notebookId, updatedAt: new Date() })
		.where(and(eq(note.id, input.id), eq(note.userId, user.id)))
		.returning();

	if (!moved) error(404, 'Note not found');
	return moved;
});

export const togglePin = command('unchecked', async (id: string) => {
	const user = requireUser();

	const [current] = await db
		.select({ isPinned: note.isPinned })
		.from(note)
		.where(and(eq(note.id, id), eq(note.userId, user.id)));

	if (!current) error(404, 'Note not found');

	const [updated] = await db
		.update(note)
		.set({ isPinned: !current.isPinned, updatedAt: new Date() })
		.where(and(eq(note.id, id), eq(note.userId, user.id)))
		.returning();

	return updated;
});

export const toggleArchive = command('unchecked', async (id: string) => {
	const user = requireUser();

	const [current] = await db
		.select({ isArchived: note.isArchived })
		.from(note)
		.where(and(eq(note.id, id), eq(note.userId, user.id)));

	if (!current) error(404, 'Note not found');

	const [updated] = await db
		.update(note)
		.set({ isArchived: !current.isArchived, updatedAt: new Date() })
		.where(and(eq(note.id, id), eq(note.userId, user.id)))
		.returning();

	return updated;
});

export const restoreNote = command('unchecked', async (id: string) => {
	const user = requireUser();

	const [restored] = await db
		.update(note)
		.set({ isTrashed: false, updatedAt: new Date() })
		.where(and(eq(note.id, id), eq(note.userId, user.id)))
		.returning();

	if (!restored) error(404, 'Note not found');
	return restored;
});
