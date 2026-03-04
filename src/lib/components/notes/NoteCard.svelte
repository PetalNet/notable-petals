<script lang="ts">
	import type { NoteMetadata } from '$lib/types';

	let { note }: { note: NoteMetadata } = $props();

	function relativeTime(date: Date): string {
		const now = new Date();
		const diff = now.getTime() - date.getTime();
		const seconds = Math.floor(diff / 1000);
		const minutes = Math.floor(seconds / 60);
		const hours = Math.floor(minutes / 60);
		const days = Math.floor(hours / 24);

		if (days > 0) return `${days}d ago`;
		if (hours > 0) return `${hours}h ago`;
		if (minutes > 0) return `${minutes}m ago`;
		return 'just now';
	}
</script>

<a
	href="/notes/{note.id}"
	class="block rounded-lg border border-gray-200 bg-white p-4 transition-shadow hover:shadow-md"
>
	<div class="flex items-start justify-between">
		<h3 class="truncate text-sm font-medium text-gray-900">
			{note.title || 'Untitled'}
		</h3>
		{#if note.isPinned}
			<span class="ml-2 shrink-0 text-xs text-amber-500" title="Pinned">*</span>
		{/if}
	</div>
	<div class="mt-2 flex items-center gap-3 text-xs text-gray-500">
		<span>{relativeTime(note.updatedAt)}</span>
		<span>{note.wordCount} words</span>
	</div>
</a>
