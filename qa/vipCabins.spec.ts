// The cabins of the two saloons are built around numbers measured on their
// bodies. A rebuilt glb has to keep them, or the cabin has to be measured again.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {furnish} from '../src/cabinCars.ts'
import {dialAngle} from '../src/cabinDials.ts'
import {leaves} from '../src/cabinLight.ts'
import {armAngle,pivots,reachOf,wiperBeat} from '../src/cabinGlass.ts'
import {guestCabins} from '../src/cabinGuest.ts'
import {cockpit as bmw} from '../src/cabinBmw.ts'
import {cockpit as audi} from '../src/cabinAudi.ts'

Object.assign(globalThis,{self:globalThis})
const cars=await Promise.all(([['bmwm5',bmw],['audirs6',audi]] as const).map(async([name,cockpit])=>{
  const file=readFileSync(new URL(`../assets/${name}.glb`,import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length) as ArrayBuffer,'')
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{if(o instanceof T.Mesh)for(const m of [o.material].flat())m.side=T.DoubleSide})
  const cabin=cockpit.cabin!
  return {name,cockpit,cabin,made:furnish(cabin),body:scene,o:cabin.tub.openings}
}))
const hit=(body:T.Object3D,from:T.Vector3,to:T.Vector3)=>new T.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(body,true)[0]
const isGlass=(h?:T.Intersection)=>h?.object instanceof T.Mesh&&h.object.material.name==='Glass'

test('the openings are where the glass of the body is',()=>{
  for(const {name,body,o,cockpit} of cars){
    // Just inside each edge of an opening the first thing met is glass, and it
    // lies on the line between the edges, give or take the bow of the pane.
    const inside=new T.Vector3(0,1.16,.35),check=(what:string,at:T.Vector3,slack:number)=>{
      const h=hit(body,inside,at)
      assert.ok(isGlass(h),`${name} ${what}: ${h?.object.name||'nothing'} at ${at.toArray()}`)
      assert.ok(h.point.distanceTo(at)<slack,`${name} ${what}: ${h.point.distanceTo(at).toFixed(3)} off`)
    }
    const line=([y0,z0,y1,z1]:readonly number[],t:number,x:number)=>new T.Vector3(x,y0+(y1-y0)*t,z0+(z1-z0)*t)
    for(const t of [.08,.5,.94])for(const x of [0,-.3,.3]){
      check('windscreen',line(o.screen,t,x),.11)
      check('rear window',line(o.rear,t,x),.16)
    }
    const [x0,y0,x1,y1]=o.side
    for(const s of [-1,1])for(const z of [-.25,0])for(const t of [.1,.5,.8]){
      const at=new T.Vector3(s*(x0+(x1-x0)*t),y0+(y1-y0)*t,z)
      const from=new T.Vector3(0,at.y,z),h=hit(body,from,at)
      assert.ok(isGlass(h)&&h.point.distanceTo(at)<.06,`${name} side window ${s} ${z} ${t}: ${h?.object.name} ${h?.point.distanceTo(at).toFixed(3)}`)
    }
    assert.deepEqual([cockpit.sill,cockpit.brow].flat(),[...o.screen])
  }
})
test('the furniture stays inside the body',()=>{
  for(const {name,body,made} of cars){
    const p=made.solid.attributes.position,box=new T.Box3().setFromObject(body),v=new T.Vector3()
    for(let i=0;i<p.count;i++)assert.ok(box.containsPoint(v.fromBufferAttribute(p,i)),`${name} ${v.toArray()}`)
    // Along the sides and the roof the nearest skin is the body's.
    const solid=new T.Mesh(made.solid,new T.MeshBasicMaterial({side:T.DoubleSide}))
    for(const s of [-1,1])for(const z of [-.5,-.1,.4,.8])for(const y of [.45,.7,.85]){
      const far=new T.Vector3(s*2,y,z),to=new T.Vector3(0,y,z),own=hit(solid,far,to),skin=hit(body,far,to)
      assert.ok(!own||skin.distance<own.distance,`${name} sticks out at ${s} ${y} ${z}`)
    }
    for(const x of [-.35,0,.35])for(const z of [0,.4,.8]){
      const far=new T.Vector3(x,3,z),to=new T.Vector3(x,0,z)
      assert.ok(hit(body,far,to).distance<hit(solid,far,to).distance,`${name} sticks out of the roof at ${x} ${z}`)
    }
  }
})
test('the driver sees the road, both mirrors and the dials',()=>{
  for(const {name,cockpit,cabin,made,body} of cars){
    const eye=new T.Vector3(...cockpit.eye),solid=new T.Mesh(made.solid,new T.MeshBasicMaterial({side:T.DoubleSide}))
    assert.ok(eye.y>cockpit.sill[0]&&eye.y<cockpit.brow[0]&&eye.z>cockpit.brow[1]&&-eye.x<cockpit.side)
    for(const x of [-.5,-.35,0,.5])for(const y of [-.06,0,.06]){
      const to=new T.Vector3(x,eye.y+y,-3)
      assert.ok(!hit(solid,eye,to),`${name} ${x} ${y} is covered by the cabin`)
      assert.ok(isGlass(hit(body,eye,to)),`${name} ${x} ${y} is covered by the body`)
    }
    const [x,y,z,w,h]=cabin.own!.wing
    for(const s of [-1,1])assert.ok(!hit(solid,eye,new T.Vector3(s*x,y,z)),`${name} mirror ${s} is covered`)
    // The reflecting pane lies just in front of the one on the body.
    const pane=new T.Box3()
    body.traverse(o=>{
      if(o.name!=='fit-mirror'||!(o instanceof T.Mesh))return
      const p=o.geometry.attributes.position,v=new T.Vector3()
      for(let i=0;i<p.count;i++)if(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).x>.5)pane.expandByPoint(v)
    })
    const mid=pane.getCenter(new T.Vector3()),size=pane.getSize(new T.Vector3())
    assert.ok(Math.abs(mid.x-x)<.015&&Math.abs(mid.y-y)<.015&&z>mid.z&&z-mid.z<.045,`${name} mirror moved to ${mid.toArray()}`)
    assert.ok(w>size.x-.01&&w<size.x+.03&&h>size.y-.01&&h<size.y+.03,`${name} mirror measures ${size.toArray()}`)
    const {at,w:fw,h:fh,tilt}=cabin.face
    for(const dial of [made.face.speed,made.face.rev])if(dial){
      for(const dy of [-.6,0,.6]){
        const on=new T.Vector3((dial.x/1024-.5)*fw,(.5-(dial.y+dy*dial.r)/384)*fh,.004).applyAxisAngle(new T.Vector3(1,0,0),tilt).add(new T.Vector3(...at))
        const h=hit(solid,eye,on)
        assert.ok(!h||h.distance>on.distanceTo(eye)-.002,`${name}: something stands before the dial at ${dy}`)
      }
      assert.ok(dialAngle(dial,0)<dialAngle(dial,dial.max/2)&&dialAngle(dial,dial.max/2)<dialAngle(dial,dial.max))
    }
  }
})
test('blades stay on the glass, daylight only comes through it, and the mesh is light',()=>{
  for(const {name,cockpit:c,made,o} of cars){
    for(const storm of [false,true]){
      const {stroke,cycle}=wiperBeat(storm),reach=reachOf(c),slant=Math.hypot(c.brow[0]-c.sill[0],c.brow[1]-c.sill[1])
      for(let t=0;t<cycle;t+=.01)for(const pivot of pivots){
        const a=armAngle(t,stroke),x=pivot+Math.cos(a)*reach,y=-.02+Math.sin(a)*reach
        assert.ok(y<slant&&Math.abs(x)<c.half[0]+(c.half[1]-c.half[0])*Math.max(0,y)/slant+.03,`${name} ${x} ${y}`)
      }
    }
    const [x,y,z]=c.eye
    assert.ok(leaves(o,[x,y,z],[0,0,-1])&&leaves(o,[x,y-.03,z-.1],[-1,0,0]))
    assert.ok(!leaves(o,[x,y,z],[0,1,0])&&!leaves(o,[x,.6,z],[-1,0,0])&&!leaves(o,[x,.6,z],[0,0,-1]))
    const triangles=(made.solid.attributes.position.count+made.wheel.attributes.position.count)/3
    assert.ok(triangles<80000,`${name}: ${triangles}`)
    assert.ok(!Array.from(made.solid.attributes.position.array).some(Number.isNaN))
  }
})
test('a saloon takes the garage car\'s place only once loaded and gives it back',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let calls=0,fail=true
  const made=new T.Group()
  made.add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name:'CarBody'})))
  const guests=guestCabins(async model=>{calls++;if(fail)throw new Error('offline');return [made,{cockpit:model===14?bmw:audi}]})
  const settle=async()=>{for(let i=0;i<5;i++)await Promise.resolve()}
  const at=(model?:number)=>({drive:true,model:0,coat:0,borrowed:model===undefined?undefined:{model,paint:0,seed:.5,metres:0,parked:false}}) as unknown as Parameters<typeof guests.find>[0]
  assert.equal(guests.find(at()),undefined);assert.equal(guests.find(at(3)),undefined);assert.equal(calls,0)
  assert.equal(guests.find(at(14)),undefined)
  await settle()
  assert.equal(guests.find(at(14)),undefined);assert.equal(calls,1,'a failed load does not repeat every frame')
  fail=false;t.mock.timers.tick(8000)
  guests.find(at(14));guests.find(at(15));await settle()
  const first=guests.find(at(14))!,second=guests.find(at(15))!
  assert.equal(calls,3);assert.equal(first.cockpit,bmw);assert.equal(second.cockpit,audi)
  const host=new T.Group(),shell=new T.Object3D(),spare=new T.Object3D(),driver=new T.Object3D()
  spare.visible=false;driver.name='Seated driver';host.add(shell,spare,driver)
  guests.sit(first,host,at(14))
  assert.ok(first.body.parent===host&&!shell.visible&&!driver.visible)
  guests.sit(second,host,at(15))
  assert.ok(!first.body.parent&&second.body.parent===host&&!shell.visible)
  guests.leave(true)
  assert.ok(!second.body.parent&&shell.visible&&!spare.visible&&driver.visible)
  guests.sit(first,host,at(14));guests.leave(false)
  assert.ok(shell.visible&&!driver.visible,'an empty car shows no driver')
})
