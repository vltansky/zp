import {tr} from './i18n.ts'
import {openAt,schedules} from './shopHours.ts'
import type {Doorway} from './doorways.ts'

// Invented neighbours. A flat always has the same one, so a second ring at the
// same door meets the same people. `yes` opens the door, `no` does not.
export type Voice={pitch:number;pace:number}
type Neighbour=Voice&{hello:string;yes?:string;no:string}
const low=100,high=205,child=310
const neighbours:readonly Neighbour[]=[
  {pitch:high,pace:.9,hello:tr('Хто там? Галю, це ти?'),yes:tr('Заходь, тільки ноги витирай!'),no:tr('Які ще свої? Свої всі вдома!')},
  {pitch:low,pace:1,hello:tr('Слухаю.'),yes:tr('Відчиняю, тягніть сильніше.'),no:tr('Помилилися під’їздом.')},
  {pitch:child,pace:1.3,hello:tr('Алло! А мами немає вдома.'),no:tr('Мама казала нікому не відчиняти.')},
  {pitch:low,pace:.8,hello:tr('Я після нічної на «Запоріжсталі». Кого там принесло?'),yes:tr('Заходьте, тільки тихо.'),no:tr('Дайте людині поспати.')},
  {pitch:165,pace:1.2,hello:tr('Нарешті! Це піца?'),yes:tr('Не піца… Ну добре, заходьте.'),no:tr('Немає піци — немає дверей.')},
  {pitch:high,pace:.9,hello:tr('Ви з ЖЕКу? Коли вже дадуть гарячу воду?'),yes:tr('Заходьте, хоч ви подивитеся на той кран.'),no:tr('Отак завжди: свої, а води немає.')},
  {pitch:180,pace:1.1,hello:tr('Говоріть голосніше, у мене музика грає!'),yes:tr('А, свої! Відчинено!'),no:tr('Не чую! Передзвоніть!')},
  {pitch:low,pace:1,hello:tr('Якщо ви щодо дриля, то я вже закінчив.'),yes:tr('Тоді прошу, заходьте.'),no:tr('Свої дзвонять двічі.')},
  {pitch:high,pace:1,hello:tr('Ви за котом? Рудий сидить біля поштових скриньок.'),yes:tr('Заходьте, він усіх зустрічає.'),no:tr('Ні, кота ми нікому не віддамо.')},
  {pitch:115,pace:.9,hello:tr('Якщо на рибалку, то я вже спускаюся!'),yes:tr('Зайдіть, допоможете вудки нести.'),no:tr('Без черв’яків не відчиню.')},
  {pitch:high,pace:1.1,hello:tr('Обережно, перший поверх щойно помила!'),yes:tr('Заходьте, але навшпиньки.'),no:tr('Хай спершу висохне.')},
  {pitch:140,pace:1,hello:tr('Показання лічильника я вже передав.'),yes:tr('А, то ви не з «Обленерго». Заходьте.'),no:tr('Свої не питають про лічильник.')}
]
const night:readonly Neighbour[]=[
  {pitch:low,pace:.8,hello:tr('Ви бачили, котра година?!'),no:tr('Ідіть спати!')},
  {pitch:high,pace:.9,hello:tr('Ой, а я вже лягла. Хто це?'),no:tr('Приходьте зранку.')}
]
const frosty:Neighbour={pitch:high,pace:1,hello:tr('Ви колядувати?'),yes:tr('Заходьте, пригощу мандаринами!'),no:tr('Спершу колядка, потім двері.')}

// The same number for the same door and ring, whoever presses it.
export function chance(door:Pick<Doorway,'x'|'z'>,k:number){
  const s=Math.sin(Math.round(door.x*10)*12.9898+Math.round(door.z*10)*78.233+k*37.719)*43758.5453
  return s-Math.floor(s)
}
export const late=(hour:number)=>hour>=23||hour<6
export type Answer=Voice&{flat:number;hello?:string;reply:string;opens:boolean}
// The buzzer picks the next flat of the stair with every ring.
export function ring(door:Doorway,count:number,hour:number,winter:boolean,enterable=true):Answer{
  const first=1+20*Math.floor(chance(door,1)*7),flat=first+(Math.floor(chance(door,2)*20)+count*7)%20
  const roll=(k:number)=>chance(door,flat*11+k)
  if(roll(3)<.14)return {flat,pitch:0,pace:1,reply:tr('Ніхто не відповідає'),opens:false}
  const who=late(hour)?night[Math.floor(roll(4)*night.length)]:winter&&roll(5)<.2?frosty:neighbours[Math.floor(roll(6)*neighbours.length)]
  const opens=enterable&&!!who.yes&&roll(7)<.68
  return {flat,pitch:who.pitch,pace:who.pace,hello:who.hello,reply:opens?who.yes!:who.no,opens}
}

const homes:readonly string[]=[tr('Хвилинку, собаку закрию!'),tr('Молоко вже купили, дякуємо!'),tr('Ми нічого не замовляли.'),tr('Зайняті, помідори закриваємо!'),tr('Хто? Зараз окуляри знайду…')]
const cold:readonly string[]=[tr('Не відчиню, тепло випущу!'),homes[0],homes[2],homes[4]]
export type Knock={reply:string;dog:boolean;voice:boolean}
export function knock(door:Doorway,count:number,hour:number,winter:boolean):Knock{
  const roll=chance(door,20+count),dog=chance(door,40)<.5
  const list=winter?cold:homes
  if(late(hour)||roll<.3)return {reply:dog?tr('Відповів лише собака'):tr('Ніхто не відчиняє'),dog,voice:false}
  return {reply:list[Math.floor(roll*97)%list.length],dog,voice:true}
}

const notes:readonly string[]=[tr('«Переоблік»'),tr('«Технічна перерва 15 хвилин»'),tr('«Приймаємо товар»'),tr('«Скоро буду»')]
const clock=(hour:number)=>hour+':00'
export const shopShut=(door:Doorway,hour:number)=>door.row!==undefined&&!openAt(door.row,hour)
export function locked(door:Doorway,hour:number){
  if(door.kind!=='shop')return chance(door,50)<.5?tr('Зачинено'):tr('Двері не піддаються')
  if(shopShut(door,hour))return tr('Зачинено · відчиняють о ')+clock(schedules[door.row!][0])
  return tr('Зачинено · на дверях папірець ')+notes[Math.floor(chance(door,51)*notes.length)]
}

const sellers:Readonly<Record<'books'|'bake'|'pharmacy'|'market',readonly string[]>>={
  books:[tr('Словники на верхній полиці, підручники праворуч.'),tr('Читайте, скільки хочете. Тільки сторінки не загинайте.')],
  bake:[tr('Пиріжки з капустою ще теплі.'),tr('Торти розібрали зранку, лишилися булочки.')],
  pharmacy:[tr('Вітаміни, пластир, від кашлю?'),tr('Без рецепта можу порадити тільки чай із лимоном.')],
  market:[tr('Хліб привезли пів години тому.'),tr('Решти з п’ятисот не буде!')]
}
export const seller=(kind:keyof typeof sellers,count:number)=>sellers[kind][count%sellers[kind].length]
