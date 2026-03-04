<script lang="ts">
	import type { ConnectionState } from '$lib/types';

	let { state = 'offline' }: { state: ConnectionState } = $props();

	const statusConfig = {
		connecting: { label: 'Connecting', color: 'text-yellow-500', dot: 'bg-yellow-500', animate: true },
		connected: { label: 'Synced', color: 'text-green-500', dot: 'bg-green-500', animate: false },
		syncing: { label: 'Syncing', color: 'text-blue-500', dot: 'bg-blue-500', animate: true },
		offline: { label: 'Offline', color: 'text-gray-400', dot: 'bg-gray-400', animate: false },
		error: { label: 'Error', color: 'text-red-500', dot: 'bg-red-500', animate: false }
	} as const;

	const config = $derived(statusConfig[state]);
</script>

<div class="flex items-center gap-1.5">
	<span class="relative flex h-2 w-2">
		{#if config.animate}
			<span class="absolute inline-flex h-full w-full animate-ping rounded-full {config.dot} opacity-75"></span>
		{/if}
		<span class="relative inline-flex h-2 w-2 rounded-full {config.dot}"></span>
	</span>
	<span class="text-xs {config.color}">{config.label}</span>
</div>
