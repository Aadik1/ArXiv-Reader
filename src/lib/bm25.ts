import type { Paper } from './types.ts';

const STOP = new Set(
	'a an and are as at be by for from has have in is it its of on or that the this to we with our can using via not but'.split(
		' '
	)
);

export function tokenize(text: string): string[] {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9\-\s]/g, ' ')
		.split(/\s+/)
		.filter((t) => t.length > 1 && !STOP.has(t));
}

export interface Ranked {
	paper: Paper;
	score: number;
	matched: string[];
}

/** Parse "a, b, -c" into positive keywords and excluded ones. Phrases allowed. */
export function parseKeywords(input: string) {
	const include: string[] = [];
	const exclude: string[] = [];
	for (const raw of input.split(/[,\n]/)) {
		const k = raw.trim().toLowerCase();
		if (!k) continue;
		if (k.startsWith('-')) exclude.push(k.slice(1).trim());
		else include.push(k);
	}
	return { include, exclude };
}

/**
 * BM25 over title (weighted x3) + abstract. Each keyword (single word or phrase)
 * is a query term; document frequency is computed over the day's papers so
 * rarer terms count for more.
 */
export function rank(papers: Paper[], keywordInput: string): Ranked[] {
	const { include, exclude } = parseKeywords(keywordInput);
	const k1 = 1.4;
	const b = 0.75;
	const docs = papers.map((p) => {
		const title = p.title.toLowerCase();
		const abs = p.abstract.toLowerCase();
		return { p, title, abs, len: tokenize(p.title + ' ' + p.abstract).length };
	});
	const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1) || 1;
	const count = (hay: string, needle: string) => {
		let n = 0;
		let i = hay.indexOf(needle);
		while (i !== -1) {
			n++;
			i = hay.indexOf(needle, i + needle.length);
		}
		return n;
	};
	const df = new Map<string, number>();
	for (const q of include) {
		df.set(q, docs.filter((d) => d.title.includes(q) || d.abs.includes(q)).length);
	}
	const out: Ranked[] = [];
	for (const d of docs) {
		if (exclude.some((x) => x && (d.title.includes(x) || d.abs.includes(x)))) continue;
		let score = 0;
		const matched: string[] = [];
		for (const q of include) {
			const tf = count(d.title, q) * 3 + count(d.abs, q);
			if (!tf) continue;
			matched.push(q);
			const n = df.get(q) ?? 0;
			const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
			score += (idf * (tf * (k1 + 1))) / (tf + k1 * (1 - b + (b * d.len) / avg));
		}
		out.push({ paper: d.p, score, matched });
	}
	// Ranked first, then newest first for ties (and for the no-keyword case)
	out.sort(
		(a, b2) => b2.score - a.score || b2.paper.published.localeCompare(a.paper.published)
	);
	return out;
}
