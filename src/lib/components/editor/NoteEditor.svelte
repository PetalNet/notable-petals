<script lang="ts">
	import { onMount } from 'svelte';
	import type { EditorMode } from '$lib/editor/types';
	import ModeToggle from './ModeToggle.svelte';
	import EditorToolbar from './EditorToolbar.svelte';
	import ShareDialog from '$lib/components/sharing/ShareDialog.svelte';
	import PresenceAvatars from '$lib/components/editor/PresenceAvatars.svelte';
	import '$lib/editor/shared/theme.css';

	let { noteId }: { noteId: string } = $props();

	let mode: EditorMode = $state('source');
	let editorContainer: HTMLElement | undefined = $state();
	let textEditor: import('$lib/editor/types').TextEditor | null = $state(null);
	let wordCount = $state(0);
	let shareDialogOpen = $state(false);

	onMount(() => {
		if (!editorContainer) return;

		let cleanup: (() => void) | undefined;

		(async () => {
			const { NoteDocument } = await import('$lib/crdt/document');
			const { createTextEditor } = await import('$lib/editor/text-editor');
			const { loadSnapshot } = await import('$lib/crdt/store');

			// Load from IndexedDB or create new
			const noteDoc = new NoteDocument();
			const stored = await loadSnapshot(noteId);
			if (stored) {
				noteDoc.doc.import(stored.snapshot);
			}

			const editor = createTextEditor({ doc: noteDoc.doc });
			await editor.mount(editorContainer!);
			textEditor = editor;

			// Update word count
			const { countWords } = await import('$lib/editor/shared/markdown');
			wordCount = countWords(editor.getContent());

			noteDoc.subscribe(() => {
				wordCount = countWords(noteDoc.getText());
			});

			cleanup = () => editor.destroy();
		})();

		return () => {
			cleanup?.();
		};
	});

	async function handleModeChange(newMode: EditorMode) {
		await textEditor?.setMode(newMode);
	}
</script>

<div class="flex h-full flex-col">
	<!-- Header -->
	<div class="flex items-center justify-between border-b border-gray-200 px-4 py-2">
		<div class="flex items-center gap-4">
			<ModeToggle bind:mode onchange={handleModeChange} />
		</div>
		<div class="flex items-center gap-3">
			<PresenceAvatars {noteId} />
			<button
				type="button"
				class="rounded-md px-3 py-1 text-sm text-gray-600 hover:bg-gray-100"
				onclick={() => (shareDialogOpen = true)}
			>
				<svg class="mr-1 inline-block h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
				</svg>
				Share
			</button>
			<span class="text-xs text-gray-400">{wordCount} words</span>
		</div>
	</div>

	<!-- Toolbar -->
	<EditorToolbar onaction={(action) => textEditor?.executeCommand(action.id)} />

	<!-- Editor area -->
	<div class="editor-container min-h-0 flex-1 overflow-auto" bind:this={editorContainer}></div>
</div>

<ShareDialog {noteId} bind:open={shareDialogOpen} />

<style>
	/* ──────────────────────────────────────────────────────────────────────
	   Override Tailwind v4 preflight (`* { margin: 0 }`) for editor
	   typography.  These :global() rules are scoped to .editor-container
	   which only exists inside this component, so they won't leak.
	   The component-level specificity wins over the global reset.
	   ────────────────────────────────────────────────────────────────────── */

	/* ProseMirror base — required for whitespace and selection */
	:global(.editor-container .ProseMirror) {
		position: relative;
		word-wrap: break-word;
		white-space: pre-wrap;
		white-space: break-spaces;
		-webkit-font-variant-ligatures: none;
		font-variant-ligatures: none;
		font-feature-settings: 'liga' 0;
	}

	/* Shared typography for both CodeMirror and ProseMirror */
	:global(.editor-container .cm-content),
	:global(.editor-container .ProseMirror) {
		max-width: 48rem;
		margin-left: auto;
		margin-right: auto;
		padding: 1.5rem 1rem;
		font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
		font-size: 1rem;
		line-height: 1.75;
		color: #1f2937;
	}

	:global(.editor-container .cm-content:focus),
	:global(.editor-container .ProseMirror:focus) {
		outline: none;
	}

	/* ── Paragraphs ── */
	:global(.editor-container .cm-content p),
	:global(.editor-container .ProseMirror > p) {
		margin-top: 1em;
		margin-bottom: 1em;
	}

	:global(.editor-container .ProseMirror > p:first-child) {
		margin-top: 0;
	}

	/* ── Headings ── */
	:global(.editor-container .cm-content h1),
	:global(.editor-container .ProseMirror h1) {
		font-size: 1.875rem;
		font-weight: 700;
		line-height: 1.2;
		margin-top: 0;
		margin-bottom: 0.75rem;
	}

	:global(.editor-container .cm-content h2),
	:global(.editor-container .ProseMirror h2) {
		font-size: 1.5rem;
		font-weight: 700;
		line-height: 1.3;
		margin-top: 1.5rem;
		margin-bottom: 0.5rem;
	}

	:global(.editor-container .cm-content h3),
	:global(.editor-container .ProseMirror h3) {
		font-size: 1.25rem;
		font-weight: 600;
		line-height: 1.4;
		margin-top: 1.25rem;
		margin-bottom: 0.5rem;
	}

	/* ── Inline code ── */
	:global(.editor-container .cm-content code),
	:global(.editor-container .ProseMirror code) {
		background-color: #f3f4f6;
		border-radius: 0.25rem;
		padding: 0.125rem 0.25rem;
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 0.875em;
	}

	/* ── Blockquotes ── */
	:global(.editor-container .cm-content blockquote),
	:global(.editor-container .ProseMirror blockquote) {
		border-left: 4px solid #d1d5db;
		padding-left: 1rem;
		font-style: italic;
		color: #4b5563;
		margin-top: 0.75rem;
		margin-bottom: 0.75rem;
	}

	/* ── Lists ── */
	:global(.editor-container .cm-content ul),
	:global(.editor-container .ProseMirror ul) {
		list-style-type: disc;
		padding-left: 1.5rem;
	}

	:global(.editor-container .cm-content ol),
	:global(.editor-container .ProseMirror ol) {
		list-style-type: decimal;
		padding-left: 1.5rem;
	}

	:global(.editor-container .cm-content li),
	:global(.editor-container .ProseMirror li) {
		margin-top: 0.25rem;
		margin-bottom: 0.25rem;
	}

	/* ── Code blocks ── */
	:global(.editor-container .cm-content pre),
	:global(.editor-container .ProseMirror pre) {
		background-color: #1f2937;
		color: #e5e7eb;
		border-radius: 0.375rem;
		padding: 0.75rem 1rem;
		overflow-x: auto;
		margin-top: 0.75rem;
		margin-bottom: 0.75rem;
		white-space: pre-wrap;
	}

	:global(.editor-container .cm-content pre code),
	:global(.editor-container .ProseMirror pre code) {
		background-color: transparent;
		padding: 0;
		border-radius: 0;
		color: inherit;
	}

	/* ── Horizontal rule ── */
	:global(.editor-container .cm-content hr),
	:global(.editor-container .ProseMirror hr) {
		border: none;
		border-top: 1px solid #d1d5db;
		margin: 1.5rem 0;
	}

	/* ── Strong / emphasis ── */
	:global(.editor-container .cm-content strong),
	:global(.editor-container .ProseMirror strong) {
		font-weight: 700;
	}

	:global(.editor-container .cm-content em),
	:global(.editor-container .ProseMirror em) {
		font-style: italic;
	}
</style>
