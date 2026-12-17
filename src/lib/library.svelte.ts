import type { Paper } from './types.ts';

export interface Project {
	id: string;
	name: string;
	ids: string[];
}

const KEY = 'arxiv-reader:library';

/** Saved papers, projects and notes. Keyed by arXiv id so a later full-arXiv search can reuse it. */
class Library {
	papers = $state<Record<string, Paper>>({});
	projects = $state<Project[]>([]);
	notes = $state<Record<string, string>>({});
	/** Tombstones, so a deletion on one device isn't undone by another during sync. */
	removed = $state<string[]>([]);
	removedProjects = $state<string[]>([]);
	/** Bumped on every change; sync watches it. */
	rev = $state(0);

	get ids() {
		return Object.keys(this.papers);
	}

	load() {
		try {
			const raw = localStorage.getItem(KEY);
			if (!raw) return;
			const d = JSON.parse(raw);
			this.papers = d.papers ?? {};
			this.projects = d.projects ?? [];
			this.notes = d.notes ?? {};
			this.removed = d.removed ?? [];
			this.removedProjects = d.removedProjects ?? [];
		} catch {
			/* corrupt data: start empty rather than crash */
		}
	}

	snapshot() {
		return {
			papers: $state.snapshot(this.papers),
			projects: $state.snapshot(this.projects),
			notes: $state.snapshot(this.notes),
			removed: $state.snapshot(this.removed),
			removedProjects: $state.snapshot(this.removedProjects)
		};
	}

	private persist() {
		localStorage.setItem(KEY, JSON.stringify(this.snapshot()));
		this.rev++;
	}

	/** Restore from a backup file: unlike a sync, it brings back things you had deleted since. */
	restore(r: Partial<ReturnType<Library['snapshot']>>) {
		const back = new Set(Object.keys(r.papers ?? {}));
		const backProjects = new Set((r.projects ?? []).map((p) => p.id));
		this.removed = this.removed.filter((x) => !back.has(x));
		this.removedProjects = this.removedProjects.filter((x) => !backProjects.has(x));
		this.merge({ ...r, removed: [], removedProjects: [] });
	}

	/** Merge a copy from another device into this one (union, minus tombstones). */
	merge(r: Partial<ReturnType<Library['snapshot']>>) {
		const removed = new Set([...this.removed, ...(r.removed ?? [])]);
		const removedProjects = new Set([...this.removedProjects, ...(r.removedProjects ?? [])]);
		this.removed = [...removed];
		this.removedProjects = [...removedProjects];
		for (const [id, p] of Object.entries(r.papers ?? {})) {
			if (!removed.has(id) && !(id in this.papers)) this.papers[id] = p;
		}
		for (const id of removed) {
			delete this.papers[id];
			delete this.notes[id];
		}
		this.projects = this.projects.filter((p) => !removedProjects.has(p.id));
		for (const rp of r.projects ?? []) {
			if (removedProjects.has(rp.id)) continue;
			const ids = rp.ids.filter((x) => !removed.has(x));
			const mine = this.projects.find((p) => p.id === rp.id);
			if (!mine) this.projects.push({ ...rp, ids });
			else mine.ids = [...new Set([...mine.ids, ...ids])];
		}
		for (const [id, t] of Object.entries(r.notes ?? {})) {
			if (id in this.papers && !(id in this.notes)) this.notes[id] = t;
		}
		for (const pr of this.projects) pr.ids = pr.ids.filter((x) => x in this.papers);
		this.persist();
	}

	has(id: string) {
		return id in this.papers;
	}

	toggle(p: Paper) {
		if (this.has(p.id)) this.remove(p.id);
		else {
			this.papers[p.id] = p;
			this.removed = this.removed.filter((x) => x !== p.id);
			this.persist();
		}
	}

	remove(id: string) {
		delete this.papers[id];
		delete this.notes[id];
		if (!this.removed.includes(id)) this.removed.push(id);
		for (const pr of this.projects) pr.ids = pr.ids.filter((x) => x !== id);
		this.persist();
	}

	createProject(name: string) {
		const n = name.trim();
		if (!n) return null;
		const pr = { id: crypto.randomUUID(), name: n, ids: [] };
		this.projects.push(pr);
		this.persist();
		return pr.id;
	}

	deleteProject(id: string) {
		this.projects = this.projects.filter((p) => p.id !== id);
		if (!this.removedProjects.includes(id)) this.removedProjects.push(id);
		this.persist();
	}

	renameProject(id: string, name: string) {
		const pr = this.projects.find((p) => p.id === id);
		if (pr && name.trim()) pr.name = name.trim();
		this.persist();
	}

	/** Add or remove a paper from a project (saving the paper if needed). */
	toggleInProject(projectId: string, p: Paper) {
		const pr = this.projects.find((x) => x.id === projectId);
		if (!pr) return;
		if (!this.has(p.id)) {
			this.papers[p.id] = p;
			this.removed = this.removed.filter((x) => x !== p.id);
		}
		pr.ids = pr.ids.includes(p.id) ? pr.ids.filter((x) => x !== p.id) : [...pr.ids, p.id];
		this.persist();
	}

	setNote(id: string, text: string) {
		if (text) this.notes[id] = text;
		else delete this.notes[id];
		this.persist();
	}

	bibtex(papers: Paper[]) {
		return papers
			.map((p) => {
				const year = p.published.slice(0, 4);
				const last = (p.authors[0] ?? 'anon').split(' ').pop()!.replace(/\W/g, '');
				return `@misc{${last}${year}_${p.id.replace(/\W/g, '')},
  title = {${p.title.replace(/[{}]/g, '')}},
  author = {${p.authors.join(' and ')}},
  year = {${year}},
  eprint = {${p.id}},
  archivePrefix = {arXiv},
  primaryClass = {${p.categories[0] ?? ''}},
  url = {${p.url}}
}`;
			})
			.join('\n\n');
	}
}

export const library = new Library();
