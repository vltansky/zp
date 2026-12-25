import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,isDrive,isRail,nearest} from '../src/geography.ts'
import {avenueAdvertising} from '../src/avenueAdvertising.ts'
import {nearAvenueTree} from '../src/avenueTrees.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {inCrossing} from '../src/crossings.ts'
import {nearStem} from '../src/stemClearance.ts'
import {nearVergeTree} from '../src/vergeCrowns.ts'
import {roadPrints,roadsideAds} from '../src/roadsideAds.ts'
import {sobornyiAds2015} from '../src/sobornyiAds2015.ts'
import type {Batch,Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
city.details=JSON.parse(readFileSync('data/details.json','utf8'))
const w=new World(city)
const batch={block(){},shadow(){}} as unknown as Batch

test('every roadside sign reaches the street plan once',()=>{
  const placed=[...avenueLayout(w).values()].flat().filter(f=>f.kind==='advert')
  for(const {ad} of roadsideAds)assert.equal(placed.filter(f=>f.kind==='advert'&&f.ad===ad).length,1)
  assert.equal(new Set(roadsideAds.map(a=>a.p.join())).size,roadsideAds.length)
})

test('roadside signs stand clear of traffic, crossings, paths and trunks, with one footprint at every distance',()=>{
  for(const {p,angle,ad} of roadsideAds){
    const [solid,...rest]=[0,1,2].map(lod=>{
      const list:Blocker[]=[]
      avenueAdvertising(batch,list,ad,p,angle,w.ground,lod)
      return list
    })
    for(const other of rest)assert.deepEqual(other,solid)
    if(ad.form==='cloth'){assert.deepEqual(solid,[]);continue}
    assert.equal(solid.length,1)
    const [[x,z,r]]=solid,id=ad.form+' '+p
    assert.ok(!w.wall(x,z,r)&&!w.wet(x,z),id+' wall')
    assert.ok(!nearVergeTree(x,z,r+.4)&&!nearAvenueTree(x,z,r+.4)&&!nearStem(w,x,z,1.2),id+' tree')
    const cell=w.near(x,z)
    assert.ok(!cell.crossings.some(q=>inCrossing(q,x,z,r+.5)),id+' crossing')
    for(const e of cell.edges)if(isDrive(e.r)||isRail(e.r)||e.r.type==='tram')
      assert.ok(distance(p,nearest(x,z,e.a,e.b))>e.r.w/2+r,id+' road')
    if(ad.form!=='board'&&ad.form!=='prism')continue
    // The panels of a three-sided stand sit 1.77 m out from its post.
    const [turns,out]=ad.form==='prism'?[[0,1,2],1.77]:[[0],0]
    for(const i of turns)for(const u of [-3,-1.5,1.5,3]){
      const a=angle+i*2*Math.PI/3
      assert.ok(!w.wall(x+u*Math.cos(a)-out*Math.sin(a),z+u*Math.sin(a)+out*Math.cos(a),.2),id+' panel in a wall')
    }
    for(const q of [...roadsideAds,...sobornyiAds2015])if(q.p!==p)assert.ok(distance(p,q.p)>5,id+' overlaps '+q.p)
  }
})

test('roadside cloths hang between trolley standards or house walls',()=>{
  const poles=[...new Set([...w.cells.values()].flatMap(c=>c.edges))].filter(e=>e.r.name==='вулиця Перемоги')
    .flatMap(e=>e.wires?.flatMap(s=>s.poles)??[])
  for(const {p:[x,z],angle,ad} of roadsideAds)if(ad.form==='cloth')for(const side of [-1,1]){
    const u=x+side*ad.wire/2*Math.cos(angle),v=z+side*ad.wire/2*Math.sin(angle)
    assert.ok(poles.some(m=>Math.hypot(m.x-u,m.z-v)<.08)||w.wall(u,v,.02),'missing support '+[u,v])
  }
})

test('every roadside print is used by a sign',()=>{
  const used=new Set(roadsideAds.flatMap(({ad})=>ad.form==='flag'||ad.form==='stele'?['road:'+ad.art]
    :ad.form==='board'?[ad.art,ad.reverse]:ad.form==='prism'?ad.art:[ad.art]))
  assert.deepEqual(roadPrints.filter(k=>!used.has('road:'+k)),[])
})
