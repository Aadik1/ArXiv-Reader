<script lang="ts">
	import type { Paper } from './types.ts';

	let { papers, matched, saved, ontoggle, onread, onclose }: {
		papers: Paper[];
		matched: Record<string, string[]>;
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
		if (busy) return;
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
	let anim = $state(false); // true while the card is flying off or settling in
	let fade = $state(1);
	let busy = false;

	const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

	async function go(d: number) {
		const n = i + d;
		if (busy || n < 0 || n >= papers.length) {
			dx = 0; // bounce back at either end
			return;
		}
		busy = true;
		// 1. fly off in the direction of travel
		anim = true;
		dx = -d * Math.min(window.innerWidth, 500);
		fade = 0;
		await new Promise((r) => setTimeout(r, 180));
		// 2. swap content and park the new card on the opposite side, invisible, no transition
		anim = false;
		i = n;
		dx = d * 60;
		await frame();
		// 3. glide into place
		anim = true;
		dx = 0;
		fade = 1;
		await new Promise((r) => setTimeout(r, 220));
		anim = false;
		busy = false;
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
				style:opacity={fade}
				style:transition={anim ? 'transform 0.2s ease-out, opacity 0.2s ease-out' : start === null && dx === 0 ? 'transform 0.2s ease-out' : 'none'}
				onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
			>
				<p class="flex flex-wrap items-center gap-2 text-xs"><span class="font-semibold text-arxiv">{card.categories[0]}</span>
					{#each matched[card.id] ?? [] as m}<span class="rounded-full bg-arxiv/10 px-2 py-0.5 text-arxiv">{m}</span>{:else}<span class="text-muted">no keyword match</span>{/each}</p>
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
