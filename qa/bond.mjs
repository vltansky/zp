import city from '../data/city.json' with {type:'json'}
import {indexCourtArches,courtArches} from '../src/courtyardArchPlan.ts'
import {chromium} from 'playwright'
import {readings} from '../src/housingReadings.ts'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

// The arch splits the stone frontage into two wall segments at the jambs.
indexCourtArches(city)
const arcade=city.buildings.find(b=>b.id===112577435)
const {front,x,z,u,v,half}=courtArches.get(arcade)
const spans=[[front,[x-u*half,z-v*half]],[[x+u*half,z+v*half],arcade.p.at(-1)]]
const out=process.argv[2]??'dist/bond'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:900,height:580}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(({estimates,spans})=>{
    const {world,district,renderer}=sim
    const near=[],middle=[],concrete=new Set()
    const estimated=new Set(estimates),stairLights=[]
    let cells=0,grids=0
    for(const [key,{i,j,buildings}] of world.cells){
      if(!buildings.some(b=>b.id===112577435||b.type==='apartments'||b.type==='residential'||b.levels>=5||b.height>=14||estimated.has(b.id)))continue
      cells++
      for(const b of buildings){
        if(b.material==='concrete'&&b.type==='apartments'&&b.levels===9)concrete.add(b.id)
      }
      // Force the same owner page at each distance. Ordinary movement
      // can independently promote distant facades at the edge of a tile.
      district.update((i+.5)*128,(j+.5)*128,0,0)
      for(const lod of [0,1,2]){
        district.queue=[{i,j,lod,priority:0}]
        district.load(Infinity)
        const group=district.pages.get(key).group.children[1]
        for(const mesh of group.children){
          const attrs=mesh.geometry?.attributes
          // Every upper strip has two lights. Count the actual clear
          // panes, including their reveal depth, to catch lost stair bays.
          if(lod===0&&attrs?.aperture&&buildings.some(b=>concrete.has(b.id))){
            const pos=attrs.position
            for(let v=0;v<pos.count;v+=4){
              const x=pos.getX(v),z=pos.getZ(v)
              const width=Math.hypot(pos.getX(v+1)-x,pos.getZ(v+1)-z)
              if(Math.abs(width-(2.22/2-.052))>.001||Math.abs(pos.getY(v+2)-pos.getY(v)-(.254*3.05-.171))>.001)continue
              for(const {id,p} of buildings){
                if(!concrete.has(id))continue
                if(p.some(([a,b],k)=>{
                  const [c,d]=p[(k+1)%p.length],u=c-a,w=d-b,length=Math.hypot(u,w)
                  const along=((x-a)*u+(z-b)*w)/length
                  return along>0&&along<length&&Math.abs(Math.abs((x-a)*w-(z-b)*u)/length-.06)<.001
                }))stairLights.push(id)
              }
            }
          }
          if(attrs?.windows){
            const grid=attrs.windows
            if(lod!==2||grid.count!==attrs.position.count)throw Error('Unexpected window grid '+key)
            for(let v=0;v<grid.count;v+=4){
              if(!grid.getZ(v))continue
              if(grid.getX(v)!==0||grid.getX(v+1)<1||grid.getY(v+2)<3)throw Error('Invalid window grid '+key)
              grids++
            }
          }
          if(!attrs?.bond)continue
          const {position,bond}=attrs
          if(lod===2||position.count!==bond.count)throw Error('Unexpected layout '+key)
          for(let v=0;v<bond.count;v++){
            const mode=bond.getZ(v)
            if(!mode)continue
            const matches=(p,n)=>Math.hypot(p[0]-position.getX(n),p[1]-position.getZ(n))<.01
            const split=mode===3&&spans.some(([a,b])=>matches(a,v)&&matches(b,v+1))
            const owner=split?buildings.find(b=>b.id===112577435):buildings.find(({p})=>p.some((a,k)=>matches(a,v)&&
              (matches(p[(k+1)%p.length],v+1)||matches(p[(k+p.length-1)%p.length],v+1))))
            if(!owner||![0,1,2,3].every(d=>bond.getZ(v+d)===mode))throw Error('Unmatched edge '+[key,v])
            const row=[owner.id,mode,position.getX(v),position.getZ(v),bond.getW(v),bond.getY(v+2)]
            if(!row.every(Number.isFinite))throw Error('Invalid coordinate')
            if(lod)middle.push(row)
            else near.push(row)
            v+=3
          }
        }
      }
    }
    return {cells,grids,near,middle,stairLights,concrete:[...concrete],lost:renderer.getContext().isContextLost()}
  },{estimates:[...readings.keys()],spans})
  await mkdir(out,{recursive:true})
  await writeFile(out+'/survey.json',JSON.stringify(report))
  const ids=kind=>new Set(report.near.filter(r=>r[1]===kind).map(r=>r[0]))
  assert.ok(report.grids>0)
  console.log({grids:report.grids,cells:report.cells,near:report.near.length,middle:report.middle.length,
    residential:ids(1).size,ceramic:ids(2).size,concrete:report.concrete.length,stone:ids(3).size,stairBlocks:new Set(report.stairLights).size,upperStrips:report.stairLights.length/2})
  assert.deepEqual(errors,[])
  assert(!report.lost)
  assert.deepEqual(ids(2),new Set(report.concrete))
  assert(ids(2).has(117530583))
  // Nine estimated landings per floor at Ukrainska 8, eight floors
  // above the canopy, two panes per upper opening. Do not duplicate
  // this row on the opposite wall when a service road is incomplete.
  assert.equal(report.stairLights.filter(id=>id===117530583).length,9*8*2)
  assert(report.stairLights.includes(143258374))
  assert(report.stairLights.includes(154244039))
  assert(report.stairLights.includes(164164444))
  assert.deepEqual(ids(3),new Set([112577435]))
  assert.equal(report.near.filter(r=>r[1]===3).length,4)
  assert(!report.near.some(r=>r[0]===138150860))
  assert(report.near.length===report.middle.length)
  assert(report.near.every((row,i)=>row.every((x,j)=>x===report.middle[i][j])))
}finally{await browser.close()}
