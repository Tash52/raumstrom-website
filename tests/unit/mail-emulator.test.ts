// architect: E2E mail emulator (tests/e2e/hilfen/mail-emulator.mjs, E2E_MAILPIT=emulator).
import net from 'node:net';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { starteMailEmulator } from '../e2e/hilfen/mail-emulator.mjs';
import { mailpitZertifikat } from '../e2e/mailpit/umgebung.ts';

const { dir, cert } = mailpitZertifikat();
let emu: Awaited<ReturnType<typeof starteMailEmulator>>;
const api = (p: string) => fetch(`http://127.0.0.1:${emu.apiPort}${p}`);

beforeAll(async () => {
  emu = await starteMailEmulator({ smtpPort: 0, apiPort: 0, key: readFileSync(path.join(dir, 'key.pem')), cert: readFileSync(cert) });
});
afterAll(() => emu.close());

/** Sends raw SMTP lines without TLS and returns the server replies. */
function klartext(zeilen: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const s = net.connect(emu.smtpPort, '127.0.0.1');
    let antwort = '';
    s.on('data', (d) => (antwort += d.toString()));
    s.on('error', reject);
    s.once('data', () => {
      for (const z of zeilen) s.write(`${z}\r\n`);
      setTimeout(() => {
        s.destroy();
        resolve(antwort);
      }, 300);
    });
  });
}

describe('Mail-Emulator', () => {
  it('lauscht nur auf 127.0.0.1 und verlangt STARTTLS vor MAIL/AUTH', async () => {
    const r = await klartext(['EHLO test', 'AUTH PLAIN AGUAZQ==', 'MAIL FROM:<a@b.test>', 'QUIT']);
    expect(r).toContain('250-STARTTLS');
    expect(r).not.toContain('AUTH PLAIN LOGIN');
    expect(r).toContain('538 Encryption required');
    expect(r).toContain('530 Must issue STARTTLS first');
  });

  it('nimmt Mails per STARTTLS mit Zertifikatsprüfung an und liefert sie über die Mailpit-API', async () => {
    const transport = nodemailer.createTransport({
      host: '127.0.0.1',
      port: emu.smtpPort,
      secure: false,
      requireTLS: true,
      auth: { user: 'e2e', pass: 'e2e-password' },
      tls: { ca: readFileSync(cert) },
    });
    const marker = `kennung-${Date.now()}`;
    await transport.sendMail({
      from: { name: 'RAUMSTROM Website', address: 'anfrage@raumstrom.de' },
      to: 'eingang@raumstrom.test',
      replyTo: { name: 'Erika Müller', address: 'kunde@beispiel.test' },
      subject: 'Neue Anfrage: Bad mit Ümlaut und einem recht langen Betreff, der umbrochen wird',
      text: `Hallo\n.\nZeile mit Punkt und ${marker}`,
      attachments: [{ filename: 'plan.pdf', content: Buffer.from('%PDF-1.7 test'), contentType: 'application/pdf' }],
    });
    transport.close();

    const suche = await (await api(`/api/v1/search?query=${encodeURIComponent(`to:"eingang@raumstrom.test" ${marker}`)}`)).json();
    expect(suche.messages_count).toBe(1);
    expect((await (await api(`/api/v1/search?query=${encodeURIComponent('to:"niemand@x.test"')}`)).json()).messages_count).toBe(0);
    const m = await (await api(`/api/v1/message/${suche.messages[0].ID}`)).json();
    expect(m.From).toEqual({ Name: 'RAUMSTROM Website', Address: 'anfrage@raumstrom.de' });
    expect(m.ReplyTo).toEqual([{ Name: 'Erika Müller', Address: 'kunde@beispiel.test' }]);
    expect(m.Subject).toBe('Neue Anfrage: Bad mit Ümlaut und einem recht langen Betreff, der umbrochen wird');
    expect(m.Text).toContain(`\n.\nZeile mit Punkt und ${marker}`);
    expect(m.HTML).toBe('');
    expect(m.Attachments).toEqual([{ PartID: '2', FileName: 'plan.pdf', ContentType: 'application/pdf', Size: 13 }]);
    const teil = Buffer.from(await (await api(`/api/v1/message/${m.ID}/part/2`)).arrayBuffer());
    expect(teil.toString()).toBe('%PDF-1.7 test');
  });
});
