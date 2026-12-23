// Web Push (no payload) with VAPID, using only WebCrypto. Subscriptions and keys live in a KV namespace bound as PUSH.
import { env } from 'cloudflare:workers';

export type Sub = { endpoint: string; hour: number; tz: string; last: string };

const b64u = (b: ArrayBuffer | Uint8Array) => {
	let s = '';
	for (const x of new Uint8Array(b)) s += String.fromCharCode(x);
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const enc = (s: string) => b64u(new TextEncoder().encode(s));

export const available = () => !!env.PUSH;

const ALLOWED = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function endpointOk(u: string) {
	try {
		const url = new URL(u);
		return url.protocol === 'https:' && ALLOWED.some((r) => r.test(url.hostname));
	} catch {
		return false;
	}
}

async function keys() {
	const kv = env.PUSH!;
	let jwk = (await kv.get('vapid', 'json')) as { priv: JsonWebKey; pub: string } | null;
	if (!jwk) {
		const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])) as CryptoKeyPair;
		const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
		const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
		jwk = { priv, pub: b64u(raw) };
		await kv.put('vapid', JSON.stringify(jwk));
	}
	return jwk;
}

export async function publicKey() {
	return (await keys()).pub;
}

export async function send(endpoint: string, origin: string): Promise<number> {
	const k = await keys();
	const key = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
	const aud = new URL(endpoint).origin;
	const head = enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
	const body = enc(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin }));
	const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
	const res = await fetch(endpoint, {
		method: 'POST',
		headers: { Authorization: `vapid t=${head}.${body}.${b64u(sig)}, k=${k.pub}`, TTL: '14400', Urgency: 'normal' }
	});
	return res.status;
}

export const subKey = (endpoint: string) => 'sub:' + b64u(new TextEncoder().encode(endpoint)).slice(-80);

// Local date/hour/weekday in a time zone
export function localNow(tz: string, now = new Date()) {
	try {
		const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
		const g = (t: string) => p.find((x) => x.type === t)!.value;
		return { date: `${g('year')}-${g('month')}-${g('day')}`, hour: +g('hour'), weekday: g('weekday') };
	} catch {
		return null;
	}
}
