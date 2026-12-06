import { loadCfg, json, sheet } from '../../lib/shared.js';
const normPhone = (s) => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = '0' + d.slice(2); if (d.length === 10 && d[0] === '5') d = '0' + d; return d; };
export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json(405, { error: 'Yöntem desteklenmiyor' });
  const cfg = await loadCfg(env);
  let b; try { b = await request.json(); } catch { return json(400, { error: 'Geçersiz istek' }); }
  if (b.website) return json(200, { ok: true, orderNo: 'X' });
  const s = (v) => String(v || '').trim();
  const f = { name: s(b.name), phone: normPhone(b.phone), city: s(b.city), district: s(b.district), address: s(b.address) };
  if (!/^\S{2,}(\s+\S{2,})+$/.test(f.name)) return json(400, { error: 'Ad ve soyadınızı girin.' });
  if (!/^05\d{9}$/.test(f.phone)) return json(400, { error: 'Geçerli bir telefon numarası girin (05xx xxx xx xx).' });
  if (!f.city || f.district.length < 2 || f.address.length < 10) return json(400, { error: 'İl, ilçe ve açık adres bilgilerini eksiksiz girin.' });
  const pkg = cfg.packages.find((p) => p.id === s(b.packageId));
  if (!pkg) return json(400, { error: 'Geçersiz paket.' });
  const rid = /^[a-z0-9]{10,20}$/i.test(s(b.reqId)) ? s(b.reqId).toUpperCase() : Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 99);
  const orderNo = 'GP' + rid, now = new Date(), tr = (o) => now.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', ...o }), u = b.utm || {};
  try {
    const r = await sheet(env, { action: 'create', order: { orderNo, date: tr({ dateStyle: 'short' }), time: tr({ timeStyle: 'short' }), ...f, email: '', pkg: pkg.label, qty: pkg.qty,
      unitPrice: Math.round(pkg.total / pkg.qty), total: pkg.total, shipping: 0, payMethod: 'Kapıda Ödeme', payStatus: 'Kapıda Ödeme', status: 'Teyit Bekliyor',
      source: s(u.source) || 'direct', utmSource: s(u.source), utmCampaign: s(u.campaign), utmContent: s(u.content), utmMedium: s(u.medium), note: '' } });
    if (r.duplicate && !r.same) return json(409, { error: 'Bu sipariş az önce alındı. Ekibimiz sizi arayacak.' });
    return json(200, { ok: true, orderNo });
  } catch (e) { console.error(e); return json(500, { error: 'Siparişiniz kaydedilemedi. Lütfen tekrar deneyin.' }); }
}
