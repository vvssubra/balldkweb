# Balla DK · R.I.S.E.™ website and Studio

The website offers **Plan my finances** and **Join my team**. Both lead to a free Scorecard. Visitors can view and save results without registering. Sharing answers with Balla requires separate permission on a personal reply request.

## Where to start

- [Studio and CRM runbook](STUDIO-CRM.md) covers sign-in, access controls, result sharing and release checks. Use `/login/` on the configured domain. Cloudflare Access verifies individual identities before they enter `/studio/`.
- [Studio](STUDIO.md) covers team roles, content, previews and publishing. See the [blog guide](BLOG_GUIDE.md) and [events](EVENTS.md) for specialist tasks.
- [Analytics and leads](ANALYTICS.md) covers aggregate traffic and the private lead inbox at `/studio/#leads`. Old `/inbox/` bookmarks redirect there for authorised users.
- [Email](EMAIL.md) covers one-off checklists, internal alerts and daily and weekly summaries. Public enquiries can also go to [info@balladk.com](mailto:info@balladk.com). A direct WhatsApp chat or ordinary email stays outside the website CRM. Only a submitted website form creates a record.
- [Calculator notes](CALCULATOR_NOTES.md) explain the sources, arithmetic and limitations of the seven tools.

## Hosting

The GitHub workflow builds this `website-v8` directory independently of the repository’s root Next.js project. Use the [domain handover](domain/README.md) and the Cloudflare Worker adapter. The raw generated Worker depends on identity headers supplied by that adapter. Never publish the local preview server or raw Worker directly.

For an existing database through migration 0008, review migrations 0009–0011. A fresh database needs all twelve. The release script finalises the new indexes after deployment checks. **After finalisation, use a compatible build for rollback.** Preserve the database and keep credentials, uploaded content, access lists and visitor records out of Git. Staging and production use separate storage.

## Run locally

Run these commands from `website-v8` with Node.js 24. The local preview uses a synthetic owner and disposable data. It cannot verify a real Cloudflare Access sign-in.

```sh
node src/build.mjs
node scripts/preview.mjs
```

Open [the local site](http://127.0.0.1:8786/). Run the build again after edits and refresh. Ctrl+C stops the server and clears its in-memory test enquiries. Use fictitious contact details for testing.

The separate domain adapter uses npm packages. The HTML audit needs Python 3. Keep preview on loopback. Use the hosted staging environment for identity and release checks.

## Run checks after building

```sh
node scripts/test-score.cjs
node --test scripts/test-*.mjs scripts/test-calculators.cjs
python3 scripts/check_site.py
BDK_PORTABLE=1 node scripts/validate-artifact.mjs
npm ci --prefix domain
npm test --prefix domain
```

## Where to edit

| Change | Source |
| --- | --- |
| Pages, FAQs, header and footer | `src/home.mjs`, `src/journeys.mjs`, `src/roadmap.mjs`, `src/pages.mjs`, `src/shared.mjs` |
| Site address, WhatsApp, social profiles and offers | `src/config.mjs` |
| Colours, typography, portraits and graphics | `src/identity.css`, `src/styles.css`, `src/assets/`, `src/graphics.mjs` |
| Blog posts and templates | `src/posts/`, `src/blog.mjs` |
| Scorecard questions, scoring and screens | `src/score-engine.js`, `src/assessment.js` |
| Financial calculators and sources | `src/resources.mjs`, `src/calculators.js`, `src/calculators.css` |
| Initial videos and mobile player | `src/gallery.mjs`, `src/gallery.js`, `src/gallery.css`, `src/assets/watch/` |
| Studio shell, media library and website drafts | `src/studio.*`, `src/workbench.*` |
| Publishing, sharing and comments | `src/publisher.*`, `src/discussion.*` |
| Event manager and guest pages | `src/eventdesk.*` |
| Opt-in measurement, lead inbox and reports | `src/measure.*`, `src/insights.*` |
| Team permissions and sign-in | `src/team.*`, `src/worker.mjs`, `domain/worker.mjs` |
| Daily and weekly reports | `src/digest.mjs`, `domain/wrangler.production.jsonc` |
| Requests and consented results | `src/whatsapp.mjs`, `src/enquiries.mjs`, `src/results.mjs`, `drizzle/` |

Edit the source files. The build replaces `preview/` and `dist/` and moves previous builds to `qa/artifacts/`.
