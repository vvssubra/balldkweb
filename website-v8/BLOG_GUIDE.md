# Editing the Balla DK blog

The six starter articles appear under Balla DK’s byline. Review each for accuracy and remove details that could identify clients. **Every JSON article in `src/posts/` appears in the build**, even if it has no date or a future date. Keep drafts elsewhere.

## Add an article

1. Start with one reader question, such as “What should I bring to my first agency interview?” Give a practical example and a step the reader can try.
2. Copy `src/posts/monthly-money-review.json` to a new file such as `src/posts/agency-interview-checklist.json`. Set `slug` to `agency-interview-checklist`. This creates `/blog/agency-interview-checklist/`. Keep the slug stable once shared.
3. Replace `title`, `description` and `intro`. Each item in `sections` needs a `title` and an array of plain-text `paragraphs`. Use an existing category such as Money, Career, Leadership or R.I.S.E.™. A new category creates another filter.
4. Choose `relatedPath` from the table below. The article also suggests up to three other posts, favouring the same path.
5. Save an original or licensed photo in `src/assets/`. Use lowercase letters, numbers and hyphens with a `.jpg` or `.webp` extension. Set `image` to the filename and write descriptive `alt` text. Remove inherited `by` and `credit` fields for your own photo. For Unsplash images, supply the photographer and the matching photo URL.
6. Set `published` to the actual first publication date in `YYYY-MM-DD` format when known. Dated posts sort newest first.

| `relatedPath` | Scorecard | Second link |
| --- | --- | --- |
| `/financial/` | Financial | Financial guidance |
| `/career/` | Career | Agency careers |
| `/rise/` | Financial | Homepage framework section |

## Preview and check

Run `node src/build.mjs` then `node scripts/preview.mjs` with Node.js 24. Open [the local blog](http://127.0.0.1:8786/blog/). Try the topic filter and search, inspect the crop on a narrow screen, and follow both article links.

The build generates the reading time, canonical URL, social preview tags, BlogPosting structured data and sitemap entry. Canonical URLs use `origin` in `src/config.mjs`. Private pages are unavailable to public search crawlers.
