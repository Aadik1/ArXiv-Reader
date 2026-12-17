<script lang="ts">
	import { onMount } from 'svelte';
	import { DEFAULT_AI, generateFilter, type AiSettings } from './ai.ts';

	let { onapply }: { onapply: (f: { include: string[]; exclude: string[]; categories: string[] }) => void } = $props();

	const KEY = 'arxiv-reader:ai';
	let settings = $state<AiSettings>({ ...DEFAULT_AI });
	let description = $state('');
	let showSettings = $state(false);
	let busy = $state(false);
	let error = $state('');
	let done = $state('');

	onMount(() => {
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) settings = { ...DEFAULT_AI, ...JSON.parse(raw) };
			else showSettings = false;
		} catch {
			/* ignore corrupt settings */
		}
	});

	function save() {
		localStorage.setItem(KEY, JSON.stringify($state.snapshot(settings)));
	}

	function setProvider(p: AiSettings['provider']) {
		settings.provider = p;
		settings.model = p === 'anthropic' ? DEFAULT_AI.model : 'gpt-4o-mini';
		save();
	}

	async function run() {
		if (!description.trim()) return;
		busy = true;
		error = '';
		done = '';
		try {
			const f = await generateFilter(description, settings);
			onapply(f);
			done = `Filter applied: ${f.include.length} keywords${f.exclude.length ? `, ${f.exclude.length} exclusions` : ''}${f.categories.length ? `, ${f.categories.length} categories` : ''}. Edit them below.`;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			if (!settings.key) showSettings = true;
		} finally {
			busy = false;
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
		{busy ? 'Thinking…' : 'Create filter'}
	</button>
	{#if error}<p class="border-l-2 border-arxiv pl-3 text-xs">{error}</p>{/if}
	{#if done}<p class="text-xs text-muted">{done}</p>{/if}
</div>
