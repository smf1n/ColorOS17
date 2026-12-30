# ColorOS 17 · Find X9 Ultra

Интерактивный прототип оболочки ColorOS 17 в виде Android-приложения.

## Сборка APK

APK собирается автоматически через GitHub Actions при push в `main`.

1. Откройте вкладку **Actions** в репозитории.
2. Дождитесь завершения workflow **Build APK**.
3. Скачайте артефакт `coloros17-debug-apk` — внутри `app-debug.apk`.
4. Установите на устройство (разрешите установку из неизвестных источников).

## Локальная сборка

```bash
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
