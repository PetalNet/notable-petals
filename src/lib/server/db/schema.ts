import {
	pgTable,
	uuid,
	text,
	integer,
	boolean,
	timestamp,
	jsonb,
	customType,
	unique
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export * from './auth.schema';
import { user } from './auth.schema';

// Custom bytea type for binary data
const bytea = customType<{ data: Buffer; dpiverInput: Buffer }>({
	dataType() {
		return 'bytea';
	}
});

// ─── Notebooks ──────────────────────────────────────────────────────────────

export const notebook = pgTable('notebook', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: text('user_id').notNull(),
	name: text('name').notNull(),
	parentId: uuid('parent_id'),
	sortOrder: integer('sort_order').notNull().default(0),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const notebookRelations = relations(notebook, ({ one, many }) => ({
	parent: one(notebook, {
		fields: [notebook.parentId],
		references: [notebook.id],
		relationName: 'notebookParent'
	}),
	children: many(notebook, { relationName: 'notebookParent' }),
	notes: many(note)
}));

// ─── Notes ──────────────────────────────────────────────────────────────────

export const note = pgTable('note', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: text('user_id').notNull(),
	notebookId: uuid('notebook_id'),
	title: text('title').notNull().default('Untitled'),
	encryptedContent: bytea('encrypted_content'),
	contentIv: bytea('content_iv'),
	versionVector: jsonb('version_vector'),
	loroChecksum: text('loro_checksum'),
	wordCount: integer('word_count').notNull().default(0),
	isPinned: boolean('is_pinned').notNull().default(false),
	isArchived: boolean('is_archived').notNull().default(false),
	isTrashed: boolean('is_trashed').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const noteRelations = relations(note, ({ one, many }) => ({
	notebook: one(notebook, {
		fields: [note.notebookId],
		references: [notebook.id]
	}),
	versions: many(noteVersion),
	federationShares: many(federationShare),
	noteShares: many(noteShare)
}));

// ─── Note Shares (user-to-user) ────────────────────────────────────────────

export const noteShare = pgTable(
	'note_share',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		noteId: uuid('note_id')
			.notNull()
			.references(() => note.id, { onDelete: 'cascade' }),
		ownerId: text('owner_id').notNull(),
		sharedWith: text('shared_with')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		permission: text('permission', { enum: ['view', 'edit'] })
			.notNull()
			.default('view'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [unique('note_share_unique').on(table.noteId, table.sharedWith)]
);

export const noteShareRelations = relations(noteShare, ({ one }) => ({
	note: one(note, {
		fields: [noteShare.noteId],
		references: [note.id]
	}),
	owner: one(user, {
		fields: [noteShare.ownerId],
		references: [user.id],
		relationName: 'sharedByUser'
	}),
	sharedWithUser: one(user, {
		fields: [noteShare.sharedWith],
		references: [user.id],
		relationName: 'sharedWithUser'
	})
}));

// ─── Note Versions ──────────────────────────────────────────────────────────

export const noteVersion = pgTable('note_version', {
	id: uuid('id').primaryKey().defaultRandom(),
	noteId: uuid('note_id').notNull(),
	encryptedUpdate: bytea('encrypted_update'),
	updateIv: bytea('update_iv'),
	versionVector: jsonb('version_vector'),
	authorId: text('author_id').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const noteVersionRelations = relations(noteVersion, ({ one }) => ({
	note: one(note, {
		fields: [noteVersion.noteId],
		references: [note.id]
	})
}));

// ─── Federation Peers ───────────────────────────────────────────────────────

export const federationPeer = pgTable('federation_peer', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	baseUrl: text('base_url').notNull().unique(),
	publicKey: text('public_key'),
	status: text('status', { enum: ['pending', 'active', 'rejected', 'inactive'] })
		.notNull()
		.default('pending'),
	lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const federationPeerRelations = relations(federationPeer, ({ many }) => ({
	shares: many(federationShare)
}));

// ─── Federation Shares ──────────────────────────────────────────────────────

export const federationShare = pgTable('federation_share', {
	id: uuid('id').primaryKey().defaultRandom(),
	noteId: uuid('note_id').notNull(),
	peerId: uuid('peer_id').notNull(),
	permission: text('permission', { enum: ['read', 'write'] })
		.notNull()
		.default('read'),
	encryptedShareKey: bytea('encrypted_share_key'),
	shareKeyNonce: bytea('share_key_nonce'),
	isActive: boolean('is_active').notNull().default(true),
	lastSyncVersionVector: jsonb('last_sync_version_vector'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const federationShareRelations = relations(federationShare, ({ one }) => ({
	note: one(note, {
		fields: [federationShare.noteId],
		references: [note.id]
	}),
	peer: one(federationPeer, {
		fields: [federationShare.peerId],
		references: [federationPeer.id]
	})
}));

// ─── Encryption Keys ────────────────────────────────────────────────────────

export const encryptionKey = pgTable('encryption_key', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: text('user_id'),
	purpose: text('purpose', { enum: ['federation_identity', 'note_share', 'at_rest'] }).notNull(),
	encryptedKey: bytea('encrypted_key').notNull(),
	keyNonce: bytea('key_nonce'),
	algorithm: text('algorithm').notNull().default('X25519'),
	isActive: boolean('is_active').notNull().default(true),
	rotatedAt: timestamp('rotated_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
