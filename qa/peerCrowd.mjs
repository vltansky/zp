// What other players nearby cost: draws, triangles and graphics memory with 0 to
// 30 of them on the street ahead. On a phone only the nearest few are cloned, so
// a crowd must stay near the price of four. Everybody is still drawn, and
// leaving or changing cars gives everything back.
//   node qa/peerCrowd.mjs [out-dir] [--desktop]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openGame,settle,withBrowser} from './harness.mjs'
import {devServer} from './servers.mjs'
import {gpuMemory} from './gpuMemory.mjs'

const desktop=process.argv.includes('--desktop'),dir=process.argv.slice(2).find(a=>!a.startsWith('--'))??'dist/peer-crowd'
await mkdir(dir,{recursive:true})
// A relay inside the page: this check needs peers, not a network.
function fakeRelay(){
  const Native=window.WebSocket
  window.WebSocket=class extends EventTarget{
    static OPEN=1;static CONNECTING=0;static CLOSED=3
    readyState=1;bufferedAmount=0
    constructor(url,...rest){
      if(!String(url).includes(':8787'))return new Native(url,...rest)
      super()
      window.__relay=this
      setTimeout(()=>this.say({type:'welcome',name:'Гість 1',roomId:'r',roster:[{name:'Гість 1'}],chat:true,stream:true,host:true}),0)
    }
    say(e){this.onmessage?.({data:JSON.stringify(e)})}
    send(raw){if(String(raw).includes('ping'))setTimeout(()=>this.onmessage?.({data:'pong'}),0)}
    close(){this.readyState=3}
  }
  const names=new Set();let seq=0
  // Peers stand ahead of the camera in rows, 10 to 150 m away.
  window.__crowd=(n,pose)=>{
    const p=sim.player,say=e=>window.__relay.say(e),yaw=window.__yaw??=p.yaw,at=window.__at??={x:p.x,y:p.y,z:p.z}
    for(const name of [...names])if(+name.split(' ')[1]-2>=n){names.delete(name);say({type:'leave',name,count:names.size+1})}
    const list=[]
    for(let i=0;i<n;i++){
      const name='Гість '+(i+2)
      if(!names.has(name)){names.add(name);say({type:'join',name,count:names.size+1})}
      const d=10+i*(n>1?140/29:0),side=((i*7)%5-2)*Math.min(3,d*.12)
      list.push({type:'pose',name,seq:++seq,sent:Math.round(performance.now()),jump:false,
        x:at.x+Math.sin(yaw)*d+Math.cos(yaw)*side,y:at.y,z:at.z-Math.cos(yaw)*d+Math.sin(yaw)*side,
        yaw:0,model:i%6-1,...(pose??{})})
    }
    say({type:'poses',list})
  }
}
const server=await devServer()
try{
  await withBrowser(async browser=>{
    const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1}
    const {page,errors}=await openGame(browser,{base:server.url,query:'qa&multiplayer=local&traffic=off'+(desktop?'':'&mobile=1'),
      ...(desktop?{viewport:{width:960,height:600}}:phone),init:[gpuMemory,fakeRelay],timeout:400_000})
    await settle(page,{timeout:400_000})
    await page.evaluate(()=>{
      const gl=sim.renderer.getContext(),c=window.__count={calls:0,tris:0}
      const wrap=(o,name,f)=>{const d=o[name];o[name]=function(...a){f(...a);return d.apply(this,a)}}
      const add=(m,n,k=1)=>{c.calls++;if(m===4)c.tris+=n*k/3}
      wrap(gl,'drawElements',(m,n)=>add(m,n));wrap(gl,'drawArrays',(m,_,n)=>add(m,n))
      wrap(gl,'drawElementsInstanced',(m,n,_,__,k)=>add(m,n,k));wrap(gl,'drawArraysInstanced',(m,_,n,k)=>add(m,n,k))
    })
    await page.evaluate(()=>{
      let root=sim.car
      while(root.parent)root=root.parent
      window.__peers=()=>root.getObjectByName('Other players').children
    })
    const measure=async(n,pose)=>{
      await page.evaluate(([n,pose])=>__crowd(n,pose),[n,pose])
      await settle(page,{frames:12,timeout:400_000})
      return page.evaluate(async([n,pose,module])=>{
        const {standIns}=await import(module)
        __crowd(n,pose)
        const c=__count,f0=sim.stats.frames;c.calls=c.tris=0
        while(sim.stats.frames<f0+6)await new Promise(requestAnimationFrame)
        const f=sim.stats.frames-f0,sum=m=>[...m.values()].reduce((s,r)=>s+(typeof r==='number'?r:r.bytes??[...r.levels.values()].reduce((a,b)=>a+b,0)),0)
        const g=__gpu,i=sim.renderer.info,shared=standIns.cars.length+standIns.walkers.length
        const cloned=__peers().filter(o=>o.visible).length
        return {n,cloned,shared,calls:Math.round(c.calls/f),tris:Math.round(c.tris/f),geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs.length,
          texMB:+(sum(g.textures)/2**20).toFixed(1),vertMB:+(sum(g.vertices)/2**20).toFixed(1),heapMB:Math.round((performance.memory?.usedJSHeapSize??0)/2**20)}
      },[n,pose,'/zp/src/peerCrowd.ts'])
    }
    const out=[]
    for(const n of [0,1,4,14,30,0,14,0]){
      const row=await measure(n)
      out.push(row);console.log(JSON.stringify(row))
      if(n===30||n===14)await page.screenshot({path:dir+'/peers-'+n+'.png'})
    }
    // The same players change between walking and every car. The first round also
    // uploads shared shapes nobody has needed yet, so the second is the test.
    const rounds=[]
    for(let round=0;round<2;round++){
      for(let i=0;i<12;i++)await page.evaluate(async m=>{
        __crowd(14,{model:m,jump:true})
        const f=sim.stats.frames
        while(sim.stats.frames<f+4)await new Promise(requestAnimationFrame)
      },i%6-1)
      rounds.push(await measure(14),await measure(0))
      console.log('after changes',JSON.stringify(rounds.slice(-2)))
    }
    await writeFile(dir+'/peers.json',JSON.stringify({desktop,out,rounds},null,1))
    const [empty,,four,,thirty,gone]=out
    for(const r of [...out,...rounds])assert.equal(r.cloned+r.shared,r.n,`${r.n} players, ${r.cloned+r.shared} drawn`)
    assert.ok(Math.abs(gone.calls-empty.calls)<40,'draws return when players leave')
    for(const [a,b] of [[rounds[0],rounds[2]],[rounds[1],rounds[3]]])for(const key of ['geometries','textures','programs'])
      assert.ok(b[key]<=a[key]+3,`${key} grew from ${a[key]} to ${b[key]}`)
    if(desktop)assert.ok(out.every(r=>r.shared===0),'a desktop draws everybody in full')
    else{
      assert.ok(out.every(r=>r.cloned<=4),'a phone clones the nearest four')
      assert.ok(thirty.calls-four.calls<200,`${thirty.calls-four.calls} more draws for 26 more players`)
      assert.ok(thirty.tris-four.tris<700_000,`${thirty.tris-four.tris} more triangles for 26 more players`)
    }
    assert.deepEqual(errors,[])
  },{args:['--enable-precise-memory-info']})
}finally{await server.stop()}
