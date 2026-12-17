const VERIFIER = 'arxiv-reader:or-verifier';
const AI_KEY = 'arxiv-reader:ai';

const b64 = (buf: ArrayBuffer) =>
	btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Send the user to OpenRouter to sign in. PKCE keeps the code useless without the verifier saved here. */
export async function startLogin() {
	const verifier = b64(crypto.getRandomValues(new Uint8Array(32)).buffer);
	const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
	localStorage.setItem(VERIFIER, verifier);
	const u = new URL('https://openrouter.ai/auth');
	u.searchParams.set('callback_url', window.location.origin + '/auth/return');
	u.searchParams.set('code_challenge', challenge);
	u.searchParams.set('code_challenge_method', 'S256');
	window.location.href = u.toString();
}

export const hasPendingLogin = () => !!localStorage.getItem(VERIFIER);

/** Swap the one-time code for the user's key and store it as the AI settings. */
export async function exchangeCode(code: string) {
	const verifier = localStorage.getItem(VERIFIER);
	if (!verifier) throw new Error('Start the login from this app first, then paste the code.');
	const res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ code: code.trim(), code_verifier: verifier, code_challenge_method: 'S256' })
	});
	if (!res.ok) throw new Error(`OpenRouter login failed (${res.status}). The code may have expired, so start again.`);
	const { key } = await res.json();
	localStorage.removeItem(VERIFIER);
	const settings = { provider: 'openai' as const, key, model: 'openrouter/auto', baseUrl: 'https://openrouter.ai/api/v1' };
	localStorage.setItem(AI_KEY, JSON.stringify(settings));
	return settings;
}
