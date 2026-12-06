import { loadCfg, json } from '../../lib/shared.js';
export async function onRequest({ env }) {
  const c = await loadCfg(env);
  const images = c.images.filter((i) => i.visible).map((i) => (i.id.startsWith('static:') ? i.id.slice(7) : '/api/image?id=' + i.id));
  return json(200, { ...c, images, blocks: c.blocks.filter((b) => b.visible).map((b) => ({ kind: b.kind, text: b.text, src: '/api/image?id=' + b.id })) }, { 'Cache-Control': 'public, max-age=20' });
}
