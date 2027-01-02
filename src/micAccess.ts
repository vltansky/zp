import {closeMark} from './cardKeys.ts'
import {deviceOs,inAppBrowser,insideDesktopApp,insideIosApp} from './appShell.ts'
import {tr} from './i18n.ts'

/** Why the microphone stayed off. The same words go to the statistics as `failure`. */
export type MicRefusal='dismissed'|'blocked'|'system'|'denied'|'missing'|'busy'|'capture'

// Chrome names the cause only in the message: «Permission dismissed» after the cross,
// «Permission denied by system» when Windows, macOS or Android holds the microphone back.
// Others say nothing more than «not allowed», and that stays `denied`.
export function micRefusal(error:unknown,state?:PermissionState):MicRefusal{
  const {name='',message=''}=error instanceof Error||error instanceof DOMException?error:{}
  if(name==='NotFoundError')return 'missing'
  if(name==='NotReadableError')return 'busy'
  if(name!=='NotAllowedError')return 'capture'
  if(/by system/i.test(message))return 'system'
  if(state==='denied')return 'blocked'
  return /dismissed/i.test(message)?'dismissed':'denied'
}

export type MicPlace={os:string;browser:'firefox'|'safari'|'chrome';app:boolean;inApp:boolean;home:boolean;touch:boolean}
function micPlace(touch:boolean):MicPlace{
  const agent=navigator.userAgent
  // Opened from the iPhone home screen, the game has the same browser string as inside Telegram.
  const home=!insideIosApp()&&(navigator as Navigator&{standalone?:boolean}).standalone===true
  return {touch,home,os:deviceOs(agent,navigator.maxTouchPoints),inApp:!home&&!insideIosApp()&&inAppBrowser(agent),app:insideIosApp()||insideDesktopApp(),
    browser:/Firefox\//.test(agent)?'firefox':/Safari\//.test(agent)&&!/Chrome\/|CriOS|FxiOS|EdgiOS|OPiOS/.test(agent)?'safari':'chrome'}
}

/** What to press, in the order the player meets it on this device. */
export function micSteps(why:MicRefusal,{os,browser,app,inApp,home,touch}:MicPlace):string{
  const again=touch?tr('Торкніться мікрофона ще раз і виберіть «Дозволити».'):tr('Натисніть ~ ще раз і виберіть «Дозволити».')
  // iOS 18 moved the page of each app, but this list stays in its place on every iPhone and iPad.
  const iosBrowser=tr('Налаштування → Приватність і безпека → Мікрофон → ваш браузер.')
  if(why==='missing')return tr('Під’єднайте його або виберіть у налаштуваннях системи.')
  if(why==='busy')return tr('Закрийте програму, яка ним користується, і спробуйте ще раз.')
  if(why==='capture')return tr('Спробуйте ще раз або оновіть сторінку.')
  if(why==='dismissed')return again
  if(inApp)return os==='ios'?tr('Відкрийте гру в Safari.'):tr('Відкрийте гру в Chrome.')
  // No address bar and no reload button: only a new start makes the system ask again.
  if(home)return tr('Закрийте гру й відкрийте знову, увімкніть мікрофон і виберіть «Дозволити».')
  // The apps have no address bar: only the system can refuse there.
  if(app||why==='system'){
    if(os==='ios')return app?tr('Налаштування → Приватність і безпека → Мікрофон → Misto UA.'):iosBrowser
    if(os==='mac')return tr('Системні параметри → Приватність і безпека → Мікрофон.')
    if(os==='win')return tr('Параметри Windows → Конфіденційність і безпека → Мікрофон.')
    if(os==='android')return tr('Налаштування телефона → Програми → ваш браузер → Дозволи → Мікрофон.')
    return tr('Дозвольте мікрофон у налаштуваннях системи.')
  }
  if(os==='ios'&&browser!=='safari')return iosBrowser
  if(browser==='safari'){
    // Safari keeps a refusal until the page loads again, and only then asks anew.
    if(why==='denied')return tr('Оновіть сторінку, увімкніть мікрофон і виберіть «Дозволити».')
    return os==='ios'?tr('Кнопка біля адреси → Параметри вебсайту → Мікрофон → Дозволити.'):tr('Меню Safari → Параметри для цього вебсайту → Мікрофон → Дозволити.')
  }
  if(browser==='firefox')return os==='android'?tr('Значок щита або замка біля адреси → Дозволи → Мікрофон.'):tr('Зніміть блокування: значок мікрофона біля адреси сторінки.')
  if(why==='denied')return again
  return os==='android'?tr('Значок зліва від адреси → Дозволи → Мікрофон.'):tr('Значок зліва від адреси сторінки → увімкніть «Мікрофон».')
}

const titles:Record<MicRefusal,string>={
  dismissed:tr('Мікрофон не дозволено'),
  denied:tr('Мікрофон не дозволено'),
  blocked:tr('Мікрофон заблоковано'),
  system:tr('Мікрофон вимкнено в системі'),
  missing:tr('Мікрофон не знайдено'),
  busy:tr('Мікрофон зайнятий іншою програмою'),
  capture:tr('Не вдалося ввімкнути мікрофон')
}

/** The card for the browser's question and for a refusal. It never starts the microphone. */
export function micAccess(touch:boolean,allowed:()=>void){
  const card=document.createElement('div')
  card.id='micHelp'
  card.className='newsCard'
  card.setAttribute('role','status')
  card.hidden=true
  const words=document.createElement('span'),title=document.createElement('b'),step=document.createElement('small')
  words.append(title,step)
  const x=document.createElement('button')
  x.type='button'
  x.className='x'
  x.innerHTML=closeMark(touch)
  x.setAttribute('aria-label',tr('Закрити'))
  x.onclick=()=>close()
  card.append(words,x)
  document.getElementById('news')!.append(card)
  let permission:PermissionStatus|undefined
  // Firefox before 131 does not know the name and rejects.
  void navigator.permissions?.query({name:'microphone' as PermissionName}).then(status=>{
    permission=status
    status.addEventListener('change',()=>{
      // A card about a refusal is open, and the player has just allowed the microphone in the settings.
      if(status.state!=='granted'||card.hidden||card.classList.contains('asking'))return
      close()
      allowed()
    })
  },()=>{})
  function close(){
    card.hidden=true
    card.classList.remove('asking')
  }
  function show(head:string,text:string){
    title.textContent=head
    step.textContent=text
    card.hidden=false
  }
  return {close,
    /** The browser is going to ask, so the player needs the cursor. */
    asks:()=>permission?.state==='prompt',
    asking(){
      card.classList.add('asking')
      show(tr('Дозвольте мікрофон'),tr('Браузер питає про доступ. Виберіть «Дозволити».'))
    },
    refused(error:unknown){
      const why=micRefusal(error,permission?.state)
      card.classList.remove('asking')
      show(titles[why],micSteps(why,micPlace(touch)))
      return why
    }
  }
}
