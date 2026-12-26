import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import {fillBays,prospectBays,prospectExceptions,prospectStretch,prospectWalls} from '../src/prospectBays.ts'
import {shopRows} from '../src/shopRows.ts'
import {World as IndexWorld} from '../src/geography.ts'
import {walls as indexWalls} from '../src/storefronts.ts'
import {shopPaving} from '../src/shopPaving.ts'
import type {Building,City,Point} from '../src/types.ts'
import type {Mesh,Object3D} from 'three'

// Sobornyi from DniproHES to the station end: every wall facing the
// carriageway shows shop glass along most of its ground floor (2005–2017
// photos), or is listed in prospectExceptions with the photo or generator
// that owns it.
const {World,buildBuildings,walls,bundledBays,Face,batches,storefront}=await importSource(`
  export {Face,batches} from './src/masonry.ts'
  export {storefront} from './src/facades.ts'
  export {World} from './src/geography.ts'
  export {prospectBays as bundledBays} from './src/prospectBays.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {walls} from './src/storefronts.ts'`,{name:'qa-prospectBays'})
const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)


interface Row {id:number;number:string;length:number;glazed:number;cells:Uint8Array}
type Wall={a:Point;end:Point;length:number}
function glazing(b:Building,ws:Wall[],lod:0|1):Row[]{
  const model=buildBuildings([b],world.height,lod,world.doors)
  // Shop display glass packs its size into U from 2 up; house windows stay below.
  const quads:[number,number,number][][]=[]
  model.traverse((node:Object3D)=>{
    const mesh=node as Mesh
    if(!mesh.isMesh)return
    if((mesh.material as {name?:string}).name==='glass'){
      const pos=mesh.geometry.getAttribute('position'),uv=mesh.geometry.getAttribute('uv')
      for(let i=0;i+3<pos.count;i+=4)if(uv.getX(i)>=2)
        quads.push([0,1,2,3].map(k=>[pos.getX(i+k),pos.getY(i+k),pos.getZ(i+k)]))
    }
    mesh.geometry.dispose()
  })
  return ws.map(({a,end,length})=>{
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,cells=new Uint8Array(Math.ceil(length))
    const grade=world.height((a[0]+end[0])/2,(a[1]+end[1])/2)
    for(const quad of quads){
      const ts:number[]=[]
      if(!quad.every(([x,y,z])=>{
        ts.push((x-a[0])*u+(z-a[1])*v)
        return Math.abs((x-a[0])*v-(z-a[1])*u)<.9&&y<grade+5
      }))continue
      for(let i=Math.max(0,Math.ceil(Math.min(...ts)));i<Math.min(length,Math.floor(Math.max(...ts)));i++)cells[i]=1
    }
    return {id:b.id,number:b.number??'',length,glazed:cells.reduce((s,c)=>s+c,0)/cells.length,cells}
  })
}
function coverage(lod:0|1){
  const list=prospectWalls(world.city,walls,()=>false)
  const grouped=new Map<Building,typeof list>()
  for(const w of list)grouped.set(w.building,[...grouped.get(w.building)??[],w])
  return [...grouped].flatMap(([b,ws])=>glazing(b,ws,lod))
}

test('fillBays splits only the free stretches of a wall',()=>{
  assert.deepEqual(fillBays(10,[{center:5,width:9}]),[])
  const bays=fillBays(40,[{center:12,width:4},{center:30,width:3.4}])
  assert.ok(bays.length>=4)
  for(const bay of bays){
    assert.ok(bay.center-bay.width/2>=.6&&bay.center+bay.width/2<=39.4)
    assert.ok(bay.width>=3.2&&bay.width<=8)
    for(const [c,w] of [[12,4],[30,3.4]])assert.ok(Math.abs(bay.center-c)>=(bay.width+w)/2)
  }
})

// The facade guesses stair doors on these walls, and the bays keep clear of them.
const stairDoors=new Map([
  [1498754240,'146: nine-storey slab, doors every 22 m'],
  [430220907,'179: one door mid-wall'],
  [163559967,'house by 177: two doors and a yard gate'],
])

test('every prospect wall of the stretch is glazed or owned by a surveyed front',()=>{
  for(const lod of [0,1] as const){
    const rows=coverage(lod),bare:string[]=[]
    assert.ok(rows.length>100,'walls found '+rows.length)
    for(const r of rows){
      if(r.length<20||prospectExceptions.has(r.id))continue
      if(r.glazed<(stairDoors.has(r.id)?.25:.4))bare.push(`${r.id} №${r.number} ${r.length.toFixed(0)} m glazed ${r.glazed.toFixed(2)}`)
    }
    assert.deepEqual(bare,[],`lod ${lod}`)
  }
})

test('bays stay on the stretch and clear of mapped doors',()=>{
  // The unbundled index: the same source, its own module state.
  const index=new IndexWorld(JSON.parse(readFileSync('data/city.json','utf8')))
  const named=new Set<number>()
  for(const b of index.city.buildings){
    const fronts:Map<Point,{center:number;width:number}[]>|undefined=prospectBays.get(b)
    // The surveyed rows elsewhere: qa/shopRows.spec.ts.
    if(!fronts||shopRows.some(row=>row.building===b.id))continue
    named.add(b.id)
    for(const [a,list] of fronts){
      assert.ok(a[0]>prospectStretch.from-80&&a[0]<prospectStretch.to+80,`${b.id} off the stretch`)
      for(const p of b.entrances??[])for(const bay of list){
        const w=indexWalls(b).find(w=>w.a===a)!
        const t=((p[0]-a[0])*(w.end[0]-a[0])+(p[1]-a[1])*(w.end[1]-a[1]))/w.length
        const off=Math.abs((p[0]-a[0])*(w.end[1]-a[1])-(p[1]-a[1])*(w.end[0]-a[0]))/w.length
        if(off<.6)assert.ok(Math.abs(t-bay.center)>=bay.width/2,`${b.id} bay over a door`)
      }
    }
  }
  assert.ok(named.size>30,'buildings with bays '+named.size)
  for(const id of prospectExceptions.keys())
    assert.ok((world.city.buildings as Building[]).some(b=>b.id===id),`${id} still mapped`)
  for(const id of prospectExceptions.keys())assert.ok(!named.has(id),`${id} excepted`)
})

test('the bays turn the corner where 2009–2015 photos show it',()=>{
  const index=new IndexWorld(JSON.parse(readFileSync('data/city.json','utf8')))
  const front=new Set(prospectWalls(index.city,indexWalls,()=>false).map(w=>w.a))
  const turned=new Set<string>()
  for(const b of index.city.buildings)
    for(const [a,list] of prospectBays.get(b)??[])
      if(!front.has(a)&&list.length>=2)turned.add(String(b.number))
  for(const number of ['182','190','200','224'])assert.ok(turned.has(number),`№${number} side street`)
  // The facade generator draws them, not only the index. It still drops bays
  // over its guessed stair doors and past a shortened facade.
  const front2=new Set(prospectWalls(world.city,walls,()=>false).map(w=>w.a)),drawn=new Set<string>()
  let bays=0,glazed=0
  for(const b of world.city.buildings as Building[]){
    const fronts:Map<Point,{center:number}[]>|undefined=bundledBays.get(b)
    const side=[...fronts??[]].filter(([a])=>!front2.has(a))
    if(!side.length)continue
    const ws=side.map(([a])=>(walls(b) as Wall[]).find(w=>w.a===a)!)
    for(const [k,row] of glazing(b,ws,0).entries())for(const bay of side[k][1]){
      bays++
      if(row.cells[Math.floor(bay.center)]){glazed++;drawn.add(String(b.number))}
    }
  }
  for(const number of ['182','190','200','224'])assert.ok(drawn.has(number),`№${number} side glass`)
  assert.ok(glazed/bays>.5,`drawn ${glazed}/${bays}`)
})

test('every run of bays stands on a paved walk, most with a way to the pavement',()=>{
  const index=new IndexWorld(JSON.parse(readFileSync('data/city.json','utf8')))
  let runs=0,linked=0
  const bare:string[]=[]
  for(const b of index.city.buildings){
    const fronts=prospectBays.get(b)
    if(!fronts)continue
    const plots=shopPaving(index,b)
    for(const [a,list] of fronts){
      const w=indexWalls(b).find(w=>w.a===a)!,angle=Math.atan2(w.end[1]-a[1],w.end[0]-a[0])
      for(const bay of list){
        const ok=plots.some(p=>Math.abs(p.angle-angle)<1e-6&&p.x===a[0]&&p.z===a[1]&&p.start<=bay.center&&p.start+p.width>=bay.center&&p.depth>=2.5)
        if(!ok)bare.push(`${b.id} №${b.number??''} at ${bay.center.toFixed(1)}`)
      }
      if(list.length>1){runs++;if(plots.some(p=>p.link&&p.link.source<0))linked++}
    }
  }
  assert.deepEqual(bare,[])
  // The rest touch the pavement already (2 of 50 stay unlinked: 147, 153).
  assert.ok(linked/runs>.5,`linked ${linked}/${runs}`)
})

test('unsigned bays have contrasting fascia panels at both tiers and never draw lettering',()=>{
  let count=0
  const colors=new Set<number>()
  for(const b of world.city.buildings as Building[]){
    for(const [a,list] of bundledBays.get(b)??[]){
      for(const bay of list){
        assert.equal(bay.name,'')
        assert.equal(bay.unsigned,true)
        const seed=count++
        for(const near of [true,false]){
          const f=new Face(a,[a[0]+100,a[1]],batches())
          f.text=()=>assert.fail(`invented tenant at ${b.id}`)
          const panel=f.panel.bind(f)
          const strips:number[]=[]
          f.panel=(x:number,y:number,w:number,h:number,d:number,color:number)=>{
            if(x===bay.center&&w===bay.width&&y>=2.2&&d>(seed%2?1.31:.49))strips.push(color)
            return panel(x,y,w,h,d,color)
          }
          storefront(f,bay,0,seed,seed%2?2.9:3.4,near)
          assert.equal(strips.length,2)
          assert.notEqual(strips[0],strips[1])
          colors.add(strips[0])
        }
      }
    }
  }
  assert.ok(count>100&&colors.size>=4)
})

test('photographed shop rows retain their dedicated facades and the police entry stays civic',()=>{
  for(const [id,number] of [[60908477,149],[60908481,151],[114432057,159],[52501585,167],
    [112577435,186],[49046997,208],[87150230,214],[163552853,191]]){
    const b=world.city.buildings.find((block:Building)=>block.id===id)
    assert.equal(b?.number,String(number))
    assert.ok(prospectExceptions.has(id),String(number))
    assert.ok(!bundledBays.has(b),String(number))
    if(number===191)assert.equal(b.amenity,'police')
  }
})

test('photographed stone courses stay on street walls through both detailed tiers',async()=>{
  const {avenueStone}=await import('../src/avenueHeritage.ts')
  const photos=['230','232','198','189','187','178','176','141','139']
  const seen:string[]=[]
  for(const b of world.city.buildings as Building[]){
    const edges=b.p.map((_,i)=>i).filter(i=>avenueStone(b.id,i))
    if(!edges.length)continue
    assert.equal(edges.length,1)
    seen.push(b.number!)
    const i=edges[0],a=b.p[i],end=b.p[(i+1)%b.p.length]
    const dx=end[0]-a[0],dz=end[1]-a[1],length=Math.hypot(dx,dz)
    assert.ok(length>30&&Math.abs(dz/dx-.8)<.1,b.number)
    for(const lod of [0,1]){
      let covered=0
      buildBuildings([b],world.height,lod,world.doors).traverse((o:Object3D)=>{
        const mesh=o as Mesh
        if(!mesh.isMesh)return
        const pos=mesh.geometry.getAttribute('position'),bond=mesh.geometry.getAttribute('bond')
        if(bond)for(let k=0;k<bond.count;k+=4){
          if(bond.getZ(k)!==3)continue
          const off=((pos.getX(k)-a[0])*dz-(pos.getZ(k)-a[1])*dx)/length
          if(Math.abs(off)<.05)covered+=bond.getW(k)*.819
        }
        mesh.geometry.dispose()
      })
      assert.ok(covered>length*.65,`№${b.number} lod ${lod}: ${covered} of ${length}`)
    }
  }
  assert.deepEqual(seen.sort(),photos.sort())
})
