const KEY = 'arxiv-reader:prefs';
const SIZES = { s: '14px', m: '16px', l: '18.5px' } as const;

class Prefs {
	theme = $state<'auto' | 'light' | 'dark'>('auto');
	size = $state<'s' | 'm' | 'l'>('m');
	onboarded = $state(true); // assume yes until loaded, so the intro never flashes for returning users

	load() {
		try {
			const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
			this.theme = d.theme ?? 'auto';
			this.size = d.size ?? 'm';
			this.onboarded = !!d.onboarded;
		} catch {
			this.onboarded = false;
		}
		this.apply();
		matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.apply());
	}

	apply() {
		const dark = this.theme === 'dark' || (this.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
		document.documentElement.classList.toggle('dark', dark);
		document.documentElement.style.fontSize = SIZES[this.size];
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17150f' : '#b31b1b');
	}

	set(patch: Partial<{ theme: Prefs['theme']; size: Prefs['size']; onboarded: boolean }>) {
		Object.assign(this, patch);
		localStorage.setItem(KEY, JSON.stringify({ theme: this.theme, size: this.size, onboarded: this.onboarded }));
		this.apply();
	}
}

export const prefs = new Prefs();
