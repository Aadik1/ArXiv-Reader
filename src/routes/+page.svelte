<script lang="ts">
	import { onMount } from 'svelte';
	import { rank, parseKeywords } from '#lib/bm25.ts';
	import type { Paper } from '#lib/types.ts';
	import Swipe from '#lib/Swipe.svelte';
	import AiFilter from '#lib/AiFilter.svelte';
	import { ALL_CATEGORIES } from '#lib/categories.ts';
	import CategoryPicker from '#lib/CategoryPicker.svelte';
	import Library from '#lib/Library.svelte';
	import ProjectPicker from '#lib/ProjectPicker.svelte';
	import { library } from '#lib/library.svelte.ts';
	import { drive } from '#lib/drive.svelte.ts';
	import { onedrive } from '#lib/onedrive.svelte.ts';

	let cats = $state<string[]>(['cond-mat.mes-hall', 'quant-ph']);
	let keywords = $state('electron-phonon, NEGF, quantum transport, -density functional');
	let papers = $state<Paper[]>([]);
	let source = $state('');
	let loading = $state(true);
	let showAll = $state(false);
	let swiping = $state(false);
	let view = $state<'feed' | 'library'>('feed');
	let openId = $state<string | null>(null);
	let ready = false;

	const today = new Date().toLocaleDateString('en-GB', {
		weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
	});

	const ranked = $derived(rank(papers, keywords));
	const hasKeywords = $derived(parseKeywords(keywords).include.length > 0);
	const shown = $derived(hasKeywords && !showAll ? ranked.filter((r) => r.score > 0) : ranked);
	const current = $derived(shown.findIndex((r) => r.paper.id === openId));
	const open = $derived<Paper | null>(openId ? (current >= 0 ? shown[current].paper : (library.papers[openId] ?? null)) : null);
	const hidden = $derived(ranked.length - shown.length);

	let error = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			const q = cats.join(',');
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
		const raw = localStorage.getItem('arxiv-reader:settings');
		if (raw) {
			const s = JSON.parse(raw);
			const loaded = (Array.isArray(s.cats) ? s.cats : String(s.cats ?? '').split(/[\s,]+/)) as string[];
			const clean = [...new Set(loaded.map((c) => String(c).trim()).filter((c) => ALL_CATEGORIES.some((k) => k.id === c)))];
			if (clean.length) cats = clean; // drops anything that isn't a real arXiv category (for example a half-typed one from an older version)
			keywords = s.keywords ?? keywords;
		}
		library.load();
		drive.autoConnect();
		onedrive.autoConnect();
		navigator.storage?.persist?.(); // ask the browser not to evict saved papers
		ready = true;
		load();
	});

	$effect(() => {
		library.rev; // re-run on every library change
		drive.schedulePush();
		onedrive.schedulePush();
	});

	$effect(() => {
		const s = JSON.stringify({ cats, keywords });
		if (ready) localStorage.setItem('arxiv-reader:settings', s);
	});

	function step(d: number) {
		const n = current + d;
		if (n >= 0 && n < shown.length) openId = shown[n].paper.id;
	}

	function onkey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (['INPUT', 'TEXTAREA'].includes(t.tagName)) return;
		if (e.key === 'Escape') openId = null;
		else if (e.key === 'j') { if (open) step(1); else openId = shown[0]?.paper.id ?? null; }
		else if (e.key === 'k') step(-1);
	}

	const fmt = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<svelte:window onkeydown={onkey} />

<svelte:head><title>The Daily Preprint</title></svelte:head>

<div class="mx-auto max-w-5xl px-5 pb-24">
	<header class="border-b-[3px] border-double border-ink pt-8 pb-4 text-center">
		<h1 class="font-serif text-4xl font-bold tracking-tight sm:text-5xl">
			The Daily <span class="text-arxiv">Preprint</span>
		</h1>
		<p class="mt-2 text-xs tracking-widest text-muted uppercase">{today}</p>
		<nav class="mt-4 flex justify-center gap-6 text-xs font-semibold tracking-widest uppercase">
			<button onclick={() => (view = 'feed')} class={view === 'feed' ? 'text-arxiv' : 'text-muted hover:text-ink'}>Today</button>
			<button onclick={() => (view = 'library')} class={view === 'library' ? 'text-arxiv' : 'text-muted hover:text-ink'}>Library · {library.ids.length}</button>
		</nav>
		{#if view === 'feed'}<button onclick={() => (swiping = true)} disabled={loading || !shown.length}
			class="mt-4 rounded-full bg-arxiv px-5 py-2 text-xs font-semibold tracking-widest text-white uppercase disabled:opacity-40">
			Browse {shown.length}
		</button>{/if}
	</header>

	{#if view === 'library'}
		<div class="mt-8"><Library onread={(p) => (openId = p.id)} /></div>
	{:else}
	<div class="mt-8 grid gap-10 md:grid-cols-[15rem_1fr]">
		<aside class="space-y-6 text-sm md:sticky md:top-6 md:self-start">
			<AiFilter onapply={(f) => {
				keywords = [...f.include, ...f.exclude.map((x) => `-${x}`)].join(', ');
				if (f.categories.length) { cats = f.categories; load(); }
			}} />
			<div>
				<span class="mb-1 block text-xs font-semibold tracking-widest text-muted uppercase">Categories</span>
				<CategoryPicker bind:value={cats} onchange={load} />
			</div>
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
								<button onclick={() => (openId = r.paper.id)} class="text-left hover:text-arxiv">{r.paper.title}</button>
							</h2>
							<p class="mt-1 text-sm text-muted">{r.paper.authors.slice(0, 4).join(', ')}{r.paper.authors.length > 4 ? ' et al.' : ''}</p>
							<p class="mt-2 line-clamp-3 font-serif text-[15px] leading-relaxed text-ink/90">{r.paper.abstract}</p>
							<div class="mt-3 flex gap-4 text-xs font-semibold tracking-wide uppercase">
								<button onclick={() => (openId = r.paper.id)} class="text-arxiv hover:underline">Read</button>
								<a href={r.paper.pdf} target="_blank" rel="noreferrer" class="text-muted hover:text-ink">PDF</a>
								<ProjectPicker paper={r.paper} align="left" />
								<button onclick={() => library.toggle(r.paper)} class={library.has(r.paper.id) ? 'text-arxiv' : 'text-muted hover:text-ink'}>{library.has(r.paper.id) ? '★ Saved' : '☆ Save'}</button>
								<a href={r.paper.url} target="_blank" rel="noreferrer" class="text-muted hover:text-ink">Abstract</a>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</main>
	</div>
	{/if}
	<footer class="mt-16 border-t border-rule pt-4 text-center text-xs text-muted">
		Thank you to arXiv for use of its open access interoperability. Not affiliated with or endorsed by arXiv.
	</footer>
</div>

{#if open}
	<section class="fixed inset-0 z-20 flex flex-col bg-paper md:left-auto md:w-[min(56rem,62vw)] md:border-l md:border-ink md:shadow-2xl" aria-label="Reader">
		<div class="flex items-center gap-3 border-b border-rule px-4 py-3">
			<button onclick={() => (openId = null)} class="text-xl leading-none text-muted hover:text-ink" aria-label="Close">×</button>
			<div class="min-w-0 flex-1">
				<p class="truncate font-serif font-bold">{open.title}</p>
				<p class="truncate text-xs text-muted">{open.authors.slice(0, 3).join(', ')} · arXiv:{open.id}</p>
			</div>
			<ProjectPicker paper={open} />
			<button onclick={() => library.toggle(open)} class="px-1 text-lg leading-none {library.has(open.id) ? 'text-arxiv' : 'text-muted hover:text-ink'}" aria-label="Save">{library.has(open.id) ? '★' : '☆'}</button>
			<button onclick={() => step(-1)} disabled={current <= 0} class="px-2 text-muted hover:text-ink disabled:opacity-30" aria-label="Previous paper">↑</button>
			<button onclick={() => step(1)} disabled={current < 0 || current >= shown.length - 1} class="px-2 text-muted hover:text-ink disabled:opacity-30" aria-label="Next paper">↓</button>
			<a href={open.pdf} target="_blank" rel="noreferrer" class="text-xs font-semibold tracking-wide text-arxiv uppercase hover:underline">Open ↗</a>
		</div>
		<iframe title={open.title} src={open.pdf} class="w-full flex-1 bg-white"></iframe>
		<p class="border-t border-rule px-4 py-2 text-xs text-muted">If the PDF doesn't appear, your browser blocked embedding. Use "Open". Shortcuts: j next · k previous · Esc close</p>
	</section>
{/if}

{#if swiping}
	<Swipe papers={shown.map((r) => r.paper)} matched={Object.fromEntries(shown.map((r) => [r.paper.id, r.matched]))} saved={library.ids}
		ontoggle={(p) => library.toggle(p)}
		onread={(p) => (openId = p.id)}
		onclose={() => (swiping = false)} />
{/if}
