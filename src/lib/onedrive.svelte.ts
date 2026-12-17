import type { PublicClientApplication, AccountInfo } from '@azure/msal-browser';
import { MICROSOFT_CLIENT_ID } from './config.ts';
import { CloudSync } from './cloud.svelte.ts';

// "App folder" access: the app only sees its own folder (Apps/<app name>) in the user's OneDrive.
const SCOPES = ['Files.ReadWrite.AppFolder'];
const URL = 'https://graph.microsoft.com/v1.0/me/drive/special/approot:/library.json:/content';

class OneDrive extends CloudSync {
	readonly id = 'microsoft';
	readonly name = 'OneDrive';
	readonly enabled = !!MICROSOFT_CLIENT_ID;

	private msal: PublicClientApplication | undefined;
	private account: AccountInfo | null = null;

	private async client() {
		if (this.msal) return this.msal;
		const { PublicClientApplication } = await import('@azure/msal-browser');
		this.msal = new PublicClientApplication({
			auth: {
				clientId: MICROSOFT_CLIENT_ID,
				authority: 'https://login.microsoftonline.com/common',
				redirectUri: window.location.origin
			},
			cache: { cacheLocation: 'localStorage' }
		});
		await this.msal.initialize();
		return this.msal;
	}

	protected async signIn(interactive: boolean) {
		await this.token(interactive);
	}

	private async token(interactive: boolean) {
		const msal = await this.client();
		this.account = this.account ?? msal.getAllAccounts()[0] ?? null;
		if (this.account) {
			try {
				return (await msal.acquireTokenSilent({ scopes: SCOPES, account: this.account })).accessToken;
			} catch {
				/* fall through to an interactive sign-in */
			}
		}
		if (!interactive) throw new Error('Sign in again to keep syncing');
		const r = await msal.acquireTokenPopup({ scopes: SCOPES });
		this.account = r.account;
		return r.accessToken;
	}

	protected async read() {
		const res = await fetch(URL, { headers: { Authorization: `Bearer ${await this.token(false)}` } });
		if (res.status === 404) return null;
		if (!res.ok) throw new Error(`OneDrive error ${res.status}`);
		return res.json();
	}

	protected async write(body: string) {
		const res = await fetch(URL, {
			method: 'PUT',
			headers: { Authorization: `Bearer ${await this.token(false)}`, 'Content-Type': 'application/json' },
			body
		});
		if (!res.ok) throw new Error(`OneDrive error ${res.status}`);
	}

	protected signOut() {
		this.account = null;
		this.msal?.clearCache();
	}
}

export const onedrive = new OneDrive();
