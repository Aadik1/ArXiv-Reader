<script lang="ts">
	import type { Paper } from './types.ts';
	import ProjectPicker from './ProjectPicker.svelte';

	let { papers, matched, saved, startId, ontoggle, onread, ondismiss, onposition, onclose }: {
		papers: Paper[];
		matched: Record<string, string[]>;
		saved: string[];
		startId: string | null;
		ontoggle: (p: Paper) => void;
		onread: (p: Paper) => void;
		ondismiss: (p: Paper) => void;
		onposition: (id: string) => void;
		onclose: () => void;
	} = $props();

	// We follow the current paper by id, so the list changing underneath (a dismissal, a reload) doesn't move you.
	// svelte-ignore state_referenced_locally
	let curId = $state(startId);
	let lastIndex = 0;
	const i = $derived.by(() => {
		const at = papers.findIndex((p) => p.id === curId);
		return at >= 0 ? at : Math.min(lastIndex, Math.max(papers.length - 1, 0));
	});
	$effect(() => {
		lastIndex = i;
		if (papers[i]) onposition(papers[i].id);
	});
	let dx = $state(0); // live drag offset in px
	let w = $state(400); // width of the stage
	let dragging = $state(false);
	let settling = $state(false); // animating after release
	let startX = 0;
	let lastX = 0;
	let lastT = 0;
	let vx = 0;
	let moved = false;

	const card = $derived(papers[i]);
	const isSaved = $derived(!!card && saved.includes(card.id));
	// Cards sit side by side in a strip: previous, current, next.
	const slots = $derived([-1, 0, 1].map((k) => ({ k, p: papers[i + k] })));

	function down(e: PointerEvent) {
		if (settling) return;
		dragging = true;
		moved = false;
		startX = lastX = e.clientX;
		lastT = e.timeStamp;
		vx = 0;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		let d = e.clientX - startX;
		const atStart = i === 0 && d > 0;
		const atEnd = i === papers.length - 1 && d < 0;
		if (atStart || atEnd) d *= 0.3; // rubber band at the ends
		dx = d;
		if (Math.abs(d) > 6) moved = true;
		const dt = e.timeStamp - lastT;
		if (dt > 0) vx = (e.clientX - lastX) / dt;
		lastX = e.clientX;
		lastT = e.timeStamp;
	}
	function up() {
		if (!dragging) return;
		dragging = false;
		if (!moved) {
			dx = 0;
			if (card) onread(card);
			return;
		}
		const fast = Math.abs(vx) > 0.5;
		if ((dx < -w * 0.2 || (fast && vx < 0)) && dx < 0) go(1);
		else if ((dx > w * 0.2 || (fast && vx > 0)) && dx > 0) go(-1);
		else go(0);
	}

	function go(d: number) {
		const n = i + d;
		if (settling || n < 0 || n >= papers.length) d = 0;
		settling = true;
		dx = -d * w; // glide the strip to the target card
		setTimeout(() => {
			// the target card is now centred; re-centre the strip on it without any visible change
			settling = false;
			if (papers[i + d]) curId = papers[i + d].id;
			dx = 0;
		}, 260);
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') go(1);
		else if (e.key === 'ArrowLeft') go(-1);
		else if (e.key === 's' && card) ontoggle(card);
		else if (e.key === 'x' && card) ondismiss(card);
	}
</script>

<svelte:window onkeydown={key} />

<div class="fixed inset-0 z-10 flex flex-col bg-paper">
	<div class="flex items-center justify-between px-5 py-4">
		<button onclick={onclose} class="text-sm text-muted hover:text-ink">← Back to list</button>
		<span class="text-xs tracking-widest text-muted uppercase">{i + 1} / {papers.length}</span>
	</div>

	<div class="relative flex-1 overflow-hidden" bind:clientWidth={w}>
		<div
			role="presentation"
			class="absolute inset-0 touch-pan-y select-none"
			style:transform="translate3d({dx}px,0,0)"
			style:transition={settling ? 'transform 260ms cubic-bezier(0.22, 0.8, 0.3, 1)' : 'none'}
			style:will-change="transform"
			onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
		>
			{#each slots as { k, p } (k)}
				{#if p}
					<div class="absolute inset-0 flex items-center justify-center px-5" style:transform="translate3d({k * w}px,0,0)">
						<article class="max-h-full w-full max-w-md overflow-hidden rounded-sm border border-rule bg-card/80 p-6 shadow-lg">
							<p class="flex flex-wrap items-center gap-2 text-xs">
								<span class="font-semibold text-arxiv">{p.categories[0]}</span>
								{#each matched[p.id] ?? [] as m}<span class="rounded-full bg-arxiv/10 px-2 py-0.5 text-arxiv">{m}</span>{:else}<span class="text-muted">no keyword match</span>{/each}
							</p>
							<h2 class="mt-2 font-serif text-2xl leading-snug font-bold">{p.title}</h2>
							<p class="mt-2 text-sm text-muted">{p.authors.slice(0, 3).join(', ')}{p.authors.length > 3 ? ' et al.' : ''}</p>
							<p class="mt-4 line-clamp-[10] font-serif text-[15px] leading-relaxed">{p.abstract}</p>
						</article>
					</div>
				{/if}
			{/each}
		</div>
	</div>

	<div class="flex items-center justify-center gap-3 px-3 py-6 text-sm font-semibold tracking-wide uppercase">
		<button onclick={() => go(-1)} disabled={i === 0} class="rounded-full border border-rule px-5 py-3 text-muted hover:text-ink disabled:opacity-30">← Prev</button>
		<button onclick={() => card && ontoggle(card)}
			class="rounded-full px-5 py-3 {isSaved ? 'bg-arxiv text-white' : 'border border-arxiv text-arxiv'}">{isSaved ? '★ Saved' : '☆ Save'}</button>
		{#if card}<button onclick={() => card && ondismiss(card)} class="rounded-full border border-rule px-4 py-3 text-muted hover:text-ink" aria-label="Dismiss this paper">✕</button>{/if}
		{#if card}<ProjectPicker paper={card} up align="right" />{/if}
		<button onclick={() => go(1)} disabled={i >= papers.length - 1} class="rounded-full border border-rule px-5 py-3 text-muted hover:text-ink disabled:opacity-30">Next →</button>
	</div>
	<p class="pb-4 text-center text-xs text-muted">Swipe to browse · tap to read · S to save</p>
</div>
