import {inGlade} from '../src/oakGlade/plan.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {importSource} from './mount.mjs'
import {climbReach,type Climb} from '../src/fenceClimb.ts'
import type {MapDetail} from '../src/mapDetail.ts'
import type {Cell} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const {World,Player,buildLandmarkObstacles,barrierHeight,lots,fields,fences,sichStockade,campusFences,rails,theatre}=await importSource(`
  export {World} from './src/geography.ts'
  export {Player} from './src/motion.ts'
  export {buildLandmarkObstacles} from './src/landmark-collision.ts'
  export {barrierHeight} from './src/barrierStyle.ts'
  export {lots} from './src/lotFence.ts'
  export {fields,fences} from './src/footballPlan.ts'
  export {sichStockade} from './src/sichStockade.ts'
  export {rails,palisade as theatre} from './src/khortytsia/plans/horseTheatre.ts'
  export {fenceRuns as campusFences} from './src/gymnasiumPlan.ts'`)
const w=new World(city),p=new Player(w),landmark=buildLandmarkObstacles(w.city)
p.obstacle=(x:number,z:number,r:number,_moving:boolean,climb:Climb)=>landmark(x,z,r,p.y,climb)
const dt=1/60
type Try={from:Point;result:'over'|'held'|'no room'|'stuck'}

// Stand before the middle of a span, run at it and jump.
function attempt([a,b]:Point[],side:number,jump=true,off=.75):Try{
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/len*side,nz=(b[0]-a[0])/len*side
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,from:Point=[mx+nx*off,mz+nz*off]
  p.place({id:'t',name:'t',p:from,target:[mx,mz]} as never)
  const out:Try={from,result:'no room'}
  if(Math.hypot(p.x-from[0],p.z-from[1])>.01)return out
  for(let t=0;t<2.6;t+=dt){
    p.tick(dt,t<1.2||p.vault?1:0,0,false,jump&&t>.1&&t<.4,false)
    if((p.x-mx)*nx+(p.z-mz)*nz<-.2&&!p.vault&&p.vertical===0)break
  }
  out.result=(p.x-mx)*nx+(p.z-mz)*nz<-.2?'over':'held'
  if(p.vault||!p.free(p.x,p.z))out.result='stuck'
  return out
}
const details=new Set<MapDetail>()
for(const c of w.cells.values())for(const d of (c as Cell).solids)if(barrierHeight(d)&&Math.hypot(d.p[1][0]-d.p[0][0],d.p[1][1]-d.p[0][1])>1.2)details.add(d)
// Village fences round the oak that stand past its glade are only a view.
const [west]=w.city.bounds
const spans=[...details].filter(({p:[[a,b],[c,d]]})=>a>west||inGlade((a+c)/2,(b+d)/2,4))
const yard=[...w.cells.values()].flatMap(c=>lots(c as Cell).map((l:{solid:number[][]})=>l.solid[0])).filter(s=>Math.hypot(s[2]-s[0],s[3]-s[1])>1.5)
const classes:Record<string,Point[][]>={
  // Way 109161124 is the palisade of the Sich, checked below.
  mapped:spans.filter(d=>barrierHeight(d)!<=climbReach&&!d.id.includes('w109161124')).map(d=>d.p),
  yards:yard.filter((_,i)=>i%25===0).map(([x,z,u,v])=>[[x,z],[u,v]] as Point[]),
  gymnasium:campusFences(),
  arena:rails,
}
// A try fails only where there is nowhere to come down: a house, a parked
// car, water or a deep drop right behind the fence.
function noLanding({from:[x,z]}:Try,[a,b]:Point[]){
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,n=Math.hypot(mx-x,mz-z),near=w.ground(x,z)
  for(let d=.45;d<=1.3;d+=.1){
    const u=mx+(mx-x)/n*d,v=mz+(mz-z)/n*d
    // A shed or a wall against the fence blocks the way before any landing.
    if(!p.free(u,v,false,0,false,{top:0}))return true
    if(p.free(u,v,false,0)&&Math.abs(w.ground(u,v)-near)<.5)return false
  }
  return true
}
for(const [name,list] of Object.entries(classes))test('a jump gets over '+name+' fences and never ends inside one',()=>{
  const wrong:string[]=[]
  let over=0,tries=0
  for(const s of list)for(const side of [-1,1]){
    const r=attempt(s,side)
    if(r.result==='no room')continue
    tries++
    if(r.result==='over')over++
    if(r.result==='stuck'||r.result==='held'&&!noLanding(r,s))wrong.push(r.result+' '+r.from.map(v=>v.toFixed(1)))
  }
  assert.deepEqual(wrong,[])
  assert.ok(over>tries*.97,over+' of '+tries)
})

test('walking into a fence without a jump still stops',()=>{
  for(const list of Object.values(classes))for(const s of list.slice(0,60)){
    const r=attempt(s,1,false)
    assert.ok(r.result==='held'||r.result==='no room',String(r.from))
  }
})

test('the Sich and theatre palisades and the football cages stay out of reach',()=>{
  const cages=fields.flatMap((f:{x:number;z:number;angle:number})=>fences(f).map((s:Point[])=>s.map(([x,z])=>
    [f.x+x*Math.cos(f.angle)-z*Math.sin(f.angle),f.z+x*Math.sin(f.angle)+z*Math.cos(f.angle)] as Point)))
  const palisade=sichStockade(w.city).spans.filter(([a,b]:Point[])=>Math.hypot(b[0]-a[0],b[1]-a[1])>3)
  assert.ok(cages.length>10&&palisade.length>5)
  for(const s of [...cages,...palisade,...theatre.filter(([a,b]:Point[])=>Math.hypot(b[0]-a[0],b[1]-a[1])>3)])for(const side of [-1,1])assert.notEqual(attempt(s,side).result,'over',String(s))
})

test('the climb is smooth: no teleport, the feet pass near the top edge',()=>{
  const d=spans.find(d=>barrierHeight(d)===1.6&&attempt(d.p,1).result==='over')!
  const [a,b]=d.p,len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/len,(b[0]-a[0])/len]
  const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2],from:Point=[mid[0]+n[0]*.6,mid[1]+n[1]*.6]
  p.place({id:'t',name:'t',p:from,target:mid} as never)
  const y0=p.y
  let peak=0,seconds=0,x=p.x,y=p.y,z=p.z
  for(let t=0;t<2;t+=dt){
    p.tick(dt,p.vault||t<.4?1:0,0,false,t<.2,false)
    assert.ok(Math.hypot(p.x-x,p.z-z)<.08&&Math.abs(p.y-y)<.2,'jumped at '+t)
    if(p.vault)seconds+=dt
    peak=Math.max(peak,p.y-y0);x=p.x;y=p.y;z=p.z
  }
  assert.ok(peak>1.1&&peak<1.8,'peak '+peak)
  assert.ok(seconds>.4&&seconds<1.3,'took '+seconds)
  assert.equal(p.vertical,0)
})
