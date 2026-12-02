# Vis de Verde

Website for Grădina educațională „Vis De Verde" – educational garden in Conțești, Dâmbovița, Romania.

## Tech

- Static multi-page HTML/CSS/JS site
- Netlify Functions for contact form (SendGrid email)
- Blog with an admin panel, stored in Netlify Blobs (no database, no rebuild needed)
- Deployed on Netlify

## Blog

- Public: `/blog` (list), `/blog/<slug>` (article), `/blog/feed.xml` (RSS),
  `/blog/categorie/<slug>` and `/blog/eticheta/<slug>` (filtered lists)
- Admin: `/admin/` — log in, write articles in a visual editor, upload images,
  save drafts, publish now or schedule for a future date, preview, unpublish,
  archive / restore, duplicate, delete.
- Per article: author, publish date and time, category, tags, cover image and
  its description, summary, URL, "featured" (shown first), and an optional
  original source ("Publicat inițial în …" with a link).
- Admin list: search (title, author, category, tags), filters (published,
  scheduled, drafts, archived), sorting, public link with copy button.
- Published articles go live immediately (pages are rendered on request).
- Archived articles disappear from the site but stay in the admin.
- Changing an article's URL keeps the old link working (301 redirect).

How it works:

- `netlify/functions/blog.mjs` renders the public pages
- `netlify/functions/blog-api.mjs` is the admin API (login, posts, uploads, preview)
- `netlify/functions/blog-media.mjs` serves uploaded images from `/blog-media/...`
- `netlify/lib/blog-core.mjs` storage, slugs, HTML sanitising, sessions
- `netlify/lib/blog-render.mjs` page templates (same header/footer as the static pages)
- `netlify/lib/vendor/sanitize-html.cjs` pre-bundled sanitizer — regenerate with
  `npm run vendor:sanitize` after updating the `sanitize-html` dev dependency
- `admin/` the admin panel (static HTML + JS, editor: Quill 2 from jsDelivr)
- `blog.css` styles for the blog pages

Data lives in the site's Netlify Blobs stores `blog-posts`, `blog-media` and
`blog-security` (login rate limiting).

## Local development

1. `npm install`
2. `netlify dev` (requires Netlify CLI) — functions and a local Blobs sandbox
   at http://localhost:8888 (local posts never touch the live site)
3. Or just open `index.html` in browser for static parts

## Environment variables

Set in Netlify dashboard → Site configuration → Environment variables
(or `.env` locally, ignored by git):

Contact form:

- `SENDGRID_API_KEY`
- `CONTACT_TO_EMAIL`
- `SENDGRID_FROM_EMAIL`

Blog admin:

- `BLOG_ADMIN_USER` — admin username (default `admin`)
- `BLOG_ADMIN_PASSWORD` — admin password, at least 8 characters
- `BLOG_SESSION_SECRET` — long random string used to sign login sessions

To change the admin password, update `BLOG_ADMIN_PASSWORD` in Netlify and
trigger a redeploy (Deploys → Trigger deploy). This also logs out every session.

## Deployment

The Netlify site `visdeverde` (https://visdeverde.ro) auto-deploys on push to `master`.

## Structure

- `*.html` - pages
- `netlify/functions/contact.js` - serverless contact handler
- `netlify/functions/blog*.mjs`, `netlify/lib/` - blog (see above)
- `admin/` - blog admin panel
- `images/` - assets
- `mobile-fixes.*` - responsive and form JS/CSS shared

## License

Private / personal project.
