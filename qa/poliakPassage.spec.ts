import assert from 'node:assert/strict'
import test from 'node:test'
import {world,player,buildBuildings,poliakPassages,indexPoliakPassage} from './passageGeometry.mjs'
import {Raycaster,Vector3} from 'three'
import type {Point} from '../src/types.ts'

const pair=world.city.buildings.filter(({id})=>id===91461846||id===92417267)
assert.equal(pair.length,2)

// Independent survey anchors. The street face continues 173 and the
// courtyard face ends at the back corner of 171А. The ends are not parallel.
function at(s:number,t:number):Point{
  const x=154.416-1.496*t,z=-367.012+1.822*t
  return [x+(150.96-.982*t-x)*s,z+(-368.6+1.568*t-z)*s]
}

test('both jambs block a person but the graded pedestrian strip stays open',()=>{
  for(let i=0;i<=20;i++){
    const t=i/20
    for(const side of [.052,.948]){
      const p=at(side,t)
      assert.ok(player.obstacle(...p,.03),'missing portal support at '+p)
    }
    for(let j=0;j<=18;j++){
      const p=at(.25+j/36,t)
      assert.ok(player.free(...p),'blocked at '+p)
      assert.ok(Math.abs(world.height(...p)-world.height(...at(.5,.5)))<.22)
    }
  }
})

for(const lod of [0,1,2])test('sloping approach has a continuous arched soffit and two solid reveals at LOD '+lod,()=>{
  const lamps=[]
  const group=buildBuildings(pair,world.height,lod,world.doors,lamps)
  const local=lamps.filter(p=>p.mount==='passage'&&Math.hypot(p.x-152,p.z+367)<2.2)
  assert.equal(local.length,lod===2?0:2,'passage fixtures must reach the lighting shader')
  assert.ok(local.every(p=>p.y-world.height(p.x,p.z)>2.85&&player.free(p.x+p.nx*.45,p.z+p.nz*.45)))
  // Raycast only triangles overlapping this passage. Keep crossing triangles
  // with all vertices outside so a long wall across the opening still fails.
  group.traverse(mesh=>{
    if(!mesh.isMesh)return
    const geometry=mesh.geometry,{index,attributes:{position:p}}=geometry
    const take=(i:number)=>index?index.getX(i):i
    const indices:number[]=[]
    for(let i=0;i<(index?.count??p.count);i+=3){
      const a=take(i),b=take(i+1),c=take(i+2)
      if(Math.min(p.getX(a),p.getX(b),p.getX(c))>155||Math.max(p.getX(a),p.getX(b),p.getX(c))<149||
         Math.min(p.getZ(a),p.getZ(b),p.getZ(c))> -364||Math.max(p.getZ(a),p.getZ(b),p.getZ(c))< -369)continue
      indices.push(a,b,c)
    }
    geometry.setIndex(indices)
  })
  group.updateMatrixWorld(true)
  const ray=new Raycaster(),origin=new Vector3(),dir=new Vector3()
  function hit(s:number,t:number,h:number,dx:number,dy:number,dz:number){
    const p=at(s,t)
    ray.set(origin.set(p[0],world.height(...p)+h,p[1]),dir.set(dx,dy,dz).normalize())
    return ray.intersectObject(group,true)[0]?.distance??Infinity
  }
  // Above the yard door the photograph shows one low opening, a broad
  // blank area and an enclosed balcony. Probe the built surface at eye level.
  const [x,z]=at(.49,1),out=dir.set(-.531,0,.848).normalize().clone()
  function rear(h:number){
    ray.set(origin.set(x,world.height(x,z)+h,z).addScaledVector(out,2),dir.copy(out).negate())
    return ray.intersectObject(group,true)[0]
  }
  assert.equal(rear(6.06)?.object.material.name,'glass')
  assert.ok(rear(17.6)?.distance<1.37,'top bay is missing from the courtyard')
  for(const h of [10,13.9]){
    assert.ok(rear(h)?.distance>1.95)
    assert.notEqual(rear(h)?.object.material.name,'glass')
  }
  for(const t of [.03,.25,.5,.75,.97]){
    const crown=hit(.5,t,1,0,1,0)+1
    for(const side of [.21,.79]){
      const shoulder=hit(side,t,1,0,1,0)+1
      assert.ok(shoulder>3.1&&shoulder<crown-.09&&crown<5.8,
        'soffit missing or flat at '+[side,t,shoulder,crown])
    }
    for(const side of [0,1]){
      const [x,z]=at(.5,t),[u,v]=at(side,t)
      for(const h of [.14,1.67,2.42]){
        const d=hit(.5,t,h,u-x,0,v-z)
        assert.ok(d>1.18&&d<1.65,'gap or obstruction at '+[side,t,h,d])
      }
    }
  }
})

test('only the west wing owns the span, and a changed tower contour clears stale piers',()=>{
  const wing=pair.find(b=>b.id===91461846),tower=pair.find(b=>b.id===92417267)
  assert.ok(poliakPassages.has(wing))
  assert.ok(!poliakPassages.has(tower))
  const clone={...wing}
  const check=buildings=>indexPoliakPassage({buildings})
  check([clone,tower])
  assert.ok(poliakPassages.has(clone))
  check([clone,{...tower,p:tower.p.slice(1)}])
  assert.ok(!poliakPassages.has(clone))
  check([clone,tower])
  check([clone])
  assert.ok(!poliakPassages.has(clone))
})
