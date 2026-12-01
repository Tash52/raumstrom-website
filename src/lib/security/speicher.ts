// In-memory stores with TTL and a hard size cap. Nothing is persisted; a restart forgets everything.
// Keys are opaque (hashes, nonces). Never store IP addresses or e-mail addresses in clear text here.
// Time-based deletion: expired entries are removed on access (at most every BEREINIGUNG_MS) and by an
// unref'd timer every BEREINIGUNG_MS even without traffic. No entry lives longer than
// MAX_AUFBEWAHRUNG_MS (24 h): expiries are capped so that expiry + one cleanup interval stays below it.

export interface Uhr {
  (): number;
}
const jetzt: Uhr = () => Date.now();

export const MAX_AUFBEWAHRUNG_MS = 24 * 60 * 60 * 1000;
export const BEREINIGUNG_MS = 5 * 60 * 1000;
/** Latest expiry an entry may have, counted from its creation. */
export const MAX_GUELTIG_MS = MAX_AUFBEWAHRUNG_MS - BEREINIGUNG_MS;

/** Periodic cleanup per store; unref'd, so it never keeps the process alive (tests, shutdown). */
function registriere(s: { raeume(): void }) {
  const timer = setInterval(() => s.raeume(), BEREINIGUNG_MS);
  timer.unref?.();
}

/** Single-use markers (CSRF token ids, ALTCHA nonces) until their expiry. */
export class EinmalSpeicher {
  readonly #eintraege = new Map<string, number>();
  readonly maxEintraege: number;
  readonly uhr: Uhr;
  #letzteBereinigung: number;
  constructor(maxEintraege = 50_000, uhr: Uhr = jetzt) {
    this.maxEintraege = maxEintraege;
    this.uhr = uhr;
    this.#letzteBereinigung = uhr();
    registriere(this);
  }

  /** true if the key was unused and is now marked; false if it was used before (replay). */
  markiere(key: string, gueltigBisMs: number): boolean {
    const now = this.uhr();
    if (now - this.#letzteBereinigung >= BEREINIGUNG_MS) this.raeume();
    const bis = this.#eintraege.get(key);
    if (bis !== undefined && bis > now) return false;
    this.#aufraeumen(now);
    this.#eintraege.set(key, Math.min(gueltigBisMs, now + MAX_GUELTIG_MS));
    return true;
  }

  /** Removes every expired entry. */
  raeume() {
    const now = this.uhr();
    this.#letzteBereinigung = now;
    for (const [k, bis] of this.#eintraege) if (bis <= now) this.#eintraege.delete(k);
  }

  get groesse() {
    return this.#eintraege.size;
  }

  #aufraeumen(now: number) {
    if (this.#eintraege.size < this.maxEintraege) return;
    for (const [k, bis] of this.#eintraege) if (bis <= now) this.#eintraege.delete(k);
    // Still full: drop the oldest entries (Map keeps insertion order). Entries expire anyway;
    // the CSRF/ALTCHA expiry limits what an attacker gains from flooding.
    while (this.#eintraege.size >= this.maxEintraege) {
      const first = this.#eintraege.keys().next().value;
      if (first === undefined) break;
      this.#eintraege.delete(first);
    }
  }
}

export interface LimitErgebnis {
  erlaubt: boolean;
  /** Seconds until the window resets (for Retry-After). */
  retryNachS: number;
}

/** Fixed-window rate limiter per key. */
export class RateLimiter {
  readonly #fenster = new Map<string, { start: number; anzahl: number }>();
  readonly max: number;
  readonly fensterMs: number;
  readonly maxSchluessel: number;
  readonly uhr: Uhr;
  #letzteBereinigung: number;
  constructor(max: number, fensterMs: number, maxSchluessel = 20_000, uhr: Uhr = jetzt) {
    if (fensterMs > MAX_GUELTIG_MS) throw new Error('Rate-Limit-Fenster länger als die maximale Aufbewahrung');
    this.max = max;
    this.fensterMs = fensterMs;
    this.maxSchluessel = maxSchluessel;
    this.uhr = uhr;
    this.#letzteBereinigung = uhr();
    registriere(this);
  }

  get groesse() {
    return this.#fenster.size;
  }

  /** Removes every window that has ended. */
  raeume() {
    const now = this.uhr();
    this.#letzteBereinigung = now;
    for (const [k, f] of this.#fenster) if (now - f.start >= this.fensterMs) this.#fenster.delete(k);
  }

  /** Reads the state without counting (N-1: check before expensive work, count only when it is spent). */
  stand(key: string): LimitErgebnis {
    const now = this.uhr();
    const f = this.#fenster.get(key);
    if (!f || now - f.start >= this.fensterMs) return { erlaubt: true, retryNachS: 0 };
    const retryNachS = Math.max(1, Math.ceil((f.start + this.fensterMs - now) / 1000));
    return { erlaubt: f.anzahl < this.max, retryNachS };
  }

  /** Amount counted in the current window (0 if none). */
  verbraucht(key: string): number {
    const f = this.#fenster.get(key);
    return !f || this.uhr() - f.start >= this.fensterMs ? 0 : f.anzahl;
  }

  /** Counts `menge` units at once (ByteBudget counts bytes). */
  addiere(key: string, menge: number): LimitErgebnis {
    return this.#zaehle(key, menge);
  }

  pruefe(key: string): LimitErgebnis {
    return this.#zaehle(key, 1);
  }

  #zaehle(key: string, menge: number): LimitErgebnis {
    const now = this.uhr();
    if (now - this.#letzteBereinigung >= BEREINIGUNG_MS) this.raeume();
    let f = this.#fenster.get(key);
    if (!f || now - f.start >= this.fensterMs) {
      this.#aufraeumen(now);
      f = { start: now, anzahl: 0 };
      this.#fenster.delete(key);
      this.#fenster.set(key, f);
    }
    f.anzahl += menge;
    const retryNachS = Math.max(1, Math.ceil((f.start + this.fensterMs - now) / 1000));
    return { erlaubt: f.anzahl <= this.max, retryNachS };
  }

  #aufraeumen(now: number) {
    if (this.#fenster.size < this.maxSchluessel) return;
    for (const [k, f] of this.#fenster) if (now - f.start >= this.fensterMs) this.#fenster.delete(k);
    while (this.#fenster.size >= this.maxSchluessel) {
      const first = this.#fenster.keys().next().value;
      if (first === undefined) break;
      this.#fenster.delete(first);
    }
  }
}

/** Limits parallel work. `belege` answers at once; `warte` queues for a bounded time (FIFO). */
export class Parallelitaet {
  #laufend = 0;
  readonly #wartende: { weiter: (frei: (() => void) | null) => void; timer: ReturnType<typeof setTimeout> }[] = [];
  readonly max: number;
  readonly maxWartende: number;
  constructor(max: number, maxWartende = 0) {
    this.max = max;
    this.maxWartende = maxWartende;
  }

  get laufend() {
    return this.#laufend;
  }
  get wartend() {
    return this.#wartende.length;
  }

  belege(): (() => void) | null {
    if (this.#laufend >= this.max) return null;
    this.#laufend += 1;
    return this.#freigabe();
  }

  /** Waits at most `maxMs` for a slot; null if the queue is full or the time is up. */
  warte(maxMs: number): Promise<(() => void) | null> {
    const sofort = this.belege();
    if (sofort) return Promise.resolve(sofort);
    if (this.#wartende.length >= this.maxWartende) return Promise.resolve(null);
    return new Promise((resolve) => {
      const eintrag = {
        weiter: resolve,
        timer: setTimeout(() => {
          const i = this.#wartende.indexOf(eintrag);
          if (i >= 0) this.#wartende.splice(i, 1);
          resolve(null);
        }, maxMs),
      };
      eintrag.timer.unref?.();
      this.#wartende.push(eintrag);
    });
  }

  #freigabe(): () => void {
    let frei = false;
    return () => {
      if (frei) return;
      frei = true;
      const naechster = this.#wartende.shift();
      if (naechster) {
        // Hand the slot over directly; the count stays the same.
        clearTimeout(naechster.timer);
        naechster.weiter(this.#freigabe());
      } else {
        this.#laufend -= 1;
      }
    };
  }
}

/** A request body being read. leseBody (body.ts) updates `bytes` and sets `abbrechen`. */
export interface Lesevorgang {
  readonly start: number;
  bytes: number;
  /** Expected body size (declared Content-Length or the limit); set by leseBody. */
  erwartet?: number;
  /** Absolute deadline (ms) of the read; set by leseBody. */
  fristBis?: number;
  /** Set when the pool displaced this reader; leseBody then stops with grund 'verdraengt'. */
  verdraengt: boolean;
  abbrechen?: () => void;
  /** Releases the global SpeicherBudget reservation (set by Annahme when a budget is configured). */
  freiSpeicher?: () => void;
}

export interface AnnahmeOptionen {
  maxSlots: number;
  /** Sum of the reservations (declared Content-Length, else the body limit) of all readers. */
  maxBytes: number;
  /** Readers younger than this are never displaced. */
  schonfristMs: number;
  /** When the pool is full, readers with an average rate below this may be displaced (slowest first). 0 = never. */
  verdraengenUnterBytesProS: number;
  uhr?: Uhr;
  /** Shared memory budget across pools (P6-M-2). */
  global?: SpeicherBudget;
}

function zuLangsam(v: Lesevorgang, dauer: number, grenze: number): boolean {
  return (v.bytes * 1000) / dauer < grenze;
}

/**
 * N-4 fix 1: a reader that cannot finish before its deadline at its current average rate ends with 408
 * anyway, so it may be displaced even if it is fast. Holding a slot for the full deadline then needs a
 * rate that actually completes the body (which is rejected right after, e.g. CSRF), not just 256 KB/s.
 */
export function aussichtslos(v: Lesevorgang, now: number): boolean {
  if (v.erwartet === undefined || v.fristBis === undefined) return false;
  const dauer = now - v.start;
  if (dauer <= 0) return false;
  const rest = Math.max(0, v.erwartet - v.bytes);
  if (rest === 0) return false;
  const restZeit = v.fristBis - now;
  if (restZeit <= 0) return true;
  const rate = v.bytes / dauer; // bytes per ms
  return rate <= 0 || rest / rate > restZeit;
}

/**
 * Global memory budget for request bodies across all admission pools (SECURITY-REPORT P6-M-2).
 * A request reserves its body size (declared Content-Length, else the limit) when it is admitted to a
 * pool and keeps the reservation until the request has finished (reading, parsing, file checks, image
 * work, mail), so bodies waiting in work queues count as well. Readers that are still reading are
 * listed in `lesende`, so a pool can displace slow readers of any pool when the global budget is the
 * limiting factor. Held bodies (after reading) are never displaced; when they fill the budget, new
 * uploads get 503 until requests finish.
 */
export class SpeicherBudget {
  #belegt = 0;
  readonly max: number;
  /** Readers currently reading, with their pool (displacement rules) and global reservation. */
  readonly lesende = new Map<Lesevorgang, { annahme: Annahme; bytes: number }>();
  constructor(maxBytes: number) {
    this.max = maxBytes;
  }
  get belegt() {
    return this.#belegt;
  }
  get frei() {
    return this.max - this.#belegt;
  }
  /** Adds `bytes` unconditionally (callers check `frei` first); returns an idempotent release. */
  reserviere(bytes: number): () => void {
    const b = Math.max(0, bytes);
    this.#belegt += b;
    let frei = false;
    return () => {
      if (frei) return;
      frei = true;
      this.#belegt -= b;
    };
  }
}

/** Result of Annahme.belege: `frei` ends the read slot, `freiSpeicher` the global reservation (request end). */
export interface AnnahmePlatz {
  vorgang: Lesevorgang;
  frei: () => void;
  freiSpeicher: () => void;
}

/**
 * Admission for reading request bodies (SECURITY-REPORT N-2): bounded by slots and by reserved bytes,
 * optionally also by a global SpeicherBudget (P6-M-2). A slot is held only while the body is read. If
 * the pool (or the global budget) is full, the slowest readers (below a rate floor or hopeless, past a
 * grace period) are cancelled in favour of the new request instead of rejecting it, so slow uploads
 * cannot keep the form closed. For the global budget, readers of other pools count as candidates too.
 */
export class Annahme {
  readonly #aktiv = new Map<Lesevorgang, number>();
  #reserviert = 0;
  readonly o: Required<Omit<AnnahmeOptionen, 'global'>> & { global?: SpeicherBudget };
  constructor(o: AnnahmeOptionen) {
    this.o = { uhr: jetzt, ...o };
  }

  get laufend() {
    return this.#aktiv.size;
  }
  get reserviert() {
    return this.#reserviert;
  }

  #verdraengbar(v: Lesevorgang, now: number): boolean {
    const dauer = now - v.start;
    return dauer > 0 && dauer >= this.o.schonfristMs && (zuLangsam(v, dauer, this.o.verdraengenUnterBytesProS) || aussichtslos(v, now));
  }

  belege(reservierung: number): AnnahmePlatz | null {
    const r = Math.max(0, Math.min(reservierung, this.o.maxBytes));
    const g = this.o.global;
    const now = this.o.uhr();
    const poolPasst = (slots: number, bytes: number) => this.#aktiv.size - slots < this.o.maxSlots && this.#reserviert - bytes + r <= this.o.maxBytes;
    const globalPasst = (bytes: number) => !g || g.belegt - bytes + r <= g.max;
    if (!poolPasst(0, 0) || !globalPasst(0)) {
      // Pick victims (slowest first) only if displacing them actually makes room; otherwise touch nobody.
      const alle: { v: Lesevorgang; annahme: Annahme; res: number; global: number }[] = g
        ? [...g.lesende].map(([v, x]) => ({ v, annahme: x.annahme, res: x.annahme.#aktiv.get(v) ?? 0, global: x.bytes }))
        : [...this.#aktiv].map(([v, res]) => ({ v, annahme: this as Annahme, res, global: 0 }));
      const kandidaten = alle
        .filter((k) => k.annahme.#verdraengbar(k.v, now))
        .sort((a, b) => a.v.bytes / (now - a.v.start) - b.v.bytes / (now - b.v.start));
      const opfer: typeof alle = [];
      let slots = 0;
      let bytes = 0;
      let gBytes = 0;
      for (const k of kandidaten) {
        const poolOk = poolPasst(slots, bytes);
        const globalOk = globalPasst(gBytes);
        if (poolOk && globalOk) break;
        const eigen = k.annahme === this;
        // A reader of another pool only helps the global budget.
        if (!eigen && globalOk) continue;
        opfer.push(k);
        if (eigen) {
          slots += 1;
          bytes += k.res;
        }
        gBytes += k.global;
      }
      if (!poolPasst(slots, bytes) || !globalPasst(gBytes)) return null;
      for (const k of opfer) {
        k.annahme.#entferne(k.v);
        k.v.freiSpeicher?.();
        k.v.verdraengt = true;
        k.v.abbrechen?.();
      }
    }
    const vorgang: Lesevorgang = { start: now, bytes: 0, verdraengt: false };
    this.#aktiv.set(vorgang, r);
    this.#reserviert += r;
    let freiSpeicher = () => {};
    if (g) {
      freiSpeicher = g.reserviere(r);
      vorgang.freiSpeicher = freiSpeicher;
      g.lesende.set(vorgang, { annahme: this, bytes: r });
    }
    return { vorgang, frei: () => this.#entferne(vorgang), freiSpeicher };
  }

  #entferne(v: Lesevorgang) {
    this.o.global?.lesende.delete(v);
    const r = this.#aktiv.get(v);
    if (r === undefined) return;
    this.#aktiv.delete(v);
    this.#reserviert -= r;
  }
}

/** Parallel work per key (e.g. pseudonymous client key); entries vanish when their count drops to 0. */
export class SchluesselParallelitaet {
  readonly #laufend = new Map<string, number>();
  readonly maxProSchluessel: number;
  constructor(maxProSchluessel: number) {
    this.maxProSchluessel = maxProSchluessel;
  }
  get groesse() {
    return this.#laufend.size;
  }
  belege(key: string): (() => void) | null {
    const n = this.#laufend.get(key) ?? 0;
    if (n >= this.maxProSchluessel) return null;
    this.#laufend.set(key, n + 1);
    let frei = false;
    return () => {
      if (frei) return;
      frei = true;
      const rest = (this.#laufend.get(key) ?? 1) - 1;
      if (rest <= 0) this.#laufend.delete(key);
      else this.#laufend.set(key, rest);
    };
  }
}

/**
 * Byte budget per client (SECURITY-REPORT N-4 fix 2), shared by all upload endpoints:
 * - `reserviert`: sum of the reservations of the bodies this client is reading right now, at most
 *   `maxGleichzeitig` (one maximum body), so one client can never fill a pool alone;
 * - `fenster`: bytes announced per client within a fixed window (counted at admission with the declared
 *   Content-Length, or the limit when it is missing), so repeated large uploads run out.
 * Keys are the pseudonymous client keys from api.ts; nothing else is stored.
 */
export class ByteBudget {
  readonly #laufend = new Map<string, number>();
  readonly #fenster: RateLimiter;
  readonly maxGleichzeitig: number;
  constructor(o: { maxGleichzeitig: number; maxProFenster: number; fensterMs: number; uhr?: Uhr }) {
    this.maxGleichzeitig = o.maxGleichzeitig;
    // A RateLimiter counting bytes instead of requests (same window and cleanup rules).
    this.#fenster = new RateLimiter(o.maxProFenster, o.fensterMs, 20_000, o.uhr ?? jetzt);
  }

  get groesse() {
    return this.#laufend.size;
  }

  /** Reserves `bytes` for `key`; null if the client is already reading too much or its window is used up. */
  belege(key: string, bytes: number): { frei: () => void } | { frei?: undefined; grund: 'gleichzeitig' | 'fenster'; retryNachS: number } {
    const b = Math.max(0, Math.ceil(bytes));
    const laufend = this.#laufend.get(key) ?? 0;
    if (laufend + b > this.maxGleichzeitig) return { grund: 'gleichzeitig', retryNachS: 60 };
    const stand = this.#fenster.stand(key);
    if (!stand.erlaubt || this.#fenster.verbraucht(key) + b > this.#fenster.max) {
      return { grund: 'fenster', retryNachS: Math.max(stand.retryNachS, 60) };
    }
    this.#fenster.addiere(key, b);
    this.#laufend.set(key, laufend + b);
    let frei = false;
    return {
      frei: () => {
        if (frei) return;
        frei = true;
        const rest = (this.#laufend.get(key) ?? b) - b;
        if (rest <= 0) this.#laufend.delete(key);
        else this.#laufend.set(key, rest);
      },
    };
  }
}
