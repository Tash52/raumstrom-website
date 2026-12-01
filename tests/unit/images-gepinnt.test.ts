// P8-I-4: container images in Compose files are pinned by tag and digest, Dependabot watches them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('Container-Images', () => {
  it('compose.test.yml: jedes Image mit Tag und Digest', () => {
    const compose = parse(readFileSync('compose.test.yml', 'utf8'));
    const images = Object.values<any>(compose.services).map((s) => s.image).filter(Boolean);
    expect(images.length).toBeGreaterThan(0);
    for (const i of images) expect(i).toMatch(/^[\w./-]+:v?\d[\w.-]*@sha256:[0-9a-f]{64}$/);
  });

  it('Dependabot beobachtet Dockerfile und Compose-Dateien', () => {
    const d = parse(readFileSync('.github/dependabot.yml', 'utf8'));
    const oeko = d.updates.map((u: any) => u['package-ecosystem']);
    expect(oeko).toEqual(expect.arrayContaining(['npm', 'github-actions', 'docker', 'docker-compose']));
  });
});
