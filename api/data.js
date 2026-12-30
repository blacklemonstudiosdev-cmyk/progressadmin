import { authorized, deny, gh, BRANCH } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  if (!authorized(req)) return deny(res);
  try {
    const r = await gh(`/contents/data.json?ref=${encodeURIComponent(BRANCH())}`, {
      headers: { Accept: "application/vnd.github.raw+json" },
    });
    if (r.status === 404) return res.status(200).json({ data: { products: [] } });
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const data = JSON.parse(await r.text());
    res.status(200).json({ data });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
