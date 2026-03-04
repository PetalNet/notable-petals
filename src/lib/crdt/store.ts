const DB_NAME = 'notable-petals';
const DB_VERSION = 1;

interface SnapshotRecord {
	noteId: string;
	snapshot: Uint8Array;
	versionVector: Uint8Array;
	updatedAt: number;
}

interface PendingUpdate {
	id?: number;
	noteId: string;
	update: Uint8Array;
	createdAt: number;
}

function openDB(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, DB_VERSION);

		request.onerror = () => reject(request.error);
		request.onsuccess = () => resolve(request.result);

		request.onupgradeneeded = () => {
			const db = request.result;

			if (!db.objectStoreNames.contains('snapshots')) {
				db.createObjectStore('snapshots', { keyPath: 'noteId' });
			}

			if (!db.objectStoreNames.contains('pending_updates')) {
				const updateStore = db.createObjectStore('pending_updates', {
					autoIncrement: true,
					keyPath: 'id'
				});
				updateStore.createIndex('noteId', 'noteId', { unique: false });
			}

			if (!db.objectStoreNames.contains('metadata')) {
				db.createObjectStore('metadata', { keyPath: 'key' });
			}
		};
	});
}

export async function saveSnapshot(
	noteId: string,
	snapshot: Uint8Array,
	versionVector: Uint8Array
): Promise<void> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('snapshots', 'readwrite');
		const store = tx.objectStore('snapshots');
		const record: SnapshotRecord = {
			noteId,
			snapshot,
			versionVector,
			updatedAt: Date.now()
		};
		const request = store.put(record);
		request.onerror = () => reject(request.error);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error);
		};
	});
}

export async function loadSnapshot(noteId: string): Promise<SnapshotRecord | undefined> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('snapshots', 'readonly');
		const store = tx.objectStore('snapshots');
		const request = store.get(noteId);
		request.onerror = () => {
			db.close();
			reject(request.error);
		};
		request.onsuccess = () => {
			db.close();
			resolve(request.result as SnapshotRecord | undefined);
		};
	});
}

export async function queuePendingUpdate(noteId: string, update: Uint8Array): Promise<void> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('pending_updates', 'readwrite');
		const store = tx.objectStore('pending_updates');
		const record: PendingUpdate = {
			noteId,
			update,
			createdAt: Date.now()
		};
		const request = store.add(record);
		request.onerror = () => reject(request.error);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error);
		};
	});
}

export async function getPendingUpdates(noteId?: string): Promise<PendingUpdate[]> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('pending_updates', 'readonly');
		const store = tx.objectStore('pending_updates');

		let request: IDBRequest;
		if (noteId) {
			const index = store.index('noteId');
			request = index.getAll(noteId);
		} else {
			request = store.getAll();
		}

		request.onerror = () => {
			db.close();
			reject(request.error);
		};
		request.onsuccess = () => {
			db.close();
			resolve(request.result as PendingUpdate[]);
		};
	});
}

export async function clearPendingUpdates(noteId?: string): Promise<void> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('pending_updates', 'readwrite');
		const store = tx.objectStore('pending_updates');

		if (noteId) {
			const index = store.index('noteId');
			const cursorRequest = index.openCursor(noteId);
			cursorRequest.onerror = () => reject(cursorRequest.error);
			cursorRequest.onsuccess = () => {
				const cursor = cursorRequest.result;
				if (cursor) {
					cursor.delete();
					cursor.continue();
				}
			};
		} else {
			const request = store.clear();
			request.onerror = () => reject(request.error);
		}

		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error);
		};
	});
}

export async function getMetadata(key: string): Promise<unknown> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('metadata', 'readonly');
		const store = tx.objectStore('metadata');
		const request = store.get(key);
		request.onerror = () => {
			db.close();
			reject(request.error);
		};
		request.onsuccess = () => {
			db.close();
			const result = request.result as { key: string; value: unknown } | undefined;
			resolve(result?.value);
		};
	});
}

export async function setMetadata(key: string, value: unknown): Promise<void> {
	const db = await openDB();
	return new Promise((resolve, reject) => {
		const tx = db.transaction('metadata', 'readwrite');
		const store = tx.objectStore('metadata');
		const request = store.put({ key, value });
		request.onerror = () => reject(request.error);
		tx.oncomplete = () => {
			db.close();
			resolve();
		};
		tx.onerror = () => {
			db.close();
			reject(tx.error);
		};
	});
}

export type { SnapshotRecord, PendingUpdate };
