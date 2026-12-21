import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,nearest} from '../src/geography.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

function segHit(a:Point,b:Point,c:Point,d:Point){
  const rx=b[0]-a[0],rz=b[1]-a[1],sx=d[0]-c[0],sz=d[1]-c[1]
  const den=rx*sz-rz*sx
  if(Math.abs(den)<1e-9)return
  const qx=c[0]-a[0],qz=c[1]-a[1]
  const t=(qx*sz-qz*sx)/den,u=(qx*rz-qz*rx)/den
  if(t>=0&&t<=1&&u>=0&&u<=1)return {x:a[0]+t*rx,z:a[1]+t*rz,t}
}

test('systemic class check: every rail bridge over a drivable road or track clears vehicles and trolley wires',()=>{
  const railBridges=w.city.roads.filter(r=>r.bridge&&r.type==='rail')
  const lower=w.city.roads.filter(r=>!r.bridge&&(isDrive(r)||r.type==='track'))
  let checked=0
  const low:string[]=[]
  for(const br of railBridges){
    const total=br.p.reduce((s,p,i)=>i?s+distance(p,br.p[i-1]):0,0)
    let sum=0
    for(let i=1;i<br.p.length;i++){
      const a=br.p[i-1],b=br.p[i],len=distance(a,b)
      const edge={a,b,r:br,start:sum,len,total}
      for(const dr of lower){
        for(let j=1;j<dr.p.length;j++){
          const h=segHit(a,b,dr.p[j-1],dr.p[j])
          if(!h)continue
          checked++
          const deckTop=Math.max(w.height(h.x,h.z),w.deck(edge,h.t)+.14)
          // Underside of the bridge slab sits 0.79 m below deckTop.
          const clear=deckTop-.79-w.ground(h.x,h.z)
          const minClear=dr.trolley?6.2:isDrive(dr)?4.5:3.8
          if(clear<minClear){
            low.push(`rail ${br.id} over ${dr.type} ${dr.id} (${dr.name??''}): ${clear.toFixed(2)} m < ${minClear} m`)
          }
        }
      }
      sum+=len
    }
  }
  assert.ok(checked>=40,'expected at least 40 rail-over-road/track crossings, got '+checked)
  assert.deepEqual(low,[])
})

test('Khortytsia tab-03 paired rail bridges clear road 87174607 cleanly with matched deck elevations',()=>{
  const byId=new Map(w.city.roads.map(r=>[r.id,r]))
  const left=byId.get(28655479)!,right=byId.get(782623316)!,road=byId.get(87174607)!
  const [l0,l1]=w.bridges.get(left)!, [r0,r1]=w.bridges.get(right)!
  const mid=road.p[1]
  const ground=w.ground(mid[0],mid[1])
  assert.ok(Math.min(l0,l1)-.65-ground>=4.8,'28655479 must clear 87174607 by >= 4.8 m')
  assert.ok(Math.min(r0,r1)-.65-ground>=4.8,'782623316 must clear 87174607 by >= 4.8 m')
  assert.ok(Math.abs((l0+l1)/2-(r0+r1)/2)<.25,'paired Khortytsia spans must share deck elevation')
  // Driving along 87174607 under the rail overpass must stay on ground level (no bridge lift).
  for(const [x,z] of road.p){
    assert.ok(Math.abs(w.ground(x,z,undefined,true)-w.height(x,z))<.2,'road 87174607 stays at terrain level')
  }
})

test('rail bridge approaches connect smoothly to lifted abutments without lifting level crossings',()=>{
  const byId=new Map(w.city.roads.map(r=>[r.id,r]))
  for(const [bridgeId,approachId] of [[28655479,28655478],[782623316,782612209],[162780828,34228953]] as const){
    const br=byId.get(bridgeId)!,ap=byId.get(approachId)!
    const [b0,b1]=w.bridges.get(br)!
    const end0=distance(br.p[0],ap.p[0])<1||distance(br.p[0],ap.p[ap.p.length-1])<1
    const joint=end0?br.p[0]:br.p[br.p.length-1]
    const targetY=(end0?b0:b1)+.14
    const atStart=distance(ap.p[0],joint)<1
    const total=ap.p.reduce((s,p,i)=>i?s+distance(p,ap.p[i-1]):0,0)
    const edge=atStart
      ?{a:ap.p[0],b:ap.p[1],r:ap,start:0,len:distance(ap.p[0],ap.p[1]),total}
      :{a:ap.p[ap.p.length-2],b:ap.p[ap.p.length-1],r:ap,start:total-distance(ap.p[ap.p.length-2],ap.p[ap.p.length-1]),len:distance(ap.p[ap.p.length-2],ap.p[ap.p.length-1]),total}
    const ay=w.railHeight(edge,atStart?0:1)
    assert.ok(Math.abs(ay-targetY)<.2,`approach ${approachId} meets bridge ${bridgeId} (${ay.toFixed(2)} vs ${targetY.toFixed(2)})`)
    // Midpoint of a long (>180 m) approach settles back to terrain between abutments.
    if(total>180){
      let acc=0
      for(let i=1;i<ap.p.length;i++){
        const a=ap.p[i-1],b=ap.p[i],len=distance(a,b)
        if(acc+len>=total/2){
          const f=(total/2-acc)/len
          const midPt:[number,number]=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
          const midY=w.railHeight({a,b,r:ap,start:acc,len,total},f)
          assert.ok(Math.abs(midY-w.height(...midPt))<.05,`approach ${approachId} settles back to terrain at midpoint`)
          break
        }
        acc+=len
      }
    }
  }
  // Ensure no drivable road surface directly under a lifted bridge is obstructed by bridge geometry.
  const road=byId.get(87174607)!
  const mid=nearest(-2580.3,1049.6,road.p[1],road.p[2])
  assert.ok(!w.wall(mid[0],mid[1],1.2),'underpass roadway is free of walls')
})

test('Khortytsia retaining walls stop a car at street level but carry it on top',()=>{
  const x=-2580,z=1079,ground=w.height(x,z)
  const edge=w.near(x,z).edges.find(e=>e.r.id===782612209&&e.b===e.r.p.at(-1))!
  const p=nearest(x,z,edge.a,edge.b)
  const top=w.railHeight(edge,distance(edge.a,p)/edge.len)
  assert.ok(top>ground+5)
  assert.ok(w.wall(x,z,.93,undefined,true,ground),'#150 car hull entered concrete')
  assert.ok(!w.wall(...p,.93,undefined,true,top))
  assert.ok(Math.abs(w.ground(...p,top,true)-top)<.01)
})

test('rail spans carry motion at rail level in both directions',()=>{
  const checked=new Set<number>()
  for(const r of w.city.roads)if(r.type==='rail'&&r.bridge){
    for(const points of [r.p,[...r.p].reverse()]){
      let y:number|undefined
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],n=Math.ceil(distance(a,b)*4)
        const e=w.near(...a).edges.find(e=>e.r===r&&(e.a===a&&e.b===b||e.b===a&&e.a===b))!
        if(!e)continue
        for(let j=0;j<=n;j++){
          const t=j/n,x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1])
          const top=w.railHeight(e,e.a===a?t:1-t)
          y=w.ground(x,z,y??top,true)
          assert.ok(y>=top-.05,'lost deck on '+r.id+' at '+x+','+z+' '+y+' < '+top)
          checked.add(r.id)
        }
      }
    }
  }
  assert.equal(checked.size,w.city.roads.filter(r=>r.type==='rail'&&r.bridge).length)
})
