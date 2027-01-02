import {dumkaApron} from './dumkaTerraces.ts'
import {distance,key,size,type Cell,type World} from './geography.ts'
import {tr} from './i18n.ts'
import {playSites} from './labourParkMemory.ts'
import {banks} from './pastimes/banks.ts'
import {rememberedGames} from './places/scenery/pravdyYards.ts'
import {driveAt} from './restaurantCourt.ts'
import {town} from './towns.ts'
import type {Place,Point} from './types.ts'
import {yardGames} from './yardGames.ts'

/** Something the player can do. `name` is the action, `current` is where. */
export interface Activity extends Place{
  icon:string
  /** The place is known by its own name, so the map writes it above the action. */
  titled?:true
}
type Box=readonly [left:number,top:number,right:number,bottom:number]
type YardKind='swing'|'domino'|'bars'

const swingNote=()=>tr('Гойдайтеся в такт, щоб зробити повний оберт.')

// The points come from the data that places the action itself, so a mark
// cannot promise something that is not there. Checked by qa/activities.spec.ts.
let known:readonly Activity[]|undefined
export function activities():readonly Activity[]{
  if(known)return known
  // Every mark below is a place in Запоріжжя.
  if(town)return known=[]
  const menu=driveAt(6.5,0)
  const at=(id:string,icon:string,p:Point,name:string,current:string,note:string):Activity=>({id:'poi/do/'+id,icon,p,target:p,name,current,note})
  return known=[
    {...at('dumka','beer',[dumkaApron[0],dumkaApron[1]],tr('Випити пива'),tr('Думка'),tr('Сядьте за столик на терасі.')),titled:true},
    at('swings','swing',playSites.swings,tr('Погойдатися'),tr('Гойдалки біля трактора'),swingNote()),
    {...at('mcdrive','burger',menu,tr('Замовити бургер'),tr('МакДрайв'),tr('Заїдьте на авто й зупиніться біля меню.')),titled:true},
    // Without the `poi/` prefix the player lands on the bank itself. The nearest
    // pavement, where addresses lead, can be 160 m away.
    ...banks.map(({p,yaw},i):Activity=>{
      const a=yaw*Math.PI/180
      return {...at('','fish',p,tr('Порибалити'),tr('Риболовля'),tr('Вудка чекає біля води.')),
        id:'fish/'+i,target:[p[0]+12*Math.sin(a),p[1]-12*Math.cos(a)]}
    })
  ]
}

function yardActivity(kind:YardKind,p:Point):Activity{
  const [name,current,note]=kind==='swing'?[tr('Погойдатися'),tr('Гойдалки у дворі'),swingNote()]
    :kind==='domino'?[tr('Зіграти в доміно'),tr('Доміно у дворі'),tr('Підійдіть до столика.')]
    :[tr('Підтягнутися'),tr('Турнік у дворі'),tr('Станьте під перекладину.')]
  return {id:'poi/yard/'+kind+'/'+p.map(Math.round).join(),icon:kind,p,target:p,name,current,note}
}
const cells=new WeakMap<Cell,readonly Activity[]>()
function cellActivities(world:World,cell:Cell){
  let list=cells.get(cell)
  if(list)return list
  const found:Activity[]=[]
  const mine=([x,z]:Point)=>Math.floor(x/size)===cell.i&&Math.floor(z/size)===cell.j
  for(const g of [...yardGames(world,cell),...rememberedGames.filter(g=>mine(g.p))])
    if(g.kind!=='rug')found.push(yardActivity(g.kind,g.p))
  for(const d of cell.details){
    // A playground lies in every cell it touches. The cell of its swing owns it.
    const unit=d.kind==='playground'?d.play?.find(u=>u.kind==='swing'):undefined
    if(unit&&mine([unit.x,unit.z]))found.push(yardActivity('swing',[unit.x,unit.z]))
  }
  cells.set(cell,list=found)
  return list
}
/** Yard swings, tables and bars inside the box. The city has hundreds, so ask for a part of it. */
export function yardActivities(world:World,[l,t,r,b]:Box){
  const found:Activity[]=[]
  for(let i=Math.floor(l/size);i<=Math.floor(r/size);i++)for(let j=Math.floor(t/size);j<=Math.floor(b/size);j++){
    const cell=world.cells.get(key(i,j))
    if(cell)for(const a of cellActivities(world,cell))if(a.p[0]>=l&&a.p[0]<=r&&a.p[1]>=t&&a.p[1]<=b)found.push(a)
  }
  return found
}
const around=([x,z]:Point,r:number):Box=>[x-r,z-r,x+r,z+r]
const closest=(list:readonly Activity[],p:Point)=>[...list].sort((a,b)=>distance(a.p,p)-distance(b.p,p))

/** One row for each thing to do. Where there are many, the row leads to the nearest. */
export function activityList(world:World,from:Point):Activity[]{
  const rows=activities().filter(a=>a.icon!=='fish')
  rows.push(...closest(activities().filter(a=>a.icon==='fish'),from).slice(0,1))
  for(const kind of ['domino','bars'] as const)for(const reach of [250,600,1500]){
    const near=closest(yardActivities(world,around(from,reach)).filter(a=>a.icon===kind),from)[0]
    // The corner of the box is farther than its side. Something closer may lie just outside.
    if(!near||distance(near.p,from)>reach)continue
    rows.push(near)
    break
  }
  return rows
}
/** What the minimap points out: the two nearest things within `reach` metres. */
export const nearbyActivities=(world:World,from:Point,reach:number)=>
  closest([...activities(),...yardActivities(world,around(from,reach))].filter(a=>distance(a.p,from)<reach),from).slice(0,2)
