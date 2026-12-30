import { authorized, deny, ghJson, BRANCH, IMG_PATH } from "./_lib.js";

const s = (v, n) => String(v ?? "").slice(0, n);

function clean(d) {
  const products = Array.isArray(d && d.products) ? d.products : [];
  return {
    products: products.slice(0, 100).map((p) => ({
      id: s(p.id, 40),
      name: s(p.name, 120),
      accent: /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : "#ffffff",
      font: s(p.font, 60) || "Space Grotesk",
      percent: Math.max(0, Math.min(100, Math.round(Number(p.percent) || 0))),
      updates: (Array.isArray(p.updates) ? p.updates : []).slice(0, 500).map((u) => ({
        id: s(u.id, 40),
        date: s(u.date, 10),
        text: s(u.text, 20000),
      })),
      images: (Array.isArray(p.images) ? p.images : [])
        .slice(0, 200)
        .map((i) => ({ path: s(i.path, 200), caption: s(i.caption, 300) }))
        .filter((i) => IMG_PATH.test(i.path)),
    })),
    updatedAt: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!authorized(req)) return deny(res);
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body);
    const data = clean(body);
    const newImages = (Array.isArray(body.newImages) ? body.newImages : [])
      .filter((i) => i && IMG_PATH.test(i.path) && /^[0-9a-f]{40}$/.test(i.sha))
      .slice(0, 200);
    const deletePaths = (Array.isArray(body.deletePaths) ? body.deletePaths : [])
      .filter((p) => typeof p === "string" && IMG_PATH.test(p))
      .slice(0, 500);

    const branch = BRANCH();
    const ref = await ghJson(`/git/ref/heads/${encodeURIComponent(branch)}`);
    const headSha = ref.object.sha;
    const head = await ghJson(`/git/commits/${headSha}`);
    const baseTree = head.tree.sha;

    const tree = [
      { path: "data.json", mode: "100644", type: "blob", content: JSON.stringify(data, null, 2) + "\n" },
    ];
    for (const i of newImages) tree.push({ path: i.path, mode: "100644", type: "blob", sha: i.sha });

    if (deletePaths.length) {
      const existing = await ghJson(`/git/trees/${baseTree}?recursive=1`);
      const have = new Set((existing.tree || []).map((t) => t.path));
      for (const p of deletePaths) {
        if (have.has(p)) tree.push({ path: p, mode: "100644", type: "blob", sha: null });
      }
    }

    const newTree = await ghJson("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: baseTree, tree }) });
    const commit = await ghJson("/git/commits", {
      method: "POST",
      body: JSON.stringify({ message: "Update progress", tree: newTree.sha, parents: [headSha] }),
    });
    await ghJson(`/git/refs/heads/${encodeURIComponent(branch)}`, {
      method: "PATCH",
      body: JSON.stringify({ sha: commit.sha }),
    });
    res.status(200).json({ ok: true, commit: commit.sha });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
