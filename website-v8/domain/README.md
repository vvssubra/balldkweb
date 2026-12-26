# Subra’s custom domain handover

This optional Worker runs the full website, D1 inbox, calculators, Studio and event editor on a separate Cloudflare account. The current private Sites preview stays independent. This folder has no production domain, credentials, contacts or stored Studio edits.

## Build a private staging copy

Use Node 24. In the repository root, replace the example hostname with the intended staging origin, keeping HTTPS and omitting the final slash.

```sh
SITE_URL=https://staging.example.com node src/build.mjs
BDK_PORTABLE=1 node scripts/validate-artifact.mjs
cd domain
npm install
npm test
```

The tests use local identities, an ephemeral signing key and the compiled website. They do not exercise Cloudflare’s network or live signing keys. Keep your generated npm lockfile for later builds. Review all dependencies before deploying.

## Bind storage and identity

1. Choose an unused hostname in an active Cloudflare zone. Configure a single Cloudflare Access self-hosted application covering the **entire staging hostname** before exposing it. Allow only the named reviewers. Use the full Access team host, such as `your-team.cloudflareaccess.com`, and the application’s 64-character hexadecimal Audience tag. See [Cloudflare’s JWT validation guide](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
2. From `domain/`, sign in with `npx wrangler login`. Run `npx wrangler d1 create balla-dk-staging`. Replace the placeholder database ID in your private configuration. Keep the binding name `DB`. Run `npx wrangler d1 migrations apply DB --remote` after confirming the selected account and new database. Review all five migrations. [D1 migration reference](https://developers.cloudflare.com/d1/reference/migrations/).
3. Keep automatic routes and preview URLs disabled. Run `npm run check` to inspect the local bundle. Register a new, unbound staging Worker with `npx wrangler deploy` while the custom route is still commented out. Set `ACCESS_TEAM_HOST`, `ACCESS_AUD`, `INBOX_OWNER` and optionally `CMS_EDITORS` individually via `npx wrangler secret put KEY`, replacing KEY with the variable name. Enter values at the prompts. Keep credentials outside Git. Grant marketing editors access only by exact email in the comma-separated editor list.
4. Use [Workers custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) to attach the protected staging hostname to that Worker. Alternatively, specify the hostname in the commented route example and redeploy. Keep the Worker entry point at `domain/worker.mjs`. The raw generated file expects trusted identity headers supplied by this wrapper.
5. Verify a signed-out browser cannot reach staging. Test owner, editor and unlisted identities. The owner should reach `/inbox/` and `/studio/`. Editors should only reach Studio, with no publish rights. Test upload, preview, events and a restore. Confirm sign-out blocks `/?studio=draft`, `/api/studio/content` and `/inbox/test`. Test both R.I.S.E.™ paths with synthetic information. Keep messaging providers unconfigured until a controlled delivery test is approved. Consult [Studio](../STUDIO.md), [email delivery](../EMAIL.md) and the root project instructions.

## After launch approval

Rebuild for the final HTTPS origin and use a separate production Worker, database, Access application and secrets. Keep the application’s protected paths under one Access audience covering `/studio`, `/studio/*`, `/api/studio/*`, `/inbox` and `/inbox/*`. Ensure the application cookie applies across paths on the same host for draft previews and private images. Confirm the cookie reaches the Worker during staging tests. The wrapper validates signed application tokens for these preview requests and denies unsigned draft access. Keep public pages and published images readable by signed-out visitors. Verify all permissions again before sending traffic.

Track changes in the private database separately. Git transfers the original website content and schema. The private Sites data, scheduling service, uploaded media, WhatsApp connection and email credentials do not move automatically. Review backups, provider settings and access policies for each environment.
