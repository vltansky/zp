import {withBrowser,openGame} from './harness.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [dir='dist/walk-grade',file]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
await withBrowser(async b=>{
 const {page:p,errors}=await openGame(b,{file,viewport:{width:900,height:600},console:true,frames:false}),views=[]
 const wait=n=>p.waitForFunction(n=>window.sim?.stats.frames>n+5&&!sim.district.queue.length&&!sim.glazing.busy,n)
 p.setDefaultTimeout(120000)
 await wait(0)
 for(const [location,x,z,u,v] of [['hill',449.38091549,-145.78246479,.77511008,.63182621],['cut',322.85166667,60.14583333,-.77397696,-.63321376]]){
   await wait(await p.evaluate(([x,z])=>{
     document.body.classList.add('clean')
     const {jump,city,sky,stats}=sim
     sky.hour=14;sky.set()

     jump({...city.places[0],p:[x,z],target:[x,z-1]},{x,z,yaw:0,pitch:0,fov:45,hour:14})
     return stats.frames
   },[x,z]))
   // Freeze one walker so each distance sees the same double support.
   await p.evaluate(([x,z,u,v])=>{
    const {foot,player}=sim
    foot.reset(player)
    const w=foot.people.find(a=>!a.waiting&&!a.ride&&!a.edge.crossing)
    if(!w)throw Error('no walker')
    foot.frame=()=>{};player.tick=()=>{}
    foot.people=[w]
    // A scripted outfit selects Sam's separate shoes and 18 m LOD boundary.
    // Scanned pedestrians have a single body mesh and switch at 9 m.
    w.garb=0

    Object.assign(w,{x,z,y:player.world.ground(x,z),heading:Math.atan2(u,v),pivot:undefined,starting:false,phase:.01,scale:1,blend:1})
   },[x,z,u,v])
   for(const [name,d,yaw] of [['side',3.2,1.5],['back',3.6,-1.1],['near',17.9,1.5],['far',18.1,1.5]]){
     await wait(await p.evaluate(([d,yaw])=>{
       const {player,foot,cam,stats}=sim,w=foot.people[0],dx=Math.sin(w.heading+yaw)*d,dz=Math.cos(w.heading+yaw)*d
       Object.assign(player,{x:w.x+dx,z:w.z+dz,y:w.y-.87,vertical:0,yaw:Math.atan2(-dx,dz),pitch:Math.atan2(-.22,d)})
       cam.fov=2*Math.atan(1.07/d)*180/Math.PI;cam.updateProjectionMatrix()
       return stats.frames
     },[d,yaw]))
     const view=await p.evaluate(()=>{
       const shoes=sim.passers.group.children.filter(c=>c.visible&&c.count&&c.material.name.endsWith('shoes01'))
       if(shoes.length!==1||shoes[0].count!==1)throw Error('Expected one walker with a separate shoe mesh')
       const [shoe]=shoes
       const attribute=shoe.geometry.getAttribute('walkSlope')
       return {indices:shoe.geometry.index.count,slope:[attribute.getX(0),attribute.getY(0)]}
     })
     assert.ok(Math.abs(view.slope[1])>.05,location+' '+name)
     views.push({location,name,...view})
     await p.screenshot({path:dir+'/'+location+'-'+name+'.png'})
   }
   const [near,far]=views.slice(-2)
   assert.notEqual(near.indices,far.indices)
   assert.deepEqual(near.slope,far.slope)
 }
 await writeFile(dir+'/views.json',JSON.stringify(views))
 assert.deepEqual(errors,[])
})
