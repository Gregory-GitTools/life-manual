// Модуль «Настройки»: установить приложение (на экран или APK для Android), поделиться, озвучка (голоса — как в Atlas),
// время подъёма, размер текста, сброс.
(() => {
  let deferred = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const here = () => App.current && App.current.id === 'nastroiki';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (here()) App.show(); });
  addEventListener('appinstalled', () => { deferred = null; App.toast('Приложение установлено ✓'); if (here()) App.show(); });
  document.addEventListener('voices', () => { if (here()) App.show(); });

  // приложение для Android: последний APK — в выпусках GitHub (app-android/README.md, «Выпуск»)
  const APK = 'https://github.com/Gregory-GitTools/life-manual/releases/latest/download/life-manual.apk';
  const inApp = () => window.LifeApp ? (LifeApp.version() || '?') : '';
  const isAndroid = /android/i.test(navigator.userAgent);
  const MB = n => Math.round(n / 1e6) + ' МБ';

  // голоса: встроенный (браузера или телефона) и свои (Piper); у каждого «Послушать»
  function voiceRows() {
    const row = (id, title, sub) => `<label class="vrow"><input type="radio" name="voice" value="${id}"${Voice.piper === id ? ' checked' : ''}>
      <span class="vtext"><b>${title}</b><small id="vsub-${id || 'base'}">${sub}</small></span>
      <button class="big" data-try="${id}">▶ Послушать</button></label>`;
    const base = Voice.phone ? 'Голос телефона' : 'Голос браузера';
    const baseSub = Voice.phone ? 'сразу, без загрузки; меняется в настройках Android: «Синтез речи»' : 'сразу, без загрузки; на разных устройствах звучит по-разному';
    return row('', base, baseSub) + Piper.VOICES.map(v => {
      const size = Piper.has('piper-' + v.id) ? 'скачан, работает без интернета'
        : `скачается один раз — ${Piper.VOICE_MB} МБ${Piper.engineReady() ? '' : ` и ${Piper.ENGINE_MB} МБ общей части`}`;
      return row(v.id, `${v.name} — свой голос`, `${v.male ? 'мужской' : 'женский'} · ${size} · ${v.license}`);
    }).join('');
  }
  async function tryVoice(b) {
    const id = b.dataset.try, sub = document.getElementById('vsub-' + (id || 'base')), was = sub.textContent;
    const text = 'Здравствуйте! Так я буду читать инструкцию.';
    if (!id) { Voice.stop(); Voice.say(text, { force: true, voice: '' }); return; }
    b.disabled = true;
    try {
      await Piper.synth('Да.', id, 1, (f, what) => { sub.textContent = `Скачивается ${what} — ${Math.round(f * 100)} %`; });
      Voice.say(text, { force: true, voice: id });   // послушать — не выбрать; выбор — кружком
    } catch (e) { sub.textContent = 'Не скачалось: ' + e.message; b.disabled = false; return; }
    b.disabled = false;
    if (here()) App.show(); else sub.textContent = was;
  }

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
      const ver = inApp();
      const voices = Voice.list().map(v => `<option${v.name === Voice.name ? ' selected' : ''}>${v.name}</option>`).join('');
      const hint = standalone() ? '✓ Приложение уже установлено на этом устройстве.'
        : deferred ? 'Значок появится на главном экране, приложение будет работать без интернета.'
        : isIOS ? 'На iPhone: кнопка «Поделиться» внизу Safari → «На экран „Домой“».'
        : 'Если кнопка не сработает: меню браузера (три точки) → «Установить приложение» или «Добавить на главный экран».';
      return `<h1>⚙️ Настройки</h1>
        <article class="card set"><h3>📲 Установка</h3>${ver ? `<p>✓ Вы в приложении для Android, версия ${ver}. Всё новое на сайте появляется здесь само.</p>`
          : `<p>Поставь «Инструкцию жизни» на телефон или компьютер как обычное приложение.</p>
          <div class="row"><button class="primary big" id="install"${standalone() ? ' disabled' : ''}>📲 Установить</button></div><p class="hint">${hint}</p>`}</article>
        <article class="card set"><h3>🤖 Приложение для Android</h3>
          <p>${ver ? 'Новая версия самого приложения (нужна редко — когда меняется оболочка: значок, голос телефона).' : 'Отдельное приложение: в нём читает голос телефона, и оно работает как обычная программа из списка приложений.'}</p>
          <div class="row"><a class="primary big btnlink" id="apk" href="${APK}" download>⬇ Скачать APK</a></div>
          <p class="hint">${isAndroid || ver ? 'Скачанный файл <b>life-manual.apk</b> открой из шторки или «Загрузок» → «Установить». Если Android спросит — разреши установку из этого источника (браузера или «Файлов»).'
            : 'Файл для телефона на Android: открой эту страницу на телефоне или перешли туда файл.'}</p></article>
        <article class="card set"><h3>🔗 Поделиться</h3><p>Отправь ссылку другу — в мессенджер, почту или куда удобно.</p>
          <div class="row"><button class="primary big" id="share">🔗 Поделиться</button><button class="big" id="copy">📋 Копировать ссылку</button></div></article>
        <article class="card set"><h3>🔊 Озвучка</h3>
          <div class="row">Голос в практиках <button class="big switch${Voice.on ? ' on' : ''}" id="voiceOn">${Voice.on ? 'Вкл' : 'Выкл'}</button></div>
          <div class="row">Скорость <span class="chips" style="margin:0">${rates}</span></div>
          <div class="voices">${voiceRows()}</div>
          ${voices && !Voice.piper ? `<div class="row">Голос браузера: <select id="voiceName">${voices}</select></div>` : ''}
          <p class="hint">Свой голос звучит одинаково на компьютере, телефоне и в приложении и читает без интернета.</p>
          ${Piper.bytes() ? `<div class="row"><button class="big" id="voiceDel">🗑 Удалить скачанные голоса (${MB(Piper.bytes())})</button></div>` : ''}</article>
        <article class="card set"><h3>🎠 Меню-карусель</h3>
          <div class="row">Номера у кнопок <button class="big switch${App.cfg.nums ? ' on' : ''}" id="nums">${App.cfg.nums ? 'Вкл' : 'Выкл'}</button></div></article>
        <article class="card set"><h3>⏰ Мой день</h3><div class="row">Подъём в <input type="time" id="wake" value="${App.cfg.wake}"></div>
          <p class="hint">По нему считаются время в «Режиме» и подсказка «Сейчас» на главной.</p></article>
        <article class="card set"><h3>🔠 Размер текста</h3><div class="row"><button class="big" data-fs="-1">A−</button><b>${App.cfg.fs}</b><button class="big" data-fs="1">A+</button></div></article>
        <article class="card set"><h3>🧹 Сброс</h3><div class="row"><button class="big" id="reset">Сбросить отметки и таймер</button></div></article>
        <p class="note">Инструкция жизни · версия 1.7 · не заменяет совет врача.</p>`;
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
      else if ('try' in b.dataset) tryVoice(b);
      else if (b.id === 'voiceDel' && confirm('Удалить скачанные голоса? Выбранный свой голос скачается снова при первом чтении.')) {
        Piper.removeAll().then(() => { Voice.piper = ''; App.toast('Голоса удалены'); App.show(); });
      }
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
      if (t.name === 'voice') { Voice.piper = t.value; App.show(); }
    },
  });
})();
