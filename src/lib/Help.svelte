<script lang="ts">
	let { onclose }: { onclose: () => void } = $props();

	const groups = [
		['Feed', [['j / k', 'Next / previous paper'], ['Enter or o', 'Open the paper'], ['s', 'Save to your library'], ['x', 'Dismiss'], ['b', 'Browse as cards'], ['/', 'Search']]],
		['Reader and browse', [['j / k or ← →', 'Next / previous'], ['s', 'Save'], ['x', 'Dismiss (browse)'], ['Esc', 'Close']]],
		['Anywhere', [['t / l', 'Today / Library'], ['?', 'This help']]]
	] as const;
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="presentation" onclick={onclose}>
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div class="safe-bottom max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-lg bg-paper p-6 shadow-2xl sm:rounded-lg" role="dialog" aria-label="Help and shortcuts" tabindex="-1" onclick={(e) => e.stopPropagation()}>
		<div class="flex items-center justify-between">
			<h2 class="font-serif text-2xl font-bold">How it works</h2>
			<button onclick={onclose} class="px-2 text-2xl leading-none text-muted hover:text-ink" aria-label="Close">×</button>
		</div>
		<ul class="mt-3 space-y-2 text-sm">
			<li><b>Today</b> lists new papers from your categories, ranked by your keywords. Tap <b>Filters</b> to change them or describe what you want to an AI.</li>
			<li><b>Browse</b> shows one paper at a time. Swipe left or right to move, tap to read.</li>
			<li><b>Save</b> and <b>＋ Project</b> put papers in your <b>Library</b>, where you can add notes and export BibTeX.</li>
			<li><b>Dismiss</b> hides a paper. <b>Similar</b> finds more like it. Tap an author to see their papers.</li>
		</ul>
		<div class="mt-5 hidden sm:block">
			<h3 class="mb-2 text-xs font-semibold tracking-widest text-muted uppercase">Keyboard</h3>
			{#each groups as [name, rows]}
				<p class="mt-3 mb-1 text-xs font-semibold">{name}</p>
				{#each rows as [k, d]}
					<div class="flex justify-between border-b border-rule py-1 text-sm"><kbd class="font-mono text-xs">{k}</kbd><span class="text-muted">{d}</span></div>
				{/each}
			{/each}
		</div>
	</div>
</div>
