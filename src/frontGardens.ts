import {distance,nearest,random,type World} from './geography.ts'
import type {Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'
import type {GardenPatch} from './treeSurvey.ts'

// A courtyard photo establishes a low rail, not a perimeter fence for
// every block. Short returns leave both the wall and the lane accessible.
export function gardenRails(w:World,add:(d:MapDetail)=>void){
  for(const [b,doors] of w.doors){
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
  // Worn planting strips follow only the documented low rails. The same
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
