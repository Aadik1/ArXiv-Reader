<script lang="ts">
	import { onMount } from 'svelte';
	import AiFilter from './AiFilter.svelte';
	import CategoryPicker from './CategoryPicker.svelte';

	let { cats = $bindable<string[]>([]), onapply, ondone }: {
		cats: string[];
		onapply: (f: { include: string[]; exclude: string[]; categories: string[] }) => void;
		ondone: () => void;
	} = $props();

	let step = $state(0);
	let standalone = $state(true);
	let ios = $state(false);
	onMount(() => {
		standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
		ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
	});

	const last = $derived(standalone ? 3 : 4);
</script>

<div class="safe-top safe-bottom fixed inset-0 z-50 flex flex-col overflow-y-auto bg-paper">
	<div class="mx-auto flex w-full max-w-md flex-1 flex-col px-6 py-8">
		<div class="mb-6 flex items-center justify-between text-xs tracking-widest text-muted uppercase">
			<span>Step {Math.min(step + 1, last)} of {last}</span>
			<button onclick={ondone} class="hover:text-ink">Skip</button>
		</div>

		<div class="flex-1">
			{#if step === 0}
				<h1 class="font-serif text-4xl leading-tight font-bold">The Daily <span class="text-arxiv">Preprint</span></h1>
				<p class="mt-4 font-serif text-lg leading-relaxed">Your morning arXiv, without the noise. Pick what you care about once, and each day's new papers arrive ranked, ready to swipe through or read.</p>
				<p class="mt-3 text-sm text-muted">Everything you save stays on your device unless you choose to sync it.</p>
			{:else if step === 1}
				<h2 class="font-serif text-3xl font-bold">Which subjects?</h2>
				<p class="mt-2 mb-4 text-sm text-muted">Choose up to 8 arXiv categories. You can change them any time.</p>
				<CategoryPicker bind:value={cats} />
			{:else if step === 2}
				<h2 class="font-serif text-3xl font-bold">What are you looking for?</h2>
				<p class="mt-2 mb-4 text-sm text-muted">Describe it in your own words and we'll turn it into keywords. Skip this and everything in your categories is shown.</p>
				<AiFilter {onapply} />
			{:else}
				<h2 class="font-serif text-3xl font-bold">Keep it on your phone</h2>
				{#if ios}
					<ol class="mt-4 list-decimal space-y-2 pl-5 text-sm">
						<li>Open this page in <b>Safari</b>.</li>
						<li>Tap the <b>Share</b> icon, then <b>Add to Home Screen</b>.</li>
						<li>Open it from the new icon.</li>
					</ol>
				{:else}
					<p class="mt-4 text-sm">In Chrome, open the menu and tap <b>Install app</b> (or <b>Add to Home screen</b>). On a laptop, use the install icon in the address bar.</p>
				{/if}
			{/if}
		</div>

		<div class="mt-8 flex gap-3">
			{#if step > 0}<button onclick={() => step--} class="rounded-full border border-rule px-5 py-3 text-sm font-semibold">Back</button>{/if}
			<button onclick={() => (step + 1 >= last ? ondone() : step++)}
				class="flex-1 rounded-full bg-arxiv px-5 py-3 text-sm font-semibold tracking-wide text-white uppercase">
				{step + 1 >= last ? 'Start reading' : 'Next'}
			</button>
		</div>
	</div>
</div>
