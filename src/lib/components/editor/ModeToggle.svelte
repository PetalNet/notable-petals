<script lang="ts">
	import type { EditorMode } from '$lib/editor/types';

	let { mode = $bindable(), onchange }: { mode: EditorMode; onchange?: (mode: EditorMode) => void } = $props();

	function toggle() {
		mode = mode === 'source' ? 'wysiwyg' : 'source';
		onchange?.(mode);
	}
</script>

<div class="flex items-center rounded-md bg-gray-100 p-0.5">
	<button
		type="button"
		onclick={() => { mode = 'source'; onchange?.('source'); }}
		class="rounded px-3 py-1 text-xs font-medium transition-colors {mode === 'source' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}"
	>
		Source
	</button>
	<button
		type="button"
		onclick={() => { mode = 'wysiwyg'; onchange?.('wysiwyg'); }}
		class="rounded px-3 py-1 text-xs font-medium transition-colors {mode === 'wysiwyg' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}"
	>
		Preview
	</button>
</div>
