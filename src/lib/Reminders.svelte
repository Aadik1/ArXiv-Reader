<script lang="ts">
	import { onMount } from 'svelte';

	const HOUR_KEY = 'arxiv-reader:remind-hour';
	let hour = $state(8);
	let supported = $state(false); // browser can do push
	let serverOn = $state(false); // server has push storage set up
	let on = $state(false);
	let msg = $state('');
	let busy = $state(false);

	const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
	const ios = () => /iphone|ipad/i.test(navigator.userAgent);
	const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;

	function b64ToBytes(s: string) {
		const p = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
		return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
	}
	const post = (path: string, body: unknown) =>
		fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

	async function reg() {
		return navigator.serviceWorker.ready;
	}

	onMount(async () => {
		const h = Number(localStorage.getItem(HOUR_KEY));
		if (Number.isFinite(h) && localStorage.getItem(HOUR_KEY) !== null) hour = h;
		supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
		try {
			serverOn = (await fetch('/api/push/key')).ok;
		} catch { /* offline */ }
		if (supported) {
			try { on = !!(await (await reg()).pushManager.getSubscription()); } catch { /* ignore */ }
		}
	});

	async function enable() {
		busy = true; msg = '';
		try {
			if (ios() && !standalone()) throw new Error('On iPhone, add the app to your Home Screen first, then open it from there.');
			if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked. Allow them in your phone settings for this app.');
			const { key } = await (await fetch('/api/push/key')).json();
			const r = await reg();
			const sub = (await r.pushManager.getSubscription()) ?? (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) }));
			const res = await post('/api/push/subscribe', { endpoint: sub.endpoint, hour, tz: tz() });
			if (!res.ok) throw new Error('Could not save the reminder.');
			on = true;
			msg = `On. You'll get a nudge on weekday mornings around ${fmt(hour)}.`;
		} catch (e) {
			msg = e instanceof Error ? e.message : 'Could not turn on notifications.';
		}
		busy = false;
	}
	async function disable() {
		busy = true;
		try {
			const sub = await (await reg()).pushManager.getSubscription();
			if (sub) { await post('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
			on = false; msg = 'Off.';
		} catch { msg = 'Could not turn off.'; }
		busy = false;
	}
	async function setHour(h: number) {
		hour = h;
		localStorage.setItem(HOUR_KEY, String(h));
		if (on) {
			const sub = await (await reg()).pushManager.getSubscription();
			if (sub) await post('/api/push/subscribe', { endpoint: sub.endpoint, hour: h, tz: tz() });
		}
	}
	async function test() {
		msg = 'Sending…';
		const sub = await (await reg()).pushManager.getSubscription();
		if (!sub) { msg = 'Turn it on first.'; return; }
		const res = await post('/api/push/test', { endpoint: sub.endpoint });
		msg = res.ok ? 'Sent. It should arrive in a few seconds.' : 'The test failed. Try turning it off and on again.';
	}
	const fmt = (h: number) => `${String(h).padStart(2, '0')}:00`;

	// Works everywhere with no server: a repeating weekday event in the phone's own calendar.
	function ics() {
		const t = `${String(hour).padStart(2, '0')}0000`;
		const d = new Date();
		const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
		const body = [
			'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Preprint//EN', 'BEGIN:VEVENT',
			`UID:daily-preprint-${hour}@reminder`, `DTSTAMP:${day}T000000Z`,
			`DTSTART;TZID=${tz()}:${day}T${t}`, `DURATION:PT15M`,
			'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
			'SUMMARY:New arXiv papers are in', 'DESCRIPTION:Open The Daily Preprint to read today\'s drop.',
			'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:New arXiv papers', 'TRIGGER:PT0M', 'END:VALARM',
			'END:VEVENT', 'END:VCALENDAR'
		].join('\r\n');
		const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
		const a = document.createElement('a');
		a.href = url; a.download = 'daily-preprint.ics'; a.click();
		setTimeout(() => URL.revokeObjectURL(url), 5000);
	}
</script>

<p class="mt-3 mb-1 text-[11px] font-semibold tracking-widest text-muted uppercase">Daily reminder</p>
<p class="mb-2 text-xs text-muted">arXiv posts new papers Sunday to Thursday evening US Eastern, so they're ready Monday to Friday morning for you.</p>
<label class="flex items-center gap-2 text-xs">Remind me at
	<select value={hour} onchange={(e) => setHour(+e.currentTarget.value)} class="rounded-sm border border-rule bg-paper px-2 py-1">
		{#each Array.from({ length: 24 }, (_, i) => i) as h}<option value={h}>{fmt(h)}</option>{/each}
	</select>
</label>
<div class="mt-2 flex flex-wrap gap-2 text-xs">
	{#if supported && serverOn}
		{#if on}
			<button disabled={busy} onclick={disable} class="rounded-sm border border-rule px-2 py-1.5">Turn off</button>
			<button onclick={test} class="rounded-sm border border-rule px-2 py-1.5">Send test</button>
		{:else}
			<button disabled={busy} onclick={enable} class="rounded-sm bg-arxiv px-2 py-1.5 text-white">Turn on notifications</button>
		{/if}
	{/if}
	<button onclick={ics} class="rounded-sm border border-rule px-2 py-1.5">Add to calendar</button>
</div>
{#if !serverOn}<p class="mt-1 text-[11px] text-muted">Push notifications aren't set up on this site yet. The calendar reminder works now.</p>{:else if !supported}<p class="mt-1 text-[11px] text-muted">This browser can't do push. On iPhone, install the app to your Home Screen first.</p>{/if}
{#if msg}<p class="mt-1 text-[11px]">{msg}</p>{/if}
