<script lang="ts">
	import { page } from '$app/state';
	import NoteList from '$lib/components/notes/NoteList.svelte';

	const notebookId = $derived(page.params.id);
</script>

<svelte:head>
	<title>Notebook - Notable Petals</title>
</svelte:head>

<div class="p-6">
	<div class="mb-6">
		<h1 class="text-2xl font-bold text-gray-900">Notebook</h1>
		<p class="text-sm text-gray-500">ID: {notebookId}</p>
	</div>

	<NoteList notes={[]} />
</div>
