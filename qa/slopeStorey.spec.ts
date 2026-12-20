import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import type {Building,City,Point} from '../src/types.ts'
import type {Mesh,Object3D} from 'three'

// A long block on a slope stands on the mean grade of its corners. Where the
// ground under a wall falls a full storey below that floor, the wall used
// to show a blank plinth up to 5.6 m tall (Sobornyi 171 at Pinta). The
// generic facade now adds the exposed lower row; this checks the class.
const {World,buildBuildings,buildingStyle,walls}=await importSource(`
  export {World} from './src/geography.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {buildingStyle} from './src/buildingStyle.ts'
  export {walls} from './src/storefronts.ts'`,{name:'qa-slopeStorey'})
const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)

// Walls whose lowest openings belong to another generator or a stepped shell.
const owned=new Map([
  [164033357,'Kosmichna 1: terraced shell'],
])

test('walls over falling ground keep glass within a storey of the ground',()=>{
  const bare:string[]=[]
  let checked=0
  for(const b of world.city.buildings as Building[]){
    const style=buildingStyle(b)
    if(style.levels<3||owned.has(b.id))continue
    const heights=b.p.map(p=>world.height(...p)),y=heights.reduce((s,h)=>s+h,0)/heights.length
    const steep=(walls(b) as {a:Point;end:Point;length:number}[]).filter(({a,end,length})=>
      length>=6&&y-Math.max(world.height(...a),world.height(...end))>style.rise+.6)
    if(!steep.length)continue
    const quads:number[][][]=[]
    buildBuildings([b],world.height,0,world.doors).traverse((node:Object3D)=>{
      const mesh=node as Mesh
      if(!mesh.isMesh)return
      if((mesh.material as {name?:string}).name==='glass'){
        const pos=mesh.geometry.getAttribute('position')
        for(let i=0;i+3<pos.count;i+=4)quads.push([0,1,2,3].map(k=>[pos.getX(i+k),pos.getY(i+k),pos.getZ(i+k)]))
      }
      mesh.geometry.dispose()
    })
    for(const {a,end,length} of steep){
      checked++
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      let lowest=Infinity
      for(const quad of quads){
        if(!quad.every(([x,,z])=>Math.abs((x-a[0])*v-(z-a[1])*u)<1.2&&(x-a[0])*u+(z-a[1])*v>-.5&&(x-a[0])*u+(z-a[1])*v<length+.5))continue
        const [x,,z]=quad[0]
        lowest=Math.min(lowest,Math.min(...quad.map(q=>q[1]))-world.height(x,z))
      }
      if(lowest>style.rise+1.2)bare.push(`${b.id} №${b.number??''} wall at ${a.map(Math.round)} lowest glass ${lowest.toFixed(1)} m`)
    }
  }
  assert.ok(checked>=8,'walls checked '+checked)
  assert.deepEqual(bare,[])
})
