import {surveyWorld} from './surveyWorld.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import type {Mesh} from 'three'
import {crest,ploughHeight,snowdrifts} from '../src/snowdrifts.ts'
import {distance,isDrive,nearest,type World} from '../src/geography.ts'
import {footPaths} from '../src/footPaths.ts'
import {Player} from '../src/motion.ts'

const {world}=surveyWorld
const drifts=snowdrifts(world,()=>false)
const lay=(x:number,z:number)=>{do drifts.frame({x,z},50);while(drifts.busy)}

test('road banks alternate low sightlines and ploughed heaps on both road sizes',()=>{
  for(const z of [-448,0,500]){
    const profile=Array.from({length:150},(_,x)=>ploughHeight(x,z,true))
    assert.ok(profile.filter(h=>h<.35).length>=20)
    assert.ok(profile.some(h=>h>1))
    for(const [x,h] of profile.entries()){
      assert.ok(h>0&&h<1.5)
      assert.ok(ploughHeight(x,z,false)<h)
    }
  }
})

test('a bank fades out before a gap and never stands in it',()=>{
  const free=[...Array(12).fill(true),false,...Array(12).fill(true)]
  const tops=crest(free,()=>1)
  assert.equal(tops[12],0)
  assert.ok(tops[11]<.1&&tops[13]<.1&&tops[0]<.1&&tops[24]<.1)
  assert.ok(tops[6]>.8)
  const through=crest(free,()=>1,true,true)
  assert.equal(through[0],0)
  assert.equal(through.at(-1),0)
  assert.ok(through[1]>.9&&through.at(-2)!>.9)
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
    // Only the few patches around the player wear the fine skin.
    let drawn=0,whole=0,skins=0
    for(const m of drifts.group.children as Mesh[]){
      if(m.name==='Snowdrift skin'){skins++;continue}
      drawn+=m.visible?m.geometry.drawRange.count:0;whole+=m.geometry.index!.count
    }
    assert.ok(skins<=16,`${skins} fine patches`)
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

test('both detail levels bury every boundary of an isolated middle section',()=>{
  // Neither neighbour was built, although the way continues in both directions.
  const edge={a:[1080,1086],b:[1080,1074],r:{type:'footway',w:2},len:12,start:10,total:32}
  const cell={edges:[edge],items:[],details:[],walks:[],crossings:[],covers:[]}
  const flat={city:{bounds:[1025,1025,1151,1151]},at:()=>cell,near:()=>cell,
    wall:()=>false,wet:()=>false,ground:()=>.15,height:()=>0} as unknown as World
  const banks=snowdrifts(flat,(_x,_z,r)=>r>2.1)
  // From 26 m every rib is drawn, from 50 m every second. Closer the skin takes over.
  for(const x of [1106,1130]){
    do banks.frame({x,z:1080},50);while(banks.busy)
    const g=(banks.group.children[0] as Mesh).geometry
    const vertices=g.getAttribute('position'),indices=g.index!,edges=new Set<number>()
    let peak=0
    for(let i=0;i<g.drawRange.count;i++){
      const a=indices.getX(i),b=indices.getX(i%3===2?i-2:i+1)
      peak=Math.max(peak,vertices.getY(a))
      const id=Math.min(a,b)*vertices.count+Math.max(a,b)
      if(!edges.delete(id))edges.add(id)
    }
    assert.ok(peak>.35&&edges.size>0)
    for(const id of edges){
      assert.ok(vertices.getY(Math.floor(id/vertices.count))<0&&vertices.getY(id%vertices.count)<0)
    }
  }
})
