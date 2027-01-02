import assert from 'node:assert/strict'
import test from 'node:test'
import {Raycaster,Vector3,type Mesh} from 'three'
import {world,player,buildBuildings} from './passageGeometry.mjs'
import * as entrances from '../src/places/entrances/index.ts'
import {collectFootways} from '../src/places/place.ts'
import type {Point} from '../src/types.ts'

// OSM ways and outlines independently checked in docs/arch-survey.md.
// The last is a right-angle footway. Its two legs share one open elbow.
const routes=[
  [200241864,903939256,2],
  [6152833,949837657,2],
  [200241932,759537782,2],
  [300573236,1196164450,2],
  [113220540,763033912,3]
]
test('each through path has one owner and rejects a second claim',()=>{
  const plans=collectFootways(Object.values(entrances))
  for(const [id,road] of routes)assert.equal(plans.get(id)?.road,road)
  const first=entrances.footways
  assert.throws(()=>collectFootways([first,{...first,name:'second'}]),/claimed by both footways and second/)
})

for(const [id,road,count] of routes){
  const b=world.city.buildings.find(b=>b.id===id)!
  const path:Point[]=world.city.roads.find(r=>r.id===road)!.p
  assert.equal(path.length,count)
  // The sidewalk at Chumachenka 12 extends past the slab. Probe the entire
  // approach on foot, but measure soffit and reveals only inside the walls.
  const span=id===300573236?[[8839.30,7413.325],[8856.045,7416.835]]:path
  const legs=span.slice(1).map(([x,z],i)=>{
    const [a,c]=span[i],length=Math.hypot(x-a,z-c),dx=(x-a)/length,dz=(z-c)/length
    const at=(d:number,s=0):Point=>[a+dx*d-dz*s,c+dz*d+dx*s]
    return {at,length,dx,dz}
  })
  test(road+' stays walkable from both sides without cutting a drive',()=>{
    for(const [i,{at,length,dx,dz}] of legs.entries()){
      for(const side of [-.84,0,.84])for(let d=i?0:-1;d<=length+(i===legs.length-1?1:0);d+=.08){
        const p=at(d,side)
        assert.ok(player.free(...p,false),'blocked '+p)
      }
      const p=at(length/2)
      for(const yaw of [0,Math.PI])assert.ok(!player.free(...p,true,Math.atan2(dx,-dz)+yaw))
      for(const side of [-1,1])assert.ok(world.wall(...at(length/2,(id===300573236?2:1.6)*side),.32))
      assert.ok(world.wall(...p,.1,world.height(...p)+7))
    }
    if(count===3){
      // On the outside of the elbow each leg has a solid wall. An
      // inflated seam must not let the walker lean through either one.
      const [x,z]=path[1]
      assert.ok(!player.free(x+1.19,z+.89,false))
      assert.ok(!player.free(x+.89,z+1.19,false))
      assert.ok(player.free(x+.8,z+.8,false))
    }
    const doors=world.doors.get(b)??[]
    if(id===300573236){
      const [[x,z],[u,v]]=path
      for(let i=0;i<=400;i++)assert.ok(player.free(x+(u-x)*i/400,z+(v-z)*i/400,false))
      assert.equal(doors.length,10)
      assert.ok(doors.every(d=>d.source==='lane'&&d.p[1]>7432))
    }else assert.equal(doors.length,id===113220540?1:0)
    for(const door of doors)for(const [x,z] of path)assert.ok(Math.hypot(door.p[0]-x,door.p[1]-z)>2)
    if(id===113220540)assert.ok(doors.some(({p})=>Math.hypot(p[0]-5109.337,p[1]-7695.06)<.01))
  })
  for(const lod of [0,1,2])test(road+' clear sight line, soffit and reveals at LOD '+lod,()=>{
    const group=buildBuildings([b],world.height,lod,world.doors)
    group.updateMatrixWorld(true)
    const ray=new Raycaster()
    const hit=(p:Point,h:number,x:number,y:number,z:number)=>{
      ray.set(new Vector3(p[0],world.height(...p)+h,p[1]),new Vector3(x,y,z))
      return ray.intersectObject(group,true)[0]?.distance??Infinity
    }
    for(const {at,length,dx,dz} of legs){
      for(const dir of [-1,1])for(const side of [-.84,-.45,0,.45,.84]){
        const start=at(dir>0?-.5:length+.5,side)
        for(const h of [.4,1.6,2.1,2.45]){
          const d=hit(start,h,dir*dx,0,dir*dz)
          assert.ok(d>length+.98,'obstruction '+start+' at '+d)
        }
      }
      for(const t of [.1,.5,.9]){
        const p=at(length*t),ceil=hit(p,1,0,1,0)+1
        assert.ok(ceil>2.4&&ceil<6.6,'clearance '+ceil+' at '+p)
      }
      for(const dir of [-1,1]){
        const d=hit(at(length/2),1.4,-dir*dz,0,dir*dx)
        assert.ok(id===300573236?d>1.65&&d<1.95:d>1&&d<1.6,'missing side '+dir+' at '+d)
      }
    }
  })
}

// Original panes beside each residential mouth. Measure the
// rendered glass rather than the bay plan so an overly wide skip is visible.
test('footway mouths preserve neighbouring ground windows and upper glazing',()=>{
  for(const [id,edge,along,third] of [
    [200241864,20,6.514,5.852],[200241864,4,4.700,4.700],
    [6152833,7,1.256,1.256],[6152833,3,5.782,5.440],
    [113220540,4,7.394,7.394],[113220540,5,21.490,21.490]
  ]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const [x,z]=b.p[edge],[a,c]=b.p[edge-1],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
    const y=b.p.reduce((sum,p)=>sum+world.height(...p),0)/b.p.length
    const model=buildBuildings([b],world.height,0,world.doors)
    let ground=false,upper=false
    model.traverse(node=>{
      const mesh=node as Mesh
      if(!mesh.isMesh||!mesh.geometry.attributes.aperture)return
      const p=mesh.geometry.attributes.position
      for(let k=0;k<p.count;k+=4){
        const dx=(p.getX(k)+p.getX(k+2))/2-x,dz=(p.getZ(k)+p.getZ(k+2))/2-z
        const t=dx*u+dz*v,d=dz*u-dx*v
        if(d<0||d>1.2)continue
        if(Math.abs(t-along)<.01&&Math.abs(p.getY(k)-y-1.007)<.01)ground=true
        if(Math.abs(t-third)<.01&&Math.abs(p.getY(k)-y-7.2)<.2)upper=true
      }
    })
    assert.ok(ground&&upper,id+' edge '+edge)
  }
})
