import { ALL_CATEGORIES } from './categories.ts';

export interface AiSettings {
	provider: 'anthropic' | 'openai';
	key: string;
	model: string;
	baseUrl: string; // OpenAI-compatible endpoint (OpenAI, Ollama, OpenRouter, …)
}

export const DEFAULT_AI: AiSettings = {
	provider: 'anthropic',
	key: '',
	model: 'claude-haiku-5-5',
	baseUrl: 'https://api.openai.com/v1'
};

export interface GeneratedFilter {
	include: string[];
	exclude: string[];
	categories: string[];
}

const ids = new Set(ALL_CATEGORIES.map((c) => c.id));

export function buildPrompt(description: string) {
	return `You turn a researcher's description of what they want to read into a keyword filter for daily arXiv listings.

Reply with ONLY a JSON object: {"include": string[], "exclude": string[], "categories": string[]}

- include: 6-15 lowercase keywords or short phrases likely to appear in titles or abstracts of relevant papers. Include common synonyms and abbreviations.
- exclude: 0-6 lowercase terms that signal a paper is NOT wanted, only if the description says to skip something.
- categories: up to 5 arXiv category ids, chosen only from this list: ${[...ids].join(', ')}

Description: ${description}`;
}

export function parseFilter(text: string): GeneratedFilter {
	const m = text.match(/\{[\s\S]*\}/);
	if (!m) throw new Error('The model did not return a filter. Try rephrasing.');
	const d = JSON.parse(m[0]);
	const arr = (x: unknown) =>
		Array.isArray(x) ? x.map((s) => String(s).trim().toLowerCase()).filter(Boolean) : [];
	return {
		include: arr(d.include).slice(0, 20),
		exclude: arr(d.exclude).slice(0, 10),
		categories: (Array.isArray(d.categories) ? d.categories.map(String) : []).filter((c: string) => ids.has(c)).slice(0, 8)
	};
}

export class AiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}

export async function generateFilter(description: string, s: AiSettings): Promise<GeneratedFilter> {
	if (!s.key && s.provider === 'anthropic') throw new Error('Add your API key in the AI settings first.');
	let res: Response;
	if (s.provider === 'anthropic') {
		res = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'x-api-key': s.key,
				'anthropic-version': '2023-06-01',
				'anthropic-dangerous-direct-browser-access': 'true'
			},
			body: JSON.stringify({
				model: s.model,
				max_tokens: 600,
				messages: [{ role: 'user', content: buildPrompt(description) }]
			})
		});
	} else {
		res = await fetch(`${s.baseUrl.replace(/\/$/, '')}/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', ...(s.key ? { authorization: `Bearer ${s.key}` } : {}) },
			body: JSON.stringify({
				model: s.model,
				messages: [{ role: 'user', content: buildPrompt(description) }]
			})
		});
	}
	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new AiError(res.status, `AI request failed (${res.status}). ${body.slice(0, 160)}`);
	}
	const data = await res.json();
	const text: string =
		s.provider === 'anthropic' ? (data.content?.[0]?.text ?? '') : (data.choices?.[0]?.message?.content ?? '');
	return parseFilter(text);
}

const FILLER = new Set(
	'i want to read about papers paper on in of the a an and or with for from that which using use via into by at as is are be some any all new recent latest research studies study work works interested like looking find show me my about related regarding focus focusing especially mainly plus also including include'.split(
		' '
	)
);

/** No-AI fallback: pulls phrases out of plain text and treats "skip/exclude/without X" as exclusions. */
export function localFilter(description: string): GeneratedFilter {
	let text = description.toLowerCase().replace(/[()"]/g, ' ');
	const exclude: string[] = [];
	text = text.replace(/\b(?:skip|exclude|excluding|without|ignore|except|avoid|not|no)\s+(?:any\s+|the\s+)?([^,.;]+)/g, (_, x: string) => {
		const t = x.replace(/^(pure|just|only)\s+/, '').trim();
		if (t) exclude.push(t);
		return ' ';
	});
	const include = new Set<string>();
	for (const chunk of text.split(/[,.;\n]|\band\b|\bor\b|\bwith\b|\bin\b|\bfor\b/)) {
		const words = chunk.split(/\s+/).filter((w) => w && !FILLER.has(w));
		if (!words.length) continue;
		const phrase = words.slice(0, 4).join(' ');
		if (phrase.length > 2) include.add(phrase);
		if (words.length > 1) for (const w of words) if (w.length > 4) include.add(w);
	}
	return { include: [...include].slice(0, 15), exclude: [...new Set(exclude)].slice(0, 6), categories: [] };
}

/** Free built-in AI hosted with the app (Cloudflare Workers AI). Throws if unavailable so callers can fall back. */
export async function builtinFilter(description: string): Promise<GeneratedFilter> {
	const res = await fetch('/api/filter', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ description }),
		signal: AbortSignal.timeout(25000)
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error ?? `Built-in AI unavailable (${res.status})`);
	return data as GeneratedFilter;
}
