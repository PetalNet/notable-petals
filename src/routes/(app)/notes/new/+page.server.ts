import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { note } from '$lib/server/db/schema';

export const load: PageServerLoad = async (event) => {
	const user = event.locals.user;
	if (!user) redirect(302, '/auth/login');

	const [created] = await db
		.insert(note)
		.values({
			userId: user.id,
			title: 'Untitled'
		})
		.returning({ id: note.id });

	redirect(302, `/notes/${created.id}`);
};
