import type { WebSocketHooks } from '../adapter/ws-hooks';
import { onOpen, onMessage, onClose, onError } from '$lib/server/sync/sync-server';

export default {
	open(peer) {
		onOpen(peer);
	},
	message(peer, message) {
		onMessage(peer, message);
	},
	close(peer) {
		onClose(peer);
	},
	error(peer, error) {
		onError(peer, error);
	}
} satisfies WebSocketHooks;
