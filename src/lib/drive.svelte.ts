import { GOOGLE_CLIENT_ID } from './config.ts';
import { library } from './library.svelte.ts';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'; // a hidden folder only this app can see
const FILE = 'library.json';
const FLAG = 'arxiv-reader:drive-connected';

type Status = 'off' | 'connecting' | 'synced' | 'saving' | 'error';

declare const google: any;

class Drive {
	enabled = !!GOOGLE_CLIENT_ID;
	status = $state<Status>('off');
	message = $state('');
	lastSynced = $state<Date | null>(null);

	private token = '';
	private expires = 0;
	private fileId = '';
	private client: any;
	private timer: ReturnType<typeof setTimeout> | undefined;
	private lastRev = -1;

	private loadScript() {
		return new Promise<void>((resolve, reject) => {
			if (typeof google !== 'undefined' && google.accounts) return resolve();
			const s = document.createElement('script');
			s.src = 'https://accounts.google.com/gsi/client';
			s.onload = () => resolve();
			s.onerror = () => reject(new Error('Could not load Google sign-in'));
			document.head.appendChild(s);
		});
	}

	private async getToken(interactive: boolean): Promise<string> {
		if (this.token && Date.now() < this.expires - 60_000) return this.token;
		await this.loadScript();
		return new Promise((resolve, reject) => {
			this.client = google.accounts.oauth2.initTokenClient({
				client_id: GOOGLE_CLIENT_ID,
				scope: SCOPE,
				callback: (r: any) => {
					if (r.error) return reject(new Error(r.error_description || r.error));
					this.token = r.access_token;
					this.expires = Date.now() + Number(r.expires_in) * 1000;
					resolve(this.token);
				},
				error_callback: (e: any) => reject(new Error(e?.type || 'Sign-in cancelled'))
			});
			this.client.requestAccessToken({ prompt: interactive ? 'consent' : '' });
		});
	}

	private async api(url: string, init: RequestInit = {}) {
		const res = await fetch(url, {
			...init,
			headers: { Authorization: `Bearer ${await this.getToken(false)}`, ...(init.headers ?? {}) }
		});
		if (!res.ok) throw new Error(`Drive error ${res.status}`);
		return res;
	}

	private async findFile() {
		const q = encodeURIComponent(`name='${FILE}'`);
		const res = await this.api(
			`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`
		);
		this.fileId = (await res.json()).files?.[0]?.id ?? '';
	}

	private async pull() {
		if (!this.fileId) return;
		const res = await this.api(`https://www.googleapis.com/drive/v3/files/${this.fileId}?alt=media`);
		library.merge(await res.json());
	}

	private async push() {
		const body = JSON.stringify(library.snapshot());
		if (this.fileId) {
			await this.api(`https://www.googleapis.com/upload/drive/v3/files/${this.fileId}?uploadType=media`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body
			});
		} else {
			const boundary = 'arxivreader';
			const meta = JSON.stringify({ name: FILE, parents: ['appDataFolder'] });
			const res = await this.api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
				method: 'POST',
				headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
				body: `--${boundary}\r\nContent-Type: application/json\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`
			});
			this.fileId = (await res.json()).id;
		}
		this.lastRev = library.rev;
		this.lastSynced = new Date();
	}

	/** Full sync: merge what is in Drive into this device, then write the result back. */
	async sync(interactive: boolean) {
		this.status = 'connecting';
		this.message = '';
		try {
			await this.getToken(interactive);
			await this.findFile();
			await this.pull();
			await this.push();
			localStorage.setItem(FLAG, '1');
			this.status = 'synced';
		} catch (e) {
			this.status = interactive ? 'error' : 'off';
			this.message = e instanceof Error ? e.message : String(e);
		}
	}

	connect() {
		return this.sync(true);
	}

	/** Called once on startup: reconnect quietly if this device was connected before. */
	autoConnect() {
		if (this.enabled && localStorage.getItem(FLAG)) this.sync(false);
	}

	disconnect() {
		if (this.token && typeof google !== 'undefined') google.accounts.oauth2.revoke(this.token, () => {});
		this.token = '';
		this.fileId = '';
		localStorage.removeItem(FLAG);
		this.status = 'off';
	}

	/** Called whenever the library changes; uploads after a short pause. */
	schedulePush() {
		if (this.status !== 'synced' && this.status !== 'saving') return;
		if (library.rev === this.lastRev) return;
		clearTimeout(this.timer);
		this.timer = setTimeout(async () => {
			this.status = 'saving';
			try {
				await this.push();
				this.status = 'synced';
			} catch (e) {
				this.status = 'error';
				this.message = e instanceof Error ? e.message : String(e);
			}
		}, 1500);
	}
}

export const drive = new Drive();
