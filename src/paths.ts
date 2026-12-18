import {paintLyceumWalk} from './lyceumCourt.ts'
import {neighbourWalks} from './nearby.ts'
import {apron,kiosk,gateSide,leftApproach} from './blockLayout.ts'
import {courtDrive,slabWalks,slabPercents,slabPoint} from './courtPlan.ts'
import {distance,nearest,type World} from './geography.ts'
import type {Band} from './pavement.ts'
import type {Point,Road} from './types.ts'

// These spurs fill the gaps between mapped roads and visible entrances. Their
// widths and curves are inferred, particularly beyond the brick opening.
export const gateWalk:Point[]=[[4.5,-101.5],[-.5,-105.1],[-5.5,-109],[-8.5,-111.6],[-12.7,-118.6],[-17.1,-127],[-17,-132.2]]
export const insideWalk:Point[]=[[-14.11,-123.8],[7.08,-150.28],[-8.89,-163]]
const kioskWalk:Point[]=[[.1,-178],[-3.5,-181],[-7.54,-182.61]]
export const courtPaths:Point[][]=[
  [[-4,-149],[-17,-144],[-26,-140],[-34.7,-134.69]],
  [[.1,-178],[25.8,-157.5],[32.5,-151.8],[38.5,-148.4]],
]
// Inferred from the midpoint of the 171А rear wall. A softer shoulder
// surrounds the worn centre, with the wider arch paving drawn over the join.
const towerSpur:Point[]=[[159.55,-359.02],[158.94,-358.26],[158.43,-358.13],
  [157.78,-358.41],[156.75,-359.16],[154.04,-361],[151.8,-362.73],[150.2,-363.3]]
const spurBands=(width:number,ink:string):Band[]=>towerSpur.slice(1).map((b,i)=>({
  a:towerSpur[i],b,width:width+(i<2?.31:i===3?.06:0),ink
}))

// The kiosk strip shares the planted verges but does not extend the
// pedestrian network. Keep it out of the routes derived from courtPaths.
const gardenPaths=[...courtPaths,kioskWalk]
export function onGardenPath(x:number,z:number,height:number){
  return gardenPaths.some(path=>path.some((p,i)=>
    i&&distance([x,z],nearest(x,z,p,path[i-1]))<.72+height*.47))
}
// Keep the painted approach and walking guide outside the road-side shelter post.
export const polyakShelterApproach:[Point,Point,Point,Point]=[[164,-385.3],[165.9,-384.73],[167.47,-383.49],[167.88,-382.4]]

// Inferred links, kept off the routing graph. The first continues the dead
// end of 529064373 across soil. The second broadens under the arch at No. 171A.
export const polyakLinks:Band[]=[
  ...spurBands(1.79,'#34000a'),...spurBands(1.24,'#140b50'),
  {a:[95.21,-339.3],b:[101.5,-348.5],width:1.82,ink:'#19002b'},
  {a:[101.5,-348.5],b:[110,-361],width:1.84,ink:'#21002c'},
  {a:[138,-345],b:[148,-360],width:1.94,ink:'#102286'},
  {a:[148,-360],b:[152,-366],width:2.34,ink:'#0016bf'},
  {a:[152,-366],b:[161,-378],width:2.44,ink:'#0016bf'},
  {a:[161,-378],b:polyakShelterApproach[0],width:2.62,ink:'#0023bd'},
  ...polyakShelterApproach.slice(1).map((b,i)=>({a:polyakShelterApproach[i],b,width:2.62,ink:'#0023bd'}))
]
export const unlined=new Set([courtDrive.id,31960621,36577543])
// Both the terrain paint and walking routes must follow this offset
// through corners. Offsetting individual edges leaves gaps at the joins.
export function blockSidewalk(r:Road,dir:number){
  return r.p.map(([ax,az],j):Point=>{
    const [bx,bz]=r.p[Math.min(j+1,r.p.length-1)],[cx,cz]=r.p[Math.max(0,j-1)]
    const k=dir*(r.w/2+1.12)/(Math.hypot(bx-cx,bz-cz)||1)
    return [ax+(bz-cz)*k,az-(bx-cx)*k]
  })
}
export const closeRoads=new Set([...unlined,1451573413,528866314,528866315])

// Keep the first section perpendicular to the portal before joining the lane.
const routes=new WeakMap<World,Point[][]>()
export function doorWalks(world:World){
  const cached=routes.get(world)
  if(cached)return cached
  const drive=world.city.roads.find(r=>r.id===528866314)
  if(!drive)return []
  const walks:Point[][]=[]
  for(const a of world.approaches.filter(q=>q.buildingId===138150860)){
    const start:Point=[a.x,a.z], turn:Point=[a.x-a.v*3.3,a.z+a.u*3.3]
    const [end]=drive.p.slice(1).map((p,i)=>nearest(...turn,drive.p[i],p))
      .sort((a,b)=>distance(a,turn)-distance(b,turn))
    walks.push([start,turn,end])
  }
  routes.set(world,walks)
  return walks
}
export function paths(g:CanvasRenderingContext2D,world:World){
  const line=(points:Point[],w:number,c:string)=>{
    g.beginPath()
    g.moveTo(...points[0])
    for(const p of points.slice(1))g.lineTo(...p)
    g.strokeStyle=c;g.lineWidth=w;g.stroke()
  }
  const walk=(points:Point[],width:number)=>{
    line(points,width+1.62,'#360016')
    line(points,width+.34,'#19003f')
    line(points,width,'#0900b0')
  }
  for(const {p,width} of neighbourWalks(world))walk(p,width)
  // A worn earth bay under the first school-side arch and a narrow strip
  // along the façade. The exact edge under the parked car is not visible.
  line([[-48.2,-53.76],[-42.81,-60.26],[-40.316,-63.96]],3.99,'#1b0000')
  line([[-48.08,-56.36],[-40.2,-65.85],[-22.63,-87.18]],1.1,'#24001b')
  line([[-42.62,-48.48],[-34.72,-58.28],[-21.69,-73.67]],3.81,'#420007')
  line([[-47.85,-46.52],[-37.31,-59.61],[-24.03,-75.98]],1.37,'#27011a')
  line([[-48.5,-52.4],[-59.36,-61.3],[-76.15,-75.2]],1.88,'#14009b')
  walk(gateWalk,3.12)
  // Only a thin skirt and a planted verge separate the school wing from the kerb.
  line([[-.82,-113.14],[29.32,-150.76]],2.1,'#620008')
  walk([[-74.93,-225.5],[-79.01,-228.64]],2.55)
  walk([[-61.84,-228.96],[-59.48,-231.99]],2.43)
  walk([[-78.29,-182.68],[-74.33,-187.71]],1.69)
  // A dirt cut-through continues behind the kiosk and across the short wing.
  line(leftApproach,2.28,'#2e0012')
  line(leftApproach,1.31,'#160032')
  walk([[kiosk[0]-1.27,kiosk[1]-.94],[kiosk[0]+1.79,kiosk[1]+1.49]],4.09)
  walk(kioskWalk,1.45)
  line([...apron,apron[0]],.76,'#160046')
  g.closePath();g.fillStyle='#0800a9';g.fill()
  walk([[-9,-112.65],[-18.49,-119.7],[-23.96,-122.02],gateSide(-1.62,3.36)],2.23)
  walk([[-13.1,-120.6],[-14.11,-123.8]],1.57)
  walk([[-8.2,-111.7],[-14.2,-110.1],[-21,-106],[-26.6,-104]],1.21)
  // A worn triangular turnout in the spring aerial view meets the lane.
  // Only its shape is legible. A dirt shoulder blends the uncertain edge.
  const turnout:Point[]=[[-24.8,-126],[-20.3,-136.8],[-18.4,-138.1],[-14.4,-131.6],[-17.5,-128.3],[-22,-125.5]]
  line([...turnout,turnout[0]],1.29,'#270027')
  g.closePath();g.fillStyle='#130053';g.fill()
  walk([[-24.6,-127.3],gateSide(2.55,3.8)],1.27)
  // TV5 shows continuous worn paving against both walls. A narrower
  // concrete skirt continues behind the bed at the end of the short wing.
  walk(insideWalk,1.81)
  line([[-12.89,-122.84],[9.14,-150.52],[-7.85,-164.27]],2.42,'#020cc7')
  line([[-13.59,-123.4],[7.67,-150.4],[-5.22,-160.64]],1.21,'#0114ce')
  // TV5 at 01:17 resolves soil between the two rows of low fence posts.
  const bed=(u:number,d:number):Point=>[-7.39+.78258*u-.62255*d,-164.88+.62255*u+.78258*d]
  line([bed(1.68,2.919),bed(5.22,2.919)],3.16,'#1b0000')
  line([bed(.68,2.919),bed(6.25,2.919)],1.16,'#270000')
  walk([slabPoint(1,1.11),slabPoint(46.14,1.11)],1.88)
  for(const [i,[start,end]] of slabWalks.entries()){
    walk([start,end],i===1?2.79:2.14)
    line([start,slabPoint(47.01*slabPercents[i],6.8)],i===1?6.48:4.21,'#050fc7')
  }
  walk([[-17.2,-132],[-13.68,-124.25]],1.08)
  // The compacted border in the low TV5 view continues up to the
  // second entrance. Draw the door spurs last to cut through this strip.
  line([[3.05,-147.1],[-5.44,-136.34]],1.46,'#160005')
  for(const points of doorWalks(world))walk(points,1.69)
  // The worn cut-through near the gable joins the parking bay.
  walk([[-11.22,-127.44],[-15.62,-131.37]],1.31)
  walk(courtPaths[0],1.23)
  walk(courtPaths[1],1.24)
  walk([[6,-14],[4.2,-19.5],[-1,-34.7],[-1,-43.7],[1.49,-46.79]],2.5)
  walk([[15,-31.4],[8.9,-24.5],[5.1,-16.92]],2.8)
  paintLyceumWalk(g)
  walk([[10.4,-108.2],[15,-99.8],[9,-88.6]],2.64)
}
