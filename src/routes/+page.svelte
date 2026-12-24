<script lang="ts">
	import { onMount } from 'svelte';
	import { rank, parseKeywords, tokenize } from '#lib/bm25.ts';
	import type { Paper } from '#lib/types.ts';
	import Swipe from '#lib/Swipe.svelte';
	import AiFilter from '#lib/AiFilter.svelte';
	import { ALL_CATEGORIES } from '#lib/categories.ts';
	import CategoryPicker from '#lib/CategoryPicker.svelte';
	import Help from '#lib/Help.svelte';
	import Library from '#lib/Library.svelte';
	import Onboarding from '#lib/Onboarding.svelte';
	import PdfReader from '#lib/PdfReader.svelte';
	import PaperCard from '#lib/PaperCard.svelte';
	import PrefsMenu from '#lib/PrefsMenu.svelte';
	import ProjectPicker from '#lib/ProjectPicker.svelte';
	import { library } from '#lib/library.svelte.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import { seen } from '#lib/seen.svelte.ts';
	import { drive } from '#lib/drive.svelte.ts';
	import { onedrive } from '#lib/onedrive.svelte.ts';

	let cats = $state<string[]>(['cond-mat.mes-hall', 'quant-ph']);
	let keywords = $state('electron-phonon, NEGF, quantum transport, -density functional');
	let papers = $state<Paper[]>([]);
	let source = $state('');
	let loading = $state(true);
	let error = $state('');
	let showAll = $state(false); // include papers with no keyword match
	let showDone = $state(false); // include papers you have read or dismissed
	let day = $state('all');
	let query = $state('');
	let similarId = $state<string | null>(null);
	let view = $state<'feed' | 'library'>('feed');
	let filtersOpen = $state(false);
	let openId = $state<string | null>(null);
	let swiping = $state(false);
	let browseId = $state<string | null>(null);
	let helpOpen = $state(false);
	let cursorId = $state<string | null>(null);
	let searchEl: HTMLInputElement | undefined = $state();
	let ready = false;

	const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

	// ---- what to show -------------------------------------------------------------
	const ranked = $derived(rank(papers, keywords));
	const hasKeywords = $derived(parseKeywords(keywords).include.length > 0);
	const similarTo = $derived(similarId ? (papers.find((p) => p.id === similarId) ?? null) : null);

	function similarList(p: Paper) {
		const words = [...new Set(tokenize(p.title).filter((w) => w.length > 3))].slice(0, 8);
		return rank(papers.filter((x) => x.id !== p.id), words.join(', ')).filter((r) => r.score > 0);
	}

	const q = $derived(query.trim().toLowerCase());
	const base = $derived.by(() => {
		if (similarTo) return similarList(similarTo);
		if (q) return ranked; // a search looks through everything fetched, not only keyword matches
		return hasKeywords && !showAll ? ranked.filter((r) => r.score > 0) : ranked;
	});
	const searched = $derived(
		q
			? base.filter((r) => {
					const hay = `${r.paper.title} ${r.paper.authors.join(' ')} ${r.paper.abstract}`.toLowerCase();
					return q.split(/\s+/).every((t) => hay.includes(t));
				})
			: base
	);
	const dayKey = (iso: string) => iso.slice(0, 10);
	const days = $derived.by(() => {
		const m = new Map<string, number>();
		for (const r of searched) m.set(dayKey(r.paper.published), (m.get(dayKey(r.paper.published)) ?? 0) + 1);
		return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);
	});
	const byDay = $derived(day === 'all' ? searched : searched.filter((r) => dayKey(r.paper.published) === day));
	const shown = $derived(
		showDone ? byDay : byDay.filter((r) => !seen.isDismissed(r.paper.id) && !seen.isRead(r.paper.id))
	);
	// Browse keeps papers you've read (so the card you are on doesn't vanish) but drops dismissed ones.
	const browseList = $derived(byDay.filter((r) => !seen.isDismissed(r.paper.id)));
	const doneCount = $derived(byDay.length - shown.length);
	const newCount = $derived(shown.filter((r) => seen.isNew(r.paper.id, r.paper.published)).length);

	const current = $derived(browseList.findIndex((r) => r.paper.id === openId));
	const open = $derived<Paper | null>(
		openId ? (papers.find((p) => p.id === openId) ?? library.papers[openId] ?? null) : null
	);

	const dayLabel = (d: string) => {
		const date = new Date(d + 'T12:00:00Z');
		const t = new Date().toISOString().slice(0, 10);
		const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
		if (d === t) return 'Today';
		if (d === y) return 'Yesterday';
		return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
	};

	// ---- loading ------------------------------------------------------------------
	async function load() {
		loading = true;
		error = '';
		try {
			const res = await fetch(`/api/papers?cats=${encodeURIComponent(cats.join(','))}`, { signal: AbortSignal.timeout(20000) });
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
		prefs.load();
		seen.load();
		const raw = localStorage.getItem('arxiv-reader:settings');
		if (raw) {
			try {
				const s = JSON.parse(raw);
				const loaded = (Array.isArray(s.cats) ? s.cats : String(s.cats ?? '').split(/[\s,]+/)) as string[];
				const clean = [...new Set(loaded.map((c) => String(c).trim()).filter((c) => ALL_CATEGORIES.some((k) => k.id === c)))];
				if (clean.length) cats = clean; // drops anything that isn't a real arXiv category
				keywords = s.keywords ?? keywords;
				browseId = s.browseId ?? null;
			} catch {
				/* ignore corrupt settings */
			}
		}
		library.load();
		drive.autoConnect();
		onedrive.autoConnect();
		navigator.storage?.persist?.();
		ready = true;
		load();
		const stamp = setInterval(() => seen.touch(), 5 * 60 * 1000);
		// An installed app can stay alive for days, so fetch again when you come back to it after a while.
		let loadedAt = Date.now();
		const wake = () => {
			if (document.visibilityState !== 'visible' || Date.now() - loadedAt < 15 * 60 * 1000 || loading) return;
			loadedAt = Date.now();
			seen.load();
			load();
		};
		document.addEventListener('visibilitychange', wake);
		return () => {
			clearInterval(stamp);
			document.removeEventListener('visibilitychange', wake);
		};
	});

	$effect(() => {
		library.rev;
		drive.schedulePush();
		onedrive.schedulePush();
	});

	$effect(() => {
		const s = JSON.stringify({ cats, keywords, browseId });
		if (ready) localStorage.setItem('arxiv-reader:settings', s);
	});

	// ---- overlays and the phone's Back gesture --------------------------------------
	// Opening the reader or browse adds a history entry, so Back (or an edge swipe) closes it instead of leaving the app.
	let depth = 0;
	function pushOverlay() {
		history.pushState({ overlay: true }, '');
		depth++;
	}
	function closeTop() {
		if (helpOpen) helpOpen = false;
		else if (openId) openId = null;
		else if (swiping) swiping = false;
	}
	function back() {
		if (depth > 0) history.back();
		else closeTop();
	}
	function onpopstate() {
		if (depth > 0) {
			depth--;
			closeTop();
		}
	}
	function openPaper(id: string) {
		if (!openId) pushOverlay();
		openId = id;
		seen.markRead(id);
	}
	function openHelp() {
		helpOpen = true;
		pushOverlay();
	}
	function startBrowse() {
		// Resume where you were, unless there are new papers before that point: start at the first of those.
		const at = browseList.findIndex((r) => r.paper.id === browseId);
		const firstNew = browseList.findIndex((r) => seen.isNew(r.paper.id, r.paper.published));
		if (firstNew >= 0 && (at < 0 || firstNew < at)) browseId = browseList[firstNew].paper.id;
		swiping = true;
		pushOverlay();
	}

	function step(d: number) {
		const n = current + d;
		if (n >= 0 && n < browseList.length) {
			openId = browseList[n].paper.id;
			seen.markRead(openId);
		}
	}

	function setAuthor(name: string) {
		similarId = null;
		query = name;
		day = 'all';
		view = 'feed';
		scrollTo({ top: 0, behavior: 'smooth' });
	}
	function setSimilar(id: string) {
		query = '';
		day = 'all';
		similarId = id;
		scrollTo({ top: 0, behavior: 'smooth' });
	}

	const cursorIndex = $derived(shown.findIndex((r) => r.paper.id === cursorId));
	function moveCursor(d: number) {
		if (!shown.length) return;
		const n = Math.min(Math.max((cursorIndex < 0 ? (d > 0 ? -1 : shown.length) : cursorIndex) + d, 0), shown.length - 1);
		cursorId = shown[n].paper.id;
		document.getElementById('p-' + cursorId)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
	}
	const focusedPaper = $derived(open ?? (shown[cursorIndex]?.paper ?? null));

	function onkey(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const t = e.target as HTMLElement;
		if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable) {
			if (e.key === 'Escape') (t as HTMLElement).blur();
			return;
		}
		if (!prefs.onboarded) return;
		const k = e.key;
		if (k === 'Escape') back();
		else if (k === '?') { if (helpOpen) back(); else openHelp(); }
		else if (helpOpen) return;
		else if (swiping && !open) return; // the browse cards handle their own keys
		else if (k === 'j') { if (open) step(1); else moveCursor(1); }
		else if (k === 'k') { if (open) step(-1); else moveCursor(-1); }
		else if ((k === 'Enter' || k === 'o') && !open && focusedPaper) openPaper(focusedPaper.id);
		else if (k === 's' && focusedPaper) library.toggle(focusedPaper);
		else if (k === 'x' && !open && focusedPaper) seen.dismiss(focusedPaper.id);
		else if (k === 'b' && !open && view === 'feed' && browseList.length) startBrowse();
		else if (k === 't' && !open) view = 'feed';
		else if (k === 'l' && !open) view = 'library';
		else if (k === '/' && view === 'feed') { e.preventDefault(); searchEl?.focus(); }
	}
</script>

<svelte:window onkeydown={onkey} {onpopstate} />

<svelte:head><title>The Daily Preprint</title></svelte:head>

<div class="mx-auto max-w-5xl px-4 pb-36 sm:px-5 md:pb-24">
	<header class="safe-top border-b-[3px] border-double border-ink pt-5 pb-3 text-center md:pt-8 md:pb-4">
		<h1 class="font-serif text-3xl font-bold tracking-tight sm:text-5xl">
			The Daily <span class="text-arxiv">Preprint</span>
		</h1>
		<p class="mt-1 text-[11px] tracking-widest text-muted uppercase sm:text-xs">{today}</p>
		<div class="mt-3 hidden items-center justify-center gap-6 text-xs font-semibold tracking-widest uppercase md:flex">
			<button onclick={() => (view = 'feed')} class={view === 'feed' ? 'text-arxiv' : 'text-muted hover:text-ink'}>Today</button>
			<button onclick={() => (view = 'library')} class={view === 'library' ? 'text-arxiv' : 'text-muted hover:text-ink'}>Library · {library.ids.length}</button>
			<PrefsMenu onhelp={openHelp} />
		</div>
		{#if view === 'feed'}
			<button onclick={startBrowse} disabled={loading || !browseList.length}
				class="mt-3 hidden rounded-full bg-arxiv px-5 py-2 text-xs font-semibold tracking-widest text-white uppercase disabled:opacity-40 md:inline-block">
				Browse {browseList.length}
			</button>
		{/if}
	</header>

	{#if view === 'library'}
		<div class="mt-6 md:mt-8"><Library onread={(p) => openPaper(p.id)} /></div>
	{:else}
		<button onclick={() => (filtersOpen = !filtersOpen)} aria-expanded={filtersOpen}
			class="mt-4 flex w-full items-center justify-between rounded-sm border border-rule px-4 py-3 text-xs font-semibold tracking-widest uppercase md:hidden">
			<span>Filters · {cats.length} {cats.length === 1 ? 'category' : 'categories'}</span><span>{filtersOpen ? '▴' : '▾'}</span>
		</button>

		<div class="mt-4 grid gap-8 md:mt-8 md:grid-cols-[15rem_1fr] md:gap-10">
			<aside class="space-y-6 text-sm md:sticky md:top-6 md:block md:self-start {filtersOpen ? 'block' : 'hidden'}">
				<AiFilter onapply={(f) => {
					keywords = [...f.include, ...f.exclude.map((x) => `-${x}`)].join(', ');
					if (f.categories.length) { cats = f.categories; load(); }
					similarId = null;
				}} />
				<div>
					<span class="mb-1 block text-xs font-semibold tracking-widest text-muted uppercase">Categories</span>
					<CategoryPicker bind:value={cats} onchange={load} />
				</div>
				<label class="block">
					<span class="mb-1 block text-xs font-semibold tracking-widest text-muted uppercase">Keywords</span>
					<textarea bind:value={keywords} rows="5"
						class="w-full rounded-sm border border-rule bg-card/60 px-3 py-2 text-base focus:border-arxiv focus:outline-none md:text-sm"></textarea>
					<span class="mt-1 block text-xs text-muted">Comma separated. Prefix with <code>-</code> to exclude.</span>
				</label>
				<label class="flex items-center gap-2 py-1 text-xs">
					<input type="checkbox" bind:checked={showAll} class="size-4 accent-arxiv" />
					Show papers with no keyword match
				</label>
				{#if source === 'sample'}
					<p class="border-l-2 border-arxiv pl-3 text-xs text-muted">Couldn't reach arXiv, so these are placeholder papers.</p>
				{/if}
			</aside>

			<main class="min-w-0">
				<input type="search" bind:this={searchEl} bind:value={query} placeholder="Search titles, authors, abstracts" enterkeyhint="search"
					class="mb-3 w-full rounded-sm border border-rule bg-card/60 px-3 py-2.5 text-base focus:border-arxiv focus:outline-none md:text-sm" />

				{#if similarTo}
					<p class="mb-3 flex items-start justify-between gap-3 border-l-2 border-arxiv pl-3 text-sm">
						<span>Similar to <i class="font-serif">{similarTo.title}</i></span>
						<button onclick={() => (similarId = null)} class="shrink-0 font-semibold text-arxiv underline">Clear</button>
					</p>
				{/if}

				{#if days.length > 1}
					<div class="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
						{#each [['all', searched.length], ...days] as [d, n] (d)}
							<button onclick={() => (day = String(d))}
								class="shrink-0 rounded-full border px-3 py-1.5 text-xs {day === d ? 'border-arxiv bg-arxiv text-white' : 'border-rule text-muted hover:text-ink'}">
								{d === 'all' ? 'All days' : dayLabel(String(d))} · {n}
							</button>
						{/each}
					</div>
				{/if}

				{#if loading}
					<p class="font-serif text-muted italic">Fetching today's papers…</p>
				{:else if error && papers.length === 0}
					<p class="border-l-2 border-arxiv pl-3 text-sm">Couldn't load papers: {error}
						<button onclick={load} class="ml-2 font-semibold text-arxiv underline">Retry</button></p>
				{:else}
					<p class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tracking-widest text-muted uppercase">
						<span>{shown.length} of {papers.length} papers{newCount ? ` · ${newCount} new` : ''}</span>
						{#if doneCount > 0 || showDone}
							<button onclick={() => (showDone = !showDone)} class="font-semibold text-arxiv normal-case tracking-normal underline">
								{showDone ? 'Hide read and dismissed' : `${doneCount} read or dismissed hidden · show`}
							</button>
						{/if}
					</p>
					<ol class="divide-y divide-rule border-t border-rule">
						{#each shown as r (r.paper.id)}
							<PaperCard {r} active={r.paper.id === cursorId} onopen={openPaper} onauthor={setAuthor} onsimilar={setSimilar} />
						{:else}
							<li class="py-10 font-serif text-muted italic">
								{q ? 'No papers match that search.' : 'Nothing new here. Try showing papers with no keyword match, or another day.'}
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

<!-- Phone bottom bar -->
<nav class="safe-bottom fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-paper/95 backdrop-blur md:hidden" aria-label="Main">
	<div class="mx-auto grid max-w-md grid-cols-4 text-[11px] font-semibold tracking-widest uppercase">
		<button onclick={() => { view = 'feed'; scrollTo({ top: 0 }); }} class="py-3.5 {view === 'feed' ? 'text-arxiv' : 'text-muted'}">Today</button>
		<button onclick={() => { view = 'feed'; startBrowse(); }} disabled={loading || !browseList.length} class="py-3.5 text-arxiv disabled:opacity-40">Browse</button>
		<button onclick={() => { view = 'library'; scrollTo({ top: 0 }); }} class="py-3.5 {view === 'library' ? 'text-arxiv' : 'text-muted'}">Library{library.ids.length ? ` ${library.ids.length}` : ''}</button>
		<PrefsMenu up onhelp={openHelp} />
	</div>
</nav>

{#if open}
	<section class="safe-top safe-bottom fixed inset-0 z-20 flex flex-col bg-paper md:left-auto md:w-[min(56rem,62vw)] md:border-l md:border-ink md:shadow-2xl" aria-label="Reader">
		<div class="flex items-center gap-1 border-b border-rule px-2 py-2 sm:gap-3 sm:px-4 sm:py-3">
			<button onclick={back} class="px-3 py-1 text-2xl leading-none text-muted hover:text-ink" aria-label="Close">×</button>
			<div class="min-w-0 flex-1">
				<p class="truncate font-serif text-sm font-bold sm:text-base">{open.title}</p>
				<p class="truncate text-xs text-muted">{open.authors.slice(0, 3).join(', ')} · arXiv:{open.id}</p>
			</div>
			<ProjectPicker paper={open} />
			<button onclick={() => library.toggle(open)} class="px-2 text-xl leading-none {library.has(open.id) ? 'text-arxiv' : 'text-muted hover:text-ink'}" aria-label="Save">{library.has(open.id) ? '★' : '☆'}</button>
			<button onclick={() => step(-1)} disabled={current <= 0} class="px-2 text-muted hover:text-ink disabled:opacity-30" aria-label="Previous paper">↑</button>
			<button onclick={() => step(1)} disabled={current < 0 || current >= browseList.length - 1} class="px-2 text-muted hover:text-ink disabled:opacity-30" aria-label="Next paper">↓</button>
			<a href={open.pdf} target="_blank" rel="noreferrer" class="px-2 text-xs font-semibold tracking-wide text-arxiv uppercase hover:underline">Open ↗</a>
		</div>
		{#key open.id}<PdfReader id={open.id} />{/key}
	</section>
{/if}

{#if swiping}
	<Swipe papers={browseList.map((r) => r.paper)} matched={Object.fromEntries(browseList.map((r) => [r.paper.id, r.matched]))}
		saved={library.ids} startId={browseId}
		ontoggle={(p) => library.toggle(p)}
		onread={(p) => openPaper(p.id)}
		ondismiss={(p) => seen.dismiss(p.id)}
		onposition={(id) => (browseId = id)}
		onclose={back} />
{/if}

{#if helpOpen}
	<Help onclose={back} />
{/if}

{#if !prefs.onboarded}
	<Onboarding bind:cats
		onapply={(f) => { keywords = [...f.include, ...f.exclude.map((x) => `-${x}`)].join(', '); if (f.categories.length) cats = f.categories; }}
		ondone={() => { prefs.set({ onboarded: true }); load(); }} />
{/if}
