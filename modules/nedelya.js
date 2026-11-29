// Модуль «Меню недели»: собирается само из каталога блюд (modules/bluda.js — App.dishes).
// Не нравится блюдо — 🔀 заменяет только его. Суп на 3+ порции идёт и на следующий день (меньше готовки).
// Список покупок считается по всей неделе, отметки «куплено» сохраняются.
(() => {
  const DAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const SLOTS = [['b', '🌅 Завтрак', ['Завтрак']], ['l', '☀️ Обед', ['Суп', 'Основное']], ['d', '🌙 Ужин', ['Основное', 'Салат']], ['s', '🍎 Перекус', ['Перекус', 'Десерт']]];
  const w = Object.assign({ days: null, veg: false, snack: true, buy: {} }, App.LS('week') || {});
  const save = () => App.LS('week', w);
  const dish = id => App.dishes.find(d => d.id === id);
  // без 🚫 (если отмечено всё — берём всё, чтобы меню не опустело)
  const pool = cats => {
    const all = App.dishes.filter(d => cats.includes(d.cat) && (!w.veg || d.veg)), ok = all.filter(d => !App.likes.no.includes(d.id));
    return ok.length ? ok : all;
  };
  // перемешать; ❤️ любимые чаще оказываются в начале
  const loved = id => App.likes.love.includes(id);
  const shuffle = a => a.map(id => [Math.random() * (loved(id) ? 0.4 : 1), id]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const isSoup = id => { const d = dish(id); return d && d.cat === 'Суп' && (d.por || 1) >= 3; };
  // остатки: вчерашний суп на обед
  const leftover = (i, k) => k === 'l' && i > 0 && w.days[i - 1].l === w.days[i].l && isSoup(w.days[i].l);

  function build() {
    const bag = {};
    SLOTS.forEach(([k, , cats]) => { bag[k] = []; });
    const take = (k, cats, not) => {
      if (!bag[k].length) bag[k] = shuffle(pool(cats).map(d => d.id));
      const i = Math.max(0, bag[k].findIndex(id => id !== not));
      return bag[k].splice(i, 1)[0];
    };
    w.days = DAYS.map(() => ({}));
    w.days.forEach((day, i) => {
      const prev = w.days[i - 1];
      day.b = take('b', SLOTS[0][2]);
      day.l = prev && isSoup(prev.l) && !leftover(i - 1, 'l') ? prev.l : take('l', SLOTS[1][2]);
      day.d = take('d', SLOTS[2][2], day.l);
      day.s = take('s', SLOTS[3][2]);
    });
    w.buy = {}; save();
  }
  function swap(i, k) {
    const cats = SLOTS.find(s => s[0] === k)[2], used = new Set(w.days.flatMap(d => Object.values(d)));
    const all = pool(cats).filter(d => d.id !== w.days[i][k]);
    const fresh = all.filter(d => !used.has(d.id));
    const from = fresh.length ? fresh : all, fav = from.filter(d => loved(d.id));
    const src = fav.length && Math.random() < 0.5 ? fav : from, pick = src[Math.floor(Math.random() * src.length)];
    if (!pick) return;
    // меняли суп, который шёл и на завтра, — меняем и завтрашний обед
    const old = w.days[i][k];
    w.days[i][k] = pick.id;
    if (k === 'l' && w.days[i + 1] && w.days[i + 1].l === old && isSoup(old)) w.days[i + 1].l = pick.id;
    save();
  }

  // список покупок: каждое приготовление считается один раз (остатки не покупаем)
  function shopping() {
    const need = {}, home = new Set();
    w.days.forEach((day, i) => SLOTS.forEach(([k]) => {
      if (k === 's' && !w.snack) return;
      const d = dish(day[k]); if (!d || leftover(i, k)) return;
      d.ing.forEach(([n, q]) => { if (!q) return n.split(', ').forEach(x => home.add(x)); (need[n] = need[n] || []).push(q); });
    }));
    const items = Object.keys(need).sort((a, b) => a.localeCompare(b, 'ru')).map(n => [n, sum(need[n])]);
    return { items, home: [...home].sort((a, b) => a.localeCompare(b, 'ru')) };
  }
  // «2 шт», «2–3 шт», «½ банки», «горсть» → числа с одной единицей складываем, остальное считаем штуками: «горсть × 3»
  const NUM = { '½': 0.5, '¼': 0.25 };
  // формы единиц: 1 ложка, 2 ложки, 5 ложек (дробь — как «2»)
  const FORMS = [['ложка', 'ложки', 'ложек'], ['ч. ложка', 'ч. ложки', 'ч. ложек'], ['банка', 'банки', 'банок'], ['зубчик', 'зубчика', 'зубчиков'],
    ['ломтик', 'ломтика', 'ломтиков'], ['долька', 'дольки', 'долек'], ['пучок', 'пучка', 'пучков'], ['стебель', 'стебля', 'стеблей'], ['кусочек', 'кусочка', 'кусочков'], ['головка', 'головки', 'головок']];
  const form = u => FORMS.find(f => f.includes(u));
  const plural = (v, f) => v % 1 ? f[1] : v % 10 === 1 && v % 100 !== 11 ? f[0] : [2, 3, 4].includes(v % 10) && ![12, 13, 14].includes(v % 100) ? f[1] : f[2];
  function sum(qs) {
    const by = {};
    qs.forEach(q => {
      const m = q.match(/^(½|¼|\d+(?:,\d+)?)(?:–(\d+))?\s*(.*)$/);
      let [v, unit] = m ? [+(m[2] || NUM[m[1]] || m[1].replace(',', '.')), m[3]] : [1, '× ' + q];
      if (form(unit)) unit = form(unit)[0];
      by[unit] = (by[unit] || 0) + v;
    });
    return Object.entries(by).map(([u, v]) => {
      if (u.startsWith('× ')) return v > 1 ? `${u.slice(2)} × ${v}` : u.slice(2);
      if (u === 'шт') v = Math.ceil(v); // половинку лимона не купишь
      v = Math.round(v * 100) / 100;
      return `${String(v).replace('.', ',')} ${form(u) ? plural(v, form(u)) : u}`;
    }).join(' + ');
  }

  const today = (new Date().getDay() + 6) % 7;
  const m = {
    id: 'nedelya', icon: '🗓', name: 'Меню недели', tile: 'меню и покупки',
    lead: 'Меню собирается само из каталога «Блюда». Не нравится блюдо — 🔀. Суп варится сразу на два дня. ❤️ любимые блюда попадаются чаще, 🚫 — никогда (ставятся в рецепте).',
    view() {
      if (!w.days || w.days.some(d => SLOTS.some(([k]) => !dish(d[k])))) build();
      const top = `<article class="card set"><div class="row" style="margin:0">
          <button class="primary big" id="wkNew">🎲 Новое меню</button>
          <button class="chip${w.veg ? ' on' : ''}" id="wkVeg">🌱 без мяса</button>
          <button class="chip${w.snack ? ' on' : ''}" id="wkSnack">🍎 перекусы</button></div></article>`;
      const days = w.days.map((day, i) => {
        const rows = SLOTS.filter(([k]) => k !== 's' || w.snack).map(([k, label]) => {
          const d = dish(day[k]), lo = leftover(i, k);
          return `<li><span class="slot">${label}</span><button class="dname" data-dish="${d.id}">${d.icon} ${d.name}${lo ? ' <small>· вчерашний</small>' : ''}</button>
            <button class="swap" data-swap="${i}:${k}" aria-label="Заменить">🔀</button></li>`;
        }).join('');
        const prot = SLOTS.filter(([k]) => k !== 's' || w.snack).reduce((a, [k]) => a + dish(day[k]).p, 0);
        App.TEXT['wk-' + i] = `${DAYS[i]}. ` + SLOTS.filter(([k]) => k !== 's' || w.snack).map(([k, label]) => `${label} — ${dish(day[k]).name}`).join('. ') + `. Белка за день около ${prot} грамм.`;
        return `<article class="card wk${i === today ? ' today' : ''}" id="wk-${i}">${App.spk('wk-' + i)}
          <h3>${DAYS[i]}${i === today ? ' · сегодня' : ''}</h3><ul class="wkl">${rows}</ul><p class="note">💪 белок за день ≈ ${prot} г</p></article>`;
      }).join('');
      const { items, home } = shopping();
      const left = items.filter(([n]) => !w.buy[n]);
      App.TEXT.buy = left.length ? 'Список покупок. ' + left.map(([n, q]) => `${n} — ${q}`).join('. ') : 'Всё куплено.';
      const buy = `<article class="card" id="buy">${App.spk('buy')}<h3>🛒 Покупки на неделю</h3>
        <ul class="buy">${items.map(([n, q]) => `<li><label><input type="checkbox" data-buy="${n}"${w.buy[n] ? ' checked' : ''}><span><b>${n}</b> — ${q}</span></label></li>`).join('')}</ul>
        <p class="note">Проверь дома: ${home.join(', ')}.</p>
        <div class="row" style="display:flex;gap:10px;margin-top:10px"><button class="big" id="wkCopy">📋 Копировать список</button></div></article>`;
      return App.head(m) + top + days + buy;
    },
    click(b) {
      if (b.id === 'wkNew') build();
      else if (b.id === 'wkVeg') { w.veg = !w.veg; build(); }
      else if (b.id === 'wkSnack') { w.snack = !w.snack; save(); }
      else if (b.dataset.swap) { const [i, k] = b.dataset.swap.split(':'); swap(+i, k); }
      else if (b.dataset.dish) return App.openDish(b.dataset.dish);
      else if (b.id === 'wkCopy') {
        const { items } = shopping(), txt = items.filter(([n]) => !w.buy[n]).map(([n, q]) => `☐ ${n} — ${q}`).join('\n');
        navigator.clipboard.writeText('Покупки на неделю:\n' + txt).then(() => App.toast('Список скопирован ✓'), () => prompt('Скопируй список:', txt));
        return;
      }
      else return;
      const y = scrollY; App.show(); scrollTo(0, y);
    },
    change(t) { if (t.dataset.buy) { w.buy[t.dataset.buy] = t.checked; save(); } },
    reset() { w.buy = {}; save(); },
  };
  App.add(m);
})();
