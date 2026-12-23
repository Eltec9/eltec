const themeButton = document.getElementById('themeToggle');
function applyTheme(dark, save = false) {
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.bsTheme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.setAttribute('aria-label', dark ? 'Activar modo claro' : 'Activar modo oscuro');
  themeButton.title = dark ? 'Modo claro' : 'Modo oscuro';
  themeButton.querySelector('span').textContent = dark ? 'Claro' : 'Oscuro';
  if (save) { try { localStorage.setItem('eltec-theme', dark ? 'dark' : 'light'); } catch (_) {} }
}
applyTheme(document.documentElement.dataset.theme === 'dark');
themeButton.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme !== 'dark', true));

const shareDialog = document.getElementById('shareDialog');
const shareUrl = document.getElementById('shareUrl');
const shareStatus = document.getElementById('shareStatus');
document.getElementById('closeShare').addEventListener('click', () => shareDialog.close());
document.getElementById('copyShare').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    shareStatus.textContent = 'Enlace copiado.';
  } catch (_) {
    shareUrl.focus();
    shareUrl.select();
    shareStatus.textContent = 'Seleccioná y copiá el enlace.';
  }
});
function productUrl(id) {
  const url = new URL(location.protocol === 'file:' ? 'https://eltec-one.vercel.app/' : location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('producto', id);
  return url.href;
}
const products = new Map();
document.querySelectorAll('.product-card .add[data-product-id]').forEach(add => {
  const id = add.dataset.productId;
  const card = add.closest('.product-card');
  const name = card.querySelector('h6').textContent.trim();
  products.set(id, { card, name, add });
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'product-share';
  button.title = 'Compartir ' + name;
  button.setAttribute('aria-label', 'Compartir ' + name);
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8 11 8-5m-8 7 8 5"/></svg>';
  card.append(button);
  button.addEventListener('click', () => {
    const url = productUrl(id);
    document.getElementById('shareProductName').textContent = name;
    shareUrl.value = url;
    document.getElementById('whatsappShare').href = 'https://wa.me/?text=' + encodeURIComponent(name + ' en Eltec: ' + url);
    shareStatus.textContent = '';
    shareDialog.showModal();
  });
});
const linkedId = new URLSearchParams(location.search).get('producto');
if (linkedId && products.has(linkedId)) {
  if (typeof window.showAllMemberProducts === 'function') window.showAllMemberProducts();
  const search = document.getElementById('search');
  if (search) search.value = '';
  window.eltecShowPilaVariant?.(linkedId);
  window.eltecShowMarkerVariant?.(linkedId);
  window.eltecShowCatalogVariant?.(linkedId);
  const { card } = products.get(linkedId);
  requestAnimationFrame(() => card.scrollIntoView({ block:'center' }));
}

const bell = document.getElementById('notificationsButton');
const count = document.getElementById('notificationCount');
const tabCount = document.getElementById('noticeTabCount');
const list = document.getElementById('noticeList');
const noticeStatus = document.getElementById('noticeStatus');
const markAll = document.getElementById('markAllNotices');
bell.addEventListener('click', () => {
  const account = document.getElementById('accountButton');
  if (account.hidden) return;
  account.click();
  document.getElementById('tab-notices').click();
});

async function startNotices() {
  const { auth, db } = window.eltecFirebase;
  const [{ onAuthStateChanged }, { doc, collection, query, where, orderBy, limit, onSnapshot, setDoc, arrayUnion }] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
  ]);
  let uid = null, stops = [], read = new Set(), sources = new Map(), current = [];
  function render() {
    current = uid ? [
      { key:'club-benefit-v1', title:'Tu beneficio Club Eltec', detail:'Tenés 5% de descuento con tu cuenta.', time:0 },
      ...[...sources.values()].flat()
    ].sort((a,b) => b.time - a.time) : [];
    const unread = current.filter(n => !read.has(n.key)).length;
    for (const el of [count, tabCount]) { el.textContent = String(Math.min(unread, 99)); el.hidden = !unread; }
    bell.setAttribute('aria-label', 'Abrir notificaciones' + (unread ? ', ' + unread + ' sin leer' : ''));
    markAll.disabled = !unread;
    list.replaceChildren();
    for (const n of current) {
      const li = document.createElement('li');
      if (!read.has(n.key)) li.className = 'unread';
      const button = document.createElement('button');
      button.type = 'button';
      const title = document.createElement('strong');
      title.textContent = n.title;
      const detail = document.createElement('small');
      detail.textContent = n.detail + (read.has(n.key) ? ' · Leído' : ' · Sin leer');
      button.append(title, detail);
      button.addEventListener('click', () => markRead([n.key]));
      li.append(button);
      list.append(li);
    }
  }
  async function markRead(keys) {
    if (!uid) return;
    const owner = uid, fresh = keys.filter(key => !read.has(key));
    if (!fresh.length) return;
    fresh.forEach(key => read.add(key));
    render();
    try {
      await setDoc(doc(db, 'users', owner), { notificationReadKeys:arrayUnion(...fresh) }, { merge:true });
      if (uid === owner) noticeStatus.textContent = '';
    } catch (error) {
      console.error(error);
      if (uid !== owner) return;
      fresh.forEach(key => read.delete(key));
      noticeStatus.textContent = 'No se pudo guardar el estado de lectura.';
      render();
    }
  }
  markAll.addEventListener('click', () => markRead(current.map(n => n.key)));
  const timestamp = value => typeof value?.toMillis === 'function' ? value.toMillis() : 0;
  onAuthStateChanged(auth, user => {
    stops.forEach(stop => stop());
    stops = [];
    uid = user?.uid || null;
    read = new Set();
    sources = new Map();
    noticeStatus.textContent = '';
    render();
    if (!uid) return;
    const owner = uid;
    const failure = error => {
      if (uid !== owner) return;
      console.error(error);
      noticeStatus.textContent = 'Algunos avisos no pudieron cargarse.';
    };
    stops.push(onSnapshot(doc(db, 'users', owner), snap => {
      if (uid !== owner) return;
      const keys = snap.data()?.notificationReadKeys;
      read = new Set(Array.isArray(keys) ? keys.filter(k => typeof k === 'string') : []);
      render();
    }, failure));
    stops.push(onSnapshot(query(collection(db, 'users', owner, 'orders'), orderBy('createdAt', 'desc'), limit(30)), snap => {
      if (uid !== owner) return;
      const orders = [];
      snap.forEach(item => {
        const data = item.data();
        const raw = typeof data.status === 'string' ? data.status : 'pendiente';
        const label = ({ pendiente:'Pendiente', confirmado:'Confirmado', entregado:'Entregado', cancelado:'Cancelado' })[raw.toLowerCase()] || raw;
        orders.push({ key:'order:' + item.id + ':' + raw, title:'Pedido · ' + label, detail:'Pedido ' + item.id.slice(0, 8), time:timestamp(data.updatedAt) || timestamp(data.createdAt) });
      });
      sources.set('orders', orders);
      render();
    }, failure));
    stops.push(onSnapshot(query(collection(db, 'storeNews'), where('active', '==', true), limit(20)), snap => {
      if (uid !== owner) return;
      const news = [];
      snap.forEach(item => {
        const data = item.data();
        if (typeof data.title !== 'string' || typeof data.body !== 'string') return;
        news.push({ key:'news:' + item.id + ':' + timestamp(data.updatedAt), title:data.title.slice(0,100), detail:data.body.slice(0,500), time:timestamp(data.updatedAt) });
      });
      sources.set('news', news);
      render();
    }, failure));
    stops.push(onSnapshot(collection(db, 'memberOffers'), snap => {
      if (uid !== owner) return;
      const active = [];
      snap.forEach(item => {
        const data = item.data();
        if (data.active === true && products.has(item.id) && Number.isFinite(data.memberPrice) && data.memberPrice > 0 && data.memberPrice < Number(products.get(item.id).add.dataset.price)) {
          active.push({ key:item.id + ':' + data.memberPrice, name:products.get(item.id).name, time:timestamp(data.updatedAt) });
        }
      });
      sources.set('offers', active.length ? [{ key:'offers:' + active.map(a => a.key).sort().join(','), title:'Ofertas exclusivas', detail:active.length + (active.length === 1 ? ' producto disponible.' : ' productos disponibles.'), time:Math.max(...active.map(a => a.time)) }] : []);
      render();
    }, failure));
    stops.push(onSnapshot(collection(db, 'memberCoupons', owner, 'codes'), snap => {
      if (uid !== owner) return;
      const coupons = [];
      snap.forEach(item => {
        const c = item.data();
        if (c.active === true && !c.usedAt && typeof c.code === 'string' && Number.isInteger(c.percent) && c.percent > 0 && c.percent <= 100 && (!c.expiresAt || timestamp(c.expiresAt) > Date.now())) {
          coupons.push({ key:'coupon:' + item.id, title:'Cupón personal', detail:c.code + ' · ' + c.percent + '%', time:timestamp(c.createdAt) });
        }
      });
      sources.set('coupons', coupons);
      render();
    }, failure));
  });
}
if (window.eltecFirebase) startNotices().catch(console.error);
else window.addEventListener('eltec-ready', () => startNotices().catch(console.error), { once:true });
