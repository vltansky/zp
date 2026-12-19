import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Group,Matrix4,Vector3,type BufferGeometry} from 'three'
import {unityHill,updateUnityFlag} from '../src/unityHill.ts'
import type {Site} from '../src/landmarks.ts'
import {World} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {monuments} from '../src/monumentPlan.ts'
import {displays,redoubtCentre} from '../src/unityPlan.ts'

const city=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
test('Unity Hill adds a level summit without burying the museum entrance',()=>{
  const top=world.ground(-2904,-1219)
  assert.ok(top>63.5&&top<65.5)
  assert.ok(Math.abs(top-world.ground(-2913,-1215))<.28)
  assert.ok(world.ground(-2880,-1167)<54)
})
test('the summit ring is walkable through its centre with solid sides and a separate flagpole',()=>{
  assert.ok(blocked(-2913.21,-1215.48,.32))
  assert.ok(!blocked(-2904.13,-1218.96,.32))
  for(const side of [-1,1])assert.ok(blocked(-2904.13+side*1.92,-1218.96+side*.66,.32))
})
test('Khmelnytsky relief has its own anchor and the spiral trail stays open',()=>{
  assert.ok(monuments.some(m=>m.node===12387074021))
  const road=world.city.roads.find(r=>r.id===502444638)!
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],end=road.p[i]
    for(let k=0;k<=12;k++){
      const u=x+(end[0]-x)*k/12,v=z+(end[1]-z)*k/12
      assert.ok(!blocked(u,v,.32),String([i,k]))
    }
  }
})

test('the accessible approach climbs without dropping back down the hill at a hairpin',()=>{
  const trail=world.city.roads.find(r=>r.id===502444638)!
  const levels=trail.p.map(p=>world.ground(...p))
  let peak=levels[0]
  for(const h of levels){
    peak=Math.max(peak,h)
    assert.ok(peak-h<.48,'drop '+(peak-h))
  }
  assert.ok(peak-levels[0]>10)
})

test('both flag stripes ripple together without leaving the mast',()=>{
  const stripes:BufferGeometry[]=[]
  const site={
    at(){},
    put(...args:Parameters<Site['put']>){
      if(args[1]===36.4)stripes.push(args[7]!)
    },
    bar(){},
    finish(){},
  } as unknown as Site
  updateUnityFlag(0)
  unityHill(world,site,new Group())
  assert.equal(stripes.length,2)
  const position=stripes.map(g=>g.attributes.position)
  const before=position.map(vertices=>Array.from(vertices.array))
  updateUnityFlag(1)
  assert.notDeepEqual(Array.from(position[0].array),before[0],'the free edge must move over time')
  for(const [stripe,vertices] of position.entries()){
    for(let i=0;i<vertices.count;i+=37){
      assert.ok(vertices.getX(i)===0&&vertices.getZ(i)===0)
      assert.equal(vertices.getY(i),before[stripe][i*3+1])
    }
  }
  for(let i=0;i<37;i++){
    const blueHem=6*37+i
    assert.equal(position[0].getY(blueHem),position[1].getY(i))
    assert.equal(position[0].getZ(blueHem),position[1].getZ(i))
  }
})

test('every redoubt cannon aims outward and none aims at another gun',()=>{
  const muzzles:{at:[number,number],tip:[number,number]}[]=[]
  let frame=new Matrix4()
  const site={
    at(x:number,y:number,z:number,yaw=0){frame=new Matrix4().makeRotationY(yaw).setPosition(x,y,z)},
    put(...args:Parameters<Site['put']>){
      // The bore disc sits at the muzzle end of the barrel.
      if(args[2]===1.075){
        const tip=new Vector3(args[0],args[1],args[2]).applyMatrix4(frame)
        const at=new Vector3().setFromMatrixPosition(frame)
        muzzles.push({at:[at.x,at.z],tip:[tip.x,tip.z]})
      }
    },
    bar(){},
    finish(){},
  } as unknown as Site
  unityHill(world,site,new Group())
  assert.equal(muzzles.length,displays.length)
  assert.equal(displays.length,4)
  for(const {at,tip} of muzzles){
    const aim=[tip[0]-at[0],tip[1]-at[1]],out=[at[0]-redoubtCentre[0],at[1]-redoubtCentre[1]]
    const cos=(aim[0]*out[0]+aim[1]*out[1])/Math.hypot(...aim)/Math.hypot(...out)
    assert.ok(cos>Math.cos(5*Math.PI/180),'muzzle must face away from the redoubt centre '+cos)
    for(const other of muzzles){
      const to=[other.at[0]-at[0],other.at[1]-at[1]],d=Math.hypot(...to)
      if(!d)continue
      const towards=(aim[0]*to[0]+aim[1]*to[1])/Math.hypot(...aim)/d
      assert.ok(towards<.5,'a gun aims within 60 degrees of another gun')
    }
  }
})
