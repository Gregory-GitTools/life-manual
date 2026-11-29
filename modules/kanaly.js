// Раздел «Каналы»: разбор Telegram-каналов по темам (данные — tools/analyze.py).
// Три ступени, как вложенные карусели меню: #kanaly — каналы, #kanaly/<канал> — темы, #kanaly/<канал>/<тема> — мотивы.
// Оглавление (data/channels.js) есть сразу; подробности темы — data/<канал>.json, грузится при первом заходе.
// Повтор — пост, который канал публиковал не раз: одна строка, «×N» и ссылки на каждый выпуск.
(() => {
  const SHOW = 6;   // строк в мотиве до «ещё»
  const full = {}, open = new Set();
  const chan = id => App.channels.find(c => c.id === id);
  const date = s => s.slice(8, 10) + '.' + s.slice(5, 7);
  const word = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;
  const posts = n => n + ' ' + word(n, 'пост', 'поста', 'постов');
  const times = n => n + ' ' + word(n, 'раз', 'раза', 'раз');
  const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  function load(id) {
    if (full[id]) return;
    full[id] = 'wait';
    fetch(`data/${id}.json`).then(r => r.json()).then(d => {
      full[id] = d;
      if ((location.hash || '').startsWith('#kanaly/' + id + '/')) App.show();
    }).catch(() => { full[id] = null; App.toast('Нет данных канала — нужен интернет при первом открытии'); });
  }

  // #kanaly — список каналов
  function channels() {
    return App.head(m) + App.channels.map(c => App.card('ch-' + c.id, '📡 ' + c.name,
      `<p>${posts(c.posts)} с ${date(c.from)} по ${date(c.to)}, ${c.topics.length} тем.</p>` +
      `<p><button class="primary big" data-go="#kanaly/${c.id}">Открыть темы</button></p><p><a href="${c.url}" target="_blank" rel="noopener">Канал в Telegram</a></p>`,
      `${c.name}. ${posts(c.posts)}, ${c.topics.length} тем.`)).join('');
  }

  // #kanaly/<канал> — плитки тем по числу постов
  function topics(c) {
    const top = c.topics.slice(0, 3).map(t => t.name.toLowerCase()).join(', ');
    return `<h1>📡 ${c.name}</h1><p class="lead">${posts(c.posts)} за ${date(c.from)} — ${date(c.to)}. Темы — от самой частой.</p>` +
      App.card('ch-sum', '🔭 О чём канал', `<p>Чаще всего — ${top}. Многое возвращается снова и снова: такие посты собраны в одну строку с числом выпусков.</p>`) +
      `<div class="tiles">${c.topics.map(t => `<a class="tile" href="#kanaly/${c.id}/${t.id}"><span class="ic">${t.icon}</span>` +
        `<b>${t.name}</b><small>${posts(t.count)}${t.repeats ? ' · повторов ' + t.repeats : ''}</small></a>`).join('')}</div>`;
  }

  // #kanaly/<канал>/<тема> — суть темы и её мотивы
  function topic(c, tid) {
    const d = full[c.id], t0 = c.topics.find(t => t.id === tid);
    if (!t0) return topics(c);
    const back = `<p><button class="big" data-go="#kanaly/${c.id}">← Все темы</button></p>`;
    if (!d || d === 'wait') { load(c.id); return `<h1>${t0.icon} ${t0.name}</h1><p class="lead">Загружаю…</p>` + back; }
    const t = d.topics.find(x => x.id === tid);
    const line = it => {
      const link = id => `https://t.me/${c.id}/${id}`, n = it.ids.length;
      const rep = n > 1 ? ` <span class="rep">×${n}</span><span class="when"> ${date(it.first)} — ${date(it.last)}: ` +
        it.ids.map((id, k) => `<a href="${link(id)}" target="_blank" rel="noopener">${k + 1}</a>`).join(' ') + '</span>'
        : `<span class="when"> ${date(it.first)}</span>`;
      return `<li><a href="${link(it.ids[n - 1])}" target="_blank" rel="noopener">${it.v ? '🎬 ' : ''}${esc(it.t)}</a>${rep}</li>`;
    };
    return `<h1>${t.icon} ${t.name}</h1><p class="lead">${posts(t.count)}${t.repeats ? ', из них повторов ' + t.repeats : ''}.</p>` +
      App.card('tp-about', '✨ Суть', `<p>${t.about}</p>`) +
      t.motifs.map((mo, i) => {
        const key = tid + i, all = open.has(key), rest = mo.items.length - SHOW;
        const items = all ? mo.items : mo.items.slice(0, SHOW);
        const say = `${mo.name}. ${posts(mo.count)}. ` + mo.items.slice(0, SHOW).map(it => it.t + (it.ids.length > 1 ? ', было ' + times(it.ids.length) : '')).join('. ');
        return App.card('tp-' + i, `${mo.name} <span class="rep">${mo.count}</span>`,
          `<ul class="posts">${items.map(line).join('')}</ul>` +
          (rest > 0 ? `<button class="big" data-more="${key}">${all ? 'Свернуть' : 'Ещё ' + rest}</button>` : ''), say);
      }).join('') + back;
  }

  const m = {
    id: 'kanaly', icon: '📡', name: 'Каналы', tile: 'темы и повторы',
    lead: 'Telegram-каналы, разобранные по темам: о чём говорят, что повторяют, куда зовут.',
    view: ([ch, tid] = []) => { const c = ch && chan(ch); return !c ? channels() : tid ? topic(c, tid) : topics(c); },
    click: b => { if (b.dataset.more) { const k = b.dataset.more; open.has(k) ? open.delete(k) : open.add(k); App.show(); } },
    sub: () => App.channels.map(c => ({ icon: '📡', name: c.name, href: '#kanaly/' + c.id,
      sub: () => c.topics.map(t => ({ icon: t.icon, name: t.name, href: `#kanaly/${c.id}/${t.id}` })) })),
  };
  App.add(m);
})();
