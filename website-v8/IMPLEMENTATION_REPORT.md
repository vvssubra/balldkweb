# Balla DK · Website and enquiries

## What changed in Studio

Start at `/login/` and verify the account shown after Cloudflare Access. The [Studio dashboard](STUDIO.md) brings together website drafts, individual articles, event bookings, aggregate analytics and a permission-controlled lead inbox. Marketing editors can draft changes and suggest comment replies. Publishers and the owner can publish individual articles, manage events and moderate comments. Only the owner can view named guest lists, see individual scores and reports, or manage staff roles.

Published articles appear in the feed and sitemap. Uploads stay private until referenced by a published edition. Guests can register on a dedicated event page. Campaign links do not post to external accounts. Event emails are manual.

## Visitor journeys

The new financial portrait uses a transparent AI-assisted crop of the supplied studio image. The original remains available. Review Balla’s likeness before publication. The financial page links to seven calculators. Each topic and FAQ starts closed. The homepage includes a gallery of six Balla DK Shorts. Each player loads only on selection. A direct YouTube link is available if embedding is blocked. On phones, swipe or use the position buttons. The financial shortcuts and calculator rows use a shared set of five icons.

The BDK mark appears in navy and gold with Newsreader headings, DM Sans for body text and a custom drawn gold signature in `src/assets/balla-dk-signature.svg`. Portrait treatments and the interactive pyramid support reduced motion. The home page includes Balla’s story, the Astra Group award archive with Zurich links, event invitations and answers to common questions. Legacy About, RISE and FAQ URLs lead to those sections. The blog includes search, filters, six articles, author information, social previews and structured metadata.

- **Plan my finances** and **Join my team** lead to distinct questions, advice on what to discuss and WhatsApp drafts.
- **Free Scorecard** lets visitors choose their own path. Links to `/scorecard/?path=financial` and `/scorecard/?path=career` skip that choice.
- **Calculators** at `/resources/` include a family insurance gap scorecard, investment scenarios, education savings, retirement and estate cash needs. Two guided checks cover payday cash flow and income after work costs. All seven support adjustable figures in ringgit and include assumptions and sources. The insurance gap is an illustrative needs calculation, separate from a policy recommendation. The exact TikTok formula is unconfirmed.

## Vercel reference and navigation

The [sample homepage](https://balladk-website.vercel.app/) informed the navy header, direct Scorecard link and sample report. The [client page](https://balladk-website.vercel.app/clients) informed the five financial topics and first conversation. The [agent page](https://balladk-website.vercel.app/agents) informed the interactive Start, Develop, Grow and Lead progression. The four portraits matched the local originals byte for byte. The private Site retains its logo, canonical routes and existing assessments. The sample host is unchanged.

The two reports use fictional answers in `src/journeys.mjs` and are calculated when the site builds. They never create enquiries. The sample’s counts, testimonials and timing were excluded. Visitors can use the existing `/financial/` or `/career/` routes or their new short aliases `/clients` and `/agents`. Existing home fragments `#about`, `#roadmap` and `#faq` are supported. Each career stage has a specific WhatsApp draft. The career timeline illustrates coaching activities without promising a promotion or specific earnings.

## Scorecard and contact

Method 2.1 scores 15 core questions. Follow-ups may change the recommended first action without changing the score. A pillar requires two or more answers and at least 60% of its eligible weight. All four pillars and at least 70% of total eligible weight are required for an overall score. The exact coverage determines eligibility before rounding. Incomplete results invite a review of missing answers unless there is a specific concern. Age guidance is separate. This is an educational method with no claim of predictive validity. Visitors can edit their answers. When coverage is sufficient, the report gives an overall result, with four pillar scores where available. Otherwise the overall result reads “Partial”. Visitors see next steps and a relevant resource. They can download a text summary or print to PDF. The resource tools support these options too. Results stay on the visitor’s device by default. A personal reply form has a separate, optional choice to share the full report with Balla.

## Owner follow-up

1. Open **Lead inbox** at `/studio/#leads`. Authorised legacy `/inbox/` bookmarks redirect here. Review the visitor’s chosen path, requested channel and consent before replying. A separate leads role allows selected colleagues to manage contacts and notes. See [analytics and follow-up](ANALYTICS.md).
2. For a shared result, the owner can review the visitor’s selected answers or calculator inputs, discussion prompts and priorities. **Print or save PDF** renders the saved result for printing. Older requests have no report to recover. Scores are educational and must never determine hiring or credit decisions.
3. Check for withdrawals and prior replies. Plan the next conversation using the priority, reply date and a short note. Keep financial information out of notes. Open a draft and send the reply yourself. Select **Mark replied** after sending. Times display in Malaysia time.
4. The scheduled Worker clears detailed reports at 90 days. The basic WhatsApp callback score and contact record have separate retention. The owner can remove an individual report earlier or mark a request **Do not contact**. Follow the [CRM runbook](STUDIO-CRM.md) for withdrawals and retention.

## Direct messages and website requests

- Visitors can open a WhatsApp draft, review it and choose whether to send. Direct messages and ordinary mail to [info@balladk.com](mailto:info@balladk.com) stay outside the website inbox.
- A Scorecard callback submitted through `/api/whatsapp` records name, number, score, path, source and permission for one reply. A personal email request through `/api/enquiry` records contact, path, tool, source and permission for one reply. Both can include a separately consented report. Saving happens before any owner alert. Phone and email format checks cannot verify who controls an address.
- In **Owner notifications**, the owner can test both R.I.S.E.™ paths with synthetic requests. Confirm the configured channel and destination before sending and check actual receipt. These controls leave no prospect record. Local simulated provider tests cannot verify delivery.
- [Email setup](EMAIL.md) covers seven calculator checklists, two Scorecard checklists, internal alerts and daily and weekly summaries. Requesting a checklist alone grants permission for that delivery only. Event guests consent to booking administration. Neither gives permission for marketing campaigns.

## Hosting

Use the [custom domain handover](domain/README.md) and deploy through the Cloudflare adapter. The Worker requires verified identity and a separate `INBOX_OWNER` assignment. Bind D1 as `DB` and review migrations 0000 through 0011. After the release script finalises the new indexes, a pre-upgrade Worker is incompatible with the two personal reply forms. Keep the preview server on loopback with synthetic identities and disposable data. Public source contains the client-side scoring rules. Keep credentials, role lists and database contents private.

## Campaigns and extensions

Use a supported channel tag, for example `?utm_source=tiktok` or `?path=career&utm_source=instagram`. Supported channels are Facebook, Instagram, TikTok and YouTube. Missing tags display as Direct, other values as Other. The identifier is carried in links. No third-party tracking script is required.

To add a book, course, health scorecard or community, create a destination and add its name, URL, label and availability in `src/config.mjs`. Only available offers appear in the footer. For separate attribution, update the database resource constraint in a new migration, the server allowlist, inbox display labels and associated tests. A new purpose such as a newsletter needs its own consent and delivery setup. No community, book, course or health form has been activated.

## Build and assets

`src/build.mjs` checks headings and internal links and generates HTML, metadata, a sitemap and crawler instructions. `src/bundle.mjs` packages those pages and assets with the Worker and enquiry handler in `dist/server/index.js`. See [local checks](README.md) and the [blog guide](BLOG_GUIDE.md).

- Four [Unsplash](https://unsplash.com/license) photographs supplement the posts, by [Kelly Sikkema](https://unsplash.com/photos/wl2qQ2JHMXA), [Nina Weishaupt](https://unsplash.com/photos/nwpPqHpFge4), [Tuba Duran](https://unsplash.com/photos/two-cups-of-coffee-on-a-wooden-table-pSw5P8cSEGU) and [Julia Taubitz](https://unsplash.com/photos/CCc_c1nsAU0). Each appears with attribution on its article page.
- Fontsource files and SIL Open Font Licences are included in `src/assets/fonts/`.
