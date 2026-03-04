import type { LoroDoc } from 'loro-crdt';

export interface WysiwygModeInstance {
	destroy(): void;
	getContent(): string;
	setContent(content: string): void;
	focus(): void;
}

/**
 * Pre-process markdown for WYSIWYG:
 * - Single \n between non-empty lines → \\\n (markdown hard break)
 * - 3+ consecutive \n → <br /> markers for empty paragraph preservation
 *
 * No remark plugins needed — uses CommonMark's native hard break syntax.
 */
function toWysiwyg(md: string): string {
	// Process line-by-line to handle both single newlines and blank lines
	const lines = md.split('\n');
	const out: string[] = [];

	for (let i = 0; i < lines.length; i++) {
		out.push(lines[i]);
		if (i >= lines.length - 1) continue;

		const curr = lines[i];
		const next = lines[i + 1];

		if (curr === '' && next === '') {
			// Blank line — count the full run of blank lines
			// and insert <br /> markers for extras beyond the standard \n\n
			let end = i + 1;
			while (end < lines.length && lines[end] === '') end++;
			const blankCount = end - i; // number of consecutive empty lines starting at i
			// Each blank line in source → one empty paragraph in WYSIWYG
			for (let j = 0; j < blankCount; j++) {
				out.push('<br />');
				out.push('');
			}
			i = end - 1; // skip past the blank run (loop will i++)
		} else if (curr !== '' && next !== '') {
			// Single newline between non-empty lines → hard break
			out[out.length - 1] = curr + '\\';
		}
		// else: transition between content and blank line — leave as-is (\n\n)
	}

	return out.join('\n');
}

/**
 * Post-process serialized markdown from WYSIWYG:
 * - Hard breaks (\\\n) → single \n
 * - <br /> markers → blank lines
 */
function fromWysiwyg(md: string): string {
	// First: hard breaks → single newlines
	let result = md.replace(/\\\n/g, '\n');
	// Also handle two-space hard breaks
	result = result.replace(/ {2}\n/g, '\n');
	// Second: <br /> markers → blank lines
	result = result.replace(/(\n\n<br \/>)+\n\n/g, (match) => {
		const count = (match.match(/<br \/>/g) || []).length;
		return '\n' + '\n'.repeat(count);
	});
	return result;
}

export async function createWysiwygMode(
	container: HTMLElement,
	doc: LoroDoc,
	initialContent?: string
): Promise<WysiwygModeInstance> {
	const { Editor, rootCtx, defaultValueCtx, editorViewCtx, editorViewOptionsCtx } = await import(
		'@milkdown/kit/core'
	);
	const { serializerCtx, parserCtx } = await import('@milkdown/kit/core');
	const { commonmark } = await import('@milkdown/preset-commonmark');

	// Read content from Loro (or use initialContent for a brand-new doc)
	const text = doc.getText('content');
	if (initialContent && text.length === 0) {
		text.insert(0, initialContent);
		doc.commit();
	}

	const rawContent = text.toString() || initialContent || '';
	const editorContent = toWysiwyg(rawContent);

	// Debounced live sync: WYSIWYG → Loro
	let syncTimeout: ReturnType<typeof setTimeout> | null = null;
	const SYNC_DELAY = 300;

	function flushToLoro() {
		try {
			const content = fromWysiwyg(serialize());
			const current = text.toString();
			if (current !== content) {
				text.delete(0, text.length);
				text.insert(0, content);
				doc.commit();
			}
		} catch {
			// Editor may be mid-teardown
		}
	}

	function scheduleSyncToLoro() {
		if (syncTimeout) clearTimeout(syncTimeout);
		syncTimeout = setTimeout(flushToLoro, SYNC_DELAY);
	}

	const editorInstance = await Editor.make()
		.config((ctx) => {
			ctx.set(rootCtx, container);
			ctx.set(defaultValueCtx, editorContent);
			// Hook into ProseMirror's transaction dispatch for live sync
			ctx.update(editorViewOptionsCtx, (prev) => ({
				...prev,
				dispatchTransaction(this: { state: { apply(tr: unknown): unknown }; updateState(s: unknown): void }, tr: { docChanged: boolean }) {
					const newState = this.state.apply(tr);
					this.updateState(newState);
					if (tr.docChanged) {
						scheduleSyncToLoro();
					}
				}
			}));
		})
		.use(commonmark)
		.create();

	/** Serialize current ProseMirror doc → markdown */
	function serialize(): string {
		let md = '';
		editorInstance.action((ctx) => {
			const serializer = ctx.get(serializerCtx);
			const view = ctx.get(editorViewCtx);
			md = serializer(view.state.doc);
		});
		return md;
	}

	return {
		destroy() {
			if (syncTimeout) clearTimeout(syncTimeout);
			flushToLoro();
			editorInstance.destroy();
		},

		getContent(): string {
			try {
				return fromWysiwyg(serialize());
			} catch {
				return text.toString();
			}
		},

		setContent(content: string) {
			const processed = toWysiwyg(content);
			editorInstance.action((ctx) => {
				const parser = ctx.get(parserCtx);
				const view = ctx.get(editorViewCtx);
				const newDoc = parser(processed);
				if (newDoc) {
					const { state } = view;
					const tr = state.tr.replaceWith(0, state.doc.content.size, newDoc.content);
					view.dispatch(tr);
				}
			});
		},

		focus() {
			editorInstance.action((ctx) => {
				const view = ctx.get(editorViewCtx);
				view.focus();
			});
		}
	};
}
