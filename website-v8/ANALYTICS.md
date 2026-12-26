# Balla DK Studio · Marketing and follow-up

Start at `/login/`, confirm your account in Studio and choose **Analytics** or the **Lead inbox**. Marketing editors, publishers and the owner can review aggregate reports at `/studio/#analytics`. The owner and colleagues with an explicit leads role can handle requests at `/studio/#leads`. Only the owner can open scores, individual answers, reports and named event bookings. See [Team access](STUDIO.md) and the [CRM runbook](STUDIO-CRM.md).

## Review a campaign

1. Open **Campaign links** and choose a live article, upcoming event, calculator or Scorecard track. Copy the link for the channel where you are posting. Check the host and access in a signed-out browser before sharing. Tag each channel separately. Try `/scorecard/?path=financial&utm_source=instagram`. Supported tags are `instagram`, `facebook`, `tiktok` and `youtube`.
2. Select **7, 14, 30 or 90 days**. Figures include today so far in Malaysia time and compare against the preceding period of equal length.
3. Select **Visits**, **Page views**, **Leads**, **WhatsApp taps**, **RISE results**, **Share taps** or **Next step taps** to change the chart. **Daily figures** and **Export CSV** give daily totals.
4. Use **Lead magnets** to compare personal requests and checklists by resource. Check **Acquisition channels** and filter **Page performance** by Articles, Calculators or Events. For articles, compare share or copy taps against taps on the Scorecard or calculator at the end. A tap records interest. It cannot confirm that the recipient received a post or that the reader submitted a lead. Compare two full weeks. Trends alone cannot establish what caused an enquiry.

## Understand the figures

| Measure | How to read it |
| --- | --- |
| Visits | Opted-in tabs start a new visit after 30 inactive minutes or at midnight MYT. One person can make several visits. |
| Page views | Includes reloads. The table lists the top 500 pages. One visit can cover multiple pages. |
| RISE | The first answer records a start. Selecting **See my result** records a result. Each counts at most once per visit. |
| WhatsApp, downloads and RSVP | Check actual messages on your phone and bookings in Events. Taps alone cannot confirm either. |
| Leads | Each stored personal email or WhatsApp callback request counts once, including earlier requests that have since been answered or withdrawn. Direct WhatsApp chats stay outside Studio. |
| Checklists | A visitor requested a single guide. This gives permission for that delivery only. |
| Event bookings | The owner can inspect bookings in the inbox and manage them in Events. A registration is separate from a personal reply request. |

Traffic uses the first referral in each visit. Lead sources come from forms. Visitors who decline analytics can still request help, so dividing leads by visits can mislead.

## Follow up each morning

1. In the inbox, review **Due now**, **Priority** and **To reply**. Filter by financial advice or joining the team, resource, referral channel or contact method. Search a name, email or phone number. Use **All** to include older requests.
2. Open a request and confirm the contact permission. Check for a prior reply or withdrawal. A request covers one reply through the chosen channel. It does not authorise a recurring nurture campaign. Review repeat requests individually.
3. Read **Open the conversation**. Personalise the suggested question. For example, ask a career prospect what they want to understand about their first working week. Ask a family which commitment they want to protect first. Avoid assuming that a low score means the person needs a product.
4. Under **Plan the reply**, set a priority and reply date in Malaysia time. Use an inbox note for the next step only. All authorised leads staff can read it. Keep answers, scores and personal financial details out of notes. **Save follow-up** organises the queue without sending a reminder.
5. **Open WhatsApp** or **Open Email** opens a blank draft. Send the personal reply yourself. Select **Mark replied** only after sending and check **Replied**. Starting a draft does not close the request.
6. Under **To send**, review pending checklist requests. Confirm delivery status before sending manually. **Processed** covers provider acceptance or manual fulfilment. See the [email guide](EMAIL.md). For a booking, use **Manage guest list** in the event record. Contact guests only about that booking.

## Read a shared report as the owner

Choose **Reports** and open an entry. New website requests can carry a separate, optional report if the visitor chose to share it. A R.I.S.E.™ report shows available pillar scores, the selected responses, suggested first discussion and next steps. A calculator report gives the submitted figures and calculated output. Check assumptions with the visitor, especially if they kept example values. The results support a conversation and cannot establish financial suitability or hiring eligibility.

**Print or save PDF** opens the browser’s print dialog for the stored result. Choose Save as PDF where available. The report excludes contact details and inbox notes. Store any exported copy privately and delete it when no longer required. Studio renders this view from the stored snapshot. It does not retrieve the visitor’s original PDF.

Older requests and visitors who skipped report sharing have no saved answers to recover. Some WhatsApp requests have a basic self-reported score. A general prompt can still help you start a conversation. A checklist or event registration cannot carry a shared result.

## Withdrawal and retention

If permission changes, stop contact and notify the owner. For a report-only withdrawal, the owner selects **Report privacy** and **Remove shared report**. This preserves the callback, any basic WhatsApp score and existing note. For a full contact withdrawal, choose **Contact permission** and **Do not contact**. Confirm the affected record. This closes that specific request, removes any detailed snapshot and note, and hides the contact in Studio. Check other requests separately. Neither action recalls a sent message, clears downloaded files or deletes the underlying contact record.

The scheduled Worker clears detailed reports once they reach 90 days. Monitor the scheduled job. This cleanup is separate from the contact retention policy. Keep work devices secure and dispose of exported PDFs and backup copies under your data-handling procedure.

## Privacy and reporting limits

Visitors can change their choice via **Analytics settings** in the footer. The tracker honours Do Not Track and Global Privacy Control. It records the Malaysian calendar date, temporary tab ID, public page path, broad source and action counts. The analytics table excludes names, contact details, IP addresses, answers, scores and full referral URLs. New activity clears records older than the rolling 180-day window in batches. The separate domain worker also clears older records on its daily scheduled run. Lead data is held separately.

Public-page testing after opt-in contributes to the figures. Draft previews and Studio work are excluded. Each deployment has its own database, so expect a fresh report when moving to a new domain with new storage.

## Design references

The [Plausible dashboard](https://plausible.io/docs/guided-tour) inspired the selectable chart and period comparisons. [Ghost post analytics](https://ghost.org/help/post-analytics/) informed the review of individual articles alongside audience actions. These features run on the Balla DK website without a separate analytics subscription.
