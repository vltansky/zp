import {offset} from './benchPlan.ts'
import {distance,inArea,nearest,type Cell,type World} from './geography.ts'
import type {Area,Point} from './types.ts'

type Fitting={kind:'seat'|'lamp';x:number;z:number;a:number;seed:number;rail:true}
type Plan={lines:[Point,Point][];fixtures:Fitting[]}
const plans=new WeakMap<Area,Plan>()

function clear(w:World,p:Point){
  return !w.wet(...p)&&!w.wall(...p,.55)&&w.near(...p).edges.every(e=>
    distance(p,nearest(...p,e.a,e.b))>Math.max(e.r.type==='rail'?4.2:0,e.r.w/2+.55))
}

// Plan a whole mapped platform in ring order. Chunks clip the ink and own
// individual fittings, so changing the streaming order cannot move a seat.
function plan(w:World,area:Area){
  const saved=plans.get(area)
  if(saved)return saved
  const {p}=area,lines:Plan['lines']=[],fixtures:Fitting[]=[]
  for(let i=0;i<p.length;i++){
    const start=p[i],end=p[(i+1)%p.length],length=distance(start,end)
    if(length<5)continue
    const u=(end[0]-start[0])/length,v=(end[1]-start[1])/length
    const steps=Math.ceil(length/2)
    for(let k=0;k<steps;k++){
      const t=(k+.5)*length/steps,x=start[0]+t*u,z=start[1]+t*v
      const sign=inArea(x-v*.5,z+u*.5,area)?1:-1
      const nx=-v*sign,nz=u*sign
      const track=w.near(x,z).edges.some(({r,a,b})=>{
        if(r.type!=='rail'||Math.abs((b[0]-a[0])*u+(b[1]-a[1])*v)<.93*distance(a,b))return false
        const [tx,tz]=nearest(x,z,a,b)
        return (tx-x)*nx+(tz-z)*nz<-.5&&Math.hypot(tx-x,tz-z)<8.5
      })
      if(!track)continue
      const at=(d:number,l=0):Point=>[x+nx*d+u*l,z+nz*d+v*l]
      if(!inArea(...at(.5),area))continue
      lines.push([at(.5,-length/steps/2),at(.5,length/steps/2)])
      if(t<2||length-t<2||!inArea(...at(7),area))continue
      const a=Math.atan2(-nx,-nz)
      for(const d of [5.5,4.25,3.25]){
        const seat=at(d)
        if(fixtures.some(f=>distance(seat,[f.x,f.z])<19))break
        if(![-1.35,0,1.35].every(l=>inArea(...at(d+1,l),area)&&inArea(...at(d-1,l),area)&&clear(w,offset(seat,a,l))))continue
        const seed=fixtures.length
        fixtures.push({x:seat[0],z:seat[1],kind:seed%2?'seat':'lamp',rail:true,a,seed})
        break
      }
    }
  }
  const result={lines,fixtures}
  plans.set(area,result)
  return result
}

export function railFixtures(w:World,cell:Cell){
  return cell.areas.flatMap(area=>area.use==='platform'?plan(w,area).fixtures.filter(f=>w.near(f.x,f.z)===cell):[])
}

export function paintRailEdges(g:CanvasRenderingContext2D,w:World,cell:Cell){
  for(const area of cell.areas)if(area.use==='platform'){
    g.save()
    g.beginPath()
    for(const [a,b] of plan(w,area).lines){g.moveTo(...a);g.lineTo(...b)}
    g.lineCap='butt'
    g.strokeStyle='#e2ffe2'
    g.lineWidth=.2
    g.stroke()
    g.restore()
  }
}
