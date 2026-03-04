import { fail } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { user as userTable } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals, request }) => {
	const userId = locals.user!.id;

	const [profile] = await db
		.select({
			id: userTable.id,
			name: userTable.name,
			email: userTable.email,
			image: userTable.image,
			createdAt: userTable.createdAt
		})
		.from(userTable)
		.where(eq(userTable.id, userId));

	let sessions: Awaited<ReturnType<typeof auth.api.listSessions>> = [];

	try {
		const result = await auth.api.listSessions({ headers: request.headers });
		sessions = result ?? [];
	} catch {
		// Session listing may fail if the session is invalid
	}

	return {
		profile,
		sessions: sessions.map((s) => ({
			id: s.id,
			ipAddress: s.ipAddress,
			userAgent: s.userAgent,
			createdAt: s.createdAt,
			updatedAt: s.updatedAt,
			isCurrent: s.token === locals.session?.token
		}))
	};
};

export const actions: Actions = {
	updateProfile: async ({ request }) => {
		const formData = await request.formData();
		const name = formData.get('name') as string;
		const image = formData.get('image') as string | null;

		if (!name?.trim()) {
			return fail(400, { message: 'Name is required', action: 'updateProfile' });
		}

		try {
			const body: Record<string, string> = { name: name.trim() };
			if (image !== null && image !== '') {
				body.image = image;
			}
			await auth.api.updateUser({ headers: request.headers, body });
		} catch {
			return fail(500, { message: 'Failed to update profile', action: 'updateProfile' });
		}

		return { success: true, action: 'updateProfile' };
	},

	changePassword: async ({ request }) => {
		const formData = await request.formData();
		const currentPassword = formData.get('currentPassword') as string;
		const newPassword = formData.get('newPassword') as string;
		const confirmPassword = formData.get('confirmPassword') as string;

		if (!currentPassword || !newPassword || !confirmPassword) {
			return fail(400, { message: 'All password fields are required', action: 'changePassword' });
		}

		if (newPassword !== confirmPassword) {
			return fail(400, { message: 'New passwords do not match', action: 'changePassword' });
		}

		if (newPassword.length < 8) {
			return fail(400, {
				message: 'Password must be at least 8 characters',
				action: 'changePassword'
			});
		}

		try {
			await auth.api.changePassword({
				headers: request.headers,
				body: { currentPassword, newPassword }
			});
		} catch {
			return fail(400, {
				message: 'Current password is incorrect',
				action: 'changePassword'
			});
		}

		return { success: true, action: 'changePassword' };
	},

	revokeSession: async ({ request }) => {
		const formData = await request.formData();
		const sessionToken = formData.get('sessionToken') as string;

		if (!sessionToken) {
			return fail(400, { message: 'Session token is required', action: 'revokeSession' });
		}

		try {
			await auth.api.revokeSession({
				headers: request.headers,
				body: { token: sessionToken }
			});
		} catch {
			return fail(500, { message: 'Failed to revoke session', action: 'revokeSession' });
		}

		return { success: true, action: 'revokeSession' };
	},

	revokeOtherSessions: async ({ request }) => {
		try {
			await auth.api.revokeOtherSessions({ headers: request.headers });
		} catch {
			return fail(500, {
				message: 'Failed to revoke other sessions',
				action: 'revokeOtherSessions'
			});
		}

		return { success: true, action: 'revokeOtherSessions' };
	},

	deleteAccount: async ({ request }) => {
		const formData = await request.formData();
		const password = formData.get('password') as string;

		if (!password) {
			return fail(400, { message: 'Password is required to delete account', action: 'deleteAccount' });
		}

		try {
			await auth.api.deleteUser({
				headers: request.headers,
				body: { password }
			});
		} catch {
			return fail(400, {
				message: 'Incorrect password or failed to delete account',
				action: 'deleteAccount'
			});
		}

		return { success: true, action: 'deleteAccount', redirect: '/auth/login' };
	}
};
