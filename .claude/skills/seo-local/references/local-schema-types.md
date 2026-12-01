<!-- Updated upstream: 2026-03-23. Adapted for RAUMSTROM (DE), see ../QUELLE.md -->
# Local Schema Types & Home Services Pattern

Schema is NOT a direct ranking factor (Google statements). It helps entity
understanding and machine-readable business data.

---

## Relevant LocalBusiness Subtypes (Home Services / Construction)

| Schema Type | Use For |
|-------------|---------|
| `HomeAndConstructionBusiness` | Generic home/construction business (fallback, and the type named in `seo-specialist.md`) |
| `Electrician` | Electrical work |
| `GeneralContractor` | General contracting / renovation coordination |
| `HousePainter` | Painting |
| `HVACBusiness` | Heating, ventilation, air conditioning |
| `Plumber` | Plumbing |
| `RoofingContractor` | Roofing |
| `Locksmith` | Locksmith |

Rule for this project: use a specific subtype only for a trade RAUMSTROM
executes itself (`gewerke.yaml`, `ausfuehrung: eigen`). Partner trades are
`Service` entries with the partner notice on the page; do not claim them as own
execution. `@type` may be a list (e.g. `["HomeAndConstructionBusiness",
"Electrician"]`) if both are true.

Other subtypes (restaurants, healthcare, legal, real estate, automotive) were
removed from this copy as not relevant.

---

## Required vs Recommended Properties

Per Google's LocalBusiness documentation (as cited upstream, December 2025).

### Required (Minimum)

| Property | Type | Notes |
|----------|------|-------|
| `name` | Text | Company name as registered (`firma.firmierung`), identical to GBP |
| `address` | PostalAddress | `streetAddress`, `postalCode`, `addressLocality`, `addressCountry: "DE"` (`addressRegion` optional, e.g. federal state) |

### Recommended

| Property | Type | Notes |
|----------|------|-------|
| `telephone` | Text | E.164 (`+49…`), must match page NAP |
| `email` | Text | from `firma.kontakt.email` |
| `url` | URL | Absolute canonical URL (from `site`) |
| `openingHoursSpecification` | OpeningHoursSpecification | `dayOfWeek`, `opens`, `closes` (HH:MM); only real hours |
| `image` / `logo` | URL | Absolute, self-hosted |
| `geo` | GeoCoordinates | **≥ 5 decimal places**, only if real coordinates are known |
| `aggregateRating` | AggregateRating | **only** with real reviews visible on the same page (§ 5b UWG); no rich result for self-published business ratings |
| `review` | Review | only real reviews |
| `priceRange` | Text | Omit unless agreed with the operator (no price promises) |

### SAB-Specific

| Property | Type | Notes |
|----------|------|-------|
| `areaServed` | City/Place | Not in Google's recommended list but valid Schema.org. Named places from `firma.einzugsgebiet.orte` with `bestaetigt: true`. `sameAs` to Wikidata optional (no runtime request, just a URL string). |

---

## Home Services Pattern

```
HomeAndConstructionBusiness (or Electrician etc., see rule above)
  + @id: "<site>/#organisation"
  + areaServed: named places
  + Service on each service page: name, description, provider → { "@id": "<site>/#organisation" }, areaServed
  + hasOfferCatalog (optional) listing the services
```

**SAB note** (Sterling Sky, March 2025, Study): the service area set in GBP does
not currently affect rankings; rankings follow the verification address.

---

## Directory Sources (Germany)

Google Business Profile, Bing Places, Apple Business/Apple Maps, Gelbe Seiten,
Das Örtliche, 11880, Betriebsverzeichnis der Handwerkskammer. US directories
(BBB, Yelp, Thumbtack, Angi, Houzz, Nextdoor) were removed from this copy.

---

Multi-location schema pattern and deprecated or invalid local schema:
`local-schema-multilocation.md`.
