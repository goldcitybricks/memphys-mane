// Play analytics for the open world (PostHog, Jack's pick 6 Dec 2026). No cookies, nothing personal: a random
// player id kept in localStorage (so 7/30-day returns can be counted), the page's own events, and the country/city
// PostHog works out from the connection (the world map). Turned off with no key, on ?dev / ?noanalytics,
// on localhost (unless ?track), and for automated browsers (our check-*.mjs scripts).
//
// Events: page_opened (+ ref/utm), start_screen (load seconds), play_pressed, played_2m/10m/30m (minutes in play:
// tab visible, pause menu shut), job_level / job_complete, rib_run_done, found (vinyl, card, marker... via
// explore/state.ts mark), clip_shared / clip_saved, cta_tapped (for the MEMPHYS call to action), load_error.

// The PostHog project API key (starts with phc_). It is a public key by design (it can only send events), so it is
// fine in the code. Empty = analytics off.
export const POSTHOG_KEY = '';
const HOST = 'https://us.i.posthog.com';

const ID_KEY = 'memphys-mane:v1:pid';
const q = new URLSearchParams(location.search);
const local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
const on = !!POSTHOG_KEY && !q.has('dev') && !q.has('noanalytics') && !(navigator as Navigator & { webdriver?: boolean }).webdriver && (!local || q.has('track'));

const pid = (() => {
  try {
    let v = localStorage.getItem(ID_KEY);
    if (!v) { v = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`); localStorage.setItem(ID_KEY, v); }
    return v;
  } catch { return `anon-${Math.random().toString(36).slice(2)}`; }
})();
const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const t0 = performance.now();
const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
// the same few properties on every event, for splitting the numbers (phone vs desktop, where players came from)
const base: Record<string, unknown> = {
  $current_url: location.origin + location.pathname,
  $referrer: document.referrer || '$direct',
  $screen_width: screen.width, $screen_height: screen.height,
  device: touch ? 'touch' : 'desktop',
  session,
  ref: q.get('ref') || undefined,
  utm_source: q.get('utm_source') || undefined, utm_medium: q.get('utm_medium') || undefined, utm_campaign: q.get('utm_campaign') || undefined,
};

export function track(event: string, props: Record<string, unknown> = {}) {
  if (!on) return;
  const body = JSON.stringify({ api_key: POSTHOG_KEY, event, distinct_id: pid, timestamp: new Date().toISOString(), properties: { ...base, ...props } });
  try { void fetch(`${HOST}/i/v0/e/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => { /* offline: drop it */ }); } catch { /* fine */ }
}

// load errors: the first few per visit, so a broken phone browser shows up without flooding the project
let errs = 0;
const onErr = (msg: string, where = '') => { if (errs++ < 5) track('load_error', { message: String(msg).slice(0, 300), where: where.slice(0, 200), secs: Math.round((performance.now() - t0) / 1000) }); };
if (on) {
  window.addEventListener('error', (e) => onErr(e.message, `${e.filename}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => onErr((e.reason as Error)?.message ?? String(e.reason), 'promise'));
}

export const Analytics = {
  /** page opened (call once, as early as possible) */
  opened() { track('page_opened'); },
  /** the start screen is up: how long the load took */
  ready() { track('start_screen', { load_secs: Math.round((performance.now() - t0) / 100) / 10 }); },
  /** PLAY pressed: starts counting minutes in play; `playing` says whether this moment counts */
  play(playing: () => boolean) {
    track('play_pressed', { load_secs: Math.round((performance.now() - t0) / 100) / 10 });
    if (!on) return;
    let secs = 0; const marks = [2, 10, 30, 60];
    setInterval(() => {
      if (document.visibilityState !== 'visible' || !playing()) return;
      secs += 5;
      while (marks.length && secs >= marks[0] * 60) track(`played_${marks.shift()}m`);
    }, 5000);
  },
};
