import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {driver,replay,runner,stage} from './peerJumps.mjs'
import {cityActors} from '../src/cityActors.ts'
import {comeRange,partTime} from '../src/heldPeers.ts'

const turns=[[3,1,0],[4.2,-1,0],[5.5,1,1],[7,1,0],[8,.6,-1],[10,1,0],[11.2,-1,0],[13,1,.6],[15,1,-.5]]
const road=[[4,1,0],[8,1,.08],[12,1,-.08],[16,1,0]]

// Before: after two seconds without a network a car leapt 24 to 49 m in one
// frame as a new body, and a runner 2.5 m. After one second a car ended up to
// 25 m behind its driver, now 12.
test('a stalled network never makes a player nearby leap',()=>{
  for(const way of ['up','down'])for(const [name,samples,car] of [['turns',driver(turns),true],['road',driver(road),true],['runner',runner(),false]] as const)
    for(const long of [.5,1,2]){
      const r=replay(samples,{car,[way]:[[5,long],[9,long]].slice(0,long>1?1:2)}),at=`${name} ${way} ${long} ${JSON.stringify(r)}`
      assert.ok(r.snaps===0&&r.rebuilt===0&&r.rush<40,at)
      if(long===1)assert.ok(r.worst<14,at)
      if(long===.5)assert.ok(r.worst<3&&r.rush<16,at)
    }
})

test('the relay passes the newest poses on after a stall',()=>{
  // It used to count them by the second: the backlog used up the next one, and
  // the player stood still for everybody else almost a second longer.
  const up=replay(driver(road),{up:[[5,1]]}),down=replay(driver(road),{down:[[5,1]]})
  assert.ok(up.error-down.error<.1,JSON.stringify({up,down}))
})

test('a real jump and a place nobody could reach are still shown at once',()=>{
  assert.equal(comeRange(.05,true)<27,true)
  assert.equal(comeRange(2,true),60)
  assert.equal(comeRange(1,false),36)
  stage(now=>{
    const {show,at,leaps}=city()
    show({x:0,z:-100,seq:1});show({x:0,z:-60,seq:2,jump:true})
    assert.deepEqual(at(),[[0,-60]])
    assert.deepEqual(leaps,[])
    now.ms+=50
    show({x:0,z:-10,seq:3})
    assert.deepEqual(at(),[[0,-10]])
    assert.deepEqual(leaps,[true])
  })
})

test('a player whose connection blinks stays in the picture and goes on from there',()=>{
  stage(now=>{
    const {actors,show,at}=city()
    show({x:0,z:-100,seq:1})
    actors.part('peer')
    now.ms+=900
    show()
    assert.equal(at().length,1)
    show({x:0,z:-90,seq:1})
    assert.equal(at().length,1)
    assert.ok(Math.abs(at()[0][1]+100)<2,'drives on, '+at())
    actors.part('peer')
    now.ms+=partTime+20
    show()
    assert.equal(at().length,0)
  })
})

function city(){
  const cam=new T.PerspectiveCamera(),body=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()),leaps:boolean[]=[]
  cam.position.set(0,100,-60)
  const actors=cityActors(new T.Scene(),cam,Array(12).fill(body),new T.Group(),[],()=>false)
  actors.onLeap(placed=>{leaps.push(placed)})
  return {actors,leaps,
    at:()=>actors.group.children.map(o=>[o.position.x,o.position.z]),
    show(p?:object){
      if(p)actors.receive('peer',{type:'pose',y:0,yaw:0,model:3,jump:false,go:[0,0,0,0],lag:30,...p} as Parameters<typeof actors.receive>[1])
      actors.frame(.016,performance.now(),30,new Map(),'me',new Map(),new T.Vector3(),2,false)
    }}
}
