// Shared logic for the Vis de Verde blog: storage (Netlify Blobs), slugs,
// HTML sanitising and admin sessions. Imported by the functions in
// netlify/functions/ and bundled into each of them by esbuild.

import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
// sanitize-html pre-bundled to one CommonJS file (its parser is ESM-only and
// Netlify's function runtime cannot require() it). Rebuild: npm run vendor:sanitize
import sanitizeHtml from "./vendor/sanitize-html.cjs";

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

const INDEX_KEY = "index.json";
const POST_PREFIX = "post/";

export function postsStore() {
  return getStore({ name: "blog-posts", consistency: "strong" });
}

export function mediaStore() {
  return getStore({ name: "blog-media", consistency: "strong" });
}

export function securityStore() {
  return getStore({ name: "blog-security", consistency: "strong" });
}

export const DEFAULT_AUTHOR = "Echipa Vis de Verde";
export const POST_STATUSES = ["draft", "published", "archived"];

// Older posts were saved with the admin login name as author.
export function authorName(post) {
  const name = String(post?.author || "").trim();
  return name && name.toLowerCase() !== "admin" ? name : DEFAULT_AUTHOR;
}

export function summarize(post) {
  return {
    id: post.id,
    slug: post.slug,
    oldSlugs: Array.isArray(post.oldSlugs) ? post.oldSlugs : [],
    title: post.title,
    excerpt: post.excerpt,
    coverImage: post.coverImage || "",
    coverAlt: post.coverAlt || "",
    status: post.status,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    archivedAt: post.archivedAt || null,
    readingMinutes: post.readingMinutes || 1,
    author: authorName(post),
    category: post.category || "",
    categorySlug: post.categorySlug || "",
    tags: Array.isArray(post.tags) ? post.tags : [],
    featured: Boolean(post.featured),
  };
}

async function rebuildIndex(store) {
  const { blobs } = await store.list({ prefix: POST_PREFIX });
  const items = [];
  for (const blob of blobs) {
    const post = await store.get(blob.key, { type: "json" });
    if (post && post.id) items.push(summarize(post));
  }
  await store.setJSON(INDEX_KEY, items);
  return items;
}

export async function readIndex(store = postsStore()) {
  const index = await store.get(INDEX_KEY, { type: "json" });
  if (Array.isArray(index)) return index;
  return rebuildIndex(store);
}

export async function writeIndex(items, store = postsStore()) {
  await store.setJSON(INDEX_KEY, items);
}

export async function getPost(id, store = postsStore()) {
  if (!isValidId(id)) return null;
  return store.get(POST_PREFIX + id, { type: "json" });
}

export async function savePost(post, store = postsStore()) {
  await store.setJSON(POST_PREFIX + post.id, post);
  const index = await readIndex(store);
  const next = index.filter((item) => item.id !== post.id);
  next.push(summarize(post));
  await writeIndex(next, store);
}

export async function deletePost(id, store = postsStore()) {
  await store.delete(POST_PREFIX + id);
  const index = await readIndex(store);
  await writeIndex(index.filter((item) => item.id !== id), store);
}

export function isValidId(id) {
  return typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
}

export function isPublic(item, now = Date.now()) {
  return item.status === "published" && Date.parse(item.publishedAt) <= now;
}

export function sortByDateDesc(items) {
  return [...items].sort((a, b) => {
    const da = Date.parse(a.status === "published" ? a.publishedAt : a.updatedAt) || 0;
    const db = Date.parse(b.status === "published" ? b.publishedAt : b.updatedAt) || 0;
    return db - da;
  });
}

export async function listPublicPosts() {
  const index = await readIndex();
  const now = Date.now();
  return sortByDateDesc(index.filter((item) => isPublic(item, now)));
}

// Featured ("recomandat") posts first, then newest first.
export function featuredFirst(items) {
  return [...items].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
}

export function tagSlug(tag) {
  return slugify(tag);
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

export function slugify(input) {
  const slug = String(input || "")
    .toLowerCase()
    .replace(/[ăâ]/g, "a")
    .replace(/î/g, "i")
    .replace(/[șş]/g, "s")
    .replace(/[țţ]/g, "t")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "articol";
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

export function htmlToText(html) {
  const stripped = String(html || "")
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/blockquote|\/figcaption)[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(stripped).replace(/\s+/g, " ").trim();
}

export function makeExcerpt(html, max = 180) {
  // Prefer body text: headings read badly when run together with paragraphs.
  const withoutHeadings = String(html || "").replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, " ");
  const text = htmlToText(withoutHeadings) || htmlToText(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "") + "…";
}

export function readingMinutes(html) {
  const words = htmlToText(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/* ------------------------------------------------------------------ */
/* Sanitising article HTML                                             */
/* ------------------------------------------------------------------ */

const SANITIZE_OPTIONS = {
  allowedTags: [
    "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s",
    "a", "ul", "ol", "li", "blockquote", "img", "figure", "figcaption",
    "hr", "pre", "code", "span", "iframe",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height"],
    iframe: ["src", "allowfullscreen", "frameborder", "title"],
  },
  allowedClasses: {
    "*": ["ql-align-center", "ql-align-right", "ql-align-justify", "ql-indent-*"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"],
  transformTags: {
    a: (tagName, attribs) => {
      const attrs = { ...attribs };
      if (attrs.target === "_blank") attrs.rel = "noopener noreferrer";
      else delete attrs.target;
      return { tagName, attribs: attrs };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
  exclusiveFilter: (frame) => (frame.tag === "img" || frame.tag === "iframe") && !frame.attribs.src,
};
SANITIZE_OPTIONS.allowedAttributes.img.push("loading");

export function sanitizeContent(html) {
  const cleaned = sanitizeHtml(String(html || ""), SANITIZE_OPTIONS);
  // Drop empty trailing paragraphs the editor leaves behind.
  return cleaned.replace(/(<p>(\s|<br\s*\/?>)*<\/p>\s*)+$/i, "").trim();
}

export function isSafeImageUrl(url) {
  if (!url) return true;
  return /^\/blog-media\/[0-9]{4}\/[0-9]{2}\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(url) || /^https:\/\/[^\s"'<>]+$/.test(url);
}

/* ------------------------------------------------------------------ */
/* Admin authentication                                                */
/* ------------------------------------------------------------------ */

export const SESSION_COOKIE = "vdv_admin";
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;

function env(name) {
  return (globalThis.Netlify?.env?.get?.(name) ?? process.env[name] ?? "").toString();
}

export function adminConfigured() {
  return env("BLOG_ADMIN_PASSWORD").length >= 8;
}

function sessionKey() {
  // Changing the password (or the secret) invalidates every open session.
  return crypto
    .createHash("sha256")
    .update(`vdv-blog-session|${env("BLOG_SESSION_SECRET")}|${env("BLOG_ADMIN_PASSWORD")}`)
    .digest();
}

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest();
}

export function checkCredentials(username, password) {
  if (!adminConfigured()) return false;
  const expectedUser = (env("BLOG_ADMIN_USER") || "admin").trim().toLowerCase();
  const userOk = crypto.timingSafeEqual(sha256(String(username || "").trim().toLowerCase()), sha256(expectedUser));
  const passOk = crypto.timingSafeEqual(sha256(String(password || "")), sha256(env("BLOG_ADMIN_PASSWORD")));
  return userOk && passOk;
}

function sign(payload) {
  return crypto.createHmac("sha256", sessionKey()).update(payload).digest("base64url");
}

export function sessionCookie(username) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_SECONDS * 1000, n: crypto.randomBytes(8).toString("hex") })
  ).toString("base64url");
  return `${SESSION_COOKIE}=${payload}.${sign(payload)}; Path=/api/blog; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/api/blog; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export function readSession(req) {
  if (!adminConfigured()) return null;
  const raw = parseCookies(req.headers.get("cookie"))[SESSION_COOKIE];
  if (!raw) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function attemptsKey(ip) {
  return "login/" + sha256(ip || "unknown").toString("hex").slice(0, 32);
}

export async function loginBlocked(ip) {
  const record = await securityStore().get(attemptsKey(ip), { type: "json" });
  if (!record || !Array.isArray(record.failures)) return false;
  const recent = record.failures.filter((t) => Date.now() - t < LOGIN_WINDOW_MS);
  return recent.length >= LOGIN_MAX_FAILURES;
}

export async function recordLoginFailure(ip) {
  const store = securityStore();
  const key = attemptsKey(ip);
  const record = (await store.get(key, { type: "json" })) || { failures: [] };
  const recent = (record.failures || []).filter((t) => Date.now() - t < LOGIN_WINDOW_MS);
  recent.push(Date.now());
  await store.setJSON(key, { failures: recent });
}

export async function clearLoginFailures(ip) {
  await securityStore().delete(attemptsKey(ip));
}
