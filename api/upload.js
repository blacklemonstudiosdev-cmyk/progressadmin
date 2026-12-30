import { authorized, deny, readBody, ghJson } from "./_lib.js";

// Stores the image as an unreferenced git blob in the customer repo.
// It only becomes part of the site when /api/save commits it.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!authorized(req)) return deny(res);
  try {
    const buf = await readBody(req);
    if (!buf.length) return res.status(400).json({ error: "Empty file" });
    if (buf.length > 4.4 * 1024 * 1024) return res.status(413).json({ error: "File too large" });
    const base = String(req.query.name || "image").replace(/\.[^.]*$/, "").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 40) || "image";
    const rand = Math.random().toString(36).slice(2, 6);
    const path = `images/${Date.now()}-${base}-${rand}.jpg`;
    const blob = await ghJson("/git/blobs", {
      method: "POST",
      body: JSON.stringify({ content: buf.toString("base64"), encoding: "base64" }),
    });
    res.status(200).json({ path, sha: blob.sha });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
