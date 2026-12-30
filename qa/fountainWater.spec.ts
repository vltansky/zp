import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fountainKind} from '../src/basinPlan.ts'
import {graniteGrain} from '../src/graniteGrain.ts'
import {lifeBasin} from '../src/lifePlan.ts'
import {bowlJets,domeJets,festivalJets,lifeJets,poliakJets,pondJets,pulsing,splashes,upright,waterPath,type Jet} from '../src/sprayPlan.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity

test('every mapped fountain resolves to a builder with moving water',()=>{
  const counts:Record<string,number>={}
  for(const item of city.items)if(item.type==='fountain'){
    const kind=fountainKind(city,item)
    counts[kind]=(counts[kind]??0)+1
  }
  // A new OSM fountain must land in a known builder. Update this census
  // together with docs/fountains.md when the slice is re-imported.
  assert.deepEqual(counts,{bowl:5,festival:1,life:1,mapped:8,cascade:6,pond:2,pinta:1,poliak:2,outlet:1})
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
async function water(winter=false){
  const result=await build({
    stdin:{contents:"export * from './src/fountainSpray.ts';export * from './src/fountainWater.ts'",resolveDir:'.',loader:'ts'},
    write:false,bundle:true,format:'esm',platform:'node',
    plugins:[{name:'surface',setup(b){
      if(winter){
        b.onResolve({filter:/\/season\.ts$/},()=>({path:'season',namespace:'winter'}))
        b.onLoad({filter:/.*/,namespace:'winter'},()=>({contents:'export const winter=true',loader:'js'}))
      }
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

test('arc droplets leave the nozzle together and follow the solid core',async()=>{
  const {fountainSpray}=await water()
  for(const jets of [lifeJets(),festivalJets(),poliakJets(),pondJets()]){
    const {position,launch,duration}=fountainSpray(0,0,0,jets,0,false,true).geometry.attributes
    let offset=0
    for(const j of jets){
      if(!pulsing(j)){
        const [x,y,z]=waterPath(j,.5)
        let close=0
        for(let i=offset;i<offset+j.count;i++){
          const dx=position.getX(i)-j.x,dz=position.getZ(i)-j.z
          assert.ok(Math.hypot(dx,dz)<.024)
          const t=duration.getX(i)*.5
          const r=Math.hypot(position.getX(i)+t*launch.getX(i)-x,
            j.height+t*(launch.getY(i)-4.905*t)-y,position.getZ(i)+t*launch.getZ(i)-z)
          if(r<.1)close++
        }
        assert.ok(close>j.count*.25,'arc lost its core')
      }
      offset+=j.count
    }
  }
})

test('upright cores follow the pump and stop before the apex',async()=>{
  const m=await water()
  for(const surge of [.07,.78]){
    const j={...upright(0,0,.13,1.85),surge}
    const cloud=m.fountainSpray(0,0,0,[j])
    const core=cloud.children.find((c:{isInstancedMesh?:boolean})=>!c.isInstancedMesh)
    const {position,pump}=core.geometry.attributes
    assert.equal(pump.getX(0),0)
    for(let i=0;i<position.count;i++){
      const t=.265*Math.floor(i/2)/(position.count/2-1)
      const y=waterPath(j,t)[1]
      assert.ok(Math.abs(position.getY(i)-y)<1e-5&&y<j.crest)
      assert.ok(Math.abs(pump.getX(i)-surge*(y-j.height*(1-t)))<1e-5)
    }
  }
})

test('only the closest basin mirrors its solid fixtures and restores the render target',async()=>{
  const T=await import('three')
  const {registerBasin,basinReflections,poolMirror}=await import('../src/poolMirror.ts')
  const root=new T.Group(),camera=new T.PerspectiveCamera(),sun=new T.Vector3(0,1,0)
  const water=new T.MeshStandardMaterial(),box=new T.BoxGeometry()
  const stamp=(x:number,y:number,w:number)=>[new T.Matrix4().makeScale(w,.1,w).setPosition(x,y,z),new T.Color()]
  const z=7
  for(const x of [10,25]){
    const bins=new Map([
      [water,new Map([[box,[stamp(x,2,5),stamp(x,3,1)]]])],
      [new T.MeshStandardMaterial(),new Map([[box,[stamp(x,4,1)]]])],
      [new T.MeshStandardMaterial({transparent:true}),new Map([[box,[stamp(x,5,1)]]])]
    ])
    registerBasin(root,{bins} as unknown as import('../src/landmarks.ts').Site,water)
  }
  const previous=new T.WebGLRenderTarget()
  let current=previous,passes=0
  const renderer={
    getClearAlpha:()=>1,getClearColor:()=>{},setClearColor:()=>{},
    getRenderTarget:()=>current,setRenderTarget:(value:typeof previous)=>{current=value},
    render:(scene:InstanceType<typeof T.Scene>)=>{
      passes++
      assert.notEqual(current,previous)
      assert.equal(scene.children.length,1)
    }
  }
  const draw=basinReflections(root,renderer as unknown as import('three').WebGLRenderer)
  camera.position.set(26,4,z)
  draw(camera,sun,1)
  assert.equal(poolMirror.basinPlane.value.x,25)
  assert.ok(Math.abs(poolMirror.basinPlane.value.y-2.05)<.00001)
  assert.equal(current,previous)
  camera.position.set(200,4,z)
  draw(camera,sun,1)
  assert.equal(passes,1)
  assert.equal(poolMirror.basinPlane.value.w,0)
})

test('drained winter basins share the plain standard shader while summer keeps the water pass',async()=>{
  const {poolSurface}=await water(true)
  const plain=new poolSurface.constructor()
  assert.equal(poolSurface.customProgramCacheKey(),plain.customProgramCacheKey())
  assert.equal(poolSurface.onBeforeCompile,plain.onBeforeCompile)
  assert.equal(poolSurface.roughness,.9)
  assert.equal((await water()).poolSurface.customProgramCacheKey(),'pool-surface')
})
