import test from 'node:test'
import assert from 'node:assert/strict'
import {doorAhead,type Doorway} from '../src/doorways.ts'
import {blocks,catSpot,counterAt,entry,extent,front,openShops,roomAt,roomClear,type RoomKind} from '../src/indoors/plan.ts'
import {knock,locked,ring,shopShut} from '../src/doorTalk.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const door=(kind:Doorway['kind'],more:Partial<Doorway>={}):Doorway=>({kind,x:100,y:5,z:50,nx:.6,nz:-.8,...more})
const outside=(d:Doorway,m:number)=>({x:d.x+d.nx*m,y:d.y,z:d.z+d.nz*m,yaw:Math.atan2(-d.nx,d.nz)})

test('a door answers only a walker who stands before it and looks at it',()=>{
  const d=door('stair'),p=outside(d,1.1)
  assert.equal(doorAhead([[d]],p),d)
  assert.equal(doorAhead([[d]],{...p,yaw:p.yaw+Math.PI/2}),undefined)
  assert.equal(doorAhead([[d]],outside(d,2.2)),undefined)
  assert.equal(doorAhead([[d]],{...p,y:8}),undefined)
  const near=door('door',{x:d.x+d.nx*.3,z:d.z+d.nz*.3})
  assert.equal(doorAhead([[d],[near]],p),near)
})

test('neighbours are the same for everyone, and somebody opens within a few rings',()=>{
  const d=door('stair')
  let opened=0
  for(let i=0;i<400;i++){
    const at={...d,x:i*31.7,z:i*-17.3}
    assert.deepEqual(ring(at,2,14,false),ring(at,2,14,false))
    const answers=[0,1,2,3,4].map(k=>ring(at,k,14,i%2>0))
    assert.equal(new Set(answers.map(a=>a.flat)).size,5)
    for(const a of answers)assert.ok(a.flat>0&&a.reply&&(!a.opens||a.hello))
    if(answers.some(a=>a.opens))opened++
    assert.ok(!ring(at,1,2,true).opens,'nobody opens at night')
    assert.ok(!ring(at,1,14,true,false).opens,'no invitation where no hall fits')
    assert.ok(knock(at,1,14,false).reply)
  }
  assert.ok(opened>370,String(opened))
})

test('a closed shop names its opening hour',()=>{
  const d=door('shop',{row:11})
  assert.ok(shopShut(d,9)&&!shopShut(d,12))
  assert.match(locked(d,9),/10:00$/)
  assert.doesNotMatch(locked(d,12),/:00/)
})

// Flood the floor from the doormat: everything the player is sent to must be
// reachable, in the narrowest and in the widest frontage.
const spans:readonly (readonly [number,number])[]=[[-.9,2.6],[-2,2],[-.816,29.7],[-9,9]]
test('nobody gets stuck in a room',()=>{
  for(const kind of ['hall','books','bake','pharmacy','market'] as RoomKind[])for(const span of kind==='hall'?[spans[0]]:spans){
    const size=extent(kind,door('shop',{span})),step=.1,seen=new Set<string>(),todo:[number,number][]=[[0,Math.round(entry/step)]]
    assert.ok(roomClear(kind,size,0,entry),kind+' doormat')
    // Straight on from the door, without steering around a corner of a shelf.
    for(let e=entry;e<3.4;e+=.05)assert.ok(roomClear(kind,size,0,e)&&roomClear(kind,size,-.08,e)&&roomClear(kind,size,.08,e),kind+span+' ahead '+e)
    while(todo.length){
      const [i,j]=todo.pop()!,k=i+'/'+j
      if(seen.has(k)||!roomClear(kind,size,i*step,j*step))continue
      seen.add(k);todo.push([i+1,j],[i-1,j],[i,j+1],[i,j-1])
    }
    const reach=(a:number,e:number,r:number)=>[...seen].some(k=>{const [i,j]=k.split('/').map(Number);return Math.hypot(i*step-a,j*step-e)<r})
    if(kind==='hall')assert.ok(reach(catSpot.a,catSpot.e,.8),'the cat')
    else assert.ok(reach((size.left+size.right)/2,counterAt(size),.6),kind+span+' counter')
    assert.ok(seen.size*step*step>1.5,kind+span+' floor')
    assert.ok(blocks(kind,size).every(([l,r,n,f])=>r>l&&f>n&&n>=front),kind+span)
  }
})

test('a room needs a deep enough house and stands above the ground inside',()=>{
  const d=door('stair'),inside=(depth:number)=>(x:number,z:number)=>{
    const e=-(x-d.x)*d.nx-(z-d.z)*d.nz
    return e>.2&&e<depth
  }
  assert.equal(roomAt(d,()=>5,inside(4)),undefined)
  assert.equal(roomAt(door('door'),()=>5,inside(12)),undefined)
  assert.equal(roomAt(d,(x,z)=>5-.05*((x-d.x)*d.nx+(z-d.z)*d.nz),inside(12))!.y>5.2,true)
  for(const s of openShops)assert.ok(roomAt({...d,kind:'shop',x:s.x,z:s.z,span:[-1,8]},()=>5,()=>true)?.title,s.title)
})

test('the player walks in, is held by the walls and comes out where they stood',()=>{
  const d=door('stair'),p=new Player({} as World),room=roomAt(d,()=>5,()=>true)!
  p.drive=false
  Object.assign(p,outside(d,1.1))
  const before=[p.x,p.y,p.z]
  assert.ok(p.enterRoom(room))
  assert.ok(p.inClub&&p.free(p.x,p.z)&&!p.enterRoom(room))
  assert.ok(!p.free(d.x,d.z),'the street door is shut')
  assert.ok(p.visitClub())
  assert.deepEqual([p.x,p.y,p.z],before)
  assert.ok(!p.inClub&&!p.room)
  assert.ok(Math.cos(p.yaw-Math.atan2(d.nx,-d.nz))>.999,'faces the street')
})
