import { loadCfg, authed, json } from '../../lib/shared.js';
const t = (v, n) => String(v == null ? '' : v).slice(0, n);
export async function onRequest({ request, env }) {
  if (!authed(request, env)) return json(401, { error: 'Yetkisiz' });
  if (request.method === 'GET') return json(200, await loadCfg(env));
  if (request.method !== 'POST') return json(405, { error: 'Yöntem yok' });
  let d; try { d = await request.json(); } catch { return json(400, { error: 'Geçersiz veri' }); }
  const cur = await loadCfg(env), out = {};
  ['siteName', 'productName', 'freeShippingText', 'legalNote'].forEach((k) => (out[k] = t(d[k], 200)));
  out.shortDesc = t(d.shortDesc, 1000); out.infoText = t(d.infoText, 500);
  out.showText = d.showText !== false; out.metaPixelId = t(d.metaPixelId, 20).replace(/\D/g, '');
  out.boxContents = (d.boxContents || []).slice(0, 12).map((x) => t(x, 120)).filter(Boolean);
  out.seller = {}; Object.keys(cur.seller).forEach((k) => (out.seller[k] = t((d.seller || {})[k], 300)));
  out.legal = {}; Object.keys(cur.legal).forEach((k) => { const a = (d.legal || {})[k] || cur.legal[k]; out.legal[k] = [t(a[0], 100), t(a[1], 8000)]; });
  const pr = d.pricing || cur.pricing, N = (v) => Math.max(1, Math.round(Number(v)) || 1); out.pricing = { list: N(pr.list), single: N(pr.single), doubleTotal: N(pr.doubleTotal) };
  out.images = (d.images || []).slice(0, 12).filter((i) => /^(static:images\/[\w.-]+|[a-f0-9]{12})$/.test(i.id)).map((i) => ({ id: i.id, visible: !!i.visible }));
  out.blocks = (d.blocks || []).slice(0, 4).filter((b) => /^[a-f0-9]{12}$/.test(b.id)).map((b) => ({ id: b.id, kind: b.kind === 'video' ? 'video' : 'image', text: t(b.text, 600), visible: !!b.visible }));
  await env.GP_KV.put('content', JSON.stringify(out));
  return json(200, { ok: true });
}
