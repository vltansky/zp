import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {World,inside} from '../src/geography.ts'
import {institutions,onCampusPaving} from '../src/institutionPlan.ts'
import {gorobchikWalk} from '../src/gorobchikPlan.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const bundle=await build({stdin:{contents:`
  export {World} from './src/geography.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {Raycaster,Vector3} from 'three'`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const graphics=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const house=world.city.buildings.find(b=>b.id===167771404)!
const campus=world.city.campuses!.find(c=>c.id==='w167771407')!
const front=institutions.get(house)!.front!

test('Gorobchik has a flat canopy over a door on the wall on all three levels of detail',()=>{
  const {buildBuildings,Raycaster,Vector3}=graphics
  const scene=new graphics.World(JSON.parse(readFileSync('data/city.json','utf8')))
  const building=scene.city.buildings.find((b:City['buildings'][number])=>b.id===house.id)
  const [x,z]=front.door,[nx,nz]=front.normal,y=world.height(x,z)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([building],scene.height,lod,scene.doors)
    group.updateMatrixWorld(true)
    const ray=(u:number,v:number,h:number,dx:number,dy:number,dz:number)=>
      new Raycaster(new Vector3(u,h,v),new Vector3(dx,dy,dz),0,7).intersectObject(group,true)
    const overhang=ray(x+nx*1.2,z+nz*1.2,y+1,0,1,0)
    assert.ok(overhang[0]&&overhang[0].distance>1.2&&overhang[0].distance<1.9,`canopy lod ${lod}`)
    const wall=ray(x+nx*4,z+nz*4,y+4.7,-nx,0,-nz)
    assert.ok(wall[0]&&wall[0].distance>3.85,`no projected stair tower lod ${lod}`)
    for(let d=.65;d<=4;d+=.2)assert.ok(!world.wall(x+nx*d,z+nz*d,.35))
  }
})

test('the activity yard is paved inside campus and keeps a clear walking surface',()=>{
  for(const [x,z] of [[1897,1206],[1901,1208],[1904,1211],[1902,1214]]){
    assert.ok(inside(x,z,campus.p))
    assert.ok(onCampusPaving(x,z),`${x},${z} has activity paving`)
    assert.ok(!world.wall(x,z,.4))
  }
})

test('the walk joins the door apron to the court without touching a building or fence',()=>{
  for(let i=1;i<gorobchikWalk.length;i++){
    const [x,z]=gorobchikWalk[i-1],[u,v]=gorobchikWalk[i]
    for(let j=0;j<=20;j++){
      const a=x+(u-x)*j/20,b=z+(v-z)*j/20
      assert.ok(inside(a,b,campus.p)&&onCampusPaving(a,b)&&!world.wall(a,b,.4))
    }
  }
})
