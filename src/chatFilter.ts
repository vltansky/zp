// Shared by the game and the relay: chat messages and nicknames pass the same check.
// Swear words are matched as roots, so after
// a change run the lists in qa/chatFilter.spec.ts and the dictionaries named there:
// «рахуй», «підручник», «сукня» and «потребляти» must pass.

// Explicit threats and targeted slurs. Ambiguous terms such as «укроп» need context.
// Sources: https://aclanthology.org/2024.latechclfl-1.4/ and https://aclanthology.org/2024.woah-1.19/
const terms=[
  'kill all ukrainians','death to ukrainians','exterminate ukrainians',
  'ukrainians are vermin','ukrainian scum',
  'убить всех украинцев','смерть украинцам','уничтожить всех украинцев','украинцы нелюди',
  'вбити всіх українців','смерть українцям','знищити всіх українців','українці нелюди',
  'хохол','хохлы','хохли','хохла','хохлов','хохлів','хохлом','хохлами',
  'хохлопитек','хохлопитеки','укропитек','укропитеки','укронацик','укронацики','свинорейх',
  'йоб твою','єб твою','ёб твою','еб твою',
  'khokhol','khokhols','xoxol','xoxli','xoxoli','xoxoл','х0х0л'
]

function normalize(text:string){
  return text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu,'')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
}

const phrases=new RegExp(`(?:^| )(?:${terms.map(normalize).join('|')})(?: |$)`, 'u')

// Safari before 16.4 cannot parse a lookbehind and then the whole game does not
// start, so «not after these two letters» is spelled out. It may take in the letter
// before the root, which is fine for test().
const notAfter=([a,b]:string,root:string)=>`(?:^|^${b}|[^${b}]|[^${a}]${b})${root}`

// Cyrillic words arrive folded: і ы → и, ё є э → е, ґ → г, ъ and apostrophes → ь.
// й and ї stay, because «їб» is a root and «іб» starts «ібупрофен».
const cyrillic=new RegExp([
  // Unmistakable anywhere, so glued words are caught too.
  'пизд','бляд','ху[йї]л[оа]','хуесос','хуепл',notAfter('па','нахуй'),'пид[ао]рас','педераст','мудак','д[ао]лб[ао]й?еб',notAfter('на','йоб[аулен]'),'^найоб(?:а(?!ч)|к(?!ур)|ув)',notAfter('ра','їб[аунл]'),
  // «страхує», «психую» and «рахуй» contain the same letters after other prefixes.
  '^(?:(?:на|по|ни|не|до|за|ви|о|а|от|при|рас|роз|пере|под|пид|с)ь?)?ху[йїиеяю](?!т$)','^хули$','^пезд','^пздц?$','^пзд[еи]ц',
  '^(?:за)?блят','^а?бля$','^(?:на|по|ви)блят','^блеат',
  '^еб(?:а(?!й$|$)|у(?!лио|рг)|л|н|ош|и(?:$|т(?!да)|с)|ет|еш|ем|ен(?!о))',
  '^(?:на|за|ви|по|у|о|пере|при|про|до|недо|мозго|хито|разь?|розь?|вь|зь|сь|обь|оть?|подь|пидь)еб(?:[аунл]|о[кншт]|и(?:$|т|с|щ)|ет|еш|ен[ьи])',
  '^(?:с|сц)ук(?:а|и|у|е|о|ою|ой|ам|ами|ах)$','^суч(?:ка|ки|ку|кою|кой|ара|ари|ару|ий|ье|ьи)$','^сукин',
  '^пид[ао]р(?:а|и|у|е|ом|ив|ов|ам|ами|ок|ки|ку|ков|чик|чики|юга|юги|ня)?$','^пидр(?:а|и|у|ом)?$','^педик(?:а|и|у|ом|ив|ов|ам|ами)?$','^педрил(?!ь|й)',
  '^муд(?:ил|озвон|ацк|ачь|очк)','^г[ао]ндон','^залуп(?:а|и|у|ою|ой|ин)','^манд(?:а|у|ою|ой|и|авошк.*)$',
  '^шлюх','^шалав','^курв(?:а|и|у|о|ою|ам|ами)?$','^дроч','^г[оаи]вн(?!у[вл])','^ублюд',
  '^(?:на|по)хер$','^нихера$','^хер(?:ня|ню|ни|ней|ово|овий|овая|овие)$','^охер(?:ет|ел|ен)',
  '^жид(?:а|и|у|ив|ов|ам|ом|ами|яра|яри|овка|овки)?$','^нигг(?:а|ер)','^пнх$'
].join('|'),'u')

// Swear words of the same languages in Latin letters, then English ones.
const latin=new RegExp([
  'pizd','pid[ao]ras','dolb[ao]y?[ey]b','nahuy','^(?:na|po|ni|do|o|a|za)?(?:x|kh|h)u(?:y|i|j|ya|ia|ya?m|ylo|ilo|ylan|esos|eta|jnya|inya|ynya|et|el|evo)$',
  '^pid[ao]r(?:y|i|a|u|ok|ki)?$','^bl[yij]a(?:t|d)','^blya+$','^suka$','^su[ck]hka$','^mudak','^g[ao]ndon','^zalupa','^[ksc]?h?lyu[kh]+a$','^kurwa','^kurva$',
  '^(?:na|za|vy|po|u|do|raz|ot|pere)?y?eb(?:at|an(?!k)|al|lan|uch|nut|uy|ash|ok$)','^jeba[nc]',
  'f+u+c+k','^f+u+k+(?:er|ing|you|u|off)?$','^fck','^phuck','^motherf','^shit(?!ak)','(?:bull|dip|horse)shit','^bitch','^bi[a]tch',
  '^cunts?$','^assholes?$','^arseholes?$','^dickhead','^cocksuck','^nigg(?:a|er)[sz]?$','^fag(?:s|gots?)?$','^whores?$','^sluts?$','^puss(?:y|ies)$','^twats?$','^wank(?:er|ers|ing)?$','^retard(?:s|ed)?$'
].join('|'),'u')

// Look-alike characters. The first table is for words that mix alphabets.
const toCyrillic:Record<string,string>=Object.fromEntries([...'aаbбcсdдeеfфgгhнiиjйkкlлmмnпoоpрrгsсtтuиvвxхyуzз0о1и3з4ч6б9я@а$с'].reduce<string[][]>((all,c,i)=>(i%2?all.at(-1)!.push(c):all.push([c]),all),[]))
const toLatin:Record<string,string>={0:'o',1:'i',3:'e',4:'a',5:'s',7:'t','@':'a',$:'s','!':'i'}
const swap=(word:string,table:Record<string,string>)=>word.replace(/[^а-яїієґ]/gu,c=>table[c]??c)
const fold=(word:string)=>word.replace(/[іы]/gu,'и').replace(/[ёєэ]/gu,'е').replace(/ґ/gu,'г').replace(/[ъ’'`ʼ]/gu,'ь')
const squash=(word:string)=>word.replace(/([^б])\1+/gu,'$1')

function badCyrillic(word:string){
  const w=fold(word)
  return cyrillic.test(w)||cyrillic.test(squash(w))
}
function badWord(raw:string){
  // Digits around a word are decoration: «Нік123».
  const word=raw.replace(/^[\d@$!]+(?=\p{L}{2})|[\d!]+$/gu,''),mixed=/\d|[@$!]/u.test(word)
  if(/\p{Script=Cyrillic}/u.test(word)){
    return badCyrillic(word)||/[a-z\d@$]/u.test(word)&&(badCyrillic(swap(word,toCyrillic))||badCyrillic(swap(word.replaceAll('u','у'),toCyrillic)))
  }
  if(!/[a-z]/u.test(word))return false
  const w=mixed?swap(word,toLatin):word
  // Repeats of three or more are emphasis. English doubles are spelling.
  if(latin.test(w)||latin.test(w.replace(/(\p{L})\1{2,}/gu,'$1')))return true
  // «xyй» typed wholly in Latin look-alikes. «ebay» must not become «ебау».
  return /^[aceikmnoptuxy036]+$/u.test(word)&&badCyrillic(swap(word,toCyrillic))
}
// A star or a dot in place of a vowel: «х*й», «п*здец», «бл*ть».
const masked=/(?:^|[^\p{L}])(?:(?:на|по|а|о|ни)?[хx][*#@$%]+[йяюїйe]|[пp][*#@$%]+зд|бл[*#@$%]+[тд]?ь|с[*#@$%]+ка(?!\p{L})|[еeё][*#@$%]+(?:ать|ан|ал)|f[*#@$%]+c?k|sh[*#@$%]+t|b[*#@$%]+tch)/u

function profane(text:string){
  const open=text.normalize('NFKC').replace(/\p{Cf}/gu,'')
  const lower=open.toLowerCase()
  if(masked.test(lower))return true
  // «СлаваХуйло» is two words, «сУкА» is one. Look at both readings.
  for(const line of new Set([lower,open.replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').toLowerCase()])){
    const words=line.split(/[^\p{L}\p{M}\p{N}@$!’'`ʼ]+/u).filter(Boolean)
    if(words.some(badWord))return true
  }
  for(const chunk of lower.split(/\s+/u)){
    // «ху.й», «пи-дор» and «с_у_к_а», but not «стоп.издание».
    const parts=chunk.split(/[^\p{L}\p{N}’'`ʼ]+/u).filter(Boolean)
    if(parts.length>1&&parts.some(p=>p.length<3)&&badWord(parts.join('')))return true
  }
  // Letters set apart by spaces: «х у й».
  for(const run of lower.match(/(?:^|[^\p{L}\p{N}])\p{L}+(?:[^\p{L}\p{N}]+\p{L}(?![\p{L}\p{N}]))+/gu)??[]){
    const letters=run.split(/[^\p{L}]+/u).filter(s=>[...s].length===1)
    for(let i=0;i+2<letters.length;i++)for(let n=3;n<=10&&i+n<=letters.length;n++)if(badWord(letters.slice(i,i+n).join('')))return true
  }
  return false
}

// The relay checks the nickname in every position update and tags are redrawn each
// frame, so recent answers are kept.
const known=new Map<string,boolean>()
export function blockedChat(text:string){
  let bad=known.get(text)
  if(bad===undefined){
    bad=phrases.test(normalize(text))||profane(text)
    if(known.size>=1000)known.clear()
    known.set(text,bad)
  }
  return bad
}

// In chat only, leave interjections to Luna for context. Keep the strict filter for
// nicknames and check the rest of the message for other profanity and threats.
export function blockedMessage(text:string){
  if(!blockedChat(text))return false
  const rest=text.replace(/(^|[^\p{L}\p{N}])(?:сука+|бля+)(?![\p{L}\p{N}])/giu,'$1 ')
  return blockedChat(rest)
}

// Links and phone numbers bring strangers and scams to a chat that children read.
// The game's own address and its Telegram chat and channel may be shared.
const own=/(^|[^\p{L}\p{N}.@/-])(?:https?:\/\/)?(?:(?:www\.)?(?:vltansky\.com|mistoua\.com)(?![\p{L}\p{N}.@:-])(?:\/[\w/?#=&%-]*)?|t\.me\/(?:mistoua_play|misto_ua_updates)(?!\w))/gu
const domains='com|net|org|info|biz|ua|укр|ru|рф|su|pl|de|eu|uk|kz|gg|io|tv|cc|xyz|app|dev|site|online|shop|store|link|website|space'
const link=new RegExp('://|(?:^|[^\\p{L}\\p{N}])www\\.|[\\p{L}\\p{N}]\\.(?:'+domains+')(?![\\p{L}\\p{N}])'+
  // Endings that are also words count only with an address behind them: t.me/name.
  '|(?:^|[^\\p{L}\\p{N}.])[a-z\\d][a-z\\d-]*(?:\\.[a-z\\d-]+)*\\.[a-z]{2,}/[^\\s/]','u')
const ukrainian=/^(?:3?8)?0[3-9]\d{8}$/
function phone(text:string){
  for(const run of text.match(/\+?\d(?:[\s().–_-]{0,3}\d){8,}/g)??[]){
    const groups=run.match(/\d+/g)!
    const digits=groups.join('').length
    if(run[0]==='+'&&digits>=10&&digits<=15)return true
    // «2015 2016 2017» and «10 9 8 7» are not numbers to call: a phone starts with its code.
    for(let i=0;i<groups.length;i++){
      if(!/^0[3-9]\d|^3?80|^0$/.test(groups[i]))continue
      const spelled=groups[i]==='0'
      let whole=''
      for(let k=i;k<groups.length&&whole.length<12;k++){
        if(spelled&&groups[k].length>1)break
        whole+=groups[k]
        if(ukrainian.test(whole))return true
      }
    }
  }
  return false
}
export function sharesContact(text:string){
  const open=text.normalize('NFKC').replace(/\p{Cf}/gu,'').toLowerCase().replace(own,'$1 ')
  return link.test(open)||phone(open)
}
