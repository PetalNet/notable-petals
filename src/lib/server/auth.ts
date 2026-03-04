import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { env } from '$env/dynamic/private';
import { getRequestEvent } from '$app/server';
import { db } from '$lib/server/db';
import { note, notebook, noteShare, noteVersion } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const auth = betterAuth({
	baseURL: env.ORIGIN,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'pg' }),
	emailAndPassword: { enabled: true },
	user: {
		deleteUser: {
			enabled: true,
			beforeDelete: async (user) => {
				// Cascade-delete all user data
				await db.delete(noteShare).where(eq(noteShare.ownerId, user.id));
				await db.delete(noteShare).where(eq(noteShare.sharedWith, user.id));

				// Get all user notes for version cleanup
				const userNotes = await db
					.select({ id: note.id })
					.from(note)
					.where(eq(note.userId, user.id));
				const noteIds = userNotes.map((n) => n.id);

				if (noteIds.length > 0) {
					const { inArray } = await import('drizzle-orm');
					await db.delete(noteVersion).where(inArray(noteVersion.noteId, noteIds));
				}

				await db.delete(note).where(eq(note.userId, user.id));
				await db.delete(notebook).where(eq(notebook.userId, user.id));
			}
		},
		changeEmail: {
			enabled: true
		}
	},
	plugins: [sveltekitCookies(getRequestEvent)] // make sure this is the last plugin in the array
});
