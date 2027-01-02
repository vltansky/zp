# Як долучитися до гри

Це відкрита гра про Запоріжжя, і робити її можна разом. Потрібні не лише програмісти: спогад про двір або фото вивіски теж допомагають.

[In English](#in-english)

## Оберіть свій шлях

| Що ви хочете | Що робити |
| --- | --- |
| Розповісти про помилку чи ідею | У [грі](https://www.vltansky.com/zp/) натисніть `I` і напишіть. Або створіть [issue](https://github.com/vltansky/zp/issues) |
| Змінити щось без коду й GitHub | [Зробити зміну з ChatGPT](docs/contribute-with-ai.md) |
| Написати код самому або зі своїм ШІ-агентом | Читайте далі |
| Повідомити про вразливість | Не пишіть про неї в issue. Скористайтеся [формою на сторінці безпеки](https://www.vltansky.com/zp/security/#report) |
| Запитати чи познайомитися | [Спільнота в Telegram](https://t.me/gta_zp) |

## З чого почати

Задачі з описом мають мітку [`agent-ready`](https://github.com/vltansky/zp/issues?q=is%3Aissue+is%3Aopen+label%3Aagent-ready+no%3Aassignee). За посиланням лише ті, які ще ніхто не взяв. Напишіть в issue, що беретеся, щоб двоє не робили те саме.

Найлегше почати з одного місця, яке ви добре знаєте: будинку, вивіски, двору. Нову механіку, зміну рушія чи іншу велику роботу спершу опишіть в issue. Так ви не витратите вечір на те, що не підійде.

## Запустити гру

Потрібні Node.js 24, pnpm 9.15.3 і браузер із WebGL 2. Ключі й паролі не потрібні.

Зробіть [форк](https://github.com/vltansky/zp/fork), а клонуйте основний репозиторій: перевірки порівнюють вашу роботу з його `main`.

```sh
git clone https://github.com/vltansky/zp.git
cd zp
git remote add fork https://github.com/<ваш-логін>/zp.git
git switch -c my-change
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Відкрийте адресу з термінала, вона закінчується на `/zp/`.

Який файл відкрити, підкаже [карта коду](docs/source-map.md). Що вже відомо про місце, дивіться в [нотатках](docs/places/README.md). Частина документів російською, писати можна українською.

## Що ми приймаємо

- **Запоріжжя літа 2015–2016 років.** Для будівель годяться фото будь-якого року, для вивісок, вітрин і реклами потрібні знімки 2016 року.
- **Лише те, що було насправді.** Назвіть джерело: фото, карту чи власний спогад. Чого не знаєте, те лишіть порожнім і напишіть про це.
- **Без чужих фото й моделей у репозиторії.** На фото дайте посилання. Для моделі, текстури чи звуку потрібна ліцензія, яка дозволяє їх використати, і запис про джерело.
- **[Нічого пов’язаного з Росією](docs/no-russian-content.md)** в кадрі, тексті та звуці, навіть якщо воно є на старому знімку.
- **Нічого про військові об’єкти, критичну інфраструктуру, руйнування й теперішній стан міста.** Це стосується й issue та описів.
- **Без особистих даних, паролів і ключів.**
- **Текст в інтерфейсі** українською через `tr()` і з [англійським перекладом](docs/english.md).

Решта правил коду в [AGENTS.md](AGENTS.md). Розділи про push у `main`, `pnpm land`, публікацію, сервер і статистику гравців стосуються лише мейнтейнерів.

## Перевірити

```sh
pnpm check --near --build
```

Команда перевіряє типи, найближчі тести й збірку. Запустіть також тест того, що змінили: `node --test qa/назва.spec.ts`. Потім відкрийте гру й подивіться на зміну самі.

Якщо зміну видно, зробіть знімки до і після з одного місця. `pnpm gate:plan` покаже, чи потрібно щось іще. `pnpm qa:ci` не запускайте, вона для мейнтейнерів. Довгі перевірки, на які не вистачає часу чи комп’ютера, зробимо ми, просто напишіть, чого не запускали.

Якщо тест упав, не вимикайте й не послаблюйте його. Не зрозуміло, чому він падає? Напишіть про це в pull request.

## Запис для гравців

Автоматична перевірка pull request дивиться на кожен коміт, що змінює гру.

- **Гравець помітить зміну:** виконайте `pnpm change "Коротко українською, що змінилося для гравця."` і додайте створений файл у той самий коміт.
- **Гравець не помітить:** закінчіть повідомлення коміту окремим рядком `Changelog-exempt: причина`.
- **Лише документація чи тести:** нічого не потрібно.

Як додати фото й мітку на карті, написано в [правилах журналу](docs/changelog.md).

## Надіслати pull request

```sh
git push -u fork my-change
```

Відкрийте pull request у `main` цього репозиторію. Одна зміна на один pull request, так його швидше переглянути. В описі напишіть:

1. Що змінилося й навіщо. Якщо є issue, додайте `Fixes #123`.
2. Звідки ви знаєте, як було: посилання, дата знімка, спогад.
3. Знімки до і після, якщо зміну видно.
4. Що ви перевірили, а що ні.

Код, написаний із ШІ, вітаємо. Скажіть про це в описі, а перед надсиланням самі перегляньте зміни й спробуйте їх у грі.

## Що буде далі

Зміну перегляне людина. Ми можемо щось запитати, попросити виправити, доробити самі або відмовити й пояснити чому. Іноді ми переносимо роботу в `main` власним комітом, тоді pull request закривається без позначки «merged», а посилання на коміт буде в коментарі. Після потрапляння в `main` гра оновлюється на сайті автоматично.

Код і документація гри мають ліцензію [AGPL-3.0](LICENSE). Ваш внесок публікується на тих самих умовах. Дані карти, моделі, текстури й звук мають [власні умови](docs/data.md).

## In English

ZP is an open-source browser game set in Zaporizhzhia, Ukraine, in the summer of 2015–2016. Issues and pull requests in English are welcome.

- **Report or suggest:** press `I` in the [game](https://www.vltansky.com/zp/) or open an [issue](https://github.com/vltansky/zp/issues). Report vulnerabilities only through the [security page](https://www.vltansky.com/zp/security/#report).
- **Pick a task:** look for [`agent-ready`](https://github.com/vltansky/zp/issues?q=is%3Aissue+is%3Aopen+label%3Aagent-ready+no%3Aassignee) issues without an assignee and comment that you are taking one. Open an issue before starting anything large.
- **Run it:** use Node.js 24 and pnpm 9.15.3. Clone this repository, add your fork as a second remote, then run `pnpm install --frozen-lockfile` and `pnpm dev`.
- **Keep it real:** name your source and leave unknown details empty. Do not add other people's photos, anything [related to Russia](docs/no-russian-content.md), military sites, critical infrastructure, war damage or the city's present state.
- **Check it:** run `pnpm check --near --build` and look at the change in the game. Do not run `pnpm qa:ci`, it is for maintainers.
- **Record it:** each commit that changes the game needs a `pnpm change "…"` entry in Ukrainian, or a `Changelog-exempt: reason` line at the end of its message if players won't notice.
- **Send it:** open one pull request per change. Say what changed, your sources and what you did not check, and add before and after pictures if it is visible. AI-written code is fine if you say so and have tried it yourself.

Your contribution is published under the project's [AGPL-3.0](LICENSE) license.
