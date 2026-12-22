import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {onCampusPaving} from '../src/institutionPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the three photographed thresholds have one walkable stair each',()=>{
  for(const [id,floors,x,z] of [[164367178,2,935,970.4],[164367166,4,1103.48,826.55],[164362734,4,778.44,397.45]]){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(b).levels,floors,String(id))
    const entries=world.approaches.filter(a=>a.buildingId===id&&a.steps)
    assert.equal(entries.length,1,String(id))
    const [a]=entries
    assert.ok(Math.hypot(a.x-x,a.z-z)<.4,String(id))
    const at=(d:number):Point=>[a.x-a.v*d,a.z+a.u*d]
    assert.ok(world.wall(...at(1),.84))
    let y=world.ground(...at(.6))
    assert.ok(Math.abs(y-a.floor)<.01)
    for(let d=.6;d<3.7;d+=.08){
      assert.ok(!world.wall(...at(d),.35),id+' at '+d)
      const next=world.ground(...at(d))
      assert.ok(Math.abs(y-next)<.19,id+' drop '+(y-next))
      y=next
    }
  }
})

test('71 keeps both pedestrian gates open around a solid central grille',()=>{
  const campus=city.campuses!.find(c=>c.id==='w164367164')!
  const [a,b]=campus.p.slice(2),l=Math.hypot(b[0]-a[0],b[1]-a[1])
  const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
  const at=(s:number,d:number):Point=>[1130.223+s*u-v*d,816.406+s*v+u*d]
  assert.ok(world.wall(...at(0,0),.35))
  for(const sign of [-1,1]){
    assert.ok(world.wall(...at(sign*4.6,0),.35))
    for(let d=-1;d<6;d+=.2){
      assert.ok(!world.wall(...at(sign*2.4,d),.35),'walk '+sign+' '+d)
      if(d>.2)assert.ok(onCampusPaving(...at(sign*2.4,d)))
    }
  }
})

test('each courtyard retains its single portal and finite geometry at all distances',async()=>{
  const source=`
    import {World} from './src/geography.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(city){
      const w=new World(city),box=Face.prototype.box,counts=[]
      try{
        for(const [id,color,width] of [[164367178,0x163628,1.84],[164367166,0xafa38e,2.48],[164362734,0xe2e1d5,1.77]]){
          const b=city.buildings.find(b=>b.id===id)
          const entry=w.approaches.find(a=>a.buildingId===id&&a.steps)
          for(const lod of [0,1,2]){
            let n=0
            Face.prototype.box=function(x,y,d,h,a,r,t,...args){
              if(t===color&&d===width&&Math.hypot(this.x+x*this.u-entry.x,this.z+x*this.v-entry.z)<.05)n++
              return box.call(this,x,y,d,h,a,r,t,...args)
            }
            const group=buildBuildings([b],w.height,lod,w.doors,[],(x,z,r)=>w.wall(x,z,r))
            group.traverse(o=>{
              if(!o.geometry)return
              if(!o.geometry.attributes.position.array.every(Number.isFinite))throw Error(id+' LOD '+lod)
              o.geometry.dispose()
            })
            counts.push(n)
          }
        }
      }finally{Face.prototype.box=box}
      return counts
    }`
  const bundle=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {inspect}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  assert.deepEqual(inspect(JSON.parse(readFileSync('data/city.json','utf8'))),Array(9).fill(1))
})

test('the photographed lyceum parking bay leaves the footway and carriageway open',()=>{
  const bay=world.city.areas.find(a=>a.id===-1643627351)
  assert.equal(bay?.type,'parking')
  assert.ok(bay?.parking?.cars.length)
  for(const [x,z] of bay.parking.cars){
    assert.ok(world.wall(x,z,.35))
    assert.ok(!world.wall(x+2.4*.63,z-2.4*.78,.35))
    assert.ok(!world.wall(x-3*.63,z+3*.78,.35))
  }
})
