(() => {
  const variants = [
    { id:'p019', label:'36' },
    { id:'p020', label:'60' },
    { id:'p031', label:'80' }
  ].map(v => {
    const add = document.querySelector('.product-card .add[data-product-id="' + v.id + '"]');
    const card = add?.closest('.product-card');
    return { ...v, card, column:card?.parentElement };
  });
  if (variants.some(v => !v.card || !v.column)) return;
  variants[0].column.after(...variants.slice(1).map(v => v.column));
  let current = '36';
  function select(label, focus = false) {
    if (!variants.some(v => v.label === label)) return;
    current = label;
    variants.forEach(v => {
      const selected = v.label === label;
      v.column.classList.toggle('marker-inactive', !selected);
      v.card.querySelectorAll('.marker-choice').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.units === label));
      });
      if (selected && focus) v.card.querySelector('.marker-choice[data-units="' + label + '"]')?.focus({ preventScroll:true });
    });
  }
  variants.forEach(v => {
    const choices = document.createElement('div');
    choices.className = 'marker-choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Cantidad de marcadores');
    const label = document.createElement('span');
    label.textContent = 'Unidades';
    choices.append(label);
    variants.forEach(option => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'marker-choice';
      button.dataset.units = option.label;
      button.textContent = option.label;
      button.addEventListener('click', () => {
        const search = document.getElementById('search');
        if (search && /\b(?:36|60|80)\b/.test(search.value) && current !== option.label) {
          search.value = '';
          search.dispatchEvent(new Event('input', { bubbles:true }));
        }
        select(option.label, true);
      });
      choices.append(button);
    });
    v.card.querySelector('h6').after(choices);
  });
  window.eltecShowMarkerVariant = id => {
    const variant = variants.find(v => v.id === id);
    if (variant) select(variant.label);
  };
  window.eltecMatchMarkerSearch = query => {
    const match = String(query).match(/\b(36|60|80)\b/);
    if (match) select(match[1]);
  };
  select(current);
})();
