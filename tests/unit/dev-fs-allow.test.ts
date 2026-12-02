import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { worktreeFsAllow } from '../../scripts/lib/dev-fs-allow.mjs';

const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'fsallow-')));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('Worktree: Vite-fs.allow nur um das echte node_modules erweitern (nur dev)', () => {
  it('Hauptcheckout mit eigenem node_modules: keine Änderung', () => {
    const haupt = path.join(dir, 'haupt');
    mkdirSync(path.join(haupt, 'node_modules'), { recursive: true });
    expect(worktreeFsAllow(haupt)).toBeNull();
  });

  it('ohne node_modules: keine Änderung', () => {
    const leer = path.join(dir, 'leer');
    mkdirSync(leer);
    expect(worktreeFsAllow(leer)).toBeNull();
  });

  it('Symlink nach außen: genau Projektwurzel plus realpath von node_modules', () => {
    const haupt = path.join(dir, 'haupt2');
    const wt = path.join(haupt, '.claude', 'worktrees', 'a1');
    mkdirSync(path.join(haupt, 'node_modules'), { recursive: true });
    mkdirSync(wt, { recursive: true });
    symlinkSync(path.join(haupt, 'node_modules'), path.join(wt, 'node_modules'));
    expect(worktreeFsAllow(wt)).toEqual([wt, path.join(haupt, 'node_modules')]);
  });

  it('astro.config.mjs nutzt den Helfer nur bei command === dev', () => {
    const cfg = readFileSync(new URL('../../astro.config.mjs', import.meta.url), 'utf8');
    const block = cfg.slice(cfg.indexOf('function worktreeNodeModulesDev'), cfg.indexOf('// Acceptance-only pages'));
    expect(block).toMatch(/if \(command !== 'dev'\) return;[\s\S]*worktreeFsAllow/);
  });
});
