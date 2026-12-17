import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// arXiv does not let other sites load its PDFs directly, so we pass a single, user-requested paper through.
const ID = /^(\d{4}\.\d{4,5}|[a-z-]+(\.[A-Z]{2})?\/\d{7})$/;

export const GET: RequestHandler = async ({ url }) => {
	const id = url.searchParams.get('id') ?? '';
	if (!ID.test(id)) error(400, 'Bad paper id');
	const upstream = await fetch(`https://arxiv.org/pdf/${id}`, {
		headers: { 'User-Agent': 'arxiv-reader/0.1 (personal reading app)' },
		redirect: 'follow'
	});
	if (!upstream.ok || !upstream.body) error(502, `arXiv responded ${upstream.status}`);
	return new Response(upstream.body, {
		headers: {
			'Content-Type': 'application/pdf',
			'Cache-Control': 'public, max-age=86400' // cached at the edge and on the device for a day
		}
	});
};
