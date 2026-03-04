import { EditorView } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { markdown } from '@codemirror/lang-markdown';
import { prosemarkBasicSetup, prosemarkBaseThemeSetup } from '@prosemark/core';
import { LoroSyncPlugin } from 'loro-codemirror';
import type { LoroDoc } from 'loro-crdt';

export interface SourceModeInstance {
	destroy(): void;
	getContent(): string;
	setContent(content: string): void;
	focus(): void;
}

export async function createSourceMode(
	container: HTMLElement,
	doc: LoroDoc,
	initialContent?: string
): Promise<SourceModeInstance> {
	// If there's initial content and the doc is empty, set it
	const text = doc.getText('content');
	if (initialContent && text.length === 0) {
		text.insert(0, initialContent);
		doc.commit();
	}

	const view = new EditorView({
		state: EditorState.create({
			doc: text.toString(),
			extensions: [
				// Markdown language (lezer parser — required for ProseMark syntax tree)
				markdown(),
				// ProseMark live inline preview + keybindings + history + fold etc.
				prosemarkBasicSetup(),
				prosemarkBaseThemeSetup(),
				// Loro CRDT sync
				LoroSyncPlugin(doc),
				// Minimal theme overrides
				EditorView.theme({
					'&': { height: '100%' },
					'.cm-scroller': { overflow: 'auto' },
					'&.cm-focused': { outline: 'none' }
				})
			]
		}),
		parent: container
	});

	return {
		destroy() {
			view.destroy();
		},

		getContent(): string {
			return view.state.doc.toString();
		},

		setContent(content: string) {
			view.dispatch({
				changes: {
					from: 0,
					to: view.state.doc.length,
					insert: content
				}
			});
		},

		focus() {
			view.focus();
		}
	};
}
