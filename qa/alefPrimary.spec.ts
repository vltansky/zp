import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,inArea} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {primaryShelters} from '../src/edu/alefPrimaryPlan.ts'
import {isSchool} from '../src/schoolSites.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const id=164367211
const building=city.buildings.find(b=>b.id===id)!
const world=new World({...city,details:JSON.parse(readFileSync('data/details.json','utf8'))})

test('both Alef sites keep their classroom wings without residential balconies',()=>{
  for(const [way,levels] of [[47497166,3],[164367178,2],[id,2]]){
    const b=city.buildings.find(b=>b.id===way)!
    assert.ok(isSchool(b),String(way))
    const style=buildingStyle(b)
    assert.equal(style.levels,levels)
    assert.ok(style.publicHall&&!style.domesticBalconies)
  }
  assert.equal(city.places.find(p=>p.id==='alef')?.way,47497166)
})

test('both primary school porches have walkable steps and solid sides',()=>{
  const entries=world.approaches.filter(a=>a.buildingId===id&&a.steps)
  assert.equal(entries.length,2)
  for(const a of entries){
    const p=(d:number,s=0):Point=>[a.x-a.v*d+a.u*s,a.z+a.u*d+a.v*s]
    assert.ok(world.wall(...p(1),.9))
    for(const side of [-1,1])assert.ok(world.wall(...p(1,side*(a.steps!.width/2+.1)),.3))
    let y=a.floor
    for(let d=.5;d<4;d+=.08){
      assert.ok(!world.wall(...p(d),.33),String(d))
      const next=world.ground(...p(d))
      assert.ok(Math.abs(next-y)<.19)
      y=next
    }
  }
})

test('both school gates stay open and unsupported play equipment leaves no collision',()=>{
  const [x,z]=building.p[1],angle=Math.atan2(26.81,33.3),u=Math.cos(angle),v=Math.sin(angle)
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  for(const [s,d] of [[-16,23],[50,-6]]){
    for(let i=-3;i<=3;i+=.25)assert.ok(!world.wall(...at(s+i,d),.35),s+' '+i)
    for(const side of [-1,1])assert.ok(world.wall(...at(s,d+side*3),.35))
  }
  const details=world.city.details!.filter(r=>r.id.startsWith('alef-primary/'))
  assert.ok(!details.some(r=>r.kind==='playground'))
  for(const [u,d] of [[-7,39],[-7.4,33],[-2,39],[26.6,35],[26.6,40],[28.7,34]]){
    assert.ok(!world.wall(...at(u,d),.35),[u,d].join(','))
  }
})

test('each reported heading sees its own pair of inward-facing open pavilions',()=>{
  const shelters=world.city.details!.filter(r=>r.id.startsWith('alef-primary/shade'))
  const pitch=world.city.details!.find(r=>r.id==='alef-primary/football')!
  const centres=primaryShelters.map(s=>s.at(0,0))
  assert.equal(shelters.length,centres.length)
  assert.equal(centres.length,6)
  for(const [x,z,heading] of [[827,1037,143],[811,1033,240]]){
    const a=heading*Math.PI/180
    const visible=centres.filter(([u,v])=>{
      const along=(u-x)*Math.sin(a)-(v-z)*Math.cos(a)
      return along>0&&along<20&&Math.abs((u-x)*Math.cos(a)+(v-z)*Math.sin(a))<along*.57
    })
    assert.equal(visible.length,2,String(heading))
  }
  for(const {p} of shelters){
    const [a,b,c,d]=p
    const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2
    assert.equal(centres.filter(([u,v])=>Math.hypot(u-x,v-z)<.01).length,1)
    assert.ok(!inArea(x,z,{type:'pitch',p:pitch.p}))
    for(const t of [-.25,0,.25,.5]){
      assert.ok(!world.wall(...[0,1].map(i=>(a[i]+d[i])/2+(b[i]-a[i])*t) as Point,.32))
    }
    assert.ok(world.wall((b[0]+c[0])/2,(b[1]+c[1])/2,.32))
  }
})

test('the two rendered doors meet the same landings at every detail level',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {inspect}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(b,w,lod){
      const box=Face.prototype.box,doors=[]
      // Probe the frame at the base of each door, before the mesh batches merge.
      Face.prototype.box=function(u,h,width,height,d,depth,color,...args){
        if(color===0x25392e)doors.push([this.x+u*this.u,this.z+u*this.v,h])
        return box.call(this,u,h,width,height,d,depth,color,...args)
      }
      try{
        const model=buildBuildings([b],w.height,lod,w.doors,[],(x,z,r)=>w.wall(x,z,r))
        model.traverse(o=>{
          if(!o.geometry)return
          if(!o.geometry.attributes.position.array.every(Number.isFinite))throw Error('bad vertex')
          o.geometry.dispose()
        })
        return doors
      }finally{Face.prototype.box=box}
    }`)
  for(const lod of [0,1,2]){
    const doors=inspect(building,world,lod)
    assert.equal(doors.length,2)
    for(const [x,z,h] of doors){
      assert.ok(world.approaches.some(a=>a.buildingId===id&&Math.hypot(a.x-x,a.z-z,a.floor-h)<.01))
    }
  }
})
