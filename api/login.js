import { authorized, deny } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  if (!authorized(req)) return deny(res);
  res.status(200).json({ ok: true });
}
