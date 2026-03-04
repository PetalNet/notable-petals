export type ConnectionState = 'connecting' | 'connected' | 'syncing' | 'offline' | 'error';

export interface SyncState {
	connection: ConnectionState;
	pendingUpdates: number;
	lastSyncAt: Date | null;
}

export interface SyncRoom {
	noteId: string;
	clientCount: number;
	lastActivity: Date;
}
