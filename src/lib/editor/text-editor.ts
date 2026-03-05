import type { LoroDoc } from 'loro-crdt';
import type { TextEditor, EditorMode, NoteDocumentRef, EditorSnapshot } from './types';

export function createTextEditor(docRef: NoteDocumentRef): TextEditor {
	let currentMode: EditorMode = 'source';
	let container: HTMLElement | null = null;
	let activeMode: { destroy(): void; getContent(): string; setContent(s: string): void; focus(): void; executeCommand(actionId: string): void } | null = null;

	async function mountMode(el: HTMLElement, mode: EditorMode, initialContent?: string): Promise<void> {
		if (mode === 'source') {
			const { createSourceMode } = await import('./modes/source');
			activeMode = await createSourceMode(el, docRef.doc, initialContent);
		} else {
			const { createWysiwygMode } = await import('./modes/wysiwyg');
			activeMode = await createWysiwygMode(el, docRef.doc, initialContent);
		}
	}

	const editor: TextEditor = {
		get mode() {
			return currentMode;
		},

		async setMode(newMode: EditorMode) {
			if (newMode === currentMode || !container) return;

			const snapshot = captureSnapshot();

			// Flush content to Loro so the next mode picks it up.
			// Source mode syncs via LoroSyncPlugin automatically, but
			// WYSIWYG mode doesn't — so we write its content back here.
			if (snapshot?.content !== undefined) {
				const text = docRef.doc.getText('content');
				const current = text.toString();
				if (current !== snapshot.content) {
					text.delete(0, text.length);
					text.insert(0, snapshot.content);
					docRef.doc.commit();
				}
			}

			activeMode?.destroy();
			activeMode = null;

			// Clear container
			container.innerHTML = '';

			currentMode = newMode;
			// No initialContent needed — Loro is already up to date
			await mountMode(container, newMode);

			if (activeMode && snapshot) {
				// Restore scroll position
				container.scrollTop = snapshot.scrollTop;
			}

			editor.onModeChange?.(newMode);
		},

		async mount(el: HTMLElement) {
			container = el;
			await mountMode(el, currentMode);
		},

		destroy() {
			// Flush WYSIWYG content to Loro before teardown
			if (activeMode && currentMode === 'wysiwyg') {
				const content = activeMode.getContent();
				const text = docRef.doc.getText('content');
				if (text.toString() !== content) {
					text.delete(0, text.length);
					text.insert(0, content);
					docRef.doc.commit();
				}
			}
			activeMode?.destroy();
			activeMode = null;
			container = null;
		},

		getContent(): string {
			return activeMode?.getContent() ?? '';
		},

		setContent(content: string) {
			activeMode?.setContent(content);
		},

		focus() {
			activeMode?.focus();
		},

		executeCommand(actionId: string) {
			activeMode?.executeCommand(actionId);
		},

		onModeChange: undefined
	};

	function captureSnapshot(): EditorSnapshot | null {
		if (!activeMode || !container) return null;
		return {
			content: activeMode.getContent(),
			cursorPosition: { line: 0, column: 0 },
			scrollTop: container.scrollTop
		};
	}

	return editor;
}
