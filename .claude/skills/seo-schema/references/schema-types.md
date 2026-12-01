<!-- Updated upstream: 2026-09-23. Adapted for RAUMSTROM (DE), see ../QUELLE.md -->
# Schema.org Types: Status & Recommendations (September 2026)

**Schema.org Version:** 30.1 (2026-09-16, upstream claim)

## Format Preference
Always use **JSON-LD** (`<script type="application/ld+json">`).
Google's documentation explicitly recommends JSON-LD over Microdata and RDFa.

**AI Search Note:** Do not claim a confirmed schema uplift for AI-generated answers without a cited primary source.

---

## Active: Recommend freely

| Type | Use Case | Key Properties |
|------|----------|----------------|
| Organization | Company info | name, url, logo, contactPoint, sameAs |
| LocalBusiness | Local businesses (subtypes e.g. HomeAndConstructionBusiness, Electrician) | name, address, telephone, openingHoursSpecification, geo |
| Service | Service businesses | name, provider, areaServed, description, offers |
| Article | Blog posts, guides | headline, author, datePublished, dateModified, image, publisher |
| BlogPosting | Blog content | Same as Article + blog-specific context |
| Review | Individual reviews (real only, § 5b UWG) | reviewRating, author, itemReviewed, reviewBody |
| AggregateRating | Rating summaries (real only) | ratingValue, reviewCount, bestRating, worstRating |
| BreadcrumbList | Navigation | itemListElement with position, name, item; breadcrumb rich results show on desktop only, not mobile (since 2025-01-22) |
| WebSite | Site-level | name, url (SearchAction is machine-readable only; no sitelinks search box benefit) |
| WebPage | Page-level | name, description, datePublished, dateModified |
| Person | Author/team | name, jobTitle, url, sameAs, image, worksFor |
| ContactPage | Contact pages | name, url |
| ProfilePage | Author/creator profiles | mainEntity (Person), name, url, description, sameAs |
| ImageObject | Image content | contentUrl, caption, creator, copyrightHolder |
| VideoObject | Video content | name, description, thumbnailUrl, uploadDate, duration, contentUrl |
| Event | Events | eligible only for events bookable by the general public at a physical location (since 2025-06-05) |
| JobPosting | Job listings | title, description, datePosted, hiringOrganization, jobLocation |
| Product / Offer / ProductGroup | Only for real products with prices (not used on this site) | name, image, offers |
| QAPage | Genuine user Q&A pages | mainEntity (Question), acceptedAnswer, suggestedAnswer |

Upstream also lists SoftwareApplication, WebApplication, NewsArticle, Course,
DiscussionForumPosting and Education Q&A as active; not relevant here.

---

## No Google rich results: FAQPage

| Type | SERP status | Since |
|------|------------|-------|
| FAQPage | Rich results fully retired: no SERP feature for any site | May 7, 2026 |

> Google retired FAQ rich results entirely on **May 7, 2026** (upstream claim).
> - **Existing FAQPage**: Flag at Info priority, not Critical. Do **not** recommend removal solely because rich results retired.
> - **Adding new FAQPage**: No Google SERP benefit; do not recommend it for Google SERP benefit.
> - FAQPage AI-citation benefit is unconfirmed.

---

## Deprecated: Never recommend

| Type | Status | Since | Notes |
|------|--------|-------|-------|
| HowTo | Rich results fully removed | September 2023 | Google stopped showing how-to rich results |
| SpecialAnnouncement | Deprecated | July 31, 2025 | COVID-era schema, no longer processed |
| CourseInfo | Retired from rich results | June 2025 | Merged into Course |
| EstimatedSalary | Retired from rich results | June 2025 | No longer displayed |
| LearningVideo | Retired from rich results | June 2025 | Use VideoObject instead |
| ClaimReview | Retired from rich results | June 2025 | Still used by Fact Check Explorer |
| VehicleListing | Retired from rich results | June 2025 | Vehicle listing structured data discontinued |
| Practice Problem | Retired from rich results | Deprecation notice 2025-11-05 | Tooling support removed starting January 2026 |
| Dataset | No Google **Search** rich result | Clarified 2025-11-05 | **Not discontinued**: used by Dataset Search |

> Tooling-removal timeline: see `deprecated-types-2024-2026.md`.

---

## Review markup rules (Google + DE law)

- Review snippet guideline (2026-07-24, upstream claim): fake or undisclosed
  incentivized reviews make the markup ineligible.
- Google does not show stars for ratings a business publishes about itself on
  its own `Organization`/`LocalBusiness` ("self-serving reviews").
- § 5b Abs. 3 UWG: notice on how genuineness is ensured, next to displayed
  reviews. UWG Anhang Nr. 23b/23c: fake reviews are always unfair.

---

## Validation Checklist

For any schema block, verify:

1. `@context` is `"https://schema.org"` (not http)
2. `@type` is a valid, non-deprecated type
3. All required properties are present
4. Property values match expected data types
5. No placeholder text (`[[PLATZHALTER: …]]`, `[Business Name]`, `REPLACE…`)
6. URLs are absolute and on the own domain (except `sameAs`)
7. Dates are in ISO 8601 format
8. Values match the visible page and `firma.yaml`
9. Wording rules of CLAUDE.md respected in every string

## Testing

- Local: `scripts/validate-schema.py` on `dist/` (see SKILL.md).
- External (operator, in a browser, after launch only): Google Rich Results
  Test, validator.schema.org. Not reachable from the agent environment.
