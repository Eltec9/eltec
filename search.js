(() => {
  const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = value => normalize(value).match(/[a-z0-9]+/g) || [];
  const aliases = {audifonos:"auriculares", audifono:"auriculares", auris:"auriculares", auricular:"auriculares", raton:"mouse", ratones:"mouse", joystick:"control", joysticks:"control"};
  const canonical = word => aliases[word] || word;
  function distance(a, b) {
    let row = Array.from({length:b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j-1]+1, row[j]+1, row[j-1]+(a[i-1] === b[j-1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  function score(name, query, category) {
    const terms = words(query).map(canonical);
    if (!terms.length) return 0;
    const candidates = words(name + " " + (category || "")).map(canonical);
    let total = 0;
    for (const term of terms) {
      let best = Infinity;
      for (const word of candidates) {
        if (word === term) best = Math.min(best, 0);
        else if (word.startsWith(term)) best = Math.min(best, 1);
        else if (term.length >= 4 && Math.abs(word.length - term.length) <= (term.length >= 7 ? 2 : 1)) {
          const d = distance(term, word);
          if (d <= (term.length >= 7 ? 2 : 1)) best = Math.min(best, 3 + d);
        }
      }
      if (!Number.isFinite(best)) return Infinity;
      total += best;
    }
    return total;
  }
  window.eltecSearchMatches = (name, query, category) => Number.isFinite(score(name, query, category));
  document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("search");
    const list = document.getElementById("searchSuggestions");
    const clear = document.getElementById("clearSearch");
    if (!input || !list || !clear) return;
    let items = [], active = -1;
    function hide() {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      active = -1;
    }
    function highlight(index) {
      active = index;
      Array.from(list.children).forEach((el, i) => el.setAttribute("aria-selected", String(i === index)));
      if (index >= 0) input.setAttribute("aria-activedescendant", list.children[index].id);
      else input.removeAttribute("aria-activedescendant");
    }
    function choose(index) {
      if (!items[index]) return;
      input.value = items[index].name;
      clear.hidden = false;
      if (typeof window.buscar === "function") window.buscar();
      hide();
      input.focus();
    }
    function render() {
      clear.hidden = !input.value;
      if (typeof window.buscar === "function") window.buscar();
      list.replaceChildren();
      items = [];
      if (!words(input.value).length) { hide(); return; }
      items = Array.from(document.querySelectorAll(".product-card"))
        .filter(card => card.parentElement.style.display !== "none")
        .map(card => {
          const name = card.querySelector("h6").textContent.trim();
          const category = card.dataset.category || "";
          return {name, category, rank:score(name, input.value, category)};
        })
        .filter(item => Number.isFinite(item.rank))
        .sort((a,b) => a.rank-b.rank || a.name.localeCompare(b.name, "es"))
        .slice(0, 6);
      if (!items.length) { hide(); return; }
      items.forEach((item, index) => {
        const option = document.createElement("li");
        option.id = "searchOption" + index;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        const title = document.createElement("span");
        title.textContent = item.name;
        const category = document.createElement("small");
        category.textContent = item.category;
        option.append(title, category);
        option.addEventListener("mousedown", event => event.preventDefault());
        option.addEventListener("click", () => choose(index));
        list.append(option);
      });
      active = -1;
      input.removeAttribute("aria-activedescendant");
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }
    input.addEventListener("input", render);
    input.addEventListener("focus", render);
    input.addEventListener("blur", hide);
    input.addEventListener("keydown", event => {
      if (event.key === "Escape") { hide(); return; }
      if (list.hidden || !items.length) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        highlight(event.key === "ArrowDown" ? (active + 1) % items.length : (active <= 0 ? items.length - 1 : active - 1));
      } else if (event.key === "Enter" && active >= 0) {
        event.preventDefault();
        choose(active);
      }
    });
    clear.addEventListener("click", () => {
      input.value = "";
      input.focus();
      render();
    });
    clear.hidden = !input.value;
  });
})();
