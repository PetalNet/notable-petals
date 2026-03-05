import type { LoroDoc } from 'loro-crdt';

export type EditorMode = 'source' | 'wysiwyg';

export interface NoteDocumentRef {
	readonly doc: LoroDoc;
}

/**
 * The contract every file-type editor must implement.
 * Each file type (markdown, chart, kanban, etc.) gets its own editor.
 */
export interface FileTypeEditor {
	mount(container: HTMLElement): Promise<void>;
	destroy(): void;
	getContent(): string;
	setContent(content: string): void;
	focus(): void;
}

/**
 * Markdown text editor supports two rendering modes.
 * Source mode uses CodeMirror + ProseMark.
 * WYSIWYG mode uses Milkdown (ProseMirror).
 * Both bind to the same Loro document via their respective bindings.
 */
export interface TextEditor extends FileTypeEditor {
	readonly mode: EditorMode;
	setMode(mode: EditorMode): void;
	executeCommand(actionId: string): void;
	onModeChange?: (mode: EditorMode) => void;
}

export interface CursorPosition {
	line: number;
	column: number;
}

export interface EditorSnapshot {
	content: string;
	cursorPosition: CursorPosition;
	scrollTop: number;
}

/**
 * Static mapping of file types to editor factories.
 * Extend for future file types without runtime plugin registration.
 */
export type EditorFactory = (doc: NoteDocumentRef) => TextEditor;

export const EDITOR_MAP: Record<string, EditorFactory> = {
	'text/markdown': (doc) => createTextEditor(doc)
};

// Forward declaration — implemented in text-editor.ts
import { createTextEditor } from './text-editor';
