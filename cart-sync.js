import { doc, getDocFromServer, runTransaction, setDoc, onSnapshot, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

// Rebuild products from the catalog instead of trusting prices or HTML from the account.
function makeCartCatalog(root) {
  const catalog = new Map();
  root.querySelectorAll('.product-card .add[data-product-id]').forEach(button => {
    const id = button.dataset.productId;
    const price = Number(button.dataset.price);
    const card = button.closest('.product-card');
    const chips = Array.from(card.querySelectorAll('.color-chip'));
    const variants = chips.length
      ? chips.map(chip => ({
          variant: chip.dataset.colorName,
          name: (button.dataset.baseName || button.dataset.name) + ' (' + chip.dataset.colorName + ')',
          img: chip.dataset.img || button.dataset.img
        }))
      : [{ variant:'', name:button.dataset.name, img:button.dataset.img }];
    variants.forEach(v => {
      if (id && v.name && Number.isFinite(price) && price > 0)
        catalog.set(JSON.stringify([id, v.variant]), { ...v, productId:id, price, basePrice:price });
    });
  });
  return catalog;
}

function decodeCart(rows, catalog) {
  if (!Array.isArray(rows)) return [];
  const result = new Map();
  rows.slice(0, 150).forEach(row => {
    if (!row || typeof row !== 'object') return;
    let key = JSON.stringify([String(row.id || row.productId || ''), String(row.variant || '')]);
    let product = catalog.get(key);
    // Older local carts contain the full product name, including its color.
    if (!product && typeof row.name === 'string') {
      const found = Array.from(catalog.entries()).find(([, p]) => p.name === row.name && (!row.productId || p.productId === row.productId));
      if (found) { key = found[0]; product = found[1]; }
    }
    const qty = Number(row.qty);
    if (!product || !Number.isInteger(qty) || qty < 1) return;
    const previous = result.get(key);
    result.set(key, { ...product, qty:Math.min(999, (previous?.qty || 0) + qty) });
  });
  return Array.from(result.values());
}

function encodeCart(items, catalog) {
  return items.flatMap(item => {
    const entry = Array.from(catalog.values()).find(p => p.productId === item.productId && p.name === item.name);
    return entry && Number.isInteger(item.qty) && item.qty > 0
      ? [{ id:entry.productId, variant:entry.variant, qty:Math.min(999, item.qty) }] : [];
  });
}

function mergeCarts(first, second) {
  const merged = new Map();
  [...first, ...second].forEach(item => {
    const key = JSON.stringify([item.productId, item.variant]);
    const previous = merged.get(key);
    if (!previous || item.qty > previous.qty) merged.set(key, { ...item });
  });
  return Array.from(merged.values());
}

function startCartSync() {
  const { auth, db } = window.eltecFirebase;
  const catalog = makeCartCatalog(document);
  const status = document.getElementById('cartSyncStatus');
  const retry = document.getElementById('cartSyncRetry');
  const guestKey = 'eltec-cart';
  let uid = null, phase = 'starting', generation = 0, revision = 0, applying = false, unsubscribe = null, dirty = false, lastRows = null;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function remove(key) { try { localStorage.removeItem(key); } catch (_) {} }
  const draftKey = owner => 'eltec-cart-draft-' + owner;
  function message(text, canRetry = false) {
    if (status) status.textContent = text;
    if (retry) retry.hidden = !canRetry;
  }
  function apply(items) {
    applying = true;
    try { window.eltecReplaceCart(items); } finally { applying = false; }
  }
  function guestItems() { return decodeCart(read(guestKey), catalog); }
  function saveCloud(items) {
    const owner = uid, token = generation, version = ++revision;
    const rows = encodeCart(items, catalog);
    lastRows = JSON.stringify(rows);
    dirty = true;
    write(draftKey(owner), rows);
    message('Guardando en tu cuenta…');
    setDoc(doc(db, 'users', owner), { savedCart:rows, cartUpdatedAt:serverTimestamp() }, { merge:true })
      .then(() => {
        if (token !== generation || version !== revision) return;
        dirty = false;
        remove(draftKey(owner));
        message('Carrito guardado en tu cuenta.');
      }).catch(error => {
        if (token !== generation || version !== revision) return;
        console.warn('No se pudo sincronizar el carrito:', error);
        message('Sin conexión o sin permiso para guardar. Se conserva una copia en este dispositivo.', true);
      });
  }
  window.eltecCartStore = {
    save(items) {
      if (applying) return;
      if (phase === 'ready' && uid) {
        if (JSON.stringify(encodeCart(items, catalog)) !== lastRows) saveCloud(items);
      }
      else write(guestKey, items);
    }
  };

  async function changeUser(user) {
    const token = ++generation;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    uid = user?.uid || null;
    phase = uid ? 'loading' : 'guest';
    dirty = false;
    lastRows = null;
    apply(guestItems());
    if (!uid) {
      message('Iniciá sesión para guardar el carrito en tu cuenta.');
      return;
    }
    message('Recuperando tu carrito…');
    const owner = uid;
    const ref = doc(db, 'users', owner);
    try {
      const snapshot = await getDocFromServer(ref);
      if (token !== generation) return;
      const remote = decodeCart(snapshot.data()?.savedCart, catalog);
      const draft = read(draftKey(owner));
      const guest = guestItems();
      const base = Array.isArray(draft) ? decodeCart(draft, catalog) : remote;
      const combined = mergeCarts(base, guest);
      apply(combined);
      phase = 'ready';
      lastRows = JSON.stringify(encodeCart(combined, catalog));
      if (Array.isArray(draft) || guest.length) {
        // Keep the guest cart until the account write is confirmed.
        const rows = encodeCart(combined, catalog);
        write(draftKey(owner), rows);
        remove(guestKey);
        saveCloud(combined);
      } else message('Carrito guardado en tu cuenta.');
      unsubscribe = onSnapshot(ref, { includeMetadataChanges:true }, snap => {
        if (token !== generation || dirty || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        const next = decodeCart(snap.data()?.savedCart, catalog);
        const current = window.eltecGetCart();
        const nextRows = JSON.stringify(encodeCart(next, catalog));
        if (nextRows !== JSON.stringify(encodeCart(current, catalog))) apply(next);
        lastRows = nextRows;
      }, error => {
        if (token === generation) {
          console.warn('No se pudo escuchar el carrito:', error);
          message('No se pudo actualizar el carrito desde la cuenta.', true);
        }
      });
    } catch (error) {
      if (token !== generation) return;
      phase = 'error';
      console.warn('No se pudo recuperar el carrito:', error);
      message('No se pudo conectar con tu cuenta. Tu carrito sigue en este dispositivo.', true);
    }
  }
  retry?.addEventListener('click', () => {
    if (phase === 'ready' && uid && dirty) saveCloud(window.eltecGetCart());
    else changeUser(auth.currentUser);
  });
  window.addEventListener('online', () => {
    if (phase === 'error') changeUser(auth.currentUser);
    else if (phase === 'ready' && dirty) saveCloud(window.eltecGetCart());
  });
  onAuthStateChanged(auth, changeUser);
}

if (window.eltecFirebase) startCartSync();
else window.addEventListener('eltec-ready', startCartSync, { once:true });
