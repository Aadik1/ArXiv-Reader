import { json } from '@sveltejs/kit';
import { available, endpointOk, send } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url }) => {
	if (!available()) return json({ error: 'off' }, { status: 503 });
	const { endpoint } = (await request.json().catch(() => ({}))) as { endpoint?: string };
	if (!endpoint || !endpointOk(endpoint)) return json({ error: 'bad endpoint' }, { status: 400 });
	const status = await send(endpoint, url.origin);
	return json({ status }, { status: status < 300 ? 200 : 502 });
};
