# Статистика игры: Cloudflare и PostHog

С 1 января 2027 года игра отправляет события в Cloudflare Workers Analytics Engine: в PostHog кончился месячный лимит. Переключатель — `sinks` в `src/telemetryDelivery.ts`, PostHog можно включить обратно там же. Разделы с HogQL ниже годятся только для старых данных в PostHog. Открытые до переключения вкладки шлют события в PostHog, пока их не перезагрузят.

Главные числа без командной строки — на странице [/zp-kpi](https://www.vltansky.com/zp-kpi/) для администраторов ([устройство](../relay/README.md#показники-для-адмінів)).

## Запросы к Cloudflare

Нужны `CLOUDFLARE_ACCOUNT_ID` и `CLOUDFLARE_API_TOKEN` с правом Account › Account Analytics › Read. Скрипт читает их только из окружения.

```bash
node qa/telemetrySql.mjs                     # список готовых запросов
node qa/telemetrySql.mjs opens --hours 48    # открытия и доля дошедших до города по часам, устройствам и сборкам
node qa/telemetrySql.mjs slots zp_play       # в какой колонке какое поле
node qa/telemetrySql.mjs sql "SELECT ..."    # свой запрос
```

Готовые запросы: `accounts`, `accountfaults`, `players`, `retention`, `retentionaccounts`, `daily`, `match`, `login`, `opens`, `faults`, `webgl`, `fps`, `perfdiag`, `perfwatch`, `perfcheck`, `lobby`, `lobbyexit`, `loops`, `android`, `idle`, `restarts`, `voice`, `funnel`, `builds`, `details`, `ioswebgl`, `androidfps`, `volume`. `--print` показывает SQL без отправки, `--json` отдаёт строки целиком. Данные хранятся три месяца.
Запрос `login` считает по сборке и устройству отметки `zp_use` при уходе со страницы: `login:authenticated` — Wix подтвердил вход после возврата, `login:ready` — профиль доступен, `login:panel` — открылась карточка, `login:recovered` — помог автоматический повтор, `login:ended` — вход закончился сам, игрок остался со своим сохранением. Карточку можно открыть и без нового входа. В `zp_fault` отделены `wix_session`, `wix_profile` и `wix_photos`. Для сеанса и профиля `resource` содержит этап и длительность в секундах. Смена фото профиля: `avatar:photo` — фото сохранено, `avatar:failed` — файл не подошёл или не сохранился.


- База может хранить одну строку за несколько. Число событий — `SUM(_sample_interval)`, сумма поля — `SUM(_sample_interval*doubleN)`. `count()` занижает.
- Игроков отбирает `blob7='player'`. Проверки — `probe`, автоматический браузер — `automation`.
- Пустого значения у чисел нет: пропущенное поле равно 0. Для средних отбирайте `> 0`. Соседи (`near`, `near_full`, `online`) известны только при `city='shared'`.
- JOIN и UNION нет. Несколько событий сводите через `sumIf(..., index1='...')`.
- Текст, который игра не отправляет, сервер заменяет на `other`, неизвестные события отбрасывает (`src/telemetryWire.ts`).

## Разбор ошибок

С января 2027 года `opens` и `loops` считали дошедших до города как `zp_ready` со `stage='city'`. Но `zp_ready` уходит уже после того, как загрузка отметила этап `ready`, поэтому доля всегда была 0. Теперь считается каждое `zp_ready`.

Что добавлено к ошибкам `zp_fault`, чтобы по ним можно было искать причину:

- `detail` у ошибок JavaScript: класс ошибки и файл исходников, например `TypeError src.radio.ts`. Позиция в сжатом файле меняется с каждой сборкой, а файл исходников остаётся. Путь записан через точки, потому что сервер хранит только буквы, цифры, пробел, точку, двоеточие и дефис. Если указатель ещё не загрузился или у строки нет соответствия, остаётся имя части сборки, например `main`. У ошибки без объекта остаётся прежний текст `blank ...`, а имя файла добавляется в конец.
- Указатель `assets/faults-<хеш>.txt` собирает `faultMap.mjs` из скрытых source map, сами карты не публикуются. Страница получает его адрес в `meta[name=zp-faults]` и загружает указатель только после первой ошибки с позицией, около 30 КБ в сжатом виде. Ошибка ждёт указатель не дольше 1,5 с и уходит при закрытии страницы.
- `resource`: у ошибки загрузки файла там по-прежнему тег. В `detail` теперь вид файла ссылки и имя нашего файла без хеша сборки, например `modulepreload main.js`. Чужой адрес записывается словом `foreign`.
- `radio`: прямой эфир не заиграл ни на одной из трёх станций подряд. В `detail` причина последней попытки и станция, которую выбрал игрок: `error 4 live-2`, `error NotSupportedError live-10`, `waiting live-10`, `ended live-1`, `offline live-3`. ` hidden` в конце — вкладка была в фоне. В сборках до 1 января 2027, 21:00 UTC вместо выбранной станции записана последняя: `live-1` там почти всегда означает станцию по умолчанию `live-10`.
- `webgl`: `canvas` или `other`, смотря где пропала картинка, и `shown`: `visible` или `hidden`.
- `wix_sign_in_return` без ошибки: `no member`, если после входа сервер не вернул участника.
- `gpu` у `zp_fault` и `zp_play`: семейство видеочипа, `apple`, `adreno`, `mali`, `powervr`, `nvidia`, `amd`, `intel`, `software`, `other`, `none` или `unknown`. Полная строка видеочипа не отправляется.
- Сборка, устройство, система, этап и время с открытия (`run_ms`) уже были в каждой ошибке.

Новые поля `gpu` и `shown` сервер запишет только после обновления relay: `npx wrangler deploy --config relay/wrangler.public.toml`. До этого сервер их отбрасывает, остальные поля пишутся как раньше. Изменения `detail` работают и со старым сервером.

Запросы для разбора:

- `funnel` — открытия, видимые открытия (`visible_opens` с `shown='visible'`, без скрытых и prerender), город (`reached_city`), первое движение (`first_move`), активная минута (`active60`) и доли `reached_pct` / `visible_pct` / `moved_pct` по сборке и устройству.
- `builds` — ошибки по сборке и виду, последние сверху. Число открытий сборки смотрите в `funnel`.
- `details` — ошибки по виду, подробности, файлу, этапу, системе и видеочипу, с медианой времени с открытия.
- `ioswebgl` — потери картинки на iOS по устройству, видеочипу, этапу и тому, была ли страница скрыта.
- `androidfps` — частота кадров на Android по видеочипу и качеству картинки.
- `perfdiag` — разбор тормозов по сборке, системе, видеочипу, пресету (`preset`: реальный `low`/`medium`/`high` даже при `view='reduced'`) и режиму: средний и медианный FPS, доля `< 20 FPS`, `script_ms`, `render_ms` (время внутри `draw()`), `update_ms` (`script_ms - render_ms`), средние `draws`, `tris_k` и частота подвисаний `hitches_per_min` (кадров `≥ 250 мс` по `stutter_n`). Новые поля записываются после обновления relay.
- `perfwatch` — сводка `zp_perf` (выборка 1 из 4 с `weight=4`) по сборке, системе, видеочипу, уровню `tier` (`standard`/`light`/`software`) и пресету: `fps_avg`, `fps_p10`, `dt_p95_ms`, `gpu_ms` (`EXT_disjoint_timer_query_webgl2`), `shadow_ms`, `probe_ms`, `draws`, `tris_k`, `programs`, `geoms`, `textures`, `heap_mb` и подвисания `≥ 250 мс` / `≥ 500 мс`.
- `perfcheck` — автоматическое сравнение самой свежей сборки с предыдущими сборками в окне по `(os, gpu)` из `zp_play`, `zp_perf` и потерь `webgl`: считает дельты (`d_fps`, `d_slow`, `d_dt_p95`, `d_draws`, `d_tris_k`, `d_hitches`, `d_webgl`) и помечает `REGRESSION`, если FPS упал, `slow_pct` / `dt_p95_ms` / `draws` / `tris_k` / потери контекста выросли.

## Что изменилось в событиях

С января 2027 года событий в несколько раз меньше. Вход, этапы загрузки, первое движение и ошибки по-прежнему приходят по одному.

- `zp_play` — сводка раз в 5 минут и при уходе, отдельно для одиночного и общего города и для каждого качества картинки (`view`). `vehicle` — транспорт, в котором прошла большая часть отрезка, поэтому время по транспорту приблизительное. `near` — среднее за весь отрезок. Вкладка, закрытая системой без события ухода, теряет до 5 минут.
- `zp_lag` — одна загрузка из десяти, сводка раз в 5 минут и при уходе. Умножайте на `weight`.
- `node qa/telemetrySql.mjs rewards --hours 24` — сводки `zp_use` по сборке с поправкой на выборку, не число игроков. В `used` ищите `reward-seen:summary`, `reward-open:list`, `reward-preview:mint`, `reward-equip:time-mint`, `reward-drive:mint` и `reward-restored:mint`. Последнее — сохранённый выбор на старте. Поездка отмечается при сохранении активного времени, короткие поездки могут не попасть. Для номера и района передаётся только категория, без цифр и названия.
- Пропуск VIP или администратора: `pass:late` — сайт не ответил на старте, пропуск пришёл со второй попытки, `pass:unchecked` — сайт не смог проверить роль, игра оставила прежний пропуск и спросит снова.
- `reward-unlock:admin` — пропуск администратора открыл все краски, тюнинг, номер и титулы за время сразу (`unlimited` в `src/playRewards.ts`). Таблица игроков показывает настоящие часы. Сервер города сверяет отделку с ними, поэтому другие увидят её, когда часов хватит.
- Интерес к VIP в `used` у `zp_use`: `vip-look:car-N` — игрок выбрал в лобби закрытую машину VIP (номер как у `chooser:car-N`), `vip-open:car-N` и `vip-open:lobby` — открыл оттуда окно VIP, `vip-fly:stork` и `vip-fly:heli` — взлетел в окраске VIP. Нажатия на закрытую машину в выборе по V не считаются: карточка там неактивна.
- `node qa/telemetrySql.mjs tuning --hours 24` — уникальные браузеры по сборке и модификации. `evaluated` — проверили доступ при загрузке, восстановлении, смене пропуска или достижении порога, даже без открытия меню. `opened` — открыли тюнинг в паузе, `vip_clicks` — перешли к VIP. Для каждого варианта: доступ, примерка, применение и поездка. `body_hood`, `body_stripes` и `rim_chrome` открываются за 45, 75 и 105 минут. Каждая из метрик `body_carbon_eligible` и `rim_cobalt_eligible` учитывает действующие пропуска VIP и админов. `max_sampling` показывает прореживание. Не умножайте на него число браузеров и не суммируйте их между сборками.
- `hold:*` в `used` — как держат телефон, с 2 января 2027. После 20 секунд за рулём: `hold:upright` или `hold:sideways` и то же с управлением: `-stick`, `-pedals`, `-arrows`. `hold:upright-3min` и `hold:sideways-3min` — доехали до трёх минут, `hold:to-sideways` и `hold:to-upright` — повернули телефон по дороге.
- `friend:*` в `used` — приглашение к себе. `lobby-open`, `lobby-shared`, `lobby-copied` — из лобби, `send-shared`, `send-copied` — из города. `opened` — открыли ссылку, `landed` — встали рядом, `not-here` — пригласившего не было, `found-late` — он появился позже, `met` — пригласивший увидел нового игрока рядом. `race-offer-host`, `race-offer-guest`, `race-host`, `race-guest` — предложили и начали гонку.
- `zp_use` — один список использованного (`used`) и показанного (`shown`) при уходе. `zp_exposed` больше нет. Порядок «увидел, потом открыл» неизвестен, раздел 4 работает только для старых сборок. Радио: `radio-volume:0`…`radio-volume:100` — до какой четверти игрок сдвинул ползунок, `radio-dip` — музыка хоть раз притихла под чужой голос, `radio-skip:live-13` — эта станция не заиграла и радио ушло на следующую.
- Персонаж в `zp_use`: `person:open` — открыли окно выбора, `person:body-1`…`person:body-9` — сохранили человека, `person:auto` — вернули выбор игре, `person:same` — закрыли без изменений, `person:kept` — зашли с выбором прошлого раза.
- `zp_open`: повторная загрузка в том же браузере в течение минуты не отправляется, если она не дошла до улицы или города и не прожила 10 секунд. Её число приходит в `repeats` следующего открытия. Все открытия — `SUM(_sample_interval*(1+repeats))`. Если браузер не вернулся, последние повторы потеряны. Вместе с открытием придерживаются его `zp_stage` и `zp_leave`, ошибки — никогда.

## Аккаунты, время по игроку, возвращения и матч

Добавлено 1 января 2027 года. Новые поля и события сервер запишет только после обновления relay: `npx wrangler deploy --config relay/wrangler.public.toml`. До этого relay отбрасывает `zp_account` и `zp_match` целиком и поле `account` у `zp_ready` и `zp_play`, остальные поля пишутся как раньше. Ошибки аккаунта при этом видны: каждая неудача уходит ещё и как `zp_fault` с `issue='account'`, а этот вид relay уже хранит.

**Аккаунты.** `zp_account` — один пункт на шаг входа или регистрации, без почты и ника.
- `step`: `start` — игрок начал вход (Google, Facebook, почта или страница Wix), `ok` — вернулся и вошёл, `fail` — не вышло.
- `way`: `google`, `facebook`, `email`, `wix`. У ошибки окна аккаунта, открытого не после входа, `way='window'`. Удаление аккаунта — `way='delete'`, только `ok` и `fail`. Вход из приложения для Windows и Mac отмечает ещё и `login:desktop` в `zp_use`.
- `reason` у `ok`: `new` — профиль только что создан (регистрация), `member` — профиль уже был. У `fail`: код ответа сервера (`502`), `no member` — после входа сервер не вернул участника, `error` — вход вернулся с ошибкой, `refused`, `approval`, `captcha`, `timeout` или класс ошибки. У ошибки загрузки окна причина начинается с `load `, у ошибки возвращения после входа — с `return `. Успех считается только после того, как профиль создан, поэтому сбой создания профиля 1 января был бы виден как `fail`.
- Запросы: `accounts` — шаги по часу, шагу, способу, причине, сборке и устройству; `accountfaults` — ошибки аккаунта и входа из `zp_fault` (`wix_save`, `wix_sign_in_start`, `wix_sign_in_return`, `account`), они есть и до обновления relay.

**Приглашения.** Запрос `node qa/telemetrySql.mjs referrals --hours 24` читает шаги `ref_*` из тех же колонок `zp_account`. Код приглашения, адрес страницы и ID участника в них не попадают.
- `ref_share` — копирование или передача в системное меню. `ref_landing` — сохранён первый код, повтор, другая ссылка, неверный формат или отказ хранилища. `ref_open=ok` означает HTTP-ответ, сервер молча игнорирует неизвестные коды.
- `ref_session` — гость или уже вошёл. `ref_guest` — показ входа по месту, `ref_start` — начало с кодом. По возвращении `ref_return` сравнивает код с отметкой во вкладке до перехода (один час). `retained` — тот же, `changed` — другой, `lost` — код исчез или истёк. `added` — появился во время входа. Без отметки `unmatched` (код есть) и `unknown` (нет) не доказывают потерю. Если пропали оба хранилища, отделить приглашённых от остальных нельзя.
- `ref_fail` — отказ входа или этап ошибки. `ref_profile` различает новый и существующий профиль. После `ref_initialize` ответ `ref_credit` подтверждает запись (`credited`), отказ или сбой. `existing` возможен при повторе после потери ответа. `unconfirmed` — ответ без известного статуса. `ref_play` — первое положительное время и достижение 600 секунд по серверу.
- Считайте браузеры отдельно на каждом шаге. Группы пересекаются, часть событий не доставляется, повторные открытия и гости без регистрации не равны новым участникам. Для точных итогов сверяйте отчёт владельца по Wix и D1.

- `ref_progress` — гость получил квитанцию (`started`), начал двигаться (`active`), зачтён (`qualified`), повтор (`duplicate`), лимит IP (`limit`), нет IP (`network_missing`), ошибка (`error`), вход (`member`), истечение (`expired`), неверные данные (`invalid`) или неизвестная ссылка (`unknown`).
- `ref_risk` — при зачёте гостя серия (`burst`), повтор сети в течение суток UTC для этой ссылки (`shared`) или первый зачёт (`single`). В `way` отметка движения пригласившего в пределах минуты (`overlap` или `unobserved`). [Как проверить серии](../adr/0009-guest-referrals.md).

**Время по аккаунту.** У вошедшего игрока `zp_play` и `zp_ready` несут `account`: первые 16 знаков SHA-256 от `zp-account:` и ID участника строчными буквами. Ни ID, ни почта, ни ник не отправляются. Ключ один на всех устройствах игрока. Сервер хранит время игры только для приглашённых по ссылке и только пока действует временный VIP, поэтому расширять серверный счёт на всех значило бы писать в базу каждые две минуты за каждого вошедшего. Ключ в уже существующей сводке `zp_play` не добавляет ни запросов, ни событий.
Чтобы узнать ник по ключу, владелец считает тот же ключ для ID участников в хранилище аккаунтов:
```js
const key = async id => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zp-account:' + id.toLowerCase())))]
  .slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
```
Запрос `players` — до 50 аккаунтов с наибольшим временем игры за `--hours`, число дней с игрой (по израильскому времени), первый день, последняя запись и устройства. Гости без входа в него не попадают.

**Возвращения.** `retention` — посетители, дошедшие до города (`zp_ready`), по браузеру (`distinct_id`); `retentionaccounts` — то же по ключу аккаунта. Для каждого дня (по израильскому времени) и устройства: сколько впервые за период дошли до города в этот день и сколько из них вернулись на следующий день (D+1) и через неделю (D+7). SQL Analytics Engine не умеет JOIN, поэтому скрипт берёт одну строку на посетителя и день и считает когорты сам. Берите период от начала данных: `--hours` от 1 января 14:33. Когорта — первое появление в выбранном периоде. D+1 и D+7 пусты, пока следующий день или седьмой день не закончился. Браузер, который очистил хранилище, считается новым посетителем.

**Районы.** `districts` у `zp_use` — активные секунды по семи административным районам 2016 года ([границы](data.md#районы-в-подписи-улицы)): ` voz:0120:0030:0000 dni:0005:0200:0000 `. Числа — пешком, за рулём, пассажиром, ровно по четыре знака: SQL читает их по месту в строке.
- Коды: `voz` Вознесеновский, `ole` Александровский, `zav` Заводской, `kom` Коммунарский, `dni` Днепровский, `kho` Хортицкий, `she` Шевченковский, `out` — за пределами районов. Координаты, улицы и дома не отправляются.
- Район проверяется раз в секунду, пребывание короче половины секунды отбрасывается. Стоянка дольше 30 секунд без ввода не считается, как и в `seconds` у `zp_play`. Сводка уходит, когда страница скрыта или закрыта: вкладка, убитая системой без этого события, теряет своё время.
- Запрос `districts` — минуты, посетители, минуты на посетителя и доли пешком, за рулём и пассажиром по району и устройству. Посетитель считается в каждом районе, где был, поэтому посетителей по районам не складывайте. Место старта тоже даёт время: много минут ещё не значит, что район выбрали.
- Поле лежит в `zp_use`, потому что в `zp_play` заняты все 20 текстовых и 20 числовых колонок.

**Матч.** `zp_match` — одна сводка на игрока за часовой матч на Славутич-Арене, когда матч кончился, начался следующий или страница закрылась или скрылась. Считается время на территории стадиона (площадка под полем, трибунами и площадью вокруг) во время матча, не меньше 5 секунд.

Карточка матча над большой картой пишет в `zp_use` `match-map:<шаг>`: `shown`, `stand`, `ball`, `way`, `close`, `timeout`. Если почти все показы кончаются `close` или `timeout`, карточка не нужна.
- `kickoff` — время начала матча, секунды Unix; `seconds` — секунды на стадионе во время матча; `goals` — голы, забитые, пока игрок был на стадионе.
- `came`: `notice` — игрок нажал путь к арене в уведомлении о событии, `marker` — выбрал матч в списке на карте, `none` — пришёл сам.
- `stand` — был в северной трибуне; `flag` — держал там поднятый флаг; `whistle` — оставался на стадионе, когда матч кончился; `forced` — `yes` при `?matchday`, такие сводки запрос не считает.
- Если вкладку скрыли посреди матча, сводка уходит сразу, и после возвращения начнётся вторая. Поэтому число сводок может быть чуть больше числа зрителей.
- Запрос `match` — по каждому матчу: сводки, средние минуты, доля пришедших по уведомлению и по карте, доля в трибуне, с флагом и до конца, среднее число увиденных голов.

- Дополнительно: `restore <причина>` — не удалось восстановить сеанс вошедшего игрока при открытии игры. Период любого запроса задаётся через `--hours` или `--days`, например `players --days 7`. Без периода `retention` и `retentionaccounts` берут все данные с 1 января 2027 года.

## Колонки

`index1` — имя события. Таблица повторяет `src/telemetryWire.ts`, которым пользуются игра, сервер и скрипт. Новое поле добавляйте в конец своего списка: перестановка смешает старые строки с новыми. Поэтому списки, общие для нескольких событий, не расширяйте.

| Событие | blob | double |
| --- | --- | --- |
| все | 1 `run`, 2 `distinct_id`, 3 `build`, 4 `device`, 5 `os`, 6 `webview`, 7 `traffic` | 1 `run_ms`, 2 `dpr`, 3 `weight` |
| `zp_open` | 8 `nav`, 9 `shown`, 10 `framed`, 11 `tab_seen`, 12 `browser`, 13 `id_storage`, 14 `photo_source`, 15 `referring_domain`, 16 `utm_source`, 17 `utm_medium`, 18 `utm_campaign`, 19 `utm_content`, 20 `utm_term` | 4 `repeats` |
| `zp_stage` | 8 `stage` | — |
| `zp_street` | 8 `graphics` | 4 `retry` |
| `zp_ready` | 8 `stage`, 9 `graphics`, 10 `app`, 11 `account` | 4 `percent`, 5 `starter`, 6 `retry`, 7 `shader_needed_ms`, 8 `shader_other_ms`, 9 `shader_draw_ms`, 10 `shader_left`, 11 `shader_redraws`, 12 `files_ms`, 13 `scene_ms`, 14 `shaders_ms`, 15 `arrivals_ms`, 16 `reveal_ms`, 17 `hidden_ms`, 18 `load_ms` |
| `zp_leave` | 8 `stage`, 9 `graphics`, 10 `lobby_step`, 11 `lobby_go`, 12 `lobby_ready`, 13 `lobby_auto` | 4 `percent`, 5 `starter`, 6 `retry`, 7 `shader_needed_ms`, 8 `shader_other_ms`, 9 `shader_draw_ms`, 10 `shader_left`, 11 `shader_redraws`, 12 `files_ms`, 13 `scene_ms`, 14 `shaders_ms`, 15 `arrivals_ms`, 16 `reveal_ms`, 17 `hidden_ms`, 18 `waited_ms` |
| `zp_started` | 8 `referring_domain`, 9 `utm_source`, 10 `utm_medium`, 11 `utm_campaign`, 12 `utm_content`, 13 `utm_term`, 14 `photo_source`, 15 `photo_visitor`, 16 `app` | — |
| `zp_first_move` | 8 `stage`, 9 `mode`, 10 `photo_source`, 11 `photo_visitor` | — |
| `zp_first_drive` | 8 `stage`, 9 `mode` | — |
| `zp_play` | 8 `referring_domain`, 9 `utm_source`, 10 `utm_medium`, 11 `utm_campaign`, 12 `utm_content`, 13 `utm_term`, 14 `vehicle`, 15 `view`, 16 `city`, 17 `app`, 18 `gpu`, 19 `account`, 20 `preset` | 4 `seconds`, 5 `walk_m`, 6 `drive_m`, 7 `ride_m`, 8 `fps`, 9 `slow_s`, 10 `worst_ms`, 11 `script_ms`, 12 `pixel_step`, 13 `relief`, 14 `near`, 15 `near_full`, 16 `online`, 17 `render_ms`, 18 `draws`, 19 `tris_k`, 20 `stutter_n` |
| `zp_lag` | — | 4 `pongs`, 5 `gaps`, 6 `late`, 7 `expired`, 8 `browser_stalls`, 9 `stalled_pongs`, 10 `network_pongs`, 11 `browser_stall_max_ms`, 12 `stalled_rtt_max_ms`, 13 `network_rtt_avg_ms`, 14 `network_rtt_max_ms`, 15 `rtt_avg_ms`, 16 `rtt_max_ms`, 17 `gap_avg_ms`, 18 `gap_max_ms`, 19 `peer_leaps`, 20 `peer_placed` |
| `zp_use` | 8 `used`, 9 `shown`, 10 `districts` | — |
| `zp_fault` | 8 `issue`, 9 `detail`, 10 `resource`, 11 `stage`, 12 `graphics`, 13 `place`, 14 `city`, 15 `app`, 16 `gpu`, 17 `shown` | 4 `percent`, 5 `starter`, 6 `retry`, 7 `shader_needed_ms`, 8 `shader_other_ms`, 9 `shader_draw_ms`, 10 `shader_left`, 11 `shader_redraws`, 12 `near`, 13 `near_full`, 14 `online`, 15 `peers_10s`, 16 `programs_10s`, 17 `peer_age_s` |
| `zp_killed` | 8 `stage`, 9 `graphics` | 4 `seconds`, 5 `sure` |
| `zp_asset_error` | 8 `asset`, 9 `reason`, 10 `kind` | 4 `status` |
| `zp_connected` | — | 4 `failed_attempts` |
| `zp_reconnect` | 8 `reason` | 4 `code`, 5 `attempts`, 6 `duration_ms`, 7 `room_changed` |
| `zp_join_failed` | 8 `reason` | 4 `code` |
| `zp_disconnect` | 8 `reason` | 4 `code`, 5 `connected_ms` |
| `zp_mission` | 8 `id`, 9 `outcome` | 4 `stars`, 5 `seconds` |
| `zp_rally` | 8 `kind`, 9 `step`, 10 `detail` | 4 `people`, 5 `mine`, 6 `rank`, 7 `lead`, 8 `seconds` |
| `zp_football` | 8 `step`, 9 `detail` | 4 `people`, 5 `queue`, 6 `matches`, 7 `seconds`, 8 `goals`, 9 `assists`, 10 `passes`, 11 `tackles`, 12 `ours`, 13 `theirs`, 14 `idle_s`, 15 `rtt_ms`, 16 `gap_ms`, 17 `fix_cm`, 18 `cheers` |
| `zp_photo_share` | 8 `action`, 9 `format`, 10 `surface`, 11 `link` | — |
| `zp_idle` | 8 `action` | — |
| `zp_chat_confirmed` | — | 4 `sequence` |
| `zp_app_download` | 8 `from` | — |
| `zp_app_first_start` | — | — |
| `zp_account` | 8 `step`, 9 `way`, 10 `reason` | — |
| `zp_match` | 8 `came`, 9 `stand`, 10 `flag`, 11 `whistle`, 12 `forced` | 4 `kickoff`, 5 `seconds`, 6 `goals` |
| `zp_voice_quality` | 8 `lost` | 4 `checkpoint`, 5 `gaps`, 6 `gap_ms`, 7 `dropped`, 8 `unsent`, 9 `silent`, 10 `losses`, 11 `heard_max`, 12 `unheard`, 13 `cushion_ms` |
| `zp_perf` | 8 `preset`, 9 `view`, 10 `gpu`, 11 `tier` | 4 `seconds`, 5 `fps`, 6 `fps_p10`, 7 `dt_p95_ms`, 8 `gpu_ms`, 9 `shadow_ms`, 10 `probe_ms`, 11 `draws`, 12 `tris_k`, 13 `programs`, 14 `geoms`, 15 `textures`, 16 `heap_mb`, 17 `stutter_250`, 18 `stutter_500` |

`zp_hosts` пише сам relay раз на хвилину для кожного міста, де хтось веде рух ([порядок вибору](../relay/README.md#хто-веде-рух-міста)). Спільних полів гравця немає, `blob1` — номер міста. Зміни ведучого за хвилину: `double1` вийшов, `double2` не може вести (вкладку згорнуто, пауза, політ), `double3` замовк, `double4` зустрів іншого ведучого. `double5` — скільки разів ведучий стояв понад 3 с без нової позиції: до 2 січня 2027 кожен такий випадок забирав у нього вулицю. `double6` і `double7` — секунди ведення та слідування. Пауза в русі після зміни ведучого: `double8` кількість, `double9` сума, `double10` найдовша, мс. Готовий запит — `node qa/telemetrySql.mjs hosts`.

# Запросы к PostHog

[Доска ZP](https://us.posthog.com/project/829905/dashboard/2558267) · [SQL](https://us.posthog.com/project/829905/sql).
Запросы для пяти рядов доски. Сверху фильтры по дате, устройству и сборке. Для возвратов фильтруйте только день и сборку первого события, иначе новая версия оборвёт когорту.

Одна загрузка страницы — `properties.run`, один анонимный браузер — `distinct_id`. Для связи с первым диалогом группируйте по паре этих полей. Для повторных визитов оставьте только второе. ID меняется через 30 дней, при недоступном хранилище на каждой загрузке. Сброс, несколько устройств, DNT, GPC и потеря событий смещают оценку. Личных профилей нет. Схема `coverage=1` отделяет новые события от старых. `run_ms` — время от начала навигации, включая фон. Порядок доставки не гарантирован.

У обычного `zp_open` поле `id_storage` показывает результат работы с `zp-analytics`: `created` — новая запись, `reused` — повторное использование, `rotated` — истёк срок, `replaced` — замена повреждённой записи. Ошибки чтения (`read_failed`), записи (`write_failed`) и проверки записи (`verify_failed`, включая гонку вкладок) дают ID запуска. Доля ошибок — число запусков с этими тремя исходами среди запусков с известным результатом. Считайте по паре `distinct_id` и `run`. Старые сборки без поля исключайте. Успешная проверка не гарантирует сохранность между визитами.

Поля `zp_open` о том, как открылась страница: `nav` — тип перехода (`navigate`, `reload`, `back_forward`, `prerender`, `unknown`), `shown` — `visible`, `hidden` или `prerender`, `framed` — страница внутри чужой рамки, `tab_seen` — нашла ли вкладка свою запись в `sessionStorage` (`yes`, `no`, `blocked`). `browser` — семейство браузера без версии: `safari`, `chrome`, `firefox`, `other` (Edge, Opera, Samsung и встроенные браузеры). Поля нужны для разбора повторных открытий: 31.12.2026 у двух игроков на Mac страница открывалась около раза в секунду по полчаса. У одного из них новые поля показали `navigate`, `hidden`, `no`, `no`: это не перезагрузка, а каждый раз новая скрытая страница. Кто её открывает, неизвестно. Такие открытия завышают `zp_open`, поэтому для долей и конверсий исключайте `shown='hidden'`. `reload` с `tab_seen=no` означал бы, что хранилище вкладки не сохраняется и защита от повторной перезагрузки не действует.

Для разбивки по источнику используйте `utm_source`, а при его отсутствии — `referring_domain`. События `zp_open`, `zp_started` и `zp_play` сохраняют источник первого входа в рамках вкладки через `sessionStorage`. Если хранилище недоступно, источник фиксируется на одну загрузку. Поле `referrer` содержит только протокол HTTP(S), хост с портом и путь. Если браузер не передал пригодный адрес, оба поля источника перехода равны `direct`. Из адреса игры берутся только непустые `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` и `utm_term` (до 200 символов каждое), даже при прямом входе.

## Фото и новые игроки

[Открыть SQL в PostHog US](https://us.posthog.com/project/829905/sql). За последние 30 дней считайте уникальные браузеры отдельно в каждом столбце. Один игрок мог и скопировать ссылку, и отправить файл. Не складывайте эти числа.

```sql
SELECT
  uniqExactIf(distinct_id, event='zp_photo_share' AND properties.action='handoff') AS native_sharers,
  uniqExactIf(distinct_id, event='zp_photo_share' AND properties.action IN ('copy_link','copy_caption')) AS link_copiers,
  uniqExactIf(distinct_id, event='zp_photo_share' AND properties.action='publish') AS publishers,
  uniqExactIf(distinct_id, event='zp_open' AND properties.shown='visible') AS photo_visitors,
  uniqExactIf(distinct_id, event='zp_first_move') AS referred_players,
  uniqExactIf(distinct_id, event='zp_first_move' AND properties.photo_visitor='new') AS new_players
FROM events
WHERE timestamp >= now() - INTERVAL 30 DAY
  AND properties.probe='no'
  AND (event='zp_photo_share' OR
       (event IN ('zp_open','zp_first_move') AND properties.photo_source IN ('photo','published')))
```

- `zp_photo_share` фиксирует каждое действие. `attempt` — вызов системного меню, `handoff` — браузер подтвердил передачу, `cancel` и `failed` — отмена и ошибка. Ни один из этих исходов не доказывает публикацию в соцсети. Отдельные действия — `copy_image`, `copy_link`, `copy_caption`, `download` (запрос), `publish` (создание публичной ссылки). Поле `surface` указывает кнопку в игре, а не приложение получателя. `format` — исходный вариант, пост, история или ролик. `link` — тип приложенной ссылки или `none`.
- На `zp_open`, `zp_started` и `zp_first_move` поле `photo_source` относится к текущему входу. Ссылки из альбома помечены `via=photo`, переход через публичное фото — `via=published`. Перенос на телефон через новый QR-код (`via=transfer`) исключён. Старые QR-коды неотличимы от публичных ссылок. Обычная ссылка из меню паузы и адрес, напечатанный на картинке, без метки.
- `photo_visitor=new` означает, что именно при этом входе создана первая запись ID браузера. Возвраты и обновление ID дают `returning`, неизвестный статус — `unknown`. Для `new_players` требуется движение под управлением игрока в той же загрузке. Другая вкладка, перезагрузка до начала игры или потеря метки могут занизить число. На другом устройстве тот же человек может считаться новым. Исторические числа до выпуска восстановить нельзя.

## 1. Вход и поездка

Сравнивайте долю от открытий и абсолютные числа. `zp_started` включает ввод на месте. Первое движение требует 25 см с управлением пешком или за рулём. Этап показывает, где пройден порог. Активная минута в городе суммирует время из отрезков zp_play в одном запуске. `zp_first_drive` — накопленные 10 м за рулём с продольным вводом, включая задний ход, без автобуса и чужой машины с пассажиром. Переход в город сохраняет счётчик. Разные пути запуска не образуют строгую последовательность.

```sql
SELECT device, count() AS opens, sum(ready) AS ready_runs, sum(early) AS street_move,
  sum(city) AS city_move, countIf(early+city>0) AS any_move, sum(driven) AS drives,
  sum(minute_hit) AS active60
FROM (
 SELECT distinct_id, properties.run AS rid, properties.device AS device,
   max(event='zp_ready') AS ready, max(event='zp_first_move' AND properties.stage='street') AS early,
   max(event='zp_first_move' AND properties.stage='city') AS city,
   max(event='zp_first_drive') AS driven,
   max(event='zp_active60') AS minute_hit
 FROM events WHERE timestamp >= today()-INTERVAL 8 DAY
   AND properties.coverage=1 AND properties.probe='no' AND properties.automation='no'
 GROUP BY distinct_id,rid,device
 HAVING countIf(event='zp_open')>0 AND minIf(timestamp,event='zp_open')<today()
)
GROUP BY device
```

## 2. Загрузка

Таблица устройство × последний достигнутый этап. В знаменателе все открытые запуски старше суток. Для доли потерь на этапе делите число потерь на число вошедших именно в этот этап из второго запроса. invite — ожидание жеста, accepted — жест получен, street — стартовый район, city — полный город. Прямой вход пропускает приглашение. Первый уход `zp_leave` может оказаться временным. Повторяйте расчёт с учётом поздних `zp_ready`. Без ухода или явной ошибки причина неизвестна. Игру на улице до готовности показывайте отдельно.

```sql
SELECT device, if(ready,'ready',last_stage) AS bucket, count() AS runs,
 countIf(ready=0 AND hid=1) AS left_unready,
 countIf(ready=0 AND hid=0) AS missing_ready, countIf(ready=1 AND hid=1) AS recovered,
 sum(played) AS street_players
FROM (
 SELECT distinct_id, properties.run AS rid, properties.device AS device,
   if(countIf(event='zp_stage')=0,'open',argMaxIf(properties.stage,toInt(properties.run_ms),event='zp_stage' AND properties.stage NOT LIKE 'lobby-%')) AS last_stage,
   max(event='zp_leave') AS hid, max(event='zp_ready') AS ready, max(event='zp_first_move' AND properties.stage='street') AS played
 FROM events WHERE timestamp>=today()-INTERVAL 8 DAY AND properties.coverage=1
   AND properties.probe='no' AND properties.automation='no'
 GROUP BY distinct_id,rid,device
 HAVING countIf(event='zp_open')>0 AND minIf(timestamp,event='zp_open')<now()-INTERVAL 1 DAY
)
GROUP BY device,bucket
```

```sql
SELECT properties.device, properties.stage, uniqExact(properties.run) AS entered
FROM events WHERE event='zp_stage' AND properties.coverage=1
 AND properties.probe='no' AND properties.automation='no'
 AND timestamp>=today()-INTERVAL 8 DAY AND timestamp<now()-INTERVAL 1 DAY
GROUP BY properties.device,properties.stage
```

Стартовый экран отправляет `zp_stage` с именами `lobby-open`, `lobby-early` (телефон начал загрузку до касания), `lobby-place` (место выбрано), `lobby-weather`, `lobby-ready` (город готов раньше игрока), `lobby-hidden` (город догрузился в скрытой вкладке, в том числе по ссылке без стартового экрана; запрос `hidden`) и `lobby-go` (последняя кнопка). `lobby-press-fast`, `-300`, `-1000`, `-3000` — самый долгий ответ на нажатие в миллисекундах, где браузер умеет его мерить. Сводка: `node qa/telemetrySql.mjs lobby`. Ожидание после кнопки — `run_ms` у `zp_ready` минус `run_ms` у `lobby-go`. Время, пока игрок выбирает, с 1 января 2027 года не входит в поля `*_ms` ниже. Со 2 января 2027 года `zp_leave` без выборки записывает состояние стартового экрана: `lobby_step` (`place`, `sky` — погода, `garage` — транспорт, `wait` — вход уже выбран), `lobby_go` (1, если игрок нажал «Поїхали»), `lobby_ready` (1, если город был готов) и `lobby_auto` (1, если игра вошла сама), `lobby_who` (`new` — первый визит, `back` — игрок уже был). Для входа без стартового экрана эти поля пусты. Сводка: `node qa/telemetrySql.mjs lobbyexit`. Сама игра входила только в сборках первой половины 2 января 2027 года, с тех пор `lobby_auto` всегда 0.

Поля `files_ms` (до 72 %), `scene_ms` (72–91 %), `shaders_ms` (92–94 %), `arrivals_ms` (95–97 %) и `reveal_ms` (от 98 %) в `zp_ready` и `zp_leave` показывают, на что ушло время загрузки города. Считается только открытая страница, фон отдельно в `hidden_ms`. `load_ms` и `waited_ms` включают фон. Поля нет, если шаг не начался. В `zp_leave` последний шаг не закончен: его время — сколько игрок ждал, а не сколько шаг длится. С 1 января 2027 года экран во время сборки шейдеров идёт от 92 до 97 % по мере их запуска, а `percent` и шаги по-прежнему считают её шагом 94 %, поэтому `shaders_ms` сравним со старыми сборками. Смена сезона, языка или ярмарки перезагружает страницу без `zp_leave`: это не уход.

```sql
SELECT properties.os AS os, properties.webview AS webview, event, count() AS runs,
 median(toFloat(properties.files_ms)) AS files, median(toFloat(properties.scene_ms)) AS scene,
 median(toFloat(properties.shaders_ms)) AS shaders, median(toFloat(properties.arrivals_ms)) AS arrivals,
 median(toFloat(properties.reveal_ms)) AS reveal
FROM events WHERE event IN ('zp_ready','zp_leave') AND properties.device='phone' AND properties.files_ms IS NOT NULL
 AND properties.probe='no' AND properties.automation='no' AND timestamp>now()-INTERVAL 1 DAY
GROUP BY os,webview,event ORDER BY os,webview,event
```

`zp_idle` описывает бездействующих на почти полном сервере: `ask` — вопрос «Ви ще тут?», `away` — перевод на сервер ожидания, `back` — возвращение. На любом сервере `leave` — выход из общего города через 15 минут без действий, `return` — возвращение по нажатию. `still-N` — игрок в сети и не трогал игру N минут, первая отметка через 3 минуты, следующие раз в 5 минут. `ride-N` — то же в движущейся общей поездке. `still-18` и больше означает, что место не освободилось. Готовый запрос: `idle`. Каждый перевод и каждое возвращение дают ещё одно `zp_connected`, поэтому вычитайте их из числа входов.

## 3. Ресурсы и чат

Карта и текстуры сообщают об окончательной ошибке после повторов. Для карты с `reason='http'` поле `status` хранит код ответа, 429 — лимит запросов хостинга. Отказ входного файла или самой страницы сюда не попадает: статистика ещё не запущена. Событие DOM может означать и временный сбой. Категории могут пересекаться. URL, исключения, ник, текст, координаты и сетевые ID не отправляются. Подтверждение означает ответ сервера отправителю. Локальные вкладки, отметки маршрута, отказ и таймаут без ответа не считаются. Поздний ответ считается, пока запрос ещё ожидается. Старое `zp_use/chat` — только попытка за запуск.

```sql
SELECT properties.device, properties.build, properties.asset, properties.reason,
 uniqExact(properties.run) AS affected
FROM events WHERE event='zp_asset_error' AND properties.probe='no' AND properties.automation='no'
 AND timestamp>=today()-INTERVAL 7 DAY
GROUP BY properties.device,properties.build,properties.asset,properties.reason ORDER BY affected DESC
```

```sql
SELECT toDate(timestamp) AS day, uniqExact(tuple(properties.run,properties.sequence)) AS messages,
 uniqExact(distinct_id) AS senders, uniqExact(properties.run) AS sending_runs
FROM events WHERE event='zp_chat_confirmed' AND properties.probe='no' AND properties.automation='no'
 AND timestamp>=today()-INTERVAL 7 DAY GROUP BY day ORDER BY day
```

## 4. Возможности

Показ означает пересечение кнопки с экраном хотя бы наполовину. После готовности проверяем также центр кнопки. Это приближение, смена перекрытия без закрытия диалога может остаться незамеченной. Клавиши обходят кнопки. Отчёт по первому открытию за запуск, отдельно открытия без предшествующего показа. Для заданий успех — хотя бы одно завершённое задание, для фото — сохранение, для поиска и карты — переход, для чата — подтверждение. Остальные `zp_use` показывают охват без вывода об успехе (лимит 80 сочетаний за запуск).

```sql
SELECT feature, countIf(seen>0) AS exposures,
 countIf(seen>0 AND opened>=seen) AS opened_after_view,
 countIf(seen>0 AND opened>=seen AND finished>=opened) AS completed,
 countIf(opened>0 AND (seen=0 OR opened<seen)) AS direct_opens
FROM (
 SELECT rid, feature, minIf(ms,kind='show') AS seen, minIf(ms,kind='open') AS opened,
   maxIf(ms,kind='finish') AS finished
 FROM (
  SELECT properties.run AS rid, toInt(properties.run_ms)+1 AS ms,
   multiIf(event='zp_exposed',properties.feature,event='zp_chat_confirmed','chat',
    event='zp_mission','games',properties.feature IN ('open','travel'),properties.choice,
    properties.feature) AS feature,
   multiIf(event='zp_exposed','show',event='zp_chat_confirmed' OR
    (event='zp_mission' AND properties.outcome='done'),'finish',
    event!='zp_use','ignore',properties.feature IN ('open','games') OR
    (properties.feature='photo' AND properties.choice='open'),'open',
    properties.feature='travel' OR (properties.feature='photo' AND properties.choice='saved'),'finish','ignore') AS kind
  FROM events WHERE timestamp>=today()-INTERVAL 7 DAY AND properties.coverage=1
   AND properties.probe='no' AND properties.automation='no'
   AND event IN ('zp_exposed','zp_chat_confirmed','zp_mission','zp_use')
 )
 WHERE feature IN ('chat','games','search','map','photo') GROUP BY rid,feature
)
GROUP BY feature
```

## 5. Возвращение D1 и D7

Когорта — первый наблюдаемый день игры в новой схеме, включая уже знакомые браузеры. Возврат — движение в точный календарный день проекта, без требования той же сборки. Пропускайте неполные дни. В первую неделю показывайте пустое значение D7. Если первый день сбора неполный, исключите его при сравнении.

```sql
SELECT cohort, count() AS browsers,
 if(cohort+1<today(),countIf(has(days,cohort+1))/count(),NULL) AS d1,
 if(cohort+7<today(),countIf(has(days,cohort+7))/count(),NULL) AS d7
FROM (
 SELECT distinct_id, min(toDate(timestamp)) AS cohort, groupUniqArray(toDate(timestamp)) AS days
 FROM events WHERE properties.coverage=1 AND properties.probe='no' AND properties.automation='no'
  AND event IN ('zp_first_move','zp_first_drive')
 GROUP BY distinct_id
)
WHERE cohort>=today()-INTERVAL 28 DAY AND cohort<today()
GROUP BY cohort ORDER BY cohort
```

## 6. Потеря картинки и число игроков рядом

`near` — сколько других игроков нарисовано в пределах 160 м, `near_full` — сколько из них нарисовано полной моделью (на телефоне не больше четырёх, на компьютере не больше шести, остальные стоят в общих партиях машин и прохожих, `src/peerCrowd.ts`; лодки и вертолёты сюда не входят), `online` — сколько других игроков в городе. В `zp_play` это среднее за отрезок, в `zp_fault` — значение последнего кадра. Вне общего города этих полей нет, а отрезок `zp_play` относится либо к одиночной игре, либо к общему городу. Ноль означает, что рядом никого не было. Координаты и имена не отправляются.

При потере картинки (`issue='webgl'`) `zp_fault` дополнительно отправляет, что появилось перед ней (`src/pictureClues.ts`): `peers_10s` — сколько игроков вошло в радиус 160 м за последние 10 секунд, `peer_age_s` — сколько секунд прошло с последнего такого появления, `programs_10s` — сколько шейдеров добавилось за 10 секунд, `place` — id ближайшего места из `data/city.json`. Игрок, который сменил машину или телепортировался, считается появившимся заново. До первого кадра в городе этих полей нет. Большие `programs_10s` или маленький `peer_age_s` сами по себе причину не доказывают: у `zp_play` таких полей нет, поэтому сравнивайте потери между собой и со сборками до и после правки.

Сравнивайте потери на минуту игры, а не их число: в толпе проводят разное время. Повторная потеря на той же странице не записывается. Сборки до 31 декабря 2026 года этих полей не отправляли, поэтому попадают в `solo or old build`. Связь с толпой не доказывает причину: сравните её отдельно по `os` и `build`. Учитывайте и время с открытия города: в первые две минуты картинка теряется чаще, а толпа обычно стоит именно у места старта. 31 декабря на айфонах потерь в минуту при пяти и более соседях было в 4,5 раза больше, чем в одиночестве, а после поправки на это время — примерно в 2 раза (95 % интервал 0,95–4,1). Время с открытия — `run_ms` события минус `run_ms` события `zp_ready` той же загрузки. Потери до `zp_ready` считайте отдельно: их на айфонах больше половины, и других игроков там ещё нет.

```sql
SELECT multiIf(properties.near IS NULL,'solo or old build',toFloat(properties.near)<1,'0',
   toFloat(properties.near)<5,'1-4',toFloat(properties.near)<15,'5-14','15+') AS nearby,
 countIf(event='zp_fault' AND properties.issue='webgl') AS losses,
 sumIf(toFloat(properties.seconds),event='zp_play')/60 AS minutes,
 100*losses/minutes AS losses_per_100_min
FROM events WHERE event IN ('zp_play','zp_fault') AND properties.device='phone' AND properties.coverage=1
 AND properties.probe='no' AND properties.automation='no' AND timestamp>=now()-INTERVAL 1 DAY
GROUP BY nearby ORDER BY nearby
```

### Голосовой чат

В `zp_use` по полю `used` проверяйте `voice-limited:` (ограничена громкость входящего пакета), `voice-engine-dip:` (приглушён мотор во время поездки), `radio-dip:`, `voice-mute-save:ok`, `voice-mute-save:failed` и `voice-mute-restored:` (загружен непустой список комнаты). Каждая отметка приходит не больше раза за запуск. Это не число пакетов или игроков. Пример фильтра: `blob8 LIKE '% voice-limited: %'`. Сравнивайте сборки отдельно. Эти отметки не содержат аудио, номеров гостей или комнат.

После обновления публичного Worker проверьте `voiceV2:true` в welcome. Событие `zp_voice` отправляется каждые 60 активных секунд и при скрытии страницы или отключении. Поля накапливаются в рамках запуска. Старые клиенты и сервер без поддержки новой версии не дают данных о голосе.

```sh
node qa/telemetrySql.mjs voice --hours 12 --print
node qa/telemetrySql.mjs voice --hours 12
```

Отчёт использует максимум каждого накопительного счётчика по запуску. Не складывайте строки разных интервалов. `runs` — запуски с полученным отчётом, `nearby` — среди них хотя бы 10 секунд с другим игроком ближе 100 м по последним позициям. `two_way` — из них запуски, где за одни 30 с в каждом направлении было хотя бы 9 кадров по 60 мс. `two_way_pct` — доля среди `nearby`. Это признак обмена, он не подтверждает разговор с одним человеком. В выборке `sampled` отмечены запуски с весом выше единицы. Умножать число уникальных запусков на этот вес нельзя. Короткие сессии и потерянные отчёты могут смещать оценки.

Колонки шагов считают запуски с событием, а не число пакетов. `shown` — кнопка видна при проверке, `hint` — появилось приглашение, `listening` — сервер подтвердил подписку, `attempt` — нажатие «Говорити», `granted` — получена дорожка, `ready` — подключён обработчик, `sent` — пакет ушёл, `forwarded` — сервер отправил его хотя бы одному слушателю, `received` — получен пакет, `played` — звук поставлен в очередь воспроизведения. Это не доказывает, что пользователь его услышал. В `entry` хранится первый способ подключения, в `failure` — категория последней ошибки. С 2 января 2027 года отказ в доступе делится: `dismissed` — запрос браузера закрыт без ответа, `blocked` — сайт заблокирован в браузере, `system` — микрофон не даёт система, `denied` — браузер не назвал причину (Safari, Firefox). В прежних сборках всё это `denied`. До правки, за 3 дня, отказ получили 254 из 675 человек, и 203 из них микрофон так и не включили. Восстановление — запуск, где есть и отказ, и `granted`. Содержимое голоса и имена собеседников не отправляются.

`zp_voice_quality` приходит рядом с `zp_voice`, только если что-то изменилось, и тоже копится в рамках запуска: `gaps` и `gap_ms` — речь прервалась на полуслове и сколько это длилось, `dropped` — пакеты выброшены, потому что отставание превысило 1,2 с, `cushion_ms` — наибольший запас воспроизведения, `unsent` — пакеты не ушли из-за забитого соединения, `silent` — микрофон 6 с не дал звука, `losses` и `lost` — микрофон выключился не игроком (`blur`, `hidden`, `connection`, `audio`, `device`), `heard_max` — сколько человек слышали говорящего, `unheard` — сколько раз сервер ответил, что не слышит никто. Запрос: `node qa/telemetrySql.mjs voicequality --hours 24`. Долю сыгранных кадров считайте как `played/received` из `zp_voice`: 1–2 января 2027 года она была 0,86–0,94. Тишину из отставшей очереди новая сборка пропускает намеренно, поэтому доля не дойдёт до 1.

### Поліція та грабіжники

`node qa/telemetrySql.mjs creator --hours 24` считает уникальных игроков на каждом шаге из `zp_use`. Показ — открыта доска заданий, вход — открыто окно игры, проба — запуск примера. Прямые ссылки могут обойти доску. Сравнивайте шаги создания (редактор, метка, проверка обеих ролей, публикация) отдельно от игры по ссылке и из каталога. Это независимые аудитории, порядок шагов не гарантирован. В error_reports входят сводки с ошибками каталога.

`node qa/telemetrySql.mjs goldruns --hours 24` показывает исходы и длительность из `zp_mission` по роли и источнику (demo, test, community). Сопоставьте старты с количеством игроков и завершениями. Повтор в тот же день не означает возврата на следующий. В статистику не отправляются названия, ключи игроков, координаты или содержимое заезда.
