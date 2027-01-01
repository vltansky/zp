import {finish} from './startupWork.ts'
import type {Building,City,Point,Road} from './types.ts'
import type {Frontage} from './storefronts.ts'
import {distance,inside,nearest} from './geography.ts'
import {entryOffsets,facadeEntry} from './stairBays.ts'
import {pairedStairs} from './residential.ts'
import {buildingStyle} from './buildingStyle.ts'
import {shopRows} from './shopRows.ts'

// Sobornyi from DniproHES (#193/#234) to the station end (#1), 2005–2017
// Wikimapia photos: nearly every block facing the carriageway has shops,
// offices or a bank along the whole ground floor, mostly without OSM
// tenants. Each gap between mapped tenants on such a wall becomes a run
// of unsigned glazed bays, so the street stops reading as housing.
// The bay pitch (about 6 m) and fascia height are estimates.
export const prospectStretch={from:-1135,to:5700} as const
// Further than this from the carriageway axis the wall stands behind a
// square or a second row; those courts are not shop streets in the photos.
const prospectReach=50
const parallel=.93,pitch=6.2,margin=.6,doorClear=1.7,minimum=3.4,cornerReach=14

// Checked against the same photo set: these ground floors are not shop rows.
export const prospectExceptions=new Map<number,string>([
  [353766693,'70: regional children’s hospital behind iron railings, 2016 panorama (#645)'],
  [162775557,'234: one restaurant (Консул) behind arched windows and a podium'],
  [162960849,'234: corner return of the same restaurant block'],
  [163552843,'193: corner tower with a gallery door, no shop row'],
  [163553744,'185: constructivist block, one corner shop only'],
  [163552853,'191: police headquarters, Commons 2012-06-23'],
  // Surveyed fronts drawn by their own generators; see the place notes.
  [1489174938,'135: Intourist hotel'],
  [60908465,'145: Dovzhenko cinema place model'],
  [60908477,'149: Vegman ensemble ashlar front'],
  [60908481,'151: Vegman ensemble ashlar front'],
  [114432057,'159: odd-side survey'],
  [52501585,'167: cinema front'],
  [92417267,'171: clock tower wing'],
  [91461846,'173: square wing'],
  [163559970,'175: odd-side survey and spire'],
  [163557387,'181: odd-side survey'],
  [112577435,'186: arcade'],
  [47497952,'196: photographed avenue shops'],
  [49046997,'208: eastern block corner'],
  [87150243,'210: eastern block corner'],
  [680080215,'212: Dumka cinema and terraces'],
  [87150230,'214: square wing'],
  [5674898,'college: no shops by use'],
  [164165399,'150: twelve-storey tower drawn by its own generator'],
])
// Public buildings and hotels keep their own entrances and no shop row:
// the Mahar theatre (41), Teatralnyi hotel (23), the university (74).
const civic=new Set(['theatre','public_building','townhall','courthouse','library','police','arts_centre','cinema','place_of_worship','hotel','university','school','college','hospital'])

interface ProspectWall {building:Building;a:Point;end:Point;length:number;distance:number}
type Taken={center:number;width:number}

function sobornyi(r:Road){
  return r.type==='primary'&&/Соборний/.test(r.name??'')
}
function segments(city:City){
  const list:[Point,Point][]=[]
  for(const r of city.roads??[])if(sobornyi(r))for(let i=1;i<r.p.length;i++)list.push([r.p[i-1],r.p[i]])
  return list
}

// Walls of the stretch that face the prospect: long, parallel to the
// carriageway, on its outward side and with no other footprint between.
export function prospectWalls(city:City,walls:(b:Building)=>{a:Point;end:Point;length:number}[],skip:(b:Building)=>boolean){
  return finish(wallSteps(city,walls,skip))
}

function* wallSteps(city:City,walls:(b:Building)=>{a:Point;end:Point;length:number}[],skip:(b:Building)=>boolean){
  const roads=segments(city).filter(([p,q])=>Math.max(p[0],q[0])>prospectStretch.from-60&&Math.min(p[0],q[0])<prospectStretch.to+60)
  const found:ProspectWall[]=[]
  const reach=prospectReach+5
  const lanes=roads.map(([p,q])=>[Math.min(p[0],q[0])-reach,Math.min(p[1],q[1])-reach,Math.max(p[0],q[0])+reach,Math.max(p[1],q[1])+reach])
  const all=[Math.min(...lanes.map(l=>l[0])),Math.min(...lanes.map(l=>l[1])),Math.max(...lanes.map(l=>l[2])),Math.max(...lanes.map(l=>l[3]))]
  const near:{b:Building;box:number[]}[]=[]
  let pause=0
  for(const b of city.buildings){
    // Most of the city is nowhere near the prospect: reject it without
    // allocating, and hand the thread back in groups.
    if(!(++pause&63))yield
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
    for(const p of b.p){
      const x=p[0],z=p[1]
      if(x<x0)x0=x
      if(x>x1)x1=x
      if(z<z0)z0=z
      if(z>z1)z1=z
    }
    if(x0<all[2]&&x1>all[0]&&z0<all[3]&&z1>all[1])for(const lane of lanes)if(x0<lane[2]&&x1>lane[0]&&z0<lane[3]&&z1>lane[1]){
      near.push({b,box:[x0,z0,x1,z1]})
      break
    }
  }
  for(const {b} of near){
    yield
    // Kiosks, pavilions and low houses keep their own fronts.
    if(skip(b)||prospectExceptions.has(b.id)||[b.amenity,b.tourism,b.type].some(use=>civic.has(use??""))||buildingStyle(b).levels<3)continue
    for(const {a,end,length} of walls(b)){
      if(length<8)continue
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      const mid:Point=[(a[0]+end[0])/2,(a[1]+end[1])/2]
      let best:{d:number;foot:Point}|undefined
      for(const [p,q] of roads){
        const s=distance(p,q),cos=Math.abs(((q[0]-p[0])*u+(q[1]-p[1])*v)/s)
        if(cos<parallel)continue
        const foot=nearest(...mid,p,q),d=distance(foot,mid)
        // walls() winds the ring so that the outside is on the left.
        const outward=(end[0]-a[0])*(foot[1]-a[1])-(end[1]-a[1])*(foot[0]-a[0])>0
        if(!outward||d>prospectReach||foot[0]<prospectStretch.from||foot[0]>prospectStretch.to)continue
        if(!best||d<best.d)best={d,foot}
      }
      if(!best)continue
      // A kiosk row or another block between the wall and the road owns the frontage.
      const steps=Math.floor(best.d/1.5)
      let hidden=false
      for(let i=1;i<steps&&!hidden;i++){
        const t=i/steps,probe:Point=[mid[0]+(best.foot[0]-mid[0])*t,mid[1]+(best.foot[1]-mid[1])*t]
        hidden=near.some(({b:o,box:[x0,z0,x1,z1]})=>o!==b&&o.id!==b.id&&probe[0]>=x0&&probe[0]<=x1&&probe[1]>=z0&&probe[1]<=z1&&inside(...probe,o.p))
      }
      if(!hidden)found.push({building:b,a,end,length,distance:best.d})
    }
  }
  return found
}

// Fill [margin,length-margin] around the taken spans with equal bays.
export function fillBays(length:number,taken:Taken[]){
  const spans=taken.map(t=>[t.center-t.width/2-.18,t.center+t.width/2+.18]).sort((x,y)=>x[0]-y[0])
  const bays:Taken[]=[]
  let cursor=margin
  const gap=(stop:number)=>{
    const room=stop-cursor
    if(room<minimum)return
    const n=Math.max(1,Math.round(room/pitch),Math.ceil(room/8)),w=room/n
    for(let i=0;i<n;i++)bays.push({center:cursor+(i+.5)*w,width:w-.14})
  }
  for(const [left,right] of spans){
    gap(Math.min(left,length-margin))
    cursor=Math.max(cursor,right)
  }
  gap(length-margin)
  return bays
}

export const prospectBays=new WeakMap<Building,Map<Point,Frontage[]>>()

export function* indexProspect(city:City,walls:(b:Building)=>{a:Point;end:Point;length:number}[],skip:(b:Building)=>boolean,
  named:(b:Building,a:Point)=>Frontage[]|undefined,partyWall:(b:Building,a:Point,end:Point,offset:number)=>boolean){
  for(const b of city.buildings)prospectBays.delete(b)
  const place=(b:Building,a:Point,end:Point,length:number,reserved:Taken[]=[],least=1)=>{
    const doors:Taken[]=(b.entrances??[]).filter(p=>distance(nearest(...p,a,end),p)<.6)
      .map(p=>({center:distance(a,nearest(...p,a,end)),width:2*doorClear}))
    const bays=fillBays(length,[...named(b,a)??[],...doors,...reserved]).filter(bay=>!partyWall(b,a,end,bay.center))
    if(bays.length<least)return
    const fronts=prospectBays.get(b)??new Map<Point,Frontage[]>()
    fronts.set(a,bays.map(bay=>({...bay,name:'',source:b,unsigned:true})))
    prospectBays.set(b,fronts)
  }
  const found=yield* wallSteps(city,walls,skip),fronting=new Set(found.map(w=>w.a))
  for(const {building:b,a,end,length} of found)place(b,a,end,length)
  const rows=new Map<number,typeof shopRows>()
  for(const row of shopRows)rows.set(row.building,[...rows.get(row.building)??[],row])
  for(const b of city.buildings)for(const {from,to,spans} of rows.get(b.id)??[]){
    if(skip(b))continue
    const wall=walls(b).find(w=>w.a===b.p[from]&&w.end===b.p[to])
    if(!wall)continue
    // Everything between the spans keeps its flats.
    const reserved:Taken[]=[]
    let edge=0
    for(const [start,stop] of [...spans,[wall.length,wall.length]]){
      if(start-edge>.1)reserved.push({center:(edge+start)/2,width:start-edge})
      edge=stop
    }
    place(b,wall.a,wall.end,wall.length,reserved)
  }
  // The shops turn the corner: 2009–2015 photos of 182, 190, 200 and 224
  // show the first bays of the side street glazed. The reach is estimated.
  for(const {building:b,a,end,length} of found){
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    for(const side of walls(b)){
      if(fronting.has(side.a)||side.length<6)continue
      const at=side.a===end?'start':side.end===a?'end':undefined
      if(!at||Math.abs(((side.end[0]-side.a[0])*u+(side.end[1]-side.a[1])*v)/side.length)>.5)continue
      const rest=side.length-cornerReach
      const reserved=rest>0?[{center:at==='start'?cornerReach+rest/2:rest/2,width:rest}]:[]
      place(b,side.a,side.end,side.length,reserved,2)
    }
  }
}

interface Wall {
  building:Building;a:Point;end:Point;edge:number;ring:readonly Point[]
  f:{x:number;z:number;u:number;v:number;length:number}
  openings?:Point[];estimated?:number;columns:number
  // Passport porches and arcade portals, in metres along the wall.
  doors:number[]
  gate?:{spans:[number,number][]}
  elevation:(x:number,z:number)=>number
}
// The bays the facade draws on one wall, with their ground level. Mapped
// doors keep their bay; without a door plan the facade places its own stair
// doors, so those are kept too. A courtyard arch keeps its mouth and bays
// stay on the solid piers beside it.
export function prospectFill({building,a,end,f,edge,ring,openings,estimated,columns,doors,gate,elevation}:Wall){
  const bays=prospectBays.get(building)?.get(a)
  if(!bays)return []
  const w=f.length
  const guessed=openings?.length?[]:estimated===2?pairedStairs(building,a,end)??[]:
    Array.from({length:columns},(_,i)=>i).filter(i=>facadeEntry(columns,i,edge,ring)).map(i=>(i+.5)*w/columns)
  const doorways=[...entryOffsets(f,openings),...guessed,...doors]
  return bays.filter(s=>s.center+s.width/2<w&&!doorways.some(x=>Math.abs(x-s.center)<s.width/2+1.36)&&
    (!gate||gate.spans.some(([x,span])=>Math.abs(s.center-x)+s.width/2<span/2-.3)))
    .map(s=>({...s,grade:elevation(f.x+f.u*s.center,f.z+f.v*s.center)}))
}
