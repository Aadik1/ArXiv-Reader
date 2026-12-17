<script lang="ts">
	import { library } from './library.svelte.ts';
	import ProjectPicker from './ProjectPicker.svelte';
	import { drive } from './drive.svelte.ts';
	import { onedrive } from './onedrive.svelte.ts';
	const providers = [drive, onedrive].filter((p) => p.enabled);
	import type { Paper } from './types.ts';

	let { onread }: { onread: (p: Paper) => void } = $props();

	let sel = $state<string>('all'); // 'all' or a project id
	let newName = $state('');
	let copied = $state(false);

	const project = $derived(library.projects.find((p) => p.id === sel));
	const list = $derived(
		(project ? project.ids : library.ids)
			.map((id) => library.papers[id])
			.filter(Boolean)
			.sort((a, b) => b.published.localeCompare(a.published))
	);

	function addProject() {
		const id = library.createProject(newName);
		if (id) sel = id;
		newName = '';
	}

	function download(name: string, text: string, type: string) {
		const url = URL.createObjectURL(new Blob([text], { type }));
		const a = Object.assign(document.createElement('a'), { href: url, download: name });
		a.click();
		URL.revokeObjectURL(url);
	}

	let backupMsg = $state('');

	/** Save a backup file. On phones this opens the share sheet (Save to Files, iCloud Drive, OneDrive, AirDrop…). */
	async function backup() {
		const name = `daily-preprint-library-${new Date().toISOString().slice(0, 10)}.json`;
		const file = new File([JSON.stringify(library.snapshot(), null, 2)], name, { type: 'application/json' });
		try {
			if (navigator.canShare?.({ files: [file] })) {
				await navigator.share({ files: [file], title: 'Daily Preprint library' });
			} else {
				download(name, await file.text(), 'application/json');
			}
			backupMsg = 'Backup saved.';
		} catch (e) {
			if ((e as Error).name !== 'AbortError') backupMsg = 'Could not save the backup.';
		}
	}

	async function restore(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		if (!f) return;
		try {
			const data = JSON.parse(await f.text());
			if (typeof data.papers !== 'object') throw new Error('not a library file');
			library.restore(data);
			backupMsg = `Restored. You now have ${library.ids.length} saved papers.`;
		} catch {
			backupMsg = "That file isn't a Daily Preprint backup.";
		}
		input.value = '';
	}

	async function copyBib() {
		await navigator.clipboard.writeText(library.bibtex(list));
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="grid gap-10 md:grid-cols-[15rem_1fr]">
	<aside class="space-y-4 text-sm md:sticky md:top-6 md:self-start">
		<nav class="space-y-1">
			<button onclick={() => (sel = 'all')}
				class="flex w-full justify-between rounded-sm px-3 py-2 text-left {sel === 'all' ? 'bg-arxiv/10 font-semibold text-arxiv' : 'hover:bg-black/5'}">
				<span>All saved</span><span class="text-muted">{library.ids.length}</span>
			</button>
			{#each library.projects as pr (pr.id)}
				<button onclick={() => (sel = pr.id)}
					class="flex w-full justify-between rounded-sm px-3 py-2 text-left {sel === pr.id ? 'bg-arxiv/10 font-semibold text-arxiv' : 'hover:bg-black/5'}">
					<span class="truncate">{pr.name}</span><span class="text-muted">{pr.ids.length}</span>
				</button>
			{/each}
		</nav>
		<form class="flex gap-2" onsubmit={(e) => { e.preventDefault(); addProject(); }}>
			<input bind:value={newName} placeholder="New project"
				class="min-w-0 flex-1 rounded-sm border border-rule bg-white/60 px-3 py-2 focus:border-arxiv focus:outline-none" />
			<button class="font-semibold text-arxiv">Add</button>
		</form>
		<div class="border-t border-rule pt-4 text-xs text-muted">
			<p class="mb-2 font-semibold tracking-widest uppercase">Backup</p>
			<div class="flex flex-wrap gap-x-4 gap-y-1">
				<button onclick={backup} class="font-semibold text-arxiv hover:underline">Save backup file</button>
				<label class="cursor-pointer font-semibold text-arxiv hover:underline">Restore<input type="file" accept="application/json,.json" onchange={restore} class="hidden" /></label>
			</div>
			<p class="mt-1">On iPhone, choose "Save to Files" to put it in iCloud Drive.</p>
			{#if backupMsg}<p class="mt-1 text-ink">{backupMsg}</p>{/if}
		</div>
		{#each providers as sync (sync.id)}
			<div class="border-t border-rule pt-4 text-xs text-muted">
				{#if sync.status === 'synced' || sync.status === 'saving'}
					<p>{sync.status === 'saving' ? `Saving to ${sync.name}…` : `Synced with ${sync.name}`}{sync.lastSynced && sync.status === 'synced' ? ` · ${sync.lastSynced.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
					<button onclick={() => sync.disconnect()} class="mt-1 underline hover:text-ink">Disconnect</button>
				{:else if sync.status === 'connecting'}
					<p>Connecting to {sync.name}…</p>
				{:else}
					<button onclick={() => sync.connect()} class="font-semibold tracking-wide text-arxiv uppercase hover:underline">Sync with {sync.name}</button>
					<p class="mt-1">Keeps your library on every device, in a private app folder only this app can open.</p>
					{#if sync.message}<p class="mt-1 text-arxiv">{sync.message}</p>{/if}
				{/if}
			</div>
		{/each}
	</aside>

	<section>
		<div class="mb-2 flex flex-wrap items-center gap-4">
			{#if project}
				<input value={project.name} onchange={(e) => library.renameProject(project.id, e.currentTarget.value)}
					class="min-w-0 flex-1 bg-transparent font-serif text-2xl font-bold focus:outline-none" aria-label="Project name" />
			{:else}
				<h2 class="flex-1 font-serif text-2xl font-bold">All saved</h2>
			{/if}
			{#if list.length}
				<button onclick={copyBib} class="text-xs font-semibold tracking-wide text-arxiv uppercase hover:underline">{copied ? 'Copied ✓' : 'Copy BibTeX'}</button>
				<button onclick={() => download(`${project?.name ?? 'saved'}.bib`, library.bibtex(list), 'text/plain')}
					class="text-xs font-semibold tracking-wide text-muted uppercase hover:text-ink">.bib file</button>
			{/if}
			{#if project}
				<button onclick={() => { if (confirm(`Delete project "${project.name}"? Papers stay in All saved.`)) { library.deleteProject(project.id); sel = 'all'; } }}
					class="text-xs font-semibold tracking-wide text-muted uppercase hover:text-arxiv">Delete</button>
			{/if}
		</div>

		<ol class="divide-y divide-rule border-t border-rule">
			{#each list as p (p.id)}
				<li class="py-5">
					<div class="flex items-start justify-between gap-4">
						<h3 class="font-serif text-lg leading-snug font-bold">
							<button onclick={() => onread(p)} class="text-left hover:text-arxiv">{p.title}</button>
						</h3>
						<ProjectPicker paper={p} />
					</div>
					<p class="mt-1 text-sm text-muted">{p.authors.slice(0, 4).join(', ')}{p.authors.length > 4 ? ' et al.' : ''} · arXiv:{p.id}</p>
					<textarea rows="2" placeholder="Notes…" value={library.notes[p.id] ?? ''}
						onchange={(e) => library.setNote(p.id, e.currentTarget.value)}
						class="mt-2 w-full rounded-sm border border-transparent bg-white/50 px-3 py-2 text-sm hover:border-rule focus:border-arxiv focus:outline-none"></textarea>
					<button onclick={() => (project ? library.toggleInProject(project.id, p) : library.remove(p.id))}
						class="mt-1 text-xs text-muted hover:text-arxiv">{project ? 'Remove from project' : 'Remove from saved'}</button>
				</li>
			{:else}
				<li class="py-10 font-serif text-muted italic">
					{project ? 'Nothing here yet. Add papers from the feed or from All saved.' : 'Nothing saved yet. Use Save while browsing, or the ☆ on the swipe cards.'}
				</li>
			{/each}
		</ol>
	</section>
</div>
