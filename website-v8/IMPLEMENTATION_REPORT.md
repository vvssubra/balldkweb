# Balla DK v9 · Website and enquiries

## What changed in Studio

The old shared editor covered fixed article text and event promotions. Studio v9 separates website drafts, individual article editions and event bookings. The owner can publish a post without publishing a colleague’s other work. The dashboard connects real requests and opt-in traffic to the content team’s review queues. [Studio](STUDIO.md) links to operating guides and a comparison of publishing, analytics and event workflows.

Publishing a post updates the server-rendered article, feed and sitemap. Uploads stay private until referenced by a published edition. Guests can register on a dedicated event page. Staff can review pending blog comments and prepare draft replies. Only the owner can publish replies or access leads and guest details. Campaign links do not post to external accounts. No new sender or automatic event mailer has been enabled.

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

Method 2.1 scores 15 core questions. Follow-ups may change the recommended first action without changing the score. A pillar requires two or more answers and at least 60% of its eligible weight. All four pillars and at least 70% of total eligible weight are required for an overall score. The exact coverage determines eligibility before rounding. Incomplete results invite a review of missing answers unless there is a specific concern. Age guidance is separate. This is an educational method with no claim of predictive validity. Visitors can edit their answers. When coverage is sufficient, the report gives an overall result, with four pillar scores where available. Otherwise the overall result reads “Partial”. Visitors see next steps and a relevant resource. They can download a text summary or print to PDF. The resource tools support these options too. Answers, checklist items and calculator figures stay in the browser. A numeric result can be shared after the visitor sees it.

## Owner follow-up

1. Sign in to [Contact requests](https://staging.example.com/inbox/) as owner. **Financial** and **Career** show pending requests for both channels. [WhatsApp](https://staging.example.com/inbox/?filter=whatsapp) shows just pending WhatsApp requests.
2. Review the contact choice and check for withdrawal before replying. The WhatsApp form shows the total and path first. Its separate, unchecked consent covers storage, an internal alert and one WhatsApp reply. The owner sees the name, number, self-reported total, path, referral channel, request time and alert status. The site records the consent scope. The email form excludes the score and phone. Neither grants marketing permission.
3. Select the number or email address to start a reply. After sending it, select **Mark replied**. Times display in Malaysia time. A second pending request from the same contact for the same path keeps the original. Never use a score as a hiring or credit decision. Phone format is checked, ownership is unverified.
4. The visitor can also open a direct WhatsApp draft without submitting. They choose whether to include their priority and whether to send. Direct chats and event invitations stay outside the website inbox. Visitors can save a report without contacting anyone.

## Direct WhatsApp and site enquiries

1. A visitor enters an optional first name and reviews the exact draft with path and total. After opt-in, the button opens a WhatsApp draft. Balla receives the text and number when the visitor presses Send. Nothing is written to the website database in this flow. A separate link lets people start a conversation without sharing their score.
2. The optional callback form posts to `/api/whatsapp`. It records name, number, score, path, channel and consent in `rise_whatsapp`. Only after saving does the server try one email alert containing the chosen path and private inbox link. Requests remain available if sending is offline. A duplicate pending request for that path creates no second alert.
3. The owner can open **Test my notifications** in the inbox after enabling email. Run both tests and verify receipt in the owner mailbox. The messages have a TEST prefix. These buttons never create a prospect or contact anyone who submitted a request.
4. Complete each path with controlled test details before launch. The local simulation used Aina, 66/100 for Financial advice, and Kumar, 74/100 for Join my team. The automated tests simulate provider responses. They cannot verify receipt by phone or mailbox.
5. Read [email instructions](EMAIL.md) for the seven calculator checklists and two R.I.S.E. checklists. Checklist permission is separate from the permission to follow up. Daily and weekly reports use calendar days in Malaysia and include website requests only.

## Hosting

Bind D1 as `DB` and apply migrations 0000 through 0008 in order. The Worker checks verified owner email against `INBOX_OWNER`. See [custom domain deployment](domain/README.md) before exposing a server. The loopback server uses synthetic identity and disposable data. Keep it local. Public source contains the client-side scoring rules. Keep production credentials, role lists and database contents private.

## Campaigns and extensions

Use a supported channel tag, for example `?utm_source=tiktok` or `?path=career&utm_source=instagram`. Supported channels are Facebook, Instagram, TikTok and YouTube. Missing tags display as Direct, other values as Other. The identifier is carried in links. No third-party tracking script is required.

To add a book, course, health scorecard or community, create a destination and add its name, URL, label and availability in `src/config.mjs`. Only available offers appear in the footer. For separate attribution, update the database resource constraint in a new migration, the server allowlist, inbox display labels and associated tests. A new purpose such as a newsletter needs its own consent and delivery setup. No community, book, course or health form has been activated.

## Build and assets

`src/build.mjs` checks headings and internal links and generates HTML, metadata, a sitemap and crawler instructions. `src/bundle.mjs` packages those pages and assets with the Worker and enquiry handler in `dist/server/index.js`. See [local checks](README.md) and the [blog guide](BLOG_GUIDE.md).

- Four [Unsplash](https://unsplash.com/license) photographs supplement the posts, by [Kelly Sikkema](https://unsplash.com/photos/wl2qQ2JHMXA), [Nina Weishaupt](https://unsplash.com/photos/nwpPqHpFge4), [Tuba Duran](https://unsplash.com/photos/two-cups-of-coffee-on-a-wooden-table-pSw5P8cSEGU) and [Julia Taubitz](https://unsplash.com/photos/CCc_c1nsAU0). Each appears with attribution on its article page.
- Fontsource files and SIL Open Font Licences are included in `src/assets/fonts/`.
