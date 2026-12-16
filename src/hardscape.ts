import type {Area,Point} from './types.ts'
import type {Cell} from './geography.ts'

const gardens=new WeakMap<Area,Point[][]>()
export function alleyBeds(a:Area){
  if(a.id!==2180602||!a.holes)return []
  if(!gardens.has(a)){
    // OSM has one row. The view from the covered market shows two.
    // Reflect the measured outlines across pedestrian way 689067085.
    const len=Math.hypot(140.14,174.79),dx=140.14/len,dz=-174.79/len
    const opposite=a.holes.map(h=>h.map(([x,z]):Point=>{
      const side=(z-389.57)*dx-(x-1204.35)*dz
      return [x+2*side*dz,z-2*side*dx]
    }))
    gardens.set(a,[...a.holes,...opposite])
  }
  return gardens.get(a)!
}

// Place the standards toward the promenade, between successive trees.
// Ground illumination and visible lamps use the same anchor at night.
export function alleyLight(bed:Point[],idx:number,perSide:number):Point|undefined{
  if(idx%perSide%2||bed.length!==4)return
  const side=idx<perSide?1:-1,d=Math.hypot(140.14,174.79)
  const x=bed.reduce((s,p)=>s+p[0],0)/bed.length,z=bed.reduce((s,p)=>s+p[1],0)/bed.length
  return [x+(side*2.04*174.79+2.1*140.14)/d,z+(side*2.04*140.14-2.1*174.79)/d]
}

export function paintSurfaces(g:CanvasRenderingContext2D,cell:Cell,finish=false,platform=false){
  const ring=(p:Point[])=>{
    g.moveTo(...p[0])
    for(let i=1;i<p.length;i++)g.lineTo(...p[i])
    g.closePath()
  }
  for(const a of cell.areas){
    if(!a.use||(a.use==='platform')!==platform||finish&&a.surface!=='paving_stones')continue
    const beds=alleyBeds(a)
    g.beginPath()
    ring(a.p)
    for(const h of beds.length?beds:a.holes??[])ring(h)
    g.fillStyle=finish?'#ff0000':a.surface==='asphalt'?'#00db13':'#0000e0'
    g.fill('evenodd')
    if(!finish)for(const bed of beds){
      g.beginPath();ring(bed)
      g.fillStyle='#860000';g.fill()
      g.strokeStyle='#000083';g.lineWidth=.24;g.stroke()
    }
  }
}

// These category signs reconstruct the trading frontage, not tenant
// records. A mapped tenant or a hand-built facade always owns the wall.
type Bay=[offset:number,width:number,sign:string,retail:string]
const trades=new Map<number,Bay[]>([
  [112577396,[[15,6.4,'КАВА','cafe'],[24,6.2,'ВЗУТТЯ','shoes'],[32,4.8,'СУМКИ','clothes'],[47,6.8,'ОДЯГ','clothes'],[56,5.4,'ОПТИКА','optician']]],
  [112577434,[[7,7.5,'ОБУВЬ','shoes'],[17,6,'СУМКИ','clothes'],[34,7.4,'ВЗУТТЯ','shoes'],[44,6.2,'АКСЕСУАРИ','clothes'],[59,6.2,'ТРИКОТАЖ','clothes']]],
  [112577452,[[6,7.8,'АПТЕКА','pharmacy'],[17,6.8,'БАНК','bank'],[25,5.2,'АТЕЛЬЕ','clothes'],[40,8,'ТРИКОТАЖ','clothes'],[52,7.3,'КАФЕ','cafe'],[68,5.9,'БІЛИЗНА','clothes'],[77,7.7,'КОСМЕТИКА','cosmetics'],[90,6.2,'ОДЯГ','clothes'],[99,5.7,'КАВА','cafe']]],
  [112577461,[[6,6,'СУМКИ','clothes'],[15,7.5,'ВЗУТТЯ','shoes'],[29,7.6,'ОДЯГ','clothes']]]
])
export function marketFronts(id:number,a:Point,b:Point){
  const bays=trades.get(id)
  if(!bays)return
  const side=([x,z]:Point)=>Math.abs((x-1204.35)*.78+(z-389.57)*.626)
  const length=Math.hypot(a[0]-b[0],a[1]-b[1])
  if(side(a)>20||side(b)>20||length<bays.at(-1)![0]+4)return
  return bays.map(([center,width,name,retail])=>({center,width,name,source:{type:'shop',p:a,retail,name}}))
}
