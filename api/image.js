import { authorized, deny, gh, BRANCH, IMG_PATH } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  if (!authorized(req)) return deny(res);
  const path = String(req.query.path || "");
  if (!IMG_PATH.test(path)) return res.status(400).json({ error: "Bad path" });
  try {
    const r = await gh(`/contents/${path}?ref=${encodeURIComponent(BRANCH())}`, {
      headers: { Accept: "application/vnd.github.raw+json" },
    });
    if (!r.ok) return res.status(r.status).json({ error: "Not found" });
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", "image/jpeg");
    res.status(200).send(buf);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
