import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {World,distance} from '../src/geography.ts'
import {lyceumSteps} from '../src/entrances.ts'
import type {Batches} from '../src/masonry.ts'
import type {Building} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const bundle=await build({stdin:{contents:`
  export {Face,batches} from './src/masonry.ts'
  export {quarter} from './src/quarter.ts'
  export {paved} from './src/groundGrid.ts'
  export {buildBuildings} from './src/buildings.ts'`,resolveDir:process.cwd()},bundle:true,
  write:false,platform:'node',format:'esm',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {Face,batches,quarter,buildBuildings,paved}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

// Compare the full U plan independently of building tags and renderer profiles.
function pairedWings({p}:Building){
  if(p.length!==8)return false
  const sides=p.map((a,i)=>distance(a,p[(i+1)%p.length])).sort((a,b)=>a-b)
  return [9.8,12.6,15.4,21.3,22.1,24.6,27.4,58.8].every((r,i)=>Math.abs(r-sides[i])<4)
}
const family=world.city.buildings.filter(pairedWings)
const school=family.find(b=>b.id===118587605)!
const [a,b]=[school.p[0],school.p[7]],length=distance(a,b)
const [west,east]=lyceumSteps(length),xw=west.center*length,xe=east.center*length
const along=(b[0]-a[0])/length,across=(b[1]-a[1])/length
const front:Batches=batches()
quarter(school.id,new Face(a,b,front),0,3.6,0,undefined,()=>0)
const panels:{x:number,d:number,y:number}[][]=[]
for(let i=0;i<front.plain.positions.length;i+=12){
  const p=front.plain.positions
  const vs=Array.from({length:4},(_,j)=>{
    const t=i+3*j,x=p[t]-a[0],z=p[t+2]-a[1]
    return {x:x*along+z*across,d:z*along-x*across,y:p[t+1]}
  })
  panels.push(vs)
}

test('only the four-storey school has the twin reliefs on a U plan',()=>{
  assert.deepEqual(family.map(b=>[b.id,b.levels]).sort(),[[118587605,4],[354029994,2]])
  for(const building of family){
    assert.equal([...world.cells.values()].filter(c=>c.buildings.includes(building)).length,1)
    const [a,b]=building.p,w=distance(a,b)
    const insideX=(a[0]+b[0])/2-(b[1]-a[1])/w,insideZ=(a[1]+b[1])/2+(b[0]-a[0])/w
    assert.ok(world.wall(insideX,insideZ,.15),String(building.id))
    for(const lod of [0,1,2]){
      const group=buildBuildings([building],world.height,lod,world.doors)
      assert.ok(group.children.some((m:{isMesh:boolean})=>m.isMesh))
    }
    const f=batches()
    const {p}=building
    assert.equal(quarter(building.id,new Face(p[0],p[7],f),0,3.6,0,undefined,()=>0),building===school)
  }
})

test('the paired portal scrolls face outwards on both jambs, with lamps on the outer sides',()=>{
  for(const [c,dir] of [[xw,-1],[xe,1]]){
    for(const side of [-1,1]){
      const relief=panels.filter(vs=>vs.every(v=>(v.x-c)*side>1.19&&(v.x-c)*side<1.83&&v.y>1.64&&v.y<4.54&&v.d>.253))
      const visible=relief.filter(([p,q,r])=>(q.x-p.x)*(r.y-p.y)>(q.y-p.y)*(r.x-p.x))
      assert.ok(visible.length>=22,[c,side,visible.length].join(' '))
    }
    assert.ok(panels.some(vs=>vs.every(v=>(v.x-c)*dir>2.3&&(v.x-c)*dir<3.29&&v.y>4.6&&v.y<6.5&&v.d>.66)))
  }
})

test('the western porch has diagonal rails and a truss meeting the roof',()=>{
  for(const side of [-1,1]){
    const rails=panels.filter(vs=>vs.every(v=>Math.abs(v.x-xw-side*1.76)<.08&&v.y>west.rise&&v.y<west.rise+.98&&v.d>.12))
    for(const slope of [-1,1])assert.ok(rails.filter(vs=>vs.some((v,i)=>{
      const q=vs[(i+1)%4]
      return Math.abs(v.y-q.y)>.4&&(v.y-q.y)*(v.d-q.d)*slope>.14
    })).length>=3)
    const u=xw+side*1.76
    const post=panels.filter(vs=>vs.every(v=>Math.abs(v.x-u)<.063&&Math.abs(v.d-west.landing)<.094)&&
      vs.some(v=>v.y<west.rise+.03)&&vs.some(v=>v.y>west.rise+2.65)).flat()
    const cap=Math.max(...post.map(v=>v.y))
    const roof=panels.find(vs=>vs.every(v=>v.y>west.rise+2.53)&&vs[0].x<vs[1].x&&vs[0].x<=u&&vs[1].x>=u&&vs[0].d<.3&&
      vs.some(v=>v.d>west.landing)&&vs.some(v=>v.d<.3))
    assert.ok(roof)
    const [a,b]=roof
    const soffit=a.y+(u-a.x)/(b.x-a.x)*(b.y-a.y)
    assert.ok(cap>=soffit-.005&&cap<=soffit+.061,[u,cap,soffit].join(' '))
  }
})

test('the retaining walls flank the eastern stairs, leaving a clear approach and a solid base',()=>{
  for(const side of [-1,1]){
    const u=xe+side*1.86
    for(const d of [.56,1.5,2.94]){
      const x=a[0]+u*along-d*across,z=a[1]+u*across+d*along
      assert.ok(world.wall(x,z,.2))
      assert.ok(!world.wall(x-side*along,z-side*across,.32))
    }
    assert.ok(panels.some(vs=>vs.every(v=>Math.abs(v.x-u)<.4&&v.d>3.4)&&vs.some(v=>v.y<-.6)&&vs.some(v=>v.y>east.rise)))
  }
})

test('the walk wraps around both doorways and rear wings without paving over the planted strip',()=>{
  const hard=(u:number,d:number)=>paved(a[0]+u*along-d*across,a[1]+u*across+d*along)
  for(const u of [xw,xe]){
    for(const d of [2,3.2,4.5,6])assert.ok(hard(u,d),[u,d].join(' '))
  }
  for(const u of [11,26,46]){
    assert.ok(hard(u,5.7))
    assert.ok(!hard(u,2.26))
  }
  for(const u of [-2.4,length+2.4])assert.ok(hard(u,-15))
  assert.ok(hard(10,-27)&&hard(48,-29))
  assert.ok(!hard(42,-39))
})

test('both rear gables have a triplet of low barred windows with diagonal rails',()=>{
  for(const i of [1,5]){
    const mesh:Batches=batches(),width=distance(school.p[i],school.p[i+1])
    quarter(school.id,new Face([0,0],[width,0],mesh),0,3.76,0,undefined,()=>0)
    const p=mesh.plain.positions
    assert.equal(mesh.glass.positions.length/12,3)
    let bars=0
    for(let j=0;j<p.length;j+=12){
      if(p[j+1]<1||p[j+1]>4||p[j+2]<.134)continue
      const dy=Math.abs(p[j+4]-p[j+1]),dx=Math.abs(p[j+3]-p[j])
      if(dx>.18&&dx<.52&&dy>.07&&dy<.34)bars++
    }
    assert.ok(bars>=30)
  }
})

test('a worn apron reaches the lane outside the gate without covering the adjoining verge',()=>{
  for(let d=.2;d<=6.5;d+=.37){
    const x=10.35-.781*d,z=-108.17-.624*d
    assert.ok(paved(x,z),String(d))
    assert.ok(!paved(x+2.3,z-2.9))
  }
})

test('the ground below the three tiled risers stays free of a clipped fourth tread',()=>{
  const t=west.landing+.34*(west.count-.5)
  for(const dx of [-1.7,0,1.7]){
    const x=a[0]+(xw+dx)*along-t*across,z=a[1]+(xw+dx)*across+t*along
    assert.ok(Math.abs(world.ground(x,z)-world.height(x,z))<.002,String(dx))
  }
  assert.ok(!panels.some(vs=>vs.every(v=>Math.abs(v.x-xw)<2.23&&v.d>t&&v.y<west.rise-.3)))
})
