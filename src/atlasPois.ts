import {atlasLandmarks} from './atlasLandmarks.ts'
import {cafeFor,cafes} from './cafes.ts'
import {dumkaVenue} from './dumkaTerraces.ts'
import {gameClubs} from './gameClubs.ts'
import {atlasMarkets} from './atlasMarkets.ts'
import {hospitalRow} from './hospitalRow.ts'
import {coffeeBooth,shawarmaKiosks,universityShawarma} from './kioskTypes.ts'
import evidence from '../data/atlasPois.json' with {type:'json'}
import {aprilKiosk} from './aprilPlan.ts'
import {kiosk} from './blockLayout.ts'
import {karakaika} from './khortytsia/plans/sanctuaryStones.ts'
import {distance, type World} from './geography.ts'
import {gate,plinth} from './childRail/plan.ts'
import {otaman as theatreGate} from './cossackRite.ts'
import {genericMonuments} from './genericMonumentPlan.ts'
import {lifeSquare} from './lifePlan.ts'
import type {MapDetail} from './mapDetail.ts'
import {monuments} from './monumentPlan.ts'
import {civicLabels} from './schoolSites.ts'
import {shopfronts, walls} from './storefronts.ts'
import type {Place,Point} from './types.ts'

type Kind='market'|'landmark'|'civic'|'stop'|'service'|'kiosk'
interface Poi {id:string;kind:Kind;p:Point;label:string}
type Box=[left:number,top:number,right:number,bottom:number]
interface Mark {poi:Poi;x:number;y:number;textY:number;box:Box}

const buildings=new Map([
  [2090338,'Музей козацтва'],[199547954,'Запоріжжя II'],[198779500,'Автовокзал'],
  [60905925,'Обласна бібліотека'],[127596501,'Театр ім. Магара'],[117093248,'Палац спорту «Юність»'],
  [235295090,'Козак-Палац'],[60908531,'ТЦ «Україна»'],
  [162939766,'ТЦ «Амстор»'],[199519495,'City Mall'],[300598215,'ТРЦ «Аврора»'],[312042813,'Афіна Palace']
])
const memorials=new Map([
  [14076500539,'Богдан Хмельницький'],[2995675353,'Андрій Первозванний'],[12090441814,'Тарас Шевченко'],
  [6514842637,'Алея захисників']
])
// The original versions of these restored kiosks predate 2017.
const datedKiosks=new Set(['osm/n1515188502','osm/n4287997928',universityShawarma,coffeeBooth])
const handBuiltKiosks=new Set(['ts/1848','ts/1890'])
const stopNames=new Map(evidence.stops as [number,string][])
const knownServices=new Map((evidence.services as [string,number,string,string][]).map(
  ([id,host,name,label])=>[JSON.stringify([id,host,name]),label]))
const genericStopLabels=new Set(['Зупинка','На вимогу','Магазин'])
const minZoom:Record<Kind,number>={landmark:.36,market:.36,civic:.29,stop:.68,service:1.08,kiosk:1.58}
const rank:Record<Kind,number>={landmark:0,market:0,civic:1,stop:2,service:3,kiosk:4}
const inBounds=([x,z]:Point,[l,t,r,b]:World['city']['bounds'])=>x>=l&&x<=r&&z>=t&&z<=b

export function atlasPois(world:World){
  const {city}=world
  const pois:Poi[]=[]
  const add=(id:string,kind:Kind,p:Point,label:string)=>{
    if(inBounds(p,city.bounds))pois.push({id,kind,p,label})
  }
  const places=new Set(city.places.map(p=>p.way))
  for(const b of city.buildings){
    const label=buildings.get(b.id)
    if(label&&!places.has(b.id)){
      const p=b.p.reduce<Point>((sum,[x,z])=>[sum[0]+x/b.p.length,sum[1]+z/b.p.length],[0,0])
      add('w'+b.id,'landmark',p,label)
    }
    const fronts=shopfronts.get(b)
    if(!fronts)continue
    // Use the painted frontage after the era and collision filters resolve
    // its host. A raw tenant pin may be indoors or on the wrong side of the street.
    for(const {a,end,length} of walls(b))for(const {name,source,center} of fronts.get(a)??[]){
      const id='id' in source?'w'+source.id:source.node?'n'+source.node:'photo'
      const label=knownServices.get(JSON.stringify([id,b.id,name]))
      if(!label)continue
      const p:Point=[a[0]+(end[0]-a[0])*center/length,a[1]+(end[1]-a[1])*center/length]
      add(id==='photo'?'photo/'+b.id+'/'+name:id,'service',p,label)
    }
  }
  for(const item of city.items){
    // A signed basement has a stair on the pavement instead of a window bay.
    if(item.type==='basement'&&item.node){
      const id='n'+item.node
      const service=evidence.services.find(([key,,name])=>key===id&&name===item.name)
      if(service&&world.approaches.some(a=>a.buildingId===service[1]))add(id,'service',item.p,String(service[3]))
      continue
    }
    const cafe=cafeFor(item)
    if(item.node===dumkaVenue)add('cafe/dumka','service',item.p,'Думка')
    else if(cafe&&!pois.some(p=>p.id==='n'+item.node))add('cafe/'+cafe.id,'service',item.p,cafe.name)
  }
  for(const cafe of cafes)if(cafe.landmark&&cafe.p)add('cafe/'+cafe.id,'service',cafe.p,cafe.name)
  for(const {id,name,p} of gameClubs)add(id,'service',p,`Ігротека «${name}»`)
  for(const [id,p,label] of atlasMarkets())add(id,'market',p,label)
  for(const m of [...monuments,...genericMonuments]){
    const label=typeof m.node==='number'?memorials.get(m.node):undefined
    if(label)add('n'+m.node,'landmark',m.p,label)
  }
  for(const {id,p,name} of atlasLandmarks)add(id,'landmark',p,name)
  add('n1533128848','civic',[-1099.3,-1108],'Бібліотека «Юний читач»')
  add('n3937095062','landmark',plinth.p,'Паротяг Кп4-456')
  add('children-railway','landmark',gate.p,'Дитяча залізниця')
  add('horse-theatre','landmark',theatreGate,'Кінний театр')
  add('n'+karakaika.node,'landmark',karakaika.p,'Святилище доби бронзи')
  const fountain=city.items.find(i=>i.type==='fountain'&&lifeSquare(...i.p))
  if(fountain)add('life-fountain','landmark',fountain.p,'Фонтан життя')
  for(const [i,[p,name]] of civicLabels(city).entries())add('civic/'+i,'civic',p,name)

  const stops:Poi[]=[]
  const stopDetails:MapDetail[]=[]
  for(const node of city.items){
    if(node.type!=='bus_stop'||node.node===undefined||!stopNames.has(node.node))continue
    // World indexes the adjusted shelter and the original point in the same
    // coverage area. Looking up the source cell avoids walking the city grid.
    const id='stop/'+node.node
    const detail=world.near(...node.p).covers.find(d=>d.id===id)
    if(detail)stopDetails.push(detail)
  }
  // Directional platforms with the same historic name form one wayfinding
  // point. Keep a real boarding-side anchor instead of averaging into the road.
  stopDetails.sort((a,b)=>Number(!!b.stop?.shelter)-Number(!!a.stop?.shelter)||a.id.localeCompare(b.id))
  const named=(id:string)=>stopNames.get(Number(id.slice(5)))??''
  for(const d of stopDetails){
    const p=d.p[0],label=named(d.id)
    if(stops.some(s=>distance(s.p,p)<(label&&s.label===label?125:18)))continue
    if(!label&&stopDetails.some(o=>named(o.id)&&distance(o.p[0],p)<40))continue
    if(inBounds(p,city.bounds))stops.push({id:d.id,kind:'stop',p,label:label||'Зупинка'})
  }
  pois.push(...stops)
  for(const d of city.details??[]){
    const registered=d.id.startsWith('ts/')
    if(d.kind==='shelter'&&registered&&!stopDetails.some(s=>distance(d.p[0],s.p[0])<32))
      add(d.id,'stop',d.p[0],'Зупинка')
    if(d.kind==='kiosk'&&!handBuiltKiosks.has(d.id)&&(registered||datedKiosks.has(d.id)))
      add(d.id,'kiosk',d.p[0],d.id===coffeeBooth?'Lavazza':shawarmaKiosks.has(d.id)||hospitalRow.get(d.id)?.trade==='shawarma'?'Шаурма':'Кіоск')
  }
  // Both hand-built booths replace registry records at their approaches.
  if(city.buildings.some(b=>b.id===138150860))add('ts/1890','kiosk',kiosk,'Кіоск')
  add('ts/1848','kiosk',aprilKiosk.center,'Кіоск')
  return pois.sort((a,b)=>rank[a.kind]-rank[b.kind]||Number(a.id.startsWith('cafe/'))-Number(b.id.startsWith('cafe/'))||a.id.localeCompare(b.id))
}

export function destinations(pois:readonly Poi[],group:string):Place[]{
  return pois.filter(({kind,id,label})=>group==='food'
    ?id.startsWith('cafe/')||label==='Шаурма'||label==='Lavazza'
    :group==='culture'?kind==='landmark'||gameClubs.some(c=>c.id===id):kind==='market'
  ).map(({id,p,label})=>({
    id:'poi/'+id,p,target:p,name:label,current:label,
    note:cafes.find(c=>'cafe/'+c.id===id)?.address??'Позначте на мапі або перейдіть до місця.'
  })).sort((a,b)=>a.name.localeCompare(b.name,'uk'))
}

export function layoutPois(pois:readonly Poi[],width:number,height:number,[cx,cz]:Point,zoom:number,
  protectedPoints:readonly Point[],measure:(label:string)=>number,overlays:readonly Box[]=[]){
  const project=([x,z]:Point):Point=>[width/2+(x-cx)*zoom,height/2+(z-cz)*zoom]
  const blocked=[...overlays,...protectedPoints.map(p=>{
    const [x,y]=project(p)
    return [x-18,y-18,x+18,y+18] as Box
  })]
  const namedStops=new Set<string>()
  const visibleMarkets=new Set<string>()
  const marks:Mark[]=[]
  const limit=Math.max(3,Math.floor(width*height/27000))
  for(const poi of pois){
    if(zoom<minZoom[poi.kind])continue
    // Opposite legs of a large interchange can be more than 125 m apart.
    // Draw one name in view, keeping the anchor on a real visible platform.
    const namedStop=poi.kind==='stop'&&!genericStopLabels.has(poi.label)
    if(namedStop&&namedStops.has(poi.label))continue
    const [x,y]=project(poi.p)
    if(x<7||x>width-7||y<7||y>height-7)continue
    // A platform facing a visible market keeps its stop symbol and yields the
    // shared name to the site. Away from the market it uses its historical name.
    const label=namedStop&&visibleMarkets.has(poi.label)?'Зупинка':poi.label
    const half=measure(label)/2+6, dot=poi.kind==='civic'?0:6
    for(const textY of [y-dot-4,y+dot+16]){
      const box:Box=[x-half,Math.min(y-dot,textY-13)-2,x+half,Math.max(y+dot,textY+3)+2]
      const [l,t,r,b]=box
      if(l<0||t<0||r>width||b>height||blocked.some(([a,c,d,f])=>r>a&&l<d&&b>c&&t<f))continue
      blocked.push(box);marks.push({poi:label===poi.label?poi:{...poi,label},x,y,textY,box})
      if(poi.kind==='market')visibleMarkets.add(poi.label)
      if(namedStop)namedStops.add(poi.label)
      break
    }
    if(marks.length>=limit)break
  }
  return marks
}

const colours:Record<Kind,string>={
  market:'#ffe1a1',landmark:'#ffe1a1',civic:'#ffe1a1',stop:'#b9e5fa',service:'#f4dec2',kiosk:'#ddc8ad'
}
export function drawPois(g:CanvasRenderingContext2D,pois:readonly Poi[],width:number,height:number,c:Point,zoom:number,protectedPoints:readonly Point[],overlays:readonly Box[]=[]){
  g.font='600 12px system-ui'
  g.textAlign='center'
  g.textBaseline='alphabetic'
  g.lineWidth=3
  g.strokeStyle='#152321'
  for(const {poi,x,y,textY} of layoutPois(pois,width,height,c,zoom,protectedPoints,s=>g.measureText(s).width,overlays)){
    g.fillStyle=colours[poi.kind]
    if(poi.kind!=='civic'){
      g.beginPath()
      if(poi.kind==='stop')g.roundRect(x-4.5,y-3.5,9,7,2)
      else if(poi.kind==='landmark'||poi.kind==='market'){
        g.moveTo(x,y-4);g.lineTo(x+4,y);g.lineTo(x,y+4);g.lineTo(x-4,y);g.closePath()
      }else g.rect(x-2.5,y-2.5,5,5)
      g.stroke();g.fill()
    }
    g.strokeText(poi.label,x,textY);g.fillText(poi.label,x,textY)
  }
}
