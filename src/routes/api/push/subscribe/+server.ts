import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { available, endpointOk, subKey, type Sub } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	if (!available()) return json({ error: 'off' }, { status: 503 });
	const b = (await request.json().catch(() => ({}))) as { endpoint?: string; hour?: number; tz?: string };
	if (!b.endpoint || !endpointOk(b.endpoint)) return json({ error: 'bad endpoint' }, { status: 400 });
	const hour = Math.min(23, Math.max(0, Math.floor(Number(b.hour ?? 8))));
	const tz = String(b.tz ?? 'UTC').slice(0, 60);
	const sub: Sub = { endpoint: b.endpoint, hour, tz, last: '' };
	await env.PUSH!.put(subKey(b.endpoint), JSON.stringify(sub));
	return json({ ok: true });
};
