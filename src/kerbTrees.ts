import {distance,inArea,nearest} from './planar.ts'
import {sidewalkWidth} from './pavement.ts'
import type {TreeRow} from './treeSurvey.ts'
import type {Area,City,Point} from './types.ts'

const lined=/^(primary|secondary|tertiary|residential|unclassified|living_street)$/
const drive=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|road)(_link)?$/
const step=7.5,cell=48

function hash(a:number,b:number){
  let n=Math.imul(a,374761393)^Math.imul(b,668265263)
  n=Math.imul(n^n>>>13,1103515245)
  return ((n^n>>>16)>>>0)/4294967296
}
const named=(s:string)=>[...s].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,7)

// What a stem keeps away from. A road that meets the street also keeps its
// corner open, so nobody turns into a blind junction.
interface Keep{a:Point;b:Point;pad:number;corner:number;id?:number;inside?:Area}

function surroundings(city:City){
  const cells=new Map<string,Keep[]>()
  const add=(k:Keep)=>{
    const reach=Math.max(k.pad,k.corner)
    for(let i=Math.floor((Math.min(k.a[0],k.b[0])-reach)/cell);i<=(Math.max(k.a[0],k.b[0])+reach)/cell;i++)
      for(let j=Math.floor((Math.min(k.a[1],k.b[1])-reach)/cell);j<=(Math.max(k.a[1],k.b[1])+reach)/cell;j++){
        const key=i+','+j,own=cells.get(key)
        if(own)own.push(k)
        else cells.set(key,[k])
      }
  }
  const line=(p:readonly Point[],pad:number,corner=pad,id?:number)=>{
    for(let i=1;i<p.length;i++)add({a:p[i-1],b:p[i],pad,corner,id})
  }
  for(const r of city.roads){
    const half=r.w/2
    if(r.type==='tram'||r.type==='rail')line(r.p,half+2.6)
    else if(drive.test(r.type))line(r.p,half+1.4,half+(r.type==='service'?3.5:8),r.id)
    else line(r.p,half+.7)
  }
  const fill=(a:Area)=>{
    const xs=a.p.map(q=>q[0]),zs=a.p.map(q=>q[1])
    add({a:[Math.min(...xs),Math.min(...zs)],b:[Math.max(...xs),Math.max(...zs)],pad:0,corner:0,inside:a})
  }
  for(const b of city.buildings){
    line([...b.p,b.p[0]],2.9)
    // The edges alone would let a stem stand in the middle of a hall.
    fill(b)
  }
  for(const a of city.areas)if(a.type==='pedestrian'||a.type==='square')fill(a)
  for(const d of city.details??[])if(d.p.length>1)line(d.p,1.3)
  for(const i of city.items)if(i.type==='crossing'||i.type==='bus_stop')
    add({a:i.p,b:i.p,pad:i.type==='crossing'?8:11,corner:0})
  for(const s of city.signals??[])add({a:s.p,b:s.p,pad:14,corner:0})
  return (x:number,z:number)=>cells.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[]
}

/** Estimated trees behind the pavement of a town's streets, one kind to a
 * street. Same rows after every visit: a stem depends on its way alone. */
export function kerbTrees(city:City,clear:(x:number,z:number)=>boolean=()=>true):TreeRow[]{
  const near=surroundings(city),rows:TreeRow[]=[],taken=new Set<string>()
  const [west,north,east,south]=city.bounds
  for(const r of city.roads){
    if(!lined.test(r.type)||r.w<5.5||r.bridge||r.open)continue
    const o=r.w/2+sidewalkWidth(r)+1.2,street=named(r.name??String(r.id)),big=r.w>7
    for(const side of [-1,1]){
      const stems:TreeRow['stems']=[]
      let along=step/2
      for(let i=1;i<r.p.length;i++){
        const a=r.p[i-1],b=r.p[i],len=distance(a,b),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
        for(;along<len;along+=step){
          const n=stems.length+i*97+Math.round(along)
          const x=+(a[0]+dx*along-dz*o*side).toFixed(2),z=+(a[1]+dz*along+dx*o*side).toFixed(2)
          const spot=Math.floor(x/5)+','+Math.floor(z/5)
          // Lost trees leave a gap here and there, as on any old street.
          if(hash(r.id*side,n)<.16||taken.has(spot)||x<west+2||x>east-2||z<north+2||z>south-2||!clear(x,z))continue
          if(near(x,z).some(k=>{
            if(k.inside)return inArea(x,z,k.inside)
            if(k.id===r.id)return distance([x,z],nearest(x,z,k.a,k.b))<r.w/2+1
            const ex=k.b[0]-k.a[0],ez=k.b[1]-k.a[1]
            const meets=Math.abs(dx*ez-dz*ex)>.35*Math.hypot(ex,ez)
            return distance([x,z],nearest(x,z,k.a,k.b))<(meets?Math.max(k.pad,k.corner):k.pad)
          }))continue
          taken.add(spot)
          const h=+((big?9:7)+hash(street,1)*2.5+hash(r.id,n+side)*2).toFixed(1)
          stems.push([x,z,h,+(h*(.44+.12*hash(r.id,n*3+side))).toFixed(1)])
        }
        along-=len
      }
      if(stems.length)rows.push({id:street,form:'mix',p:r.p,stems})
    }
  }
  return rows
}
