// Public blog pages: /blog (list), /blog/<slug> (article), /blog/feed.xml (RSS),
// /blog/categorie/<slug> and /blog/eticheta/<slug> (filtered lists).
// Pages are rendered on request from Netlify Blobs, so a newly published
// article is live immediately without a redeploy.

import { featuredFirst, getPost, isPublic, listPublicPosts, readIndex, tagSlug } from "../lib/blog-core.mjs";
import { renderArticle, renderFeed, renderList, renderNotFound } from "../lib/blog-render.mjs";

const PAGE_SIZE = 9;

function siteBase(origin) {
  const configured = (globalThis.Netlify?.env?.get?.("URL") ?? process.env.URL ?? "").replace(/\/+$/, "");
  return /^https:\/\//.test(configured) ? configured : origin;
}

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}

function categoriesOf(posts) {
  const map = new Map();
  for (const p of posts) {
    if (!p.category || !p.categorySlug) continue;
    const entry = map.get(p.categorySlug) || { slug: p.categorySlug, name: p.category, count: 0 };
    entry.count += 1;
    map.set(p.categorySlug, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ro"));
}

function listPage(url, base, posts, categories, filter) {
  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  const requested = Number.parseInt(url.searchParams.get("pagina") || "1", 10);
  const page = Math.min(Math.max(Number.isFinite(requested) ? requested : 1, 1), totalPages);
  const slice = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return html(renderList({ posts: slice, page, totalPages, origin: base, canonicalBase: base, categories, filter }));
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value).toLowerCase();
  } catch {
    return null;
  }
}

export default async (req) => {
  const url = new URL(req.url);
  const base = siteBase(url.origin);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  try {
    if (path === "/blog") {
      const posts = await listPublicPosts();
      return listPage(url, base, featuredFirst(posts), categoriesOf(posts), null);
    }

    const filtered = path.match(/^\/blog\/(categorie|eticheta)\/([^/]+)$/);
    if (filtered) {
      const slug = safeDecode(filtered[2]);
      const posts = await listPublicPosts();
      const kind = filtered[1];
      const matching = slug
        ? posts.filter((p) => (kind === "categorie" ? p.categorySlug === slug : (p.tags || []).some((t) => tagSlug(t) === slug)))
        : [];
      if (!matching.length) return html(renderNotFound({ origin: base }), 404);
      const label = kind === "categorie" ? matching[0].category : matching[0].tags.find((t) => tagSlug(t) === slug);
      const filter = { kind, slug, label, path: `/blog/${kind}/${encodeURIComponent(slug)}` };
      return listPage(url, base, featuredFirst(matching), categoriesOf(posts), filter);
    }

    if (path === "/blog/feed.xml") {
      const posts = await listPublicPosts();
      return new Response(renderFeed({ posts, canonicalBase: base }), {
        headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
      });
    }

    const match = path.match(/^\/blog\/([^/]+)$/);
    if (!match) return html(renderNotFound({ origin: base }), 404);

    const slug = safeDecode(match[1]);
    if (!slug) return html(renderNotFound({ origin: base }), 404);

    const index = await readIndex();
    const now = Date.now();
    const item = index.find((entry) => entry.slug === slug && isPublic(entry, now));

    if (!item) {
      const moved = index.find((entry) => isPublic(entry, now) && (entry.oldSlugs || []).includes(slug));
      if (moved) {
        return new Response(null, { status: 301, headers: { Location: `/blog/${encodeURIComponent(moved.slug)}` } });
      }
      return html(renderNotFound({ origin: base }), 404);
    }

    const post = await getPost(item.id);
    if (!post || !isPublic(post, now)) return html(renderNotFound({ origin: base }), 404);

    // Related: same category first, then the newest of the rest.
    const others = (await listPublicPosts()).filter((p) => p.id !== post.id);
    const sameCategory = post.categorySlug ? others.filter((p) => p.categorySlug === post.categorySlug) : [];
    const related = [...sameCategory, ...others.filter((p) => !sameCategory.includes(p))].slice(0, 3);
    return html(renderArticle({ post, related, origin: base, canonicalBase: base }));
  } catch (error) {
    console.error("Blog render error:", error);
    return new Response("A apărut o eroare. Te rugăm să reîncerci în câteva momente.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
};

export const config = {
  path: ["/blog", "/blog/*"],
};
