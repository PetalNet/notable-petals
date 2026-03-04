/**
 * Normalize markdown content for consistent handling across editor modes.
 * Prevents phantom diffs when switching between source and WYSIWYG modes.
 */
export function normalizeMarkdown(markdown: string): string {
	let result = markdown;

	// Normalize line endings
	result = result.replace(/\r\n/g, '\n');

	// Normalize heading spacing: ensure single space after #
	result = result.replace(/^(#{1,6})\s+/gm, '$1 ');

	// Normalize list markers: ensure consistent dash usage
	result = result.replace(/^(\s*)\*\s/gm, '$1- ');

	// Normalize blank lines: max two consecutive
	result = result.replace(/\n{3,}/g, '\n\n');

	// Ensure file ends with single newline
	result = result.replace(/\n*$/, '\n');

	return result;
}

/**
 * Count words in markdown text, excluding syntax characters.
 */
export function countWords(markdown: string): number {
	// Remove markdown syntax
	const plainText = markdown
		.replace(/^#{1,6}\s/gm, '')
		.replace(/[*_~`]/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.trim();

	if (!plainText) return 0;

	return plainText.split(/\s+/).filter((w) => w.length > 0).length;
}
