import {bankPaths} from './places/terrain/metalurhivCut.ts'
import {roundHouseId} from './roundGallery.ts'
import {lanePath} from './kerbRun.ts'
import {islandTrail,paintTrail,paintStrand} from './khortytsia/trails.ts'
import {rainbowApron,rainbowFoot} from './parkPlan.ts'
import {hospitalWalk,hospitalWalkCell} from './kioskPlans.ts'
import {dkApron,dkWalk} from './dkCourt.ts'
import {damYards13Walk} from './damYards13Court.ts'
import {damYards05Aprons} from './damYards05Plan.ts'
import {fanatskaLibraryApron} from './damYards09LibraryPlan.ts'
import {gagarinCourtPaving,onGagarinCourt} from './gagarinYardsSector27Courts.ts'
import {forumRearPaving} from './gagarinYardsSector27.ts'
import {paintGagarinSector10} from './gagarinYardsSector10Plan.ts'
import {paintQuarter22,quarter22Cell,quarter22Paved} from './quarter22.ts'
import {paintMetalYards15sv} from './metalYards15sv.ts'
import {dovzhenkoWalk,paintDovzhenkoWalk} from './gagarinYardsCourtPlan.ts'
import {sonechkoCourt} from './sonechkoPlan.ts'
import {quarter19Aprons,quarter19Links} from './quarter19.ts'
import {alefYardAreas} from './alefGrounds.ts'
import {collegeWalks} from './collegeGrounds.ts'
import {dumkaApron} from './dumkaTerraces.ts'
import {damYards09Apron,damYards09Wear,damYards183aClearing,damYards226Courts,damYardsAsphalt,damYardsGlinkaApron,damYardsLobanovskohoCourt,damYardsSchoolCourt} from './damYardsPlan.ts'
import {damYards12Aprons} from './damYards12Plan.ts'
import {damYards202Soil,damYards58Court} from './damYards17Plan.ts'
import {damYards27Aprons,damYards27Bed} from './damYards27Plan.ts'
import {fishCourt,towerBands,towerLane} from './sobornyiYard.ts'
import {alefFront,alefWalk,alefPassage} from './alefFront.ts'
import {onLyceumWalk} from './lyceumCourt.ts'
import {inPlantingIsland,onFrontage,paintFrontages,paintPlantingIslands} from './frontageSurvey.ts'
import {paintStationApron,stationApron} from './stationApron.ts'
import {hasUnionVerge,paintUnionVerge} from './unionTrees.ts'
import {parkContacts,paintParkSoil,paintParkPaving,paintUpperCourt} from './parkPaving.ts'
import {collegeForecourt,collegeVerge,paintCollegeVerge} from './collegeVerge.ts'
import {islandPaved,paintIsland} from './khortytsia/plans.ts'
import {onMemorialCourt,paintMemorialCourts} from './memorialCourtsPlan.ts'
import {plazaPaths,inferredWalk,outsidePlazas} from './plazaPaths.ts'
import {memorialPaving} from './memorySites.ts'
import {paintLandings} from './parkWalks.ts'
import {paintYardTrails} from './yardGames.ts'
import {paintGroveWear} from './groveWear.ts'
import {paintTrodden} from './troddenYards.ts'
import {paintTownFronts} from './townFrontage.ts'
import {paintTownWalks,paintTownWear} from './townWear.ts'
import {paintDesirePaths} from './desirePaths.ts'
import {avenueLayout} from './avenueLayout.ts'
import {sandPaths} from './sandPaths.ts'
import {playSoil} from './playSoil.ts'
import {paintGardens} from './frontGardens.ts'
import {paintApproach} from './yardWalk.ts'
import {paintSurfaces} from './hardscape.ts'
import {stopWalks} from './stopWalks.ts'
import {asphaltSquare,mallCourt,cinemaCourt,libraryCourt,museumCourt} from './civicPlan.ts'
import {yardSurfaces} from './gymnasiumPlan.ts'
import {campusPaving,onCampusPaving} from './institutionPlan.ts'
import {pintaPaved,walkPolygons as pintaWalks} from './pintaPlan.ts'
import {drivePaving,walkIn,beds as restaurantBeds} from './restaurantCourt.ts'
import {earthShoulder,kerbGap} from './stopPlan.ts'
import {schoolCourts,studentHalls,walkEnd} from './entrances.ts'
import {apron as palaceCourt} from './palacePlan.ts'
import {apron,pad} from './platforms.ts'
import {avenuePaving} from './sobornyiPlan.ts'
import {institutePaving} from './institutePlan.ts'
import {poolGrid} from './lampField.ts'
import {festivalXY,gardenType} from './plantingPlan.ts'
import {onPaving,paintBands,pavement} from './pavement.ts'
import {asphaltProfile,looseRoad,pavementInk} from './roadFinish.ts'
import {summit,deckRadius,displays} from './unityPlan.ts'
import {paintRailEdges} from './railPlatforms.ts'
import {paintLanes} from './laneMarkings.ts'
import {imprint} from './groundShade.ts'
import {square,island} from './islandCourt.ts'
import {pairedStairs} from './residential.ts'
import {farAlley,promenade} from './boulevard.ts'
import {paintCrossing} from './crossings.ts'
import {kioskSize} from './mapDetail.ts'
import {galleryPaving} from './galleryPlan.ts'
import {plaza,beds,pavedAtPoliak,westApron,aprilKioskApron} from './aprilPlan.ts'
import {paths,polyakLinks,closeRoads,unlined,blockSidewalk} from './paths.ts'
import {paintShops} from './shopPaving.ts'
import {bazaars} from './bazaarGrounds.ts'
import type {Point,Road} from './types.ts'
import {terrainStep} from './lawnField.ts'
import * as T from 'three'
import type {Cell} from './geography.ts'
import {World,size,isDrive,isRail,kerbless,random,key,inside} from './geography.ts'
const alleyBox=[Math.min(...farAlley.map(p=>p[0])),Math.min(...farAlley.map(p=>p[1])),
  Math.max(...farAlley.map(p=>p[0])),Math.max(...farAlley.map(p=>p[1]))]
// Link the uphill door to the mapped transverse path. Share the
// rectangle with the vegetation test so the landing stays clear.
const squares=[rainbowApron,rainbowFoot,[-2884,-1095.4,3.45,13,-.25],[5435,4374,21,34,-.676],[5470,4346,20,32,-.676],...avenuePaving,...memorialPaving,dumkaApron,
  [405.1,34.35,81,17,-.917],[1123.45,810.93,5.5,13,-.905],[1002,1053,7,11,-.88],collegeForecourt,[5763,6104,122,54,1.3],...institutePaving,
  [471,-108,17,27,.68]]
// Precompute trig + AABB for every oriented paving rectangle so paved(px, pz)
// avoids per-call Math.cos/Math.sin across the whole array.
const squareData=new Float64Array(squares.length*10)
for(let i=0;i<squares.length;i++){
  const [x,z,a,b,angle]=squares[i],c=Math.cos(angle),s=Math.sin(angle),ha=a/2+.5,hb=b/2+.5
  const rx=Math.abs(c)*ha+Math.abs(s)*hb,rz=Math.abs(s)*ha+Math.abs(c)*hb,k=i*10
  squareData[k]=x-rx;squareData[k+1]=z-rz;squareData[k+2]=x+rx;squareData[k+3]=z+rz
  squareData[k+4]=x;squareData[k+5]=z;squareData[k+6]=c;squareData[k+7]=s;squareData[k+8]=ha;squareData[k+9]=hb
}
const polyBox=(p:readonly Point[]):readonly [number,number,number,number]=>{
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(let i=0;i<p.length;i++){
    const x=p[i][0],z=p[i][1]
    if(x<x0)x0=x;if(z<z0)z0=z;if(x>x1)x1=x;if(z>z1)z1=z
  }
  return [x0,z0,x1,z1]
}
const yardSurfaceBoxes=yardSurfaces.map(p=>[...polyBox(p),p] as const)
const palaceBox=polyBox(palaceCourt),promenadeBox=polyBox(promenade)
// April also imports the world. Cache its bounds on first use, after both
// modules have initialized regardless of which one the audit imports first.
let aprilKioskBox:ReturnType<typeof polyBox>|undefined
export function onDkCourt(px:number,pz:number){
  return px>=351&&px<=451&&pz>=77&&pz<=170&&(inside(px,pz,dkApron)||inside(px,pz,dkWalk))
}
export function paved(px:number,pz:number){
  if(onDkCourt(px,pz))return true
  if(inPlantingIsland(px,pz))return false
  if(px>=-103&&px<=-85&&pz>=-875&&pz<=-855&&inside(px,pz,damYards13Walk))return true
  if(px>=-613&&px<=-531&&pz>=-1272&&pz<=-1182){
    const {north,south,band}=damYards226Courts
    if(inside(px,pz,north)||inside(px,pz,south)||inside(px,pz,band))return true
  }
  if(px>=-516&&px<=-498&&pz>=-1142&&pz<=-1127&&inside(px,pz,fanatskaLibraryApron))return true
  if(px>=-469&&px<=-450&&pz>=-979&&pz<=-959&&inside(px,pz,damYards09Apron))return true
  if(px>=756&&px<=792&&pz>=-157&&pz<=-116&&inside(px,pz,damYards58Court))return true
  if(px>2429&&px<2481&&pz>1331&&pz<1388&&inside(px,pz,forumRearPaving))return true
  if(px>=1914&&px<=2148&&pz>=844&&pz<=1025&&damYards27Aprons.some(p=>inside(px,pz,p)))return true
  if(px>=-488&&px<=-388&&pz>=-749&&pz<=-664&&damYards12Aprons.some(p=>inside(px,pz,p)))return true
  if(dovzhenkoWalk(px,pz)||quarter22Paved(px,pz)||onGagarinCourt(px,pz))return true
  if(px>=712&&px<=843&&pz>=110&&pz<=231&&(onPaving(quarter19Aprons,px,pz)||onPaving(quarter19Links,px,pz)))return true
  if(px>=-1069&&px<=-1033&&pz>=-1500&&pz<=-1466&&inside(px,pz,damYardsAsphalt))return true
  if(px>=-924&&px<=-857&&pz>=-1161&&pz<=-1028&&damYards05Aprons.some(p=>inside(px,pz,p)))return true
  if(px>=-972&&px<=-937&&pz>=-1224&&pz<=-1183&&inside(px,pz,damYardsLobanovskohoCourt.wallWalk))return true
  if(px>=-1190&&px<=-1156&&pz>=-1307&&pz<=-1252&&inside(px,pz,damYardsSchoolCourt))return true
  if(px>=-765&&px<=-726&&pz>=-1048&&pz<=-1016&&inside(px,pz,damYardsGlinkaApron))return true
  if(onLyceumWalk(px,pz)||stationApron(px,pz)||onFrontage(px,pz))return true
  if(collegeVerge(px,pz))return false
  if(px>897&&px<937&&pz>966&&pz<999&&alefYardAreas.some(a=>a.type==='pedestrian'&&inside(px,pz,a.p)))return true
  if(px< -2820&&px> -2920&&pz< -1150&&pz> -1240){
    if(Math.hypot(px-summit[0],pz-summit[1])<deckRadius+.35)return true
    if(displays.some(({p})=>Math.hypot(px-p[0],pz-p[1])<1.85))return true
  }
  if(px>972&&px<1064&&pz>48&&pz<167&&collegeWalks.some(p=>inside(px,pz,p)))return true
  for(let i=0;i<yardSurfaceBoxes.length;i++){
    const b=yardSurfaceBoxes[i]
    if(px>=b[0]&&px<=b[2]&&pz>=b[1]&&pz<=b[3]&&inside(px,pz,b[4]))return true
  }
  aprilKioskBox??=polyBox(aprilKioskApron)
  if(pintaPaved(px,pz)||onCampusPaving(px,pz)||px>92&&px<171&&pz> -389&&pz< -336&&onPaving(polyakLinks,px,pz)||
    px>=-2909&&px<=-2862&&pz>=-1187&&pz<=-1151&&inside(px,pz,museumCourt)||
    onMemorialCourt(px,pz)||islandPaved(px,pz)||px>4184&&px<4251&&pz>2646&&pz<2712&&inside(px,pz,libraryCourt)||
    px>2314&&px<2388&&pz>1238&&pz<1295&&inside(px,pz,cinemaCourt)||
    (px-1400.34)**2+(pz-519.45)**2<18.8**2||
    px>=palaceBox[0]&&px<=palaceBox[2]&&pz>=palaceBox[1]&&pz<=palaceBox[3]&&inside(px,pz,palaceCourt)||
    px>=promenadeBox[0]&&px<=promenadeBox[2]&&pz>=promenadeBox[1]&&pz<=promenadeBox[3]&&inside(px,pz,promenade)||
    px>=alleyBox[0]&&px<=alleyBox[2]&&pz>=alleyBox[1]&&pz<=alleyBox[3]&&inside(px,pz,farAlley)||
    px>=aprilKioskBox[0]&&px<=aprilKioskBox[2]&&pz>=aprilKioskBox[1]&&pz<=aprilKioskBox[3]&&inside(px,pz,aprilKioskApron)||
    pavedAtPoliak(px,pz))return true
  for(let k=0;k<squareData.length;k+=10){
    if(px<squareData[k]||px>squareData[k+2]||pz<squareData[k+1]||pz>squareData[k+3])continue
    const dx=px-squareData[k+4],dz=pz-squareData[k+5],c=squareData[k+6],s=squareData[k+7]
    if(Math.abs(dx*c+dz*s)<squareData[k+8]&&Math.abs(-dx*s+dz*c)<squareData[k+9])return true
  }
  return false
}
const pointPath=(c:CanvasRenderingContext2D,p:Point[],closed=false)=>{
  c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);if(closed)c.closePath()
}
export function paint(w:World,cell:Cell,lod:number,c:HTMLCanvasElement|OffscreenCanvas){
  const res=[8,3,1][lod]
  const s=res*size
  // A one metre border preserves linear filtering across neighbouring pages.
  c.width=c.height=s+res*2
  // LOD0 ground masks are read back via getImageData for grass placement; keeping
  // them in CPU RAM avoids 50-60 ms shared-GPU ReadbackImagePixels stalls.
  const g=c.getContext('2d',{alpha:true,willReadFrequently:lod===0}) as CanvasRenderingContext2D,x=cell.i*size,z=cell.j*size
  g.scale(res,res);g.translate(1-x,1-z)
  g.fillStyle='#ea0000';g.fillRect(x-1,z-1,size+2,size+2)
  const rnd=random(key(cell.i,cell.j))
  for(let i=0;i<135;i++){
    const px=x+rnd()*size,pz=z+rnd()*size,r=1+rnd()*10
    const grad=g.createRadialGradient(px,pz,0,px,pz,r);grad.addColorStop(0,'#2800008c');grad.addColorStop(1,'#28000000')
    g.fillStyle=grad;g.fillRect(px-r,pz-r,2*r,2*r)
  }
  paintGroveWear(g,w,cell)
  paintDesirePaths(g,w,cell)
  if(cell.gardens||cell.solids.some(r=>r.fenceType==='garden')){
    paintGardens(g,cell.gardens??[],cell.solids)
  }
  // Let the original paving win wherever a bench bay meets a square.
  paintLandings(g,w,cell)
  paintYardTrails(g,w,cell)
  paintTownWear(g,w,cell)
  paintMetalYards15sv(g,x,z,size)
  paintGagarinSector10(g,x,z)
  // Preserve the northwest corner in both texture gutters at x=2432.
  if((cell.i===18||cell.i===19)&&cell.j===10){
    g.beginPath();pointPath(g,forumRearPaving,true)
    g.fillStyle='#00d01b';g.fill()
  }
  if(cell.i===12&&cell.j===7)paintDovzhenkoWalk(g)
  // Sample both gutters at a tile seam before the mapped lanes and walks.
  for(const court of gagarinCourtPaving(x-1,z-1,x+size+1,z+size+1)){
    g.beginPath();pointPath(g,court.ring,true)
    if(court.bed)pointPath(g,court.bed,true)
    g.fillStyle=court.fill;g.fill('evenodd')
  }
  // Market grounds are asphalt in the photos in docs/bazaars.md. Paint before
  // mapped paving, parking and roads so those keep their own finish.
  for(const b of bazaars){
    const xs=b.ground.map(q=>q[0]),zs=b.ground.map(q=>q[1])
    if(Math.max(...xs)<x-1||Math.min(...xs)>x+size+1||Math.max(...zs)<z-1||Math.min(...zs)>z+size+1)continue
    g.beginPath();pointPath(g,b.ground,true)
    g.fillStyle='#00cc19';g.fill()
  }
  paintSurfaces(g,cell,false,true)
  // Both sides of the Z=-384 tile seam need the same apron approach.
  // Paint first so mapped paving, platform strips and roads own the joins.
  if(cell.i>=0&&cell.i<=1&&cell.j>=-4&&cell.j<=-3)paintBands(g,polyakLinks)
  paintBands(g,stopWalks(w,cell))
  if(cell.i>=5&&cell.i<=6&&cell.j>=0&&cell.j<=1){
    paintBands(g,quarter19Aprons)
    paintBands(g,quarter19Links)
  }
  if(quarter22Cell(x,z,size))paintQuarter22(g)
  for(const a of cell.areas){
    const col=new Map([['parking','#003caa'],['pedestrian','#0000e4'],['pitch','#b80000'],['sand','#00ffff'],['wood','#950000'],['forest','#990000'],['water','#ff00ff'],['square','#0000ff']]).get(a.type)
    if(!col||a.use)continue
    const surface=a.parking?.surface??(a.type==='pedestrian'?a.surface:undefined)
    g.fillStyle=surface==='gravel'?'#200000':a.parking&&surface!=='paving_stones'?'#00d01b':asphaltSquare(a)?'#00ea00':col
    g.beginPath();pointPath(g,a.p,true)
    a.holes?.forEach(h=>pointPath(g,h,true));g.fill('evenodd')
    if(a.woodedShore&&cell.water.length)paintStrand(g,a.p,x,z,(u,v)=>w.wet(u,v))
  }
  if(cell.i===-9&&cell.j===-12){
    g.beginPath();pointPath(g,damYardsAsphalt,true)
    g.fillStyle='#00cf0d';g.fill()
  }
  // The court crosses the tile border. Paint the same outline, including
  // its worn edge, into both texture gutters before the mapped walks.
  if(cell.i===-10&&(cell.j===-10||cell.j===-11)){
    g.save()
    g.beginPath();pointPath(g,damYardsSchoolCourt,true)
    g.lineJoin='round'
    g.strokeStyle='#24650064';g.lineWidth=2.8;g.stroke()
    g.strokeStyle='#17670099';g.lineWidth=1.4;g.stroke()
    g.fillStyle='#176700';g.fill()
    g.restore()
  }
  // Keep this beneath the mapped drives and walks. The islands affect
  // only terrain colour and do not create a new navigation edge.
  if(cell.i===-8&&cell.j===-10){
    const {apron,wallWalk,islands}=damYardsLobanovskohoCourt
    g.save()
    g.beginPath();pointPath(g,apron,true)
    g.lineJoin='round';g.strokeStyle='#46470166';g.lineWidth=1.6;g.stroke()
    g.fillStyle='#293708';g.fill()
    for(const {center,axes,angle} of islands){
      g.beginPath();g.ellipse(...center,...axes,angle,0,Math.PI*2)
      g.strokeStyle='#63280a88';g.lineWidth=.69;g.stroke()
      g.fillStyle='#a80c00';g.fill()
    }
    g.beginPath();pointPath(g,wallWalk,true);g.fillStyle='#0000cb';g.fill()
    g.restore()
  }
  // Paint within the existing courtyard page. The archival finish has no
  // effect on wall collision or the road and walkway layers.
  if(cell.i===-5&&cell.j===-10){
    const {north,south,band}=damYards226Courts
    g.save()
    g.beginPath();pointPath(g,north,true);pointPath(g,south,true)
    g.lineJoin='round';g.lineWidth=1.25;g.strokeStyle='#284b2759';g.stroke()
    g.fillStyle='#1d621e';g.fill()
    g.beginPath();pointPath(g,band,true);g.fillStyle='#0c135f';g.fill()
    g.restore()
  }
  // The apron spans two rows of tiles. Use one continuous mask, with
  // existing roads and mapped paths still painted above it.
  if(cell.i===-6&&(cell.j===-9||cell.j===-8)){
    g.beginPath();pointPath(g,damYardsGlinkaApron,true)
    g.fillStyle='#071497';g.fill()
  }
  if(cell.i===-7&&cell.j===-8){
    g.save()
    g.beginPath();pointPath(g,damYards183aClearing,true)
    g.lineJoin='round';g.lineWidth=2.6;g.strokeStyle='#67240553';g.stroke()
    g.fillStyle='#532413';g.fill()
    g.restore()
  }
  // Keep the authored court texture beneath mapped roads and approaches.
  if(cell.i===-4&&cell.j===-8){
    g.beginPath();pointPath(g,damYards09Apron,true)
    g.fillStyle='#09256c';g.fill()
  }
  if(cell.i===-4&&cell.j===-9){
    g.save()
    g.beginPath();pointPath(g,damYards09Wear,true)
    g.lineJoin='round'
    g.lineWidth=5.4;g.strokeStyle='#93601d2b';g.stroke()
    g.lineWidth=3.1;g.strokeStyle='#73511f57';g.stroke()
    g.lineWidth=1.5;g.strokeStyle='#60471794';g.stroke()
    g.fillStyle='#53401b';g.fill()
    g.restore()
  }
  // Preserve one mask across the Z=-128 seam. Existing walks and roads
  // are painted afterward so the historic finish changes no route geometry.
  if(cell.i>=5&&cell.i<=6&&(cell.j===-2||cell.j===-1)){
    g.save()
    g.beginPath();pointPath(g,damYards58Court,true)
    g.lineJoin='round';g.lineWidth=2.1;g.strokeStyle='#687e4a58';g.stroke()
    g.fillStyle='#144767';g.fill()
    if(cell.i===5&&cell.j===-1){
      g.beginPath();pointPath(g,damYards202Soil,true)
      g.lineWidth=5.3;g.strokeStyle='#98642336';g.stroke()
      g.lineWidth=2.5;g.strokeStyle='#7a572d7a';g.stroke()
      g.fillStyle='#531c16';g.fill()
    }
    g.restore()
  }
  // Keep the historical finish beneath mapped roads and doorstep paths.
  if(cell.i===-4&&cell.j===-6){
    g.save()
    g.lineJoin='round';g.lineWidth=1.65;g.strokeStyle='#516d4088'
    g.fillStyle='#132c9e'
    for(const p of damYards12Aprons){
      g.beginPath();pointPath(g,p,true);g.stroke();g.fill()
    }
    g.restore()
  }
  // The western walk crosses X=1920 and the eastern approach crosses
  // Z=1024. Let the same masks meet at both page borders below mapped paths.
  if(((cell.i===14||cell.i===15)&&cell.j===6)||(cell.i===16&&(cell.j===7||cell.j===8))){
    g.save()
    g.lineJoin='round';g.lineWidth=1.1;g.strokeStyle='#4f6d4472'
    g.fillStyle='#122d94'
    for(const p of damYards27Aprons){
      g.beginPath();pointPath(g,p,true);g.stroke();g.fill()
    }
    g.beginPath();pointPath(g,damYards27Bed,true)
    g.fillStyle='#9c1508';g.fill()
    g.restore()
  }
  if((cell.i===-8||cell.i===-7)&&(cell.j===-10||cell.j===-9)){
    g.fillStyle='#142b8c'
    for(const p of damYards05Aprons){
      g.beginPath();pointPath(g,p,true);g.fill()
    }
  }
  if((cell.i===-5||cell.i===-4)&&cell.j===-9){
    g.save()
    g.beginPath();pointPath(g,fanatskaLibraryApron,true)
    g.fillStyle='#14268c';g.fill()
    g.restore()
  }
  if(cell.i===-1&&cell.j===-7){
    g.beginPath();pointPath(g,damYards13Walk,true)
    g.fillStyle='#18258d';g.fill()
  }
  paintFrontages(g,cell)
  paintStationApron(g,cell)
  paintParkPaving(g,w,cell)
  if(hasUnionVerge(cell))paintUnionVerge(g)
  if(x<=-2820&&x+size>=-2920&&z<=-1150&&z+size>=-1240){
    for(const [px,pz,r] of [[...summit,deckRadius+.35],...displays.map(({p})=>[...p,1.85])]){
      g.beginPath();g.arc(px,pz,r,0,Math.PI*2)
      g.fillStyle='#0016e5';g.fill()
      g.strokeStyle='#003a80';g.lineWidth=.26;g.stroke()
    }
  }
  if(cell.beach)sandPaths(g,cell.beach)
  if(x<=-2862&&x+size>=-2909&&z<=-1151&&z+size>=-1187){
    g.beginPath();pointPath(g,museumCourt,true)
    g.fillStyle='#0000ea';g.fill()
  }
  if(x<=1660&&x+size>=1533&&z<=843&&z+size>=732){
    g.beginPath();pointPath(g,mallCourt,true)
    g.fillStyle='#0015de';g.fill()
  }
  // Gymnasium №50: asphalt yard, forecourt and gate walk (Esri imagery).
  if(x<=-650&&x+size>=-790&&z<=-610&&z+size>=-760){
    g.beginPath()
    for(const p of yardSurfaces)pointPath(g,p,true)
    g.fillStyle='#00d01b';g.fill('nonzero')
  }
  // School and hospital grounds: asphalt walk from the gate and the forecourt.
  const campus=campusPaving(w.campus,x,z,x+size,z+size)
  if(campus.length){
    g.beginPath()
    for(const p of campus)pointPath(g,p,true)
    g.fillStyle='#00d01b';g.fill('nonzero')
  }
  // Override the campus asphalt at the photographed tiled shelter apron.
  if(cell.i===18&&cell.j===12&&w.campus.courts.includes(sonechkoCourt)){
    g.beginPath();pointPath(g,sonechkoCourt,true);g.fillStyle='#0000e4';g.fill()
  }
  // Пинта's garden in front of 169: concrete tile walks between the beds.
  if(x<=370&&x+size>=322&&z<=-185&&z+size>=-230){
    g.beginPath()
    for(const p of pintaWalks)pointPath(g,p,true)
    g.fillStyle='#0000e4';g.fill('nonzero')
  }
  // The pedestrian polygon stops short of both stairways. Bridge that
  // measured gap and preserve the planted crescent between the two ramps.
  if(cell.i>=16&&cell.i<=18&&cell.j>=8&&cell.j<=9){
    g.beginPath()
    pointPath(g,[[-32,0],[32,0],[32,19],[14,19],[7,23],[-7,23],[-23,19],[-32,19]].map(([u,v])=>festivalXY(u,v)),true)
    g.fillStyle='#0000fa';g.fill()
    g.save();g.translate(...festivalXY(0,12));g.rotate(Math.atan2(.629,.777))
    g.beginPath();g.ellipse(0,0,12.8,6.4,0,0,Math.PI*2)
    g.fillStyle='#e40000';g.fill()
    g.strokeStyle='#0000c8';g.lineWidth=.24;g.stroke()
    g.restore()
  }
  // Beds cut into plazas even when the plaza is encoded without inner
  // rings. Draw the soil before paths so mapped crossings remain intact.
  for(const a of cell.areas){
    const kind=gardenType(a)
    if(!kind)continue
    g.beginPath();pointPath(g,a.p,true)
    a.holes?.forEach(h=>pointPath(g,h,true))
    g.save()
    g.clip('evenodd')
    g.fillStyle=kind==='civic'?'#fc0000':'#cc0000'
    g.fill('evenodd')
    g.lineWidth=kind==='civic'?3.94:2.31
    g.strokeStyle='#320000';g.stroke()
    g.restore()
  }
  if(hospitalWalkCell(cell)){
    g.beginPath();pointPath(g,hospitalWalk,true)
    g.fillStyle='#003cae';g.fill()
  }
  // Paint before kerbs and roads. Edge tiles share the same coordinates so
  // the apron meets the ground even when only one page owns the model.
  for(const r of cell.covers){
    if(r.kind==='signal'||r.kind==='gate')continue
    if(r.kind==='pitch'||r.kind==='playground'){
      g.beginPath();pointPath(g,r.p,true)
      const hard=r.surface==='asphalt'||r.surface==='concrete'||(!r.surface&&r.sport==='basketball')
      g.fillStyle=hard?'#00cc08':r.surface==='grass'||r.sport==='soccer'?'#d50000':'#530000'
      if(!r.estimated)g.fill()
      if(!hard)playSoil(g,r,w)
      continue
    }
    const [px,pz]=r.p[0],a=r.angle??0
    if(earthShoulder(w,r)){
      const wear=g.createRadialGradient(px,pz,.16,px,pz,1.75)
      wear.addColorStop(0,'#210000')
      wear.addColorStop(1,'#21000000')
      g.fillStyle=wear;g.fillRect(px-2,pz-2,4,4)
      continue
    }
    const {width,depth}=r.kind==='bus_stop'||r.kind==='shelter'||r.portal?apron(r):r.kind==='kiosk'?kioskSize(r):{width:1.8,depth:1.45}
    g.save();g.translate(px,pz);g.rotate(a)
    const asphalt=r.kind==='bus_stop'&&r.surface==='asphalt'
    g.fillStyle=asphalt?'#00d810':'#003cae';g.fillRect(-width/2-pad.end,-depth/2-pad.back,width+2*pad.end,depth+pad.back+pad.front)
    const gap=kerbGap(w,r,depth)
    if(gap){
      // At one metre per texel the outer waiting slot can fall in a grass
      // pixel. Keep the apron’s full paved width up to the kerb at this LOD.
      const half=lod===2&&r.kind==='bus_stop'?width/2+pad.end:width*.48
      g.fillStyle=asphalt?'#00d810':'#0028c1';g.fillRect(-half,0,2*half,gap)
    }
    g.restore()
  }
  g.lineCap='round';g.lineJoin='round'
  const line=(width:number,stroke:string)=>{
    g.strokeStyle=stroke;g.lineWidth=width;g.stroke()
  }
  paintParkSoil(g,cell)
  paintTrodden(g,cell)
  // Paved approach between the restaurant doors and the avenue crossing.
  if(cell.walls.some(b=>b.id===428980449)){
    g.beginPath();pointPath(g,drivePaving,true)
    g.fillStyle='#003cae';g.fill()
    g.beginPath();pointPath(g,walkIn,true)
    g.fillStyle='#003cae';g.fill()
    for(const bed of restaurantBeds){
      g.beginPath();pointPath(g,bed,true)
      g.fillStyle='#210000';g.fill();line(.14,'#0000bb')
    }
  }
  for(const b of cell.walls){
    g.beginPath();pointPath(g,b.p,true)
    // A shader opening hides the soil, but grass placement reads this mask.
    if(b.id===roundHouseId||w.rooms.get(b)?.groundOpening){g.fillStyle='#0000c0';g.fill()}
    line(2.25,'#000082');line(1.7,'#0000c0')
    // Connect the reconstructed stair pair to the same mapped lane as the
    // neighbouring entrances. Other branches of the road repaint their own edges.
    if(b.type==='apartments'&&b.p.length===4)for(const [i,a] of b.p.entries()){
      const end=b.p[(i+1)%b.p.length]
      for(const offset of pairedStairs(b,a,end)??[]){
        const t=offset/Math.hypot(end[0]-a[0],end[1]-a[1])
        const u=a[0]+t*(end[0]-a[0]),v=a[1]+t*(end[1]-a[1])
        const lane=w.street(u,v,false,true)
        if(lane.d>8||lane.edge?.r.type!=='service')continue
        g.beginPath();g.moveTo(u,v);g.lineTo(...lane.q)
        line(2.29,'#000090');line(2.13,'#0019c5')
      }
    }
  }
  const roadPath=(r:Road)=>{
    g.beginPath()
    const parts=bankPaths(r)
    if(parts)for(const path of parts)pointPath(g,path)
    else pointPath(g,r.p)
  }
  // A tagged path can change material across a paved square, but the
  // unpaved shoulder still ends at the perimeter.
  const plazas=plazaPaths(cell.areas)
  outsidePlazas(g,plazas,x,z,size,()=>{
    for(const r of cell.roads){
      if(r.bridge||r.footway||isRail(r)||isDrive(r)||islandTrail(r))continue
      roadPath(r)
      line(r.w+.28,'#390020')
    }
  })
  // Paint loose shoulders before shop paths so dirt cannot sever the last
  // metre to a service road. The asphalt pass still owns the carriageway.
  for(const r of cell.roads){
    if(r.bridge||r.footway||!isDrive(r)||closeRoads.has(r.id)||asphaltProfile(r)!=='yard')continue
    g.beginPath();pointPath(g,r.p)
    const verge=random(Math.imul(r.id,0x85ebca6b))
    line(r.w+.36,'#430e00')
    g.setLineDash([.8+verge()*3,2+verge()*6,1+verge()*5,4+verge()*8])
    g.lineDashOffset=verge()*17
    line(r.w+.66+verge()*.46,'#510b00')
    g.setLineDash([]);g.lineDashOffset=0
  }
  paintTownWalks(g,w,cell)
  paintTownFronts(g,w,cell)
  paintShops(g,w,cell,lod)
  // Include adjacent owners so terrace paving crosses the texture gutter.
  const layout=avenueLayout(w)
  for(let i=cell.i-1;i<=cell.i+1;i++)for(let j=cell.j-1;j<=cell.j+1;j++){
    for(const t of layout.get(key(i,j))??[]){
      if(!t.outdoor)continue
      g.save();g.translate(...t.p);g.rotate(t.angle)
      g.fillStyle='#0028c1';g.fillRect(-1.45,-1.1,2.9,2.2)
      g.restore()
    }
  }
  const plan=pavement(w,cell)
  for(const road of cell.roads)if(road.id===towerLane)paintBands(g,towerBands(road))
  if(cell.i===Math.floor(fishCourt.x/size)&&cell.j===Math.floor(fishCourt.z/size)){
    g.beginPath();g.arc(fishCourt.x,fishCourt.z,fishCourt.apron,0,Math.PI*2)
    g.fillStyle='#00c122';g.fill()
  }
  paintBands(g,plan.margins)
  paintBands(g,plan.walks)
  for(const d of cell.walks){
    const {p,to}=d
    if(!to||paintApproach(g,w,d,lod))continue
    g.beginPath();g.moveTo(...p);g.lineTo(...to)
    line(2.52,'#490010');line(2.22,'#23002f');line(2.05,'#000072');line(1.94,'#001acb')
    // Align slab joints with the path, independent of the terrain tile grid.
    const length=Math.hypot(to[0]-p[0],to[1]-p[1])
    g.save();g.translate(...p);g.rotate(Math.atan2(to[1]-p[1],to[0]-p[0]))
    g.fillStyle='#0015c0';g.fillRect(0,-1.28,Math.min(1.81,length),2.56)
    if(lod===0)for(let t=1.8;t<length-.75;t+=1.56){
      g.fillStyle='#001074';g.fillRect(t,-.97,.086,1.94)
      g.fillStyle='#0022c0';g.fillRect(t+.087,-.96,.12,1.92)
    }
    g.restore()
  }
  if(cell.i>=-1&&cell.i<=0&&cell.j>=-2&&cell.j<=-1)paths(g,w)
  // Public forecourts are photo-based estimates between the mapped wings and kerb.
  g.fillStyle="#0000f3"
  if(Math.abs(x+size/2-1400)<90&&Math.abs(z+size/2-519)<90){
    g.beginPath();g.arc(1400.34,519.45,18.8,0,Math.PI*2);g.fill()
    for(const radius of [8.1,12.6,16.8]){
      g.beginPath();g.arc(1400.34,519.45,radius,0,Math.PI*2)
      g.lineWidth=.51;g.strokeStyle='#0027bb';g.stroke()
    }
  }
  for(const [x,z,a,b,angle] of squares){
    if(Math.abs(x-cell.i*size-size/2)>145||Math.abs(z-cell.j*size-size/2)>145)continue
    g.save();g.translate(x,z);g.rotate(angle);g.fillRect(-a/2,-b/2,a,b);g.restore()
  }
  if(cell.i>=0&&cell.i<=1&&cell.j>=-4&&cell.j<=-3){
    for(const p of [...plaza,westApron,galleryPaving]){g.beginPath();pointPath(g,p,true);g.fill()}
    g.fillStyle='#b50000'
    for(const p of beds){g.beginPath();pointPath(g,p,true);g.fill();line(.15,'#0000b1')}
  }
  if(cell.i===0&&cell.j===-3){
    g.fillStyle='#0000c9';g.beginPath();pointPath(g,aprilKioskApron,true);g.fill()
  }
  // Keep explicit surfaces above untagged routing lines. The underlying
  // road graph remains available for movement and pedestrian navigation.
  if(plazas.length)outsidePlazas(g,plazas,x,z,size,()=>{
    for(const r of cell.roads)if(inferredWalk(r)){
      roadPath(r);line(r.w,pavementInk(r))
    }
  })
  for(const r of cell.roads) {
    if(r.bridge||r.footway||plazas.length&&inferredWalk(r))continue
    const width=r.w
    roadPath(r)
    if(isRail(r)){line(3.5,'#003333');continue}
    if(!isDrive(r)){
      if(islandTrail(r))paintTrail(g,r)
      else line(width,pavementInk(r))
    }else if(closeRoads.has(r.id)){
      line(width+2.3,'#460002');line(width+.84,'#0f0019')
      if(unlined.has(r.id))for(const dir of [-1,1]){
        g.beginPath()
        pointPath(g,blockSidewalk(r,dir))
        line(2.19,'#460011');line(1.56,'#0a00a7')
      }
    }else if(width>4&&!kerbless(r)&&asphaltProfile(r)!=='yard'&&!looseRoad(r)){
      line(width+.56,'#000077');line(width+.35,'#0000f8')
    }
  }
  // Area paving takes precedence over thin pedestrian centre lines.
  // Paint platforms earlier than the track bed so rails retain their base.
  paintSurfaces(g,cell)
  paintUpperCourt(g,cell)
  if(x<1064&&x+size>972&&z<167&&z+size>48){
    g.fillStyle='#00d414'
    for(const walk of collegeWalks){
      g.beginPath();pointPath(g,walk,true);g.fill()
    }
  }
  paintMemorialCourts(g,x,z,size)
  paintIsland(g,x,z,size)
  if(x<4251&&x+size>4184&&z<2712&&z+size>2646){
    g.beginPath();pointPath(g,libraryCourt,true);g.fillStyle='#0014de';g.fill()
  }
  if(x<2388&&x+size>2314&&z<1295&&z+size>1238){
    g.beginPath();pointPath(g,cinemaCourt,true);g.fillStyle='#0012e9';g.fill()
  }
  if(x<451&&x+size>351&&z<170&&z+size>77){
    for(const ring of [dkApron,dkWalk]){
      g.beginPath();pointPath(g,ring,true);g.fillStyle='#0020cf';g.fill()
    }
  }
  // The drive overlaps the forecourt. Give the road the last paint pass.
  if(x< -555&&x+size> -660&&z<1260&&z+size>1180){
    g.beginPath();pointPath(g,palaceCourt,true);g.fillStyle='#0020cf';g.fill()
  }
  // Keep each paved walk on the same axis as its steps. The exact
  // extent of the path beyond the photographed landing is estimated.
  if(x< -925&&x+size> -1100&&z< -610&&z+size> -795){
    for(const a of w.approaches)if(studentHalls.has(a.buildingId)){
      g.save();g.translate(a.x,a.z);g.rotate(Math.atan2(a.v,a.u))
      g.fillStyle='#0025b5';g.fillRect(-4,1.8,8,5.9)
      g.fillStyle='#004747';g.fillRect(-1.7,7.7,3.4,walkEnd(a.buildingId)-7.7)
      g.restore()
    }
  }
  // Cut the surveyed lawns out of the plaza fill before repainting vehicle lanes.
  paintPlantingIslands(g,cell)
  if(cell.i===7&&cell.j===1)paintCollegeVerge(g)
  // Rejoin the narrow OSM path strokes across the shared pedestrian area.
  // Draw before the vehicle pass, retaining the mapped basins and parking.
  if(cell.i>=2&&cell.i<=3&&cell.j>=-1&&cell.j<=0){
    g.beginPath();pointPath(g,promenade,true)
    for(const a of cell.areas)if(a.type==='water'||a.parking)pointPath(g,a.p,true)
    g.save()
    g.clip('evenodd')
    g.beginPath();pointPath(g,promenade,true);g.fillStyle='#0000ed';g.fill()
    g.restore()
  }
  for(const a of w.approaches){
    const court=schoolCourts.get(a.buildingId)
    if(!court||a.x<x-18||a.x>x+size+18||a.z<z-18||a.z>z+size+18)continue
    g.save();g.translate(a.x,a.z);g.rotate(Math.atan2(a.v,a.u))
    g.fillStyle='#00354b';g.fillRect(-court.width/2,0,court.width,court.depth)
    g.fillStyle=court.ink;g.fillRect(-court.width/2+.16,0,court.width-.32,court.depth-.16)
    g.restore()
  }
  // Paint the same path used to keep vegetation clear around the Alef corner.
  if(x<1000&&x+size>910&&z<1050&&z+size>970){
    for(const a of w.approaches)if(a.buildingId===alefFront.id){
      g.save();g.translate(a.x,a.z);g.rotate(Math.atan2(a.v,a.u))
      g.beginPath()
      for(const path of alefWalk)path.forEach(([u,d],i)=>i?g.lineTo(u+a.alefLength/2,d):g.moveTo(u+a.alefLength/2,d))
      g.lineCap='butt';g.lineJoin='round'
      line(alefPassage.halfWidth*2,'#490010')
      line(alefPassage.halfWidth*2-.15,'#001acb')
      g.restore()
    }
  }
  // The far alley crosses two side streets. The vehicle pass below repaints them.
  if(alleyBox[0]<x+size&&alleyBox[2]>x&&alleyBox[1]<z+size&&alleyBox[3]>z){
    g.beginPath();pointPath(g,farAlley,true);g.fillStyle='#0000ed';g.fill()
  }
  for(const r of cell.roads) {
    if(r.bridge||!isDrive(r))continue
    g.beginPath();pointPath(g,r.p)
    if(closeRoads.has(r.id)){
      line(r.w+.32,'#00272b');line(r.w+.09,'#00690d')
      line(r.w-.12,unlined.has(r.id)?'#00ee00':'#008145')
      continue
    }
    if(asphaltProfile(r)==='yard'){
      // Narrow gravel fringe, with interrupted stretches of intact asphalt.
      // Start from the same end on every tile so the breaks stay in phase.
      const edge=random(Math.imul(r.id,0xc2b2ae35))
      line(r.w+.08,'#007500')
      line(Math.max(.32,r.w-.44),pavementInk(r))
      for(const side of [-1,1]){
        g.beginPath();pointPath(g,lanePath(r,side*(r.w/2-.16)))
        g.setLineDash(Array.from({length:12},(_,i)=>i%2?.35+edge()*2.3:.7+edge()*4.6))
        g.lineDashOffset=13*edge()
        line(.32,pavementInk(r))
      }
      g.setLineDash([]);g.lineDashOffset=0
      continue
    }
    if(looseRoad(r))line(r.w+.38,'#3e0000')
    else line(r.w+.08,'#007300')
    line(r.w,pavementInk(r))
  }
  // A lot kept open for sliding is one sheet. Cover the gravel fringe of the
  // lanes that end inside it, or snow lies along it. See paintCircles in wear.ts.
  for(const a of cell.areas)if(a.parking?.circles){
    g.beginPath();pointPath(g,a.p,true);g.fillStyle='#00d01b';g.fill()
  }
  if(cell.i===1&&cell.j===-2){
    // The paved square runs across both branches of the service drive.
    // Cut out the island after the asphalt pass so its lawn survives at every LOD.
    g.beginPath();pointPath(g,square,true);g.fillStyle='#002db8';g.fill()
    line(.31,'#003c83')
    g.beginPath();pointPath(g,island,true);g.fillStyle='#c60000';g.fill()
    line(.45,'#320035');line(.19,'#0000dd')
  }
  if(lod<2){paintLanes(g,cell,lod);paintRailEdges(g,w,cell)}
  for(const c of cell.crossings)paintCrossing(g,c)
  parkContacts(g,cell)
  imprint(g,cell.casters,lod)
}
// The diagonal and one-metre mask gutter are identical on every terrain
// page. Build their read-only arrays once per thread and never transfer
// them. Each mesh still owns its attribute wrappers for WebGL disposal.
function layout(){
  const steps=size/terrainStep
  const plane=new T.PlaneGeometry(size,size,steps,steps)
  const uv=plane.attributes.uv
  for(let j=0,k=0;j<=steps;j++)for(let i=0;i<=steps;i++){
    uv.setXY(k++,(i*terrainStep+1)/(size+2),1-(j*terrainStep+1)/(size+2))
  }
  return {index:plane.index!.array,uv:uv.array}
}
let shared:ReturnType<typeof layout>|undefined
export function terrainMesh(){
  const {index,uv}=shared??=layout()
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(index,1))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  return geo
}

export function groundGrid(w:World,cell:Cell){
  const steps=size/terrainStep,x0=size*cell.i,z0=size*cell.j
  const geo=terrainMesh()
  const position=new Float32Array((steps+1)**2*3)
  for(let j=0,k=0;j<=steps;j++)for(let i=0;i<=steps;i++){
    const x=x0+i*terrainStep,z=z0+j*terrainStep
    position[k++]=x
    position[k++]=w.height(x,z)
    position[k++]=z
  }
  geo.setAttribute('position',new T.BufferAttribute(position,3))
  geo.setAttribute('pool',new T.BufferAttribute(poolGrid(cell,steps),1))
  geo.computeVertexNormals()
  return geo
}

// Pack only at the render boundary. Workers and the map baker still need
// float arrays, while WebGL can decode these bounded values during fetch.
export function compactGroundLighting(geo:T.BufferGeometry){
  const normal=geo.attributes.normal.array,pool=geo.attributes.pool.array
  const directions=new Int16Array(normal.length),light=new Uint16Array(pool.length)
  for(let i=0;i<normal.length;i++)directions[i]=Math.round(normal[i]*32767)
  for(let i=0;i<pool.length;i++)light[i]=Math.round(pool[i]*65535)
  geo.setAttribute('normal',new T.BufferAttribute(directions,3,true))
  geo.setAttribute('pool',new T.BufferAttribute(light,1,true))
}
