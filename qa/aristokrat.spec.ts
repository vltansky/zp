import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {World} from '../src/geography.ts'
import {aristokratForecourt,aristokratId,columns,frame,local,outline,plan,world} from '../src/aristokratPlan.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {shopfronts} from '../src/storefronts.ts'
import {cafeItems} from '../src/cafes.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city)
const house=city.buildings.find(b=>b.id===aristokratId)!
const f=frame(house.p)
const at=(s:number,t:number)=>world(f,s,t)

test('«Аристократ» faces Sobornyi and Mayakovsky Square from the head of the boulevard alley',()=>{
  const [a,b,c,d]=[0,1,2,3].map(i=>local(f,...house.p[i]))
  // Vertex 2 is the origin, the front runs to vertex 1, the back to 0 and 3.
  assert.ok(Math.abs(c.s)+Math.abs(c.t)<.01)
  assert.ok(Math.abs(b.s-plan.width)<.05&&Math.abs(b.t)<.05)
  assert.ok(Math.abs(a.t-plan.depth)<.05&&Math.abs(d.t-plan.depth)<.05)
  // The Fountain of Life on the square is in front of the pavilion.
  assert.deepEqual(outline,house.p)
  const fountain=city.items.find(i=>i.type==='fountain'&&Math.hypot(i.p[0]-1400,i.p[1]-520)<10)!
  const square=local(f,...fountain.p)
  assert.ok(square.t<-60&&Math.abs(square.s-plan.width/2)<60,JSON.stringify(square))
})

test('the arch passage and open colonnade are walkable, the hall, shafts and basins are solid',()=>{
  for(let t=-1;t<=plan.depth+1.5;t+=.5)assert.ok(!w.wall(...at(plan.width/2,t),.3),'passage '+t)
  for(let t=1.5;t<plan.depth-1;t+=.5)assert.ok(!w.wall(...at(1.2,t),.25),'colonnade '+t)
  assert.ok(w.wall(...at(plan.width-2.3,plan.depth/2),.3),'hall')
  for(const [s,t] of columns())assert.ok(w.wall(...at(s,t),.1),`column ${s} ${t}`)
  assert.ok(w.wall(...at(plan.middle,plan.basin.t),.3),'basin')
  assert.ok(!w.wall(...at(plan.width/2,plan.basin.t),.3),'between the basins')
})

test('no park lamp, seat or tree stands in the arch or the basin forecourt',()=>{
  const cells=[...w.cells.values()].filter(c=>Math.abs(c.i*128+64-1317)<200&&Math.abs(c.j*128+64-621)<200)
  const fixtures=cells.flatMap(c=>parkWalks(w,c))
  assert.ok(fixtures.length>0)
  assert.deepEqual(fixtures.filter(o=>aristokratForecourt(o.x,o.z)),[])
})

test('the pavilion replaces the generic shell and its storefront sign',()=>{
  assert.equal(shopfronts.get(house),undefined)
  const items=cafeItems(city.items,city.buildings)
  assert.ok(!items.some(i=>i.type==='shop'&&i.name==='Аристократ'))
})

test('the pavilion keeps its pediment, vault and colonnade at every distance',async()=>{
  const source=`
    import {World} from './src/geography.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(city){
      const world=new World(city),b=city.buildings.find(b=>b.id===${aristokratId}),out=[]
      for(const lod of [0,1,2]){
        const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
        let top=-Infinity,bottom=Infinity,triangles=0
        group.traverse(o=>{
          const g=o.geometry
          if(!g)return
          g.computeBoundingBox();top=Math.max(top,g.boundingBox.max.y);bottom=Math.min(bottom,g.boundingBox.min.y)
          triangles+=(g.index?.count??g.attributes.position.count)/3
          g.dispose()
        })
        out.push({lod,top,bottom,triangles,ground:world.height(...b.p[2])})
      }
      return out
    }`
  const result=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {sample}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  const rows=sample(city) as {lod:number,top:number,bottom:number,triangles:number,ground:number}[]
  for(const {lod,top,bottom,triangles,ground} of rows){
    // Plinths and basin walls sink a little; no plane may hang below grade.
    assert.ok(bottom>ground-1,`lod ${lod} bottom ${bottom-ground}`)
    // The vault crown rises above the pediment apex, about 10 m over the front.
    assert.ok(top-ground>plan.apex+.5&&top-ground<plan.apex+2.5,`lod ${lod} top ${top-ground}`)
    assert.ok(triangles>1500,`lod ${lod} triangles ${triangles}`)
  }
  assert.ok(rows[0].triangles>rows[2].triangles*1.5)
  assert.ok(rows[0].triangles<40000)
})

test('tables occupy the open terrace without closing its side aisle',()=>{
  for(const t of [3.2,8.4,13.6,18.8]){
    assert.ok(w.wall(...at(plan.middle,t),.2))
    assert.ok(!w.wall(...at(3.42,t),.28))
  }
})
