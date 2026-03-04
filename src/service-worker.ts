/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `cache-${version}`;
const ASSETS = [...build, ...files];

// Install: precache static assets
sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => {
				sw.skipWaiting();
			})
	);
});

// Activate: clean old caches
sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
			)
			.then(() => {
				sw.clients.claim();
			})
	);
});

// Fetch: strategy depends on request type
sw.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;

	const url = new URL(event.request.url);

	// Skip WebSocket and remote function requests
	if (url.pathname.startsWith('/ws') || url.pathname.startsWith('/_svelte')) return;

	// API requests: network only (CRDT handles offline data)
	if (url.pathname.startsWith('/api/')) return;

	// Precached assets: cache first
	if (ASSETS.includes(url.pathname)) {
		event.respondWith(
			caches.match(event.request).then((cached) => cached || fetch(event.request))
		);
		return;
	}

	// Navigation: network first, fallback to cache
	if (event.request.mode === 'navigate') {
		event.respondWith(
			fetch(event.request)
				.catch(() => caches.match(event.request))
				.then((response) => response || caches.match('/'))
				.then((response) => response || new Response('Offline', { status: 503 }))
		);
		return;
	}

	// Everything else: stale-while-revalidate
	event.respondWith(
		caches.open(CACHE).then(async (cache) => {
			const cached = await cache.match(event.request);
			const fetching = fetch(event.request).then((response) => {
				cache.put(event.request, response.clone());
				return response;
			});
			return cached || fetching;
		})
	);
});
