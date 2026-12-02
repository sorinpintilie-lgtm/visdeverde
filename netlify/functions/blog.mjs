// Public blog pages: /blog (list), /blog/<slug> (article), /blog/feed.xml (RSS).
// Pages are rendered on request from Netlify Blobs, so a newly published
// article is live immediately without a redeploy.

import { getPost, isPublic, listPublicPosts, readIndex } from "../lib/blog-core.mjs";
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

export default async (req) => {
  const url = new URL(req.url);
  const base = siteBase(url.origin);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  try {
    if (path === "/blog") {
      const posts = await listPublicPosts();
      const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
      const requested = Number.parseInt(url.searchParams.get("pagina") || "1", 10);
      const page = Math.min(Math.max(Number.isFinite(requested) ? requested : 1, 1), totalPages);
      const slice = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      return html(renderList({ posts: slice, page, totalPages, origin: base, canonicalBase: base }));
    }

    if (path === "/blog/feed.xml") {
      const posts = await listPublicPosts();
      return new Response(renderFeed({ posts, canonicalBase: base }), {
        headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
      });
    }

    const match = path.match(/^\/blog\/([^/]+)$/);
    if (!match) return html(renderNotFound({ origin: base }), 404);

    let slug;
    try {
      slug = decodeURIComponent(match[1]).toLowerCase();
    } catch {
      return html(renderNotFound({ origin: base }), 404);
    }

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

    const related = (await listPublicPosts()).filter((p) => p.id !== post.id).slice(0, 3);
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
