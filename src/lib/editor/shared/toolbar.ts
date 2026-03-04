export interface ToolbarAction {
	id: string;
	label: string;
	icon: string;
	shortcut?: string;
	markdownPrefix?: string;
	markdownSuffix?: string;
	blockPrefix?: string;
}

export const toolbarActions: ToolbarAction[] = [
	{
		id: 'bold',
		label: 'Bold',
		icon: 'B',
		shortcut: 'Mod-b',
		markdownPrefix: '**',
		markdownSuffix: '**'
	},
	{
		id: 'italic',
		label: 'Italic',
		icon: 'I',
		shortcut: 'Mod-i',
		markdownPrefix: '*',
		markdownSuffix: '*'
	},
	{
		id: 'strikethrough',
		label: 'Strikethrough',
		icon: 'S',
		markdownPrefix: '~~',
		markdownSuffix: '~~'
	},
	{
		id: 'code',
		label: 'Inline Code',
		icon: '<>',
		shortcut: 'Mod-e',
		markdownPrefix: '`',
		markdownSuffix: '`'
	},
	{
		id: 'h1',
		label: 'Heading 1',
		icon: 'H1',
		blockPrefix: '# '
	},
	{
		id: 'h2',
		label: 'Heading 2',
		icon: 'H2',
		blockPrefix: '## '
	},
	{
		id: 'h3',
		label: 'Heading 3',
		icon: 'H3',
		blockPrefix: '### '
	},
	{
		id: 'bullet-list',
		label: 'Bullet List',
		icon: 'UL',
		blockPrefix: '- '
	},
	{
		id: 'ordered-list',
		label: 'Ordered List',
		icon: 'OL',
		blockPrefix: '1. '
	},
	{
		id: 'blockquote',
		label: 'Blockquote',
		icon: '>',
		blockPrefix: '> '
	},
	{
		id: 'code-block',
		label: 'Code Block',
		icon: '```',
		markdownPrefix: '```\n',
		markdownSuffix: '\n```'
	}
];
