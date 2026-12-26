# Balla DK email setup

The website has nine one-off checklists. There is one for each of the seven calculators and one for each R.I.S.E.™ path. The local tests use a simulated email provider. Before anyone relies on automatic delivery, verify the sender, configure the hosted environment and check receipt in a mailbox you control.

## What a request does

| Visitor choice | Who receives email | What happens next |
| --- | --- | --- |
| View or download results | Nobody | No email form is required. |
| Email me the checklist | The address the visitor supplies | One relevant checklist, three practical actions and a link back to the tool. |
| Ask Balla for a personal email reply | Balla receives an internal alert when configured | Balla opens the private inbox and writes one personal reply. The alert contains the path and inbox link only. |
| Request a WhatsApp reply | Balla receives an internal email alert when configured | The inbox shows the name, number, score, referral channel and chosen path. The alert carries the path and private inbox link only. |
| Share via WhatsApp | Nobody by email | A visitor reviews a draft and presses Send in their own WhatsApp. Direct chats stay outside the inbox and the email reports. |

Each email form has a separate unticked consent box. A checklist request alone grants no permission for sales follow-up or marketing. The recipient can request a personal reply separately. No score, individual answer, calculator figure, referral tag or private report link appears in the checklist. The return link opens a fresh tool.

## Connect the sender

1. Choose a domain you own and [verify it in Resend](https://resend.com/docs/dashboard/domains/introduction). A dedicated sending subdomain helps separate these service emails from your other mail. Leave open and click tracking off. Use a monitored inbox as the sender so visitors can reply.
2. Create a sending key scoped to the verified domain. Use the host's private server settings to configure the following variables. Keep secrets out of client scripts, shared files, source control and chat.
3. Apply all migrations in order, including `drizzle/0004_email.sql`, and redeploy. The local preview deliberately has no sending credentials.
4. Test both R.I.S.E.™ paths and all seven tools with team-controlled test addresses and fictional names. Confirm delivery and compare the links with the intended host. In a private preview, the return link still requires site access. Repeat the same request and check that only one copy appears. Test a separate personal reply request and confirm the alert goes to Balla only.
5. Before opening the site to public traffic, configure host-level abuse controls and review your retention and deletion process. An email format check cannot prove control of an address. The built-in limits are a baseline.

| Server variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Private sending credential. |
| `EMAIL_FROM` | A bare email address on the verified sending domain. Balla DK is the display name. |
| `EMAIL_OWNER` | Balla’s private address for internal alerts. Checklist delivery can work without this. |
| `EMAIL_SITE_URL` | Bare HTTPS origin for checklist and inbox links. Set this before connecting the provider. Set it to the final domain when switching hosts. |

## Owner email reports

The domain package includes one [Cloudflare Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) with expression `0 0 * * *` in UTC. At 8 am in Malaysia the [scheduled handler](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/) uses its original scheduled time to select completed local calendar days.

- The daily report covers yesterday and runs only if there was at least one personal follow-up request.
- On Mondays the weekly report also covers the previous Monday through Sunday. A quiet week still generates a report.
- Both reports count requested WhatsApp and email follow-ups, including those already handled, grouped by financial advice or joining the team and by referral channel. Requests are counted individually. The site cannot count direct WhatsApp chats that stay outside the website inbox.
- Checklist demand appears separately and does not trigger a daily report by itself. Visitors’ names, addresses, phone numbers and scores stay out of these reports. The private inbox link is included.
- The sender settings above and `EMAIL_OWNER` are required. A missing configuration stops delivery. The local preview has no scheduled delivery. Keep email credentials off staging except during controlled testing. Configure the trigger on the deployment intended for production only. Never point two active schedulers at the same owner.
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

- `POST /api/enquiry` accepts `name`, `email`, `path`, `source`, `resource`, `website` (empty honeypot), `consent` (true) and `intent` (`guide` or `reply`). Omitted intent preserves legacy personal requests. Omitted resource defaults to `rise`.
- For checklists, the response has `ok` and `guide`. Public status `recorded` covers both a submission accepted by the provider and a repeat request. The owner inbox retains the actual status. Unconfigured, rejected or uncertain requests show specific fallback guidance.
- `email_guides` records `one_email_guide_v1`, the topic and the fulfilment status. `enquiries` records personal follow-up. Use `COALESCE(new_tool, resource)` for the chosen topic on personal requests. The original database constraint on `resource` remains unchanged, so only the two new tools need `new_tool`. Historical rows retain their values. The extra field `owner_alert` describes notification of the owner.
- Each email address can request multiple distinct checklists. The system suppresses duplicate requests for the same path and resource for 24 hours and while pending. Personal requests keep the first open request per address and path. Limits are 30 records per 10 minutes and 250 per day per flow. Personal requests also have a daily limit of four per address. The provider receives an [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) for each recorded request.
- Checklist wording lives in `src/enquiries.mjs`. The manual draft uses the same plain text as automatic delivery. Review branded content before publication. Reference points include [MyCoverage](https://www.mycoverage.my/en/calculator/term_coverage/), [PIDM](https://www.pidm.gov.my/finlit/pidm-emergency-savings-calculator), [EPF retirement planning](https://www.kwsp.gov.my/en/w/article/retirement-calculator), [EPF career change planning](https://www.kwsp.gov.my/en/w/article/how-to-manage-finances-during-a-career-change), [Investor.gov](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) and [AmanahRaya](https://www.amanahraya.my/services/estate-administration/).

Run isolated tests with Node.js 24.

```sh
node --test scripts/test-enquiries.mjs scripts/test-email.mjs scripts/test-digest.mjs
```
