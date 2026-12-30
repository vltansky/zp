import {tr} from '../i18n.ts'

// Routes between places that belong together, run against the player's own best
// time. Each has a reason to exist: a street, a dam or a quarter with a history.
export interface Challenge{
  id:string
  // Ids of places in places.ts. A long place, like the dam, is run end to end.
  from:string
  to:string
  drive:boolean
  title:string
  why:string
}
export const challenges:readonly Challenge[]=[
  {id:'boulevard',from:'clock',to:'plane',drive:false,title:tr('Бульвар до Дніпра'),
    why:tr('Пробіжка всім бульваром Шевченка: від годинника закоханих до літака ближче до Дніпра.')},
  {id:'avenue',from:'spire',to:'station',drive:true,title:tr('Увесь Соборний'),
    why:tr('Від сталевого шпиля до вокзалу через усе місто. Дорогою годинник, універмаг, бібліотека й театр.')},
  {id:'dam',from:'dam',to:'dam',drive:true,title:tr('Греблею на той берег'),
    why:tr('47 прольотів ДніпроГЕСу за одну поїздку.')},
  {id:'sotsmisto',from:'round-house',to:'steelworker',drive:false,title:tr('Соцмістом пішки'),
    why:tr('Від Круглого будинку до Сталевара кварталами, які будували для металургів.')},
  {id:'island',from:'mamay',to:'sich',drive:true,title:tr('Козацька дорога'),
    why:tr('Через Хортицю: від Козака Мамая до Запорозької Січі.')}
]
