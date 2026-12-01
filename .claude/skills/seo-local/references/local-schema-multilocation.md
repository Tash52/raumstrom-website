# Local Schema: Multi-Location Pattern and Deprecated Types

> Adapted for RAUMSTROM (DE), see ../QUELLE.md. RAUMSTROM has one location;
> regional pages (`/regionen/…`) are NOT separate locations and must not get
> their own LocalBusiness with an invented address. Use this pattern only if a
> real second branch exists.

## Multi-Location Schema Pattern

```json
// Homepage: Organization
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://example.de/#org",
  "name": "Brand Name",
  "url": "https://example.de/"
}

// Each real branch page: individual LocalBusiness
{
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": "https://example.de/standorte/ort/#standort",
  "name": "Brand Name – Ort",
  "branchOf": { "@id": "https://example.de/#org" },
  "address": { "@type": "PostalAddress", "addressCountry": "DE" },
  "telephone": "+49…",
  "openingHoursSpecification": []
}
```

(Comments and `…` are illustration only, not valid JSON-LD. Values come from
`getFirma()`; placeholders are never emitted.)

Use `@id` for unique identifiers per location. Subdirectories are generally
preferred over subdomains (practitioner consensus).

For regional pages without a branch: reference the single business by `@id`
and describe the place via `areaServed` on the `Service`, or not at all.

---

## Deprecated/Invalid Local Schema

| Type | Status | Date | Use Instead |
|------|--------|------|-------------|
| `HowTo` | Rich results removed | September 2023 | None |
| `SpecialAnnouncement` | Deprecated | July 31, 2025 | None |
| `VehicleListing` | Rich results removed | June 12, 2025 | `Car` + `Offer` |
| `Attorney` | Deprecated by Schema.org | -- | `LegalService` + `Person` |
