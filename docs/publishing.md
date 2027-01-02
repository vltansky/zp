# Публикация в Google Play и App Store

Инструкция для владельца или другого агента. Проверено 1 января 2027 года. В магазины ещё ничего не отправлено.

- Тексты и картинки: `store/fastlane/metadata/` (Android и iOS) и `store/fastlane/screenshots/` (iOS). Языки — украинский (основной) и английский.
- Сборка: [Android](android.md), [iPhone и iPad](ios.md).
- Id приложения в обоих магазинах: `com.vltansky.zp`. Категория — игра, приключение. Бесплатно, без рекламы и покупок.

## Что мешает отправить сегодня

| Что | Где нужно | Кто делает |
| --- | --- | --- |
| Аккаунт Google Play Console (разовый взнос) и Apple Developer (ежегодный) | оба | владелец |
| Публичное имя разработчика и почта для связи | оба | владелец называет, агент вписывает в `accountPage.mjs` и `store/fastlane/metadata/ios/copyright.txt` |
| Решения `[…]` в [политике](privacy-policy.md): дата, возраст, основание для статистики, сроки | оба | владелец |
| Проверка удаления аккаунта на пробном аккаунте ([что проверить](account-deletion.md#to-confirm-with-a-throwaway-account)) | Google Play | владелец или агент с доступом к почте |
| 12 тестировщиков на 14 дней подряд | Google Play, личный аккаунт, созданный [после 13 ноября 2023](https://support.google.com/googleplay/android-developer/answer/14151465) | владелец |

[Условия для игроков](terms.md) готовы: игра просит принять их до первого сообщения, голоса, запроса и публичной ссылки на фото, как [требует Google Play](https://support.google.com/googleplay/android-developer/answer/9876937). Страница — `https://www.vltansky.com/zp/terms/`. Имя и почта появятся на ней сами.

Когда имя, почта и решения вписаны, сборка сама опубликует `/zp/privacy/`, а в меню игры появится ссылка на политику. До этого адрес не работает, и магазины отклонят заявку. `/zp/account-deletion/` работает уже сейчас, имя и почта появятся на ней сами.

## Риски отказа

- **Apple 4.2:** приложение должно быть [больше, чем сайт в обёртке](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality). Это главный риск: игра внутри приложения та же, что на сайте. Если откажут, добавьте то, чего нет в Safari: например, вибрацию, Game Center или виджет.
- **Apple 1.2:** для чата нужны фильтр, жалоба, блокировка и контакт. Первые три в игре есть. Там же сказано, что случайному или анонимному чату в App Store не место, а у нас пишут и говорят гости. Если это остановит проверку, отключите чат и голос в приложении по `insideIosApp()`.
- **Чужие названия:** в описании сказано, что проект неофициальный. На скриншотах не показывайте крупно чужие логотипы.
- **Донат:** ссылка на фонд открывается вне приложения, само приложение денег не собирает. Так [требует Apple 3.2.2](https://developer.apple.com/app-store/review/guidelines/#unacceptable).

## Google Play по шагам

1. Play Console → Create app. Название из `title.txt`, язык украинский, Game, Free.
2. Test and release → App integrity → Play app signing. **До первой загрузки** выберите передачу своего ключа из Java keystore и загрузите `android/zp-release.jks` через инструмент PEPK с этой страницы. Тогда те, кто поставил APK с сайта, смогут обновиться, а `assetlinks.json` останется верным. Если Google создаст свой ключ, добавьте его SHA-256 вторым отпечатком в `assetlinks.json` на сайте, иначе сверху появится адресная строка.
3. Соберите `:app:bundleRelease` и загрузите `app-release.aab` в Closed testing. Сейчас это версия 1.0.3, `versionCode` 4. Для следующей загрузки номер нужно поднять.
4. Grow → Store presence → Main store listing: тексты, иконка, баннер, скриншоты из `store/`.
5. Заполните App content по таблице ниже.
6. Добавьте тестировщиков. Через 14 дней нажмите Apply for production.

### App content

| Раздел | Ответ |
| --- | --- |
| Privacy policy | `https://www.vltansky.com/zp/privacy/` |
| App access | All functionality available without special access: вход необязателен |
| Ads | No |
| Content rating | Game. Насилие, страх, секс, азартные игры — нет. Алкоголь и табак — да: персонаж может закурить, на празднике есть пиво. Общение игроков — да, текст и голос. Передача местоположения — нет, видно только место в игре. Покупки — нет |
| Target audience | 13–15, 16–17, 18+. Младше 13 не отмечайте |
| News, Health, Financial features, Government | No / нет таких функций |
| Advertising ID | No |
| Account deletion | `https://www.vltansky.com/zp/account-deletion/` |

### Data safety

Данные собираются, шифруются при передаче, их можно попросить удалить. Данные не продаются. Передачу другим игрокам и публикацию запроса на GitHub начинает сам игрок.

| Данные | Обязательно | Зачем |
| --- | --- | --- |
| Name, Email address, User IDs | нет, только с аккаунтом | Account management, App functionality |
| Photos | нет: фото в запросе, копии снимков | App functionality |
| Voice or sound recordings | нет: голосовая запись в запросе, голосовой чат | App functionality |
| Other in-app messages | нет: чат хранится на сервере | App functionality |
| App interactions, Other user-generated content | да / нет | Analytics, App functionality |
| Crash logs, Diagnostics | да | Analytics |
| Device or other IDs | да: случайный номер браузера на 30 дней | Analytics |

## App Store по шагам

1. Выполните «один раз» из [ios.md](ios.md#отправка-в-app-store-connect) и отправьте сборку.
2. App Store Connect → приложение: тексты и скриншоты из `store/`, категория Games → Adventure и Simulation, цена Free.
3. В Age Rating, App Privacy и App Review ответьте по таблицам ниже.
4. Проверьте сборку через TestFlight на настоящем телефоне, затем Submit for Review.

### App Review и возраст

- Sign-in required: No. Заметки для проверяющего — `store/fastlane/metadata/ios/review_information/notes.txt`. Имя, телефон и почту для связи вписывает владелец.
- Support URL ведёт на страницу политики: там есть почта для связи.
- Encryption: только стандартный HTTPS, ответ уже записан в `Info.plist`.
- Content Rights: игра содержит сторонние материалы, права есть (списки в `assets/*-CREDITS.txt`, карта © OpenStreetMap).
- Age Rating: Alcohol, Tobacco, or Drug Use References — Infrequent. Messaging and Chat — Yes. User-Generated Content — Yes. Advertising, Gambling, Loot Boxes, Unrestricted Web Access, насилие и медицина — No/None. Местоположение игрока не передаётся. Если итог ниже 13+, поднимите его до 13+ вручную. Вопросы Apple меняет: сверьте [список обновлений](https://developer.apple.com/news/upcoming-requirements/).

### App Privacy

Ответы совпадают с `ios/Zaporizhzhia/PrivacyInfo.xcprivacy`. Аккаунта в приложении нет. Tracking — No для всего, Linked to user — No.

| Тип | Зачем |
| --- | --- |
| User ID (нікнейм), Gameplay Content (чат и действия), Audio Data, Photos or Videos, Other User Content | App Functionality |
| Device ID, Product Interaction, Crash Data, Performance Data | Analytics |

## Загрузить из командной строки

Тексты и картинки лежат в формате [fastlane](https://docs.fastlane.tools/). Агенту нужны ключ сервисного аккаунта Google Play и ключ App Store Connect API в JSON. Храните их вне репозитория. Приложения в обеих консолях должны уже существовать. Команды ещё не запускались.

```sh
cd store
fastlane supply --package_name com.vltansky.zp --json_key ~/play.json --metadata_path fastlane/metadata/android --skip_upload_aab --skip_upload_apk
fastlane deliver --app_identifier com.vltansky.zp --api_key_path ~/asc.json --metadata_path fastlane/metadata/ios --screenshots_path fastlane/screenshots --skip_binary_upload
```

Анкеты про возраст, данные и аудиторию заполняются в консоли. Отправку на проверку подтверждает владелец.

## Логотип и иконки

Исходники — `assets/misto-ua-logo.svg` и `assets/misto-ua-icon.svg`. После правки запустите `node tools/appIcons.mjs`: он рисует иконки сайта и всех приложений, иконку и баннер Google Play. Иконка App Store приходит вместе со сборкой.

## Обновить скриншоты

Снимайте локальную сборку с `?qa`, тогда в кадр не попадут другие игроки. Размеры: iPhone 2868×1320, iPad 2752×2064, телефон Android 1920×1080, планшет 2560×1440. Требования [Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) и [Google](https://support.google.com/googleplay/android-developer/answer/9866151). Размеры картинок и длину текстов проверяет `qa/storeListing.spec.ts`.
