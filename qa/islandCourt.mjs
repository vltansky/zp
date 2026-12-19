import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {courtLights,steps,yard} from '../src/islandCourt.ts'
import {readFileSync} from 'node:fs'

const poses=JSON.parse(readFileSync('qa/walkViews.json','utf8'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
  await mkdir('dist/walks',{recursive:true})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  for(const pose of poses.filter(p=>['island','five-porch','seven-porch'].includes(p.id))){
    const before=await page.evaluate(c=>{
      const {sky,city,jump,stats}=sim
      document.body.classList.add('clean')
      sky.quality=0;sky.hour=c.hour;sky.set()
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
      return stats.frames
    },pose)
    await page.waitForFunction(f=>sim.stats.frames>f+7&&!sim.district.queue.length,before)
    await page.screenshot({path:'dist/walks/'+pose.id+'.png'})
  }
  const routes=[-1,1].map(s=>[yard(0,28),yard(0,20),yard(s*6,14),yard(s*6,-14),yard(0,-20),yard(0,-28)])
  const result=await page.evaluate(({routes,courtLights,ids})=>{
    const {world,player,district,renderer}=sim
    const failed=[]
    let checks=0
    const check=(path,drive)=>{
      for(let i=1;i<path.length;i++){
        const [u,v]=path[i-1],[a,b]=path[i]
        const n=Math.ceil(Math.hypot(u-a,v-b)*4)
        for(let j=0;j<=n;j++){
          const x=u+(a-u)*j/n,z=v+(b-v)*j/n
          player.y=world.ground(x,z)
          checks++
          if(!player.free(x,z,drive,Math.atan2(a-u,v-b)))failed.push({x,z,drive})
        }
      }
    }
    for(const route of routes)check(route,true)
    const doors=[]
    for(const building of world.city.buildings.filter(b=>ids.includes(b.id))){
      const entries=building.entrances?.map(p=>({p,source:'mapped'}))??world.doors.get(building)??world.walkPlans.get(building)??[]
      for(const {p,source} of entries){
        const edge=building.p.findIndex(([x,z],i)=>{
          const [u,v]=building.p[(i+1)%building.p.length]
          const t=((p[0]-x)*(u-x)+(p[1]-z)*(v-z))/((u-x)**2+(v-z)**2)
          return t>=0&&t<=1&&Math.hypot(x+t*(u-x)-p[0],z+t*(v-z)-p[1])<.03
        })
        const [a,b]=building.p[edge],[c,d]=building.p[(edge+1)%building.p.length]
        const length=Math.hypot(c-a,d-b)
        const normal=[(b-d)/length,(c-a)/length]
        const point=(m,sign)=>[p[0]+m*normal[0]*sign,p[1]+m*normal[1]*sign]
        const sign=world.wall(...point(1,1),.3)?-1:1
        const from=point(.75,sign),to=point(4,sign)
        sim.jump({...sim.city.places[0],p:to,target:from})
        district.load(Infinity)
        check([from,to],false)
        doors.push({id:building.id,p,source})
      }
    }
    const posts=courtLights.filter(([x,z])=>district.obstacle(x,z,.1)).length
    return {checks,entries:doors,posts,failed,lost:renderer.getContext().isContextLost()}
  },{routes,courtLights,ids:[...steps.keys(),312042783,118587614,118587617]})
  console.log({...result,failed:result.failed.slice(0,3)})
  await writeFile('dist/walks/court.json',JSON.stringify({...result,errors},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual(result.failed.slice(0,3),[])
  for(const [id,points] of steps)
    assert.equal(result.entries.filter(e=>e.id===id).length,points.length)
  for(const [id,count] of [[312042783,4],[118587617,2]])
    assert.equal(result.entries.filter(e=>e.id===id).length,count)
  assert.equal(result.posts,courtLights.length)
  assert.equal(result.lost,false)
}finally{await browser.close()}
