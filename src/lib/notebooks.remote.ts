'use server';

import { error } from '@sveltejs/kit';
import { query, command } from '$app/server';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';
import { notebook, note } from '$lib/server/db/schema';
import { eq, and, asc, count } from 'drizzle-orm';
import type { NotebookWithChildren } from '$lib/types/note';

interface CreateNotebookInput {
	name: string;
	parentId?: string;
}

interface UpdateNotebookInput {
	id: string;
	name?: string;
	parentId?: string;
	sortOrder?: number;
}

function requireUser() {
	const event = getRequestEvent();
	const user = event.locals.user;
	if (!user) error(401, 'Unauthorized');
	return user;
}

export const getNotebooks = query(async () => {
	const user = requireUser();

	const notebooks = await db
		.select()
		.from(notebook)
		.where(eq(notebook.userId, user.id))
		.orderBy(asc(notebook.sortOrder), asc(notebook.name));

	// Count notes per notebook
	const noteCounts = await db
		.select({
			notebookId: note.notebookId,
			count: count()
		})
		.from(note)
		.where(and(eq(note.userId, user.id), eq(note.isTrashed, false)))
		.groupBy(note.notebookId);

	const countMap = new Map(
		noteCounts
			.filter((nc) => nc.notebookId !== null)
			.map((nc) => [nc.notebookId!, nc.count])
	);

	// Build tree structure
	const notebookMap = new Map<string, NotebookWithChildren>();

	for (const nb of notebooks) {
		notebookMap.set(nb.id, {
			...nb,
			children: [],
			noteCount: countMap.get(nb.id) ?? 0
		});
	}

	const roots: NotebookWithChildren[] = [];

	for (const nb of notebookMap.values()) {
		if (nb.parentId && notebookMap.has(nb.parentId)) {
			notebookMap.get(nb.parentId)!.children.push(nb);
		} else {
			roots.push(nb);
		}
	}

	return roots;
});

export const getNotebook = query('unchecked', async (id: string) => {
	const user = requireUser();

	const [result] = await db
		.select()
		.from(notebook)
		.where(and(eq(notebook.id, id), eq(notebook.userId, user.id)));

	if (!result) error(404, 'Notebook not found');
	return result;
});

export const createNotebook = command('unchecked', async (input: CreateNotebookInput) => {
	const user = requireUser();

	if (!input.name?.trim()) {
		error(400, 'Notebook name is required');
	}

	// Get next sort order
	const existing = await db
		.select({ sortOrder: notebook.sortOrder })
		.from(notebook)
		.where(
			and(
				eq(notebook.userId, user.id),
				input.parentId ? eq(notebook.parentId, input.parentId) : undefined
			)
		)
		.orderBy(asc(notebook.sortOrder));

	const nextOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;

	const [created] = await db
		.insert(notebook)
		.values({
			userId: user.id,
			name: input.name.trim(),
			parentId: input.parentId ?? null,
			sortOrder: nextOrder
		})
		.returning();

	return created;
});

export const updateNotebook = command('unchecked', async (input: UpdateNotebookInput) => {
	const user = requireUser();

	const updates: Record<string, unknown> = {
		updatedAt: new Date()
	};

	if (input.name !== undefined) {
		if (!input.name.trim()) error(400, 'Notebook name cannot be empty');
		updates.name = input.name.trim();
	}
	if (input.parentId !== undefined) updates.parentId = input.parentId;
	if (input.sortOrder !== undefined) updates.sortOrder = input.sortOrder;

	const [updated] = await db
		.update(notebook)
		.set(updates)
		.where(and(eq(notebook.id, input.id), eq(notebook.userId, user.id)))
		.returning();

	if (!updated) error(404, 'Notebook not found');
	return updated;
});

export const deleteNotebook = command('unchecked', async (id: string) => {
	const user = requireUser();

	// Check for notes in this notebook
	const [noteCount] = await db
		.select({ count: count() })
		.from(note)
		.where(and(eq(note.notebookId, id), eq(note.userId, user.id)));

	if (noteCount.count > 0) {
		error(400, 'Cannot delete notebook that contains notes. Move or delete the notes first.');
	}

	// Check for child notebooks
	const [childCount] = await db
		.select({ count: count() })
		.from(notebook)
		.where(and(eq(notebook.parentId, id), eq(notebook.userId, user.id)));

	if (childCount.count > 0) {
		error(400, 'Cannot delete notebook that contains sub-notebooks. Remove them first.');
	}

	const [deleted] = await db
		.delete(notebook)
		.where(and(eq(notebook.id, id), eq(notebook.userId, user.id)))
		.returning({ id: notebook.id });

	if (!deleted) error(404, 'Notebook not found');
	return { id: deleted.id };
});
