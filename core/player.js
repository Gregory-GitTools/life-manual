// Плеер практик на весь экран: голос ведёт по шагам, кольцо — время шага, шар — дыхание.
// Практика: { id, icon, name, about, steps }. Шаг: t — что сказать, s — секунд;
// дыхательный шаг: br — [вдох, пауза, выдох, пауза] в секундах, n — циклов.
// Player.module({...практики}) — готовый модуль-раздел со списком практик (см. modules/utro.js).
const Player = (() => {
  const box = document.createElement('div');
  box.className = 'player'; box.id = 'player'; box.hidden = true;
  box.innerHTML = `
    <div class="ptop"><b id="pName"></b><span class="count" id="pCount"></span><button id="pClose" aria-label="Закрыть">✕</button></div>
    <div class="phase" id="pPhase"></div>
    <div class="stage">
      <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="4"/>
        <circle id="pRing" cx="50" cy="50" r="46" fill="none" stroke="#ffb54d" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg>
      <div class="orb" id="pOrb"></div><div class="num" id="pNum"></div>
    </div>
    <div class="ptext" id="pText"></div>
    <div class="pbtns"><button id="pPrev" aria-label="Назад">⏮</button><button class="primary" id="pPlay" aria-label="Пауза">⏸</button><button id="pNext" aria-label="Дальше">⏭</button></div>`;
  document.body.append(box);

  const lead = s => Math.min(8, Math.max(3, Math.round(s.t.length / 13)));   // пока звучит вступление к дыханию
  const stepSec = s => s.br ? lead(s) + s.n * s.br.reduce((a, b) => a + b, 0) : s.s;
  const minutes = p => Math.max(1, Math.round(p.steps.reduce((a, s) => a + stepSec(s), 0) / 60));

  const P = { pr: null, i: 0, el: 0, t: 0, on: false, raf: 0, ph: -1, lock: null };
  let audio = null;
  function beep(f = 660) {
    try {
      audio = audio || new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.frequency.value = f; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.start(t); o.stop(t + 0.45);
    } catch (e) {}
  }
  const PHASE = ['Вдох', 'Пауза', 'Выдох', 'Пауза'];
  function open(pr) {
    App.reader.stop();
    P.pr = pr;
    $('pName').textContent = pr.icon + ' ' + pr.name;
    box.hidden = false;
    document.documentElement.classList.add('drum-open');
    history.pushState({ player: 1 }, '');
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => P.lock = l).catch(() => {});
    step(0);
  }
  function close(fromBack) {
    if (box.hidden) return;
    cancelAnimationFrame(P.raf); P.on = false; Voice.stop();
    box.hidden = true;
    document.documentElement.classList.remove('drum-open');
    if (P.lock) { P.lock.release().catch(() => {}); P.lock = null; }
    if (!fromBack) history.back();
    App.show();   // обновить «✓ сегодня»
  }
  function step(i) {
    const steps = P.pr.steps;
    if (i >= steps.length) return finish();
    P.i = Math.max(0, i); P.el = 0; P.ph = -1; P.t = performance.now(); P.on = true;
    const s = steps[P.i];
    $('pCount').textContent = `${P.i + 1} / ${steps.length}`;
    $('pText').textContent = s.t;
    $('pPhase').textContent = s.br ? 'Приготовься' : '';
    $('pPlay').textContent = '⏸';
    Voice.say(s.t);
    cancelAnimationFrame(P.raf); tick();
  }
  function finish() {
    P.on = false; cancelAnimationFrame(P.raf);
    App.markDone(P.pr.id); beep(880);
    $('pText').textContent = 'Готово! Практика отмечена на сегодня.';
    $('pPhase').textContent = '✓'; $('pNum').textContent = ''; $('pPlay').textContent = '↺';
    $('pRing').style.strokeDashoffset = 0; $('pOrb').style.transform = 'scale(1)';
    P.i = P.pr.steps.length;
  }
  function tick() {
    const s = P.pr.steps[P.i], now = performance.now();
    if (P.on) P.el += (now - P.t) / 1000;
    P.t = now;
    const total = stepSec(s), el = Math.min(P.el, total);
    $('pRing').style.strokeDashoffset = String(100 * el / total);
    let scale = 1 + 0.04 * Math.sin(now / 600), num = Math.ceil(total - el);
    if (s.br && el >= lead(s)) {
      // где мы в цикле дыхания
      const cyc = s.br.reduce((a, b) => a + b, 0), inCyc = (el - lead(s)) % cyc, k = Math.min(s.n, Math.floor((el - lead(s)) / cyc) + 1);
      let acc = 0, ph = 0; while (ph < 3 && inCyc >= acc + s.br[ph]) acc += s.br[ph++];
      const p = s.br[ph] ? (inCyc - acc) / s.br[ph] : 1;
      scale = ph === 0 ? 1 + 0.8 * p : ph === 1 ? 1.8 : ph === 2 ? 1.8 - 0.8 * p : 1;
      num = Math.ceil(s.br[ph] - (inCyc - acc));
      const key = k * 4 + ph;
      if (key !== P.ph && el < total) { P.ph = key; Voice.say(PHASE[ph]); }
      $('pPhase').textContent = `${PHASE[ph]} · ${k} / ${s.n}`;
    }
    $('pOrb').style.transform = `scale(${scale})`;
    $('pNum').textContent = num > 0 ? num : '';
    if (P.el >= total) { beep(); return step(P.i + 1); }
    P.raf = requestAnimationFrame(tick);
  }
  $('pPlay').onclick = () => {
    if (P.i >= P.pr.steps.length) return step(0);
    P.on = !P.on; P.t = performance.now();
    $('pPlay').textContent = P.on ? '⏸' : '▶';
    if (!P.on) Voice.stop();
  };
  $('pPrev').onclick = () => step(Math.min(P.i, P.pr.steps.length) - 1);
  $('pNext').onclick = () => step(P.i + 1);
  $('pClose').onclick = () => close(false);
  addEventListener('popstate', () => close(true));

  // раздел со списком практик: карточка — описание, длительность, «▶ Начать», «✓ сегодня»
  function module(m) {
    App.add(Object.assign({
      view() {
        const done = App.doneToday();
        return App.head(m) + m.list.map(p => {
          const id = 'pr-' + p.id;
          App.TEXT[id] = `${p.name}. ${minutes(p)} минут. ${p.about}`;
          return `<article class="card prac" id="${id}">${App.spk(id)}<h3>${p.icon} ${p.name}</h3><p>${p.about}</p>
            <div class="row"><button class="primary big" data-pr="${p.id}">▶ Начать</button><span class="len">≈ ${minutes(p)} мин</span>
            ${done.includes(p.id) ? '<span class="done">✓ сегодня</span>' : ''}</div></article>`;
        }).join('');
      },
      click(b) { if (b.dataset.pr) open(m.list.find(p => p.id === b.dataset.pr)); },
    }, m));
  }

  return { open, close, module, minutes, lead, P };
})();
