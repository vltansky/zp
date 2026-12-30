import test from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'

// The player's own car lends its shape to the traffic. When it already stood on
// the street, every copy got that street position on top of its own: bodies
// flew off into the sky and only shadows and tail lamps stayed on the road.
const {T,trafficModel,restOf}=await importSource(`export * as T from 'three'
  export {trafficModel} from './src/streetFleet.ts'
  export {restOf} from './src/restPose.ts'`)

function build(){
  const car=new T.Group()
  car.name='ЗАЗ-1102 Таврія'
  const body=new T.Mesh(new T.BoxGeometry(1.5,1.2,3.7),new T.MeshStandardMaterial())
  body.position.y=.8;body.castShadow=true
  car.add(body)
  for(const [end,z] of [['Front',-1.17],['Rear',1.15]] as const)for(const [side,x] of [['Left',-.68],['Right',.68]] as const){
    const pivot=new T.Group(),tyre=new T.Mesh(new T.BoxGeometry(.16,.54,.54),new T.MeshStandardMaterial())
    pivot.name='Wheel'+end+side
    pivot.position.set(x,.27,z)
    tyre.castShadow=true
    pivot.add(tyre);car.add(pivot)
  }
  return car
}
// Everything one traffic car draws at `pose`, shadow hull included.
function drawn(car:InstanceType<typeof T.Group>,pose=new T.Matrix4(),driver=new T.BoxGeometry(.1,.1,.1)){
  const rows:number[][]=[],box=new T.Box3()
  let on=false
  const draw=trafficModel(car,(g:object,m:object)=>new T.InstancedMesh(g,m,1),(batch:{geometry:InstanceType<typeof T.BufferGeometry>},m:InstanceType<typeof T.Matrix4>)=>{
    if(!on)return
    const g=batch.geometry
    g.computeBoundingBox()
    const part=g.boundingBox!.clone().applyMatrix4(m)
    box.union(part)
    rows.push([...part.min.toArray(),...part.max.toArray()].map(v=>Math.round(v*1e3)/1e3+0))
  },driver)
  on=true
  draw(pose,new T.Color(),0)
  return {rows,box}
}
function park(car:InstanceType<typeof T.Group>){
  car.position.set(69.03,74.48,-478.04)
  car.rotation.set(.05,-2.26,.03,'YXZ')
  for(const wheel of car.children)if(wheel instanceof T.Group){
    wheel.position.y=restOf(wheel).y+.04
    wheel.rotation.set(1.3,wheel.name.startsWith('WheelFront')?-.4:0,-.03,'ZYX')
  }
  car.updateMatrixWorld(true)
}

test('traffic draws the same car whether or not the player has parked it on a street',()=>{
  const fresh=drawn(build()),used=build()
  park(used)
  assert.ok(fresh.rows.length>=6)
  assert.deepEqual(drawn(used).rows,fresh.rows)
})
test('body and wheels stay over the spot where the car drives',()=>{
  const car=build()
  park(car)
  const {box}=drawn(car,new T.Matrix4().setPosition(7591,85.6,18))
  assert.ok(box.min.y>85.5&&box.max.y<87.2,`from ${box.min.y} to ${box.max.y}`)
  assert.ok(box.min.x>7588&&box.max.x<7594&&box.min.z>16.9&&box.max.z<19.1)
})
test('copying the shape leaves the player\'s car where it stands',()=>{
  const car=build()
  park(car)
  const poses=()=>{const all:number[][]=[];car.traverse((o:InstanceType<typeof T.Object3D>)=>all.push(o.matrixWorld.toArray()));return all}
  const before=poses()
  drawn(car)
  assert.deepEqual(poses(),before)
})

// The Octavia is the street body even when chosen in the garage (#306).
test('Octavia keeps feet above its floor without moving the shared bus driver or the head',()=>{
  const car=build(),rider=new T.BoxGeometry(.4,1.32,.38)
  car.name='Skoda Octavia'
  drawn(car,new T.Matrix4(),rider)
  const driver=car.getObjectByName('Driver')!
  const box=new T.Box3().setFromObject(driver,true)
  // The floor under the driver's seat is 0.305 m above the tyre contact plane.
  assert.ok(box.min.y>.305&&box.min.y<.4,String(box.min.y))
  assert.ok(Math.abs(box.max.y-(.55+.87*.66))<1e-5)
  rider.computeBoundingBox()
  assert.ok(rider.boundingBox!.min.y<-.65)
})
