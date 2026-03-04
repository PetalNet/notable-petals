import type { Peer, Message } from 'crossws';
import {
	CrdtType,
	MessageType,
	encode,
	decode,
	bytesToHex,
	type ProtocolMessage,
	type JoinRequest,
	type DocUpdate,
	type DocUpdateFragmentHeader,
	type DocUpdateFragment,
	type Leave,
	type HexString
} from 'loro-protocol';
import { LoroServerAdaptor } from 'loro-adaptors/loro';
import { loadDocument, saveDocument } from './persistence';
import { db } from '$lib/server/db';
import { note, noteShare, user as userTable } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

interface ClientInfo {
	userId: string;
	userName: string;
	permission: 'read' | 'write';
}

interface Room {
	id: string;
	documentData: Uint8Array;
	clients: Map<Peer, ClientInfo>;
	/** The ownerId of the note — used for encryption salt on shared notes */
	ownerId: string | null;
	dirty: boolean;
}

interface FragmentBuffer {
	batchId: HexString;
	roomId: string;
	crdt: typeof CrdtType.Loro;
	expectedCount: number;
	totalSize: number;
	fragments: Map<number, Uint8Array>;
}

const rooms = new Map<string, Room>();
const peerRooms = new Map<Peer, Set<string>>();
const fragmentBuffers = new Map<string, FragmentBuffer>();
const adaptor = new LoroServerAdaptor();

const SAVE_INTERVAL_MS = 30_000;
let saveTimer: ReturnType<typeof setInterval> | null = null;

function getRoomKey(roomId: string): string {
	return `${CrdtType.Loro}:${roomId}`;
}

function parseNoteId(roomId: string): string {
	return roomId.startsWith('note:') ? roomId.slice(5) : roomId;
}

/**
 * Deterministic color from userId hash.
 */
function userColor(userId: string): string {
	let hash = 0;
	for (let i = 0; i < userId.length; i++) {
		hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0;
	}
	const hue = ((hash % 360) + 360) % 360;
	return `hsl(${hue}, 70%, 50%)`;
}

async function getOrCreateRoom(roomId: string, userId: string, ownerId?: string): Promise<Room> {
	const key = getRoomKey(roomId);
	let room = rooms.get(key);
	if (room) return room;

	const noteId = parseNoteId(roomId);
	const stored = await loadDocument(noteId, userId, ownerId);
	const documentData = stored ?? adaptor.createEmpty();

	room = {
		id: roomId,
		documentData,
		clients: new Map(),
		ownerId: ownerId ?? null,
		dirty: false
	};
	rooms.set(key, room);
	return room;
}

function broadcastToRoom(room: Room, message: ProtocolMessage, exclude?: Peer): void {
	const data = encode(message);
	for (const [peer] of room.clients) {
		if (peer !== exclude) {
			peer.send(data);
		}
	}
}

/**
 * Broadcast presence list to all clients in a room.
 */
function broadcastPresence(room: Room): void {
	const users: Array<{ id: string; name: string; color: string }> = [];
	const seen = new Set<string>();
	for (const [, info] of room.clients) {
		if (!seen.has(info.userId)) {
			seen.add(info.userId);
			users.push({
				id: info.userId,
				name: info.userName,
				color: userColor(info.userId)
			});
		}
	}

	const message = JSON.stringify({ type: 'presence', users });
	for (const [peer] of room.clients) {
		peer.send(message);
	}
}

function newBatchId(): HexString {
	const bytes = new Uint8Array(8);
	crypto.getRandomValues(bytes);
	return bytesToHex(bytes);
}

function sendMessage(peer: Peer, message: ProtocolMessage): void {
	peer.send(encode(message));
}

async function handleJoinRequest(peer: Peer, msg: JoinRequest): Promise<void> {
	// Extract userId from the auth payload (UTF-8 encoded userId)
	const userId = new TextDecoder().decode(msg.auth);
	if (!userId) {
		sendMessage(peer, {
			type: MessageType.JoinError,
			crdt: msg.crdt,
			roomId: msg.roomId,
			code: 2, // AuthFailed
			message: 'Missing authentication'
		});
		return;
	}

	const noteId = parseNoteId(msg.roomId);

	// Check if the user owns this note
	const [ownedNote] = await db
		.select({ userId: note.userId })
		.from(note)
		.where(eq(note.id, noteId));

	if (!ownedNote) {
		sendMessage(peer, {
			type: MessageType.JoinError,
			crdt: msg.crdt,
			roomId: msg.roomId,
			code: 2,
			message: 'Note not found'
		});
		return;
	}

	let permission: 'read' | 'write' = 'write';
	let ownerId: string | undefined;

	if (ownedNote.userId !== userId) {
		// Not the owner — check noteShare table
		const [share] = await db
			.select({ permission: noteShare.permission, ownerId: noteShare.ownerId })
			.from(noteShare)
			.where(and(eq(noteShare.noteId, noteId), eq(noteShare.sharedWith, userId)));

		if (!share) {
			sendMessage(peer, {
				type: MessageType.JoinError,
				crdt: msg.crdt,
				roomId: msg.roomId,
				code: 2,
				message: 'Access denied'
			});
			return;
		}

		permission = share.permission === 'edit' ? 'write' : 'read';
		ownerId = share.ownerId;
	}

	// Look up user name for presence
	const [userRecord] = await db
		.select({ name: userTable.name })
		.from(userTable)
		.where(eq(userTable.id, userId));
	const userName = userRecord?.name ?? 'Unknown';

	const room = await getOrCreateRoom(msg.roomId, userId, ownerId);

	const { response, updates } = adaptor.handleJoinRequest(room.documentData, msg.version);

	// Override with actual room/crdt fields
	response.crdt = msg.crdt;
	response.roomId = msg.roomId;
	response.permission = permission;

	room.clients.set(peer, { userId, userName, permission });

	// Track which rooms this peer is in
	let peerSet = peerRooms.get(peer);
	if (!peerSet) {
		peerSet = new Set();
		peerRooms.set(peer, peerSet);
	}
	peerSet.add(getRoomKey(msg.roomId));

	sendMessage(peer, response);

	// Send server-side updates the client is missing
	if (updates && updates.length > 0) {
		sendMessage(peer, {
			type: MessageType.DocUpdate,
			crdt: msg.crdt,
			roomId: msg.roomId,
			updates,
			batchId: newBatchId()
		});
	}

	// Broadcast updated presence to all room members
	broadcastPresence(room);
}

function handleDocUpdate(peer: Peer, msg: DocUpdate): void {
	const key = getRoomKey(msg.roomId);
	const room = rooms.get(key);
	if (!room) return;

	const clientInfo = room.clients.get(peer);
	if (!clientInfo || clientInfo.permission !== 'write') {
		sendMessage(peer, {
			type: MessageType.Ack,
			crdt: msg.crdt,
			roomId: msg.roomId,
			refId: msg.batchId,
			status: 3 // PermissionDenied
		});
		return;
	}

	// Apply updates to server document
	room.documentData = adaptor.applyUpdates(room.documentData, msg.updates);
	room.dirty = true;

	// Ack the update
	sendMessage(peer, {
		type: MessageType.Ack,
		crdt: msg.crdt,
		roomId: msg.roomId,
		refId: msg.batchId,
		status: 0 // Ok
	});

	// Broadcast to other clients
	broadcastToRoom(
		room,
		{
			type: MessageType.DocUpdate,
			crdt: msg.crdt,
			roomId: msg.roomId,
			updates: msg.updates,
			batchId: newBatchId()
		},
		peer
	);
}

function handleFragmentHeader(_peer: Peer, msg: DocUpdateFragmentHeader): void {
	const bufferKey = `${msg.crdt}:${msg.roomId}:${msg.batchId}`;
	fragmentBuffers.set(bufferKey, {
		batchId: msg.batchId,
		roomId: msg.roomId,
		crdt: CrdtType.Loro,
		expectedCount: msg.fragmentCount,
		totalSize: msg.totalSizeBytes,
		fragments: new Map()
	});
}

function handleFragment(peer: Peer, msg: DocUpdateFragment): void {
	const bufferKey = `${msg.crdt}:${msg.roomId}:${msg.batchId}`;
	const buffer = fragmentBuffers.get(bufferKey);
	if (!buffer) return;

	buffer.fragments.set(msg.index, msg.fragment);

	if (buffer.fragments.size === buffer.expectedCount) {
		// Reassemble
		const assembled = new Uint8Array(buffer.totalSize);
		let offset = 0;
		for (let i = 0; i < buffer.expectedCount; i++) {
			const frag = buffer.fragments.get(i);
			if (!frag) return;
			assembled.set(frag, offset);
			offset += frag.length;
		}

		fragmentBuffers.delete(bufferKey);

		// Process as a normal DocUpdate
		handleDocUpdate(peer, {
			type: MessageType.DocUpdate,
			crdt: msg.crdt,
			roomId: msg.roomId,
			updates: [assembled],
			batchId: buffer.batchId
		});
	}
}

function handleLeave(peer: Peer, msg: Leave): void {
	const key = getRoomKey(msg.roomId);
	const room = rooms.get(key);
	if (!room) return;

	room.clients.delete(peer);
	const peerSet = peerRooms.get(peer);
	peerSet?.delete(key);

	// Broadcast updated presence
	if (room.clients.size > 0) {
		broadcastPresence(room);
	}

	// Clean up empty rooms after saving
	if (room.clients.size === 0 && room.dirty) {
		saveRoomDocument(room).then(() => {
			if (room.clients.size === 0) {
				rooms.delete(key);
			}
		});
	}
}

function handleDisconnect(peer: Peer): void {
	const peerSet = peerRooms.get(peer);
	if (!peerSet) return;

	for (const key of peerSet) {
		const room = rooms.get(key);
		if (!room) continue;

		room.clients.delete(peer);

		// Broadcast updated presence
		if (room.clients.size > 0) {
			broadcastPresence(room);
		}

		if (room.clients.size === 0 && room.dirty) {
			saveRoomDocument(room).then(() => {
				if (room.clients.size === 0) {
					rooms.delete(key);
				}
			});
		}
	}

	peerRooms.delete(peer);
}

async function saveRoomDocument(room: Room): Promise<void> {
	if (!room.dirty) return;

	// Find a userId from any client that was in the room
	let userId: string | undefined;
	for (const [, info] of room.clients) {
		userId = info.userId;
		break;
	}

	if (!userId) {
		room.dirty = false;
		return;
	}

	// For shared notes, save with the owner's userId for encryption
	const saveUserId = room.ownerId ?? userId;
	const noteId = parseNoteId(room.id);
	await saveDocument(noteId, saveUserId, room.documentData);
	room.dirty = false;
}

async function saveAllDirtyDocuments(): Promise<void> {
	const promises: Promise<void>[] = [];
	for (const room of rooms.values()) {
		if (room.dirty) {
			promises.push(saveRoomDocument(room));
		}
	}
	await Promise.allSettled(promises);
}

function startSaveTimer(): void {
	if (saveTimer) return;
	saveTimer = setInterval(() => {
		saveAllDirtyDocuments();
	}, SAVE_INTERVAL_MS);
}

function stopSaveTimer(): void {
	if (saveTimer) {
		clearInterval(saveTimer);
		saveTimer = null;
	}
}

// Exported handlers for use in hooks.ws.ts

export function onOpen(_peer: Peer): void {
	startSaveTimer();
}

export function onMessage(peer: Peer, message: Message): void {
	let data: Uint8Array;
	if (message instanceof ArrayBuffer) {
		data = new Uint8Array(message);
	} else if (ArrayBuffer.isView(message)) {
		data = new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
	} else {
		// Text message — not part of Loro Protocol (could be presence ping etc.)
		return;
	}

	let msg: ProtocolMessage;
	try {
		msg = decode(data);
	} catch {
		return;
	}

	// Only handle Loro CRDT type
	if (msg.crdt !== CrdtType.Loro) return;

	switch (msg.type) {
		case MessageType.JoinRequest:
			handleJoinRequest(peer, msg);
			break;
		case MessageType.DocUpdate:
			handleDocUpdate(peer, msg);
			break;
		case MessageType.DocUpdateFragmentHeader:
			handleFragmentHeader(peer, msg);
			break;
		case MessageType.DocUpdateFragment:
			handleFragment(peer, msg);
			break;
		case MessageType.Leave:
			handleLeave(peer, msg);
			break;
	}
}

export function onClose(peer: Peer): void {
	handleDisconnect(peer);
}

export function onError(peer: Peer, _error: Error): void {
	handleDisconnect(peer);
}

export async function shutdown(): Promise<void> {
	stopSaveTimer();
	await saveAllDirtyDocuments();
}
