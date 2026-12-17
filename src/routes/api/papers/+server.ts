import { json } from '@sveltejs/kit';
import { fetchRecent } from '#lib/arxiv.ts';
import { SAMPLE } from '#lib/sample.ts';
import type { Paper } from '#lib/types.ts';
import type { RequestHandler } from './$types';

const TTL = 30 * 60; // seconds: everyone shares one arXiv fetch per category set per half hour
const memory = new Map<string, { at: number; papers: Paper[] }>(); // fallback where the edge cache is missing (local dev)

// arXiv asks for one request every 3 seconds, so queue our fetches in this isolate.
let lastFetch = 0;
let chain: Promise<unknown> = Promise.resolve();
function politeFetch(cats: string[]) {
	const run = chain.then(async () => {
		const wait = lastFetch + 3100 - Date.now();
		if (wait > 0) await new Promise((r) => setTimeout(r, wait));
		try {
			return await fetchRecent(cats);
		} finally {
			lastFetch = Date.now();
		}
	});
	chain = run.catch(() => {});
	return run;
}

export const GET: RequestHandler = async ({ url }) => {
	const cats = (url.searchParams.get('cats') ?? 'cond-mat.mes-hall,quant-ph')
		.split(',')
		.map((c) => c.trim())
		.filter((c) => /^[a-z-]+(\.[A-Za-z-]+)?$/.test(c))
		.slice(0, 8)
		.sort();
	const key = cats.join(',');
	const edge: Cache | undefined = (globalThis as { caches?: { default?: Cache } }).caches?.default;
	const cacheKey = new Request(`https://papers.cache/${encodeURIComponent(key)}`);

	const cached = await edge?.match(cacheKey);
	if (cached) return json({ papers: await cached.json(), source: 'cache' });
	const mem = memory.get(key);
	if (mem && Date.now() - mem.at < TTL * 1000) return json({ papers: mem.papers, source: 'cache' });

	try {
		const papers = await politeFetch(cats);
		memory.set(key, { at: Date.now(), papers });
		await edge?.put(
			cacheKey,
			new Response(JSON.stringify(papers), { headers: { 'Cache-Control': `public, max-age=${TTL}` } })
		);
		return json({ papers, source: 'arxiv' });
	} catch (err) {
		if (mem) return json({ papers: mem.papers, source: 'stale' });
		return json({ papers: SAMPLE, source: 'sample', error: String(err) });
	}
};
