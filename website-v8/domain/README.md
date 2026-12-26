# Balla DK · Domain handover

The [website workflow](../../.github/workflows/website.yml) builds `website-v8` separately from the root Next.js app. The two configured Workers each have a D1 binding named `DB`. Keep their databases, identities, secrets and traffic separate. The source tree does not include Studio uploads, drafts, account changes, prospect records or mail credentials.

| Target | Worker settings | Expected access |
| --- | --- | --- |
| [Staging](https://balla-dk-staging.icy-recipe-e1f4.workers.dev) | [wrangler.staging.jsonc](wrangler.staging.jsonc) | The whole host requires Cloudflare Access, including the home page. Allow only named testers. |
| [Production](https://balladk.com) | [wrangler.production.jsonc](wrangler.production.jsonc) | Public home and `/login/`. Private Studio, private APIs and legacy inbox protected by Cloudflare Access. |

Check the account, Worker, database and [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) bindings before making changes. Verify that `www.balladk.com` redirects to the canonical host while preserving paths and queries, or apply equivalent protection on that hostname. Keep alternate production Worker URLs and preview URLs disabled. The deployed entry point must be [domain/worker.mjs](worker.mjs). It validates signed Access tokens and replaces caller-supplied identity headers. Never expose the raw generated application or local preview server.

## Check the build locally

Use Node.js 24 from `website-v8/`. These checks use local identities and the built application. They cannot verify live authentication, domain settings or mailbox delivery.

```sh
npm ci --prefix domain
SITE_URL=https://staging.example.com node src/build.mjs
BDK_PORTABLE=1 node scripts/validate-artifact.mjs
node --test scripts/test-*.mjs scripts/test-calculators.cjs
npm test --prefix domain
cd domain
npx wrangler deploy -c wrangler.staging.jsonc --dry-run
npx wrangler deploy -c wrangler.production.jsonc --dry-run
```

## Sign-in and staff access

1. Before exposing Studio, configure a Cloudflare Access application for the target host. Use one audience for all private routes, including `/studio`, `/studio/*`, `/api/studio`, `/api/studio/*`, `/inbox` and `/inbox/*`. This includes Studio scripts at `/studio/ui/*`. Require individual accounts and MFA. On staging, cover the whole host.
2. Set the Worker secrets below on the corresponding Worker. In `domain/`, an example for staging is `npx wrangler secret put ACCESS_AUD -c wrangler.staging.jsonc`. Enter values privately at the prompts. Use the production configuration only for an authorised production change. Preserve existing secrets and check the [JWT validation guide](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
3. Ensure the signed application cookie reaches the Worker on the same host for draft pages using `?studio=draft` and private files under `/media/`. Bypass CDN caching of HTML, private APIs and preview responses. Leave published photos, public pages, form submission and opt-in analytics available to public visitors on production. Configure rate limits on public submissions.
4. Open `/login/` and continue through Access. Verify the account before entering Studio. The owner assigns each colleague a role under **Team access**. Allow that same email in Access. Disabling the Studio role overrides legacy grants on the next request. Remove the Access policy grant and revoke active sessions too. The 15-minute Studio inactivity timer applies in the browser tab. Configure the Access session lifetime separately.
5. Follow [email setup](../EMAIL.md) and verify the sender before enabling real delivery. With `BALLA_PRODUCTION=yes`, the adapter defaults both `EMAIL_FROM` and `EMAIL_OWNER` to `info@balladk.com`, and `EMAIL_SITE_URL` to `https://balladk.com`. Explicit values override the defaults. A verified sender and private `RESEND_API_KEY` are still required for automatic email. Keep real sending credentials off staging.

| Worker secret | Required value |
| --- | --- |
| `ACCESS_TEAM_HOST` | Team hostname, for example `your-team.cloudflareaccess.com`, without protocol or path. |
| `ACCESS_AUD` | The environment’s application audience tag, 64 lowercase hexadecimal characters. |
| `INBOX_OWNER` | Exact email for the individual Studio owner. This is separate from the public contact and delivery addresses. |
| `CMS_EDITORS`, `CMS_PUBLISHERS`, `INBOX_STAFF` | Optional legacy lists of exact comma-separated emails. Studio assignments take precedence. |

## Release and database changes

Set up GitHub environments `balladk-staging` and `balladk-live` with deployment limited to `main` and a separate `CLOUDFLARE_API_TOKEN` environment secret for each. Scope permissions to Workers Scripts edit and D1 edit for the intended account. Require a reviewer on `balladk-live`. Pull requests run tests. A qualifying push to `main` or a manual run on `main` tests and updates staging. Live requires approval and checks that a newer website revision has not superseded the reviewed one.

Back up D1 privately and rehearse recovery before releasing. Review [migration history](https://developers.cloudflare.com/d1/reference/migrations/) in each target. A fresh database needs 0000 through 0011 in order. A database current through 0008 needs the following three migrations. Never edit applied migrations.

- `0009_results` adds consented snapshots and replacement uniqueness indexes while preserving the legacy indexes.
- `0010_team` records team role changes and revocations.
- `0011_withdrawals` records withdrawal of contact permission.

The [release script](../scripts/release.sh) records the previous Worker version, applies pending migrations, deploys the new build and checks the expected public and Access responses. Only after the checks pass does [index finalisation](../scripts/finalize-result-indexes.sql) check the replacement indexes and remove `enquiries_pending` and `rise_whatsapp_pending`. If a check fails, inspect the Worker and actual index state before retrying. A failed release can leave a new Worker or migrations in place.

**After finalisation, never roll back to a pre-upgrade Worker.** Its two personal reply forms reference conflict targets that no longer exist. Deploy a compatible build using target-free `ON CONFLICT DO NOTHING` for both forms. A Worker rollback does not undo migrations. Treat any database recovery as a separate operation and reconcile new submissions before resuming traffic. Follow the [Studio and CRM runbook](../STUDIO-CRM.md).

## Acceptance before live approval

- Confirm signed-out requests reach Access on all private routes and the entire staging host. Confirm unlisted and disabled identities cannot open Studio or read its APIs. Check isolation of drafts, uploads and owner-only data. On production, check the public home and login on both canonical and www addresses.
- With synthetic accounts, test a marketing draft, publisher release, lead follow-up and owner-only report. Confirm editors alone cannot see prospects, leads-only colleagues cannot publish, and only the owner can see individual scores, shared answers, accounts and named guest lists. Check a role change against an already-open session. See [Studio permissions](../STUDIO.md).
- Try financial advice and career Scorecards with and without optional report sharing, calculator replies, checklist requests and an event booking. Confirm authorised legacy inbox bookmarks reach Studio. Verify report removal, contact withdrawal and PDF printing. Check [analytics and follow-up](../ANALYTICS.md). Use invented details and team-controlled destinations.
- Confirm `0 0 * * *` runs daily at 08:00 Malaysia time. Monitor cleanup of shared reports after 90 days and analytics beyond 180 days independently of delivery. Keep the two environments from sending duplicate real email. Verify live sender settings and mailbox receipt separately after approval.
