<script lang="ts">
	import { page } from '$app/state';
	import NoteEditor from '$lib/components/editor/NoteEditor.svelte';

	const noteId = $derived(page.params.id!);
</script>

<svelte:head>
	<title>Note - Notable Petals</title>
</svelte:head>

<NoteEditor {noteId} />
