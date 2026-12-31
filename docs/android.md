# Приложение для Android

`android/` — небольшая оболочка (Trusted Web Activity). Она открывает https://www.vltansky.com/zp/ в Chrome телефона без панели браузера. Файлов игры внутри нет, поэтому обновления сайта видны без нового APK, а вход, прогресс и мультиплеер общие с Chrome. Без интернета приложение не запускает игру.

## Сборка

Нужны JDK 17 или новее и Android SDK с `platforms;android-36` и `build-tools;36.0.0`. Путь к SDK задаёт `ANDROID_HOME`.

```sh
cd android
./gradlew :app:assembleRelease :app:lintRelease
```

APK появится в `android/app/build/outputs/apk/release/`. Для Google Play соберите `:app:bundleRelease`. Перед каждым новым выпуском увеличьте `versionCode` в `android/app/build.gradle`.

## Кнопка в игре

На Android игра предлагает скачать APK в окне установки и внизу меню паузы (`src/androidApp.ts`). На других устройствах и в самом приложении кнопки нет. Для нового выпуска положите подписанный файл в `public/zaporizhzhia-<версия>.apk` вместо старого и поменяйте `androidVersion`. Совпадение версий проверяет `qa/androidApp.spec.ts`.

## Ключ подписи

Ключа в репозитории нет. Положите в `android/` файлы `zp-release.jks` и `keystore.properties` (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`), git их игнорирует. Без них сборка даёт неподписанный APK, который телефон не установит. С другим ключом установленное приложение не обновится, его придётся удалить и поставить заново.

## Связь с сайтом

Chrome убирает адресную строку, только если `https://www.vltansky.com/.well-known/assetlinks.json` отвечает 200 без перенаправления и содержит отпечаток ключа. Готовый файл — `android/assetlinks.json`, его нужно опубликовать в репозитории сайта. Пока файла нет, игра работает, но сверху видна строка с адресом.

Google Play подписывает приложение своим ключом. После загрузки туда добавьте в `sha256_cert_fingerprints` второй отпечаток из Play Console, первый оставьте для APK.

## Полный экран

Приложение запускается в режиме `standalone`, как установленная с сайта игра: строка состояния телефона остаётся, на весь экран переводит кнопка в игре. Режим `immersive` не включён намеренно: `src/installGame.ts` узнаёт установленную игру только по `display-mode: standalone` и предлагал бы установку внутри приложения.
