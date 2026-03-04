export type EditorMode = 'source' | 'wysiwyg';

export interface NoteDocument {
	getText(): string;
	setText?(text: string): void;
}

export interface FileTypeEditor {
	mount(container: HTMLElement, doc: NoteDocument): Promise<void>;
	destroy(): void;
	getContent(): string;
	setContent(content: string): void;
	focus(): void;
}

export interface TextEditor extends FileTypeEditor {
	mode: EditorMode;
	setMode(mode: EditorMode): void;
}

export interface EditorState {
	mode: EditorMode;
	isDirty: boolean;
	wordCount: number;
	cursorPosition: { line: number; column: number };
	scrollPosition: number;
}
