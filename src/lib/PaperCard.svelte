<script lang="ts">
	import ProjectPicker from './ProjectPicker.svelte';
	import { library } from './library.svelte.ts';
	import { seen } from './seen.svelte.ts';
	import type { Ranked } from './bm25.ts';

	let { r, active = false, onopen, onauthor, onsimilar }: {
		r: Ranked;
		active?: boolean;
		onopen: (id: string) => void;
		onauthor: (name: string) => void;
		onsimilar: (id: string) => void;
	} = $props();

	const p = $derived(r.paper);
	const isNew = $derived(seen.isNew(p.id, p.published));
	const fmt = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<li id="p-{p.id}" class="py-5 sm:py-6 {seen.isRead(p.id) ? 'opacity-60' : ''} {active ? '-ml-3 border-l-2 border-arxiv pl-[0.625rem]' : ''}">
	<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
		{#if isNew}<span class="rounded-sm bg-arxiv px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">New</span>{/if}
		<span class="font-semibold text-arxiv">{p.categories[0]}</span>
		<span>·</span><span>{fmt(p.published)}</span>
		{#each r.matched as m}
			<span class="rounded-full bg-arxiv/10 px-2 py-0.5 text-arxiv">{m}</span>
		{/each}
	</div>
	<h2 class="mt-1 font-serif text-xl leading-snug font-bold sm:text-2xl">
		<button onclick={() => onopen(p.id)} class="text-left hover:text-arxiv">{p.title}</button>
	</h2>
	<p class="mt-1 text-sm text-muted">
		{#each p.authors.slice(0, 4) as a, i}<button onclick={() => onauthor(a)} class="hover:text-arxiv hover:underline">{a}</button>{i < Math.min(p.authors.length, 4) - 1 ? ', ' : ''}{/each}{p.authors.length > 4 ? ' et al.' : ''}
	</p>
	<p class="mt-2 line-clamp-3 font-serif text-[15px] leading-relaxed text-ink/90">{p.abstract}</p>
	<div class="mt-2 -ml-1 flex flex-wrap items-center gap-x-1 text-xs font-semibold tracking-wide uppercase">
		<button onclick={() => onopen(p.id)} class="px-1 py-2 text-arxiv hover:underline">Read</button>
		<button onclick={() => library.toggle(p)} class="px-1 py-2 {library.has(p.id) ? 'text-arxiv' : 'text-muted hover:text-ink'}">{library.has(p.id) ? '★ Saved' : '☆ Save'}</button>
		<span class="px-1 py-2"><ProjectPicker paper={p} align="left" /></span>
		<button onclick={() => onsimilar(p.id)} class="px-1 py-2 text-muted hover:text-ink">Similar</button>
		<button onclick={() => seen.dismiss(p.id)} class="px-1 py-2 text-muted hover:text-ink" aria-label="Dismiss this paper">Dismiss</button>
	</div>
</li>
