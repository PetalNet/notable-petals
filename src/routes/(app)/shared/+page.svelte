<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { getSharedWithMe, leaveShare } from '$lib/shares.remote';

	interface SharedNote {
		shareId: string;
		noteId: string;
		title: string;
		permission: string;
		wordCount: number;
		updatedAt: Date;
		ownerName: string;
		ownerEmail: string;
		ownerId: string;
	}

	interface OwnerGroup {
		ownerName: string;
		ownerEmail: string;
		ownerId: string;
		notes: SharedNote[];
	}

	let notes: SharedNote[] = $state([]);
	let loading = $state(true);

	let grouped: OwnerGroup[] = $derived.by(() => {
		const map = new Map<string, OwnerGroup>();
		for (const n of notes) {
			let group = map.get(n.ownerId);
			if (!group) {
				group = {
					ownerName: n.ownerName,
					ownerEmail: n.ownerEmail,
					ownerId: n.ownerId,
					notes: []
				};
				map.set(n.ownerId, group);
			}
			group.notes.push(n);
		}
		return Array.from(map.values());
	});

	function formatDate(date: Date): string {
		const d = new Date(date);
		const now = new Date();
		const diffMs = now.getTime() - d.getTime();
		const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

		if (diffDays === 0) return 'Today';
		if (diffDays === 1) return 'Yesterday';
		if (diffDays < 7) return `${diffDays} days ago`;

		return d.toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
		});
	}

	function formatWordCount(count: number): string {
		if (count >= 1000) {
			return `${(count / 1000).toFixed(1)}k words`;
		}
		return `${count} ${count === 1 ? 'word' : 'words'}`;
	}

	let leaving = new SvelteSet<string>();

	async function handleLeave(noteId: string) {
		leaving.add(noteId);
		try {
			await leaveShare(noteId);
			notes = notes.filter((n) => n.noteId !== noteId);
		} catch {
			leaving.delete(noteId);
		}
	}

	onMount(async () => {
		try {
			const result = await getSharedWithMe();
			notes = result;
		} finally {
			loading = false;
		}
	});
</script>

<svelte:head>
	<title>Shared - Notable Petals</title>
</svelte:head>

<div class="p-6">
	<div class="mb-6">
		<h1 class="text-2xl font-bold text-gray-900">Shared with me</h1>
		<p class="mt-1 text-sm text-gray-500">Notes that others have shared with you.</p>
	</div>

	{#if loading}
		<div class="flex flex-col items-center justify-center py-16">
			<div
				class="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-indigo-600"
			></div>
			<p class="mt-3 text-sm text-gray-500">Loading shared notes...</p>
		</div>
	{:else if grouped.length === 0}
		<div class="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 py-16">
			<svg
				class="h-12 w-12 text-gray-300"
				fill="none"
				viewBox="0 0 24 24"
				stroke="currentColor"
				stroke-width="1.5"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"
				/>
			</svg>
			<p class="mt-4 text-sm font-medium text-gray-900">No notes have been shared with you yet</p>
			<p class="mt-1 text-sm text-gray-500">
				When someone shares a note with you, it will appear here.
			</p>
		</div>
	{:else}
		<div class="space-y-8">
			{#each grouped as group (group.ownerId)}
				<section>
					<div class="mb-3 flex items-center gap-2">
						<div
							class="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-medium text-indigo-700"
						>
							{group.ownerName.charAt(0).toUpperCase()}
						</div>
						<div>
							<h2 class="text-sm font-semibold text-gray-800">{group.ownerName}</h2>
							<p class="text-xs text-gray-500">{group.ownerEmail}</p>
						</div>
					</div>

					<div class="divide-y divide-gray-100 rounded-lg border border-gray-200">
						{#each group.notes as note (note.shareId)}
							<div class="flex items-center justify-between px-4 py-3">
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2">
										<a
											href="/notes/{note.noteId}"
											class="truncate text-sm font-medium text-gray-900 hover:text-indigo-600"
										>
											{note.title || 'Untitled'}
										</a>
										{#if note.permission === 'edit'}
											<span
												class="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700"
											>
												Edit
											</span>
										{:else}
											<span
												class="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700"
											>
												View
											</span>
										{/if}
									</div>
									<div class="mt-1 flex items-center gap-3 text-xs text-gray-500">
										<span>{formatWordCount(note.wordCount)}</span>
										<span>&middot;</span>
										<span>{formatDate(note.updatedAt)}</span>
									</div>
								</div>
								<button
									type="button"
									disabled={leaving.has(note.noteId)}
									onclick={() => handleLeave(note.noteId)}
									class="ml-4 shrink-0 rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
								>
									{leaving.has(note.noteId) ? 'Leaving...' : 'Leave'}
								</button>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>
