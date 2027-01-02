import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Doorway} from '../src/doorways.ts'
import type {Building,Point} from '../src/types.ts'

const house=(id:number):Building=>world.city.buildings.find((b:Building)=>b.id===id)!
const height=(x:number,z:number)=>world.height(x,z)
const lods=[0,1,2] as const
type Sample={along:number;out:number;y:number;h:number;material:string}
function face(id:number,index:number,lod:0|1|2){
  const b=house(id),[x,z]=b.p[index],[a,c]=b.p[(index+b.p.length-1)%b.p.length]
  const len=Math.hypot(a-x,c-z),u=(a-x)/len,v=(c-z)/len
  const axis=([xx,zz]:Point)=>(xx-x)*u+(zz-z)*v
  const group=buildBuildings([b],height,lod,world.doors)
  const pts:Sample[]=[]
  for(const mesh of group.children){
    if(!mesh.isMesh)continue
    const buf=mesh.geometry.attributes.position.array
    for(let i=0;i<buf.length;i+=3){
      const [xx,y,zz]=[buf[i],buf[i+1],buf[i+2]]
      const along=axis([xx,zz]),out=(zz-z)*u-(xx-x)*v
      assert.ok(Number.isFinite(along+out+y))
      if(along>-.005&&along<len+.005&&out>=-.03&&out<2)
        pts.push({along,out,y,h:y-height(xx,zz),material:mesh.material.name})
    }
  }
  return {pts,axis,len}
}

test('No 3 has pale brick above a tall foundation and covered barred cellar lights on both long elevations',()=>{
  const id=118587614
  assert.ok(buildingStyle(house(id)).brick)
  for(const edge of [7,3]){
    const {pts}=face(id,edge,0)
    // The sloped sheet reaches beyond the grille but stays below the cap.
    const sheet=pts.filter(p=>p.material==='plain'&&p.out>.48&&p.out<.82&&p.h>.37&&p.h<.92)
    assert.ok(sheet.length>=12,`edge ${edge}: ${sheet.length} sheet vertices`)
    const lights=pts.filter(p=>p.material==='glass'&&p.h>0&&p.h<.9&&p.out<.17)
    assert.ok(lights.length>=12)
    assert.ok(pts.some(p=>p.material==='paint'&&Math.abs(p.out-.01)<.002&&p.h>1.01))
  }
})

test('both mapped No 3-A doors keep their openings above the paths when the near mesh unloads',()=>{
  const id=118587617,b=house(id)
  for(const lod of lods)for(const [index,point] of [[5,b.entrances![0]],[1,b.entrances![1]]] as const){
    const {pts,axis}=face(id,index,lod)
    const at=axis(point),foot=height(...point)
    const sill=pts.filter(p=>Math.abs(p.along-at)<1.01&&p.material==='glass'&&p.y-foot<.34&&p.y-foot>=-.04)
    assert.ok(sill.length>=2,`lod ${lod} door ${index}: ${sill.length}`)
  }
})

test('No 78 steps up from the embankment in three separately roofed sections, including the distant mesh',()=>{
  for(const lod of lods){
    const rows=[11,9,7].map(index=>{
      const {pts}=face(164447514,index,lod)
      const p=pts.filter(p=>p.material==='glass')
      assert.ok(p.length>40,`lod ${lod} side ${index}`)
      assert.ok(p.every(v=>v.h>.07))
      const high=Math.max(...p.map(v=>v.y))
      assert.ok(pts.some(v=>v.material==='plain'&&v.y>high+.4))
      return high
    })
    assert.ok(rows[1]-rows[0]>4&&rows[2]-rows[1]>4,`lod ${lod} roofline ${rows}`)
  }
})

test('the skyline keeps the same three heights without extending the stepped roof over new surveys',async()=>{
  const {skylineWalls}=await import('../src/riverSkyline.ts')
  const b=house(164447514),sky=skylineWalls([b],height)
  const topRows=new Set([...sky.grid].filter((_,i)=>i%4===3))
  assert.deepEqual([...topRows].sort((a,b)=>a-b),[14,16,20])
  for(const change of [{number:'80'},{levels:21},{height:63},{p:b.p.slice(1)}]){
    const mesh=skylineWalls([{...b,...change}],height)
    assert.equal(new Set([...mesh.grid].filter((_,i)=>i%4===3)).size,1)
  }
})

test('mapped two-storey L-blocks have two hipped ridges just as comparable estimated blocks do',()=>{
  for(const id of [164433970,164433971,164433973]){
    const b=house(id)
    const datum=b.p.reduce((s,p)=>s+height(...p),0)/b.p.length
    const group=buildBuildings([b],height,0,world.doors)
    const ridges=new Set<string>()
    for(const mesh of group.children){
      if(!mesh.isMesh||mesh.material.name!=='plain')continue
      const buf=mesh.geometry.attributes.position.array
      for(let i=0;i<buf.length;i+=3){
        if(Math.abs(buf[i+1]-datum-9.93)<.012)ridges.add([buf[i],buf[i+2]].join('/'))
      }
    }
    assert.equal(ridges.size,4,String(id))
  }
})

test('No 3 steps rise to each door, stop at the two concrete cheeks and leave the lane free',()=>{
  const stairs=world.approaches.filter((a:{buildingId:number})=>a.buildingId===118587614)
  assert.equal(stairs.length,7)
  for(const a of stairs){
    const p=(u:number,d:number):Point=>[a.x+a.u*u-a.v*d,a.z+a.v*u+a.u*d]
    assert.equal(world.wall(...p(0,.57),.3),false)
    for(const s of [-1,1])assert.equal(world.wall(...p(s*.79,1),.2),true)
    assert.equal(world.wall(...p(0,2.2),.3),false)
    for(const [d,n] of [[.54,4],[.84,3],[1.15,2],[1.5,1]]){
      assert.ok(Math.abs(world.ground(...p(0,d))-height(a.x,a.z)-.15*n)<.025,`${a.x},${a.z} step ${n}`)
    }
  }
})

test('mapped doors visible in the common entrance renderer stay open at distance, across the city',()=>{
  const hosts:Building[]=world.city.buildings.filter((b:Building)=>b.entrances?.length)
  const doors=hosts.flatMap(b=>b.entrances!.map(p=>({b,p})))
  const panes=lods.map(lod=>{
    const group=buildBuildings(hosts,height,lod,world.doors)
    const centres:Point[]=[]
    const clinicDoors:Point[]=[]
    const lobbyLeaves:{x:number;z:number;u:number;v:number}[]=[]
    for(const mesh of group.children){
      if(!mesh.isMesh||mesh.material.name!=='glass')continue
      const p=mesh.geometry.attributes.position.array
      for(let i=0;i+11<p.length;i+=12){
        const w=Math.hypot(p[i]-p[i+3],p[i+2]-p[i+5])
        const h=p[i+7]-p[i+1],x=(p[i]+p[i+3])*.5,z=(p[i+2]+p[i+5])*.5
        if(Math.abs(w-1.6)<.003&&Math.abs(h-2.23)<.003)centres.push([x,z])
        // The single leaf at Medvedieva 4 stays on the surveyed wall plane.
        if(Math.abs(w-.81)<.003&&Math.abs(h-1.78)<.003)centres.push([x,z])
        // Civic doors project 1.23 m from the mapped wall. School doors
        // have two 0.9 m leaves instead of a single atlas pane.
        const u=(p[i+3]-p[i])/w,v=(p[i+5]-p[i+2])/w
        // Istorychna 65 has a double glazed door on each of its street walls.
        if(Math.abs(w-2.14)<.003&&Math.abs(h-2.47)<.003)clinicDoors.push([x+v*.054,z-u*.054])
        if(Math.abs(w-1.7)<.003&&Math.abs(h-2.25)<.003)centres.push([x+v*1.23,z-u*1.23])
        if(Math.abs(w-.58)<.003&&Math.abs(h-1.51)<.003)lobbyLeaves.push({x,z,u,v})
        if(Math.abs(w-.745)<.003&&Math.abs(h-1.51)<.003){
          centres.push([x+.45*u,z+.45*v],[x-.45*u,z-.45*v])
        }
      }
    }
    // The medical university uses four leaves across 2.94 m. Only a complete
    // row counts as one mapped entrance, even if the mesh batches reorder panes.
    const bay=2.94/4
    for(const {x,z,u,v} of lobbyLeaves){
      if([1,2,3].every(k=>lobbyLeaves.some(p=>Math.hypot(p.x-x-k*bay*u,p.z-z-k*bay*v)<.003)))
        centres.push([x+1.5*bay*u,z+1.5*bay*v])
    }
    return new Set(doors.filter(({b,p})=>{
      if(b.id===311086644)return clinicDoors.some(([x,z])=>Math.hypot(x-p[0],z-p[1])<.01)
      // At the hospital bend the door projects 336 mm along the outward
      // normal to clear the incoming plinth (qa/facadeClearance.spec.ts).
      if(b.id===1576983056&&p[0]===2606.04&&p[1]===2136.25)
        return centres.some(([x,z])=>Math.hypot(x-p[0]+.336*.730527,z-p[1]+.336*.682884)<.001)
      return centres.some(([x,z])=>Math.hypot(p[0]-x,p[1]-z)<.28)
    }))
  })
  const visible=new Set([...panes[0],...panes[1]])
  const missing=[...visible].filter(d=>!panes[1].has(d)||!panes[2].has(d))
  console.log('Mapped entrance scan',hosts.length,doors.length,panes.map(set=>set.size),visible.size)
  // Fanatska 19 keeps its pre-clinic shell. Its 2025 entrance was the
  // only removed pane at all three distances (see quarter08.spec.ts).
  assert.ok(!hosts.some(b=>b.id===529064384))
  // Samsona 10-А replaced one generic pane with a VARUS shop door.
  // The courtyard blocks use stair bays nearby and ordinary panes farther away.
  const varus=house(195056679)
  const nearDoors=(b:Building):Doorway[]=>buildBuildings([b],height,0,world.doors).userData.doors
  assert.deepEqual(varus.entrances,[[8281.95,7276.5]])
  const shop=nearDoors(varus).filter(d=>d.kind==='shop'&&d.name==='Varus')
  assert.equal(shop.length,1)
  assert.ok(Math.hypot(shop[0].x-8281.95,shop[0].z-7276.5)<1.1)
  for(const set of panes)assert.ok(![...set].some(d=>d.b===varus))
  for(const [id,n] of [[378139146,5],[154159409,7],[840166621,3],[840166620,4],[840166619,4],[162285921,11]]){
    const block=house(id),stairs=nearDoors(block).filter(d=>d.kind==='stair')
    assert.equal(stairs.length,n)
    assert.equal(block.entrances!.length,n)
    for(const [x,z] of block.entrances!)assert.ok(stairs.some(d=>Math.hypot(d.x-x,d.z-z)<.21))
    for(const [lod,set] of panes.entries())
      assert.deepEqual([...set].filter(d=>d.b===block).map(d=>d.p),lod?block.entrances:[])
  }
  // At Zaporizka 4 the ATB door takes the place of one generic glass pane.
  const atb=house(164033378)
  const doorsAtShop=nearDoors(atb)
  assert.equal(doorsAtShop.length,1)
  assert.equal(doorsAtShop[0].name,'АТБ-Маркет')
  assert.equal(doorsAtShop[0].kind,'shop')
  const [[x,z]]=atb.entrances!
  assert.ok(Math.hypot(doorsAtShop[0].x-x,doorsAtShop[0].z-z)<.28)
  for(const set of panes)assert.ok(![...set].some(d=>d.b===atb))
  // Only the middle door on Nasosna changes to a shop. The others keep their panes.
  const row=house(311086789),[first,middle,last]=row.entrances!
  const shopDoors=nearDoors(row).filter(d=>d.kind==='shop')
  assert.equal(shopDoors.length,1)
  assert.ok(Math.hypot(shopDoors[0].x-middle[0],shopDoors[0].z-middle[1])<.28)
  for(const set of panes)assert.deepEqual([...set].filter(d=>d.b===row).map(d=>d.p),[first,last])
  const yard=house(235264257)
  assert.equal(yard.entrances!.length,2)
  for(const [lod,set] of panes.entries())
    assert.deepEqual([...set].filter(d=>d.b===yard).map(d=>d.p),lod?yard.entrances:[])
  assert.deepEqual(panes.map(set=>set.size),[114,292,292])
  assert.equal(visible.size,292)
  for(const id of [49037905,167623488])for(const set of panes)
    assert.deepEqual([...set].filter(d=>d.b.id===id).map(d=>d.p),house(id).entrances,String(id))
  for(const set of panes)assert.deepEqual([...set].filter(d=>d.b.id===311086644).map(d=>d.p),
    [[3419.66,-5160.65],[3427.34,-5176.05]],'clinic 4 tram and Istorychna doors')
  for(const set of panes)assert.ok([...set].some(d=>d.b.id===311086256),'school 46 gated entrance')
  for(const set of panes)assert.ok([...set].some(d=>d.b.id===354865190),'medical university lobby')
  assert.ok([...visible].some(d=>d.b.id===163553742))
  assert.ok([...visible].some(d=>d.b.id===163553721))
  assert.deepEqual([...panes[2]].filter(d=>!visible.has(d)).map(({b,p})=>[b.id,p]),[])
  assert.deepEqual(missing.map(({b})=>b.id),[])
})

test('small homes retain a single threshold even where a pitched roof cannot fit',()=>{
  for(const id of [164447266,164447269,164447290,164441106,164441109]){
    const b=house(id)
    const {levels}=buildingStyle(b)
    assert.equal(levels,1)
    const datum=b.p.reduce((sum,p)=>sum+height(...p),0)/b.p.length
    for(const lod of lods){
      const g=buildBuildings([b],height,lod,world.doors)
      let roof=0,thresholds=0
      for(const m of g.children){
        if(!m.isMesh)continue
        const p=m.geometry.attributes.position.array
        for(let i=0;i<p.length;i+=3){
          if(m.material.name==='plain'&&p[i+1]>datum+4.55)roof++
          if(m.material.name==='glass'&&Math.abs(p[i+1]-height(p[i],p[i+2]))<.3)thresholds++
        }
      }
      // The cut corner at No 28 would leave the rectangular roof beyond
      // the surveyed envelope even without an eave. Keep only the cap.
      if(id===164447266){
        assert.deepEqual(g.userData.flatRoofFallbacks,[id])
        assert.equal(roof,0,`${id} roof ${lod}`)
      }else assert.ok(roof>=4,`${id} roof ${lod}`)
      assert.equal(thresholds,2,`${id} ground door ${lod}`)
    }
  }
})

test('the photographed poplar row by 173 clears both corners, the paved approaches and the traffic lanes',async()=>{
  const {krutVerge}=await import('../src/krutVerge.ts')
  const {pavement,onPaving}=await import('../src/pavement.ts')
  const {streetLimits}=await import('../src/streetPlan.ts')
  const {onShopPlot}=await import('../src/shopPaving.ts')
  const {distance,nearest}=await import('../src/geography.ts')
  const trees=[...world.cells.values()].flatMap(c=>krutVerge(world,c))
  assert.ok(trees.length>=6&&trees.length<=9)
  for(const [i,t] of trees.entries()){
    const [x,z,h,w]=t,p:Point=[x,z]
    const c=world.near(x,z),plan=pavement(world,c),limits=streetLimits(c,world)
    assert.ok(!world.wall(...p,2.2)&&!world.wet(...p))
    assert.ok(!onPaving(plan.walks,...p)&&!onPaving(plan.margins,...p))
    assert.ok(!limits.onWalk(...p)&&!onShopPlot(limits.shops,...p))
    assert.ok(Math.hypot(x-69.09,z+426.61)>18&&h>=10&&h/w>2.7)
    for(const e of c.edges)assert.ok(distance(nearest(...p,e.a,e.b),p)>e.r.w/2+1.25)
    for(const [u,v] of trees.slice(i+1))assert.ok(Math.hypot(u-x,v-z)>3.6)
  }
})

test('the No 3 rolled plinth stops at both jambs instead of crossing the door',async()=>{
  const {Raycaster,Vector3}=await import('three')
  const b=house(118587614)
  const cap=b.p.reduce((sum,p)=>sum+height(...p),0)/b.p.length+1.235
  const group=buildBuildings([b],height,0,world.doors)
  group.updateMatrixWorld(true)
  const stair=world.approaches.find((a:{buildingId:number})=>a.buildingId===b.id)
  const {x,z,u,v}=stair
  const hit=(s:number,y:number)=>{
    const ray=new Raycaster(new Vector3(x+u*s-v,y,z+v*s+u),new Vector3(v,0,-u),0,1.2)
    return 1-ray.intersectObject(group,true)[0].distance
  }
  const inside=hit(.083,cap-.043),outside=hit(1.39,cap-.043)
  assert.ok(Math.abs(inside-hit(.083,cap+.171))<.003,`door protrusion ${inside}`)
  assert.ok(outside>inside+.008)
})

test('the whole lower stair return belongs to the low wing of No 78, with a continuous skin at both setbacks',async()=>{
  const {krutSections,krutWall}=await import('../src/krutTowerPlan.ts')
  const b=house(164447514),parts=krutSections(b,height)!
  assert.equal(parts.length,3)
  const outward=parts.flatMap(part=>part.indices.flatMap((index,i)=>{
    const side=krutWall(parts,part,i)
    if(!side||side.kind==='party')return []
    assert.equal(part.indices[(i+1)%part.indices.length],(index+11)%12)
    return [{index,levels:part.levels,kind:side.kind}]
  }))
  assert.deepEqual(outward.map(s=>s.index).sort((a,b)=>a-b),b.p.map((_,i)=>i))
  assert.equal(outward.find(s=>s.index===2)?.levels,14)
  assert.deepEqual(outward.filter(s=>s.kind==='stair').map(s=>s.index),[1,3,5])
})

test('the north No 3-A block has at least one entrance in the courtyard, on all three meshes',()=>{
  const b=house(118587608)
  assert.ok(!b.entrances?.length)
  for(const lod of lods){
    const {pts,len}=face(b.id,3,lod)
    const bays=pts.filter(p=>p.material==='glass'&&p.out>.18&&p.h<.30&&p.h>0&&Math.abs(p.along-len/2)<.89)
    assert.ok(bays.length>=2,`north 3-A lod ${lod} thresholds ${bays.length}`)
  }
})

test('the plinth of No 3 turns back to the wall under a rounded lip',async()=>{
  const {Raycaster,Vector3}=await import('three')
  const b=house(118587614)
  const cap=b.p.reduce((sum,p)=>sum+height(...p),0)/b.p.length+1.235
  const group=buildBuildings([b],height,0,world.doors)
  group.updateMatrixWorld(true)
  const {x,z,u,v}=world.approaches.find((a:{buildingId:number})=>a.buildingId===b.id)
  const hit=(h:number)=>{
    const ray=new Raycaster(new Vector3(x+u*1.39-v,cap+h,z+v*1.39+u),new Vector3(v,0,-u),0,1.2)
    return 1-ray.intersectObject(group,true)[0].distance
  }
  const depths=[-.077,-.048,-.011,.043,.074].map(hit)
  const [a,c,d,e,f]=depths
  assert.ok(a<c&&c<d&&d>e&&e>f,`roll at 1.39 m from door: ${depths}`)
})

test('Pavlokichkaska 15 has three glazed spans and two brick piers above the street entrances',()=>{
  for(const lod of lods){
    const {pts,len}=face(82509789,2,lod)
    const panes=pts.filter(p=>p.material==='glass'&&Math.abs(p.out-.46)<.002)
    const stairs=pts.filter(p=>p.material==='glass'&&Math.abs(p.out-.79)<.002)
    assert.equal(panes.length,13*12*4)
    assert.equal(stairs.length,13*4*4)
    assert.ok([...panes,...stairs].every(p=>p.h>3))
    for(const x of [len*.25,len*.75]){
      assert.ok(stairs.some(p=>Math.abs(p.along-x)<2))
      assert.ok(panes.every(p=>Math.abs(p.along-x)>2.9))
    }
  }
})
