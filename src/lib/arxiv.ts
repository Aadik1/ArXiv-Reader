import type { Paper } from './types.ts';

const decode = (s: string) =>
	s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&');
const clean = (s: string) => decode(s).replace(/\s+/g, ' ').trim();
const tag = (xml: string, name: string) =>
	xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '';

export function parseAtom(xml: string): Paper[] {
	const entries = xml.split('<entry>').slice(1);
	return entries.map((e) => {
		const idUrl = clean(tag(e, 'id'));
		const id = idUrl.replace(/^.*\/abs\//, '').replace(/v\d+$/, '');
		const authors = [...e.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/g)].map((m) =>
			clean(m[1])
		);
		const categories = [...e.matchAll(/<category[^>]*term="([^"]+)"/g)].map((m) => m[1]);
		return {
			id,
			title: clean(tag(e, 'title')),
			abstract: clean(tag(e, 'summary')),
			authors,
			categories,
			published: clean(tag(e, 'published')),
			pdf: `https://arxiv.org/pdf/${id}`,
			url: `https://arxiv.org/abs/${id}`
		};
	});
}

export async function fetchRecent(cats: string[], max = 200): Promise<Paper[]> {
	const q = cats.map((c) => `cat:${c}`).join('+OR+');
	const url = `https://export.arxiv.org/api/query?search_query=${q}&sortBy=submittedDate&sortOrder=descending&start=0&max_results=${max}`;
	const res = await fetch(url, { headers: { 'User-Agent': 'arxiv-reader/0.1' },
		signal: AbortSignal.timeout(10000)
	});
	if (!res.ok) throw new Error(`arXiv responded ${res.status}`);
	return parseAtom(await res.text());
}
