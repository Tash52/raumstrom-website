// Upload with progress (XMLHttpRequest, fetch has no upload progress) for the contact form and the
// planner submit (backend-api; reusable by planner-export). Always asks for JSON.
// Early abort (SECURITY-REPORT recommendation 3): the server needs the body within its read deadline
// (src/lib/security/body.ts: at most 55 s, 64 KB/s after 5 s). If the measured rate cannot make it,
// the upload stops early with grund 'zu-langsam' instead of failing after 55 s with 408.

export interface Fortschritt {
  gesendet: number;
  gesamt: number;
  /** 0..1, or null while the total is unknown. */
  anteil: number | null;
}

export interface HochladenOptionen {
  onFortschritt?: (f: Fortschritt) => void;
  /** Client timeout for the whole request (default 60 s, like the server's requestTimeout). */
  timeoutMs?: number;
  /** Server read deadline for the early abort (default 55 s); 0 switches the early abort off. */
  serverFristMs?: number;
  /** Measuring time before the first prognosis (default 5 s). */
  schonfristMs?: number;
  signal?: AbortSignal;
}

export type HochladenErgebnis =
  | { ok: true; status: number; json: unknown }
  | { ok: false; grund: 'netz' | 'zeit' | 'zu-langsam' | 'abgebrochen' };

/** Would the upload miss the deadline at the current rate? (pure, unit-tested) */
export function prognoseZuLangsam(gesendet: number, gesamt: number, vergangenMs: number, fristMs: number, schonfristMs: number): boolean {
  if (fristMs <= 0 || vergangenMs < schonfristMs || gesamt <= 0 || gesendet >= gesamt) return false;
  const rate = gesendet / vergangenMs;
  if (rate <= 0) return true;
  return vergangenMs + (gesamt - gesendet) / rate > fristMs;
}

export function sendeMitFortschritt(url: string, daten: FormData, o: HochladenOptionen = {}): Promise<HochladenErgebnis> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const start = Date.now();
    let fertig = false;
    let grund: 'zu-langsam' | 'abgebrochen' | null = null;
    const ende = (e: HochladenErgebnis) => {
      if (fertig) return;
      fertig = true;
      o.signal?.removeEventListener('abort', abbrechen);
      resolve(e);
    };
    const abbrechen = () => {
      grund ??= 'abgebrochen';
      xhr.abort();
    };
    xhr.open('POST', url);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.responseType = 'text';
    xhr.timeout = o.timeoutMs ?? 60_000;
    xhr.upload.addEventListener('progress', (ev) => {
      const gesamt = ev.lengthComputable ? ev.total : 0;
      o.onFortschritt?.({ gesendet: ev.loaded, gesamt, anteil: gesamt ? ev.loaded / gesamt : null });
      if (prognoseZuLangsam(ev.loaded, gesamt, Date.now() - start, o.serverFristMs ?? 55_000, o.schonfristMs ?? 5_000)) {
        grund = 'zu-langsam';
        xhr.abort();
      }
    });
    xhr.addEventListener('load', () => {
      let json: unknown = null;
      try {
        json = JSON.parse(String(xhr.responseText));
      } catch {
        /* not JSON: caller shows a generic message */
      }
      ende({ ok: true, status: xhr.status, json });
    });
    xhr.addEventListener('error', () => ende({ ok: false, grund: 'netz' }));
    xhr.addEventListener('timeout', () => ende({ ok: false, grund: 'zeit' }));
    xhr.addEventListener('abort', () => ende({ ok: false, grund: grund ?? 'abgebrochen' }));
    if (o.signal?.aborted) return abbrechen();
    o.signal?.addEventListener('abort', abbrechen);
    xhr.send(daten);
  });
}
