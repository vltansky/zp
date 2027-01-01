# Приложение для iPhone и iPad

`ios/` — небольшая оболочка на Swift. Она открывает https://www.vltansky.com/zp/ в `WKWebView` на весь экран. Файлов игры внутри нет, поэтому обновления сайта видны без новой версии в App Store. Нужна iOS 16.4 или новее и интернет.

## Чем отличается от сайта

Приложение добавляет к имени браузера `ZaporizhzhiaApp/<версия>`. По нему `src/appShell.ts` узнаёт оболочку:

- входа в аккаунт нет, игра идёт в гостевом режиме (`src/playerSave.ts`). Google не пускает во встроенные страницы, а вход через Google или Facebook потребовал бы ещё и «Войти с Apple»;
- предложения установить игру нет (`src/installGame.ts`);
- в статистике стоит `app=ios`. Relay начнёт сохранять это значение после обновления, до этого пишет `other`. Установки покажет App Store Connect.

Прогресс хранится внутри приложения, с Safari он не общий. Ссылки на другие сайты, в том числе на фонд, открываются в Safari. Микрофон разрешён только странице игры. Снимки уходят в обычное меню «Поделиться».

## Сборка

Нужен Mac с Xcode 26. Без него собирает GitHub Actions, процесс `iOS app` (`.github/workflows/ios.yml`). При каждой правке `ios/` он запускает приложение на симуляторах iPhone и iPad и складывает снимки экрана в артефакты `ios-iphone` и `ios-ipad`, а неподписанный архив — в `ios`. Для сравнения ту же страницу открывает Safari. На настоящий телефон неподписанный архив не установить.

```sh
xcodebuild -project ios/Zaporizhzhia.xcodeproj -scheme Zaporizhzhia -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

## Отправка в App Store Connect

Нужна платная программа Apple Developer. Один раз:

1. В [App Store Connect](https://appstoreconnect.apple.com/) → Users and Access → Integrations создайте ключ команды (Team Key) с ролью Admin. Роль слабее может не дать подписать сборку. Файл `.p8` скачивается один раз.
2. В [Identifiers](https://developer.apple.com/account/resources/identifiers/list) добавьте App ID `com.vltansky.zp`. В App Store Connect создайте приложение с этим же id.
3. В настройках репозитория → Secrets and variables → Actions добавьте секреты:

| Секрет | Что в нём |
| --- | --- |
| `ASC_KEY_P8` | содержимое файла `.p8` целиком |
| `ASC_KEY_ID` | Key ID |
| `ASC_ISSUER_ID` | Issuer ID с той же страницы |
| `APPLE_TEAM_ID` | Team ID из раздела Membership |

Затем на GitHub: Actions → iOS app → Run workflow → ветка `main`, отметьте `upload`. Номер сборки подставится сам. Сборка появится в TestFlight примерно через полчаса. **Эта отправка ещё ни разу не запускалась:** без аккаунта Apple её не проверить.

Перед новой версией поднимите `MARKETING_VERSION` в `ios/Zaporizhzhia.xcodeproj/project.pbxproj`.

Не кладите ключ в репозиторий: он публичный.

## Проверить на телефоне

Симулятор не показывает скорость, звук и микрофон. На симуляторе iPhone город открывается, а на симуляторе iPad 1 января 2027 года трёхмерная графика останавливалась и в обычном режиме, и с `graphics=low`. Safari там за то же время не догрузил город, поэтому причина не ясна. **Сначала проверьте вход в город на настоящем iPad.** Если он падает и там, уберите iPad из поддержки: `TARGETED_DEVICE_FAMILY = 1`. До отправки на проверку поставьте сборку через TestFlight и пройдите: запуск, поворот экрана, звук, голос рядом с другим игроком, снимок и «Поделиться», запрос на изменение с фото, возврат из фона, запуск без сети.
