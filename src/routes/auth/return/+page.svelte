<script lang="ts">
	import { onMount } from 'svelte';
	import { exchangeCode, hasPendingLogin } from '#lib/openrouter.ts';

	let code = $state('');
	let phase = $state<'working' | 'manual' | 'error'>('working');
	let error = $state('');
	let copied = $state(false);

	onMount(async () => {
		code = new URL(location.href).searchParams.get('code') ?? '';
		if (!code) {
			phase = 'error';
			error = 'No login code found. Close this page and try again from the app.';
			return;
		}
		// Same browser storage as where the login began (for example, in Safari): finish automatically.
		if (hasPendingLogin()) {
			try {
				await exchangeCode(code);
				location.replace('/');
				return;
			} catch (e) {
				error = e instanceof Error ? e.message : String(e);
			}
		}
		// Otherwise we are probably in the sign-in sheet of an installed app, which has separate storage.
		phase = 'manual';
	});

	async function copy() {
		await navigator.clipboard.writeText(code);
		copied = true;
	}
</script>

<svelte:head><title>Finish login</title></svelte:head>

<div class="mx-auto max-w-md px-6 py-16 text-center">
	<h1 class="font-serif text-3xl font-bold">The Daily <span class="text-arxiv">Preprint</span></h1>
	{#if phase === 'working'}
		<p class="mt-6 font-serif text-muted italic">Finishing login…</p>
	{:else if phase === 'manual'}
		<p class="mt-6 font-serif text-lg">One more step</p>
		<p class="mt-2 text-sm text-muted">Copy this code, close this window, and paste it into the app under <b>AI settings → Paste login code</b>.</p>
		<p class="mt-5 rounded-sm border border-rule bg-white/60 p-3 font-mono text-sm break-all select-all">{code}</p>
		<button onclick={copy} class="mt-4 rounded-full bg-arxiv px-6 py-2 text-xs font-semibold tracking-widest text-white uppercase">{copied ? 'Copied ✓' : 'Copy code'}</button>
		{#if error}<p class="mt-4 text-xs text-muted">{error}</p>{/if}
	{:else}
		<p class="mt-6 border-l-2 border-arxiv pl-3 text-left text-sm">{error}</p>
	{/if}
</div>
