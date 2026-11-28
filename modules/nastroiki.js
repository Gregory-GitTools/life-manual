// Модуль «Настройки»: установить приложение, поделиться, озвучка, время подъёма, размер текста, сброс.
(() => {
  let deferred = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const here = () => App.current && App.current.id === 'nastroiki';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (here()) App.show(); });
  addEventListener('appinstalled', () => { deferred = null; App.toast('Приложение установлено ✓'); if (here()) App.show(); });
  document.addEventListener('voices', () => { if (here()) App.show(); });

  const url = () => location.href.split('#')[0];
  async function share() {
    const data = { title: 'Инструкция жизни', text: 'Режим, питание, практики на утро и вечер — с озвучкой', url: url() };
    if (navigator.share) { try { await navigator.share(data); } catch (e) {} return; }
    copy();
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url()); App.toast('Ссылка скопирована ✓'); } catch (e) { prompt('Скопируй ссылку:', url()); }
  }

  App.add({
    id: 'nastroiki', icon: '⚙️', name: 'Настройки', tile: 'установить, поделиться', reader: false,
    view() {
      const rates = [[0.9, '0.9×'], [1.05, '1×'], [1.3, '1.3×']].map(([r, l]) => `<button class="chip${Voice.rate === r ? ' on' : ''}" data-rate="${r}">${l}</button>`).join('');
      const voices = Voice.list().map(v => `<option${v.name === Voice.name ? ' selected' : ''}>${v.name}</option>`).join('');
      const hint = standalone() ? '✓ Приложение уже установлено на этом устройстве.'
        : deferred ? 'Значок появится на главном экране, приложение будет работать без интернета.'
        : isIOS ? 'На iPhone: кнопка «Поделиться» внизу Safari → «На экран „Домой“».'
        : 'Если кнопка не сработает: меню браузера (три точки) → «Установить приложение» или «Добавить на главный экран».';
      return `<h1>⚙️ Настройки</h1>
        <article class="card set"><h3>📲 Установка</h3><p>Поставь «Инструкцию жизни» на телефон или компьютер как обычное приложение.</p>
          <div class="row"><button class="primary big" id="install"${standalone() ? ' disabled' : ''}>📲 Установить</button></div><p class="hint">${hint}</p></article>
        <article class="card set"><h3>🔗 Поделиться</h3><p>Отправь ссылку другу — в мессенджер, почту или куда удобно.</p>
          <div class="row"><button class="primary big" id="share">🔗 Поделиться</button><button class="big" id="copy">📋 Копировать ссылку</button></div></article>
        <article class="card set"><h3>🔊 Озвучка</h3>
          <div class="row">Голос в практиках <button class="big switch${Voice.on ? ' on' : ''}" id="voiceOn">${Voice.on ? 'Вкл' : 'Выкл'}</button></div>
          <div class="row">Скорость <span class="chips" style="margin:0">${rates}</span></div>
          <div class="row">${voices ? `<select id="voiceName">${voices}</select>` : '<span class="note">Русский голос не найден в этом браузере.</span>'}
            <button class="big" id="voiceTest">▶ Проверить</button></div>
          <p class="hint">Голос — встроенный в телефон, работает без интернета. Другие голоса можно добавить в настройках телефона: «Синтез речи».</p></article>
        <article class="card set"><h3>🎠 Меню-карусель</h3>
          <div class="row">Номера у кнопок <button class="big switch${App.cfg.nums ? ' on' : ''}" id="nums">${App.cfg.nums ? 'Вкл' : 'Выкл'}</button></div></article>
        <article class="card set"><h3>⏰ Мой день</h3><div class="row">Подъём в <input type="time" id="wake" value="${App.cfg.wake}"></div>
          <p class="hint">По нему считаются время в «Режиме» и подсказка «Сейчас» на главной.</p></article>
        <article class="card set"><h3>🔠 Размер текста</h3><div class="row"><button class="big" data-fs="-1">A−</button><b>${App.cfg.fs}</b><button class="big" data-fs="1">A+</button></div></article>
        <article class="card set"><h3>🧹 Сброс</h3><div class="row"><button class="big" id="reset">Сбросить отметки и таймер</button></div></article>
        <p class="note">Инструкция жизни · версия 1.2 · не заменяет совет врача.</p>`;
    },
    click(b) {
      if (b.id === 'install') {
        if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => { deferred = null; App.show(); }); }
        else App.toast(isIOS ? 'Safari: «Поделиться» → «На экран „Домой“»' : 'Меню браузера (три точки) → «Установить приложение»');
      }
      else if (b.id === 'share') share();
      else if (b.id === 'copy') copy();
      else if (b.id === 'nums') { App.cfg.nums = !App.cfg.nums; App.saveCfg(); App.show(); }
      else if (b.id === 'voiceOn') { Voice.on = !Voice.on; App.show(); }
      else if (b.dataset.rate) { Voice.rate = +b.dataset.rate; App.show(); }
      else if (b.id === 'voiceTest') Voice.say('Привет! Так я буду читать инструкцию.', { force: true });
      else if (b.dataset.fs) { App.cfg.fs = Math.max(16, Math.min(26, App.cfg.fs + +b.dataset.fs)); App.saveCfg(); App.show(); }
      else if (b.id === 'reset' && confirm('Сбросить отметки практик и таймер окна?')) {
        localStorage.removeItem('life-done');
        App.mods.forEach(m => m.reset && m.reset());
        App.toast('Сброшено');
      }
    },
    change(t) {
      if (t.id === 'wake' && t.value) { App.cfg.wake = t.value; App.saveCfg(); App.show(); }
      if (t.id === 'voiceName') Voice.name = t.value;
    },
  });
})();
