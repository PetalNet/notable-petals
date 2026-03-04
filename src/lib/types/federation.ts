export type PeerStatus = 'pending' | 'active' | 'rejected' | 'inactive';
export type SharePermission = 'read' | 'write';

export interface FederationPeer {
	id: string;
	name: string;
	baseUrl: string;
	publicKey: string | null;
	status: PeerStatus;
	lastSyncAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

export interface FederationShare {
	id: string;
	noteId: string;
	peerId: string;
	permission: SharePermission;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface FederationHandshake {
	name: string;
	baseUrl: string;
	publicKey: string;
}

export interface FederationMessage {
	type: 'handshake' | 'share_offer' | 'share_accept' | 'share_revoke' | 'sync';
	payload: unknown;
	signature: string;
	timestamp: number;
}
