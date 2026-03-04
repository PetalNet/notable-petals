import { LoroDoc, type LoroText, type LoroMap, type VersionVector, type Subscription } from 'loro-crdt';

export class NoteDocument {
	readonly doc: LoroDoc;

	constructor(snapshot?: Uint8Array) {
		this.doc = snapshot ? LoroDoc.fromSnapshot(snapshot) : new LoroDoc();
	}

	/** Get the LoroText container for note content */
	get content(): LoroText {
		return this.doc.getText('content');
	}

	/** Get the LoroMap container for metadata */
	get metadata(): LoroMap {
		return this.doc.getMap('metadata');
	}

	/** Get current text content */
	getText(): string {
		return this.content.toString();
	}

	/** Set a metadata field */
	setMetadata(key: string, value: string | number | boolean): void {
		this.metadata.set(key, value);
	}

	/** Get a metadata field */
	getMetadata(key: string): unknown {
		return this.metadata.get(key);
	}

	/** Commit pending changes */
	commit(): void {
		this.doc.commit();
	}

	/** Export full snapshot */
	exportSnapshot(): Uint8Array {
		return this.doc.export({ mode: 'snapshot' });
	}

	/** Export updates since a given version vector */
	exportUpdate(from?: VersionVector): Uint8Array {
		return this.doc.export({ mode: 'update', from });
	}

	/** Import an update or snapshot */
	importUpdate(data: Uint8Array): void {
		this.doc.import(data);
	}

	/** Get current version vector */
	getVersion(): VersionVector {
		return this.doc.version();
	}

	/** Get current version vector encoded as bytes */
	getVersionBytes(): Uint8Array {
		return this.doc.version().encode();
	}

	/** Subscribe to all changes */
	subscribe(callback: () => void): Subscription {
		return this.doc.subscribe(() => {
			callback();
		});
	}

	/** Free the underlying WASM resources */
	destroy(): void {
		this.doc.free();
	}
}
