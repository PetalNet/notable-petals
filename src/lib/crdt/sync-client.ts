import { LoroWebsocketClient } from 'loro-websocket/client';
import type { ClientStatusValue, LoroWebsocketClientRoom } from 'loro-websocket/client';
import { LoroAdaptor } from 'loro-adaptors/loro';
import type { LoroDoc } from 'loro-crdt';
import { getPendingUpdates, clearPendingUpdates } from './store';
import { handlePresenceMessage, clearPresence } from '$lib/editor/presence.svelte';

export class SyncClient {
	private client: LoroWebsocketClient;
	private rooms = new Map<string, LoroWebsocketClientRoom>();
	private textMessageHandler: ((event: MessageEvent) => void) | null = null;

	constructor(wsUrl: string) {
		this.client = new LoroWebsocketClient({ url: wsUrl });

		this.client.onStatusChange((status) => {
			if (status === 'connected') {
				this.flushPendingUpdates();
				this.attachTextMessageListener();
			} else if (status === 'disconnected') {
				clearPresence();
			}
		});

		// Attach listener if already connected
		this.attachTextMessageListener();
	}

	private attachTextMessageListener(): void {
		// Remove previous listener if any
		this.detachTextMessageListener();

		try {
			const ws = this.client.socket;
			if (!ws) return;

			this.textMessageHandler = (event: MessageEvent) => {
				if (typeof event.data === 'string') {
					handlePresenceMessage(event.data);
				}
			};
			ws.addEventListener('message', this.textMessageHandler);
		} catch {
			// Socket may not be available yet
		}
	}

	private detachTextMessageListener(): void {
		if (this.textMessageHandler) {
			try {
				const ws = this.client.socket;
				if (ws) {
					ws.removeEventListener('message', this.textMessageHandler);
				}
			} catch {
				// Socket may already be closed
			}
			this.textMessageHandler = null;
		}
	}

	getStatus(): ClientStatusValue {
		return this.client.getStatus();
	}

	onStatusChange(cb: (s: ClientStatusValue) => void): () => void {
		return this.client.onStatusChange(cb);
	}

	async joinNote(noteId: string, doc: LoroDoc): Promise<void> {
		const adaptor = new LoroAdaptor(doc);

		const room = await this.client.join({
			roomId: `note:${noteId}`,
			crdtAdaptor: adaptor
		});

		this.rooms.set(noteId, room);
	}

	async leaveNote(noteId: string): Promise<void> {
		const room = this.rooms.get(noteId);
		if (room) {
			await room.leave();
			this.rooms.delete(noteId);
			clearPresence();
		}
	}

	private async flushPendingUpdates(): Promise<void> {
		const pending = await getPendingUpdates();
		if (pending.length > 0) {
			// Pending updates are automatically synced when the LoroDoc
			// is connected via the adaptor — the adaptor sends local state
			// on join. Clear the queue so they aren't re-sent.
			await clearPendingUpdates();
		}
	}

	destroy(): void {
		this.detachTextMessageListener();
		clearPresence();
		this.client.destroy();
	}
}
