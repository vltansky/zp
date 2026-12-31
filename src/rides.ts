import {tr} from './i18n.ts'

// What a player can be in the city besides a driver of a car, for the start
// lobby. The transport menu (transport.ts) offers the same.
export type Ride='stork'|'heli'|'boat'|'foot'|'tram'|'trolley'|'bus'|'van'
export const rides:readonly {id:Ride;name:string;note:string}[]=[
  {id:'stork',name:tr('Лелека'),note:tr('Злетите просто з вибраного місця')},
  {id:'heli',name:tr('Гелікоптер'),note:tr('Стане поруч із вибраним місцем')},
  {id:'boat',name:tr('Моторний човен'),note:tr('Почнете біля найближчого причалу')},
  {id:'tram',name:tr('Трамвай'),note:tr('Почнете на найближчому маршруті')},
  {id:'trolley',name:tr('Тролейбус'),note:tr('Почнете на найближчому маршруті')},
  {id:'bus',name:tr('Автобус'),note:tr('Почнете на найближчому маршруті')},
  {id:'van',name:tr('Маршрутка'),note:tr('Почнете на найближчому маршруті')},
  {id:'foot',name:tr('Пішки'),note:tr('Авто чекатиме поруч')}
]
export const tours:readonly Ride[]=['tram','trolley','bus','van']
