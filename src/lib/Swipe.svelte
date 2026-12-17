<script lang="ts">
	import type { Paper } from './types.ts';

	let { papers, saved, ontoggle, onread, onclose }: {
		papers: Paper[];
		saved: string[];
		ontoggle: (p: Paper) => void;
		onread: (p: Paper) => void;
		onclose: () => void;
	} = $props();

	let i = $state(0);
	let dx = $state(0);
	let start = $state<number | null>(null);
	let moved = false;
	const card = $derived(papers[i]);
	const THRESH = 100;

	function down(e: PointerEvent) {
		start = e.clientX;
		moved = false;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (start === null) return;
		dx = e.clientX - start;
		if (Math.abs(dx) > 6) moved = true;
	}
	function up() {
		if (start === null) return;
		start = null;
		if (dx < -THRESH) go(1);
		else if (dx > THRESH) go(-1);
		else if (!moved && card) onread(card);
		dx = 0;
	}
	function go(d: number) {
		const n = i + d;
		if (n >= 0 && n < papers.length) i = n;
		dx = 0;
	}
	const isSaved = $derived(!!card && saved.includes(card.id));
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') go(1);
		else if (e.key === 'ArrowLeft') go(-1);
		else if (e.key === 's' && card) ontoggle(card);
		else if (e.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={key} />

<div class="fixed inset-0 z-10 flex flex-col bg-paper">
	<div class="flex items-center justify-between px-5 py-4">
		<button onclick={onclose} class="text-sm text-muted hover:text-ink">← Back to list</button>
		<span class="text-xs tracking-widest text-muted uppercase">{i + 1} / {papers.length}</span>
	</div>

	<div class="relative flex flex-1 items-center justify-center overflow-hidden px-5">
		{#if card}
			<article
				class="w-full max-w-md touch-pan-y rounded-sm border border-rule bg-white/70 p-6 shadow-lg select-none"
				style:transform="translateX({dx}px) rotate({dx / 25}deg)"
				style:transition={start === null ? 'transform 0.2s' : 'none'}
				onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
			>
				<p class="text-xs font-semibold text-arxiv">{card.categories[0]}</p>
				<h2 class="mt-2 font-serif text-2xl leading-snug font-bold">{card.title}</h2>
				<p class="mt-2 text-sm text-muted">{card.authors.slice(0, 3).join(', ')}{card.authors.length > 3 ? ' et al.' : ''}</p>
				<p class="mt-4 line-clamp-[10] font-serif text-[15px] leading-relaxed">{card.abstract}</p>
			</article>
		{:else}
			<p class="font-serif text-lg text-muted italic">No papers to show.</p>
		{/if}
	</div>

	<div class="flex items-center justify-center gap-4 px-5 py-6 text-sm font-semibold tracking-wide uppercase">
		<button onclick={() => go(-1)} disabled={i === 0} class="rounded-full border border-rule px-5 py-3 text-muted hover:text-ink disabled:opacity-30">← Prev</button>
		<button onclick={() => card && ontoggle(card)}
			class="rounded-full px-5 py-3 {isSaved ? 'bg-arxiv text-white' : 'border border-arxiv text-arxiv'}">{isSaved ? '★ Saved' : '☆ Save'}</button>
		<button onclick={() => go(1)} disabled={i >= papers.length - 1} class="rounded-full border border-rule px-5 py-3 text-muted hover:text-ink disabled:opacity-30">Next →</button>
	</div>
	<p class="pb-4 text-center text-xs text-muted">Swipe left for next, right for previous · tap to read · S to save</p>
</div>
