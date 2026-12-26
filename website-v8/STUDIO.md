# Balla DK Studio

Open `/login/` on the website and continue through Cloudflare Access. Check the verified account shown before entering Studio. If you see the wrong address, sign out and try again with your individual work account. Save work regularly and sign out on shared devices. The Studio tab signs out after 15 minutes of inactivity. Cloudflare’s own session lifetime and multi-factor authentication policy are managed separately.

See the [Studio and CRM runbook](STUDIO-CRM.md) for account setup and the [domain guide](domain/README.md) for the server configuration.

## A working day for the team

| When | Where | What to do |
| --- | --- | --- |
| Start of day | Overview | Read the totals for your selected period. Check pending comments, article drafts and upcoming dates. Use Search Studio or Cmd/Ctrl + K to find a tool, article or event. |
| Morning | [Leads](ANALYTICS.md) | Authorised staff check requests due today. Filter financial advice and team enquiries separately. The owner can review shared reports. |
| Before a campaign | [Articles](BLOG_GUIDE.md) | Draft a story, add a photo and select the next step for the reader. Check the search preview, save and preview the page. Ask Balla or a publisher to publish or schedule it in Malaysia time. |
| Once it is live | Campaign links | Choose the article, Scorecard track, calculator or event. Create one tagged link per social channel. Copy each into its corresponding post after verifying public access. |
| During the day | Comments | Save a suggested reply or send the question to Balla for review. The owner or a publisher handles moderation. |
| Before a workshop | [Events](EVENTS.md) | Check the start time, registration method, capacity and selected promotional pages. The owner manages named attendees. |
| Weekly | [Analytics](ANALYTICS.md) | Compare complete periods, filter Page performance to Articles and review views, sharing and next steps. Export the daily figures. |

### Example campaign

For a story about *Gaji masuk, duit pergi mana?*, choose **Cash flow check** as the next step. In Campaign links, select the published story and name the campaign `payday-check`. Paste the Instagram link into the Instagram post. Repeat with TikTok, Facebook and YouTube. Check the article’s views, share taps and next step taps, then review actual requests by channel. Attribution is by channel. Studio does not identify which specific reader generated a lead.

## Manage access

The owner opens **Team access** and selects **Add member**. Use the exact individual email allowed by the Cloudflare Access application and require multi-factor authentication at the identity provider. Select the least access needed, review it and confirm. Share the sign-in address privately. Saving the role does not create a mailbox or send an invitation.

| Capability | Marketing editor | Publisher | Leads only | Owner |
| --- | --- | --- | --- | --- |
| View aggregate traffic and event totals, prepare links | Yes | Yes | No | Yes |
| Upload photos, draft content, preview and suggest comment replies | Yes | Yes | No | Yes |
| Publish, schedule, withdraw, restore or approve replies | No | Yes | No | Yes |
| Handle personal requests, inbox notes and checklist delivery | No | No | Yes | Yes |
| View individual scores, shared responses and printable reports | No | No | No | Yes |
| View named guests, manage accounts, handle withdrawals and test alerts | No | No | No | Yes |

**Editor and leads** and **Publisher and leads** combine the corresponding permissions. Neither combination includes owner-only access. A marketing colleague who only prepares articles or campaigns should start as a **Marketing editor**.

To change a role, use **Edit** on the existing member. Use **Disable** to block future Studio requests, then remove the person’s Cloudflare Access permission and revoke their active sessions. Restoring Studio access also requires a valid Access identity. Review **Recent access changes** for the most recent 40 changes saved in Studio. Cloudflare policy changes are managed separately.

The owner address comes from `INBOX_OWNER`. It is independent of the public contact email and alert recipient. Existing `CMS_EDITORS`, `CMS_PUBLISHERS` and `INBOX_STAFF` assignments remain available until a Studio assignment overrides them. Disabling a member also overrides their original server assignment. If the role database is unavailable, staff grants fail closed.

## Website pages and the photo library

**Website pages** controls the homepage headline, introduction, biography, speaking invitation, financial and career introductions, opening questions, selected portraits and blog introduction. **Articles** controls the actual stories.

In **Photo library**, drop one or more photos or use **Upload photos**. Search the originals and uploads, open a thumbnail for a larger view and give uploads a searchable title or a favourite star. In the article and event editors, use the picker to reuse a photo. In Website pages or Video gallery choose **Browse library**. Describe the photo for that particular use. Check crops on a phone. Use only photos cleared for publication.

Use JPG, PNG or WebP files up to 16 MB each. The browser reduces each to WebP up to 1 MB and 1,600 pixels on its longest edge. Both sides must reach 80 pixels. There is space for 256 uploads plus the packaged originals. Replacing an image retains the original for rollback. Keep your source photos separately. Ask an administrator to check all live, draft, queued and previous editions before archiving unused uploads.

**Website pages** and **Video gallery** share a draft. Save changes, preview both sections and ask the owner or a publisher to confirm **Publish changes**. **Restore previous** loads the previous published edition into this draft. Preview and publish again to complete the rollback. **Discard draft** replaces it with the live edition. Articles and events have independent drafts. Save frequently. If a colleague has saved first, copy your unsaved work before reloading. External links and contact forms can still be real in previews.

## Choose the videos

Use the **Spot** menus to reorder the gallery. Select **Edit** to change an existing entry or **Add video** to add a new one. Keep between one and twelve clips. The first is the first card on mobile. Enter the full YouTube or TikTok video URL, a title and a topic. You may include a length such as 2:22. Supply a portrait cover image you have permission to use. Update it when replacing a clip.

- YouTube Shorts and watch links use the on-page player and a direct link. The best fit is a vertical video.
- TikTok cards open the original TikTok page. Use the full address containing the account and video number, including the full numeric ID.
- Selection is manual. Uploading a new video to social media leaves the gallery unchanged. You control when it is promoted.

## Why these tools

| Reference | Useful pattern | How it works here |
| --- | --- | --- |
| [Ghost](https://ghost.org/help/publishing-content/) | An editorial workflow around each article | Preview, publish now, schedule a specific edition or revisit a draft without releasing other work. |
| [WordPress](https://wordpress.org/documentation/article/wordpress-block-editor/) and [moderation](https://wordpress.org/documentation/article/comment-moderation/) | Structured text, photos and reader participation | Compose formatted stories, choose a relevant tool and review comments before they appear. |
| [Plausible](https://plausible.io/docs/guided-tour) and [Ghost post analytics](https://ghost.org/help/post-analytics/) | Review trends, sources and actions by page | Check which articles prompt a share or a tap into a calculator. Open private requests from the lead inbox with the appropriate permission. |
| [Eventbrite registration](https://www.eventbrite.com/features/registration/) and [waiting lists](https://www.eventbrite.com/features/waitlist/) | Manage demand before and during a session | Choose a layout, open registrations, cap seats, check in guests and manage places as they open up. |

The site runs its own tools. It does not need accounts with those four services. Guest confirmations appear on screen. The owner sends event updates and any waiting list offers manually. Business email for guides, lead alerts and summaries still needs [provider configuration](EMAIL.md). Studio does not automatically post to social accounts.

## Data and release checks

The Worker uses D1 bound as `DB`. Follow [domain setup](domain/README.md) for the twelve ordered migrations and the post-release index change. Unpublished edits, uploads, requests, comments, registrations and activity are private operational data. Back them up outside the source repository under appropriate access controls. Moving source code to another host does not transfer this data. Testing on a local copy uses synthetic identities and an in-memory database. Keep the local server on loopback.
