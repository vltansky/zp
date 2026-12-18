// node qa/coverageOsmChrome.mjs <game.html> <scratch-output-dir>
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const [game,out]=process.argv.slice(2)
if(!game||!out)throw Error('Supply game HTML and a scratch output directory')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680},deviceScaleFactor:1})
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,200))})
  await page.goto(pathToFileURL(game).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4,{},{timeout:90000})
  const {results,pier,centre}=await page.evaluate(()=>{
    const {district,world}=sim
    const kinds=['kiosk','bicycle_parking','waste_basket']
    const rows=[]
    for(const kind of kinds){
      const choices=[...world.cells].flatMap(([key,cell])=>cell.details
        .filter(d=>d.kind===kind&&d.id.startsWith('osm/')&&!d.estimated)
        .map(detail=>({key,cell,detail})))
      choices.sort((a,b)=>Math.hypot(...a.detail.p[0])-Math.hypot(...b.detail.p[0]))
      const {key,cell,detail}=choices[0]
      const {i,j,details}=cell
      const load=lod=>{
        district.queue=[{i,j,lod,architecture:lod,priority:0}]
        district.load(Infinity)
        const item=district.pages.get(key)
        if(item?.lod!==lod)throw Error('Wrong page for '+detail.id)
        let triangles=0
        // Furniture is the third assembled child. Nearby building geometry
        // should not count towards a freestanding street fixture.
        item.group.children[2].traverse(mesh=>{
          const data=mesh.geometry
          if(!data)return
          triangles+=(data.index?.count??data.attributes.position.count)/3*(mesh.count??1)
        })
        return triangles
      }
      district.update((i+.5)*128,(j+.5)*128,0,0)
      const lods=[]
      for(const lod of [0,1,2]){
        try{
          cell.details=details.filter(d=>d!==detail)
          const control=load(lod)
          cell.details=details
          lods.push(load(lod)-control)
        }finally{
          cell.details=details
        }
      }
      const [x,z]=detail.p[0]
      rows.push({id:detail.id,kind,p:detail.p[0],lods,solid:world.wall(x,z,.12)})
    }
    const [key,cell]=[...world.cells].find(([,c])=>c.decks?.length)
    const {i,j}=cell
    district.update((i+.5)*128,(j+.5)*128,0,0)
    const lods=[0,1,2].map(lod=>{
      district.queue=[{i,j,lod,architecture:lod,priority:0}]
      district.load(Infinity)
      return district.pages.get(key)?.group.getObjectByName('pier-decks')?.geometry.attributes.position.count??0
    })
    const centreId=162939766
    const [centreKey,centreCell]=[...world.cells].find(([,c])=>c.buildings.some(b=>b.id===centreId))
    const buildings=centreCell.buildings
    const buildCount=lod=>{
      district.queue=[{i:centreCell.i,j:centreCell.j,lod,architecture:lod,priority:0}]
      district.load(Infinity)
      let vertices=0
      district.pages.get(centreKey)?.group.children[1].traverse(object=>{
        vertices+=object.geometry?.attributes.position?.count??0
      })
      return vertices
    }
    district.update((centreCell.i+.5)*128,(centreCell.j+.5)*128,0,0)
    const centreLods=[0,1].map(lod=>{
      try{
        centreCell.buildings=buildings.filter(b=>b.id!==centreId)
        const control=buildCount(lod)
        centreCell.buildings=buildings
        return buildCount(lod)-control
      }finally{
        centreCell.buildings=buildings
      }
    })
    return {results:rows,pier:{ways:cell.decks.map(d=>d.id),lods},centre:{id:centreId,lods:centreLods}}
  })
  const frame=await page.evaluate(({p:[x,z]})=>{
    const {city,player,jump,sky,stats}=sim
    const views=Array.from({length:12},(_,i)=>i*Math.PI/6)
    const yaw=views.find(a=>player.free(x-Math.sin(a)*8,z+Math.cos(a)*8,false))
    if(yaw===undefined)throw Error('No clear approach for the scene sample')
    const view={x:x-Math.sin(yaw)*8,z:z+Math.cos(yaw)*8,yaw,pitch:-.02,fov:52}
    document.body.classList.add('clean')
    sky.weather='Clear';sky.hour=14;sky.set()
    jump({...city.places[0],p:[view.x,view.z],target:[x,z]},view)
    return stats.frames
  },results[0])
  await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,frame,{timeout:90000})
  await page.screenshot({path:out+'/scene.png'})
  // Compare the real map canvas with one known road absent on a single
  // render. This proves the registered route reaches visible pixels.
  const map=await page.evaluate(()=>{
    const {atlas}=sim.ui
    const target=sim.world.city.roads.find(r=>r.id===31960621)
    const [x,z]=target.p[Math.floor(target.p.length/2)]
    document.body.classList.remove('clean')
    const dialog=document.querySelector('#places')
    if(!dialog.open)dialog.showModal()
    Object.assign(atlas,{cx:x,cz:z,zoom:.55,satellite:false})
    const context=atlas.map.getContext('2d')
    const pixels=()=>{
      atlas.render()
      return context.getImageData(0,0,atlas.map.width,atlas.map.height).data
    }
    const before=pixels(),original=atlas.city
    try{
      atlas.city={...original,roads:original.roads.filter(r=>r.id!==target.id)}
      const control=pixels()
      let changed=0
      for(let i=0;i<before.length;i+=4)
        if(before[i]!==control[i]||before[i+1]!==control[i+1]||before[i+2]!==control[i+2])changed++
      return {road:target.id,changed}
    }finally{
      atlas.city=original
      atlas.render()
    }
  })
  await page.locator('#atlas').screenshot({path:out+'/atlas.png'})
  const lost=await page.evaluate(()=>sim.renderer.getContext().isContextLost())
  await writeFile(out+'/chrome.json',JSON.stringify({results,pier,centre,map,lost,errors},null,2))
  for(const {id,kind,lods,solid} of results){
    assert.ok(lods[0]>0&&lods[1]>0,id)
    if(kind==='kiosk'){assert.ok(lods[2]>0,id);assert.equal(solid,true,id)}
    else assert.equal(lods[2],0,id)
  }
  assert.ok(pier.lods.every(n=>n>0),'pier deck must survive every LOD')
  assert.ok(centre.lods.every(n=>n>0),'period Amstor must emit streamed building vertices')
  assert.ok(map.changed>0,'road must affect the map canvas')
  assert.equal(lost,false)
  assert.deepEqual(errors,[])
  console.log({results,pier,centre,map,lost})
}finally{
  await browser.close()
}
