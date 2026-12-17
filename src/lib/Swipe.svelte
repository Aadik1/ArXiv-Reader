<script lang="ts">
	import type { Paper } from './types.ts';

	let { papers, onsave, onskip, onread, onclose }: {
		papers: Paper[];
		onsave: (p: Paper) => void;
		onskip: (p: Paper) => void;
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
		if (dx > THRESH) decide(true);
		else if (dx < -THRESH) decide(false);
		else if (!moved && card) onread(card);
		dx = 0;
	}
	function decide(save: boolean) {
		if (!card) return;
		(save ? onsave : onskip)(card);
		i++;
		dx = 0;
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') decide(true);
		else if (e.key === 'ArrowLeft') decide(false);
		else if (e.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={key} />

<div class="fixed inset-0 z-10 flex flex-col bg-paper">
	<div class="flex items-center justify-between px-5 py-4">
		<button onclick={onclose} class="text-sm text-muted hover:text-ink">← Back to list</button>
		<span class="text-xs tracking-widest text-muted uppercase">{Math.min(i + 1, papers.length)} / {papers.length}</span>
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
				{#if dx > 40}<span class="absolute top-6 right-8 rotate-6 border-2 border-arxiv px-2 font-bold text-arxiv uppercase">Save</span>{/if}
				{#if dx < -40}<span class="absolute top-6 left-8 -rotate-6 border-2 border-muted px-2 font-bold text-muted uppercase">Skip</span>{/if}
			</article>
		{:else}
			<p class="font-serif text-lg text-muted italic">You're all caught up.</p>
		{/if}
	</div>

	<div class="flex items-center justify-center gap-6 px-5 py-6 text-sm font-semibold tracking-wide uppercase">
		<button onclick={() => decide(false)} class="rounded-full border border-rule px-6 py-3 text-muted hover:text-ink">← Skip</button>
		<button onclick={() => decide(true)} class="rounded-full bg-arxiv px-6 py-3 text-white">Save →</button>
	</div>
	<p class="pb-4 text-center text-xs text-muted">Swipe right to save, left to skip, tap to read</p>
</div>
