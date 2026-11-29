# «Инструкция жизни» для Android

Приложение-оболочка (Capacitor 8, перенесена из Atlas): открывает сайт https://gregory-gittools.github.io/life-manual/ во весь экран. Всё, что меняется на сайте, сразу есть и в приложении, его не нужно пересобирать. Пересборка нужна, только если меняется сама оболочка: иконка, разрешения, адрес.

- **Голос.** В окне приложения (WebView) нет голоса браузера — читает голос телефона (`Speech.java`, `window.LifeSpeech`), выбранный в настройках Android «Синтез речи». Свои голоса (Piper) работают и здесь.
- **Разрешения.** Только интернет.
- **Без сети.** После первого открытия сайт берётся из кеша; при самом первом запуске без сети — `www/offline.html`.

## Сборка

JDK 21, SDK и ключ подписи — те же, что у Atlas (`C:\Users\Gregory\Android`, ключ `keys\atlas-release.jks`, пароль — в `android\keystore.properties`, в репозиторий не идёт).

```
cd app-android
npm install
npx cap sync android
cd android
set JAVA_HOME=C:\Users\Gregory\Android\jdk
gradlew assembleRelease
```

APK — `android\app\build\outputs\apk\release\app-release.apk`. Выпуск: поднять `versionCode`/`versionName` в `android/app/build.gradle`, собрать и выложить на GitHub — `gh release create android-<версия> life-manual.apk` (файл обязательно с этим именем: кнопка «Скачать для Android» в «Настройках» берёт `releases/latest/download/life-manual.apk`).

Иконки и заставка — из значка сайта: `python make_icons.py`.
