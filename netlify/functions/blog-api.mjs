// Admin API for the blog, used by /admin/.
//
//   POST   /api/blog/login        { username, password }
//   POST   /api/blog/logout
//   GET    /api/blog/me
//   GET    /api/blog/posts        all posts (drafts included)
//   POST   /api/blog/posts        create
//   GET    /api/blog/posts/:id
//   PUT    /api/blog/posts/:id    update
//   DELETE /api/blog/posts/:id
//   POST   /api/blog/upload       raw image body (image/jpeg|png|webp|gif)
//   POST   /api/blog/preview      render an unsaved post as HTML
//
// Every write requires a valid session cookie and the X-VDV-Admin header
// (which a cross-site form cannot send).

import crypto from "node:crypto";
import {
  adminConfigured,
  checkCredentials,
  clearLoginFailures,
  clearSessionCookie,
  deletePost,
  getPost,
  htmlToText,
  isPublic,
  isSafeImageUrl,
  isValidId,
  loginBlocked,
  makeExcerpt,
  mediaStore,
  readIndex,
  readingMinutes,
  readSession,
  recordLoginFailure,
  sanitizeContent,
  savePost,
  sessionCookie,
  slugify,
  sortByDateDesc,
} from "../lib/blog-core.mjs";
import { renderArticle } from "../lib/blog-render.mjs";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

async function readJson(req) {
  try {
    const data = await req.json();
    return data && typeof data === "object" ? data : {};
  } catch {
    throw new HttpError(400, "Date invalide.");
  }
}

function clientIp(req, context) {
  return context?.ip || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "unknown";
}

/* ------------------------------------------------------------------ */

async function login(req, context) {
  if (!adminConfigured()) {
    return json(503, { error: "Contul de administrare nu este configurat (lipsește BLOG_ADMIN_PASSWORD în Netlify)." });
  }
  const ip = clientIp(req, context);
  if (await loginBlocked(ip)) {
    return json(429, { error: "Prea multe încercări nereușite. Încearcă din nou peste 15 minute." });
  }
  const { username, password } = await readJson(req);
  if (!checkCredentials(username, password)) {
    await recordLoginFailure(ip);
    await new Promise((r) => setTimeout(r, 400));
    return json(401, { error: "Utilizator sau parolă incorecte." });
  }
  await clearLoginFailures(ip);
  const user = String(username).trim();
  return json(200, { ok: true, user }, { "Set-Cookie": sessionCookie(user) });
}

function normalizePost(body, existing, index, author) {
  const title = String(body.title || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!title) throw new HttpError(400, "Titlul este obligatoriu.");

  const content = sanitizeContent(body.content);
  const status = body.status === "published" ? "published" : "draft";
  if (status === "published" && !htmlToText(content) && !/<(img|iframe)\b/i.test(content)) {
    throw new HttpError(400, "Articolul nu are conținut. Scrie ceva înainte de a-l publica.");
  }

  const taken = new Set(
    index.filter((item) => item.id !== existing?.id).flatMap((item) => [item.slug, ...(item.oldSlugs || [])])
  );
  const baseSlug = slugify(body.slug || title);
  let slug = baseSlug;
  for (let n = 2; taken.has(slug); n++) slug = `${baseSlug}-${n}`;

  const coverImage = String(body.coverImage || "").trim();
  if (!isSafeImageUrl(coverImage)) throw new HttpError(400, "Imaginea de copertă nu este validă.");

  const manualExcerpt = String(body.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 320);

  let publishedAt = existing?.publishedAt || null;
  if (body.publishedAt) {
    const t = Date.parse(body.publishedAt);
    if (Number.isNaN(t)) throw new HttpError(400, "Data publicării nu este validă.");
    publishedAt = new Date(t).toISOString();
  }
  if (status === "published" && !publishedAt) publishedAt = new Date().toISOString();

  let oldSlugs = Array.isArray(existing?.oldSlugs) ? [...existing.oldSlugs] : [];
  if (existing && existing.slug !== slug && existing.status === "published") oldSlugs.push(existing.slug);
  oldSlugs = [...new Set(oldSlugs.filter((s) => s !== slug))].slice(-10);

  const now = new Date().toISOString();
  return {
    id: existing?.id || crypto.randomUUID(),
    slug,
    oldSlugs,
    title,
    excerpt: manualExcerpt || makeExcerpt(content),
    excerptAuto: !manualExcerpt,
    content,
    coverImage,
    status,
    publishedAt,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    readingMinutes: readingMinutes(content),
    author: existing?.author || author,
  };
}

function magicMatches(bytes, ext) {
  const ascii = (start, end) => String.fromCharCode(...bytes.subarray(start, end));
  switch (ext) {
    case "jpg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "png":
      return bytes[0] === 0x89 && ascii(1, 4) === "PNG";
    case "gif":
      return ascii(0, 4) === "GIF8";
    case "webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    default:
      return false;
  }
}

async function upload(req) {
  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = IMAGE_TYPES[type];
  if (!ext) throw new HttpError(415, "Format neacceptat. Folosește imagini JPG, PNG, WebP sau GIF.");

  const data = await req.arrayBuffer();
  if (!data.byteLength) throw new HttpError(400, "Fișierul este gol.");
  if (data.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "Imaginea este prea mare (maximum 5 MB).");
  if (!magicMatches(new Uint8Array(data), ext)) throw new HttpError(415, "Fișierul nu pare a fi o imagine validă.");

  const now = new Date();
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomBytes(12).toString("hex")}.${ext}`;
  await mediaStore().set(key, data, { metadata: { contentType: type, size: data.byteLength, uploadedAt: now.toISOString() } });
  return json(201, { url: `/blog-media/${key}` });
}

/* ------------------------------------------------------------------ */

async function route(req, context) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/blog\/?/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();
  const isWrite = method !== "GET" && method !== "HEAD";

  if (isWrite && req.headers.get("x-vdv-admin") !== "1") {
    throw new HttpError(403, "Cerere respinsă.");
  }

  if (path === "login" && method === "POST") return login(req, context);
  if (path === "logout" && method === "POST") return json(200, { ok: true }, { "Set-Cookie": clearSessionCookie() });

  const session = readSession(req);

  if (path === "me" && method === "GET") {
    return json(200, { authenticated: Boolean(session), user: session?.u || null, configured: adminConfigured() });
  }

  if (!session) throw new HttpError(401, "Sesiunea a expirat. Te rugăm să te autentifici din nou.");

  if (path === "posts" && method === "GET") {
    const now = Date.now();
    const posts = sortByDateDesc(await readIndex()).map((p) => ({ ...p, live: isPublic(p, now) }));
    return json(200, { posts });
  }

  if (path === "posts" && method === "POST") {
    const body = await readJson(req);
    const post = normalizePost(body, null, await readIndex(), session.u);
    await savePost(post);
    return json(201, { post });
  }

  const match = path.match(/^posts\/([^/]+)$/);
  if (match) {
    const id = match[1];
    if (!isValidId(id)) throw new HttpError(404, "Articolul nu există.");
    const existing = await getPost(id);
    if (!existing) throw new HttpError(404, "Articolul nu există (poate a fost șters).");

    if (method === "GET") return json(200, { post: existing });

    if (method === "PUT") {
      const body = await readJson(req);
      const post = normalizePost(body, existing, await readIndex(), session.u);
      await savePost(post);
      return json(200, { post });
    }

    if (method === "DELETE") {
      await deletePost(id);
      return json(200, { ok: true });
    }
  }

  if (path === "upload" && method === "POST") return upload(req);

  if (path === "preview" && method === "POST") {
    const body = await readJson(req);
    const existing = isValidId(body.id) ? await getPost(body.id) : null;
    const index = await readIndex();
    const post = normalizePost({ ...body, status: "draft" }, existing, index, session.u);
    post.status = existing?.status || "draft";
    if (!post.publishedAt) post.publishedAt = new Date().toISOString();
    const html = renderArticle({ post, related: [], origin: url.origin, canonicalBase: url.origin, preview: true });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }

  throw new HttpError(404, "Rută necunoscută.");
}

export default async (req, context) => {
  try {
    return await route(req, context);
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { error: error.message });
    console.error("Blog API error:", error);
    return json(500, { error: "A apărut o eroare pe server. Te rugăm să încerci din nou." });
  }
};

export const config = {
  path: "/api/blog/*",
};
