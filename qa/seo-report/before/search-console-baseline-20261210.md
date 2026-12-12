# Google Search Console baseline – apgo.my (2026-12-10)

Recorded on 2026-12-10, the day the first batch of SEO/GEO changes went live, so it is the
"before" for the report. Property: Domain property `apgo.my` (covers apgo.my, www, http/https).

## Access
- Three verified owners, all company Google accounts (see Settings > Users and permissions).
  The Developer APGO account was added on 2026-12-10 with a DNS TXT record in Cloudflare; the two
  older TXT records belong to the other owners, so do not delete any of them.
- DNS for apgo.my is on Cloudflare (nameservers adaline / zod.ns.cloudflare.com), not at the registrar.
- The google-site-verification meta tag in layout/theme.liquid is the Taiwan store's (same code on apgo.tw).

## Sitemap
- No sitemap had ever been submitted. Submitted https://apgo.my/sitemap.xml on 2026-12-10.

## Search performance, last 3 months (8 Sep – 7 Dec 2026, web search)
| Metric | Value |
|---|---|
| Clicks | 4.52k |
| Impressions | 20.6k |
| Average CTR | 21.9% |
| Average position | 3.9 |

Top queries (clicks / impressions) – almost all brand searches:
| Query | Clicks | Impressions |
|---|---|---|
| apgo | 2,218 | 4,393 |
| apgo malaysia | 780 | 1,163 |
| apgo coating | 269 | 742 |
| apgo sdn bhd | 127 | 446 |
| apgo.my | 37 | 42 |
| apgo laundry detergent | 34 | 130 |
| agpo coating | 32 | 69 |
| apgo my | 30 | 36 |
| apgomy | 25 | 54 |
| apgo coating review | 14 | 167 |

792 queries in total. Generic searches (e.g. "car coating spray malaysia") do not appear near the top.

## Page indexing (Pages report)
- Indexed: 68
- Not indexed: 435
  - Blocked by robots.txt: 184 (Shopify blocks cart, search and filter URLs on purpose)
  - Excluded by 'noindex' tag: 98
  - Not found (404): 73
  - Alternative page with proper canonical tag: 53 (normal: variant / collection-path URLs)
  - Crawled – currently not indexed: 19
  - Page with redirect: 7
  - Blocked due to other 4xx issue: 1

Screenshot: search-console-performance-20261210.jpg

### What the 404 and noindex lists were (checked 2026-12-10)
- noindex 98: all `/customer_authentication/login?return_to=...` (Shopify's login page, noindex by design). Nothing to fix.
- 404 73:
  - 6 live products had dropped out of Google because they returned 404 during 11.11
    (headlight restorer, exterior plastic protectant, paint restorer, tyre gloss, 4th anniversary
    laundry promo, plus old variant URLs of the oil film remover). The live test passed, and indexing
    was requested for the first 5 on 2026-12-10 (the oil film remover's main URL was already indexed).
  - 27 draft products (old campaign copies / old sizes) and 4 removed pages or collections.
    31 new 301 redirects were added on 2026-12-10, and the existing Hari Raya Haji redirect (which pointed
    to a draft) was repointed. All 32 were tested 301 → 200.
  - 11 technical URLs Google picked out of scripts (/b, /v1/produce, /setQuantity, .m3u8 streams,
    an old theme asset) and /pages/short-videos: left as 404 on purpose.

# Bing Webmaster Tools baseline – apgo.my (2026-12-10)

Imported from Google Search Console on 2026-12-10 with the Developer APGO account (read-only access to
Search Console; no DNS change). Bing had already found https://apgo.my/sitemap.xml by itself through
robots.txt (discovered 10 Sep 2025, last read 5 Dec 2026, 83 URLs), so it was not resubmitted.

## Bing search, last 3 months (10 Sep – 8 Dec 2026)
| Metric | Value |
|---|---|
| Clicks | 72 |
| Impressions | 1.4K |

Bing's recommendations at import time: not enough inbound links from quality domains; many pages
with identical meta descriptions; many meta descriptions too short. These were read before Bing re-crawled
the SEO descriptions filled in on 2026-12-10.

## AI Performance (GEO), last 3 months – citations in Microsoft Copilot and partners
Total citations: 44. Cited pages:
| Page | Citations |
|---|---|
| /products/apgo-atomic-car-nano-coating-standard | 10 |
| / (home) | 8 |
| /pages/about-us | 6 |
| /products/apgo-atomic-crystal-car-nano-coating | 4 |
| /products/apgo-atomic-titanium-crystal-car-nano-coating-premium | 3 |
| /products/apgo-atomic-sealing-car-nano-coating | 2 |
| /products/apgo-laundry-detergent-special-promotion-1 | 2 |
| /products/apgo-floor-cleaner-special-bundle | 1 |
| /collections/atomic-coating-series | 1 |
| /products/apgo-atomic-glaze-car-nano-coating | 1 |
| /products/warehouse-clearance-sale-bundle | 1 |

Grounding queries: no data yet. Screenshot: bing-ai-performance-20261210.jpg
