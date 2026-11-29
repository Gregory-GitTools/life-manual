// Меню-карусель (барабан, как в Atlas и padel): кнопка ☰ справа вверху открывает барабан разделов.
// Разделы — на одной странице, переход по #адресу (так приложение целиком работает без интернета).
// Кнопки по дуге, как в игровом автомате: в центре крупно, к краям темнее и прозрачнее, по кругу.
// Крутится пальцем по всему экрану или колёсиком мыши; встаёт ближайшей кнопкой в центр.
// Нажал кнопку — она докручивается в центр и открывает раздел. Подписи с номером видны 2 с после открытия
// и после каждой прокрутки, потом гаснут — не наезжают друг на друга у краёв.
// Вложенные карусели (как в Atlas): у раздела есть sub() — нажатие открывает его карусель на том же месте,
// прежняя уходит вглубь и вправо, но видна. Пункт карусели: { icon, name, href, sub? }; номера — 5, 5.1, 5.1.3.
// Шаг назад — нажатие мимо кнопок, смахивание вправо или Esc; ☰ закрывает всю цепочку.
(() => {
  const BTN = 64, GAP = 78, DETENT = 0.7, LABEL_MS = 2000;
  const base = () => (location.hash || '#home').split('/')[0];
  const rootItems = () => App.mods.map(m => ({ icon: m.icon, name: m.name, href: '#' + m.id, sub: m.sub }));

  const toggle = document.createElement('button');
  toggle.className = 'dtoggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Меню');
  toggle.innerHTML = '<span>☰</span>';
  // затемнение на весь экран: ловит палец и колёсико, нажатие мимо кнопок — назад / закрыть
  const shade = document.createElement('div');
  shade.className = 'dshade';
  shade.hidden = true;
  document.body.append(shade, toggle);

  // --- одна карусель: та же математика, что в Atlas ---
  function Rotor(items, prefix) {
    const box = document.createElement('div');
    box.className = 'drum closed';
    shade.append(box);
    const cells = items.map((it, i) => {
      const cell = document.createElement('div');
      cell.className = 'dcell';
      cell.innerHTML = `<a class="dbtn" href="${it.href}" aria-label="${it.name}">${it.icon}</a>` +
        `<span class="dlabel" data-num="${prefix}${i + 1}">${it.name}</span>`;
      box.append(cell);
      return cell;
    });
    const n = cells.length;
    const R = { box, cells, items, prefix, raw: 0, target: 0, frame: 0, onArrive: null, quiet: 0 };
    R.geom = () => {
      const full = box.clientHeight / 2 - BTN / 2 - 4;
      const half = Math.max(1, Math.min(n / 2 + 0.5, Math.PI / 2 / Math.asin(Math.min(1, GAP / full))));
      const step = Math.PI / 2 / half;
      return { step, radius: Math.min(full, GAP / Math.sin(step)) };
    };
    const shownAt = (v) => v - (DETENT * Math.sin(2 * Math.PI * v)) / (2 * Math.PI);
    R.wrap = (d) => ((d % n) + n + n / 2) % n - n / 2;
    R.centerIndex = () => ((Math.round(R.raw) % n) + n) % n;
    // подписи: показать и погасить через 2 с покоя
    const wake = () => {
      box.classList.remove('quiet');
      clearTimeout(R.quiet);
      R.quiet = setTimeout(() => box.classList.add('quiet'), LABEL_MS);
    };
    R.layout = () => {
      if (shade.hidden) return;
      wake();
      const cy = box.clientHeight / 2, { radius, step } = R.geom();
      const off = shownAt(R.raw);
      cells.forEach((cell, i) => {
        const a = R.wrap(i - off) * step;
        if (Math.abs(a) >= Math.PI / 2) { cell.hidden = true; return; }
        const k = Math.cos(a);
        cell.hidden = false;
        cell.style.transform = `translateY(${cy + radius * Math.sin(a) - BTN / 2}px)`;
        cell.style.filter = `brightness(${0.55 + 0.45 * k})`;
        cell.style.opacity = String(Math.min(1, 0.25 + k));
        cell.style.zIndex = String(Math.round(k * 100));
      });
    };
    R.animate = () => {
      cancelAnimationFrame(R.frame);
      const tick = () => {
        const d = R.target - R.raw;
        if (Math.abs(d) < 0.002) {
          R.raw = R.target;
          R.layout();
          const done = R.onArrive; R.onArrive = null;
          if (done) done();
          return;
        }
        R.raw += d * 0.18;
        R.layout();
        R.frame = requestAnimationFrame(tick);
      };
      R.frame = requestAnimationFrame(tick);
    };
    R.spinTo = (i, then) => {
      R.target = Math.round(R.raw) + R.wrap(i - Math.round(R.raw));
      R.onArrive = then;
      R.animate();
    };
    R.jump = (i) => { cancelAnimationFrame(R.frame); R.raw = R.target = i; R.layout(); };
    // подсветить кнопку открытого адреса (раздел — по началу адреса)
    R.mark = () => cells.forEach((c, i) => {
      const h = items[i].href, here = location.hash || '#home';
      c.firstChild.classList.toggle('on', prefix ? here === h || here.startsWith(h + '/') : base() === h);
    });
    R.onIndex = () => Math.max(0, cells.findIndex(c => c.firstChild.classList.contains('on')));
    R.mark();
    return R;
  }

  const root = Rotor(rootItems(), '');
  const chain = [root];   // открытые карусели: последняя — сверху
  const top = () => chain[chain.length - 1];
  // ушедшие вглубь: на сколько шагов позади верхней
  const paintDepth = () => chain.forEach((R, k) => {
    const d = chain.length - 1 - k;
    R.box.classList.toggle('away', d > 0);
    R.box.style.setProperty('--depth', d);
  });
  function push(item, i) {
    const list = item.sub();
    if (!list || !list.length) return false;
    const R = Rotor(list, top().prefix + (i + 1) + '.');
    R.box.style.top = root.box.style.top;
    R.box.style.height = root.box.style.height;
    chain.push(R);
    paintDepth();
    R.jump(R.onIndex());
    requestAnimationFrame(() => R.box.classList.remove('closed'));
    return true;
  }
  // верхняя карусель растворяется, предыдущая возвращается
  function back() {
    if (chain.length === 1) return close();
    const R = chain.pop();
    R.box.classList.add('closed');
    setTimeout(() => R.box.remove(), 250);
    paintDepth();
    top().layout();
  }

  let snapTimer = 0;
  shade.addEventListener('wheel', (e) => {
    e.preventDefault();
    const R = top();
    R.target += e.deltaY / (e.deltaMode === 1 ? 3 : 100);
    R.onArrive = null;
    R.animate();
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { R.target = Math.round(R.target); R.animate(); }, 160);
  }, { passive: false });

  let drag = null, suppressClick = false;
  shade.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    suppressClick = false;
    drag = { x: e.clientX, y: e.clientY, raw: top().raw, t: performance.now(), v: 0, moved: false, id: e.pointerId };
  });
  shade.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const R = top(), dy = e.clientY - drag.y, dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
      drag.moved = true;
      drag.side = Math.abs(dx) > Math.abs(dy);   // вбок — жест «назад», вверх-вниз — крутить
      shade.setPointerCapture(e.pointerId);
      R.onArrive = null;
      cancelAnimationFrame(R.frame);
    }
    if (drag.side) return;
    const { radius, step: a } = R.geom(), step = radius * a;
    const now = performance.now(), next = drag.raw - dy / step;
    drag.v = (next - R.raw) / Math.max(1, now - drag.t);
    drag.t = now;
    R.raw = R.target = next;
    R.layout();
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      suppressClick = true;
      if (drag.side) { if (e.clientX - drag.x > 60) back(); }
      else { const R = top(); R.target = Math.round(R.raw + Math.max(-3, Math.min(3, drag.v * 250))); R.animate(); }
    }
    drag = null;
  };
  shade.addEventListener('pointerup', endDrag);
  shade.addEventListener('pointercancel', endDrag);

  // щелчок: после прокрутки — ничего; по кнопке — докрутить, открыть раздел и его карусель; мимо кнопок — назад
  shade.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
    const R = top(), a = e.target.closest('.dbtn');
    if (!a || !R.box.contains(a)) { back(); return; }
    e.preventDefault();
    const i = R.cells.indexOf(a.parentElement), item = R.items[i];
    const go = () => {
      if (location.hash !== item.href) location.hash = item.href;
      R.mark();
      if (!(item.sub && push(item, i))) close();
    };
    if (i === R.centerIndex() && Math.abs(R.raw - Math.round(R.raw)) < 0.01) go(); else R.spinTo(i, go);
  });

  // --- открыть / закрыть ---
  function open() {
    const t = toggle.getBoundingClientRect();
    shade.hidden = false;
    const top = t.bottom + 10, room = innerHeight - top - 12;
    const n = root.cells.length, step = Math.PI / 2 / (n / 2 + 0.5);
    const need = 2 * Math.min(GAP / Math.sin(step), 400) + BTN + 8;   // высота, в которую встают все кнопки без повторов
    root.box.style.top = top + 'px';
    root.box.style.height = Math.min(room, need) + 'px';
    root.mark();
    root.jump(root.onIndex());
    toggle.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('drum-open');
    requestAnimationFrame(() => { shade.classList.add('show'); root.box.classList.remove('closed'); });
  }
  function close() {
    if (shade.hidden) return;
    while (chain.length > 1) chain.pop().box.remove();
    paintDepth();
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('drum-open');
    shade.classList.remove('show');
    root.box.classList.add('closed');
    setTimeout(() => { if (root.box.classList.contains('closed')) shade.hidden = true; }, 250);
  }
  toggle.addEventListener('click', () => (shade.hidden || root.box.classList.contains('closed') ? open() : close()));
  addEventListener('keydown', (e) => {
    if (shade.hidden) return;
    const R = top();
    if (e.key === 'Escape') back();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); R.spinTo(R.centerIndex() + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Enter') R.cells[R.centerIndex()].querySelector('.dbtn').click();
  });
  addEventListener('resize', () => { if (!shade.hidden) { close(); open(); } });
  // сменился раздел — подсветить его кнопку; адрес сменили не из меню — закрыть
  addEventListener('hashchange', () => {
    chain.forEach(R => R.mark());
    if (chain.length === 1) close();
  });
  // вернулись кнопкой «Назад» — меню закрыто
  addEventListener('pageshow', () => { shade.hidden = true; shade.classList.remove('show'); root.box.classList.add('closed'); toggle.classList.remove('open'); document.documentElement.classList.remove('drum-open'); });

  window.Drum = { open, close, back, get chain() { return chain; }, cells: root.cells, centerIndex: () => root.centerIndex(), spinTo: (i, f) => root.spinTo(i, f), LABEL_MS };
})();
