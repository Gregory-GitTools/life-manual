// Озвучка (голоса — как в Atlas). Три источника:
//   свой голос (Piper, core/piper.js) — выбран в «Настройках»: звучит одинаково везде и без сети после одной загрузки;
//     текст читается по предложениям, следующее считается, пока звучит текущее; не загрузился — читает встроенный;
//   голос браузера (speechSynthesis) — сразу, без загрузки, на разных устройствах звучит по-разному;
//   голос телефона — в приложении для Android (окно WebView без speechSynthesis): window.LifeSpeech оболочки.
const Voice = (() => {
  const synth = window.speechSynthesis;
  const phone = !synth && window.LifeSpeech;
  let ru = null;
  const KEY = 'life-voice';
  const st = Object.assign({ on: true, rate: 1.05, name: '', piper: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const list = () => (synth ? synth.getVoices() : []).filter(v => /^ru/i.test(v.lang));
  function pick() {
    const vs = list();
    ru = vs.find(v => v.name === st.name) || vs.find(v => /google|milena|yandex|natural|online/i.test(v.name)) || vs[0] || null;
  }
  if (synth) { pick(); synth.onvoiceschanged = () => { pick(); document.dispatchEvent(new Event('voices')); }; }
  // чтобы читалось по-человечески: без эмодзи и звёзд, с полными словами вместо сокращений
  const clean = s => s
    .replace(/[\p{Extended_Pictographic}☀-➿️★]/gu, '')
    .replace(/(\d)\s*°C/g, '$1 градусов')
    .replace(/(\d)\s*ккал/g, '$1 килокалорий')
    .replace(/(\d)\s*г(?!\p{L})/gu, '$1 грамм')       // \b не видит русские буквы
    .replace(/(\d)\s*мин(?!\p{L})/gu, '$1 минут')
    .replace(/(\d)–(\d)/g, '$1 — $2')
    .replace(/\s+/g, ' ').trim();
  const sentences = t => t.match(/[^.!?…]+[.!?…]*\s*/g)?.map(x => x.trim()).filter(Boolean) || [t];

  // --- свой голос ---
  let run = 0, audio = null, busy = false, endNow = null;
  function stopPiper() {
    run++;
    if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); audio = null; }
    busy = false;
    const e = endNow; endNow = null; e?.();
  }
  // onProgress(доля, что качается) — пока голос скачивается; ошибка до первого звука — наружу
  async function piperSay(text, id, opts) {
    stopPiper();
    const my = run, parts = sentences(text), rate = st.rate / 1.05;
    busy = true;
    endNow = opts.onend || null;
    let loading = false;
    const progress = opts.onProgress || ((f, what) => { loading = true; App.toast(`Свой голос: скачивается ${what} — ${Math.round(f * 100)} %`); });
    const make = i => (i < parts.length ? Piper.synth(parts[i], id, rate, progress) : null);
    let next = make(0), blob = await next;
    if (loading) App.toast('Свой голос скачан — дальше без интернета');
    for (let i = 0; blob && my === run; i++) {
      next = make(i + 1);
      next?.catch(() => {});
      await new Promise(done => {
        audio = new Audio(URL.createObjectURL(blob));
        const end = () => { if (audio) URL.revokeObjectURL(audio.src); audio = null; done(); };
        audio.onended = audio.onerror = end;
        audio.play().catch(end);
      });
      blob = my === run ? await next?.catch(() => null) : null;
    }
    if (my === run) { busy = false; const e = endNow; endNow = null; e?.(); }
  }

  // --- голос телефона (приложение для Android) ---
  let phoneId = 0, phoneEnd = null, phoneBusy = false;
  window.lifeSpeechDone = id => {
    if (id !== String(phoneId)) return;
    phoneBusy = false;
    const e = phoneEnd; phoneEnd = null; e?.();
  };

  function builtIn(text, opts) {
    if (phone) {
      const e = phoneEnd; phoneEnd = opts.onend || null; e?.();
      phoneBusy = true;
      try { phone.speak(String(++phoneId), text, 'ru-RU', String(st.rate)); } catch { phoneBusy = false; }
      return;
    }
    if (!synth) return opts.onend?.();
    if (!opts.queue) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU'; if (ru) u.voice = ru; u.rate = st.rate;
    if (opts.onend) u.onend = u.onerror = opts.onend;   // onerror — когда речь прервали
    synth.speak(u);
  }

  function say(text, opts = {}) {
    if (!st.on && !opts.force) return;
    text = clean(text);
    const id = 'voice' in opts ? opts.voice : st.piper;   // opts.voice — послушать другой голос, не выбирая его
    if (id && typeof Piper === 'object') {
      if (synth?.speaking) synth.cancel();
      return piperSay(text, id, opts).catch(() => {
        busy = false; endNow = null;
        App.toast('Свой голос не загрузился — читает встроенный');
        builtIn(text, opts);
      });
    }
    stopPiper();
    builtIn(text, opts);
  }
  function stop() {
    stopPiper();
    if (phone) { const e = phoneEnd; phoneEnd = null; phoneBusy = false; try { phone.stop(); } catch { /* старая оболочка */ } e?.(); }
    else if (synth && (synth.speaking || synth.pending)) synth.cancel();
  }

  return {
    say, clean, list, stop, phone: !!phone,
    get speaking() { return busy || phoneBusy || (!!synth && (synth.speaking || synth.pending)); },
    get on() { return st.on; },
    set on(v) { st.on = v; save(); if (!v) stop(); },
    get rate() { return st.rate; },
    set rate(v) { st.rate = v; save(); },
    get name() { return ru ? ru.name : ''; },
    set name(v) { st.name = v; save(); pick(); },
    get piper() { return st.piper; },
    set piper(v) { st.piper = v || ''; save(); stop(); },
    supported: !!synth || !!phone || typeof Piper === 'object',
  };
})();
