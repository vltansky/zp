// The pause menu groups controls by purpose. Settings keeps only technical
// preferences. Weather, places and vehicles each have their own tab. Phones
// caption the tiles with `short`, the label stays the accessible name.
export const tabs=[
  {id:'world',icon:'sun',label:'Погода і час',short:'Погода'},
  {id:'places',icon:'map',label:'Місця',short:'Місця'},
  {id:'transport',icon:'car',label:'Транспорт і камера',short:'Транспорт'},
  {id:'controls',icon:'keys',label:'Керування',short:'Керування'},
  {id:'settings',icon:'settings',label:'Налаштування',short:'Налаштування'}
] as const
export type Tab=typeof tabs[number]['id']

// Touch help in place of the key table: a heading and what the fingers do.
export const gestures=[
  ['walk','Пішки','Лівим пальцем рухайте джойстик, правим озирайтеся. Стрілка праворуч — стрибок, а біля паркана — перелізти. Сигарета поруч — закурити й затягнутися.'],
  ['car','За кермом','Джойстик уперед — розгін, назад — гальмо й задній хід. Утримуйте «Нітро» для повного газу з прискоренням і кермуйте ліворуч чи праворуч.'],
  ['swap','Сісти й вийти','Зупиніться, щоб вийти. Щоб сісти в авто, відкрийте «Транспорт і камера».'],
  ['heli','Човен і гелікоптер','Біля причалу чи майданчика натисніть «Сісти в човен» або «Сісти в гелікоптер». У меню «Змінити транспорт» картка «Гелікоптер» ставить вільний гелікоптер поруч із вами. Джойстик керує рухом і поворотом, кнопки праворуч піднімають і опускають гелікоптер.'],
  ['stork','Лелека','Відкрийте «Транспорт» і торкніться картки «Лелека». Птах летить уперед сам. Джойстик повертає, кнопки праворуч піднімають і кидають у піке. «Сісти» знайде місце внизу, ще раз — і ви знову людина.']
] as const

export const presets=[['Світанок',6],['Ранок',9],['День',13],['Вечір',19.5],['Ніч',23]] as const
export const forecasts=[['Clear','sun','Ясно'],['Overcast','cloud','Хмарно'],['Rain','rain','Дощ'],['Storm','storm','Гроза'],['Mist','mist','Туман']] as const

export const bindings:[string,[string,string][]][]=[
  ['Рух',[['W A S D','Рух і керування'],['↑ ↓ ← →','Рух стрілками'],['Миша','Огляд'],['Shift','Біг'],['Пробіл','Стрибок (тримай — вище), у повітрі ще раз, на паркан — перелізти, або ручник']]],
  ['Транспорт',[['E','Сісти в авто або вийти'],['V','Змінити транспорт'],['Y','Сісти в автобус чи тролейбус · вийти'],['Shift','Нітро в авто'],['Q','Вид назад'],['Z','Вид із салону'],['G','Сигнал'],['X','Повернути авто на дорогу']]],
  ['Човен і гелікоптер',[['Y або E','Сісти поруч · вийти'],['V','Поставити гелікоптер поруч: картка «Гелікоптер»'],['W S · A D','Газ і назад · кермо'],['Пробіл · Q','Гелікоптер: вище · нижче']]],
  ['Лелека',[['L','Стати лелекою · сісти й знову стати людиною'],['A D','Поворот'],['W · S','Махати швидше · гальмувати'],['Пробіл · Q','Вище · піке або посадка'],['G','Клекіт на землі']]],
  ['Місця',[['M','Тривимірна мапа'],['Shift+M','Мапа місць'],['/','Пошук адреси']]],
  ['Кафе',[['B','Сісти за столик на терасі · встати'],['Пробіл за столиком','Ковток пива або кави'],['K за столиком','Будьмо! · цокнутися з друзями поруч']]],
  ['Перекур',[['O','Закурити · затяжка'],['U','Викинути недопалок']]],
  ['Меню',[['Esc','Меню · закрити вікно'],['J','Завдання'],['Y','Поговорити з тим, над ким зірка'],['I','Запросити зміни на карті'],['C','Налаштування'],['P','Фоторежим'],['R','Перемикати станції · після останньої вимкнути радіо'],['N','Наступна станція'],['T','Чат'],['Tab','Гравці в кімнаті (утримуйте)'],['H','Сховати інтерфейс'],['F','На весь екран']]],
  ['Геймпад',[['Лівий · правий стік','Рух · огляд'],['RT · LT','Газ · гальмо й задній хід'],['RB або B · LB','Ручник · вид назад'],['A · L3','Стрибок (тримай — вище), у повітрі ще раз, на паркан — перелізти · біг'],['A в авто','Нітро'],['RT · LT у гелікоптері','Вище · нижче'],['L3 · B','Сигнал в авто · автобус або столик пішки'],['LB пішки','Закурити · затяжка'],['A · X за столиком','Ковток · будьмо'],['Y · X','Сісти в авто або вийти · транспорт'],['Back · Start','Мапа · меню'],['R3','Запросити зміни на карті'],['A · B у запиті','Надіслати · скасувати'],['Хрестовина · A · B','Вибір у меню']]]
]

// Links under every section. Absolute, so the standalone file opens them too.
// The donation goes straight to the foundation: this is its own page, checked
// against look-alikes such as savelife.net.ua. The game takes no money itself.
export const links=[
  {icon:'heart',label:'Донат фонду «Повернись живим»',href:'https://savelife.in.ua/donate/'},
  {icon:'news',label:'Що нового',href:'https://www.vltansky.com/zp/changelog/'},
  {icon:'send',label:'Оновлення в Telegram',href:'https://t.me/zp_game_updates'},
  {icon:'code',label:'Код гри на GitHub',href:'https://github.com/vltansky/zp'}
] as const

// Mouse look turns 0.0034 rad per pixel at the default sensitivity.
export const sensitivity={min:.4,max:2.5,initial:1}
export const lookScale=(value:number)=>Math.min(sensitivity.max,Math.max(sensitivity.min,value))||sensitivity.initial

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

// Vertical tabs follow the WAI-ARIA keyboard pattern and wrap at the ends.
export function stepTab(index:number,key:string,count:number){
  if(key==='Home')return 0
  if(key==='End')return count-1
  if(key!=='ArrowDown'&&key!=='ArrowUp')return undefined
  return (index+(key==='ArrowDown'?1:-1)+count)%count
}
