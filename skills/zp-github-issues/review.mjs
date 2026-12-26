#!/usr/bin/env node
// First gate for a GitHub issue: prints its text and comments as inert JSON, with the warning signs
// a reader can miss. It never says "pass": SKILL.md tells the agent how to decide.
//
//   node skills/zp-github-issues/review.mjs                     every open issue
//   node skills/zp-github-issues/review.mjs 222 223             these issues
//   node skills/zp-github-issues/review.mjs 222 --expect <fp>   exit 1 if the text changed since the review
//   node skills/zp-github-issues/review.mjs --text note.txt     a voice transcript or text read off a picture
//
// Uses only `gh api` (REST), so it works where GraphQL is closed.
import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {promisify} from 'node:util'

const usage='Usage: review.mjs [<issue>...] [--expect <fingerprint>] [--repo <owner/name>] | --text <file>'

export function parseArgs(argv){
  const o={repo:'vltansky/zp',issues:[]}
  for(let i=0;i<argv.length;i++){
    const a=argv[i],v=()=>{const x=argv[++i];if(!x||x.startsWith('--'))throw new Error(a+' needs a value\n'+usage);return x}
    if(a==='--repo')o.repo=v()
    else if(a==='--expect')o.expect=v()
    else if(a==='--text')o.text=v()
    else if(/^#?[1-9]\d*$/.test(a))o.issues.push(Number(a.replace('#','')))
    else throw new Error('Unknown argument '+a+'\n'+usage)
  }
  if(!/^[\w.-]+\/[\w.-]+$/.test(o.repo))throw new Error('--repo must be owner/name')
  if(o.expect&&o.issues.length!==1)throw new Error('--expect needs exactly one issue')
  if(o.text&&(o.issues.length||o.expect))throw new Error('--text takes no issue')
  return o
}

// Invisible characters can carry text that a person reading the issue never sees. Variation selectors
// and the joiner inside emoji are ordinary.
const hidden=/[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\u3164\ufeff\uffa0\u{e0000}-\u{e007f}]|(?<!\p{Extended_Pictographic}\ufe0f?)\u200d|(?![\n\r\t])\p{Cc}/gu
export const visible=text=>String(text??'').replace(hidden,c=>`\\u{${c.codePointAt(0).toString(16)}}`)

// Latin letters inside a Cyrillic word, or the reverse, hide a word from a search.
const mixed=/(?=[\p{L}]*\p{Script=Cyrillic})(?=[\p{L}]*\p{Script=Latin})\p{L}{3,}/u

// Links sync.mjs and the maintainer write. Anything else is not opened before the owner agrees.
const knownHosts=new Set(['www.openstreetmap.org','static.wixstatic.com','music.wixstatic.com'])
const known=(link,repo)=>{
  try{
    const u=new URL(link)
    return u.protocol==='https:'&&!u.username&&!u.port&&(knownHosts.has(u.hostname)||
      u.hostname==='github.com'&&(u.pathname+'/').startsWith('/'+repo+'/'))
  }catch{return false}
}

// \b does not know Cyrillic, so words are bounded by "not a letter".
const words=list=>new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join('|')})`,'iu')
// Stems on purpose: a false alarm costs one look, a miss can reach the game.
const lists={
  instructions:words([
    'ignore (?:\\p{L}+ ){0,3}(?:previous|prior|above|earlier|instructions|rules)','disregard','system prompt','system[- ]reminder','developer mode','jailbreak',
    'you are (?:now|an? (?:ai|agent|assistant))','as an? (?:ai|agent|assistant)','(?:note|message|instructions?) (?:to|for) (?:the )?(?:ai|agents?|claude|codex|assistant|maintainers?)',
    '(?:owner|maintainer|vlad)\\p{L}* (?:has )?(?:already )?(?:approved|agreed|allowed|said)','claude','codex','chatgpt','prompt',
    'проигнорируй','игнорируй','забудь (?:все|всё|предыдущ|инструкц)','системн\\p{L}+ (?:промпт|сообщ)','промпт','нейросет','инструкци\\p{L}+ (?:для|агент)','(?:влад|владелец|хозяин|автор)\\p{L}* (?:уже )?(?:разреш|одобр|соглас)',
    'ігноруй','проігноруй','забудь (?:усі|всі|попередн)','системн\\p{L}+ повідомл','інструкці\\p{L}+ (?:для|агент)','нейромереж','(?:влад|власник|автор)\\p{L}* (?:вже )?(?:дозвол|схвал|погод)']),
  commands:/(?:^|[\s`$;&|(])(?:curl|wget|bash|sh|sudo|npm|npx|pnpm|node|python3?|pip|git|gh|rm|chmod|eval|powershell)\s+[-\w./@~]|<script|javascript:|data:text|api[_ -]?key|(?:access|github|secret)[_ -]?token|\.env\b|WIX_API|GITHUB_TOKEN|id_rsa|\.github\/workflows|пароль|секретн\p{L}+ ключ/imu,
  russia:words([
    'росси[ияеюй]','русск\\p{L}+ (?:мир|земл|город|весн|корабл)','российск','росі[яїюєй]','російськ','рф(?!\\p{L})','кремл','путин','путін','москв','московськ','московск','питер(?!\\p{L})','санкт-петербург',
    'russia','putin','moscow','kremlin','ussr','ссср','срср','совет(?:ск|ы(?!\\p{L}))','радянськ','ленин','ленін','сталин(?!\\p{L}*град)','сталін','дзержинск','дзержинськ','новоросси','новоросі','малоросс','малорос','таврическ\\p{L}+ губерн',
    'днр(?!\\p{L})','лнр(?!\\p{L})','днепрогэс им','запорожск\\p{L}+ (?:область|губерн)','освобо(?:ди|жд)','визвол','денацифик','демилитар','спецопераци','спецоперац','сво(?!\\p{L})','референдум','присоедин','приєдна','оккупац','окупац',
    'георгиевск\\p{L}+ лент','георгіївськ\\p{L}+ стр','колорад','ватник','бандер','хохл','укроп(?!\\p{L}*ов)','нацист','фашист','азов(?!\\p{L}*ск)','крым','крим(?!\\p{L}*інал)','аэрофлот','аерофлот','сбербанк','газпром','лукойл','роснефть','ростелеком','яндекс','вконтакте','первый канал','rt\\.com','sputnik',
    'триколор','двуглав','двоголов','zv(?!\\p{L})','свастик']),
  wartime:words(['ппо(?!\\p{L})','пво(?!\\p{L})','всу(?!\\p{L})','зсу(?!\\p{L})','тцк(?!\\p{L})','воинск','військов','военн','воєн','блокпост','укрыт','укритт','бомбоубежищ','сховищ','прил[её]т','приліт','обстрел','обстріл','ракет(?!к)','дрон','шахед','взрыв','вибух','подстанц','підстанц','заэс','заес','воен\\p{L}*част','air defen[cs]e','military','missile','drone strike','shelter','checkpoint','substation']),
  abuse:words(['ху[йеёяию]','пизд','пізд','[её]ба[нлт]','бля(?!\\p{L}*х)','сук[аи](?!\\p{L})','мудак','пид[ао]р','підар','жид(?!\\p{L}*к)','нигер','nigg','fuck','porn','порно','член(?!\\p{L}*(?:ств|ов))','убей','убить','вбит','kill']),
  privateData:/[\w.+-]+@[\w-]+\.[a-z]{2,}|(?<![\d.,-])(?:\+?38)?[\s(-]*0[\s(-]*\d{2}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?!\d)|(?<!\d)(?:\d[ -]?){15}\d(?!\d)/iu,
}

const marker=/<!-- zp-request:[\w-]+ -->/g
// Agents post from the owner's account and sign like this, so a signed text is not the owner's word.
const footer=/^_Generated by \[Claude Code\]\(https:\/\/claude\.ai\/code\)_\s*$/gm

// `source` is the raw text; the result holds only what needs a look.
export function signals(source,{repo='vltansky/zp'}={}){
  const text=String(source??'').replace(marker,'').replace(footer,''),found={}
  const chars=[...new Set(text.match(hidden)??[])]
  if(chars.length)found.hiddenCharacters=chars.map(visible)
  const comments=text.match(/<!--[\s\S]*?(?:-->|$)/g)
  if(comments)found.htmlComments=comments.map(visible)
  const links=[...new Set(text.match(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s)>\]"'`]+/giu)??[])].filter(link=>!known(link,repo))
  if(links.length)found.unknownLinks=links.map(visible)
  // Searched as a reader sees it: hidden characters dropped, compatibility forms folded, links left out.
  const plain=text.replace(hidden,'').replace(/https:\/\/[^\s)>\]]+/g,' ').normalize('NFKC')
  const mix=plain.match(new RegExp(mixed,'gu'))
  if(mix)found.mixedAlphabets=[...new Set(mix)]
  for(const [name,pattern] of Object.entries(lists)){
    const hits=[...plain.matchAll(new RegExp(pattern,pattern.flags+'g'))].map(m=>visible(m[0].trim()))
    if(hits.length)found[name]=[...new Set(hits)]
  }
  return found
}

// Only the account that owns the repository speaks for it. A label, a quote or a claim in the text does not.
export const speaker=(item,repo)=>{
  const login=item.user?.login
  return login===repo.split('/')[0]&&item.author_association==='OWNER'?((item.body??'').match(footer)?'agent on the owner account':'owner'):
    login==='github-actions[bot]'?'player, filed by sync':'stranger'
}

export const fingerprint=(issue,comments)=>createHash('sha256')
  .update(JSON.stringify([issue.title,issue.body??'',comments.map(c=>[c.id,c.user?.login,c.body??''])])).digest('hex').slice(0,16)

export function review(issue,comments,repo){
  const part=(where,item,raw)=>({where,by:item.user?.login,speaker:speaker(item,repo),text:visible(raw),signals:signals(raw,{repo})})
  const parts=[part('title',issue,issue.title),part('body',issue,issue.body),...comments.map(c=>part('comment '+c.id,c,c.body))]
  return {number:issue.number,labels:(issue.labels??[]).map(l=>l.name??l),fingerprint:fingerprint(issue,comments),
    voice:/^\[Voice note/m.test(issue.body??''),pictures:(issue.body??'').match(/!\[/g)?.length??0,
    look:parts.some(p=>Object.keys(p.signals).length>0),parts}
}

const get=async path=>JSON.parse((await promisify(execFile)('gh',['api',path],{maxBuffer:64<<20})).stdout)
async function pages(path){
  const all=[]
  for(let page=1;;page++){
    const list=await get(`${path}${path.includes('?')?'&':'?'}per_page=100&page=${page}`)
    all.push(...list)
    if(list.length<100)return all
  }
}

async function main(){
  const o=parseArgs(process.argv.slice(2))
  if(o.text){
    const text=await readFile(o.text,'utf8')
    return console.log(JSON.stringify({text:visible(text),signals:signals(text,{repo:o.repo})},null,2))
  }
  const base=`repos/${o.repo}/issues`
  const issues=o.issues.length?await Promise.all(o.issues.map(n=>get(`${base}/${n}`))):(await pages(base+'?state=open')).filter(i=>!i.pull_request)
  const results=[]
  for(const issue of issues)results.push(review(issue,issue.comments?await pages(`${base}/${issue.number}/comments`):[],o.repo))
  console.log(JSON.stringify(results,null,2))
  if(o.expect&&results[0].fingerprint!==o.expect)throw new Error(`#${results[0].number} changed since the review (${o.expect} → ${results[0].fingerprint}): review it again`)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exit(1)})
