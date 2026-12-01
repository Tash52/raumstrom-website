<!-- Updated upstream: 2026-09-23. Adapted for RAUMSTROM (DE), see ../QUELLE.md -->
# Local SEO Ranking Signals & Benchmarks (September 2026)

> Figures come from industry studies, mostly with US samples. They were not
> checked against primary sources for this project. Orientation only, never use
> them as facts in website copy.

## Source Key

- **Confirmed**: Google official documentation or employee statements
- **Study**: Data-driven industry research from recognized firms
- **Consensus**: Practitioner agreement without controlled testing
- **Caution**: Single-source or unverified claims

---

## Whitespark 2026 Local Search Ranking Factors

Published November 6, 2025. 47 experts surveyed across 187 factors. (Study)

### Local Pack/Maps Factor Groups

| Factor Group | Weight | Trend |
|---|---|---|
| GBP Signals | **32%** | Stable (top group) |
| Review Signals | **~20%** | Up from ~16% in 2023 |
| On-Page Signals | ~15-19% | Slight decline |
| Link Signals | Declining | Continued multi-year drop |
| Behavioral/Engagement | Rising | Clicks, calls, direction requests |
| Citation Signals | Lower for Pack | But 3 of top 5 AI visibility factors are citation-related |
| Social Signals | New entry | First time measured |
| AI Search Signals | New category | Added for the first time |

### Top 15 Individual Local Pack Factors

1. Primary GBP category (score: 193)
2. Keywords in GBP business title (score: 181)
3. Proximity of address to search point (score: 176)
4. Verified GBP
5. Business open at time of search (Sterling Sky controlled study)
6. High numerical Google ratings
7. Quantity of native Google reviews
8. Additional GBP categories
9. Review recency/velocity
10. Dedicated service pages
11. Domain authority
12. NAP consistency
13. Spam listing removal
14. Quality backlinks
15. Review sentiment

Note: "Keywords in GBP business title" must not be read as advice to stuff the
business name. The GBP name must match the real company name
(`firma.firmierung`); keyword stuffing violates Google's guidelines.

### Top Negative Factors

1. Incorrect primary category (score: 176) -- single worst mistake
2. Duplicate profiles at same address (score: 142)

---

## Search Atlas ML Study (August 2025)

XGBoost regression model, explains 92-93% of variance. (Study)

| Factor | Variance Explained |
|--------|-------------------|
| Proximity | **55.2%** |
| Review Count | **19.2%** |
| Domain Power | 5.9% |
| Semantic Relevance in Reviews | 5.3% |
| All others | <5% each |

---

## Review Benchmarks

### Sterling Sky Findings (2025, Study)

- Reported ranking boost around 10 reviews; rankings reportedly drop when new
  reviews stop for about three weeks. Single-source, treat as Caution.

### BrightLocal LCRS 2026 (February 2026, Study, US/UK sample)

| Metric | Value |
|--------|-------|
| Only care about reviews in last 3 months | 74% |
| "Always" read reviews | 41% (up from 29% in 2025) |
| Only use 4.5+ stars | 31% (up from 17% in 2025) |
| Only use 4+ stars | 68% (up from 55% in 2025) |
| Consumers use average review sites | 6 platforms |

### Legal frame and enforcement (DE/EU)

- **§ 5b Abs. 3 UWG**: whoever makes consumer reviews accessible must say
  whether and how it ensures that they come from real customers.
- **UWG Anhang Nr. 23b/23c**: claiming genuineness without reasonable checks,
  and submitting or commissioning fake reviews, are always unfair (blacklist).
- **Review gating** is prohibited by Google's fake engagement policy.
- Google reported blocking/removing 240M+ policy-violating reviews in 2024
  (Confirmed).
- Project rule: reviews only real, only with § 5b notice, `aggregateRating`
  only with real reviews visible on the same page.

---

## Directory Tiers (Germany)

### Tier 1

| Source | Why It Matters |
|--------|---------------|
| Google Business Profile | Primary local signal source |
| Bing Places | Reported data source for Copilot/ChatGPT local answers |
| Apple Business / Apple Maps | Used by Siri/Apple Maps; verify current product name against Apple before asserting |

### Tier 2 (broad German directories)

Gelbe Seiten, Das Örtliche, 11880

### Tier 3 (trade-specific)

- Betriebsverzeichnis der zuständigen Handwerkskammer (follows the
  Handwerksrolle; entity verification)
- Social profiles listed in `firma.social`, if any

US data aggregators (Data Axle, Neustar) are not relevant for Germany and were
removed from this copy. No German aggregator was verified for this project.

---

## GBP Feature Status (March 2026)

### Deprecated/Removed

| Feature | Date | Replacement |
|---------|------|------------|
| GBP Messaging/Chat | Jul 31, 2024 | None |
| Call History/Tracking | Jul 31, 2024 | None |
| GBP-hosted websites | Historically reported; unverified | Recheck live primary source before advising redirects |
| Q&A (API; public Q&A being phased out) | API discontinued Nov 3, 2025 | Put FAQs on the website |

### Active Features

Posts (with scheduling), Services menu, Attributes, Photos/Video, Local Lists,
AI-generated "Suggest Description", Google Verified badge (availability in
Germany not verified)

### Key GBP Insights

- **Posts**: No direct ranking impact (WebFX empirical testing). (Study)
- **Photos**: "Likely a ranking benefit adding some vs none, but not continued
  benefit adding more" (WebFX). Geotagging has NO impact. (Study)
- **Attributes**: minor, targeted impact only. (Study)

---

## Algorithm Updates Affecting Local (2025-2026)

| Update | Date | Impact | Source |
|--------|------|--------|--------|
| March 2025 Core | Mar 13-27 | Third-party reports: E-E-A-T emphasis, thin/AI content losses | Dates confirmed |
| June 2025 Core | Jun 30-Jul 17 | General quality focus (third-party reading) | Dates confirmed |
| August 2025 Spam | Aug 26-Sep 22 | Google named no target; third-party reports cite keyword stuffing, fake reviews, PBNs | Dates confirmed |
| December 2025 Core | Dec 11-29 | Broad core update | Dates confirmed |
| March 2026 Spam | Mar 24 | Fast spam refresh | Dates confirmed |
| March 2026 Core | Mar 27-Apr 8 | First core update of 2026 | Dates confirmed |
| May 2026 Core | May 21-Jun 2 | Second core update of 2026 | Dates confirmed |
| June 2026 Spam | Jun 24-26 | Normal spam update, all languages | Dates confirmed |
| August 2026 Spam | Aug 18-21 | Normal spam update | Dates confirmed |
| September 2026 Spam | Sep 24-Oct 8 | Normal spam update; Google named no target | Dates confirmed |
| "Diversity Update" | 2025 | Harder to rank in both map pack AND organic simultaneously | Study (Sterling Sky) |

> Dates as given upstream ("Dates confirmed" refers to the Search Status
> Dashboard; not re-checked here). The "Impact" column is third-party
> interpretation, not Google fact.

---

Voice search, AI search impact on local, Local Pack structure and proximity:
`local-search-behavior.md`.
