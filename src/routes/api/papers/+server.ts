import { json } from '@sveltejs/kit';
import { fetchRecent } from '#lib/arxiv.ts';
import { SAMPLE } from '#lib/sample.ts';
import type { RequestHandler } from './$types';

// Per-isolate cache; on Cloudflare this is replaced by a cron + KV (see roadmap).
const cache = new Map<string, { at: number; papers: unknown }>();
const TTL = 30 * 60 * 1000;

export const GET: RequestHandler = async ({ url }) => {
	const cats = (url.searchParams.get('cats') ?? 'cond-mat.mes-hall,quant-ph')
		.split(',')
		.map((c) => c.trim())
		.filter((c) => /^[a-z-]+(\.[A-Za-z-]+)?$/.test(c))
		.slice(0, 8)
		.sort();
	const key = cats.join(',');
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < TTL) return json({ papers: hit.papers, source: 'cache' });
	try {
		const papers = await fetchRecent(cats);
		cache.set(key, { at: Date.now(), papers });
		return json({ papers, source: 'arxiv' });
	} catch (err) {
		if (hit) return json({ papers: hit.papers, source: 'stale' });
		return json({ papers: SAMPLE, source: 'sample', error: String(err) });
	}
};
