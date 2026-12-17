const KEY = 'arxiv-reader:seen';
const VISIT = 'arxiv-reader:visit';
const MAX = 4000; // keep the newest ids only

/** Which papers you have opened or dismissed, and when you last visited (for the "new" badge). */
class Seen {
	read = $state<string[]>([]);
	dismissed = $state<string[]>([]);
	/** Papers published after this moment count as new. */
	since = $state(0);

	load() {
		try {
			const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
			this.read = d.read ?? [];
			this.dismissed = d.dismissed ?? [];
		} catch {
			/* start empty */
		}
		const now = Date.now();
		let v = { last: 0, prev: 0 };
		try {
			v = { ...v, ...JSON.parse(localStorage.getItem(VISIT) ?? '{}') };
		} catch {
			/* ignore */
		}
		// A "visit" is a gap of 30+ minutes since the last time the app was used.
		const prev = now - v.last > 30 * 60 * 1000 ? v.last : v.prev;
		this.since = prev || now - 24 * 3600 * 1000;
		localStorage.setItem(VISIT, JSON.stringify({ last: now, prev }));
	}

	touch() {
		const v = JSON.parse(localStorage.getItem(VISIT) ?? '{}');
		localStorage.setItem(VISIT, JSON.stringify({ ...v, last: Date.now() }));
	}

	private save() {
		this.read = this.read.slice(-MAX);
		this.dismissed = this.dismissed.slice(-MAX);
		localStorage.setItem(KEY, JSON.stringify({ read: this.read, dismissed: this.dismissed }));
	}

	isRead = (id: string) => this.read.includes(id);
	isDismissed = (id: string) => this.dismissed.includes(id);
	isNew = (id: string, published: string) =>
		new Date(published).getTime() > this.since && !this.isRead(id) && !this.isDismissed(id);

	markRead(id: string) {
		if (!this.isRead(id)) {
			this.read = [...this.read, id];
			this.save();
		}
	}
	dismiss(id: string) {
		if (!this.isDismissed(id)) {
			this.dismissed = [...this.dismissed, id];
			this.save();
		}
	}
	restoreAll() {
		this.dismissed = [];
		this.read = [];
		this.save();
	}
}

export const seen = new Seen();
