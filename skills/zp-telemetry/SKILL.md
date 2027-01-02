---
name: zp-telemetry
description: Read ZP player statistics, funnels, faults and FPS from Cloudflare Workers Analytics Engine, add events for new or changed game and relay behaviour, compare a release before and after, verify telemetry delivery and estimate quota usage. Use for live game analytics, when shipping any game or relay change, after a relay deploy, and for historical PostHog comparisons.
---

# Статистика ZP

Для текущей игры начните с Cloudflare, dataset `zp_events` у Worker `zp-multiplayer`. PostHog годится для истории до перехода 1 января 2027 и старых вкладок. Не складывайте два источника без проверки пересечения. [Метрики и ограничения](../../docs/play-metrics.md).

## Чтение

Из корня ZP выполните `node qa/telemetrySql.mjs`. Выберите период в часах (по умолчанию 24), проверьте SQL через `--print`. Если уже заданы `CLOUDFLARE_ACCOUNT_ID` и `CLOUDFLARE_API_TOKEN`, запускайте запрос напрямую. Иначе используйте действующий вход Wrangler в подоболочке. Пример для единственного аккаунта после сверки Worker:

```bash
(
  set +x
  set -eo pipefail
  CLOUDFLARE_ACCOUNT_ID="$(npx --offline wrangler whoami --json | node -p 'const a=JSON.parse(require("fs").readFileSync(0,"utf8")).accounts; a.length===1?a[0].id:""')"
  test -n "$CLOUDFLARE_ACCOUNT_ID" || exit 1
  CLOUDFLARE_API_TOKEN="$(npx --offline wrangler auth token --json | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).token')"
  export CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_API_TOKEN
  node qa/telemetrySql.mjs volume --hours 24 --json
)
```

При нескольких аккаунтах выберите ID по наличию Worker в панели. Если Wrangler недоступен, нужен токен Account › Account Analytics › Read через окружение. Не выводите токен, не сохраняйте его в файлах и не просите прислать в чат. Ошибка доступа или пустая выборка не доказывают отсутствие игроков.

- `opens` — открытия и достижение города по сборке и устройству. Для общей доли делите суммы, не усредняйте проценты.
- `refused` — по сборкам: запуски, которым хостинг или Cloudflare отказал в файлах, и чем это кончилось ([причина](../../docs/deploy.md#хостинг-временно-отказывает-в-файлах)).
- `faults` — ошибки, включая вход и фото. Старые уведомления PostHog их не видят. `loops` — перезагрузки. Не публикуйте идентификаторы посетителей.
- `fps`, `webgl`, `android` — производительность, потери контекста и запуски приложения.
- `districts` — где игроки проводят время: минуты и посетители по районам города, пешком и за рулём.
- `restarts` — минуты, когда город одновременно потеряли 10 и более игроков, и скорость возвращения. Запускайте через 10 минут после [обновления relay](../../relay/README.md#оновлення-без-узгодження).
- Для своего SELECT сначала выполните `node qa/telemetrySql.mjs slots zp_play`. Сверяйте поля для каждого события с [контрактом](../../src/telemetryWire.ts). Для игроков фильтруйте `blob7='player'`, для квоты учитывайте весь трафик. Используйте `SUM(_sample_interval)` для оценки числа событий. Уникальных пользователей нельзя суммировать между группами.

## Добавить измерение

1. Сформулируйте вопрос, на который ответит событие: дошёл ли игрок до результата, почему не дошёл, сколько ждал. Сначала проверьте имеющиеся события. Частое действие добавьте в сводку (`zp_use`, `zp_play`), не отправляйте его по одному и не отправляйте ничего из кадра.
2. Опишите поле в конце списка своего события в [контракте](../../src/telemetryWire.ts) и в [таблице колонок](../../docs/play-metrics.md#колонки). Номера колонок не переиспользуйте. Не отправляйте имена, текст чата, координаты и адреса.
3. Для повторяемого вопроса добавьте готовый запрос в `qa/telemetrySql.mjs`. Выполните `node --test qa/telemetryWire.spec.ts qa/telemetry.spec.ts`.
4. Сначала [обновите relay](../../relay/README.md#оновлення-без-узгодження) отдельным коммитом, затем отправьте игру: старый Worker отбрасывает неизвестные события и поля.

## Проверить выпуск

До правки сохраните числа за сопоставимый период. После публикации проверьте, что строки новой сборки приходят, и сравните её с прежней по `blob3` (`build`) на тех же устройствах. Смотрите и на `faults`. Отсутствие строк — не ноль ошибок: сначала проверьте доставку. Малую выборку отметьте как предварительную.

## Доставка и квота

Успешный POST /t (204) подтверждает приём пакета. Отдельно проверьте свежие строки SQL по времени и типу события. Пакет может содержать несколько точек. При изменении контракта сначала обновите [Worker](../../relay/README.md), затем клиент.

1. Проверьте распределение по часам UTC. Одиночная проба до запуска может вдвое занизить средний темп. Для короткой истории замените оба 3600 на 600 и сравните полные десятиминутные интервалы. Проверьте паузы между строками и пометьте прогноз как предварительный.

   ```bash
   node qa/telemetrySql.mjs sql "SELECT intDiv(toUInt32(timestamp),3600)*3600 AS bucket, min(timestamp) AS first_seen, max(timestamp) AS last_seen, SUM(_sample_interval) AS points FROM zp_events WHERE timestamp > NOW() - INTERVAL '24' HOUR GROUP BY bucket ORDER BY bucket DESC"
   ```

2. В Cloudflare проверьте подписку и расход за расчётный период по всем наборам аккаунта. Сверьте [условия Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/pricing/). Записи, SQL-запросы и вызовы Worker учитываются отдельно. `volume` оценивает только записи ZP.
3. При отказе Billing API укажите, что удалось проверить. Косвенные признаки — `default_usage_model` и лимиты D1 из GET /accounts/{id}/entitlements в сравнении с [таблицей Cloudflare](https://developers.cloudflare.com/d1/platform/limits/). По ним нельзя определить остаток. Не меняйте подписку без явного разрешения на конкретную покупку.
