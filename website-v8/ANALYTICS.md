# Balla DK Studio · Marketing and follow-up

Open `/studio/#analytics` on your website. Owners and editors can see aggregate reports. Only the owner can open individual requests in `/studio/#leads`.

## Review a campaign

1. Open **Campaign links** and choose a live article, upcoming event, calculator or Scorecard track. Copy the link for the channel where you are posting. Check the host and access in a signed-out browser before sharing. Tag each channel separately. Try `/scorecard/?path=financial&utm_source=instagram`. Supported tags are `instagram`, `facebook`, `tiktok` and `youtube`.
2. Select **7, 14, 30 or 90 days**. Figures include today so far in Malaysia time and compare against the preceding period of equal length.
3. Select **Visits**, **Page views**, **Leads** **WhatsApp taps**, **RISE results**, **Share taps** or **Next step taps** to change the chart. **Daily figures** and **Export CSV** give daily totals.
4. Check **Acquisition channels** and filter **Page performance** by Articles, Calculators or Events. For articles, compare share or copy taps against taps on the Scorecard or calculator at the end. A tap records interest. It cannot confirm that the recipient received a post or that the reader submitted a lead. Compare two full weeks. Trends alone cannot establish what caused an enquiry.

## Understand the figures

| Measure | How to read it |
| --- | --- |
| Visits | Opted-in tabs start a new visit after 30 inactive minutes or at midnight MYT. One person can make several visits. |
| Page views | Includes reloads. The table lists the top 500 pages. One visit can cover multiple pages. |
| RISE | The first answer records a start. Selecting **See my result** records a result. Each counts at most once per visit. |
| WhatsApp, downloads and RSVP | Check actual messages on your phone and bookings in Events. Taps alone cannot confirm either. |
| Leads | Each stored personal email or WhatsApp callback request counts once, including requests already answered. Direct WhatsApp chats stay outside Studio. |
| Checklists | A visitor requested a single guide. This gives permission for that delivery only. |

Traffic uses the first referral in each visit. Lead sources come from forms. Visitors who decline analytics can still request help, so dividing leads by visits can mislead.

## Follow up each morning

1. In **Lead inbox**, check **Due now**, **Priority** and **To reply**. Filter by path, contact method or source. Search by name, email or number.
2. Review the request and any shared score. Add a priority, reply date or brief note without sensitive details. Select **Save follow-up**. Due dates organise the queue without sending reminders.
3. Check for withdrawals. Send one reply via **Open WhatsApp** or **Open Email**. Then select **Mark replied** and confirm to update the private inbox.
4. Review **Checklists** separately. Follow the [delivery guidance](EMAIL.md) before resending any uncertain request.

## Privacy and reporting limits

Visitors can change their choice via **Analytics settings** in the footer. The tracker honours Do Not Track and Global Privacy Control. It records the Malaysian calendar date, temporary tab ID, public page path, broad source and action counts. The analytics table excludes names, contact details, IP addresses, answers, scores and full referral URLs. New activity clears records older than the rolling 180-day window in batches. The separate domain worker also clears older records on its daily scheduled run. Lead data is held separately.

Public-page testing after opt-in contributes to the figures. Draft previews and Studio work are excluded. Each deployment has its own database, so expect a fresh report when moving to a new domain with new storage.

## Design references

The [Plausible dashboard](https://plausible.io/docs/guided-tour) inspired the selectable chart and period comparisons. [Ghost post analytics](https://ghost.org/help/post-analytics/) informed the review of individual articles alongside audience actions. These features run on the Balla DK website without a separate analytics subscription.
