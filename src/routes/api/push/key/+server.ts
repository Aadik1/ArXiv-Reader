import { json } from '@sveltejs/kit';
import { available, publicKey } from '#lib/server/push.ts';
export const GET = async () => (available() ? json({ key: await publicKey() }) : json({ error: 'off' }, { status: 503 }));
