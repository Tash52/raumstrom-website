import { z } from 'zod';
import { slug } from './shared.ts';

export const AUSFUEHRUNG = ['eigen', 'partner'] as const;

export const gewerkSchema = z.object({
  id: slug,
  name: z.string().min(1),
  /** `partner` renders "Ausführung durch unseren Meister-Partnerbetrieb" (plural for several). */
  ausfuehrung: z.enum(AUSFUEHRUNG),
  /** Wording checked by Handwerkskammer für Unterfranken. Never set without that check (see hwk_pruefung_verzicht). */
  hinweis_hwk_geprueft: z.boolean(),
});

export const gewerkeSchema = z
  .object({
    gewerke: z.array(gewerkSchema).min(1),
    /**
     * The operator consciously waives the HWK check of the wording and bears the risk (Betreiber
     * 02.12.2026). Unchecked Gewerke then no longer block check:launch (hint only); hinweis_hwk_geprueft
     * stays false because nothing was checked.
     */
    hwk_pruefung_verzicht: z.boolean().default(false),
  })
  .refine((d) => new Set(d.gewerke.map((g) => g.id)).size === d.gewerke.length, {
    message: 'Gewerke-IDs müssen eindeutig sein',
  });

/**
 * Gewerke behind the house connection fuse: if one of them is `eigen`, § 13 Abs. 2 NAV requires an entry in
 * the installer register of a grid operator (launch check: firma.handwerk.installateurverzeichnis_bestaetigt).
 */
export const ELEKTRO_GEWERKE_NAV = ['elektroinstallation', 'wallbox-installation', 'zaehlerschrank'] as const;

export type Gewerk = z.infer<typeof gewerkSchema>;
export type Gewerke = z.infer<typeof gewerkeSchema>;

/** Exactly one partner-executed Gewerk named. */
export const PARTNER_HINWEIS = 'Ausführung durch unseren Meister-Partnerbetrieb';
/** Several partner-executed Gewerke named (Orchestrator-Entscheidung Phase 2). */
export const PARTNER_HINWEIS_PLURAL = 'Ausführung durch unsere Meister-Partnerbetriebe';

/** Notice text for the number of partner-executed Gewerke; null for 0. */
export function partnerHinweisText(anzahl: number): string | null {
  if (anzahl <= 0) return null;
  return anzahl === 1 ? PARTNER_HINWEIS : PARTNER_HINWEIS_PLURAL;
}
