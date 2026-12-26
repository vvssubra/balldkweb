# Balla DK Studio

Open [Content Studio](https://staging.example.com/studio/) while signed in as the website owner. Before launch, the site remains private. A Studio publication only updates content for people who already have permission to view the site.

## The publishing workflow

1. Choose **Video gallery**, **Events**, **Pages & photos** or **Blog articles**.
2. Make the changes. **Done** returns to the list. Use **Save draft** to keep your changes on the website. All editors share a draft across the four sections.
3. Select **Preview** to check the saved page in a new tab. The preview shows hidden and future events for review, with a status above each one. Other links can take you out of preview. Follow-up forms and external links are real, so avoid sending anything while previewing.
4. As owner, review all the changed sections and click **Publish changes**. Confirm once more. Check the normal website in a fresh tab. The update applies to all saved changes together.
5. **Restore previous** loads the preceding published edition into the draft. Preview and publish to complete a rollback. **Discard draft** replaces the saved draft with the current published edition. Once someone has saved a change, another editor with an older tab must reload before saving. Copy any unsaved text first.

## Choose the videos

Use the **Spot** menus to reorder the gallery. Select **Edit** to change an existing entry or **Add video** to add a new one. Keep between one and twelve clips. The first is the first card on mobile. Enter the full YouTube or TikTok video URL, a title and a topic. You may include a length such as 2:22. Supply a portrait cover image you have permission to use. Update it when replacing a clip.

- YouTube Shorts and watch links use the on-page player and a direct link. The best fit is a vertical video.
- TikTok cards open the original TikTok page. Use the full address containing the account and video number, rather than a short redirect.
- Selection is manual. Uploading a new video to social media leaves the gallery unchanged. You control when it is promoted.

## Publish an event

1. Choose **Events** and **Add event**. Enter the event name, venue or online platform, starting time and a short description. All dates and times use Malaysia time (UTC+8). Put the important details in text so the event still makes sense without the optional picture.
2. Provide an HTTPS registration link you have verified. Leave it blank for **RSVP on WhatsApp**, which opens a message draft addressed to Balla. The visitor must send it. Registration and attendance records stay with the registration service or WhatsApp.
3. Turn on **Promote on website**. Set **Show from** for a future promotion, or leave it blank to start when published. Save, preview and publish.
4. Check the homepage below the credentials and the top of **For clients**, **Join my team**, **Calculators** and **Blog**. On a new page request, the site lists active sessions by date, nearest first. Each promotion disappears at its event start. Turning off an event and publishing again removes it early.
5. Up to eight event records can be held. Remove past sessions to make space. No event goes out via email, advertising or a social channel automatically.

## Refresh images and copy

Edit both lines of the homepage headline, the introduction, the three biography paragraphs, the speaking invitation, financial and team introductions and opening questions, and the blog introduction. For existing blog posts, choose a title and edit the cover, opening paragraph, section headings and body paragraphs. Use the [blog guide](BLOG_GUIDE.md) for new posts, titles, metadata and category changes.

Select a JPG, PNG or WebP file of up to 16 MB. Studio uses a browser canvas to reduce the image to a WebP up to 1 MB, at most 1,600 pixels on its longest edge. Both sides must reach 80 pixels after resizing. A transparent financial portrait works best on the gold background. Describe meaningful photos in the description field. Avoid sensitive information and check usage rights.

## Set up access and storage

- The current audience is unchanged. The owner can publish and restore. To let an authorised marketing colleague prepare and preview drafts, allow their account to access the site and add their exact verified email address to the server-side `CMS_EDITORS` variable. Separate multiple addresses with commas. Keep `INBOX_OWNER` for the owner alone. The editor role gives no access to visitor enquiries.
- The application uses Sites-verified identity headers. Before hosting elsewhere, configure equivalent authentication on the trusted edge, remove all untrusted identity headers and deny direct requests that bypass authentication. Never put an owner or editor identity in browser JavaScript. Keep the local preview bound to the loopback address.
- Apply migration `drizzle/0003_studio.sql` on the D1 database bound as `DB`. Studio creates its single content record on the first save. The database contains drafts, published changes, one rollback edition and uploaded images. These are separate from GitHub and the offline preview. Back up both Studio tables before moving to a new host. Keep the public site’s identity and access controls independent of the editorial database.
- The image library accepts 256 uploads. Resetting an image or removing an event leaves its underlying file in storage to support rollback. An administrator can archive unreferenced images after checking the draft, live and previous content records. The site uses the original packaged content if the database is unavailable.
- In this source folder after a build, run `node --check src/studio.js` and `node --test scripts/test-studio.mjs`. The tests use a temporary database with synthetic identities and no customer data. After changing the site templates, check all editable fields in preview before publication.

