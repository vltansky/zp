import {trailVerges} from './khortytsia/verges.ts'
import {onDkCourt} from './groundGrid.ts'
import {academyFurniture} from './academy226Furniture.ts'
import {drawLobanovCourtyards} from './lobanovCourtyard.ts'
import {gagarina129Crowns,gagarinaBirches} from './gagarina129Plan.ts'
import {drawZlataYard} from './zlataYard.ts'
import {damYards13Trees} from './damYards13Court.ts'
import {damYards02Planting} from './damYards02Garden.ts'
import {nearStem} from './stemClearance.ts'
import {metalYards15svBuilding,metalYards15svShade} from './metalYards15sv.ts'
import {metalurhiv22FarTrees} from './gagarinYardsSector10Plan.ts'
import {metalYards10swAnchor,metalYards10swTreesAt} from './metalYards10swTrees.ts'
import {quarter03Trees} from './quarter03.ts'
import {quarter08Crowns} from './quarter08.ts'
import {quarter24Crowns} from './quarter24.ts'
import {quarter18Crowns} from './quarter18.ts'
import {quarter21Crowns} from './quarter21.ts'
import {lyceum79Spruces,sobornyi155Crowns} from './quarter20.ts'
import {fishCourt} from './sobornyiYard.ts'
import {quarter22Cell,quarter22Crowns} from './quarter22.ts'
import {dovzhenkoTrees} from './gagarinYardsCourtPlan.ts'
import {quarter19Crowns} from './quarter19.ts'
import {collegePlanters,collegeYardTrees} from './collegeGrounds.ts'
import {yard71} from './edu/threeSchoolPlans.ts'
import {alefGarden,primaryTrees} from './alefGarden.ts'
import {osnovaTrees} from './edu/osnovaPlan.ts'
import {osnovaYard} from './edu/osnovaYard.ts'
import {collegeGarden} from './collegeGarden.ts'
import {damYardsFlowers,damYardsPassportCurb} from './damYards.ts'
import {damYards02Trees,damYards05Trees,damYards07Trees,damYards09Trees} from './damYardsPlan.ts'
import {damYards12Trees} from './damYards12Plan.ts'
import {damYards27Trees} from './damYards27Plan.ts'
import {damYards17Trees} from './damYards17Plan.ts'
import {nearVergeTree} from './vergeCrowns.ts'
import {roadsideSpecies} from './streetSpecies.ts'
import {squareMast} from './aprilPlan.ts'
import {plazaLight} from './squareFixtures.ts'
import {besideAvenue,plantedTrees} from './avenueTrees.ts'
import {krutVerge} from './krutVerge.ts'
import {onPoliakSpan} from './poliakSpan.ts'
import {nearPool} from './basinPlan.ts'
import {playTrees,trehubenkaCourtCanopy} from './playTrees.ts'
import {unionTrees} from './unionTrees.ts'
import {parkPockets} from './parkPaving.ts'
import {metalYardTerraces} from './metalYards.ts'
import {collegeTrees} from './collegeVerge.ts'
import {columnWidth,crownSites,openCrown,yardStem} from './crownPlacement.ts'
import {fieldMemorials} from './fieldMemorials.ts'
import {stoneSites} from './stoneSites.ts'
import {memorialTrees,dedication} from './memorialTrees.ts'
import {streetFurniture} from './yardFurniture.ts'
import {drawHumps} from './roadHumps.ts'
import {marketWalk} from './marketWalk.ts'
import {drawBazaars} from './bazaars.ts'
import {drawKerb} from './kerbDetail.ts'
import {kerbStones} from './kerbRun.ts'
import {allowsKerbParking} from './parking.ts'
import {avenueStreet} from './avenueStreet.ts'
import {forecourtSeats,restaurantCourt,shrubs as restaurantShrubs} from './restaurantCourt.ts'
import {streetLimits,streetPlan} from './streetPlan.ts'
import {instituteSeats,instituteEdge} from './instituteCourt.ts'
import {instituteId,instituteTrees} from './institutePlan.ts'
import {benchAngle} from './benchPlan.ts'
import {drawBench} from './benches.ts'
import {stampGrove,stampTree} from './streetTree.ts'
import {boulevardCanopy} from './boulevardCanopy.ts'
import {isParkWalk,parkWalks,clearParkPlanting} from './parkWalks.ts'
import {lifeBasket,onMayakovsky} from './lifePlan.ts'
import {lens,localLamp} from './lampGlow.ts'
import {drawTramTies,roadsideLights} from './tramSupports.ts'
import {tramAt} from './tramPlan.ts'
import {ownsDeck,railAndDeck} from './bridgeDeck.ts'
import {railCrossingCut} from './railCrossings.ts'
import {outcrops} from './outcrops.ts'
import {docks} from './docks.ts'
import {beach} from './beach.ts'
import {tramStreet,concreteMaps} from './tramStreet.ts'
import {paintedSteel} from './porchPaint.ts'
import {sleeve,paintSleeves} from './lampSleeve.ts'
import {lampSite} from './trolleySupports.ts'
import type {Stem} from './woodland.ts'
import {thickets} from './thickets.ts'
import {frontPlants} from './frontPlants.ts'
import {flowerbeds,hangingPetunias} from './flowerbeds.ts'
import {inBed,blocksTufts} from './plantingPlan.ts'
import {crossingCut,onPaving} from './pavement.ts'
import {looseRoad} from './roadFinish.ts'
import {courtLights,islandSeats,island,vergeTrees,yard} from './islandCourt.ts'
import {poolSeats,collegeSeat,campusSeats,courtSeats} from './siteSeats.ts'
import {avenueLight,drawOverhead} from './trolleyStreet.ts'
import {inCrossing} from './crossings.ts'
import {pedestrianSign,signSites} from './crossingSigns.ts'
import {decodeCrowns,streetCrown,treeForm,Species,type Setting} from './treeSurvey.ts'
import {drawDetails,streetLife} from "./detailStreet.ts"
import {forecourt} from './culturePlan.ts'
import {frontCourt} from './civicPlan.ts'
import {along,across,midline,damName} from './damba.ts'
import {poliakStreet} from './poliakStreet.ts'
import {undergrowth,canopy,tended} from './canopy.ts'
import {cars,isReleased,parkedRow,vergeCars,type Parked} from './vehicle.ts'
import * as T from 'three'
import {World,random,size,key,distance,inArea,isRail,isDrive,nearest,type Cell} from './geography.ts'
import type {Point,Seat} from './types.ts'
import {paved} from './surface.ts'
import {leaves,upright} from './foliage.ts'
import {schoolTrees} from './gymnasiumPlan.ts'
import {pintaGarden} from './pintaGrounds.ts'
import {uploadOnce} from './uploadOnce.ts'
import {device} from './deviceProfile.ts'
import {Batch,box,metal,plane,up,type Blocker} from './streetBatch.ts'
export {Batch,type Blocker}
const groves=[
  ...collegeTrees,
  // Trunks flank the two pedestrian lanes. Keep the route across the
  // front lawn to the left-hand porch clear of the crowns' lower branches.
  ...[-28,-21,-13,-7,8,15,21,29].map((s,i)=>[
    ...yard71(s,3.3+i%3),12+i%4,Species.linden,4.1+i%2
  ]),
  [1076,785,10,Species.maple,3],[1066,775,13,Species.linden,4],
  [1088,758,11,Species.linden,3],[1094,766,13,Species.chestnut,4],
  [925.1,964.6,6.2,Species.fir],[927,966.4,1.3,Species.fir],
  [929.6,969.3,1.1,Species.fir],[930.6,970.1,1.4,Species.fir],
  ...instituteTrees,
  // The photographed trunks are on the lawn behind the railing. Keep the
  // boulevard footway clear. Individual stems and heights remain estimates.
  [952,1036,11,1],[962.8,1003.8,7.8,0],[943.6,1028.1,12.1,1,4.91],[947.5,1022.8,12.9,1,4.06],
  [954.4,1014.6,13.1,1,5.2],[956.45,1011.46,12,1,4.9],
  [938,191,8,4],[975,216,6,4],[942.4,182.4,9,1],
  [952.34,189.16,10.4,1],[978,208.7,8.6,1],[979.9,212.8,7.6,1],
  ...collegePlanters.map(({p,tree:h})=>[...p,h,0,h*.28]),
  ...collegeYardTrees,
  ...osnovaTrees,
  ...primaryTrees,
  // The rear court canopy sits beside the walks, outside the field.
  [895.3,981.5,8.9,1,3.2],[904.8,985.1,8.2,1,3],[926,963.8,9.2,1,3.7],
  [363,915,12,0],[385,911,9,1],[392,927,12,3],[361,927,11,1]]
const lampGlobe=new T.SphereGeometry(.5,9,6)
const pole=new T.CylinderGeometry(.5,.5,1,10)
const castStone=new T.MeshStandardMaterial({...concreteMaps,roughness:.94,normalScale:new T.Vector2(.36,.36)})
const paintedPost=paintSleeves(paintedSteel())
const footings=[sleeve(false),sleeve(true)]
const uprightPost=new T.Quaternion()
const kerbConcrete=castStone.clone()
kerbConcrete.vertexColors=true
// Sample different areas of the same concrete scan along a run. Instance
// positions keep colour and normal detail aligned across page rebuilds.
kerbConcrete.customProgramCacheKey=()=>'kerb-concrete'
kerbConcrete.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    #ifdef USE_INSTANCING
      vec2 offset=fract(instanceMatrix[3].xz*vec2(.713,.437));
      vMapUv=vMapUv*.67+offset;
      vNormalMapUv=vMapUv;
    #endif
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 baseTint=diffuseColor.rgb;
    #include <map_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,baseTint*vec3(.34,.33,.31),.4);
  `)
}

function verge(){
  const c=document.createElement('canvas');c.width=256;c.height=128
  const g=c.getContext('2d')!,r=random(635)
  // Narrow roots and tapered margins keep a tuft legible from overhead.
  for(let j=0;j<12;j++){
    const root=53+154*r(),height=(.79+r()*.21)*(1.16-Math.abs(root-128)/105)
    for(let i=0;i<11;i++){
      const x=root+r()*8-4,y=126-(34+r()*68)*height,lean=(x-128)*.45+(r()-.5)*44
      const grad=g.createLinearGradient(0,126,0,y)
      grad.addColorStop(0,'#484b31');grad.addColorStop(.58,['#85914b','#a5ab62','#92a04c','#758248'][j%4]);grad.addColorStop(1,'#c4c680')
      g.fillStyle=grad;g.beginPath();g.moveTo(x,128);g.quadraticCurveTo(x+lean*.15,y+10,x+lean,y)
      g.quadraticCurveTo(x+lean*.15+3,y+17,x+3,128);g.fill()
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  const m=new T.MeshLambertMaterial({map:t,alphaTest:.32,side:T.DoubleSide})
  m.customProgramCacheKey=()=>'upright-grass'
  m.onBeforeCompile=upright
  return m
}
const tufts=verge()
// One sign per street name stays for the session, up to 588 names. A
// handheld draws them at half size: 87 KB of GPU memory each instead of 350.
const signs=new Map<string,T.Material>()
const signScale=device.mobile?.5:1
function sign(text:string){
  if(!signs.has(text)){
    const c=document.createElement('canvas');c.width=512*signScale;c.height=128*signScale
    const g=c.getContext('2d')!
    g.scale(signScale,signScale)
    g.fillStyle='#f4f1dd';g.fillRect(0,0,512,128);g.fillStyle='#16466c';g.fillRect(6,6,500,116)
    g.fillStyle='white';g.font='bold 54px Arial';g.textAlign='center'
    g.fillText(text.replace('вулиця ','вул. '),256,82,474)
    const t=uploadOnce(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,device.anisotropy)
    signs.set(text,new T.MeshStandardMaterial({map:t,side:T.DoubleSide}))
  }
  return signs.get(text)!
}
export function* street(w:World,c:Cell,lod:number,blocks:Blocker[],lamps:T.Vector3[],plan=streetPlan(w,c,lod),batch=new Batch(w.height)) {
  const near=lod===0
  const x0=c.i*size,z0=c.j*size
  const rnd=random(key(c.i,c.j)),inside=(x:number,z:number)=>x>=x0&&x<x0+size&&z>=z0&&z<z0+size
  const avoid=(x:number,z:number,margin:number)=>w.city.places.some(p=>distance([x,z],nearest(x,z,p.p,p.target))<margin)
  const roadway=(x:number,z:number,margin:number)=>c.edges.some(e=>isDrive(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+margin)
  const stems:Stem[]=[],avenue:Stem[]=[]
  const setting=(x:number,z:number,row:boolean):Setting=>row||roadway(x,z,7)?'street':c.areas.some(a=>(a.type==='wood'||a.type==='park')&&inArea(x,z,a))?'wood':'yard'
  const guess=(x:number,z:number,h:number,d:number)=>treeForm('unknown',Math.round(x*917+z*311),setting(x,z,false),h,d)
  const tree=(x:number,z:number,h:number,species:number,clearance=0,diameter?:number,column=0,scenery=false)=>{
    // Beside Sobornyi only the survey plants trees.
    if(!besideAvenue(c.edges,x,z))plant(x,z,h,species,clearance,diameter,column,scenery)
  }
  const plant=(x:number,z:number,h:number,species:number,clearance=0,diameter?:number,column=0,scenery=false)=>{
    if(onDkCourt(x,z)||roadway(x,z,.65)||nearPool(w.city,x,z))return
    // A separate seed keeps silhouettes and tints stable across page reloads.
    const style=random(Math.round(x*1319+z*3137))
    const y=w.height(x,z)-(h<3?h*.16:0),a=style()*3.14,brightness=.65+style()*.39
    const tint=new T.Color(brightness,brightness*.95,brightness*(.72+style()*.23))
    if(species===3)tint.multiply(new T.Color(.48+style()*.21,.52+style()*.13,.94))
    const spread=.79+style()*.21
    const crown=h-clearance
    const narrow=species===Species.poplar
    // Touching poplars merge into one wide peak; the tree itself stays a column.
    const width=column||(diameter?narrow?Math.min(h*.36,Math.max(diameter,h*.2)):Math.max(diameter,h*.49)*1.13:crown*(species===4?.69:narrow?.3:species===1?.86:.98))
    if(!column&&c.woodland&&clearance&&(species<3||species>4&&!narrow)&&h>=7)avenue.push([x,z,h,width])
    if(diameter&&!clearance&&c.woodland){
      stems.push([x,z,h,width])
      if(c.stone||c.areas.some(r=>r.type==='wood'&&inArea(x,z,r))
        ||c.water.some(hit=>hit(x+16,z)||hit(x-16,z)||hit(x,z+16)||hit(x,z-16))){
        const light=.72+style()*.28
        tint.multiply(new T.Color(light*.82,light,light*1.09))
      }
    }
    // The shoots fill about .37 of the nominal width on each side, so a row
    // surveyed as touching stood apart. Open kerbside crowns up to the survey.
    const open=diameter&&clearance&&!column&&!narrow&&species!==Species.fir&&!scenery
    stampTree(batch,w,blocks,lod,{x,y,z,h,a,clearance,column,diameter,scenery,species,tint,width:open?openCrown(w,c.edges,x,z,width):width,spread})
  }
  for(const [i,[x,z]] of restaurantShrubs.entries())if(inside(x,z))tree(x,z,1.78+.31*(i%4),4)
  const courtyard=c.i===1&&c.j===-2
  // Test the same three discs as the parked car collider, including
  // the clearance for a pedestrian walking along a shop approach.
  const blocksShop=(x:number,z:number,dx:number,dz:number)=>plan.shops.some(({link})=>link&&
    [-1.37,0,1.37].some(k=>{
      const u=x+dx*k,v=z+dz*k
      return distance([u,v],nearest(u,v,link.from,link.to))<.92+.32+.05
    }))
  const {onWalk,onPlatform}=streetLimits(c,w,plan.shops)
  const addTree=(x:number,z:number,h:number,species:number,diameter?:number,row=false,column=0,yard=false)=>{
    if(restaurantCourt(x,z))return
    // A canopy peak can overhang a surfaced walk just as it can a
    // centreline. The displaced stem still has to clear both surfaces.
    if(diameter&&(onPaving(plan.walks,x,z)||nearPool(w.city,x,z)))return 'clipped'
    if(onWalk(x,z)||courtyard&&vergeTrees.some(([u,v])=>Math.hypot(x-u,z-v)<3.6))return
    if(groves.some(([a,b])=>(x-a)**2+(z-b)**2<30)||schoolTrees.some(([a,b])=>(x-a)**2+(z-b)**2<30))return
    // A row of low firs borders each fountain. Avoid broadleaf crowns
    // generated on the approaches or on the median between the towers.
    const underPlayTree=diameter&&playTrees(w,c).some(p=>p[0]===x&&p[1]===z)
    if(c.covers.some(r=>{
      if(r.kind==='pitch'||r.kind==='playground')return !underPlayTree&&inArea(x,z,{type:r.kind,p:r.p})
      return distance([x,z],r.p[0])<(r.kind==='signal'?5.7:r.kind==='gate'?3.2:3.55)
    }))return
    const u=along(x,z)
    if(u> -13&&u<890&&Math.abs(across(x,z)-midline(u))<22)return
    if(u>565&&u<635&&Math.abs(across(x,z))<65)return
    if(forecourt(x,z,row))return
    if(x>12&&x<87&&z> -476&&z< -423)return
    if(x>50&&x<265&&z> -513&&z< -332&&Math.abs(.776*(z+462)-.632*(x-98))<21)return
    if(frontCourt(x,z)||tended(x,z)||paved(x,z)||Math.hypot(x-474,z+111)<13||clearParkPlanting(x,z)||avoid(x,z,h*.47)||w.wet(x,z))return
    // An estimated yard fence runs around a real trunk; it never removes one.
    if(!column&&!yard&&w.wall(x,z,h*.22,undefined,false,undefined,false))return 'clipped'
    if(c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+.85))return 'clipped'
    if(c.areas.some(a=>['pitch','parking','sand','pedestrian'].includes(a.type)&&inArea(x,z,a)
      &&!(a.type==='sand'&&diameter&&a.woodedShore)
      &&!(a.type==='pitch'&&underPlayTree)
      &&(a.type!=='pedestrian'||!inBed(c.areas,x,z)&&
        !(diameter&&parkPockets(w,c).some(p=>p[0]===x&&p[1]===z)))))return
    const recovered=!!diameter&&w.recoveredTrees.has(x+','+z)
    if(column)tree(x,z,h,species===Species.fir?Species.linden:species,2.45,diameter,column)
    else if(diameter&&(underPlayTree||row||recovered||roadway(x,z,6.5))){
      const {clearance,width}=streetCrown(h,diameter,species,row,recovered)
      tree(x,z,h,species,clearance,width)
    }else tree(x,z,h,species,0,diameter)
    return 'placed'
  }
  // No random or fixed-interval roadside planting. Absent survey data means
  // no inferred trees; mapped stems and authored groves remain independent.
  yield
  // The outside strip has no gameplay or collision ownership, even when
  // the camera is close enough to request foreground geometry.
  if(c.outerCrowns)for(const [x,z,h,d] of decodeCrowns(c.i,c.j,c.outerCrowns)){
    if(onPaving(plan.walks,x,z)||onPaving(plan.margins,x,z))continue
    tree(x,z,h,treeForm('unknown',Math.round(x*917+z*311),'wood',h,d),2.6,d,0,true)
  }
  const shifted:Point[]=[]
  const narrow:[Point,number,number,number][]=[]
  const grove=stampGrove(batch,w,c,blocks,lod)
  let trees=0
  if(c.crowns)for(const crown of decodeCrowns(c.i,c.j,c.crowns)){
    const [x,z,h,diameter]=c.i===12&&c.j===7?dovzhenkoTrees.get(crown[0]+','+crown[1])??crown:crown
    if(++trees%6===0)yield
    if(grove?.replaces(x,z)||besideAvenue(c.edges,x,z))continue
    const row=c.treeRows?.find(r=>r.p.some((p,i)=>i>0&&distance([x,z],nearest(x,z,r.p[i-1],p))<3.6))
    const seed=Math.round(x*917+z*311)
    const species=(row?undefined:roadsideSpecies(c.edges,x,z,h,seed))??treeForm(row?.form??'unknown',row?row.id:seed,setting(x,z,!!row),h,diameter)
    const stem=!row&&w.wall(x,z,h*.22,undefined,false,undefined,false)?yardStem(w,c,x,z,h):undefined
    if(stem&&!shifted.some(q=>distance(q,stem)<2)&&addTree(...stem,h,species,diameter,false,0,true)==='placed'){shifted.push(stem);continue}
    // Keep mapped rows and previously corrected stems fixed. Only a
    // collision with a wall, rim or path permits inferring a different trunk.
    if(addTree(x,z,h,species,diameter,!!row)!=='clipped'||row||h<7||w.recoveredTrees.has(x+','+z))continue
    let alternate:Point|undefined
    for(const p of crownSites(w,c,x,z,diameter,shifted)){
      if(onPlatform(...p)||onPaving(plan.margins,...p))continue
      if(addTree(...p,h,species,diameter)==='placed'){shifted.push(p);alternate=undefined;break}
      if(!alternate&&h>=10&&roadway(...p,8)&&columnWidth(w,...p,h))alternate=p
    }
    if(alternate)narrow.push([alternate,h,diameter,species])
  }
  // The primary pass owns all broad crowns. Reserve their final positions
  // before fitting narrow silhouettes, including across neighbouring peaks.
  for(const [p,h,diameter,species] of narrow){
    if(shifted.some(q=>distance(p,q)<3.3))continue
    const width=columnWidth(w,...p,h)
    if(width&&addTree(...p,h,species,diameter,false,width)==='placed'){
      shifted.push(p)
    }
  }
  for(const row of c.treeRows??[])for(const [x,z,h,d] of row.stems){
    if(inside(x,z))addTree(x,z,h,treeForm(row.form,row.id,'street',h,d),d,true)
  }

  for(const [x,z,h,width] of krutVerge(w,c)){
    if(shifted.some(q=>distance([x,z],q)<3.3))continue
    addTree(x,z,h,treeForm('unknown',Math.round(x*917+z*311),'street',h,width),width,true,width)
  }
  if(c.i>=5&&c.i<=6&&c.j>=0&&c.j<=1){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter19Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||paved(x,z)||w.wall(x,z,1.2)||
        roadway(x,z,1.1)||surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.8))continue
      tree(x,z,h,guess(x,z,h,width),2.5,width)
    }
  }
  if(c.i>=6&&c.i<=7&&c.j>=-1&&c.j<=0){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter18Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||
        surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.8)||
        shifted.some(([u,v])=>Math.hypot(x-u,z-v)<3.8))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i>=7&&c.i<=10&&c.j>=2&&c.j<=5){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter21Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||
        surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.8)||
        shifted.some(([u,v])=>Math.hypot(x-u,z-v)<3.8))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i>=18&&c.i<=20&&c.j>=11&&c.j<=13){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of gagarina129Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||
        surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.8)||
        shifted.some(([u,v])=>Math.hypot(x-u,z-v)<3.8))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i===19&&c.j===12)for(const [x,z,h,width] of gagarinaBirches){
    // The 2016 trunks stand in the grass, apart from the recovered crowns.
    if(!w.wall(x,z,.9)&&!blocks.some(([u,v])=>Math.hypot(x-u,z-v)<2))tree(x,z,h,Species.birch,3.35,width)
  }
  for(const [x,z,h,d,form] of damYards07Trees(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards05Trees(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards13Trees(c.i,c.j))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards02Trees(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards02Planting(c.i,c.j)?.crowns??[])addTree(x,z,h,form,d,true)
  for(const [x,z,h,d] of quarter03Trees(c)){
    if(!nearStem(w,x,z,3.8)&&shifted.every(p=>distance(p,[x,z])>=3.8))addTree(x,z,h,guess(x,z,h,d),d,true)
  }
  for(const [x,z,h,d,form] of damYards09Trees(c))addTree(x,z,h,form,d,true)
  for(const {p:[x,z],height,width} of metalurhiv22FarTrees(c)){
    if(!nearStem(w,x,z,3.4))addTree(x,z,height,0,width,true)
  }
  const sector10Trees=metalYards10swTreesAt(c)
  if(sector10Trees.length&&w.city.buildings.some(b=>b.id===metalYards10swAnchor)){
    for(const {p:[x,z],height,diameter,form} of sector10Trees){
      const crown=streetCrown(height,diameter,form,true,false)
      tree(x,z,height,form,crown.clearance,crown.width)
    }
  }
  if(c.i===3&&c.j===-3&&w.city.buildings.some(b=>b.id===metalYards15svBuilding)){
    const {p:[x,z],height,diameter}=metalYards15svShade
    const crown=streetCrown(height,diameter,0,true)
    tree(x,z,height,0,crown.clearance,crown.width)
  }
  for(const [x,z,h,d,form] of damYards12Trees(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards27Trees(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,d,form] of damYards17Trees(c))addTree(x,z,h,form,d,true)
  if(quarter22Cell(c.i*size,c.j*size,size)){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter22Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||
        surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<4.1)||
        shifted.some(([u,v])=>Math.hypot(x-u,z-v)<4.1))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i>=5&&c.i<=7&&c.j>=1&&c.j<=3){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    // The street photo identifies these as spruces. Keep their crowns
    // even where the broadleaf recovery pass skips the school grounds.
    for(const [x,z,h,width] of lyceum79Spruces)
      if(inside(x,z)&&!paved(x,z)&&!w.wall(x,z,1.2))tree(x,z,h,4,0,width)
    for(const [x,z,h,width] of sobornyi155Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.2))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i>=-7&&c.i<=-5&&c.j>=-8&&c.j<=-7){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter08Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.7))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  if(c.i>=11&&c.i<=13&&c.j>=3&&c.j<=5){
    const surveyed=c.crowns?[...decodeCrowns(c.i,c.j,c.crowns)]:[]
    for(const [x,z,h,width] of quarter24Crowns){
      if(!inside(x,z)||nearVergeTree(x,z,3.8)||
        surveyed.some(([u,v])=>Math.hypot(x-u,z-v)<3.7)||
        shifted.some(([u,v])=>Math.hypot(x-u,z-v)<3.7))continue
      addTree(x,z,h,guess(x,z,h,width),width,true)
    }
  }
  for(const [x,z,h,d,form] of trehubenkaCourtCanopy(c))addTree(x,z,h,form,d,true)
  for(const [x,z,h,form,clearance] of unionTrees(w,c))tree(x,z,h,form,clearance)
  metalYardTerraces(w,c,batch,lod)
  fieldMemorials(batch,w,c,near,blocks)
  stoneSites(batch,w,c,near,blocks)
  for(const t of memorialTrees(w,c)){
    tree(t.x,t.z,t.h,1,1.48,1.38)
    if(near)dedication(batch,blocks,t,w.height(t.x,t.z))
  }
  for(const {x,z,h,species,diameter} of boulevardCanopy(w,c)){
    if(onWalk(x,z)||onPlatform(x,z))continue
    tree(x,z,h,species,3.25,diameter)
  }
  frontPlants(batch,c,w,lod,blocks)
  for(const patch of plan.low)undergrowth(batch,w,leaves,patch,near)
  const links=c.edges.filter(e=>e.r.footway==='crossing')
  yield
  for(const {yaw,stones,yard,paint} of plan.strips){
    for(const [p,q] of stones){
      const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,len=distance(p,q)
      const h=w.height(...p),k=w.height(...q)
      const rot=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(k-h,len),'YXZ'))
      const color=[0x837e76,0x7a766c,0x726d66,0x817d70][Math.floor(x*11+z*3)&3]
      if(yard){
        const mix=Math.sin(71*x+233*z),tone=1.22+.23*mix+.31*Math.cos(x+z*.7)
        const tint=paint===undefined?new T.Color(tone*.83,tone,tone*1.39):new T.Color(paint).multiplyScalar(1.85)
        batch.stamp(box,castStone,x,(h+k)*.5,z,Math.hypot(len,k-h)-.012,.157+mix*.018,.154,rot,tint)
        if(near)batch.shadow(x,(h+k)*.5,z,len*1.65,.46,yaw)
      }else batch.stamp(box,metal,x,(h+k)*.5,z,len-.022,.098,.118,rot,color)
    }
  }
  function grass(x:number,z:number,d:number,lowered=false,rotation?:number){
    // The home block uses separately surveyed planting. Generic tufts
    // can sprout from paved entrances and the school lane.
    if(Math.hypot(x+9,z+148)<43)return
    if(restaurantCourt(x,z)||forecourt(x,z)||frontCourt(x,z)||paved(x,z)||clearParkPlanting(x,z)||c.edges.some(o=>distance([x,z],nearest(x,z,o.a,o.b))<o.r.w/2+1.1))return
    // Consume the same seeded samples even where a ramp suppresses a tuft.
    // Otherwise one crossing changes unrelated cars and grass on the entire tile.
    const angle=rotation??rnd()*3.14
    if(w.approaches.some(a=>a.paved(x,z)))return
    if((x-fishCourt.x)**2+(z-fishCourt.z)**2<(fishCourt.apron+.35)**2)return
    if(blocksTufts(c.areas,x,z))return
    if(c.covers.some(r=>r.play&&inArea(x,z,{type:r.kind,p:r.p})))return
    if(!lowered&&!tramAt(c,x,z)&&!onPlatform(x,z)&&!onWalk(x,z)&&!onPaving(plan.walks,x,z)&&!onPaving(plan.margins,x,z))batch.stamp(plane,tufts,x,w.height(x,z)+.13*d,z,d,.37*d,1,new T.Quaternion().setFromAxisAngle(up,angle),0xaba47e)
  }
  if(near){
    for(let i=0;i<320;i++){
      if(i%24===0)yield
      const x=x0+size*rnd(),z=z0+size*rnd()
      if(w.wall(x,z,.4)||w.wet(x,z)||Math.hypot(x-474,z+111)<32)continue
      if(c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+2.8))continue
      if(c.areas.some(a=>['parking','pitch','pedestrian'].includes(a.type)&&inArea(x,z,a)))continue
      grass(x,z,.7+rnd()*.85)
    }
    yield* trailVerges(w,c,inside,(x,z,d,angle)=>grass(x,z,d,false,angle))
  }
  yield
  yield* canopy(w,c,lod,batch,blocks,leaves,tufts)
  yield
  avenueStreet(w,c,batch,blocks,lod,tree,bench)
  yield
  for(const [x,z,h,d,species] of plantedTrees(key(c.i,c.j))){
    // Lower limbs are cut just above heads, as in the street views of August
    // 2016. The rim over the road rises, see crownShape. A spruce keeps its skirt.
    plant(x,z,h,species,species===Species.fir?0:Math.min(2,h*.2),d)
  }
  yield
  marketWalk(w,c,batch,blocks,lamps,lod,tree)
  yield* drawBazaars(w,c,batch,blocks,lod)
  const lamp=(x:number,z:number,dx:number,dz:number,h=7.7,avenue=false,grey=false)=>{
    if(!lampSite(w,x,z))return
    if(!inside(x,z))return true
    const y=w.ground(x,z)
    const curved=avenue&&squareMast(x,z)
    if(near&&!curved){
      batch.stamp(footings[Number(avenue)],paintedPost,x,y,z,1,1,1,uprightPost,grey?0xb0b6b9:0xffffff)
      batch.shadow(x,y,z,.88,.84)
    }
    if(avenue){
      h+=2.33
      if(curved)plazaLight(batch,x,y,z,dx,dz,h,near)
      else avenueLight(batch,pole,x,y,z,dx,dz,h,near)
    }else{
      batch.block(x,y+h/2,z,.17,h,.17,0x757675,0,pole)
      if(!near)batch.block(x,y+.45,z,.29,1,.29,grey?0x929590:0xe6e1cc,0,pole)
      batch.rod(x,y+h-.65,z,x+dx*1.5,y+h+.25,z+dz*1.5,.075,0x565d64)
      batch.block(x+dx*1.64,y+h+.22,z+dz*1.64,.74,.17,.33,0x484c50,-Math.atan2(dz,dx))
      batch.block(x+dx*1.64,y+h+.13,z+dz*1.64,.64,.07,.28,0xffefd1,-Math.atan2(dz,dx))
      lens(batch,x+dx*1.64,y+h+.078,z+dz*1.64)
    }
    // One light per standard keeps the nearest-light budget unchanged.
    if(near)lamps.push(new T.Vector3(x+dx*1.64,y+h,z+dz*1.64))
    blocks.push([x,z,.13])
    return true
  }
  if(courtyard||c.i===1&&c.j===-3){
    for(const [x,z] of vergeTrees)if(inside(x,z))tree(x,z,7.8,1,2.4,5.3)
    if(lod<2){
      const [cx,cz]=yard(0,0)
      for(const [x,z] of courtLights){
        const d=Math.hypot(cx-x,cz-z)
        lamp(x,z,(cx-x)/d,(cz-z)/d,5.8)
      }
      if(courtyard)for(const [i,[x,z]] of island.entries()){
        const [u,v]=island[(i+1)%island.length]
        const n=Math.ceil(Math.hypot(x-u,z-v)/1.24)
        for(let j=0;j<n;j++){
          const p=x+(u-x)*(j+.5)/n,q=z+(v-z)*(j+.5)/n
          const len=Math.hypot(u-x,v-z)/n
          batch.block(p,w.height(p,q)+.03,q,len-.018,.19,.17,j%3?0xa59f93:0x918b7e,-Math.atan2(v-z,u-x))
        }
      }
    }
  }
  if(courtyard)for(const [i,[x,z]] of islandSeats.entries()){
    if(inside(x,z)&&!w.wall(x,z,1.2)&&c.edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.15))
      bench(x,z,-.676+(i%2)*Math.PI,{seats:3,backrest:true},510+i)
  }
  for(const [x,z] of forecourtSeats)if(inside(x,z))bench(x,z,-.706,{seats:4,backrest:true})
  pintaGarden(batch,w,lod,inside,bench,tree)
  drawZlataYard(batch,w,lod,inside,bench,tree)
  drawLobanovCourtyards(batch,w,lod,inside)
  academyFurniture(batch,w,lod,inside,bench)
  function bench(x:number,z:number,a:number,seat?:Seat,id?:number){
    drawBench(batch,w,lod,blocks,[x,z],a,roadway,seat,id)
  }

  // The fence follows the path below the canopy. Keep trunks behind the sheets.
  if(c.i===3&&c.j===1)for(const [x,z,h] of [[411,132,11],[416,137,13],[422,140,10],[430,146,12],[438,152,9],[445,157,11]]){
    tree(x,z,h,1,2.65,8)
  }
  // Gymnasium №50: poplars and yard crowns stay at every distance, like surveyed crowns.
  for(const [x,z,h,species,clearance,width] of schoolTrees)if(inside(x,z))tree(x,z,h,species,clearance,undefined,width)
  poliakStreet(w,c,batch,lod,blocks,kerbConcrete,castStone)
  if(lod<2){
    if(c.i===3&&c.j===-1)for(const [x,z,a] of poolSeats){
      if(inside(x,z)&&!w.wall(x,z,1))bench(x,z,a,{armrest:true,iron:true,bin:true})
    }
    let fixtures=0
    for(const {kind,x,z,a,seed,shade,row,rail} of parkWalks(w,c)){
      if(fixtures++%8===0)yield
      if(onDkCourt(x,z))continue
      if(blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+(kind==='seat'?1.46:1)))continue
      if(kind==='seat'){
        bench(x,z,a,{armrest:true,forged:row,iron:isParkWalk(x,z),bin:seed%4===0},seed)
      }else if(kind==='tree'){
        if(nearVergeTree(x,z,3.3))continue
        // Odd stations all have the same parity along a way. Mix by
        // position instead so an entire boulevard cannot turn into firs.
        const variety=random(Math.round(x*733+z*1543))
        const h=7+seed%5
        if(shade)tree(x,z,h,Math.floor(variety()*3),2.5,h*(.62+.22*variety()))
        else tree(x,z,h,seed%2?1:4,2.5)
      }else if(onMayakovsky(x,z)){
        // Площа Маяковського in 2015: cream posts with black lanterns on
        // three scrolled arms, not globes (Commons photos, 30.10.2015).
        const y=w.ground(x,z),cream=0xe7e0cc,black=0x1f2021
        batch.block(x,y+1.9,z,.13,3.8,.13,cream,0,pole)
        batch.block(x,y+.45,z,.3,.9,.3,cream,0,pole)
        if(lifeBasket(x,z))hangingPetunias(batch,x,y,z,a,near)
        batch.block(x,y+4.05,z,.44,.62,.44,black,a)
        for(let k=0;k<3;k++){
          const t=a+k*2*Math.PI/3,ox=Math.cos(t)*.62,oz=-Math.sin(t)*.62
          batch.rod(x,y+3.55,z,x+ox,y+3.62,z+oz,.05,black)
          batch.block(x+ox,y+3.62,z+oz,.3,.46,.3,black,t)
          batch.block(x+ox,y+3.68,z+oz,.22,.3,.22,0xffe7bc,t,lampGlobe)
          lens(batch,x+ox,y+3.8,z+oz,1.6)
        }
        if(near)lamps.push(localLamp(x,y+3.8,z))
        blocks.push([x,z,.15])
      }else if(isParkWalk(x,z)){
        // The central alley of бульвар Шевченка has dark-brown twin-globe
        // standards with the bar across the walk, as at the fountains.
        const y=w.ground(x,z),bronze=0x4b3428,ox=Math.sin(a)*.66,oz=Math.cos(a)*.66
        batch.block(x,y+2.15,z,.1,4.3,.1,bronze,0,pole)
        batch.block(x,y+.42,z,.23,.84,.23,bronze,0,pole)
        batch.rod(x-ox*1.1,y+4.18,z-oz*1.1,x+ox*1.1,y+4.18,z+oz*1.1,.06,bronze)
        for(const s of [-1,1]){
          batch.block(x+s*ox,y+4.26,z+s*oz,.09,.18,.09,bronze,0,pole)
          batch.block(x+s*ox,y+4.6,z+s*oz,.46,.46,.46,0xffefd2,0,lampGlobe)
          lens(batch,x+s*ox,y+4.6,z+s*oz,2)
        }
        if(near)lamps.push(localLamp(x,y+4.6,z))
        blocks.push([x,z,.12])
      }else{
        const y=w.ground(x,z),iron=0x344041
        if(rail){
          const dx=Math.sin(a),dz=Math.cos(a)
          batch.block(x,y+2.95,z,.14,6,.14,iron,0,pole)
          batch.block(x,y+5.89,z,.14,.14,1.64,iron,a,pole)
          batch.block(x+dx,y+5.78,z+dz,.42,.16,.88,0xffefd2,a,lampGlobe)
          lens(batch,x+dx,y+5.7,z+dz,2.3)
          if(near)lamps.push(localLamp(x+dx,y+5.7,z+dz))
          blocks.push([x,z,.12])
          continue
        }
        batch.block(x,y+1.86,z,.102,3.74,.102,iron,0,pole)
        batch.block(x,y+.31,z,.23,.76,.23,iron,0,pole)
        batch.block(x,y+3.68,z,.28,.12,.28,iron,0,pole)
        batch.block(x,y+3.93,z,.45,.45,.45,0xffefd2,0,lampGlobe)
        lens(batch,x,y+3.93,z,2.3)
        if(near)lamps.push(localLamp(x,y+3.93,z))
        blocks.push([x,z,.12])
      }
    }
    if(c.buildings.some(b=>b.id===instituteId))instituteEdge(batch,w,near)
    for(const [x,z,a,seat] of instituteSeats){
      if(inside(x,z)&&!w.wall(x,z,1.1))bench(x,z,a,seat)
    }
    const [bx,bz]=collegeSeat
    if(inside(bx,bz))bench(bx,bz,-.675,{backrest:true,bin:true})
    for(const [x,z,a] of campusSeats){
      if(inside(x,z)&&!w.wall(x,z,1.1))bench(x,z,a)
    }

  }
  // Keep the campus silhouettes across distance thresholds. Only the
  // benches and their bins above disappear in the distant representation.
  for(const [x,z,h,s,clearance] of groves){
    if(inside(x,z)&&!w.wall(x,z,1)&&!w.wet(x,z))tree(x,z,h,s,clearance)
  }
  if(lod<2&&x0>=-128&&x0<=0&&z0>=-256&&z0<=-128){
    // The courtyard is inferred. Keep furniture clear of the service lane and entrance walks.
    for(const [x,z,a] of courtSeats){
      if(inside(x,z)&&!w.wall(x,z,1))bench(x,z,a)
    }
  }
  for(const o of c.items){
    if(++trees%24===0)yield
    const [x,z]=o.p
    if(o.type==='tree'){
      const [form,id,height]=w.treeNodes.get(x+','+z)??['unknown',0,null]
      addTree(x,z,height??(form==='needleleaved'?7:9),treeForm(form,id,setting(x,z,false)))
      continue
    }
    if(lod===2||(o.type!=='bench'&&o.type!=='street_lamp'))continue
    const {edge}=w.street(x,z,false,true)
    const a=edge?Math.atan2(edge.a[1]-edge.b[1],edge.b[0]-edge.a[0]):0
    if(o.type==='bench')bench(x,z,o.angle??benchAngle(o.p,c.edges,a,(u,v,r)=>w.wall(u,v,r,undefined,false,undefined,false)),o.seat,o.node)
    if(o.type==='street_lamp')lamp(x,z,Math.sin(a),Math.cos(a))
  }
  // Park fixtures have now passed collision checks. Only retained
  // trunks can support the additional surveyed branches on this page.
  yield* thickets(batch,w,c,lod,stems,avenue,(x,z,h)=>!onWalk(x,z)&&!onPaving(plan.walks,x,z)
    &&!avoid(x,z,Math.max(6,h*.45))&&!w.wet(x,z)&&!w.wall(x,z,2)
    &&!c.covers.some(r=>distance([x,z],r.p[0])<5))
  if(lod<2&&c.crossings.length)for(const {x,z,yaw} of signSites(c,w)){
    if(tended(x,z)||avoid(x,z,1)||blocks.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.44))continue
    const y=w.height(x,z),dx=Math.sin(yaw),dz=Math.cos(yaw)
    batch.block(x,y+1.46,z,.074,2.96,.074,0x858780,0,pole)
    batch.block(x,y+.14,z,.15,.3,.15,0x6e6e65,0,pole)
    batch.block(x+.06*dx,y+2.62,z+.06*dz,.787,.787,.04,0x727a78,yaw)
    batch.stamp(plane,pedestrianSign(),x+.084*dx,y+2.62,z+.084*dz,.78,.78,1,new T.Quaternion().setFromAxisAngle(up,yaw),0xffffff)
    blocks.push([x,z,.085])
  }
  if(lod<2&&c.tramTies)drawTramTies(batch,c.tramTies,lod)
  streetFurniture(w,c,batch,blocks,lod,castStone,roadway)
  if(lod<2)drawHumps(w,c,batch,kerbConcrete)
  const parked:Parked[]=[]
  for(const e of c.edges){
    yield
    const {a,b,len,r,start}=e
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ang=-Math.atan2(dz,dx)
    const at=(d:number,offset:number):Point=>[a[0]+dx*d-dz*offset,a[1]+dz*d+dx*offset]
    if(w.riverBridges.has(r.id)||ownsDeck(r.id)||r.name===damName||r.bridge&&Math.abs(across(...a))<18&&along(...a)>219&&along(...a)<650)continue
    if(e.wires)drawOverhead(batch,w,e,lod,inside,lamp)
    // Trolley spans keep their existing wire network. The dam owns the
    // road and rails only along its three dedicated deck models.
    const hydro=w.damCrossings.get(r.id)
    if(hydro){
      // The landmark builds the fixtures. Stream only their light positions
      // through the same nearest-lamp budget as the rest of the city.
      if(near)for(const station of hydro.masts()){
        if(station<start||station>=start+len)continue
        const [x,y,z]=hydro.bulb(station)
        if(inside(x,z))lamps.push(new T.Vector3(x,y,z))
      }
      continue
    }
    // The two trolley ways still own their overhead contact lines. The
    // shared bridge owns the road, both pavements and the outer railings.
    if(r.bridge&&onPoliakSpan(r))continue
    const blockRoad=r.id===31960621||r.id===36577543
    if(isDrive(r)&&r.w>=5.5&&!r.bridge&&r.id!==163288101&&r.id!==362227739){
      if(!e.wires&&lod<2)for(const {x,z,nx,nz} of roadsideLights(e)){
        if(inside(x,z))lamp(x,z,nx,nz)
      }
      if(near&&start===0&&r.name&&e.total>55&&!blockRoad){
        const [x,z]=at(Math.min(len,7),r.w*.5+1.15)
        if(inside(x,z)&&!onPlatform(x,z)&&!roadway(x,z,.46)&&!avoid(x,z,2)){
          const y=w.ground(x,z)
          batch.block(x,y+1.48,z,.062,3.1,.062,0x666765,0,pole)
          for(const side of [1,-1])batch.stamp(plane,sign(r.name),x-dz*side*.03,y+2.78,z+dx*side*.03,2.05,.48,1,new T.Quaternion().setFromAxisAngle(up,ang+(side<0?Math.PI:0)),0xffffff)
        }
      }
    }

    if(lod<2&&isDrive(r)&&!r.bridge&&r.w>=5.4&&!looseRoad(r)){
      const major=r.w>7,curb=r.w/2+.11,parkable=allowsKerbParking(r)
      const blocked=(x:number,z:number)=>!inside(x,z)||c.edges.some(o=>o.r!==r&&isDrive(o.r)&&distance(nearest(x,z,o.a,o.b),[x,z])<o.r.w*.5+.55)
      const cut=(x:number,z:number)=>c.crossings.some(cross=>inCrossing(cross,x,z,.84))||crossingCut(links,x,z)||railCrossingCut(c,r,x,z)
      for(const stone of kerbStones(e)){
        const {x,z,n}=stone
        if(n%6===0)yield
        if(blocked(x,z)||tramAt(c,x,z))continue
        const aged=blockRoad&&Math.hypot(x,z+156)<155
        drawKerb(batch,kerbConcrete,w.height,stone,near,aged,cut)
      }
      // Keep the original centreline spacing for planting and parking. Their
      // seeded positions must not change when a bend gains or loses a stone.
      for(let n=Math.ceil(start/2.5);n*2.5<start+len;n++){
        if(n%3===0)yield
        const d=n*2.5-start
        for(const side of [-1,1]){
          const [x,z]=at(d,side*curb)
          if(blocked(x,z))continue
          const grade=(w.height(x+dx,z+dz)-w.height(x-dx,z-dz))/2
          const lowered=cut(x,z)
          if(near){
            const extent=major?2.48:1.59
            for(const p of [-1,1]){
              const [u,v]=at(d+p*.625,side*(r.w/2+extent+.3+rnd()*.32))
              if(!w.wall(u,v,.3))grass(u,v,rnd()*.58+.38,lowered)
            }
          }
          // The August 2016 panoramas show fuller kerbs than a phone can draw.
          const slot=(Math.abs(r.id)+n/4+side*2)%7,usual=major?1:3
          if(!parkable||d<3.7||d>len-3.7||n%4!==0||slot>usual+(device.mobile?0:major?2:1))continue
          const [cx,cz]=at(d,(curb-1.07)*side)
          if(avoid(cx,cz,5.3)||w.wall(cx,cz,2)||w.wet(cx,cz)||c.edges.some(o=>o.r!==r&&isDrive(o.r)&&distance(nearest(cx,cz,o.a,o.b),[cx,cz])<o.r.w*.5+3))continue
          // Added cars leave the sequence that places the grass alone.
          const finish=slot>usual?(n*.618+side*.31+slot*.137+1)%1:rnd()
          if(c.crossings.some(cross=>inCrossing(cross,cx,cz,4.2)))continue
          if(c.covers.some(d=>d.kind==='bus_stop'&&distance(d.p[0],[cx,cz])<8.5))continue
          // Leave a mapped path that cuts through the row open.
          if(c.edges.some(o=>!isDrive(o.r)&&!isRail(o.r)&&[-1.37,0,1.37].some(gap=>
            distance(nearest(cx+dx*gap,cz+dz*gap,o.a,o.b),[cx+dx*gap,cz+dz*gap])<o.r.w/2+.35)))continue
          const ay=w.height(cx,cz)
          const facing=side<0&&!r.oneway?-1:1
          const car:Parked=[cx,ay+.025,cz,ang+(facing===1?0:Math.PI),grade*facing,finish]
          if(isReleased(cx,cz)||blocksShop(cx,cz,dx,dz))continue
          parked.push(car)
          for(const gap of [-1.37,0,1.37])blocks.push([cx+dx*gap,cz+dz*gap,.92,1,car])
          batch.shadow(cx,ay-.02,cz,6,3.15,ang)
        }
      }
    }
    if(r.type==='tram')tramStreet(batch,w,e,lod,inside)
    if(isRail(r)||r.bridge)railAndDeck(batch,w,c,e,near,inside)
  }
  // Handhelds keep the kerb rows alone: their courtyard has no spare triangles.
  if(lod<2&&!device.mobile)for(const {x,z,yaw,seed} of yield* vergeCars(w,c)){
    const dx=Math.cos(yaw),dz=-Math.sin(yaw)
    if(isReleased(x,z)||blocksShop(x,z,dx,dz)||avoid(x,z,5.3)||blocks.some(([u,v,r])=>[-1.4,0,1.4].some(k=>Math.hypot(x+dx*k-u,z+dz*k-v)<r+1.05)))continue
    const y=w.height(x,z),car:Parked=[x,y+.025,z,yaw,(w.height(x+dx,z+dz)-w.height(x-dx,z-dz))/2,seed]
    parked.push(car)
    for(const k of [-1.37,0,1.37])blocks.push([x+dx*k,z+dz*k,.92,1,car])
    batch.shadow(x,y-.02,z,6,3.15,yaw)
  }
  if(lod<2)parkedRow(batch,w,c,near,inside,parked)
  yield
  if(parked.length)batch.group.add(cars(parked))
  collegeGarden(batch,w,c,lod)
  osnovaYard(batch,w,c,lod,blocks)
  alefGarden(batch,w,c,lod,blocks)
  flowerbeds(batch,c,w,lod,tree,blocks)
  damYardsFlowers(batch,c,w,lod)
  damYardsPassportCurb(batch,c,w)
  yield
  drawDetails(batch,c,w,lod,blocks,lamps)
  yield* streetLife(batch,c,w,lod,blocks)
  yield
  docks(w,c,batch,lod,lamps)
  if(c.rocks||c.areas.some(a=>a.woodedShore))outcrops(w,c,batch,lod)
  beach(w,c,batch,lod)
  return batch.finish(near,true,lod<2)
}
