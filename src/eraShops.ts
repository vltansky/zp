import type {Building,Item,Point} from './types.ts'
import {cafeFor} from './cafes.ts'

// The game shows 2015–2016. Along бульвар Шевченка and around площа
// Маяковського, OSM shop points created after 2016 (node id above about
// 4.6e9, mapped from early 2017) are later tenants, not evidence for that
// era: Корица, People, BLAST, ПивBurger, Amy Shop, IQ Pizza, Jays, Lavazza
// and others. Earlier points (Фиеста, Шелест, Istanbul, ОТП Банк, Ощадбанк,
// Sandwich Market…) stay. A node id dates the map edit, not the opening.
// The ground floors already traded in 2015–2016, so a later tenant leaves
// an unnamed frontage: it keeps the shop paving but no sign or terrace.
const eraLimit=4.6e9
const eraBuildings=new Set([
  118587478,118587475,118587476,137939398,137939400,138150861,138219143,138219151,143977979,164372384,
  60908477,60908481,112577435,1383635459,112577440,112577406
])

// Occupants legible on dated Commons photographs, placed on a footprint wall
// between data vertices `from`→`to` at `at` metres from `from`. 24/41: signs
// on the 2016 and 2017 views (Kon v ant; ЯдвигаВереск) and the view from the
// aviators' memorial. 151: the «Стрекоза» pavilion on the 2014 view. Exact
// positions along the walls are estimates.
const photographed:{building:number;from:number;to:number;at:number;name:string;retail:string}[]=[
  {building:143977979,from:4,to:5,at:33.5,name:'Аптека',retail:'pharmacy'},
  {building:143977979,from:4,to:5,at:24.5,name:'Продовольча крамниця',retail:'convenience'},
  {building:143977979,from:6,to:7,at:7.2,name:'Взуття',retail:'shoes'},
  {building:143977979,from:7,to:0,at:6,name:'Елегант',retail:'clothes'},
  {building:60908481,from:3,to:4,at:7,name:'Стрекоза',retail:'clothes'}
]

const wallPoint=(p:Point[],from:number,to:number,at:number):Point=>{
  const [ax,az]=p[from],[bx,bz]=p[to],l=Math.hypot(bx-ax,bz-az)
  return [ax+(bx-ax)*at/l,az+(bz-az)*at/l]
}
const near=(b:Building,[x,z]:Point,r:number)=>b.p.some(([u,v],i)=>{
  const [s,t]=b.p[(i+1)%b.p.length],dx=s-u,dz=t-v,k=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-u-k*dx,z-v-k*dz)<r
})

export function eraItems(items:Item[],buildings:Building[]):Item[]{
  const scope=buildings.filter(b=>eraBuildings.has(b.id))
  if(!scope.length)return items
  // Catalogue cafes carry their own dated evidence.
  const later=(i:Item)=>i.type==='shop'&&(i.node??0)>eraLimit&&!cafeFor(i)&&scope.some(b=>near(b,i.p,9))
  const added=photographed.flatMap(s=>{
    const b=scope.find(o=>o.id===s.building)
    if(!b||b.p.length<=Math.max(s.from,s.to))return []
    return [{type:'shop',p:wallPoint(b.p,s.from,s.to,s.at),name:s.name,retail:s.retail} as Item]
  })
  return [...items.map(i=>later(i)?{type:'frontage',p:i.p} as Item:i),...added]
}
