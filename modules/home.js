// Модуль «Главная»: приветствие, «Сейчас» по шаблону дня (modules/rezhim.js), мысль дня (modules/mudrost.js), плитки всех разделов.
// мысль дня меняется раз в сутки, по кругу
const thought = () => App.wisdom[Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % App.wisdom.length];
App.add({
  id: 'home', icon: '🏠', name: 'Главная',
  view() {
    const h = new Date().getHours(), { DAY, now } = App.day, { i } = now(), w = App.toMin(App.cfg.wake);
    const hello = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    const cur = i >= 0 ? DAY[i] : DAY[DAY.length - 1], next = DAY[i + 1] || DAY[0];
    const pr = h >= 4 && h < 12 ? ['#utro', '🌅 утреннюю'] : h >= 19 || h < 4 ? ['#vecher', '🌙 вечернюю'] : null;
    const tiles = App.mods.filter(m => m.tile).map(m => `<a class="tile" href="#${m.id}"><span class="ic">${m.icon}</span><b>${m.name}</b><small>${m.tile}</small></a>`).join('');
    return `<h1 class="hello">${hello}!</h1><p class="lead">Короткая инструкция к телу и дню. Всё можно слушать: нажми «Слушать» внизу или 🔊 на карточке.</p>` +
      App.card('now', 'Сейчас', `<div class="when">${cur[1]} ${cur[2]}</div>Дальше в <b>${App.hm(w + next[0])}</b> — ${next[2]}.` +
        (pr ? `<div style="margin-top:12px"><button class="primary big" data-go="${pr[0]}">Начать ${pr[1]} практику</button></div>` : ''),
        `Сейчас: ${cur[2]}. Дальше в ${App.hm(w + next[0])} — ${next[2]}.`, 'now') +
      (App.wisdom ? App.card('thought', '🦉 Мысль дня', App.quote(thought()), 'Мысль дня. ' + App.quoteSay(thought()), 'wis') : '') +
      `<div class="tiles">${tiles}</div>` +
      App.card('about', 'Важно', 'Это общие правила здорового образа жизни, а не лечение. Если есть болезни, беременность или ты принимаешь лекарства — изменения в питании, голодании и добавках обсуди с врачом.');
  },
});
