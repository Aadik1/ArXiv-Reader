<script lang="ts">
	import { library } from './library.svelte.ts';
	import type { Paper } from './types.ts';

	let { paper, up = false, align = 'right' }: { paper: Paper; up?: boolean; align?: 'left' | 'right' } = $props();
	let openMenu = $state(false);
	let name = $state('');

	function create() {
		const id = library.createProject(name);
		if (id) library.toggleInProject(id, paper);
		name = '';
	}
	const count = $derived(library.projects.filter((p) => p.ids.includes(paper.id)).length);
</script>

<div class="relative">
	<button onclick={() => (openMenu = !openMenu)}
		class="text-xs font-semibold text-arxiv hover:underline">
		＋ Project{count ? ` (${count})` : ''}
	</button>
	{#if openMenu}
		<!-- full-screen invisible layer: a tap anywhere outside the box closes it -->
		<button class="fixed inset-0 z-30 cursor-default" aria-label="Close menu" tabindex="-1" onclick={() => (openMenu = false)}></button>
		<div class="absolute {align === 'right' ? 'right-0' : 'left-0'} z-40 {up ? 'bottom-full mb-2' : 'mt-2'} w-60 rounded-sm border border-rule bg-paper p-3 text-sm shadow-xl">
			{#each library.projects as pr (pr.id)}
				<label class="flex cursor-pointer items-center gap-2 py-1">
					<input type="checkbox" class="accent-arxiv" checked={pr.ids.includes(paper.id)}
						onchange={() => library.toggleInProject(pr.id, paper)} />
					<span class="truncate">{pr.name}</span>
				</label>
			{:else}
				<p class="pb-2 text-xs text-muted">No projects yet. Name your first one:</p>
			{/each}
			<form class="mt-2 flex gap-2 border-t border-rule pt-2" onsubmit={(e) => { e.preventDefault(); create(); }}>
				<input bind:value={name} placeholder="New project"
					class="min-w-0 flex-1 rounded-sm border border-rule bg-card/60 px-2 py-1 focus:border-arxiv focus:outline-none" />
				<button class="font-semibold text-arxiv">Add</button>
			</form>
		</div>
	{/if}
</div>
