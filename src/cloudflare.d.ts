// Minimal typing for the Worker bindings we use (see wrangler.jsonc).
declare module 'cloudflare:workers' {
	export const env: {
		AI?: { run(model: string, input: unknown): Promise<{ response?: string }> };
		PUSH?: {
			get(key: string, type?: 'text'): Promise<string | null>;
			get(key: string, type: 'json'): Promise<unknown>;
			put(key: string, value: string): Promise<void>;
			delete(key: string): Promise<void>;
			list(opts?: { prefix?: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
		};
	};
}
