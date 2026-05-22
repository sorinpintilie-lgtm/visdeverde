# Vis de Verde

Website for Grădina educațională „Vis De Verde" – educational garden in Conțești, Dâmbovița, Romania.

## Tech

- Static multi-page HTML/CSS/JS site
- Netlify Functions for contact form (SendGrid email)
- Deployed on Netlify

## Local development

1. `npm install`
2. For functions: `netlify dev` (requires Netlify CLI)
3. Or just open `index.html` in browser for static parts

## Environment variables (for contact form)

Set in Netlify dashboard (or `.env` locally, ignored by git):

- `SENDGRID_API_KEY`
- `CONTACT_TO_EMAIL`
- `SENDGRID_FROM_EMAIL`

## Deployment

Connect the repo to Netlify. It will auto-deploy on push to `main`.

## Structure

- `*.html` - pages
- `netlify/functions/contact.js` - serverless contact handler
- `images/` - assets
- `mobile-fixes.*` - responsive and form JS/CSS shared

## License

Private / personal project.
