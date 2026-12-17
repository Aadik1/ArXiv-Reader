<script lang="ts">
	import { CATEGORY_GROUPS, nameOf } from './categories.ts';

	let { value = $bindable<string[]>([]), onchange }: { value: string[]; onchange?: () => void } = $props();

	let openMenu = $state(false);
	let q = $state('');
	let root: HTMLDivElement;

	const groups = $derived(
		CATEGORY_GROUPS.map((g) => ({
			...g,
			items: g.items.filter((i) => {
				const t = q.trim().toLowerCase();
				return !t || i.id.toLowerCase().includes(t) || i.name.toLowerCase().includes(t);
			})
		})).filter((g) => g.items.length)
	);

	const MAX = 8; // the feed endpoint fetches at most 8 categories
	let timer: ReturnType<typeof setTimeout>;

	function toggle(id: string) {
		if (!value.includes(id) && value.length >= MAX) return;
		value = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
		clearTimeout(timer);
		timer = setTimeout(() => onchange?.(), 500); // wait for a burst of ticks to finish
	}

	function outside(e: MouseEvent) {
		if (openMenu && root && !root.contains(e.target as Node)) openMenu = false;
	}
</script>

<svelte:window onclick={outside} onkeydown={(e) => e.key === 'Escape' && (openMenu = false)} />

<div bind:this={root} class="relative">
	<div class="flex flex-wrap gap-1.5">
		{#each value as id (id)}
			<span class="inline-flex items-center gap-1 rounded-full bg-arxiv/10 py-0.5 pr-1 pl-2.5 text-xs text-arxiv" title={nameOf(id)}>
				{id}
				<button onclick={() => toggle(id)} class="px-1 leading-none hover:text-ink" aria-label="Remove {id}">×</button>
			</span>
		{/each}
	</div>
	<button onclick={() => (openMenu = !openMenu)} aria-expanded={openMenu}
		class="mt-2 flex w-full items-center justify-between rounded-sm border border-rule bg-white/60 px-3 py-2 text-left text-sm hover:border-arxiv">
		<span class="text-muted">{value.length ? 'Add or remove categories' : 'Choose categories'}</span>
		<span class="text-xs text-muted">▾</span>
	</button>

	{#if value.length >= MAX}<p class="mt-1 text-xs text-muted">Up to {MAX} categories.</p>{/if}
	{#if openMenu}
		<div class="absolute z-30 mt-1 w-full min-w-64 rounded-sm border border-rule bg-paper shadow-xl">
			<input bind:value={q} placeholder="Search, e.g. quantum or cs.LG"
				class="w-full border-b border-rule bg-transparent px-3 py-2 text-sm focus:outline-none" />
			<div class="max-h-80 overflow-y-auto py-1">
				{#each groups as g (g.group)}
					<p class="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-widest text-muted uppercase">{g.group}</p>
					{#each g.items as it (it.id)}
						<label class="flex cursor-pointer items-start gap-2 px-3 py-1.5 text-sm hover:bg-black/5">
							<input type="checkbox" class="mt-1 accent-arxiv" checked={value.includes(it.id)} disabled={!value.includes(it.id) && value.length >= MAX} onchange={() => toggle(it.id)} />
							<span><span class="font-semibold">{it.name}</span> <span class="text-xs text-muted">{it.id}</span></span>
						</label>
					{/each}
				{:else}
					<p class="px-3 py-4 text-sm text-muted">No match. Try another word.</p>
				{/each}
			</div>
		</div>
	{/if}
</div>
