import {clearUpperCourt,fieldWalk,labourAxis,labourParkSouth,nearBalka} from './labourParkPlan.ts'
import {onMemorialCourt} from './memorialCourtsPlan.ts'
import {blocksMemorialView} from './monumentPlan.ts'
import {insideGardenBed} from './civicGardenPlan.ts'
import {railFixtures} from './railPlatforms.ts'
import {gardenSeats} from './gardenSeats.ts'
import {nearStem} from './stemClearance.ts'
import {inCrossing} from './crossings.ts'
import {key,distance,inArea,nearest,size,type Cell,type World} from './geography.ts'
import {clockAngle,farAlley,promenade,promenadeBeds} from './boulevard.ts'
import {sidewalkBands} from './pavement.ts'
import {offset} from './benchPlan.ts'
import {aristokratForecourt} from './aristokratPlan.ts'
import {slope} from './parkPlan.ts'

const apron={type:'pedestrian',p:promenade},alley={type:'pedestrian',p:farAlley}
const c=Math.cos(clockAngle),s=Math.sin(clockAngle)
const station=(x:number,z:number)=>(x-474.32)*s+(z+111.44)*c

// The tree survey and procedural fixtures must leave both courts clear.
export function clearParkPlanting(x:number,z:number){
  return clearUpperCourt(x,z)||nearBalka(x,z)
}

export function isParkWalk(x:number,z:number){
  const v=station(x,z)
  return v>0&&v<635&&Math.abs((x-474.32)*c-(z+111.44)*s)<12
}

interface Fixture {x:number;z:number;a:number;kind:'seat'|'lamp'|'tree';seed:number;landing?:boolean;shade?:boolean;row?:boolean;rail?:boolean}
const excluded=new Set(['parking','water','pitch','playground','flowerbed','sand'])
const walks=new Set(['path','footway','pedestrian'])
const cache=new WeakMap<Cell,Fixture[]>()

export function parkWalks(w:World,cell:Cell){
  const known=cache.get(cell)
  if(known)return known
  const result:Fixture[]=[]
  const parks=cell.areas.filter(a=>a.type==='park'||a.type==='wood')
  const lawns=cell.areas.some(o=>o.type==='pedestrian')?cell.areas.filter(o=>o.type==='grass'):[]
  // Both planting passes can try the opposite verge. Only inferred trees
  // need bare ground here. Mapped trees and benches have separate rules.
  const paving=cell.areas.filter(o=>o.type==='pedestrian'||o.type==='square')
  const onPaving=(x:number,z:number)=>paving.some(o=>inArea(x,z,o))
  const civic=cell.edges.filter(e=>e.r.name&&/(площа|майдан|бульвар|алея)/iu.test(e.r.name))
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
  // Place canopy gaps last. A new tree must never displace a seat or lamp.
  // Odd stations sit halfway between the regular furniture positions.
  const shade:Fixture[]=[]
  for(const {r,a,b,start,len,total,bank} of tracks){
    if(!walks.has(r.type)||r.bridge||r.footway==='crossing'||total<14||len<.1)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    const phase=5+r.id%5,step=8.5
    for(let n=Math.max(0,Math.ceil((start-phase)/step));phase+n*step<Math.min(total-4,start+len);n++){
      const d=phase+n*step-start,px=a[0]+dx*d,pz=a[1]+dz*d
      const boulevard=isParkWalk(px,pz),v=station(px,pz)
      const ravine=nearBalka(px,pz,120)&&r.type==='path'
      const managed=parks.some(o=>o.type==='park'&&inArea(px,pz,o))
      // The mapped path may run just outside a park boundary. Use only
      // existing paths near public spaces, never the named roadway itself.
      const publicWalk=!boulevard&&!ravine&&(!managed||bank!==0)&&r.type!=='path'&&(
        civic.some(e=>distance([px,pz],nearest(px,pz,e.a,e.b))<42)||
        parks.some(o=>o.type==='park'&&o.p.some((p,i)=>distance([px,pz],nearest(px,pz,p,o.p[(i+1)%o.p.length]))<12)))
      // Some public gardens are split into grass and paved polygons.
      // Only plant on the lawn side of a mapped path, leaving the plaza open.
      const lawnWalk=!publicWalk&&!bank&&!managed&&!boulevard&&!ravine&&r.type==='footway'&&
        lawns.some(o=>inArea(px,pz,o))
      if(bank&&!publicWalk)continue
      if(!lawnWalk&&!publicWalk&&!ravine&&!boulevard&&!managed&&!parks.some(o=>inArea(px,pz,o)))continue
      // Keep wild trails unlit and unpaved. Only furnish maintained paths
      // in woodland, except for the paths beside the old dry fountain.
      if(!managed&&!boulevard&&!ravine&&r.type==='path')continue
      if(boulevard&&v<80)continue
      const labour=managed&&labourParkSouth(px,pz)
      // Both verges of the wooded side paths, without doubling fixtures
      // along the main avenue or closing up the open meadow.
      if(!lawnWalk&&!publicWalk&&!boulevard&&!ravine&&(n+r.id)%2&&!(labour&&r.id!==labourAxis&&!nearBalka(px,pz,105)))continue
      const u=(px-517.68)*Math.cos(slope)-(pz-1606.5)*Math.sin(slope)
      const t=(px-517.68)*Math.sin(slope)+(pz-1606.5)*Math.cos(slope)
      if(Math.abs(u)<26&&t> -12&&t<91||nearBalka(px,pz))continue
      const seed=r.id+n
      if((publicWalk||lawnWalk)&&n%2){
        for(const sign of bank?[bank]:[1,-1]){
          const side=sign*(r.w/2+2.9)
          const x=px-dz*side,z=pz+dx*side
          if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j)continue
          if(clearUpperCourt(x,z)||onMemorialCourt(x,z)||insideGardenBed(x,z)||blocksMemorialView(x,z))continue
          if(lawnWalk&&!lawns.some(o=>inArea(x,z,o)))continue
          if(onPaving(x,z)||cell.areas.some(o=>excluded.has(o.type)&&inArea(x,z,o)))continue
          if(inArea(x,z,apron)||nearStem(w,x,z,6)||w.wall(x,z,3)||w.wet(x,z))continue
          if(cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+1.7))continue
          if(cell.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<3))continue
          if(cell.crossings.some(c=>inCrossing(c,x,z,6))||cell.covers.some(d=>distance([x,z],d.p[0])<6))continue
          if(cell.items.some(o=>distance([x,z],o.p)<5)||w.city.places.some(o=>distance([x,z],nearest(x,z,o.p,o.target))<4))continue
          if(cell.treeRows?.some(row=>row.stems.some(([u,v])=>Math.hypot(x-u,z-v)<6)))continue
          shade.push({x,z,kind:'tree',a:0,seed,shade:true})
          // A wide pedestrian avenue has two independent verges. Previously
          // only stations straddling a cell boundary could use both banks.
          if(r.type!=='pedestrian'||r.w<3.5||!/(бульвар|алея)/iu.test(r.name??''))break
        }
        continue
      }
      if(lawnWalk)continue
      // Benches on the cross path, lamps on the historical spine. The lower links
      // are shortcuts, with loose ground and no invented lamp circuit.
      const kind=r.id===fieldWalk?'seat':labour?(r.id!==labourAxis||n%6===1?'tree':n%4===1?'seat':'lamp'):
        publicWalk?(n%4===0?'seat':'lamp'):seed%3===0?'seat':seed%3===1?'tree':'lamp'
      if(!publicWalk&&kind==='lamp'&&(!managed&&!boulevard||boulevard&&v<175))continue
      if(!publicWalk&&!managed&&!ravine&&!boulevard&&(kind!=='seat'||seed%2))continue
      const sides=bank?[bank]:seed%4<2?[1,-1]:[-1,1]
      const sites=sides.map((sign):[number,number]=>[sign,0])
      for(const [sign,shift] of sites){
        const side=sign*(r.w/2+(kind==='tree'?2.55:1.03))
        const x=px+dx*shift-dz*side,z=pz+dz*shift+dx*side,angle=Math.atan2(-dz,dx)+(sign>0?Math.PI:0)
        // Both alternatives must use the same owning cell. Otherwise
        // opposite banks can each place a copy of the same station.
        if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j){
          if(shift)continue
          break
        }
        // Prefer the opposite verge, then try halfway to the adjacent
        // stations on this segment. Keep the original page and seed.
        if(kind==='lamp'&&nearStem(w,x,z,1.35)){
          if(!shift)for(const delta of [step/2,-step/2]){
            if(d+delta>0&&d+delta<len&&start+d+delta>4&&start+d+delta<total-4)sites.push([sign,delta])
          }
          continue
        }
        if(clearParkPlanting(x,z)||insideGardenBed(x,z)||aristokratForecourt(x,z))continue
        if(kind==='tree'&&(onPaving(x,z)||onMemorialCourt(x,z)||inArea(x,z,apron)||inArea(x,z,alley)||blocksMemorialView(x,z))||Math.hypot(x-1400.34,z-519.45)<17)continue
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
        const landing=kind==='seat'&&(publicWalk||managed)&&r.type!=='path'&&
          !onPaving(x,z)&&
          !['dirt','sand','grass','ground','unpaved'].includes(r.surface??'')&&
          [-1.3,0,1.3].every(d=>{
            const [u,v]=offset([x,z],angle,d)
            const front: [number,number]=[u+Math.sin(angle)*1.03,v+Math.cos(angle)*1.03]
            return !w.wall(...front,.25)&&!w.wet(...front)
          })
        result.push({kind,x,z,a:angle,seed,landing,shade:labour&&kind==='tree'})
        break
      }
    }
  }
  // Forged seats and globe lights flank the broad 2012 paving. Use the
  // whole paved width here, not the older asphalt centreline underneath.
  if(cell.i===3&&cell.j===1&&cell.roads.some(r=>r.id===labourAxis)){
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const z=181+i*8,x=494.66+(z-143.38)*.063+side*9.05
      if(result.some(f=>Math.hypot(f.x-x,f.z-z)<3)||nearStem(w,x,z,1.6)||
        cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+1.7))continue
      result.push({kind:i%2?'lamp':'seat',x,z,a:-side*Math.PI/2-.063,seed:87175745+i,row:true})
    }
  }
  for(const t of shade){
    if(!result.some(f=>Math.hypot(f.x-t.x,f.z-t.z)<(f.kind==='tree'?9:5)))result.push(t)
  }
  // The cell is the lifetime owner. Never retain its World after teardown.
  result.push(...railFixtures(w,cell))
  result.push(...gardenSeats(w,cell,result))
  cache.set(cell,result)
  return result
}

// Match the bench frame: local +Z faces the path, 1.03 m from the seat.
// Read adjacent owners so a landing crossing a mask gutter has no seam.
export function paintLandings(g:CanvasRenderingContext2D,w:World,cell:Cell){
  for(let i=cell.i-1;i<=cell.i+1;i++)for(let j=cell.j-1;j<=cell.j+1;j++){
    const owner=w.cells.get(key(i,j))
    if(!owner)continue
    for(const {x,z,a,landing} of parkWalks(w,owner)){
      if(!landing||Math.abs(x-(cell.i+.5)*size)>size/2+3||Math.abs(z-(cell.j+.5)*size)>size/2+3)continue
      g.save()
      g.translate(x,z)
      g.rotate(-a)
      g.fillStyle='#00278c'
      g.fillRect(-1.48,-.66,2.96,1.82)
      g.fillStyle='#0000d9'
      g.fillRect(-1.36,-.54,2.72,1.7)
      g.restore()
    }
  }
}
