import { GOOGLE_CLIENT_ID } from './config.ts';
import { CloudSync } from './cloud.svelte.ts';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'; // a hidden folder only this app can see
const FILE = 'library.json';

declare const google: any;

class GoogleDrive extends CloudSync {
	readonly id = 'google';
	readonly name = 'Google Drive';
	readonly enabled = !!GOOGLE_CLIENT_ID;

	private token = '';
	private expires = 0;
	private fileId = '';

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

	protected async signIn(interactive: boolean) {
		await this.getToken(interactive);
	}

	private async getToken(interactive: boolean): Promise<string> {
		if (this.token && Date.now() < this.expires - 60_000) return this.token;
		await this.loadScript();
		return new Promise((resolve, reject) => {
			const client = google.accounts.oauth2.initTokenClient({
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
			client.requestAccessToken({ prompt: interactive ? 'consent' : '' });
		});
	}

	private async api(url: string, init: RequestInit = {}) {
		const res = await fetch(url, {
			...init,
			headers: { Authorization: `Bearer ${await this.getToken(false)}`, ...(init.headers ?? {}) }
		});
		if (!res.ok) throw new Error(`Google Drive error ${res.status}`);
		return res;
	}

	protected async read() {
		const q = encodeURIComponent(`name='${FILE}'`);
		const found = await this.api(
			`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`
		);
		this.fileId = (await found.json()).files?.[0]?.id ?? '';
		if (!this.fileId) return null;
		const res = await this.api(`https://www.googleapis.com/drive/v3/files/${this.fileId}?alt=media`);
		return res.json();
	}

	protected async write(body: string) {
		if (this.fileId) {
			await this.api(`https://www.googleapis.com/upload/drive/v3/files/${this.fileId}?uploadType=media`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body
			});
			return;
		}
		const boundary = 'arxivreader';
		const meta = JSON.stringify({ name: FILE, parents: ['appDataFolder'] });
		const res = await this.api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
			method: 'POST',
			headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
			body: `--${boundary}\r\nContent-Type: application/json\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`
		});
		this.fileId = (await res.json()).id;
	}

	protected signOut() {
		if (this.token && typeof google !== 'undefined') google.accounts.oauth2.revoke(this.token, () => {});
		this.token = '';
		this.fileId = '';
	}
}

export const drive = new GoogleDrive();
