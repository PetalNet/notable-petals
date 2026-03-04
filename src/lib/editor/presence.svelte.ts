/**
 * Reactive presence state for collaborative editing.
 * Listens for "presence" text messages on the WebSocket and
 * exposes a $state array of active users in the current note.
 */

export interface PresenceUser {
	id: string;
	name: string;
	color: string;
}

interface PresenceMessage {
	type: 'presence';
	users: PresenceUser[];
}

let users = $state<PresenceUser[]>([]);

/**
 * Handle an incoming WebSocket text message.
 * Returns true if it was a presence message, false otherwise.
 */
export function handlePresenceMessage(data: string): boolean {
	try {
		const parsed = JSON.parse(data);
		if (parsed && parsed.type === 'presence' && Array.isArray(parsed.users)) {
			const msg = parsed as PresenceMessage;
			users = msg.users;
			return true;
		}
	} catch {
		// Not JSON or not a presence message
	}
	return false;
}

/**
 * Get the current list of present users.
 */
export function getPresenceUsers(): PresenceUser[] {
	return users;
}

/**
 * Clear the presence state (e.g. when leaving a room).
 */
export function clearPresence(): void {
	users = [];
}
