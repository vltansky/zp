import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {fountainKind} from '../src/basinPlan.ts'
import {graniteGrain} from '../src/graniteGrain.ts'
import {lifeBasin} from '../src/lifePlan.ts'
import {bowlJets,domeJets,festivalJets,lifeJets,poliakJets,pondJets,pulsing,splashes,upright,waterPath,type Jet} from '../src/sprayPlan.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('every mapped fountain resolves to a builder with moving water',()=>{
  const counts:Record<string,number>={}
  for(const item of city.items)if(item.type==='fountain'){
    const kind=fountainKind(city,item)
    counts[kind]=(counts[kind]??0)+1
  }
  // A new OSM fountain must land in a known builder. Update this census
  // together with docs/fountains.md when the slice is re-imported.
  assert.deepEqual(counts,{bowl:3,festival:1,life:1,mapped:6,cascade:6,pond:2,pinta:1,poliak:2,outlet:1})
})

test('Fountain of Life arcs leave the rim and land in the water outside the drum',()=>{
  const jets=lifeJets()
  assert.equal(jets.length,66)
  const arcs=jets.filter(j=>!pulsing(j))
  assert.equal(arcs.length,40)
  for(const j of arcs){
    const [x,,z]=waterPath(j,1),r=Math.hypot(x,z)
    assert.ok(r>3.26/2&&r<2.2,`lands at ${r}`)
    assert.ok(Math.hypot(j.x,j.z)<lifeBasin-.5)
    // The arc clears the coping and stays below the crown.
    for(let t=.1;t<1;t+=.1)assert.ok(waterPath(j,t)[1]>0&&waterPath(j,t)[1]<2.3)
  }
  for(const j of jets.filter(j=>j.floor))assert.ok(j.height>2.3&&j.crest<7)
})

test('splash rings cover every impact and merge stacked ones',()=>{
  for(const jets of [lifeJets(),festivalJets(),poliakJets(),pondJets(),bowlJets(),domeJets(1.42,.76),[upright(0,0)]]){
    const rings=splashes(jets)
    assert.ok(rings.length>0&&rings.length<=jets.length)
    for(const j of jets){
      const [x,,z]=waterPath(j,1)
      assert.ok(rings.some(r=>r.y===(j.floor??0)&&Math.hypot(r.x-x,r.z-z)<=r.r+.01),'uncovered impact')
    }
    for(const r of rings)assert.ok(r.r>=.18&&r.r<=1.1)
  }
  // The crown of sixteen falls onto the sphere's dish, not the basin.
  assert.ok(splashes(lifeJets()).some(r=>r.y===1.25))
})

test('granite grain is deterministic, tiles and has crystals',()=>{
  const a=graniteGrain(),b=graniteGrain()
  assert.equal(a.length,256*256*4)
  assert.deepEqual(a,b)
  const lum=Array.from({length:256*256},(_,i)=>a[4*i])
  const mean=lum.reduce((s,v)=>s+v,0)/lum.length
  // The shader divides by 0.7 to keep instance colours unchanged.
  assert.ok(Math.abs(mean/255-.7)<.06,`mean ${mean/255}`)
  assert.ok(lum.filter(v=>v<110).length/lum.length>.08,'dark mica')
  assert.ok(lum.filter(v=>v>235).length/lum.length>.08,'quartz')
  // Wrapping edges differ no more than neighbouring texels inside.
  let edge=0,inner=0
  for(let y=0;y<256;y++){
    edge+=Math.abs(lum[y*256+255]-lum[y*256])
    inner+=Math.abs(lum[y*256+128]-lum[y*256+127])
  }
  assert.ok(edge<inner*1.3)
})

// Bundle the real materials with the texture loader replaced: Node has no images.
async function water(){
  const result=await build({
    stdin:{contents:"export * from './src/fountainSpray.ts';export * from './src/fountainWater.ts'",resolveDir:'.',loader:'ts'},
    write:false,bundle:true,format:'esm',platform:'node',
    plugins:[{name:'surface',setup(b){
      b.onResolve({filter:/\/surface\.ts$/},()=>({path:'surface',namespace:'stub'}))
      b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const time={value:0},waterWaves={}',loader:'js'}))
    }}]
  })
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}

test('fountains share one spray, stream, splash and granite program',async()=>{
  const m=await water()
  const life=m.fountainSpray(0,0,0,lifeJets(),0,false,true),poliak=m.fountainSpray(5,0,5,poliakJets(),0,true)
  const plain=m.fountainSpray(9,0,9,bowlJets())
  const rings=[life,poliak,plain].map(s=>s.children.find((c:{isInstancedMesh?:boolean})=>c.isInstancedMesh))
  assert.ok(rings.every(Boolean))
  assert.equal(new Set(rings.map(r=>r.material)).size,1)
  assert.equal(rings[0].count,splashes(lifeJets()).length)
  const streams=[life,poliak].map(s=>s.children.find((c:{isMesh?:boolean;isInstancedMesh?:boolean})=>c.isMesh&&!c.isInstancedMesh))
  assert.equal(streams[0].material,streams[1].material)
  assert.equal(plain.children.length,1)
  assert.equal(life.material,plain.material)
  // Arcs keep their exact path under the stream; columns breathe.
  const jets=lifeJets(),pulse=life.geometry.getAttribute('pulse')
  let n=0
  for(const j of jets)for(let i=0;i<j.count;i++,n++)assert.equal(pulse.getX(n)>0,pulsing(j))
  assert.equal(pulse.count,life.geometry.getAttribute('position').count)
  const keys=[m.polishedGranite,m.roughGranite,m.rollingGranite].map(g=>g.customProgramCacheKey())
  assert.equal(new Set(keys).size,1)
  assert.equal(m.polishedGranite.map,m.rollingGranite.map)
  for(const g of [m.sheet,rings[0].material])assert.ok(g.userData.noShadow&&!g.depthWrite&&g.transparent)
})
