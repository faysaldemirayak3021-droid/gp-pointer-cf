import base from '../products-config.json';
export const json = (code, obj, extra = {}) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json', ...extra } });
export async function loadCfg(env) {
  let ov = {};
  try { ov = (await env.GP_KV.get('content', 'json')) || {}; } catch (e) {}
  const c = { ...base, ...ov, seller: { ...base.seller, ...ov.seller }, legal: { ...base.legal, ...ov.legal } };
  c.pricing = { ...base.pricing, ...(ov.pricing || {}) };
  const pc = c.pricing, pct = (t, o) => (o > t ? Math.round((1 - t / o) * 100) : 0), o2 = pc.list * 2;
  c.packages = [{ id: '1', label: '1 Adet GP POINTER', qty: 1, total: pc.single, old: pc.list > pc.single ? pc.list : 0, badge: pct(pc.single, pc.list) ? '%' + pct(pc.single, pc.list) + ' indirim' : '' },
    { id: '2', label: '2 Adet GP POINTER', qty: 2, total: pc.doubleTotal, old: o2 > pc.doubleTotal ? o2 : 0, badge: pct(pc.doubleTotal, o2) ? '%' + pct(pc.doubleTotal, o2) + ' indirim' : '' }];
  c.images = (ov.images || base.images).map((x) => (typeof x === 'string' ? { id: 'static:' + x, visible: true } : x));
  c.blocks = c.blocks || [];
  return c;
}
export function authed(request, env) {
  const p = env.ADMIN_PASSWORD || '', h = request.headers.get('x-admin-pass') || '';
  if (p.length < 8 || h.length !== p.length) return false;
  let d = 0; for (let i = 0; i < p.length; i++) d |= p.charCodeAt(i) ^ h.charCodeAt(i);
  return d === 0;
}
export async function sheet(env, payload) {
  const r = await fetch(env.GOOGLE_APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ secret: env.GOOGLE_API_SECRET, ...payload }) });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || 'Sheets hatası');
  return d;
}
