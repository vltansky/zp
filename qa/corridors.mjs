// Offline survey. Links open the nearest available layer, not necessarily 2016.
import {readFileSync} from 'node:fs'
import {damName} from '../src/damba.ts'
import {distance,nearest,size} from '../src/geography.ts'
import {loadGame} from './gapAudit.mjs'

const corridors=new Map([
  ['Соборний проспект','sobornyi'],['проспект Соборний','sobornyi'],
  [damName,'sobornyi'],['бульвар Шевченка','shevchenko'],
  ['проспект Маяковського','mayakovsky'],['бульвар Марії Примаченко','mayakovsky']
])
const deg=Math.PI/180
function link(x,z,heading){
  const ll=[(35.11+x/74800).toFixed(6),(47.85-z/111180).toFixed(6)].join(',')
  const params=new URLSearchParams({ll,'panorama[point]':ll,'panorama[direction]':heading+',7',z:17})
  return 'https://yandex.com/maps/?'+params
}

function stations(edges,length){
  // Use arc distance, not the chord across a bend or the frequency of OSM vertices.
  const n=Math.ceil(length/size)
  return Array.from({length:n},(_,i)=>{
    let d=length*(i+.5)/n
    for(const {a,b,len} of edges){
      if(d>len){d-=len;continue}
      const dx=b[0]-a[0],dz=b[1]-a[1],x=a[0]+dx*d/len,z=a[1]+dz*d/len
      const left=(Math.round(Math.atan2(dx,-dz)/deg)+270)%360
      return {x,z,left:link(x,z,left),right:link(x,z,(left+180)%360)}
    }
  })
}

export function survey(roads,photos){
  // Simplification leaves two nodes up to a roadway width apart at some
  // junctions (e.g. Zhabotynskoho). Group only for fieldwork, never for routing.
  const junctions=new Map()
  for(const {name,p} of roads)if(name)for(const point of p){
    const k=Math.floor(point[0]/8)
    if(!junctions.has(k))junctions.set(k,[])
    junctions.get(k).push({point,name})
  }
  const sections=[],segments=[]
  for(const {id:way,name,p} of roads){
    const corridor=corridors.get(name)
    if(!corridor)continue
    const cross=point=>{
      const names=new Set()
      const k=Math.floor(point[0]/8)
      for(let i=k-1;i<=k+1;i++)for(const {point:q,name:street} of junctions.get(i)??[]){
        if(corridors.get(street)!==corridor&&distance(point,q)<=8)names.add(street)
      }
      return [...names].sort()
    }
    let start=0,length=0,edges=[]
    for(let end=1;end<p.length;end++){
      const a=p[end-1],b=p[end],len=distance(a,b)
      if(len){edges.push({a,b,len});length+=len}
      if(end<p.length-1&&!cross(b).length)continue
      const id=way+'/'+start
      if(length){
        sections.push({id,corridor,way,start,end,from:cross(p[start]),to:cross(b),length,stations:stations(edges,length)})
        for(const edge of edges)segments.push({...edge,id})
      }
      start=end;length=0;edges=[]
    }
  }
  // Reading order follows the avenue. Stable ties also keep junction cameras
  // attached to the same section if source ways arrive in a different order.
  const order=({corridor,stations:[{x,z}]})=>z+(corridor==='sobornyi'?x:-x)
  sections.sort((a,b)=>a.corridor.localeCompare(b.corridor)||order(a)-order(b)||a.way-b.way)
  segments.sort((a,b)=>a.id.localeCompare(b.id))
  const views=[]
  for(const {captured,id,key,source} of photos){
    const url=new URL(source)
    if(!/^2016(?:-|$)/.test(captured)||url.hostname!=='yandex.com'||!url.searchParams.has('panorama[point]'))continue
    const [lon,lat]=url.searchParams.get('panorama[point]').split(',').map(Number)
    const [heading,pitch]=url.searchParams.get('panorama[direction]').split(',').map(Number)
    const x=(lon-35.11)*74800,z=(47.85-lat)*111180,yaw=heading*deg
    if(![x,z,yaw,pitch].every(Number.isFinite))throw Error('Invalid panorama '+id)
    // A square or crossing street can see the same buildings. A remote
    // panorama stays in the evidence list but cannot close an avenue section.
    let best=15,section=null,side=null
    for(const {a,b,id} of segments){
      const d=distance([x,z],nearest(x,z,a,b))
      if(d>=best)continue
      best=d;section=id
      side=(b[0]-a[0])*Math.cos(yaw)+(b[1]-a[1])*Math.sin(yaw)>0?'left':'right'
    }
    views.push({id,building:Number(key.split('-')[0]),section,side,x,z,yaw,pitch:pitch*deg,fov:60,hour:14,source})
  }
  return {sections,views}
}

if(import.meta.main){
  const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
  const {sections,views}=survey(read('../data/city.json').roads,read('periodPhotos.json'))
  if(process.argv.includes('--cameras'))console.log(JSON.stringify(views.map(({id,x,z,yaw,pitch,fov,hour})=>({id,x,z,yaw,pitch,fov,hour}))))
  else {
    const {byId}=await loadGame()
    for(const view of views)view.indexedSigns=byId.get(view.building)?.signs.map(s=>s.name)
    console.log(JSON.stringify({sections,views},null,2))
  }
}
