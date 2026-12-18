import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,Vector2} from 'three'
import {footPaths} from '../src/footPaths.ts'
import {World,isDrive,nearest,distance} from '../src/geography.ts'
import {crossingCut} from '../src/pavement.ts'
import {clearFootway} from '../src/stopWalks.ts'
import {terrainStep,terrainY} from '../src/lawnField.ts'
import {walkGrade} from '../src/walkGrade.ts'

const read=(name)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const world=new World({...read('city'),details:read('details'),signals:read('signals'),trees:read('trees')})
// Enumerate the walk graph independently of camera position and random spawns.
let radius=0
for(const cell of world.cells.values())for(const e of cell.edges)radius=Math.max(radius,Math.hypot(...e.a),Math.hypot(...e.b))
function surface(x,z){
  const y=world.ground(x,z)
  if(y!==world.height(x,z))return y
  const a=Math.floor(x/terrainStep)*terrainStep,b=Math.floor(z/terrainStep)*terrainStep
  return terrainY(x-a,z-b,1,k=>world.height(a+k%2*terrainStep,b+(k>>1)*terrainStep))
}
const paths=new Set(footPaths(world,[0,0],Math.ceil(radius)))
const root=new Matrix4(),grade=new Vector2()
const all={samples:0,flat:0,fitted:0},cuts={...all}
for(const e of paths){
  if(e.len<.01)continue
  const u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
  const count=Math.ceil(e.len/4)
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,x=e.a[0]+e.len*t*u,z=e.a[1]+e.len*t*v
    if(!clearFootway(world,x,z))continue
    const edges=world.near(x,z).edges
    const curb=edges.some(o=>isDrive(o.r)&&!o.r.bridge&&o.r.w>=5.4&&distance([x,z],nearest(x,z,o.a,o.b))<o.r.w*.5+1.8)
    const y=world.ground(x,z)
    walkGrade(grade,root.makeRotationY(Math.atan2(u,v)).setPosition(x,y,z),world.ground,world.height)
    // Heel at strike and opposite forefoot during rollout, in Sam's local metres.
    const front=surface(x+.336*u+.082*v,z+.336*v-.082*u)-y
    const back=surface(x-.3*u-.082*v,z-.3*v+.082*u)-y
    const flat=Math.max(Math.abs(front),Math.abs(back))
    const rise=root.elements[13]-y
    const fitted=Math.max(Math.abs(front-rise-.336*grade.y-.082*grade.x),Math.abs(back-rise+.3*grade.y+.082*grade.x))
    for(const group of curb&&crossingCut(edges,x,z)?[all,cuts]:[all]){
      group.samples++
      if(flat>.02)group.flat++
      if(fitted>.02)group.fitted++
    }
  }
}
console.log({segments:paths.size,all,cuts})
assert.ok(all.samples>300000&&cuts.samples>500)
assert.ok(all.fitted<all.flat*.005)
assert.equal(cuts.fitted,0)
