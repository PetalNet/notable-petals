<script lang="ts">
	import { page } from '$app/state';

	let { user }: { user: { id: string; name: string; email: string; image?: string | null } } =
		$props();

	const navLinks = [
		{ href: '/notes', label: 'Notes' },
		{ href: '/notebooks', label: 'Notebooks' },
		{ href: '/shared', label: 'Shared' },
		{ href: '/settings', label: 'Settings' }
	];

	const initials = $derived.by(() => {
		const parts = user.name.trim().split(/\s+/);
		const first = parts[0]?.[0] ?? '';
		const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
		return (first + last).toUpperCase().slice(0, 2);
	});
</script>

<div class="flex h-full flex-col">
	<a
		href="/settings"
		class="flex items-center gap-3 border-b border-gray-200 p-4 hover:bg-gray-100"
	>
		{#if user.image}
			<img
				src={user.image}
				alt={user.name}
				class="h-8 w-8 shrink-0 rounded-full object-cover"
			/>
		{:else}
			<div
				class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-medium text-indigo-600"
			>
				{initials}
			</div>
		{/if}
		<div class="min-w-0">
			<div class="truncate text-sm font-medium text-gray-900">{user.name}</div>
			<div class="truncate text-xs text-gray-500">{user.email}</div>
		</div>
	</a>

	<nav class="flex-1 space-y-1 p-2">
		{#each navLinks as link (link.href)}
			{@const active = page.url.pathname.startsWith(link.href)}
			<a
				href={link.href}
				class="block rounded-md px-3 py-2 text-sm font-medium {active
					? 'bg-indigo-50 text-indigo-700'
					: 'text-gray-700 hover:bg-gray-100'}"
			>
				{link.label}
			</a>
		{/each}
	</nav>

	<div class="border-t border-gray-200 p-2">
		<form method="POST" action="/auth/sign-out">
			<button
				type="submit"
				class="w-full rounded-md px-3 py-2 text-left text-sm text-gray-600 hover:bg-gray-100"
			>
				Sign out
			</button>
		</form>
	</div>
</div>
