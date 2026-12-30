import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {Point} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'
const {city,world:w}=surveyWorld,blocked=buildLandmarkObstacles(city)
for(const [way,edge,landing] of [[52501583,13,.73],[60908465,1,.72]]){
  const p=city.buildings.find(b=>b.id===way)!.p
  const [x,z]=p[edge+1],[a,b]=p[edge],angle=Math.atan2(b-z,a-x)
  const pt=(u:number,d:number):Point=>[(x+a)/2+u*Math.cos(angle)-d*Math.sin(angle),(z+b)/2+u*Math.sin(angle)+d*Math.cos(angle)]
  test('the central approach climbs the visible steps at '+way,()=>{
    const at=(d:number)=>w.ground(...pt(0,d))
    assert.ok(Math.abs(at(.54)-w.height(...pt(0,0))-landing)<.015)
    assert.equal(at(3.2),w.height(...pt(0,3.2)))
    for(let d=.5;d<3;d+=.04){
      assert.ok(Math.abs(at(d)-at(d+.04))<.055)
      assert.ok(!blocked(...pt(0,d),.32))
    }
    if(way===52501583)for(const side of [-1,1])assert.ok(blocked(...pt(11.03*side,7.16),.32))
  })
}

test('the six city hall columns frame five clear upper window bays',async()=>{
  const {portico}=await import('../src/culturePlan.ts')
  const front=city.buildings.find(b=>b.id===52501583)!.p
  const width=Math.hypot(front[13][0]-front[14][0],front[13][1]-front[14][1])
  const {columns,windows,doors}=portico(width)
  assert.equal(columns.length,6)
  assert.equal(windows.length,5)
  assert.deepEqual(doors,windows.slice(1,4))
  for(const x of doors)assert.ok(Math.abs(x-width/2)+2.05/2<8)
  for(const [i,x] of windows.entries()){
    assert.ok(x-.73>columns[i]+.52&&x+.73<columns[i+1]-.52)
  }
  assert.ok(Math.abs(windows[2]-width/2)<.001)
})

test('the 2015 courtyard mural fits one wall citywide and leaves the approach clear',async()=>{
  const {loveWall}=await import('../src/culturePlan.ts')
  const matches=[]
  for(const {id,p} of city.buildings)for(const [i,a] of p.entries()){
    const b=p[(i+1)%p.length]
    if(!loveWall(a,b))continue
    matches.push(id)
    assert.ok(loveWall(b,a))
    const dx=a[0]-b[0],dz=a[1]-b[1],width=Math.hypot(dx,dz)
    assert.ok(width>=19&&width<21)
    for(let u=-9.5;u<=9.5;u+=.5){
      const x=(a[0]+b[0])/2+u*dx/width,z=(a[1]+b[1])/2+u*dz/width
      assert.ok(w.wall(x,z,.32))
      assert.ok(!w.wall(x-dz/width,z+dx/width,.32))
    }
  }
  assert.deepEqual(matches,[60908465])
})

test('the three cinema transoms retain their September lettering at each detail level',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {buildingHooks,Face,batches}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {Face,batches} from './src/masonry.ts'`)
  const cinemas=city.items.filter(item=>item.retail==='cinema')
  assert.deepEqual(cinemas.map(item=>item.node).sort((a,b)=>a!-b!),
    [425678167,429161700,442087654,4291464958,12860306472,12860306476,14107172317])
  assert.deepEqual(cinemas.filter(item=>item.name==='Довженко').map(item=>item.node),[425678167])
  const building=city.buildings.find(b=>b.id===60908465)!
  const [a,b]=building.p.slice(1,3)
  const width=Math.hypot(a[0]-b[0],a[1]-b[1])
  const ux=(a[0]-b[0])/width,uz=(a[1]-b[1])/width
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
  for(const u of [-6.19,0,6.19]){
    for(let d=.55;d<3;d+=.1){
      const px=x+ux*u-uz*d,pz=z+uz*u+ux*d
      assert.ok(!w.wall(px,pz,.32)&&!blocked(px,pz,.32))
    }
  }
  const replace=buildingHooks.get(building.id).replace
  const expected=batches(),f=new Face([0,0],[1,0],expected)
  for(const label of ['2D','DOLBY','D I G I T A L','SURROUND EX','3D'])f.text(label,0,0,1,0)
  for(const lod of [0,1,2]){
    const b=batches()
    assert.equal(replace({building,b,lod,elevation:w.height,cap:()=>{}}),true)
    // Three narrow panes per doorway, measured along the street wall.
    const panes=[]
    const glass=b.glass.positions
    for(let i=0;i<glass.length;i+=12){
      const u=(glass[i]-x)*ux+(glass[i+2]-z)*uz
      const d=(glass[i+2]-z)*ux-(glass[i]-x)*uz
      if(Math.abs(d-.315)>.001||Math.abs(u)>8)continue
      const span=Math.hypot(glass[i+3]-glass[i],glass[i+5]-glass[i+2])
      assert.ok(Math.abs(span-.69)<.001)
      panes.push(u+span/2)
    }
    const centers=[-6.19,0,6.19].flatMap(u=>[u-.84,u,u+.84])
    assert.equal(panes.length,centers.length)
    panes.forEach((u,i)=>assert.ok(Math.abs(u-centers[i])<.001))
    const stream=b.sign.uvs.join(',')
    assert.ok(stream.includes(expected.sign.uvs.join(',')))
  }
})

test('city hall keeps its light portico and engineering relief inside the pediment at every detail level',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {buildingHooks,batches,Face}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {batches,Face} from './src/masonry.ts'`)
  const hall=city.buildings.find(b=>b.id===52501583)!
  const [a,b]=hall.p.slice(13,15)
  for(const lod of [0,1,2]){
    const scene=batches(),face=new Face(b,a,scene)
    assert.ok(buildingHooks.get(hall.id).replace({b:scene,building:hall,elevation:()=>0,lod,cap:()=>{}}))
    const painted=scene.stucco
    // Sample the upper corner of the portico wall, clear of the ground shade.
    const i=painted.positions.findIndex((x:number,i:number)=>i%3===0&&Math.abs(x-a[0])<.001&&
      Math.abs(painted.positions[i+1]-16.11)<.001&&Math.abs(painted.positions[i+2]-a[1])<.001)
    assert.ok(i>=0)
    const [red,green,blue]=painted.colors.slice(i,i+3)
    assert.ok(red>green&&green>blue&&blue>.75,'light cream even behind the columns')
    const panes=[]
    for(let i=0;i<scene.glass.positions.length;i+=12){
      const [x,y,z]=scene.glass.positions.slice(i,i+3)
      const u=(x-b[0])*face.u+(z-b[1])*face.v
      const d=(z-b[1])*face.u-(x-b[0])*face.v
      if(Math.abs(d-.056)<.001&&u>0&&u<face.length&&y>7)panes.push(u)
    }
    // Two short outer windows and three full-height, three-part casements.
    assert.equal(panes.length,11)
    // The ribbons project beyond the triangular face on both sides of the tools.
    const ribbons=new Set<number>()
    for(let i=0;i<scene.plain.positions.length;i+=3){
      const [x,y,z]=scene.plain.positions.slice(i,i+3)
      const u=(x-b[0])*face.u+(z-b[1])*face.v-face.length/2
      const d=(z-b[1])*face.u-(x-b[0])*face.v
      if(Math.abs(Math.abs(u)-6.63)<.001&&d>2&&d<2.06&&Math.abs(y-17.15)<.001)ribbons.add(Math.sign(u))
    }
    assert.equal(ribbons.size,2)
    // The high rolled plan must also be present on the actual street face.
    const rolled=scene.plain.positions.some((x:number,i:number)=>{
      if(i%3!==0||Math.abs(scene.plain.positions[i+1]-19.02)>.001)return false
      const z=scene.plain.positions[i+2]
      return Math.abs((z-b[1])*face.u-(x-b[0])*face.v-2.12)<.001
    })
    assert.ok(rolled)
  }
})
