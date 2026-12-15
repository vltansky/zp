import {World} from '../src/geography.ts'
import {gateWalk,doorWalks,insideWalk} from '../src/paths.ts'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const errors=[]
await mkdir(new URL('../dist/validation/',import.meta.url),{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1024,height:600}})
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))})
await p.goto(game.href+'?qa')
await p.waitForFunction(()=>window.sim?.stats.frames>3&&sim.district.queue.length===0)
const model=new World(JSON.parse(await readFile(new URL('../data/city.json',import.meta.url),'utf8')))
const result=await p.evaluate(({walk,spurs,inside})=>{
 const {player,world,sky,district,ui}=sim
 ui.paused=true
 district.update(-5.5,-109,0,sky.quality)
 district.load(Infinity)
 // Clip the measured path at the two road axes. Preserve the full
 // pavement on the far side of the school lane in the game itself.
 const crossing=(i,way)=>{
   const [x,z]=walk[i],dx=walk[i+1][0]-x,dz=walk[i+1][1]-z
   const road=world.city.roads.find(r=>r.id===way)
   for(let k=1;k<road.p.length;k++){
     const [u,v]=road.p[k-1],du=road.p[k][0]-u,dv=road.p[k][1]-v
     const den=dx*dv-dz*du
     if(Math.abs(den)<.0001)continue
     const t=((u-x)*dv-(v-z)*du)/den,s=((u-x)*dz-(v-z)*dx)/den
     if(t>=0&&t<=1&&s>=0&&s<=1)return [x+t*dx,z+t*dz]
   }
   throw Error('No crossing for '+way)
 }
 const points=[crossing(1,1451573413),...walk.slice(2,-1),crossing(walk.length-2,528866314)]
 const route=points.map(q=>[q,world.street(...q,false,true).edge.r.id])
 const reports=[]
 for(const off of [0,-.5,.5,-.9,.9,-1.14,1.14]){
  let length=0,checks=0,contacts=[]
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[xx,zz]=points[i],dx=xx-x,dz=zz-z,len=Math.hypot(dx,dz),n=Math.ceil(len/.1)
   length+=len
   if(len===0)continue
   for(let j=0;j<=n;j++){
    let a=x+j/n*dx+off*dz/len,b=z+j/n*dz-off*dx/len
    if(!player.free(a,b,false))contacts.push([i,a,b])
    checks++
   }
  }
  reports.push({off,length,checks,contacts:contacts.length,first:contacts[0],last:contacts.at(-1)})
 }
 const replay=points=>{
  const [x,z]=points[0]
  Object.assign(player,{x,z,y:world.ground(x,z),speed:0,side:0,drive:false})
  let steps=0
  for(const [a,b] of points.slice(1)){
    while(Math.hypot(a-player.x,b-player.z)>.05&&steps++<4000){
     player.yaw=Math.atan2(a-player.x,player.z-b)
     player.tick(1/60,1,0,false,false,false)
    }
  }
  return {steps,finished:steps<4000,position:[player.x,player.z]}
 }
 // The pedestrian hull must enter the opening and stop at either shoulder.
 const pillars=[-1,1].map(s=>player.free(-5.5+s*2.85*.624,-109-s*2.85*.781,false))
 const clear=player.free(-5.5,-109,false)
 const doors=spurs.map(([base,turn,lane])=>{
   const end=base.map((n,i)=>n+(turn[i]-n)*.22)
   const walk=replay([lane,turn,end])
   const step=player.y-world.height(player.x,player.z)
   const blocked=!player.free(...base,false)
   return {walk,step,blocked,return:replay([end,turn,lane])}
 })
 const inner=[replay(inside),replay(inside.slice().reverse())]
 return {inner,doors,pillars,clear,route,reports,replay:replay(points),reverse:replay([...points].reverse())}
},{walk:gateWalk,inside:insideWalk,spurs:doorWalks(model)})
await writeFile(new URL('../dist/validation/gate.json',import.meta.url),JSON.stringify({sha256,errors,...result},null,2)+'\n')
console.log(JSON.stringify([result.inner,result.doors]))
assert.deepEqual(errors,[])
assert.equal(result.doors.length,3)
for(const d of result.doors)assert.ok(d.walk.finished&&d.blocked&&Math.abs(d.step)<.05&&d.return.finished)
for(const walk of result.inner)assert.ok(walk.finished)
assert.deepEqual(result.pillars,[false,false])
assert.ok(result.clear&&result.replay.finished&&result.reverse.finished)
// A service road may cross a through path in the middle. A replay that
// walks to an old endpoint first would turn round and double-count the lane.
for(let i=1;i<result.route.length-1;i++){
 const [[a,b],[x,z],[u,v]]=result.route.slice(i-1,i+2).map(item=>item[0])
 assert.ok((x-a)*(u-x)+(z-b)*(v-z)>=0,'Unexpected reversal at '+i)
}
assert.equal(result.route[0][1],1451573413)
assert.equal(result.route.at(-1)[1],528866314)
for(const row of result.reports.filter(r=>Math.abs(r.off)<=.5))assert.equal(row.contacts,0)
console.log(result.reports[0],result.replay,result.reverse)
}finally{await browser.close()}
