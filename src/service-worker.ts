/// <reference lib="webworker" />
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';
const build: string[] = immutable.map((x) => '/' + x.path.replace(/^\//, ''));
const files: string[] = assets.map((x) => '/' + x.path.replace(/^\//, '')).filter((p) => p !== '/service-worker.js');
declare const self: ServiceWorkerGlobalScope;

const SHELL = `shell-${version}`;
const DATA = 'data-v1';

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(SHELL).then((c) => c.addAll([...build, ...files])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
	e.waitUntil(
		caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)))).then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== location.origin) return;
	if (url.pathname.startsWith('/api/push')) return;
	if (url.pathname.startsWith('/api/papers')) {
		// network first, last good copy when offline
		e.respondWith(
			fetch(req).then((r) => { if (r.ok) caches.open(DATA).then((c) => c.put(req, r.clone())); return r; }).catch(async () => (await caches.match(req)) ?? Response.error())
		);
		return;
	}
	if (build.includes(url.pathname) || files.includes(url.pathname)) {
		e.respondWith(caches.match(req).then((r) => r ?? fetch(req)));
		return;
	}
	if (req.mode === 'navigate') {
		e.respondWith(fetch(req).then((r) => { if (r.ok && url.pathname === '/') caches.open(DATA).then((c) => c.put('/', r.clone())); return r; }).catch(async () => (await caches.match('/')) ?? Response.error()));
	}
});

self.addEventListener('push', (e) => {
	e.waitUntil(
		self.registration.showNotification('New arXiv papers are in', {
			body: 'Today\'s drop is ready to read.',
			icon: '/icon-192.png',
			badge: '/favicon.png',
			tag: 'daily-drop'
		})
	);
});
self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	e.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
			for (const c of cs) if ('focus' in c) return c.focus();
			return self.clients.openWindow('/');
		})
	);
});
