package io.github.gregorygittools.lifemanual;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

// окно — сайт «Инструкции жизни» (capacitor.config.json: server.url), обновляется вместе с сайтом.
// В окне приложения (WebView) нет speechSynthesis — читает голос телефона (Speech, window.LifeSpeech).
// LifeApp.version() — версия приложения для «Настроек» сайта
public class MainActivity extends BridgeActivity {
    private Speech speech;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        speech = new Speech(this);
        getBridge().getWebView().addJavascriptInterface(speech, "LifeSpeech");
        getBridge().getWebView().addJavascriptInterface(new AppJs(), "LifeApp");
    }

    @Override
    public void onDestroy() {
        speech.shutdown();
        super.onDestroy();
    }

    private class AppJs {
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }
    }
}
