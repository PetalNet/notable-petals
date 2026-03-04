<script lang="ts">
	import { toolbarActions, type ToolbarAction } from '$lib/editor/shared/toolbar';

	let { onaction }: { onaction?: (action: ToolbarAction) => void } = $props();
</script>

<div class="flex items-center gap-1 border-b border-gray-200 px-4 py-2">
	{#each toolbarActions as action (action.id)}
		<button
			type="button"
			title="{action.label}{action.shortcut ? ` (${action.shortcut})` : ''}"
			onclick={() => onaction?.(action)}
			class="rounded p-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
		>
			{action.icon}
		</button>
		{#if action.id === 'code' || action.id === 'h3'}
			<div class="mx-1 h-4 w-px bg-gray-200"></div>
		{/if}
	{/each}
</div>
