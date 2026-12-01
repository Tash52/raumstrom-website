// P8-L-1: RAUMSTROM_STAGING from the environment must never turn `npm run build` into a staging build.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { astroAufruf, stagingVariableFehler } from '../../scripts/lib/staging.mjs';

describe('RAUMSTROM_STAGING (scripts/astro.mjs)', () => {
  it('setzt den Wert immer explizit aus --staging', () => {
    expect(astroAufruf(['build', '--staging'], {}).env.RAUMSTROM_STAGING).toBe('1');
    expect(astroAufruf(['build', '--staging'], {}).args).toEqual(['build']);
    expect(astroAufruf(['build'], {}).env.RAUMSTROM_STAGING).toBe('0');
    expect(astroAufruf(['build'], {}).env.ASTRO_TELEMETRY_DISABLED).toBe('1');
  });

  it('überschreibt einen geerbten Wert ohne --staging und meldet das', () => {
    const r = astroAufruf(['build'], { RAUMSTROM_STAGING: '1', PATH: '/bin' });
    expect(r.env.RAUMSTROM_STAGING).toBe('0');
    expect(r.env.PATH).toBe('/bin');
    expect(r.staging).toBe(false);
    expect(r.ueberschrieben).toBe(true);
    expect(astroAufruf(['build'], { RAUMSTROM_STAGING: '' }).ueberschrieben).toBe(false);
    expect(astroAufruf(['build', '--staging'], { RAUMSTROM_STAGING: '1' }).ueberschrieben).toBe(false);
  });

  it('package.json: build ohne, build:staging mit --staging', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(scripts.build).toMatch(/node scripts\/check-launch\.mjs && node scripts\/astro\.mjs build$/);
    expect(scripts['build:staging']).toMatch(/node scripts\/astro\.mjs build --staging$/);
  });
});

describe('RAUMSTROM_STAGING (Launch-Check)', () => {
  it('Fehler nur ohne --allow-placeholders und nur bei gesetztem Wert', () => {
    expect(stagingVariableFehler({ RAUMSTROM_STAGING: '1' }, false)).toContain('RAUMSTROM_STAGING');
    expect(stagingVariableFehler({ RAUMSTROM_STAGING: '0' }, false)).toContain('RAUMSTROM_STAGING');
    expect(stagingVariableFehler({ RAUMSTROM_STAGING: '' }, false)).toBeNull();
    expect(stagingVariableFehler({}, false)).toBeNull();
    expect(stagingVariableFehler({ RAUMSTROM_STAGING: '1' }, true)).toBeNull();
  });

  it('CLI: Produktions-Check bricht ab, Staging-Check nicht', () => {
    const env = { PATH: process.env.PATH ?? '', LAUNCH_DNS: 'aus', RAUMSTROM_STAGING: '1' };
    const prod = spawnSync(process.execPath, ['scripts/check-launch.mjs'], { env, encoding: 'utf8' });
    expect(prod.status).toBe(1);
    expect(prod.stderr).toContain('Produktions-Build abgebrochen: RAUMSTROM_STAGING="1"');
    expect(spawnSync(process.execPath, ['scripts/check-launch.mjs', '--allow-placeholders'], { env }).status).toBe(0);
  });
});
