import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import views from './shoreViews.json' with {type:'json'}

const dir=process.argv[2]??'dist/river-bridges'
await mkdir(dir,{recursive:true})
const url=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await b.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  async function capture(id,road){
    const f=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(f=>sim.stats.frames>f+6&&!sim.district.queue.length,f)
    const state=await page.evaluate(road=>{
      const {player:p,sky,renderer,stats}=sim
      const span=sky.scene.getObjectByName('span-'+road)
      return {x:p.x,z:p.z,y:p.y,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost(),
        visible:!!span?.visible,draws:stats.draws,triangles:stats.triangles}
    },road)
    assert.ok(!state.lost&&state.free&&state.visible,id+JSON.stringify(state))
    await page.screenshot({path:dir+'/'+id+'.png'})
    report.push({id,...state})
    return state
  }
  for(const [id,road] of [['arch',31099264],['preobrazhensky',57016216],['old-dnipro',29499474]]){
    const view=views.find(v=>v.id===id)
    url.hash='river-'+id
    url.search='qa&reference&trip='+id
    await page.goto(url.href)
    await page.waitForFunction(()=>window.sim?.stats.frames>4)
    await page.evaluate(()=>document.body.classList.add('clean'))
    const arrival=await capture(id,road)
    const shape=await page.evaluate(road=>{
      const run=sim.world.riverBridges.get(road)
      const {first,span,count}=run.profile
      const stations=[],towers=[],obstructions=[],shoulders=[]
      sim.sky.scene.getObjectByName('span-'+road).traverse(o=>{
        if(!o.isInstancedMesh)return
        const a=o.instanceMatrix.array
        for(let i=0;i<a.length;i+=16){
          const {s,t}=run.locate(a[i+12],a[i+14])
          const h=a[i+13]-run.top(s),dy=a[i+5],width=Math.hypot(a[i+8],a[i+10])
          if(run.steel){
            if(Math.abs(width-.58)<.001&&Math.abs(h+dy/2+1.12)<.01&&s>first&&s<first+span)
              stations.push(s-first)
          }else if(Math.abs(width-4.55)<.001&&Math.abs(h-dy/2-6.32)<.02){
            shoulders.push(h+dy/2)
          }else if(dy>2&&h+dy/2>9&&h-dy/2<10&&width>1){
            towers.push(s)
            if(Math.abs(t)-width/2<5.7)obstructions.push(s)
          }
        }
      })
      return {count,towers:towers.length,obstructions:obstructions.length,stations,shoulders}
    },road)
    if(id==='arch'){
      // Both ribs follow the curved OSM centreline. Projection at bends
      // can shift a station by half a metre between opposite sides.
      assert.equal(shape.stations.length,30)
      shape.stations.sort((a,b)=>a-b).forEach((s,i)=>{
        assert.ok(Math.abs(s-(1+Math.floor(i/2))*205/16)<.65,'steel post at '+s)
      })
    }else{
      assert.equal(shape.towers,4*(shape.count+1))
      assert.equal(shape.obstructions,0)
      assert.equal(shape.shoulders.length,2*(shape.count+1))
      // Leave room below the rail foot even where the OSM line bends.
      for(const top of shape.shoulders)assert.ok(top<7.52+.084-.139/2)
    }

    assert.ok(Math.hypot(view.x-arrival.x,view.z-arrival.z)<.01)
    if(id==='arch')for(const q of [0,2,1]){
      await page.evaluate(q=>{sim.sky.quality=q;sim.sky.set()},q)
      const at=await capture(id+'-'+q,road)
      assert.equal(at.y,arrival.y)
    }
    for(const mode of ['walk','drive']){
      // Use the actual player with the streamed neighborhood live. Replay
      // synchronously after jump clears traffic so braking never depends on RNG.
      const result=await page.evaluate(({road,mode})=>{
        const {world,player:p,jump,city}=sim,c=world.riverBridges.get(road)
        const driving=mode==='drive',start=driving?73:c.steel?211:139
        const offset=driving?1.48:c.steel?8.93:5.11
        const [x,,z]=c.pos(start,offset),[xx,,zz]=c.pos(start+3,offset)
        const view={yaw:Math.atan2(xx-x,z-zz),pitch:-.08,fov:62}
        jump({...city.places[0],p:[x,z],target:[xx,zz]},view)
        if(driving&&!p.toggle())throw Error('no car '+road)
        const startAt=c.locate(p.x,p.z)
        let maxStep=0,travel=0
        for(let i=0;i<1500&&travel<(driving?89:40);i++){
          const {s}=c.locate(p.x,p.z)
          const [a,,b]=c.pos(s+(driving?6:1.6),offset)
          p.yaw=Math.atan2(a-p.x,p.z-b)
          const old=p.y
          p.tick(.02,1,0,false,false,false)
          maxStep=Math.max(maxStep,Math.abs(old-p.y))
          travel=c.locate(p.x,p.z).s-startAt.s
        }
        const [a,,b]=c.pos(start+10,c.profile.half-.04)
        return {road,mode,travel,maxStep,guard:p.free(a,b,false),drive:p.drive}
      },{road,mode})
      console.log(result)
      assert.ok(result.travel>=(mode==='drive'?89:40)&&result.maxStep<.17&&!result.guard&&result.drive===(mode==='drive'))
      report.push(result)
      await capture(id+'-'+mode,road)
    }
  }
  assert.deepEqual(errors,[])
}finally{
  await writeFile(dir+'/report.json',JSON.stringify({report,errors},null,2))
  await b.close()
}
