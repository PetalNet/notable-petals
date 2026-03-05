import { EditorView } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { markdown } from '@codemirror/lang-markdown';
import { prosemarkBasicSetup, prosemarkBaseThemeSetup } from '@prosemark/core';
import { LoroSyncPlugin } from 'loro-codemirror';
import type { LoroDoc } from 'loro-crdt';
import { toolbarActions } from '../shared/toolbar';

export interface SourceModeInstance {
	destroy(): void;
	getContent(): string;
	setContent(content: string): void;
	focus(): void;
	executeCommand(actionId: string): void;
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
		},

		executeCommand(actionId: string) {
			const action = toolbarActions.find((a) => a.id === actionId);
			if (!action) return;

			const { state } = view;
			const { from, to } = state.selection.main;

			if (action.markdownPrefix && action.markdownSuffix) {
				// Inline wrap: wrap selection with prefix/suffix
				const selected = state.sliceDoc(from, to);
				const replacement = action.markdownPrefix + (selected || action.label) + action.markdownSuffix;
				view.dispatch({
					changes: { from, to, insert: replacement },
					selection: {
						anchor: from + action.markdownPrefix.length,
						head: from + replacement.length - action.markdownSuffix.length
					}
				});
			} else if (action.blockPrefix) {
				// Block prefix: add prefix at the start of the current line
				const line = state.doc.lineAt(from);
				const lineText = line.text;
				// Toggle: if line already starts with this prefix, remove it
				if (lineText.startsWith(action.blockPrefix)) {
					view.dispatch({
						changes: { from: line.from, to: line.from + action.blockPrefix.length, insert: '' }
					});
				} else {
					// Remove any existing heading/list prefix before adding new one
					const existingPrefix = lineText.match(/^(#{1,6}\s|[-*+]\s|\d+\.\s|>\s)/);
					const removeLen = existingPrefix ? existingPrefix[0].length : 0;
					view.dispatch({
						changes: { from: line.from, to: line.from + removeLen, insert: action.blockPrefix }
					});
				}
			}

			view.focus();
		}
	};
}
