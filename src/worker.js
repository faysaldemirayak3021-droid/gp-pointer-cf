const CH = 3 * 1024 * 1024; // video parça boyutu (admin.js ile aynı)
const MAXCH = 17;
const J = (code, obj, h = {}) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json', ...h } });
const t = (v, n) => String(v == null ? '' : v).slice(0, n);
let BASE;
async function base(env, url) {
  if (!BASE) BASE = await (await env.ASSETS.fetch(new Request(new URL('/products-config.json', url)))).json();
  return BASE;
}
async function loadCfg(env, url) {
  const b = await base(env, url);
  let ov = {};
  try { ov = (await env.GP_KV.get('content', 'json')) || {}; } catch (e) {}
  const c = { ...b, ...ov, seller: { ...b.seller, ...ov.seller }, legal: { ...b.legal, ...ov.legal } };
  c.pricing = { ...b.pricing, ...(ov.pricing || {}) };
  const pc = c.pricing, pct = (tt, o) => (o > tt ? Math.round((1 - tt / o) * 100) : 0), o2 = pc.list * 2;
  c.packages = [{ id: '1', label: '1 Adet GP POINTER', qty: 1, total: pc.single, old: pc.list > pc.single ? pc.list : 0, badge: pct(pc.single, pc.list) ? '%' + pct(pc.single, pc.list) + ' indirim' : '' },
    { id: '2', label: '2 Adet GP POINTER', qty: 2, total: pc.doubleTotal, old: o2 > pc.doubleTotal ? o2 : 0, badge: pct(pc.doubleTotal, o2) ? '%' + pct(pc.doubleTotal, o2) + ' indirim' : '' }];
  c.images = (ov.images || b.images).map((x) => (typeof x === 'string' ? { id: 'static:' + x, visible: true } : x));
  c.blocks = c.blocks || [];
  return c;
}
function authed(req, env) {
  const p = env.ADMIN_PASSWORD || '', h = req.headers.get('x-admin-pass') || '';
  if (p.length < 8 || h.length !== p.length) return false;
  const e = new TextEncoder(), a = e.encode(h), b = e.encode(p);
  return crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(a, b) : h === p;
}
async function sheet(env, payload) {
  const r = await fetch(env.GOOGLE_APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ secret: env.GOOGLE_API_SECRET, ...payload }) });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || 'Sheets hatası');
  return d;
}
const normPhone = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = '0' + d.slice(2); if (d.length === 10 && d[0] === '5') d = '0' + d; return d; };

async function getContent(env, url) {
  const c = await loadCfg(env, url);
  const images = c.images.filter((i) => i.visible).map((i) => (i.id.startsWith('static:') ? i.id.slice(7) : '/api/image?id=' + i.id));
  return J(200, { ...c, images, blocks: c.blocks.filter((b) => b.visible).map((b) => ({ kind: b.kind, text: b.text, src: '/api/image?id=' + b.id })) }, { 'Cache-Control': 'public, max-age=20' });
}

async function adminSave(req, env, url) {
  if (!authed(req, env)) return J(401, { error: 'Yetkisiz' });
  if (req.method === 'GET') return J(200, await loadCfg(env, url));
  if (req.method !== 'POST') return J(405, { error: 'Yöntem yok' });
  let d; try { d = await req.json(); } catch { return J(400, { error: 'Geçersiz veri' }); }
  const cur = await loadCfg(env, url), out = {};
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
  return J(200, { ok: true });
}

const kind = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : String.fromCharCode(b[0], b[1], b[2], b[3]) === 'GIF8' ? 'image/gif' : String.fromCharCode(b[4], b[5], b[6], b[7]) === 'ftyp' ? 'video/mp4' : null);
async function adminUpload(req, env, url) {
  if (req.method !== 'POST' || !authed(req, env)) return J(401, { error: 'Yetkisiz' });
  const q = url.searchParams, buf = await req.arrayBuffer(), u = new Uint8Array(buf);
  if (buf.byteLength > 4.2e6) return J(400, { error: 'Dosya çok büyük (en fazla 4 MB). Daha kısa veya sıkıştırılmış bir dosya deneyin.' });
  const vid = q.get('id');
  if (vid) { // parça parça video
    const n = Number(q.get('n')), total = Number(q.get('total'));
    if (!/^[a-f0-9]{12}$/.test(vid) || !Number.isInteger(n) || !Number.isInteger(total) || total < 1 || total > MAXCH || n < 0 || n >= total) return J(400, { error: 'Geçersiz video parçası' });
    if (n < total - 1 ? buf.byteLength !== CH : (buf.byteLength < 1 || buf.byteLength > CH)) return J(400, { error: 'Geçersiz parça boyutu' });
    if (n === 0 && kind(u) !== 'video/mp4') return J(400, { error: 'Yalnızca MP4 video yüklenebilir' });
    await env.GP_KV.put('img/' + vid + '_' + n, buf);
    if (n < total - 1) return J(200, { ok: true });
    await env.GP_KV.put('img/' + vid, 'v', { metadata: { type: 'video/mp4', chunks: total, size: (total - 1) * CH + buf.byteLength } });
    return J(200, { ok: true, id: vid, type: 'video/mp4' });
  }
  const type = buf.byteLength > 100 ? kind(u) : null;
  if (!type || (q.get('purpose') !== 'block' && !type.startsWith('image/'))) return J(400, { error: 'Desteklenmeyen dosya türü' });
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join('');
  await env.GP_KV.put('img/' + id, buf, { metadata: { type } });
  return J(200, { ok: true, id, type });
}

async function image(req, env, url) {
  const id = url.searchParams.get('id') || '';
  if (!/^[a-f0-9]{12}$/.test(id)) return new Response('bad id', { status: 400 });
  const r = await env.GP_KV.getWithMetadata('img/' + id, 'arrayBuffer');
  if (!r.value) return new Response('yok', { status: 404 });
  const meta = r.metadata || {}, chunked = !!meta.chunks, len = chunked ? Number(meta.size) : r.value.byteLength;
  const h = { 'Content-Type': meta.type || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes' };
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  let s = 0, e = len - 1;
  if (m) { if (m[1] === '' && m[2] !== '') s = Math.max(0, len - Number(m[2])); else { s = m[1] ? Number(m[1]) : 0; e = m[2] ? Math.min(Number(m[2]), len - 1) : len - 1; } }
  if (chunked) e = Math.min(e, s + 2 * CH - 1);
  if (s > e || s >= len) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + len } });
  let body;
  if (chunked) {
    const a = Math.floor(s / CH), b = Math.floor(e / CH), parts = [];
    for (let i = a; i <= b; i++) { const c = await env.GP_KV.get('img/' + id + '_' + i, 'arrayBuffer'); if (!c) return new Response('parça yok', { status: 404 }); parts.push(new Uint8Array(c)); }
    const all = new Uint8Array(parts.reduce((x, p) => x + p.length, 0)); let o = 0; parts.forEach((p) => { all.set(p, o); o += p.length; });
    body = all.slice(s - a * CH, s - a * CH + (e - s + 1));
  } else body = new Uint8Array(r.value).slice(s, e + 1);
  const partial = m || (chunked && e < len - 1);
  return new Response(body, { status: partial ? 206 : 200, headers: partial ? { ...h, 'Content-Range': `bytes ${s}-${e}/${len}` } : h });
}

async function createOrder(req, env, url) {
  if (req.method !== 'POST') return J(405, { error: 'Yöntem desteklenmiyor' });
  const cfg = await loadCfg(env, url);
  let b; try { b = await req.json(); } catch { return J(400, { error: 'Geçersiz istek' }); }
  if (b.website) return J(200, { ok: true, orderNo: 'X', duplicate: true });
  const s = (v) => String(v || '').trim();
  const f = { name: s(b.name), phone: normPhone(b.phone), city: s(b.city), district: s(b.district), address: s(b.address) };
  if (!/^\S{2,}(\s+\S{2,})+$/.test(f.name)) return J(400, { error: 'Ad ve soyadınızı girin.' });
  if (!/^05\d{9}$/.test(f.phone)) return J(400, { error: 'Geçerli bir telefon numarası girin (05xx xxx xx xx).' });
  if (!f.city || f.district.length < 2 || f.address.length < 10) return J(400, { error: 'İl, ilçe ve açık adres bilgilerini eksiksiz girin.' });
  const pkg = cfg.packages.find((p) => p.id === s(b.packageId));
  if (!pkg) return J(400, { error: 'Geçersiz paket.' });
  const rid = /^[a-z0-9]{10,20}$/i.test(s(b.reqId)) ? s(b.reqId).toUpperCase() : Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 99);
  const orderNo = 'GP' + rid, now = new Date(), tr = (o) => now.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', ...o }), u = b.utm || {};
  try {
    const r = await sheet(env, { action: 'create', order: { orderNo, date: tr({ dateStyle: 'short' }), time: tr({ timeStyle: 'short' }), ...f, email: '', pkg: pkg.label, qty: pkg.qty,
      unitPrice: Math.round(pkg.total / pkg.qty), total: pkg.total, shipping: 0, payMethod: 'Kapıda Ödeme', payStatus: 'Kapıda Ödeme', status: 'Teyit Bekliyor',
      source: s(u.source) || 'direct', utmSource: s(u.source), utmCampaign: s(u.campaign), utmContent: s(u.content), utmMedium: s(u.medium), note: '' } });
    if (r.duplicate && !r.same) return J(409, { error: 'Bu sipariş az önce alındı. Ekibimiz sizi arayacak.' });
    return J(200, {
      ok: true,
      orderNo,
      duplicate: !!r.duplicate
    });
  } catch (e) { console.error(e); const why = String((e && e.message) || e).replace(/https?:\S+/g, '[adres]').slice(0, 80); return J(500, { error: 'Siparişiniz kaydedilemedi. Lütfen tekrar deneyin. (Teknik not: ' + why + ')' }); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      switch (url.pathname) {
        case '/api/get-content': return await getContent(env, url);
        case '/api/create-order': return await createOrder(req, env, url);
        case '/api/admin-save': return await adminSave(req, env, url);
        case '/api/admin-upload': return await adminUpload(req, env, url);
        case '/api/image': return await image(req, env, url);
      }
    } catch (e) { console.error(e); return J(500, { error: 'Sunucu hatası' }); }
    return env.ASSETS.fetch(req);
  },
};
