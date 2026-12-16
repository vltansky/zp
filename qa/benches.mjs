import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'

const [file='dist/Zaporizhzhia.html',out='dist/benches.json']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:900,height:580}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(pathToFileURL(resolve(file)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4&&!sim.district.queue.length)
  const result=await page.evaluate(()=>{
    const {district,city,renderer,world}=sim
    const rows=[],tiles=new Map()
    for(const item of city.items.filter(r=>r.type==='bench')){
      const [i,j]=item.p.map(n=>Math.floor(n/128)),key=i*65536+j
      if(!tiles.has(key))tiles.set(key,{i,j,seats:[]})
      tiles.get(key).seats.push(item)
    }
    for(const [key,{i,j,seats}] of tiles){
      const load=lod=>{
        district.update(i*128+64,j*128+64,0,0)
        district.queue=[{i,j,lod,priority:0}]
        district.load(Infinity)
        return district.pages.get(key)
      }
      const cell=load(0),boards=[]
      cell.group.traverse(m=>{
        if(!m.isInstancedMesh||m.geometry.name!=='seat-board')return
        const mat=m.instanceMatrix.array
        for(let k=0;k<m.count;k++){
          const t=k*16
          boards.push({x:mat[t+12],z:mat[t+14],dx:mat[t],dz:mat[t+2]})
        }
      })
      for(const {p:[x,z],node,seat} of seats){
        const planks=boards.filter(b=>Math.hypot(b.x-x,b.z-z)<.31)
        const center=planks.find(b=>Math.hypot(b.x-x,b.z-z)<.002)
        const length=center?1.98*Math.hypot(center.dx,center.dz):0
        const blocked=center&&[-.92,0,.92].every(f=>district.obstacle(x+center.dx*f,z+center.dz*f,.14))
        const basket=seat?.bin&&cell.blocks.some(([a,b,r])=>r===.24&&Math.hypot(x-a,z-b)<2.2)
        rows.push({node,boards:planks.length,expected:seat?.backrest===false?5:8,blocked,basket,
          length,expectedLength:seat?.seats?seat.seats*.5:1.98})
      }
      const middle=load(1)
      for(const {node,p:[x,z]} of seats){
        const r=rows.find(q=>q.node===node)
        r.middle=middle.blocks.some(([a,b,d])=>d===.285&&Math.hypot(a-x,b-z)<.25)
      }
    }
    const a=world.approaches.find(d=>d.buildingId===475839945)
    district.update(a.x,a.z,0,1)
    district.load(Infinity)
    const walk=[]
    const probe=(u,d)=>{
      const x=a.x+a.u*u-a.v*d,z=a.z+a.v*u+a.u*d
      if(world.wall(x,z,.29)||district.obstacle(x,z,.29))walk.push([x,z])
    }
    for(let d=21;d>=3;d-=.1)probe(0,d)
    for(let d=24;d>=10.45;d-=.1)probe(-11,d)
    for(let u=-11;u<=0;u+=.1)probe(u,10.45)
    return {tiles:tiles.size,rows,walk,lost:renderer.getContext().isContextLost()}
  })
  await writeFile(out,JSON.stringify({...result,errors},null,2))
  const {rows,tiles,walk,lost}=result
  const visible=rows.filter(r=>r.boards)
  console.log({tiles,total:rows.length,visible:visible.length,baskets:rows.filter(r=>r.basket).length,walk:walk.length})
  assert.deepEqual(errors,[])
  assert.ok(!lost)
  assert.equal(rows.length,164)
  // Two existing way widths cover mapped points. Keep both out of traffic.
  assert.deepEqual(rows.filter(r=>!r.boards).map(r=>r.node).sort(),[13227454672,13344971858])
  assert.deepEqual(visible.filter(r=>!r.middle||!r.blocked||r.boards!==r.expected||Math.abs(r.length-r.expectedLength)>.001),[])
  assert.equal(rows.filter(r=>r.basket).length,15)
  assert.deepEqual(walk,[])
}finally{await browser.close()}
