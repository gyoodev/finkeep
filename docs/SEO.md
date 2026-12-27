# FinKeep search setup

Set `SITE_URL` to the production origin (for example `https://finkeep.app`, the default) **before building**. Use the same HTTPS host for billing redirects. Redirect alternate domains and HTTP to this origin at the host. Keep preview deployments behind access controls or add `X-Robots-Tag: noindex` there.

The public index includes `/`, `/pricing` and `/faq`. Each has a canonical URL, title, description and social metadata. The homepage contains JSON-LD describing the application and its free option. The FAQ includes static answers plus any additional questions published through Firestore. Client-only policy pages and authenticated areas inherit `noindex`. Crawlers can fetch page shells to see that directive. Authorization and Firestore rules protect data independently.

After deployment, verify the production property in Google Search Console and Bing Webmaster Tools. For Google's HTML tag verification, set `GOOGLE_SITE_VERIFICATION` to the content value before building. Submit `/sitemap.xml` on the production origin, inspect the three public URLs and check the rendered HTML and selected canonicals. Check `/robots.txt`, `/social.png` and `/sitemap.xml` after any hosting change. Search engines control indexing and rankings.

Complete the PayPal setup in FINANCE.md before launch. Use Free, Pro and Ultra as the plan names. The active period, USD price and promotion in `/admin/plans` determine the displayed price and PayPal checkout amount.

The Settings page stores the public app name, description and per-page SEO title/description/keywords in `settings/app`. Public metadata falls back to `src/lib/seo.ts` when a field is blank or Firestore is unavailable. If you edit public plan copy, update the matching SEO fields in `/admin/settings` as well.
