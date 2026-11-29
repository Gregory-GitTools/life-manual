package io.github.gregorygittools.lifemanual;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.Locale;

// голос телефона для сайта (перенос из Atlas): в окне приложения (WebView) нет speechSynthesis. Сайт
// (core/voice.js) зовёт LifeSpeech.speak(номер, текст, язык, скорость) — читает голос, выбранный в настройках
// телефона (Samsung, Google); дочитал или сбился — window.lifeSpeechDone(номер, ок). has(язык): "yes" — голос этого языка есть,
// "no" — нет, "wait" — синтезатор ещё не готов
class Speech {
    private final MainActivity act;
    private TextToSpeech tts;
    private boolean ready = false;
    private String[] waiting = null; // фраза, пришедшая до готовности: номер, текст, язык, скорость
    private volatile String current = null; // что читается сейчас

    Speech(MainActivity act) {
        this.act = act;
    }

    private void init() {
        if (tts != null) return;
        tts = new TextToSpeech(act, (status) -> {
            ready = status == TextToSpeech.SUCCESS;
            String[] w = waiting;
            waiting = null;
            if (w != null) {
                if (ready) speak(w[0], w[1], w[2], w[3]);
                else done(w[0], false);
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { if (id.endsWith("#last")) done(base(id), true); }
            @Override public void onError(String id) { done(base(id), false); }
            @Override public void onStop(String id, boolean interrupted) { done(base(id), false); }
        });
    }

    private static String base(String id) { return id.replaceFirst("#[^#]*$", ""); } // номер фразы без номера части

    private void done(String id, boolean ok) {
        if (id.equals(current)) current = null;
        act.runOnUiThread(() -> {
            WebView w = act.getBridge().getWebView();
            if (w != null) w.evaluateJavascript("window.lifeSpeechDone&&lifeSpeechDone(" + org.json.JSONObject.quote(id) + "," + ok + ")", null);
        });
    }

    @JavascriptInterface public String has(String lang) {
        init();
        if (!ready) return "wait";
        int r = tts.isLanguageAvailable(Locale.forLanguageTag(lang));
        return r >= TextToSpeech.LANG_AVAILABLE ? "yes" : "no";
    }

    @JavascriptInterface public void speak(String id, String text, String lang, String rate) {
        init();
        if (!ready) { waiting = new String[] { id, text, lang, rate }; return; }
        tts.setLanguage(Locale.forLanguageTag(lang));
        try { tts.setSpeechRate(Float.parseFloat(rate)); } catch (Exception ignored) { }
        current = id;
        // длинный текст — частями: у синтезатора есть предел длины фразы
        int max = Math.max(500, TextToSpeech.getMaxSpeechInputLength() - 100);
        int n = 0;
        for (int i = 0; i < text.length(); n++) {
            int end = Math.min(text.length(), i + max);
            if (end < text.length()) {
                int cut = Math.max(text.lastIndexOf(". ", end), text.lastIndexOf(" ", end));
                if (cut > i) end = cut + 1;
            }
            boolean last = end >= text.length();
            tts.speak(text.substring(i, end), n == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, new Bundle(), id + (last ? "#last" : "#" + n));
            i = end;
        }
        if (n == 0) done(id, true);
    }

    @JavascriptInterface public void stop() {
        current = null;
        if (tts != null && tts.isSpeaking()) tts.stop();
    }

    void shutdown() {
        if (tts != null) tts.shutdown();
        tts = null;
    }
}
