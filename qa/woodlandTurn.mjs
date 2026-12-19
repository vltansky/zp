import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {withBrowser,openGame,settle} from './harness.mjs'
const report=process.argv[3]??'dist/turns.json'
// A failed coverage assertion must release the WebGL process too.
await withBrowser(async browser=>{
 const {page,errors}=await openGame(browser,{file:process.argv[2],hash:'river-waterfront',viewport:{width:1120,height:680},console:true,frames:5})
 await settle(page,{frames:0,glazing:false})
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
})
