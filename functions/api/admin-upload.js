import { authed, json } from '../../lib/shared.js';
const CH = 3 * 1024 * 1024, MAXCH = 17; // parça başına 3 MB, en fazla 17 parça (~51 MB)
const ascii = (b, a, z) => String.fromCharCode(...b.slice(a, z));
const kind = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : ascii(b, 0, 4) === 'GIF8' ? 'image/gif' : ascii(b, 4, 8) === 'ftyp' ? 'video/mp4' : null);
const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join('');
export async function onRequest({ request, env }) {
  if (request.method !== 'POST' || !authed(request, env)) return json(401, { error: 'Yetkisiz' });
  let meta = {}; try { meta = JSON.parse(request.headers.get('x-meta') || '{}'); } catch {}
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length > 4.2e6) return json(400, { error: 'Dosya çok büyük (en fazla 4 MB). Daha kısa veya sıkıştırılmış bir dosya deneyin.' });
  const vid = meta.vid;
  if (vid) { // parça parça video yükleme (2-3 dk video için)
    const id = String(vid.id || ''), n = Number(vid.n), total = Number(vid.total);
    if (!/^[a-f0-9]{12}$/.test(id) || !Number.isInteger(n) || !Number.isInteger(total) || total < 1 || total > MAXCH || n < 0 || n >= total) return json(400, { error: 'Geçersiz video parçası' });
    if (n < total - 1 ? buf.length !== CH : (buf.length < 1 || buf.length > CH)) return json(400, { error: 'Geçersiz parça boyutu' });
    if (n === 0 && kind(buf) !== 'video/mp4') return json(400, { error: 'Yalnızca MP4 video yüklenebilir' });
    await env.GP_KV.put('img/' + id + '_' + n, buf);
    if (n < total - 1) return json(200, { ok: true });
    await env.GP_KV.put('img/' + id, 'v', { metadata: { type: 'video/mp4', chunks: total, size: (total - 1) * CH + buf.length } });
    return json(200, { ok: true, id, type: 'video/mp4' });
  }
  const type = buf.length > 100 ? kind(buf) : null;
  if (!type || (meta.purpose !== 'block' && !type.startsWith('image/'))) return json(400, { error: 'Desteklenmeyen dosya türü' });
  const id = hex();
  await env.GP_KV.put('img/' + id, buf, { metadata: { type } });
  return json(200, { ok: true, id, type });
}
