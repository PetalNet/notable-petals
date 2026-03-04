export interface Note {
	id: string;
	userId: string;
	notebookId: string | null;
	title: string;
	wordCount: number;
	isPinned: boolean;
	isArchived: boolean;
	isTrashed: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface NoteMetadata {
	id: string;
	title: string;
	wordCount: number;
	isPinned: boolean;
	isArchived: boolean;
	isTrashed: boolean;
	notebookId: string | null;
	updatedAt: Date;
}

export interface Notebook {
	id: string;
	userId: string;
	name: string;
	parentId: string | null;
	sortOrder: number;
	createdAt: Date;
	updatedAt: Date;
}

export interface NotebookWithChildren extends Notebook {
	children: NotebookWithChildren[];
	noteCount: number;
}
