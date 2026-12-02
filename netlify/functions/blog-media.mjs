// Serves images uploaded from the blog admin: /blog-media/<yyyy>/<mm>/<id>.<ext>
// Keys are random and never overwritten, so responses can be cached forever.

import { mediaStore } from "../lib/blog-core.mjs";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

export default async (req) => {
  const key = new URL(req.url).pathname.replace(/^\/blog-media\//, "");
  const match = key.match(/^[0-9]{4}\/[0-9]{2}\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/);
  if (!match) return new Response("Not found", { status: 404 });

  const result = await mediaStore().getWithMetadata(key, { type: "arrayBuffer" });
  if (!result) return new Response("Not found", { status: 404 });

  return new Response(result.data, {
    headers: {
      "Content-Type": TYPES[match[1]],
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, max-age=31536000, immutable, durable",
      "X-Content-Type-Options": "nosniff",
    },
  });
};

export const config = {
  path: "/blog-media/*",
};
