import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { available, localNow, send, type Sub } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

// Call this once an hour (see docs/daily-push.workflow.yml). It is safe to call often:
// each subscriber is only notified once per local day, on weekdays, within 4 hours after their chosen time.
// arXiv announces on Sun-Thu evenings US Eastern, so new papers are there Mon-Fri mornings in most time zones.
async function run(origin: string) {
	if (!available()) return json({ error: 'off' }, { status: 503 });
	const kv = env.PUSH!;
	let sent = 0, dropped = 0, cursor: string | undefined;
	do {
		const page = await kv.list({ prefix: 'sub:', cursor });
		for (const k of page.keys) {
			const sub = (await kv.get(k.name, 'json')) as Sub | null;
			if (!sub) continue;
			const now = localNow(sub.tz);
			if (!now || ['Sat', 'Sun'].includes(now.weekday) || now.date === sub.last) continue;
			if (now.hour < sub.hour || now.hour >= sub.hour + 4) continue;
			const status = await send(sub.endpoint, origin).catch(() => 0);
			if (status === 404 || status === 410) { await kv.delete(k.name); dropped++; continue; }
			if (status && status < 300) { sub.last = now.date; await kv.put(k.name, JSON.stringify(sub)); sent++; }
		}
		cursor = page.list_complete ? undefined : page.cursor;
	} while (cursor);
	return json({ sent, dropped });
}
export const GET: RequestHandler = ({ url }) => run(url.origin);
export const POST: RequestHandler = ({ url }) => run(url.origin);
