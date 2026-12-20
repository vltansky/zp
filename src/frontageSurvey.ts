import {inside,key,size,type Cell} from './geography.ts'
import type {Point} from './types.ts'

// Local metres along and to the right of the footway. The centreline
// comes from the city extract, the extent of the paving from overhead views.
function axis(x:number,z:number,dx:number,dz:number){
  const length=Math.hypot(dx,dz),a=dx/length,b=dz/length
  return ([u,v]:Point):Point=>[x+a*u-b*v,z+b*u+a*v]
}
const university=axis(5107.59,3601.18,-106.73,-144.58)
const festival=axis(2321.04,1239.16,95.95,-117.42)
const vernadskyi=axis(3797.70,2193.23,-42.78,-52.42)
const bridge=axis(-2783.98,3432.01,27.37,-22.16)
const park=axis(-857,-1573,.62,-.78)
const pioneers=axis(5490,4424,.675,.737)
const shevchenko=axis(-636,1190,.63,-.78)

type Projection=(p:Point)=>Point
type Patch={p:Point[];ink:string}
const pages=new Map<number,Patch[]>()
function paving(project:Projection,outline:Point[],ink='#0000df'){
  const p=outline.map(project),patch={p,ink}
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
  // Include a metre in both neighbours for filtered ground textures.
  for(let i=Math.floor((Math.min(...xs)-1)/size);i<=Math.floor((Math.max(...xs)+1)/size);i++){
    for(let j=Math.floor((Math.min(...zs)-1)/size);j<=Math.floor((Math.max(...zs)+1)/size);j++){
      const k=key(i,j)
      if(!pages.has(k))pages.set(k,[])
      pages.get(k)!.push(patch)
    }
  }
}
paving(vernadskyi,[[-14,-1.8],[-6,-6],[10,-6],[12,-3.4],[33,-3.4],[39,-6.5],[66,-6.5],[70,-2],[70,11],[-14,11]])
paving(vernadskyi,[[4,6.8],[66,6.8],[66,11],[4,11]],'#0000ba')
paving(university,[[9,-1.7],[17,-5],[56,-5],[61,-2],[61,4.7],[48,4.7],[38,3.2],[9,3.2]])
paving(festival,[[-8,-2.5],[2,-2.5],[2,1.5],[13,1.5],[13,9.4],[-8,9.4]])

// Sobornyi 226, OSM 163553759, vertices 0 → 3. The 10 m depth is
// estimated from Wikimapia 4950361/62. Keep the planted verge beyond it.
const hall=axis(-684.3,-1145.51,31.51,25.54)
paving(hall,[[0,-.4],[40.56,-.4],[40.56,10],[0,10]],'#0000ff')
export const mallPaving=`
 vec2 hallOffset=st-vec2(-684.3,-1145.51);
 vec2 hallUV=vec2(dot(hallOffset,vec2(.77686,.62968)),dot(hallOffset,vec2(-.62968,.77686)));
 if(hallUV.x>=0.&&hallUV.x<40.56&&hallUV.y>=0.&&hallUV.y<10.){
   float stripe=smoothstep(.45,.55,fract(hallUV.x/.84));
   foot=dot(tile,vec3(.3,.59,.11))*mix(vec3(1.22,.47,.34),vec3(1.28,.89,.72),stripe);
 }
`

export function onFrontage(x:number,z:number){
  return pages.get(key(Math.floor(x/size),Math.floor(z/size)))?.some(v=>inside(x,z,v.p))??false
}

export function paintFrontages(g:CanvasRenderingContext2D,cell:Cell){
  const patches=pages.get(key(cell.i,cell.j))
  if(!patches)return
  g.save()
  for(const {p,ink} of patches){
    g.beginPath()
    g.moveTo(...p[0])
    for(const q of p.slice(1))g.lineTo(...q)
    g.closePath()
    g.fillStyle=ink
    g.fill()
  }
  g.restore()
}

type Planting={p:Point;bank:boolean}
const groups=new Map<number,Planting[]>()
function group(project:Projection,centres:Point[]){
  for(const q of centres){
    const [x,z]=project(q),p:Point=[Math.round(x),Math.round(z)]
    const k=key(Math.floor(p[0]/size),Math.floor(p[1]/size))
    if(!groups.has(k))groups.set(k,[])
    groups.get(k)!.push({p,bank:project===bridge})
  }
}
// Keep the road-side clearing on the last bend before the water.
group(bridge,[
  [-46,-8],[-39,-11],[-33,-6],[-25,-9],[-18,-6],[-12,-11],[-5,-6],[2,-9],[10,-6],[17,-9],[24,-6],[30,-10],
  [-42,-19],[-36,-15],[-28,-18],[-21,-14],[-15,-20],[-7,-17],[0,-20],[8,-15],[16,-19],[23,-14],[30,-20],[37,-15],
  [-32,-26],[-24,-24],[-15,-28],[-6,-24],[3,-28],[10,-23],[19,-27],[26,-23],[34,-27],[42,-21]
])
group(university,[
  [-18,17],[-10,19],[-4,16],[4,20],[12,18],[20,18],[27,18],[35,18],[51,20],
  [-10,-6],[-3,-10],[6,-6],[11,-13],[5,-19],[-3,-24],[9,-27]
])
group(festival,[
  [-4,-4],[4,-4],[12,-4],[20,-4],[27,-4],[35,-4],[42,-4],[50,-4],[58,-4],
  [18,5],[26,6],[44,6],[53,5],[62,6]
])
group(park,[
  [9,-16],[15,-12],[20,-20],[28,-15],[35,-22],[43,-18],[14,-27],[24,-29],[33,-32],[48,-31],
  [-13,-8],[-19,-11],[-27,-9],[-34,-14],[-42,-10],[-15,9],[-22,11],[-30,7],[-38,13]
])
group(pioneers,[
  [-31,9],[-21,12],[-13,9],[-6,13],[3,10],[12,15],[20,10],[28,13],
  [-21,-6],[-16,-12],[-7,-5],[2,-10],[19,-12],[28,-9],[33,-16]
])
group(shevchenko,[
  [-32,-16],[-25,-19],[-17,-15],[-22,-26],[-34,-24],[-42,-20],[-41,-12],
  [-12,16],[-19,19],[-27,22],[-33,17],[-38,25],[-46,20]
])

export function frontageGroups(c:Cell){
  return groups.get(key(c.i,c.j))
}

// Keep the gaps at school gates and at the ends of the sports court.
// Offsets follow the visible canopy bands, independently of road width.
const fifth=axis(5015,3705,.604,.797)
const lyceum=axis(5054,2742,.622,.783)
const kpu=axis(5125,2815,.619,.785)
const third=axis(5246,3534,.631,.776)
const court=axis(1010,121,-.628,.778)
const central=axis(1706,1570,.668,-.744)
group(fifth,[[-18,-7],[-11,-12],[-4,-7],[4,-10],[12,-6],[19,-5],[26,-6],[33,-5],[40,-6],[48,-6]])
group(lyceum,[
  [-41,-16],[-34,-18],[-28,-14],[-19,-19],[-12,-13],[-6,-18],[3,-15],[11,-19],[17,-15],[26,-18],[33,-15],
  [-33,-24],[-25,-27],[-18,-31],[-9,-25],[-1,-30],[7,-25],[15,-30],[22,-24],[32,-27],
  [-6,6],[1,5],[10,6],[18,5],[26,6],[35,5]
])
group(kpu,[
  [-40,5],[-32,6],[-25,5],[-18,6],[-10,5],[-3,7],[5,5],[12,6],[18,5],[27,6],[35,5],
  [-33,18],[-25,16],[-16,19],[-8,16],[0,20],[7,16],[14,21],[21,17],[29,19],[36,15],
  [4,27],[12,31],[20,26],[27,32],[35,25]
])
group(third,[
  [-43,-8],[-36,-5],[-29,-11],[-22,-6],[-14,-11],[-6,-7],[1,-13],[9,-6],[16,-10],[24,-6],[31,-11],[38,-6],
  [-33,-18],[-24,-22],[-17,-16],[-9,-21],[0,-23],[10,-16],[17,-23],[23,-17],[31,-22],
  [-38,17],[-29,21],[-22,16],[-14,19],[-8,16],[7,20],[16,16],[23,19],[32,16]
])
group(court,[[-24,-5],[-16,-4],[-9,-5],[-2,-4],[6,-5],[14,-4],[21,-5],[-25,-29],[-17,-30],[-9,-28],[-1,-31],[7,-28],[15,-30]])
group(central,[
  [-35,-7],[-28,-11],[-21,-6],[-14,-13],[-8,-6],[-1,-12],[6,-6],[12,-13],[19,-7],[28,-11],
  [-31,7],[-23,11],[-16,6],[-9,14],[-2,6],[6,12],[14,6],[23,13],[31,7]
])

// The planting pockets are inside broad paved areas. Keep the opening
// opposite the circus entrance and the line from the station to the tram.
const stationSquare=axis(5620,6218,-.85,.524)
const shopSquare=axis(1627,806,.782,.623)
const circusSquare=axis(1875,469,.853,.522)
group(stationSquare,[[3,7],[10,6],[17,8],[24,6],[31,8],[7,14],[15,15],[22,14],[30,15],[12,21],[20,22]])
group(shopSquare,[[-27,-8],[-19,-8],[-11,-8],[-3,-8],[5,-8],[13,-8],[21,-8],[29,-8],[8,6],[15,6]])
group(circusSquare,[
  [-38,-10],[-30,-9],[-22,-10],[-15,-8],[11,-8],[18,-10],[26,-8],[33,-11],[41,-9],
  [14,9],[21,11],[29,8],[36,12],[45,9]
])

const outline=(project:Projection,points:Point[])=>points.map(project)
const islands=[
  outline(stationSquare,[[0,4],[26,4],[26,10],[23,16],[5,16],[0,11]]),
  outline(shopSquare,[[-4.8,-10],[22.8,-10],[22.8,-6],[-4.8,-6]])
].map(p=>{
  const xs=p.map(v=>v[0]),zs=p.map(v=>v[1])
  return {p,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
})

export function inPlantingIsland(x:number,z:number){
  return islands.some(a=>x>=a.left&&x<=a.right&&z>=a.top&&z<=a.bottom&&inside(x,z,a.p))
}

export function paintPlantingIslands(g:CanvasRenderingContext2D,cell:Cell){
  const x=cell.i*size,z=cell.j*size
  for(const {left,top,right,bottom,p} of islands){
    if(x>right+1||z>bottom+1||x+size<left-1||z+size<top-1)continue
    g.save()
    g.beginPath()
    g.moveTo(...p[0])
    for(const q of p.slice(1))g.lineTo(...q)
    g.closePath()
    g.fillStyle='#d10000'
    g.strokeStyle='#00009d'
    g.lineWidth=.24
    g.fill()
    g.stroke()
    g.restore()
  }
}

// The Metallurhiv shop strip broadens at Sobornyi. Use a single axis
// for both walks so their surfaces join without crossing the kerb.
const shops=axis(-399,-984,-.632,.775)
const returnWall=axis(-449,-925,-.764,-.646)
const vernadskyiEast=axis(3816,2216,.638,.77)
const librarySide=axis(4188,2620,-.807,.59)
const oldTown=axis(5231,3952,.625,.781)
const victory=axis(-643,-32,-.772,-.636)
const pioneersEdge=axis(5649,4510,-.64,-.768)
const motor=axis(6652,2180,-.209,.978)
paving(shops,[[-17,-1.6],[33,-1.6],[40,-5.2],[72,-5.2],[77,10],[56,11],[34,8],[-17,8]])
paving(returnWall,[[-7,-1.5],[26,-1.5],[26,6],[12,6],[9,10],[-7,10]])
paving(vernadskyiEast,[[-22,-11],[27,-11],[27,-3.8],[15,-1.6],[-22,-1.6]])
paving(vernadskyiEast,[[-22,-2],[19,-2],[19,2],[-22,5]])
paving(librarySide,[[-7,-2],[24,-2],[31,-6],[41,-6],[41,10],[-7,10]])
paving(librarySide,[[3,-7],[25,-7],[25,-2],[3,-2]],'#003caa')
paving(oldTown,[[-41,-8],[34,-8],[34,1.5],[-41,1.5]])
group(shops,[[-16,-4],[-8,-4],[0,-4],[8,-4],[16,-4],[25,-4],[33,-4]])
group(vernadskyiEast,[[-7,8],[0,7],[9,7],[18,7],[26,6],[34,7],[41,6]])
group(victory,[[-24,-5],[-16,-5],[-9,-6],[-2,-5],[6,-6],[15,-5],[23,-6],[32,-5],[41,-6],
  [-24,-22],[-16,-21],[-8,-22],[0,-21],[9,-22],[18,-21],[26,-22],[35,-21],[43,-22]])
group(pioneersEdge,[[-27,-7],[-18,-6],[-9,-7],[-2,-6],[6,-7],[15,-6],[24,-7],[33,-6],[42,-7],[51,-6]])
group(oldTown,[[-37,5],[-28,5],[-19,5],[-10,5],[-1,5],[8,5],[17,5],[26,5],[34,5],[67,6],[75,6],[84,6],[93,6],[102,6],[111,6],[121,6]])
group(motor,[[-67,7],[-59,8],[-51,6],[-43,9],[-35,8],[-59,16],[-51,18],[-43,16],
  [6,7],[15,9],[23,7],[32,10],[41,7],[50,10],[24,17],[33,21],[42,16],[52,21]])

// The two shop rows flank separate crossings. Do not join across the
// corner returns or the driveway halfway along the cinema frontage.
const beforePark=axis(-1059,-1430,.79,.614)
const afterPark=axis(-955,-1342,.724,.69)
const dovzhenko=axis(1737,844,.784,.622)
paving(beforePark,[[-37,-7.4],[35,-7.4],[35,1.6],[-33,1.6],[-37,-1]])
paving(afterPark,[[-31,-10],[29,-10],[34,-5],[34,1.8],[-31,1.8]])
paving(dovzhenko,[[-42,-9],[-8,-9],[-8,-6],[2,-6],[2,-10],[50,-10],[50,1.6],[-42,1.6]])

const medical=axis(388,1525,-.41,.912)
const arena=axis(-1059,-1132,-.64,.768)
const bend=axis(-769,-34,.247,-.969)
const artists=axis(1266,513,.772,.636)
const platon=axis(5572,4564,-.667,-.745)
const liberty=axis(5056,3760,.606,.795)
const shevchenkoCorner=axis(-93,452,-.76,-.65)
group(medical,[
  [-26,-8],[-19,-14],[-13,-7],[-7,-18],[0,-10],[7,-15],[12,-7],[19,-13],
  [-25,-22],[-17,-30],[-10,-24],[-2,-32],[6,-25],[14,-31],[21,-25],
  [-31,7],[-25,15],[-18,9],[-12,18],[-6,8],[1,15],[8,9],[17,14],
  [-29,24],[-19,21],[-9,26],[1,23],[11,21]
])
group(arena,[[-36,-5],[-28,-5],[-19,-5],[-11,-5],[-2,-5],[8,-5],[17,-5],[30,-5],
  [-34,19],[-25,18],[-17,17],[-8,18],[2,17],[13,18],[21,17],[29,21]])
group(bend,[[-35,6],[-27,8],[-19,5],[-10,8],[0,5],[9,7],[17,5],[25,8],
  [-34,-15],[-25,-14],[-18,-17],[-10,-14],[-1,-18],[7,-14],[16,-17],[25,-14],[33,-16]])
group(artists,[[-34,-6],[-26,-6],[-18,-6],[-10,-6],[-2,-6],[6,-6],[14,-6],[22,-6],[30,-6]])
group(platon,[[-32,7],[-23,8],[-15,7],[-6,8],[3,7],[11,8],[20,7],[29,8],[36,7]])
group(liberty,[[-36,19],[-28,19],[-20,18],[-13,20],[-5,18],[4,19],[13,18],
  [-34,-6],[-25,-6],[-16,-6],[-7,-6],[2,-6],[11,-6]])
group(bend,[[-32,-24],[-25,-30],[-17,-24],[-9,-29],[0,-25],[10,-32],[17,-24],
  [-30,19],[-21,21],[-13,17],[-5,22],[4,16],[10,23],[19,18]])
// Only the courtyard and the gap across Peremohy are clear of the two driveways.
group(shevchenkoCorner,[[2,-32],[12,-28],[29,-27],[-14,25],[-9,29],[-1,25],[7,30]])

// These drives have trees on one side and a hard apron on the other.
// A break between ranges is a doorway, service lane or pedestrian gate.
function band(project:Projection,start:number,end:number,side:number,step=8){
  const centres:Point[]=[]
  for(let i=0;start+i*step<=end;i++)centres.push([start+i*step,side+(i%3-1)*.65])
  group(project,centres)
}
const secondHall=axis(5365.92,3351.03,.63248,.77458)
const sports=axis(5421,3454,.334,-.943)
const campusEast=axis(5483,3380,-.621,-.784)
const campusNorth=axis(5393,3273,-.681,-.732)
paving(secondHall,[[-15,-.3],[14,-.3],[14,5.6],[9,7.3],[7,14],[-7,14],[-10,7.3],[-15,6]])
paving(secondHall,[[-7,14],[7,14],[3.3,28],[-3.3,28]])
band(secondHall,-36,-12,9)
band(secondHall,13,31,10)
band(secondHall,-33,-9,18)
band(secondHall,10,34,17)
band(secondHall,11,34,24)
band(sports,-27,23,6)
band(sports,-28,20,14)
band(sports,-30,-9,-6)
band(campusEast,-28,4,9)
band(campusEast,-25,18,17)
band(campusEast,9,33,-10)
band(campusNorth,-29,28,-6)
band(campusNorth,-22,25,13)
band(campusNorth,-28,21,20)
const glinka=axis(-707.255,-1077.815,.777,.63)
paving(glinka,[[-22,-.6],[-22,-14.5],[23,-14.5],[23,-.6],[17,1],[-17,1]])
band(glinka,27,52,-6)
band(glinka,27,53,3)
band(glinka,27,53,12)
band(glinka,-49,-26,6)
band(glinka,-51,-25,14)
band(glinka,8,54,-46)
const panoramaCorner=axis(3746.725,2241.85,.853,.522)
paving(panoramaCorner,[[-14,-6],[-4,-9],[8,-9],[16,-5],[14,5],[7,4],[3,0],[-13,2]])
const registryBend=axis(3700,2212,.948,.319)
band(registryBend,-42,-10,6)
band(registryBend,-39,-10,14)
band(registryBend,-20,4,21)
const exhibition=axis(1211,1708,-.775,-.632)
const expoEntrance=axis(1163.665,1734.67,.783,.622)
paving(expoEntrance,[[-37,0],[-37,-36],[36,-36],[36,0]])
band(exhibition,31,55,7)
band(exhibition,34,58,-6)
band(exhibition,35,59,-16)
band(exhibition,-22,20,8)
const busStation=axis(5542,5077,-.268,.964)
band(busStation,-46,-23,-29)
band(busStation,19,44,8)

// Leave the clearing at the crossing and the open apron against the library.
const oakWalk=axis(4370,4868,.729,-.684)
band(oakWalk,-38,-12,-8)
band(oakWalk,12,37,-9)
band(oakWalk,-36,32,11)
band(oakWalk,-30,28,19)
band(oakWalk,-38,-12,-17)
band(oakWalk,19,40,-20)
const libraryWalk=axis(323,1460,.302,.953)
band(libraryWalk,-36,-9,9)
band(libraryWalk,-34,-8,17)
band(libraryWalk,-29,24,-10)
band(libraryWalk,-29,28,-18)
const kosmichna=axis(6034,5442,.943,.334)
band(kosmichna,-52,48,17)
band(kosmichna,-46,50,24)
band(kosmichna,-50,-3,-8)
band(kosmichna,7,38,-9)
band(kosmichna,-38,37,-20)
const gallery=axis(933,1241,.782,.623)
paving(gallery,[[-35,-1],[34,-1],[34,-7],[23,-9],[-32,-7]])
band(gallery,-44,-11,23)
band(gallery,7,45,24)
const departmentStore=axis(1506,799,.636,-.772)
band(departmentStore,-44,-11,-13)
band(departmentStore,-39,-12,-21)
band(departmentStore,10,44,-12)
band(departmentStore,18,49,-19)
const squareCorner=axis(1704,514,.78,.626)
band(squareCorner,-40,-13,7)
band(squareCorner,14,48,9)
band(squareCorner,-35,-12,-14)
band(squareCorner,15,42,18)

// Along the railway side there is an open paved entrance between the
// two groups. The denser western strip follows the park across the street.
const alexanderStation=axis(5560,3245,-.315,-.949)
band(alexanderStation,-47,-26,6)
band(alexanderStation,29,56,4)
band(alexanderStation,-34,-20,13)
band(alexanderStation,-29,24,-13)
band(alexanderStation,82,106,7)
band(alexanderStation,-46,41,-18)
band(alexanderStation,-42,42,-26)
band(alexanderStation,-47,45,-34)
const locomotive=axis(5161,2860,-.619,-.785)
band(locomotive,-37,34,6)
band(locomotive,-42,29,14)
band(locomotive,-31,32,22)
band(locomotive,-38,19,-7)
band(locomotive,-32,16,-15)
const victoryCourt=axis(-657,-43,-.771,-.637)
band(victoryCourt,-38,-6,8)
band(victoryCourt,-39,-5,15)
band(victoryCourt,8,31,-16)
const borderGuard=axis(5275,4034,-.604,-.797)
band(borderGuard,-21,23,-19)
band(borderGuard,-26,24,-27)
band(borderGuard,-31,-11,8)
band(borderGuard,12,36,9)

// The service yards have broken canopy beyond the buildings. Keep the
// platform, the drive at the bus stop and the interchange entirely open.
const railwayYard=axis(5251,6662,.843,-.539)
band(railwayYard,-45,-12,-8)
band(railwayYard,11,38,-7)
band(railwayYard,-39,37,-16)
band(railwayYard,-39,36,-24)
band(railwayYard,-21,31,22)
const academyYard=axis(5009,2756,.63,.777)
band(academyYard,-37,-6,-14)
band(academyYard,-30,15,-23)
band(academyYard,7,37,9)
const southernStation=axis(5850,6060,.255,.967)
band(southernStation,-54,-14,-28)
band(southernStation,-48,-18,-36)
const stationHouses=axis(5649,6229,.94,-.342)
band(stationHouses,-39,-9,14)
band(stationHouses,-33,-6,-16)
const motorStop=axis(6688,2155,.195,-.981)
band(motorStop,-32,-13,12)
band(motorStop,16,36,13)
band(motorStop,-34,28,-26)
const auroraOpposite=axis(4417,2961,.629,.778)
band(auroraOpposite,-19,25,-8)
band(auroraOpposite,-16,32,-17)
band(auroraOpposite,-34,-12,14)
const pokrova=axis(5404,4427,.773,-.634)
band(pokrova,16,47,12)
band(pokrova,22,52,21)
band(pokrova,-31,-9,-13)
