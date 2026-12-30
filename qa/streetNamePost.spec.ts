import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWith} from './surveyWith.ts'
import {isDrive,isRail,distance,nearest} from '../src/geography.ts'
import {inCrossing} from '../src/crossings.ts'
import {crossingCut} from '../src/pavement.ts'
import {railCrossingCut} from '../src/railCrossings.ts'
import {kerbRun} from '../src/kerbRun.ts'
import {streetNamePost,streetNameCorner,streetNameSite,streetLimits} from '../src/streetPlan.ts'
import {footPaths} from '../src/footPaths.ts'
import type {Point} from '../src/types.ts'

function* streetStarts(){
  const {world:w}=surveyWith('details','signals','trees')
  // Derive starts from the roads, including surveyed width corrections.
  for(const r of w.city.roads){
    if(!r.name||r.bridge||!isDrive(r)||r.w<5.5)continue
    const [a,b]=r.p,len=distance(a,b)
    if(len<.01)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,d=Math.min(7,len)
    const p:Point=[a[0]+dx*d-dz*(r.w/2+1.15),a[1]+dz*d+dx*(r.w/2+1.15)]
    const c=w.near(...p),e=c.edges.find(k=>k.r===r&&!k.start)
    if(!e||e.total<=55)continue
    yield {w,c,e,r,p,dx,dz,d,a,b}
  }
}

test('street names move clear of walking lines without changing station, side or owner',()=>{
  let narrow=0,wide=0,mapped=0
  const changed=new Set<number>()
  for(const {w,c,e,r,p,dx,dz,d,a} of streetStarts()){
    const {onWalk,onPlatform}=streetLimits(c,w)
    const reserved=(x:number,z:number)=>onWalk(x,z)||onPlatform(x,z)
    const q=streetNamePost(w,c,e,p,[],reserved)
    if(q===p)continue
    changed.add(r.id)
    assert.equal(c,w.near(...q))
    assert.ok(Math.abs((q[0]-a[0])*dx+(q[1]-a[1])*dz-d)<.001)
    assert.ok((q[1]-a[1])*dx-(q[0]-a[0])*dz>=r.w/2+.64&&distance(p,q)<.801)
    const paths=footPaths(w,q,2)
    const path=paths.find(o=>distance(p,nearest(...p,o.a,o.b))<.32+.075)!
    assert.ok(path,r.id+' no existing conflict')
    if(!path.source)mapped++
    else if(path.r.w>2)wide++
    else narrow++
    const gap=distance(q,nearest(...q,path.a,path.b))
    assert.ok(gap+.075<path.r.w/2&&gap+path.r.w/2-.075>1.3,r.id+' left sidewalk')
    assert.ok(paths.every(o=>distance(q,nearest(...q,o.a,o.b))>.5),r.id+' new obstruction')
    assert.ok(!w.wall(...q,.65)&&!w.wet(...q)&&!reserved(...q))
    assert.ok(c.edges.every(o=>!isDrive(o.r)&&!isRail(o.r)||distance(q,nearest(...q,o.a,o.b))>o.r.w/2+.55))
    const run=kerbRun(e,1),curb=nearest(...q,run.a,run.b)
    assert.ok(distance(q,curb)>.53,r.id+' kerb')
    for(const [x,z] of [q,curb]){
      assert.ok(!c.crossings.some(k=>inCrossing(k,x,z,.84)))
      assert.ok(!crossingCut(c.edges,x,z)&&!railCrossingCut(c,r,x,z))
    }
    assert.equal(streetNamePost(w,c,e,p,[],()=>true),p)
    assert.equal(streetNamePost(w,c,e,p,[[...q,.12]],reserved),p)
  }
  assert.ok(changed.has(57035331),'mapped sidewalk 910103853')
  assert.ok(!changed.has(164681438),'perpendicular crossing')
  assert.ok(narrow>1300&&wide>50&&mapped>0,[narrow,wide,mapped].join())
})

test('street names beyond a mapped crossing follow its continuing kerb and clear both walks',()=>{
  const changed:number[]=[],blocked:number[]=[]
  for(const {w,c,e,r,p,dx:u,dz:v,b} of streetStarts()){
    // A start that falls inside another carriageway never gets a sign.
    if(c.edges.some(o=>isDrive(o.r)&&distance(p,nearest(...p,o.a,o.b))<o.r.w/2+.46))continue
    // Find original conflicts independently in the walking graph.
    if(c.crossings.some(k=>inCrossing(k,...p,.84))&&footPaths(w,p,2).some(o=>
      !o.source&&distance(p,nearest(...p,o.a,o.b))<.395&&
      Math.abs((o.b[0]-o.a[0])*u+(o.b[1]-o.a[1])*v)<.35*o.len))blocked.push(r.id)
    const site=streetNameCorner(w,c,e,p,[],()=>false)
    if(!site)continue
    changed.push(r.id)
    const {q,dx,dz}=site
    const next=c.edges.find(o=>o.r===r&&o.a===b)!
    assert.ok(dx*u+dz*v>.905&&distance(p,q)<3.6)
    assert.equal(w.near(...q),c)
    const {a:start,b:end}=kerbRun(next,1),curb=nearest(...q,start,end)
    assert.ok(Math.abs(distance(q,curb)-1.29)<.01)
    assert.ok(Math.abs(dx*(end[1]-start[1])-dz*(end[0]-start[0]))<.001)
    assert.ok(footPaths(w,q,2).every(o=>distance(q,nearest(...q,o.a,o.b))>(o.source ? .55 : 1.5)))
    assert.ok(!c.crossings.some(k=>inCrossing(k,...q,1.2)||inCrossing(k,...curb,1.2)))
    assert.ok(!crossingCut(c.edges,...curb)&&!railCrossingCut(c,r,...curb))
    for(const side of [-1,1]){
      const tip:Point=[q[0]+side*dx*1.025,q[1]+side*dz*1.025]
      assert.ok(!c.crossings.some(k=>inCrossing(k,...tip,.15)))
      assert.equal(streetNameCorner(w,c,e,p,[[...tip,.1]],()=>false),undefined)
    }
    assert.equal(streetNameCorner(w,c,e,p,[],()=>true),undefined)
  }
  assert.deepEqual(changed,blocked)
  assert.deepEqual(changed.sort((a,b)=>a-b),[82397524,82405080,82444818,164681438,186799373])
})

test('the full street-name plate and its post clear rail traffic, even without a free relocation site',()=>{
  const conflicts=new Set<number>(),moved=new Set<number>()
  for(const {w,c,e,r,p,dx,dz} of streetStarts()){
    const tracks=c.edges.filter(o=>isRail(o.r)&&!o.r.bridge)
    if(!tracks.length||c.edges.some(o=>isDrive(o.r)&&distance(p,nearest(...p,o.a,o.b))<o.r.w/2+.46))continue
    const {onWalk,onPlatform}=streetLimits(c,w)
    const avoid=(x:number,z:number)=>w.city.places.some(k=>distance([x,z],nearest(x,z,k.p,k.target))<2)
    if(onPlatform(...p)||avoid(...p))continue
    const reserved=(x:number,z:number)=>onWalk(x,z)||onPlatform(x,z)||avoid(x,z)
    // Sample the entire face independently of the planner's three probes.
    const clips=(q:Point,u:number,v:number)=>tracks.some(o=>{
      for(let k=-20;k<=20;k++){
        const tip:Point=[q[0]+u*1.025*k/20,q[1]+v*1.025*k/20]
        if(distance(tip,nearest(...tip,o.a,o.b))<o.r.w/2+.25)return true
      }
      return false
    })
    const conflict=clips(p,dx,dz)
    if(conflict)conflicts.add(r.id)
    const site=streetNameSite(w,c,e,p,[],reserved)
    if(site)assert.ok(!clips(site.q,site.dx,site.dz),r.id+' obstructs a track')
    if(!conflict)continue
    assert.equal(streetNameSite(w,c,e,p,[],()=>true),undefined,r.id+' unsafe fallback')
    if(!site)continue
    moved.add(r.id)
    const q=site.q
    assert.equal(w.near(...q),c)
    assert.ok(!w.wall(...q,.65)&&!w.wet(...q)&&!reserved(...q))
    assert.ok(footPaths(w,q,2).every(o=>distance(q,nearest(...q,o.a,o.b))>.5),r.id+' walking line')
    assert.ok(c.edges.filter(o=>isDrive(o.r)).every(o=>distance(q,nearest(...q,o.a,o.b))>o.r.w/2+.55))
    assert.ok(c.edges.some(o=>o.r===r&&Math.abs((o.b[0]-o.a[0])*site.dz-(o.b[1]-o.a[1])*site.dx)<.001&&
      Math.abs(distance(q,nearest(...q,o.a,o.b))-r.w/2-(r.w>7?2:1.4))<.01),r.id+' along the same kerb')
  }
  assert.ok(conflicts.size>=18,conflicts.size+' conflicting signs')
  assert.ok(moved.has(82378041),'Perspektyvna beyond the two tracks of tram 16')
  assert.ok(moved.has(82404147),'Respublikanska beyond the railway')
})
