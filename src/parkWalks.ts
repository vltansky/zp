import {distance,inArea,nearest,size,type Cell,type World} from './geography.ts'
import {clockAngle,farAlley,promenade,promenadeBeds} from './boulevard.ts'
import {sidewalkBands} from './pavement.ts'
import {offset} from './benchPlan.ts'
import {slope} from './parkPlan.ts'

const apron={type:'pedestrian',p:promenade},alley={type:'pedestrian',p:farAlley}
const c=Math.cos(clockAngle),s=Math.sin(clockAngle)
const station=(x:number,z:number)=>(x-474.32)*s+(z+111.44)*c

export function isParkWalk(x:number,z:number){
  const v=station(x,z)
  return v>0&&v<635&&Math.abs((x-474.32)*c-(z+111.44)*s)<12
}

interface Fixture {x:number;z:number;a:number;kind:'seat'|'lamp'|'tree';seed:number}
const excluded=new Set(['parking','water','pitch','playground','flowerbed','sand'])
const walks=new Set(['path','footway','pedestrian'])
const cache=new WeakMap<Cell,Fixture[]>()

export function parkWalks(w:World,cell:Cell){
  const known=cache.get(cell)
  if(known)return known
  const result:Fixture[]=[]
  const parks=cell.areas.filter(a=>a.type==='park'||a.type==='wood')
  const civic=cell.edges.filter(e=>e.r.name&&/(площа|майдан|бульвар|алея)/iu.test(e.r.name))
  // Stations use the full road, so splitting a way at a tile boundary
  // cannot restart the pattern or move a bench when the LOD changes.
  // Some boulevards and park edges have only generated sidewalks. Use
  // the outer edge of the exact paved strip so the walking lane stays free.
  const tracks=cell.edges.filter(e=>walks.has(e.r.type)).map(e=>({...e,bank:0}))
  for(const e of cell.edges){
    const named=civic.includes(e)
    if(!named&&!parks.length||e.len<23)continue
    for(const {a,b,width} of sidewalkBands(w,e)){
      const len=distance(a,b)
      if(len<23)continue
      const bank=Math.sign((a[1]-e.a[1])*(b[0]-a[0])-(a[0]-e.a[0])*(b[1]-a[1]))
      tracks.push({...e,r:{...e.r,type:'footway',w:width},a,b,len,total:len,start:0,bank})
    }
  }
  for(const {r,a,b,start,len,total,bank} of tracks){
    if(!walks.has(r.type)||r.bridge||r.footway==='crossing'||total<14||len<.1)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    const phase=5+r.id%5,step=8.5
    for(let n=Math.max(0,Math.ceil((start-phase)/step));phase+n*step<Math.min(total-4,start+len);n++){
      const d=phase+n*step-start,px=a[0]+dx*d,pz=a[1]+dz*d
      const boulevard=isParkWalk(px,pz),v=station(px,pz)
      const ravine=Math.hypot(px-376,pz-923)<130&&r.type==='path'
      const managed=parks.some(o=>o.type==='park'&&inArea(px,pz,o))
      // The mapped path may run just outside a park boundary. Use only
      // existing paths near public spaces, never the named roadway itself.
      const publicWalk=!boulevard&&!ravine&&(!managed||bank!==0)&&r.type!=='path'&&(
        civic.some(e=>distance([px,pz],nearest(px,pz,e.a,e.b))<42)||
        parks.some(o=>o.type==='park'&&o.p.some((p,i)=>distance([px,pz],nearest(px,pz,p,o.p[(i+1)%o.p.length]))<12)))
      if(bank&&!publicWalk)continue
      if(!publicWalk&&!ravine&&!boulevard&&!managed&&!parks.some(o=>inArea(px,pz,o)))continue
      // Keep wild trails unlit and unpaved. Only furnish maintained paths
      // in woodland, except for the paths beside the old dry fountain.
      if(!managed&&!boulevard&&!ravine&&r.type==='path')continue
      if(boulevard&&v<80)continue
      if(!publicWalk&&!boulevard&&!ravine&&(n+r.id)%2)continue
      const u=(px-517.68)*Math.cos(slope)-(pz-1606.5)*Math.sin(slope)
      const t=(px-517.68)*Math.sin(slope)+(pz-1606.5)*Math.cos(slope)
      if(Math.abs(u)<26&&t> -12&&t<91||Math.hypot(px-376,pz-923)<12)continue
      const seed=r.id+n
      if(publicWalk&&n%2)continue
      const kind=publicWalk?(n%4===0?'seat':'lamp'):seed%3===0?'seat':seed%3===1?'tree':'lamp'
      if(!publicWalk&&kind==='lamp'&&(!managed&&!boulevard||boulevard&&v<175))continue
      if(!publicWalk&&!managed&&!ravine&&!boulevard&&(kind!=='seat'||seed%2))continue
      for(const sign of bank?[bank]:seed%4<2?[1,-1]:[-1,1]){
        const side=sign*(r.w/2+(kind==='tree'?2.55:1.03))
        const x=px-dz*side,z=pz+dx*side,angle=Math.atan2(-dz,dx)+(sign>0?Math.PI:0)
        // Both alternatives must use the same owning cell. Otherwise
        // opposite banks can each place a copy of the same station.
        if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j)break
        if(kind==='tree'&&(inArea(x,z,apron)||inArea(x,z,alley))||Math.hypot(x-1400.34,z-519.45)<17)continue
        if(boulevard&&promenadeBeds.some(p=>distance([x,z],p)<3.3))continue
        if(Math.hypot(x-577.91,z-1846.13)<5.5||Math.hypot(x-19.28,z-454.73)<5.5)continue
        if(result.some(o=>Math.hypot(o.x-x,o.z-z)<4)||cell.items.some(o=>distance([x,z],o.p)<4))continue
        if(cell.walks.some(o=>o.to&&distance([x,z],nearest(x,z,o.p,o.to))<2.2))continue
        if(w.city.places.some(o=>distance([x,z],nearest(x,z,o.p,o.target))<2))continue
        if(cell.areas.some(o=>excluded.has(o.type)&&inArea(x,z,o)))continue
        const clear=(d:number)=>{
          const p=offset([x,z],angle,d)
          return !w.wall(...p,.48)&&!w.wet(...p)&&Math.abs(w.height(...p)-w.height(x,z))<(ravine?.22:.12)&&
            !cell.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+.58)
        }
        if(!clear(0)||kind==='seat'&&(!clear(-1.4)||!clear(1.4)))continue
        result.push({kind,x,z,a:angle,seed})
        break
      }
    }
  }
  // The cell is the lifetime owner. Never retain its World after teardown.
  cache.set(cell,result)
  return result
}
