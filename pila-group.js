(() => {
  const variants = [
    { id:'p015', label:'AAA' },
    { id:'p017', label:'AA' }
  ].map(v => {
    const add = document.querySelector('.product-card .add[data-product-id="' + v.id + '"]');
    const card = add?.closest('.product-card');
    return { ...v, card, column:card?.parentElement };
  });
  if (variants.some(v => !v.card || !v.column)) return;

  // Keep the original products and their IDs for favorites, links and the cart.
  variants[0].column.after(variants[1].column);
  let current = 'AAA';
  function select(label, focus = false) {
    if (!variants.some(v => v.label === label)) return;
    current = label;
    variants.forEach(v => {
      const selected = v.label === label;
      v.column.classList.toggle('pila-inactive', !selected);
      v.card.querySelectorAll('.pila-choice').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.pila === label));
      });
      if (selected && focus) v.card.querySelector('.pila-choice[data-pila="' + label + '"]')?.focus({ preventScroll:true });
    });
  }
  variants.forEach(v => {
    const choices = document.createElement('div');
    choices.className = 'pila-choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Tipo de pila');
    const label = document.createElement('span');
    label.textContent = 'Tipo';
    choices.append(label);
    variants.forEach(option => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pila-choice';
      button.dataset.pila = option.label;
      button.textContent = option.label;
      button.addEventListener('click', () => {
        const search = document.getElementById('search');
        if (search && /\b(?:aa|aaa)\b/i.test(search.value) && current !== option.label) {
          search.value = '';
          search.dispatchEvent(new Event('input', { bubbles:true }));
        }
        select(option.label, true);
      });
      choices.append(button);
    });
    v.card.querySelector('h6').after(choices);
  });
  window.eltecShowPilaVariant = id => {
    const variant = variants.find(v => v.id === id);
    if (variant) select(variant.label);
  };
  window.eltecMatchPilaSearch = query => {
    const match = String(query).match(/\b(aaa|aa)\b/i);
    if (match) select(match[1].toUpperCase());
  };
  select(current);
})();
