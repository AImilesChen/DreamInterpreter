# Production Worker delivery

Use Node 24 and a clean checkout. Run `npm ci`, `npm test`, then `npm run cf:production:build`.
The production build compiles UI models from checked-in data, runs OpenNext, then renders the sitemap URLs on loopback.
It fails on missing public pages, SEO mismatches or invalid asset rules. No account, database or external generation service is used.
Keep `generated`, `.next` and `.open-next` together until upload. Never commit them or reuse the staging build for production.

* Only clean, sitemap-listed GET/HEAD documents use the static HTML path. The Worker still handles canonical redirects and response headers. Anonymous browsers can revalidate by ETag. Requests with cookies or authorization get a private, non-storable response. Session state continues to come from the APIs.
* Next data requests, query strings, accounts, subscriptions and shared posts go through the server. The server reads a version-bound UI model by manifest ID. Models must contain only public copy and empty application shells. Never add user records, access tokens or provider credentials. When adding a route or view, update the compiler and test both plain and filtered URLs.
* Only the listed asset paths bypass the Worker. Keep the internal asset directory behind the Worker and reserve immutable caching for versioned files. Staging keeps its existing authentication and rendering path.

Run `npx wrangler deploy --dry-run --minify --config wrangler.production.jsonc` and check upload size and assets.
For an authorized production release, record the current version before uploading. Activate only the reviewed version with its matching assets.
After activation, run `node scripts/check-delivery.mjs` for seven public GETs. Check a filtered route, a private shell and a hashed asset separately. Do not recrawl the entire live site on every release.
If checks fail, restore the recorded version and its assets together. Compare CPU per 1,000 requests, cold starts, error rate and memory against similar traffic windows. Static requests bypassing the Worker also change the request denominator.
