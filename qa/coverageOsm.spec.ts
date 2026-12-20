import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,summarize} from './coverageOsm.mjs'

const p=[20,20],ring=[[10,10],[40,10],[40,40],[10,40]]
const source=(id:string,types:string[][],name?:string,start?:string)=>({id,types,name,start,p})
const game={
  architecture:[{id:1,lod:[0,1,2],delegated:false}],
  buildings:[{id:1,p:ring,type:'retail'}],roads:[{id:4,type:'residential'}],
  atlas:{buildings:['1'],areas:['0'],roads:['4'],labels:[]},
  areas:[{type:'water',p:ring}],items:[
    {node:3,type:'attraction',p,name:'Статуя'},
    {node:40,type:'bus_stop',p,name:'Музей'},
  ],
  details:[{id:'osm/n5',kind:'waste_basket',lod:[0,1],p},{id:'osm/n8',kind:'signal',lod:[],p}],
  fronts:[],campuses:[],monuments:[{node:6,form:'bust'}],
  excludedMonuments:[{node:9,reason:'Installed after the period'}],bumps:[],treeRows:[],treeNodes:[],piers:[],bars:[],bridges:[],crossings:[],stoneCircles:[],
}
test('disjoint OSM namespaces and semantic kinds never match by numeric ID or coordinate alone',()=>{
  const [host,node,water,route,stop]=compare([
    source('w1',[['buildings','building','retail']]),
    source('n1',[['civic','amenity','atm']]),
    source('w2',[['land','natural','water']]),
    {...source('r1',[['transport','route','bus']]),members:[['w4','']]},
    source('n41',[['transport','railway','tram_stop']],'Музей'),
    source('w4',[['transport','highway','residential']]),
  ],game)
  assert.deepEqual(host.map,['building'])
  assert.deepEqual(host.model,['mesh:building:lod=0/1/2'])
  assert.equal(node.status,'unmatched')
  assert.deepEqual(water.aliases,['overlap:water:atlas'])
  assert.equal(water.status,'lead')
  assert.deepEqual(route.aliases,['member:w4'])
  assert.deepEqual(route.map,[])
  assert.deepEqual(stop.aliases,[])
})

test('object statuses distinguish actual emitted geometry, a generator, an indexed point and period exclusions',()=>{
  const rows=compare([
    source('n3',[['heritage','tourism','attraction']],'Статуя'),
    source('n5',[['civic','amenity','waste_basket']]),
    source('n6',[['heritage','historic','memorial'],['heritage','memorial','bust']]),
    source('n7',[['civic','amenity','clock']],undefined,'2024-03'),
    source('n8',[['transport','highway','traffic_signals']]),
    source('n9',[['heritage','historic','memorial']]),
  ],game)
  assert.deepEqual(rows.map(r=>r.status),['indexed','3d-evidence','3d-evidence','excluded/datable','indexed','excluded/datable'])
  assert.deepEqual(rows[1].model,['mesh:detail:waste_basket:lod=0/1'])
  assert.deepEqual(rows[2].model,['generator:monument:bust'])
  assert.deepEqual(summarize(rows).find(r=>r.type==='heritage'),
    {type:'heritage',total:3,indexed:1,'3d-evidence':1,'excluded/datable':1})
})

test('matching area outline and nearby boarding position preserve separate attribution',()=>{
  const atlas={...game.atlas,areas:['0']}
  const details=[...game.details,{id:'stop/40',kind:'bus_stop',lod:[0,1,2],p}]
  const [matched,tram,platform]=compare([
    {...source('r42',[['land','natural','water']]),boundary:ring},
    source('n41',[['transport','railway','tram_stop']],'Музей'),
    source('n40',[['transport','highway','bus_stop']],'Музей'),
  ],{...game,atlas,details})
  assert.deepEqual(matched.map,['area:water'])
  assert.deepEqual(tram.aliases,['nearby-platform:n40'])
  assert.deepEqual(tram.model,[])
  assert.deepEqual(platform.model,['mesh:detail:bus_stop:lod=0/1/2'])
})

test('unnumbered fountain records match a unique typed coordinate',()=>{
  const items=[...game.items,{type:'fountain',p},{type:'bench',p}]
  const [fountain,atm]=compare([
    source('n200',[['civic','amenity','fountain']]),
    source('n201',[['civic','amenity','atm']]),
  ],{...game,items})
  assert.deepEqual(fountain.model,['generator:landmarks/fountain'])
  assert.deepEqual(atm.model,[])
})

test('a separately mapped bridge outline can refer to a shared span without owning its mesh',()=>{
  const bridge=source('w501',[['utilities','man_made','bridge']],'Арковий міст')
  const bridges=[{id:502,name:'Арковий міст',p:[[-100,20],[100,20]]}]
  const [outline]=compare([bridge],{...game,bridges})
  assert.deepEqual(outline.aliases,['nearby-span:w502'])
  assert.deepEqual(outline.model,[])
})

test('surveyed concrete blocks preserve their own source evidence',()=>{
  const [block,nearby]=compare([
    source('n1351251736',[['street','barrier','block']]),
    source('n1351251737',[['street','barrier','block']]),
  ],{...game,streetBlocks:[1351251736]})
  assert.deepEqual(block.model,['plan:street-block'])
  assert.equal(nearby.status,'unmatched')
})

test('mapped doors and surveyed rocks bring evidence through their own feature paths',()=>{
  const [door,marker,cliff]=compare([
    source('n19',[['buildings','entrance','main']]),
    source('n20',[['civic','amenity','atm']]),
    source('w21',[['land','natural','cliff']]),
  ],{...game,mappedDoors:[p],rockTerrain:[21]})
  assert.deepEqual(door.model,['plan:mapped-door'])
  assert.equal(marker.status,'unmatched')
  assert.deepEqual(cliff.model,['terrain:surveyed-rock'])
})

test('both 2025 portrait rows on Sobornyi are dated exclusions, not rendered memorials',()=>{
  const inventory=JSON.parse(readFileSync(new URL('gapAuditOsm.json',import.meta.url),'utf8')).features
  const alleys=inventory.filter((f:{tags:{name?:string}})=>/Алея пам.яті полеглим/i.test(f.tags.name??''))
  assert.equal(alleys.length,2)
  const rows=compare(alleys.map(({id}:{id:string})=>source(id,[['heritage','historic','memorial']])),game)
  for(const row of rows){
    assert.equal(row.status,'excluded/datable')
    assert.match(row.omit[0],/2025/)
    assert.deepEqual(row.model,[])
  }
})
