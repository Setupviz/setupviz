# SetupViz safeguards and owner checklist

## Implemented

- Fit results state “Estimated fit—verify measurements before buying”; positive results describe the model rather than guaranteeing physical fit. Overlap and off-desk checks are unchanged.
- Product cards expose their catalog measurement source and monitor estimation notes. Photo-derived outlines and panel offsets remain estimates. Affiliate commission text remains beside paid product/cart links.
- Amazon pricing stays off unless `AMAZON_PRICING_ENABLED` is exactly `true`, credentials exist, and `PRICE_RATE_LIMITER` is usable. Missing/broken limiters fail closed; rejected requests return 429 with a 60-second Retry-After. Upstream requests have five-second timeouts. Fixed diagnostic events omit request data and credentials.
- Weekly Dependabot updates cover npm and Actions. Push/PR/weekly checks include npm audit, browser tests and pricing unit tests. Daily live desktop/mobile smoke checks detect JavaScript errors and missing fit/source disclosures. GitHub Actions notifications must be enabled by the owner; this is periodic detection, not real-time error monitoring or an uptime guarantee.

## Measuring Amazon referrals

The shopping list emits `shop_home`, `shop_builder` or `shop_share` on open. The comparison tool emits `compare_open` and homepage example changes emit `example_*`. These are aggregate events in `setupviz_clicks`. A visitor can trigger each event multiple times.

Amazon links use the tracking IDs in `web/src/affiliate.js`. Static pages, interactive tools and older `/go/` links use the same mapping. Deploy a new build to change it. Cart URLs use the same ID for `AssociateTag` and `tag`. The shopper confirms the selection on Amazon. One selected item opens its product page.

The browser sends a separate first-party count for a click, tap, middle click or keyboard activation. These counts are approximate. Script blockers and context-menu actions can skip them, and repeated clicks can produce multiple counts. Following a direct link does not depend on sending the count. Older `/go/` requests retain separate navigation and user-gesture fields. HEAD and explicit prefetch requests are skipped.

```sql
SELECT blob2 AS placement, blob1 AS link_type,
       SUM(double4 * _sample_interval) AS direct_clicks,
       SUM(double5 * _sample_interval) AS first_clicks_per_page,
       SUM(double6 * _sample_interval) AS clicks_after_guide_edit,
       SUM(double3 * _sample_interval) AS legacy_navigations,
       SUM(double2 * _sample_interval) AS legacy_gestures
FROM setupviz_clicks
WHERE blob1 IN ('item', 'cart') AND timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY placement, link_type
ORDER BY direct_clicks DESC
FORMAT JSON
```

The size guides have three placements, `size-pad`, `size-keyboard` and `size-mouse`. They use the existing US gear tracking ID. A first click is the first paid link activation in a loaded document. Reloads and new tabs start fresh. An edited click follows a trusted size, example or mouse selection on that guide. These fields are zero on older records. Neither field identifies visitors or attributes Amazon orders to a particular guide.

Use the Analytics Engine SQL API for these queries. A guide view counts after four continuous foreground seconds or an earlier interaction with a link or button or a valid edit. Edits count once per document. Copy counts are attempts and can repeat. Inputs and copied fragments stay out of the event data.

```sql
SELECT blob2 AS step, SUM(_sample_interval) AS total
FROM setupviz_clicks
WHERE blob1 = 'event' AND blob2 LIKE 'size_%'
  AND timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY step
ORDER BY step
FORMAT JSON
```

Check [Amazon's reports](https://affiliate-program.amazon.com/home/reports) by tracking ID for orders, shipments and earnings. The homepage and builder use the builder ID, shared lists use the share ID, and fit, product, guide and comparison links use the gear ID. Multi-item shopping lists use the cart ID. A browser click cannot establish commission eligibility.

For release checks, run `npm run build`, `node --test scripts/tests/*.test.mjs` and `node scripts/verify/shopping.mjs` inside `web`. Browser checks intercept all outgoing shopping requests locally. Use the signed-in [Amazon Link Checker](https://affiliate-program.amazon.com/home/tools/linkchecker) when changing a link format or tracking ID. It verifies tagging only. Avoid bulk visits and self-purchases.

When a listing lacks a current offer or its exact variant needs checking, set `checkAvailability: true` on the catalog entry. It stays available for layouts, comparison and individual checks. Shopping lists require an explicit selection for that item. Clear the flag after verifying the same ASIN and variant have a purchasable offer. Never silently substitute a different model.

## Before enabling Amazon pricing

Do not enable solely by adding credentials. Confirm Amazon API/affiliate eligibility, permitted display/caching rules, product mapping and required disclosures. Configure and verify a Cloudflare rate limiting binding named `PRICE_RATE_LIMITER` (suggested initial limit 10 requests/60 seconds per IP), load-test caching/upstream request volume and verify billing limits. The binding limiter is per Cloudflare location and permissive/approximate, not a global quota or spending cap. The deploy script preserves existing ratelimit bindings; it does not create one. No binding or Amazon access was provisioned in this change.

## Cloudflare observed on the Mac mini, 2026-11-04

The signed-in dashboard shows Workers Free active, no SetupViz runtime variables or bindings, and Logs, Traces and Issues off. Metrics show errors but are not proactive notifications. Repository builds are not connected; existing releases were manual API uploads. No paid service was enabled.

The Platform Notifications page shows an empty state with “Create a notification”; no configured platform billing notification was visible. Workers/Durable Objects spend-policy availability/enforcement remain unverified. Budget alerts do not cap or stop usage. Cloudflare documents spend policies with `usage_block`, eligibility and asynchronous enforcement caveats; verify actual account configuration before relying on them. Free-tier limits are not an account-wide spending cap, and do not cover future upgrades or other products.

- [Budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/)
- [Spend policies](https://developers.cloudflare.com/api/resources/billing/subresources/spend_policies/)
- [Rate limiting semantics](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

## Input and legal review still needed

- Confirm original logo creator, ownership and license. A GitHub organization avatar is not evidence of a license or ownership transfer.
- Have a Puerto Rico business attorney review the terms, including the $50 liability limit, consumer rights, governing-law/jurisdiction provisions, affiliate disclosures and privacy practices. Disclaimers do not eliminate liability or prevent lawsuits. No enforceability conclusion is made here.
- Decide whether to activate error-log retention/alert delivery and confirm costs before paid monitoring. Select a notification recipient and enable GitHub Actions failure notifications.
- Confirm actual billing alerts/spend policy and acceptable availability tradeoffs if requests are blocked.

## Existing test findings

The separate, currently unused Python recommendation backend has three failing recommendation tests because `recommend()` calculates ranking but returns no result. This predates these changes and is not used by the deployed static Worker. The CI check deliberately reports the failure; it is not suppressed. The first-paint test initially exceeded its strict timing threshold during concurrent desktop/browser tests, then passed at 98 ms (home) and 108 ms (builder) worst samples after other tests finished.

## Deployment evidence

Commit `82f2a88` was deployed from the Mac mini through the existing Cloudflare browser session as Worker version `fb052cde`, confirmed at 100% traffic. Live safeguards checks passed at 390px and 1280px and `/api/prices` returned an empty price map. The existing production-only `og-launch-v1.png` was preserved and added to GitHub.

Dependabot ran successfully and opened update PRs. The first GitHub Actions run passed installation, audit, build and all six pricing tests but failed the first-paint budget on the shared runner (255/286 ms). CI now runs functional checks independently of this timing check, and the separate Python job keeps its existing failures visible.

## Follow-up fixes requested by the owner

The owner subsequently requested fixes for the failing checks. The Python
recommender now returns the requested number of ranked results and their size
comparison reasons; all 20 existing tests pass. The generated HTML embeds the
unchanged shared stylesheet and preloads the primary font, removing a blocking
stylesheet request and late font discovery. The first-paint threshold remains
200 ms and CPU throttling remains 4x; no test threshold or assertion was relaxed.

The first frame is now allowed to paint before catalog loading and interactive
initialization. Dependency order and the existing failed-data recovery remain
intact. The paint check runs earlier in CI for faster diagnostics; both it and
functional checks still run and retain their original failure criteria.

## Growth phase 1: owner steps (November 15, 2026)

The code for step counts, "will it fit" pages, Save image, link previews, short links and the setups gallery is on the `growth-phase1` branch. Everything works without new Cloudflare services except short links and the gallery, which stay off (long links keep working, the gallery says it opens soon) until step 3.

1. **Search Console.** Add `setupviz.com` as a Domain property in Google Search Console, verify it with the DNS TXT record (Cloudflare DNS), and submit `https://setupviz.com/sitemap.xml`. Do the same in Bing Webmaster Tools (it can import from Search Console). The sitemap now lists the 110 gear pages, 145 fit pages and the gallery.
2. **Analytics Engine.** In Workers & Pages > setupviz > Settings > Bindings, add an Analytics Engine binding named `CLICKS` (dataset e.g. `setupviz_clicks`). It stores direct-link counts from `/e/`, older requests from `/go/` and step counts from `/e` including `setup_changed`, `share_link`, `save_image`, `try_click`, `short_link`, `publish`, `vote`. Query them in the Analytics Engine SQL API, e.g. `SELECT blob2 AS step, SUM(_sample_interval) AS n FROM setupviz_clicks WHERE blob1 = 'event' AND timestamp > NOW() - INTERVAL '7' DAY GROUP BY step`.
3. **D1 for short links and the gallery.** Create a D1 database (Workers & Pages > D1 > Create, name `setupviz`), run `web/schema.sql` in its console, then bind it to the Worker as `DB`. Free plan limits: 5 GB storage, 100,000 writes and 5 million reads a day.
4. **Rate limit (recommended).** Add a Rate limiting binding named `SETUPS_RATE_LIMITER` (suggested 20 requests per 60 seconds). It limits creating links, publishing and voting per network. Without it those still work, bounded only by D1's free limits.
5. **Deploy.** `node scripts/deploy-worker.mjs` now keeps D1 bindings as well as the existing ones.

Removing a gallery entry: in the D1 console, `UPDATE setups SET published = 0 WHERE id = '<id>';`. Entries contain only catalog products, positions and desk sizes, never text people typed, so there is nothing to moderate beyond spam votes.

The link-preview image (`/og/setup.png`) is drawn in the Worker in about 6 ms warm and cached per data center for a day.
