# Balla DK email setup

The public contact address is [info@balladk.com](mailto:info@balladk.com). Ordinary mail sent there stays in that mailbox. The Studio inbox handles requests submitted through the website. The Studio owner signs in using the named identity configured in `INBOX_OWNER`. An email recipient or sender address does not grant account access.

The website has nine one-off checklists. There is one for each of the seven calculators and one for each R.I.S.E.™ path. The local tests use a simulated email provider. Before anyone relies on automatic delivery, verify the sender, configure the hosted environment and check receipt in a mailbox you control.

## What a request does

| Visitor choice | Who receives email | What happens next |
| --- | --- | --- |
| View or download results | Nobody | No email form is required. |
| Email me the checklist | The address the visitor supplies | One relevant checklist, three practical actions and a link back to the tool. |
| Ask Balla for a personal email reply | Balla receives an internal alert when configured | Balla opens the private inbox and writes one personal reply. The alert contains the path and inbox link only. |
| Request a WhatsApp reply | Balla receives an internal email alert when configured | The owner sees the name, number, score, referral channel and chosen path in Studio. The alert carries the path and private inbox link only. |
| Share via WhatsApp | Nobody by email | A visitor reviews a draft and presses Send in their own WhatsApp. Direct chats stay outside the inbox and the email reports. |

Each email form has a separate unticked consent box. A personal reply request can also include a separately opted-in report for the owner only. See [report handling](ANALYTICS.md). A checklist request alone grants no permission for sales follow-up or marketing. The recipient can request a personal reply separately. No score, individual answer, calculator figure, referral tag or private report link appears in the checklist. The return link opens a fresh tool.

## Connect the sender

1. [Verify the sending domain in Resend](https://resend.com/docs/dashboard/domains/introduction). To send from `info@balladk.com`, verify `balladk.com` and check the sender is permitted. A working mailbox alone does not activate Resend. Keep the existing incoming mailbox working and leave open and click tracking off.
2. Create a sending key scoped to the verified domain. Use the host's private server settings to configure the following variables. Keep secrets out of client scripts, shared files, source control and chat.
3. Follow the [release and database steps](domain/README.md), including migration 0004 for mail and migrations 0009–0011 for the current CRM. The local preview deliberately has no sending credentials.
4. Test both R.I.S.E.™ paths and all seven tools with team-controlled test addresses and fictional names. Confirm delivery and compare the links with the intended host. In a private preview, the return link still requires site access. Repeat the same request and check that only one copy appears. Test a separate personal reply request and confirm the alert goes to Balla only.
5. Configure host-level abuse controls and review your retention and deletion process. An email format check cannot prove control of an address. The built-in limits are a baseline.

With `BALLA_PRODUCTION=yes` the [domain adapter](domain/worker.mjs) supplies the production defaults below for requests and scheduled jobs. Explicit server settings override these values, so check for obsolete staging addresses or empty values. On other hosts, configure each address and the origin explicitly before enabling delivery. Keep staging isolated and use only controlled test recipients.

| Server variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Required private sending credential. There is no default key. |
| `EMAIL_FROM` | Bare address on the verified sending domain. Production default `info@balladk.com` with display name Balla DK. |
| `EMAIL_OWNER` | Internal alert and summary recipient. Production default `info@balladk.com`. Set a restricted address if the mailbox is shared. |
| `EMAIL_SITE_URL` | Bare HTTPS origin for checklist and Studio links. Production default `https://balladk.com`. |

## Check alerts in Studio

In **Team access**, check the sender and alert recipient under **Email delivery**. In the lead inbox, open **Owner notifications**. Verify the channel before confirming **Test financial advice** or **Test joining the team**. Each test sends a fictional request to the configured owner destination. Check actual receipt in the mailbox. Provider acceptance alone cannot confirm delivery. No visitor record is created by these buttons.

A configured email sender takes precedence for WhatsApp callbacks. If email is unavailable and legacy WhatsApp Business settings are present, the callback alert can use that separate sender. Disable unused sender credentials if you want email only. A visitor sharing through WhatsApp directly needs no business sender.

## Owner email reports

The domain package includes one [Cloudflare Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) with expression `0 0 * * *` in UTC. At 8 am in Malaysia the [scheduled handler](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/) uses its original scheduled time to select completed local calendar days.

- The daily report covers yesterday and runs only if there was at least one personal follow-up request.
- On Mondays the weekly report also covers the previous Monday through Sunday. A quiet week still generates a report.
- Both reports count requested WhatsApp and email follow-ups, including those already handled, grouped by financial advice or joining the team and by referral channel. Requests are counted individually. The site cannot count direct WhatsApp chats that stay outside the website inbox.
- Checklist demand appears separately and does not trigger a daily report by itself. Visitors’ names, addresses, phone numbers and scores stay out of these reports. The private inbox link is included.
- The sender settings above and `EMAIL_OWNER` are required. A missing configuration stops delivery. The local preview has no scheduled delivery. The staging and production configurations both schedule cleanup. Keep sending disabled on staging outside controlled tests and never point both schedulers at a production recipient.
- For retries, the summary uses a stable [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) per report type and period. Provider deduplication lasts 24 hours. Verify a test in the owner mailbox before launching.

## Handle delivery problems

| Private status | Action |
| --- | --- |
| `stored` | No valid sender was connected for this request. Send the requested checklist manually after checking for withdrawals. |
| `failed` | The provider rejected the submission. Review sender settings before manual fulfilment. |
| `uncertain` | The provider may already have the request. Check activity in Resend before sending anything else. |
| `accepted` | Resend accepted the request. Verify receipt separately. Review [delivery and bounce events](https://resend.com/docs/dashboard/webhooks/event-types) in Resend. |

The site records each request before sending. It never replays a batch when credentials are added later. Automatic acceptance sets the guide’s `contacted_at` timestamp. Manual fulfilment records its own time. A pending personal reply remains open until Balla marks it replied, even if the owner alert succeeded. A successful [send API](https://resend.com/docs/api-reference/emails/send-email) response does not prove inbox delivery. There is no live delivery webhook in this edition.

## Developer notes

- `POST /api/enquiry` accepts `name`, `email`, `path`, `source`, `resource`, `website` (empty honeypot), `consent` (true) and `intent` (`guide` or `reply`). Omitted intent preserves legacy personal requests. Omitted resource defaults to `rise`. Only a personal reply may include a validated `result` with its own `share_report_v1` permission. A guide request cannot include one.
- For checklists, the response has `ok` and `guide`. Public status `recorded` covers both a submission accepted by the provider and a repeat request. The owner inbox retains the actual status. Unconfigured, rejected or uncertain requests show specific fallback guidance.
- `email_guides` records `one_email_guide_v1`, the topic and the fulfilment status. `enquiries` records personal follow-up. Use `COALESCE(new_tool, resource)` for the chosen topic on personal requests. The original database constraint on `resource` remains unchanged, so only the two new tools need `new_tool`. Historical rows retain their values. The extra field `owner_alert` describes notification of the owner.
- Each email address can request multiple distinct checklists. The system suppresses duplicate requests for the same path and resource for 24 hours and while pending. After index finalisation, personal requests keep the first pending submission per address, path, resource and sharing choice. Cleared reports are excluded from that pending uniqueness rule. A duplicate cannot overwrite earlier responses. Limits are 30 records per 10 minutes and 250 per day per flow. Personal requests also have a daily limit of four per address. The provider receives an [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) for each recorded request.
- Checklist wording lives in `src/enquiries.mjs`. The manual draft uses the same plain text as automatic delivery. Review branded content before publication. Reference points include [MyCoverage](https://www.mycoverage.my/en/calculator/term_coverage/), [PIDM](https://www.pidm.gov.my/finlit/pidm-emergency-savings-calculator), [EPF retirement planning](https://www.kwsp.gov.my/en/w/article/retirement-calculator), [EPF career change planning](https://www.kwsp.gov.my/en/w/article/how-to-manage-finances-during-a-career-change), [Investor.gov](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) and [AmanahRaya](https://www.amanahraya.my/services/estate-administration/).

Run isolated tests with Node.js 24.

```sh
node --test scripts/test-enquiries.mjs scripts/test-email.mjs scripts/test-digest.mjs
```
