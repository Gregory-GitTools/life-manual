// Ядро: реестр модулей, переход по #адресу, карточки с озвучкой, общие мелочи.
// Модуль = одна кнопка меню = один файл в modules/. Подключается вызовом App.add({...}):
//   id, icon, name — адрес, значок и подпись в меню-карусели; tile — подпись плитки на главной;
//   title, lead — заголовок и подзаголовок раздела; cards — карточки [{h, t, say?, star?}];
//   view(args) — своя разметка (иначе заголовок + cards); args — части адреса после имени: #kanaly/ch/topic → ['ch','topic'];
//   after() — после показа; sub() — пункты вложенной карусели меню [{icon, name, href, sub?}];
//   click(b) — нажатие кнопки внутри раздела; change(el) — смена поля; input(el) — ввод в поле (поиск);
//   reader: false — без нижней читалки.
const $ = id => document.getElementById(id);
const App = (() => {
  const mods = [], TEXT = {};
  const LS = (k, v) => v === undefined ? JSON.parse(localStorage.getItem('life-' + k) || 'null') : localStorage.setItem('life-' + k, JSON.stringify(v));
  const cfg = Object.assign({ wake: '07:00', fs: 19, nums: true }, LS('cfg') || {});
  // настройки, видимые сразу: размер текста, номера у кнопок карусели
  const applyCfg = () => {
    document.documentElement.style.setProperty('--fs', cfg.fs + 'px');
    document.documentElement.classList.toggle('no-nums', !cfg.nums);
  };
  applyCfg();

  const pad = n => String(n).padStart(2, '0');
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + pad(m % 60); };
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const plain = html => html.replace(/<[^>]+>/g, ' ');
  const today = () => new Date().toDateString();
  const doneToday = () => { const d = LS('done'); return d && d.day === today() ? d.ids : []; };
  const markDone = id => { const ids = doneToday(); if (!ids.includes(id)) ids.push(id); LS('done', { day: today(), ids }); };
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }

  // --- карточки: что показать и что прочитать вслух ---
  const STARS = ['', 'мало данных', 'умеренные данные', 'сильные данные'];
  const spk = id => `<button class="spk" data-id="${id}" aria-label="Слушать">🔊</button>`;
  function card(id, h, body, say, cls = '') {
    TEXT[id] = say || (h + '. ' + plain(body));
    return `<article class="card ${cls}" id="${id}">${spk(id)}<h3>${h}</h3><div class="body">${body}</div></article>`;
  }
  function cards(m) {
    return m.cards.map((c, i) => {
      const st = c.star ? `<span class="stars">${'★'.repeat(c.star)}${'☆'.repeat(3 - c.star)}</span>` : '';
      const say = (c.say || c.h + '. ' + plain(c.t)) + (c.star ? '. Научные данные: ' + STARS[c.star] + '.' : '');
      return card(`${m.id}-${i}`, c.h + st, c.t, say, c.h.startsWith('⚠️') ? 'warn' : '');
    }).join('');
  }
  const head = m => `<h1>${m.icon} ${m.title || m.name}</h1>${m.lead ? `<p class="lead">${m.lead}</p>` : ''}`;

  // --- показ раздела ---
  let current = null, reader = null;
  const main = $('main');
  const find = id => mods.find(m => m.id === id);
  let shown = '';
  function show() {
    const here = location.hash || '#home', [id, ...args] = here.slice(1).split('/').map(decodeURIComponent);
    const m = find(id) || mods[0];
    if (m !== current) reader.reset();
    if (here !== shown) scrollTo(0, 0);
    current = m; shown = here;
    main.innerHTML = `<section class="view">${m.view ? m.view(args) : head(m) + cards(m)}</section>`;
    $('reader').hidden = m.reader === false;
    if (m.after) m.after();
  }

  main.addEventListener('click', e => {
    const b = e.target.closest('button, [data-tap]');
    if (!b) return;
    if (b.classList.contains('spk')) return reader.toggle(b.dataset.id, b);
    if (b.dataset.go) { location.hash = b.dataset.go; return; }
    if (current.click) current.click(b, e);
  });
  main.addEventListener('change', e => { if (current.change) current.change(e.target); });
  main.addEventListener('input', e => { if (current.input) current.input(e.target); });

  function start() {
    reader = Reader({
      bar: $('reader'),
      ids: () => [...main.querySelectorAll('.card[id]')].map(e => e.id),
      text: id => typeof TEXT[id] === 'function' ? TEXT[id]() : TEXT[id],
      el: id => document.getElementById(id),
    });
    addEventListener('hashchange', show);
    show();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
  }

  return {
    mods, TEXT, LS, cfg, pad, hm, toMin, nowMin, plain, doneToday, markDone, toast, card, cards, head, spk, show, start, find,
    add: m => mods.push(m),
    saveCfg: () => { LS('cfg', cfg); applyCfg(); },
    get current() { return current; },
    get reader() { return reader; },
  };
})();
