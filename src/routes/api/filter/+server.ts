import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { buildPrompt, parseFilter } from '#lib/ai.ts';
import type { RequestHandler } from './$types';

const MODEL = '@cf/meta/llama-3.1-8b-instruct';
const PER_IP_PER_HOUR = 20;
const hits = new Map<string, { n: number; reset: number }>(); // best-effort, per isolate

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (!env.AI) return json({ error: 'Built-in AI is not available here.' }, { status: 503 });

	let ip = 'unknown';
	try {
		ip = getClientAddress();
	} catch {
		/* no address in some environments */
	}
	const now = Date.now();
	const h = hits.get(ip);
	if (h && now < h.reset && h.n >= PER_IP_PER_HOUR) {
		return json({ error: 'Too many requests. Try again in a while, or add your own key.' }, { status: 429 });
	}
	hits.set(ip, h && now < h.reset ? { n: h.n + 1, reset: h.reset } : { n: 1, reset: now + 3600_000 });

	const { description } = (await request.json().catch(() => ({}))) as { description?: string };
	const text = (description ?? '').toString().trim().slice(0, 500);
	if (!text) return json({ error: 'Describe what you want to read.' }, { status: 400 });

	try {
		const out = await env.AI.run(MODEL, {
			messages: [{ role: 'user', content: buildPrompt(text) }],
			max_tokens: 500
		});
		return json(parseFilter(out.response ?? ''));
	} catch (e) {
		return json({ error: e instanceof Error ? e.message : 'The built-in AI failed.' }, { status: 502 });
	}
};
