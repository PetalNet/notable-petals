<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	let { data } = $props();

	let name = $state('');
	let avatarPreview: string | null = $state(null);
	let avatarBase64 = $state('');

	// Sync local state from server data (initial + after form submission)
	$effect(() => {
		name = data.profile.name;
		avatarPreview = data.profile.image;
		avatarBase64 = data.profile.image ?? '';
	});

	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');

	let showDeleteConfirm = $state(false);
	let deletePassword = $state('');

	let fileInput: HTMLInputElement | undefined = $state();

	function getInitials(displayName: string): string {
		return displayName
			.split(' ')
			.map((part) => part[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}

	function handleAvatarSelect(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		const reader = new FileReader();
		reader.onload = () => {
			const img = new Image();
			img.onload = () => {
				const canvas = document.createElement('canvas');
				const size = Math.min(img.width, img.height, 128);
				canvas.width = size;
				canvas.height = size;

				const ctx = canvas.getContext('2d')!;
				const sx = (img.width - size) / 2;
				const sy = (img.height - size) / 2;
				ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);

				const base64 = canvas.toDataURL('image/jpeg', 0.8);
				avatarPreview = base64;
				avatarBase64 = base64;
			};
			img.src = reader.result as string;
		};
		reader.readAsDataURL(file);
	}

	function parseUserAgent(ua: string | null): string {
		if (!ua) return 'Unknown device';
		const browser =
			ua.match(/(?:Chrome|Firefox|Safari|Edge|Opera)\/[\d.]+/)?.[0] ?? 'Unknown browser';
		const os = ua.match(/\(([^)]+)\)/)?.[1]?.split(';')[0] ?? 'Unknown OS';
		return `${browser} on ${os}`;
	}

	function formMessage(action: string): { success: boolean; message: string } | null {
		const f = page.form;
		if (!f || f.action !== action) return null;
		return { success: !!f.success, message: f.message ?? (f.success ? 'Done' : 'An error occurred') };
	}
</script>

<svelte:head>
	<title>Settings - Notable Petals</title>
</svelte:head>

<div class="mx-auto max-w-2xl p-6">
	<h1 class="text-2xl font-bold text-gray-900">Settings</h1>

	<!-- Profile Section -->
	<section class="mt-8">
		<h2 class="text-lg font-semibold text-gray-800">Profile</h2>
		<p class="mt-1 text-sm text-gray-500">Manage your name, email, and avatar.</p>

		{#if formMessage('updateProfile')}
			{@const msg = formMessage('updateProfile')!}
			<div
				class="mt-3 rounded-md px-4 py-3 text-sm {msg.success
					? 'bg-green-50 text-green-800'
					: 'bg-red-50 text-red-800'}"
			>
				{msg.message}
			</div>
		{/if}

		<form
			method="POST"
			action="?/updateProfile"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
				};
			}}
			class="mt-4 space-y-4"
		>
			<div class="flex items-center gap-4">
				<button
					type="button"
					onclick={() => fileInput?.click()}
					class="group relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
				>
					{#if avatarPreview}
						<img src={avatarPreview} alt="Avatar" class="h-full w-full object-cover" />
					{:else}
						<span class="flex h-full w-full items-center justify-center text-lg font-medium text-indigo-600">
							{getInitials(data.profile.name)}
						</span>
					{/if}
					<span
						class="absolute inset-0 flex items-center justify-center bg-black/40 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100"
					>
						Edit
					</span>
				</button>
				<input
					bind:this={fileInput}
					type="file"
					accept="image/*"
					class="hidden"
					onchange={handleAvatarSelect}
				/>
				<input type="hidden" name="image" value={avatarBase64} />

				<div class="flex-1 space-y-3">
					<div>
						<label for="profile-name" class="block text-sm font-medium text-gray-700">Name</label>
						<input
							id="profile-name"
							type="text"
							name="name"
							bind:value={name}
							required
							class="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
						/>
					</div>

					<div>
						<label for="profile-email" class="block text-sm font-medium text-gray-700">Email</label>
						<input
							id="profile-email"
							type="email"
							value={data.profile.email}
							disabled
							class="mt-1 block w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500"
						/>
					</div>
				</div>
			</div>

			<div class="flex justify-end">
				<button
					type="submit"
					class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
				>
					Save Profile
				</button>
			</div>
		</form>
	</section>

	<!-- Security Section -->
	<section class="mt-10">
		<h2 class="text-lg font-semibold text-gray-800">Security</h2>
		<p class="mt-1 text-sm text-gray-500">Change your password and manage active sessions.</p>

		<!-- Change Password -->
		<div class="mt-4 rounded-lg border border-gray-200 p-4">
			<h3 class="text-sm font-semibold text-gray-700">Change Password</h3>

			{#if formMessage('changePassword')}
				{@const msg = formMessage('changePassword')!}
				<div
					class="mt-3 rounded-md px-4 py-3 text-sm {msg.success
						? 'bg-green-50 text-green-800'
						: 'bg-red-50 text-red-800'}"
				>
					{msg.message}
				</div>
			{/if}

			<form
				method="POST"
				action="?/changePassword"
				use:enhance={() => {
					return async ({ update }) => {
						await update();
						if (page.form?.success && page.form?.action === 'changePassword') {
							currentPassword = '';
							newPassword = '';
							confirmPassword = '';
						}
					};
				}}
				class="mt-3 space-y-3"
			>
				<div>
					<label for="current-password" class="block text-sm font-medium text-gray-700">
						Current Password
					</label>
					<input
						id="current-password"
						type="password"
						name="currentPassword"
						bind:value={currentPassword}
						required
						class="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
					/>
				</div>
				<div>
					<label for="new-password" class="block text-sm font-medium text-gray-700">
						New Password
					</label>
					<input
						id="new-password"
						type="password"
						name="newPassword"
						bind:value={newPassword}
						required
						minlength={8}
						class="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
					/>
				</div>
				<div>
					<label for="confirm-password" class="block text-sm font-medium text-gray-700">
						Confirm New Password
					</label>
					<input
						id="confirm-password"
						type="password"
						name="confirmPassword"
						bind:value={confirmPassword}
						required
						minlength={8}
						class="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
					/>
				</div>
				<div class="flex justify-end">
					<button
						type="submit"
						class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
					>
						Update Password
					</button>
				</div>
			</form>
		</div>

		<!-- Active Sessions -->
		<div class="mt-4 rounded-lg border border-gray-200 p-4">
			<div class="flex items-center justify-between">
				<h3 class="text-sm font-semibold text-gray-700">Active Sessions</h3>
				{#if data.sessions.length > 1}
					<form
						method="POST"
						action="?/revokeOtherSessions"
						use:enhance
					>
						<button
							type="submit"
							class="rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
						>
							Revoke All Others
						</button>
					</form>
				{/if}
			</div>

			{#if formMessage('revokeSession') || formMessage('revokeOtherSessions')}
				{@const msg = formMessage('revokeSession') ?? formMessage('revokeOtherSessions')!}
				<div
					class="mt-3 rounded-md px-4 py-3 text-sm {msg.success
						? 'bg-green-50 text-green-800'
						: 'bg-red-50 text-red-800'}"
				>
					{msg.message}
				</div>
			{/if}

			<ul class="mt-3 divide-y divide-gray-100">
				{#each data.sessions as session (session.id)}
					<li class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-2">
								<p class="truncate text-sm font-medium text-gray-800">
									{parseUserAgent(session.userAgent)}
								</p>
								{#if session.isCurrent}
									<span class="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
										Current
									</span>
								{/if}
							</div>
							<p class="mt-0.5 text-xs text-gray-500">
								IP: {session.ipAddress ?? 'Unknown'}
								&middot;
								Last active {new Date(session.updatedAt).toLocaleDateString()}
							</p>
						</div>
						{#if !session.isCurrent}
							<form method="POST" action="?/revokeSession" use:enhance>
								<input type="hidden" name="sessionToken" value={session.id} />
								<button
									type="submit"
									class="ml-3 shrink-0 rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
								>
									Revoke
								</button>
							</form>
						{/if}
					</li>
				{:else}
					<li class="py-3 text-sm text-gray-500">No active sessions found.</li>
				{/each}
			</ul>
		</div>
	</section>

	<!-- Danger Zone -->
	<section class="mt-10 mb-12">
		<h2 class="text-lg font-semibold text-red-700">Danger Zone</h2>
		<div class="mt-2 rounded-lg border-2 border-red-200 p-4">
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm font-medium text-gray-800">Delete Account</p>
					<p class="mt-0.5 text-xs text-gray-500">
						Permanently remove your account and all associated data.
					</p>
				</div>
				{#if !showDeleteConfirm}
					<button
						type="button"
						onclick={() => (showDeleteConfirm = true)}
						class="shrink-0 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
					>
						Delete Account
					</button>
				{/if}
			</div>

			{#if showDeleteConfirm}
				{#if formMessage('deleteAccount')}
					{@const msg = formMessage('deleteAccount')!}
					<div
						class="mt-3 rounded-md px-4 py-3 text-sm {msg.success
							? 'bg-green-50 text-green-800'
							: 'bg-red-50 text-red-800'}"
					>
						{msg.message}
					</div>
				{/if}

				<form
					method="POST"
					action="?/deleteAccount"
					use:enhance={() => {
						return async ({ update, result }) => {
							await update();
							if (result.type === 'success' && result.data?.success) {
								goto('/auth/login');
							}
						};
					}}
					class="mt-4 space-y-3"
				>
					<p class="text-sm text-red-600">
						This action is irreversible. Enter your password to confirm.
					</p>
					<div>
						<label for="delete-password" class="block text-sm font-medium text-gray-700">
							Password
						</label>
						<input
							id="delete-password"
							type="password"
							name="password"
							bind:value={deletePassword}
							required
							class="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
						/>
					</div>
					<div class="flex gap-2">
						<button
							type="submit"
							class="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
						>
							Confirm Delete
						</button>
						<button
							type="button"
							onclick={() => {
								showDeleteConfirm = false;
								deletePassword = '';
							}}
							class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
						>
							Cancel
						</button>
					</div>
				</form>
			{/if}
		</div>
	</section>
</div>
