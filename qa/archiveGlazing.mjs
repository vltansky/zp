import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await b.newPage({viewport:{width:980,height:680}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  for(const current of [false,true]){
    await page.goto(pathToFileURL(process.argv[2]??'dist/Zaporizhzhia.html').href+'?qa&reference'+(current?'&mcd=2019':'')+'#sobornyi-mac-drive')
    await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
    assert.ok(await page.evaluate(()=>Math.hypot(sim.player.x+443,sim.player.z+920)<.01),'drive terrace link did not place camera')
    const report=await page.evaluate(()=>{
      const {district,world,city,renderer}=sim
      const pts=city.buildings.find(b=>b.id===428980449).p
      const [[x,z],[a,b]]=pts
      const length=Math.hypot(x-a,z-b),u=(x-a)/length,v=(z-b)/length
      const base=pts.reduce((sum,p)=>sum+world.height(...p),0)/pts.length-.33
      const sections=new Set()
      let upper=0,lower=0
      for(const {group} of district.pages.values())group.children[1].traverse(mesh=>{
        if(!mesh.geometry?.getAttribute('aperture'))return
        const p=mesh.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++){
          const dx=p.getX(i)-a,dz=p.getZ(i)-b
          const t=dx*u+dz*v,depth=dz*u-dx*v,h=p.getY(i)-base
          if(t<.1||t>length+.01||depth<.1||depth>.44)continue
          if(h>4.1&&h<8.5){
            upper++
            sections.add(mesh.geometry.getAttribute('uv').getX(i))
          }
          if(h>.5&&h<3.4)lower++
        }
      })
      return {upper,lower,seams:sections.size,lost:renderer.getContext().isContextLost()}
    })
    console.log(current?'2019':'archive',report)
    assert.ok(!report.lost)
    if(current)assert.equal(report.upper,0,'archive windows leaked into the renovated facade')
    else{
      assert.ok(report.upper>=24&&report.lower>=20,'missing glazing above or beside collection windows')
      assert.equal(report.seams,7,'six panes must span one display instead of repeating the room six times')
    }
  }
  assert.deepEqual(errors,[])
}finally{await b.close()}
