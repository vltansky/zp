import {english,tr} from './i18n.ts'
import {contributing,outbound} from './gameUrl.ts'
import {termsUrl} from './playerTerms.ts'
// The pause menu groups controls by purpose. Settings keeps only technical
// preferences. Weather, places and vehicles each have their own tab.
export const tabs=[
  {id:'world',icon:'sun',label:tr('Сезон, погода й час')},
  {id:'places',icon:'map',label:tr('Місця')},
  {id:'transport',icon:'car',label:tr('Транспорт і камера')},
  {id:'controls',icon:'keys',label:tr('Керування')},
  {id:'settings',icon:'settings',label:tr('Налаштування')}
] as const
export type Tab=typeof tabs[number]['id']

// Touch help in place of the key table: a heading and what the fingers do.
export const gestures=[
  ['walk',tr('Пішки'),tr('Лівим пальцем рухайте джойстик, правим озирайтеся. Стрілка праворуч — стрибок, а біля паркана — перелізти. Закурити можна в меню «Транспорт і камера».')],
  ['car',tr('За кермом'),tr('Рухайте джойстик убік, щоб кермувати. За замовчуванням він також дає газ, а потягнутий униз або «Гальмо» — гальмує й вмикає задній хід. У налаштуваннях можна винести газ і задній хід (R) на окремі кнопки. У повороті торкніться «Гальмо» для заносу. «Нітро» — прискорення.')],
  ['swap',tr('Сісти й вийти'),tr('Зупиніться й натисніть «Вийти». Кнопка «Авто» праворуч повертає за кермо з будь-якого місця.')],
  ['heli',tr('Човен і гелікоптер'),tr('Біля причалу чи майданчика натисніть «Сісти в човен» або «Сісти в гелікоптер». У меню «Змінити транспорт» картка «Гелікоптер» ставить вільний гелікоптер поруч із вами. Джойстик керує рухом і поворотом, кнопки праворуч піднімають і опускають гелікоптер.')],
  ['stork',tr('Лелека'),tr('Відкрийте «Транспорт» і торкніться картки «Лелека». Птах летить уперед сам. Джойстик повертає, кнопки праворуч піднімають і кидають у піке. «Сісти» знайде місце внизу, ще раз — і ви знову людина.')]
] as const

export const presets=[[tr('Світанок'),6],[tr('Ранок'),9],[tr('День'),13],[tr('Вечір'),19.5],[tr('Ніч'),23]] as const
export const forecasts=[['Clear','sun',tr('Ясно')],['Overcast','cloud',tr('Хмарно')],['Rain','rain',tr('Дощ')],['Storm','storm',tr('Гроза')],['Mist','mist',tr('Туман')]] as const
// A December day lasts from 7:25 to 15:55, and what falls is snow.
export const winterPresets=[[tr('Світанок'),7.5],[tr('День'),12],[tr('Сутінки'),15.75],[tr('Вечір'),18.5],[tr('Ніч'),23]] as const
export const winterNames:Partial<Record<string,readonly [icon:string,name:string]>>={Rain:['snow',tr('Снігопад')],Storm:['snow',tr('Хуртовина')]}
export const seasons=[['summer','sun',tr('Літо')],['winter','snow',tr('Зима')]] as const

export const bindings:[string,[string,string][]][]=[
  [tr('Рух'),[['W A S D',tr('Рух і керування')],['↑ ↓ ← →',tr('Рух стрілками')],[tr('Миша'),tr('Огляд')],['Shift',tr('Біг')],[tr('Пробіл'),tr('Стрибок (тримай — вище), у повітрі ще раз, на паркан — перелізти, або ручник')]]],
  [tr('Дія'),[['E',tr('Дія поруч: сісти в автобус, човен чи гелікоптер, за столик, поговорити · вийти')],['F',tr('Сісти до іншого гравця або у своє авто · здалеку викликати авто · вийти')],['Enter',tr('Сісти у своє авто поруч або вийти')],['O',tr('Закурити · затяжка · тримати — викинути')],['G',tr('Пішки: помахати · тримати — станцювати гопак')]]],
  [tr('Транспорт'),[['V',tr('Вибрати транспорт: авто, гелікоптер, човен, лелека')],['S · ↓',tr('Гальмо в авто · тримайте для заднього ходу')],['Shift',tr('Нітро в авто')],['Q',tr('Вид назад')],['Z',tr('Камера: салон або ззовні')],['G',tr('Сигнал')],['X',tr('Повернути авто на дорогу')]]],
  [tr('Гелікоптер, човен і лелека'),[['W S · A D',tr('Вперед і назад · поворот')],[tr('Пробіл · Q'),tr('Вище · нижче')],['E',tr('Вийти · лелекою: сісти, потім знову стати людиною')],['G',tr('Лелека на землі: клекіт')]]],
  [tr('Трамвай'),[['F',tr('Біля трамвая на зупинці: за кермо · вийти')],['W S',tr('Хід · гальмо')],['Shift',tr('Прискорення')],[tr('Пробіл'),tr('Екстрене гальмо')],['E',tr('Двері')],['G',tr('Дзвінок')]]],
  [tr('За столиком'),[[tr('Пробіл'),tr('Ковток пива або кави')],['G',tr('Будьмо! · підніміть келихи за одним столиком упродовж 3 с, щоб отримати ще по напою')],['E',tr('Встати')]]],
  [tr('Місця'),[['M',tr('Тривимірна мапа')],['Shift+M',tr('Мапа місць')],['/',tr('Пошук адреси')]]],
  [tr('Меню'),[['Esc',tr('Меню · закрити вікно')],['K',tr('Усі клавіші')],['U',tr('На весь екран · назад')],['J',tr('Перегони й завдання')],['Shift + J',tr('Коло на час')],['Backspace',tr('Закрити підказку · прибрати позначку · у перегонах: коло з початку')],['I',tr('Запросити зміни на карті')],['T',tr('Чат')],['[',tr('Сховати або показати чат')],['~',tr('Мікрофон: натиснути або тримати')],[']',tr('Голоси поруч: кого чути')],['Tab',tr('Гравці й рахунок (утримуйте)')],['R',tr('Наступна станція · утримуйте, щоб вибрати за логотипом')],['P',tr('Фоторежим')],['H',tr('Сховати інтерфейс')]]],
  [tr('Геймпад'),[[tr('Лівий · правий стік'),tr('Рух · огляд')],['RT · LT',tr('Газ · гальмо й задній хід')],[tr('RB або B · LB'),tr('Ручник · вид назад')],['A · L3',tr('Стрибок (тримай — вище), у повітрі ще раз, на паркан — перелізти · біг')],[tr('A в авто'),tr('Нітро')],[tr('RT · LT у гелікоптері'),tr('Вище · нижче')],['L3 · B',tr('Сигнал в авто · дія поруч пішки')],[tr('LB пішки'),tr('Закурити · затяжка')],[tr('A · X за столиком'),tr('Ковток · будьмо')],['Y · X',tr('Сісти в авто або вийти · транспорт')],['Back · Start',tr('Мапа · меню')],['R3',tr('Запросити зміни на карті')],[tr('A · B у запиті'),tr('Надіслати · скасувати')],[tr('Хрестовина · A · B'),tr('Вибір у меню')]]]
]

// Links under every section. Absolute, so the standalone file opens them too.
// The donation goes straight to the foundation: this is its own page, checked
// against look-alikes such as savelife.net.ua. The game takes no money itself.
declare const __ZP_POLICY__:boolean
// Both app stores ask for the policy inside the app. accountPage.mjs turns the link on together with the page.
const policy=typeof __ZP_POLICY__!=='undefined'&&__ZP_POLICY__
  ?[{icon:'history',label:tr('Політика конфіденційності'),href:'https://www.vltansky.com/zp/privacy/',about:true}] as const:[]
export const links=[
  {icon:'heart',label:tr('Донат фонду «Повернись живим»'),href:outbound('https://savelife.in.ua/donate/')},
  {icon:'news',label:tr('Що нового'),href:'https://www.vltansky.com/zp/changelog/',about:true},
  {icon:'send',label:tr('Спільнота в Telegram'),href:'https://t.me/mistoua_play',highlighted:true},
  {icon:'news',label:tr('Новини в Telegram'),href:'https://t.me/misto_ua_updates'},
  {icon:'code',label:tr('Вайбкодите? Долучайтеся до проєкту!'),href:contributing},
  {icon:'news',label:tr('Безпека та прозорість'),href:'https://www.vltansky.com/zp/security/'+(english?'?lang=en':'?lang=uk'),about:true},
  {icon:'code',label:tr('Код гри на GitHub'),href:'https://github.com/vltansky/zp',about:true},
  {icon:'history',label:tr('Умови користування'),href:termsUrl,about:true},
  ...policy
] as const

// Whose game this is and on what terms. ownership.mjs says the same in the built files.
export const ownership=`<small id="ownership">© 2026 Vlad Tansky ${tr('та учасники ZP')} · <a target="_blank" rel="noopener" href="https://github.com/vltansky/zp/blob/main/LICENSE">AGPL-3.0</a> · <a target="_blank" rel="noopener" href="https://github.com/vltansky/zp">${tr('Початковий код')}</a><br>${tr('Публікуєте змінену версію гри — відкрийте її код за тією самою ліцензією.')}</small>`

// Mouse look turns 0.0034 rad per pixel at the default sensitivity.
export const sensitivity={min:.4,max:2.5,initial:1}
export const lookScale=(value:number)=>Math.min(sensitivity.max,Math.max(sensitivity.min,value))||sensitivity.initial
const lookKey='zp-look'
export function savedLook(){
  try{return lookScale(parseFloat(localStorage.getItem(lookKey)??''))}
  catch{return sensitivity.initial}// Storage may be unavailable.
}
export function saveLook(value:number){
  try{localStorage.setItem(lookKey,String(value))}catch{/* Keep the choice for this tab. */}
}

type Layers={sub:boolean;pause:boolean;title:boolean;clean:boolean}
// Escape closes the topmost layer only. A map opened from the pause menu
// returns to that menu, and the menu then returns to the city.
export function escapeAction(s:Layers):'native'|'resume'|'play'|'show'|'pause'{
  if(s.sub)return 'native'
  if(s.pause)return 'resume'
  if(s.title)return 'play'
  if(s.clean)return 'show'
  return 'pause'
}
