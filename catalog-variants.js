(() => {
  const configs = [
    {
      label:'Consola',
      variants:[{id:'p048', label:'PS3'}, {id:'p047', label:'PS4'}],
      match:q => {
        if (!q.includes('joystick')) return null;
        const m = q.match(/\bps[\s-]*([34])\b/);
        return m ? 'PS' + m[1] : null;
      }
    },
    {
      label:'Longitud',
      variants:[{id:'p025', label:'1,5 m'}, {id:'p026', label:'3 m'}, {id:'p027', label:'5 m'}],
      match:q => {
        if (!q.includes('hdmi')) return null;
        const m = q.match(/(?:^|[^0-9.,])(1[.,]5|3|5)(?![0-9.,])/);
        return m ? ({'1.5':'1,5 m','1,5':'1,5 m','3':'3 m','5':'5 m'})[m[1]] : null;
      }
    },
    {
      label:'Tipo de luz',
      variants:[{id:'p037', label:'Cálidas'}, {id:'p038', label:'RGB'}],
      match:q => {
        if (!q.includes('guirnalda') || !q.includes('panel')) return null;
        return q.includes('rgb') ? 'RGB' : q.includes('calid') ? 'Cálidas' : null;
      }
    },
    {
      label:'Conexión',
      variants:[{id:'p012', label:'USB a Lightning'}, {id:'p046', label:'USB-C a Lightning'}, {id:'p022', label:'USB-C a USB-C'}],
      match:q => {
        if (/\busb[\s-]*c\b/.test(q) && q.includes('lightning')) return 'USB-C a Lightning';
        if (q.includes('lightning')) return 'USB a Lightning';
        if (/\busb[\s-]*c\b/.test(q)) return 'USB-C a USB-C';
        return null;
      }
    }
  ];
  const groups = [];
  configs.forEach(config => {
    const variants = config.variants.map(v => {
      const add = document.querySelector('.product-card .add[data-product-id="' + v.id + '"]');
      const card = add?.closest('.product-card');
      return { ...v, card, column:card?.parentElement };
    });
    if (variants.some(v => !v.card || !v.column)) return;
    variants[0].column.after(...variants.slice(1).map(v => v.column));
    let current = variants[0].label;
    function select(label, focus = false) {
      if (!variants.some(v => v.label === label)) return;
      current = label;
      variants.forEach(v => {
        const selected = v.label === label;
        v.column.classList.toggle('variant-inactive', !selected);
        v.card.querySelectorAll('.variant-choice').forEach(button => {
          button.setAttribute('aria-pressed', String(button.dataset.variant === label));
        });
        if (selected && focus) v.card.querySelectorAll('.variant-choice').forEach(button => {
          if (button.dataset.variant === label) button.focus({ preventScroll:true });
        });
      });
    }
    variants.forEach(v => {
      const choices = document.createElement('div');
      choices.className = 'variant-choices';
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', config.label);
      const label = document.createElement('span');
      label.textContent = config.label;
      choices.append(label);
      variants.forEach(option => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'variant-choice';
        button.dataset.variant = option.label;
        button.textContent = option.label;
        button.addEventListener('click', () => {
          const search = document.getElementById('search');
          if (search?.value && current !== option.label) {
            const target = variants.find(x => x.label === option.label);
            const name = target.card.querySelector('h6').textContent;
            if (!window.eltecSearchMatches?.(name, search.value, target.card.dataset.category)) {
              search.value = '';
              search.dispatchEvent(new Event('input', { bubbles:true }));
            }
          }
          select(option.label, true);
        });
        choices.append(button);
      });
      v.card.querySelector('h6').after(choices);
    });
    select(current);
    groups.push({ config, variants, select });
  });
  window.eltecShowCatalogVariant = id => {
    groups.forEach(g => {
      const v = g.variants.find(x => x.id === id);
      if (v) g.select(v.label);
    });
  };
  window.eltecMatchCatalogVariants = query => {
    const normalized = String(query).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    groups.forEach(g => {
      const label = g.config.match(normalized);
      if (label) g.select(label);
    });
  };
})();
