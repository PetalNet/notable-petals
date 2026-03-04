<script lang="ts">
	import type { Snippet } from 'svelte';
	import Sidebar from './Sidebar.svelte';

	let {
		user,
		children
	}: {
		user: { id: string; name: string; email: string; image?: string | null };
		children: Snippet;
	} = $props();

	let sidebarWidth = $state(280);
	let isResizing = $state(false);
	let sidebarCollapsed = $state(false);

	function startResize(e: MouseEvent) {
		isResizing = true;
		const startX = e.clientX;
		const startWidth = sidebarWidth;

		function onMouseMove(e: MouseEvent) {
			const newWidth = startWidth + (e.clientX - startX);
			sidebarWidth = Math.max(200, Math.min(500, newWidth));
		}

		function onMouseUp() {
			isResizing = false;
			window.removeEventListener('mousemove', onMouseMove);
			window.removeEventListener('mouseup', onMouseUp);
		}

		window.addEventListener('mousemove', onMouseMove);
		window.addEventListener('mouseup', onMouseUp);
	}
</script>

<div class="flex h-screen overflow-hidden" class:select-none={isResizing}>
	{#if !sidebarCollapsed}
		<aside class="shrink-0 overflow-y-auto border-r border-gray-200 bg-gray-50" style="width: {sidebarWidth}px">
			<Sidebar {user} />
		</aside>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="w-px shrink-0 cursor-col-resize bg-gray-300 hover:bg-indigo-400"
			role="separator"
			aria-orientation="vertical"
			aria-label="Resize sidebar"
			onmousedown={startResize}
		></div>
	{/if}

	<main class="flex-1 overflow-y-auto">
		<div class="flex items-center border-b border-gray-200 px-4 py-2">
			<button
				class="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
				onclick={() => (sidebarCollapsed = !sidebarCollapsed)}
				aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
			>
				<svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
				</svg>
			</button>
		</div>
		{@render children()}
	</main>
</div>
