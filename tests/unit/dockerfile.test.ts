// backend-api: static check of Dockerfile, .dockerignore and compose.prod.yml (Docker is not available in the
// cloud container, hadolint neither). Syntax of every instruction plus the project rules:
// multi-stage, Node >= engines, production dependencies only, non-root, MALLOC_ARENA_MAX=2, healthcheck.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

const lies = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const ANWEISUNGEN = new Set(['FROM', 'RUN', 'CMD', 'LABEL', 'EXPOSE', 'ENV', 'ADD', 'COPY', 'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD', 'STOPSIGNAL', 'HEALTHCHECK', 'SHELL']);

/** Logical lines (continuations joined, comments and blank lines dropped). */
function zeilen(text: string): { cmd: string; rest: string }[] {
  const out: { cmd: string; rest: string }[] = [];
  let puffer = '';
  for (const roh of text.split('\n')) {
    const z = roh.trimEnd();
    if (!puffer && (z.trim() === '' || z.trim().startsWith('#'))) continue;
    if (z.endsWith('\\')) {
      puffer += z.slice(0, -1) + ' ';
      continue;
    }
    const ganz = (puffer + z).trim();
    puffer = '';
    const [cmd = '', ...rest] = ganz.split(/\s+/);
    out.push({ cmd: cmd.toUpperCase(), rest: rest.join(' ') });
  }
  expect(puffer).toBe('');
  return out;
}

const vgl = (a: string, b: string) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

describe('Dockerfile', () => {
  const text = lies('Dockerfile');
  const z = zeilen(text);

  it('only known instructions; exec form JSON is valid', () => {
    for (const { cmd, rest } of z) {
      expect(ANWEISUNGEN.has(cmd), cmd).toBe(true);
      if ((cmd === 'CMD' || cmd === 'ENTRYPOINT') && rest.startsWith('[')) expect(() => JSON.parse(rest)).not.toThrow();
      if (cmd === 'HEALTHCHECK') {
        const json = rest.slice(rest.indexOf('CMD ') + 4);
        expect(Array.isArray(JSON.parse(json))).toBe(true);
      }
    }
  });

  it('multi-stage with valid stage references and a Node version >= engines', () => {
    const engines = (JSON.parse(lies('package.json')) as { engines: { node: string } }).engines.node.replace('>=', '');
    const arg = /ARG NODE_IMAGE=node:(\d+\.\d+\.\d+)-/.exec(text);
    expect(arg).not.toBeNull();
    expect(vgl(arg![1]!, engines)).toBeGreaterThanOrEqual(0);
    const stufen = z.filter((l) => l.cmd === 'FROM').map((l) => /AS (\S+)$/i.exec(l.rest)?.[1]);
    expect(stufen).toEqual(['build', 'deps', 'runtime']);
    for (const l of z.filter((x) => x.cmd === 'COPY' && x.rest.includes('--from='))) {
      expect(stufen).toContain(/--from=(\S+)/.exec(l.rest)![1]);
    }
  });

  it('runtime: production dependencies only, non-root, MALLOC_ARENA_MAX=2, healthcheck, server start', () => {
    const runtime = text.slice(text.indexOf('AS runtime'));
    expect(text).toMatch(/npm ci --omit=dev/);
    expect(runtime).toMatch(/COPY --from=deps .*\/app\/node_modules/);
    expect(runtime).not.toMatch(/COPY --from=build [^\n]*node_modules/);
    expect(runtime).toMatch(/^USER node$/m);
    expect(runtime).toMatch(/MALLOC_ARENA_MAX=2/);
    expect(runtime).toMatch(/^HEALTHCHECK [^\n]*\\\n[^\n]*\/healthz/m);
    expect(runtime).toMatch(/^CMD \["node", "server\/server\.mjs"\]$/m);
    // USER comes before CMD and after all COPY steps
    const lzt = z.slice(z.findIndex((l) => l.cmd === 'FROM' && l.rest.endsWith('runtime')));
    const user = lzt.findIndex((l) => l.cmd === 'USER');
    expect(lzt.slice(user).some((l) => l.cmd === 'COPY' || l.cmd === 'RUN')).toBe(false);
    expect(text).not.toMatch(/ADD\s+https?:/);
  });

  it('.dockerignore keeps secrets and local state out', () => {
    const ign = lies('.dockerignore').split('\n').map((s) => s.trim());
    for (const e of ['.env', '.env.*', 'node_modules', 'dist', '.git', '.claude', '**/*.pem']) expect(ign).toContain(e);
  });

  it('compose.prod.yml: read-only, tmpfs, memory >= 1 GB, healthcheck', () => {
    const c = parse(lies('compose.prod.yml')) as { services: { web: Record<string, unknown> } };
    const w = c.services.web;
    expect(w.read_only).toBe(true);
    expect(w.tmpfs).toEqual([expect.stringMatching(/^\/tmp/)]);
    // 1536m until the security re-test confirms the global memory budget (P6-M-2) in a container.
    expect(w.mem_limit).toBe('1536m');
    expect(w.memswap_limit).toBe('1536m');
    expect((w.environment as Record<string, string>).MALLOC_ARENA_MAX).toBe('2');
    expect(w.cap_drop).toEqual(['ALL']);
    expect(w.healthcheck).toBeTruthy();
  });
});
