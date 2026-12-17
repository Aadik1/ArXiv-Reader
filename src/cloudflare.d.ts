// Minimal typing for the Worker bindings we use (see wrangler.jsonc).
declare module 'cloudflare:workers' {
	export const env: {
		AI?: { run(model: string, input: unknown): Promise<{ response?: string }> };
	};
}
