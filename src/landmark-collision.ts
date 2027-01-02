import {hasTitan,titanBarriers} from './places/scenery/titan.ts'
import {loopWire,mast as loopPole} from './places/scenery/kichkasLoop.ts'
import {groveBarriers,hasGrove} from './places/scenery/dubovyiPlan.ts'
import {quayBarriers} from './places/shore/plan.ts'
import {oakBarriers} from './oakGlade/plan.ts'
import {railBarriers,gate as railGate} from './childRail/plan.ts'
import {chimneyIds,workBarriers} from './works/plan.ts'
import {centreBarriers} from './centre/plan.ts'
import {cityDay} from './cityDay/mode.ts'
import {fairBarriers} from './cityDay/plan.ts'
import {portalBarriers} from './portal/plan.ts'
import {islandBarriers} from './khortytsia/plans.ts'
import {boardFeet,trailBoards} from './khortytsiaTrailPlan.ts'
import {sichStockade} from './sichStockade.ts'
import {academy226,academyStreetFixtures} from './academy226Plan.ts'
import {metalYards10swAnchor,metalYards10swTrees} from './metalYards10swTrees.ts'
import {metalYards15svBuilding,metalYards15svShade} from './metalYards15sv.ts'
import {lobanovBarriers} from './lobanovCourtyardPlan.ts'
import {ownsZlataYard,zlataBarriers} from './zlataYardPlan.ts'
import {gloryBeds} from './gloryPlan.ts'
import {westTrees,droopingTree} from './poliakCanopy.ts'
import {hasPoliakSpan,pierSites,spanPoint,spanEast,spanWest,railEdge} from './poliakSpan.ts'
import {passagePiers,poliakPassages} from './poliakPassagePlan.ts'
import {isFestivalBasin,festivalYaw,festivalHalf,gardenCenter,gardenArcs,gardenRadius} from './civicGardenPlan.ts'
import {lifeSquare,lifeBasin,carvings} from './lifePlan.ts'
import {post,menuEnds,driveAt,bollards} from './restaurantCourt.ts'
import {unityBarriers} from './unityPlan.ts'
import {gateLeafRadius,gatePostRadius,sichGateSites} from './sichGatePlan.ts'
import {monumentBarriers} from './monumentPlan.ts'
import {fortressBarriers} from './labourFortressPlan.ts'
import {planeBarriers,playgroundBarriers} from './labourParkMemory.ts'
import {genericBarriers} from './genericMonumentPlan.ts'
import {riverMastSites,footingWidth} from './riverMastPlan.ts'
import {parkBarriers,parkFountain} from './parkPlan.ts'
import {arcadeId,arcadeColumns} from './arcadePlan.ts'
import {clockAngle} from './boulevard.ts'
import {hallBeds} from './culturePlan.ts'
import {sportsBarriers} from './footballPlan.ts'
import {gymnasiumBarriers} from './gymnasiumPlan.ts'
import {pintaBarriers,pintaFountain} from './pintaPlan.ts'
import {galleryPiers} from './galleryPlan.ts'
import {pavedAtPoliak,basinRadius,aprilKiosk,plantings,squarePosts,plazaBoards} from './aprilPlan.ts'
import {mappedPool,pondOutlet,poolPages} from './basinPlan.ts'
import {climbs,type Climb} from './fenceClimb.ts'
import {inside,key,size} from './geography.ts'
import type {City,Point} from './types.ts'

type Capsule=[a:Point,b:Point,radius:number,bridge:boolean,fence:number]
import {along,axis,midline,outside,roadLevel} from './damba.ts'
import {apronLength,balkaCentre,radius,depth,dishes,fountainAngle} from './labourParkPlan.ts'

function touches(x:number,z:number,a:Point,b:Point,reach:number){
  if(!(reach>0))return false
  const ax=a[0],az=a[1],dx=b[0]-ax,dz=b[1]-az
  const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
  const ox=x-ax-dx*u,oz=z-az-dz*u
  return ox*ox+oz*oz<reach*reach
}

// Landmark collision stays resident independently of its meshes and district pages.
// Include adjacent cells at the boundary so a vehicle cannot straddle a barrier.
export function buildLandmarkObstacles(city:City){
  const cells=new Map<number,Capsule[]>()
  // `fence` is the height of a fence a walker may climb, 0 for the rest.
  function line(a:Point,b:Point,radius:number,bridge=false,fence=0){
    const margin=radius+2
    for(let i=Math.floor((Math.min(a[0],b[0])-margin)/size);i<=(Math.max(a[0],b[0])+margin)/size;i++){
      for(let j=Math.floor((Math.min(a[1],b[1])-margin)/size);j<=(Math.max(a[1],b[1])+margin)/size;j++){
        const id=key(i,j)
        if(!cells.has(id))cells.set(id,[])
        cells.get(id)!.push([a,b,radius,bridge,fence])
      }
    }
  }
  // Street pages swap tree meshes between LODs. The same trunk stays solid
  // during the swap, including for a vehicle straddling two pages.
  if(city.buildings.some(b=>b.id===metalYards10swAnchor)){
    for(const {p,height} of metalYards10swTrees)line(p,p,height*.014)
  }
  // The play-yard trunk must stay solid while street pages change LOD.
  if(city.buildings.some(b=>b.id===metalYards15svBuilding)){
    const {p,height}=metalYards15svShade
    line(p,p,height*.014)
  }
  const local=([x,z]:Point,angle:number)=>(u:number,v:number):Point=>[
    x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)]
  if(city.buildings.some(b=>b.id===428980449)){
    line(...menuEnds,.21)
    const speaker=driveAt(6.5,2.53)
    line(speaker,speaker,.32)
    for(const p of [post,...bollards])line(p,p,p===post?.21:.1)
  }
  for(const {x,z,angle,length} of gloryBeds(city)){
    const point=local([x,z],angle)
    for(const sign of [-1,1]){
      const lamp=point(sign*6.48,0)
      line(lamp,lamp,.13)
      line(point(sign*5.1,-length/2),point(sign*5.1,length/2),.24)
    }
  }
  const basins=poolPages(city)
  for(const item of city.items){
    const {type,p}=item
    if(type==='clock'){
      const toWorld=local(p,clockAngle)
      line(p,p,1.85)
      line(toWorld(-2.66,3.6),toWorld(2.66,3.6),.39)
      for(const side of [-1,1])line(toWorld(side*3.75,1.15),toWorld(side*5.65,1.15),1.12)
    }
    if(type==='fountain'){
      const pool=mappedPool(item)
      if(pool){
        pool.forEach((a,i)=>line(a,pool[(i+1)%pool.length],.11))
        continue
      }
      if(pondOutlet(city,item)){line(p,p,.45);continue}
      if(isFestivalBasin(...p)){
        const pos=local(p,festivalYaw),h=festivalHalf-.45
        // Fill the square as well as its rim so a jump cannot spawn in the bowl.
        for(let i=0;i<=32;i++){
          const v=h*(i/16-1)
          line(pos(-h,v),pos(h,v),.46)
        }
        continue
      }
      if(lifeSquare(...p)){
        line(p,p,lifeBasin)
        // Each carved slab sits on a plinth up to 4 m wide, across its radius.
        for(const {x,z,a} of carvings){
          const u=Math.cos(a)*1.25,v=-Math.sin(a)*1.25
          line([p[0]+x-u,p[1]+z-v],[p[0]+x+u,p[1]+z+v],.9)
        }
        continue
      }
      // Пинта's basin is sized in pintaBarriers.
      if(pintaFountain(...p))continue
      const park=parkFountain(...p)
      if(park!=='cascade')line(p,p,park==='pond'?.45:pavedAtPoliak(...p)?basinRadius:2.53)
    }
  }
  const wing=city.buildings.find(b=>b.id===91461846)
  const link=wing&&poliakPassages.get(wing)
  if(link)passagePiers(link,line)
  const arcade=city.buildings.find(b=>b.id===arcadeId)
  if(arcade?.p.length===10)for(const p of arcadeColumns(arcade.p))line(p,p,.56)
  // The square tree rows remain visible beyond foreground street pages.
  // Keep trunks solid during a page handoff and leave their crowns porous.
  if(city.items.some(i=>i.type==='fountain'&&pavedAtPoliak(...i.p))){
    for(const [x,z,h] of [...plantings,...westTrees])line([x,z],[x,z],h*.017)
    line(droopingTree,droopingTree,.132)
    for(const {p,yaw} of plazaBoards){
      const at=local(p,yaw)
      line(at(-.233,0),at(.233,0),.349)
    }
  }
  for(const {p} of squarePosts(city))line(p,p,.266)
  const gallery=city.buildings.some(b=>b.id===312042971)&&city.buildings.some(b=>b.id===87150230)
  if(gallery){
    // Thin edge capsules follow the taper. A single fat capsule protrudes
    // past the pier and catches walkers in front of the tower.
    for(const ring of galleryPiers)ring.forEach((a,i)=>line(a,ring[(i+1)%ring.length],.047))
  }
  hallBeds(line)
  line(gardenCenter,gardenCenter,gardenRadius)
  for(const arc of gardenArcs)for(let i=1;i<arc.length;i++)line(arc[i-1],arc[i],.92)
  monumentBarriers(line)
  fortressBarriers(line)
  planeBarriers(line)
  // Negative entries index playground surfaces in the packed fence slot.
  // Regular traffic still sees the same solid capsules.
  const surfaces:import('./playClimb.ts').PlayTop[]=[]
  playgroundBarriers((a,b,r,top)=>line(a,b,r,false,top?-surfaces.push(top):0))
  unityBarriers(city.roads,line)
  for(const [a,b] of sichStockade(city).spans)line(a,b,.158)
  for(const board of trailBoards)for(const p of boardFeet(board))line(p,p,.074)
  for(const gate of sichGateSites(city)){
    for(const p of gate.posts)line(p,p,gatePostRadius)
    for(const [a,b] of gate.leaves)line(a,b,gateLeafRadius)
  }
  islandBarriers(city,(a,b,radius,fence)=>line(a,b,radius,false,fence))
  quayBarriers(line)
  if(cityDay)fairBarriers((a,b,radius,fence)=>line(a,b,radius,false,fence))
  centreBarriers(city,(a,b,radius,fence)=>line(a,b,radius,false,fence))
  if(city.buildings.some(b=>b.id===chimneyIds[0]))for(const {a,b,radius} of workBarriers)line(a,b,radius)
  // Test cities are cut-outs. Only a map that holds the station gets its fixtures.
  const [west,north,east,south]=city.bounds??[0,0,0,0]
  if(railGate.p[0]>west&&railGate.p[0]<east&&railGate.p[1]>north&&railGate.p[1]<south)railBarriers((a,b,radius)=>line(a,b,radius))
  if(loopWire(city).length)line(loopPole,loopPole,.3)
  if(hasGrove(city))groveBarriers(line)
  if(hasTitan(city))titanBarriers(line)
  oakBarriers(city,(a,b,radius)=>line(a,b,radius))
  portalBarriers(city,(a,b,radius)=>line(a,b,radius))
  genericBarriers(line)
  for(const mast of riverMastSites.flat())for(const p of mast.feet)line(p,p,footingWidth/2)
  sportsBarriers(line)
  gymnasiumBarriers(line)
  pintaBarriers(line)
  if(ownsZlataYard(city))zlataBarriers(line)
  lobanovBarriers(city,line)
  const academy=city.buildings.find(b=>b.id===academy226)
  if(academy){
    for(const p of academyStreetFixtures(academy).pots)line(p,p,.47)
  }
  parkBarriers(line)
  const basin=local(balkaCentre,fountainAngle)
  for(const [u,,v] of dishes){
    const dish=basin(u,v)
    line(dish,dish,1.47)
  }
  let previous=basin(-radius,0)
  for(let i=1;i<=54;i++){
    const a=i*Math.PI/54
    const next=basin(-radius*Math.cos(a),-depth*Math.sin(a))
    line(previous,next,.36)
    previous=next
  }
  for(const side of [-1,1])line(basin(side*(radius+.36),0),basin(side*(radius+.36),apronLength),.4)
  if(hasPoliakSpan(city)){
    for(const {s,t,sign} of pierSites){
      line(spanPoint(s-.43,t),spanPoint(s+.43,t),1.325)
      line(spanPoint(s,t),spanPoint(s+sign*2.12,t),.71)
    }
    for(const t of [-railEdge,railEdge])line(spanPoint(spanWest,t),spanPoint(spanEast,t),.14)
  }
  // The median and rails use the same cross sections as the rendered deck.
  // Probes without a player height leave the lower road available to route scans.
  for(let s=4;s<779;s+=2.5){
    const t=s+2.5,bridge=s<299&&t>225||s<619&&t>579
    for(const side of [-1,1])line(axis(s,outside(s,side)),axis(t,outside(t,side)),.2,bridge)
    line(axis(s,midline(s)),axis(t,midline(t)),.39,bridge)
  }
  const packed=new Map<number,Float64Array>()
  for(const [id,list] of cells){
    const arr=new Float64Array(list.length*12)
    for(let i=0,k=0;i<list.length;i++,k+=12){
      const [a,b,rad,br,fence]=list[i]
      const ax=a[0],az=a[1],bx=b[0],bz=b[1],dx=bx-ax,dz=bz-az
      arr[k]=Math.min(ax,bx)-rad
      arr[k+1]=Math.max(ax,bx)+rad
      arr[k+2]=Math.min(az,bz)-rad
      arr[k+3]=Math.max(az,bz)+rad
      arr[k+4]=ax
      arr[k+5]=az
      arr[k+6]=dx
      arr[k+7]=dz
      arr[k+8]=dx*dx+dz*dz||1
      arr[k+9]=rad
      arr[k+10]=br?1:0
      arr[k+11]=fence
    }
    packed.set(id,arr)
  }
  const underpasses=city.roads.filter(r=>r.id===351112601||r.id===529062062)
  // Use the rendered shell axes so the roof lip and apron leave the footway open.
  const {center:[kx,kz],along:[ku,kv]}=aprilKiosk,kw=aprilKiosk.width/2,kd=aprilKiosk.depth/2
  const kHalfX=Math.abs(ku)*kw+Math.abs(kv)*kd,kHalfZ=Math.abs(kv)*kw+Math.abs(ku)*kd
  // Traffic, walkers and the camera ask this thousands of times a second.
  // Nothing here allocates, so phones do not pay for it in collector pauses.
  return (x:number,z:number,r:number,height?:number|((x:number,z:number)=>number),climb?:Climb)=>{
    const kdx=x-kx,kdz=z-kz
    if(Math.abs(kdx)<kHalfX+r&&Math.abs(kdz)<kHalfZ+r){
      const a=Math.max(0,Math.abs(kdx*ku+kdz*kv)-kw)
      const b=Math.max(0,Math.abs(kdz*ku-kdx*kv)-kd)
      if(a*a+b*b<r*r)return true
    }
    const id=key(Math.floor(x/size),Math.floor(z/size))
    if(gallery&&x>187&&x<196&&z> -435&&z< -425){
      for(let i=0;i<galleryPiers.length;i++)if(inside(x,z,galleryPiers[i]))return true
    }
    const bRings=basins.get(id)
    if(bRings){
      for(let i=0;i<bRings.length;i++)if(inside(x,z,bRings[i]))return true
    }
    const c=packed.get(id)
    if(!c)return false
    let resolved:number|undefined
    for(let k=0;k<c.length;k+=12){
      if(x<c[k]-r||x>c[k+1]+r||z<c[k+2]-r||z>c[k+3]+r)continue
      const reach=r+c[k+9]
      if(!(reach>0))continue
      const ax=c[k+4],az=c[k+5],dx=c[k+6],dz=c[k+7]
      let ox:number,oz:number
      if(dx===0&&dz===0){
        ox=x-ax;oz=z-az
      }else{
        let u=((x-ax)*dx+(z-az)*dz)/c[k+8]
        if(u<0)u=0
        else if(u>1)u=1
        ox=x-ax-dx*u;oz=z-az-dz*u
      }
      if(ox*ox+oz*oz>=reach*reach)continue
      const fence=c[k+11]
      if(fence<0){
        if(!climb?.play)return true
        const surface=surfaces[-fence-1]
        if(climb.play.accepts(typeof surface==='number'?surface:surface(x,z),ox*ox+oz*oz<=c[k+9]**2))continue
        return true
      }
      if(climbs(climb,fence))continue
      if(!c[k+10])return true
      // Resolve lazy height callback only on bridge-deck capsules (<0.1% of calls).
      const h=typeof height==='function'?(resolved??=height(x,z)):height
      if(h!==undefined){
        if(h>=roadLevel(along(x,z))-2)return true
      }else{
        let inUnderpass=false
        for(let u=0;u<underpasses.length&&!inUnderpass;u++){
          const road=underpasses[u],p=road.p,reachU=road.w/2+r
          for(let j=1;j<p.length;j++){
            if(touches(x,z,p[j],p[j-1],reachU)){inUnderpass=true;break}
          }
        }
        if(!inUnderpass)return true
      }
    }
    return false
  }
}
