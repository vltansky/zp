import {metalurhiv22Apron} from './gagarinYardsSector10Plan.ts'
import {nearStem} from './stemClearance.ts'
import {inArea,distance,nearest,random,type World} from './geography.ts'
import {rows} from './passageRows.ts'
import {typed} from './doorPlan.ts'
import type {Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'
import type {GardenPatch} from './treeSurvey.ts'

// A courtyard photo establishes a low rail, not a perimeter fence for
// every block. Short returns leave both the wall and the lane accessible.
export function* gardenRails(w:World,add:(d:MapDetail)=>void){
  // The two measured sites own their whole frontage. Elsewhere use short
  // returns only beside residential approaches with a clear verge.
  // Multiple outlines of one OSM relation can each have a first door.
  const shells=new Map<number,number>()
  for(const [b,doors] of w.walkPlans){
    yield
    if(b.id===114432041||b.id===52500958||!['apartments','residential'].includes(b.type))continue
    const shell=shells.get(b.id)??0
    shells.set(b.id,shell+1)
    for(const [i,{p,to}] of doors.entries()){
      if(!to||distance(p,to)<6.8||Math.hypot(p[0],p[1]+145)<145)continue
      const len=distance(p,to),u=(to[0]-p[0])/len,v=(to[1]-p[1])/len
      const side=(b.id+i)%2?1:-1,d=Math.min(len-2.6,5.2)
      const at=(t:number):Point=>[p[0]+u*d-v*t*side,p[1]+v*d+u*t*side]
      const width=2.7+(b.id+i)%4*.55
      const [x,z]=at(1.9+width/2)
      if(nearStem(w,x,z,2.75+width/2))continue
      // Keep returns out of the approach to a passage mouth.
      const passages=rows.get(b)??[]
      let clear=true
      for(let j=0;j<=12;j++){
        const q=at(1.9+j*width/12),[x,z]=q,c=w.near(x,z)
        if(passages.some(a=>{
          const dx=x-a.x,dz=z-a.z,depth=dx*a.v-dz*a.u
          return depth>-8&&depth<a.length+8&&Math.abs(dx*a.u+dz*a.v)<a.half+1
        }))clear=false
        if(!clear)break
        if(metalurhiv22Apron(x,z)||w.wall(x,z,.83)||w.wet(x,z)||c.walks.some(a=>a.to&&distance(q,nearest(x,z,a.p,a.to))<1.68)||
           c.edges.some(e=>distance(q,nearest(x,z,e.a,e.b))<e.r.w/2+1)||
           c.items.some(a=>distance(q,a.p)<2)||c.areas.some(a=>['parking','pitch','pedestrian','sand'].includes(a.type)&&inArea(x,z,a))){
          clear=false
          break
        }
      }
      // About one avenue-home return in four is a resident-made pole border
      // (docs/places/yard-sticks.md). Same line and height: collisions are unchanged.
      const stick=typed(w,b)&&(b.id*7+i*13)%4===0
      if(clear)add({id:`return/${b.id}/${i}`+(shell?'/'+shell:''),kind:'fence',fenceType:'garden',
        material:stick?'stick':(b.id+i)%3?'green':'oxide',height:.54,p:[at(1.9),at(1.9+width)]})
    }
  }
  for(const [b,doors] of w.doors){
    yield
    if(b.id!==114432041&&b.id!==52500958)continue
    const green=b.id===114432041
    for(const [i,{p,to}] of doors.entries()){
      if(!to||green&&i>2)continue
      const length=distance(p,to),u=(to[0]-p[0])/length,v=(to[1]-p[1])/length
      for(const side of [-1,1]){
        const at=(s:number,t:number):Point=>[p[0]+s*u-t*side*v,p[1]+s*v+t*side*u]
        const far=Math.min(length-3.18,green?5.66:4.46)
        if(far<3.2)continue
        const width=green?1.78:1.65
        const points=[at(1.73,width),at(far,width),at(far,width+(green?2.25:3.44))]
        for(let j=1;j<points.length;j++){
          const a=points[j-1],end=points[j]
          let ok=true
          for(let k=0;k<=16;k++){
            const x=a[0]+(end[0]-a[0])*k/16,z=a[1]+(end[1]-a[1])*k/16
            const cell=w.near(x,z)
            if(cell.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.36)||
              cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w*.5+.68)||
              cell.solids.some(r=>r.fenceType!=='garden'&&r.p.length>=2&&distance([x,z],nearest(x,z,r.p[0],r.p[1]))<.48)){
              ok=false
              break
            }
          }
          if(ok)add({id:`garden/${b.id}/${i}/${side}/${j}`,kind:'fence',fenceType:'garden',
            height:green?.49:.38,material:green?'green':'oxide',p:[a,end]})
        }
      }
    }
  }
}

// Paint before all mapped hard surfaces. Order and seeds are shared in
// overlapping cells and at all LODs so a patch does not end at a tile edge.
export function paintGardens(g:CanvasRenderingContext2D,patches:GardenPatch[],edges:MapDetail[]){
  // Worn planting strips follow the low rails. The same
  // solid index reaches both sides of page boundaries.
  g.save()
  for(const edge of edges){
    if(edge.fenceType!=='garden')continue
    const [[x,z],[u,v]]=edge.p
    const span=Math.hypot(u-x,v-z),rnd=random(Math.round(x*591-z*17))
    g.save();g.translate(x,z);g.rotate(Math.atan2(v-z,u-x))
    for(let t=0;t<span;t+=.47){
      const worn=edge.material==='green'
      const r=(worn?1.07:.59)+rnd()*(worn?1.06:.67),offset=(rnd()-.5)*.65
      const gradient=g.createRadialGradient(t,offset,0,t,offset,r)
      gradient.addColorStop(0,'#030000fa')
      gradient.addColorStop(.65,'#100000cb')
      gradient.addColorStop(1,'#27000000')
      g.fillStyle=gradient
      g.fillRect(t-r,offset-r,r*2,r*2)
    }
    g.restore()
  }
  g.restore()
  g.save()
  for(const [x,z,kind] of patches){
    const rnd=random(Math.round(x*643+z*517))
    const canopy=kind===-2,dry=kind===-1
    const r=(canopy?2.6:dry?2.19:kind===2?1.73:1.61)*(.8+rnd()*.31)
    g.save();g.translate(x,z);g.rotate(rnd()*Math.PI);g.scale(r,r*(.53+.39*rnd()))
    const gradient=g.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,canopy?'#040000e5':dry?'#080000ed':'#060000fa')
    gradient.addColorStop(.59,canopy?'#100000c8':dry?'#080000db':'#140000da')
    gradient.addColorStop(1,'#43000000')
    g.fillStyle=gradient
    g.fillRect(-1,-1,2,2)
    for(let i=0;i<11;i++){
      const a=rnd()*Math.PI*2,t=.29+rnd()*.59
      g.beginPath()
      g.ellipse(Math.cos(a)*t,Math.sin(a)*t,.08+.22*rnd(),.05+.11*rnd(),a*.62,0,Math.PI*2)
      g.fillStyle=i%4===0?'#ad000073':'#09000083'
      g.fill()
    }
    g.restore()
  }
  g.restore()
}
