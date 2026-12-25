import {sobornyiAds2015,type Display} from './sobornyiAds2015.ts'
import {roadsideAds,type Roadside} from './roadsideAds.ts'
import {avenueAds,type Ad} from './avenueAds.ts'
import {pair,type TablePlan} from './cafeTable.ts'
import {nearStem} from './stemClearance.ts'
import {distance,inArea,inside,isDrive,isRail,key,nearest,random,size,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {hasRetailWall,retailWall,units} from './sobornyiPlan.ts'
import {shopDoor,shopfronts,walls} from './storefronts.ts'
import {retailStyle} from './retail.ts'
import {cafeFor,terraceKeys} from './cafes.ts'
import {dumkaBays,dumkaTable,dumkaRailDepth,dumkaTerraces,dumkaVenue} from './dumkaTerraces.ts'
import type {Point} from './types.ts'

export type Artwork='ukrtelecom'|'travel'|'optics'
type Shape=readonly [height:number,form:number,clearance:number,width:number]
type Feature={p:Point;angle:number;seed:number;outdoor?:number;venue?:string}&(
  {kind:'advert';ad:Ad|Display|Roadside}|
  {kind:'tree';shape:Shape;bed:boolean}|
  {kind:'table';plan:TablePlan}|
  {kind:'citylight'|'bench'|'board'|'planter'|'terrace-rail'|Artwork}
)
// OSM outdoor_seating=yes plus Dumka, matched by business node in the city
// snapshot. Furniture counts and spacing are inferred, never survey points.
// Sobornyi 169 is absent: outdoor seating at node 442489297 was added in 2026.
const outdoor=new Set([
  622290164,2431416232,dumkaVenue,4258505969,4549720558,
  4809992724,4965892940,5518738829,5518743827,10115600317,10814902879,
  10814993885,11387291447,12855449784,13201059084,13201059110,13890784202,
  13890809901,14163628998,14182662055,14202160074,14276822880,14384443725,
  14384468615,14384523599,...terraceKeys
])
const plans=new WeakMap<World,Map<number,Feature[]>>()
export type AvenuePlan=[number,Feature[]][]
export function cafeBay(unit:{name?:string},seed:number){
  return !unit.name&&seed%7===0
}

// The former height sets the collision radius, so a more varied silhouette
// must never grow the footprint. Mix adjacent bay IDs before the first draw
// and keep this sequence independent of furniture and page load order.
function shopTree(seed:number,bannerOffset?:number):Shape{
  const limit=6.1+seed%6*.48
  // At 133 the 2017 view shows a tall tree by the banner and a smaller
  // one towards the travel office. Reuse the nearest two existing wells.
  if(bannerOffset!==undefined){
    if(Math.abs(bannerOffset)<6.7)return [limit,0,2.18,limit*.79]
    if(Math.abs(bannerOffset-13.4)<6.7)return [4.85,2,2.04,3.44]
  }
  const vary=random(Math.imul(seed,0x9e3779b1))
  const h=Math.min(limit,4.8+4.5*vary())
  return [h,Math.floor(vary()*3),Math.min(h*.42,2.24+.66*vary()),h*(.51+.27*vary())]
}

function plan(world:World){
  const pages=new Map<number,Feature[]>()
  // Furniture belongs to its midpoint tile, even across a boundary from
  // the wall. Resolve once after the city's shop index has been populated.
  const add=(feature:Feature)=>{
    const [x,z]=feature.p,k=key(Math.floor(x/size),Math.floor(z/size))
    const list=pages.get(k)??[]
    list.push(feature);pages.set(k,list)
  }
  const taken:Point[]=[]
  for(const [seed,[ad,p]] of avenueAds.entries()){
    const angle=ad==='banner'?-.868:ad==='bank'||ad==='miraton'?.68:.68-Math.PI/2
    add({kind:'advert',ad,seed,p,angle})
    if(ad!=='banner')taken.push(p)
  }
  const clear=(p:Point,r:number)=>{
    const [x,z]=p,cell=world.near(x,z)
    return !world.wall(x,z,r)&&!world.wet(x,z)
      &&!cell.crossings.some(c=>inCrossing(c,x,z,r))
      &&!cell.covers.some(d=>d.kind==='bus_stop'&&distance(p,d.p[0])<5.6)
      &&!cell.edges.some(e=>(isDrive(e.r)||isRail(e.r)||e.r.footway==='crossing')&&
        distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+r)
      &&!taken.some(q=>distance(p,q)<r+1.35)
  }
  for(const b of world.city.buildings){
    if(!hasRetailWall(b.id))continue
    for(const {a,end,length} of walls(b)){
      if(!retailWall(b,a,end))continue
      const angle=Math.atan2(end[1]-a[1],end[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle)
      const at=(u:number,v:number):Point=>[a[0]+u*c-v*s,a[1]+u*s+v*c]
      // The 2017 street photo places the banner left of the travel office
      // on the square end of 133. Its exact distance along the wall is estimated.
      const banner=b.id===60908472?length-44:undefined
      if(banner!==undefined){
        add({p:at(banner,.57),angle,kind:'ukrtelecom',seed:b.id})
        add({p:at(length-1.17,.43),angle,kind:'travel',seed:b.id})
      }
      const row=units(b.id,length,shopfronts.get(b)?.get(a)??[])
      for(const [i,unit] of row.entries()){
        const seed=b.id+i,coffee=cafeBay(unit,seed),pizza=unit.name==='Мавра Піца'
        if(coffee||pizza){
          if(unit.w>5)for(const side of [-1,1]){
            const p=at(unit.x+side*unit.w*.32,2.41)
            if(clear(p,1.04)){add({p,angle,kind:'table',plan:pair,seed});taken.push(p)}
          }
        }
        if(b.id===60908472&&unit.name==='Оптика "Центральна"'){
          add({p:at(unit.x,.39),angle,kind:'optics',seed})
        }
      }
      const plaza=b.number==='158'||b.number==='160'
      for(let u=6,i=0;u<length-3;u+=plaza?11.7:13.4,i++){
        // Leave the travel office approach clear at the end of the row.
        const p=at(b.id===60908472&&length-u<9?u-3.4:u,plaza?10.3:5.91)
        if(row.some(t=>t.name&&Math.abs(t.x-u)<(t.shop?1.65:5.7))||!clear(p,1.32))continue
        const seed=b.id+i,shape=shopTree(seed,banner===undefined?undefined:u-banner)
        add({p,angle,kind:'tree',seed,shape,bed:true});taken.push(p)
      }
    }
  }
  // Two crowns flank the driveway in Petishkin's May 2012 view. Their
  // centres are inferred from the perspective and the mapped pavement.
  const a=world.steel
  if(a)for(const [along,out,h,width] of [[-7.15,7.68,14.67,12.08],[13.15,7.94,15.31,11.24]]){
    const p:Point=[a.x+a.u*along-a.v*out,a.z+a.v*along+a.u*out]
    if(clear(p,1.05))add({p,angle:Math.atan2(a.v,a.u),kind:'tree',seed:along<0?191:193,shape:[h,0,2.69,width],bed:false})
  }
  const served=new Set<number>()
  const names=new Map<number,string>([[dumkaVenue,'Думка']])
  for(const i of world.city.items)if(i.node&&i.name&&outdoor.has(i.node)&&!names.has(i.node))names.set(i.node,i.name)
  function seat(p:Point,angle:number,node:number,seed:number){
    const cell=world.near(...p)
    if(!clear(p,node===dumkaVenue?1.1:1.15)||
      cell.walks.some(d=>d.to&&distance(p,nearest(...p,d.p,d.to))<1.85)||
      cell.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+1.05)||
      cell.items.some(i=>i.type==='bench'&&distance(p,i.p)<3))return false
    add({p,angle,kind:'table',plan:node===dumkaVenue?dumkaTable:pair,seed,outdoor:node,venue:names.get(node)})
    served.add(node)
    taken.push(p)
    return true
  }
  // Small props stay off door approaches and keep a passing gap to tables.
  function prop(p:Point,angle:number,kind:'board'|'planter',seed:number,r:number){
    const cell=world.near(...p)
    if(world.wall(...p,r-.1)||world.wet(...p)||nearStem(world,...p,.9)||
      cell.crossings.some(c=>inCrossing(c,...p,r))||
      cell.covers.some(d=>distance(p,d.p[0])<(d.kind==='bus_stop'?5.6:2.2))||
      cell.edges.some(e=>(isDrive(e.r)||isRail(e.r)||e.r.footway==='crossing')&&distance(p,nearest(...p,e.a,e.b))<e.r.w/2+r+.35)||
      cell.walks.some(d=>d.to&&distance(p,nearest(...p,d.p,d.to))<1.2)||
      cell.items.some(i=>(i.type==='bench'||i.type==='bus_stop')&&distance(p,i.p)<2)||
      taken.some(q=>distance(p,q)<r+1.05))return false
    add({p,angle,kind,seed})
    taken.push(p)
    return true
  }
  for(const b of world.city.buildings){
    const venues=shopfronts.get(b)
    if(!venues&&b.id!==680080215)continue
    for(const {a,end,length} of walls(b)){
      const angle=Math.atan2(end[1]-a[1],end[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle)
      const at=(u:number,v:number):Point=>[a[0]+u*c-v*s,a[1]+u*s+v*c]
      const place=(u:number,v:number,node:number)=>u>=1.25&&u<=length-1.25&&seat(at(u,v),angle,node,node+Math.round(u))
      if(b.id===680080215){
        // Both arches and the centre doors have independent through routes.
        if(a===b.p[14])for(const {offset,width} of dumkaTerraces){
          const middle=length/2+offset,count=Math.ceil(width/.56)
          for(let i=0;i<dumkaBays;i++)place(middle+width*((i+.5)/dumkaBays-.5),2.26,dumkaVenue)
          // Return wall at the arch end. Leave the central approach open.
          for(let i=1;i<9;i++)add({
            p:at(middle+Math.sign(offset)*width/2,i*dumkaRailDepth/9),angle,kind:'terrace-rail',seed:i
          })
          for(let i=0;i<=count;i++)add({
            p:at(middle+width*(i/count-.5),dumkaRailDepth),angle,kind:'terrace-rail',seed:i
          })
        }
        continue
      }
      for(const shop of venues?.get(a)??[]){
        const {center,source}=shop
        if(!('node' in source)||!source.node||!outdoor.has(source.node))continue
        // Reserve room beside the asymmetric door for the tables and chairs.
        const door=shopDoor(shop)
        const left=Math.min(center-2.18,door-1.74)
        const right=Math.max(center+2.18,door+1.74)
        const leftSeated=place(left,2.51,source.node)
        const rightSeated=place(right,2.51,source.node)
        // Planters close both ends only when both tables fit.
        if(leftSeated&&rightSeated){
          prop(at(left-1.57,2.51),angle,'planter',source.node-1,.42)
          prop(at(right+1.57,2.51),angle,'planter',source.node+1,.42)
        }
      }
      // An A-frame menu at the display end, clear of the door approach.
      for(const {center,width,source} of venues?.get(a)??[]){
        const {kind}=retailStyle(source,0)
        if(kind!=='cafe'&&kind!=='bake')continue
        // Leave the photographed stairs on the right of Espressio unobstructed.
        const u=center+(cafeFor(source)?.id==='espressio'?-1:1)*(width/2-.55)
        if(u>1&&u<length-1)prop(at(u,.98),angle,'board',Math.round(u*7)+b.id,.36)
      }
    }
  }
  // Reserve confirmed fronts first. A park cafe may have no mapped building,
  // so never attach its name to the nearest unrelated residential entrance.
  for(const {node,p} of world.city.items){
    if(!node||!outdoor.has(node)||served.has(node))continue
    const cell=world.near(...p)
    const wall=cell.walls.flatMap(b=>walls(b).map(({a,end})=>{
      const foot=nearest(...p,a,end)
      return {foot,d:distance(p,foot),angle:Math.atan2(end[1]-a[1],end[0]-a[0]),indoor:inside(...p,b.p)}
    })).sort((l,r)=>l.d-r.d)[0]
    const edge=world.street(...p).edge
    const front=wall&&wall.d<9
    const angle=front?wall.angle:edge?Math.atan2(edge.b[1]-edge.a[1],edge.b[0]-edge.a[0]):0
    const anchor=front&&wall.indoor?wall.foot:p
    const c=Math.cos(angle),s=Math.sin(angle)
    let count=0
    // Prefer a pair flanking the entrance. Search either bank of a path
    // only when the POI is outside the building.
    search:for(const v of front&&wall.indoor?[2.5,1.65,3.8,5.5,7.2]:[0,2.7,-2.7,4.6,-4.6,6,-6]){
      for(const u of [-2.3,2.3,-4.9,4.9,-7.4,7.4]){
        const q:Point=[anchor[0]+u*c-v*s,anchor[1]+u*s+v*c]
        const tile=world.near(...q)
        if(nearStem(world,...q,1.6)||tile.areas.some(o=>['parking','water','playground','pitch','flowerbed'].includes(o.type)&&inArea(...q,o))||
          tile.covers.some(o=>distance(o.p[0],q)<2.1)||
          [-1,1].some(k=>Math.abs(world.height(q[0]+c*k,q[1]+s*k)-world.height(...q))>.16))continue
        if(seat(q,angle,node,node+Math.round(u))&&++count===2)break search
      }
    }
  }
  // Photograph anchors only. The boards in the foreground are between
  // carriageways. At 230 the seats face the walk from its building side.
  for(const b of world.city.buildings){
    if(b.id===516064593)add({kind:'citylight',seed:170,p:[2009.2,1091.81],angle:.68+Math.PI/2})
    if(b.id===428986870)add({kind:'citylight',seed:172,p:[1907.85,1009.97],angle:.68+Math.PI/2})
    if(b.id===163553701)add({kind:'citylight',seed:222,p:[-555,-989.8],angle:.68+Math.PI/2})
    if(b.id===162775560)for(const p of [[-850.1,-1251.55],[-840.1,-1243.2]] as Point[]){
      if(clear(p,1.15)&&!nearStem(world,...p,1.45)&&!world.near(...p).items.some(i=>i.type==='bench'&&distance(p,i.p)<3))
        add({kind:'bench',seed:230,p,angle:.695})
    }
  }
  for(const [seed,site] of [...sobornyiAds2015,...roadsideAds].entries())add({kind:'advert',seed,...site})
  return pages
}

export function avenueLayout(world:World){
  let pages=plans.get(world)
  if(!pages){
    const baked=world.city.surveyIndex?.geometry?.avenue
    if(baked){
      pages=new Map()
      // Furniture and its contact shadows share the two authored table plans.
      for(const [id,row] of baked)pages.set(id,row.map(f=>f.kind==='table'
        ?{...f,plan:f.outdoor===dumkaVenue?dumkaTable:pair}:f))
    }else pages=plan(world)
    plans.set(world,pages)
  }
  return pages
}

// A few park and beach POIs have no building polygon. Reuse the city's
// kiosk model and collision index only after every terrace has a footprint.
export function terraceCounters(w:World,index:(d:import('./mapDetail.ts').MapDetail)=>void){
  if(!w.city.items.some(i=>i.node&&outdoor.has(i.node)))return
  const layout=[...avenueLayout(w).values()].flat()
  for(const {node,p,name} of w.city.items){
    if(!node||!outdoor.has(node))continue
    const row=layout.filter(t=>t.outdoor===node)
    if(!row.length||w.wall(...p,8)||w.near(...p).covers.some(o=>o.kind==='kiosk'&&distance(o.p[0],p)<9))continue
    const {angle}=row[0],c=Math.cos(angle),s=Math.sin(angle)
    const centre:Point=[(row[0].p[0]+row.at(-1)!.p[0])/2,(row[0].p[1]+row.at(-1)!.p[1])/2]
    for(const d of [-3.7,3.7,-5,5]){
      const q:Point=[centre[0]-s*d,centre[1]+c*d]
      const tile=w.near(...q)
      if(w.wall(...q,2.3)||w.wet(...q)||nearStem(w,...q,2.5)||layout.some(t=>distance(q,t.p)<3.4)||
        tile.edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2+2.5)||
        tile.walks.some(e=>e.to&&distance(q,nearest(...q,e.p,e.to))<3)||
        tile.covers.some(o=>distance(q,o.p[0])<7)||tile.items.some(o=>o.node!==node&&distance(q,o.p)<3)||
        tile.areas.some(o=>['parking','pitch','playground','water','flowerbed'].includes(o.type)&&inArea(...q,o))||
        [-2,2].some(k=>Math.abs(w.height(q[0]+c*k,q[1]+s*k)-w.height(...q))>.25))continue
      index({kind:'kiosk',id:'terrace/'+node,name,estimated:true,p:[q],angle:angle+(d>0?Math.PI:0),area:5.5})
      break
    }
  }
}
