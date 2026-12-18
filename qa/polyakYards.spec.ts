import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {World} from '../src/geography.ts'
import {avenueTower} from '../src/aprilPlan.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
const elevation=(x:number,z:number)=>world.height(x,z)
const built=await build({entryPoints:['src/buildings.ts'],bundle:true,write:false,format:'esm',platform:'node',
  loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {buildBuildings}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))

function facade(id:number,lod:number,edge:(p:Point[])=>[Point,Point]){
  const building=world.city.buildings.find(b=>b.id===id)!
  const [[x,z],[a,b]]=edge(building.p)
  const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
  const group=buildBuildings([building],elevation,lod,world.doors)
  const points=new Map<string,number[][]>()
  for(const mesh of group.children){
    if(!mesh.isMesh)continue
    const p=mesh.geometry.attributes.position.array
    const values:number[][]=[]
    for(let j=0;j<p.length;j+=3){
      const along=(p[j]-x)*u+(p[j+2]-z)*v,out=(p[j+2]-z)*u-(p[j]-x)*v
      if(along<.5||along>length-.5||out<.015||out>1.5)continue
      values.push([along,p[j+1]-elevation(p[j],p[j+2]),out])
    }
    points.set(mesh.material.name,values)
  }
  return points
}

test('the 171А courtyard window clears the slope and the middle door keeps its threshold',()=>{
  const tower=avenueTower(world.city.buildings.find(b=>b.id===92417267)!)!
  for(const lod of [0,1,2]){
    const wall=facade(92417267,lod,()=>[tower.foot[0],tower.foot[3]])
    const panes=wall.get('glass')!
    const windows=panes.filter(([x,h])=>x<6&&h<3)
    assert.ok(windows.length>=4)
    assert.ok(windows.every(([,h])=>h>.38))
    // The close door has steel leaves. Lower detail uses an atlas cell.
    const door=lod===0?wall.get('steel')!:panes
    assert.ok(door.some(([x,h])=>x>7&&x<11&&Math.abs(h)<.23))
  }
})

test('the 173 rear wing keeps ground-floor sills above the stone cap across LOD changes',()=>{
  for(const lod of [0,1,2]){
    const wall=facade(91461846,lod,p=>[p[4],p[3]])
    const panes=wall.get('glass')!.filter(([,h,d])=>h<2.5&&d<.14)
    assert.ok(panes.length>=16)
    assert.ok(panes.every(([,h])=>h>.67))
    assert.ok(wall.get('basement')?.some(([,h,d])=>h>.45&&d>.07))
  }
})

test('both 3-А blocks have projected stone window sills at pedestrian distance',()=>{
  for(const [id,i] of [[118587608,6],[118587617,1]]){
    const wall=facade(id,0,p=>[p[i],p[i-1]])
    assert.ok(wall.get('plain')?.some(([,h,d])=>h>.75&&h<2&&d>.18))
  }
})
