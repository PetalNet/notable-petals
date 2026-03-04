<script lang="ts">
	import NoteList from '$lib/components/notes/NoteList.svelte';
</script>

<svelte:head>
	<title>All Notes - Notable Petals</title>
</svelte:head>

<div class="p-6">
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold text-gray-900">All Notes</h1>
		<a
			href="/notes/new"
			class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
		>
			New Note
		</a>
	</div>

	<NoteList notes={[]} />
</div>
