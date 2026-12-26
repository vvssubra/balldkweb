# Balla DK · R.I.S.E.™ website v9

Open the website at your configured HTTPS origin. Use /inbox/ for requests and /studio/ for editing. Any staging.example.com links in these notes are placeholders.

The homepage gives visitors two starting points, **Plan my finances** and **Join my team**. Both lead to a free Scorecard. Visitors can see their results without sharing contact details.

## Studio v9

Use **/studio/** after signing in. See the [team guide](STUDIO.md), [articles and comments](BLOG_GUIDE.md), [events](EVENTS.md), and [analytics and leads](ANALYTICS.md). Studio, drafts, the publishing engine and reports require the Worker and database. Opening exported HTML alone cannot run those features.

Subra can keep using the original `website-v8` review link. Pull the latest revision. [Apply the four new migrations](domain/README.md) when upgrading v8, or all nine on a new database. Keep the staging audience restricted.

## Before launch

1. Start with [Subra’s custom domain instructions](domain/README.md). Run this project separately from any existing Next.js application. Keep the review host private until sign-off. Deploy the provided Cloudflare Worker adapter, which verifies Access identity before forwarding a request. Never serve the loopback server in production.
2. See [Studio](STUDIO.md) for video selection, event promotions, copy, photos, roles, previews and rollback. Protect `/studio/`, `/api/studio/*` and `/inbox/` with verified email and an explicit role. The application owner publishes and reviews leads.
3. Direct WhatsApp sharing uses the visitor’s own account. It requires no separate business sender. Only a submitted callback or email form creates a website request. See [Email](EMAIL.md) for Resend setup, daily and weekly reports and one-off checklists. The loopback server never loads sending credentials. See [Calculator notes](CALCULATOR_NOTES.md) for sources, arithmetic and limitations.
4. Keep this folder free of real credentials, database exports, visitor details and editor lists. The distribution contains source and artwork only. Runtime edits and inbox data are independent in each environment.

## Run locally

Use Node.js 24 from this folder. No npm installation is needed.

```sh
node src/build.mjs
node scripts/preview.mjs
```

Open [the local site](http://127.0.0.1:8786/). Run the build again after edits and refresh. Ctrl+C stops the server and clears its in-memory test enquiries. Use fictitious contact details for testing.

The separate domain adapter uses npm packages. The optional HTML audit needs Python 3.

## Run checks after building

```sh
node scripts/test-score.cjs
node --test scripts/test-*.mjs scripts/test-calculators.cjs
python3 scripts/check_site.py
BDK_PORTABLE=1 node scripts/validate-artifact.mjs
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
| Opt-in traffic measurement and owner follow-up | `src/measure.*`, `src/insights.*` |
| Daily and weekly reports | `src/digest.mjs`, `domain/wrangler.jsonc` |
| Contact requests and private inbox | `src/whatsapp.mjs`, `src/enquiries.mjs`, `src/inbox.mjs`, `drizzle/` |

Edit the source files. The build replaces `preview/` and `dist/` and moves previous builds to `qa/artifacts/`.
