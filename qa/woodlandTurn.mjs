import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const game=resolve(process.argv[2]??'dist/Zaporizhzhia.html')
const report=process.argv[3]??'dist/turns.json'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1120,height:680}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await page.goto(pathToFileURL(game).href+'?qa&reference#river-waterfront')
 await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
 const rows=[]
 for(const q of [0,1,2]){
  const state=await page.evaluate(async q=>{
   const {player,sky,renderer,city}=sim,rows=[]
   const horizon=sky.scene.getObjectByName('distant-shore')
   const mesh=horizon.getObjectByName('distant-woodland')
   const uniforms=mesh.material.uniforms
   sky.quality=q;sky.set();sim.resize()
   const frame=()=>new Promise(requestAnimationFrame)
   await frame();await frame()
   // Every populated 32 m square must retain its highest sample on either
   // side of the LOD switch. Exclude margins and partial angular cells.
   const bins=new Map()
   const key=(x,z)=>Math.floor(x/32)*65536+Math.floor(z/32)
   for(const [i,j,s] of city.trees.woodland){
    const bytes=atob(s)
    for(let n=0;n<bytes.length;n+=2){
     const v=bytes.charCodeAt(n)+256*bytes.charCodeAt(n+1)
     const x=i*128+4*(v&31)+2,z=j*128+4*((v>>5)&31)+2,h=(v>>10)&31
     const a=x-player.x,b=z-player.z,r=Math.hypot(a,b)
     if(r<uniforms.edge.value+140||r>3360)continue
     const id=key(x,z)
     if(!bins.has(id)||bins.get(id).h<h)bins.set(id,{h,yaw:Math.atan2(a,-b)})
    }
   }
   for(let i=0;i<=72;i++){
    player.yaw=-Math.PI+i*Math.PI/36
    await frame();await frame()
    const g=mesh.geometry,s=g.getAttribute('summit').array,shown=new Map()
    for(let k=0;k<g.instanceCount*4;k+=4){
     const id=key(s[k],s[k+1])
     shown.set(id,Math.max(s[k+2],shown.get(id)??0))
    }
    let needed=0,missing=0
    for(const [id,b] of bins){
     if(Math.cos(b.yaw-uniforms.bearing.value)<Math.cos(uniforms.arc.value-.16))continue
     needed++
     if(!shown.has(id)||shown.get(id)<b.h)missing++
    }
    rows.push({q,i,shown:g.instanceCount,needed,missing,on:horizon.visible,lost:renderer.getContext().isContextLost()})
   }
   return rows
  },q)
  rows.push(...state)
  console.log(q,state.length,Math.min(...state.map(v=>v.shown)),Math.max(...state.map(v=>v.shown)),state.reduce((a,b)=>a+b.missing,0))
 }
 writeFileSync(report,JSON.stringify({rows,errors},null,2))
 assert.deepEqual(errors,[])
 assert.ok(rows.every(v=>v.needed>0&&v.on&&!v.lost&&!v.missing))
}finally{
  // A failed coverage assertion must release the WebGL process too.
  await browser.close()
}
