import {isDrive,size,type Edge,type Cell,type World} from './geography.ts'
import {alleyBeds,alleyLight} from './hardscape.ts'
import {alleyStandards,boulevardLights} from './boulevard.ts'
import {gloryBeds} from './gloryPlan.ts'
import {damName} from './damba.ts'
import {lampSite} from './trolleySupports.ts'
import {roadsideLights} from './tramSupports.ts'
import type {Point} from './types.ts'
import {lampRadius as radius} from './lampList.ts'

export function placeBulb(w:World,bulb:Point,order?:WeakMap<Point,number>){
  // Include the entire light footprint. Both tiles must evaluate shared
  // border vertices from the same emitters, independently of load order.
  for(let i=Math.floor((bulb[0]-radius)/size);i<=Math.floor((bulb[0]+radius)/size);i++){
    for(let j=Math.floor((bulb[1]-radius)/size);j<=Math.floor((bulb[1]+radius)/size);j++){
      const cell=w.at(i,j)
      cell.bulbs??=[]
      if(!order)cell.bulbs.push(bulb)
      else{
        const bulbs=cell.bulbs,id=order.get(bulb)!
        let slot=bulbs.length
        while(slot&&order.get(bulbs[slot-1])!>id)slot--
        if(!slot||order.get(bulbs[slot-1])!==id)bulbs.splice(slot,0,bulb)
      }
    }
  }
}

export function* indexBulbs(w:World,edges:Edge[],record?:Point[]){
  function add(x:number,z:number,nx:number,nz:number,reach=1.64){
    const bulb:Point=[x+nx*reach,z+nz*reach]
    record?.push(bulb)
    placeBulb(w,bulb)
  }
  // One ground pool per standard also keeps the opening street proxy from
  // drawing extra posts for the two globes on the same crossbar.
  const clock=w.city.items.find(o=>o.type==='clock')
  if(clock){
    for(const [x,z] of boulevardLights(clock.p))add(x,z,0,0)
    for(const [x,z] of alleyStandards)add(x,z,0,0)
  }
  for(const {x,z,angle} of gloryBeds(w.city))for(const side of [-1,1]){
    add(x+side*6.48*Math.cos(angle),z-side*6.48*Math.sin(angle),0,0)
  }
  for(const a of w.city.areas){
    yield
    const beds=alleyBeds(a)
    beds.forEach((bed,i)=>{
      const p=alleyLight(bed,i,beds.length/2)
      if(p)add(...p,0,0)
    })
  }
  for(const e of edges){
    yield
    const {a,b,len,r}=e
    if(r.bridge||r.name===damName)continue
    if(e.wires){
      // On Sobornyi the two lower arms cancel. Centre the pool a third
      // of the way to the long arm so the pavement also receives light.
      const reach=r.name==='Соборний проспект'?2.49/3:1.64
      for(const s of e.wires)for(const p of s.poles){
        add(p.x,p.z,(b[1]-a[1])/len*s.side,(a[0]-b[0])/len*s.side,reach)
      }
    }else if(isDrive(r)&&r.w>=5.5&&r.id!==163288101&&r.id!==362227739){
      for(const l of roadsideLights(e))if(lampSite(w,l.x,l.z))add(l.x,l.z,l.nx,l.nz)
    }
  }
  for(const o of w.city.items)if(o.type==='street_lamp'&&lampSite(w,...o.p)){
    const {edge}=w.street(...o.p,false,true)
    const a=edge?Math.atan2(edge.a[1]-edge.b[1],edge.b[0]-edge.a[0]):0
    add(...o.p,Math.sin(a),Math.cos(a))
  }
}

// Store irradiance, not a second terrain texture. The four nearest point
// lights still shade moving vehicles, pedestrians and building façades.
export function poolGrid(cell:Cell,steps:number){
  const grid=new Float32Array((steps+1)**2)
  const step=size/steps
  for(const [x,z] of cell.bulbs??[]){
    const u=x-cell.i*size,v=z-cell.j*size
    for(let j=Math.max(0,Math.ceil((v-radius)/step));j<=Math.min(steps,(v+radius)/step);j++){
      for(let i=Math.max(0,Math.ceil((u-radius)/step));i<=Math.min(steps,(u+radius)/step);i++){
        const q=((u-i*step)**2+(v-j*step)**2)/radius**2
        if(q>=1)continue
        const k=j*(steps+1)+i
        grid[k]=Math.min(1,grid[k]+(1-q)**2/(1+4*q))
      }
    }
  }
  return grid
}
