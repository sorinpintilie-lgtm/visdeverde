// HTML templates for the public blog pages. Markup mirrors the static pages
// (header, mobile menu, footer) so the blog looks like the rest of the site.

import { authorName, escapeHtml, tagSlug } from "./blog-core.mjs";

const SITE_NAME = "Vis de Verde";
const DEFAULT_HERO = "/images/hero-povestea.jpg";
const DEFAULT_DESCRIPTION =
  "Jurnalul grădinii educaționale „Vis de Verde” din Conțești, Dâmbovița: noutăți, activități și sfaturi despre grădinărit ecologic.";

const dateFormatter = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Bucharest",
});

export function formatDate(iso) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : dateFormatter.format(new Date(t));
}

function absolute(origin, url) {
  if (!url) return "";
  return /^https?:\/\//.test(url) ? url : origin + url;
}

function cssUrl(url) {
  return String(url).replace(/["'()\\\s]/g, (c) => encodeURIComponent(c));
}

const PHONE_ICON =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M16.5562 12.9062L16.1007 13.359C16.1007 13.359 15.0181 14.4355 12.0631 11.4972C9.10812 8.55901 10.1907 7.48257 10.1907 7.48257L10.4775 7.19738C11.1841 6.49484 11.2507 5.36691 10.6342 4.54348L9.37326 2.85908C8.61028 1.83992 7.13596 1.70529 6.26145 2.57483L4.69185 4.13552C4.25823 4.56668 3.96765 5.12559 4.00289 5.74561C4.09304 7.33182 4.81071 10.7447 8.81536 14.7266C13.0621 18.9492 17.0468 19.117 18.6763 18.9651C19.1917 18.9171 19.6399 18.6546 20.0011 18.2954L21.4217 16.883C22.3806 15.9295 22.1102 14.2949 20.8833 13.628L18.9728 12.5894C18.1672 12.1515 17.1858 12.2801 16.5562 12.9062Z" fill="currentColor"/></svg>';

function header() {
  return `
  <header class="site-header">
    <div class="container header-inner">
      <a href="/index.html" class="brand" aria-label="Vis de Verde - Acasă">
        <img src="/images/logo.png" alt="Vis de Verde" class="brand-logo" />
      </a>

      <div class="header-right">
        <a href="tel:0799147912" class="cta-phone" aria-label="Sună la Vis de Verde: 0799 147 912">
          ${PHONE_ICON}
          <span>0799 147 912</span>
        </a>

        <button class="menu-toggle" type="button" aria-label="Deschide meniul" aria-expanded="false" aria-controls="mobileMenu">
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      <nav class="mobile-menu" id="mobileMenu" aria-label="Meniu principal">
        <a href="/index.html">Acasă</a>
        <a href="/misiunea.html">Misiunea noastră</a>
        <a href="/scopuri.html">Scopurile urmărite</a>
        <a href="/beneficii.html">Beneficii</a>
        <a href="/povestea.html">Povestea noastră</a>
        <a href="/activitati.html">Activități</a>
        <a href="/galerie.html">Galerie</a>
        <a href="/blog" class="active">Blog</a>
        <a href="/contact.html">Contact</a>
        <a href="/resurse.html">Mulțumiri și resurse</a>
      </nav>
    </div>
  </header>`;
}

function footer() {
  return `
  <footer class="footer">
    <div class="container footer-grid">
      <div class="footer-brand">
        <img src="/images/logo.png" alt="Vis de Verde" class="footer-logo" />
        <a href="mailto:visdeverde@gmail.com">visdeverde@gmail.com</a>
        <p class="footer-phones"><a href="tel:+40799147912">0799 147 912</a> • <a href="tel:+40772095940">0772 095 940</a></p>
      </div>

      <div>
        <h4>Navigare</h4>
        <a href="/misiunea.html">Misiunea noastră</a>
        <a href="/scopuri.html">Scopurile urmărite</a>
        <a href="/beneficii.html">Beneficiile experiențelor</a>
        <a href="/povestea.html">Povestea noastră</a>
      </div>

      <div>
        <h4>Acces rapid</h4>
        <a href="/activitati.html">Activități și tarife</a>
        <a href="/blog">Blog</a>
        <a href="/contact.html">Contact</a>
      </div>

      <div>
        <h4>Locație</h4>
        <span>Strada Primăriei nr. 181 A</span>
        <span>Conțești, Dâmbovița</span>
        <span>Vizite pe bază de programare</span>
      </div>
    </div>

    <div class="container footer-bottom">
      <span>Copyright ${new Date().getFullYear()} Vis de Verde. Toate drepturile rezervate.</span>
    </div>
  </footer>`;
}

function layout({ title, description, canonical, image, imageAlt = "", type = "website", body, origin, extraHead = "", robots = "" }) {
  const fullTitle = title ? `${title} — ${SITE_NAME}` : `Blog — ${SITE_NAME}`;
  const desc = description || DEFAULT_DESCRIPTION;
  const ogImage = absolute(origin, image || DEFAULT_HERO);
  return `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  ${robots ? `<meta name="robots" content="${robots}" />` : ""}
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" />` : ""}
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:locale" content="ro_RO" />
  <meta property="og:type" content="${type}" />
  <meta property="og:title" content="${escapeHtml(title || "Blog")}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  ${canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}" />` : ""}
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  ${imageAlt ? `<meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  ${extraHead}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
  <link rel="icon" href="/images/logo.png" type="image/png">
  <link rel="stylesheet" href="/blog.css" />
  <link rel="stylesheet" href="/mobile-fixes.css" />
  <script src="/mobile-fixes.js" defer></script>
</head>
<body class="blog-page">
${header()}
${body}
${footer()}
</body>
</html>`;
}

function hero({ eyebrow, title, image, small = false, meta = "" }) {
  return `
  <section class="page-hero blog-hero${small ? " blog-hero--article" : ""}" style="--hero-image: url('${cssUrl(image || DEFAULT_HERO)}')">
    <div class="container page-hero-content">
      ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}
      <h1>${escapeHtml(title)}</h1>
      <div class="line"></div>
      ${meta}
    </div>
  </section>`;
}

function postMeta(post, { author = false, reading = true } = {}) {
  const parts = [];
  if (author) parts.push(`<span class="post-author">De ${escapeHtml(authorName(post))}</span>`);
  const date = formatDate(post.publishedAt);
  if (date) parts.push(`<time datetime="${escapeHtml(post.publishedAt)}">${date}</time>`);
  if (reading) parts.push(`<span>${post.readingMinutes || 1} min de citit</span>`);
  return parts.join('<span class="dot" aria-hidden="true">•</span>');
}

function categoryHref(slug) {
  return `/blog/categorie/${encodeURIComponent(slug)}`;
}

function tagHref(tag) {
  return `/blog/eticheta/${encodeURIComponent(tagSlug(tag))}`;
}

function card(post, { featured = false } = {}) {
  const href = `/blog/${encodeURIComponent(post.slug)}`;
  const cover = post.coverImage
    ? `<img src="${escapeHtml(post.coverImage)}" alt="" loading="lazy" />`
    : `<div class="post-card-placeholder" aria-hidden="true"><img src="/images/logo.png" alt="" /></div>`;
  const category = post.category && post.categorySlug
    ? `<a href="${categoryHref(post.categorySlug)}" class="post-card-category">${escapeHtml(post.category)}</a>`
    : "";
  return `
      <article class="post-card${featured ? " post-card--featured" : ""}">
        <a href="${href}" class="post-card-media" tabindex="-1" aria-hidden="true">${cover}${post.featured ? '<span class="post-card-pin">Recomandat</span>' : ""}</a>
        <div class="post-card-body">
          ${category}
          <h2 class="post-card-title"><a href="${href}">${escapeHtml(post.title)}</a></h2>
          <div class="post-meta">${postMeta(post, { author: true, reading: false })}</div>
          ${post.excerpt ? `<p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>` : ""}
          <a href="${href}" class="post-card-link">Citește articolul <span aria-hidden="true">→</span></a>
        </div>
      </article>`;
}

function categoryNav(categories, activeSlug) {
  if (!categories || !categories.length) return "";
  const chip = (href, label, active, count) =>
    `<a href="${href}" class="blog-chip${active ? " is-active" : ""}"${active ? ' aria-current="page"' : ""}>${escapeHtml(label)}${count != null ? ` <span>${count}</span>` : ""}</a>`;
  return `
      <nav class="blog-chips" aria-label="Categorii">
        ${chip("/blog", "Toate", !activeSlug)}
        ${categories.map((c) => chip(categoryHref(c.slug), c.name, c.slug === activeSlug, c.count)).join("")}
      </nav>`;
}

export function renderList({ posts, page, totalPages, origin, canonicalBase, categories = [], filter = null }) {
  const isFirst = page === 1;
  const basePath = filter ? filter.path : "/blog";
  let grid;
  if (!posts.length && filter) {
    grid = `
      <div class="blog-empty">
        <img src="/images/plant.png" alt="" />
        <h2>Niciun articol aici încă</h2>
        <p>Nu am publicat încă articole în această secțiune. Între timp, poți citi celelalte articole din blog.</p>
        <a href="/blog" class="btn btn-green">Vezi toate articolele</a>
      </div>`;
  } else if (!posts.length) {
    grid = `
      <div class="blog-empty">
        <img src="/images/plant.png" alt="" />
        <h2>În curând, primele povești din grădină</h2>
        <p>Pregătim articole despre activitățile cu copiii, grădinăritul ecologic și viața de zi cu zi la Vis de Verde. Revino curând!</p>
        <a href="/index.html" class="btn btn-green">Înapoi la pagina principală</a>
      </div>`;
  } else {
    const [first, ...rest] = posts;
    grid = `
      <div class="post-grid">
        ${isFirst && !filter ? card(first, { featured: true }) : card(first)}
        ${rest.map((p) => card(p)).join("")}
      </div>`;
  }

  let pagination = "";
  if (totalPages > 1) {
    const link = (n) => (n === 1 ? basePath : `${basePath}?pagina=${n}`);
    pagination = `
      <nav class="blog-pagination" aria-label="Paginare articole">
        ${page > 1 ? `<a href="${link(page - 1)}" class="btn btn-ghost">← Mai noi</a>` : "<span></span>"}
        <span class="blog-pagination-info">Pagina ${page} din ${totalPages}</span>
        ${page < totalPages ? `<a href="${link(page + 1)}" class="btn btn-ghost">Mai vechi →</a>` : "<span></span>"}
      </nav>`;
  }

  const intro = filter
    ? `<p>${filter.kind === "categorie" ? "Articole din categoria" : "Articole cu eticheta"} <strong>${escapeHtml(filter.label)}</strong>.</p>`
    : "<p>Povești, noutăți și idei din grădina educațională „Vis de Verde” — despre natură, copii și grădinărit sănătos.</p>";

  const body = `
  ${hero({
    eyebrow: filter ? `<a href="/blog" class="hero-back">← Blog</a>` : "Jurnalul grădinii",
    title: filter ? (filter.kind === "eticheta" ? `#${filter.label}` : filter.label) : "Blog",
  })}

  <section class="blog-section">
    <div class="container">
      <div class="blog-intro">
        ${intro}
      </div>
      ${categoryNav(categories, filter && filter.kind === "categorie" ? filter.slug : "")}
      ${grid}
      ${pagination}
    </div>
  </section>`;

  const pageTitle = filter ? (filter.kind === "eticheta" ? `#${filter.label}` : filter.label) : "Blog";
  return layout({
    title: page > 1 ? `${pageTitle} — pagina ${page}` : pageTitle,
    description: filter ? `Articole despre ${filter.label} de pe blogul grădinii educaționale „Vis de Verde”.` : "",
    canonical: page > 1 ? `${canonicalBase}${basePath}?pagina=${page}` : `${canonicalBase}${basePath}`,
    origin,
    body,
    extraHead: `<link rel="alternate" type="application/rss+xml" title="Vis de Verde — Blog" href="/blog/feed.xml" />`,
  });
}

function articleDetails(post) {
  const rows = [];
  if (post.category && post.categorySlug) {
    rows.push(`<div class="article-detail"><span>Categorie</span><a href="${categoryHref(post.categorySlug)}" class="blog-chip blog-chip--sm">${escapeHtml(post.category)}</a></div>`);
  }
  if (post.tags && post.tags.length) {
    rows.push(`<div class="article-detail"><span>Etichete</span><div class="article-tags">${post.tags
      .map((t) => `<a href="${tagHref(t)}" class="blog-chip blog-chip--sm">#${escapeHtml(t)}</a>`)
      .join("")}</div></div>`);
  }
  if (post.sourceName || post.sourceUrl) {
    const label = escapeHtml(post.sourceName || post.sourceUrl);
    const source = post.sourceUrl
      ? `<a href="${escapeHtml(post.sourceUrl)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
      : `<strong>${label}</strong>`;
    rows.push(`<div class="article-detail"><span>Publicat inițial în</span>${source}</div>`);
  }
  const published = Date.parse(post.publishedAt);
  const updated = Date.parse(post.updatedAt);
  if (published && updated && updated - published > 24 * 60 * 60 * 1000) {
    rows.push(`<div class="article-detail"><span>Actualizat</span><time datetime="${escapeHtml(post.updatedAt)}">${formatDate(post.updatedAt)}</time></div>`);
  }
  return rows.length ? `<div class="article-details">${rows.join("")}</div>` : "";
}

export function renderArticle({ post, related = [], origin, canonicalBase, preview = false }) {
  const canonical = `${canonicalBase}/blog/${encodeURIComponent(post.slug)}`;
  const shareUrl = encodeURIComponent(canonical);
  const shareText = encodeURIComponent(post.title);

  const previewBanner = preview
    ? `<div class="preview-banner">Previzualizare — ${post.status === "published" ? "modificările nu sunt încă salvate" : "articolul nu este publicat"}</div>`
    : "";

  const relatedBlock = related.length
    ? `
  <section class="blog-related">
    <div class="container">
      <div class="section-title">
        <h2>Alte articole</h2>
        <div class="line"></div>
      </div>
      <div class="post-grid post-grid--related">
        ${related.map((p) => card(p)).join("")}
      </div>
    </div>
  </section>`
    : "";

  const body = `
  ${previewBanner}
  ${hero({
    eyebrow: '<a href="/blog" class="hero-back">← Blog</a>',
    title: post.title,
    image: post.coverImage,
    small: true,
    meta: `<div class="post-meta post-meta--hero">${postMeta(post, { author: true })}</div>`,
  })}

  <section class="article-section">
    <div class="container">
      <article class="article-card">
        ${post.excerpt && !post.excerptAuto ? `<p class="article-lead">${escapeHtml(post.excerpt)}</p>` : ""}
        <div class="article-content">
          ${post.content || ""}
        </div>
        ${articleDetails(post)}

        <div class="article-footer">
          <a href="/blog" class="back-link">← Toate articolele</a>
          <div class="share">
            <span>Distribuie:</span>
            <a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener noreferrer" aria-label="Distribuie pe Facebook">Facebook</a>
            <a href="https://wa.me/?text=${shareText}%20${shareUrl}" target="_blank" rel="noopener noreferrer" aria-label="Trimite pe WhatsApp">WhatsApp</a>
          </div>
        </div>
      </article>
    </div>
  </section>
  ${relatedBlock}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    image: post.coverImage ? [absolute(origin, post.coverImage)] : undefined,
    mainEntityOfPage: canonical,
    author: { "@type": authorName(post) === "Echipa Vis de Verde" ? "Organization" : "Person", name: authorName(post) },
    articleSection: post.category || undefined,
    keywords: post.tags && post.tags.length ? post.tags.join(", ") : undefined,
    publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: `${origin}/images/logo.png` } },
  };

  return layout({
    title: post.title,
    description: post.excerpt,
    canonical,
    image: post.coverImage,
    imageAlt: post.coverAlt || "",
    type: "article",
    origin,
    body,
    robots: preview ? "noindex, nofollow" : "",
    extraHead: preview
      ? `<base href="${escapeHtml(origin)}/" />`
      : `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`,
  });
}

export function renderNotFound({ origin }) {
  const body = `
  ${hero({ eyebrow: "Blog", title: "Articol negăsit", small: true })}
  <section class="blog-section">
    <div class="container">
      <div class="blog-empty">
        <img src="/images/plant.png" alt="" />
        <h2>Nu am găsit acest articol</h2>
        <p>Poate a fost mutat sau nu mai este disponibil. Îți propunem să răsfoiești celelalte articole din blog.</p>
        <a href="/blog" class="btn btn-green">Vezi toate articolele</a>
      </div>
    </div>
  </section>`;
  return layout({ title: "Articol negăsit", origin, body, robots: "noindex" });
}

function xmlEscape(value) {
  return String(value ?? "").replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
}

export function renderFeed({ posts, canonicalBase }) {
  const items = posts
    .slice(0, 20)
    .map((p) => {
      const url = `${canonicalBase}/blog/${encodeURIComponent(p.slug)}`;
      return `
    <item>
      <title>${xmlEscape(p.title)}</title>
      <link>${xmlEscape(url)}</link>
      <guid isPermaLink="true">${xmlEscape(url)}</guid>
      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
      <description>${xmlEscape(p.excerpt || "")}</description>${p.category ? `
      <category>${xmlEscape(p.category)}</category>` : ""}
    </item>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Vis de Verde — Blog</title>
    <link>${xmlEscape(canonicalBase)}/blog</link>
    <description>${xmlEscape(DEFAULT_DESCRIPTION)}</description>
    <language>ro</language>${items}
  </channel>
</rss>`;
}
