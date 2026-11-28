// Озвучка через встроенный синтез речи браузера (на телефоне работает без интернета)
const Voice = (() => {
  const synth = window.speechSynthesis;
  let ru = null;
  const KEY = 'life-voice';
  const st = Object.assign({ on: true, rate: 1.05, name: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  const list = () => (synth ? synth.getVoices() : []).filter(v => /^ru/i.test(v.lang));
  function pick() {
    const vs = list();
    ru = vs.find(v => v.name === st.name) || vs.find(v => /google|milena|yandex|natural/i.test(v.name)) || vs[0] || null;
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
  function say(text, opts = {}) {
    if (!synth || (!st.on && !opts.force)) return;
    if (!opts.queue) synth.cancel();
    const u = new SpeechSynthesisUtterance(clean(text));
    u.lang = 'ru-RU'; if (ru) u.voice = ru; u.rate = st.rate;
    if (opts.onend) u.onend = u.onerror = opts.onend;   // onerror — когда речь прервали
    synth.speak(u);
  }
  return {
    say, clean, list,
    stop: () => synth && synth.cancel(),
    get speaking() { return !!synth && (synth.speaking || synth.pending); },
    get on() { return st.on; },
    set on(v) { st.on = v; save(); if (!v) synth && synth.cancel(); },
    get rate() { return st.rate; },
    set rate(v) { st.rate = v; save(); },
    get name() { return ru ? ru.name : ''; },
    set name(v) { st.name = v; save(); pick(); },
    supported: !!synth,
  };
})();
