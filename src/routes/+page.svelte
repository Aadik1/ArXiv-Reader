<script lang="ts">
	import { onMount } from 'svelte';
	import { rank, parseKeywords } from '#lib/bm25.ts';
	import type { Paper } from '#lib/types.ts';

	let cats = $state('cond-mat.mes-hall, quant-ph');
	let keywords = $state('electron-phonon, NEGF, quantum transport, -density functional');
	let papers = $state<Paper[]>([]);
	let source = $state('');
	let loading = $state(true);
	let showAll = $state(false);
	let ready = false;

	const today = new Date().toLocaleDateString('en-GB', {
		weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
	});

	const ranked = $derived(rank(papers, keywords));
	const hasKeywords = $derived(parseKeywords(keywords).include.length > 0);
	const shown = $derived(hasKeywords && !showAll ? ranked.filter((r) => r.score > 0) : ranked);
	const hidden = $derived(ranked.length - shown.length);

	let error = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			const q = cats.split(',').map((c) => c.trim()).filter(Boolean).join(',');
			const res = await fetch(`/api/papers?cats=${encodeURIComponent(q)}`, {
				signal: AbortSignal.timeout(20000)
			});
			if (!res.ok) throw new Error(`Server error ${res.status}`);
			const data = await res.json();
			papers = data.papers;
			source = data.source;
			if (data.error) error = data.error;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		const saved = localStorage.getItem('arxiv-reader:settings');
		if (saved) {
			const s = JSON.parse(saved);
			cats = s.cats ?? cats;
			keywords = s.keywords ?? keywords;
		}
		ready = true;
		load();
	});

	$effect(() => {
		const s = JSON.stringify({ cats, keywords });
		if (ready) localStorage.setItem('arxiv-reader:settings', s);
	});

	const fmt = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<svelte:head><title>The Daily Preprint</title></svelte:head>

<div class="mx-auto max-w-5xl px-5 pb-24">
	<header class="border-b-[3px] border-double border-ink pt-8 pb-4 text-center">
		<h1 class="font-serif text-4xl font-bold tracking-tight sm:text-5xl">
			The Daily <span class="text-arxiv">Preprint</span>
		</h1>
		<p class="mt-2 text-xs tracking-widest text-muted uppercase">{today}</p>
	</header>

	<div class="mt-8 grid gap-10 md:grid-cols-[15rem_1fr]">
		<aside class="space-y-6 text-sm md:sticky md:top-6 md:self-start">
			<label class="block">
				<span class="mb-1 block text-xs font-semibold tracking-widest text-muted uppercase">Categories</span>
				<input bind:value={cats} onchange={load}
					class="w-full rounded-sm border border-rule bg-white/60 px-3 py-2 focus:border-arxiv focus:outline-none" />
			</label>
			<label class="block">
				<span class="mb-1 block text-xs font-semibold tracking-widest text-muted uppercase">Keywords</span>
				<textarea bind:value={keywords} rows="5"
					class="w-full rounded-sm border border-rule bg-white/60 px-3 py-2 focus:border-arxiv focus:outline-none"></textarea>
				<span class="mt-1 block text-xs text-muted">Comma separated. Prefix with <code>-</code> to exclude.</span>
			</label>
			<label class="flex items-center gap-2 text-xs">
				<input type="checkbox" bind:checked={showAll} class="accent-arxiv" />
				Show papers with no keyword match
			</label>
			{#if source === 'sample'}
				<p class="border-l-2 border-arxiv pl-3 text-xs text-muted">Couldn't reach arXiv, so these are placeholder papers.</p>
			{/if}
		</aside>

		<main>
			{#if loading}
				<p class="font-serif text-muted italic">Fetching today's papers…</p>
			{:else if error && papers.length === 0}
				<p class="border-l-2 border-arxiv pl-3 text-sm">Couldn't load papers: {error}
					<button onclick={load} class="ml-2 font-semibold text-arxiv underline">Retry</button></p>
			{:else}
				<p class="mb-2 text-xs tracking-widest text-muted uppercase">
					{shown.length} of {papers.length} papers{hidden && !showAll ? ` · ${hidden} filtered out` : ''}
				</p>
				<ol class="divide-y divide-rule border-t border-rule">
					{#each shown as r (r.paper.id)}
						<li class="group py-6">
							<div class="flex flex-wrap items-center gap-2 text-xs text-muted">
								<span class="font-semibold text-arxiv">{r.paper.categories[0]}</span>
								<span>·</span><span>{fmt(r.paper.published)}</span>
								{#each r.matched as m}
									<span class="rounded-full bg-arxiv/10 px-2 py-0.5 text-arxiv">{m}</span>
								{/each}
							</div>
							<h2 class="mt-1 font-serif text-xl leading-snug font-bold sm:text-2xl">
								<a href={r.paper.url} target="_blank" rel="noreferrer" class="hover:text-arxiv">{r.paper.title}</a>
							</h2>
							<p class="mt-1 text-sm text-muted">{r.paper.authors.slice(0, 4).join(', ')}{r.paper.authors.length > 4 ? ' et al.' : ''}</p>
							<p class="mt-2 line-clamp-3 font-serif text-[15px] leading-relaxed text-ink/90">{r.paper.abstract}</p>
							<div class="mt-3 flex gap-4 text-xs font-semibold tracking-wide uppercase">
								<a href={r.paper.pdf} target="_blank" rel="noreferrer" class="text-arxiv hover:underline">PDF</a>
								<a href={r.paper.url} target="_blank" rel="noreferrer" class="text-muted hover:text-ink">Abstract</a>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</main>
	</div>
</div>
