import crypto from "node:crypto";

export const BRANCH = () => process.env.GITHUB_BRANCH || "main";
export const IMG_PATH = /^images\/[a-zA-Z0-9._-]{1,120}\.jpg$/;

export function authorized(req) {
  const pw = process.env.ADMIN_PASSWORD || "";
  if (!pw) return false;
  const got = String(req.headers["x-admin-password"] || "");
  const a = crypto.createHash("sha256").update(pw).digest();
  const b = crypto.createHash("sha256").update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function deny(res) {
  await new Promise((r) => setTimeout(r, 600));
  res.status(401).json({ error: "Unauthorized" });
}

export async function readBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

export function gh(path, init = {}) {
  const repo = process.env.GITHUB_REPO;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) throw new Error("GITHUB_REPO and GITHUB_TOKEN must be set");
  return fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "bls-progress-admin",
      ...(init.headers || {}),
    },
  });
}

export async function ghJson(path, init) {
  const r = await gh(path, init);
  let j = null;
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) {
    const err = new Error((j && j.message) || `GitHub ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return j;
}
