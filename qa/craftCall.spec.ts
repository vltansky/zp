import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {createCraft,type PeerCraft} from '../src/craft.ts'
import {carriageway} from '../src/craftCall.ts'
import {findSpots} from '../src/craftSpots.ts'
import {finish} from '../src/startupWork.ts'
import {isDrive,World,type Point} from '../src/geography.ts'
import {Player} from '../src/motion.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const spots=finish(findSpots(w))
function standing([x,z]:Point,yaw=0){
  const craft=createCraft(w,{spots}),p=new Player(w)
  p.craft=craft
  p.place({...w.city.places[0],id:'call',p:[x,z],target:[x+Math.sin(yaw)*9,z-Math.cos(yaw)*9]})
  if(p.drive)p.toggle()
  p.drive=false
  return {craft,p}
}
const helis=(craft:ReturnType<typeof createCraft>)=>craft.markers().filter(m=>m.kind==='heli')
const peer=(index:number,x:number,z:number):PeerCraft=>
  ({kind:'heli',index,x,y:w.height(x,z),z,yaw:0,pitch:0,roll:0,power:1,speed:0,turn:0,landed:true,places:[]})

test('all over the city a called helicopter stands close by, on a legal place, and can be boarded',()=>{
  let all=0,placed=0,walked=0,open=0,onRoad=0,slowest=0
  const far:number[]=[],{air}=spots
  // The pavements of an even sample of all streets, not picked spots.
  const roads=w.city.roads.filter(r=>isDrive(r)&&!r.bridge&&!r.tunnel)
  for(let i=0;i<roads.length;i+=Math.ceil(roads.length/150)){
    const r=roads[i],k=r.p.length>>1,[a,b]=[r.p[k-1],r.p[k]],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1,off=r.w/2+2
    const {craft,p}=standing([(a[0]+b[0])/2-(b[1]-a[1])/len*off,(a[1]+b[1])/2+(b[0]-a[0])/len*off])
    all++
    const start=performance.now(),to=craft.call(p)
    slowest=Math.max(slowest,performance.now()-start)
    if(typeof to==='string')continue
    placed++;far.push(to.away)
    const own=craft.called
    if(to.here)continue
    assert.ok(own&&own.x===to.x&&own.z===to.z)
    assert.ok(to.away>=10&&to.away<=60)
    assert.ok(air.landing(to.x,to.z,own.yaw,own.y+.4),'a legal landing by road '+r.id)
    open+=+air.clearing(to.x,to.z);onRoad+=+(carriageway(w,to.x,to.z)>0)
    const yaw=Math.atan2(to.x-p.x,p.z-to.z)
    for(let i=0;i<60*30&&!craft.nearby(p);i++){p.yaw=yaw;p.tick(1/60,1,0,false,true,false)}
    if(craft.nearby(p)){walked++;assert.ok(craft.board(craft.nearby(p),p));assert.equal(craft.called,undefined)}
  }
  far.sort((a,b)=>a-b)
  console.log(`placed ${placed} of ${all}, walked straight to ${walked}, ${open} in the open, ${onRoad} on a road, median ${far[far.length>>1].toFixed(0)} m, slowest ${slowest.toFixed(0)} ms`)
  assert.ok(placed/all>.9,placed+' of '+all)
  assert.ok(onRoad/placed<.15,onRoad+' on a road')
  assert.ok(walked/placed>.8,walked+' of '+placed)
})
test('a helicopter in use or beside another player is left alone',()=>{
  const {craft,p}=standing([80,-472]),list=helis(craft)
  const nearest=[...list].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
  const [first,second]=nearest
  craft.peers=[peer(first.index,first.x,first.z)]
  // Somebody has just got out of the second one.
  const to=craft.call(p,[{x:second.x+4,z:second.z}])
  assert.ok(typeof to==='object')
  assert.equal(craft.called!.index,nearest[2].index)
  craft.peers=list.map(m=>peer(m.index,m.x,m.z))
  assert.equal(craft.call(p),'taken')
})
test('a called helicopter keeps clear of another player',()=>{
  const {craft,p}=standing([80,-472])
  const first=craft.call(p)
  assert.ok(typeof first==='object')
  const again=standing([80,-472])
  const to=again.craft.call(again.p,[{x:first.x,z:first.z}])
  assert.ok(typeof to==='object'&&Math.hypot(to.x-first.x,to.z-first.z)>=8)
})
test('others learn of the new place from one landed pose',()=>{
  const {craft,p}=standing([80,-472])
  craft.call(p)
  const own=craft.called!,friend=createCraft(w)
  assert.deepEqual([own.hull.kind,own.hull.landed,own.hull.power],['heli',true,0])
  friend.peers=[{...peer(own.index,own.x,own.z),y:own.y,yaw:own.yaw}]
  friend.peers=[]
  friend.park({kind:'heli',index:own.index,x:own.x,y:own.y,z:own.z,yaw:own.yaw})
  const there=helis(friend).find(m=>m.index===own.index)!
  assert.deepEqual([there.x,there.z],[own.x,own.z])
  craft.announced()
  assert.equal(craft.called,undefined)
})
