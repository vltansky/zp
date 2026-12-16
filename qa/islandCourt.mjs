import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {courtLights,yard} from '../src/islandCourt.ts'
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
  const result=await page.evaluate(({routes,courtLights})=>{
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
    const doors=[...world.doors.values()].flat().filter(d=>d.source==='plan')
    for(const {p:[x,z]} of doors){
      const [cx,cz]=routes[0][1],s=x<cx?-1:1
      check([[x-.78*s,z-.626*s],[x-15*.78*s,z-15*.626*s]],false)
    }
    const posts=courtLights.filter(([x,z])=>district.obstacle(x,z,.1)).length
    return {checks,entries:doors.length,posts,failed,lost:renderer.getContext().isContextLost()}
  },{routes,courtLights})
  console.log({...result,failed:result.failed.slice(0,3)})
  await writeFile('dist/walks/court.json',JSON.stringify({...result,errors},null,2))
  assert.deepEqual(errors,[])
  assert.deepEqual(result.failed.slice(0,3),[])
  assert.equal(result.entries,3)
  assert.equal(result.posts,courtLights.length)
  assert.equal(result.lost,false)
}finally{await browser.close()}
