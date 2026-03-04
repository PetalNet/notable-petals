<script lang="ts">
	import { getPresenceUsers } from '$lib/editor/presence.svelte';

	let { noteId }: { noteId: string } = $props();

	let users = $derived(getPresenceUsers());
	let visible = $derived(users.length >= 2);
	let displayed = $derived(users.slice(0, 5));
	let overflow = $derived(users.length - 5);

	function initials(name: string): string {
		const parts = name.trim().split(/\s+/);
		if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? '';
		return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
	}
</script>

{#if visible}
	<div class="flex items-center -space-x-2">
		{#each displayed as user (user.id)}
			<div
				class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 bg-white text-[10px] font-medium text-gray-700"
				style:border-color={user.color}
				title={user.name}
			>
				{initials(user.name)}
			</div>
		{/each}
		{#if overflow > 0}
			<div
				class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-gray-300 bg-gray-100 text-[10px] font-medium text-gray-500"
			>
				+{overflow}
			</div>
		{/if}
	</div>
{/if}
