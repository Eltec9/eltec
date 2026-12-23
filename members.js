import { doc, collection, onSnapshot, setDoc, arrayUnion, arrayRemove } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

function start() {
  const { auth, db } = window.eltecFirebase;
  const dialog = document.getElementById('accountDialog');
  const accountButton = document.getElementById('accountButton');
  const status = document.getElementById('accountStatus');
  const favoritesList = document.getElementById('accountFavorites');
  const offersList = document.getElementById('accountOffers');
  const couponsList = document.getElementById('accountCoupons');
  const cards = new Map();
  let uid = null, favorites = new Set(), offers = new Map(), stops = [];

  document.querySelectorAll('.product-card .add[data-product-id]').forEach(add => {
    const card = add.closest('.product-card');
    const id = add.dataset.productId;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'member-favorite';
    button.textContent = '♡';
    button.setAttribute('aria-label', 'Guardar favorito');
    button.title = 'Guardar favorito';
    button.setAttribute('aria-pressed', 'false');
    const badge = document.createElement('div');
    badge.className = 'member-price-badge';
    badge.hidden = true;
    add.before(badge, button);
    cards.set(id, { card, add, button, badge, name: card.querySelector('h6').textContent.trim(), price: Number(add.dataset.price) });
    button.addEventListener('click', async () => {
      if (!uid) {
        document.getElementById('googleSignInBtn').click();
        return;
      }
      const owner = uid;
      button.disabled = true;
      try {
        await setDoc(doc(db, 'users', owner), { favoriteIds: favorites.has(id) ? arrayRemove(id) : arrayUnion(id) }, { merge:true });
      } catch (error) {
        console.error(error);
        alert('No se pudo guardar el favorito. Intentá nuevamente.');
      } finally { button.disabled = false; }
    });
  });

  function empty(container, message) {
    container.replaceChildren();
    const p = document.createElement('p');
    p.className = 'member-empty';
    p.textContent = message;
    container.append(p);
  }
  function row(container, label, action, callback) {
    const item = document.createElement('div');
    item.className = 'member-row';
    const text = document.createElement('span');
    text.textContent = label;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action;
    button.addEventListener('click', callback);
    item.append(text, button);
    container.append(item);
  }
  function showProduct(id) {
    const entry = cards.get(id);
    if (!entry) return;
    dialog.close();
    document.getElementById('search').value = '';
    if (typeof window.showAllMemberProducts === 'function') window.showAllMemberProducts();
    window.eltecShowPilaVariant?.(id);
    window.eltecShowMarkerVariant?.(id);
    window.eltecShowCatalogVariant?.(id);
    entry.card.scrollIntoView({ behavior:'auto', block:'center' });
    entry.button.focus({ preventScroll:true });
  }
  function renderFavorites() {
    for (const [id, entry] of cards) {
      const selected = favorites.has(id);
      entry.button.textContent = selected ? '♥' : '♡';
      entry.button.setAttribute('aria-label', selected ? 'Quitar de favoritos' : 'Guardar favorito');
      entry.button.title = selected ? 'Quitar de favoritos' : 'Guardar favorito';
      entry.button.setAttribute('aria-pressed', String(selected));
    }
    favoritesList.replaceChildren();
    for (const id of favorites) {
      const entry = cards.get(id);
      if (entry) row(favoritesList, entry.name, 'Ver producto', () => showProduct(id));
    }
    if (!favoritesList.childElementCount) empty(favoritesList, 'Todavía no guardaste favoritos.');
  }
  function renderOffers() {
    offersList.replaceChildren();
    for (const [id, entry] of cards) {
      const price = offers.get(id);
      entry.badge.hidden = price == null;
      if (price == null) continue;
      entry.badge.textContent = 'Precio Club: $' + price.toLocaleString('es-AR');
      row(offersList, entry.name + ' · $' + price.toLocaleString('es-AR'), 'Ver producto', () => showProduct(id));
    }
    if (!offersList.childElementCount) empty(offersList, 'Por ahora no hay ofertas exclusivas.');
    if (typeof window.update === 'function') window.update();
  }
  window.getMemberPrice = (id, base) => uid && offers.has(id) ? offers.get(id) : base;
  const tabButtons = [...dialog.querySelectorAll('[role="tab"]')];
  const panels = [...dialog.querySelectorAll('[role="tabpanel"]')];
  function selectTab(key, focus = false) {
    const selected = tabButtons.find(button => button.dataset.accountTab === key);
    if (!selected) return;
    tabButtons.forEach(button => {
      const active = button === selected;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => { panel.hidden = panel.id !== 'panel-' + key; });
    dialog.scrollTop = 0;
    if (focus) selected.focus();
  }
  dialog.querySelectorAll('[data-account-tab]').forEach(button => {
    button.addEventListener('click', () => selectTab(button.dataset.accountTab, button.getAttribute('role') !== 'tab'));
  });
  const compactAccount = window.matchMedia('(max-width: 767px)');
  const setTabOrientation = () => dialog.querySelector('[role="tablist"]').setAttribute('aria-orientation', compactAccount.matches ? 'horizontal' : 'vertical');
  setTabOrientation();
  compactAccount.addEventListener('change', setTabOrientation);
  tabButtons.forEach((button, index) => button.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabButtons.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + tabButtons.length - 1) % tabButtons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabButtons.length - 1;
    if (next == null) return;
    event.preventDefault();
    selectTab(tabButtons[next].dataset.accountTab, true);
  }));
  accountButton.addEventListener('click', () => {
    status.textContent = '';
    selectTab('overview');
    dialog.showModal();
  });
  document.getElementById('closeAccount').addEventListener('click', () => dialog.close());

  function watchUser(user) {
    stops.forEach(stop => stop());
    stops = [];
    uid = user?.uid || null;
    favorites = new Set();
    offers = new Map();
    accountButton.hidden = !uid;
    const identity = user ? (user.displayName || user.email || 'Cliente') : '';
    document.getElementById('accountIdentity').textContent = identity;
    document.getElementById('accountInitial').textContent = (Array.from(identity.trim())[0] || 'E').toLocaleUpperCase('es');
    if (dialog.open) dialog.close();
    if (window.setMemberCoupon) window.setMemberCoupon(null);
    renderFavorites();
    renderOffers();
    empty(couponsList, 'No hay cupones disponibles.');
    if (!uid) return;
    const owner = uid;
    const fail = (container, error) => {
      if (uid !== owner) return;
      console.error(error);
      empty(container, 'No se pudo cargar esta sección. Revisá la configuración de Firebase.');
    };
    stops.push(onSnapshot(doc(db, 'users', owner), snap => {
      if (uid !== owner) return;
      const ids = snap.data()?.favoriteIds;
      favorites = new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
      renderFavorites();
    }, error => fail(favoritesList, error)));
    stops.push(onSnapshot(collection(db, 'memberOffers'), snap => {
      if (uid !== owner) return;
      offers = new Map();
      snap.forEach(item => {
        const data = item.data(), entry = cards.get(item.id);
        if (entry && data.active === true && Number.isFinite(data.memberPrice) && data.memberPrice > 0 && data.memberPrice < entry.price) {
          offers.set(item.id, data.memberPrice);
        }
      });
      renderOffers();
    }, error => { offers.clear(); renderOffers(); fail(offersList, error); }));
    stops.push(onSnapshot(collection(db, 'memberCoupons', owner, 'codes'), snap => {
      if (uid !== owner) return;
      couponsList.replaceChildren();
      const now = Date.now();
      snap.forEach(item => {
        const c = item.data();
        if (c.active !== true || c.usedAt || typeof c.code !== 'string' || !Number.isInteger(c.percent) || c.percent < 1 || c.percent > 100 || (c.expiresAt && (typeof c.expiresAt.toMillis !== 'function' || c.expiresAt.toMillis() <= now))) return;
        row(couponsList, c.code + ' · ' + c.percent + '%', 'Usar', () => {
          const applied = window.setMemberCoupon?.({ id:item.id, percent:c.percent, code:c.code });
          status.textContent = applied ? 'Cupón aplicado al carrito.' : 'Ya tenés un descuento igual o mayor.';
          if (applied) { dialog.close(); document.querySelector('.store-discount').scrollIntoView({ block:'center' }); }
        });
      });
      if (!couponsList.childElementCount) empty(couponsList, 'No hay cupones disponibles.');
    }, error => fail(couponsList, error)));
  }
  // The Firebase Auth module owns the session. Its listener also handles restored sessions.
  import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js').then(({ onAuthStateChanged }) => onAuthStateChanged(auth, watchUser));
}

if (window.eltecFirebase) start();
else window.addEventListener('eltec-ready', start, { once:true });
