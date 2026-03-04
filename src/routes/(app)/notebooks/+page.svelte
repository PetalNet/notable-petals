<script lang="ts">
	import NotebookTree from '$lib/components/notes/NotebookTree.svelte';
</script>

<svelte:head>
	<title>Notebooks - Notable Petals</title>
</svelte:head>

<div class="p-6">
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold text-gray-900">Notebooks</h1>
		<button
			class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
		>
			New Notebook
		</button>
	</div>

	<NotebookTree notebooks={[]} />
</div>
