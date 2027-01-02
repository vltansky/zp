# Карта кода

С какого файла начать. Как части связаны между собой — в [устройстве мира](architecture.md). Все пути проверяет `qa/agentDocs.spec.ts`.

## По задаче

| Задача | Начните с |
| --- | --- |
| [Обмер улицы](street-survey.md), разрез и проверка всех точек | `src/streetSurvey.ts`, `src/streetProfile.ts`, `qa/streetProfile.spec.ts`, `qa/streetSurvey.mjs`, `skills/zp-city/scripts/survey.mjs` |
| Изменить конкретный дом или место | `src/places/index.ts`, затем файл этого места. Контракт — `src/places/place.ts` |
| Лестница или подход к двери | `src/places/entrances/`, `src/entrances.ts`, `src/doorPlan.ts` |
| Школа, вуз и их дворы | `src/edu/index.ts` |
| Хортица | `src/khortytsia/index.ts` |
| Обычные дома: стены, окна, крыши | `src/buildings.ts`, `src/facades.ts`, `src/facadeWalls.ts`, `src/blockFittings.ts`, `src/masonry.ts`, `src/roofline.ts` |
| Витрины и вывески | `src/storefronts.ts` |
| Дороги, тротуары, разметка, грунт | `src/street.ts`, `src/streetBatch.ts`, `src/surface.ts`, `src/groundGrid.ts` |
| Высота, поиск по карте, индекс города | `src/geography.ts` |
| Загрузка и выгрузка ячеек | `src/stream.ts`, `src/streamPolicy.ts` |
| Столкновения | `src/motion.ts`, `src/collisionIndex.ts`, `src/landmark-collision.ts` |
| Ходьба и персонаж | `src/motion.ts`, `src/stride.ts`, `src/standing.ts`, `src/madeMoves.ts`, `src/shoeCheck.ts`, `src/walker.ts`, вид игрока — `src/playerScan.ts`, выбор персонажа — `src/person.ts`, `src/personPanel.ts`, взмах и танец — `src/gesturePose.ts` |
| Машина игрока | `src/vehicle.ts`, `src/handling.ts`, `src/suspension.ts` |
| Цвет машины игрока | `src/carPaint.ts`, `src/colourRow.ts`, [car-paint.md](car-paint.md) |
| Лодки и вертолёт | `src/craft.ts` |
| Полёт лелекой | `src/storkFlight.ts`, `src/relief.ts` (что птица видит под собой и впереди), `src/storkModel.ts`, `src/plumage.ts` |
| Сигарета: рука, дым, кнопки | `src/smoking.ts` (время), `src/cigarette.ts` (вид), `src/smokeBreak.ts` (связь с игрой) |
| Двери, домофоны, подъезд и магазины внутри | `src/doorPlay.ts`, `src/doorways.ts`, `src/indoors/plan.ts`, [doors.md](doors.md) |
| Плавание | `src/swimming.ts`, `src/swimPose.ts`, `src/swimFoam.ts` |
| Поток машин, автобусы, трамваи | `src/traffic.ts`, уклонение от игрока — `src/dodge.ts`, наглые маршрутки — `src/boldVans.ts`, патруль останавливает игрока — `src/patrolStop.ts`, `src/streetFleet.ts`, `src/busNetwork.ts`, `src/trams.ts`, двери трамвая изнутри — `src/tramLeaves.ts`, посадка людей — `src/riders.ts`, `src/trolleyBus.ts` |
| Прохожие | `src/crowd.ts`, `src/footTraffic.ts`, `src/realPeople.ts`, одежда — `src/wardrobe.ts`, `src/scanCloth.ts`, `src/packStraps.ts`, скамейки — `src/manners.ts`, ступени у дверей — `src/doorsteps.ts`, переходы — `src/zebras.ts` |
| Птицы | `src/birds.ts`, `src/birdFlight.ts` |
| «Запоріжсталь» на горизонте | `src/works/skyline.ts`, `src/works/plan.ts` |
| Детская железная дорога | `src/childRail/plan.ts`, `src/childRail/train.ts` |
| Запорожский дуб в Верхней Хортице | `src/oakGlade/plan.ts`, `src/oakGlade/tree.ts` |
| Козаки и «Посвята в козаки» | `src/khortytsia/cossacks.ts`, `src/cossackRite.ts`, `src/cossackCostume.ts` |
| Клавиши, сенсорное управление, меню | `src/control.ts`, `src/menu.ts`, `src/pauseMenu.ts`, `src/padMenu.ts` |
| Занятия пешком: снежки, мяч, двор, рыбалка, крамница | `src/pastimes/`, [pastimes.md](pastimes.md) |
| Карта и обзор сверху | `src/map.ts`, `src/activities.ts`, `src/mapLayer.ts`, `src/overlook.ts` |
| Другие игроки на картах | `src/mapPeople.ts` |
| Интерфейс на экране | `src/cityHud.ts` |
| Мини-игры | `src/games/index.ts` |
| Завдання дня, серія днів | `src/daily/desk.ts`, [daily.md](daily.md) |
| Места с историей на карте и на улице | `src/discover/places.ts`, [discoveries.md](discoveries.md) |
| Свет, тени, отражения | `src/light.ts`, `src/optics.ts`, `src/sunCascade.ts`, `src/shadowCache.ts`, `src/reflections.ts`, `src/lampStreaks.ts` (ночные дорожки фонарей на асфальте и лаке) |
| Дождь, лужи, гроза | `src/rain.ts`, `src/wetness.ts`, `src/storm.ts` |
| Флаги, направление ветра | `src/flagCloth.ts`, `src/breeze.ts` |
| Зима, снег, новогодние украшения | `src/season.ts`, `src/snowCover.ts`, `src/newYear/plan.ts` |
| Ярмарка на День города, `?fair` | `src/cityDay/plan.ts`, `src/cityDay/index.ts`, `src/cityDay/play.ts`, `src/cityDay/hint.ts`, `src/cityDay/people.ts` |
| События на весь город: чекпойнты, состязание в дрифте у «Радуги», приглашения | `src/cityEvents.ts`, `src/rally/rally.ts`, `src/rally/plan.ts`, `src/rally/invite.ts`, `relay/rally.js`, `relay/rallyKinds.js` |
| Режимы с другими людьми: 5 на 5, сніговий бій, пейнтбол ([как добавить](modes.md)) | `src/modes/`, `relay/modes/`, `src/fiveaside/`, `src/snowfight/`, `src/paintball/` |
| Подсказка о новой версии во время игры | `src/newRelease.ts`, `src/districtPacks.ts` |
| Предел самостоятельных перезагрузок вкладки и защита от цикла загрузок | `src/autoReload.ts`, `index.html`, `qa/entryRetry.spec.ts` |
| Английский текст и выбор языка | `src/i18n.ts`, `src/en.ts`, `src/en/`, `src/enStart.ts`, `speak()` в `src/previewClient.js` |
| Звук и радио | `src/citySound.ts`, `src/soundField.ts`, `src/soundScene.ts`, `src/radio.ts`, `src/radioWheel.ts`, `src/radioLogos.ts` (значки станций), `src/radioLevel.ts` (громкость и приглушение под голос) |
| Качество на телефоне и слабых картах | `src/deviceProfile.ts`, `src/frameBudget.ts`, `src/textureCache.ts` |
| Пригласить друга к себе | `src/friendLink.ts`, `src/friendInvite.ts`, `src/friendShare.ts`, `src/lobbyFriend.ts` |
| Как держат телефон, стрелки боком | `src/phoneHold.ts`, `src/joystick.ts` |
| Сетевая игра | `src/multiplayer.ts`, `src/cityWire.ts`, `src/peerCrowd.ts`, `src/peerWarmup.ts`, `src/peerDrive.ts`, `src/peerCollision.ts`, `src/heldPeers.ts`, `src/npcSync.ts`, `src/citySeat.ts`, `src/cityList.ts`, `src/cityServers.ts`, `src/idleSeat.ts`, `src/awayNote.ts`, `src/spawnStreets.ts`, `relay/` |
| Поездки вместе с другими игроками | `src/sharedRide.ts`, `src/ridePlay.ts`, [ride-together.md](ride-together.md) |
| Кнопка «зробити з ChatGPT»: ссылка, текст для чата, окно | `src/aiAssistants.ts`, `src/aiContribute.ts`, [contribute-with-ai.md](contribute-with-ai.md) |
| Первые задания: найти свой дом и школу, проверить, рассказать | `src/firstPlaces.ts`, `qa/firstPlaces.mjs` |
| Запросы игроков из игры | `src/changeRequests.ts`, `src/changeRequestPanel.ts`, `relay/notes.js`, `relay/requests.js` |

## Запуск игры

`src/launch.ts` ждёт жеста и начинает загрузку, `src/startup.ts` и `src/openingStreet.ts` показывают стартовую улицу, `src/main.ts` собирает мир и ведёт кадр. Автономный файл стартует с `src/standalone.ts`. Готовность шейдеров — `src/programReady.ts`, очередь машин и прохожих на телефоне — `src/lifeShaders.ts`.

## Имена файлов в `src/`

Большинство файлов лежит в `src/` без подпапок, поэтому ищите по окончанию имени.

| Окончание | Что внутри |
| --- | --- |
| `*Plan.ts` | Размеры и координаты. Three.js не импортируют, их можно проверять в Node |
| `*Yard.ts`, `*Yards.ts`, `*Court.ts` | Дворы |
| `*Front.ts` | Фасад первого этажа |
| `*Shader.ts`, `*Finish.ts` | Материалы и вид поверхностей |
| `*Atlas.ts` | Общая текстура для многих деталей |
| `*Worker.ts` | Работа вне основного потока |
| `*Cache.ts` | Кеши |
| `*Sound.ts` | Звук одного источника |

`src/meshopt/` — сторонний код, его не правим. Общие типы карты — в `src/types.ts`.

## Сборка

| Файл | Зачем |
| --- | --- |
| `public/` | Манифест веб-приложения для запуска с домашнего экрана |
| `vite.config.mjs` | Веб-версия, `pnpm dev` |
| `faultMap.mjs` | Индекс файлов и строк для ошибок опубликованной сборки |
| `build.mjs` | Автономный `dist/Zaporizhzhia.html` |
| `cityPayload.mjs` | Упаковка карты |
| `districtPayload.mjs`, `districtBuildings.mjs`, `districtGeometry.mjs` | Карта по районам: что грузить сразу, а что рядом с игроком |
| `indexedPayload.mjs` | Повторы в JSON хранятся один раз |
| `ownership.mjs` | Автор, лицензия и адрес кода в начале каждого собранного скрипта |
| `payloadCache.mjs` | Готовая упакованная карта между сборками, пока не изменились данные и код мира |
| `homeSurvey.mjs` | Контуры крыш, которых нет в OSM, и оценочные заборы |
| `openingCity.mjs` | Срез карты для стартовой улицы |
| `townMap.mjs` | Карта другого города вместе с его светофорами, троллейбусной сетью и заборами |
| `aerialPreview.mjs` | Вид сверху на время загрузки |
| `mobileModels.mjs` | Сжатие моделей при сборке и облегчённые варианты для телефона |
| `dracoModels.mjs` | Упаковка геометрии моделей в Draco при сборке |
| `inlineWorker.mjs` | Workers внутри автономного файла |
| `assetCache.mjs` | Список файлов для кеша браузера |
| `retainRelease.mjs` | Файлы прошлых выпусков остаются на сайте, чтобы открытая игра догружалась |
| `shaderComments.mjs` | Убирает из сборки комментарии внутри шейдеров |
| `browserTarget.mjs` | Самые старые поддерживаемые браузеры |
| `changelog.mjs` | `pnpm change` и страница журнала |
| `accountPage.mjs` | Публичная страница удаления аккаунта, имя разработчика и контакт |
| `appLoginPage.mjs` | Страница входа из приложения для Windows и Mac, вторая половина — `desktop/login.mjs` |

## Данные

`data/city.json` — готовая карта, её собирает `data/prepare.py`. Обычно скрипт и результат называются одинаково: `data/hardscape.py` пишет `data/hardscape.json`. Источники и лицензии — в `data/SOURCES.md`, порядок обновления — в [руководстве по данным](data.md).

## Проверки

| Что | Где |
| --- | --- |
| Тесты без браузера, `pnpm test` | `qa/*.spec.ts` |
| Проверки в Chrome, `pnpm qa` | `qa/*.mjs`, список в `qa/scripts.json` |
| Общая основа для проверок в Chrome | `qa/harness.mjs`, `qa/mount.mjs`, `qa/servers.mjs` |
| Наборы ракурсов | `qa/cameras.json`, `qa/*Views.json` |
| Что видели на снимках и сверка с игрой, `pnpm city` | `qa/seen/`, `qa/cityFacts.mjs`, `qa/city.mjs` |
| Чего нет в игре и что решили, `node qa/gapCensus.mjs` | `qa/gapDecisions/`, `qa/gapDecisions.mjs`, [gap-census.md](gap-census.md) |
| Почасовая проверка живой игры и её issue | `qa/liveGuestPhoto.mjs`, `qa/monitorIssue.mjs`, [deploy.md](deploy.md) |
| Тесты данных на Python, в `pnpm test` не входят | `qa/test_*.py` |

Когда какую проверку запускать — в [списке команд](checks.md).

## Остальные папки

| Папка | Что внутри |
| --- | --- |
| `account/` | Локальний вхід Wix, прогрес, резервні копії фото, ролі гравців, реферальні посилання |
| `android/` | Приложение для Android, которое открывает сайт игры, [android.md](android.md) |
| `adr/` | Принятые решения: почему так, что пробовали и когда пересмотреть |
| `assets/` | Модели, текстуры, звук и файлы с лицензиями |
| `changes/` | Одна запись журнала на файл |
| `chat-page/` | Отдельная страница городского чата, вход для администраторов |
| `kpi-page/` | Страница главных показателей для администраторов, код в `src/kpiPage.ts` |
| `desktop/` | Приложение для Windows и Mac, которое открывает сайт игры, [desktop.md](desktop.md) |
| `docs/` | [Указатель](README.md) |
| `ios/` | Приложение для iPhone и iPad, которое открывает сайт игры, [ios.md](ios.md) |
| `relay/` | Сервер сетевой игры на Cloudflare |
| `scripts/` | Сборка без публикации в защищённой ветке, `scripts/packageRehearsal.sh` и `scripts/offlinePackage.sh` |
| `skills/` | Навыки агентов |
| `store/` | Тексты и картинки для Google Play и App Store, [publishing.md](publishing.md) |
| `tools/` | [Замеры восстановления Космоса и Бабурки](../tools/place-trials/README.md), индекс архивных фотографий, `tools/sendChange.mjs` — отправка изменения игрока из ChatGPT |
| `.github/` | Журнал изменений, запрос сборки сайта, запросы игроков, [занятые issue](../skills/zp-github-issues/SKILL.md#2-claim) |
| `.vs/` | Как запустить игру и проверить её руками |

`dist/`, `references/` и `.wix/` в репозиторий не входят.
