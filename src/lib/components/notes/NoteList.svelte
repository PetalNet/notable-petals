<script lang="ts">
	import type { NoteMetadata } from '$lib/types';
	import NoteCard from './NoteCard.svelte';

	let { notes }: { notes: NoteMetadata[] } = $props();

	let search = $state('');

	let filteredNotes = $derived(
		notes.filter((n) => n.title.toLowerCase().includes(search.toLowerCase()))
	);
</script>

<div class="space-y-4">
	<div>
		<input
			type="text"
			placeholder="Search notes..."
			bind:value={search}
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
		/>
	</div>

	{#if filteredNotes.length === 0}
		<div class="py-12 text-center">
			<p class="text-sm text-gray-500">
				{#if search}
					No notes matching "{search}"
				{:else}
					No notes yet. Create your first note to get started.
				{/if}
			</p>
		</div>
	{:else}
		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each filteredNotes as note (note.id)}
				<NoteCard {note} />
			{/each}
		</div>
	{/if}
</div>
