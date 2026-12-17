<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { PDFDocumentProxy } from 'pdfjs-dist';

	let { id, onclose }: { id: string; onclose?: () => void } = $props();

	type PageBox = { n: number; w: number; h: number };
	let status = $state<'loading' | 'ready' | 'error'>('loading');
	let message = $state('');
	let pages = $state<PageBox[]>([]);
	let current = $state(1);
	let scroller: HTMLDivElement | undefined = $state();
	let width = $state(0);
	let zoom = $state(1); // our own, predictable zoom instead of the browser's twitchy pinch
	const ZOOMS = [1, 1.25, 1.5, 2, 3];

	let pdf: PDFDocumentProxy | undefined;
	let task: { destroy: () => Promise<void> } | undefined;
	let lib: typeof import('pdfjs-dist') | undefined;
	const rendered = new Set<number>();
	let observer: IntersectionObserver | undefined;
	let raf = 0;

	const POS = 'arxiv-reader:pdfpos';
	const savedPage = (): number => {
		try {
			return JSON.parse(localStorage.getItem(POS) ?? '{}')[id] ?? 1;
		} catch {
			return 1;
		}
	};
	function rememberPage(n: number) {
		try {
			const all = JSON.parse(localStorage.getItem(POS) ?? '{}');
			delete all[id];
			all[id] = n; // newest last
			const keys = Object.keys(all);
			for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete all[k];
			localStorage.setItem(POS, JSON.stringify(all));
		} catch {
			/* storage full or blocked: not important */
		}
	}

	async function open() {
		status = 'loading';
		try {
			lib = await import('pdfjs-dist'); // only downloaded when someone opens a paper
			const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
			lib.GlobalWorkerOptions.workerSrc = worker;
			const res = await fetch(`/api/pdf?id=${encodeURIComponent(id)}`);
			if (!res.ok) throw new Error(`Couldn't download the PDF (${res.status})`);
			const loading = lib.getDocument({ data: await res.arrayBuffer() });
			task = loading;
			pdf = await loading.promise;
			await layout();
			status = 'ready';
			await tick();
			const start = Math.min(savedPage(), pdf.numPages);
			current = start;
			if (start > 1) document.getElementById(`pg-${start}`)?.scrollIntoView();
			watch();
		} catch (e) {
			message = e instanceof Error ? e.message : String(e);
			status = 'error';
		}
	}

	/** Size every page placeholder up front (fit to width) so scrolling and the saved position are stable. */
	async function layout() {
		if (!pdf) return;
		const avail = Math.round(Math.max((scroller?.clientWidth ?? 360) - 16, 200) * zoom);
		width = avail;
		const first = await pdf.getPage(1);
		const v1 = first.getViewport({ scale: 1 });
		const scale = avail / v1.width;
		const boxes: PageBox[] = [];
		for (let n = 1; n <= pdf.numPages; n++) boxes.push({ n, w: avail, h: Math.round(v1.height * scale) });
		pages = boxes;
	}

	function watch() {
		observer?.disconnect();
		// draw pages shortly before they scroll into view
		observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) draw(Number((e.target as HTMLElement).dataset.n));
			},
			{ root: scroller, rootMargin: '150% 0px' }
		);
		scroller?.querySelectorAll<HTMLElement>('[data-n]').forEach((el) => {
			observer!.observe(el);
		});
	}

	async function setZoom(dir: number) {
		const i = Math.min(Math.max(ZOOMS.indexOf(zoom) + dir, 0), ZOOMS.length - 1);
		if (ZOOMS[i] === zoom || !pdf) return;
		const keep = current;
		zoom = ZOOMS[i];
		rendered.clear();
		await layout();
		await tick();
		scroller?.querySelectorAll('canvas, a').forEach((el) => el.remove()); // drop the old drawings (links are re-made when pages redraw)
		document.getElementById(`pg-${keep}`)?.scrollIntoView();
		watch();
	}

	/** The "current" page is the one under the middle of the screen. */
	function onscroll() {
		if (raf || !scroller) return;
		raf = requestAnimationFrame(() => {
			raf = 0;
			if (!scroller) return;
			const box = scroller.getBoundingClientRect();
			const mid = box.top + box.height / 2;
			for (const el of scroller.querySelectorAll<HTMLElement>('[data-n]')) {
				const r = el.getBoundingClientRect();
				if (r.top <= mid && r.bottom >= mid) {
					const n = Number(el.dataset.n);
					if (n !== current) {
						current = n;
						rememberPage(n);
					}
					break;
				}
			}
		});
	}

	async function draw(n: number) {
		if (!pdf || rendered.has(n)) return;
		rendered.add(n);
		const host = document.getElementById(`pg-${n}`);
		if (!host) return;
		try {
			const page = await pdf.getPage(n);
			const base = page.getViewport({ scale: 1 });
			const css = width / base.width;
			const vp = page.getViewport({ scale: css });
			const ratio = Math.min(window.devicePixelRatio || 1, 2);
			const canvas = document.createElement('canvas');
			canvas.width = Math.floor(vp.width * ratio);
			canvas.height = Math.floor(vp.height * ratio);
			canvas.style.cssText = `width:${vp.width}px;height:${vp.height}px;display:block`;
			host.prepend(canvas);
			await page.render({
				canvas,
				canvasContext: canvas.getContext('2d')!,
				viewport: vp,
				transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined
			}).promise;
			await links(page, vp, host);
		} catch {
			rendered.delete(n);
		}
	}

	/** Map a PDF-space rectangle [x1,y1,x2,y2] into on-screen pixels using the viewport's transform matrix. */
	function toViewport(m: number[], r: number[]): [number, number, number, number] {
		const px = (x: number, y: number) => m[0] * x + m[2] * y + m[4];
		const py = (x: number, y: number) => m[1] * x + m[3] * y + m[5];
		return [px(r[0], r[1]), py(r[0], r[1]), px(r[2], r[3]), py(r[2], r[3])];
	}

	/** Make links work: web links open a new tab, and internal links (citations, figures, sections) jump to their page. */
	async function links(page: import('pdfjs-dist').PDFPageProxy, vp: import('pdfjs-dist').PageViewport, host: HTMLElement) {
		const notes = await page.getAnnotations();
		for (const a of notes) {
			if (a.subtype !== 'Link' || !a.rect) continue;
			const [x1, y1, x2, y2] = toViewport(vp.transform, a.rect);
			const el = document.createElement('a');
			el.style.cssText = `position:absolute;left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;width:${Math.abs(x2 - x1)}px;height:${Math.abs(y2 - y1)}px;`;
			if (a.url) {
				el.href = a.url;
				el.target = '_blank';
				el.rel = 'noreferrer noopener';
			} else if (a.dest) {
				el.href = '#';
				const dest = a.dest;
				el.onclick = async (ev) => {
					ev.preventDefault();
					try {
						const arr = typeof dest === 'string' ? await pdf!.getDestination(dest) : dest;
						if (!arr) return;
						const idx = typeof arr[0] === 'object' ? await pdf!.getPageIndex(arr[0]) : Number(arr[0]);
						jump(idx + 1);
					} catch {
						/* a broken link inside the PDF: ignore */
					}
				};
			} else continue;
			host.appendChild(el);
		}
	}

	let back: number | null = $state(null);
	function jump(n: number) {
		back = current; // so you can return to where the citation was
		document.getElementById(`pg-${n}`)?.scrollIntoView({ behavior: 'smooth' });
	}
	function goBack() {
		if (back) document.getElementById(`pg-${back}`)?.scrollIntoView({ behavior: 'smooth' });
		back = null;
	}

	onMount(() => {
		open();
		return () => {
			observer?.disconnect();
				task?.destroy();
		};
	});
</script>

<div class="relative min-h-0 flex-1 bg-ink/5">
	{#if status === 'loading'}
		<p class="absolute inset-0 z-10 flex items-center justify-center font-serif text-muted italic">Loading the paper…</p>
	{:else if status === 'error'}
		<div class="absolute inset-0 z-10 m-auto flex max-w-xs flex-col items-center justify-center p-6 text-center text-sm">
			<p class="text-muted">{message || 'Could not open the PDF here.'}</p>
			<a href={`https://arxiv.org/pdf/${id}`} target="_blank" rel="noreferrer" class="mt-3 inline-block font-semibold text-arxiv underline">Open it on arXiv ↗</a>
		</div>
	{/if}

	<div bind:this={scroller} {onscroll} style="touch-action: pan-x pan-y" class="absolute inset-0 overflow-auto overscroll-contain px-2 py-2 {status === 'ready' ? '' : 'invisible'}">
		<div class="mx-auto flex w-max min-w-full flex-col items-center">
			{#each pages as pg (pg.n)}
				<div id="pg-{pg.n}" data-n={pg.n} class="relative mb-2 shrink-0 bg-white shadow-sm" style="width:{pg.w}px;height:{pg.h}px"></div>
			{/each}
		</div>
	</div>

	{#if status === 'ready'}
		<div class="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-2">
			{#if back}
				<button onclick={goBack} class="pointer-events-auto rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper shadow-lg">← Back to page {back}</button>
			{/if}
			<span class="pointer-events-auto flex items-center rounded-full bg-ink/80 text-xs text-paper shadow-lg">
				<button onclick={() => setZoom(-1)} disabled={zoom === ZOOMS[0]} class="px-4 py-2 text-base disabled:opacity-30" aria-label="Zoom out">−</button>
				<span class="px-1">{current} / {pages.length}</span>
				<button onclick={() => setZoom(1)} disabled={zoom === ZOOMS[ZOOMS.length - 1]} class="px-4 py-2 text-base disabled:opacity-30" aria-label="Zoom in">+</button>
			</span>
		</div>
	{/if}
</div>
