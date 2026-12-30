import {installGroundMaskReader} from './groundMask.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'

const [file,output='dist/lawns.json']=process.argv.slice(2)
const list=async name=>JSON.parse(await readFile('qa/'+name+'.json','utf8'))
const poses=[...await list('lightViews'),...await list('rowViews'),...await list('walkViews')]
const report=[]
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{init:installGroundMaskReader,file,viewport:{width:900,height:580},frames:5,console:true})
  // Both upload paths must put the grass row above the paving row.
  const samples=await page.evaluate(async()=>{
    const canvas=document.createElement('canvas')
    canvas.width=1;canvas.height=2
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#f00';ctx.fillRect(0,0,1,1)
    ctx.fillStyle='#00f';ctx.fillRect(0,1,1,1)
    const bitmap=await createImageBitmap(canvas,{imageOrientation:'flipY',premultiplyAlpha:'none'})
    try{return [canvas,bitmap].map(image=>[...window.groundMaskPixels(image)])}
    finally{bitmap.close()}
  })
  for(const pixels of samples)assert.deepEqual(pixels,[255,0,0,255,0,0,255,255])
  // Revisit a courtyard after eviction to catch stale material caches,
  // quality-dependent seed changes and grass attached to the previous tile.
  const visits=['from-entrance','diagonal','hall-path','tree-court','second','slab-entry',
    'avenue-pair','lane-138150854','south','north','stadium','bulvar','damba','station','diagonal','from-entrance']
  for(const [step,id] of visits.entries()){
    const pose=poses.find(p=>p.id===id)
    assert.ok(pose,id)
    await page.evaluate(({p,q})=>{
      const {jump,sky,city,resize}=sim
      sky.quality=q;sky.set()
      jump({...city.places[0],p:[p.x,p.z],target:[p.x+Math.sin(p.yaw),p.z-Math.cos(p.yaw)]},p)
      resize()
    },{p:pose,q:step%3})
    await settle(page,{frames:4,glazing:false})
    const row=await page.evaluate(()=>{
      const {district,renderer,player,sky}=sim
      const grass=district.scene.getObjectByName('lawn')
      const m=grass.instanceMatrix.array,seen=new Set(),masks=new Map()
      let hard=0,missing=0,hash=17
      for(let k=0;k<grass.count;k++){
        const offset=k*16,x=m[offset+12],z=m[offset+14]
        seen.add(x+','+z)
        for(let t=0;t<16;t++)hash=Math.imul(hash,31)+Math.round(m[offset+t]*1e4)|0
        const i=Math.floor(x/128),j=Math.floor(z/128),key=i*65536+j
        const ground=district.pages.get(key)?.ground
        if(!ground){missing++;continue}
        const image=ground.material.map.image
        if(!masks.has(key))masks.set(key,window.groundMaskPixels(image))
        const rate=image.width/130
        const index=4*(Math.floor((z-128*j+1)*rate)*image.width+Math.floor((x-128*i+1)*rate))
        const pixels=masks.get(key)
        if(pixels[index+1]>42||pixels[index+2]>42||pixels[index]<80)hard++
      }
      return {quality:sky.quality,hash,roots:grass.count,unique:seen.size,missing,hard,
        free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost()}
    })
    report.push({id,...row})
  }
  await writeFile(output,JSON.stringify({report,errors},null,2))
  console.table(report)
  assert.deepEqual(errors,[])
  assert.ok(report.every(r=>r.free&&!r.lost&&r.roots===r.unique&&!r.missing&&!r.hard))
  assert.ok(report.some(r=>r.roots>100))
  for(const r of report.slice(-2))assert.equal(r.hash,report.find(p=>p.id===r.id).hash)
})
