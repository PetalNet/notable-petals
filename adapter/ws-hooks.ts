import type { Peer, Message } from 'crossws';

export interface WebSocketHooks {
	upgrade?(request: Request): Response | void;
	open?(peer: Peer): void;
	message?(peer: Peer, message: Message): void;
	close?(peer: Peer, details: { code?: number; reason?: string }): void;
	error?(peer: Peer, error: Error): void;
}
