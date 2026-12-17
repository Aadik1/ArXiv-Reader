<script lang="ts">
	import { prefs } from './prefs.svelte.ts';
	import { seen } from './seen.svelte.ts';

	let { up = false, onhelp }: { up?: boolean; onhelp?: () => void } = $props();
	let openMenu = $state(false);
	let root: HTMLDivElement;

	const themes = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']] as const;
	const sizes = [['s', 'A'], ['m', 'A'], ['l', 'A']] as const;
</script>

<svelte:window onclick={(e) => { if (openMenu && root && !root.contains(e.target as Node)) openMenu = false; }} />

<div bind:this={root} class="relative">
	<button onclick={() => (openMenu = !openMenu)} aria-label="Appearance" aria-expanded={openMenu}
		class="px-3 py-2 text-sm font-semibold tracking-wide {openMenu ? 'text-arxiv' : 'text-muted hover:text-ink'}">Aa</button>
	{#if openMenu}
		<div class="absolute right-0 z-40 w-56 rounded-sm border border-rule bg-paper p-3 text-sm shadow-xl {up ? 'bottom-full mb-2' : 'mt-2'}">
			<p class="mb-1 text-[11px] font-semibold tracking-widest text-muted uppercase">Theme</p>
			<div class="flex overflow-hidden rounded-sm border border-rule">
				{#each themes as [v, label]}
					<button onclick={() => prefs.set({ theme: v })} class="flex-1 py-2 text-xs {prefs.theme === v ? 'bg-arxiv text-white' : 'hover:bg-ink/5'}">{label}</button>
				{/each}
			</div>
			<p class="mt-3 mb-1 text-[11px] font-semibold tracking-widest text-muted uppercase">Text size</p>
			<div class="flex overflow-hidden rounded-sm border border-rule">
				{#each sizes as [v, label], i}
					<button onclick={() => prefs.set({ size: v })} aria-label="Text size {v}"
						class="flex-1 py-2 font-serif {prefs.size === v ? 'bg-arxiv text-white' : 'hover:bg-ink/5'}" style:font-size={['12px', '16px', '21px'][i]}>{label}</button>
				{/each}
			</div>
			{#if onhelp}<button onclick={() => { openMenu = false; onhelp(); }} class="mt-3 block text-xs text-muted underline hover:text-ink">Help and shortcuts</button>{/if}
			<button onclick={() => { if (confirm('Show all papers you have read or dismissed again?')) seen.restoreAll(); }}
				class="mt-2 block text-xs text-muted underline hover:text-ink">Reset read and dismissed</button>
		</div>
	{/if}
</div>
