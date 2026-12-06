let P = sessionStorage.getItem('ap') || '', D; const MAX = 6, OPEN = new Set(), CH = 3 * 1024 * 1024;
const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const api = (f, o = {}) => fetch('/api/' + f, { ...o, headers: { 'Content-Type': 'application/json', 'x-admin-pass': P } });
const upl = (blob, q) => fetch('/api/admin-upload?' + q, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-admin-pass': P }, body: blob }).then((r) => r.json());
async function login() {
  P = $('pw').value || P; const r = await api('admin-save');
  if (!r.ok) return ($('lm').textContent = 'Şifre hatalı ya da ADMIN_PASSWORD tanımlı değil.');
  sessionStorage.setItem('ap', P); D = await r.json(); D.blocks = D.blocks || []; $('login').hidden = true; $('app').hidden = false; render();
}
const F = (l, p, v, ta, n) => `<label>${l}${ta ? `<textarea data-p="${p}" rows="${ta}">${esc(v)}</textarea>` : `<input data-p="${p}" ${n ? 'data-n=1' : ''} value="${esc(v)}">`}</label>`;
const src = (i) => (i.id.startsWith('static:') ? i.id.slice(7) : '/api/image?id=' + i.id);
function render() {
  document.querySelectorAll('details[data-k]').forEach((d) => (d.open ? OPEN.add(d.dataset.k) : OPEN.delete(d.dataset.k)));
  const ST = D.showText !== false; let h = `<h2>Genel</h2><div class="bed ${ST ? '' : 'off'}"><button onclick="togText()">${ST ? '👁' : '🚫'}</button><b>Sitede ürün başlığı, açıklama ve kutu içeriği ${ST ? 'GÖRÜNÜYOR' : 'GİZLİ'} (değiştirmek için göze dokunun, sonra KAYDET)</b></div>` + F('Site adı', 'siteName', D.siteName) + F('Ürün başlığı', 'productName', D.productName) + F('Kısa açıklama', 'shortDesc', D.shortDesc, 3) + F('Kutu içeriği (her satıra bir madde)', 'boxContents', D.boxContents.join('\n'), 4) + F('Kargo yazısı', 'freeShippingText', D.freeShippingText) + F('Meta Pixel ID', 'metaPixelId', D.metaPixelId);
  h += '<h2>Fiyatlar (TL)</h2>' + F('Liste fiyatı (tek ürün, üstü çizili görünür)', 'pricing.list', D.pricing.list, 0, 1) + F('Tek ürün satış fiyatı', 'pricing.single', D.pricing.single, 0, 1) + '<label>2 ürün indirim oranı (%)<input id="pct" type="number" step="0.1"></label>' + F('2 ürün toplam satış fiyatı', 'pricing.doubleTotal', D.pricing.doubleTotal, 0, 1) + '<small>2 ürünün çizili fiyatı liste fiyatının 2 katıdır. Oranı yazarsan toplam fiyat, toplamı yazarsan oran otomatik hesaplanır. Tek ürün indirimi liste ve satış fiyatından otomatik çıkar.</small>' + F('Ödeme kutusundaki yazı', 'infoText', D.infoText, 2);
  h += '<h2>Satıcı bilgileri</h2>' + Object.keys(D.seller).map((k) => F(k, 'seller.' + k, D.seller[k])).join('');
  h += '<h2>Yasal metinler (başlığa dokununca açılır; {name}, {address} gibi alanlar satıcı bilgisinden dolar)</h2>' + Object.keys(D.legal).map((k) => `<details data-k="${k}"${OPEN.has(k) ? ' open' : ''}><summary><b>${esc(D.legal[k][0])}</b> (düzenlemek için dokunun)</summary>` + F('Başlık', `legal.${k}.0`, D.legal[k][0]) + F('Metin', `legal.${k}.1`, D.legal[k][1], 8) + '</details>').join('');
  h += `<h2>Görseller (en fazla ${MAX}; gerçek GP POINTER ürün fotoğraflarınızı yükleyin, kare 1:1)</h2><div class="row">` + D.images.map((i, n) => `<div class="im ${i.visible ? '' : 'off'}"><img src="${src(i)}" alt=""><br><button onclick="act(${n},'v')">${i.visible ? '👁' : '🚫'}</button><button onclick="act(${n},'u')">↑</button><button onclick="act(${n},'d')">↓</button><button onclick="act(${n},'x')">✕</button></div>`).join('') + '</div><br><input type="file" id="up" accept="image/*" multiple onchange="upload(this.files)">';
  h += '<h2>Görsel/Video + yazı blokları (en fazla 4; yan yana gösterilir)</h2><small>Video: MP4 (H.264), 45 sn - 3 dk arası, en fazla 50 MB; yükleme parça parça yapılır, bitene kadar sayfayı kapatmayın. Görsel/GIF en fazla 4 MB. Video istemiyorsanız bu bölümü boş bırakın ya da göz simgesiyle kapatın.</small>' + D.blocks.map((b, n) => `<div class="bed ${b.visible ? '' : 'off'}">${b.kind === 'video' ? `<video src="${bsrc(b)}" muted playsinline controls style="width:130px"></video>` : `<img src="${bsrc(b)}" style="width:130px" alt="">`}<textarea data-p="blocks.${n}.text" rows="5" placeholder="Yan tarafta görünecek yazı">${esc(b.text)}</textarea><div><button onclick="act(${n},'v','blocks')">${b.visible ? '👁' : '🚫'}</button><button onclick="act(${n},'u','blocks')">↑</button><button onclick="act(${n},'d','blocks')">↓</button><button onclick="act(${n},'x','blocks')">✕</button></div></div>`).join('') + '<input type="file" accept="image/*,video/mp4" onchange="bupload(this.files)"><br>';
  $('ed').innerHTML = h; wirePrice();
}
const dur = (f) => new Promise((ok) => { const v = document.createElement('video'), u = URL.createObjectURL(f); v.preload = 'metadata'; v.onloadedmetadata = () => { ok(v.duration); URL.revokeObjectURL(u); }; v.onerror = () => ok(0); setTimeout(() => ok(0), 8000); v.src = u; });
const b64 = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
async function vupload(f) {
  if (f.size > 17 * CH) { alert(f.name + ': video 50 MB sınırını aşıyor. Daha düşük çözünürlük/bitrate ile dışa aktarın.'); return null; }
  const d = await dur(f);
  if (d > 185) { alert(f.name + ': video 3 dakikadan uzun.'); return null; }
  if (d && d < 40) { if (!confirm('Video 45 saniyeden kısa görünüyor. Yine de yüklensin mi?')) return null; }
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, '0')).join(''), total = Math.ceil(f.size / CH);
  for (let n = 0; n < total; n++) {
    $('sm').textContent = 'Video yükleniyor: %' + Math.round((n / total) * 100) + ' (sayfayı kapatmayın)';
    const part = f.slice(n * CH, (n + 1) * CH);
    let r = null;
    for (let t = 0; t < 3 && !(r && r.ok); t++) { try { r = await upl(part, 'id=' + id + '&n=' + n + '&total=' + total); } catch (e) { r = null; } }
    if (!r || !r.ok) { $('sm').textContent = ''; alert('Video yüklenemedi: ' + ((r && r.error) || 'bağlantı hatası')); return null; }
  }
  $('sm').textContent = 'Video yüklendi. Şimdi KAYDET\'e basın.'; return id;
}
const bsrc = (b) => '/api/image?id=' + b.id;
async function bupload(files) {
  grab();
  for (const f of files) {
    if (D.blocks.length >= 4) { alert('En fazla 4 blok eklenebilir.'); break; }
    let data;
    if (f.type.startsWith('image/') && f.type !== 'image/gif') {
      const bm = await createImageBitmap(f), k = Math.min(1, 1080 / bm.width), c = document.createElement('canvas'); c.width = bm.width * k; c.height = bm.height * k;
      c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); data = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    } else if (f.type.startsWith('video/')) {
      const r = await vupload(f); if (r) D.blocks.push({ id: r, kind: 'video', text: '', visible: true }); continue;
    } else {
      if (f.size > 4.2e6) { alert(f.name + ': dosya 4 MB sınırını aşıyor.'); continue; }
      data = f;
    }
    const r = await upl(data, 'purpose=block');
    if (r.ok) D.blocks.push({ id: r.id, kind: r.type.startsWith('video') ? 'video' : 'image', text: '', visible: true }); else alert('Yüklenemedi: ' + (r.error || ''));
  }
  render();
}
function togText() { grab(); D.showText = D.showText === false; render(); }
function wirePrice() {
  const g = (k) => document.querySelector(`[data-p="pricing.${k}"]`), n = (k) => Number(g(k).value) || 0, pct = $('pct');
  const show = () => (pct.value = n('list') ? Math.max(0, Math.round((1 - n('doubleTotal') / (2 * n('list'))) * 1000) / 10) : 0);
  pct.oninput = () => (g('doubleTotal').value = Math.floor(2 * n('list') * (1 - (Number(pct.value) || 0) / 100)));
  g('list').oninput = show; g('doubleTotal').oninput = show; show();
}
function grab() {
  document.querySelectorAll('[data-p]').forEach((el) => {
    const k = el.dataset.p.split('.'); let o = D;
    for (let i = 0; i < k.length - 1; i++) o = o[k[i]];
    const last = k[k.length - 1]; o[last] = last === 'boxContents' ? el.value.split('\n').map((x) => x.trim()).filter(Boolean) : el.dataset.n ? Number(el.value) : el.value;
  });
}
function act(n, a, k = 'images') {
  grab(); const L = D[k];
  if (a === 'v') L[n].visible = !L[n].visible; else if (a === 'x') L.splice(n, 1);
  else { const m = a === 'u' ? n - 1 : n + 1; if (m >= 0 && m < L.length) [L[n], L[m]] = [L[m], L[n]]; }
  render();
}
async function upload(files) {
  grab();
  for (const f of files) {
    if (D.images.length >= MAX) { alert('En fazla ' + MAX + ' görsel eklenebilir.'); break; }
    const bm = await createImageBitmap(f), c = document.createElement('canvas'); c.width = c.height = 1080;
    const s = Math.min(bm.width, bm.height); c.getContext('2d').drawImage(bm, (bm.width - s) / 2, (bm.height - s) / 2, s, s, 0, 0, 1080, 1080);
    const data = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    const r = await upl(data, '');
    if (r.ok) D.images.push({ id: r.id, visible: true }); else alert('Yüklenemedi: ' + (r.error || ''));
  }
  render();
}
async function save() {
  grab(); $('sm').textContent = 'Kaydediliyor...';
  const r = await api('admin-save', { method: 'POST', body: JSON.stringify(D) });
  $('sm').textContent = r.ok ? 'Kaydedildi. Site birkaç saniyede güncellenir.' : 'Kaydedilemedi!';
}
if (P) login();
