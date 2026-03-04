<script lang="ts">
	import type { NotebookWithChildren } from '$lib/types';

	let { notebooks }: { notebooks: NotebookWithChildren[] } = $props();

	let expandedIds = $state<Set<string>>(new Set());

	function toggleExpanded(id: string) {
		if (expandedIds.has(id)) {
			expandedIds.delete(id);
		} else {
			expandedIds.add(id);
		}
	}

	function isExpanded(id: string): boolean {
		return expandedIds.has(id);
	}
</script>

{#if notebooks.length === 0}
	<p class="text-sm text-gray-500">No notebooks yet.</p>
{:else}
	<ul class="space-y-1">
		{#each notebooks as notebook (notebook.id)}
			{@render notebookItem(notebook, 0)}
		{/each}
	</ul>
{/if}

{#snippet notebookItem(notebook: NotebookWithChildren, depth: number)}
	<li>
		<div
			class="flex items-center rounded-md px-2 py-1.5 text-sm hover:bg-gray-100"
			style="padding-left: {depth * 16 + 8}px"
		>
			{#if notebook.children.length > 0}
				<button
					class="mr-1 text-gray-400 hover:text-gray-600"
					aria-label="{isExpanded(notebook.id) ? 'Collapse' : 'Expand'} {notebook.name}"
					onclick={() => toggleExpanded(notebook.id)}
				>
					<svg
						class="h-4 w-4 transition-transform {isExpanded(notebook.id) ? 'rotate-90' : ''}"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M9 5l7 7-7 7"
						/>
					</svg>
				</button>
			{:else}
				<span class="mr-1 inline-block w-4"></span>
			{/if}
			<a href="/notebooks/{notebook.id}" class="flex-1 truncate text-gray-700 hover:text-gray-900">
				{notebook.name}
			</a>
			<span class="ml-2 text-xs text-gray-400">{notebook.noteCount}</span>
		</div>
		{#if isExpanded(notebook.id) && notebook.children.length > 0}
			<ul>
				{#each notebook.children as child (child.id)}
					{@render notebookItem(child, depth + 1)}
				{/each}
			</ul>
		{/if}
	</li>
{/snippet}
