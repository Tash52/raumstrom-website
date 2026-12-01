<!-- Updated upstream: 2026-09-23. Adapted for RAUMSTROM, see ../QUELLE.md -->
# Core Web Vitals Thresholds (September 2026)

## Current Metrics

| Metric | Good | Needs Improvement | Poor |
|--------|------|-------------------|------|
| LCP (Largest Contentful Paint) | ≤2.5s | 2.5s-4.0s | >4.0s |
| INP (Interaction to Next Paint) | ≤200ms | 200ms-500ms | >500ms |
| CLS (Cumulative Layout Shift) | ≤0.1 | 0.1-0.25 | >0.25 |

## Key Facts
- INP replaced FID (First Input Delay) on **March 12, 2024**. FID was removed from Chrome's field-data tools (CrUX API, PageSpeed Insights) on **September 9, 2024**. INP is the sole interactivity metric.
- Evaluation uses the **75th percentile** of real user data (field data from CrUX).
- Google assesses at the **page level** and the **origin level**.
- Core Web Vitals are a **tiebreaker** ranking signal: they matter most when content quality is similar between competitors.
- **Thresholds unchanged since original definitions**: ignore claims of "tightened thresholds" from SEO blogs.
- **Anti-hallucination guard**: There is **no "Visual Stability Index" (VSI)**, **no "Core Web Vitals 2.0"**, no "Engagement Reliability" metric, and no LCP-lowered-to-2.0s change. The three stable metrics (LCP, INP, CLS) are the entire CWV set as of 2026.
- A new site has no CrUX field data before and shortly after launch; use lab data until then.

## LCP Subparts

| Subpart | What It Measures | Target |
|---------|------------------|--------|
| **TTFB** | Time to First Byte (server response) | <800ms |
| **Resource Load Delay** | Time from TTFB to resource request start | Minimize |
| **Resource Load Duration** | Time to download the LCP resource | Depends on size |
| **Element Render Delay** | Time from resource loaded to rendered | Minimize |

**Total LCP = TTFB + Resource Load Delay + Resource Load Duration + Element Render Delay**

## Soft Navigations

Chrome exposes soft-navigation entries for SPA route changes (upstream: default
from Chrome 151). Not relevant for this project: it uses native cross-document
view transitions, every navigation is a hard navigation.

## Measurement Sources

### Field Data (Real Users)
- Chrome User Experience Report (CrUX), PageSpeed Insights, Search Console
  (after launch, by the operator)

### Lab Data (Simulated)
- Lighthouse (run by `a11y-perf-tester` against the local build), Chrome
  DevTools

> Field data is what Google uses for ranking. Lab data is useful for debugging.

## Common Bottlenecks

### LCP
- Unoptimized hero images (compress, WebP/AVIF, explicit dimensions, preload
  the LCP image, no lazy-loading on it)
- Render-blocking CSS/JS
- Slow server response (TTFB above 0.8 s is not "good"): static files are
  precompressed (`.br`/`.gz`) and served by `server/static.mjs`; caching
  headers matter. No third-party CDN (project rule).
- Web font loading delay (self-hosted fonts, preload, `font-display`)

### INP
- Long JavaScript tasks on main thread (break into smaller tasks <50ms)
- Heavy event handlers
- Excessive DOM size (>1,500 elements is concerning)
- Layout thrashing (multiple forced reflows)
- Heavy islands (three.js) hydrating on pages that do not need them

### CLS
- Images/iframes without width/height dimensions
- Dynamically injected content above existing content
- Web fonts causing layout shift (metric-compatible fallbacks)
- Late-loading content pushing down the page

## Optimization Priority

1. **LCP**: Most impactful for perceived performance
2. **CLS**: Most common issue affecting user experience
3. **INP**: Matters most for interactive pages (planner)

## Tools in this project

- Lighthouse runs are done by `a11y-perf-tester` against the local build.
- No PageSpeed Insights API, no API keys, no external requests from agents.
- Lighthouse versions and categories change often; check the installed
  version before interpreting category names.
