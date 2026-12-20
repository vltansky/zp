import {guardBlocked} from '../src/bridgeGuards.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,isDrive,type Edge} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {bridgeShoulder} from '../src/tramPlan.ts'
import {onPoliakSpan} from '../src/poliakSpan.ts'
import {damName,across,along} from '../src/damba.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const p=new Player(w)
const roads=w.city.roads.filter(r=>r.bridge&&isDrive(r))
const edges=new Set<Edge>()
for(const cell of w.cells.values())for(const e of cell.edges)if(e.r.bridge&&isDrive(e.r))edges.add(e)

test('ordinary rendered road rails stop walkers and car hulls on both sides',()=>{
  let sections=0,walk=0,drive=0
  for(const e of edges){
    const {a,b,r,len}=e
    if(w.damCrossings.has(r.id)||w.riverBridges.has(r.id)||onPoliakSpan(r)||r.name===damName||
      Math.abs(across(...a))<18&&along(...a)>219&&along(...a)<650)continue
    const n=Math.ceil(len/6),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    for(let j=0;j<n;j++)for(const sign of [-1,1]){
      const t=(j+.5)/n,x=a[0]+u*len*t,z=a[1]+v*len*t
      if(!bridgeShoulder(w,e,x,z,sign).guard)continue
      const off=(r.w*.5+1.59-.22)*sign,px=x-v*off,pz=z+u*off
      // Rails test the actor's own level: stand on the deck beside them.
      p.y=w.ground(x,z,undefined,true)
      if(p.free(px,pz,true,Math.atan2(u,-v)))drive++
      if(p.free(px,pz,false))walk++
      sections++
    }
  }
  assert.ok(sections>2100,'excluding the three dedicated dam decks')
  assert.deepEqual({walk,drive},{walk:0,drive:0})
})

test('the entire mapped road network over bridges stays open in both directions',()=>{
  assert.equal(new Set([...edges].map(e=>e.r)).size,roads.length)
  const blocked=new Set<number>()
  for(const {a,b,r,len} of edges){
    const n=Math.ceil(len),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    for(let j=0;j<=n;j++)for(const dir of [-1,1]){
      const x=a[0]+u*len*j/n,z=a[1]+v*len*j/n
      p.y=w.ground(x,z,undefined,true)
      if(!p.free(x,z,true,Math.atan2(dir*u,-dir*v))||!p.free(x,z,false))blocked.add(r.id)
    }
  }
  assert.deepEqual([...blocked],[])
})

test('rails leave both merging carriageways open near the cable-stayed bridge',()=>{
  for(const id of [97232881,889621706,263983536,306539904]){
    const road=roads.find(r=>r.id===id)!
    const [a,b]=id===97232881||id===889621706?road.p.slice(-2):road.p
    const yaw=Math.atan2(b[0]-a[0],a[1]-b[1])
    for(let i=0;i<=100;i++){
      const x=a[0]+(b[0]-a[0])*i/100,z=a[1]+(b[1]-a[1])*i/100
      p.y=w.ground(x,z,undefined,true)
      for(const side of [-1,1]){
        assert.ok(p.free(x+side*Math.cos(yaw),z+side*Math.sin(yaw),true,yaw),id+' at '+i)
      }
    }
  }
})

test('the dedicated dam decks own pavement collision, including the angled joint',()=>{
  for(const run of w.damCrossings.values()){
    for(let s=1;s<run.length-1;s+=.5)for(const side of [-1,1]){
      const [x,y,z]=run.pos(s,side*(run.profile.half-.57))
      assert.ok(!guardBlocked(w,w.near(x,z).guardEdges??[],x,z,.32,y),run.road.id+' at '+s)
    }
  }
  for(const [x,z] of [[-1998.890351875617,-2211.4177747859253],[-1998.702156648349,-2211.2694924657217]]){
    assert.ok(Math.abs(w.ground(x,z,undefined,true)-51.237468)<.003)
  }
})

test('merging bridge lanes have flush asphalt instead of raised kerbs across the fork',()=>{
  const merged=new Set<number>()
  for(const e of edges){
    const n=Math.ceil(e.len/6)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=e.a[0]+(e.b[0]-e.a[0])*t,z=e.a[1]+(e.b[1]-e.a[1])*t
      for(const side of [-1,1]){
        const shoulder=bridgeShoulder(w,e,x,z,side)
        if(shoulder.guard){
          assert.equal(shoulder.apron,undefined)
          continue
        }
        if(!shoulder.apron)continue
        assert.equal(shoulder.width,0,String(e.r.id))
        assert.equal(shoulder.apron,1.75)
        merged.add(e.r.id)
      }
    }
  }
  for(const id of [97232881,889621706,263983536,306539904])assert.ok(merged.has(id),String(id))
})
