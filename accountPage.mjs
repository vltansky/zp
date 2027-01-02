import {readFileSync} from 'node:fs'
import {cleanAddress} from './changelog.mjs'

// Google Play needs a public page where a player can delete the account without the app, and
// both stores need the privacy policy at a public address. The two values are shown to
// everyone. Until they are filled in, the first page points to the private form and the policy
// is not built.
export const contact = {developer: 'Vlad Tansky', email: 'vl.tansky@gmail.com'}

const file = 'account-deletion/index.html'
const safe = text => text.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c])

export function render({developer, email}) {
  const name = safe(developer), mail = `<a href="mailto:${safe(email)}">${safe(email)}</a>`
  // The form cannot prove whose account it is, so the answer goes to the account's own address.
  const ask = email ? {
    uk: `Напишіть на ${mail} з адреси облікового запису й попросіть видалити його.`,
    en: `Write to ${mail} from the account's address and ask us to delete it.`,
  } : {
    uk: 'Напишіть через <a href="/zp/security/">приватну форму</a> й залиште пошту облікового запису. Перед видаленням ми напишемо на цю адресу, щоб переконатися, що запис ваш.',
    en: 'Use the <a href="/zp/security/">private form</a> and leave the email of the account. Before deleting it we write to that address to make sure the account is yours.',
  }
  return `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cleanAddress}<title>Видалення облікового запису · Misto UA</title>
<style>
body{margin:0 auto;padding:clamp(20px,6vw,72px) 24px;max-width:720px;background:#f6f4ec;color:#192f35;font:18px/1.5 system-ui;overflow-wrap:anywhere}
a{color:#12655c}
h1{font:bold clamp(34px,6vw,54px)/1.1 Georgia;margin:.6em 0}
h2{font-size:20px;margin:28px 0 8px}
article+article{border-top:1px solid #bdc9c5;margin-top:48px}
.go{display:inline-block;padding:14px 22px;border-radius:10px;background:#12655c;color:#fff;font-weight:700;text-decoration:none}
</style><nav><a href="/zp/">← Misto UA</a> · <a href="#en" lang="en">English</a></nav>
<main><article><h1>Видалення облікового запису</h1>
<p>Гра «Misto UA».${name && ` Розробник: ${name}.`}</p>
<p><a class="go" href="/zp/?account=delete">Видалити обліковий запис</a></p>
<p>Гра відкриється в браузері. Увійдіть, якщо ще не ввійшли, і підтвердьте видалення. Застосунок для цього не потрібен. У самій грі та сама кнопка є у вікні «Обліковий запис».</p>
<h2>Не можете ввійти?</h2>
<p>${ask.uk}</p>
<h2>Що буде видалено</h2>
<ul><li>вхід у гру, електронна пошта, нікнейм і аватар</li><li>прогрес, досягнення й точка старту</li><li>фото в хмарі та публічні посилання на них</li><li>ваше посилання для друзів, лічильники запрошень і години VIP</li></ul>
<h2>Що залишиться</h2>
<ul><li>Запити на зміни. Вони не пов'язані з обліковим записом. Щоб прибрати свій запит, напишіть нам його номер або посилання на GitHub.</li>
<li>Статистика гри без імені й пошти. У ній є шифрований ключ облікового запису, але після видалення його вже не можна пов'язати з вами.</li>
<li>Дані на вашому пристрої: гостьовий прогрес і фото. Очистьте дані сайту в налаштуваннях браузера.</li></ul>
<h2>Лише окремі дані</h2>
<p>Фото з хмари можна видаляти по одному у вікні «Обліковий запис», не видаляючи весь запис.</p></article>
<article id="en" lang="en"><h1>Delete your account</h1>
<p>The game “Misto UA”.${name && ` Developer: ${name}.`}</p>
<p><a class="go" href="/zp/?account=delete&amp;lang=en">Delete account</a></p>
<p>The game opens in your browser. Sign in if you have not already, then confirm. You do not need the app. In the game itself the same button is in the Account window.</p>
<h2>Cannot sign in?</h2>
<p>${ask.en}</p>
<h2>What is deleted</h2>
<ul><li>your sign-in, email, nickname and avatar</li><li>progress, achievements and start point</li><li>cloud photos and their public links</li><li>your invite link, invitation totals and VIP hours</li></ul>
<h2>What stays</h2>
<ul><li>Change requests. They are not linked to an account. To remove yours, send us its number or GitHub link.</li>
<li>Play statistics without a name or email. They hold a scrambled account key, which can no longer be linked to you after the deletion.</li>
<li>Data on your device: guest progress and photos. Clear site data in your browser settings.</li></ul>
<h2>Only some data</h2>
<p>You can delete cloud photos one by one in the Account window and keep the account.</p></article></main></html>`
}

const policyFile = 'privacy/index.html', termsFile = 'terms/index.html'
const draft = new URL('./docs/privacy-policy.md', import.meta.url)
const rules = new URL('./docs/terms.md', import.meta.url)
const developerName = /`\[(?:ім'я розробника|developer name)[^\]]*\]`/g, mailbox = /`\[(?:електронна пошта|email)\]`/g
const inline = text => safe(text)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/https:\/\/[^\s<),]+[^\s<),.]/g, url => `<a href="${url}">${url}</a>`)

/** The Ukrainian and English parts of a document in docs/, without the notes around them. */
const languages = text => text.split(/^---$/m).slice(1, 3)

function sheet(title, parts) {
  const html = part => part.trim().split(/\n{2,}/).map(block => {
    const lines = block.split('\n'), [, marks, title] = block.match(/^(#{1,2}) (.+)$/) ?? []
    if (marks) return `<h${marks.length}>${inline(title)}</h${marks.length}>`
    if (lines.every(line => line.startsWith('- '))) return `<ul>${lines.map(line => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`
    if (lines[0].startsWith('|')) {
      const row = (line, tag) => `<tr>${line.slice(1, -1).split('|').map(cell => `<${tag}>${inline(cell.trim())}</${tag}>`).join('')}</tr>`
      return `<table>${row(lines[0], 'th')}${lines.slice(2).map(line => row(line, 'td')).join('')}</table>`
    }
    return `<p>${inline(lines.join(' '))}</p>`
  }).join('\n')
  return `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cleanAddress}<title>${title} · Misto UA</title>
<style>
body{margin:0 auto;padding:clamp(20px,6vw,72px) 24px;max-width:760px;background:#f6f4ec;color:#192f35;font:18px/1.5 system-ui;overflow-wrap:anywhere}
a{color:#12655c}
h1{font:bold clamp(30px,5vw,46px)/1.15 Georgia;margin:.6em 0}
h2{font-size:22px;margin:32px 0 8px}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #bdc9c5;padding:8px 12px 8px 0;text-align:left;vertical-align:top}
article+article{border-top:1px solid #bdc9c5;margin-top:48px}
</style><nav><a href="/zp/">← Misto UA</a> · <a href="#en" lang="en">English</a></nav>
<main><article>${html(parts[0])}</article>
<article id="en" lang="en">${html(parts[1])}</article></main></html>`
}

/** The policy from docs/privacy-policy.md, or the choices still open in it. */
export function policy({developer, email}, text = readFileSync(draft, 'utf8')) {
  const parts = languages(text).map(part => part.replace(developerName, () => developer).replace(mailbox, () => email))
  return {open: [...new Set(parts.join('').match(/`\[[^\]]*\]`/g))], page: sheet('Політика конфіденційності', parts)}
}

/** The terms from docs/terms.md. A contact that is not filled in yet takes its line away. */
export function terms({developer, email}, text = readFileSync(rules, 'utf8')) {
  const fill = (line, pattern, value) => value ? line.replace(pattern, () => value) : line.search(pattern) < 0 ? line : undefined
  return sheet('Умови користування', languages(text).map(part => part.split('\n')
    .map(line => fill(line, developerName, developer)).filter(line => line !== undefined)
    .map(line => fill(line, mailbox, email)).filter(line => line !== undefined).join('\n')))
}

export function accountPage(who = contact) {
  const ready = !!(who.developer && who.email)
  return {
    name: 'game-account-page',
    // The menu of the game links to the policy only when the page exists.
    config: () => ({define: {__ZP_POLICY__: JSON.stringify(ready && !policy(who).open.length)}}),
    generateBundle() {
      // The game asks players to accept the terms, so the page is always there.
      this.emitFile({type: 'asset', fileName: termsFile, source: terms(who)})
      this.emitFile({type: 'asset', fileName: file, source: render(who)})
      if (!ready) return
      const {open, page} = policy(who)
      // A missing policy must not stop a release of the game.
      if (open.length) console.warn('The privacy policy is not published. Decide in docs/privacy-policy.md: ' + open.join(', '))
      else this.emitFile({type: 'asset', fileName: policyFile, source: page})
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [, page] = /^\/zp\/(terms|account-deletion)(?:\/|\/index\.html)?$/.exec(req.url.split('?')[0]) ?? []
        if (!page) return next()
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(page === 'terms' ? terms(who) : render(who))
      })
    },
  }
}
