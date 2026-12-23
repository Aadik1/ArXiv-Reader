import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { available, subKey } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	if (!available()) return json({ error: 'off' }, { status: 503 });
	const { endpoint } = (await request.json().catch(() => ({}))) as { endpoint?: string };
	if (endpoint) await env.PUSH!.delete(subKey(endpoint));
	return json({ ok: true });
};
