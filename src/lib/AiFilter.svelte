<script lang="ts">
	import { onMount } from 'svelte';
	import { DEFAULT_AI, buildPrompt, generateFilter, localFilter, parseFilter, type AiSettings } from './ai.ts';

	let { onapply }: { onapply: (f: { include: string[]; exclude: string[]; categories: string[] }) => void } = $props();

	const KEY = 'arxiv-reader:ai';
	let settings = $state<AiSettings>({ ...DEFAULT_AI });
	let description = $state('');
	let showSettings = $state(false);
	let busy = $state(false);
	let error = $state('');
	let done = $state('');
	let showChat = $state(false);
	let pasted = $state('');
	let copied = $state(false);

	onMount(async () => {
		await finishLogin();
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) settings = { ...DEFAULT_AI, ...JSON.parse(raw) };
			else showSettings = false;
		} catch {
			/* ignore corrupt settings */
		}
	});

	// "Log in with OpenRouter": the user signs in to their own account and OpenRouter hands the app a key for it.
	const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

	async function loginOpenRouter() {
		const verifier = b64(crypto.getRandomValues(new Uint8Array(32)).buffer);
		const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
		localStorage.setItem('arxiv-reader:or-verifier', verifier);
		const u = new URL('https://openrouter.ai/auth');
		u.searchParams.set('callback_url', window.location.origin + '/');
		u.searchParams.set('code_challenge', challenge);
		u.searchParams.set('code_challenge_method', 'S256');
		window.location.href = u.toString();
	}

	async function finishLogin() {
		const url = new URL(window.location.href);
		const code = url.searchParams.get('code');
		if (!code) return;
		const verifier = localStorage.getItem('arxiv-reader:or-verifier');
		localStorage.removeItem('arxiv-reader:or-verifier');
		url.searchParams.delete('code');
		history.replaceState(null, '', url.pathname + url.search);
		if (!verifier) {
			// Happens when the login was started in a different window or app than the one it returned to (common with home-screen apps on iPhone).
			error = "Login finished in a different window than it started in, so it couldn't be completed. Try again, or paste your OpenRouter key under AI settings instead.";
			showSettings = true;
			return;
		}
		try {
			const res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' })
			});
			if (!res.ok) throw new Error(`OpenRouter login failed (${res.status})`);
			const { key } = await res.json();
			settings = { provider: 'openai', key, model: 'openrouter/auto', baseUrl: 'https://openrouter.ai/api/v1' };
			localStorage.setItem(KEY, JSON.stringify(settings));
			done = 'Logged in with OpenRouter. Describe what you want and press Create filter.';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			showSettings = true;
		}
	}

	const viaOpenRouter = $derived(settings.baseUrl.includes('openrouter.ai') && !!settings.key);

	function save() {
		localStorage.setItem(KEY, JSON.stringify($state.snapshot(settings)));
	}

	function setProvider(p: AiSettings['provider']) {
		settings.provider = p;
		settings.model = p === 'anthropic' ? DEFAULT_AI.model : 'gpt-4o-mini';
		save();
	}

	const summary = (f: { include: string[]; exclude: string[]; categories: string[] }) =>
		`Filter applied: ${f.include.length} keywords${f.exclude.length ? `, ${f.exclude.length} exclusions` : ''}${f.categories.length ? `, ${f.categories.length} categories` : ''}. Edit them below.`;

	// With a key (or a local model) this asks the AI; without one it falls back to a simple built-in parser.
	const usesAi = $derived(!!settings.key || (settings.provider === 'openai' && !settings.baseUrl.includes('api.openai.com')));

	async function run() {
		if (!description.trim()) return;
		busy = true;
		error = '';
		done = '';
		try {
			const f = usesAi ? await generateFilter(description, settings) : localFilter(description);
			onapply(f);
			done = (usesAi ? '' : 'Quick filter (no AI). ') + summary(f);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	async function copyPrompt() {
		if (!description.trim()) return;
		await navigator.clipboard.writeText(buildPrompt(description));
		copied = true;
		setTimeout(() => (copied = false), 1800);
	}

	function applyPasted() {
		error = '';
		try {
			const f = parseFilter(pasted);
			onapply(f);
			done = summary(f);
			pasted = '';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between">
		<span class="text-xs font-semibold tracking-widest text-muted uppercase">Describe what you want</span>
		<button onclick={() => (showSettings = !showSettings)} class="text-xs text-muted hover:text-arxiv" aria-expanded={showSettings}>AI settings</button>
	</div>

	{#if showSettings}
		<div class="space-y-2 rounded-sm border border-rule bg-white/50 p-3 text-xs">
			{#if viaOpenRouter}
				<p class="font-semibold text-ink">Logged in with OpenRouter ✓</p>
			{:else}
				<button onclick={loginOpenRouter} class="w-full rounded-full border border-arxiv px-3 py-2 font-semibold text-arxiv hover:bg-arxiv/5">Log in with OpenRouter</button>
				<p class="text-muted">Sign in to your own account. Needs a small credit, or choose a free model. If you installed the app on your iPhone, this can fail: paste a key from openrouter.ai/keys below instead.</p>
				<p class="pt-1 font-semibold text-muted">Or use your own key</p>
			{/if}
			<div class="flex gap-3">
				<label class="flex items-center gap-1"><input type="radio" class="accent-arxiv" checked={settings.provider === 'anthropic'} onchange={() => setProvider('anthropic')} /> Claude</label>
				<label class="flex items-center gap-1"><input type="radio" class="accent-arxiv" checked={settings.provider === 'openai'} onchange={() => setProvider('openai')} /> OpenAI-compatible</label>
			</div>
			<input type="password" placeholder="API key" bind:value={settings.key} onchange={save} autocomplete="off"
				class="w-full rounded-sm border border-rule bg-white/70 px-2 py-1.5 focus:border-arxiv focus:outline-none" />
			<input placeholder="Model" bind:value={settings.model} onchange={save}
				class="w-full rounded-sm border border-rule bg-white/70 px-2 py-1.5 focus:border-arxiv focus:outline-none" />
			{#if settings.provider === 'openai'}
				<input placeholder="Base URL" bind:value={settings.baseUrl} onchange={save}
					class="w-full rounded-sm border border-rule bg-white/70 px-2 py-1.5 focus:border-arxiv focus:outline-none" />
			{/if}
			<p class="text-muted">Your key stays in this browser and is sent only to the provider you chose. A local model (for example Ollama at <code>http://localhost:11434/v1</code>) needs no key.</p>
		</div>
	{/if}

	<textarea bind:value={description} rows="3" placeholder="e.g. Quantum transport in nanoscale devices with electron-phonon scattering, skip pure DFT"
		class="w-full rounded-sm border border-rule bg-white/60 px-3 py-2 text-sm focus:border-arxiv focus:outline-none"></textarea>
	<button onclick={run} disabled={busy || !description.trim()}
		class="w-full rounded-full bg-arxiv px-4 py-2 text-xs font-semibold tracking-widest text-white uppercase disabled:opacity-40">
		{busy ? 'Thinking…' : usesAi ? 'Create filter' : 'Create quick filter'}
	</button>
	<button onclick={() => (showChat = !showChat)} class="text-xs text-muted hover:text-arxiv" aria-expanded={showChat}>
		No API key? Use Claude or ChatGPT in your browser
	</button>
	{#if showChat}
		<div class="space-y-2 rounded-sm border border-rule bg-white/50 p-3 text-xs">
			<p class="text-muted">1. Write your description above, then copy the prompt. 2. Paste it into any chat app (claude.ai, ChatGPT, Gemini). 3. Paste its reply here.</p>
			<button onclick={copyPrompt} disabled={!description.trim()} class="font-semibold text-arxiv hover:underline disabled:opacity-40">{copied ? 'Copied ✓' : 'Copy prompt'}</button>
			<textarea bind:value={pasted} rows="3" placeholder="Paste the reply here"
				class="w-full rounded-sm border border-rule bg-white/70 px-2 py-1.5 focus:border-arxiv focus:outline-none"></textarea>
			<button onclick={applyPasted} disabled={!pasted.trim()} class="font-semibold text-arxiv hover:underline disabled:opacity-40">Apply reply</button>
		</div>
	{/if}
	{#if error}<p class="border-l-2 border-arxiv pl-3 text-xs">{error}</p>{/if}
	{#if done}<p class="text-xs text-muted">{done}</p>{/if}
</div>
