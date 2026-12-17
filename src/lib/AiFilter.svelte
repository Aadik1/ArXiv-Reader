<script lang="ts">
	import { onMount } from 'svelte';
	import { exchangeCode, hasPendingLogin, startLogin } from './openrouter.ts';
	import type { GeneratedFilter } from './ai.ts';
	import { AiError, DEFAULT_AI, buildPrompt, builtinFilter, generateFilter, localFilter, parseFilter, type AiSettings } from './ai.ts';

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
	let badKey = $state('');

	function clearKey() {
		settings.key = '';
		save();
		badKey = '';
		showSettings = false;
	}

	onMount(() => {
		refreshPending();
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) settings = { ...DEFAULT_AI, ...JSON.parse(raw) };
			else showSettings = false;
		} catch {
			/* ignore corrupt settings */
		}
	});

	let loginCode = $state('');
	let pending = $state(false); // a login was started and not yet finished
	const refreshPending = () => (pending = hasPendingLogin());

	async function pasteCode() {
		error = '';
		try {
			settings = { ...DEFAULT_AI, ...(await exchangeCode(loginCode)) };
			loginCode = '';
			refreshPending();
			done = 'Logged in with OpenRouter. Describe what you want and press Create filter.';
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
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
		badKey = '';
		try {
			let f: GeneratedFilter | undefined;
			let note = '';
			let useBuiltin = !usesAi;
			if (usesAi) {
				try {
					f = await generateFilter(description, settings);
				} catch (e) {
					// A rejected or exhausted key shouldn't leave you stuck: use the free built-in AI instead and say why.
					if (e instanceof AiError && [401, 402, 403, 429].includes(e.status)) {
						badKey = e.status === 429 ? 'Your AI provider is rate-limiting you.' : 'Your saved API key was rejected.';
						useBuiltin = true;
					} else throw e;
				}
			}
			if (useBuiltin) {
				try {
					f = await builtinFilter(description); // free, no account needed
				} catch {
					f = localFilter(description); // offline or over the free limit
					note = 'Quick filter (AI unavailable right now). ';
				}
			}
			if (!f) throw new Error('No filter was produced.');
			onapply(f);
			done = note + summary(f);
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

<svelte:window onfocus={refreshPending} />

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
				<button onclick={startLogin} class="w-full rounded-full border border-arxiv px-3 py-2 font-semibold text-arxiv hover:bg-arxiv/5">Log in with OpenRouter</button>
				<p class="text-muted">Sign in to your own account. Needs a small credit, or choose a free model.</p>
				{#if pending}
					<p class="text-muted">On an installed iPhone app the login ends on a page showing a code. Copy it and paste it here:</p>
					<div class="flex gap-2">
						<input bind:value={loginCode} placeholder="Paste login code" class="min-w-0 flex-1 rounded-sm border border-rule bg-white/70 px-2 py-1.5 focus:border-arxiv focus:outline-none" />
						<button onclick={pasteCode} disabled={!loginCode.trim()} class="font-semibold text-arxiv disabled:opacity-40">Use</button>
					</div>
				{/if}
				<p class="pt-1 font-semibold text-muted">Or use your own key</p>
			{/if}
			<div class="flex gap-3">
				<label class="flex items-center gap-1"><input type="radio" class="accent-arxiv" checked={settings.provider === 'anthropic'} onchange={() => setProvider('anthropic')} /> Claude</label>
				<label class="flex items-center gap-1"><input type="radio" class="accent-arxiv" checked={settings.provider === 'openai'} onchange={() => setProvider('openai')} /> OpenAI-compatible</label>
			</div>
			<input type="password" placeholder="API key" bind:value={settings.key} onchange={save} autocomplete="off" autocapitalize="off" spellcheck="false" name="ai-api-key" data-1p-ignore data-lpignore="true"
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
		{busy ? 'Thinking…' : 'Create filter'}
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
	{#if badKey}<p class="text-xs text-muted">{badKey} I used the free built-in AI instead. <button onclick={clearKey} class="font-semibold text-arxiv underline">Remove saved key</button></p>{/if}
	{#if error}<p class="border-l-2 border-arxiv pl-3 text-xs">{error}</p>{/if}
	{#if done}<p class="text-xs text-muted">{done}</p>{/if}
</div>
