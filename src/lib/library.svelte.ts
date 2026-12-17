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
		} catch {
			/* corrupt data: start empty rather than crash */
		}
	}

	private persist() {
		localStorage.setItem(
			KEY,
			JSON.stringify({ papers: this.papers, projects: this.projects, notes: this.notes })
		);
	}

	has(id: string) {
		return id in this.papers;
	}

	toggle(p: Paper) {
		if (this.has(p.id)) this.remove(p.id);
		else {
			this.papers[p.id] = p;
			this.persist();
		}
	}

	remove(id: string) {
		delete this.papers[id];
		delete this.notes[id];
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
		if (!this.has(p.id)) this.papers[p.id] = p;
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
