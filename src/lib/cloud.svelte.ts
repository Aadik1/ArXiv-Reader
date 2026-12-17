import { library } from './library.svelte.ts';

export type Status = 'off' | 'connecting' | 'synced' | 'saving' | 'error';

/**
 * Shared sync logic. A provider (Google Drive, OneDrive) only says how to sign in,
 * read the library file and write it back.
 */
export abstract class CloudSync {
	abstract readonly id: string;
	abstract readonly name: string;
	abstract readonly enabled: boolean;

	status = $state<Status>('off');
	message = $state('');
	lastSynced = $state<Date | null>(null);

	private timer: ReturnType<typeof setTimeout> | undefined;
	private lastRev = -1;

	protected abstract signIn(interactive: boolean): Promise<void>;
	/** The stored library, or null if nothing has been saved there yet. */
	protected abstract read(): Promise<any | null>;
	protected abstract write(body: string): Promise<void>;
	protected abstract signOut(): void;

	private get flag() {
		return `arxiv-reader:sync:${this.id}`;
	}

	async sync(interactive: boolean) {
		this.status = 'connecting';
		this.message = '';
		try {
			await this.signIn(interactive);
			const remote = await this.read();
			if (remote) library.merge(remote);
			await this.upload();
			localStorage.setItem(this.flag, '1');
			this.status = 'synced';
		} catch (e) {
			this.status = interactive ? 'error' : 'off';
			this.message = e instanceof Error ? e.message : String(e);
		}
	}

	private async upload() {
		await this.write(JSON.stringify(library.snapshot()));
		this.lastRev = library.rev;
		this.lastSynced = new Date();
	}

	connect() {
		return this.sync(true);
	}

	/** On startup: reconnect quietly if this device was connected before. */
	autoConnect() {
		if (this.enabled && localStorage.getItem(this.flag)) this.sync(false);
	}

	disconnect() {
		this.signOut();
		localStorage.removeItem(this.flag);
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
				await this.upload();
				this.status = 'synced';
			} catch (e) {
				this.status = 'error';
				this.message = e instanceof Error ? e.message : String(e);
			}
		}, 1500);
	}
}
