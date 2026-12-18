# Спільне місто

Без адреси сервера відкрийте гру у двох звичайних вкладках одного профілю браузера на тому самому сайті (`/zp` та `/zp/`). Натисніть «Грати» в обох і трохи проїдьте вперед, бо старт спільний. Вкладки обмінюються позиціями та повідомленнями через BroadcastChannel. Чат доступний, коли є інший гравець. Дані залишаються в браузері, їх можуть читати й надсилати інші сторінки цього ж походження. Окремі браузери та пристрої потребують сервера.

Перевірка вкладок у Chrome без сервера — `node qa/cityTabs.mjs`. Автономний файл, посилання з ракурсом, QA, режим «Соло» й гра з адресою сервера до цього каналу не долучаються.

Для локальної перевірки сервера потрібні Node 24, pnpm і Wrangler 4. У корені гри виконайте в окремих терміналах

    pnpm dev --port 5193 --strictPort
    npx wrangler@4.59.2 dev --local --config relay/wrangler.toml --port 8787

Відкрийте у двох вікнах http://localhost:5193/zp/?multiplayer=local. Для автоматичної перевірки виконайте `node qa/cityRelay.mjs` і `node qa/multiplayer.mjs`. Друга перевірка зберігає знімки в /tmp. Потрібен Chrome.

Клавіша T відкриває чат. Enter надсилає повідомлення всім, Esc скасовує. Репліка над людиною чи авто зникає через 5 с. Натисніть ім’я у стрічці, щоб вимкнути повідомлення гостя до кінця сеансу. Кнопка «Соло» від’єднує гру. Інші гравці не впливають на зіткнення, рух транспорту та погоду.

## Межі публікації

Після окремого дозволу на запуск оператор має налаштувати захищений Worker, дозволити лише точні адреси сайту в ORIGINS і вказати адресу WSS у тегу `<meta name="zp-relay" content="wss://HOST/">` у head сайту гри. Перевірте обидва маршрути /zp та /zp/ на різних пристроях. Автономний файл, контрольні ракурси та звичайний режим QA не підключаються. Для вимкнення чату встановіть CHAT = "off" і оновіть Worker. Щоб вимкнути гру між пристроями, відключіть маршрут та вилучіть тег.

Усі гості бачать координати й повідомлення одне одного. Сервер не засвідчує особу чи правдивість координат. Обмеження частоти та вимкнення гостя не захищають від повторного входу. Не вмикайте запис повідомлень. Перевірте квоти Free до запуску. Ліміт у 12 з’єднань не гарантує цілодобової роботи. Після вичерпання квоти гра переходить до локального режиму й повторює підключення. Після зміни координат або порядку авто оновіть revision у src/cityWire.ts на обох сторонах.

## Запити змін від гравців

Tab, кнопка «Запросити зміни» в меню або в налаштуваннях відкриває форму. Гравець пише, диктує (Web Speech, українська чи російська) або записує голосове повідомлення (MediaRecorder), чого не вистачає на карті. Можна надіслати лише текст, лише запис або обидва.

Запис: Opus у WebM (Chrome, Firefox, Android) або AAC у MP4 (Safari, iOS) з 24 кбіт/с, до 60 с і до 300 КБ аудіо, з таймером, прослуховуванням, видаленням і перезаписом. Мікрофон і адреса прослуховування звільняються після зупинки, видалення, закриття форми та надсилання. У Safari та будь-якому браузері на iOS диктування вимикається на час запису, бо обидва ділять мікрофон. Код: `src/voiceRecorder.ts`. Гра додає місце: вулицю чи район, режим (пішки чи авто), x і z, широту й довготу.

### Типове сховище: Wix CMS

Без адреси relay гра зберігає запити в CMS сайту Vltansky Com (vltansky.com, siteId ed87627d-f31f-4105-85d2-f001ac93cb0a), колекція `ZpChangeRequests` («ZP change requests»). Клієнт отримує анонімний токен відвідувача (`POST https://www.wixapis.com/oauth2/token` з публічним clientId сайту, не секрет), тримає його в пам’яті до хвилини перед завершенням і один раз оновлює після 401. Потім додає запис через `POST https://www.wixapis.com/wix-data/v2/items`. Поля: text, inputMethod, lang, x, z, lat, lng, heading, mode, vehicleModel, placeLabel (вулиця · район), playerName, status (`new`), userAgent, clientVersion, а з голосовим записом також audioDataUrl (`data:<mime>;base64,...`), audioMime, audioDurationSec, audioSizeBytes. Код: `src/wixRequests.ts`.

Wix відхиляє елемент від 500 КБ (`WDE0009: Document is too large`). Запис до 300 КБ у base64 займає близько 400 КБ, тому вміщується. Якщо запис не вміщується в localStorage без мережі, форма зберігає текст і запис у пам’яті та пропонує повторити.

Права колекції: додавати може будь-хто, читати, змінювати й видаляти лише адміністратор. Анонімний запит читання отримує 403.

Читання: панель Wix → сайт Vltansky Com → CMS → «ZP change requests». Там же змінюйте `status` (наприклад, `done`) і видаляйте тестові записи. Для агентів: `node skills/zp-change-requests/fetch.mjs` з `$WIX_API_KEY` показує нові запити, зберігає голосові записи у файли та змінює статус (див. `skills/zp-change-requests/SKILL.md`).

Мережева помилка, 5xx, 429 або повторний 401 лишають запит у localStorage. Гра повторює надсилання при завантаженні та при відкритті форми. Інші відмови (400, 403) лишають текст у формі з причиною.

Гра не надсилає нічого з `?qa`, `?reference`, `?requests=off` та автономного файлу (`file:`): запит лишається на пристрої. Локальна розробка надсилає в ту саму колекцію. Явний `?requests=<url>` працює й у QA, тому `node qa/changeRequestPanel.mjs` перевіряє форму на підставному relay.

### Relay (не розгорнуто)

Worker приймає `POST /api/change-requests` лише з https://www.vltansky.com, https://vltansky.com і локальних адрес з ORIGINS, з CORS і preflight. Правило Origin для WebSocket не змінилося. Записи зберігає Durable Object `Requests` у SQLite (міграція v2): id, created_at, text, input_method, lang, x, z, lat, lng, heading, mode, vehicle_model, place_label, player_name, status, user_agent, client_version, audio_data_url, audio_mime, audio_duration_sec, audio_size_bytes (наявна таблиця отримує нові стовпці під час запуску). Текст до 2000 символів або порожній з голосовим записом, запис до 300 КБ, тіло до 512 КБ, до 10 запитів з однієї IP за 10 хв (зберігається лише хеш IP).

Запуск після окремого дозволу оператора:

    npx wrangler deploy --config relay/wrangler.toml
    npx wrangler secret put REQUESTS_READ_TOKEN --config relay/wrangler.toml

Перед deploy увімкніть `workers_dev = true` або додайте route у wrangler.toml. Без секрету читання повертає 503. Записи ніколи не доступні без токена:

    curl -H "Authorization: Bearer $TOKEN" "https://HOST/api/change-requests?limit=50"
    curl -H "Authorization: Bearer $TOKEN" "https://HOST/api/change-requests?status=new&before=120"
    curl -H "Authorization: Bearer $TOKEN" -o requests.csv "https://HOST/api/change-requests?format=csv&limit=200"

Відповідь JSON містить `items` від найновіших і `next` для параметра `before`. Сам запис (`audio_data_url`) повертається лише з `?audio=1`, до 20 на сторінку. CSV містить тільки тип, тривалість і розмір запису.

Якщо relay розгорнуто, вкажіть його в тезі `<meta name="zp-requests" content="https://HOST">` в index.html: тоді гра надсилає туди замість Wix. Порожній тег лишає Wix CMS. Для перевірки додайте `?requests=http://127.0.0.1:8787` до адреси гри. Без мережі запит лишається в localStorage цього пристрою, а гра надсилає його, коли сервер стане доступним. Чернетка теж зберігається. Автоматична перевірка: `node --test qa/changeRequests*.spec.ts qa/voiceInput.spec.ts qa/voiceRecorder.spec.ts` (Wix з підставним fetch: `qa/changeRequestsWix.spec.ts`) і `node qa/changeRequestPanel.mjs` (потрібен Chrome).
