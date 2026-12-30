import {playerStore} from './playerSave.ts'
import {tr} from './i18n.ts'
import {yardGames} from './yardGames.ts'
import {nearest,key,size,type World} from './geography.ts'
import type {Point} from './types.ts'

// Things of the city worth finding with the camera. Loaded with the photo mode
// or the task list, never at the start. Nothing is added to the scene: every
// find is a model with its own notes in docs/, and only facts from there or
// from docs/album.md may stand in `note`.
export interface Find{
  id:string
  title:string
  // Where to look, without giving it away on the map.
  hint:string
  note:string
  // One point, or a line for something long. Empty for `yard`.
  at:Point[]
  // Metres to it at the most, and how much of it stands around the point.
  far:number
  size:number
}
export const album:readonly Find[]=[
  {id:'clock',title:tr('Годинник закоханих'),hint:tr('Початок бульвару Шевченка, зовсім поруч із Соборним.'),
    note:tr('Музичний годинник бульвару. Його ще звуть Лавкою примирення.'),at:[[474.3,-111.4]],far:45,size:4},
  {id:'round-house',title:tr('Круглий будинок'),hint:tr('Будинок-підкова в Соцмістечку, усередині цілий двір.'),
    note:tr('Його збудували в 1930-х для працівників «Запоріжсталі».'),at:[[67,-937]],far:150,size:95},
  {id:'tower',title:tr('Будинок із вежею'),hint:tr('Проспект Металургів, 1. Шукайте білу колонаду над дахами.'),
    note:tr('Вежа стоїть на розі проспекту Металургів і Рекордної.'),at:[[-80,-1265]],far:140,size:26},
  {id:'steelworker',title:tr('Сталевар'),hint:tr('Проспект Металургів. Він прикриває очі рукою.'),
    note:tr('Пам’ятник людям, які працюють біля печей.'),at:[[141.4,-1609.4]],far:50,size:5},
  {id:'dam',title:tr('ДніпроГЕС'),hint:tr('Гребля, якою можна переїхати на той берег.'),
    note:tr('Дуга на 47 прольотів перегороджує Дніпро біля Хортиці.'),at:[[-1408.8,-1797.2],[-1453,-1917.6],[-1561.6,-2048.6],[-1744.4,-2157],[-1894.4,-2194.1]],far:700,size:120},
  {id:'cascade',title:tr('Каскад «Райдуга»'),hint:tr('Вознесенівський парк: сходи, вода й арка нагорі.'),
    note:tr('Вода спускається шістьма терасами до нижньої чаші.'),at:[[458,1687],[517.7,1606.5]],far:110,size:14},
  {id:'ladle',title:tr('Слава праці'),hint:tr('На площі Фестивальній щось нахилене й червоне.'),
    note:tr('Ківш, потік металу й золоте колосся.'),at:[[2198.2,1380.2]],far:55,size:6},
  {id:'circus',title:tr('Цирк'),hint:tr('Купол на Рекордній, 41.'),
    note:tr('Працює з 1972 року.'),at:[[1904.7,416.3]],far:150,size:42},
  {id:'plane',title:tr('Літак на п’єдесталі'),hint:tr('Дальній кінець бульвару Шевченка, ближче до Дніпра.'),
    note:tr('Пам’ятник авіаторам.'),at:[[19.3,454.7]],far:55,size:6},
  {id:'yard',title:tr('Доміно у дворі'),hint:tr('У дворах житлових кварталів, біля під’їздів. Стіл із лавками або рама з килимом.'),
    note:tr('Наступний хід за вами.'),at:[],far:14,size:2.5}
]
export interface Lens{x:number;y:number;z:number;yaw:number;fov:number}
function spots(w:World,f:Find,c:Lens):Point[]{
  if(f.at.length>1)return f.at.slice(1).map((b,i)=>nearest(c.x,c.z,f.at[i],b)).concat(f.at)
  if(f.at.length)return f.at
  const out:Point[]=[],i=Math.floor(c.x/size),j=Math.floor(c.z/size)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const cell=w.cells.get(key(a,b))
    if(cell)for(const g of yardGames(w,cell))if(g.kind!=='bars')out.push(g.p)
  }
  return out
}
// The find in the middle of the picture, with nothing solid in front.
export function framed(w:World,c:Lens,skip:(id:string)=>boolean=()=>false):Find|undefined{
  const half=Math.min(32,c.fov*.4)*Math.PI/180
  let best:Find|undefined,off=half
  for(const f of album){
    if(skip(f.id))continue
    for(const [x,z] of spots(w,f,c)){
      const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz)
      if(d>f.far)continue
      const turn=Math.atan2(dx,-dz)-c.yaw,away=d<f.size?0:Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))
      if(away>=off)continue
      // Above the roofs nothing stands in the way.
      let clear=true
      if(c.y-w.ground(c.x,c.z)<16)for(let s=2;s<d-f.size&&clear;s+=2)clear=!w.wall(c.x+dx*s/d,c.z+dz*s/d,.1)
      if(clear){best=f;off=away}
    }
  }
  return best
}
const store='zp-album'
export function found():string[]{
  try{
    const list:unknown=JSON.parse(playerStore.getItem(store)??'[]')
    return Array.isArray(list)?album.filter(f=>list.includes(f.id)).map(f=>f.id):[]
  }catch{return kept}// Blocked storage: the album lasts until the page closes.
}
let kept:string[]=[]
export function keep(id:string){
  kept=[...new Set([...found(),id])]
  try{playerStore.setItem(store,JSON.stringify(kept))}catch{/* See found. */}
  return kept.length
}
