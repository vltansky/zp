import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Mesh} from 'three'
import {crest,snowdrifts} from '../src/snowdrifts.ts'
import {distance,isDrive,nearest,World} from '../src/geography.ts'
import {footPaths} from '../src/footPaths.ts'
import {Player} from '../src/motion.ts'

const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const drifts=snowdrifts(world,()=>false)
const lay=(x:number,z:number)=>{do drifts.frame({x,z},50);while(drifts.busy)}

test('a bank fades out before a gap and never stands in it',()=>{
  const free=[...Array(12).fill(true),false,...Array(12).fill(true)]
  const tops=crest(free,()=>1)
  assert.equal(tops[12],0)
  assert.ok(tops[11]<.1&&tops[13]<.1&&tops[0]<.1&&tops[24]<.1)
  assert.ok(tops[6]>.8)
  assert.ok(crest(free,()=>1,true)[0]>.9)
})

test('drifts are tall and leave carriageways, doors and the middle of paths free',()=>{
  for(const [x,z] of [[106.6,-444.8],[1443,447],[-900,-700]]){
    lay(x,z)
    let top=0,deep=0
    for(let u=-60;u<=60;u+=3)for(let v=-60;v<=60;v+=3){
      const d=drifts.depth(x+u,z+v)
      top=Math.max(top,d);if(d>.35)deep++
      if(d<.2)continue
      const at:[number,number]=[x+u,z+v]
      for(const e of world.near(...at).edges)if(isDrive(e.r)&&!e.r.bridge)
        assert.ok(distance(at,nearest(...at,e.a,e.b))>e.r.w/2-.5,`carriageway at ${at}`)
      for(const e of footPaths(world,at,3))assert.ok(distance(at,nearest(...at,e.a,e.b))>.4,`path at ${at}`)
      for(const door of world.near(...at).walks)assert.ok(distance(at,door.p)>1.9,`door at ${at}`)
    }
    // A face wound the wrong way is culled, and the bank shows its inside.
    for(const m of drifts.group.children as Mesh[]){
      const n=m.geometry.getAttribute('normal')
      for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>0,'every face of a drift looks up')
    }
    // Far ones are plainer, which is what keeps winter as fast as before.
    let drawn=0,whole=0
    for(const m of drifts.group.children as Mesh[]){drawn+=m.visible?m.geometry.drawRange.count:0;whole+=m.geometry.index!.count}
    assert.ok(drawn>0&&drawn<whole*.4,`${drawn} of ${whole} indices drawn`)
    assert.ok(top>.8,`the tallest near ${x},${z} is ${top}`)
    assert.ok(deep>20,`${deep} deep spots near ${x},${z}`)
  }
})

test('a drift slows a walker and a car but stops neither',()=>{
  const go=(drive:boolean,depth:number)=>{
    const p=new Player(world)
    p.place(world.city.places[0])
    if(p.drive!==drive)p.toggle('opening')
    p.drift=()=>depth
    const x=p.x,z=p.z
    for(let i=0;i<60;i++)p.tick(1/60,1,0,false,false,true)
    return Math.hypot(p.x-x,p.z-z)
  }
  for(const drive of [false,true]){
    const clear=go(drive,0),deep=go(drive,1)
    assert.ok(deep<clear*.8,`${drive}: ${deep} of ${clear}`)
    assert.ok(deep>clear*.2,`${drive}: ${deep} of ${clear}`)
  }
})
