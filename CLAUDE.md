# sat-refer.com
Michael Flynn's Starlink referral site. A push to `main` deploys to Cloudflare Pages (project `sat-refer-com`, output `public/`).

## Pages
- Homepage: edit `public/index.html` by hand.
- Articles: write `src/articles/<slug>.html` (copy an existing one), then `python3 tools/build.py`. It writes the page, the homepage cards, sitemap.xml and all JSON-LD. Never edit `public/<slug>.html` directly.
- Change css/js: bump `?v=` in `public/index.html`, then rebuild.
- `public/js/softnav.js` is a byte-for-byte copy of mcflynn80/bayhousedigital `src/softnav.js`. Never edit it here.

## Rules
- Homepage owns "starlink referral link" and "referral code". `/starlink-referral-program` owns "referral program". `/starlink-referral-credit-when` owns credit timing. A new article must own a different search.
- Check every Starlink fact on Starlink's own pages the same day. No invented numbers.
- Never show the referral URL as visible text. Links to it carry `rel="sponsored"`.
- Every referral button says the reward won't show at checkout, arrives on a later bill, and to order in the same tab.
- Never mention Starlink's own sales, what the reward used to be, Michael's town, or ruralbroadbandguide.com.
- Location is "Chesapeake Bay". Keep the not-affiliated line. Images: NightCafe only.
- Page changes fade out then in, opacity only. Header stays identical on every page.
- After a deploy: look at the live pages at desktop and 390px, request indexing in Search Console (`sc-domain:sat-refer.com`, /u/1/), resubmit the sitemap, ping IndexNow (key file in `public/`).
