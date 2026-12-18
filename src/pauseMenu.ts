// The pause menu groups controls by purpose. Settings keeps only technical
// preferences. Weather, places and vehicles each have their own tab.
export const tabs=[
  {id:'world',icon:'sun',label:'Погода і час'},
  {id:'places',icon:'map',label:'Місця'},
  {id:'transport',icon:'car',label:'Транспорт і камера'},
  {id:'controls',icon:'keys',label:'Керування'},
  {id:'settings',icon:'settings',label:'Налаштування'}
] as const
export type Tab=typeof tabs[number]['id']

export const presets=[['Світанок',6],['Ранок',9],['День',13],['Вечір',19.5],['Ніч',23]] as const
export const forecasts=[['Clear','sun','Ясно'],['Overcast','cloud','Хмарно'],['Rain','rain','Дощ'],['Mist','mist','Туман']] as const

// Number keys jump to reviewed views around the home block and the dam.
export const views=[
  ['Digit1','Арка з плющем'],['Digit2','Ворота'],['Digit3','Подвір’я'],['Digit4','Кіоск'],
  ['Digit5','Лоза'],['Digit6','Бордові двері'],['Digit7','Подвір’я будинку 4А'],
  ['Digit8','Під’їзд № 2'],['Digit9','Вежі'],['Digit0','Дамба']
] as const

export const bindings:[string,[string,string][]][]=[
  ['Рух',[['W A S D','Рух і керування'],['↑ ↓ ← →','Рух стрілками'],['Миша','Огляд'],['Shift','Біг'],['Пробіл','Стрибок або ручник']]],
  ['Транспорт',[['E','Сісти в авто або вийти'],['V','Змінити транспорт'],['Y','Сісти в автобус · вийти'],['Q','Вид назад'],['G','Сигнал'],['X','Повернути авто на дорогу']]],
  ['Місця',[['M','Мапа'],['R','Додому'],['1 – 0','Швидкі ракурси']]],
  ['Меню',[['Esc','Меню · закрити вікно'],['Tab','Запросити зміни на карті'],['C','Налаштування'],['P','Фоторежим'],['B','Радіо'],['T','Чат'],['H','Сховати інтерфейс'],['F','На весь екран']]],
  ['Геймпад',[['Лівий · правий стік','Рух · огляд'],['RT · LT','Газ · гальмо й задній хід'],['RB або B · LB','Ручник · вид назад'],['A · L3','Стрибок · біг'],['L3 · B','Сигнал в авто · автобус пішки'],['Y · X','Сісти в авто або вийти · транспорт'],['Back · Start','Мапа · меню'],['Хрестовина · A · B','Вибір у меню']]]
]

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
