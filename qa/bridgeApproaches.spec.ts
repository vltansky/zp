import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,isDrive} from '../src/geography.ts'
import {bridgeShoulder} from '../src/tramPlan.ts'
import {modernBridgeIds,preobWestStubs} from '../src/bridgePlan.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

test('cable-stayed bridge and all four approach viaducts share elevated joints above water and terrain',()=>{
  const byId=new Map(w.city.roads.map(r=>[r.id,r]))
  const main=byId.get(890160610)!
  const [westY,eastY]=w.bridges.get(main)!
  const water=w.city.river!.levels[0]
  assert.ok(westY>water+25&&eastY>water+25,'deck must clear Dnipro shipping channel')
  for(const id of [97232881,889621706]){
    assert.equal(w.bridges.get(byId.get(id)!)![1],westY,'west viaduct joint '+id)
  }
  for(const id of [263983536,306539904]){
    assert.equal(w.bridges.get(byId.get(id)!)![0],eastY,'east viaduct joint '+id)
  }
  for(const id of [890160610,97232881,889621706,263983536,306539904]){
    const r=byId.get(id)!
    const [h0,h1]=w.bridges.get(r)!
    let total=0
    for(let i=1;i<r.p.length;i++)total+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1])
    assert.ok(Math.abs(h1-h0)/total<.035,'grade too steep on '+id)
    let s=0
    for(let i=0;i<r.p.length;i++){
      if(i)s+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1])
      const deck=h0+(h1-h0)*(s/total)+.15
      const terr=w.originalHeight(...r.p[i])
      assert.ok(deck>=terr-.05,`viaduct ${id} dips underground at ${s.toFixed(0)} m (${deck.toFixed(2)} vs ${terr.toFixed(2)})`)
    }
  }
})

test('Preobrazhensky I west fork stubs suppress elevated rails and transition smoothly',()=>{
  for(const id of preobWestStubs){
    const road=w.city.roads.find(r=>r.id===id)!
    assert.ok(road,'missing stub '+id)
    const [a,b]=road.p
    const edge={a,b,r:road,start:0,len:Math.hypot(b[0]-a[0],b[1]-a[1]),total:Math.hypot(b[0]-a[0],b[1]-a[1])}
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
    assert.equal(bridgeShoulder(w,edge,mx,mz,-1).guard,false,'left rail on '+id)
    assert.equal(bridgeShoulder(w,edge,mx,mz,1).guard,false,'right rail on '+id)
    let prev:number|undefined
    for(let k=0;k<=20;k++){
      const x=a[0]+(b[0]-a[0])*k/20,z=a[1]+(b[1]-a[1])*k/20
      const y=w.ground(x,z,undefined,true)
      if(prev!==undefined)assert.ok(Math.abs(y-prev)<.08,`step on stub ${id}: ${Math.abs(y-prev)}`)
      prev=y
    }
  }
})

test('all six historic river bridge approaches transition smoothly without a sharp landing kink',()=>{
  const runs=[...new Set(w.riverBridges.values())]
  assert.equal(runs.length,3)
  for(const c of runs){
    for(const [baseS,dir] of [[0,1],[c.length,-1]] as const){
      let prev:number|undefined,prevDy:number|undefined
      for(let d=-46;d<=6;d+=.5){
        const [x,,z]=c.pos(baseS+dir*d,0)
        const y=w.ground(x,z,undefined,true)
        if(prev!==undefined){
          const dy=y-prev
          assert.ok(Math.abs(dy)<.14,`${c.road.id} steep step at ${d}: ${dy.toFixed(3)}`)
          if(prevDy!==undefined)assert.ok(Math.abs(dy-prevDy)<.045,`${c.road.id} landing kink at ${d}: ${(dy-prevDy).toFixed(3)}`)
          prevDy=dy
        }
        prev=y
      }
    }
  }
})

test('systemic class check: every drivable non-dam river bridge stays above water and modern spans are indexed',()=>{
  const water=w.city.river!.levels[0]
  const drivable=w.city.roads.filter(r=>r.bridge&&isDrive(r)&&!w.damCrossings.has(r.id))
  assert.ok(drivable.length>=50)
  for(const id of modernBridgeIds){
    const r=drivable.find(x=>x.id===id)
    assert.ok(r,'modern bridge missing: '+id)
    const [h0,h1]=w.bridges.get(r)!
    assert.ok(Math.min(h0,h1)>water+15,'modern bridge too low: '+id)
  }
  for(const r of drivable){
    const [h0,h1]=w.bridges.get(r)!
    for(let i=1;i<r.p.length;i++){
      const mx=(r.p[i-1][0]+r.p[i][0])/2,mz=(r.p[i-1][1]+r.p[i][1])/2
      if(w.near(mx,mz).water.some(hit=>hit(mx,mz))){
        const deck=(h0+h1)/2+.15
        assert.ok(deck>water+.5,`bridge ${r.id} (${r.name}) sits in water (${deck.toFixed(2)})`)
      }
    }
  }
})
