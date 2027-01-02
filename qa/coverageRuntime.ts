import {MeshBasicMaterial, Mesh} from 'three'
import surveyedRock from '../data/outcrops.json' with {type:'json'}
import {barrows,barrowGrade,stoneCircles} from '../src/barrows.ts'
import {docks} from '../src/docks.ts'
import {civicLabels} from '../src/schoolSites.ts'
import {buildBuildings} from '../src/buildings.ts'
import {centres} from '../src/centrePlan.ts'
import {bespoke} from '../src/institutionPlan.ts'
import {profiles,delegated} from '../src/profiles.ts'
import {BusNetwork} from '../src/busNetwork.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import {GaragePins} from '../src/garagePins.ts'
import {Atlas} from '../src/map.ts'
import {kioskPlans} from '../src/kioskPlans.ts'
import {World} from '../src/geography.ts'
import {Batch} from '../src/street.ts'
import {paintRailEdges} from '../src/railPlatforms.ts'
import {paintCrossing} from '../src/crossings.ts'
import {drawDetails} from '../src/detailStreet.ts'
import {excludedMonuments,formOf,genericMonuments} from '../src/genericMonumentPlan.ts'
import {monuments} from '../src/monumentPlan.ts'
import {streetFittings} from '../src/streetFittings.ts'
import {drawHumps,roadHumps} from '../src/roadHumps.ts'
import {shopfronts} from '../src/storefronts.ts'
import type {City,Point} from '../src/types.ts'

function canvasContext(methods:Record<string,unknown>={}){
  const context:Record<string,unknown>={
    measureText:(name:string)=>({width:name.length*7}),
    createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    ...methods,
  }
  const proxy=new Proxy(context,{get:(obj,key:string)=>obj[key]??(()=>proxy)})
  return proxy
}

function atlasPaths(world:World){
  type Channel='areas'|'buildings'|'roads'
  type Source={channel:Channel;key:string}
  let active:Source|undefined
  let subpaths:{source:Source|undefined;points:number}[]=[]
  const drawn={areas:new Set<string>(),buildings:new Set<string>(),roads:new Set<string>()}
  const labels=new Set<string>()
  function track<T>(channel:Channel,rows:T[],key:(item:T,index:number)=>string){
    const tagged=rows.slice()
    Object.defineProperty(tagged,Symbol.iterator,{value:function*(){
      // Attribute each path to its draw-loop owner. Coincident geometry and
      // holes of neighbouring polygons otherwise produce false matches.
      try{
        for(const [i,item] of rows.entries()){
          active={channel,key:key(item,i)}
          yield item
        }
      }finally{active=undefined}
    }})
    return tagged
  }
  const context=canvasContext({
    beginPath:()=>{subpaths=[]},
    moveTo:()=>{subpaths.push({source:active,points:1})},
    lineTo:()=>{const path=subpaths.at(-1);if(path)path.points++},
    fill:()=>{
      for(const {source,points} of subpaths)if(source&&source.channel!=='roads'&&points>2)
        drawn[source.channel].add(source.key)
    },
    stroke:()=>{
      for(const {source,points} of subpaths)if(source?.channel==='roads'&&points>1)
        drawn.roads.add(source.key)
    },
    fillText:(text:string)=>labels.add(text),
  })
  // Run the actual atlas at street zoom over the whole city. Fixed virtual
  // dimensions remove viewport culling without changing its draw branches.
  const [l,t,r,b]=world.city.bounds
  const atlas=Object.create(Atlas.prototype) as Atlas
  const map={clientWidth:r-l+1024,clientHeight:b-t+1024,getContext:()=>context}
  const city={...world.city,
    areas:track('areas',world.city.areas,(_a,i)=>String(i)),
    buildings:track('buildings',world.city.buildings,b=>String(b.id)),
    roads:track('roads',world.city.roads,r=>String(r.id)),
  }
  // Marks for things to do are not city data, and would hide the names they replace.
  Object.assign(atlas,{garages:new GaragePins(),offers:()=>[],city,map,player:{x:0,z:0,yaw:0,view:0,world},
    selection:world.city.places[0],labels:civicLabels(world.city),
    // Icon names come from sprites, which need a real canvas.
    sprites:{draw:(_:unknown,text:string)=>labels.add(text),width:()=>0},cx:(l+r)*.5,cz:(t+b)*.5,zoom:.5,
    mapSize:{width:r-l+1024,height:b-t+1024},stalls:[...kioskPlans(world.cells.values()).values()]})
  // The game keeps the ground as a picture. Here its strokes are what counts.
  const ground=atlas as unknown as {ground:(g:unknown,x:number,z:number,k:number,radius:number,streets:unknown,mini:boolean)=>void}
  Object.assign(atlas,{cityGround:{draw:(g:unknown)=>ground.ground(g,atlas.cx,atlas.cz,atlas.zoom,Math.hypot(r-l,b-t),{...city,walks:[]},false)}})
  Object.defineProperty(globalThis,'devicePixelRatio',{value:1,configurable:true})
  atlas.render()
  return {buildings:[...drawn.buildings],areas:[...drawn.areas],roads:[...drawn.roads],labels:[...labels]}
}

export function collect(city:City){
  const world=new World(city)
  const cells=[...world.cells.values()],atlas=atlasPaths(world)
  const details=new Map<string,{kind:string;lod:Set<number>;p:Point}>()
  const key=(id:string)=>id.split('#')[0]
  for(const cell of cells)for(const detail of cell.details){
    const id=key(detail.id)
    const row=details.get(id)??{kind:detail.kind,lod:new Set<number>(),p:detail.p[0]}
    // Test each record independently. Another part of the same page can
    // still emit geometry even if this particular draw branch is empty.
    for(const lod of [0,1,2]){
      const batch=new Batch(world.height)
      drawDetails(batch,{...cell,details:[detail]},world,lod,[],[])
      const group=batch.finish(lod===0)
      if(group.children.some(child=>'geometry' in child))row.lod.add(lod)
    }
    details.set(id,row)
  }
  const platformPaint=world.city.areas.flatMap((a,i)=>{
    if(a.use!=='platform')return []
    let segments=0
    const g=canvasContext({lineTo:()=>{segments++}}) as unknown as CanvasRenderingContext2D
    paintRailEdges(g,world,{...world.near(...a.p[0]),areas:[a]})
    return segments?[i]:[]
  })
  const crossings=new Set([...new Set(cells.flatMap(c=>c.crossings))].flatMap(c=>{
    let painted=false
    const g=canvasContext({fillRect:()=>{painted=true}}) as unknown as CanvasRenderingContext2D
    paintCrossing(g,c)
    return painted&&c.id?[c.id]:[]
  }))
  const material=new MeshBasicMaterial()
  const bumps=cells.flatMap(cell=>{
    const ns=roadHumps(world,cell)
    if(!ns.length)return []
    const batch=new Batch(world.height)
    drawHumps(world,cell,batch,material)
    return batch.bins.has(material)?ns.map(n=>n.id):[]
  })
  // Only surveyed concrete blocks retain source IDs. Drainage and yard
  // furniture in the same planner are positioned procedurally.
  const streetBlocks=cells.flatMap(c=>streetFittings(world,c)
    .filter(f=>f.kind==='block').map(f=>f.seed))
  const piers=cells.flatMap(cell=>(cell.decks??[]).flatMap(pier=>{
    const batch=new Batch(world.height)
    docks(world,{...cell,decks:[pier]},batch,2,[])
    const deck=batch.group.getObjectByName('pier-decks')
    return deck instanceof Mesh&&deck.geometry.attributes.position.count>0?[pier.id]:[]
  }))
  const mappedDoors=[...world.doors].flatMap(([building,doors])=>
    (building.entrances??[]).filter(([x,z])=>doors.some(d=>
      d.source==='mapped'&&Math.hypot(d.p[0]-x,d.p[1]-z)<.29)))
  const rockTerrain=surveyedRock.filter(rock=>rock.p.some(([x,z])=>{
    // The survey is an input to a four-metre raster, not a standalone
    // rock mesh. Resolve the corresponding sample in the runtime mask.
    const a=Math.round(x/4)*4,b=Math.round(z/4)*4
    const cell=world.near(a,b),i=a/4-cell.i*32,j=b/4-cell.j*32
    return (cell.stone?.[j*33+i]??0)>0
  })).map(rock=>rock.id)
  const bars=barrows.filter(b=>barrowGrade(b.x,b.z)>0).map(b=>b.way)
  const bridges=[...new Set(world.riverBridges.values())].map(r=>({id:r.road.id,name:r.road.name,p:r.road.p}))

  const buses=new BusNetwork(world,world.signals?.lanes??lanesFor(world.city.roads))
  const busLines=[...new Set(buses.starts.flatMap(stop=>stop.lines.map(line=>line.id).filter(id=>id>0)))]
  const fronts=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat()
    .map(({source})=>"id" in source?{way:source.id,host:b.id}:{node:source.node,host:b.id}))
  const architecture=world.city.buildings.filter(b=>centres.has(b.id)||profiles.has(b.id)||bespoke.has(b.id)||delegated.has(b.id)).map(b=>{
    const lods=[0,1,2] as const
    const lod=lods.filter(level=>{
      const group=buildBuildings([b],world.height,level,world.doors)
      let vertices=0
      group.traverse(object=>{
        if(object instanceof Mesh)vertices+=object.geometry.attributes.position?.count??0
      })
      return vertices>0
    })
    return {id:b.id,lod,delegated:delegated.has(b.id)}
  })
  return {
    atlas, fronts, details:[...details].map(([id,d])=>({id,...d,lod:[...d.lod].sort()})),
    architecture,
    buildings:world.city.buildings.map(({id,p,type,name})=>({id,p,type,name})),
    roads:world.city.roads.map(({id,type,name,p})=>({id,type,name,p:p[0]})),
    areas:world.city.areas,platformPaint,campuses:city.campuses??[],
    items:world.city.items,
    monuments:[...monuments,...genericMonuments.map(m=>({...m,form:formOf(m)}))], excludedMonuments,
    bumps,streetBlocks,mappedDoors,rockTerrain,piers,bars,bridges,busLines,crossings:[...crossings],stoneCircles:stoneCircles.map(s=>s.way),
    treeRows:city.trees?.rows??[], treeNodes:city.trees?.nodes??[],
  }
}
