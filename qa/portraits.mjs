import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'
const [dir='dist/portraits',file]=process.argv.slice(2),views=[]
const poses=JSON.parse(await readFile('qa/trafficViews.json','utf8'))
await mkdir(dir,{recursive:true})
await withBrowser(async browser=>{
  const {page:p,errors}=await openGame(browser,{file,viewport:{width:800,height:522},console:true,frames:6})
  const wait=n=>p.waitForFunction(n=>window.sim?.stats.frames>n+6&&!sim.district.queue.length&&!sim.glazing.busy,n)
  await wait(0)
  const shots=[['pravda'],['from-entrance'],['metalurhiv',4126457164,-486.11253,-832.19822],['stal',622289924,1204.66,446.62],['mac',13432089245,-397,-937]]
  for(const [id,stop,x,z] of shots){
    const pose=poses.find(c=>c.id===id)??{id,x,z,yaw:0,pitch:0,fov:53,hour:14}
    await wait(await p.evaluate(pose=>{
      document.body.classList.add('clean')
      const {player,sky,city,jump,stats,cam}=sim
      const {x,z,yaw}=pose
      sky.hour=pose.hour;sky.set()
      jump({...city.places[0],p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},pose)
      window.focusAt=(i,a,d,fov)=>{
          const w=models[i],dx=Math.sin(w.heading+a)*d,dz=Math.cos(w.heading+a)*d
          player.x=w.x+dx;player.z=w.z+dz;player.y=w.y+1.592*w.scale-1.66
          player.yaw=Math.atan2(-dx,dz);player.pitch=0
          cam.fov=fov;cam.updateProjectionMatrix();sim.renderer.shadowMap.needsUpdate=true
          return [stats.frames,w.seed,w.scale]
      }
      return stats.frames
    },pose))
    // Jump clears the old crowd. Wait for the next population pass before
    // moving only the lens so that every angle keeps the same identities.
    const n=await p.evaluate(stop=>{window.models=stop?sim.foot.people.filter(w=>w.stop===stop&&!w.seated):sim.foot.people;return models.length},stop)
    assert.ok(n>=2,id+' no pedestrians')
    // Only the articulated rig has separate eyelids. Give the blink
    // subject an outfit override and keep the rest of the crowd natural.
    if(id==='pravda')await p.evaluate(()=>{models[0].garb=3})
    // Camera tuples use person, azimuth relative to their gaze, range and FOV.
    const list=[[0,.13,1.43,25],[0,-1.1,1.45,27],[1,.38,1.62,26],[2,-.26,1.71,29],[0,.27,4.2,30]]
    if(id==='pravda')list.push([0,.13,1.43,25],[0,.13,1.43,25],[0,.13,1.43,25])
    if(id==='from-entrance')list.push([0,.27,5.5,15],[0,.27,6.5,15],[0,.27,18.5,10])
    for(const [k,params] of list.entries()){
        if(params[0]>=n)continue
        if(id==='pravda'&&k>=5) await p.evaluate(k=>{
            const seed=models[0].seed
            sim.foot.seconds=3.1+(seed%43)*.049-.42-((seed>>>12)%239)/100+[.042,.103,.168][k-5]
        },k)
        const [f,seed,scale]=await p.evaluate(args=>focusAt(...args),params)
        await wait(f)
        const {counts,near,closed,scans}=await p.evaluate(()=>{
            const {stats,passers}=sim
            const shown=passers.group.children.filter(m=>m.visible)
            const triangles=shown.reduce((a,m)=>a+(m.geometry.index?.count??m.geometry.attributes.position.count)*m.count/3,0)
            const heads=shown.filter(m=>m.material.name.endsWith('.body')).reduce((n,m)=>n+m.count,0)
            const hair=shown.filter(m=>m.material.name.endsWith('short01')||m.material.name.startsWith('Hair | ')).reduce((n,m)=>n+m.count,0)
            if(heads!==hair)throw Error('Expected one hairstyle per person')
            const scans=shown.filter(m=>m.material.name.startsWith('Real | ')).reduce((n,m)=>n+m.count,0)
            const skin=shown.find(m=>m.material.name.endsWith('.body')&&m.geometry.index.count>100000)
            return {scans,counts:[stats.draws,shown.length,triangles],near:skin?.count??0,closed:skin?.geometry.attributes.expression.getX(0)}
        })
        if(id==='pravda'&&[0,5,6,7].includes(k)){
            assert.ok(near>0)
            if(k===6)assert.ok(closed>.96)
            else if(k===0)assert.equal(closed,0)
            else assert.ok(closed>0&&closed<.95)
        }
        views.push({id,k,seed,scale,counts,near,closed,scans})
        await p.screenshot({path:dir+'/'+id+'-'+k+'.png'})
    }
  }
  await writeFile(dir+'/stats.json',JSON.stringify({views,errors}))
  assert.deepEqual(errors,[])
  assert.ok(views.some(v=>v.scans>0),'no scanned pedestrians shown')
  console.log(views.length,'portraits, no browser errors')
})
