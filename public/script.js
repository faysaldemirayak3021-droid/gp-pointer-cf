let C, pkg, utm = {}, reqId, checkoutTracked = false;
const $ = (id) => document.getElementById(id), tl = (n) => Number(n).toLocaleString('tr-TR') + ' TL';
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
const q = new URLSearchParams(location.search); reqId = rand();
['source', 'campaign', 'content', 'medium'].forEach((k) => (utm[k] = q.get('utm_' + k) || ''));
const fire = (ev, eventID) => {
  if (!window.fbq) return;
  if (eventID) {
    fbq('track', ev, {}, { eventID });
  } else {
    fbq('track', ev);
  }
};
function loadPixel() {
  if (!C.metaPixelId || window.fbq) return;
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', C.metaPixelId); fbq('track', 'PageView'); fbq('track', 'ViewContent');
}
function consent(v) { localStorage.setItem('gp-consent', v); $('ck').hidden = true; if (v === 'yes') loadPixel(); }
function open_(k) {
  if (k === 'cerez-tercih') { $('ck').hidden = false; return; }
  const [t, b] = C.legal[k], s = C.seller;
  $('dt').textContent = t; $('db').textContent = b.replace(/\{(\w+)\}/g, (_, x) => s[x] || ''); $('dn').textContent = C.legalNote; $('dlg').showModal();
}
function sum() {
  pkg = C.packages.find((p) => p.id === document.querySelector('[name=pk]:checked').value);
  $('bigp').innerHTML = (pkg.old ? `<s>${tl(pkg.old)}</s> ` : '') + tl(pkg.total);
}
const toForm = () => { $('f').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => $('name').focus({ preventScroll: true }), 500); };
const FIELDS = ['name', 'phone', 'city', 'district', 'address'];
const IL = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kırıkkale,Kırklareli,Kırşehir,Kilis,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',');
const normPhone = (s) => { let d = s.replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = '0' + d.slice(2); if (d.length === 10 && d[0] === '5') d = '0' + d; return d; };
function chk(id) {
  const x = $(id).value.trim(); let m = '';
  if (id === 'name' && !/^\S{2,}(\s+\S{2,})+$/.test(x)) m = 'Adınızı ve soyadınızı girin.';
  if (id === 'phone' && !/^05\d{9}$/.test(normPhone(x))) m = 'Geçerli telefon girin: 05xx xxx xx xx';
  if (id === 'city' && !x) m = 'İl seçin.';
  if (id === 'district' && x.length < 2) m = 'İlçe girin.';
  if (id === 'address' && x.length < 10) m = 'Mahalle, sokak ve numarayı içeren açık adres girin.';
  $(id).nextElementSibling.textContent = m; $(id).parentElement.style.borderColor = m ? '#ff4d4d' : '';
  return m;
}
function setupForm() {
  $('city').innerHTML = '<option value="">İl seçin</option>' + IL.map((i) => `<option>${i}</option>`).join('');
  FIELDS.forEach((id) => { $(id).insertAdjacentHTML('afterend', '<small class="err"></small>'); $(id).addEventListener('blur', () => chk(id)); });
  $('city').addEventListener('change', () => chk('city'));
  $('phone').addEventListener('input', () => { $('phone').value = $('phone').value.replace(/[^\d+\s]/g, '').slice(0, 14); });

  $('f').addEventListener('focusin', () => {
    if (!checkoutTracked && window.fbq) {
      fire('InitiateCheckout');
      checkoutTracked = true;
    }
  });
}
async function init() {
  try { C = await (await fetch('/api/get-content')).json(); } catch (e) { C = await (await fetch('products-config.json')).json(); }
  if (!C.packages) { const p = C.pricing, pc = (a, o) => (o > a ? Math.round((1 - a / o) * 100) : 0), o2 = p.list * 2; C.packages = [{ id: '1', label: '1 Adet GP POINTER', qty: 1, total: p.single, old: p.list > p.single ? p.list : 0, badge: pc(p.single, p.list) ? '%' + pc(p.single, p.list) + ' indirim' : '' }, { id: '2', label: '2 Adet GP POINTER', qty: 2, total: p.doubleTotal, old: o2 > p.doubleTotal ? o2 : 0, badge: pc(p.doubleTotal, o2) ? '%' + pc(p.doubleTotal, o2) + ' indirim' : '' }]; }
  C.images = (C.images || []).map((x) => (typeof x === 'string' ? x : x.id.startsWith('static:') ? x.id.slice(7) : '/api/image?id=' + x.id));
  document.title = C.siteName + ' - ' + C.productName;
  $('brand').textContent = C.siteName; $('ship').textContent = C.freeShippingText; $('free').textContent = '✓ ' + C.freeShippingText; $('pn').textContent = C.productName; $('title').textContent = C.productName; $('desc').textContent = C.shortDesc; $('info').textContent = C.infoText || ''; if (C.showText === false) ['title', 'desc', 'box'].forEach((i) => ($(i).style.display = 'none'));
  C.images.forEach((src) => { const i = new Image(); i.src = src; i.loading = 'lazy'; i.alt = C.productName; i.onerror = () => i.remove(); i.onclick = toForm; $('gallery').append(i); });
  (C.blocks || []).forEach((b) => {
    const d = document.createElement('div'); d.className = 'blk';
    d.innerHTML = (b.kind === 'video' ? `<video src="${b.src}" autoplay muted loop playsinline controls preload="metadata"></video>` : `<img src="${b.src}" alt="" loading="lazy">`) + '<p></p>';
    d.querySelector('p').textContent = b.text; d.firstChild.onerror = () => d.remove(); if (b.kind !== 'video') d.firstChild.onclick = toForm; $('blocks').append(d);
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => $('bar').classList.toggle('off', e.isIntersecting)).observe($('f'));
  $('box').innerHTML = C.boxContents.map((x) => `<li>${x}</li>`).join('');
  $('pkgs').innerHTML = C.packages.map((p, n) => `<label class="pk"><span class="pl"><input type="radio" name="pk" value="${p.id}" ${n ? '' : 'checked'}> <b>${p.label}</b>${p.badge ? ` <em>${p.badge}</em>` : ''}</span><span class="pr">${p.old ? `<s>${tl(p.old)}</s> ` : ''}<b>${tl(p.total)}</b></span></label>`).join('');
  document.querySelectorAll('[name=pk]').forEach((r) => r.addEventListener('change', sum)); sum();
  const L = [['kvkk', 'KVKK Aydınlatma Metni'], ['cerez', 'Çerez Politikası'], ['iletisim', 'İletişim Bilgileri'], ['onbilgi', 'Ön Bilgilendirme Formu'], ['mesafeli', 'Mesafeli Satış Sözleşmesi'], ['cerez-tercih', 'Çerez Tercihleri']];
  $('links').innerHTML = L.map(([k, t]) => `<a data-k="${k}">${t}</a>`).join(' ');
  $('links').onclick = (e) => e.target.dataset.k && open_(e.target.dataset.k);
  $('ckY').onclick = () => consent('yes'); $('ckN').onclick = () => consent('no');
  const c = localStorage.getItem('gp-consent'); if (c === 'yes') loadPixel(); else if (!c) $('ck').hidden = false;
  setupForm();
}
function msg(t, bad) { $('msg').textContent = t; $('msg').className = bad ? 'err' : 'ok'; }
$('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('btn').disabled) return;
  const v = (id) => $(id).value.trim(), bad = FIELDS.map(chk).filter(Boolean);
  if (bad.length) return msg(bad[0], 1);
  $('btn').disabled = true; msg('Siparişiniz kaydediliyor...');
  try {
    const r = await fetch('/api/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: v('name'), phone: normPhone(v('phone')), city: v('city'), district: v('district'), address: v('address'), packageId: pkg.id, website: v('website'), reqId, utm }) });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error(d.error || 'Sipariş kaydedilemedi. Lütfen tekrar deneyin.');

    const k = 'gp-purchase-' + d.orderNo;
    if (window.fbq && !d.duplicate && !sessionStorage.getItem(k)) {
      fire('Purchase', d.orderNo);
      sessionStorage.setItem(k, '1');
    }

    $('ono').textContent = 'Sipariş No: ' + d.orderNo; $('f').hidden = true; $('bar').hidden = true; $('title').hidden = $('desc').hidden = true; $('done').hidden = false; $('done').scrollIntoView({ behavior: 'smooth' });
    reqId = rand();
  } catch (err) { msg(err.message === 'Failed to fetch' ? 'Bağlantı hatası. Lütfen tekrar deneyin.' : err.message, 1); $('btn').disabled = false; }
});
init();
