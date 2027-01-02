import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {crossingStarts} from '../src/crossingStarts.ts'
import {geoIn,trainTo} from '../src/towns.ts'
import type {City} from '../src/types.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {fullest,plantTown} from '../src/townPlanting.ts'
import {scenes,solidBox,solidRound} from '../src/places/towns/scene.ts'
import {joinStreet} from '../townMap.mjs'
import spec from '../data/towns/towns.json' with {type:'json'}

const ids=Object.keys(spec) as (keyof typeof spec)[]
const read=(path:string):City=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const load=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const maps=new Map(ids.map(id=>[id,joinStreet(load(`../data/towns/${id}.json`),load(`../data/towns/street/${id}.json`)) as City]))

test('every town has its own slot east of Запоріжжя',()=>{
  const home=read('../data/city.json')
  const rows=[...maps.values()].map(m=>m.bounds).sort((a,b)=>a[1]-b[1])
  for(const [i,b] of rows.entries()){
    assert.ok(b[0]>home.bounds[2]+5000)
    if(i)assert.ok(b[1]-rows[i-1][3]>5000,'towns must stay out of sight of each other')
  }
})

test('a town builds alone and its centre can be walked',()=>{
  for(const [id,map] of maps){
    const world=World.precompute(map).world
    const [x,z]=world.city.places[0].p
    assert.ok(Number.isFinite(world.ground(x,z)),id)
    assert.ok(world.city.buildings.some(b=>Math.hypot(b.p[0][0]-x,b.p[0][1]-z)<300),id)
    assert.ok(!world.wall(x,z,.4),id+' centre is inside a wall')
  }
})

test('the platform exit is open ground beside the station building',()=>{
  for(const [id,map] of maps){
    const world=World.precompute(map).world,stop=world.city.places.find(p=>p.id==='station')
    assert.ok(stop,id+' has no station')
    assert.ok(!world.wall(stop.p[0],stop.p[1],.4),id+' arrivals step out inside a wall')
    const away=Math.hypot(stop.p[0]-stop.target[0],stop.p[1]-stop.target[1])
    assert.ok(away<120,`${id} arrivals are ${away} m from the station`)
  }
})

test('map metres turn back into the coordinates they came from',()=>{
  for(const [id,map] of maps){
    const stop=map.places.find(p=>p.id==='station')
    assert.ok(stop)
    const geo=geoIn(id,...stop.p),[lat,lng]=spec[id].forecourt
    assert.ok(Math.abs(geo.lat-lat)<1e-5&&Math.abs(geo.lng-lng)<2e-5,`${id} ${geo.lat},${geo.lng}`)
  }
})

// Дніпро has stairs outside the surveyed exits. They once threw on load.
test('the underground walkways of every town lead somewhere',()=>{
  for(const [id,map] of maps)assert.doesNotThrow(()=>crossingStarts(World.precompute(map).world),id)
})

test('a ride keeps the language and the server, and drops the old spot',()=>{
  const url=new URL(trainTo('kherson','https://vltansky.com/zp/?city=3&lang=en&at=1,2&town=dnipro#1/2'))
  assert.equal(url.search,'?town=kherson&train=1&lang=en&city=3')
  assert.equal(url.hash,'')
  assert.equal(new URL(trainTo(undefined,'https://vltansky.com/zp/?town=dnipro')).search,'?train=1')
})

test('estimated trees repeat, fill the parks and keep clear of landmarks',()=>{
  for(const [id,map] of maps){
    const [x,z]=map.places[0].p,clearing={p:[[x,z]] as [number,number][],margin:40}
    const {pages=[]}=plantTown(map,[clearing]),trees=pages.flatMap(([i,j,code])=>[...decodeCrowns(i,j,code)])
    assert.deepEqual(plantTown(map,[clearing]).pages,pages,id)
    assert.ok(trees.length>5000,`${id} has only ${trees.length} trees`)
    assert.ok(trees.every(([a,b,h])=>h>=4&&h<=17&&Math.max(Math.abs(a-x),Math.abs(b-z))>=39),id)
    for(const [i,j,code] of pages)assert.ok(atob(code).length/3<=fullest,`${id} ${i},${j}`)
  }
})

test('a bridge outline never becomes a building that blocks its own road',()=>{
  for(const [id,city] of maps)assert.deepEqual(city.buildings.filter(b=>b.type==='bridge').map(b=>b.id),[],id)
})

test('streets, buildings and institutions carry no Russian-only names',()=>{
  const russian=/[ыэёъ]/i
  for(const [id,city] of maps)for(const list of [city.roads,city.buildings,city.campuses??[]])
    assert.deepEqual([...new Set(list.map(o=>o.name??'').filter(n=>russian.test(n)))],[],id)
})

test('the solid parts of a scene stop people, and the ground beside them stays open',()=>{
  const map=maps.get('kherson')!,[x,z]=map.places[0].p
  const open=World.precompute(map).world
  const at=[[0,0],[12,0],[0,12],[-12,0],[0,-12],[20,20]].map(([a,b])=>[x+a,z+b] as [number,number]).find(([a,b])=>!open.wall(a,b,6))
  assert.ok(at)
  const c=Math.SQRT1_2
  try{
    scenes.push({name:'test',points:[at],margin:4,solids:[solidBox('scene/test',at,8,2,c,c)],draw(){}})
    const world=World.precompute(map).world
    assert.ok(world.wall(...at,.3))
    assert.ok(world.wall(at[0]+3.5*c,at[1]+3.5*c,.3),'the long side follows the given direction')
    assert.ok(!world.wall(at[0]+3.5*c,at[1]-3.5*c,.3),'the short side stays short')
    scenes[0].solids=solidRound('scene/test',at,4)
    const round=World.precompute(map).world
    for(let k=0;k<24;k++){
      const a=k*Math.PI/12,u=Math.cos(a),v=Math.sin(a)
      assert.ok(round.wall(at[0]+3.5*u,at[1]+3.5*v,.1))
      assert.ok(!round.wall(at[0]+4.6*u,at[1]+4.6*v,.1))
    }
  }finally{scenes.length=0}
})

// Without its own renderer a mapped tower is extruded as a block of flats.
test('every television mast and every town building above 90 m has its own renderer',async()=>{
  const result=await build({stdin:{contents:`import './src/places/towns/all.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {skylineWalls} from './src/riverSkyline.ts'
    export const drawn=[...buildingHooks].filter(([,h])=>h.replace).map(([id])=>id)
    export const far=b=>skylineWalls([b],()=>0,buildingHooks).positions`,resolveDir:process.cwd()},
    bundle:true,write:false,format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {drawn,far}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  const has=new Set<number>(drawn),missing:string[]=[]
  let found=0
  for(const [id,map] of maps)for(const b of map.buildings){
    if(!/телевежа/i.test(b.name??'')&&!((b.height??0)>90))continue
    found++
    if(!has.has(b.id))missing.push(`${id} ${b.id} ${b.name??''} ${b.height??''}`)
    // Past the streamed streets a mast must stand as tall, and taper.
    const points=far(b),x0=b.p.reduce((s,c)=>s+c[0],0)/b.p.length,wide=[0,0]
    let top=0
    for(let i=0;i<points.length;i+=3){
      const y=points[i+1],k=y<20?0:y>120?1:-1
      top=Math.max(top,y)
      if(k>=0)wide[k]=Math.max(wide[k],Math.abs(points[i]-x0))
    }
    if(top<190||!(wide[1]<wide[0]/2))missing.push(`${id} ${b.id} far silhouette ${top} ${wide}`)
  }
  assert.ok(found>=2)
  assert.deepEqual(missing,[])
})
