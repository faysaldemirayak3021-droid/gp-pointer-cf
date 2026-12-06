const CH = 3 * 1024 * 1024; // admin-upload.js ile aynı olmalı
export async function onRequest({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[a-f0-9]{12}$/.test(id)) return new Response('bad id', { status: 400 });
  const r = await env.GP_KV.getWithMetadata('img/' + id, 'arrayBuffer');
  if (!r || r.value === null) return new Response('yok', { status: 404 });
  const meta = r.metadata || {}, chunked = !!meta.chunks, len = chunked ? Number(meta.size) : r.value.byteLength;
  const h = { 'Content-Type': meta.type || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes' };
  const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get('range') || '');
  let s = 0, e = len - 1;
  if (m) { if (m[1] === '' && m[2] !== '') s = Math.max(0, len - Number(m[2])); else { s = m[1] ? Number(m[1]) : 0; e = m[2] ? Math.min(Number(m[2]), len - 1) : len - 1; } }
  if (chunked) e = Math.min(e, s + CH - 1); // tek seferde en fazla 3 MB
  if (s > e || s >= len) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + len } });
  let body;
  if (chunked) {
    const a = Math.floor(s / CH), b = Math.floor(e / CH), parts = [];
    for (let i = a; i <= b; i++) { const c = await env.GP_KV.get('img/' + id + '_' + i, 'arrayBuffer'); if (!c) return new Response('parça yok', { status: 404 }); parts.push(new Uint8Array(c)); }
    const all = new Uint8Array(parts.reduce((x, p) => x + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    body = all.subarray(s - a * CH, s - a * CH + (e - s + 1));
  } else body = new Uint8Array(r.value).subarray(s, e + 1);
  const partial = m || (chunked && e < len - 1);
  return new Response(body, { status: partial ? 206 : 200, headers: partial ? { ...h, 'Content-Range': `bytes ${s}-${e}/${len}`, 'Content-Length': String(body.length) } : h });
}
